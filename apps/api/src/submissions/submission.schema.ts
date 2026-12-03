import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Answers } from '@dynamic-form/shared';
import { Types, type HydratedDocument } from 'mongoose';

export interface SubmissionMeta {
  ipHash: string;
  userAgent?: string;
  submittedAt: Date;
}

@Schema({ collection: 'submissions', timestamps: true, minimize: false })
export class Submission {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  formId: Types.ObjectId;

  @Prop({ type: Number, required: true })
  formVersion: number;

  @Prop({ type: String })
  patient?: string;

  @Prop({ type: Object, required: true })
  answers: Answers;

  @Prop({ type: Object, required: true })
  meta: SubmissionMeta;

  createdAt: Date;
  updatedAt: Date;
}

export type SubmissionDocument = HydratedDocument<Submission>;
export const SubmissionSchema = SchemaFactory.createForClass(Submission);
SubmissionSchema.index({ formId: 1, createdAt: -1 });
SubmissionSchema.index({ formId: 1, 'meta.ipHash': 1 });
