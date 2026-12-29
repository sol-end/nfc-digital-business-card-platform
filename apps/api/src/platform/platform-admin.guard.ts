import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { userId?: string }>();
    if (!request.userId) throw new ForbiddenException('Platform administrator access is required');
    const user = await this.prisma.user.findUnique({
      where: { id: request.userId },
      select: { platformRole: true },
    });
    if (user?.platformRole !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Platform administrator access is required');
    }
    return true;
  }
}
