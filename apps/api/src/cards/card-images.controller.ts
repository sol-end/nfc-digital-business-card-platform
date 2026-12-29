import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsString, IsUrl, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { CardsService } from './cards.service.js';
import { CloudinaryService } from './cloudinary.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

class SaveCardImageDto {
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  imageUrl!: string;

  @IsString()
  @MaxLength(512)
  imagePublicId!: string;
}

type AuthenticatedRequest = Request & { userId: string };

@Controller('cards')
export class CardImagesController {
  constructor(
    private readonly cardsService: CardsService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post(':id/image-signature')
  async createSignature(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.cardsService.findOne(req.userId, id);
    return this.cloudinaryService.createUploadSignature(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/image')
  async saveImage(
    @Param('id') id: string,
    @Body() body: SaveCardImageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const card = await this.cardsService.findOne(req.userId, id);

    let imageHost: string;
    try {
      imageHost = new URL(body.imageUrl).hostname;
    } catch {
      throw new BadRequestException('Invalid image URL.');
    }

    const expectedFolder = `nfcconnect/business-cards/${id}/`;

    if (
      imageHost !== 'res.cloudinary.com' ||
      !body.imagePublicId.startsWith(expectedFolder) ||
      body.imagePublicId.includes('..')
    ) {
      throw new BadRequestException('Invalid Cloudinary image details.');
    }

    const updated = await this.cardsService.update(req.userId, id, {
      imageUrl: body.imageUrl,
      imagePublicId: body.imagePublicId,
    });

    if (card.imagePublicId && card.imagePublicId !== body.imagePublicId) {
      await this.cloudinaryService.deleteImage(card.imagePublicId);
    }

    return updated;
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/image')
  async removeImage(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const card = await this.cardsService.findOne(req.userId, id);

    if (!card.imagePublicId) {
      throw new NotFoundException('This card does not have a profile image.');
    }

    const updated = await this.cardsService.update(req.userId, id, {
      imageUrl: null,
      imagePublicId: null,
    });

    await this.cloudinaryService.deleteImage(card.imagePublicId);

    return updated;
  }
}
