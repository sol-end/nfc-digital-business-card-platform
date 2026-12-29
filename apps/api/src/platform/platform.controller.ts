import { Body, Controller, Delete, Get, Param, Patch, UseGuards, ValidationPipe } from '@nestjs/common';
import { IsEnum } from 'class-validator';
import { FeedbackStatus } from '../generated/prisma/client.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';
import { PlatformService } from './platform.service.js';

class UpdateFeedbackStatusDto {
  @IsEnum(FeedbackStatus)
  status!: FeedbackStatus;
}
const validation = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller('platform')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('overview')
  overview() { return this.platform.overview(); }

  @Get('health')
  health() { return this.platform.health(); }

  @Get('feedback')
  feedback() { return this.platform.listFeedback(); }

  @Delete('feedback/:id')
  deleteFeedback(@Param('id') id: string) { return this.platform.deleteFeedback(id); }

  @Patch('feedback/:id')
  updateFeedback(@Param('id') id: string, @Body(validation) dto: UpdateFeedbackStatusDto) {
    return this.platform.updateFeedbackStatus(id, dto.status);
  }
}
