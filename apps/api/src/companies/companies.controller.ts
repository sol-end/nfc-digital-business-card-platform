import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsEmail, IsEnum, IsObject, IsOptional, IsString, IsUrl, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import type { Request } from 'express';
import { CompanyRole, LeadStatus } from '../generated/prisma/client.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CompaniesService } from './companies.service.js';

const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

type AuthRequest = Request & { userId: string };

class CreateCompanyDto {
  @IsString() @MinLength(2) @MaxLength(120)
  name!: string;
}

class InviteMemberDto {
  @IsEmail()
  email!: string;

  @IsEnum(CompanyRole)
  role!: CompanyRole;
}


class UpdateCompanyMemberDto {
  @IsEnum(CompanyRole)
  role!: CompanyRole;
  @IsOptional() @IsString() @MaxLength(80)
  department?: string | null;
}

class AcceptInvitationDto {
  @IsString() @MinLength(20) @MaxLength(200)
  token!: string;
}


class CreateCompanyCardDto {
  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(80)
  slug!: string;
  @IsString() @MinLength(1) @MaxLength(120)
  fullName!: string;
  @IsOptional() @IsString() @MaxLength(120)
  jobTitle?: string;
  @IsOptional() @IsString() @MaxLength(2000)
  bio?: string;
  @IsOptional() @IsEmail()
  email?: string;
  @IsOptional() @IsString() @MaxLength(40)
  phone?: string;
  @IsOptional() @IsUrl({ require_protocol: true, protocols: ['https'] })
  website?: string;
  @IsOptional() @IsUUID()
  assignedToUserId?: string;
}

class UpdateCompanyCardDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120)
  fullName?: string;
  @IsOptional() @IsString() @MaxLength(120)
  jobTitle?: string | null;
  @IsOptional() @IsString() @MaxLength(2000)
  bio?: string | null;
  @IsOptional() @IsEmail()
  email?: string | null;
  @IsOptional() @IsString() @MaxLength(40)
  phone?: string | null;
  @IsOptional() @IsUrl({ require_protocol: true, protocols: ['https'] })
  website?: string | null;
  @IsOptional() @IsBoolean()
  isActive?: boolean;
  @IsOptional() @IsUUID()
  assignedToUserId?: string | null;
}


class UpdateCompanyLeadDto {
  @IsEnum(LeadStatus)
  status!: LeadStatus;
}

class UpdateBrandingDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  name?: string;

  @IsOptional() @IsObject()
  branding?: Record<string, unknown>;
}

@Controller('companies')
@UseGuards(JwtAuthGuard)
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post()
  create(@Req() req: AuthRequest, @Body(validation) dto: CreateCompanyDto) {
    return this.companies.create(req.userId, dto.name);
  }

  @Get()
  list(@Req() req: AuthRequest) {
    return this.companies.listForUser(req.userId);
  }

  @Get(':id')
  getWorkspace(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.companies.getWorkspace(id, req.userId);
  }

  @Get(':id/analytics')
  companyAnalytics(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.companies.companyAnalytics(id, req.userId);
  }

  @Get(':id/leads')
  listCompanyLeads(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.companies.listCompanyLeads(id, req.userId);
  }

  @Patch(':id/leads/:leadId')
  updateCompanyLead(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('leadId') leadId: string,
    @Body(validation) dto: UpdateCompanyLeadDto,
  ) {
    return this.companies.updateCompanyLeadStatus(id, req.userId, leadId, dto.status);
  }

  @Get(':id/cards')
  listCompanyCards(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.companies.listCompanyCards(id, req.userId);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/cards')
  createCompanyCard(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body(validation) dto: CreateCompanyCardDto,
  ) {
    return this.companies.createCompanyCard(id, req.userId, dto);
  }

  @Patch(':id/cards/:cardId')
  updateCompanyCard(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('cardId') cardId: string,
    @Body(validation) dto: UpdateCompanyCardDto,
  ) {
    return this.companies.updateCompanyCard(id, req.userId, cardId, dto);
  }

  @Delete(':id/cards/:cardId')
  deactivateCompanyCard(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('cardId') cardId: string,
  ) {
    return this.companies.deactivateCompanyCard(id, req.userId, cardId);
  }

  @Patch(':id/branding')
  updateBranding(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body(validation) dto: UpdateBrandingDto,
  ) {
    return this.companies.updateBranding(id, req.userId, dto.name, dto.branding);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':id/invitations')
  invite(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body(validation) dto: InviteMemberDto,
  ) {
    return this.companies.invite(id, req.userId, dto.email, dto.role);
  }

  @Post('accept-invitation')
  acceptInvitation(@Req() req: AuthRequest, @Body(validation) dto: AcceptInvitationDto) {
    return this.companies.acceptInvitation(req.userId, dto.token);
  }

  @Patch(':id/members/:membershipId')
  updateMember(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @Body(validation) dto: UpdateCompanyMemberDto,
  ) {
    return this.companies.updateMember(id, req.userId, membershipId, dto.role, dto.department);
  }

  @Delete(':id/members/:membershipId')
  removeMember(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
  ) {
    return this.companies.removeMember(id, req.userId, membershipId);
  }

  @Delete(':id/invitations/:invitationId')
  revokeInvitation(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Param('invitationId') invitationId: string,
  ) {
    return this.companies.revokeInvitation(id, req.userId, invitationId);
  }
}
