import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FormsService } from './forms.service.js';

@ApiTags('public')
@Controller('forms')
export class PublicFormsController {
  constructor(private readonly forms: FormsService) {}

  @Get(':slug')
  get(@Param('slug') slug: string) {
    return this.forms.getPublic(slug);
  }
}
