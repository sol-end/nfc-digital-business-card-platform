import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';

import { CardsController } from './cards.controller.js';
import { CardImagesController } from './card-images.controller.js';
import { CloudinaryService } from './cloudinary.service.js';
import { CardsService } from './cards.service.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [CardsController, CardImagesController],
  providers: [CardsService, CloudinaryService, OptionalJwtAuthGuard],
})
export class CardsModule {}
