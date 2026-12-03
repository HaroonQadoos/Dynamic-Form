import { Body, Controller, Get, HttpCode, Param, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { config } from '../config.js';
import { z } from 'zod';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { zodApiSchema } from '../common/zod-openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard, type AuthedRequest } from './jwt-auth.guard.js';
import { LoginDto } from './login.dto.js';
import { Roles } from './roles.decorator.js';

const password = z.string().min(8, 'At least 8 characters').max(200);
const createDoctorSchema = z.object({ name: z.string().trim().min(1).max(120), email: z.email().max(200), password });
const updateDoctorSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), password: password.optional(), disabled: z.boolean().optional() });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: () => config().loginRateLimit, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthedRequest) {
    return this.auth.me(req.user.sub);
  }
}

@ApiTags('admin doctors')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Roles('super_admin')
@Controller('admin/doctors')
export class DoctorsController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  list() {
    return this.auth.listDoctors();
  }

  @Post()
  @ApiBody({ schema: zodApiSchema(createDoctorSchema) })
  create(@Body(new ZodValidationPipe(createDoctorSchema)) body: z.infer<typeof createDoctorSchema>) {
    return this.auth.createDoctor(body);
  }

  @Put(':id')
  @ApiBody({ schema: zodApiSchema(updateDoctorSchema) })
  update(@Param('id', ParseObjectIdPipe) id: string, @Body(new ZodValidationPipe(updateDoctorSchema)) body: z.infer<typeof updateDoctorSchema>) {
    return this.auth.updateDoctor(id, body);
  }
}
