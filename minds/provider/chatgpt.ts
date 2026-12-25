import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';
import type { MindProfile, ProviderStatus, Usage } from '../../shared/mind.ts';
import { readPrivateJson, writePrivate } from '../store.ts';
import { ISSUER, sameSecret, verifyIdToken } from './identity.ts';
import { listenForCallback } from './loopback.ts';
import type { Loopback } from './loopback.ts';
import type { CallResult, Provider, StructuredCall } from './types.ts';

const AUTHORIZE_URL = `${ISSUER}/api/accounts/authorize`;
const TOKEN_URL = `${ISSUER}/api/accounts/oauth/token`;
const REVOKE_URL = `${ISSUER}/api/accounts/oauth/revoke`;
const API = 'https://api.openai.com/v1';
const MANAGE_URL = 'https://chatgpt.com/settings/usage';
const LABEL = 'Sign in with ChatGPT';
const APP_NAME = 'Centoria';
const NEW_CLIENT = 'dynamic_agent_client';
const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;
const ATTEMPT_MS = 10 * 60_000;
const NETWORK_MS = 20_000;
/** The route gives no reset time with a usage limit, so this is only when to look again. */
const LIMIT_RECHECK_MS = 15 * 60_000;
/** A model the account did not take is tried again after so long. */
const REFUSED_RECHECK_MS = 6 * 3600_000;

const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high'] as const satisfies readonly MindProfile['effort'][];
const DEAD_REFRESH = new Set(['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused']);

const Tokens = z.object({ access: z.string(), refresh: z.string().optional(), expiresAtWall: z.number(), refreshAfterWall: z.number().optional() });
const CatalogEntry = z.object({ model: z.string(), label: z.string(), efforts: z.array(z.enum(EFFORTS)), about: z.string().optional() });
const Saved = z.object({
  clientId: z.string(),
  subject: z.string(),
  email: z.string().optional(),
  idToken: z.string().optional(),
  scopes: z.array(z.string()),
  tokens: Tokens.optional(),
  askConsent: z.boolean().optional(),
  catalog: z.array(CatalogEntry),
});
type Saved = z.infer<typeof Saved>;

const TokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  id_token: z.string().optional(),
  token_type: z.string().regex(/^bearer$/i),
  expires_in: z.number().positive(),
  scope: z.string().optional(),
  earliest_refresh_at: z.union([z.number(), z.string()]).nullish(),
});
const Catalog = z.object({ models: z.array(z.looseObject({ slug: z.string(), display_name: z.string().optional(), description: z.string().nullish(), visibility: z.string().optional() })) });

interface Attempt { state: string; nonce: string; verifier: string; clientId?: string; subject?: string; loopback: Loopback; timer: NodeJS.Timeout; used: boolean }
interface Refusal { status: number; code?: string; param?: string; retryAtWall?: number; requestId?: string }
interface Pause { state: 'needs_attention' | 'limited'; reason: 'not_connected' | 'plan_limit' | 'offline'; detail: string; untilWall?: number; limit?: ProviderStatus['limit'] }

class Refused extends Error {
  readonly refusal: Refusal;
  constructor(refusal: Refusal) {
    super(refusal.code ?? `status ${refusal.status}`);
    this.refusal = refusal;
  }
}

const secret = (): string => randomBytes(32).toString('base64url');

function wallTime(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined;
  const n = typeof value === 'number' ? value : /^\d+$/.test(value) ? Number(value) : Date.parse(value) / 1000;
  return Number.isFinite(n) ? (n > 1e12 ? n : n * 1000) : undefined;
}

function retryAfter(headers: Headers): number | undefined {
  const raw = headers.get('retry-after');
  if (!raw) return undefined;
  const at = /^\d+(?:\.\d+)?$/.test(raw.trim()) ? Date.now() + Number(raw) * 1000 : Date.parse(raw);
  return Number.isFinite(at) ? Math.min(at, Date.now() + 7 * 86_400_000) : undefined;
}

/** From this version on the provider keeps the beginning of a request only where a mark says that it ends. The older ones find it by themselves. */
const MARKED_FROM = 6.2;
const wantsMarks = (model: string): boolean => Number(/(\d+(?:\.\d+)?)/.exec(model)?.[1] ?? 0) >= MARKED_FROM;
/** Requests with the same beginning belong together. Without this name a beginning that is seldom asked for meets another machine every time, and none of them knows it. */
const beginning = (request: StructuredCall): string => `c-${createHash('sha256').update(request.standing).digest('hex').slice(0, 24)}`;
/** What comes again in every request ends with a mark. */
function marked(request: StructuredCall): object {
  const mark = { prompt_cache_breakpoint: { mode: 'explicit' } }, n = request.steady ?? 0;
  return {
    input: [
      { role: 'developer', content: [{ type: 'input_text', text: request.standing, ...mark }] },
      { role: 'user', content: [...(n > 0 && n < request.input.length ? [{ type: 'input_text', text: request.input.slice(0, n), ...mark }] : []), { type: 'input_text', text: n < request.input.length ? request.input.slice(n) : request.input }] },
    ],
  };
}

/** Codes are kept, free text is not: it may repeat the request. */
const codeLike = (v: unknown): string | undefined => (typeof v === 'string' && /^[\w.[\]-]{1,100}$/.test(v) ? v : undefined);

function refusalFrom(body: unknown, status: number, headers?: Headers): Refusal {
  const root = (body ?? {}) as { error?: unknown };
  const error = (typeof root.error === 'object' && root.error !== null ? root.error : { code: root.error }) as { code?: unknown; type?: unknown; param?: unknown; resets_at?: unknown; resets_in_seconds?: unknown };
  const out: Refusal = { status };
  const code = codeLike(error.code) ?? codeLike(error.type);
  const param = codeLike(error.param);
  const requestId = codeLike(headers?.get('x-request-id'));
  // The documentation promises no reset time. Where an answer carries one, it is the one to show.
  const reset = typeof error.resets_at === 'number' ? wallTime(error.resets_at) : typeof error.resets_in_seconds === 'number' ? Date.now() + error.resets_in_seconds * 1000 : undefined;
  const retryAtWall = reset !== undefined && reset > Date.now() && reset < Date.now() + 32 * 86_400_000 ? reset : headers && retryAfter(headers);
  if (code) out.code = code;
  if (param) out.param = param;
  if (requestId) out.requestId = requestId;
  if (retryAtWall) out.retryAtWall = retryAtWall;
  return out;
}

async function refusalOf(response: Response): Promise<Refusal> {
  let body: unknown;
  try { body = JSON.parse((await response.text()).slice(0, 20_000)); } catch { /* not JSON */ }
  return refusalFrom(body, response.status, response.headers);
}

function mask(email: string | undefined): string | undefined {
  if (!email) return undefined;
  const [user = '', domain = ''] = email.split('@');
  const dot = domain.lastIndexOf('.');
  return `${user.slice(0, 1)}***@${domain.slice(0, 1)}***${dot > 0 ? domain.slice(dot) : ''}`;
}

export function createChatGptProvider(options: { stateDir: string; log(line: string): void }): Provider {
  const recordPath = join(options.stateDir, 'provider', 'chatgpt.json');
  const hostPath = join(options.stateDir, 'provider', 'host.json');
  const listeners = new Set<() => void>();
  let saved: Saved | undefined;
  let attempt: Attempt | undefined;
  let finishing = false;
  let pause: Pause | undefined;
  let notice: string | undefined;
  let troubles = 0;
  /** What this route has refused of the help for its memory: the marks, or the name a beginning goes by. Each falls away by itself. */
  const unwanted = new Set<'marks' | 'name'>();
  let refreshing: Promise<void> | undefined;
  let lastRefreshWall = 0;
  let writing: Promise<void> = Promise.resolve();
  /** Models that are not given just now, by model and effort, or by the model alone for a limit of its own. They are tried again after a while. */
  const refused = new Map<string, { untilWall: number }>(), limited = new Map<string, { untilWall: number }>();
  const shut = (l: Map<string, { untilWall: number }>, key: string): number | undefined => { const x = l.get(key); if (!x) return undefined; if (x.untilWall > Date.now()) return x.untilWall; l.delete(key); return undefined; };

  const changed = (): void => { for (const l of listeners) l(); };
  const save = (): Promise<void> => {
    const text = JSON.stringify(saved ?? null, null, 2);
    writing = writing.catch(() => undefined).then(() => writePrivate(recordPath, text));
    return writing;
  };
  const mayInfer = (): boolean => !!saved?.tokens && saved.scopes.includes(PLAN_SCOPE);

  function setPause(next: Pause | undefined): void {
    const differs = pause?.state !== next?.state || pause?.detail !== next?.detail || pause?.untilWall !== next?.untilWall;
    pause = next;
    if (differs) changed();
  }

  async function hostId(): Promise<string> {
    const Host = z.object({ ext_agent_host_id: z.string().startsWith('urn:uuid:') });
    const raw = await readPrivateJson(hostPath);
    if (raw !== undefined) return Host.parse(raw).ext_agent_host_id;
    const id = `urn:uuid:${randomUUID()}`;
    await writePrivate(hostPath, JSON.stringify({ ext_agent_host_id: id }));
    return id;
  }

  async function tokenRequest(form: Record<string, string>): Promise<z.infer<typeof TokenResponse>> {
    const response = await fetch(TOKEN_URL, {
      method: 'POST', body: new URLSearchParams(form), redirect: 'error', signal: AbortSignal.timeout(NETWORK_MS),
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Refused(await refusalOf(response));
    return TokenResponse.parse(await response.json());
  }

  function tokensFrom(r: z.infer<typeof TokenResponse>, previousRefresh?: string): z.infer<typeof Tokens> {
    const out: z.infer<typeof Tokens> = { access: r.access_token, expiresAtWall: Date.now() + r.expires_in * 1000 };
    const refresh = r.refresh_token ?? previousRefresh;
    const after = wallTime(r.earliest_refresh_at);
    if (refresh) out.refresh = refresh;
    if (after) out.refreshAfterWall = after;
    return out;
  }

  function endAttempt(): void {
    if (!attempt) return;
    clearTimeout(attempt.timer);
    attempt.loopback.close();
    attempt = undefined;
  }

  async function onCallback(query: URLSearchParams): Promise<string | undefined> {
    const current = attempt;
    if (!current || current.used || !sameSecret(query.get('state') ?? '', current.state)) return undefined;
    current.used = true;
    finishing = true;
    changed();
    let sentence: string;
    try {
      sentence = await finish(current, query);
    } catch (error) {
      const code = error instanceof Refused ? error.refusal.code : undefined;
      notice = 'Sign-in could not be completed. Nothing was replaced. Try again.';
      options.log(`provider: sign-in failed${code ? ` (${code})` : ''}`);
      sentence = 'Sign-in could not be completed. Return to the Keeper page and try again.';
    }
    finishing = false;
    if (attempt === current) endAttempt();
    changed();
    return sentence;
  }

  async function finish(current: Attempt, query: URLSearchParams): Promise<string> {
    const issuer = query.get('iss');
    if (issuer !== null && issuer !== ISSUER) throw new Error('Unexpected issuer');
    const error = query.get('error');
    if (error) {
      if (error !== 'access_denied') throw new Error('Authorization failed');
      if (saved && current.clientId === saved.clientId) {
        saved = { ...saved, askConsent: true };
        await save();
      }
      notice = 'Permission was declined. No thoughts can be requested until it is granted.';
      return 'Permission was declined. You can close this window.';
    }
    const returned = query.get('client_id');
    if (current.clientId && returned && returned !== current.clientId) throw new Error('The callback names another registration');
    const clientId = current.clientId ?? returned;
    const code = query.get('code');
    if (!clientId || clientId === NEW_CLIENT || !code) throw new Error('Registration is incomplete');

    const response = await tokenRequest({
      grant_type: 'authorization_code', client_id: clientId, code, code_verifier: current.verifier,
      redirect_uri: current.loopback.redirectUri, resource: API,
    });
    if (!response.id_token) throw new Error('No identity token was returned');
    const identity = await verifyIdToken(response.id_token, clientId, current.nonce, AbortSignal.timeout(NETWORK_MS));
    if (current.subject && identity.subject !== current.subject) {
      notice = 'Another account was used, so nothing was replaced. Disconnect twice to forget the saved account first.';
      return 'This is a different account from the saved one. Nothing was changed. You can close this window.';
    }
    if (attempt !== current) throw new Error('The attempt was cancelled');
    const scopes = (response.scope ?? '').split(/\s+/).filter(Boolean);
    const allowed = scopes.includes(PLAN_SCOPE);
    saved = {
      clientId, subject: identity.subject, idToken: response.id_token, scopes, tokens: tokensFrom(response),
      catalog: saved?.subject === identity.subject && saved.clientId === clientId ? saved.catalog : [],
      ...(identity.email ? { email: identity.email } : {}),
      ...(allowed ? {} : { askConsent: true }),
    };
    await save();
    notice = undefined;
    pause = undefined;
    troubles = 0;
    refused.clear();
    limited.clear();
    if (!allowed) return 'You are signed in, but permission to use the plan was not granted. You can close this window.';
    await readCatalog().catch(() => { notice = 'Connected. The list of models could not be read yet.'; });
    return 'Centoria is connected and uses your ChatGPT plan. You can manage usage in ChatGPT settings. You can close this window.';
  }

  /** One refresh at a time, never tied to a caller's cancellation: a rotated token must be saved. */
  function refresh(): Promise<void> {
    refreshing ??= (async () => {
      const before = saved;
      if (!before?.tokens?.refresh) throw new Refused({ status: 401, code: 'refresh_token_expired' });
      try {
        const response = await tokenRequest({
          grant_type: 'refresh_token', client_id: before.clientId, refresh_token: before.tokens.refresh, resource: API,
        });
        // Other fields may have changed meanwhile. Only a replaced session makes this answer worthless.
        if (saved?.tokens !== before.tokens) return;
        saved = {
          ...saved!, tokens: tokensFrom(response, before.tokens.refresh),
          scopes: response.scope ? response.scope.split(/\s+/).filter(Boolean) : before.scopes,
        };
        lastRefreshWall = Date.now();
        await save();
      } catch (error) {
        if (error instanceof Refused && DEAD_REFRESH.has(error.refusal.code ?? '') && saved && saved.tokens === before.tokens) {
          const { tokens: _gone, ...rest } = saved;
          saved = rest;
          await save();
          options.log(`provider: session ended (${error.refusal.code})`);
        }
        throw error;
      }
    })().finally(() => { refreshing = undefined; });
    return refreshing;
  }

  async function accessToken(): Promise<string> {
    const t = saved?.tokens;
    if (!t) throw new Refused({ status: 401, code: 'refresh_token_expired' });
    const early = t.expiresAtWall - 5 * 60_000;
    const due = Math.min(t.expiresAtWall - 30_000, Math.max(early, t.refreshAfterWall ?? 0));
    if (Date.now() >= due) await refresh();
    const token = saved?.tokens?.access;
    if (!token) throw new Refused({ status: 401, code: 'refresh_token_expired' });
    return token;
  }

  async function authorized(signal: AbortSignal, send: (token: string) => Promise<Response>): Promise<Response> {
    const first = await send(await within(accessToken(), signal));
    if (first.status !== 401 || Date.now() - lastRefreshWall < 60_000) return first;
    await first.body?.cancel();
    await within(refresh(), signal);
    return send(await within(accessToken(), signal));
  }

  async function readCatalog(): Promise<void> {
    const signal = AbortSignal.timeout(NETWORK_MS * 2);
    const response = await authorized(signal, (token) => fetch(`${API}/models`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' }, redirect: 'error', signal,
    }));
    if (!response.ok) throw new Refused(await refusalOf(response));
    const { models } = Catalog.parse(await response.json());
    if (!saved) return;
    const catalog = models.filter((m) => m.visibility === 'list').map((m) => ({ model: m.slug, label: m.display_name ?? m.slug, efforts: effortsOf(m), ...(m.description ? { about: m.description.slice(0, 300) } : {}) }));
    saved = { ...saved, catalog };
    await save();
    changed();
  }

  function effortsOf(model: Record<string, unknown>): MindProfile['effort'][] {
    const raw = model['supported_reasoning_levels'] ?? model['supported_reasoning_efforts'];
    // The documentation does not describe this field, so an absent list falls back to the common levels.
    if (!Array.isArray(raw)) return ['low', 'medium', 'high'];
    const named = new Set(raw.map((r) => (typeof r === 'string' ? r : (r as { effort?: unknown } | null)?.effort)));
    return EFFORTS.filter((e) => named.has(e));
  }

  /** Requests that fail together count as one trouble. */
  function backoff(): number {
    if (pause?.untilWall && pause.untilWall > Date.now()) return pause.untilWall;
    return Date.now() + Math.min(10 * 60_000, 5_000 * 2 ** Math.min(troubles++, 7)) * (0.8 + Math.random() * 0.4);
  }

  /** Lets one caller give up without stopping work that others share. */
  function within<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      const stop = (): void => reject(new Error('aborted'));
      if (signal.aborted) stop();
      signal.addEventListener('abort', stop, { once: true });
      work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
    });
  }

  /** Maps the documented error table to a result and to the visible state. */
  function settle(r: Refusal, key: string, alone = false): CallResult {
    const code = r.code ?? '';
    options.log(`provider: request refused, status ${r.status}${code ? ` ${code}` : ''}${r.param ? ` param ${r.param}` : ''}${r.requestId ? ` request ${r.requestId}` : ''}`);
    const wait = (p: Pause): CallResult => {
      setPause(p);
      return waitingFrom(p);
    };
    if (DEAD_REFRESH.has(code)) {
      setPause(undefined);
      changed();
      return { outcome: 'waiting', reason: 'not_connected', detail: 'The sign-in has ended. Connect again.' };
    }
    if (code === 'invalid_client') {
      return wait({ state: 'needs_attention', reason: 'not_connected', detail: 'The saved registration was not accepted. Connect again.' });
    }
    if (code === 'subscription_sharing_usage_limit_exceeded' || code === 'usage_limit_reached' || code === 'insufficient_quota') {
      // Some models have a limit of their own. The next smaller one is asked, and only when the last of them is refused too the whole plan is used up.
      if (alone) {
        const untilWall = r.retryAtWall ?? Date.now() + LIMIT_RECHECK_MS;
        limited.set(key.slice(0, key.lastIndexOf('/')), { untilWall });
        changed();
        return { outcome: 'waiting', reason: 'not_approved', detail: 'The limit of this model was reached.', retryAtWall: untilWall };
      }
      return wait({
        state: 'limited', reason: 'plan_limit', limit: r.retryAtWall ? 'plan' : 'plan_unknown', untilWall: r.retryAtWall ?? Date.now() + LIMIT_RECHECK_MS,
        detail: r.retryAtWall ? 'A usage limit was reached.' : 'A usage limit was reached. No reset time was given. It will be checked again from time to time.',
      });
    }
    if (r.status === 429) {
      return wait({ state: 'limited', reason: 'plan_limit', limit: 'pace', untilWall: r.retryAtWall ?? backoff(), detail: 'Requests are being slowed down by the provider.' });
    }
    if (code === 'subscription_sharing_user_not_eligible') {
      return wait({ state: 'needs_attention', reason: 'not_connected', detail: 'Plan usage is not available for this account, workspace or policy.' });
    }
    if (r.status === 403 || code.startsWith('chatpass_v2_')) {
      return wait({ state: 'needs_attention', reason: 'not_connected', detail: `The provider did not permit this use${code ? ` (${code})` : ''}. Check region, account and granted permission.` });
    }
    if (r.status === 401) {
      return wait({ state: 'needs_attention', reason: 'not_connected', detail: 'The provider did not accept the sign-in. Connect again.' });
    }
    if (r.status >= 500 || r.status === 408 || r.status === 0) {
      return wait({ state: 'needs_attention', reason: 'offline', untilWall: Math.max(r.retryAtWall ?? 0, backoff()), detail: r.status === 0 ? 'The provider could not be reached.' : 'The provider is temporarily unavailable.' });
    }
    const aboutProfile = r.status === 404 || code === 'model_not_found' || /^(?:model|reasoning)/.test(r.param ?? '');
    if (aboutProfile) {
      // A model the account does not know is closed as a whole, a way of thinking alone.
      refused.set(/^reasoning/.test(r.param ?? '') ? key : key.slice(0, key.lastIndexOf('/')), { untilWall: Date.now() + REFUSED_RECHECK_MS });
      changed();
      return { outcome: 'waiting', reason: 'not_approved', detail: 'The provider does not accept this model and effort for this account.' };
    }
    return { outcome: 'failed', fault: { code: 'invalid', message: `The request was refused${code ? ` (${code})` : ''}.`, retryable: false } };
  }

  function waitingFrom(p: Pause): CallResult {
    return { outcome: 'waiting', reason: p.reason, detail: p.detail, ...(p.untilWall ? { retryAtWall: Math.round(p.untilWall) } : {}) };
  }

  async function call(request: StructuredCall): Promise<CallResult> {
    if (!saved?.tokens) return { outcome: 'waiting', reason: 'not_connected', detail: 'No account is connected.' };
    if (!mayInfer()) return { outcome: 'waiting', reason: 'not_connected', detail: 'Permission to use the plan was not granted.' };
    const key = `${request.profile.model}/${request.profile.effort}`;
    if (shut(limited, request.profile.model)) return { outcome: 'waiting', reason: 'not_approved', detail: 'The limit of this model was reached.' };
    if (shut(refused, key) || shut(refused, request.profile.model)) return { outcome: 'waiting', reason: 'not_approved', detail: 'The provider does not accept this model and effort for this account.' };
    if (pause && (pause.untilWall === undefined || pause.untilWall > Date.now())) return waitingFrom(pause);

    const deadline = AbortSignal.timeout(request.timeoutMs);
    const signal = AbortSignal.any([request.signal, deadline]);
    try {
      const ask = (named: boolean, marks: boolean): Promise<Response> => authorized(signal, (token) => fetch(`${API}/responses`, {
        method: 'POST', redirect: 'error', signal,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'text/event-stream' },
        // This route rejects an output token limit, so the length is watched while streaming.
        body: JSON.stringify({
          model: request.profile.model,
          // As a leading message, not as instructions: newer models put those behind the input, where nothing of them is cached.
          ...(named ? { prompt_cache_key: beginning(request) } : {}),
          ...(marks ? marked(request) : { input: [{ role: 'developer', content: request.standing }, { role: 'user', content: request.input }] }),
          reasoning: { effort: request.profile.effort },
          ...(request.schema ? { text: { format: { type: 'json_schema', name: request.schemaName ?? 'answer', strict: request.strict ?? true, schema: request.schema } } } : {}),
          store: false,
          stream: true,
        }),
      }));
      // Kept for this one call, because others are under way and may learn of a refusal in the meantime.
      const helped = wantsMarks(request.profile.model), use = { marks: helped && !unwanted.has('marks'), name: helped && !unwanted.has('name') };
      let response = await ask(use.name, use.marks), left: { part: 'marks' | 'name'; why: Refusal } | undefined;
      while ((use.marks || use.name) && (response.status === 400 || response.status === 422)) {
        const why = await refusalOf(response), part = use.name && (!use.marks || why.param === 'prompt_cache_key') ? 'name' : 'marks';
        use[part] = false; left = { part, why }; response = await ask(use.name, use.marks);
      }
      if (response.ok && left && !unwanted.has(left.part)) { unwanted.add(left.part); options.log(`provider: the ${left.part} for the provider's memory ${left.part === 'marks' ? 'are' : 'is'} not taken here${left.why.code ? ` (${left.why.code})` : ''}${left.why.param ? ` param ${left.why.param}` : ''}`); }
      if (!response.ok || !response.body) return settle(await refusalOf(response), key, request.alone);
      const result = await readStream(response, request.maxOutputTokens, request.onText);
      if ('refusal' in result) return settle(result.refusal, key, request.alone);
      if (result.outcome === 'completed') {
        troubles = 0;
        setPause(undefined);
      }
      return result;
    } catch (error) {
      if (request.signal.aborted) return { outcome: 'failed', fault: { code: 'stale', message: 'The request was cancelled.', retryable: true } };
      if (deadline.aborted) return { outcome: 'failed', fault: { code: 'timeout', message: 'No answer in time.', retryable: true } };
      if (error instanceof Refused) return settle(error.refusal, key, request.alone);
      if (error instanceof SyntaxError || error instanceof z.ZodError) {
        return { outcome: 'failed', fault: { code: 'unavailable', message: 'The answer could not be read.', retryable: true } };
      }
      return settle({ status: 0 }, key);
    }
  }

  async function readStream(response: Response, maxOutputTokens: number, onText?: (text: string) => void): Promise<CallResult | { refusal: Refusal }> {
    const maxChars = Math.max(400, maxOutputTokens * 5);
    const failed = (code: 'invalid' | 'exhausted' | 'unavailable', message: string, retryable: boolean, usage?: Usage): CallResult =>
      ({ outcome: 'failed', fault: { code, message, retryable }, ...(usage ? { usage } : {}) });
    let text = '';
    let pending = '';
    const decoder = new TextDecoder();
    // Leaving the loop early cancels the body, which stops the generation.
    for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
      pending += decoder.decode(chunk, { stream: true }).replaceAll('\r', '');
      for (let end = pending.indexOf('\n\n'); end >= 0; end = pending.indexOf('\n\n')) {
        const block = pending.slice(0, end);
        pending = pending.slice(end + 2);
        const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
        if (!data || data === '[DONE]') continue;
        const event = JSON.parse(data) as { type?: string; delta?: unknown; response?: Record<string, unknown>; error?: unknown; code?: unknown };
        switch (event.type) {
          case 'response.output_text.delta':
            if (typeof event.delta === 'string') text += event.delta;
            if (text.length > maxChars) return failed('exhausted', 'The answer was too long.', true);
            onText?.(text);
            break;
          case 'response.completed': {
            const usage = usageOf(event.response);
            const final = outputOf(event.response);
            if (final.refused) return failed('invalid', 'No answer was given.', true, usage);
            return { outcome: 'completed', text: final.text || text, usage };
          }
          case 'response.incomplete':
            return failed('exhausted', 'The answer was cut short.', true, usageOf(event.response));
          case 'response.failed':
          case 'error': {
            const refusal = refusalFrom(event.type === 'error' ? (event.error ? event : { error: event }) : event.response, 0, response.headers);
            refusal.status = statusOf(refusal.code);
            return { refusal };
          }
        }
      }
      if (pending.length > 4_000_000) return failed('exhausted', 'The answer was too long.', true);
    }
    return failed('unavailable', 'The answer ended early.', true);
  }

  return {
    async load() {
      try {
        const raw = await readPrivateJson(recordPath);
        if (raw !== undefined && raw !== null) saved = Saved.parse(raw);
      } catch {
        notice = 'The saved connection could not be read. Connect again.';
        options.log('provider: saved connection is unreadable');
      }
    },
    status() {
      const account = mask(saved?.email);
      const closed = [...[...refused.keys()].flatMap((k) => { const untilWall = shut(refused, k), i = k.lastIndexOf('/'); return untilWall ? [{ ...(i < 0 ? { model: k } : { model: k.slice(0, i), effort: k.slice(i + 1) as MindProfile['effort'] }), why: 'refused' as const, untilWall }] : []; }), ...[...limited.keys()].flatMap((model) => { const untilWall = shut(limited, model); return untilWall ? [{ model, why: 'limit' as const, untilWall }] : []; })];
      const base = { ...(closed.length ? { closed } : {}), label: LABEL, manageUrl: MANAGE_URL, catalog: saved?.tokens ? saved.catalog : [], ...(account ? { account } : {}) };
      const as = (state: ProviderStatus['state'], detail: string, retryAtWall?: number): Omit<ProviderStatus, 'approved' | 'roles' | 'offer'> =>
        ({ ...base, state, detail, ...(retryAtWall ? { retryAtWall: Math.round(retryAtWall) } : {}) });
      if (finishing) return as('connecting', 'Finishing sign-in.');
      if (attempt) return as('connecting', 'Waiting for sign-in in the browser.');
      if (!saved?.tokens) return as(saved?.idToken ? 'needs_attention' : 'not_connected', notice ?? (saved?.idToken ? 'The sign-in has ended. Connect again.' : 'No account is connected.'));
      if (!mayInfer()) return as('needs_attention', notice ?? 'Signed in, but permission to use the plan was not granted. Connect again to grant it.');
      if (pause && (pause.untilWall === undefined || pause.untilWall > Date.now())) return { ...as(pause.state, pause.detail, pause.untilWall), ...(pause.limit ? { limit: pause.limit } : {}) };
      return as('connected', notice ?? 'Using ChatGPT plan.');
    },
    async beginConnect() {
      if (finishing) throw new Error('A sign-in is being completed');
      endAttempt();
      notice = undefined;
      const host = await hostId();
      const state = secret();
      const nonce = secret();
      const verifier = secret();
      const loopback = await listenForCallback(onCallback);
      const timer = setTimeout(() => {
        if (attempt?.state !== state || attempt.used) return;
        endAttempt();
        notice = 'The sign-in was not finished in time.';
        changed();
      }, ATTEMPT_MS);
      timer.unref();
      attempt = { state, nonce, verifier, loopback, timer, used: false, ...(saved ? { clientId: saved.clientId, subject: saved.subject } : {}) };
      const url = new URL(AUTHORIZE_URL);
      const query: Record<string, string> = {
        client_id: saved?.clientId ?? NEW_CLIENT, ext_agent_host_id: host, response_type: 'code', redirect_uri: loopback.redirectUri,
        scope: SCOPES, resource: API, state, nonce, code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      };
      if (!saved) query['agent_name_hint'] = APP_NAME;
      if (saved?.idToken) query['id_token_hint'] = saved.idToken;
      if (saved?.email) query['login_hint'] = saved.email;
      if (saved?.askConsent) query['prompt'] = 'consent';
      url.search = new URLSearchParams(query).toString();
      changed();
      return { openUrl: url.href };
    },
    async disconnect() {
      endAttempt();
      await refreshing?.catch(() => undefined);
      pause = undefined;
      notice = undefined;
      refused.clear();
      limited.clear();
      const before = saved;
      if (before && !before.tokens && !before.idToken) {
        saved = undefined;
        await save();
        changed();
        return;
      }
      if (before) {
        const { tokens, idToken: _hint, ...rest } = before;
        saved = { ...rest, scopes: [], catalog: [] };
        changed();
        const revoked = tokens?.refresh ? await revoke(tokens.refresh, before.clientId) : true;
        await save();
        if (!revoked) notice = 'Signed out here. The provider did not confirm it, so also disconnect Centoria in ChatGPT settings.';
      }
      changed();
    },
    async refreshCatalog() {
      if (!mayInfer()) throw new Error('No account with plan permission is connected');
      setPause(undefined);
      refused.clear();
      limited.clear();
      try {
        await readCatalog();
        notice = undefined;
        changed();
      } catch (error) {
        const r = error instanceof Refused ? error.refusal : { status: 0 };
        const result = settle(r, '');
        refused.delete('');
        throw new Error('detail' in result ? result.detail : 'The list of models could not be read');
      }
    },
    call,
    retryRefused: () => { refused.clear(); limited.clear(); },
    onChange: (listener) => { listeners.add(listener); },
    async close() {
      endAttempt();
      await refreshing?.catch(() => undefined);
      await writing.catch(() => undefined);
    },
  };

  async function revoke(token: string, clientId: string): Promise<boolean> {
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise((r) => setTimeout(r, 500 * 2 ** i));
      try {
        const response = await fetch(REVOKE_URL, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8_000),
          body: new URLSearchParams({ token, token_type_hint: 'refresh_token', client_id: clientId }),
        });
        if (response.status === 200) return true;
        if (response.status < 500) return false;
      } catch { /* tried again below */ }
    }
    return false;
  }
}

/** An error inside an open stream has no HTTP status of its own. */
function statusOf(code: string | undefined): number {
  switch (code) {
    case 'subscription_sharing_usage_limit_exceeded':
    case 'rate_limit_exceeded': return 429;
    case 'subscription_sharing_user_not_eligible':
    case 'subscription_sharing_route_not_supported':
    case 'chatpass_v2_scope_not_authorized':
    case 'chatpass_v2_invalid_authorization_context': return 403;
    case 'subscription_sharing_invalid_user': return 401;
    case 'subscription_sharing_unsupported_capability':
    case 'invalid_request_error':
    case 'invalid_prompt':
    case 'context_length_exceeded': return 400;
    case 'model_not_found': return 404;
    case 'server_error':
    case 'server_is_overloaded':
    case 'slow_down':
    case 'subscription_sharing_usage_unavailable':
    case 'subscription_sharing_user_unavailable': return 503;
    // An unknown code concerns this one request and must not hold back everyone else.
    default: return 400;
  }
}

function usageOf(response: Record<string, unknown> | undefined): Usage {
  const u = (response?.['usage'] ?? {}) as { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number } };
  const cached = u.input_tokens_details?.cached_tokens, stored = u.input_tokens_details?.cache_write_tokens;
  return { inputTokens: u.input_tokens ?? 0, outputTokens: u.output_tokens ?? 0, ...(cached === undefined ? {} : { cachedTokens: cached }), ...(stored ? { storedTokens: stored } : {}) };
}

function outputOf(response: Record<string, unknown> | undefined): { text: string; refused: boolean } {
  let text = '';
  let refused = false;
  for (const item of (response?.['output'] ?? []) as { type?: string; content?: { type?: string; text?: string }[] }[]) {
    if (item.type !== 'message') continue;
    for (const c of item.content ?? []) {
      if (c.type === 'output_text') text += c.text ?? '';
      else if (c.type === 'refusal') refused = true;
    }
  }
  return { text, refused };
}
