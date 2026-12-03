import type { ApiErrorBody } from '@dynamic-form/shared';
import { clearToken, getToken } from './token';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export class ApiError extends Error {
  constructor(readonly body: ApiErrorBody) {
    super(body.message);
  }
  get status() {
    return this.body.statusCode;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

const send = async ({ method = 'GET', body, auth = false }: RequestOptions, path: string) => {
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const payload = body === undefined ? undefined : isForm ? body : JSON.stringify(body);
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: payload });
  if (res.ok) return res;
  const error: ApiErrorBody = await res
    .json()
    .catch(() => ({ statusCode: res.status, message: res.statusText || 'Request failed', errors: {} }));
  if (auth && res.status === 401) {
    clearToken();
    window.location.assign('/login');
  }
  throw new ApiError(error);
};

export const api = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const res = await send(options, path);
  return (res.status === 204 ? undefined : await res.json()) as T;
};

/** Downloads an authenticated file (e.g. CSV export) via a temporary object URL. */
export const download = async (path: string, filename: string) => {
  const blob = await (await send({ auth: true }, path)).blob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
};

/** Object URL for an authenticated file (e.g. a patient's image); caller revokes it. */
export const fetchObjectUrl = async (path: string) => URL.createObjectURL(await (await send({ auth: true }, path)).blob());
