import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Role } from '@dynamic-form/shared';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: String, default: '' })
  name: string;

  @Prop({ type: String, enum: ['super_admin', 'doctor'], default: 'doctor' })
  role: Role;

  /** Disabled doctors can't sign in; their open sessions stop working on the next request. */
  @Prop({ type: Boolean, default: false })
  disabled: boolean;

  /** Bumped when the password changes; tokens carrying an older value stop working. */
  @Prop({ type: Number, default: 0 })
  tokenVersion: number;

  createdAt: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
