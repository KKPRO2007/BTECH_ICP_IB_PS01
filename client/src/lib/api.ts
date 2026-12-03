export function getApiBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
  ).replace(/\/+$/, '');
}

export function getToken(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('gitfolio_token') || '';
}

export function setToken(token: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('gitfolio_token', token);
}

export function clearToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('gitfolio_token');
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: Array<{ field?: string; message?: string; suggestion?: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ field?: string; message?: string; suggestion?: string }>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Download a protected file (CSV, PDF). A plain <a href> cannot send the
 * Bearer token, so fetch it as a blob and hand the browser an object URL.
 */
export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiClientError(
      res.status,
      json?.error?.code || 'DOWNLOAD_FAILED',
      json?.error?.message || 'Download failed.'
    );
  }
  const disposition = res.headers.get('Content-Disposition') || '';
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] || fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const token = auth ? getToken() : '';

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({
    success: false,
    error: { code: 'INVALID_JSON', message: 'Unexpected server response.' },
  }));

  if (!res.ok || !json.success) {
    throw new ApiClientError(
      res.status,
      json?.error?.code || 'REQUEST_FAILED',
      json?.error?.message || 'Request failed.',
      json?.error?.details
    );
  }

  return json.data as T;
}
