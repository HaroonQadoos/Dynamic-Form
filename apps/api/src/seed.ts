import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { draftUpdateSchema } from '@dynamic-form/shared';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AppModule } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import { loadEnvFile } from './config.js';
import { FormsService } from './forms/forms.service.js';
import { Form } from './forms/schemas/form.schema.js';
import { customerFeedbackDraft, SEED_SLUG } from './seed-data.js';

loadEnvFile();
const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const password = process.env.ADMIN_PASSWORD ?? 'admin12345';
const doctorEmail = process.env.DOCTOR_EMAIL ?? 'doctor@example.com';
const doctorPassword = process.env.DOCTOR_PASSWORD ?? 'doctor12345';

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
try {
  const auth = app.get(AuthService);
  const adminId = await auth.upsertAdmin(email, password);
  const doctorId = await auth.upsertUser(doctorEmail, doctorPassword, 'doctor', 'Demo doctor');
  console.log(`Super admin: ${email}\nDoctor: ${doctorEmail}`);
  const forms = app.get(FormsService);
  const draft = draftUpdateSchema.parse(customerFeedbackDraft());

  const formModel = app.get<Model<Form>>(getModelToken(Form.name));
  if (await formModel.exists({ slug: SEED_SLUG, deletedAt: null })) {
    console.log(`Form "${SEED_SLUG}" already exists, skipping.`);
  } else {
    const doctor = { sub: doctorId, email: doctorEmail, role: 'doctor' as const };
    const created = await forms.create({ title: draft.title ?? 'Customer feedback survey', slug: SEED_SLUG }, doctor);
    await forms.saveDraft(created.id, doctor, draft);
    await forms.publish(created.id, doctor);
    console.log(`Published "${draft.title}" at /f/${SEED_SLUG} (owned by ${doctorEmail})`);
  }
  if (!(await formModel.exists({ slug: `${SEED_SLUG}-template`, deletedAt: null }))) {
    const admin = { sub: adminId, email, role: 'super_admin' as const };
    const created = await forms.create({ title: draft.title ?? 'Customer feedback survey', slug: `${SEED_SLUG}-template` }, admin);
    await forms.saveDraft(created.id, admin, draft);
    await forms.publish(created.id, admin);
    console.log(`Published global template "${draft.title}"`);
  }
} finally {
  await app.close();
}
