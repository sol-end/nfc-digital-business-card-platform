import { jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { FeedbackService } from './feedback.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('FeedbackService', () => {
  it('rejects ratings outside the one-to-five range', async () => {
    const createMock = jest.fn();
    const prisma = { productFeedback: { create: createMock } } as unknown as PrismaService;
    const service = new FeedbackService(prisma);

    await expect(service.submit('user-1', 6, 'GENERAL' as never, 'Too high'))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects non-integer ratings', async () => {
    const prisma = { productFeedback: { create: jest.fn() } } as unknown as PrismaService;
    const service = new FeedbackService(prisma);

    await expect(service.submit('user-1', 4.5, 'GENERAL' as never))
      .rejects.toBeInstanceOf(BadRequestException);
  });
});
