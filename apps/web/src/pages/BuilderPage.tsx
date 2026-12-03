import { draftUpdateSchema, issuesByPath, type AdminForm, type Field, type FieldType } from '@dynamic-form/shared';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { useAdminForm, useCloseForm, useCopyTemplate, usePublish, useSaveDraft } from '../api/admin';
import { ApiError } from '../api/client';
import { confirmDialog } from '../components/ui/Dialog';
import { FieldRenderer } from '../components/fields/FieldRenderer';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { StatusBadge } from '../components/ui/StatusBadge';
import { buttonClass, cardClass, inputClass, panelClass } from '../components/ui/styles';
import { BuilderSidebar } from '../features/builder/BuilderSidebar';
import { describePath, errorsForQuestion, errorsOutsideQuestions } from '../features/builder/errors';
import { FieldInspector } from '../features/builder/FieldInspector';
import { Preview } from '../features/builder/Preview';
import { QuestionList, type DragHandle } from '../features/builder/QuestionList';
import { SectionHeader } from '../features/builder/SectionHeader';
import { SettingsPanel } from '../features/builder/SettingsPanel';
import { useAutosave, type SaveStatus } from '../features/builder/useAutosave';
import { useBuilder } from '../features/builder/useBuilder';
import { Stepper } from '../features/public-form/Stepper';
import { Spinner } from '../components/ui/Spinner';
import { ThemeSwitch } from '../components/ui/ThemeSwitch';

const TABS = ['build', 'settings', 'preview'] as const;
type Tab = (typeof TABS)[number];
type Device = 'desktop' | 'phone';

const SAVE_LABEL: Record<SaveStatus, string> = { saved: 'All changes saved', unsaved: 'Unsaved changes', saving: 'Saving…', error: 'Not saved: fix errors' };

const iconButton = 'flex size-7 items-center justify-center rounded-md text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900';

export function BuilderPage() {
  const { id = '' } = useParams();
  const form = useAdminForm(id);
  if (form.isPending) return <Loading />;
  if (form.error) return <ErrorNotice error={form.error} />;
  if (!form.data.canEdit) return <ReadOnlyForm form={form.data} />;
  return <BuilderEditor key={form.data.id} form={form.data} />;
}

/** Doctor previewing a template (can copy it), or super admin looking at a doctor's form. */
function ReadOnlyForm({ form }: { form: AdminForm }) {
  const copy = useCopyTemplate();
  const navigate = useNavigate();
  const back = form.isTemplate ? { to: '/admin/templates', label: 'Templates' } : { to: '/admin/doctor-forms', label: 'Doctor forms' };
  return (
    <div className="flex min-h-dvh flex-col gap-3 p-3">
      <header className={`${panelClass} flex flex-wrap items-center gap-3 px-3 py-2`}>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          <Link to={back.to} className="eyebrow inline-flex min-h-6 items-center hover:text-slate-800">
            {back.label}
          </Link>
          <span className="text-slate-400">/</span>
          <h1 className="max-w-[16rem] truncate font-medium">{form.title}</h1>
        </nav>
        {!form.isTemplate && <StatusBadge status={form.status} />}
        <span className="eyebrow">
          {form.isTemplate ? 'Template preview' : `Read-only · by ${form.ownerName ?? 'a doctor'}`}
          {form.currentVersion ? ` · v${form.currentVersion}` : ''}
        </span>
        <div className="ml-auto flex items-center gap-3">
          <ThemeSwitch />
          {form.isTemplate && (
            <button
              type="button"
              className={`${buttonClass.primary} text-xs whitespace-nowrap`}
              disabled={copy.isPending}
              onClick={async () => navigate(`/admin/forms/${(await copy.mutateAsync(form.id)).id}/edit`)}
            >
              {copy.isPending && <Spinner />}
              Use this template
            </button>
          )}
        </div>
      </header>
      {copy.error && <ErrorNotice error={copy.error} />}
      <p className="rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-700">
        {form.isTemplate
          ? 'Try it out below. "Use this template" gives you your own copy to edit and send to patients; the template stays unchanged.'
          : "You can view this doctor's form but not change it. Patient responses are private to the doctor."}
      </p>
      <div className={`${panelClass} min-h-0 flex-1 overflow-y-auto p-4 sm:p-6`}>
        <div className="mx-auto max-w-2xl">
          <Preview
            title={form.title}
            description={form.description}
            fields={form.draft.fields}
            sections={form.draft.sections ?? []}
            settings={form.draft.settings}
          />
        </div>
      </div>
    </div>
  );
}

function BuilderEditor({ form }: { form: AdminForm }) {
  const b = useBuilder(form);
  const { draft } = b;
  const save = useSaveDraft(form.id);
  const publish = usePublish(form.id);
  const close = useCloseForm(form.id);
  const autosave = useAutosave(draft, async (d) => (await save.mutateAsync(d)).warnings);
  const [tab, setTab] = useState<Tab>('build');
  const [device, setDevice] = useState<Device>('desktop');
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | undefined>();
  // The canvas is a live preview: people can type into it, nothing is validated or saved.
  const preview = useForm<Record<string, unknown>>();

  // Same schema as the server: instant feedback; server errors win when they match what is on screen.
  const localErrors = useMemo(() => {
    const r = draftUpdateSchema.safeParse(draft);
    return r.success ? {} : issuesByPath(r.error.issues);
  }, [draft]);
  const errors = autosave.serverErrors ?? localErrors;
  const generalErrors = errorsOutsideQuestions(errors);

  const sections = draft.sections;
  const stepIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === sectionId),
  );
  const current = sections[stepIndex];
  const canvasFields = current ? draft.fields.filter((f) => f.sectionId === current.id) : draft.fields;
  const selected = draft.fields.find((f) => f.id === selectedId);
  const rank = (f: Field) => sections.findIndex((s) => s.id === f.sectionId);

  const select = (id: string) => {
    setSelectedId(id);
    const f = draft.fields.find((x) => x.id === id);
    if (f?.sectionId) setSectionId(f.sectionId);
  };
  const addField = (type: FieldType) => setSelectedId(b.addField(type, current?.id));

  const onPublish = async () => {
    setNotice(null);
    if (autosave.dirty && !(await autosave.saveNow())) return setTab('build');
    try {
      const res = await publish.mutateAsync(undefined);
      autosave.setWarnings(res.warnings);
      setNotice(
        form.isTemplate
          ? `Published version ${res.data.currentVersion}. Doctors can use it now; copies they already made don't change.`
          : `Published version ${res.data.currentVersion}.`,
      );
    } catch (e) {
      setNotice(e instanceof ApiError ? `${e.message}: ${Object.values(e.body.errors).flat().join(' ')}` : 'Publish failed.');
    }
  };

  const onDelete = async (field: Field) => {
    const refs = draft.fields.filter((f) => f.conditions?.rules.some((r) => r.fieldKey === field.key));
    const ok = await confirmDialog({
      title: `Delete "${field.label}"?`,
      message: refs.length ? `It is used in the logic of: ${refs.map((r) => `"${r.label}"`).join(', ')}.\nThose rules will need to be fixed.` : undefined,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    b.removeField(field.id);
    if (selectedId === field.id) setSelectedId(null);
  };

  const onDeleteSection = async (id: string, title: string, count: number) => {
    const ok = await confirmDialog({
      title: `Delete batch "${title}"?`,
      message: count ? `Its ${count} question(s) move to the neighbouring batch.` : undefined,
      confirmLabel: 'Delete batch',
      danger: true,
    });
    if (ok) b.removeSection(id);
  };

  const renderRow = (field: Field, _: number, handle: DragHandle) => {
    const i = draft.fields.indexOf(field);
    const isSelected = field.id === selectedId;
    const hasErrors = errorsForQuestion(errors, i).length > 0;
    const border = hasErrors ? 'border-red-300' : isSelected ? 'border-brand-500 bg-brand-50/40' : 'border-transparent hover:border-slate-200';
    return (
      <div className={`group relative rounded-xl border p-3 transition ${border}`} onClick={() => select(field.id)} onFocusCapture={() => select(field.id)}>
        <div
          className={`absolute -top-3.5 right-3 z-10 flex gap-0.5 rounded-lg border border-slate-200 bg-panel p-0.5 transition group-focus-within:opacity-100 group-hover:opacity-100 ${isSelected ? 'opacity-100' : 'opacity-0'}`}
        >
          <span className="eyebrow self-center px-1.5">Q{i + 1}</span>
          <button
            type="button"
            className={`${iconButton} cursor-grab touch-none active:cursor-grabbing`}
            aria-label={`Reorder question ${i + 1}`}
            {...handle.attributes}
            {...handle.listeners}
          >
            ⠿
          </button>
          <button type="button" className={`${iconButton} w-auto px-1.5`} aria-label="Edit question" title="Edit" onClick={() => select(field.id)}>
            ✎ Edit
          </button>
          <button type="button" className={iconButton} aria-label="Duplicate question" title="Duplicate" onClick={() => b.duplicateField(field.id)}>
            ⧉
          </button>
          <button type="button" className={iconButton} aria-label="Delete question" title="Delete" onClick={() => onDelete(field)}>
            🗑
          </button>
        </div>
        {hasErrors && <p className="eyebrow mb-2 text-red-600">Needs fixing · see the right panel</p>}
        <FieldRenderer field={field} control={preview.control} flat />
      </div>
    );
  };

  const live = form; // kept fresh: every save/publish/close writes the result into the query cache
  const upToDate = !!live.currentVersion && !live.hasUnpublishedChanges && !autosave.dirty;

  return (
    <div className="flex min-h-dvh flex-col gap-3 p-3 lg:h-dvh">
      <header className={`${panelClass} flex flex-wrap items-center gap-3 px-3 py-2`}>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          <Link to={form.ownerName ? '/admin/doctor-forms' : '/admin/forms'} className="eyebrow inline-flex min-h-6 items-center hover:text-slate-800">
            {form.isTemplate ? 'Templates' : form.ownerName ? 'Doctor forms' : 'Forms'}
          </Link>
          <span className="text-slate-400">/</span>
          <h1 className="max-w-[16rem] truncate font-medium">{draft.title || 'Untitled form'}</h1>
        </nav>
        <StatusBadge status={live.status} />
        {form.isTemplate && <span className="eyebrow">Global template</span>}
        {form.ownerName && <span className="eyebrow">by {form.ownerName}</span>}
        {live.currentVersion && <span className="eyebrow">live v{live.currentVersion}</span>}

        <div
          role="tablist"
          aria-label="Builder views"
          className="mx-auto flex max-w-full overflow-x-auto rounded-full border border-slate-200/70 bg-surface p-1"
        >
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t}
              aria-controls={`panel-${t}`}
              onClick={() => setTab(t)}
              className={`rounded-full px-3 py-1 text-xs capitalize transition ${tab === t ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {t}
            </button>
          ))}
          {!form.isTemplate && (
            <Link to={`/admin/forms/${form.id}/responses`} className="rounded-full px-3 py-1 text-xs text-slate-500 hover:text-slate-800">
              Responses
            </Link>
          )}
        </div>

        <ThemeSwitch />
        <span className={`text-xs whitespace-nowrap ${autosave.status === 'error' ? 'text-red-600' : 'text-slate-500'}`} role="status">
          {SAVE_LABEL[autosave.status]}
        </span>
        {live.status === 'published' && (
          <>
            {!form.isTemplate && (
              <a href={`/f/${form.slug}`} target="_blank" rel="noreferrer" className={`${buttonClass.ghost} px-2.5 text-xs whitespace-nowrap`}>
                View live ↗
              </a>
            )}
            <button
              type="button"
              className={`${buttonClass.ghost} px-2.5 text-xs whitespace-nowrap`}
              disabled={close.isPending}
              onClick={async () =>
                (await confirmDialog(
                  form.isTemplate
                    ? {
                        title: 'Withdraw this template?',
                        message: 'Doctors stop seeing it. Copies they already made are kept.',
                        confirmLabel: 'Withdraw',
                        danger: true,
                      }
                    : {
                        title: 'Close this form?',
                        message: 'Patients can no longer submit it. Existing responses are kept.',
                        confirmLabel: 'Close form',
                        danger: true,
                      },
                )) && close.mutate(undefined)
              }
            >
              {close.isPending && <Spinner />}
              {form.isTemplate ? 'Withdraw' : 'Close form'}
            </button>
          </>
        )}
        <button
          type="button"
          className={`${buttonClass.secondary} px-3 text-xs`}
          disabled={autosave.status === 'saving' || !autosave.dirty}
          onClick={autosave.saveNow}
        >
          {autosave.status === 'saving' && <Spinner />}
          Save
        </button>
        <button
          type="button"
          className={`${buttonClass.primary} text-xs whitespace-nowrap`}
          disabled={publish.isPending || draft.fields.length === 0 || upToDate}
          title={upToDate ? 'Live version is up to date' : undefined}
          onClick={onPublish}
        >
          {publish.isPending ? <Spinner /> : upToDate ? '✓' : '↑'}{' '}
          {publish.isPending
            ? 'Publishing…'
            : upToDate
              ? 'Published'
              : live.currentVersion
                ? 'Publish changes'
                : form.isTemplate
                  ? 'Publish to doctors'
                  : 'Publish form'}
        </button>
      </header>

      {(notice || autosave.warnings.length > 0) && (
        <div className="space-y-2">
          {notice && (
            <p className="rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-700" role="status">
              {notice}
            </p>
          )}
          {autosave.warnings.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800" role="status">
              {autosave.warnings.map((w) => (
                <li key={w}>⚠ {w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'build' && (
        <div role="tabpanel" id="panel-build" aria-labelledby="tab-build" className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[288px_minmax(0,1fr)_340px]">
          <aside aria-label="Add and organise" className={`${panelClass} overflow-x-hidden overflow-y-auto p-4`}>
            <BuilderSidebar
              fields={draft.fields}
              sections={sections}
              currentSection={current?.id}
              onAddField={addField}
              onSelectSection={setSectionId}
              onAddSection={b.addSection}
              onSelectField={select}
            />
          </aside>

          <section aria-label="Live preview" className={`${panelClass} flex min-h-0 flex-col`}>
            <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-2.5">
              <p className="eyebrow">Live preview{current ? ` · step ${stepIndex + 1} of ${sections.length}` : ''}</p>
              <div role="group" aria-label="Preview width" className="flex gap-1">
                {(['desktop', 'phone'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={device === d}
                    onClick={() => setDevice(d)}
                    className={`eyebrow rounded-md px-2 py-1 ${device === d ? 'bg-slate-100 text-slate-900' : 'hover:text-slate-800'}`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              <div className={`mx-auto space-y-6 transition-all ${device === 'phone' ? 'max-w-sm' : 'max-w-2xl'} ${cardClass}`}>
                <div className="flex items-start gap-3">
                  <span aria-hidden className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500">
                    ☰
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      className={`${inputClass} border-transparent bg-transparent px-1 py-0.5 text-lg font-medium hover:bg-field`}
                      aria-label="Form title"
                      value={draft.title}
                      onChange={(e) => b.setMeta({ title: e.target.value, description: draft.description })}
                    />
                    <textarea
                      rows={1}
                      className={`${inputClass} resize-none border-transparent bg-transparent px-1 py-0.5 text-xs text-slate-500 hover:bg-field`}
                      aria-label="Form description"
                      placeholder="Add a short description"
                      value={draft.description ?? ''}
                      onChange={(e) => b.setMeta({ title: draft.title, description: e.target.value || undefined })}
                    />
                  </div>
                </div>

                {sections.length > 0 && <Stepper titles={sections.map((s) => s.title)} current={stepIndex} onSelect={(i) => setSectionId(sections[i]?.id)} />}

                {generalErrors.length > 0 && (
                  <ul className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
                    {generalErrors.map(([path, messages]) => (
                      <li key={path}>
                        <strong className="font-medium">{describePath(path)}:</strong> {messages.join(' ')}
                      </li>
                    ))}
                  </ul>
                )}

                {current && (
                  <SectionHeader
                    section={current}
                    index={stepIndex}
                    total={sections.length}
                    onChange={(patch) => b.updateSection(current.id, patch)}
                    onMove={(by) => b.moveSection(current.id, by)}
                    onDelete={() => onDeleteSection(current.id, current.title, canvasFields.length)}
                    first={draft.fields.filter((f) => rank(f) < stepIndex).length}
                    count={canvasFields.length}
                    after={draft.fields.filter((f) => rank(f) > stepIndex).length}
                    onSizeChange={(n) => b.setSectionSize(current.id, n)}
                  />
                )}

                {canvasFields.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                    {draft.fields.length === 0
                      ? 'No questions yet. Pick a field type on the left to add one.'
                      : 'No questions in this batch. Add one from the left.'}
                  </p>
                ) : (
                  <QuestionList fields={canvasFields} onMove={b.moveField} renderCard={renderRow} />
                )}

                {sections.length > 1 && (
                  <div className="flex items-center justify-between border-t border-slate-200/70 pt-4">
                    <button type="button" className={buttonClass.ghost} disabled={stepIndex === 0} onClick={() => setSectionId(sections[stepIndex - 1]?.id)}>
                      ← Previous batch
                    </button>
                    <button
                      type="button"
                      className={buttonClass.primary}
                      disabled={stepIndex === sections.length - 1}
                      onClick={() => setSectionId(sections[stepIndex + 1]?.id)}
                    >
                      Next batch →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside aria-label="Selected field" className={`${panelClass} overflow-x-hidden overflow-y-auto p-4`}>
            {selected ? (
              <FieldInspector
                key={selected.id}
                field={selected}
                index={draft.fields.indexOf(selected)}
                earlier={draft.fields.slice(0, draft.fields.indexOf(selected))}
                autoKey={b.autoKeyIds.has(selected.id)}
                errors={errorsForQuestion(errors, draft.fields.indexOf(selected))}
                sections={sections}
                onChange={(next) => b.updateField(selected.id, () => next)}
                onKeyChange={(key) => b.setKey(selected.id, key)}
                onSectionChange={(id) => {
                  b.setFieldSection(selected.id, id);
                  setSectionId(id);
                }}
                onSave={() => {
                  autosave.saveNow();
                  setSelectedId(null);
                }}
                onDuplicate={() => b.duplicateField(selected.id)}
                onDelete={() => onDelete(selected)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                <p className="eyebrow">Selected field</p>
                <p className="text-sm text-slate-500">Click a question in the preview to edit its label, validation and logic here.</p>
              </div>
            )}
          </aside>
        </div>
      )}

      {tab === 'settings' && (
        <div role="tabpanel" id="panel-settings" aria-labelledby="tab-settings" className={`${panelClass} min-h-0 flex-1 overflow-y-auto p-4 sm:p-6`}>
          <div className="mx-auto max-w-2xl">
            <SettingsPanel settings={draft.settings} onChange={b.setSettings} />
          </div>
        </div>
      )}

      {tab === 'preview' && (
        <div role="tabpanel" id="panel-preview" aria-labelledby="tab-preview" className={`${panelClass} min-h-0 flex-1 overflow-y-auto p-4 sm:p-6`}>
          <div className="mx-auto max-w-2xl">
            <Preview title={draft.title} description={draft.description} fields={draft.fields} sections={draft.sections} settings={draft.settings} />
          </div>
        </div>
      )}
    </div>
  );
}
