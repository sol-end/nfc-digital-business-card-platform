
import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import {
  Prisma,
  AnalyticsEventType,
  LeadSource,
} from '../generated/prisma/client.js';

export type CardInput = {
  slug: string;
  fullName: string;
  jobTitle?: string;
  company?: string;
  bio?: string;
  email?: string;
  phone?: string;
  website?: string;
  imageUrl?: string | null;
  imagePublicId?: string | null;
  isActive?: boolean;
};

@Injectable()
export class CardsService { 
  constructor(private readonly prisma: PrismaService) {}

  private async handleUnique<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This card URL is already taken');
      }
      throw error;
    }
  }

  private async assertCanCreateCard(ownerId: string) {
    const [subscription, activeCardCount] = await Promise.all([
      this.prisma.subscription.findUnique({
        where: { userId: ownerId },
        select: {
          plan: true,
          status: true,
          currentPeriodEnd: true,
        },
      }),
      this.prisma.businessCard.count({
        where: { ownerId, companyId: null, isActive: true },
      }),
    ]);

    const paidAccess =
      subscription?.status === 'ACTIVE' ||
      subscription?.status === 'TRIALING' ||
      (
        subscription?.status === 'CANCELED' &&
        subscription.currentPeriodEnd !== null &&
        subscription.currentPeriodEnd !== undefined &&
        subscription.currentPeriodEnd > new Date()
      );

    const plan = paidAccess ? subscription?.plan : 'FREE';
    const cardLimit = plan === 'FREE' ? 1 : Number.POSITIVE_INFINITY;

    if (activeCardCount >= cardLimit) {
      throw new ForbiddenException(
        'Your Free plan allows one active business card. Upgrade your plan to create more.',
      );
    }
  }

  async create(ownerId: string, data: CardInput) {
    if (data.isActive !== false) {
      await this.assertCanCreateCard(ownerId);
    }

    return this.handleUnique(() =>
      this.prisma.businessCard.create({
        data: { ...data, ownerId },
      }),
    );
  }

  list(ownerId: string) {
    return this.prisma.businessCard.findMany({
      where: { ownerId, companyId: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(ownerId: string, id: string) {
    const card = await this.prisma.businessCard.findFirst({
      where: { id, ownerId, companyId: null },
    });

    if (!card) {
      throw new NotFoundException('Card not found');
    }

    return card;
  }

  async update(
    ownerId: string,
    id: string,
    data: Partial<CardInput>,
  ) {
    return this.handleUnique(async () => {
      if (data.isActive === true) {
        const existingCard = await this.prisma.businessCard.findFirst({
          where: { id, ownerId, companyId: null },
          select: { isActive: true },
        });

        if (!existingCard) {
          throw new NotFoundException('Card not found');
        }

        if (!existingCard.isActive) {
          await this.assertCanCreateCard(ownerId);
        }
      }

      const result = await this.prisma.businessCard.updateMany({
        where: { id, ownerId, companyId: null },
        data,
      });

      if (result.count === 0) {
        throw new NotFoundException('Card not found');
      }

      return this.findOne(ownerId, id);
    });
  }

  async remove(ownerId: string, id: string) {
    // Soft delete: preserves existing leads and analytics.
    const result = await this.prisma.businessCard.updateMany({
      where: { id, ownerId, companyId: null },
      data: { isActive: false },
    });

    if (result.count === 0) {
      throw new NotFoundException('Card not found');
    }

    return { success: true };
  }
 
  async findPublic(slug: string, source?: string, viewerId?: string,) {
    const card = await this.prisma.businessCard.findFirst({
      where: { slug, isActive: true },
      select: {
        slug: true,
        fullName: true,
        jobTitle: true,
        company: true,
        bio: true,
        email: true,
        phone: true,
        website: true,
        imageUrl: true,
        id: true,
        ownerId: true,
        owner: {
          select: {
            subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
          },
        },
        companyWorkspace: {
          select: {
            branding: true,
            owner: {
              select: {
                subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
              },
            },
          },
        },
      },
    });

    if (!card) {
      throw new NotFoundException('Card not found');
     }
    const eventSource =
     source === 'NFC'
     ? LeadSource.NFC
     : source === 'QR'
      ? LeadSource.QR
      : LeadSource.DIRECT;
     
    if (viewerId !== card.ownerId) {
      try {
        await this.prisma.analyticsEvent.create({
          data: {
            cardId: card.id,
            eventType: AnalyticsEventType.PROFILE_VIEW,
            source: eventSource,
          },
        });
            } catch (error) {
              console.error('Failed to record profile view analytics:', error);
              // Analytics must never prevent a public card from loading.
            }
    }

    const billing = card.companyWorkspace?.owner.subscription ?? card.owner?.subscription;
    const paidAccess = (billing?.plan === 'PRO' || billing?.plan === 'BUSINESS') && (
      billing.status === 'ACTIVE' || billing.status === 'TRIALING' ||
      (billing.status === 'CANCELED' && !!billing.currentPeriodEnd && billing.currentPeriodEnd > new Date())
    );
    const rawAccent = card.companyWorkspace?.branding && typeof card.companyWorkspace.branding === 'object'
      ? (card.companyWorkspace.branding as Record<string, unknown>).accentColor
      : undefined;
    const brandAccent = typeof rawAccent === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawAccent)
      ? rawAccent
      : '#22d3ee';
    const rawBackground = card.companyWorkspace?.branding && typeof card.companyWorkspace.branding === 'object'
      ? (card.companyWorkspace.branding as Record<string, unknown>).backgroundColor
      : undefined;
    const brandBackground = typeof rawBackground === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawBackground)
      ? rawBackground
      : null;
    let brandTextColor = 'var(--foreground)';
    let brandMutedColor = 'var(--muted)';
    if (brandBackground) {
      const red = Number.parseInt(brandBackground.slice(1, 3), 16);
      const green = Number.parseInt(brandBackground.slice(3, 5), 16);
      const blue = Number.parseInt(brandBackground.slice(5, 7), 16);
      const luminance = (0.2126 * red) + (0.7152 * green) + (0.0722 * blue);
      brandTextColor = luminance > 150 ? '#0f172a' : '#f8fafc';
      brandMutedColor = luminance > 150 ? '#475569' : '#94a3b8';
    }
    const rawLogo = card.companyWorkspace?.branding && typeof card.companyWorkspace.branding === 'object'
      ? (card.companyWorkspace.branding as Record<string, unknown>).logoUrl
      : undefined;
    let brandLogoUrl: string | null = null;
    if (typeof rawLogo === 'string') {
      try {
        const logoUrl = new URL(rawLogo);
        if (logoUrl.protocol === 'https:') brandLogoUrl = logoUrl.toString();
      } catch { /* Ignore invalid stored logo URLs. */ }
    }
    const rawTemplate = card.companyWorkspace?.branding && typeof card.companyWorkspace.branding === 'object'
      ? (card.companyWorkspace.branding as Record<string, unknown>).template
      : undefined;
    const brandTemplate = typeof rawTemplate === 'string' && ['classic', 'minimal', 'bold'].includes(rawTemplate)
      ? rawTemplate
      : 'classic';
    const rawFont = card.companyWorkspace?.branding && typeof card.companyWorkspace.branding === 'object'
      ? (card.companyWorkspace.branding as Record<string, unknown>).fontFamily
      : undefined;
    const brandFontFamily = rawFont === 'serif' ? 'serif' : 'sans';
    const { id: _id, ownerId: _ownerId, owner: _owner, companyWorkspace: _companyWorkspace, ...publicCard } = card;
    return { ...publicCard, showWatermark: !paidAccess, brandAccent, brandBackground, brandTextColor, brandMutedColor, brandLogoUrl, brandTemplate, brandFontFamily };  
  } 
  async analytics(ownerId: string) {
    const cards = await this.prisma.businessCard.findMany({
      where: { ownerId, companyId: null },
      select: { id: true, slug: true, fullName: true },
    });

    if (cards.length === 0) {
      return {
        totalProfileViews: 0,
        totalLeads: 0,
        trafficSources: {
          NFC: 0,
          QR: 0,
          DIRECT: 0,
        },
        cards: [],
      };
    }

    const cardIds = cards.map((card) => card.id);

    const [views, leads, sourceCounts] = await Promise.all([
      this.prisma.analyticsEvent.groupBy({
        by: ['cardId'],
        where: {
          cardId: { in: cardIds },
          eventType: AnalyticsEventType.PROFILE_VIEW,
        },
        _count: { _all: true },
      }),
      this.prisma.lead.groupBy({
        by: ['cardId'],
        where: { cardId: { in: cardIds } },
        _count: { _all: true },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ['source'],
        where: {
          cardId: { in: cardIds },
          eventType: AnalyticsEventType.PROFILE_VIEW,
        },
        _count: { _all: true },
      }),
    ]);

    const viewCounts = new Map(
      views.map((item) => [item.cardId, item._count._all]),
    );

    const leadCounts = new Map(
      leads.map((item) => [item.cardId, item._count._all]),
    );

    const sourceMap = new Map(
      sourceCounts.map((item) => [item.source, item._count._all]),
    );

    const results = cards.map((card) => ({
      slug: card.slug,
      fullName: card.fullName,
      profileViews: viewCounts.get(card.id) ?? 0,
      leads: leadCounts.get(card.id) ?? 0,
    }));

    return {
      totalProfileViews: results.reduce(
        (sum, card) => sum + card.profileViews,
        0,
      ),
      totalLeads: results.reduce(
        (sum, card) => sum + card.leads,
        0,
      ),
      trafficSources: {
        NFC: sourceMap.get(LeadSource.NFC) ?? 0,
        QR: sourceMap.get(LeadSource.QR) ?? 0,
        DIRECT: sourceMap.get(LeadSource.DIRECT) ?? 0,
      },
      cards: results,
    };
  }

}