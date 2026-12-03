import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { JwtAuthGuard, type AuthedRequest } from '../auth/jwt-auth.guard.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { zodApiSchema } from '../common/zod-openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { SubmissionsService } from './submissions.service.js';

const createInviteSchema = z.object({ patient: z.string().trim().min(1).max(120) });

@ApiTags('admin invites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/forms/:id/invites')
export class AdminInvitesController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get()
  list(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.submissions.listInvites(id, req.user);
  }

  @Post()
  @ApiBody({ schema: zodApiSchema(createInviteSchema) })
  create(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body(new ZodValidationPipe(createInviteSchema)) body: z.infer<typeof createInviteSchema>,
    @Req() req: AuthedRequest,
  ) {
    return this.submissions.createInvite(id, req.user, body.patient);
  }
}

@ApiTags('public')
@Controller('forms/:slug/invites')
export class PublicInvitesController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get(':token')
  @UseGuards(ThrottlerGuard)
  check(@Param('slug') slug: string, @Param('token') token: string) {
    return this.submissions.checkInvite(slug, token);
  }
}
