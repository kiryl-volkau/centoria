// The form of a module, checked before anything of it runs. What a model wrote comes in here as JSON and goes out complete, or with faults
// in plain words that it can mend. Nothing is dropped silently.
import { z } from 'zod';
import { MODELS } from './ranges.ts';
import { ENDS, ERRANDS, HARMS, SEEKS, type Module } from '../shared/module.ts';
import { checkSemblance, type Semblance } from '../shared/semblance.ts';

const THINGS_ = MODELS, STRUCTURES_ = ['house', 'hall', 'belltower', 'workshop', 'library', 'shed', 'ruin_wall', 'ruin_hall', 'ruin_tower', 'archive', 'loft', 'school', 'smithy', 'mill', 'shrine', 'hut', 'grave', 'tower', 'gatehouse', 'keep', 'chapel', 'stable', 'cells', 'building'] as const;
const n = (a: number, b: number): z.ZodNumber => z.number().min(a).max(b), word = z.string().regex(/^[a-z][a-z0-9_]{1,30}$/), line = z.string().trim().min(2).max(300), both = z.strictObject({ en: line, ru: line }), harm = z.enum(HARMS);
const When = z.strictObject({ night: z.boolean().optional(), indoors: z.boolean().optional(), asleep: z.boolean().optional(), need: word.optional(), least: n(0, 4).optional(), most: n(0, 4).optional(), moon: z.enum(['full', 'new']).optional(), alone: z.boolean().optional(), hurt: z.boolean().optional(), is: z.string().max(30).optional() });
const Being = z.strictObject({
  ageless: z.boolean().optional(), deathless: z.strictObject({ but: z.array(z.strictObject({ by: z.enum(ENDS), what: line })).max(8), riseHours: n(0.05, 240) }).optional(), strength: n(0.2, 12).optional(), speed: n(0.2, 5).optional(), size: n(0.25, 6).optional(),
  turns: z.array(z.strictObject({ when: When, strength: n(0.2, 12).optional(), speed: n(0.2, 5).optional(), form: word.optional(), fly: z.boolean().optional(), unseen: z.boolean().optional() })).max(6).optional(), dark: z.boolean().optional(), scents: n(0, 200).optional(), fly: z.boolean().optional(), onWater: z.boolean().optional(), tireless: z.boolean().optional(), warm: n(0, 60).optional(), heals: n(0, 60).optional(),
  shrugs: z.partialRecord(harm, n(0, 1)).optional(), wounds: z.array(z.strictObject({ by: harm, much: n(0, 100), fear: z.boolean().optional(), feels: line })).max(8).optional(),
  hungers: z.array(z.strictObject({ id: word, name: both, days: n(0.1, 60), stills: z.array(z.string().max(40)).max(6), asks: line, torments: line, frenzy: line, pull: n(0, 1), wastes: n(0, 20).optional() })).max(4).optional(), bread: z.enum(['food', 'nothing', 'sick']).optional(), drink: z.enum(['food', 'nothing']).optional(), sleeps: z.enum(['night', 'day', 'never']).optional(),
  bed: z.strictObject({ what: line, models: z.array(z.enum(THINGS_)).max(6).optional(), kinds: z.array(z.enum(STRUCTURES_)).max(6).optional() }).optional(), bars: z.array(z.strictObject({ what: z.enum(['threshold', 'bells', 'herbs', 'holy', 'fire', 'iron', 'water']), metres: n(0, 60), feels: line })).max(6).optional(),
});
const Deed = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('drain'), much: n(1, 100), stills: word.optional() }), z.strictObject({ do: z.literal('wound'), much: n(0.02, 1), cause: line }), z.strictObject({ do: z.literal('kill'), cause: line }), z.strictObject({ do: z.literal('turn'), kind: word.optional(), odds: n(0, 1).optional(), when: z.enum(['now', 'drained', 'dead']).optional(), hours: n(0, 240).optional() }),
  z.strictObject({ do: z.literal('offer'), kind: word, words: line }), z.strictObject({ do: z.literal('raise'), kind: word, most: n(1, 60), metres: n(1, 300) }), z.strictObject({ do: z.literal('still'), hunger: word, by: n(0, 1) }), z.strictObject({ do: z.literal('mend'), much: n(1, 100), own: z.boolean().optional() }), z.strictObject({ do: z.literal('dread'), hours: n(0.1, 240), text: line }), z.strictObject({ do: z.literal('feel'), hours: n(0.1, 240), text: line, toward: z.boolean().optional() }),
  z.strictObject({ do: z.literal('lull'), hours: n(0.1, 72) }), z.strictObject({ do: z.literal('form'), form: word, hours: n(0.05, 240) }), z.strictObject({ do: z.literal('hold'), metres: n(1, 60), minutes: n(0.1, 60) }), z.strictObject({ do: z.literal('burn'), much: n(0.02, 1), metres: n(1, 12) }), z.strictObject({ do: z.literal('blight'), metres: n(1, 60) }), z.strictObject({ do: z.literal('bring'), make: word }), z.strictObject({ do: z.literal('call'), metres: n(1, 2000) }), z.strictObject({ do: z.literal('send'), to: z.enum(ERRANDS) }), z.strictObject({ do: z.literal('free') }),
]);
const Act = z.strictObject({
  id: word, name: both, can: line, on: z.enum(['person', 'dead', 'animal', 'blood', 'thing', 'place', 'self']), thing: word.optional(), spends: z.boolean().optional(), reach: n(0.5, 60), ms: n(200, 120_000), restMs: n(0, 1e10).optional(), tires: n(0, 100).optional(), when: When.optional(), harms: z.boolean().optional(), holds: z.boolean().optional(), sees: line, felt: line.optional(), found: line.optional(), feels: line.optional(), does: z.array(Deed).max(8).optional(), move: word.optional(), anim: z.enum(['idle', 'reach', 'gesture', 'support', 'push', 'look_around', 'guard', 'pray', 'read']).optional(), loud: n(0, 1).optional(), heard: line.optional(), hand: z.boolean().optional(),
  habit: z.strictObject({ when: When.optional(), pull: n(0, 20), seeks: z.enum(SEEKS).optional(), hours: n(0, 2000).optional() }).optional(),
});
const Living = z.strictObject({ hides: z.strictObject({ from: z.array(harm).max(6), as: line }).optional(), lair: z.strictObject({ as: line, where: z.enum(['grave', 'ruin', 'woods', 'shore', 'home']) }).optional(), roams: z.strictObject({ when: When, as: line, metres: n(10, 400) }).optional(), gathers: z.strictObject({ when: When, as: line }).optional(), shuns: z.array(z.enum(['meals', 'crowd', 'church', 'work', 'fire'])).optional() });
const Kind = z.strictObject({ id: word, name: both, being: Being, acts: z.array(Act).max(8).default([]), living: Living.default({}), form: word.optional(), signs: z.array(line).max(6).default([]), follows: z.enum(['wholly', 'oath']).optional(), falls: z.boolean().optional(), learns: line.optional() });
const Make = z.strictObject({ id: word, is: z.enum(['thing', 'beast', 'plant']), base: z.string().min(2).max(80), name: line, tale: line.optional(), most: n(1, 20), form: word.optional(), beast: z.strictObject({ way: z.enum(['hunts', 'guards', 'wanders', 'follows', 'flees']), strength: n(0.2, 5), tough: n(0.2, 5), speed: n(0.3, 3), tall: n(0.3, 7), night: z.boolean().optional() }).optional(), makes: z.strictObject({ kind: word, of: z.enum(['bearer', 'any']) }).optional() });
const Shape = z.strictObject({
  kinds: z.array(Kind).max(6).optional(), quest: z.strictObject({ make: word, where: z.enum(['ruin', 'grave', 'woods', 'shore', 'height']), guard: word.optional(), dream: line }).optional(), longing: line.optional(), being: Being.default({}), acts: z.array(Act).max(12).default([]), living: Living.default({}), makes: z.array(Make).max(8).default([]),
  lore: z.array(z.strictObject({ id: word, text: line, after: z.enum([...HARMS, 'sign', 'act', 'death', 'cure', 'bar']), act: word.optional() })).max(16).default([]), cures: z.array(z.strictObject({ by: z.enum([...HARMS, 'act', 'thing', 'days']), what: line, times: n(0.1, 400) })).max(6).default([]), forms: z.array(z.strictObject({ id: word, semblance: z.unknown() })).max(8).default([]), signs: z.array(line).max(6).default([]), bounds: z.enum(['held', 'free']).default('held'), code: z.string().max(20_000).default(''),
});
export const MODULE_SCHEMA = Shape;
/** Never throws. The value is there only when nothing is wrong with it. */
export function checkModule(raw: unknown): { value?: Module; faults: string[] } {
  const r = Shape.safeParse(raw); if (!r.success) return { faults: r.error.issues.slice(0, 12).map((i) => (i.path.join('.') || 'the module') + ': ' + i.message) }; const m = r.data, faults: string[] = [], kinds = new Set((m.kinds ?? []).map((k) => k.id)), makes = new Set(m.makes.map((x) => x.id)), forms: { id: string; semblance: Semblance }[] = [];
  for (const f of m.forms) { const s = checkSemblance(f.semblance); if (!s.ok) faults.push(...s.faults.slice(0, 4).map((x) => 'forms ' + f.id + ': ' + x)); forms.push({ id: f.id, semblance: s.value }); } const looks = new Set(forms.map((f) => f.id)), all = [m, ...(m.kinds ?? [])], ids = new Set<string>();
  for (const k of m.kinds ?? []) if (k.form && !looks.has(k.form)) faults.push('kind ' + k.id + ': there is no form ' + k.form);
  for (const c of all) { const own = new Set((c.being.hungers ?? []).map((h) => h.id)); for (const t of c.being.turns ?? []) { if (t.form && !looks.has(t.form)) faults.push('turns: there is no form ' + t.form); if (t.when.need && !own.has(t.when.need)) faults.push('turns: there is no hunger ' + t.when.need); }
    for (const a of c.acts) { if (ids.has(a.id)) faults.push('Two acts are called ' + a.id + '.'); ids.add(a.id); if (a.when?.need && !own.has(a.when.need)) faults.push(a.id + ': there is no hunger ' + a.when.need); if (!a.does?.length && !new RegExp('\\b' + a.id + '\\s*(?:\\(|:)').test(m.code)) faults.push(a.id + ' does nothing: give it does, or a handler of that name in code.');
      if (a.thing && !m.makes.some((x) => x.id === a.thing && x.is === 'thing')) faults.push(a.id + ': there is no thing to make called ' + a.thing);
      for (const d of a.does ?? []) { if ('kind' in d && d.kind && !kinds.has(d.kind)) faults.push(a.id + ': there is no kind ' + d.kind); if (d.do === 'bring' && !makes.has(d.make)) faults.push(a.id + ': there is nothing to make called ' + d.make); if (d.do === 'form' && !looks.has(d.form)) faults.push(a.id + ': there is no form ' + d.form); if (['drain', 'wound', 'kill', 'dread'].includes(d.do) && !a.harms) faults.push(a.id + ': ' + d.do + ' harms somebody, so say harms: true.'); if (d.do === 'drain' && d.stills && ![...all].some((x) => x.being.hungers?.some((h) => h.id === d.stills))) faults.push(a.id + ': there is no hunger ' + d.stills); } } 
    for (const h of c.being.hungers ?? []) if (!h.stills.length || !c.acts.some((a) => h.stills.includes(a.id)) && !m.acts.some((a) => h.stills.includes(a.id))) faults.push('Nothing they can do stills the hunger ' + h.id + '. Name an act in stills.'); }
  for (const x of m.makes) { if (x.makes && !kinds.has(x.makes.kind)) faults.push(x.id + ': there is no kind ' + x.makes.kind); if (x.form && !looks.has(x.form)) faults.push(x.id + ': there is no form ' + x.form); if (x.is === 'thing' && !(THINGS_ as readonly string[]).includes(x.base)) faults.push(x.id + ': base has to be one of ' + THINGS_.slice(0, 40).join(', ')); if (x.is === 'beast' && !x.beast) faults.push(x.id + ': a beast needs beast'); }
  if (m.quest && !makes.has(m.quest.make)) faults.push('quest: there is nothing to make called ' + m.quest.make); if (m.quest?.guard && !makes.has(m.quest.guard)) faults.push('quest: there is no guard ' + m.quest.guard); const text = JSON.stringify({ ...m, forms: [], code: '' }); if (/\b(?:server|player|program|simulation|game|engine|NPC)\b/i.test(text)) faults.push('Some line speaks of a world outside. People here know nothing of programs, games, servers, players or an engine.');
  return faults.length ? { faults: [...new Set(faults)] } : { value: { ...m, forms } as Module, faults: [] };
}

/** Every number and length the form allows, read out of the form itself, so that whoever writes a part knows them beforehand. */
export function ranges(fields: readonly string[]): string {
  type S = { type?: string; properties?: Record<string, S>; items?: S; anyOf?: S[]; oneOf?: S[]; minimum?: number; maximum?: number; maxLength?: number; minLength?: number; maxItems?: number; const?: unknown; additionalProperties?: S | boolean };
  const root = z.toJSONSchema(MODULE_SCHEMA, { io: 'input' }) as S, out = new Map<string, string>(), see = (s: S | undefined, name: string, at: string): void => {
    if (!s || typeof s !== 'object') return; if (typeof s.maximum === 'number') out.set((at ? at + '.' : '') + name, s.minimum + ' to ' + s.maximum); if (s.type === 'array') { if (s.maxItems) out.set((at ? at + '.' : '') + name + '[]', 'at most ' + s.maxItems); see(s.items, name, at); }
    for (const [k, v] of Object.entries(s.properties ?? {})) see(v, k, name); for (const u of [...(s.anyOf ?? []), ...(s.oneOf ?? [])]) see(u, typeof u.properties?.['do']?.const === 'string' ? u.properties['do'].const : name, at);
  };
  for (const f of fields) see(root.properties?.[f], f, ''); return [...out].map(([k, v]) => k + ' ' + v).join(', ') + '. Every line of text 2 to 300 letters, every id in small letters with _ and at most 31.';
}
/** What a thing may be taken for. */
export const BASES: readonly string[] = THINGS_;
/** Words of whoever makes and measures all this. Somebody who lives in the world would never say them. */
const MAKING: readonly [RegExp, string][] = [
  [/\b(?:four[- ]day|\d+[- ]day) years?\b|\bdays make a year\b|четыр[её]хдневн/i, 'how many days a year has'], [/\bthirteen\b|\b13\b|тринадцат/i, 'thirteen years, where people would say grown'], [/\b(?:bearers?|the module|vitality|the engine|percent)\b|носител|обработчик|снятие дара/i, 'a word of the making'],
  [/\balready (?:had|have|bore|bear|carried)\b[^.]{0,20}\b(?:gift|it)\b|\b(?:tak(?:e|ing)|taken) (?:the|this|that) gift (?:away|back)|\bthe gift is taken|нынешн/i, 'how the gift is handed out'], [/\bpulls? (?:at|with|of)? ?\d|\b(?:three times|twice|\d+ times) as (?:hard|strong(?:ly)?) as (?:a meal|sleep|the need|hunger)|тяга (?:ровно |достигает |до )?\d/i, 'a measure of the pull of habit'], [/\bhourly\b|\bper hour\b|\bhabit\b/i, 'a measure of the making'],
];
export const outOfWorld = (s: string): string | undefined => MAKING.find(([re]) => re.test(s))?.[1];
type Said = { at: string; text: string };
/** Every line that somebody in the world reads or says, with where it stands. */
export function linesOf(m: Record<string, unknown>): Said[] {
  const out: Said[] = [], TEXT = new Set(['feels', 'felt', 'found', 'sees', 'heard', 'asks', 'torments', 'frenzy', 'text', 'tale', 'dream', 'as', 'what', 'words', 'can', 'learns', 'longing', 'cause', 'signs']);
  const go = (x: unknown, at: string, key: string): void => { if (typeof x === 'string') { if (TEXT.has(key)) out.push({ at, text: x }); } else if (Array.isArray(x)) x.forEach((y, i) => go(y, at + '.' + ((y as { id?: string } | null)?.id ?? i), key)); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 'forms' && k !== 'code' && k !== 'semblance') go(v, at ? at + '.' + k : k, k); };
  go(m, '', ''); return out;
}
/** What is written soundly and still never comes about: a word nobody sets, a thing nobody brings, a line nobody in the world could say. */
export interface Loose { why: string; act?: string; make?: string; /** Such a word in a when of its turns or its way of living. */ is?: string; text?: string }
export const dangling = (m: Module): string[] => [...new Set(looseEnds(m).map((x) => x.why))];
export function looseEnds(m: Module): Loose[] {
  const out: Loose[] = [], all = [m, ...(m.kinds ?? [])], whens: { of: string; is: string; act?: true }[] = [], code = m.code, says = (s: string): boolean => new RegExp('[\'"`]' + s.replace(/[^a-z0-9_ -]/gi, '.') + '[\'"`]').test(code);
  for (const c of all) { for (const t of c.being.turns ?? []) if (t.when.is) whens.push({ of: 'turns', is: t.when.is }); for (const a of c.acts) for (const x of [a.when, a.habit?.when]) if (x?.is) whens.push({ of: a.id, is: x.is, act: true }); for (const x of [c.living.roams?.when, c.living.gathers?.when]) if (x?.is) whens.push({ of: 'living', is: x.is }); }
  for (const x of whens) if (!says(x.is)) out.push({ why: x.of + ' waits for the word ' + x.is + ', and the code never puts it into state.is, so it never comes about.', ...(x.act ? { act: x.of } : { is: x.is }) });
  for (const x of m.makes) if (!x.makes && m.quest?.make !== x.id && m.quest?.guard !== x.id && !all.some((c) => c.acts.some((a) => a.does?.some((d) => d.do === 'bring' && d.make === x.id))) && !says(x.id)) out.push({ why: 'Nothing ever brings ' + x.id + ' into the world. Give an act the deed bring for it, or leave it out.', make: x.id });
  for (const c of all) for (const a of c.acts) if (a.on === 'thing' && a.habit && !a.thing) out.push({ why: a.id + ' is done with a thing by habit and does not say which. Name one of makes in thing.', act: a.id });
  for (const l of linesOf({ ...m, forms: [] } as unknown as Record<string, unknown>)) { const why = outOfWorld(l.text); if (why) out.push({ why: l.at + ' speaks of ' + why + '. Say it as a neighbour would, or leave it out: ' + JSON.stringify(l.text.slice(0, 120)), text: l.text }); }
  return out;
}
