import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import type { Role } from '@dynamic-form/shared';
import type { Request } from 'express';
import type { Model } from 'mongoose';
import type { JwtPayload } from './auth.service.js';
import { ROLES_KEY } from './roles.decorator.js';
import { User } from './user.schema.js';

/** Who is calling. Role is read from the database on every request, so disabling a doctor takes effect at once. */
export interface Actor {
  sub: string;
  email: string;
  role: Role;
}

export type AuthedRequest = Request & { user: Actor };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Missing bearer token');
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = await this.users.findById(payload.sub).select('email role disabled tokenVersion').lean();
    if (!user || user.disabled) throw new UnauthorizedException('Account is disabled');
    if ((payload.ver ?? 0) !== (user.tokenVersion ?? 0)) throw new UnauthorizedException('Session ended, please sign in again');
    req.user = { sub: payload.sub, email: user.email, role: user.role };
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException('Not allowed for your role');
    return true;
  }
}
