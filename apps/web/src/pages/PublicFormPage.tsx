import { HONEYPOT_FIELD } from '@dynamic-form/shared';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ApiError } from '../api/client';
import { uploadFile, useInvite, usePublicForm, useSubmitForm } from '../api/public';
import { UploadContext } from '../components/fields/upload-context';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { cardClass } from '../components/ui/styles';
import { FormHeader } from '../features/public-form/FormHeader';
import { FormRenderer } from '../features/public-form/FormRenderer';

export function PublicFormPage() {
  const { slug = '' } = useParams();
  const form = usePublicForm(slug);
  const submit = useSubmitForm(slug);
  const inviteToken = useSearchParams()[0].get('invite');
  const invite = useInvite(slug, inviteToken);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [autofill, setAutofill] = useState<boolean | undefined>();
  // Respondents always get the light theme, whatever the admin picked in this browser.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.dataset.theme;
    root.dataset.theme = 'light';
    return () => {
      if (before) root.dataset.theme = before;
      else delete root.dataset.theme;
    };
  }, []);

  if (form.isPending || (inviteToken && invite.isPending)) return <Loading />;
  if (inviteToken && invite.error && !confirmation) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className={`${cardClass} text-center text-slate-600`} role="alert">
          This link is invalid or has already been used. Please ask your doctor for a new one.
        </p>
      </main>
    );
  }
  if (form.error) {
    return (
      <main>
        <h1 className="sr-only">Form unavailable</h1>
        <ErrorNotice error={form.error}>{form.error instanceof ApiError && form.error.status === 404 ? 'This form is not available.' : undefined}</ErrorNotice>
      </main>
    );
  }
  const { title, description, fields, sections } = form.data;

  return (
    <main className="public-form mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-10">
      {import.meta.env.DEV && !confirmation && (
        <label className="fixed right-4 bottom-4 z-50 flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-md">
          <input type="checkbox" role="switch" className="peer sr-only" checked={!!autofill} onChange={(e) => setAutofill(e.target.checked)} />
          <span className="relative h-4 w-7 rounded-full bg-slate-300 transition-colors peer-checked:bg-brand-600 after:absolute after:top-0.5 after:left-0.5 after:size-3 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-3" />
          Autofill (dev)
        </label>
      )}
      <FormHeader title={title} description={description} />
      {failure && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
          {failure}
        </p>
      )}
      <UploadContext.Provider value={(file, field) => uploadFile(slug, file, field)}>
        <FormRenderer
          fields={fields}
          sections={sections}
          autofill={autofill}
          done={confirmation && <p className="whitespace-pre-line">{confirmation}</p>}
          onSubmit={async (answers, honeypot) => {
            setFailure(null);
            try {
              const res = await submit.mutateAsync({
                answers,
                invite: inviteToken ?? undefined,
                [HONEYPOT_FIELD]: honeypot || undefined,
              });
              setConfirmation(res.confirmationMessage);
              window.scrollTo({ top: 0 });
            } catch (e) {
              if (e instanceof ApiError && e.status === 400 && Object.keys(e.body.errors).length) return e.body.errors;
              setFailure(e instanceof Error ? e.message : 'Could not submit. Please try again.');
            }
          }}
        />
      </UploadContext.Provider>
    </main>
  );
}
