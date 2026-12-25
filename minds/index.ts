import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { kindOf, mindsFor } from '../shared/wits.ts';
import type { CondenseResult, CreateMinds, MemoryItem, CloudGuard, CloudRoles, MindProfile, MindResult } from '../shared/mind.ts';
import type { Fault } from '../shared/units.ts';
import { CONDENSE_SCHEMA, parseSummaries } from './condense.ts';
import { createLanguageEngine } from './language/engine.ts';
import { condenseLocally, decideLocally, translateBy, translateLocally, type ToTranslate } from './local/mind.ts';
import { missedBy } from './page.ts';
import { firstWords, parseDecision, planSchema } from './plan.ts';
import { condensePrompt, decisionPrompt } from './prompt.ts';
import { russianCondensePrompt, russianDecisionPrompt } from './russian.ts';
import { createChatGptProvider } from './provider/chatgpt.ts';
import { createOllama } from './provider/ollama.ts';
import { chooseRoles, rolesAmong } from './provider/roles.ts';
import type { CallResult, Provider, StructuredCall } from './provider/types.ts';
import { selectRecall } from './recall.ts';
import { createSpeech } from './speech.ts';
import { readPrivateJson, writePrivate } from './store.ts';

const Profiles = z.array(z.object({ model: z.string().min(1).max(200), effort: z.enum(['none', 'minimal', 'low', 'medium', 'high']), route: z.literal('cloud').optional() }));
const NOT_APPROVED = 'The operator has not approved this model and effort.';
const MAX_CONDENSED = 300;
/** More than this and a small model loses the thread. */
const MAX_CONDENSED_LOCAL = 160;

const isLocal = (p: MindProfile): boolean => p.route === 'local';
const pick = <T>(from: readonly T[], key: string): T | undefined => (from.length ? from[createHash('sha256').update(key).digest().readUInt32BE(0) % from.length] : undefined);
const same = (a: MindProfile, b: MindProfile): boolean => a.model === b.model && a.effort === b.effort;
const waitFault = (r: Extract<CallResult, { outcome: 'waiting' }>): Fault => ({ code: r.reason === 'plan_limit' ? 'exhausted' : 'unavailable', message: r.detail, retryable: true });

export const createMinds: CreateMinds = async ({ stateDir, voicePath, lexicon, localUrl, log }) => {
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  const provider: Provider = createChatGptProvider({ stateDir, log });
  await provider.load();
  const ollama = createOllama({ stateDir, log, asleep: () => !!roles && open(), ...(localUrl ? { url: localUrl } : {}) });
  await ollama.load();
  const profilesPath = join(stateDir, 'provider', 'profiles.json');
  const listeners = new Set<() => void>();
  let approved: MindProfile[] = [];
  try {
    approved = Profiles.parse((await readPrivateJson(profilesPath)) ?? []);
  } catch {
    log('minds: approved profiles are unreadable, none are approved');
  }
  const changed = (): void => { settleRoles(); for (const l of listeners) l(); };
  provider.onChange(changed);
  ollama.onChange(changed);

  const isApproved = (p: MindProfile): boolean => approved.some((a) => same(a, p));
  /** Worked out again only when something changed, because the world asks for it many times a second. */
  let roles: CloudRoles | undefined, offer: CloudRoles | undefined;
  const settleRoles = (): void => { const s = provider.status(); offer = chooseRoles(s.catalog); roles = s.state === 'not_connected' ? undefined : rolesAmong(approved, s.catalog); };
  settleRoles();
  let guard: CloudGuard = { may: () => false, begin: () => {}, end: () => {}, standIn: () => false };
  const open = (): boolean => { const s = provider.status(); return s.state === 'connected' || s.retryAtWall !== undefined && s.retryAtWall <= Date.now(); };
  /** One request to the cloud. A model the account does not take is replaced by another approved one. */
  async function far(call: Omit<StructuredCall, 'signal'>, signal: AbortSignal, own = false): Promise<CallResult> {
    const both = AbortSignal.any([signal, closing.signal]);
    let result = await provider.call({ ...call, signal: both });
    if (!own) for (const p of approved) if (result.outcome === 'waiting' && result.reason === 'not_approved' && !same(p, call.profile)) result = await provider.call({ ...call, profile: p, signal: both });
    return result;
  }
  /** A request that is no decision of a resident. The world counts it like one. */
  async function counted(call: Omit<StructuredCall, 'signal'>, waits: boolean, signal: AbortSignal): Promise<CallResult | undefined> {
    if (!open() || !guard.may(waits)) return undefined;
    guard.begin();
    const result = await far(call, signal);
    if (result.outcome !== 'waiting' && result.usage) guard.end(result.usage, call.profile.model);
    return result;
  }
  /** The person's own model, or another local one when theirs is switched off. Never the cloud. */
  const localModel = (p: MindProfile, person: string): string | undefined => {
    const usable = ollama.usable();
    return usable.includes(p.model) ? p.model : pick([...usable].sort(), `stand-in ${person}`);
  };
  const localWait = (): Extract<CallResult, { outcome: 'waiting' }> => {
    const s = ollama.status();
    const retryAtWall = ollama.retryAtWall() ?? (s.state === 'starting' ? Date.now() + 1_000 : undefined);
    return { outcome: 'waiting', reason: s.state === 'off' ? 'not_approved' : 'offline', detail: s.detail, ...(retryAtWall ? { retryAtWall } : {}) };
  };
  const language = createLanguageEngine(lexicon);
  const speech = createSpeech({ stateDir, ...(voicePath ? { voicePath } : {}), languages: () => lexicon.languages(), log });
  const closing = new AbortController();

  return {
    provider: {
      status: () => ({ ...provider.status(), approved: approved.map((p) => ({ ...p })), ...(roles ? { roles } : {}), ...(offer ? { offer } : {}) }),
      beginConnect: () => provider.beginConnect(),
      disconnect: () => provider.disconnect(),
      refreshCatalog: () => provider.refreshCatalog(),
      async approve(profiles) {
        const wanted = Profiles.parse(profiles).filter((p, i, all) => all.findIndex((q) => same(p, q)) === i);
        const { catalog } = provider.status();
        for (const p of wanted) {
          if (!catalog.some((c) => c.model === p.model && c.efforts.includes(p.effort))) {
            throw new Error(`${p.model} with effort ${p.effort} is not in the current list of models`);
          }
        }
        await writePrivate(profilesPath, JSON.stringify(wanted, null, 2));
        approved = wanted;
        provider.retryRefused();
        changed();
      },
      pickProfile(seed) {
        const pool: MindProfile[] = [
          // The larger of several local models errs less and is hardly slower, so more people are born with it.
          ...ollama.usable().flatMap((model, i, all): MindProfile[] => Array<MindProfile>(all.length - i).fill({ model, effort: 'none', route: 'local' })),
          ...approved.map((p): MindProfile => ({ model: p.model, effort: p.effort, route: 'cloud' })),
        ];
        return pick(pool, `profile ${seed}`);
      },
      guard: (g) => { guard = g; },
      onChange: (listener) => { listeners.add(listener); },
    },

    local: { status: () => ollama.status(), refresh: () => ollama.refresh(), enable: (models) => ollama.enable(models) },

    ready(profile) {
      if (isLocal(profile)) {
        if (ollama.usable().length) return { ok: true };
        const { outcome: _o, ...why } = localWait();
        return { ok: false, ...why };
      }
      if (!isApproved(profile)) return { ok: false, reason: 'not_approved', detail: NOT_APPROVED };
      const s = provider.status();
      if (s.state === 'connected') return { ok: true };
      const later = s.retryAtWall !== undefined && s.retryAtWall <= Date.now();
      if (later) return { ok: true };
      return { ok: false, reason: s.state === 'limited' ? 'plan_limit' : 'not_connected', detail: s.detail, ...(s.retryAtWall ? { retryAtWall: s.retryAtWall } : {}) };
    },

    translates: (live = false) => !!roles && open() && guard.may(true) || (!roles || live || guard.standIn()) && ollama.usable().length > 0,

    async read({ system, user, schema, long, ms, seen, profile, weight }, signal) {
      if (!roles) return null;
      const wanted = profile ?? (weight ? mindsFor(weight, { ...provider.status(), approved })[0] : undefined), strong = wanted && isApproved(wanted) ? wanted : roles.strong, from = Date.now();
      const result = await counted({ profile: strong, standing: system, input: user, schemaName: 'answer', schema, strict: false, maxOutputTokens: long ? 12_000 : 900, timeoutMs: ms ?? (weight && weight !== 'light' ? 540_000 : long ? 240_000 : 60_000) }, true, signal);
      seen?.({ outcome: result?.outcome ?? 'held', model: strong.model, effort: strong.effort, ms: Date.now() - from, ...(result && result.outcome !== 'waiting' && result.usage ? { usage: result.usage } : {}), ...(result?.outcome === 'failed' ? { detail: (result.fault.code + ': ' + result.fault.message).slice(0, 300) } : result?.outcome === 'waiting' ? { detail: result.reason } : {}) });
      return result?.outcome === 'completed' ? result.text : null;
    },

    async translate(input, signal) {
      if (roles) {
        const { quick } = roles, { as: kind, live: waits = !kind } = input;
        const said = await translateBy({ ...input, live: waits } as ToTranslate, async (c) => (await counted({ profile: quick, standing: c.system, input: c.user, maxOutputTokens: c.maxOutputTokens, timeoutMs: waits ? 10_000 : c.timeoutMs }, waits, signal)) ?? { outcome: 'waiting', reason: 'plan_limit', detail: '' });
        // What a page would like to show can wait. Whoever talks with somebody cannot.
        if (said !== null || signal.aborted || !waits && !guard.standIn()) return said;
      }
      const [large] = ollama.usable(), quick = ollama.usable().at(-1);
      if (!large || !quick) return null;
      // Whoever stands there and waits gets the quickest model. The large one stands in a line with all the pages it has to do.
      const { as, live = !as } = input as ToTranslate;
      if (live && quick !== large) {
        const said = await translateLocally(ollama, quick, { ...input, live }, signal);
        if (said !== null || signal.aborted) return said;
      }
      return translateLocally(ollama, large, input, signal);
    },

    async decide(request, signal, begun): Promise<MindResult> {
      const { id } = request;
      if (isLocal(request.profile)) {
        if (!request.observation.allowed.length) return { id, outcome: 'failed', fault: { code: 'invalid', message: 'No possible action was offered.' } };
        if (ollama.status().state === 'starting') await ollama.refresh();
        // The desk asks for more than a small model has. Whoever sits at it thinks with the largest one here.
        const model = !request.own && request.observation.allowed.some((a) => a.verb === 'visit') ? ollama.usable()[0] : localModel(request.profile, request.person);
        return model ? decideLocally(ollama, model, request, signal) : { id, ...localWait() };
      }
      if (!isApproved(request.profile)) return { id, outcome: 'waiting', reason: 'not_approved', detail: NOT_APPROVED };
      if (!request.observation.allowed.length) return { id, outcome: 'failed', fault: { code: 'invalid', message: 'No possible action was offered.' } };
      const { standing, input, steady } = request.tongue === 'ru' ? russianDecisionPrompt(request) : decisionPrompt(request);
      let open_ = !!begun;
      const onText = (text: string): void => {
        if (!open_ || signal.aborted) return;
        // Whatever does not begin with words begins with nothing that could be said early.
        if (text.length > 40 && !/"verb"\s*:\s*"say"/.test(text.slice(0, 60))) { open_ = false; return; }
        const step = firstWords(text, request.observation);
        if (step) { open_ = false; begun!(step); }
      };
      const result = await far({ ...(begun ? { onText } : {}),
        profile: request.profile, standing, input, ...(steady ? { steady } : {}), schemaName: 'plan', schema: planSchema(),
        maxOutputTokens: request.maxOutputTokens, timeoutMs: request.timeoutMs,
        // As long as a smaller kind is approved, a limit may be this model's alone.
        ...(request.own && approved.some((p) => kindOf(p) < kindOf(request.profile)) ? { alone: true } : {}),
      }, signal, request.own);
      if (result.outcome !== 'completed') return { id, ...result };
      const decision = parseDecision(result.text, request.observation);
      if (!decision) return { id, outcome: 'failed', fault: { code: 'invalid', message: `No usable step was given: ${result.text.replace(/\s+/g, ' ').slice(0, 400)}`, retryable: true }, usage: result.usage };
      const missed = !request.brief && request.moment !== 'ponder' ? missedBy(request, decision.steps.flatMap((s) => [s.target, s.other])) : undefined;
      return { id, outcome: 'completed', decision, usage: result.usage, ...(missed === undefined ? {} : { missed }) };
    },

    async condense(request, signal): Promise<CondenseResult> {
      const { id } = request;
      const local = isLocal(request.profile);
      if (!local && !isApproved(request.profile)) return { id, outcome: 'waiting', fault: { code: 'unavailable', message: NOT_APPROVED, retryable: true } };
      if (!request.memories.length || request.keep < 1) return { id, outcome: 'completed', summaries: [], usage: { inputTokens: 0, outputTokens: 0 } };
      const kept = [...request.memories].sort((a, b) => b.salience - a.salience || b.t - a.t).slice(0, local ? MAX_CONDENSED_LOCAL : MAX_CONDENSED).sort((a, b) => a.t - b.t);
      const marks = new Map<string, MemoryItem>(kept.map((m, i) => [`m${i + 1}`, m]));
      if (local) {
        const model = localModel(request.profile, request.person);
        return model ? condenseLocally(ollama, model, request, marks, signal) : { id, outcome: 'waiting', fault: { code: 'unavailable', message: ollama.status().detail, retryable: true } };
      }
      const { standing, input } = request.tongue === 'ru' ? russianCondensePrompt(request, marks) : condensePrompt(request, marks);
      const result = await far({
        profile: request.profile, standing, input, schemaName: 'memories', schema: CONDENSE_SCHEMA,
        maxOutputTokens: 300 + request.keep * 160, timeoutMs: request.timeoutMs,
      }, signal);
      if (result.outcome === 'waiting') return { id, outcome: 'waiting', fault: waitFault(result) };
      if (result.outcome === 'failed') return { id, outcome: 'failed', fault: result.fault };
      const summaries = parseSummaries(result.text, marks, request.keep);
      if (!summaries) return { id, outcome: 'failed', fault: { code: 'invalid', message: 'No usable memory was given.', retryable: true } };
      return { id, outcome: 'completed', summaries, usage: result.usage };
    },

    selectRecall,
    language,
    speech: speech.api,
    async close() {
      closing.abort();
      await Promise.all([provider.close(), ollama.close(), speech.close()]);
    },
  };
};
