import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { inviteUrl, useAdminForm, useCreateInvite, useInvites, useSubmissions } from '../api/admin';
import { download } from '../api/client';
import { Pager } from '../components/ui/Pager';
import { promptDialog } from '../components/ui/Dialog';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { Spinner } from '../components/ui/Spinner';
import { buttonClass, cardClass, smallInputClass } from '../components/ui/styles';

export function ResponsesPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const form = useAdminForm(id);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState<number | undefined>();
  const subs = useSubmissions(id, page, version);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [patient, setPatient] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const invites = useInvites(id);
  const createInvite = useCreateInvite(id);
  // Clipboard can be blocked (plain http, browser settings): then show the link so it can be copied by hand.
  const copy = (token: string) => {
    const url = inviteUrl(form.data!.slug, token);
    navigator.clipboard
      .writeText(url)
      .then(() => setCopied(token))
      .catch(
        () =>
          void promptDialog({
            title: 'Copy this link',
            message: 'Your browser blocked automatic copying.',
            input: { label: 'Patient link', defaultValue: url },
            confirmLabel: 'Done',
          }),
      );
  };

  if (form.isPending) return <Loading />;
  if (form.error) return <ErrorNotice error={form.error} />;
  const items = subs.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/admin/forms/${id}/edit`} className="text-sm text-slate-500 hover:text-slate-800">
          ← Back to editor
        </Link>
        <h1 className="w-full text-2xl font-semibold tracking-tight sm:w-auto">Responses: {form.data.title}</h1>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <label className="text-sm text-slate-600" htmlFor="version">
            Version
          </label>
          <select
            id="version"
            className={smallInputClass}
            value={version ?? ''}
            onChange={(e) => {
              setVersion(e.target.value ? Number(e.target.value) : undefined);
              setPage(1);
            }}
          >
            <option value="">All</option>
            {Array.from({ length: form.data.currentVersion ?? 0 }, (_, i) => i + 1).map((v) => (
              <option key={v} value={v}>
                v{v}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={buttonClass.secondary}
            disabled={exporting}
            onClick={() => {
              setExporting(true);
              download(`/admin/forms/${id}/submissions/export`, `${form.data.slug}-responses.csv`)
                .catch((e: Error) => setExportError(e.message))
                .finally(() => setExporting(false));
            }}
          >
            {exporting && <Spinner />}
            Export CSV
          </button>
        </div>
      </div>
      <div className={`${cardClass} space-y-3`}>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            createInvite.mutate(patient.trim(), {
              onSuccess: (inv) => {
                copy(inv.token);
                setPatient('');
              },
            });
          }}
        >
          <label htmlFor="patient" className="text-sm font-medium">
            Send to patient
          </label>
          <input
            id="patient"
            className={`${smallInputClass} min-w-0 flex-1`}
            placeholder="Patient name"
            value={patient}
            onChange={(e) => setPatient(e.target.value)}
          />
          <button type="submit" className={buttonClass.primary} disabled={!patient.trim() || form.data.status !== 'published' || createInvite.isPending}>
            {createInvite.isPending && <Spinner />}
            Create &amp; copy link
          </button>
          {form.data.status !== 'published' && <p className="w-full text-xs text-slate-500">Publish the form first to send it.</p>}
          {createInvite.error && <p className="w-full text-xs text-red-600">{createInvite.error.message}</p>}
        </form>
        {!!invites.data?.length && (
          <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto text-sm">
            {invites.data.map((inv) => (
              <li key={inv.id} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 truncate font-medium">{inv.patient}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs ${inv.usedAt ? 'bg-brand-600/15 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>
                  {inv.usedAt ? `Answered ${new Date(inv.usedAt).toLocaleDateString()}` : 'Waiting'}
                </span>
                {!inv.usedAt && (
                  <button type="button" className={`${buttonClass.ghost} px-2 text-xs`} onClick={() => copy(inv.token)}>
                    {copied === inv.token ? '✓ Copied' : 'Copy link'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {exportError && (
        <p className="text-sm text-red-600" role="alert">
          {exportError}
        </p>
      )}
      {subs.error ? (
        <ErrorNotice error={subs.error} />
      ) : !subs.data ? (
        <Loading />
      ) : items.length === 0 ? (
        <p className={`${cardClass} text-center text-slate-500`}>No responses yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-surface shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Patient
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Submitted
                  </th>
                  <th scope="col" className="hidden px-4 py-2 font-medium sm:table-cell">
                    Version
                  </th>
                  <th scope="col" className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((s) => (
                  <tr key={s.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(s.id)}>
                    <td className="px-4 py-3 font-medium">{s.patient ?? <span className="font-normal text-slate-500">Anonymous</span>}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(s.submittedAt).toLocaleString()}</td>
                    <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">v{s.formVersion}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={s.id} className="text-sm font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>
                        View form →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} limit={subs.data.limit} total={subs.data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
