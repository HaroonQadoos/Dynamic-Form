# Dynamic Form – progress

## Current state
- Monorepo, npm workspaces: `packages/shared` (Zod engine), `apps/api` (NestJS, :3000), `apps/web` (React/Vite, :5173), Mongo in Docker.
- Logins: super admin `admin@example.com` / `admin12345` (apps/api/.env), demo doctor `doctor@example.com` / `doctor12345` (seed). Roles: super_admin (can do anything: templates, doctors, every doctor form + responses) and doctor (own forms + responses).
- Git: initial commit on `master`, remote origin = github.com/HaroonQadoos/Dynamic-Form (public). `qa-reports/` is git-ignored.
- Full QA done 2026-12-03 (report in qa-reports/), all security + low bugs fixed; open: BUG-002. Not yet checked: grid questions.

## Log

### 2026-12-01
- Built the project: shared Zod engine, NestJS API, React builder + public form.
- Question batches (named groups, e.g. Introduction / Professional).
- Three-panel builder: types left, live preview middle, inspector right.

### 2026-12-02
- Forest green/lime theme (`apps/web/src/index.css`), dark + light via `data-theme`, `--color-on-brand` token, `.glow-card`.
- `AdminLayout.tsx`: collapsible sidebar, top bar with search (`?q=`), `ThemeSwitch.tsx`.
- `FormsListPage.tsx`: Overview with 4 stat cards + filtered form list.
- Public form: one batch per page with a numbered stepper (was one question per step), forced light/white page (`FormRenderer.tsx`, `PublicFormPage.tsx`, `FormHeader.tsx`).
- Themed native dropdowns (`appearance: base-select`) in `index.css`.
- Inspector horizontal scroll fixed (`min-w-0` in config editors, `overflow-x-hidden` asides).
- Builder: "✎ Edit" on question row, "✓ Save question" in `FieldInspector.tsx` (saves + deselects).
- Added CLAUDE.md + this PROGRESS.md.
- Doctor → patient links: Responses page has "Send to patient" (name → copies `/f/<slug>?patient=<name>`). Public form sends `patient`; stored on submission (`submission.schema.ts`, `submit-body.schema.ts`, shared `SubmitBody`/`SubmissionRecord`); Patient column in table + CSV (e2e test updated). Open: name is in URL (no per-patient token/login), not browser-checked yet.
- Dev autofill: "Autofill (dev)" switch bottom-right of public form (only in `npm run dev`, hidden in prod build). On = fills every question with a valid sample (`features/public-form/sample-answers.ts`), off = clears. `FormRenderer` got `autofill` prop. Verified: customer-feedback steps 1→10 with no validation errors.
- Secure patient links (replaces `?patient=`): `invites` collection (`submissions/invite.schema.ts`, `invites.controller.ts`). Admin `POST/GET /admin/forms/:id/invites`; public `GET /forms/:slug/invites/:token`. Link = `/f/<slug>?invite=<24-char random token>`; server sets `submission.patient` from the invite, claims it atomically, link dead after one submit (410). Bad answers don't spend it. Responses page: "Create & copy link" + invite list (Waiting / Answered). Public page greets "For <name>" or shows dead-link message. e2e test added; test rate budget 10→20. Browser-verified end to end (left one "Ali Khan" test response on customer-feedback).
- Note: running API was restarted by Claude via `node dist/main` (watcher hadn't reloaded); restart `npm run dev` to get watch back.
- Fix: Responses page didn't update after a patient submitted (global `refetchOnWindowFocus: false` in `main.tsx`). `useSubmissions` + `useInvites` now poll every 10s and refetch on tab focus (`api/admin.ts`). Verified: Waiting → Answered with no reload. Left a "Refresh Test" test response.
- Responses table no longer shows every answer: columns Patient / Submitted / Version / "View form →" (row clickable). New page `pages/ResponseDetailPage.tsx` at `/admin/forms/:id/responses/:sid` shows the filled form read-only (questions grouped by batch, rating as stars, checkboxes as chips, grids as row→column). API `GET /admin/forms/:id/submissions/:sid` returns `SubmissionDetail` (submission + the form version it was answered on). Full data still via Export CSV. Browser-verified.
- 2026-12-02: Public form restyled like the reference: serif centred title, circle stepper (one page per batch, all its questions at once), grey card, white pill inputs, full-width submit with arrow (`FormRenderer.tsx`, `Stepper.tsx`, `FormHeader.tsx`, `.public-form` in `index.css`, Playfair font in `index.html`).
- 2026-12-02: Response detail page restyled to match the public form: white panel, serif centred title, centred patient/submitted/version, numbered batch headings, grey card per batch, answers in white pill boxes, amber stars (`ResponseDetailPage.tsx`).
- 2026-12-02: Public form gets a last "Done" step in the stepper: while sending it shows a spinner ("Submitting…"), then a success card (check pop-in, "All done", confirmation message) with every step ticked. Confirmation now rendered by `FormRenderer` via `done` prop; builder preview uses it too (with "Fill again").
- 2026-12-02: Public form inputs and response-detail answer boxes now rounded rectangles (10px radius) instead of pills.
- 2026-12-02: Public form stepper spans the full window width (`.stepper-wide` breakout, body overflow-x clip). Lines between steps fill green: done steps full, the current step's line grows with the share of its questions answered (`fill` prop on `Stepper`).
- 2026-12-02: Public form redesigned after a reference (in our theme): beige canvas, small serif form title, full-width tab stepper (small caps labels, green underline that fills as questions are answered), big uppercase batch heading, each question a square outlined box with a small caps label inside and borderless input, square uppercase NEXT/BACK buttons. Removed the "For <patient>" line. `Stepper.tsx` (also used by builder), `FormRenderer.tsx`, `FormHeader.tsx`, `FieldShell.tsx` (`q-field` class), `index.css`.
- 2026-12-02: Public form boxes and buttons rounded (14px / rounded-xl), not square. New optional `placeholder` on short_answer + paragraph (shared schema, builder setting "Placeholder" in TextConfig, rendered in ShortAnswerField/ParagraphField); empty = nothing shown. Shared + API rebuilt, API restarted.
- 2026-12-02: Public form text green (title, batch heading, labels, inputs, options via `.public-form` color). Stepper back to circles (number → filled green ✓ when done, green ring for current) with full-width lines that fill green as answers come in.
- 2026-12-02: Public form question boxes, Back button and Done box get a soft green border (brand-500 @45%); focused box gets a solid green 2px outline.
- 2026-12-02: Focused public-form box keeps 1px border, only turns solid green (no extra outline).
- 2026-12-02: Public form errors shown as one banner above the buttons (light red box, first error on the page); per-question inline error text hidden on the public form (boxes still turn red). `firstMessage` exported from FieldRenderer.
- 2026-12-02: Public form dropdown/date/time fill the whole question box (arrow/icon at the right edge) instead of stopping mid-box.
- 2026-12-02: Pointer cursor on all enabled buttons, selects, checkboxes/radios and their labels (global rule in index.css; note: `:has(> …)` selectors get dropped by the CSS build, keep them plain). New `components/ui/Spinner.tsx`; spinner shown inside busy buttons: Sign in, + Create, Delete form, Close form, Save, Publish, Export CSV, Create & copy link, public Next/Submit.
- 2026-12-02: Public form wider (max-w-3xl, ~736px); stepper no longer full-window, it now spans exactly the form width (removed `.stepper-wide` breakout).
- 2026-12-02: Public stepper shows only current + next step (`show={2}` window on `Stepper`; at the end shows the last two); form width reduced to max-w-2xl (~640px). Builder stepper still shows all steps.
- 2026-12-02: Public stepper back to showing all steps (removed the `show` window prop).
- 2026-12-02: Stepper titles now hang under each circle (absolute, centred) so the line runs straight circle-to-circle; builder stepper gets the same.
- 2026-12-02: Builder Publish button is disabled and reads "✓ Published" when the live version already matches the draft. API adds `hasUnpublishedChanges` to AdminForm (draft+title+description vs live version, defaults applied, keys sorted; invalid draft counts as changed). Builder now reads status from the query cache (was stale `publish.data`). e2e asserts it. Shared + API rebuilt, API restarted.
- 2026-12-02: Builder autosave removed. Edits stay local ("Unsaved changes") until Save; Publish still saves first then publishes. Leaving/reloading with unsaved edits still warns (beforeunload). `useAutosave.ts` keeps the name but no timer.
- 2026-12-02: Paragraph + short answer use a Quill rich-text editor (`components/fields/RichTextEditor.tsx`, quill 2): bold/italic/underline/strike, lists, links, clear (short answer: one line, Enter blocked, no lists). Short answers with an email/phone/URL/number pattern stay a plain input. Answers stored as HTML. Shared `richTextToPlain`/`isRichText` (`engine/rich-text.ts`): length limits, patterns, required/empty and logic rules all use the visible text (raw HTML capped at 10×max+1000). API `sanitizeAnswers` (sanitize-html allowlist p/br/strong/em/u/s/ol/ul/li/a http(s)/mailto) for text questions, other answers still fully stripped. CSV exports plain text; response page renders the HTML via DOMPurify (`.rich-answer`). Tests: shared `rich-text.test.ts`, e2e checks `<script>` removal. Browser-verified submit → DB → response page. Note: Vite served a stale index.css after the npm install; `touch index.css` fixed it.
- 2026-12-02: Rich text is now opt-in per question: new optional `richText` on short_answer + paragraph (shared schema). Builder setting "Rich text editor" toggle in TextConfig (hidden for short answers with a format like email). Off (default) = plain input/textarea as before; on = Quill editor. API keeps formatting only for questions with richText on; others are stripped to plain text as before. Browser-verified toggle on/off in builder preview (not saved).
- 2026-12-02: Images in rich-text paragraphs (opt-in). Shared: `allowImages` on paragraph, `MAX_IMAGES_PER_ANSWER`=5, `MAX_IMAGE_BYTES`=5MB, `IMAGE_MIME_TYPES`, `uploadIdsIn`, `hasRichContent` (image-only answer counts as answered), `UploadResult`. API: `uploads` collection (bytes in Mongo, TTL 24h while unclaimed), `POST /forms/:slug/uploads` (multipart "file", throttled, file type checked from bytes, 403 unless a live paragraph has richText+allowImages), `GET /admin/uploads/:uid` (JWT, claimed only, `no-store`). Answers keep only `<img data-upload="id">` (src/other attrs dropped; images stripped on fields without allowImages); submit checks each id is a fresh upload of this form (400 otherwise) and claims them. Web: editor image button/paste/drop → upload via `ImageUploadContext` (public page = real upload, builder preview = local only), local preview; response page fetches images with the token. Builder toggle "Allow images" under Rich text editor. Tests: e2e upload/sanitize/auth/reuse, shared image-only answer. Browser-verified upload → submit → doctor view (temp form deleted).
- 2026-12-02: New question type `file_upload` ("File upload" 📎). Settings: accept images and/or PDF, max files 1–10 (default 1), max size per file 1–10 MB. Answer = `[{id, name}]` (shared `FileAnswer`, `FILE_KINDS`, `FILE_KIND_MIME`, `MAX_FILE_MB`; rules: is empty / is not empty). Uploads now carry the question key (`field` in the multipart body): server checks the file type from its bytes against that question (paragraph images or file_upload kinds/size), stores name (cleaned) + fieldKey; on submit every file must be a fresh upload for that same question, names replaced by the stored ones. Doctor download sends CSP sandbox + filename. Patient UI: drop zone + "Choose files", list with thumbnail/remove, uploading spinner (`FileUploadField.tsx`). Response page: thumbnail, Open, Download (fetched with token). CSV lists file names. Seed form gained "Photo or PDF of your receipt" (re-run seed to see it). `image-upload.ts` → `upload-context.ts` (`UploadContext(file, fieldKey)`). File question uses fieldset/legend so clicking it in the builder doesn't open the file picker. Tests: shared file answers, e2e per-question type check/name cleaning/cross-question reuse/CSV. Browser-verified (temp form deleted).

### 2026-12-03 — Images in short-answer rich text
- `allowImages` now on short_answer too (rich text on, no format pattern). Shared `acceptsImages(field)` used by upload service + sanitizer.
- Single-line editor toolbar gets the image button when on; builder "Allow images" toggle shows for short answers.
- Tests: shared 87, API 20 pass; checked in builder.

### 2026-12-03 — Images on by default with rich text
- Turning "Rich text editor" on also turns "Allow images" on (still switchable off). Existing questions unchanged.

### 2026-12-03 — Rich text on by default for new text questions
- New short answer / paragraph fields start with `richText: true, allowImages: true` (field-factory). Existing fields unchanged.

### 2026-12-03 — Roles: super admin templates + doctors
- Users get `role` (super_admin | doctor), `name`, `disabled`. JwtAuthGuard loads the user from the DB on every request (disable = instant sign-out) and checks `@Roles(...)` (`auth/roles.decorator.ts`). `GET /auth/me`. Super admin only: `GET/POST/PUT /admin/doctors` (add, rename, reset password, disable).
- Forms get `isTemplate` + `templateId`. Super admin's forms are global templates: publish = available to doctors, close = withdrawn, never reachable on `/f/:slug` (public lookups exclude templates). Doctor: `POST /admin/forms/:id/copy` makes an independent copy of a template's live version.
- Access (`FormsService.findFor(id, actor, 'read'|'edit'|'responses')`): doctor owns own forms only (others 404); super admin reads doctor forms (403 on edit), never responses/invites/export/files (403). Doctors read published templates only (they get the live version, not the draft). `GET /admin/forms?scope=mine|templates|doctors`; summaries carry `isTemplate`, `ownerName`; AdminForm has `canEdit`.
- Web: sidebar by role (super: Templates / Doctor forms / Doctors; doctor: My forms / Templates), header shows name + role. `FormsListPage` takes `scope` (per-role text + actions), new `DoctorsPage`, Builder shows a read-only preview (`ReadOnlyForm`, with "Use this template" for doctors) when `canEdit` is false; template wording (Publish to doctors, Withdraw, no Responses/View live). Login title "Sign in"; cache cleared on login/sign-out.
- Seed: upserts super admin + demo doctor, customer-feedback owned by the doctor, adds a "customer-feedback-template" global template.
- Data migration (done by hand on local DB): existing 6 forms moved to the demo doctor; alice/bob/carol set to role doctor.
- Tests: API 24 pass (new "roles and templates" block: template not public, doctor copy, super admin read-only/no responses, doctor isolation, disable → 401). Browser-checked both roles (Playwright mouse clicks were stuck; used DOM clicks; test copy deleted).
- Open: no doctor self-service password change; disabled doctor's live forms still accept patients; super admin can't make own patient forms.

### 2026-12-03 — Super admin can do anything
- `FormsService.can()`: super_admin → always allowed (edit any doctor form, responses, invites, CSV, files, copy templates). Doctors unchanged.
- `CreateFormDto.template` (super admin only; `false` = patient form instead of template). "Doctor forms" page now has Create ("New patient form title") and Edit/Responses/Open/Delete per form. Builder breadcrumb "Doctor forms" + "by <doctor>" when editing someone's form.
- e2e updated (super admin edits doctor form, reads submissions/CSV, creates invite, creates non-template form). API 24 pass, web typecheck OK, browser-checked Doctor forms list + Responses as super admin.

### 2026-12-03 — Themed popups instead of browser dialogs
- New `components/ui/Dialog.tsx`: `confirmDialog({title, message, confirmLabel, danger})` / `promptDialog({..., input})` return promises; `<DialogHost />` mounted once in `main.tsx`. Native `<dialog>` (focus trap, Esc/backdrop click = cancel, Cancel focused for safety), blurred backdrop + pop-in animation (`.app-dialog` in `index.css`), works in light and dark. New `buttonClass.dangerSolid`.
- Replaced every `window.confirm/prompt`: delete form/template, delete question, delete batch, close form / withdraw template (BuilderPage), disable doctor, reset password (DoctorsPage, now a password field with 8-char check).
- Left native: the browser's "leave page with unsaved changes" warning (browsers don't allow custom UI there).

### 2026-12-03 — Doctor name in form links
- New patient forms (created or copied from a template) get slugs like `dr-haroon-blood-test-3f9a`: `doctorPrefix(name)` in `forms/slug.ts` (falls back to email name; no "dr-dr" if the name starts with Dr). Templates keep plain slugs (never public). Existing forms keep their old links so sent links don't break.
- e2e asserts the copy slug (`dr-test-intake-xxxx`). API 24 pass, API restarted.

### 2026-12-03 — Flow doc updated
- "Dynaform Request Flow" artifact (https://claude.ai/artifact/SUfm78VUBT6eJueaBjzzNk) now covers: who-can-do-what table, template/doctor setup sequence (add doctor → template → doctor copy), doctor-name links, uploads in the patient flow, file checks on submit, rich text + file upload in the types table, access/upload functions. `docs/workflow.html` (2026-12-01) is older and not updated.

### 2026-12-03 — Full QA run (no app code changed)
- Report: `qa-reports/dynamic-form-2026-12-03-17-02/` (executive-summary, release-readiness, bug-report.csv, test-cases.csv, screenshots, re-runnable `automated-tests/qa-api-suite.mjs` + `qa-ui-workflows.mjs`, need `QA_SUPER_PW`/`QA_DOC_PW` env). HTML summary: https://claude.ai/artifact/JeXW8FuTMBAYuN1RvCWKB1
- 163 tests: 123 pass, 20 fail, 8 blocked (tools missing), 10 not tested, 2 N/A. Decision NO-GO for real patient data until sign-in is hardened.
- Open: SEC-001 login not rate-limited (High); SEC-002 /docs public + login example has default admin password; SEC-003 old token valid after password reset; SEC-005 npm audit (sanitize-html, dompurify); BUG-001 admin sidebar unusable on phones; BUG-002 disabled doctor's forms stay live; Low: double-click Create duplicates, whitespace title, publish w/o changes bumps version, doctor can open Doctors page UI, /admin blank, unhandled promise errors, stepper label clipped at 320px, contrast/targets/h1; SEC-004 no helmet.
- QA data removed from local DB. `qa-reports/` is not in .gitignore yet.

### 2026-12-03 — QA fixes (security + phone layout)
- SEC-001 login throttled: `@UseGuards(ThrottlerGuard)` + `@Throttle` on POST /auth/login, `LOGIN_RATE_LIMIT` (default 10/min per IP) in `config.ts`.
- SEC-002 `login.dto.ts` examples are fake; Swagger `/docs` only when `config().docs` (off with `NODE_ENV=production` or `DOCS=0`).
- SEC-003 `User.tokenVersion` (default 0), JWT carries `ver`; password reset / upsert bumps it; `JwtAuthGuard` rejects mismatches (401 "Session ended").
- SEC-004 `app.setup.ts`: no X-Powered-By; nosniff, X-Frame-Options DENY, Referrer-Policy no-referrer, CSP `default-src 'none'` (not on /docs).
- SEC-005 `npm audit fix`: sanitize-html 2.18.2, dompurify 3.5.1 (quill low advisory left; fix is a downgrade). Note: `--omit=dev` pruned devDeps, restored with `npm install`.
- BUG-001 phones: `AdminLayout` sidebar starts collapsed below 768px, opens as a fixed overlay, closes on navigation; search box `min-w-0`; action rows `flex-wrap` (FormsListPage, DoctorsPage); responses table `overflow-x-auto`; builder tabs `max-w-full overflow-x-auto`.
- Tests: e2e 27 (new: password reset ends session, security headers + docs, login 429). Shared 87, typecheck, build OK. Live re-test: 11/11 security probes, 320/375px no sideways scroll.
- Still open: BUG-002 disabled doctor's forms stay live; Low bugs (double-click Create, whitespace title, publish w/o change, doctor sees Doctors page UI, /admin blank, unhandled rejections, stepper label 320px, contrast/targets/h1). Prod: set NODE_ENV=production and change the default admin password.

### 2026-12-03 — Low bugs fixed
- BUG-003 double-click Create/Use: `useRef` busy guard (FormsListPage). BUG-004 title/description trimmed (`create-form.dto.ts`), whitespace title → 400. BUG-005 publish with no changes keeps the version (`draftDiffers` in form.mapper, used by forms.service publish).
- BUG-006 Doctors page shows "not available" for doctors. BUG-007 `/admin` → `/admin/forms`. BUG-008 login try/catch; clipboard failure opens a copy-link dialog (Dialog `input.defaultValue`).
- BUG-009 stepper edge labels anchored left/right. A11Y: light slate-500 `#62695a`, char counter slate-500, IconButton ≥24px, builder title is `h1`.
- Tests: e2e 29, typecheck + build OK, browser workflows 22/22, contrast 0 failures. QA data cleaned.
- Open: BUG-002 (disabled doctor's forms stay live, needs a decision), quill advisory, breadcrumb/not-found h1, `qa-reports/` not in .gitignore. Note: `nest --watch` stopped restarting; API was restarted by hand from dist (restart `npm run dev` to get watch back).

### 2026-12-04 — Breadcrumbs, not-found h1, quill pin
- BuilderPage: breadcrumb links `inline-flex min-h-6 items-center` (24 px); read-only preview title is `h1`.
- main.tsx catch-all and PublicFormPage error now wrapped in `<main>` with an sr-only `h1`.
- apps/web/package.json: `quill` pinned to `2.0.2` (advisory GHSA-v3m3-f69x-jf25 hits only 2.0.3). Rich text typing/bold/submit re-tested live; `npm audit` now only jest dev-only moderates.
- Open: BUG-002 (needs a decision). Unpin quill when a fixed release (>2.0.3) ships.
