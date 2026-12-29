import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { BillingService } from './billing.service.js';

class CheckoutDto {
  @IsString()
  @IsIn(['PRO', 'BUSINESS'])
  plan!: 'PRO' | 'BUSINESS';

  @IsString()
  @IsIn(['month', 'year'])
  interval!: 'month' | 'year';
}


class CompanySeatCheckoutDto {
  @IsUUID()
  companyId!: string;

  @IsInt() @Min(1) @Max(1000)
  quantity!: number;

  @IsString() @IsIn(['month', 'year'])
  interval!: 'month' | 'year';
}

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @UseGuards(JwtAuthGuard)
  @Post('checkout')
  checkout(
    @Req() request: Request & { userId: string },
    @Body() dto: CheckoutDto,
  ) {
    return this.billing.createCheckoutSession(
      request.userId,
      dto.plan,
      dto.interval,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('company-seats')
  companySeats(
    @Req() request: Request & { userId: string },
    @Body() dto: CompanySeatCheckoutDto,
  ) {
    return this.billing.createCompanySeatCheckoutSession(
      request.userId,
      dto.companyId,
      dto.quantity,
      dto.interval,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('portal')
  portal(@Req() request: Request & { userId: string }) {
    return this.billing.createPortalSession(request.userId);
  }

  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.billing.handleWebhook(request.rawBody, signature);
  }
}
