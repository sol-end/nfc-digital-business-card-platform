import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { BillingService } from './billing.service.js';
import type { PrismaService } from '../database/prisma.service.js';

describe('BillingService', () => {
  let service: BillingService;
  let prisma: any;
  let stripe: any;

  const originalEnv = {
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_PRO_MONTH: process.env.STRIPE_PRICE_PRO_MONTH,
    STRIPE_PRICE_PRO_YEAR: process.env.STRIPE_PRICE_PRO_YEAR,
    STRIPE_PRICE_BUSINESS_MONTH: process.env.STRIPE_PRICE_BUSINESS_MONTH,
    STRIPE_PRICE_BUSINESS_YEAR: process.env.STRIPE_PRICE_BUSINESS_YEAR,
    FRONTEND_URL: process.env.FRONTEND_URL,
  };

  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_unit_test_key';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_unit_test_secret';
    process.env.STRIPE_PRICE_PRO_MONTH = 'price_pro_month';
    process.env.STRIPE_PRICE_PRO_YEAR = 'price_pro_year';
    process.env.STRIPE_PRICE_BUSINESS_MONTH = 'price_business_month';
    process.env.STRIPE_PRICE_BUSINESS_YEAR = 'price_business_year';
    process.env.FRONTEND_URL = 'http://localhost:3000';

    prisma = {
      user: {
        findUnique: jest.fn(),
      },
      subscription: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
      },

    stripeWebhookEvent: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(async (callback: (tx: any) => Promise<any>) =>
      callback(prisma),
    ),
};

    stripe = {
      customers: {
        create: jest.fn(),
      },
      checkout: {
        sessions: {
          create: jest.fn(),
        },
      },
      billingPortal: {
        sessions: {
          create: jest.fn(),
        },
      },
      webhooks: {
        constructEvent: jest.fn(),
      },
    };

    service = new BillingService(prisma as PrismaService);

    Object.defineProperty(service, 'stripe', {
      configurable: true,
      get: () => stripe,
    });
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }

    jest.clearAllMocks();
  });

  describe('createCheckoutSession', () => {
    it('creates a Stripe customer and monthly Pro checkout session', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'customer@example.com',
        name: 'Test Customer',
      });
      prisma.subscription.findUnique.mockResolvedValue(null);
      stripe.customers.create.mockResolvedValue({
        id: 'cus_test123',
      });
      stripe.checkout.sessions.create.mockResolvedValue({
        url: 'https://checkout.stripe.com/test-session',
      });
      prisma.subscription.upsert.mockResolvedValue({});

      const result = await service.createCheckoutSession(
        'user-1',
        'PRO',
        'month',
      );

      expect(result).toEqual({
        url: 'https://checkout.stripe.com/test-session',
      });

      expect(stripe.customers.create).toHaveBeenCalledWith({
        email: 'customer@example.com',
        name: 'Test Customer',
        metadata: { userId: 'user-1' },
      });

      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'subscription',
          customer: 'cus_test123',
          line_items: [{ price: 'price_pro_month', quantity: 1 }],
          success_url: 'http://localhost:3000/dashboard?billing=success',
          cancel_url: 'http://localhost:3000/dashboard?billing=cancelled',
          metadata: {
            userId: 'user-1',
            plan: 'PRO',
            interval: 'month',
          },
        }),
      );
    });

    it('rejects checkout when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.subscription.findUnique.mockResolvedValue(null);

      await expect(
        service.createCheckoutSession('missing-user', 'PRO', 'month'),
      ).rejects.toThrow('User account was not found.');

      expect(stripe.customers.create).not.toHaveBeenCalled();
    });

    it('rejects a second checkout for an active subscription', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'customer@example.com',
        name: 'Test Customer',
      });
      prisma.subscription.findUnique.mockResolvedValue({
        stripeSubscriptionId: 'sub_existing',
        status: 'ACTIVE',
      });

      await expect(
        service.createCheckoutSession('user-1', 'BUSINESS', 'year'),
      ).rejects.toThrow(
        'An existing subscription was found. Use the billing portal to manage it.',
      );

      expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    });
  });

  describe('createPortalSession', () => {
    it('creates a Stripe billing portal session', async () => {
      prisma.subscription.findUnique.mockResolvedValue({
        stripeCustomerId: 'cus_test123',
      });
      stripe.billingPortal.sessions.create.mockResolvedValue({
        url: 'https://billing.stripe.com/test-portal',
      });

      const result = await service.createPortalSession('user-1');

      expect(result).toEqual({
        url: 'https://billing.stripe.com/test-portal',
      });

      expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
        customer: 'cus_test123',
        return_url: 'http://localhost:3000/dashboard',
      });
    });

    it('rejects portal access when no Stripe customer exists', async () => {
      prisma.subscription.findUnique.mockResolvedValue({
        stripeCustomerId: null,
      });

      await expect(
        service.createPortalSession('user-1'),
      ).rejects.toThrow(
        'No Stripe customer is associated with this account.',
      );

      expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
    });
  });

  describe('handleWebhook', () => {
    it('rejects a webhook without its raw body or signature', async () => {
      await expect(
        service.handleWebhook(undefined, 'signature'),
      ).rejects.toThrow(
        'Stripe webhook signature or raw request body is missing.',
      );

      expect(stripe.webhooks.constructEvent).not.toHaveBeenCalled();
    });

    it('rejects an invalid webhook signature', async () => {
      stripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      await expect(
        service.handleWebhook(Buffer.from('payload'), 'invalid-signature'),
      ).rejects.toThrow('Invalid Stripe webhook signature.');
    });

    it('stores the Stripe customer from a completed checkout session', async () => {
      stripe.webhooks.constructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: {
          object: {
            metadata: { userId: 'user-1' },
            customer: 'cus_test123',
          },
        },
      });

      prisma.subscription.upsert.mockResolvedValue({});

      const result = await service.handleWebhook(
        Buffer.from('payload'),
        'valid-signature',
      );

      expect(result).toEqual({ received: true });

      expect(prisma.subscription.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
          update: { stripeCustomerId: 'cus_test123' },
        }),
      );
    });

    it('synchronizes an active Pro subscription from Stripe', async () => {
      const periodStart = 1796000000;
      const periodEnd = 1798592000;

      stripe.webhooks.constructEvent.mockReturnValue({
        type: 'customer.subscription.updated',
        data: {
          object: {
            id: 'sub_test123',
            customer: 'cus_test123',
            status: 'active',
            metadata: {
              userId: 'user-1',
              plan: 'PRO',
            },
            cancel_at_period_end: false,
            items: {
              data: [
                {
                  current_period_start: periodStart,
                  current_period_end: periodEnd,
                },
              ],
            },
          },
        },
      });

      prisma.subscription.findFirst.mockResolvedValue({
        userId: 'user-1',
        plan: 'FREE',
      });
      prisma.subscription.upsert.mockResolvedValue({});

      const result = await service.handleWebhook(
        Buffer.from('payload'),
        'valid-signature',
      );

      expect(result).toEqual({ received: true });

      expect(prisma.subscription.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
          update: expect.objectContaining({
            plan: 'PRO',
            status: 'ACTIVE',
            stripeCustomerId: 'cus_test123',
            stripeSubscriptionId: 'sub_test123',
            cancelAtPeriodEnd: false,
            currentPeriodStart: new Date(periodStart * 1000),
            currentPeriodEnd: new Date(periodEnd * 1000),
          }),
        }),
      );
    });
  });

  it('ignores duplicate Stripe webhook deliveries', async () => {
    const event = {
      id: 'evt_duplicate_test',
      type: 'checkout.session.completed',
      created: 1766500000,
      data: {
        object: {
          metadata: { userId: 'user-1' },
          customer: 'cus_test123',
        },
      },
    };

    stripe.webhooks.constructEvent.mockReturnValue(event);
    prisma.stripeWebhookEvent.create.mockRejectedValue({ code: 'P2002' });
    prisma.stripeWebhookEvent.findUnique.mockResolvedValue({
      id: event.id,
    });

    await expect(
      service.handleWebhook(Buffer.from('payload'), 'signature'),
    ).resolves.toEqual({ received: true });

    expect(prisma.stripeWebhookEvent.findUnique).toHaveBeenCalledWith({
      where: { id: event.id },
      select: { id: true },
    });
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });

  it('ignores an older subscription event', async () => {
    const event = {
      id: 'evt_stale_test',
      type: 'customer.subscription.updated',
      created: 1766500000,
      data: {
        object: {
          id: 'sub_test123',
          customer: 'cus_test123',
          status: 'active',
          metadata: { userId: 'user-1', plan: 'PRO' },
          cancel_at_period_end: false,
          items: { data: [] },
        },
      },
    };

    stripe.webhooks.constructEvent.mockReturnValue(event);
    prisma.subscription.findFirst.mockResolvedValue({
      userId: 'user-1',
      plan: 'PRO',
      lastStripeEventCreatedAt: new Date(1766500001 * 1000),
    });

    await expect(
      service.handleWebhook(Buffer.from('payload'), 'signature'),
    ).resolves.toEqual({ received: true });

    expect(prisma.subscription.findFirst).toHaveBeenCalled();
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });

});
