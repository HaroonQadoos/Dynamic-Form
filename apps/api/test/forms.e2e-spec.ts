import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { FieldInput } from '@dynamic-form/shared';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types.js';

let mongo: MongoMemoryServer;
let app: NestExpressApplication;
let http: App;
let token: string; // doctor
let superToken: string; // super admin

const login = async (email: string, password = 'pw123456') =>
  (await request(http).post('/auth/login').send({ email, password }).expect(200)).body.accessToken as string;
const as = (t: string) => ({ Authorization: `Bearer ${t}` });

const uid = () => crypto.randomUUID();
const opts = (...v: string[]) => v.map((x) => ({ id: x.replace(/\W/g, '_'), label: x, value: x }));
const auth = () => ({ Authorization: `Bearer ${token}` });

const rateId = uid();
const fields: FieldInput[] = [
  { id: uid(), key: 'name', label: 'Your name', type: 'short_answer', required: true, order: 0, maxLength: 50 },
  { id: rateId, key: 'rate', label: 'Rate us', type: 'rating', required: true, order: 1, max: 5 },
  {
    id: uid(),
    key: 'what_went_wrong',
    label: 'What went wrong?',
    type: 'paragraph',
    required: true,
    order: 2,
    conditions: { logic: 'AND', rules: [{ fieldKey: 'rate', operator: 'less_than', value: 3 }] },
  },
  { id: uid(), key: 'channel', label: 'Channel', type: 'dropdown', order: 3, options: opts('Web', 'In store') },
];
const settings = { confirmationMessage: 'Thanks!' };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  Object.assign(process.env, {
    MONGODB_URI: mongo.getUri(),
    JWT_SECRET: 'test-secret',
    IP_HASH_SALT: 'test-salt',
    SUBMIT_RATE_LIMIT: '20',
    LOGIN_RATE_LIMIT: '10',
  });
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/app.setup.js');
  const { AuthService } = await import('../src/auth/auth.service.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ logger: false }));
  await app.init();
  http = app.getHttpServer();
  await app.get(AuthService).upsertUser('admin@test.dev', 'pw123456', 'doctor', 'Dr Test');
  await app.get(AuthService).upsertAdmin('super@test.dev', 'pw123456');
  token = await login('admin@test.dev');
  superToken = await login('super@test.dev');
});

afterAll(async () => {
  await app?.close();
  await mongo?.stop();
});

describe('auth', () => {
  it('rejects admin routes without a token', async () => {
    const res = await request(http).get('/admin/forms').expect(401);
    expect(res.body).toEqual({ statusCode: 401, message: 'Missing bearer token', errors: {} });
  });
  it('rejects bad credentials', () => request(http).post('/auth/login').send({ email: 'admin@test.dev', password: 'nope' }).expect(401));
});

describe('form lifecycle', () => {
  let id: string;
  const slug = 'feedback';
  const submit = (answers: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    request(http)
      .post(`/forms/${slug}/submissions`)
      .send({ answers, ...extra });

  it('creates a draft', async () => {
    const res = await request(http).post('/admin/forms').set(auth()).send({ title: 'Feedback', slug }).expect(201);
    expect(res.body).toMatchObject({ slug, status: 'draft', currentVersion: null, draft: { fields: [] } });
    id = res.body.id;
  });

  it('validates :id params and DTOs', async () => {
    const bad = await request(http).get('/admin/forms/not-an-id').set(auth()).expect(400);
    expect(bad.body.errors).toEqual({ id: ['Invalid id'] });
    const dto = await request(http).post('/admin/forms').set(auth()).send({ title: '' }).expect(400);
    expect(Object.keys(dto.body.errors)).toEqual(['title']);
  });

  it('rejects an invalid draft with path-keyed errors', async () => {
    const broken = [
      { ...fields[0], key: 'Bad Key' },
      { ...fields[1], max: 50 },
    ];
    const res = await request(http).put(`/admin/forms/${id}/draft`).set(auth()).send({ fields: broken, settings }).expect(400);
    expect(res.body.errors['fields.0.key']).toBeDefined();
    expect(res.body.errors['fields.1.max']).toEqual(['Rating max must be at most 10']);
  });

  it('returns 404 publicly while draft', () => request(http).get(`/forms/${slug}`).expect(404));

  it('saves draft and publishes v1', async () => {
    await request(http).put(`/admin/forms/${id}/draft`).set(auth()).send({ fields, settings }).expect(200);
    const res = await request(http).post(`/admin/forms/${id}/publish`).set(auth()).expect(200);
    expect(res.body).toMatchObject({ data: { status: 'published', currentVersion: 1, hasUnpublishedChanges: false }, warnings: [] });
    const same = await request(http).put(`/admin/forms/${id}/draft`).set(auth()).send({ fields, settings }).expect(200);
    expect(same.body.data.hasUnpublishedChanges).toBe(false); // re-saving identical content is not a change
    const pub = await request(http).get(`/forms/${slug}`).expect(200);
    expect(pub.body).toMatchObject({ version: 1, settings: { confirmationMessage: 'Thanks!' } });
    expect(pub.body.fields).toHaveLength(4);
  });

  it('accepts a valid submission, sanitizes and strips hidden answers', async () => {
    const res = await submit({ name: '  <b>Ann</b> ', rate: 5, what_went_wrong: 'hidden, should be dropped' }).expect(201);
    expect(res.body.confirmationMessage).toBe('Thanks!');
    const list = await request(http).get(`/admin/forms/${id}/submissions`).set(auth()).expect(200);
    expect(list.body.items[0]).toMatchObject({ formVersion: 1, answers: { name: 'Ann', rate: 5 } });
    expect(list.body.items[0].answers).not.toHaveProperty('what_went_wrong');
  });

  it('rejects an invalid submission with field errors', async () => {
    const res = await submit({ name: '', rate: 2, channel: 'Mail', extra: 1 }).expect(400);
    expect(res.body).toEqual({
      statusCode: 400,
      message: 'Validation failed',
      errors: {
        name: ['This question is required'],
        what_went_wrong: ['This question is required'],
        channel: ['Choose one of the options'],
        extra: ['Unknown question'],
      },
    });
  });

  it('silently drops honeypot submissions', async () => {
    await submit({ name: 'Bot', rate: 5 }, { company_website: 'http://spam' }).expect(201);
    const list = await request(http).get(`/admin/forms/${id}/submissions`).set(auth()).expect(200);
    expect(list.body.total).toBe(1);
  });

  it('warns on key change, republishes v2, old submissions keep v1', async () => {
    const renamed = fields.map((f) => (f.id === rateId ? { ...f, key: 'service_rating' } : f)).filter((f) => f.key !== 'what_went_wrong');
    const draft = await request(http).put(`/admin/forms/${id}/draft`).set(auth()).send({ fields: renamed, settings }).expect(200);
    expect(draft.body.data.hasUnpublishedChanges).toBe(true);
    expect(draft.body.warnings).toEqual([
      'Key of "Rate us" changed from "rate" to "service_rating"; existing responses still use "rate".',
      'Question "What went wrong?" (key "what_went_wrong") was deleted; existing responses keep its answers.',
    ]);
    await request(http).post(`/admin/forms/${id}/publish`).set(auth()).expect(200);
    await submit({ name: 'Bo', service_rating: 1, channel: 'In store' }).expect(201);
    await submit({ name: 'Old', rate: 4 }).expect(400);

    const v1 = await request(http).get(`/admin/forms/${id}/submissions?version=1`).set(auth()).expect(200);
    expect(v1.body.items.map((s: { formVersion: number }) => s.formVersion)).toEqual([1]);
    const all = await request(http).get(`/admin/forms/${id}/submissions?page=1&limit=1`).set(auth()).expect(200);
    expect(all.body).toMatchObject({ total: 2, page: 1, limit: 1 });
    expect(all.body.items[0]).toMatchObject({ formVersion: 2, answers: { service_rating: 1 } });
  });

  it('exports CSV with columns from every version', async () => {
    const res = await request(http).get(`/admin/forms/${id}/submissions/export`).set(auth()).expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    const [header, first, second] = res.text.trim().split('\r\n');
    expect(header).toBe('Submitted at,Version,Patient,Your name,Rate us,Channel,Rate us,What went wrong?');
    expect(first).toMatch(/,1,,Ann,,,5,$/);
    expect(second).toMatch(/,2,,Bo,1,In store,,$/);
  });

  it('patient invite: name comes from the invite, link works once', async () => {
    const inv = (await request(http).post(`/admin/forms/${id}/invites`).set(auth()).send({ patient: 'Ali Khan' }).expect(201)).body;
    expect(inv.token).toMatch(/^[\w-]{24}$/);
    expect((await request(http).get(`/forms/${slug}/invites/${inv.token}`).expect(200)).body).toEqual({ patient: 'Ali Khan' });
    await submit({ name: 'Bad' }, { invite: inv.token }).expect(400); // invalid answers do not spend the link
    await submit({ name: 'Ali', service_rating: 4 }, { invite: inv.token, patient: 'Someone else' }).expect(201);
    await submit({ name: 'Again', service_rating: 4 }, { invite: inv.token }).expect(410);
    await request(http).get(`/forms/${slug}/invites/${inv.token}`).expect(410);
    await submit({ name: 'X', service_rating: 4 }, { invite: 'made-up' }).expect(410);
    const list = await request(http).get(`/admin/forms/${id}/submissions?limit=1`).set(auth()).expect(200);
    expect(list.body.items[0]).toMatchObject({ patient: 'Ali Khan', answers: { name: 'Ali' } });
    const invites = await request(http).get(`/admin/forms/${id}/invites`).set(auth()).expect(200);
    expect(invites.body[0].usedAt).not.toBeNull();
  });

  it('closed form rejects submissions and hides publicly', async () => {
    await request(http).post(`/admin/forms/${id}/close`).set(auth()).expect(200);
    const res = await submit({ name: 'Late', service_rating: 3 }).expect(403);
    expect(res.body.message).toBe('This form is no longer accepting responses');
    await request(http).get(`/forms/${slug}`).expect(404);
  });

  it('soft deletes', async () => {
    await request(http).delete(`/admin/forms/${id}`).set(auth()).expect(204);
    await request(http).get(`/admin/forms/${id}`).set(auth()).expect(404);
  });
});

describe('rich text images', () => {
  const slug = 'photos';
  // Smallest valid PNG (1x1).
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const upload = (file: Buffer, name = 'a.png', field = 'notes') =>
    request(http).post(`/forms/${slug}/uploads`).field('field', field).attach('file', file, name);
  let formId: string;

  it('only accepts real images for forms that allow them', async () => {
    const create = await request(http).post('/admin/forms').set(auth()).send({ title: 'Photos', slug }).expect(201);
    formId = create.body.id;
    const notes = { id: uid(), key: 'notes', label: 'Notes', type: 'paragraph', order: 0, richText: true };
    await request(http)
      .put(`/admin/forms/${formId}/draft`)
      .set(auth())
      .send({ fields: [notes], settings })
      .expect(200);
    await request(http).post(`/admin/forms/${formId}/publish`).set(auth()).expect(200);
    await upload(png).expect(403); // images not switched on
    await request(http)
      .put(`/admin/forms/${formId}/draft`)
      .set(auth())
      .send({ fields: [{ ...notes, allowImages: true }], settings })
      .expect(200);
    await request(http).post(`/admin/forms/${formId}/publish`).set(auth()).expect(200);
    await upload(Buffer.from('<svg onload="alert(1)"></svg>'), 'x.png').expect(400);
  });

  it('keeps uploaded images in the answer, drops anything else, and serves them to staff only', async () => {
    const { id } = (await upload(png).expect(201)).body;
    const html = `<p>Rash <strong>here</strong></p><img data-upload="${id}" src="blob:x" onerror="alert(1)"><img src="https://evil.test/p.gif">`;
    const res = await request(http)
      .post(`/forms/${slug}/submissions`)
      .send({ answers: { notes: html } })
      .expect(201);
    const sub = await request(http).get(`/admin/forms/${formId}/submissions/${res.body.id}`).set(auth()).expect(200);
    expect(sub.body.submission.answers.notes).toBe(`<p>Rash <strong>here</strong></p><img data-upload="${id}" />`);
    await request(http).get(`/admin/uploads/${id}`).expect(401);
    const img = await request(http)
      .get(`/admin/uploads/${id}`)
      .set(auth())
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c)).on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(img.body as Buffer, png)).toBe(0);
    // A used (or unknown) image id cannot be submitted again.
    const again = await request(http)
      .post(`/forms/${slug}/submissions`)
      .send({ answers: { notes: html } })
      .expect(400);
    expect(again.body.errors.notes[0]).toMatch(/expired/);
  });

  it('file upload question: checks type per question, stores real names, rejects files from another question', async () => {
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
    const notes = { id: uid(), key: 'notes', label: 'Notes', type: 'paragraph', order: 0, richText: true, allowImages: true };
    const docs = { id: uid(), key: 'docs', label: 'Reports', type: 'file_upload', order: 1, accept: ['pdf'], maxFiles: 2 };
    await request(http)
      .put(`/admin/forms/${formId}/draft`)
      .set(auth())
      .send({ fields: [notes, docs], settings })
      .expect(200);
    await request(http).post(`/admin/forms/${formId}/publish`).set(auth()).expect(200);
    await upload(png, 'a.png', 'docs').expect(400); // images not allowed on this question
    await upload(pdf, 'x.pdf', 'nope').expect(403);
    const a = (await upload(pdf, '../../etc/report<1>.pdf', 'docs').expect(201)).body.id;
    const img = (await upload(png, 'a.png', 'notes').expect(201)).body.id;
    const wrong = await request(http)
      .post(`/forms/${slug}/submissions`)
      .send({ answers: { docs: [{ id: img, name: 'a.png' }] } })
      .expect(400);
    expect(wrong.body.errors.docs[0]).toMatch(/expired/);
    const ok = await request(http)
      .post(`/forms/${slug}/submissions`)
      .send({ answers: { docs: [{ id: a, name: 'renamed.exe' }] } })
      .expect(201);
    const sub = await request(http).get(`/admin/forms/${formId}/submissions/${ok.body.id}`).set(auth()).expect(200);
    expect(sub.body.submission.answers.docs).toEqual([{ id: a, name: 'report1.pdf' }]);
    const file = await request(http).get(`/admin/uploads/${a}`).set(auth()).expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    const csv = await request(http).get(`/admin/forms/${formId}/submissions/export`).set(auth()).expect(200);
    expect(csv.text).toContain('report1.pdf');
  });
});

describe('roles and templates', () => {
  let templateId: string;
  let doctorFormId: string;

  it('super admin creates and publishes a template that patients cannot open', async () => {
    expect((await request(http).get('/auth/me').set(as(superToken)).expect(200)).body).toMatchObject({ role: 'super_admin' });
    const t = await request(http).post('/admin/forms').set(as(superToken)).send({ title: 'Intake', slug: 'intake-template' }).expect(201);
    expect(t.body.isTemplate).toBe(true);
    templateId = t.body.id;
    await request(http)
      .put(`/admin/forms/${templateId}/draft`)
      .set(as(superToken))
      .send({ fields: [fields[0]], settings })
      .expect(200);
    await request(http).post(`/admin/forms/${templateId}/publish`).set(as(superToken)).expect(200);
    await request(http).get('/forms/intake-template').expect(404);
  });

  it('doctor sees the template read-only and copies it into an own form', async () => {
    const list = await request(http).get('/admin/forms?scope=templates').set(auth()).expect(200);
    expect(list.body.items.map((f: { id: string }) => f.id)).toContain(templateId);
    expect((await request(http).get(`/admin/forms/${templateId}`).set(auth()).expect(200)).body.canEdit).toBe(false);
    await request(http).put(`/admin/forms/${templateId}/draft`).set(auth()).send({ fields: [], settings }).expect(403);
    const copy = await request(http).post(`/admin/forms/${templateId}/copy`).set(auth()).expect(201);
    expect(copy.body).toMatchObject({ isTemplate: false, status: 'draft', canEdit: true, title: 'Intake' });
    expect(copy.body.slug).toMatch(/^dr-test-intake-[0-9a-f]{4}$/);
    expect(copy.body.draft.fields).toHaveLength(1);
    doctorFormId = copy.body.id;
    const mine = (await request(http).get('/admin/forms').set(auth()).expect(200)).body.items.map((f: { id: string }) => f.id);
    expect(mine).toContain(doctorFormId);
    expect(mine).not.toContain(templateId);
  });

  it('super admin can do anything with doctor forms', async () => {
    const list = await request(http).get('/admin/forms?scope=doctors').set(as(superToken)).expect(200);
    expect(list.body.items.find((f: { id: string }) => f.id === doctorFormId)).toMatchObject({ ownerName: 'Dr Test' });
    expect((await request(http).get(`/admin/forms/${doctorFormId}`).set(as(superToken)).expect(200)).body.canEdit).toBe(true);
    await request(http)
      .put(`/admin/forms/${doctorFormId}/draft`)
      .set(as(superToken))
      .send({ fields: [fields[0]], settings })
      .expect(200);
    await request(http).get(`/admin/forms/${doctorFormId}/submissions`).set(as(superToken)).expect(200);
    await request(http).get(`/admin/forms/${doctorFormId}/submissions/export`).set(as(superToken)).expect(200);
    await request(http).post(`/admin/forms/${doctorFormId}/invites`).set(as(superToken)).send({ patient: 'X' }).expect(201);
    const own = await request(http).post('/admin/forms').set(as(superToken)).send({ title: 'Admin form', template: false }).expect(201);
    expect(own.body.isTemplate).toBe(false);
    await request(http).get('/admin/forms?scope=doctors').set(auth()).expect(403);
  });

  it('super admin manages doctors; doctors only see their own forms', async () => {
    await request(http).get('/admin/doctors').set(auth()).expect(403);
    const d = await request(http).post('/admin/doctors').set(as(superToken)).send({ name: 'Dr Two', email: 'two@test.dev', password: 'secret123' }).expect(201);
    await request(http).post('/admin/doctors').set(as(superToken)).send({ name: 'Dup', email: 'two@test.dev', password: 'secret123' }).expect(409);
    const two = await login('two@test.dev', 'secret123');
    await request(http).get(`/admin/forms/${doctorFormId}`).set(as(two)).expect(404);
    expect((await request(http).get('/admin/forms').set(as(two)).expect(200)).body.total).toBe(0);
    const doctors = (await request(http).get('/admin/doctors').set(as(superToken)).expect(200)).body;
    expect(doctors.find((x: { email: string }) => x.email === 'admin@test.dev').formCount).toBeGreaterThan(0);
    // password reset ends existing sessions
    await request(http).put(`/admin/doctors/${d.body.id}`).set(as(superToken)).send({ password: 'secret456' }).expect(200);
    await request(http).get('/auth/me').set(as(two)).expect(401);
    const twoAgain = await login('two@test.dev', 'secret456');
    await request(http).put(`/admin/doctors/${d.body.id}`).set(as(superToken)).send({ disabled: true }).expect(200);
    await request(http).get('/admin/forms').set(as(twoAgain)).expect(401);
    await request(http).post('/auth/login').send({ email: 'two@test.dev', password: 'secret456' }).expect(401);
  });
});

describe('small rules', () => {
  it('rejects a title made of spaces', () => request(http).post('/admin/forms').set(auth()).send({ title: '   ' }).expect(400));
  it('publishing without changes keeps the version; it still reopens a closed form', async () => {
    const f = (await request(http).post('/admin/forms').set(auth()).send({ title: 'Twice' }).expect(201)).body;
    await request(http).put(`/admin/forms/${f.id}/draft`).set(auth()).send({ fields, settings }).expect(200);
    await request(http).post(`/admin/forms/${f.id}/publish`).set(auth()).expect(200);
    const again = await request(http).post(`/admin/forms/${f.id}/publish`).set(auth()).expect(200);
    expect(again.body.data.currentVersion).toBe(1);
    await request(http).post(`/admin/forms/${f.id}/close`).set(auth()).expect(200);
    const reopened = await request(http).post(`/admin/forms/${f.id}/publish`).set(auth()).expect(200);
    expect(reopened.body.data).toMatchObject({ status: 'published', currentVersion: 1 });
  });
});

describe('security basics', () => {
  it('sends security headers and hides the framework', async () => {
    const res = await request(http).get('/forms/nope').expect(404);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });
  it('API docs do not show a real password', async () => {
    const res = await request(http).get('/docs-json').expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/admin12345|pw123456/);
  });
});

describe('rate limit', () => {
  it('returns 429 after the per-minute limit', async () => {
    const create = await request(http).post('/admin/forms').set(auth()).send({ title: 'Limits', slug: 'limits' }).expect(201);
    await request(http)
      .put(`/admin/forms/${create.body.id}/draft`)
      .set(auth())
      .send({ fields: [fields[0]], settings })
      .expect(200);
    await request(http).post(`/admin/forms/${create.body.id}/publish`).set(auth()).expect(200);
    // The budget is per route + IP and earlier suites already spent part of it, so only the edges are asserted.
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) {
      statuses.push(
        (
          await request(http)
            .post('/forms/limits/submissions')
            .send({ answers: { name: `n${i}` } })
        ).status,
      );
    }
    expect(statuses[0]).toBe(201);
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.filter((s) => s !== 429).every((s) => s === 201)).toBe(true);
  });
  it('limits password guessing on login', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++)
      statuses.push(
        (
          await request(http)
            .post('/auth/login')
            .send({ email: 'admin@test.dev', password: `guess${i}` })
        ).status,
      );
    expect(statuses[0]).toBe(401);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('seed data', () => {
  it('is a valid definition using every type with conditional fields', async () => {
    const { draftUpdateSchema, FIELD_TYPES } = await import('@dynamic-form/shared');
    const { customerFeedbackDraft } = await import('../src/seed-data.js');
    const draft = draftUpdateSchema.parse(customerFeedbackDraft());
    expect(new Set(draft.fields.map((f) => f.type))).toEqual(new Set(FIELD_TYPES));
    expect(draft.fields.filter((f) => f.conditions).length).toBeGreaterThanOrEqual(2);
  });
});
