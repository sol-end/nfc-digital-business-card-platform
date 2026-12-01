import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';

import { CardsController } from './cards.controller.js';
import { CardsService } from './cards.service.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [CardsController],
  providers: [CardsService, OptionalJwtAuthGuard],
})
export class CardsModule {}
