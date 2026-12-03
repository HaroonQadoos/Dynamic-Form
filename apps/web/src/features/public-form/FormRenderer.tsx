import { evaluateVisibility, HONEYPOT_FIELD, normalizeAnswers, type Answers, type Field, type Section } from '@dynamic-form/shared';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FieldRenderer, firstMessage } from '../../components/fields/FieldRenderer';
import { buttonClass } from '../../components/ui/styles';
import { Stepper } from './Stepper';
import { sampleAnswer } from './sample-answers';
import { Spinner } from '../../components/ui/Spinner';
import { submissionResolver, type FormValues } from './submission-resolver';

/** Field errors from the server, keyed by field key. */
export type ServerErrors = Record<string, string[]>;

interface Props {
  fields: Field[];
  sections?: Section[];
  onSubmit: (answers: Answers, honeypot: string) => Promise<ServerErrors | void>;
  submitLabel?: string;
  /** Set after a successful submit: shows the last "Done" step with this content. */
  done?: ReactNode;
  /** Dev: on fills every question with a valid sample answer, off clears them. */
  autofill?: boolean;
}

/** The real public renderer; the builder preview uses it too. */
export function FormRenderer({ fields, sections = [], onSubmit, submitLabel = 'Submit', autofill, done }: Props) {
  const sorted = useMemo(() => [...fields].sort((a, b) => a.order - b.order), [fields]);
  const resolver = useMemo(() => submissionResolver(sorted), [sorted]);
  const { control, handleSubmit, unregister, setValue, reset, setError, setFocus, getValues, trigger, formState } = useForm<FormValues, unknown, Answers>({
    resolver,
    mode: 'onTouched',
  });
  const values = useWatch({ control });
  const visible = useMemo(() => evaluateVisibility(sorted, normalizeAnswers(values)), [sorted, values]);
  const honeypot = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);

  // One batch per page, like a wizard. Questions without a batch form their own page.
  const pages: { id: string; title: string; description?: string; fields: Field[] }[] = [];
  for (const f of sorted) {
    if (!visible.has(f.key)) continue;
    const id = f.sectionId ?? '_';
    const last = pages.at(-1);
    if (last?.id === id) last.fields.push(f);
    else {
      const s = sections.find((x) => x.id === f.sectionId);
      pages.push({ id, title: s?.title || 'Your answers', description: s?.description, fields: [f] });
    }
  }
  const [pageId, setPageId] = useState<string | undefined>(pages[0]?.id);
  const at = Math.max(
    0,
    pages.findIndex((p) => p.id === pageId),
  );
  const page = pages[at];
  const isLast = at >= pages.length - 1;
  const goTo = (i: number) => {
    setPageId(pages[i]?.id);
    window.scrollTo({ top: 0 });
  };
  /** Shows the page holding question `key`, then focuses it once rendered. */
  const reveal = (key: string) => {
    setPageId(pages.find((p) => p.fields.some((f) => f.key === key))?.id);
    setTimeout(() => setFocus(key));
  };
  const next = async () => {
    if (!page || (await trigger(page.fields.map((f) => f.key)))) goTo(at + 1);
  };

  useEffect(() => {
    if (autofill === undefined) return;
    if (!autofill) return reset({});
    for (const f of sorted) setValue(f.key, sampleAnswer(f), { shouldDirty: true });
  }, [autofill, sorted, setValue, reset]);

  useEffect(() => {
    for (const f of sorted) if (!visible.has(f.key) && getValues(f.key) !== undefined) unregister(f.key);
  }, [sorted, visible, getValues, unregister]);

  const submit = handleSubmit(
    async (answers) => {
      setSending(true);
      const errors = await onSubmit(answers, honeypot.current?.value ?? '').finally(() => setSending(false));
      if (!errors) return;
      const keys = Object.keys(errors).filter((k) => sorted.some((f) => f.key === k));
      keys.forEach((k) => setError(k, { type: 'server', message: errors[k]?.join(' ') }));
      if (keys[0]) reveal(keys[0]);
    },
    (errors) => {
      const first = sorted.find((f) => errors[f.key]);
      if (first) reveal(first.key);
    },
  );

  const finishing = !!done || sending;
  // One banner above the buttons with the first problem on this page.
  const pageError = page?.fields.map((f) => firstMessage(formState.errors[f.key] as Record<string, unknown> | undefined)).find(Boolean);
  const answers = normalizeAnswers(values);
  const filled = (k: string) => {
    const v = answers[k];
    return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
  };
  // The line after the current step fills green as its questions get answered.
  const fill = page ? page.fields.filter((f) => filled(f.key)).length / page.fields.length : 0;
  const stepper = (
    <Stepper titles={[...pages.map((p) => p.title), 'Done']} current={done ? pages.length + 1 : finishing ? pages.length : at} fill={finishing ? 0 : fill} />
  );

  if (finishing) {
    return (
      <div className="space-y-6">
        {stepper}
        <div className="reveal-in mt-6 flex flex-col items-center gap-4 rounded-2xl border border-brand-500/45 px-6 py-12 text-center" role="status" aria-live="polite">
          {done ? (
            <>
              <span className="pop-in flex size-14 items-center justify-center rounded-full bg-brand-600 text-2xl text-on-brand">✓</span>
              <h2 className="text-3xl font-medium tracking-tight text-brand-600 uppercase">All done</h2>
              <div className="max-w-md text-sm text-slate-600">{done}</div>
            </>
          ) : (
            <>
              <span className="size-12 animate-spin rounded-full border-4 border-slate-200 border-t-brand-600" />
              <h2 className="text-3xl font-medium tracking-tight text-brand-600 uppercase">Submitting…</h2>
              <p className="text-sm text-slate-600">Sending your answers securely. Please don't close this page.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={isLast ? submit : (e) => (e.preventDefault(), void next())} noValidate className="space-y-6">
      {stepper}
      {page && (
        <div key={page.id} className="reveal-in space-y-2 pt-6">
          <div className="mb-8 space-y-2">
            <h2 className="text-3xl font-medium tracking-tight text-brand-600 uppercase sm:text-4xl">{page.title}</h2>
            {page.description && <p className="whitespace-pre-line text-slate-600">{page.description}</p>}
          </div>
          {page.fields.map((f) => (
            <FieldRenderer key={f.id} field={f} control={control} flat />
          ))}
        </div>
      )}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Company website
          <input ref={honeypot} name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {pageError && (
        <p className="reveal-in rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-4">
        {at > 0 && (
          <button type="button" className={`${buttonClass.secondary} rounded-xl border-brand-500/45 bg-transparent text-brand-600 px-6 py-4 tracking-[0.06em] uppercase`} onClick={() => goTo(at - 1)}>
            Back
          </button>
        )}
        {/* No focus on mousedown: a blur re-check would remove an error message, shift the button and swallow the click. */}
        <button type="submit" className={`${buttonClass.primary} flex-1 rounded-xl py-4 tracking-[0.06em] uppercase`} disabled={formState.isSubmitting || sending} onMouseDown={(e) => e.preventDefault()}>
          {formState.isSubmitting && <Spinner />}
          {!isLast ? 'Next' : formState.isSubmitting ? 'Submitting…' : submitLabel}
          {!formState.isSubmitting && <span aria-hidden className="ml-2">›</span>}
        </button>
      </div>
    </form>
  );
}
