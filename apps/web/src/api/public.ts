import { useMutation, useQuery } from '@tanstack/react-query';
import type { PublicForm, SubmitBody, SubmitResult, UploadResult } from '@dynamic-form/shared';
import { api } from './client';

export const usePublicForm = (slug: string) =>
  useQuery({ queryKey: ['public-form', slug], queryFn: () => api<PublicForm>(`/forms/${slug}`), retry: false });

export const useSubmitForm = (slug: string) =>
  useMutation({ mutationFn: (body: SubmitBody) => api<SubmitResult>(`/forms/${slug}/submissions`, { method: 'POST', body }) });

export const useInvite = (slug: string, token: string | null) =>
  useQuery({
    queryKey: ['invite', slug, token],
    queryFn: () => api<{ patient: string }>(`/forms/${slug}/invites/${encodeURIComponent(token!)}`),
    enabled: !!token,
    retry: false,
  });

/** Uploads a patient file for one question (rich-text image or file upload); returns its id. */
export const uploadFile = async (slug: string, file: File, field: string) => {
  const body = new FormData();
  body.append('field', field);
  body.append('file', file);
  return (await api<UploadResult>(`/forms/${slug}/uploads`, { method: 'POST', body })).id;
};
