import { Body, Controller, Headers, Ip, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { zodApiSchema } from '../common/zod-openapi.js';
import { submitBodySchema, type SubmitBodyParsed } from './submit-body.schema.js';
import { SubmissionsService } from './submissions.service.js';

@ApiTags('public')
@Controller('forms/:slug/submissions')
export class PublicSubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  @ApiBody({ schema: zodApiSchema(submitBodySchema) })
  submit(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(submitBodySchema)) body: SubmitBodyParsed,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.submissions.submit(slug, body, { ip, userAgent });
  }
}
