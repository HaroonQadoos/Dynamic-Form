import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminForm,
  DoctorRecord,
  DraftUpdateInput,
  FormSummary,
  InviteRecord,
  Me,
  SubmissionDetail,
  Paginated,
  SaveResult,
  SubmissionRecord,
} from '@dynamic-form/shared';
import { api } from './client';
import { setToken } from './token';

const keys = {
  forms: (page: number, scope: FormScope) => ['forms', scope, page] as const,
  form: (id: string) => ['form', id] as const,
  submissions: (id: string, page: number, version?: number) => ['submissions', id, page, version] as const,
};

/** mine: doctor's forms / super admin's templates; templates: published templates (doctor); doctors: all doctor forms (super admin). */
export type FormScope = 'mine' | 'templates' | 'doctors';

export const useLogin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => api<{ accessToken: string }>('/auth/login', { method: 'POST', body }),
    onSuccess: ({ accessToken }) => {
      qc.clear(); // nothing cached from a previous account
      setToken(accessToken);
    },
  });
};

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me', { auth: true }), staleTime: Infinity });

export const useForms = (page: number, scope: FormScope = 'mine') =>
  useQuery({
    queryKey: keys.forms(page, scope),
    queryFn: () => api<Paginated<FormSummary>>(`/admin/forms?page=${page}&limit=20&scope=${scope}`, { auth: true }),
  });

/** Doctor: copy a published template into a new form of their own. */
export const useCopyTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<AdminForm>(`/admin/forms/${id}/copy`, { method: 'POST', auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
};

export const useDoctors = () => useQuery({ queryKey: ['doctors'], queryFn: () => api<DoctorRecord[]>('/admin/doctors', { auth: true }) });

export const useCreateDoctor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; email: string; password: string }) => api<DoctorRecord>('/admin/doctors', { method: 'POST', body, auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctors'] }),
  });
};

export const useUpdateDoctor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; password?: string; disabled?: boolean }) =>
      api<DoctorRecord>(`/admin/doctors/${id}`, { method: 'PUT', body, auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['doctors'] }),
  });
};

export const useAdminForm = (id: string | undefined) =>
  useQuery({ queryKey: keys.form(id ?? ''), queryFn: () => api<AdminForm>(`/admin/forms/${id}`, { auth: true }), enabled: !!id });

export const useCreateForm = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; template?: boolean }) => api<AdminForm>('/admin/forms', { method: 'POST', body, auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
};

/** Writes the fresh form into the cache so the builder sees the new status/version. */
const useFormMutation = <V, R extends SaveResult<AdminForm> | AdminForm>(id: string, fn: (v: V) => Promise<R>) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (res) => {
      qc.setQueryData(keys.form(id), 'data' in res ? res.data : res);
      return qc.invalidateQueries({ queryKey: ['forms'] });
    },
  });
};

export const useSaveDraft = (id: string) =>
  useFormMutation(id, (body: DraftUpdateInput) => api<SaveResult<AdminForm>>(`/admin/forms/${id}/draft`, { method: 'PUT', body, auth: true }));

export const usePublish = (id: string) => useFormMutation(id, () => api<SaveResult<AdminForm>>(`/admin/forms/${id}/publish`, { method: 'POST', auth: true }));

export const useCloseForm = (id: string) => useFormMutation(id, () => api<AdminForm>(`/admin/forms/${id}/close`, { method: 'POST', auth: true }));

export const useDeleteForm = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/admin/forms/${id}`, { method: 'DELETE', auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forms'] }),
  });
};

/** Patients answer from other devices, so these lists poll and refresh when the tab regains focus. */
const live = { refetchInterval: 10_000, refetchOnWindowFocus: true } as const;

export const useSubmissions = (id: string, page: number, version?: number) =>
  useQuery({
    queryKey: keys.submissions(id, page, version),
    queryFn: () =>
      api<Paginated<SubmissionRecord>>(`/admin/forms/${id}/submissions?page=${page}&limit=20${version ? `&version=${version}` : ''}`, {
        auth: true,
      }),
    placeholderData: (prev) => prev,
    ...live,
  });

export const useInvites = (id: string) =>
  useQuery({ queryKey: ['invites', id], queryFn: () => api<InviteRecord[]>(`/admin/forms/${id}/invites`, { auth: true }), ...live });

export const useCreateInvite = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patient: string) => api<InviteRecord>(`/admin/forms/${id}/invites`, { method: 'POST', body: { patient }, auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invites', id] }),
  });
};

export const inviteUrl = (slug: string, token: string) => `${location.origin}/f/${slug}?invite=${token}`;

export const useSubmission = (id: string, sid: string) =>
  useQuery({ queryKey: ['submission', id, sid], queryFn: () => api<SubmissionDetail>(`/admin/forms/${id}/submissions/${sid}`, { auth: true }) });
