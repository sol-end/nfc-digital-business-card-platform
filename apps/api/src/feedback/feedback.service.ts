import { Injectable, BadRequestException } from '@nestjs/common';
import { FeedbackCategory } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(userId: string, rating: number, category: FeedbackCategory, comment?: string) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer from 1 to 5');
    }
    const cleanComment = comment?.trim();
    if (cleanComment && cleanComment.length > 3000) {
      throw new BadRequestException('Feedback must be 3,000 characters or fewer');
    }
    return this.prisma.productFeedback.create({
      data: { userId, rating, category, comment: cleanComment || null },
      select: { id: true, rating: true, category: true, comment: true, status: true, createdAt: true },
    });
  }
}
