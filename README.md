# Dynamic Form

A Google Forms style form builder. Admins build forms from 10 question types, add validation rules and conditional logic, then publish. Public users fill in the published form. Every submission is checked on the server against the exact published version and stored in MongoDB.

| Package | What it is |
|---|---|
| `packages/shared` | Zod schemas for field definitions, the condition engine (`evaluateVisibility`), and the submission validator (`buildSubmissionSchema` / `validateSubmission`). Both the API and the web app use it, so client and server rules cannot drift. |
| `apps/api` | NestJS 12 (ESM) + Mongoose. Admin JWT auth, forms, versions, submissions, CSV export, Swagger at `/docs`. |
| `apps/web` | React 19 + Vite + Tailwind 4. Builder (dnd-kit), live preview, responses table, public form (React Hook Form). |

## Requirements

- Node.js 20.12 or newer (developed on Node 24)
- npm 7 or newer (ships with Node; uses npm workspaces)
- Docker, for MongoDB

## Setup

```bash
npm install
docker compose up -d                 # MongoDB 7 on localhost:27017
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# edit apps/api/.env: set JWT_SECRET and IP_HASH_SALT to long random strings
npm run seed                         # admin user + published "Customer feedback survey"
npm run dev                          # API on :3000, web on :5173
```

Then open:

- Admin: http://localhost:5173/login (seed login: `admin@example.com` / `admin12345`, from `ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- Public form: http://localhost:5173/f/customer-feedback
- API docs: http://localhost:3000/docs

To stop MongoDB, run `docker compose down`. Add `-v` to also delete its data volume.

## Environment variables

### `apps/api/.env`

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `MONGODB_URI` | `mongodb://localhost:27017/dynamic-form` | Mongo connection string |
| `JWT_SECRET` | (required) | Signs admin tokens |
| `JWT_EXPIRES_IN` | `8h` | Admin token lifetime |
| `IP_HASH_SALT` | (required) | Salt for hashing submitter IPs. Raw IPs are never stored. |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated list of allowed origins |
| `BODY_LIMIT` | `100kb` | Maximum JSON body size |
| `SUBMIT_RATE_LIMIT` | `10` | Submissions per IP per minute |
| `TRUST_PROXY` | `0` | Set to `1` behind one reverse proxy so the rate limit and IP hash see the real client IP |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@example.com`, `admin12345` | Used by `npm run seed` (re-running it resets the password) |

### `apps/web/.env`

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | API base URL |

## Tests

```bash
npm test                              # everything
npm test -w @dynamic-form/shared      # Vitest: field rules, conditions, form definitions
npm test -w @dynamic-form/api         # Jest + Supertest e2e against mongodb-memory-server
npm run typecheck
```

The API e2e tests download a MongoDB binary on their first run. They need no running database.

## How it works

- **Draft and versions.** Admins only edit `forms.draft`. `PUT /admin/forms/:id/draft` validates the whole definition: field configs, unique keys, and condition references to earlier questions only, with compatible operators and real option values. Publish re-validates the draft and writes an immutable `form_versions` snapshot. Each submission stores the `formVersion` it was validated against.
- **Key warnings.** When a form already has submissions, changing or deleting a published question's key returns a `warnings` array from the draft save and publish endpoints. The builder shows these warnings.
- **Two-pass validation.** The same steps run in the browser resolver and in the API:
  1. Normalize the answers (trim; treat `''`, `[]` and `{}` as unanswered).
  2. Run `evaluateVisibility`.
  3. Strip answers for hidden questions.
  4. Validate against the strict schema from `buildSubmissionSchema`.
- **Hidden questions** are never required. Their answers are removed before saving. When a question becomes hidden in the browser, its value is cleared.
- **Chained conditions.** `evaluateVisibility` walks questions in `order`. A hidden question counts as unanswered for later rules, so A → B → C chains resolve in a single pass.
- **Errors.** Every error response has the form `{ statusCode, message, errors }`. Submission errors are keyed by field key. Draft errors are keyed by path, for example `fields.3.conditions.rules.0.value`, which the builder maps to the right question.
- **Abuse controls.**
  - Rate limit on the submit endpoint.
  - Honeypot field (`company_website`). Bots that fill it get a normal-looking success response, but nothing is stored.
  - Request body size limit.
  - Answer strings are trimmed and HTML tags are stripped.
  - Submissions are rejected when the form is closed, not accepting responses, or past `closeAt`.
  - Optional one response per IP hash.
  - CSV cells that start with formula characters are escaped.

## API

Admin routes need `Authorization: Bearer <token>` from `POST /auth/login`.

| Method | Path | |
|---|---|---|
| POST | `/auth/login` | `{ email, password }` → `{ accessToken }` |
| POST | `/admin/forms` | Create a draft: `{ title, description?, slug? }` |
| GET | `/admin/forms?page=&limit=` | List forms |
| GET | `/admin/forms/:id` | Form with its draft |
| PUT | `/admin/forms/:id/draft` | `{ title?, description?, fields, settings }` → `{ data, warnings }` |
| POST | `/admin/forms/:id/publish` | → `{ data, warnings }` |
| POST | `/admin/forms/:id/close` | Stop accepting responses |
| DELETE | `/admin/forms/:id` | Soft delete |
| GET | `/admin/forms/:id/submissions?page=&limit=&version=` | Paginated submissions |
| GET | `/admin/forms/:id/submissions/export` | CSV. Grids get one `Question [Row]` column per row; multiple selections are joined with `; `. |
| GET | `/forms/:slug` | Latest published version. Returns 404 for draft, closed or deleted forms. |
| POST | `/forms/:slug/submissions` | `{ answers, company_website? }` → `{ id, confirmationMessage }` |

## Adding a new field type

TypeScript checks every `switch` and `Record` over `FieldType` for completeness. After step 1, `npm run typecheck` lists most of the places below that still need the new type.

1. `packages/shared/src/schemas/fields.ts`: add the type to `FIELD_TYPES`, write its `xxxFieldSchema` (spread `base`, add a `type: z.literal('xxx')` and its config), and add it to the `fieldSchema` discriminated union.
2. `packages/shared/src/schemas/operators.ts`: add the operators rules may use against it.
3. `packages/shared/src/schemas/form-definition.ts`: add a case to `ruleValueError` if rule values need a specific check.
4. `packages/shared/src/engine/answer-schemas.ts`: add a case to `buildAnswerSchema` that validates a non-empty answer.
5. `packages/shared/src/engine/visibility.ts`: change this file only if the answer shape is not a string, number or array and the operators need special comparison.
6. `packages/shared/test/fields.test.ts`: add tests for a valid answer and for each rule violation.
7. `apps/web/src/components/fields/XxxField.tsx`: add the input component, which receives `FieldProps<FieldOf<'xxx'>>`.
8. `apps/web/src/components/fields/FieldRenderer.tsx`: add a case to `renderInput`. If the input is a group (radios or checkboxes), also add the type to `GROUP_TYPES` in `FieldShell.tsx`.
9. `apps/web/src/features/builder/field-meta.ts`: add its label and icon.
10. `apps/web/src/features/builder/field-factory.ts`: add its defaults in `build`.
11. `apps/web/src/features/builder/config/ConfigPanel.tsx`: add its config UI.
12. `apps/web/src/features/builder/LogicPanel.tsx`: update `ValueInput` if rules against it need a special value picker.
13. `apps/api/src/submissions/csv-export.ts` and `apps/web/src/features/responses/format-answer.ts`: update these only if the answer is an object (like the grids) rather than a scalar or array.

The API needs no other changes: it stores and validates whatever the shared package defines.

## Known limits

- "Today" for `disallowPast` / `disallowFuture` is the validator's local date. The browser and the server can disagree near midnight across time zones. Pass `today` to `validateSubmission` to pin a time zone.
- CSV export builds the whole file in memory. Switch to a Mongo cursor and a stream before you reach tens of thousands of responses.
- "One response per person" uses a hash of the IP address. People on a shared network (an office or a carrier NAT) count as one person.
