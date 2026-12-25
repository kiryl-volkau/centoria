import { z } from 'zod';
import type { ActionSpec, Decision, Interrupt, Observation, Step } from '../shared/mind.ts';
import { namesOf, resolveName, type Named } from './local/names.ts';

const INTERRUPTS = ['spoken_to', 'person_arrives', 'loud_sound', 'weather_change', 'hunger', 'something_unfamiliar'] as const satisfies readonly Interrupt[];
const TEXT_LIMIT = 16_000;
const SPEECH_LIMIT = 800;

/** The same for everybody, because a provider caches what comes before the page only if the form of the answer is the same too. Which verbs are possible is checked in validStep. */
const PLAN_SCHEMA: Record<string, unknown> = (() => {
  const nullable = (type: string): object => ({ type: [type, 'null'] });
  const object = (properties: Record<string, object>, type: unknown = 'object'): object => ({ type, additionalProperties: false, required: Object.keys(properties), properties });
  // Whom and how come before the words, so that speaking can begin while the rest is still being written.
  const step = object({ verb: { type: 'string' }, target: nullable('string'), manner: nullable('string'), text: nullable('string'), minutes: nullable('number'), more: object({ other: nullable('string'), label: nullable('string'), amount: nullable('number'), bearing: nullable('number') }, ['object', 'null']) });
  return object({
    steps: { type: 'array', maxItems: 8, items: step },
    interruptOn: { type: 'array', items: { type: 'string', enum: [...INTERRUPTS] } },
    note: nullable('string'),
    aim: nullable('string'),
    regard: object({ ref: { type: 'string' }, change: { type: 'number' }, why: { type: 'string' } }, ['object', 'null']),
  }) as Record<string, unknown>;
})();
export const planSchema = (): Record<string, unknown> => PLAN_SCHEMA;

const words = z.string().nullish().catch(undefined);
const number = z.number().nullish().catch(undefined);
const RawStep = z.object({
  verb: z.string(), target: words, other: words, text: words, label: words, amount: number, bearing: number, minutes: number, manner: words,
});
const RawPlan = z.object({
  steps: z.array(z.unknown()), interruptOn: z.array(z.unknown()).catch([]), note: words, aim: words,
  regard: z.object({ ref: z.string(), change: z.number(), why: z.string().catch('') }).nullish().catch(undefined),
});

/** The seldom used fields may stand together under "more". */
const flat = (raw: unknown): unknown => { const { more, ...step } = (raw ?? {}) as Record<string, unknown>; return more && typeof more === 'object' ? { ...step, ...more } : raw; };

function refsOf(o: Observation): Set<string> {
  const refs = [...o.body.holding, ...o.people, ...o.things, ...o.surroundings, ...o.knownPlaces, ...o.offers, ...(o.screen?.elements ?? [])].map((x) => x.ref);
  for (const h of o.heard) if (h.ref) refs.push(h.ref);
  return new Set(refs);
}

const tidy = (s: string, max: number): string => s.replace(/[^\P{Cc}\n\t]+/gu, '').trim().slice(0, max);
const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

interface Scene { o: Observation; specs: ReadonlyMap<string, ActionSpec>; refs: ReadonlySet<string>; names: readonly Named[] }

/** Only these mean nothing without somebody or something they are done to. */
const AIMED = new Set<string>(['follow', 'give', 'hold', 'push', 'pull', 'carry', 'support', 'feed', 'propose', 'answer', 'embrace', 'click', 'type', 'install', 'connect', 'join']);

/** These still mean something when it cannot be made out whom or what they were meant for. */
const LOOSE = new Set<string>(['say', 'gesture', 'look', 'play', 'sing', 'wait', 'rest', 'work']);

/** Small slips in a name are repaired. A verb that was not offered never is. */
function validStep(raw: unknown, { o, specs, refs, names }: Scene): Step | undefined {
  const parsed = RawStep.safeParse(flat(raw));
  if (!parsed.success) return undefined;
  const s = parsed.data;
  const spec = specs.get(s.verb.trim().toLowerCase().replaceAll(' ', '_'));
  if (!spec) return undefined;
  const uses = (f: ActionSpec['fields'][number]): boolean => spec.fields.includes(f);
  const step: Step = { verb: spec.verb };
  for (const f of ['target', 'other'] as const) {
    const ref = s[f]?.trim();
    if (!uses(f) || !ref) continue;
    const found = refs.has(ref) ? ref : resolveName(ref, names);
    if (found) step[f] = found;
    // Words said to somebody who cannot be made out are still said.
    else if (!LOOSE.has(spec.verb)) return undefined;
  }
  if (!step.target && uses('target')) {
    if (spec.verb === 'say') {
      const asked = new Set(o.heard.filter((h) => h.toMe && h.ref).map((h) => h.ref!));
      if (asked.size === 1) step.target = [...asked][0]!;
    } else if (spec.verb === 'answer' && o.offers.length === 1) step.target = o.offers[0]!.ref;
    if (!step.target && AIMED.has(spec.verb)) return undefined;
  }
  if (uses('text') && s.text) {
    const t = tidy(s.text, spec.verb === 'say' ? SPEECH_LIMIT : TEXT_LIMIT);
    // What stands in square brackets alone is a gap to be filled in, not words of anybody.
    if (/^\[[^\]]*\]$/.test(t)) return undefined;
    if (t) step.text = t;
  }
  if (spec.verb === 'say' && !step.text) return undefined;
  if (uses('label') && s.label) {
    // A program may be written straight onto a board. It keeps its lines.
    const l = spec.verb === 'install' ? tidy(s.label, 8000) : tidy(s.label.replace(/\s+/g, ' '), 200);
    if (l) step.label = l;
  }
  if (uses('amount') && typeof s.amount === 'number') step.amount = clamp(s.amount, -10_000, 10_000);
  if (uses('bearing') && typeof s.bearing === 'number') step.bearing = ((s.bearing % 360) + 360) % 360;
  if (uses('minutes') && typeof s.minutes === 'number' && s.minutes > 0) step.minutes = Math.min(s.minutes, 24 * 60);
  if (uses('manner') && s.manner) {
    const wanted = s.manner.trim().toLowerCase();
    const known = spec.verb === 'work' ? o.pursuits.map((p) => p.name) : spec.manners;
    const manner = known ? known.find((m) => m.toLowerCase() === wanted) ?? known.find((m) => wanted.includes(m.toLowerCase())) : tidy(s.manner, 60);
    if (manner) step.manner = manner;
  }
  if (spec.verb === 'work' && !step.manner) return undefined;
  return step;
}

const GLANCE: ReadonlySet<string> = new Set(['look', 'turn', 'gesture']);
/** A look at the one they are about to speak to. It goes along with the words and does not hold them up. */
const glance = (s: { verb: string; target?: string | null | undefined }, o: Observation): boolean => GLANCE.has(s.verb) && (!s.target || o.people.some((p) => p.ref === s.target));
/** The words come first and a gesture with them or after. A mere look has been given by the time they open their mouth. */
function wordsFirst(steps: Step[], o: Observation): Step[] {
  const at = steps.findIndex((s) => !glance(s, o)); if (at < 1 || steps[at]!.verb !== 'say') return steps;
  return [steps[at]!, ...steps.slice(0, at).filter((s) => s.verb === 'gesture'), ...steps.slice(at + 1)];
}
/** The same for an answer that is still being written. */
function pastGlances(sofar: string, o: Observation): string {
  const at = /^\s*\{\s*"steps"\s*:\s*\[\s*/.exec(sofar); if (!at) return sofar; let rest = sofar.slice(at[0].length);
  while (rest.startsWith('{')) { const one = firstObject(rest); let s: { verb?: unknown; target?: string | null }; try { s = JSON.parse(one) as typeof s; } catch { break; } if (typeof s.verb !== 'string' || !glance({ verb: s.verb, target: s.target }, o)) break; rest = rest.slice(one.length).replace(/^[\s,]+/, ''); }
  return at[0] + rest;
}
const OPENING = /^\s*\{\s*"steps"\s*:\s*\[\s*\{\s*"verb"\s*:\s*"say"\s*,\s*"target"\s*:\s*(null|"[^"\\]*")\s*,\s*"manner"\s*:\s*(null|"[^"\\]*")\s*,\s*"text"\s*:\s*"((?:[^"\\]|\\u[0-9a-fA-F]{4}|\\[^u])*)(")?/;
/** What somebody has begun to say while the rest of their answer is still being written: the first whole sentence, or all of it once it is finished. */
export function firstWords(sofar: string, observation: Observation): Step | undefined {
  const m = OPENING.exec(pastGlances(sofar, observation));
  if (!m) return undefined;
  const text = JSON.parse(`"${m[3]}"`) as string;
  // The first sentence that they have not said twice already.
  const own = ownWords(observation), said = sentencesOf(text, !!m[4]).find((s) => !isWorn(s, own));
  if (!said?.trim() || !wasAsked(observation) && saidBefore(said, own)) return undefined;
  const target = JSON.parse(m[1]!) as string | null, manner = JSON.parse(m[2]!) as string | null;
  return validStep({ verb: 'say', target, manner, text: said }, { o: observation, specs: new Map(observation.allowed.map((a) => [a.verb as string, a])), refs: refsOf(observation), names: namesOf(observation) });
}

const stems = (s: string): string[] => [...new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3).map((x) => x.slice(0, 5)))];
/** Words somebody has said a moment ago already, with hardly anything new in them. Short words may come again, and so may the answer to a question. */
export function saidBefore(words: string, own: readonly string[]): boolean {
  if (words.includes('?')) return false; const now = stems(words), was = new Set(own.flatMap(stems)); if (now.length > 2 && now.filter((x) => !was.has(x)).length <= now.length * 0.2) return true;
  // A short line is the same line if all but one of its words were in one of the last few. A single word like yes or no may come again, only not twice running.
  const all = (s: string): string[] => [...new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean))], short = all(words); if (!short.length || short.length > 7) return false;
  return own.some((o, i) => { const had = new Set(all(o)), fresh = short.filter((x) => !had.has(x)).length; return short.length === 1 ? i === own.length - 1 && had.size === 1 && !fresh : fresh <= (short.length > 3 ? 1 : 0); });
}
/** The sentences of a text. A stop after a number, a short word or an initial ends none, and neither does one after which it goes on in small letters: "The graves… yes, there." whole: nothing more will come, so the last one counts too. */
export function sentencesOf(text: string, whole = true): string[] {
  const out: string[] = []; let rest = text.trimStart();
  for (let end = /^.{8,}?(?<=\p{L}{3})[.!?…]+["»”)]?(?=\s+[^\p{Ll}\s])/su.exec(rest); end; end = /^.{8,}?(?<=\p{L}{3})[.!?…]+["»”)]?(?=\s+[^\p{Ll}\s])/su.exec(rest)) { out.push(end[0]); rest = rest.slice(end[0].length).trimStart(); }
  return whole && rest.trim() ? [...out, rest.trim()] : out;
}
const FILLER = new Set(['have', 'that', 'this', 'what', 'with', 'very', 'just', 'your', 'said', 'dont', 'well', 'только', 'пожалу', 'сейчас', 'просто', 'потом', 'тоже', 'этого', 'сказал']);
/** The words that carry a sentence, without their endings. */
const core = (s: string): string[] => [...new Set((s.toLowerCase().replaceAll('ё', 'е').replace(/['’]/g, '').match(/\p{L}{3,}/gu) ?? []).map((x) => x.replace(/^any(?:body|one|thing)$/, 'any').replace(/(?<=[a-z]{3})(?:ing|ed|es|s)$/, '')).filter((x) => (x.length > 3 || /^(?:ask|any)$/.test(x)) && !FILLER.has(x.slice(0, 6))).map((x) => x.slice(0, 5)))];
const alike = (a: string[], b: string[]): boolean => { if (Math.min(a.length, b.length) < 2) return false; const has = new Set(b); return a.filter((x) => has.has(x)).length >= Math.min(a.length, b.length) * 0.6; };
/** Whether they have already said this twice, in these words or nearly. A third time it is no news to anybody, asked or not. */
export const isWorn = (sentence: string, own: readonly string[]): boolean => { const c = core(sentence); return own.filter((o) => sentencesOf(o).some((s) => alike(c, core(s)))).length > 1; };
const fresh = (text: string, own: readonly string[]): string => { const l = sentencesOf(text), left = l.filter((s) => !isWorn(s, own)); return left.length === l.length ? text : left.join(' '); };
/** What somebody has said more than once, in their latest words for it. */
export function worn(said: readonly string[]): { words: string; times: number }[] {
  const seen: { words: string; core: string[]; times: number; last: number }[] = [];
  said.forEach((line, i) => { for (const s of sentencesOf(line)) { const c = core(s); if (c.length < 2) continue; const had = seen.find((x) => alike(c, x.core)); if (!had) seen.push({ words: s, core: c, times: 1, last: i }); else if (had.last !== i) { had.times++; had.last = i; had.words = s; } } });
  return seen.filter((x) => x.times > 1).sort((a, b) => b.times - a.times).slice(0, 3).map(({ words, times }) => ({ words, times }));
}
/** What this person said last, as far as it is still in their ear. */
const ownWords = (o: Observation): string[] => o.heard.filter((h) => h.from === 'you').slice(-8).map((h) => h.meaning ?? h.surface);
/** Whether they were asked something, so that the same answer is an answer again. */
const wasAsked = (o: Observation): boolean => { const h = o.heard.findLast((x) => x.toMe); return !!h && /\?/.test(h.meaning ?? h.surface); };

/** The first whole object in an answer. Some models wrap it in a fence or a remark, and now and then one goes on writing after it. */
function firstObject(text: string): string {
  const from = text.indexOf('{'); let depth = 0, quoted = false;
  for (let i = from; i >= 0 && i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return text.slice(from, i + 1);
  }
  return text.slice(from, text.lastIndexOf('}') + 1);
}
/** An answer whose form broke down somewhere behind its first words. The steps that are whole still count. */
function wholeSteps(text: string): unknown {
  const at = /"steps"\s*:\s*\[/.exec(text), steps: unknown[] = []; let rest = at ? text.slice(at.index + at[0].length) : '';
  while (/^[\s,]*\{/.test(rest)) { const one = firstObject(rest); try { steps.push(JSON.parse(one)); } catch { break; } rest = rest.slice(rest.indexOf('{') + one.length); }
  return steps.length ? { steps } : undefined;
}
/** undefined when nothing usable remains. No steps at all is a choice too: going on as before, or doing nothing in particular. */
/** Whoever writes into a field of the open page means to type there, and whoever reads or looks at a link means to open it. The marks leave no doubt. */
function atScreen(raw: unknown, after: readonly unknown[], o: Observation): unknown {
  const s = flat(raw) as Record<string, unknown> | null, e = s && o.screen?.elements.find((x) => x.ref === s.target); if (!e) return raw;
  if (s!.verb === 'write' && /textbox|searchbox|combobox/.test(e.role)) return { ...s, verb: 'type', label: null, manner: after.some((x) => ['click', 'press', 'type', 'write'].includes(String((flat(x) as Record<string, unknown> | null)?.verb))) ? 'plain' : 'submit' };
  if (s!.verb === 'type' && (e.role === 'button' || e.role === 'link')) return { ...s, verb: 'click', text: null, manner: null };
  return (s!.verb === 'read' || s!.verb === 'look' || s!.verb === 'use') && (e.role === 'link' || e.role === 'button' && s!.verb === 'use') ? { ...s, verb: 'click' } : raw;
}
export function parseDecision(output: string, observation: Observation): Decision | undefined {
  let json: unknown;
  try { json = JSON.parse(firstObject(output)); } catch { json = wholeSteps(output); }
  const plan = RawPlan.safeParse(json);
  if (!plan.success) return undefined;
  const specs = new Map(observation.allowed.map((a) => [a.verb as string, a]));
  const scene: Scene = { o: observation, specs, refs: refsOf(observation), names: namesOf(observation) };
  // A look at a field of the open page is no step of its own. It would only end the plan before the words are typed.
  const field = (raw: unknown): boolean => { const s = flat(raw) as Record<string, unknown> | null; return !!s && ['look', 'read'].includes(String(s.verb)) && !!observation.screen?.elements.some((e) => e.ref === s.target && e.role !== 'link'); };
  const usable = plan.data.steps.filter((s) => !field(s)).slice(0, 8).map((s, i, l) => validStep(atScreen(s, l.slice(i + 1), observation), scene)).filter((s) => s !== undefined)
    // What is filled into the same field line after line is one text. The page would keep the last line only.
    .reduce<Step[]>((l, s) => { const p = l.at(-1); if (p?.verb === 'type' && s.verb === 'type' && p.target === s.target && p.manner === 'plain' && p.text && s.text && !s.text.includes(p.text)) l[l.length - 1] = { ...s, text: p.text + '\n' + s.text }; else l.push(s); return l; }, []);
  // Somebody who only wanted to note something at times names that as a step too, with nothing in it. That is no failure, the note is their answer.
  const hollow = (raw: unknown): boolean => { const s = flat(raw) as Record<string, unknown> | null; return !!s && ['target', 'other', 'text', 'label'].every((k) => !s[k]); };
  if (!usable.length && plan.data.steps.length && !(plan.data.note && plan.data.steps.every(hollow)) && !plan.data.steps.every(field)) return undefined;
  // Nobody says the same thing again to somebody who heard it. What they do about it stays.
  const own = ownWords(observation);
  for (const s of usable) if (s.verb === 'say') s.text = fresh(s.text!, own);
  const spoken = usable.filter((s) => s.verb !== 'say' || s.text);
  const steps = wordsFirst(wasAsked(observation) ? spoken : spoken.filter((s) => s.verb !== 'say' || !saidBefore(s.text!, own)), observation);
  const note = plan.data.note ? tidy(plan.data.note, 600) : '';
  const { aim, regard } = plan.data;
  const about = regard ? resolveName(regard.ref, scene.names.filter((n) => n.kind === 'person')) : undefined;
  const change = regard ? clamp(Math.round(regard.change), -2, 2) : 0;
  return {
    steps,
    interruptOn: INTERRUPTS.filter((i) => plan.data.interruptOn.includes(i)),
    ...(note ? { note } : {}),
    ...(typeof aim === 'string' && aim.trim() !== observation.aim ? { aim: tidy(aim, 300) } : {}),
    ...(regard && about && change ? { regard: { ref: about, change, why: tidy(regard.why, 200) } } : {}),
  };
}
