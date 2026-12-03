import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Field, FormSettings, Section } from '@dynamic-form/shared';
import { Types, type HydratedDocument } from 'mongoose';

/** Immutable snapshot written on publish. Submissions point at one of these by version number. */
@Schema({ collection: 'form_versions', minimize: false })
export class FormVersion {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  formId: Types.ObjectId;

  @Prop({ type: Number, required: true })
  version: number;

  @Prop({ required: true })
  title: string;

  @Prop({ type: String })
  description?: string;

  @Prop({ type: [Object], required: true })
  fields: Field[];

  @Prop({ type: [Object], default: [] })
  sections: Section[];

  @Prop({ type: Object, required: true })
  settings: FormSettings;

  @Prop({ type: Date, required: true })
  publishedAt: Date;
}

export type FormVersionDocument = HydratedDocument<FormVersion>;
export const FormVersionSchema = SchemaFactory.createForClass(FormVersion);
FormVersionSchema.index({ formId: 1, version: 1 }, { unique: true });
