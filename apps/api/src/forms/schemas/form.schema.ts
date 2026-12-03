import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Field, FormSettings, FormStatus, Section } from '@dynamic-form/shared';
import { Types, type HydratedDocument } from 'mongoose';

export interface FormDraft {
  fields: Field[];
  sections?: Section[];
  settings: FormSettings;
}

@Schema({ collection: 'forms', timestamps: true, minimize: false })
export class Form {
  @Prop({ required: true, unique: true, index: true })
  slug: string;

  @Prop({ required: true })
  title: string;

  @Prop({ type: String })
  description?: string;

  @Prop({ type: String, required: true, enum: ['draft', 'published', 'closed'], default: 'draft' })
  status: FormStatus;

  @Prop({ type: Object, required: true })
  draft: FormDraft;

  @Prop({ type: Number, default: null })
  currentVersion: number | null;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  createdBy?: Types.ObjectId;

  /** Global template made by a super admin. Never takes patient responses. */
  @Prop({ type: Boolean, default: false })
  isTemplate: boolean;

  /** Template this form was copied from (the copy is independent). */
  @Prop({ type: Types.ObjectId, default: null })
  templateId: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  deletedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export type FormDocument = HydratedDocument<Form>;
export const FormSchema = SchemaFactory.createForClass(Form);
