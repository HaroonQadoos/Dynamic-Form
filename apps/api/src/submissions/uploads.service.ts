import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { acceptsImages, FILE_KIND_MIME, IMAGE_MIME_TYPES, MAX_IMAGE_BYTES, type UploadResult } from '@dynamic-form/shared';
import { Types, type Model } from 'mongoose';
import type { Actor } from '../auth/jwt-auth.guard.js';
import { FormsService } from '../forms/forms.service.js';
import { Upload } from './upload.schema.js';

/** The part of multer's file object we use. */
export interface UploadedFileData {
  buffer: Buffer;
  size: number;
  originalname: string;
}

/** Real file type from the first bytes; the browser's claimed type is not trusted. */
const sniff = (b: Buffer): string | null => {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
};

/** Keeps a readable file name without paths or control characters. */
const cleanName = (name: string) =>
  (name.split(/[\\/]/).pop() ?? '')
    .replace(/[\u0000-\u001f\u007f<>"]/g, '')
    .trim()
    .slice(0, 200) || 'file';

/** Claimable upload: which question it belongs to and its stored name. */
export interface UploadInfo {
  fieldKey: string;
  name: string;
}

@Injectable()
export class UploadsService {
  constructor(
    @InjectModel(Upload.name) private readonly uploads: Model<Upload>,
    private readonly forms: FormsService,
  ) {}

  async create(slug: string, fieldKey: string | undefined, file: UploadedFileData | undefined): Promise<UploadResult> {
    const { form, version } = await this.forms.findLiveVersion(slug);
    this.forms.assertAccepting(form, version);
    const field = version.fields.find((f) => f.key === fieldKey);
    let allowed: readonly string[];
    let maxBytes: number;
    if (field && acceptsImages(field)) {
      allowed = IMAGE_MIME_TYPES;
      maxBytes = MAX_IMAGE_BYTES;
    } else if (field?.type === 'file_upload') {
      allowed = field.accept.flatMap((k) => FILE_KIND_MIME[k]);
      maxBytes = field.maxSizeMb * 1024 * 1024;
    } else {
      throw new ForbiddenException('This question does not accept files');
    }
    if (!file) throw new BadRequestException('Choose a file');
    if (file.size > maxBytes) throw new BadRequestException(`File must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller`);
    const mime = sniff(file.buffer);
    if (!mime || !allowed.includes(mime)) throw new BadRequestException('This file type is not allowed here');
    const doc = await this.uploads.create({
      formId: form._id,
      fieldKey: field.key,
      name: cleanName(file.originalname),
      mime,
      size: file.size,
      data: file.buffer,
    });
    return { id: doc.id };
  }

  /** Uploads (of this form, not yet used) that really exist, by id. */
  async findClaimable(formId: Types.ObjectId, ids: string[]): Promise<Map<string, UploadInfo>> {
    if (!ids.length) return new Map();
    const docs = await this.uploads.find({ _id: { $in: ids }, formId, claimed: false }, { fieldKey: 1, name: 1 }).lean();
    return new Map(docs.map((d) => [String(d._id), { fieldKey: d.fieldKey, name: d.name }]));
  }

  async claim(ids: string[], submissionId: Types.ObjectId): Promise<void> {
    if (ids.length) await this.uploads.updateMany({ _id: { $in: ids } }, { claimed: true, submissionId });
  }

  /** A submitted file; only the doctor who owns the form may download it. */
  async get(id: string, actor: Actor): Promise<{ mime: string; name: string; data: Buffer }> {
    const doc = await this.uploads.findOne({ _id: id, claimed: true }, { formId: 1, mime: 1, name: 1, data: 1 });
    if (!doc) throw new NotFoundException('File not found');
    await this.forms.findFor(String(doc.formId), actor, 'responses');
    return { mime: doc.mime, name: doc.name, data: doc.data };
  }
}
