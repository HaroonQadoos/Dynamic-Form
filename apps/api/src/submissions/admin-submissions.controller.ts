import { Controller, Get, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard, type AuthedRequest } from '../auth/jwt-auth.guard.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { SubmissionsQueryDto } from './dto/submissions-query.dto.js';
import { SubmissionsService } from './submissions.service.js';

@ApiTags('admin submissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/forms/:id/submissions')
export class AdminSubmissionsController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get()
  list(@Param('id', ParseObjectIdPipe) id: string, @Query() query: SubmissionsQueryDto, @Req() req: AuthedRequest) {
    return this.submissions.list(id, req.user, query.page, query.limit, query.version);
  }

  @Get('export')
  @ApiProduces('text/csv')
  async export(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const { filename, csv } = await this.submissions.exportCsv(id, req.user);
    res.attachment(filename).type('text/csv; charset=utf-8');
    return csv;
  }

  @Get(':sid')
  one(@Param('id', ParseObjectIdPipe) id: string, @Param('sid', ParseObjectIdPipe) sid: string, @Req() req: AuthedRequest) {
    return this.submissions.getOne(id, req.user, sid);
  }
}
