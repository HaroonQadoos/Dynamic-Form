import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useMatch, useNavigate, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAdminForm, useMe } from '../api/admin';
import { clearToken, getToken } from '../api/token';
import { ThemeSwitch } from './ui/ThemeSwitch';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-100/60 hover:text-slate-900'}`;
const iconClass = 'flex size-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/70 text-xs';

function Item({ to, icon, label, collapsed, end }: { to: string; icon: string; label: string; collapsed: boolean; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={navClass} title={collapsed ? label : undefined}>
      <span aria-hidden className={iconClass}>
        {icon}
      </span>
      {!collapsed && label}
    </NavLink>
  );
}

/** Left sidebar + top bar. The builder keeps its own top bar and starts with the sidebar collapsed; so do phones,
 * where the opened sidebar floats over the page instead of squeezing it. */
const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const inBuilder = location.pathname.endsWith('/edit');
  const formMatch = useMatch('/admin/forms/:id/*');
  const formId = formMatch?.params.id;
  const [open, setOpen] = useState<boolean | null>(null);
  const collapsed = !(open ?? (!inBuilder && !isPhone()));
  // On phones the open sidebar covers the page: close it after navigating.
  useEffect(() => {
    if (isPhone()) setOpen(null);
  }, [location.pathname]);
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const me = useMe();
  const current = useAdminForm(formId);
  const hasResponses = current.data?.canEdit && !current.data.isTemplate;
  const isSuper = me.data?.role === 'super_admin';
  const displayName = me.data ? me.data.name || me.data.email : '…';
  if (!getToken()) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="flex min-h-dvh">
      <aside
        className={`sticky top-0 flex h-dvh shrink-0 flex-col gap-6 border-r border-slate-200/70 bg-panel p-3 transition-[width] ${collapsed ? 'w-16' : 'w-60 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:shadow-2xl'}`}
      >
        <div className={`flex items-center ${collapsed ? 'flex-col gap-3' : 'justify-between px-1.5 pt-2'}`}>
          <Link to="/admin/forms" className="text-2xl font-semibold tracking-tight">
            {collapsed ? (
              'd.'
            ) : (
              <>
                dynaform<span className="text-brand-600">.</span>
              </>
            )}
          </Link>
          <button
            type="button"
            className="inline-flex size-8 items-center justify-center rounded-md text-slate-500 hover:text-slate-900"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setOpen(collapsed)}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
          {isSuper ? (
            <>
              <Item to="/admin/forms" end icon="▦" label="Templates" collapsed={collapsed} />
              <Item to="/admin/doctor-forms" icon="▤" label="Doctor forms" collapsed={collapsed} />
              <Item to="/admin/doctors" icon="⚕" label="Doctors" collapsed={collapsed} />
            </>
          ) : (
            <>
              <Item to="/admin/forms" end icon="▦" label="My forms" collapsed={collapsed} />
              <Item to="/admin/templates" icon="❐" label="Templates" collapsed={collapsed} />
            </>
          )}
          {formId && (
            <>
              {!collapsed && <p className="mt-4 mb-1 px-2.5 text-xs text-slate-500">This form</p>}
              <Item to={`/admin/forms/${formId}/edit`} icon="✎" label="Builder" collapsed={collapsed} />
              {hasResponses && <Item to={`/admin/forms/${formId}/responses`} icon="☰" label="Responses" collapsed={collapsed} />}
            </>
          )}
          <div className="mt-auto">
            <button
              type="button"
              className={navClass({ isActive: false }) + ' w-full'}
              title={collapsed ? 'Sign out' : undefined}
              onClick={() => {
                clearToken();
                qc.clear();
                navigate('/login');
              }}
            >
              <span aria-hidden className={iconClass}>
                ⎋
              </span>
              {!collapsed && 'Sign out'}
            </button>
          </div>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        {inBuilder ? (
          <Outlet />
        ) : (
          <div className="mx-auto max-w-6xl space-y-6 px-4 py-4 sm:px-6">
            <header className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-panel p-3">
              <label className="flex h-10 w-full min-w-0 max-w-sm items-center gap-2 rounded-xl border border-slate-200/70 bg-field px-3 text-sm text-slate-500">
                <span aria-hidden>⌕</span>
                <input
                  className="min-w-0 flex-1 bg-transparent text-slate-900 outline-none placeholder:text-slate-500"
                  placeholder="Search forms"
                  aria-label="Search forms"
                  value={params.get('q') ?? ''}
                  onChange={(e) => {
                    if (!['/admin/forms', '/admin/templates', '/admin/doctor-forms'].includes(location.pathname))
                      navigate(`/admin/forms?q=${encodeURIComponent(e.target.value)}`);
                    else setParams(e.target.value ? { q: e.target.value } : {}, { replace: true });
                  }}
                />
              </label>
              <div className="ml-auto flex shrink-0 items-center gap-3">
                <ThemeSwitch />
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-panel">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden text-sm leading-tight sm:block">
                  {displayName}
                  <span className="block text-xs text-slate-500">{isSuper ? 'Super admin' : 'Doctor'}</span>
                </span>
              </div>
            </header>
            <main>
              <Outlet />
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
