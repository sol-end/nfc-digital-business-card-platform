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
