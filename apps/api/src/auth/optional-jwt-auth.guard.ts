import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

type OptionalAuthRequest = Request & { userId?: string };

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<OptionalAuthRequest>();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      return true;
    }

    try {
      const token = authorization.slice(7);
      const payload = await this.jwt.verifyAsync<{ sub?: string }>(token);

      if (typeof payload.sub === 'string') {
        request.userId = payload.sub;
      }
    } catch {
      // Public card access must still work without a valid session.
    }

    return true;
  }
}
