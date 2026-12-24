import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import Stripe from 'stripe';
import {
  Plan,
  SubscriptionStatus,
  Prisma,
} from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';

type BillingInterval = 'month' | 'year';
type PaidPlan = 'PRO' | 'BUSINESS';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  private get stripe(): Stripe {
    const secret = process.env.STRIPE_SECRET_KEY;

    if (!secret) {
      throw new ServiceUnavailableException(
        'Stripe billing is not configured.',
      );
    }

    return new Stripe(secret);
  }

  private get frontendUrl(): string {
    const value = process.env.FRONTEND_URL ?? 'http://localhost:3000';

    try {
      const url = new URL(value);

      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Invalid protocol');
      }

      return url.origin;
    } catch {
      throw new ServiceUnavailableException(
        'FRONTEND_URL must be a valid HTTP or HTTPS URL.',
      );
    }
  }

  private getPriceId(
    plan: PaidPlan,
    interval: BillingInterval,
  ): string {
    const key = `STRIPE_PRICE_${plan}_${interval.toUpperCase()}`;
    const priceId = process.env[key];

    if (!priceId) {
      throw new ServiceUnavailableException(
        `Stripe price configuration is missing: ${key}`,
      );
    }

    return priceId;
  }

  async createCheckoutSession(
    userId: string,
    plan: PaidPlan,
    interval: BillingInterval,
  ) {
    const [user, existing] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true },
      }),
      this.prisma.subscription.findUnique({
        where: { userId },
      }),
    ]);

    if (!user) {
      throw new BadRequestException('User account was not found.');
    }

    if (
      existing?.stripeSubscriptionId &&
      ['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(existing.status)
    ) {
      throw new BadRequestException(
        'An existing subscription was found. Use the billing portal to manage it.',
      );
    }

    const stripe = this.stripe;
    let customerId = existing?.stripeCustomerId ?? null;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId },
      });

      customerId = customer.id;

      await this.prisma.subscription.upsert({
        where: { userId },
        update: { stripeCustomerId: customerId },
        create: {
          userId,
          stripeCustomerId: customerId,
          plan: Plan.FREE,
          status: SubscriptionStatus.FREE,
        },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [
        {
          price: this.getPriceId(plan, interval),
          quantity: 1,
        },
      ],
      allow_promotion_codes: true,
      success_url: `${this.frontendUrl}/dashboard?billing=success`,
      cancel_url: `${this.frontendUrl}/dashboard?billing=cancelled`,
      metadata: {
        userId,
        plan,
        interval,
      },
      subscription_data: {
        metadata: {
          userId,
          plan,
          interval,
        },
      },
    });

    if (!session.url) {
      throw new ServiceUnavailableException(
        'Stripe did not return a checkout URL.',
      );
    }

    return { url: session.url };
  }

  async createPortalSession(userId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { stripeCustomerId: true },
    });

    if (!subscription?.stripeCustomerId) {
      throw new BadRequestException(
        'No Stripe customer is associated with this account.',
      );
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${this.frontendUrl}/dashboard`,
    });

    return { url: session.url };
  }

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!rawBody || !Buffer.isBuffer(rawBody) || !signature || !webhookSecret) {
      throw new BadRequestException(
        'Stripe webhook signature or raw request body is missing.',
      );
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }

    const supported =
      event.type === 'checkout.session.completed' ||
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted';

    if (!supported) {
      return { received: true };
    }

    const eventCreatedAt = new Date(event.created * 1000);

    try {
      await this.prisma.$transaction(
        async (tx) => {
          await tx.stripeWebhookEvent.create({
            data: {
              id: event.id,
              eventType: event.type,
              stripeCreatedAt: eventCreatedAt,
            },
          });

          if (event.type === 'checkout.session.completed') {
            await this.syncCheckoutSession(
              event.data.object as Stripe.Checkout.Session,
              tx,
            );
          } else {
            await this.syncStripeSubscription(
              event.data.object as Stripe.Subscription,
              eventCreatedAt,
              tx,
            );
          }
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        const existingEvent = await this.prisma.stripeWebhookEvent.findUnique({
          where: { id: event.id },
          select: { id: true },
        });

        if (existingEvent) {
          return { received: true };
        }
      }

      throw error;
    }

    return { received: true };
  }

  private async syncCheckoutSession(
    session: Stripe.Checkout.Session,
    db: Prisma.TransactionClient,
  ) {
    const userId = session.metadata?.userId;
    const customerId =
      typeof session.customer === 'string'
        ? session.customer
        : session.customer?.id;

    if (!userId || !customerId) {
      return;
    }

    await db.subscription.upsert({
      where: { userId },
      update: { stripeCustomerId: customerId },
      create: {
        userId,
        stripeCustomerId: customerId,
        plan: Plan.FREE,
        status: SubscriptionStatus.FREE,
      },
    });
  }

  private async syncStripeSubscription(
    subscription: Stripe.Subscription,
    eventCreatedAt: Date,
    db: Prisma.TransactionClient,
  ) {
    const userId = subscription.metadata?.userId;
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id;

    const existing = await db.subscription.findFirst({
      where: {
        OR: [
          ...(userId ? [{ userId }] : []),
          { stripeCustomerId: customerId },
          { stripeSubscriptionId: subscription.id },
        ],
      },
      select: {
        userId: true,
        plan: true,
        lastStripeEventCreatedAt: true,
      },
    });

    if (
      existing?.lastStripeEventCreatedAt &&
      existing.lastStripeEventCreatedAt > eventCreatedAt
    ) {
      return;
    }

    const resolvedUserId = userId ?? existing?.userId;

    if (!resolvedUserId) {
      return;
    }

    const metadataPlan = subscription.metadata?.plan;
    const plan: Plan =
      metadataPlan === 'PRO' || metadataPlan === 'BUSINESS'
        ? metadataPlan
        : existing?.plan ?? Plan.FREE;

    const statusMap: Record<string, SubscriptionStatus> = {
      active: SubscriptionStatus.ACTIVE,
      trialing: SubscriptionStatus.TRIALING,
      past_due: SubscriptionStatus.PAST_DUE,
      canceled: SubscriptionStatus.CANCELED,
      unpaid: SubscriptionStatus.UNPAID,
      incomplete: SubscriptionStatus.INCOMPLETE,
      incomplete_expired: SubscriptionStatus.CANCELED,
      paused: SubscriptionStatus.UNPAID,
    };

    const status =
      statusMap[subscription.status] ?? SubscriptionStatus.UNPAID;

    const firstItem = subscription.items.data[0] as
      | (Stripe.SubscriptionItem & {
          current_period_start?: number;
          current_period_end?: number;
        })
      | undefined;

    const subscriptionWithPeriods = subscription as
      Stripe.Subscription & {
        current_period_start?: number;
        current_period_end?: number;
      };

    const periodStart =
      firstItem?.current_period_start ??
      subscriptionWithPeriods.current_period_start;

    const periodEnd =
      firstItem?.current_period_end ??
      subscriptionWithPeriods.current_period_end;

    await db.subscription.upsert({
      where: { userId: resolvedUserId },
      update: {
        plan,
        status,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        currentPeriodStart: periodStart
          ? new Date(periodStart * 1000)
          : null,
        currentPeriodEnd: periodEnd
          ? new Date(periodEnd * 1000)
          : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        lastStripeEventCreatedAt: eventCreatedAt,
      },
      create: {
        userId: resolvedUserId,
        plan,
        status,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        currentPeriodStart: periodStart
          ? new Date(periodStart * 1000)
          : null,
        currentPeriodEnd: periodEnd
          ? new Date(periodEnd * 1000)
          : null,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        lastStripeEventCreatedAt: eventCreatedAt,
      },
    });
  }
}
