import { Body, Controller, Post, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { Request } from 'express';
import { FeedbackCategory } from '../generated/prisma/client.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { FeedbackService } from './feedback.service.js';

class SubmitFeedbackDto {
  @IsInt() @Min(1) @Max(5)
  rating!: number;
  @IsEnum(FeedbackCategory)
  category!: FeedbackCategory;
  @IsOptional() @IsString() @MaxLength(3000)
  comment?: string;
}

const validation = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

@Controller('feedback')
@UseGuards(JwtAuthGuard)
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  submit(@Req() req: Request & { userId: string }, @Body(validation) dto: SubmitFeedbackDto) {
    return this.feedback.submit(req.userId, dto.rating, dto.category, dto.comment);
  }
}
