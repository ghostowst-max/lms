import { CSRF_HEADER } from '@lms/shared';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Le jeton d'acces reste en memoire (jamais dans localStorage) : il disparait au rechargement
 *  et est reobtenu via le cookie de rafraichissement HttpOnly. */
let accessToken: string | null = null;
export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(`API ${status}`);
  }
}

function csrfCookie(): string | undefined {
  return /(?:^|; )csrf=([^;]+)/.exec(document.cookie)?.[1];
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
}

async function rawFetch(path: string, opts: Options): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const csrf = csrfCookie();
  if (csrf) headers[CSRF_HEADER] = csrf;
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  return fetch(`${API_URL}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body,
    credentials: 'include',
  });
}

let refreshing: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await rawFetch('/auth/refresh', { method: 'POST' });
      if (!res.ok) return false;
      const data = (await res.json()) as { accessToken: string };
      accessToken = data.accessToken;
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  let res = await rawFetch(path, opts);
  if (res.status === 401 && !path.startsWith('/auth/') && (await refreshSession())) {
    res = await rawFetch(path, opts);
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { code?: string };
    throw new ApiError(res.status, data.code, data);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Envoi d'un fichier (multipart) avec suivi de progression (0 a 1). XMLHttpRequest plutot que
 * fetch : fetch ne donne pas la progression de l'envoi. Meme authentification que `api`.
 */
export function apiEnvoi<T>(
  path: string,
  form: FormData,
  onProgress?: (part: number) => void,
): Promise<T> {
  const essai = () =>
    new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', `${API_URL}${path}`);
      x.withCredentials = true;
      if (accessToken) x.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      const csrf = csrfCookie();
      if (csrf) x.setRequestHeader(CSRF_HEADER, csrf);
      x.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress?.(e.loaded / e.total);
      };
      x.onload = () => {
        let body: unknown = {};
        try {
          body = JSON.parse(x.responseText);
        } catch {
          body = {};
        }
        resolve({ status: x.status, body });
      };
      x.onerror = () => reject(new ApiError(0));
      x.send(form);
    });
  return (async () => {
    let r = await essai();
    if (r.status === 401 && (await refreshSession())) r = await essai();
    if (r.status < 200 || r.status >= 300) {
      const d = r.body as { code?: string };
      throw new ApiError(r.status, d.code, d);
    }
    return r.body as T;
  })();
}

/** Telecharge une ressource binaire (ex. rapport PDF) avec la meme authentification. */
export async function apiBlob(path: string): Promise<Blob> {
  let res = await rawFetch(path, {});
  if (res.status === 401 && (await refreshSession())) res = await rawFetch(path, {});
  if (!res.ok) throw new ApiError(res.status);
  return res.blob();
}

/** Telecharge une ressource texte (ex. export CSV) avec la meme authentification. */
export async function apiText(path: string): Promise<string> {
  let res = await rawFetch(path, {});
  if (res.status === 401 && (await refreshSession())) res = await rawFetch(path, {});
  if (!res.ok) throw new ApiError(res.status);
  return res.text();
}
