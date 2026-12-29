import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { CompanyRole, InvitationStatus, LeadStatus, AnalyticsEventType, LeadSource, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';

const MANAGERS: CompanyRole[] = [CompanyRole.OWNER, CompanyRole.ADMIN];
const SEAT_ROLES: CompanyRole[] = [CompanyRole.ADMIN, CompanyRole.MANAGER, CompanyRole.EMPLOYEE];

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  private slugify(value: string) {
    return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55);
  }

  private hasBusinessAccess(subscription: { plan: string; status: string; currentPeriodEnd: Date | null } | null | undefined) {
    return subscription?.plan === 'BUSINESS' && (
      subscription.status === 'ACTIVE' || subscription.status === 'TRIALING' ||
      (subscription.status === 'CANCELED' && !!subscription.currentPeriodEnd && subscription.currentPeriodEnd > new Date())
    );
  }

  private async requireMembership(companyId: string, userId: string) {
    const membership = await this.prisma.companyMembership.findUnique({
      where: { companyId_userId: { companyId, userId } },
      include: {
        company: { include: { owner: { include: { subscription: true } } } },
      },
    });
    if (!membership) throw new NotFoundException('Company not found');
    if (!this.hasBusinessAccess(membership.company.owner.subscription)) {
      throw new ForbiddenException('The company requires an active Business subscription.');
    }
    return membership;
  }

  private async requireManager(companyId: string, userId: string) {
    const membership = await this.requireMembership(companyId, userId);
    if (!MANAGERS.includes(membership.role)) {
      throw new ForbiddenException('Company owner or admin permission is required');
    }
    return membership;
  }

  private async getScopedUserIds(companyId: string, membership: { userId: string; role: CompanyRole; department: string | null }) {
    if (membership.role === CompanyRole.OWNER || membership.role === CompanyRole.ADMIN) return null;
    if (membership.role === CompanyRole.MANAGER && membership.department) {
      const members = await this.prisma.companyMembership.findMany({
        where: { companyId, department: membership.department },
        select: { userId: true },
      });
      return members.map((member) => member.userId);
    }
    return [membership.userId];
  }


  async create(userId: string, name: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { plan: true, status: true, currentPeriodEnd: true, stripeCustomerId: true, stripeSubscriptionId: true },
    });
    if (!this.hasBusinessAccess(subscription)) {
      throw new ForbiddenException('A current Business subscription is required to create a company workspace.');
    }
    const cleanName = name.trim();
    if (!cleanName) throw new BadRequestException('Company name is required');
    const baseSlug = this.slugify(cleanName);
    if (!baseSlug) throw new BadRequestException('Please provide a valid company name');
    const slug = `${baseSlug}-${randomBytes(3).toString('hex')}`;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const company = await tx.company.create({
          data: {
            name: cleanName,
            slug,
            owner: { connect: { id: userId } },
            stripeCustomerId: subscription?.stripeCustomerId ?? null,
            stripeSubscriptionId: subscription?.stripeSubscriptionId ?? null,
            includedSeats: 10,
            memberships: { create: { user: { connect: { id: userId } }, role: CompanyRole.OWNER } },
          },
          select: {
            id: true, name: true, slug: true, includedSeats: true,
            additionalSeats: true, createdAt: true,
          },
        });
        return { ...company, availableSeats: 10 };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A company with this identity already exists');
      }
      throw error;
    }
  }

  async listForUser(userId: string) {
    const memberships = await this.prisma.companyMembership.findMany({
      where: { userId },
      include: {
        company: {
          include: {
            owner: { include: { subscription: true } },
            _count: { select: { memberships: true, cards: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.filter(({ company }) => this.hasBusinessAccess(company.owner.subscription)).map(({ company, role, department }) => ({
      id: company.id,
      name: company.name,
      slug: company.slug,
      branding: company.branding,
      includedSeats: company.includedSeats,
      additionalSeats: company.additionalSeats,
      memberCount: company._count.memberships,
      cardCount: company._count.cards,
      role,
      department,
    }));
  }

  async getWorkspace(companyId: string, userId: string) {
    const membership = await this.requireMembership(companyId, userId);
    const [members, pendingInvitations, pendingCount, usedSeats] = await Promise.all([
      this.prisma.companyMembership.findMany({
        where: { companyId },
        select: {
          id: true, role: true, department: true, createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      }),
      MANAGERS.includes(membership.role)
        ? this.prisma.companyInvitation.findMany({
            where: { companyId, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } },
            select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve([]),
      this.prisma.companyInvitation.count({
        where: { companyId, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } },
      }),
      this.prisma.companyMembership.count({
        where: { companyId, role: { in: SEAT_ROLES } },
      }),
    ]);
    const { company } = membership;
    return {
      id: company.id,
      name: company.name,
      slug: company.slug,
      branding: company.branding,
      includedSeats: company.includedSeats,
      additionalSeats: company.additionalSeats,
      usedSeats,
      pendingSeats: pendingCount,
      availableSeats: Math.max(0, company.includedSeats + company.additionalSeats - usedSeats - pendingCount),
      role: membership.role,
      members,
      pendingInvitations,
    };
  }

  async updateBranding(companyId: string, userId: string, name: string | undefined, branding: Record<string, unknown> | undefined) {
    await this.requireManager(companyId, userId);
    const data: Prisma.CompanyUpdateInput = {};
    if (name !== undefined) {
      const cleanName = name.trim();
      if (!cleanName) throw new BadRequestException('Company name cannot be empty');
      data.name = cleanName;
    }
    if (branding !== undefined) {
      const allowedKeys = new Set(['accentColor', 'backgroundColor', 'logoUrl', 'template', 'fontFamily', 'employeeEditableFields']);
      if (Object.keys(branding).some((key) => !allowedKeys.has(key))) {
        throw new BadRequestException('Unsupported company branding field');
      }
      const cleanBranding: Record<string, string | null | string[]> = {};
      for (const key of ['accentColor', 'backgroundColor'] as const) {
        const value = branding[key];
        if (value !== undefined) {
          if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
            throw new BadRequestException(`${key} must be a six-digit hex color`);
          }
          cleanBranding[key] = value;
        }
      }
      if (branding.logoUrl !== undefined) {
        if (branding.logoUrl === null || branding.logoUrl === '') {
          cleanBranding.logoUrl = null;
        } else if (typeof branding.logoUrl === 'string') {
          let logo: URL;
          try { logo = new URL(branding.logoUrl); } catch { throw new BadRequestException('Company logo must be a valid HTTPS URL'); }
          if (logo.protocol !== 'https:') throw new BadRequestException('Company logo must use HTTPS');
          cleanBranding.logoUrl = logo.toString();
        } else {
          throw new BadRequestException('Company logo must be a valid HTTPS URL');
        }
      }
      if (branding.template !== undefined) {
        if (typeof branding.template !== 'string' || !['classic', 'minimal', 'bold'].includes(branding.template)) {
          throw new BadRequestException('Unsupported company card template');
        }
        cleanBranding.template = branding.template;
      }
      if (branding.fontFamily !== undefined) {
        if (typeof branding.fontFamily !== 'string' || !['sans', 'serif'].includes(branding.fontFamily)) {
          throw new BadRequestException('Unsupported company font family');
        }
        cleanBranding.fontFamily = branding.fontFamily;
      }
      if (branding.employeeEditableFields !== undefined) {
        const allowedFields = ['fullName', 'jobTitle', 'bio', 'email', 'phone', 'website'];
        if (!Array.isArray(branding.employeeEditableFields) || branding.employeeEditableFields.some((field) => typeof field !== 'string' || !allowedFields.includes(field))) {
          throw new BadRequestException('Employee-editable fields contain an unsupported field');
        }
        cleanBranding.employeeEditableFields = branding.employeeEditableFields as string[];
      }
      data.branding = cleanBranding as Prisma.InputJsonValue;
    }
    const updated = await this.prisma.company.update({
      where: { id: companyId },
      data,
      select: { id: true, name: true, slug: true, branding: true, updatedAt: true },
    });
    if (name !== undefined) {
      await this.prisma.businessCard.updateMany({
        where: { companyId },
        data: { company: updated.name },
      });
    }
    return updated;
  }

  async invite(companyId: string, userId: string, email: string, role: CompanyRole) {
    const actor = await this.requireManager(companyId, userId);
    if (role === CompanyRole.OWNER) throw new BadRequestException('Owner role cannot be assigned by invitation');
    if (actor.role === CompanyRole.ADMIN && role === CompanyRole.ADMIN) {
      throw new ForbiddenException('Only the company owner can invite another admin');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const invitedUser = await this.prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } });
    if (invitedUser) {
      const existing = await this.prisma.companyMembership.findUnique({
        where: { companyId_userId: { companyId, userId: invitedUser.id } },
        select: { id: true },
      });
      if (existing) throw new ConflictException('This person is already a company member');
    }
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const company = await tx.company.findUnique({
          where: { id: companyId },
          select: {
            name: true, includedSeats: true, additionalSeats: true,
            owner: { select: { subscription: { select: { plan: true, status: true, currentPeriodEnd: true } } } },
          },
        });
        if (!company) throw new NotFoundException('Company not found');
        if (!this.hasBusinessAccess(company.owner.subscription)) {
          throw new ForbiddenException('The company requires an active Business subscription.');
        }
        const [used, pending, existingPending] = await Promise.all([
          tx.companyMembership.count({ where: { companyId, role: { in: SEAT_ROLES } } }),
          tx.companyInvitation.count({ where: { companyId, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } } }),
          tx.companyInvitation.findFirst({ where: { companyId, email: normalizedEmail, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } }, select: { id: true } }),
        ]);
        if (existingPending) throw new ConflictException('A pending invitation already exists for this email');
        if (used + pending >= company.includedSeats + company.additionalSeats) {
          throw new ForbiddenException('This company has reached its seat allocation. Add seats before inviting another employee.');
        }
        const createdInvitation = await tx.companyInvitation.create({
          data: {
            companyId, email: normalizedEmail, role,
            tokenHash, expiresAt, invitedById: userId,
          } as Prisma.CompanyInvitationUncheckedCreateInput,
          select: { id: true, email: true, role: true, expiresAt: true },
        });
        return { invitation: createdInvitation, companyName: company.name };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.EMAIL_FROM;
      if (apiKey && from) {
        const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';
        const invitationUrl = `${frontendUrl}/dashboard/company#invite=${encodeURIComponent(rawToken)}`;
        const htmlEscapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        const safeCompanyName = created.companyName.replace(/[&<>"']/g, (char) => htmlEscapes[char] ?? char);
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from,
              to: [normalizedEmail],
              subject: `You're invited to join ${created.companyName} on NFCConnect`,
              html: `<p>You have been invited to join <strong>${safeCompanyName}</strong> on NFCConnect.</p><p><a href="${invitationUrl}">Accept your company invitation</a></p><p>This invitation expires in seven days and must be accepted using ${normalizedEmail}.</p>`,
            }),
            signal: AbortSignal.timeout(10_000),
          });
          if (response.ok) {
            return { invitation: created.invitation, delivery: 'email', note: 'Invitation email sent.' };
          }
        } catch {
          // Fall back to one-time manual delivery if the provider is unavailable.
        }
      }
      return {
        invitation: created.invitation,
        invitationToken: rawToken,
        delivery: 'manual',
        note: 'Email delivery is not configured or could not be completed. Share this one-time token privately.',
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Invitation token collision. Please retry.');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Seat allocation changed during this request. Please retry.');
      }
      throw error;
    }
  }

  async acceptInvitation(userId: string, token: string) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    try {
      return await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.companyInvitation.findUnique({ where: { tokenHash } });
      if (!invitation || invitation.status !== InvitationStatus.PENDING || invitation.role === CompanyRole.OWNER) {
        throw new NotFoundException('Invitation is invalid or no longer available');
      }
      if (invitation.expiresAt <= new Date()) {
        throw new BadRequestException('This invitation has expired');
      }
      const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
      if (!user || user.email.toLowerCase() !== invitation.email.toLowerCase()) {
        throw new ForbiddenException('Sign in with the email address this invitation was sent to');
      }
      const company = await tx.company.findUnique({
        where: { id: invitation.companyId },
        include: { owner: { include: { subscription: true } } },
      });
      if (!company) throw new NotFoundException('Company no longer exists');
      if (!this.hasBusinessAccess(company.owner.subscription)) {
        throw new ForbiddenException('The company requires an active Business subscription.');
      }
      const used = await tx.companyMembership.count({ where: { companyId: invitation.companyId, role: { in: SEAT_ROLES } } });
      if (used >= company.includedSeats + company.additionalSeats) {
        throw new ForbiddenException('The company no longer has an available seat');
      }
      const membership = await tx.companyMembership.upsert({
        where: { companyId_userId: { companyId: invitation.companyId, userId } },
        create: { companyId: invitation.companyId, userId, role: invitation.role },
        update: { role: invitation.role },
        select: { id: true, companyId: true, userId: true, role: true },
      });
      await tx.companyInvitation.update({ where: { id: invitation.id }, data: { status: InvitationStatus.ACCEPTED } });
      return { success: true, membership };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('This invitation or seat allocation changed during acceptance. Please retry.');
      }
      throw error;
    }
  }

  async updateMember(
    companyId: string,
    actorId: string,
    membershipId: string,
    role: CompanyRole,
    department?: string | null,
  ) {
    const actor = await this.requireManager(companyId, actorId);
    const target = await this.prisma.companyMembership.findFirst({ where: { id: membershipId, companyId } });
    if (!target) throw new NotFoundException('Member not found');
    if (target.role === CompanyRole.OWNER || role === CompanyRole.OWNER) {
      throw new ForbiddenException('Company ownership cannot be changed through member-role editing');
    }
    if (actor.role === CompanyRole.ADMIN && (target.role === CompanyRole.ADMIN || role === CompanyRole.ADMIN)) {
      throw new ForbiddenException('Only the company owner can assign or change admin access');
    }
    return this.prisma.companyMembership.update({
      where: { id: membershipId },
      data: {
        role,
        ...(department !== undefined ? { department: department?.trim() || null } : {}),
      },
      select: { id: true, role: true, department: true, user: { select: { id: true, name: true, email: true } } },
    });
  }

  async removeMember(companyId: string, actorId: string, membershipId: string) {
    const actor = await this.requireManager(companyId, actorId);
    const target = await this.prisma.companyMembership.findFirst({ where: { id: membershipId, companyId } });
    if (!target) throw new NotFoundException('Member not found');
    if (target.role === CompanyRole.OWNER) throw new ForbiddenException('The company owner cannot be removed');
    if (actor.role === CompanyRole.ADMIN && target.role === CompanyRole.ADMIN) {
      throw new ForbiddenException('Only the company owner can remove another admin');
    }
    await this.prisma.companyMembership.delete({ where: { id: membershipId } });
    // Company-owned cards and their lead/analytics history remain in the company workspace.
    await this.prisma.businessCard.updateMany({
      where: { companyId, assignedToUserId: target.userId },
      data: { assignedToUserId: null },
    });
    return { success: true, retainedCompanyCards: true };
  }



  async companyAnalytics(companyId: string, userId: string) {
    const membership = await this.requireMembership(companyId, userId);
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    const scope = { companyId, ...(scopedUserIds ? { assignedToUserId: { in: scopedUserIds } } : {}) };
    const cards = await this.prisma.businessCard.findMany({
      where: scope,
      select: { id: true, slug: true, fullName: true },
    });
    if (!cards.length) {
      return { totalProfileViews: 0, totalLeads: 0, trafficSources: { NFC: 0, QR: 0, DIRECT: 0 }, cards: [] };
    }
    const cardIds = cards.map((card) => card.id);
    const [views, leads, sources] = await Promise.all([
      this.prisma.analyticsEvent.groupBy({ by: ['cardId'], where: { cardId: { in: cardIds }, eventType: AnalyticsEventType.PROFILE_VIEW }, _count: { _all: true } }),
      this.prisma.lead.groupBy({ by: ['cardId'], where: { cardId: { in: cardIds } }, _count: { _all: true } }),
      this.prisma.analyticsEvent.groupBy({ by: ['source'], where: { cardId: { in: cardIds }, eventType: AnalyticsEventType.PROFILE_VIEW }, _count: { _all: true } }),
    ]);
    const viewMap = new Map(views.map((item) => [item.cardId, item._count._all]));
    const leadMap = new Map(leads.map((item) => [item.cardId, item._count._all]));
    const sourceMap = new Map(sources.map((item) => [item.source, item._count._all]));
    const results = cards.map((card) => ({
      slug: card.slug, fullName: card.fullName,
      profileViews: viewMap.get(card.id) ?? 0,
      leads: leadMap.get(card.id) ?? 0,
    }));
    return {
      totalProfileViews: results.reduce((sum, card) => sum + card.profileViews, 0),
      totalLeads: results.reduce((sum, card) => sum + card.leads, 0),
      trafficSources: {
        NFC: sourceMap.get(LeadSource.NFC) ?? 0,
        QR: sourceMap.get(LeadSource.QR) ?? 0,
        DIRECT: sourceMap.get(LeadSource.DIRECT) ?? 0,
      },
      cards: results,
    };
  }

  async listCompanyLeads(companyId: string, userId: string) {
    const membership = await this.requireMembership(companyId, userId);
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    return this.prisma.lead.findMany({
      where: {
        card: {
          companyId,
          ...(scopedUserIds ? { assignedToUserId: { in: scopedUserIds } } : {}),
        },
      },
      select: {
        id: true, name: true, email: true, phone: true, message: true,
        status: true, source: true, createdAt: true,
        card: { select: { slug: true, fullName: true, company: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async updateCompanyLeadStatus(companyId: string, userId: string, leadId: string, status: LeadStatus) {
    const membership = await this.requireMembership(companyId, userId);
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    const result = await this.prisma.lead.updateMany({
      where: {
        id: leadId,
        card: { companyId, ...(scopedUserIds ? { assignedToUserId: { in: scopedUserIds } } : {}) },
      },
      data: { status },
    });
    if (!result.count) throw new NotFoundException('Lead not found');
    return { success: true };
  }

  async listCompanyCards(companyId: string, userId: string) {
    const membership = await this.requireMembership(companyId, userId);
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    const cards = await this.prisma.businessCard.findMany({
      where: { companyId, ...(scopedUserIds ? { assignedToUserId: { in: scopedUserIds } } : {}) },
      select: {
        id: true, slug: true, fullName: true, jobTitle: true, company: true,
        email: true, phone: true, website: true, imageUrl: true, isActive: true,
        assignedToUserId: true,
        assignedTo: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return cards.map((card) => ({
      ...card,
      canDeactivate: !scopedUserIds || (card.assignedToUserId !== null && scopedUserIds.includes(card.assignedToUserId)),
    }));
  }

  async createCompanyCard(
    companyId: string,
    userId: string,
    data: { slug: string; fullName: string; jobTitle?: string; bio?: string; email?: string; phone?: string; website?: string; assignedToUserId?: string },
  ) {
    const actor = await this.requireMembership(companyId, userId);
    const targetUserId = data.assignedToUserId ?? userId;
    if (actor.role === CompanyRole.EMPLOYEE && targetUserId !== userId) {
      throw new ForbiddenException('Employees can create cards only for themselves');
    }
    if (actor.role === CompanyRole.MANAGER) {
      const scopedUserIds = await this.getScopedUserIds(companyId, actor);
      if (!scopedUserIds?.includes(targetUserId)) {
        throw new ForbiddenException('Managers can assign cards only within their department');
      }
    }
    const target = await this.prisma.companyMembership.findUnique({
      where: { companyId_userId: { companyId, userId: targetUserId } },
      select: { userId: true },
    });
    if (!target) throw new BadRequestException('The assigned person must be a member of this company');
    const company = actor.company;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingCard = await tx.businessCard.findFirst({
          where: { companyId, assignedToUserId: targetUserId, isActive: true },
          select: { id: true },
        });
        if (existingCard) throw new ConflictException('This team member already has an active company card');
        return tx.businessCard.create({
          data: {
            // Company ownership is anchored to the company owner, not the creator/assignee.
            // Removing or deleting an employee therefore cannot cascade-delete company data.
            ownerId: company.ownerId,
            companyId,
            assignedToUserId: targetUserId,
            slug: data.slug,
            fullName: data.fullName.trim(),
            jobTitle: data.jobTitle?.trim() || null,
            company: company.name,
            bio: data.bio?.trim() || null,
            email: data.email?.trim().toLowerCase() || null,
            phone: data.phone?.trim() || null,
            website: data.website?.trim() || null,
          },
          select: {
            id: true, slug: true, fullName: true, jobTitle: true, company: true,
            email: true, phone: true, website: true, isActive: true,
            assignedTo: { select: { id: true, name: true, email: true } },
          },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This public card URL is already in use');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('This member already received a card in a concurrent request. Please refresh.');
      }
      throw error;
    }
  }

  async updateCompanyCard(
    companyId: string,
    userId: string,
    cardId: string,
    data: { fullName?: string; jobTitle?: string | null; bio?: string | null; email?: string | null; phone?: string | null; website?: string | null; isActive?: boolean; assignedToUserId?: string | null },
  ) {
    const membership = await this.requireMembership(companyId, userId);
    const card = await this.prisma.businessCard.findFirst({ where: { id: cardId, companyId } });
    if (!card) throw new NotFoundException('Company card not found');
    if (membership.role === CompanyRole.EMPLOYEE) {
      const defaultEditableFields = ['fullName', 'jobTitle', 'bio', 'email', 'phone', 'website'];
      const rawEditable = membership.company.branding && typeof membership.company.branding === 'object'
        ? (membership.company.branding as Record<string, unknown>).employeeEditableFields
        : undefined;
      const editableFields = Array.isArray(rawEditable)
        ? new Set(rawEditable.filter((field): field is string => typeof field === 'string'))
        : new Set(defaultEditableFields);
      const requestedFields = defaultEditableFields.filter((field) => data[field as keyof typeof data] !== undefined);
      if (requestedFields.some((field) => !editableFields.has(field))) {
        throw new ForbiddenException('Your company administrator has locked one or more profile fields');
      }
      if (data.isActive !== undefined || data.assignedToUserId !== undefined) {
        throw new ForbiddenException('Employees cannot change card status or assignment');
      }
    }
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    if (scopedUserIds && (card.assignedToUserId === null || !scopedUserIds.includes(card.assignedToUserId))) {
      throw new ForbiddenException('You can edit only cards assigned within your access scope');
    }
    if (data.assignedToUserId !== undefined) {
      if (membership.role !== CompanyRole.OWNER && membership.role !== CompanyRole.ADMIN) {
        throw new ForbiddenException('Only the company owner or admin can reassign cards');
      }
      if (data.assignedToUserId !== null) {
        const target = await this.prisma.companyMembership.findUnique({
          where: { companyId_userId: { companyId, userId: data.assignedToUserId } },
          select: { userId: true },
        });
        if (!target) throw new BadRequestException('The assigned person must be a member of this company');
        const assignedCard = await this.prisma.businessCard.findFirst({
          where: { companyId, assignedToUserId: data.assignedToUserId, isActive: true, id: { not: cardId } },
          select: { id: true },
        });
        if (assignedCard) throw new ConflictException('This team member already has an active company card');
      }
    }
    const result = await this.prisma.businessCard.updateMany({
      where: { id: cardId, companyId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName.trim() } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.email !== undefined ? { email: data.email?.trim().toLowerCase() || null } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.website !== undefined ? { website: data.website } : {}),
        ...(data.isActive !== undefined && membership.role !== CompanyRole.EMPLOYEE ? { isActive: data.isActive } : {}),
        ...(data.assignedToUserId !== undefined ? { assignedToUserId: data.assignedToUserId } : {}),
      },
    });
    if (!result.count) throw new NotFoundException('Company card not found');
    return this.prisma.businessCard.findUnique({
      where: { id: cardId },
      select: { id: true, slug: true, fullName: true, jobTitle: true, company: true, email: true, phone: true, website: true, isActive: true },
    });
  }

  async deactivateCompanyCard(companyId: string, userId: string, cardId: string) {
    const membership = await this.requireMembership(companyId, userId);
    const card = await this.prisma.businessCard.findFirst({ where: { id: cardId, companyId } });
    if (!card) throw new NotFoundException('Company card not found');
    const scopedUserIds = await this.getScopedUserIds(companyId, membership);
    if (scopedUserIds && (card.assignedToUserId === null || !scopedUserIds.includes(card.assignedToUserId))) {
      throw new ForbiddenException('You cannot deactivate a card outside your access scope');
    }
    await this.prisma.businessCard.update({ where: { id: cardId }, data: { isActive: false } });
    return { success: true, retainedHistory: true };
  }

  async revokeInvitation(companyId: string, userId: string, invitationId: string) {
    await this.requireManager(companyId, userId);
    const result = await this.prisma.companyInvitation.updateMany({
      where: { id: invitationId, companyId, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.REVOKED },
    });
    if (!result.count) throw new NotFoundException('Pending invitation not found');
    return { success: true };
  }
}
