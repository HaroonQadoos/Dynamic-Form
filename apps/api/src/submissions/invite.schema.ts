import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

/** One-time link a doctor sends to one patient. The token is the secret; the patient name comes from here, never the URL. */
@Schema({ collection: 'invites', timestamps: true })
export class Invite {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  formId: Types.ObjectId;

  @Prop({ type: String, required: true })
  patient: string;

  @Prop({ type: String, required: true, unique: true })
  token: string;

  @Prop({ type: Date, default: null })
  usedAt: Date | null;

  createdAt: Date;
}

export type InviteDocument = HydratedDocument<Invite>;
export const InviteSchema = SchemaFactory.createForClass(Invite);
