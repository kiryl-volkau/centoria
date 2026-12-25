import type { Fault } from '../../../shared/units.ts';
import type { FaultBody, SessionInfo } from '../../../shared/api.ts';
import type { Tongue } from '../settings.ts';
import { connectWords, localize, localizeEnglish } from '../ui/ru/page.ts';
import { inRussian, serverText, t } from '../ui/words.ts';

/** hears: the spoken languages this computer recognises. fetching and unfetched: the operator's request for a missing model. */
export interface Session extends SessionInfo { /** The people speak Russian and English. */ real?: boolean; hears?: Record<Tongue, 'ready' | 'missing' | 'unsupported'>; fetching?: { language: Tongue; sinceWall: number }; unfetched?: Tongue; /** What else keeps people from hearing and understanding one another. */ lacks?: string[] }

/** A refusal in the server's own words. */
export class ApiError extends Error {
  fault: Fault;
  status: number;
  /** What the server said besides. */
  data?: unknown;
  constructor(fault: Fault, status: number, data?: unknown) {
    super(fault.message);
    if (data !== undefined) this.data = data;
    this.fault = fault;
    this.status = status;
  }
}

let onSignedOut: () => void = () => {};
export function whenSignedOut(fn: () => void): void { onSignedOut = fn; }

function isFaultBody(v: unknown): v is FaultBody {
  return typeof v === 'object' && v !== null && 'fault' in v && typeof (v as FaultBody).fault?.message === 'string';
}

async function call(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, signal?: AbortSignal, sound = false): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: method !== 'GET' ? { 'content-type': sound ? 'audio/wav' : 'application/json', 'x-centoria': '1' } : undefined,
      body: method !== 'GET' ? (sound ? (body as Blob) : JSON.stringify(body ?? {})) : undefined,
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError({ code: 'unavailable', message: t('unreachable'), retryable: true }, 0);
  }
  if (res.ok) return res;
  let fault: Fault = { code: 'internal', message: t('requestFailed', { status: res.status }) };
  try {
    const parsed: unknown = await res.json();
    if (isFaultBody(parsed)) fault = parsed.fault;
  } catch { /* the body was not JSON; the status line is enough */ }
  if (res.status === 401 && path !== '/api/login' && path !== '/api/setup') onSignedOut();
  throw new ApiError(fault, res.status);
}

export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const v = (await (await call('GET', path, undefined, signal)).json()) as T;
  return path.startsWith('/api/keeper/') && !/^\/api\/keeper\/(?:players|strange|money)/.test(path) ? (inRussian() ? localize(v) : localizeEnglish(v)) : v;
}

export async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await call('POST', path, body);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function put<T>(path: string, body: unknown): Promise<T> {
  return (await (await call('PUT', path, body)).json()) as T;
}

connectWords(() => get('/api/words'), (items) => post('/api/words', { items }));

/** Recorded speech, for recognition on this computer. */
export async function postSound<T>(path: string, wav: Blob, signal?: AbortSignal): Promise<T> {
  return (await (await call('POST', path, wav, signal, true)).json()) as T;
}

export async function getBytes(path: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  return (await call('GET', path, undefined, signal)).arrayBuffer();
}

/** An answer whose body is read while it arrives. */
export const getStream = (path: string, signal?: AbortSignal): Promise<Response> => call('GET', path, undefined, signal);

export function messageOf(e: unknown): string {
  return e instanceof Error && e.message ? serverText(e.message) : t('wrong');
}
