import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FeedbackStatus, PlatformRole } from '../generated/prisma/client.js';
import Stripe from 'stripe';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const since30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [
      users,
      companies,
      cards,
      activeCards,
      leads,
      analyticsEvents,
      subscriptions,
      feedback,
      rating,
      feedbackItems,
      newUsers30d,
      newCards30d,
      newLeads30d,
      profileViews30d,
      leadStatuses,
      revenue,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.company.count(),
      this.prisma.businessCard.count(),
      this.prisma.businessCard.count({ where: { isActive: true } }),
      this.prisma.lead.count(),
      this.prisma.analyticsEvent.count(),
      this.prisma.subscription.groupBy({
        by: ['plan', 'status'],
        _count: { _all: true },
      }),
      this.prisma.productFeedback.count(),
      this.prisma.productFeedback.aggregate({ _avg: { rating: true } }),
      this.prisma.productFeedback.count({
        where: { status: FeedbackStatus.NEW },
      }),
      this.prisma.user.count({ where: { createdAt: { gte: since30Days } } }),
      this.prisma.businessCard.count({
        where: { createdAt: { gte: since30Days } },
      }),
      this.prisma.lead.count({ where: { createdAt: { gte: since30Days } } }),
      this.prisma.analyticsEvent.count({
        where: { eventType: 'PROFILE_VIEW', createdAt: { gte: since30Days } },
      }),
      this.prisma.lead.groupBy({ by: ['status'], _count: { _all: true } }),
      this.getGrossMrr().catch(() => ({
        configured: true,
        available: false,
        activeSubscriptions: 0,
        grossMrrByCurrency: {},
        note: 'Stripe revenue data could not be retrieved.',
      })),
    ]);
    return {
      totals: {
        users,
        companies,
        cards,
        activeCards,
        leads,
        analyticsEvents,
        feedback,
      },
      activity30Days: {
        newUsers: newUsers30d,
        newCards: newCards30d,
        newLeads: newLeads30d,
        profileViews: profileViews30d,
      },
      leadStatuses: leadStatuses.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      subscriptions: subscriptions.map((item) => ({
        plan: item.plan,
        status: item.status,
        count: item._count._all,
      })),
      feedback: {
        total: feedback,
        new: feedbackItems,
        averageRating: rating._avg.rating ?? null,
      },
      revenue,
    };
  }

  private async getGrossMrr() {
    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) {
      return {
        configured: false,
        available: false,
        activeSubscriptions: 0,
        grossMrrByCurrency: {},
        note: 'Stripe is not configured.',
      };
    }
    const stripe = new Stripe(secret);
    const grossMrrByCurrency: Record<string, number> = {};
    let activeSubscriptions = 0;
    let hasMore = true;
    let startingAfter: string | undefined;

    while (hasMore) {
      const page = await stripe.subscriptions.list({
        status: 'active',
        limit: 100,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
        expand: ['data.items.data.price'],
      });
      activeSubscriptions += page.data.length;
      for (const subscription of page.data) {
        for (const item of subscription.items.data) {
          const recurring = item.price.recurring;
          if (!recurring) continue;
          const amount =
            item.price.unit_amount ??
            Number(item.price.unit_amount_decimal ?? 0);
          if (!Number.isFinite(amount) || amount <= 0) continue;
          const quantity = item.quantity ?? 1;
          const intervalCount = recurring.interval_count || 1;
          const monthlyFactor =
            recurring.interval === 'month'
              ? 1 / intervalCount
              : recurring.interval === 'year'
                ? 1 / (12 * intervalCount)
                : recurring.interval === 'week'
                  ? 52 / (12 * intervalCount)
                  : 365 / (12 * intervalCount);
          const currency = item.price.currency.toUpperCase();
          grossMrrByCurrency[currency] =
            (grossMrrByCurrency[currency] ?? 0) +
            (amount * quantity * monthlyFactor) / 100;
        }
      }
      hasMore = page.has_more;
      startingAfter = page.data.at(-1)?.id;
      if (hasMore && !startingAfter) break;
    }

    return {
      configured: true,
      available: true,
      activeSubscriptions,
      grossMrrByCurrency: Object.fromEntries(
        Object.entries(grossMrrByCurrency).map(([currency, amount]) => [
          currency,
          Number(amount.toFixed(2)),
        ]),
      ),
      note: 'Estimated gross monthly recurring run rate from active Stripe subscription price items; excludes tax, discounts, refunds, and one-time invoices.',
    };
  }

  async health() {
    let database: 'healthy' | 'unavailable' = 'healthy';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unavailable';
    }
    return {
      checkedAt: new Date().toISOString(),
      database,
      integrations: {
        stripe: Boolean(
          process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET,
        ),
        cloudinary: Boolean(
          process.env.CLOUDINARY_CLOUD_NAME &&
          process.env.CLOUDINARY_API_KEY &&
          process.env.CLOUDINARY_API_SECRET,
        ),
        invitationEmail: Boolean(
          process.env.RESEND_API_KEY && process.env.EMAIL_FROM,
        ),
        adsEnabled: process.env.ADS_ENABLED === 'true',
      },
    };
  }

  async listUsers(search = '') {
    const term = search.trim();
    return this.prisma.user.findMany({
      where: term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              { email: { contains: term, mode: 'insensitive' } },
            ],
          }
        : {},
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        isSuspended: true,
        createdAt: true,
        subscription: {
          select: { plan: true, status: true, currentPeriodEnd: true },
        },
        _count: {
          select: { cards: true, memberships: true, ownedCompanies: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        isSuspended: true,
        createdAt: true,
        updatedAt: true,
        subscription: {
          select: {
            plan: true,
            status: true,
            currentPeriodStart: true,
            currentPeriodEnd: true,
            cancelAtPeriodEnd: true,
          },
        },
        cards: {
          select: {
            id: true,
            slug: true,
            fullName: true,
            isActive: true,
            companyId: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        memberships: {
          select: {
            id: true,
            role: true,
            department: true,
            createdAt: true,
            company: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        ownedCompanies: {
          select: { id: true, name: true, slug: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateUserManagement(
    id: string,
    actingUserId: string,
    input: { platformRole: PlatformRole; isSuspended: boolean },
  ) {
    if (
      id === actingUserId &&
      input.platformRole !== PlatformRole.PLATFORM_ADMIN
    ) {
      throw new ForbiddenException(
        'You cannot remove your own platform administrator access.',
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, platformRole: true, isSuspended: true },
        });
        if (!target) throw new NotFoundException('User not found');

        if (
          input.platformRole === PlatformRole.PLATFORM_ADMIN &&
          input.isSuspended
        ) {
          throw new BadRequestException(
            'A platform administrator account cannot be suspended.',
          );
        }
        if (
          target.isSuspended &&
          input.platformRole === PlatformRole.PLATFORM_ADMIN &&
          target.platformRole !== PlatformRole.PLATFORM_ADMIN
        ) {
          throw new BadRequestException(
            'Reactivate the account before promoting it to platform administrator.',
          );
        }
        if (
          target.platformRole === PlatformRole.PLATFORM_ADMIN &&
          input.platformRole !== PlatformRole.PLATFORM_ADMIN
        ) {
          const adminCount = await tx.user.count({
            where: { platformRole: PlatformRole.PLATFORM_ADMIN },
          });
          if (adminCount <= 1) {
            throw new BadRequestException(
              'At least one platform administrator must remain.',
            );
          }
        }

        return tx.user.update({
          where: { id },
          data: {
            platformRole: input.platformRole,
            isSuspended: input.isSuspended,
          },
          select: {
            id: true,
            name: true,
            email: true,
            platformRole: true,
            isSuspended: true,
            updatedAt: true,
          },
        });
      },
      { isolationLevel: 'Serializable' },
    );
  }

  async listCompanies(search = '') {
    const term = search.trim();
    return this.prisma.company.findMany({
      where: term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              { slug: { contains: term, mode: 'insensitive' } },
              { owner: { name: { contains: term, mode: 'insensitive' } } },
              { owner: { email: { contains: term, mode: 'insensitive' } } },
            ],
          }
        : {},
      select: {
        id: true,
        name: true,
        slug: true,
        includedSeats: true,
        additionalSeats: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            subscription: { select: { plan: true, status: true } },
          },
        },
        _count: {
          select: { memberships: true, cards: true, invitations: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  async getCompany(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        includedSeats: true,
        additionalSeats: true,
        branding: true,
        createdAt: true,
        updatedAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            subscription: {
              select: { plan: true, status: true, currentPeriodEnd: true },
            },
          },
        },
        memberships: {
          select: {
            id: true,
            role: true,
            department: true,
            createdAt: true,
            user: {
              select: { id: true, name: true, email: true, platformRole: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        invitations: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        cards: {
          select: {
            id: true,
            slug: true,
            fullName: true,
            isActive: true,
            owner: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 250,
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  listFeedback() {
    return this.prisma.productFeedback.findMany({
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  async deleteFeedback(id: string) {
    const result = await this.prisma.productFeedback.deleteMany({
      where: { id },
    });
    if (!result.count) throw new NotFoundException('Feedback item not found');
    return { success: true };
  }

  async updateFeedbackStatus(id: string, status: FeedbackStatus) {
    const result = await this.prisma.productFeedback.updateMany({
      where: { id },
      data: { status },
    });
    if (!result.count) throw new NotFoundException('Feedback item not found');
    return { success: true };
  }
}
