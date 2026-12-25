// Puts what God says somebody shall be or have into an invention: asks one short question when it has to, has a program written, tries it on
// a copy of the world and sends it back until it holds. What could not be made is named, and nothing from the stock takes its place.
import { z } from 'zod';
import type { GrantAsked, GrantDesk, GrantDone, GrantDraft, GrantView, GrantWhom } from '../shared/grant.ts';
import type { LocalStatus, Minds } from '../shared/mind.ts';
import type { Id } from '../shared/units.ts';
import type { Program } from './state.ts';
import type { World } from './world.ts';
import { draftedGrant, endGrant, giveOut, granting, grantView, handles, inventionOf, keepGrant, layBy, layDesign, lyingBy, unlay, waiting, type Invention } from './grant.ts';
import { guide } from './guide.ts';
import { outside } from './more-calls.ts';
import { nameIn } from './program-calls.ts';
import { asker, inspected, rehearse } from './wish.ts';
import { AREAS, type Design, type Module } from '../shared/module.ts';
import type { Trial } from './module-trial.ts';
import { MODULES } from './modules-switch.ts';
import { bounded, designed, inRussian, writeModule } from './module-write.ts';
import { newId } from './util.ts';

const AIMS = ['person', 'dead', 'thing', 'place', 'self'] as const, WHOM = ['some', 'household', 'land', 'people', 'office', 'thing', 'enters', 'born', 'none'] as const, WHEN = ['now', 'after', 'age', 'death', 'return'] as const;
const Thought = z.object({ ask: z.string().max(300), name: z.string().max(80), code: z.string().max(20_000), says: z.array(z.string().max(400)).max(8), cannot: z.array(z.string().max(300)).max(8), learns: z.array(z.string().max(300)).max(6), can: z.string().max(300), costs: z.string().max(300), aim: z.enum(AIMS), whom: z.enum(WHOM), whose: z.string().max(120), when: z.enum(WHEN), years: z.number() });
const MENDS = 4, clean = (l: string[], most = 6): string[] => [...new Set(l.map((x) => x.trim()).filter(Boolean))].slice(0, most);
/** One at a time for each who may. It goes on when the page is closed, and what came of it lies here until it is taken up or cleared away. */
interface Desk extends Omit<GrantDesk, 'sinceMs'> { fromWall: number; tookMs?: number; stop: AbortController }
const desks = new Map<Id, Desk>(), LONGEST = 600_000, /** A module is written in many steps, and it lives some days on a copy. */ LONG = 2_400_000;
export const deskOf = (w: World, me: Id): GrantDesk | undefined => { const d = desks.get(me); if (!d) { const x = waiting(w, me); if (x?.design) return { text: x.wish, ...(x.desk!.of ? { of: x.desk!.of } : {}), stage: 'design', attempt: 1, sinceMs: 0, design: x.design }; const draft = lyingBy(w, me); return draft && { text: draft.wish, stage: 'done', attempt: 1, sinceMs: 0, draft }; } const lies = d.stage === 'done' && d.fault ? waiting(w, me) : undefined; if (lies?.design) return { text: lies.wish, ...(lies.desk!.of ? { of: lies.desk!.of } : {}), stage: 'design', attempt: 1, sinceMs: 0, design: lies.design, fault: d.fault! }; const { fromWall, tookMs, stop: _s, ...rest } = d; return { ...rest, sinceMs: tookMs ?? Date.now() - fromWall }; };
/** What the owner sent back of a design: only what they may change, with its own bounds checked once more. */
const Lines = z.strictObject({ name: z.string().trim().min(1).max(60), gist: z.string().max(400), lines: z.array(z.strictObject({ id: z.string().max(20), area: z.enum(AREAS), text: z.string().trim().min(1).max(400), out: z.literal(true).optional(), own: z.literal(true).optional() })).max(60), nearest: z.array(z.strictObject({ what: z.string().max(200), why: z.string().max(300), instead: z.string().max(300).optional(), taken: z.literal(true).optional() })).max(10), harsh: z.number().int().min(0).max(99), bounds: z.enum(['held', 'free']), risk: z.string().max(400), ask: z.string().max(300).optional() });
export type Work = { do: 'think'; text: string; of?: Id; asked?: { ask: string; answer: string } } | { do: 'harsher' | 'write'; design: Design } | { do: 'fuller'; id: Id };
export const isWork = (m: { do: string }): m is Work => ['think', 'harsher', 'write', 'fuller'].includes(m.do);
/** What was written and tried, as an entry for the desk or the shelf. */
export const inventedOf = (w: World, me: Id, text: string, plan_: Design, r: { mod: Module; trial: Trial; changed: string[]; plan?: Design }, tookMs: number, plan = r.plan ?? plan_): Invention => ({ id: newId('gv'), is: 'wish', t: w.now, owner: me, wish: text, name: plan.name, says: [...plan.lines.filter((l) => !l.out).map((l) => l.text), ...plan.nearest.filter((x) => x.taken && x.instead).map((x) => x.instead!)], cannot: [...plan.nearest.filter((x) => !x.taken).map((x) => x.what.replace(/[.!]+$/, '') + '. ' + x.why), ...(r.changed.length ? [(inRussian(text) ? 'Подправлено, чтобы мир это выдержал: ' : 'Put otherwise so that the world can bear it: ') + r.changed.slice(0, 8).join('; ') + '.'] : [])], code: r.mod.code, trial: [], learns: clean([...r.mod.acts.map((a) => 'You can ' + a.can.replace(/\.$/, '') + '.')], 5), rules: [], worn: {}, ever: 0, spread: 0, mod: r.mod, design: plan, tried: { days: r.trial.days, done: r.trial.done, turned: r.trial.turned, died: r.trial.died }, tookMs });
/** Told when somebody begins something at their desk. Work that goes on beside it gives way. */
export const deskHears = new Set<(me: Id) => void>();
export const atWork = (me: Id): boolean => { const d = desks.get(me); return !!d && d.stage !== 'done'; };
/** The way of a module: a design, the owner's word on it, and only then the writing. */
function workModule(w: World, me: Id, m: Work, local: LocalStatus, cloud?: Minds['read']): GrantDesk | { fault: string } {
  const lies = waiting(w, me), old = m.do === 'fuller' ? inventionOf(w, m.id) : inventionOf(w, m.do === 'think' ? m.of : lies?.desk?.of); if (m.do === 'fuller' && old?.owner !== me) return { fault: 'It is not on the shelf any more.' }; if ((m.do === 'harsher' || m.do === 'write') && !lies) return { fault: 'There is no design to go on with.' };
  const text = m.do === 'think' ? m.text : m.do === 'fuller' ? old!.wish : lies!.wish, model = local.state === 'ready' ? local.models.find((x) => local.enabled.includes(x.model))?.model : undefined; if (!model && !cloud) return { fault: 'No local model is ready to read the wish. ' + local.detail };
  const d: Desk = { text, ...(old ? { of: old.id } : {}), stage: m.do === 'write' ? 'writing' : 'designing', attempt: 1, fromWall: Date.now(), stop: new AbortController() }, signal = AbortSignal.any([d.stop.signal, AbortSignal.timeout(LONG)]), ask = asker(model, signal, cloud); desks.set(me, d);
  const job = async (): Promise<void> => {
    if (m.do !== 'write') {
      const said = await designed(ask, text, { ...(m.do === 'think' && m.asked ? { asked: m.asked } : {}), ...(m.do === 'harsher' ? { was: m.design } : {}), ...(old ? { old: old.mod ? JSON.stringify({ ...old.mod, forms: [] }) : old.code } : {}) });
      if (d.stop.signal.aborted) return; if ('unavailable' in said) { if (m.do === 'harsher') layDesign(w, me, { text, design: m.design, ...(old ? { of: old.id } : {}) }); d.fault = said.unavailable; return; }
      if ('small' in said) { d.stage = 'writing'; const r = await think(w, me, text, local, signal, cloud, old?.id, m.do === 'think' ? m.asked : undefined, d); if ('ask' in r) d.asked = r; else if ('unavailable' in r) d.fault = r.unavailable; else { d.draft = r; if (desks.get(me) === d) layBy(w, me, r.id); } return; }
      if (said.ask) { d.asked = { ask: said.ask }; return; } layDesign(w, me, { text, design: said, ...(old ? { of: old.id } : {}) }); desks.delete(me); return;
    }
    const plan = m.design, r = await writeModule(w, ask, plan, text, signal, (s) => { d.stage = s.stage; d.attempt = s.n; d.parts = s.of; if (s.part) d.part = s.part; else delete d.part; });
    if (d.stop.signal.aborted) return; if ('unavailable' in r) { d.fault = r.unavailable; w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'No module came of a design: ' + r.unavailable.slice(0, 240) }); return; }
    const v = inventedOf(w, me, text, plan, r, Date.now() - d.fromWall);
    d.draft = draftedGrant(v, old?.id); layDesign(w, me); layBy(w, me, v.id);
  };
  // A design that waits stays where it is until the writing has come to an end, so that nothing is lost when the mind falls silent.
  void job().catch(() => { d.fault = signal.aborted ? 'Writing the program took too long.' : 'The mind that writes programs does not answer.'; }).finally(() => { d.stage = 'done'; d.tookMs = Date.now() - d.fromWall; });
  return deskOf(w, me)!;
}
export function beginGrant(w: World, me: Id, work: Work, local: LocalStatus, cloud?: Minds['read']): GrantDesk | { fault: string } {
  for (const f of deskHears) f(me); const busy = desks.get(me); if (busy && busy.stage !== 'done') return { fault: 'Something is being thought up already.' }; if (MODULES.on && granting()) return workModule(w, me, work, local, cloud); if (work.do !== 'think') return { fault: 'This world was founded without it.' }; const m = work;
  const had = desks.get(me); if (had && had.stage !== 'done') return { fault: 'Something is being thought up already.' }; const d: Desk = { text: m.text, ...(m.of ? { of: m.of } : {}), stage: 'writing', attempt: 1, fromWall: Date.now(), stop: new AbortController() }; desks.set(me, d);
  void think(w, me, m.text, local, AbortSignal.any([d.stop.signal, AbortSignal.timeout(LONGEST)]), cloud, m.of, m.asked, d).then((r) => { if ('ask' in r) d.asked = r; else if ('unavailable' in r) d.fault = r.unavailable; else { d.draft = r; if (desks.get(me) === d) layBy(w, me, r.id); } }, (e: unknown) => { d.fault = 'The mind that writes programs does not answer.'; w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'Thinking up a gift broke off: ' + (e instanceof Error ? e.message : 'unknown').slice(0, 200) }); }).finally(() => { d.stage = 'done'; d.tookMs = Date.now() - d.fromWall; });
  return deskOf(w, me)!;
}
export function clearDesk(w: World, me: Id): void { desks.get(me)?.stop.abort(); desks.delete(me); layBy(w, me); layDesign(w, me); }

/** Two spellings of a name, whatever case it stands in. */
const LATIN: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const bare = (s: string): string => [...s.toLowerCase()].map((c) => LATIN[c] ?? c).join('').replace(/[^a-z]+/g, ' ').replace(/([a-z])\1/g, '$1').trim();
/** Close enough for a name in the wish: the beginnings agree, for Russian changes the ends. */
const alike = (a: string, b: string): boolean => { const x = bare(a), y = bare(b), n = Math.max(3, Math.min(x.length, y.length) - 2); return !!x && !!y && Math.abs(x.length - y.length) < 4 && x.slice(0, n) === y.slice(0, n); };
/** Whom the wish itself names, where that can be found out for certain. */
function meantBy(w: World, a: z.infer<typeof Thought>): GrantDraft['meant'] {
  if (a.whom === 'none') return undefined; const said = a.whose.trim(), when = a.when === 'after' ? { at: 'after' as const, ms: Math.max(0, a.years) * w.year } : a.when === 'age' ? { at: 'age' as const, years: a.years } : { at: a.when }, base = { kind: a.whom as GrantWhom['kind'], words: said, ...(a.when === 'now' ? {} : { when }) }; if (!said) return base;
  const people = (): Id[] => { const l = w.humans().filter((p) => alike(p.name, said) || alike(nameIn(w, p, true), said) || alike(nameIn(w, p, true).split(' ')[0]!, said)); return l.length <= 6 ? l.map((p) => p.id) : []; }, lands = (): Id[] => w.store.meta.sites.filter((s) => alike(s.label, said)).map((s) => s.id), houses = (): Id[] => [...w.store.t.structure.values()].filter((s) => alike(s.name, said)).map((s) => s.id).slice(0, 3), things = (): Id[] => [...w.store.t.thing.values()].filter((t) => !t.gone && alike(t.name.replace(/^(?:a|an|the) /i, ''), said)).map((t) => t.id).slice(0, 3);
  const ids = a.whom === 'some' || a.whom === 'household' ? people() : a.whom === 'land' || a.whom === 'born' ? lands() : a.whom === 'enters' ? [...houses(), ...lands()] : a.whom === 'thing' ? things() : []; return ids.length ? { ...base, ids } : base;
}
/** What is wrong with the answer itself, before anything runs. */
function amiss(a: z.infer<typeof Thought>, code: string): string[] {
  const out: string[] = [], texts = [...a.learns, a.can, a.costs], has = handles({ code }, 'use'); if (texts.some(outside)) out.push('learns, can or costs speak of a world outside. People here know nothing of programs, games, servers, players or an engine.'); if (texts.some((s) => /\p{Script=Cyrillic}/u.test(s))) out.push('learns, can and costs have to be in English. Names stay as they are.');
  if (a.learns.some((s) => !/^(?:You|Your|When|Whenever|At|By|In|Whoever|Nothing|Everything|If|Something|It)\b/.test(s.trim()))) out.push('learns is written to the bearer: begin each sentence with You or Your.'); if (a.can.trim() && !has) out.push('can says what the bearer does when they decide to, but there is no function use.'); if (has && !a.can.trim()) out.push('There is a function use, but can does not say what the bearer can do with it.'); return out;
}
type Read = Minds['read'];
export async function think(w: World, owner: Id, text: string, local: LocalStatus, signal: AbortSignal, cloud?: Read, of?: Id, asked?: { ask: string; answer: string }, at: { stage: GrantDesk['stage']; attempt: number } = { stage: 'writing', attempt: 1 }): Promise<GrantDraft | GrantAsked | { unavailable: string }> {
  const from = Date.now();
  if (!granting()) return { unavailable: 'Nothing of that kind happens in this world.' }; const model = local.state === 'ready' ? local.models.find((m) => local.enabled.includes(m.model))?.model : undefined; if (!model && !cloud) return { unavailable: 'No local model is ready to read the wish. ' + local.detail };
  const old = inventionOf(w, of), said = text.trim().replace(/\s+/g, ' '), wish = asked?.answer.trim() ? said + ' (' + asked.answer.trim() + ')' : said, ask = asker(model, signal, cloud), begin = 'Wish: ' + JSON.stringify(said) + (asked ? '\nYou asked: ' + JSON.stringify(asked.ask) + '\n' + (asked.answer.trim() ? 'The answer: ' + JSON.stringify(asked.answer.trim()) : 'That was left open. Choose something mild yourself and say so in says.') + '\nAsk nothing more.' : '') + (old && old.owner === owner ? '\nThis is the changed wish. Before it was ' + JSON.stringify(old.wish) + ' and the program was:\n' + old.code : '');
  const none = (why: string, unavailable: string): { unavailable: string } => { w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'Nothing came of what God thought up: ' + why.replace(/\s+/g, ' ').slice(0, 240) }); return { unavailable }; };
  let user = begin, faults: string[] = [], idle = 0;
  try {
    for (let i = 0; i <= MENDS; i++) {
      at.stage = i ? 'mending' : 'writing'; at.attempt = i + 1; const reply = await ask(guide(true), user, Thought, true); if (reply === null) return { unavailable: 'The mind that writes programs did not answer. Try again a little later.' };
      let a: z.infer<typeof Thought>; try { a = Thought.parse(JSON.parse(reply)); } catch { faults = ['The answer was not the JSON that was asked for.']; user = begin + '\nYour last answer could not be read as the JSON that was asked for. Answer again, shorter.'; continue; }
      const code = a.code.trim(), cannot = clean(a.cannot); if (!code) { if (a.ask.trim() && !asked) return { ask: a.ask.trim() }; if (cannot.length) return none(cannot.join(' '), 'None of this can be done here: ' + cannot.join(' ')); faults = ['There was no program.']; user = begin + '\nYou answered without code. Write the program.'; continue; }
      const can = a.can.trim().replace(/^(?:you can|can)\s+/i, '').replace(/\.$/, ''), v: Invention = { id: newId('gv'), is: 'wish', t: w.now, owner, wish, name: a.name.trim().slice(0, 60) || wish.slice(0, 60), says: clean(a.says), cannot, code, trial: [], learns: clean(a.learns, 4), ...(a.costs.trim() ? { costs: a.costs.trim() } : {}), ...(can ? { can, aim: a.aim } : {}), rules: [], worn: {}, ever: 0, spread: 0 };
      const program: Program = { id: newId('pg'), name: v.name, wish, owner, code, says: v.says, cannot, madeT: w.now, uses: 0, hooks: [], faults: [] }, read = inspected(program, true); faults = 'fault' in read ? [read.fault] : amiss(a, code);
      if (!faults.length) { at.stage = 'trying'; const seen = await rehearse(w, program, signal, { laid: { ...(can ? { can, aim: a.aim } : {}) } }); faults = seen.faults; if (seen.broken) return none(faults[0] ?? 'the trial broke off', 'The program was written, but it could not be tried out just now. Try again a little later.'); if (seen.idle && ++idle > 1) faults = []; v.trial = seen.trial; if (seen.log.length && faults.length) faults = [...faults, 'log: ' + seen.log.join(' | ')]; }
      if (!faults.length) v.tookMs = Date.now() - from;
      if (!faults.length) return draftedGrant(v, old?.owner === owner ? old.id : undefined, meantBy(w, a));
      user = begin + '\nYou wrote this program:\n' + code + '\nIt was tried on a copy of the world and failed:\n' + faults.slice(0, 6).join('\n') + '\nMend it and answer with the whole JSON again.';
    }
    // A call that does not exist says best what this world cannot do.
    const lacking = /'(\w+)' is not defined/.exec(faults[0] ?? '')?.[1];
    return none(faults[0] ?? 'unknown', lacking ? 'Nothing in this world can do what this asks for: ' + lacking + '. Nothing was given. Put it in other words, or ask for less at once.' : 'A program was written for this several times and failed each time when it was tried out. Put it in other words, or ask for less at once. The last fault: ' + (faults[0] ?? 'unknown'));
  } catch (e) { return { unavailable: signal.aborted ? 'Writing the program took too long.' : e instanceof SyntaxError || e instanceof z.ZodError ? 'The answer could not be used. Put it in other words.' : 'The mind that writes programs does not answer.' }; }
}

// ------------------------------------------------------------ what the page sends
const id = z.string().min(1).max(120), Whom = z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('some'), ids: z.array(id).min(1).max(200) }), z.strictObject({ kind: z.literal('household'), id }), z.strictObject({ kind: z.literal('land'), id }), z.strictObject({ kind: z.literal('people'), id }), z.strictObject({ kind: z.literal('office'), id }), z.strictObject({ kind: z.literal('thing'), id }), z.strictObject({ kind: z.literal('enters'), id }), z.strictObject({ kind: z.literal('born'), id: id.optional() })]);
const When = z.discriminatedUnion('at', [z.strictObject({ at: z.literal('now') }), z.strictObject({ at: z.literal('after'), ms: z.number().min(0).max(1e13) }), z.strictObject({ at: z.literal('age'), years: z.number().min(0).max(300) }), z.strictObject({ at: z.literal('death') }), z.strictObject({ at: z.literal('return') })]);
const Order = z.strictObject({ whom: Whom, when: When, how: z.enum(['open', 'dream', 'silent', 'priest', 'effects']), tells: z.enum(['all', 'gift', 'words', 'nothing']), words: z.string().trim().max(600).optional() });
export const GrantBody = z.discriminatedUnion('do', [z.strictObject({ do: z.literal('think'), text: z.string().trim().min(2).max(1000), of: id.optional(), asked: z.strictObject({ ask: z.string().max(400), answer: z.string().max(400) }).optional() }), z.strictObject({ do: z.literal('keep'), draft: id }), z.strictObject({ do: z.literal('give'), id, order: Order }), z.strictObject({ do: z.literal('clear') }), z.strictObject({ do: z.literal('name'), id, name: z.string().trim().min(1).max(60) }), z.strictObject({ do: z.literal('take'), id, person: id }), z.strictObject({ do: z.literal('drop'), id, rule: id }), z.strictObject({ do: z.literal('end'), id }), z.strictObject({ do: z.literal('forget'), id }), z.strictObject({ do: z.enum(['design', 'harsher', 'write']), design: Lines }), z.strictObject({ do: z.literal('fuller'), id }), z.strictObject({ do: z.literal('bounds'), id, bounds: z.enum(['held', 'free']) })]);
/** Everything but the thinking up, which takes its time. */
export function grantAct(w: World, me: Id, a: Exclude<z.infer<typeof GrantBody>, { do: 'think' | 'harsher' | 'write' | 'fuller' }> | { do: 'design' | 'harsher' | 'write'; design: Design }): GrantDone | { fault: string } {
  if (!granting()) return { fault: 'Nothing of that kind happens in this world.' };
  if (a.do === 'clear') { clearDesk(w, me); return { id: '' }; }
  if (a.do === 'keep') { const v = keepGrant(w, me, a.draft); if (v) clearDesk(w, me); return v ? { id: v.id } : { fault: 'That is no longer on the desk. Think it up again.' }; }
  if ('design' in a) { const x = waiting(w, me); if (!x) return { fault: 'There is no design to go on with.' }; x.design = bounded(a.design, x.wish, inRussian(x.wish)); w.store.touch('strange', x.id); w.store.commit(); return { id: x.id }; }
  const v = a.do === 'give' ? keepGrant(w, me, a.id) : inventionOf(w, a.id); if (!v || v.owner !== me) return { fault: 'That is not on your shelf.' };
  switch (a.do) {
    case 'give': { if (desks.get(me)?.draft?.id === a.id || !desks.has(me)) clearDesk(w, me); const r = giveOut(w, v, a.order as Parameters<typeof giveOut>[2]); return typeof r === 'string' ? { fault: r } : { id: v.id, n: r.n, waiting: r.waiting, faults: r.faults.slice(0, 12) }; }
    case 'name': v.name = a.name; for (const x of Object.values(v.worn)) { const g = x.prog ? w.store.t.program.get(x.prog) : undefined; if (g) { g.name = a.name; w.store.touch('program', g.id); } } w.store.touch('strange', v.id); break;
    case 'take': if (!unlay(w, v, a.person)) return { fault: 'They do not have it.' }; break; case 'drop': v.rules = v.rules.filter((r) => r.id !== a.rule); w.store.touch('strange', v.id); break; case 'end': return { id: v.id, n: endGrant(w, v) };
    // Held or free may be changed at any time. What it has already done stays.
    case 'bounds': if (!v.mod) return { fault: 'It is not a module.' }; v.mod = { ...v.mod, bounds: a.bounds }; if (v.design) v.design = { ...v.design, bounds: a.bounds }; w.store.touch('strange', v.id); break;
    case 'forget': if (Object.keys(v.worn).length || v.rules.length) return { fault: 'Somebody still has it. End it for all first.' }; w.store.drop('strange', v.id); break;
  }
  w.store.commit(); return { id: v.id };
}
export const viewGrant = (w: World, me: Id): GrantView => grantView(w, me, deskOf(w, me));
