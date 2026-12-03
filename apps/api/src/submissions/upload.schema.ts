import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

/** A file a patient uploaded (image in a rich-text answer, or a file upload question). Unclaimed ones (never submitted) expire after a day. */
@Schema({ collection: 'uploads', timestamps: true })
export class Upload {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  formId: Types.ObjectId;

  /** Question the file was uploaded for; it can only be submitted as that question's answer. */
  @Prop({ type: String, required: true })
  fieldKey: string;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, required: true })
  mime: string;

  @Prop({ type: Number, required: true })
  size: number;

  @Prop({ type: Buffer, required: true })
  data: Buffer;

  @Prop({ type: Boolean, default: false })
  claimed: boolean;

  @Prop({ type: Types.ObjectId, default: null })
  submissionId: Types.ObjectId | null;

  createdAt: Date;
}

export type UploadDocument = HydratedDocument<Upload>;
export const UploadSchema = SchemaFactory.createForClass(Upload);
UploadSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { claimed: false } });
