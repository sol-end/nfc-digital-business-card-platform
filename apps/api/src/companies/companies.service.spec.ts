import { jest } from '@jest/globals';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CompaniesService } from './companies.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('CompaniesService', () => {
  let service: CompaniesService;
  let prisma: {
    subscription: { findUnique: jest.Mock };
    companyMembership: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      subscription: { findUnique: jest.fn() },
      companyMembership: { findUnique: jest.fn() },
      $transaction: jest.fn(),
    };
    service = new CompaniesService(prisma as unknown as PrismaService);
  });

  it('requires a current Business subscription before creating a workspace', async () => {
    prisma.subscription.findUnique.mockResolvedValue({
      plan: 'FREE', status: 'FREE', currentPeriodEnd: null,
    });

    await expect(service.create('user-1', 'Example Co')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an expired Business subscription', async () => {
    prisma.subscription.findUnique.mockResolvedValue({
      plan: 'BUSINESS', status: 'CANCELED', currentPeriodEnd: new Date('2020-01-01T00:00:00Z'),
    });

    await expect(service.create('user-1', 'Example Co')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not disclose a company to a non-member', async () => {
    prisma.companyMembership.findUnique.mockResolvedValue(null);

    await expect(service.getWorkspace('company-1', 'user-2')).rejects.toBeInstanceOf(NotFoundException);
  });
});
