import { SetMetadata } from '@nestjs/common';
import type { Role } from '@dynamic-form/shared';

export const ROLES_KEY = 'roles';
/** Limits a controller or route to these roles (checked by JwtAuthGuard). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
