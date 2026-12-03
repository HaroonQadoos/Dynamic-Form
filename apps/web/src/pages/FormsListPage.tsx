import type { FormSummary, Role } from '@dynamic-form/shared';
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useCopyTemplate, useCreateForm, useDeleteForm, useForms, useMe, type FormScope } from '../api/admin';
import { Pager } from '../components/ui/Pager';
import { confirmDialog } from '../components/ui/Dialog';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Spinner } from '../components/ui/Spinner';
import { buttonClass, cardClass, inputClass } from '../components/ui/styles';

/** What one list looks like for one role: heading, whether it can create, which stat notes. */
interface View {
  title: string;
  intro: string;
  create?: string;
  empty: string;
  listTitle: string;
  stats?: [string, string, string, string];
}

const VIEWS: Record<`${Role}:${FormScope}`, View | undefined> = {
  'doctor:mine': {
    title: 'My forms',
    intro: 'Your forms, their status and responses. Start from scratch or from a template.',
    create: 'New form title',
    empty: 'No forms yet. Create one above or start from a template.',
    listTitle: 'All my forms',
    stats: ['Total forms', 'Taking responses', 'Not live yet', 'No longer accepting'],
  },
  'doctor:templates': {
    title: 'Templates',
    intro: 'Ready-made forms from your clinic. Using one gives you your own copy to edit; the template itself stays as it is.',
    empty: 'No templates published yet.',
    listTitle: 'Available templates',
  },
  'super_admin:mine': {
    title: 'Global templates',
    intro: 'Build forms once for every doctor. Publishing a template makes it available to doctors; they each get their own copy.',
    create: 'New template title',
    empty: 'No templates yet. Create the first one above.',
    listTitle: 'All templates',
    stats: ['Total templates', 'Available to doctors', 'Not published yet', 'Withdrawn'],
  },
  'super_admin:doctors': {
    title: 'Doctor forms',
    intro: 'Every patient form, from every doctor. As super admin you can edit them, see their responses and send patient links.',
    create: 'New patient form title',
    empty: 'No patient forms yet.',
    listTitle: 'All doctor forms',
  },
  'super_admin:templates': undefined,
  'doctor:doctors': undefined,
};

export function FormsListPage({ scope = 'mine' }: { scope?: FormScope }) {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.error) return <ErrorNotice error={me.error} />;
  const view = VIEWS[`${me.data.role}:${scope}`];
  if (!view) return <ErrorNotice error={null}>This page isn't available for your account.</ErrorNotice>;
  return <FormsList key={scope} scope={scope} role={me.data.role} view={view} />;
}

function FormsList({ scope, role, view }: { scope: FormScope; role: Role; view: View }) {
  const [page, setPage] = useState(1);
  const forms = useForms(page, scope);
  const create = useCreateForm();
  const copy = useCopyTemplate();
  const remove = useDeleteForm();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const q = (useSearchParams()[0].get('q') ?? '').trim().toLowerCase();
  const ownList = scope === 'mine';

  // A ref, not isPending: a fast double-click fires twice before React re-renders the disabled button.
  const busy = useRef(false);
  const once = async (run: () => Promise<string>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      navigate(`/admin/forms/${await run()}/edit`);
    } catch {
      // shown by the mutation's error state
    } finally {
      busy.current = false;
    }
  };
  const onCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const template = role === 'super_admin' && scope === 'mine';
    void once(async () => (await create.mutateAsync({ title: title.trim() || (template ? 'Untitled template' : 'Untitled form'), template })).id);
  };
  const onUse = (f: FormSummary) => void once(async () => (await copy.mutateAsync(f.id)).id);

  const actions = (f: FormSummary) => {
    if (scope === 'templates')
      return (
        <>
          <Link to={`/admin/forms/${f.id}/edit`} className={buttonClass.ghost}>
            Preview
          </Link>
          <button type="button" className={buttonClass.primary} disabled={copy.isPending} onClick={() => onUse(f)}>
            {copy.isPending && copy.variables === f.id && <Spinner />}
            Use template
          </button>
        </>
      );
    return (
      <>
        <Link to={`/admin/forms/${f.id}/edit`} className={buttonClass.ghost}>
          Edit
        </Link>
        {!f.isTemplate && (
          <Link to={`/admin/forms/${f.id}/responses`} className={buttonClass.ghost}>
            Responses
          </Link>
        )}
        {!f.isTemplate && f.status === 'published' && (
          <a href={`/f/${f.slug}`} target="_blank" rel="noreferrer" className={buttonClass.ghost}>
            Open ↗
          </a>
        )}
        <button
          type="button"
          className={buttonClass.danger}
          disabled={remove.isPending && remove.variables === f.id}
          onClick={async () =>
            (await confirmDialog({
              title: f.isTemplate ? `Delete template "${f.title}"?` : `Delete "${f.title}"?`,
              message: f.isTemplate ? "Doctors' existing copies are kept." : 'Its patient link stops working. This cannot be undone.',
              confirmLabel: 'Delete',
              danger: true,
            })) && remove.mutate(f.id)
          }
        >
          {remove.isPending && remove.variables === f.id && <Spinner />}
          Delete
        </button>
      </>
    );
  };

  const meta = (f: FormSummary) =>
    [
      scope === 'doctors' && (f.ownerName ?? 'Unknown doctor'),
      !f.isTemplate && `/f/${f.slug}`,
      f.currentVersion ? `v${f.currentVersion}` : 'never published',
      `updated ${new Date(f.updatedAt).toLocaleString()}`,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="text-2xl font-semibold tracking-tight">{view.title}</h1>
          <p className="text-sm text-slate-500">{view.intro}</p>
        </div>
        {view.create && (
          <form onSubmit={onCreate} className="flex w-full gap-2 sm:w-auto">
            <input
              className={`${inputClass} sm:w-64`}
              placeholder={view.create}
              aria-label={view.create}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button type="submit" className={`${buttonClass.primary} whitespace-nowrap`} disabled={create.isPending}>
              {create.isPending ? <Spinner /> : '+'} Create
            </button>
          </form>
        )}
      </div>
      {(copy.error ?? create.error) && <ErrorNotice error={copy.error ?? create.error} />}
      {forms.data && view.stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: view.stats[0], icon: '▤', value: forms.data.total, note: 'All time' },
            { label: 'Published', icon: '◉', value: forms.data.items.filter((f) => f.status === 'published').length, note: view.stats[1] },
            { label: 'Drafts', icon: '✎', value: forms.data.items.filter((f) => f.status === 'draft').length, note: view.stats[2] },
            { label: 'Closed', icon: '⏻', value: forms.data.items.filter((f) => f.status === 'closed').length, note: view.stats[3] },
          ].map((c, i) => (
            <div key={c.label} className={`${i === 1 ? 'glow-card-soft' : 'glow-card'} flex min-h-40 flex-col justify-between rounded-2xl p-5`}>
              <p className="flex items-center gap-2 text-base">
                <span aria-hidden>{c.icon}</span>
                {c.label}
              </p>
              <div>
                <p className="text-5xl font-light tracking-tight">{c.value}</p>
                <p className="mt-1 text-xs opacity-80">
                  {c.note}
                  {forms.data.total > forms.data.items.length && i > 0 ? ' · this page' : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      {forms.isPending ? (
        <Loading />
      ) : forms.error ? (
        <ErrorNotice error={forms.error} />
      ) : forms.data.items.length === 0 ? (
        <p className={`${cardClass} text-center text-slate-500`}>{view.empty}</p>
      ) : (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-surface">
            <h2 className="border-b border-slate-200/70 px-5 py-4 font-medium">{view.listTitle}</h2>
            <ul className="divide-y divide-slate-200/70">
              {forms.data.items
                .filter((f) => !q || f.title.toLowerCase().includes(q) || f.slug.includes(q) || f.ownerName?.toLowerCase().includes(q))
                .map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <Link to={`/admin/forms/${f.id}/edit`} className="font-medium hover:text-brand-700">
                        {f.title}
                      </Link>
                      {scope === 'templates' && f.description && <p className="text-sm text-slate-600">{f.description}</p>}
                      <p className="text-xs text-slate-500">{meta(f)}</p>
                    </div>
                    {scope !== 'templates' && <StatusBadge status={f.status} />}
                    <div className="flex flex-wrap gap-1">{actions(f)}</div>
                  </li>
                ))}
            </ul>
          </section>
          <Pager page={page} limit={forms.data.limit} total={forms.data.total} onPage={setPage} />
        </>
      )}
      {ownList && role === 'doctor' && (
        <p className="text-sm text-slate-500">
          Want a head start?{' '}
          <Link to="/admin/templates" className="text-brand-700 underline">
            Browse templates
          </Link>
        </p>
      )}
    </div>
  );
}
