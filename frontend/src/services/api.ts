import type { ApiEnvelope } from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export type TokenProvider = () => Promise<string | null>;

let tokenProvider: TokenProvider = async () => localStorage.getItem('ws_dev_token') || 'DEV';
let roleProvider: () => string | null = () => localStorage.getItem('ws_dev_role');

export function setAuthProviders(getToken: TokenProvider, getRole?: () => string | null) {
  tokenProvider = getToken;
  if (getRole) roleProvider = getRole;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T; meta?: Record<string, unknown>; response: Response }> {
  const token = await tokenProvider();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const role = roleProvider();
  if (role && (token === 'DEV' || token === 'dev')) {
    headers.set('X-Dev-Role', role);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const body = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok || body.success === false) {
      throw new ApiError(
        res.status,
        body.error?.code || 'ERROR',
        body.error?.message || res.statusText,
        body.error?.details || [],
      );
    }
    return { data: body.data, meta: body.meta, response: res };
  }

  if (!res.ok) {
    throw new ApiError(res.status, 'ERROR', res.statusText);
  }

  return { data: undefined as T, response: res };
}

export async function downloadPerformanceExport(query: Record<string, string>) {
  const token = await tokenProvider();
  const params = new URLSearchParams(query);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const role = roleProvider();
  if (role && (token === 'DEV' || token === 'dev')) headers['X-Dev-Role'] = role;

  const res = await fetch(`${API_BASE}/performance/export?${params}`, { headers });
  if (!res.ok) {
    throw new ApiError(res.status, 'EXPORT_FAILED', 'Appraisal export failed.');
  }
  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const filename = match?.[1] || 'worksphere-points.xlsx';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadExport(query: Record<string, string>) {
  const token = await tokenProvider();
  const params = new URLSearchParams(query);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const role = roleProvider();
  if (role && (token === 'DEV' || token === 'dev')) headers['X-Dev-Role'] = role;

  const res = await fetch(`${API_BASE}/reports/export?${params}`, { headers });
  if (!res.ok) {
    throw new ApiError(res.status, 'EXPORT_FAILED', 'Excel export failed.');
  }
  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const filename = match?.[1] || 'worksphere-report.xlsx';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
