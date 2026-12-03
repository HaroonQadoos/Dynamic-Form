import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { draftUpdateSchema, type DraftUpdate } from '@dynamic-form/shared';
import { JwtAuthGuard, type AuthedRequest } from '../auth/jwt-auth.guard.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { zodApiSchema } from '../common/zod-openapi.js';
import { CreateFormDto } from './dto/create-form.dto.js';
import { FormsQueryDto } from './dto/forms-query.dto.js';
import { FormsService } from './forms.service.js';

@ApiTags('admin forms')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/forms')
export class AdminFormsController {
  constructor(private readonly forms: FormsService) {}

  @Post()
  create(@Body() dto: CreateFormDto, @Req() req: AuthedRequest) {
    return this.forms.create(dto, req.user);
  }

  @Get()
  list(@Query() query: FormsQueryDto, @Req() req: AuthedRequest) {
    return this.forms.list(req.user, query.scope, query.page, query.limit);
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.forms.get(id, req.user);
  }

  /** Copies a published template into a new patient form owned by the caller. */
  @Post(':id/copy')
  copy(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.forms.copyTemplate(id, req.user);
  }

  @Put(':id/draft')
  @ApiBody({ schema: zodApiSchema(draftUpdateSchema) })
  saveDraft(@Param('id', ParseObjectIdPipe) id: string, @Body(new ZodValidationPipe(draftUpdateSchema)) body: DraftUpdate, @Req() req: AuthedRequest) {
    return this.forms.saveDraft(id, req.user, body);
  }

  @Post(':id/publish')
  @HttpCode(200)
  publish(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.forms.publish(id, req.user);
  }

  @Post(':id/close')
  @HttpCode(200)
  close(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.forms.close(id, req.user);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.forms.remove(id, req.user);
  }
}
