import { useState } from 'react';
import { useCreateDoctor, useDoctors, useMe, useUpdateDoctor } from '../api/admin';
import { confirmDialog, promptDialog } from '../components/ui/Dialog';
import { ErrorNotice, Loading } from '../components/ui/Status';
import { Spinner } from '../components/ui/Spinner';
import { buttonClass, cardClass, inputClass } from '../components/ui/styles';

/** Super admin: add doctors, reset their password, disable or re-enable them. */
export function DoctorsPage() {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.data?.role !== 'super_admin') return <ErrorNotice error={me.error ?? null}>This page isn't available for your account.</ErrorNotice>;
  return <Doctors />;
}

function Doctors() {
  const doctors = useDoctors();
  const create = useCreateDoctor();
  const update = useUpdateDoctor();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [added, setAdded] = useState<string | null>(null);

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdded(null);
    const d = await create.mutateAsync(form);
    setAdded(`${d.name} can now sign in as ${d.email}.`);
    setForm({ name: '', email: '', password: '' });
  };

  const onReset = async (id: string, name: string) => {
    const password = await promptDialog({
      title: `Reset password for ${name}`,
      message: 'Share the new password with them privately.',
      input: { label: 'New password', type: 'password', minLength: 8, placeholder: 'At least 8 characters' },
      confirmLabel: 'Set password',
    });
    if (password) update.mutate({ id, password });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Doctors</h1>
        <p className="text-sm text-slate-500">Doctors sign in with these accounts. Each sees only their own forms and patient responses.</p>
      </div>

      <form onSubmit={onCreate} className={`${cardClass} space-y-3`}>
        <h2 className="font-medium">Add a doctor</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            className={inputClass}
            placeholder="Full name"
            aria-label="Full name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className={inputClass}
            type="email"
            placeholder="Email"
            aria-label="Email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            placeholder="Starting password (8+ characters)"
            aria-label="Starting password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={buttonClass.primary} disabled={create.isPending}>
            {create.isPending ? <Spinner /> : '+'} Add doctor
          </button>
          {added && (
            <p className="text-sm text-brand-700" role="status">
              {added} Share the password with them privately.
            </p>
          )}
          {create.error && (
            <p className="text-sm text-red-600" role="alert">
              {create.error.message}
            </p>
          )}
        </div>
      </form>

      {update.error && <ErrorNotice error={update.error} />}
      {doctors.isPending ? (
        <Loading />
      ) : doctors.error ? (
        <ErrorNotice error={doctors.error} />
      ) : doctors.data.length === 0 ? (
        <p className={`${cardClass} text-center text-slate-500`}>No doctors yet. Add the first one above.</p>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-surface">
          <h2 className="border-b border-slate-200/70 px-5 py-4 font-medium">All doctors</h2>
          <ul className="divide-y divide-slate-200/70">
            {doctors.data.map((d) => {
              const busy = update.isPending && update.variables?.id === d.id;
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium ${d.disabled ? 'text-slate-400 line-through' : ''}`}>{d.name || d.email}</p>
                    <p className="text-xs text-slate-500">
                      {d.email} · {d.formCount} form{d.formCount === 1 ? '' : 's'} · added {new Date(d.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${d.disabled ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800'}`}
                  >
                    {d.disabled ? 'Disabled' : 'Active'}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <button type="button" className={buttonClass.ghost} disabled={busy} onClick={() => onReset(d.id, d.name || d.email)}>
                      Reset password
                    </button>
                    <button
                      type="button"
                      className={d.disabled ? buttonClass.ghost : buttonClass.danger}
                      disabled={busy}
                      onClick={async () =>
                        (d.disabled ||
                          (await confirmDialog({
                            title: `Disable ${d.name || d.email}?`,
                            message: 'They are signed out right away. Their patient links keep working.',
                            confirmLabel: 'Disable',
                            danger: true,
                          }))) &&
                        update.mutate({ id: d.id, disabled: !d.disabled })
                      }
                    >
                      {busy && <Spinner />}
                      {d.disabled ? 'Enable' : 'Disable'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
