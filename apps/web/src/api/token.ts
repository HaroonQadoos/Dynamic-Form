const KEY = 'df_admin_token';

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const getToken = () => safe(() => localStorage.getItem(KEY), null);
export const setToken = (token: string) => safe(() => localStorage.setItem(KEY, token), undefined);
export const clearToken = () => safe(() => localStorage.removeItem(KEY), undefined);
