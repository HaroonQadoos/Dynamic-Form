import { Body, Controller, Get, Param, Post, Req, Res, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { MAX_FILE_MB } from '@dynamic-form/shared';
import type { Response } from 'express';
import { JwtAuthGuard, type AuthedRequest } from '../auth/jwt-auth.guard.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { UploadsService, type UploadedFileData } from './uploads.service.js';

@ApiTags('public')
@Controller('forms/:slug/uploads')
export class PublicUploadsController {
  constructor(private readonly uploads: UploadsService) {}

  /** Patient uploads a file for one question (multipart: "file" + "field" = question key). */
  @Post()
  @UseGuards(ThrottlerGuard)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: 1 } }))
  upload(@Param('slug') slug: string, @Body('field') field?: string, @UploadedFile() file?: UploadedFileData) {
    return this.uploads.create(slug, typeof field === 'string' ? field : undefined, file);
  }
}

@ApiTags('admin submissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin/uploads')
export class AdminUploadsController {
  constructor(private readonly uploads: UploadsService) {}

  /** File from a submitted answer; doctors only. */
  @Get(':uid')
  async get(@Param('uid', ParseObjectIdPipe) uid: string, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const { mime, name, data } = await this.uploads.get(uid, req.user);
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
    });
    return new StreamableFile(data, { type: mime });
  }
}
