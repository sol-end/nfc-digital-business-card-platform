import { jest } from '@jest/globals';
import { AnalyticsEventType, LeadSource } from '../generated/prisma/client.js';
import { CardsService } from './cards.service.js';
import type { PrismaService } from '../database/prisma.service.js';

describe('CardsService.findPublic analytics', () => {
  let service: CardsService;

  const card = {
    id: 'card-123',
    ownerId: 'owner-123',
    slug: 'test-card',
    fullName: 'Test Owner',
    jobTitle: 'Engineer',
    company: 'Example',
    bio: 'Test bio',
    email: 'owner@example.com',
    phone: '2025550100',
    website: 'https://example.com',
  };

  const prisma = {
    businessCard: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    analyticsEvent: {
      create: jest.fn(),
      groupBy: jest.fn(),
    },
    lead: {
      groupBy: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.businessCard.findFirst.mockResolvedValue(card);
    prisma.businessCard.findMany.mockResolvedValue([
      {
        id: 'card-123',
        slug: 'test-card',
        fullName: 'Test Owner',
      },
    ]);
    prisma.analyticsEvent.create.mockResolvedValue({});
    prisma.analyticsEvent.groupBy.mockResolvedValue([]);
    prisma.lead.groupBy.mockResolvedValue([]);
    service = new CardsService(prisma as unknown as PrismaService);
  });

  it('does not count a visit from the authenticated card owner', async () => {
    const result = await service.findPublic('test-card', 'DIRECT', 'owner-123');

    expect(prisma.analyticsEvent.create).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty('id');
    expect(result).not.toHaveProperty('ownerId');
    expect(result.slug).toBe('test-card');
  });

  it('counts a visit from a different authenticated user', async () => {
    await service.findPublic('test-card', 'DIRECT', 'visitor-456');

    expect(prisma.analyticsEvent.create).toHaveBeenCalledWith({
      data: {
        cardId: 'card-123',
        eventType: AnalyticsEventType.PROFILE_VIEW,
        source: LeadSource.DIRECT,
      },
    });
  });

  it('counts an anonymous visit', async () => {
    await service.findPublic('test-card');

    expect(prisma.analyticsEvent.create).toHaveBeenCalledWith({
      data: {
        cardId: 'card-123',
        eventType: AnalyticsEventType.PROFILE_VIEW,
        source: LeadSource.DIRECT,
      },
    });
  });

  it('records NFC visits with the NFC source', async () => {
    await service.findPublic('test-card', 'NFC');

    expect(prisma.analyticsEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        source: LeadSource.NFC,
      }),
    });
  });

  it('records QR visits with the QR source', async () => {
    await service.findPublic('test-card', 'QR');

    expect(prisma.analyticsEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        source: LeadSource.QR,
      }),
    });
  });

  it('still returns the public card if analytics recording fails', async () => {
    prisma.analyticsEvent.create.mockRejectedValue(
      new Error('Analytics database unavailable'),
    );

    const result = await service.findPublic('test-card');

    expect(result.slug).toBe('test-card');
  });
});


describe('CardsService.analytics', () => {
  let service: CardsService;

  const prisma = {
    businessCard: {
      findMany: jest.fn(),
    },
    analyticsEvent: {
      groupBy: jest.fn(),
    },
    lead: {
      groupBy: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prisma.businessCard.findMany.mockResolvedValue([
      {
        id: 'card-123',
        slug: 'test-card',
        fullName: 'Test Owner',
      },
    ]);

    prisma.analyticsEvent.groupBy.mockResolvedValue([]);
    prisma.lead.groupBy.mockResolvedValue([]);

    service = new CardsService(prisma as unknown as PrismaService);
  });

  it('returns profile views, leads, and traffic-source totals', async () => {
    prisma.analyticsEvent.groupBy
      .mockResolvedValueOnce([
        {
          cardId: 'card-123',
          _count: { _all: 12 },
        },
      ])
      .mockResolvedValueOnce([
        {
          source: LeadSource.NFC,
          _count: { _all: 5 },
        },
        {
          source: LeadSource.QR,
          _count: { _all: 4 },
        },
        {
          source: LeadSource.DIRECT,
          _count: { _all: 3 },
        },
      ]);

    prisma.lead.groupBy.mockResolvedValue([
      {
        cardId: 'card-123',
        _count: { _all: 2 },
      },
    ]);

    const result = await service.analytics('owner-123');

    expect(result).toEqual({
      totalProfileViews: 12,
      totalLeads: 2,
      trafficSources: {
        NFC: 5,
        QR: 4,
        DIRECT: 3,
      },
      cards: [
        {
          slug: 'test-card',
          fullName: 'Test Owner',
          profileViews: 12,
          leads: 2,
        },
      ],
    });
  });

  it('returns zero for traffic sources without visits', async () => {
    const result = await service.analytics('owner-123');

    expect(result.trafficSources).toEqual({
      NFC: 0,
      QR: 0,
      DIRECT: 0,
    });
  });

  it('returns zero totals when the owner has no cards', async () => {
    prisma.businessCard.findMany.mockResolvedValue([]);

    const result = await service.analytics('owner-123');

    expect(result).toEqual({
      totalProfileViews: 0,
      totalLeads: 0,
      trafficSources: {
        NFC: 0,
        QR: 0,
        DIRECT: 0,
      },
      cards: [],
    });

    expect(prisma.analyticsEvent.groupBy).not.toHaveBeenCalled();
    expect(prisma.lead.groupBy).not.toHaveBeenCalled();
  });
});

describe('CardsService subscription limits', () => {
  let service: CardsService;

  const prisma = {
    subscription: {
      findUnique: jest.fn(),
    },
    businessCard: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const cardInput = {
    slug: 'second-card',
    fullName: 'Test Owner',
    email: 'owner@example.com',
    website: 'https://example.com',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prisma.subscription.findUnique.mockResolvedValue({
      plan: 'FREE',
      status: 'FREE',
      currentPeriodEnd: null,
    });

    prisma.businessCard.count.mockResolvedValue(0);
    prisma.businessCard.create.mockResolvedValue({
      id: 'new-card',
      ...cardInput,
      ownerId: 'owner-123',
    });

    prisma.businessCard.findFirst.mockResolvedValue({
      isActive: false,
    });

    prisma.businessCard.updateMany.mockResolvedValue({ count: 1 });

    service = new CardsService(prisma as unknown as PrismaService);
  });

  it('allows a Free user to create their first active card', async () => {
    const result = await service.create('owner-123', cardInput);

    expect(result.id).toBe('new-card');
    expect(prisma.businessCard.count).toHaveBeenCalledWith({
      where: { ownerId: 'owner-123', companyId: null, isActive: true },
    });
    expect(prisma.businessCard.create).toHaveBeenCalled();
  });

  it('blocks a Free user from creating a second active card', async () => {
    prisma.businessCard.count.mockResolvedValue(1);

    await expect(
      service.create('owner-123', cardInput),
    ).rejects.toThrow(
      'Your Free plan allows one active business card. Upgrade your plan to create more.',
    );

    expect(prisma.businessCard.create).not.toHaveBeenCalled();
  });

  it.each(['PRO', 'BUSINESS'])(
    'allows a user with an active %s subscription to create additional cards',
    async (plan) => {
      prisma.subscription.findUnique.mockResolvedValue({
        plan,
        status: 'ACTIVE',
        currentPeriodEnd: null,
      });

      prisma.businessCard.count.mockResolvedValue(5);

      const result = await service.create('owner-123', cardInput);

      expect(result.id).toBe('new-card');
      expect(prisma.businessCard.create).toHaveBeenCalled();
    },
  );

  it.each(['PRO', 'BUSINESS'])(
    'applies Free limits to a past-due %s subscription',
    async (plan) => {
      prisma.subscription.findUnique.mockResolvedValue({
        plan,
        status: 'PAST_DUE',
        currentPeriodEnd: null,
      });

      prisma.businessCard.count.mockResolvedValue(1);

      await expect(
        service.create('owner-123', cardInput),
      ).rejects.toThrow('Your Free plan allows one active business card');

      expect(prisma.businessCard.create).not.toHaveBeenCalled();
    },
  );

  it('applies Free limits when a canceled subscription period has expired', async () => {
    prisma.subscription.findUnique.mockResolvedValue({
      plan: 'PRO',
      status: 'CANCELED',
      currentPeriodEnd: new Date('2020-01-01T00:00:00.000Z'),
    });

    prisma.businessCard.count.mockResolvedValue(1);

    await expect(
      service.create('owner-123', cardInput),
    ).rejects.toThrow('Your Free plan allows one active business card');

    expect(prisma.businessCard.create).not.toHaveBeenCalled();
  });

  it('blocks reactivation when a Free user already has one active card', async () => {
    prisma.businessCard.count.mockResolvedValue(1);

    await expect(
      service.update('owner-123', 'inactive-card', { isActive: true }),
    ).rejects.toThrow('Your Free plan allows one active business card');

    expect(prisma.businessCard.updateMany).not.toHaveBeenCalled();
  });
});
