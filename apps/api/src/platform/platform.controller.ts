import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { IsBoolean, IsEnum } from 'class-validator';
import type { Request } from 'express';
import { FeedbackStatus, PlatformRole } from '../generated/prisma/client.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';
import { PlatformService } from './platform.service.js';

class UpdateUserManagementDto {
  @IsEnum(PlatformRole)
  platformRole!: PlatformRole;

  @IsBoolean()
  isSuspended!: boolean;
}

class UpdateFeedbackStatusDto {
  @IsEnum(FeedbackStatus)
  status!: FeedbackStatus;
}
const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

@Controller('platform')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('overview')
  overview() {
    return this.platform.overview();
  }

  @Get('performance')
  performance(@Query('days') days = '30') {
    return this.platform.getPerformanceAnalytics(days);
  }

  @Get('financial-report')
  financialReport(@Query('days') days = '30') {
    return this.platform.getFinancialReport(days);
  }

  @Get('health')
  health() {
    return this.platform.health();
  }

  @Get('users')
  users(@Query('search') search = '') {
    return this.platform.listUsers(search);
  }

  @Get('users/:id')
  user(@Param('id') id: string) {
    return this.platform.getUser(id);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id') id: string,
    @Body(validation) dto: UpdateUserManagementDto,
    @Req() request: Request & { userId: string },
  ) {
    return this.platform.updateUserManagement(id, request.userId, dto);
  }

  @Get('companies')
  companies(@Query('search') search = '') {
    return this.platform.listCompanies(search);
  }

  @Get('companies/:id')
  company(@Param('id') id: string) {
    return this.platform.getCompany(id);
  }

  @Get('feedback')
  feedback() {
    return this.platform.listFeedback();
  }

  @Delete('feedback/:id')
  deleteFeedback(@Param('id') id: string) {
    return this.platform.deleteFeedback(id);
  }

  @Patch('feedback/:id')
  updateFeedback(
    @Param('id') id: string,
    @Body(validation) dto: UpdateFeedbackStatusDto,
  ) {
    return this.platform.updateFeedbackStatus(id, dto.status);
  }
}
