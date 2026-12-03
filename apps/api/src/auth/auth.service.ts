import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import type { DoctorRecord, Me, Role } from '@dynamic-form/shared';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { Form } from '../forms/schemas/form.schema.js';
import { User, type UserDocument } from './user.schema.js';

export interface JwtPayload {
  sub: string;
  email: string;
  /** User.tokenVersion at sign-in; a password change bumps it and ends older sessions. */
  ver?: number;
}

const toMe = (u: UserDocument): Me => ({ id: u.id, email: u.email, name: u.name, role: u.role });

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Form.name) private readonly forms: Model<Form>,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<{ accessToken: string }> {
    const user = await this.users.findOne({ email: email.toLowerCase() });
    if (!user || user.disabled || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const payload: JwtPayload = { sub: user.id, email: user.email, ver: user.tokenVersion ?? 0 };
    return { accessToken: await this.jwt.signAsync(payload) };
  }

  async me(id: string): Promise<Me> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return toMe(user);
  }

  /** Creates or resets a user (seed script and tests). Returns the user id. */
  async upsertUser(email: string, password: string, role: Role, name = ''): Promise<string> {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.users.findOneAndUpdate(
      { email: email.toLowerCase() },
      { passwordHash, role, name, disabled: false, $inc: { tokenVersion: 1 } },
      { upsert: true, returnDocument: 'after' },
    );
    return user.id;
  }

  upsertAdmin(email: string, password: string): Promise<string> {
    return this.upsertUser(email, password, 'super_admin', 'Super admin');
  }

  async listDoctors(): Promise<DoctorRecord[]> {
    const doctors = await this.users.find({ role: 'doctor' }).sort({ createdAt: -1 });
    const counts = await this.forms.aggregate<{ _id: unknown; n: number }>([
      { $match: { createdBy: { $in: doctors.map((d) => d._id) }, deletedAt: null } },
      { $group: { _id: '$createdBy', n: { $sum: 1 } } },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c.n]));
    return doctors.map((d) => this.toDoctor(d, byId.get(d.id) ?? 0));
  }

  async createDoctor(body: { name: string; email: string; password: string }): Promise<DoctorRecord> {
    if (await this.users.exists({ email: body.email.toLowerCase() })) throw new ConflictException('A user with this email already exists');
    const user = await this.users.create({ ...body, passwordHash: await bcrypt.hash(body.password, 10), role: 'doctor' });
    return this.toDoctor(user, 0);
  }

  async updateDoctor(id: string, body: { name?: string; password?: string; disabled?: boolean }): Promise<DoctorRecord> {
    const user = await this.users.findOne({ _id: id, role: 'doctor' });
    if (!user) throw new NotFoundException('Doctor not found');
    if (body.name !== undefined) user.name = body.name;
    if (body.disabled !== undefined) user.disabled = body.disabled;
    if (body.password) {
      user.passwordHash = await bcrypt.hash(body.password, 10);
      user.tokenVersion = (user.tokenVersion ?? 0) + 1; // sign out everywhere
    }
    await user.save();
    return this.toDoctor(user, await this.forms.countDocuments({ createdBy: user._id, deletedAt: null }));
  }

  private toDoctor(u: UserDocument, formCount: number): DoctorRecord {
    return { id: u.id, email: u.email, name: u.name, disabled: u.disabled, formCount, createdAt: u.createdAt.toISOString() };
  }
}
