import { join } from 'node:path';
import { z } from 'zod';
import type { LocalStatus, Usage } from '../../shared/mind.ts';
import { readPrivateJson, writePrivate } from '../store.ts';
import type { CallResult } from './types.ts';

// Open-weight models served on this computer. Every request goes to a loopback address, never further.

export const LOCAL_URL = 'http://127.0.0.1:11434';
const DEFAULT_FAMILY = 'qwen3.5:';
const PROBE_MS = 4_000;
const RECHECK_MS = 60_000;
const FIRST_RETRY_MS = 2_000;
const KEEP_ALIVE = '4h';
/** More at once only makes everybody's answer slower: the tokens come out of one processor. */
const AT_ONCE = 4;
/** An answer to somebody who is standing there may start beside the others. */
const AT_ONCE_URGENT = 7;
/** Under a JSON grammar a small model can fall into writing blanks for ever. */
const MAX_BLANKS = 24;
/** The other trap: one phrase over and over. */
const LOOP = /([\s\S]{2,40}?)\1{5,}$/;

export type Urgency = 0 | 1 | 2 | 3;
export interface LocalCall {
  model: string;
  /** Stable text first. The server keeps the evaluated prefix. */
  system: string;
  user: string;
  format?: Record<string, unknown>;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  /** 3 goes first. */
  urgency: Urgency;
}

export interface Ollama {
  load(): Promise<void>;
  status(): LocalStatus;
  refresh(): Promise<void>;
  enable(models: string[]): Promise<void>;
  /** Installed and enabled, largest first. */
  usable(): string[];
  retryAtWall(): number | undefined;
  call(request: LocalCall): Promise<CallResult>;
  onChange(listener: () => void): void;
  close(): Promise<void>;
}

const Saved = z.object({ enabled: z.array(z.string().min(1).max(200)).max(100) });
const Tags = z.object({ models: z.array(z.looseObject({ name: z.string(), size: z.number().catch(0), remote_host: z.string().optional(), remote_model: z.string().optional() })) });
const Chunk = z.looseObject({ message: z.looseObject({ content: z.string().optional() }).optional(), done: z.boolean().optional(), done_reason: z.string().optional(), prompt_eval_count: z.number().optional(), eval_count: z.number().optional(), error: z.string().optional() });

interface Installed { model: string; size: number }
interface Waiter { urgency: Urgency; order: number; go: () => void }

export function createOllama(options: { stateDir: string; url?: string; /** Nobody needs it now, so it is not even looked at. What was found last still counts. */ asleep?(): boolean; log(line: string): void }): Ollama {
  const path = join(options.stateDir, 'provider', 'local.json');
  const listeners = new Set<() => void>();
  const closing = new AbortController();
  const base = loopback(options.url ?? LOCAL_URL);
  let reach: 'unknown' | 'up' | 'down' = 'unknown';
  let installed: Installed[] = [];
  /** undefined until the operator chooses. */
  let chosen: string[] | undefined;
  let timer: NodeJS.Timeout | undefined;
  let retryAt: number | undefined;
  let misses = 0;
  let probing: Promise<void> | undefined;
  let shown = '';
  let active = 0;
  let order = 0;
  const queue: Waiter[] = [];

  function loopback(raw: string): string | undefined {
    try {
      const u = new URL(raw);
      return u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) && !u.username ? u.origin : undefined;
    } catch { return undefined; }
  }

  const enabled = (): string[] => chosen ?? installed.filter((m) => m.model.startsWith(DEFAULT_FAMILY)).map((m) => m.model);
  const usable = (): string[] => {
    if (reach !== 'up') return [];
    const on = new Set(enabled());
    return installed.filter((m) => on.has(m.model)).map((m) => m.model);
  };

  function status(): LocalStatus {
    const models = installed.map((m) => ({ model: m.model, label: `${m.model}${m.size ? ` (${(m.size / 1e9).toFixed(1)} GB)` : ''}` }));
    const as = (state: LocalStatus['state'], detail: string): LocalStatus => ({ state, detail, models, enabled: enabled() });
    if (!base) return as('missing', 'The local model address is not a loopback address, so it is not used.');
    if (reach === 'unknown') return as('starting', 'Looking for the local model service.');
    if (reach === 'down') return as('missing', `No local model service answers at ${base}. Start Ollama. It will be found by itself.`);
    const ready = usable();
    if (ready.length) return as('ready', `${ready.join(' and ')} ${ready.length > 1 ? 'think' : 'thinks'} on this computer.`);
    if (!installed.length) return as('off', 'The local model service runs but has no model installed.');
    return as('off', enabled().length ? 'The enabled local models are not installed. Choose others.' : 'No local model is enabled.');
  }

  function changed(): void {
    const now = JSON.stringify([status(), usable()]);
    if (now === shown) return;
    shown = now;
    for (const l of listeners) l();
  }

  function schedule(ms: number): void {
    if (closing.signal.aborted || !base) return;
    clearTimeout(timer);
    retryAt = reach === 'down' ? Date.now() + ms : undefined;
    timer = setTimeout(() => void (reach === 'up' && options.asleep?.() ? schedule(RECHECK_MS) : probe()), ms);
    timer.unref();
  }

  function lost(): void {
    if (reach !== 'down') options.log('minds: the local model service does not answer');
    reach = 'down';
    schedule(Math.min(RECHECK_MS, FIRST_RETRY_MS * 2 ** Math.min(misses++, 5)));
    changed();
  }

  function probe(): Promise<void> {
    probing ??= (async () => {
      if (!base) return;
      try {
        const response = await fetch(`${base}/api/tags`, { redirect: 'error', signal: AbortSignal.any([closing.signal, AbortSignal.timeout(PROBE_MS)]) });
        if (!response.ok) throw new Error('unexpected status');
        const { models } = Tags.parse(await response.json());
        // Some entries of the local service are only doors to a remote one. They are not local.
        installed = models.filter((m) => !m.remote_host && !m.remote_model && !/[:-]cloud$/.test(m.name))
          .map((m) => ({ model: m.name, size: m.size })).sort((a, b) => b.size - a.size || (a.model < b.model ? -1 : 1));
        if (reach !== 'up') options.log(`minds: local model service found, ${installed.length} model(s)`);
        reach = 'up';
        misses = 0;
        schedule(RECHECK_MS);
        changed();
      } catch {
        if (closing.signal.aborted) return;
        // A service that is busy thinking may be slow to answer. The running calls notice if it is really gone.
        if (reach === 'up' && active > 0) schedule(10_000);
        else lost();
      }
    })().finally(() => { probing = undefined; });
    return probing;
  }

  /** Waits for a place. Urgent callers overtake, equal ones keep their order. */
  function place(urgency: Urgency, signal: AbortSignal): Promise<boolean> {
    if (active < (urgency === 3 ? AT_ONCE_URGENT : AT_ONCE)) { active++; return Promise.resolve(true); }
    return new Promise((resolve) => {
      const leave = (): void => { queue.splice(queue.indexOf(waiter), 1); resolve(false); };
      const waiter: Waiter = { urgency, order: order++, go: () => { signal.removeEventListener('abort', leave); active++; resolve(true); } };
      if (signal.aborted) return resolve(false);
      signal.addEventListener('abort', leave, { once: true });
      queue.push(waiter);
      queue.sort((a, b) => b.urgency - a.urgency || a.order - b.order);
    });
  }
  function freed(): void {
    active--;
    while (queue[0] && active < (queue[0].urgency === 3 ? AT_ONCE_URGENT : AT_ONCE)) queue.shift()!.go();
  }

  const offline = (): CallResult => ({ outcome: 'waiting', reason: 'offline', detail: status().detail, retryAtWall: retryAt ?? Date.now() + 5_000 });

  async function call(request: LocalCall): Promise<CallResult> {
    if (reach === 'unknown') await probe();
    if (!base || reach !== 'up') return offline();
    const deadline = AbortSignal.timeout(request.timeoutMs);
    const stop = new AbortController();
    const signal = AbortSignal.any([request.signal, closing.signal, deadline, stop.signal]);
    const interrupted = (): CallResult => (deadline.aborted && !request.signal.aborted
      ? { outcome: 'failed', fault: { code: 'timeout', message: 'No answer in time.', retryable: true } }
      : { outcome: 'failed', fault: { code: 'stale', message: 'The request was cancelled.', retryable: true } });
    if (!(await place(request.urgency, signal))) return interrupted();
    try {
      const need = (request.system.length + request.user.length) / 2.8 + request.maxOutputTokens;
      const response = await fetch(`${base}/api/chat`, {
        method: 'POST', redirect: 'error', signal, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: request.model, stream: true, think: false, keep_alive: KEEP_ALIVE,
          ...(request.format ? { format: request.format } : {}),
          // Steps, not the exact size: some runners load the model again for every new size.
          options: { num_ctx: need < 8_000 ? 8_192 : need < 16_000 ? 16_384 : 32_768, num_predict: request.maxOutputTokens, temperature: request.temperature, top_p: 0.92, top_k: 60 },
          messages: [{ role: 'system', content: request.system }, { role: 'user', content: request.user }],
        }),
      });
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        options.log(`minds: local request refused, status ${response.status}`);
        if (response.status === 404) { void probe(); return { outcome: 'waiting', reason: 'offline', detail: `${request.model} is no longer installed.`, retryAtWall: Date.now() + 10_000 }; }
        return { outcome: 'failed', fault: { code: response.status === 400 ? 'invalid' : 'unavailable', message: 'The local model refused the request.', retryable: response.status !== 400 } };
      }
      const result = await read(response, request.format !== undefined);
      // Ends the generation when the answer was left early.
      stop.abort();
      return result;
    } catch (error) {
      if (request.signal.aborted || closing.signal.aborted || deadline.aborted) return interrupted();
      if (error instanceof SyntaxError || error instanceof z.ZodError) return { outcome: 'failed', fault: { code: 'unavailable', message: 'The answer could not be read.', retryable: true } };
      lost();
      return offline();
    } finally {
      freed();
    }
  }

  async function read(response: Response, structured: boolean): Promise<CallResult> {
    const decoder = new TextDecoder();
    let pending = '';
    let text = '';
    let pieces = 0;
    for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
      pending += decoder.decode(chunk, { stream: true });
      for (let end = pending.indexOf('\n'); end >= 0; end = pending.indexOf('\n')) {
        const line = pending.slice(0, end).trim();
        pending = pending.slice(end + 1);
        if (!line) continue;
        const part = Chunk.parse(JSON.parse(line));
        if (part.error) return { outcome: 'failed', fault: { code: 'unavailable', message: 'The local model stopped with an error.', retryable: true } };
        if (part.message?.content) { text += part.message.content; pieces++; }
        const usage: Usage = { inputTokens: part.prompt_eval_count ?? 0, outputTokens: part.eval_count ?? pieces };
        // A cut answer is still handed over. What was finished may be usable.
        if (part.done) return { outcome: 'completed', text, usage };
        if (structured && (text.length - text.trimEnd().length > MAX_BLANKS || pieces % 16 === 0 && LOOP.test(text.slice(-240)))) return { outcome: 'completed', text: text.trimEnd(), usage };
      }
    }
    return { outcome: 'failed', fault: { code: 'unavailable', message: 'The answer ended early.', retryable: true } };
  }

  return {
    async load() {
      try {
        const raw = await readPrivateJson(path);
        if (raw !== undefined) chosen = Saved.parse(raw).enabled;
      } catch { options.log('minds: the choice of local models is unreadable, the default is used'); }
      if (!base) options.log('minds: the local model address is not a loopback address, it is ignored');
      // Only the list of installed models is asked for. No model is loaded.
      void probe();
    },
    status,
    async refresh() { misses = 0; await probing; await probe(); },
    async enable(models) {
      const wanted = [...new Set(Saved.parse({ enabled: models }).enabled)];
      const unknown = wanted.find((m) => !installed.some((i) => i.model === m) && !chosen?.includes(m));
      if (unknown) throw new Error(`${unknown} is not installed on this computer`);
      await writePrivate(path, JSON.stringify({ enabled: wanted }, null, 2));
      chosen = wanted;
      changed();
    },
    usable,
    retryAtWall: () => retryAt,
    call,
    onChange: (l) => { listeners.add(l); },
    async close() {
      closing.abort();
      clearTimeout(timer);
      await probing;
    },
  };
}
