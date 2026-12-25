// Whoever carries a module: what they are with all their modules together, what they need, what wounds them, how they die and get up again,
// what others see and what they feel. What they do is in module-acts.ts. Nothing here writes a thought: hunger pulls, the person decides.
// The bound that stays closed whatever is asked for: nobody under thirteen, nobody with child and no visitor without their own yes, see spared().
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Being, Harm, Hunger, Kind, Lore, Module, When } from '../shared/module.ts';
import { wordsOf, type FormLook, type Semblance } from '../shared/semblance.ts';
import type { Invention } from './grant.ts';
import type { Charm, EventRecord, Person } from './state.ts';
import type { World } from './world.ts';
import { die, wake } from './life.ts';
import { MODS, MODULES, hollow, type Kin } from './modules-switch.ts';
import { BODY } from './strange-switch.ts';
import './natures.ts';
import { SHAPES } from './laid.ts';
import { cap } from './verbs.ts';
import { clamp, dist2, list } from './util.ts';

// ------------------------------------------------------------ who carries what
export type Moduled = Invention & { mod: Module };
export const inventionWith = (w: World, id: Id | undefined): Moduled | undefined => { const x = id ? w.store.t.strange.get(id) : undefined; return x?.is === 'wish' && x.mod ? (x as Moduled) : undefined; };
export const withModules = (w: World): Moduled[] => [...w.store.t.strange.values()].filter((x): x is Moduled => x.is === 'wish' && !!x.mod && !x.desk);
/** The module itself, seen as one of its kinds. */
/** The first form is how somebody looks who has it. The body of an animal that a turn, an act, a beast or a kind names belongs to those and not to them. */
const usual = (m: Module): string | undefined => { const f = m.forms[0]; if (!f?.semblance?.form) return f?.id; const named = new Set([...(m.being.turns ?? []).map((t) => t.form), ...(m.kinds ?? []).flatMap((k) => [k.form, ...(k.acts ?? []).flatMap((a) => (a.does ?? []).map((d) => ('form' in d ? d.form : undefined)))]), ...(m.makes ?? []).map((x) => x.form), ...m.acts.flatMap((a) => (a.does ?? []).map((d) => ('form' in d ? d.form : undefined)))]); return named.has(f.id) ? m.forms.find((x) => !x.semblance?.form && x.id === 'usual')?.id : f.id; };
const itself = (m: Module, name: string): Kind => ({ id: '', name: { en: name, ru: name }, being: m.being, acts: m.acts, living: m.living, signs: m.signs, ...(usual(m) ? { form: usual(m)! } : {}), ...(m.longing ? { learns: m.longing } : {}) });
export const kindOf = (v: Moduled, kind: string | undefined): Kind | undefined => (kind ? v.mod.kinds?.find((x) => x.id === kind) : itself(v.mod, v.name));
export interface Part { k: Kin; c: Kind; m: Module; v: Moduled }
/** Everything somebody is, put together. */
export interface All { being: Being; parts: Part[] }
const whole = new WeakMap<Person, { mods: Kin[]; n: number; all: All }>();
export function allOf(w: World, p: Person): All | undefined {
  if (!MODULES.on || !p.mods?.length) return undefined; const n = p.mods.reduce((a, k) => a + Number((k.wholeT ?? 0) <= w.now), 0), had = whole.get(p); if (had && had.mods === p.mods && had.n === n && had.all.parts.every((x) => x.v.mod === x.m && w.store.t.strange.has(x.v.id))) return had.all;
  const parts = p.mods.flatMap((k): Part[] => { const v = (k.wholeT ?? 0) <= w.now ? inventionWith(w, k.id) : undefined, c = v && kindOf(v, k.kind); return v && c ? [{ k, c, m: v.mod, v }] : []; }); if (!parts.length) return undefined;
  const all = { parts, being: parts.map((x) => fading(x)).reduce(joined) }; whole.set(p, { mods: p.mods, n, all }); return all;
}
/** Where it is held back, every hand it goes through takes a little of it. */
const fading = (x: Part): Being => { const f = x.m.bounds === 'held' ? 0.93 ** x.k.gen : 1, b = x.c.being; return f === 1 ? b : { ...b, ...(b.strength ? { strength: 1 + (b.strength - 1) * f } : {}), ...(b.speed ? { speed: 1 + (b.speed - 1) * f } : {}) }; };
/** Two beings in one body. Strengths add up, needs and wounds are borne side by side. */
function joined(a: Being, b: Being): Being {
  const worst = [...(a.wounds ?? [])]; for (const x of b.wounds ?? []) { const i = worst.findIndex((y) => y.by === x.by); if (i < 0) worst.push(x); else if (x.much > worst[i]!.much) worst[i] = x; }
  const shrugs = { ...a.shrugs }; for (const [k, v] of Object.entries(b.shrugs ?? {}) as [Harm, number][]) shrugs[k] = Math.max(shrugs[k] ?? 0, v); const bread = [a.bread, b.bread], sleeps = [a.sleeps, b.sleeps], bed = a.bed ?? b.bed;
  return { ageless: !!a.ageless || !!b.ageless, ...(a.deathless || b.deathless ? { deathless: { but: [...(a.deathless?.but ?? []), ...(b.deathless?.but ?? [])], riseHours: Math.min(a.deathless?.riseHours ?? 1e9, b.deathless?.riseHours ?? 1e9) } } : {}),
    strength: clamp((a.strength ?? 1) * (b.strength ?? 1), 0.2, 12), speed: clamp((a.speed ?? 1) * (b.speed ?? 1), 0.2, 5), size: clamp((a.size ?? 1) * (b.size ?? 1), 0.25, 6), dark: !!a.dark || !!b.dark, scents: Math.max(a.scents ?? 0, b.scents ?? 0), fly: !!a.fly || !!b.fly, onWater: !!a.onWater || !!b.onWater, tireless: !!a.tireless || !!b.tireless, warm: Math.max(a.warm ?? 0, b.warm ?? 0), heals: (a.heals ?? 0) + (b.heals ?? 0),
    shrugs, wounds: worst, bread: bread.includes('sick') ? 'sick' : bread.includes('nothing') ? 'nothing' : 'food', drink: [a.drink, b.drink].includes('nothing') ? 'nothing' : 'food', sleeps: sleeps.includes('never') ? 'never' : sleeps.includes('day') ? 'day' : 'night', ...(bed ? { bed } : {}), bars: [...(a.bars ?? []), ...(b.bars ?? [])] };
}
/** Whom nothing of this kind is ever done to. Returns why. The one gate for every module, whoever wrote it and whatever it asks for. */
export function spared(w: World, q: Person): string | undefined {
  if (!q.being && !q.visitor && w.age(q) < 13) return 'That is a child. It does not happen.'; for (const b of w.store.t.birth.values()) if (b.bearer === q.id) return 'They are with child. It does not happen.'; return undefined;
}
export const carrying = (p: Person, id: Id, kind?: string): Kin | undefined => p.mods?.find((k) => k.id === id && (kind === undefined || (k.kind ?? '') === kind));
export const followsBy = (w: World, k: Kin): Kind['follows'] => { const v = inventionWith(w, k.id); return v && kindOf(v, k.kind)?.follows; };
export const followers = (w: World, p: Person): Person[] => w.humans().filter((q) => q.id !== p.id && q.mods?.some((k) => k.from === p.id && followsBy(w, k)));
const kept = (w: World, v: Invention): void => { w.store.touch('strange', v.id); };
export const count = (w: World, v: Invention, what: string, n = 1): void => { v.done = { ...v.done, [what]: (v.done?.[what] ?? 0) + n }; kept(w, v); };

/** It takes hold of somebody. Returns why not. */
export function become(w: World, v: Moduled, q: Person, o: { kind?: string | undefined; way: Kin['way']; from?: Person | undefined; hours?: number | undefined }): string | undefined {
  if (!MODULES.on) return 'Nothing of that kind happens in this world.'; const c = kindOf(v, o.kind); if (!c) return 'There is no such kind.'; if (!q.alive || q.being) return 'There is nobody there who could change.';
  const no = spared(w, q); if (no) return no; if (q.visitor && o.way !== 'given') return 'A visitor is only changed by their own yes.'; if (carrying(q, v.id, o.kind ?? '')) return 'They are that already.';
  if (o.way === 'act' && v.mod.bounds === 'held') { const folk = w.humans().filter((x) => x.island === q.island), have = folk.filter((x) => x.mods?.some((k) => k.id === v.id && k.way === 'act')).length; if (have >= Math.max(1, Math.floor(folk.length / 3))) return 'It does not take hold in any more people here.'; }
  const lord = o.from?.mods?.find((k) => k.id === v.id), k: Kin = { id: v.id, ...(o.kind ? { kind: o.kind } : {}), t: w.now, way: o.way, gen: o.way === 'given' ? 0 : (lord?.gen ?? 0) + 1, fed: {}, used: {}, n: {}, ...(o.from ? { from: o.from.id } : {}), ...(o.hours ? { wholeT: w.now + o.hours * HOUR } : {}), ...(c.follows === 'wholly' ? { hollow: true as const } : {}) };
  for (const h of c.being.hungers ?? []) k.fed[h.id] = Math.max(w.now, k.wholeT ?? 0); q.mods = [...(q.mods ?? []), k]; if (o.way !== 'given' && o.way !== 'holds') { v.turned = (v.turned ?? 0) + 1; kept(w, v); } w.touch(q);
  if (o.hours) { w.tell(q, 'Something in your body is not as it was. You cannot say what.'); w.remember(q, 'Something in my body is not as it was, and I cannot say what.', { salience: 0.8, cues: ['body'] }); } else settled(w, q, k, c); return undefined;
}
/** The moment from which on they are it. */
function settled(w: World, p: Person, k: Kin, c: Kind): void {
  delete k.wholeT; turnOver(w, p); BODY.renew?.(w, p); if (c.learns) { w.tell(p, c.learns); w.remember(p, inMind(c.learns), { salience: 1, cues: ['body'] }); } if (k.kind || k.way !== 'given') w.store.emit({ kind: 'module.came', filter: 'health', text: p.name + ' became ' + c.name.en, people: [p.id, ...(k.from ? [k.from] : [])], pos: w.at(p) }); w.interrupt(p, 'always'); w.touch(p);
}
/** It goes from somebody again, wholly. */
export function shed(w: World, p: Person, id: Id, kind?: string): boolean {
  const gone = p.mods?.filter((k) => k.id === id && (kind === undefined || (k.kind ?? '') === kind)); if (!gone?.length) return false; const left = p.mods!.filter((k) => !gone.includes(k)); if (left.length) p.mods = left; else delete p.mods;
  reshape(w, p); if (p.alive) { BODY.renew?.(w, p); if (gone.some((k) => k.riseT !== undefined)) p.body.vitality = Math.max(p.body.vitality, 25); if (gone.some((k) => k.hollow)) { die(w, p, 'what had raised them left them'); return true; } w.tell(p, 'Your body is what it was before.'); w.remember(p, 'My body is what it was before.', { salience: 0.95, cues: ['body'] }); w.interrupt(p, 'always'); } w.touch(p); return true;
}

// ------------------------------------------------------------ how it stands with them just now
/** 0 fed, from 1 it asks, from 2 it torments, 3 and more a frenzy. */
export const level = (w: World, k: Kin, h: Hunger): number => (k.rests?.[h.id] ? 0 : clamp((h.from ?? 0) + (w.now - (k.fed[h.id] ?? k.t)) / (Math.max(h.when ? 0.02 : 0.05, h.days) * DAY), 0, 4));
export const hungerOf = (w: World, x: Part, id: string): number => { const h = x.c.being.hungers?.find((y) => y.id === id); return h ? level(w, x.k, h) : 0; };
export const alone = (w: World, p: Person, r = 20): boolean => { const at = w.at(p); return !w.humans().some((q) => q.id !== p.id && !q.asleep && dist2(w.at(q), at) < r && !hollow(q) && w.age(q) > 5); };
export const dark = (w: World): boolean => w.weather.daylight(w.now) < 0.2;
const MOON = 8;
export function holds(w: World, p: Person, x: Part, n: When | undefined): boolean {
  if (!n) return true; const at = w.at(p); if (n.night !== undefined && n.night !== dark(w)) return false; if (n.indoors !== undefined && n.indoors !== (!!p.inside || w.space.sheltered(at[0], at[2]))) return false; if (n.asleep !== undefined && n.asleep !== p.asleep) return false;
  if (n.need !== undefined) { const v = hungerOf(w, x, n.need); if (v < (n.least ?? 0) || v > (n.most ?? 9)) return false; } if (n.moon) { const d = Math.floor(w.now / DAY) % MOON; if (n.moon === 'full' ? d !== MOON / 2 : d !== 0) return false; }
  if (n.hurt !== undefined && n.hurt !== p.body.vitality < 60) return false; if (n.alone !== undefined && n.alone !== alone(w, p)) return false; if (n.is !== undefined) { const g = x.v.worn[p.id]?.prog, s = g ? w.store.t.program.get(g)?.state : undefined; if (!s?.includes('"is":' + JSON.stringify(n.is))) return false; } return true;
}
/** Which of its looks a part shows now. */
export function formOf(w: World, p: Person, x: Part): string | undefined { if (x.k.form && x.k.form.untilT > w.now) return x.k.form.id; return x.c.being.turns?.find((t) => t.form && holds(w, p, x, t.when))?.form ?? x.c.form; }
/** What an onlooker sees of somebody: the semblances, later ones over earlier ones. */
export const formsOn = (w: World, p: Person): { part: Part; id: string }[] => (allOf(w, p)?.parts ?? []).flatMap((x) => { const id = formOf(w, p, x); return id ? [{ part: x, id }] : []; });
const turned = new WeakMap<Person, string>();
/** Night falls, the moon is full, hunger has gone far: the numbers of the body are others then. */
export function turnOver(w: World, p: Person): void {
  const a = allOf(w, p); if (!a) { if (p.guise?.as) reshape(w, p); return; } /* Its hour is over. */ for (const x of a.parts) if (x.c.ends && p.alive && holds(w, p, x, x.c.ends)) { count(w, x.v, 'lay down again'); shed(w, p, x.k.id, x.k.kind ?? ''); return; } reshape(w, p); if (!p.alive) return;
  for (const x of a.parts) for (const h of x.c.being.hungers ?? []) if (h.when) {
    const k = x.k, on = holds(w, p, x, h.when), rests = !!k.rests?.[h.id]; if (on && (rests || k.fed[h.id] === undefined || k.began?.[h.id] === undefined)) { if (k.rests) delete k.rests[h.id]; k.fed[h.id] = (k.began ??= {})[h.id] = w.now; delete k.told?.[h.id]; w.touch(p); }
    // A whole stretch has gone by, and it was never stilled. One of which only the end was left does not count.
    else if (!on && !rests) { const from = k.began?.[h.id]; if (h.missed && from !== undefined && k.fed[h.id]! <= from && w.now - from > 4 * HOUR && !k.missed?.[h.id]) { (k.missed ??= {})[h.id] = true; count(w, x.v, 'nights unfed'); } (k.rests ??= {})[h.id] = true; w.touch(p); }
  }
  const s = a.parts.map((x) => (x.c.being.turns ?? []).findIndex((t) => holds(w, p, x, t.when)) + ':' + (formOf(w, p, x) ?? '')).join(' '); if (turned.get(p) === s) return; const first = !turned.has(p); turned.set(p, s); if (first || a.parts.some((x) => x.c.being.turns?.length)) BODY.renew?.(w, p); w.touch(p); }

// ------------------------------------------------------------ a whole other body
/** What people call such a body, how it sounds, and how tall they know it. */
const BODIES: Record<FormLook['kind'], [name: string, cries: string, tall: number]> = { wolf: ['wolf', 'growls and whines', 0.8], cat: ['cat', 'yowls', 0.7], bear: ['bear', 'growls', 1.4], horse: ['horse', 'neighs', 1.7], stag: ['stag', 'bellows', 1.6], rat: ['rat', 'squeaks', 0.3], dragon: ['dragon', 'roars', 2.6], bat: ['bat', 'squeaks', 0.5], bird: ['bird', 'calls', 0.7], serpent: ['serpent', 'hisses', 0.9], spider: ['spider', 'clicks its jaws', 0.7], beetle: ['beetle', 'clicks its jaws', 0.6], swarm: ['swarm', 'hums', 1.6], smoke: ['cloud of smoke', 'hisses', 1.7] };
export function bodyName(s: Semblance): string { const f = s.form!, [name, , tall] = BODIES[f.kind], colour = wordsOf(s).map((x) => /^an? (\w+) (?:coat|hide|scales|shell)$/.exec(x.en)?.[1] ?? /^(\w+) scales$/.exec(x.en)?.[1]).find((x) => x), l = [...(f.tall > tall * 1.35 ? ['huge'] : []), ...(colour && !['smoke', 'swarm'].includes(f.kind) ? [colour] : []), name].join(' '); return (/^[aeiou]/.test(l) ? 'an ' : 'a ') + l; }
/** The body they have now by one of their modules. The last one counts. */
function bodyOn(w: World, p: Person): { x: Part; id: string; s: Semblance; turned: boolean } | undefined { return formsOn(w, p).flatMap(({ part: x, id }) => { const s = x.m.forms.find((f) => f.id === id)?.semblance; return s?.form ? [{ x, id, s, turned: !x.k.form && id !== x.c.form }] : []; }).at(-1); }
/** The occasion on which a body has changed, for the rules of its module. Filled in by grant.ts. */
export const TURNED: { tell?: (w: World, v: Moduled, p: Person, form: string, beast: boolean) => void } = {};
/** Brings the body into line with the form that holds just now, whatever else was given to them before: at dusk, at once when it is given by night, in sleep, at a table, in the middle of a word. Also the dead lie in their other body until its hour is over. */
export function reshape(w: World, p: Person): void {
  const b = bodyOn(w, p), g = p.guise, had = g?.as ? inventionWith(w, g.by) : undefined; if (b ? g?.by === b.x.v.id && g.as === b.id : !g?.as) return;
  if (!b || g?.as && p.alive) { const k = p.mods?.find((x) => x.id === g!.by); if (k) k.saw = [...new Set([...(k.saw ?? []), ...g!.saw])].slice(-200); SHAPES.unwear?.(w, p); if (had && p.alive) TURNED.tell?.(w, had, p, formOf(w, p, allOf(w, p)?.parts.find((x) => x.v.id === had.id) ?? ({ k: {}, c: { being: {} } } as Part)) ?? '', false); if (!b) { paid(w, p); return; } }
  if (!p.alive) return; const [, cries] = BODIES[b.s.form!.kind], keeps = b.x.c.being.keeps; if (SHAPES.wear?.(w, p, { as: b.id, name: bodyName(b.s), cries, tall: b.s.form!.tall, ...(keeps?.length ? { keeps } : {}), saw: b.x.k.saw ?? [], sheds: b.turned && b.s.form!.kind !== 'smoke' && b.s.form!.kind !== 'swarm' }, b.x.v.id)) return; paid(w, p); TURNED.tell?.(w, b.x.v, p, b.id, true);
}
/** What each change of body takes from whoever once went without. */
function paid(w: World, p: Person): void {
  for (const x of allOf(w, p)?.parts ?? []) for (const h of x.c.being.hungers ?? []) { if (!h.missed || !x.k.missed?.[h.id] || !p.alive) continue; p.lifespan -= h.missed.years; for (const t of [...w.store.t.timer.values()]) if (t.kind === 'old_age' && t.data.person === p.id) w.store.cancel(t.id); w.store.at(Math.max(w.now + MINUTE, w.ripeAt(p, p.lifespan)), 'old_age', { person: p.id }, 2); count(w, x.v, 'years lost', h.missed.years); w.tell(p, h.missed.feels); w.remember(p, inMind(h.missed.feels), { salience: 0.9, cues: ['body'] }); w.touch(p); }
}
/** Every few seconds, at every pace: whoever dusk or dawn, the moon or a wound changes, and the dead who had another body. */
export function watchBodies(w: World): void {
  if (!MODULES.on) return; for (const p of [...w.humans(), ...w.guests()]) { if (p.mods) turnOver(w, p); else if (p.guise?.as) reshape(w, p); if (p.bare && !p.guise) dressed(w, p); }
  for (const id of fallen) { const p = w.store.t.person.get(id); if (!p?.guise?.as || p.alive) { fallen.delete(id); continue; } reshape(w, p); }
}
const fallen = new Set<Id>();
/** Somebody died in a body that was not their own. */
export const fellSo = (p: Person): void => { fallen.add(p.id); };
/** They have clothes on again: beside the heap, or at home. */
function dressed(w: World, p: Person): void { const t = w.thing(p.bare!.heap), by = t && !t.gone && (t.held?.person === p.id || !t.held && dist2(w.posOfThing(t), w.at(p)) < 1.8); if (p.asleep || !by && p.inside !== p.home) { if (w.now - p.bare!.t > 2 * DAY) delete p.bare; return; } if (by) w.destroy(t, 'put on'); delete p.bare; w.tell(p, by ? 'You put your clothes on.' : 'You put on what lies at home.'); w.touch(p); }

const before = BODY.gives;
/** Strength, speed and the rest while it lasts, on top of what a changed body gives. */
BODY.gives = (w, p) => {
  const old = p.other ? before?.(w, p) : undefined, a = allOf(w, p); if (!a) return old; const b = a.being, t = a.parts.flatMap((x) => x.c.being.turns?.find((y) => holds(w, p, x, y.when)) ?? []), times = (k: 'strength' | 'speed'): number => clamp(t.reduce((n, y) => n * (y[k] ?? 1), (b[k] ?? 1) * (old?.[k] ?? 1)), 0.2, k === 'speed' ? 5 : 12);
  return { ...old, strength: times('strength'), speed: times('speed'), ...(b.size && b.size !== 1 ? { size: b.size } : {}), ...(b.tireless || old?.untiring ? { untiring: true } : {}), ...(b.onWater || old?.onWater ? { onWater: true } : {}), ...(b.dark || old?.keen || t.some((y) => y.dark) ? { keen: true } : {}), ...(b.fly || t.some((y) => y.fly) ? { fly: true } : {}), ...(t.some((y) => y.unseen) ? { unseen: true } : {}), ...(b.warm ? { warm: Math.max(b.warm, old?.warm ?? 0) } : {}) } satisfies Charm;
};

// ------------------------------------------------------------ what wounds, what is borne
export const HOLY = new Set<string>(['shrine', 'chapel', 'church', 'belltower']);
/** 0 not at all to 1 wholly: how much of it is on them now. Blows, blades and what they are made of come with the blow, see struck(). */
export function exposed(w: World, p: Person, by: Harm, at: Vec3 = w.at(p)): number {
  const roof = !!p.inside || w.space.sheltered(at[0], at[2]);
  switch (by) {
    case 'daylight': { const l = w.weather.daylight(w.now); return roof || l < 0.25 ? 0 : l * (1 - 0.4 * clamp(w.weather.at(w.now, at[0], at[2]).rain, 0, 1)); } case 'dark': return dark(w) && !w.lit(at) ? 1 : 0;
    case 'fire': { for (const c of w.store.t.cell.values()) if (c.fire > 0.1 && Math.hypot(c.x - at[0], c.z - at[2]) < 3) return 1; for (const t of w.store.near.burning()) if (dist2(t.pos, at) < 1.8) return 0.4; return 0; }
    case 'cold': return clamp((45 - p.body.warmth) / 45, 0, 1); case 'water': return w.swimming(p) ? 1 : roof ? 0 : clamp(w.weather.at(w.now, at[0], at[2]).rain * 0.4, 0, 0.5);
    case 'herbs': return w.around(at, 2).some((t) => t.model === 'herb') ? 1 : 0; case 'iron': return w.held(p).some((t) => t.material === 'iron') ? 1 : 0; case 'crowd': return clamp((w.humans().filter((q) => q.id !== p.id && dist2(w.at(q), at) < 9).length - 5) / 8, 0, 1);
    case 'holy': return [...w.store.t.structure.values()].some((s) => HOLY.has(s.kind) && dist2(s.pos, at) < 9) ? 1 : 0; case 'smoke': { for (const t of w.store.near.burning()) if (dist2(t.pos, at) < 1.2) return 0.5; return 0; } default: return 0;
  }
}
MODS.live = (w, p, hours) => {
  if (!MODULES.on) return; for (const k of p.mods ?? []) if (k.wholeT !== undefined && k.wholeT <= w.now) { const v = inventionWith(w, k.id), c = v && kindOf(v, k.kind); if (c) settled(w, p, k, c); }
  const a = allOf(w, p); if (!a) { if (p.mods?.every((k) => !w.store.t.strange.has(k.id))) { delete p.mods; w.touch(p); } return; } const b = a.being, body = p.body; hours = Math.min(hours, 24); turnOver(w, p);
  if (b.ageless) p.bornT += hours * HOUR; const lies = a.parts.find((x) => x.k.riseT !== undefined); if (lies) { if (lies.k.riseT! <= w.now) rise(w, p, lies); else { body.vitality = 1; p.posture = 'collapsed'; } return; }
  if (b.bread !== 'food') body.food = Math.max(body.food, 90); if (b.drink === 'nothing') body.water = Math.max(body.water, 90); if (b.sleeps === 'never') body.energy = Math.max(body.energy, 85); else if (b.tireless) body.energy = clamp(body.energy + 3 * hours, 0, 100); if (b.warm && b.warm > 20) body.warmth = Math.max(body.warmth, 50);
  if (b.heals) { body.vitality = clamp(body.vitality + b.heals * hours, 0, 100); for (const i of [...body.impairments]) { i.severity -= b.heals * 0.012 * hours; i.lasting = Math.min(i.lasting, i.severity); if (i.severity <= 0.02) body.impairments.splice(body.impairments.indexOf(i), 1); } }
  for (const x of b.wounds ?? []) { const much = exposed(w, p, x.by); if (much < 0.05) continue; body.stress = clamp(body.stress + 25 * much, 0, 100); if (!x.fear) { body.vitality = clamp(body.vitality - x.much * much * hours, 0, 100); body.lastHarm = { cause: CAUSE[x.by] ?? x.by, t: w.now }; } said(w, p, a.parts[0]!.k, 'by ' + x.by, 40, x.feels); if (x.much * much > 3) { seenTo(w, p, x.by); /* Nobody sleeps through that. */ if (p.asleep && !p.carriedBy) { wake(w, p); w.interrupt(p, 'always'); } } }
  for (const x of a.parts) for (const h of x.c.being.hungers ?? []) { const v = level(w, x.k, h), s = Math.min(3, Math.floor(v)), was = x.k.told?.[h.id] ?? 0; if (s !== was) { (x.k.told ??= {})[h.id] = s; if (s > was) { const say = s >= 3 ? h.frenzy : s === 2 ? h.torments : h.asks; w.tell(p, say); w.remember(p, inMind(say), { salience: 0.6 + 0.12 * s, cues: ['body', h.id] }); w.interrupt(p, 'always'); } } /* What came by chance or from an altar makes ill and does not kill. A wish does what it says. */ const least = x.v.owner === '' ? Math.min(20, body.vitality) : 0; if (v >= 2 && h.wastes && body.vitality > least) { body.vitality = clamp(body.vitality - h.wastes * Math.min(2, v - 1) * hours, least, 100); body.lastHarm = { cause: 'starving', t: w.now }; } if (v >= 2) body.stress = clamp(body.stress + 6 * hours, 0, 100); }
  // What God laid on somebody goes only when God takes it back. What went on from them has its cures.
  for (const x of [...a.parts]) if (x.k.way !== 'given' && x.k.way !== 'holds') for (const c of x.m.cures) { if (c.by === 'days' ? w.now - x.k.t > c.times * DAY : c.by !== 'act' && c.by !== 'thing' && exposed(w, p, c.by) > 0.3 && ((x.k.told ??= {})['cure ' + c.by] = (x.k.told['cure ' + c.by] ?? 0) + hours) >= c.times) { for (const q of w.humans()) if (q.id !== p.id && !q.asleep && dist2(w.at(q), w.at(p)) < 14) learn(w, q, x.v, 'cure'); count(w, x.v, 'cured'); shed(w, p, x.k.id, x.k.kind ?? ''); return; } }
  if (p.asleep && b.sleeps === 'day' && dark(w) && body.energy > 45) wake(w, p); w.touch(p); if (body.vitality <= 0) die(w, p, body.lastHarm?.cause ?? 'weakness');
};
/** Told again only after so many minutes. */
function said(w: World, p: Person, k: Kin, what: string, minutes: number, text: string): void { const l = (k.told ??= {}); if ((l[what] ?? -1e15) > w.now - minutes * MINUTE) return; l[what] = w.now; w.tell(p, text); w.interrupt(p, 'always'); }
const CAUSE: Partial<Record<Harm, string>> = { daylight: 'daylight', fire: 'burns', cold: 'cold', water: 'water', herbs: 'herbs', iron: 'iron', holy: 'a holy place', crowd: 'dread', smoke: 'smoke', dark: 'the dark' };
const EDGE = /\b(?:sword|axe|knife|spear|arrow|blade|sickle|scythe|dagger|hatchet)/, WOOD = /\b(?:stick|staff|stake|spear|arrow|club|cudgel|branch|broom)/;
/** Which harms a cause of death or of a wound stands for. */
export function harmsOf(cause: string): Set<string> {
  const out = new Set<string>(), is = (r: RegExp, ...k: string[]): void => { if (r.test(cause)) for (const x of k) out.add(x); }; if (/^(?:a blow|an arrow)/.test(cause)) { out.add('blows'); if (EDGE.test(cause)) { out.add('blades'); out.add('iron'); } if (WOOD.test(cause)) { out.add('wood'); out.add('stake'); } if (/silver/.test(cause)) out.add('silver'); }
  is(/burn|fire|heat/, 'fire'); is(/^cold$/, 'cold'); is(/daylight/, 'daylight'); is(/hunger/, 'hunger'); is(/starving|a want that/, 'starving'); is(/thirst/, 'thirst'); is(/old age|years/, 'age', 'years'); is(/\bfall\b/, 'falls'); is(/fever|sickness|illness|festering|exhaustion|a cold/, 'illness'); is(/holy/, 'holy'); is(/herbs/, 'herbs'); is(/water|drown/, 'water'); is(/^the one who made them/, 'master'); is(/smoke/, 'smoke'); return out;
}
const HITS = new Set<string>(['iron', 'wood', 'silver', 'blows', 'blades']);
MODS.struck = (w, p, severity, cause) => {
  const b = allOf(w, p)?.being; if (!b) return severity; const by = harmsOf(cause); let left = 1; for (const k of by) left = Math.min(left, 1 - (b.shrugs?.[k as Harm] ?? 0)); for (const x of b.wounds ?? []) if (by.has(x.by) && HITS.has(x.by)) { left = 1; p.body.vitality = clamp(p.body.vitality - x.much, 0, 100); w.tell(p, x.feels); seenTo(w, p, x.by); }
  if (left < 0.35 && severity > 0.1) w.happen({ kind: 'module.shrugged', filter: 'health', text: 'What struck ' + p.name + ' left hardly a mark', people: [p.id], pos: w.at(p) }, { sight: 14, salience: 0.8, cues: [p.name], tell: (q, s) => (s && q.id !== p.id ? cap(w.nameFor(q, p)) + ' hardly bleeds, and the wound closes.' : null) }); return severity * left;
};
MODS.dying = (w, p, cause) => {
  const a = allOf(w, p); if (!a) return false; const b = a.being, by = harmsOf(cause); if (b.ageless && by.has('years')) { p.lifespan = Math.max(p.lifespan, w.age(p) + 50); w.store.at(w.now + 10 * w.year, 'old_age', { person: p.id }, 2); return true; } if (!b.deathless) return false; if (a.parts.some((x) => x.k.riseT !== undefined)) return true;
  if (b.deathless.but.some((e) => by.has(e.by) || e.by === 'beheading' && by.has('blades') && p.body.impairments.some((i) => i.region === 'head' && i.severity > 0.5) || e.by === 'act' && cause === e.what)) return false;
  const x = a.parts.find((y) => y.c.being.deathless) ?? a.parts[0]!; x.k.riseT = w.now + Math.max(0.05, b.deathless.riseHours) * HOUR; if (p.act?.timer) w.store.cancel(p.act.timer); if (p.motion) w.halt(p); p.act = undefined; p.plan = []; p.asleep = false; p.posture = 'collapsed'; p.anim = 'idle'; p.body.vitality = 1; count(w, x.v, 'fell');
  w.happen({ kind: 'module.fell', filter: 'health', text: p.name + ' fell as if dead, of ' + cause, people: [p.id], pos: w.at(p) }, { sight: 40, salience: 1, cues: ['death', p.name], tell: (q, s) => (s && q.id !== p.id ? cap(w.nameFor(q, p)) + ' falls and does not breathe any more.' : null) }); w.store.at(x.k.riseT + 1, 'module', { person: p.id }, 5); w.touch(p); return true;
};
function rise(w: World, p: Person, x: Part): void {
  delete x.k.riseT; Object.assign(p.body, { vitality: 60, warmth: Math.max(50, p.body.warmth), energy: Math.max(50, p.body.energy), food: Math.max(40, p.body.food), water: Math.max(40, p.body.water), impairments: [], stress: 20 }); p.body.ill = undefined; p.posture = 'stand'; p.anim = 'idle'; count(w, x.v, 'rose');
  w.happen({ kind: 'module.rose', filter: 'people', text: p.name + ' got up again', people: [p.id], pos: w.at(p) }, { sight: 45, salience: 1, interrupt: 'something_unfamiliar', cues: ['death', 'alive again', p.name], tell: (q, s) => { if (!s || q.id === p.id) return null; learn(w, q, x.v, 'death'); return cap(w.nameFor(q, p)) + ', who lay without breath, gets up.'; } }); w.tell(p, 'You lay without breath, and you get up again.'); w.remember(p, 'I should have died. I lay without breath and got up again.', { salience: 1, cues: ['death'] }); w.need(p); w.onIdle(p.id); w.touch(p);
}
/** A timer that was set for somebody here has come. */
export function moduleTimer(w: World, d: Record<string, unknown>): void { const p = w.person(d.person as Id), x = p && allOf(w, p)?.parts.find((y) => y.k.riseT !== undefined && y.k.riseT <= w.now); if (p?.alive && x) rise(w, p, x); }

// ------------------------------------------------------------ what others see, learn and pass on
const cuesOf = (l: Lore): string[] => l.text.toLowerCase().match(/[a-z]{5,}/g)?.slice(0, 4) ?? [];
/** Whoever stands near finds out one thing more about it, once. */
export function learn(w: World, q: Person, v: Moduled, after: Lore['after'], act?: string): void {
  if (q.being || q.visitor || w.age(q) < 7 || /* They know it from within. */ q.mods?.some((k) => k.id === v.id)) return; for (const l of v.mod.lore) if (l.after === after && (!act || !l.act || l.act === act)) { const key = v.id + ':' + l.id; if (q.learnt?.[key]) continue; q.learnt = { ...q.learnt, [key]: w.now }; w.remember(q, l.text, { salience: 0.85, cues: cuesOf(l) }); w.tell(q, l.text); w.touch(q); count(w, v, 'learnt'); }
}
const WITH = new Set('in on at to from over with by of for into onto behind beside around round through near towards against under above between without about upon off past like'.split(' ')), OPENS = new Set('and but or so that when until till if as while because then what where whom which who before after than now once although though whatever whenever'.split(' '));
const DOES = /^ (?:have|had|saw|see|know|knew|feel|felt|will|would|can|cannot|could|did|do|may|might|must|should|hear|heard|want|wanted|thought|think|fell|woke|wake|never|no longer|once)\b/;
/** What is said to somebody of themselves, as they keep it: you held me, I fell. What stands in quotation marks was said and stays. */
export const inMind = (s: string): string => s.split(/("[^"]*"|“[^”]*”)/).map((part, i) => (i % 2 ? part : part.replace(/([A-Za-z’']+)?([^A-Za-z’']*)\b([Yy]ou(?:r|rs|rself)?)\b(?:( )(are|were|re)\b)?/g, (m: string, before: string | undefined, gap: string, you: string, sp: string | undefined, be: string | undefined, at: number, all: string) => {
  const low = you.toLowerCase(), first = !before || /[.!?:]\s*$/.test(gap), rest = (x: string): string => (before ?? '') + gap + (first && !/^I\b/.test(x) && you[0] === 'Y' ? x[0]!.toUpperCase() + x.slice(1) : x), tail = be ? sp! + be : '';
  if (low === 'your') return rest('my') + tail; if (low === 'yours') return rest('mine') + tail; if (low === 'yourself') return rest('myself') + tail;
  const subject = first || /[,;]/.test(gap) || !WITH.has(before!.toLowerCase()) && !/^(?:let|lets|make|makes|made|help|helps|helped|hear|heard|see|saw|watch|watched)$/i.test(before!) && (OPENS.has(before!.toLowerCase()) || DOES.test(all.slice(at + m.length))); return rest(subject ? 'I' + (be ? (be === 'are' ? ' am' : ' was') : '') : 'me' + tail);
}))).join('');
/** Everybody who sees what this does to them. */
function seenTo(w: World, p: Person, by: Harm): void { const a = allOf(w, p); if (!a) return; const at = w.at(p), l = a.parts.filter((x) => x.m.lore.some((y) => y.after === by)); if (!l.length) return; for (const q of w.humans()) if (q.id !== p.id && !q.asleep && dist2(w.at(q), at) < 18 && w.canSee(q, at, 18)) for (const x of l) learn(w, q, x.v, by); }
/** What one has found out goes round, first among those who like each other. Once a day. */
export function dailyModules(w: World): void {
  if (!MODULES.on) return; const live = new Map(withModules(w).map((v) => [v.id, v])); if (!live.size) return; const all = w.humans(), byId = new Map(all.map((p) => [p.id, p]));
  for (const p of all) { if (!p.learnt || w.age(p) < 10) continue; for (const [key, t] of Object.entries(p.learnt)) { const [vid, lid] = key.split(':') as [string, string], l = live.get(vid)?.mod.lore.find((x) => x.id === lid); if (!l || t > w.now - 0.5 * DAY || /* Nobody gives themselves away. */ p.mods?.some((k) => k.id === vid)) continue; let n = 0; for (const [id, tie] of Object.entries(p.ties ?? {})) { if (n > 1) break; const q = byId.get(id); if (!q || tie.warmth < 0.15 || q.learnt?.[key] || q.visitor || w.age(q) < 7 || q.island !== p.island) continue; q.learnt = { ...q.learnt, [key]: w.now }; w.remember(q, 'I heard from ' + (w.called(q, p) ?? 'somebody') + ': ' + l.text, { source: 'told', salience: 0.7, certainty: 0.7, cues: cuesOf(l) }); w.touch(q); n++; } } }
}
/** Whether somebody has heard or seen that something of this kind keeps them out. */
export const knowsBar = (w: World, p: Person): Set<string> => { const out = new Set<string>(); for (const key of Object.keys(p.learnt ?? {})) { const [vid, lid] = key.split(':') as [string, string], v = inventionWith(w, vid), l = v?.mod.lore.find((x) => x.id === lid); if (v && l?.after === 'bar') for (const c of [v.mod, ...(v.mod.kinds ?? [])]) for (const b of c.being.bars ?? []) out.add(b.what); } return out; };
MODS.signs = (w, p) => [...new Set(formsOn(w, p).flatMap(({ part, id }) => { const s = part.m.forms.find((f) => f.id === id)?.semblance, l = s ? wordsOf(s).map((x) => x.en).slice(0, 4) : []; return l.length ? l : part.c.signs.slice(0, 4); }))];
MODS.feel = (w, p) => { const a = allOf(w, p); if (!a) return MODULES.on && p.mods?.some((k) => k.wholeT) ? ['Something in your body is changing.'] : []; return [...a.parts.flatMap((x) => (x.c.being.hungers ?? []).flatMap((h) => { const v = level(w, x.k, h); return v < 1 ? [] : [v >= 3 ? h.frenzy : v >= 2 ? h.torments : h.asks]; })), ...(a.being.wounds ?? []).filter((x) => exposed(w, p, x.by) > 0.05).map((x) => x.feels)]; };
const ERRAND: Record<string, string> = { guard: 'stay near and protect them', seize: 'bring somebody down without killing', slay: 'kill somebody', follow: 'come with them', rest: 'wait' };
/** What somebody knows of themselves: what they are, what they can, and who follows them. */
MODS.lines = (w, p) => {
  const a = allOf(w, p); if (!a) return []; const out: string[] = [], b = a.being; for (const x of a.parts) { if (x.c.learns) out.push(x.c.learns); if (x.k.from && x.k.way !== 'given') { const q = w.person(x.k.from); if (q) out.push((x.k.way === 'chose' ? 'You agreed to it when ' : 'It came to you through ') + (w.called(p, q) ?? 'somebody') + (x.k.way === 'chose' ? ' offered it.' : '.') + (x.c.follows === 'oath' ? ' You have promised to stand by them.' + (x.k.errand ? ' They ask you to ' + ERRAND[x.k.errand.to] + '.' : '') : '')); } }
  if (b.ageless) out.push('You do not grow older.'); if (b.bread === 'nothing') out.push('Bread and meat are nothing to you.'); else if (b.bread === 'sick') out.push('Whatever others eat comes up again.'); if (b.sleeps === 'day') out.push('You sleep by day and are awake at night.'); const acts = a.parts.flatMap((x) => x.c.acts); if (acts.length) out.push('What you can do, each with gift and the manner in brackets: ' + acts.map((x) => 'you can ' + x.can.replace(/\.$/, '') + ' (' + x.id + ')').join('; ') + '.');
  const mine = followers(w, p); if (mine.length) out.push(cap(list(mine.slice(0, 8).map((q) => w.called(p, q) ?? w.looks(q)))) + (mine.length > 8 ? ' and ' + (mine.length - 8) + ' more follow you.' : mine.length > 1 ? ' follow you.' : ' follows you.')); return out;
};

// ------------------------------------------------------------ the record
/** Told of everything that enters the record. */
export function modulesHear(w: World, e: EventRecord): void {
  if (!MODULES.on || e.kind !== 'food.eaten' && e.kind !== 'person.died') return; const p = w.store.t.person.get(e.people[0] ?? ''); if (!p) return;
  if (e.kind === 'food.eaten') { /* A hunger may also name what is eaten. */ const ate = e.text.toLowerCase(); for (const x of allOf(w, p)?.parts ?? []) for (const h of x.c.being.hungers ?? []) if (h.stills.some((s) => s.length > 2 && !x.c.acts.some((a) => a.id === s) && ate.includes(s.toLowerCase().replaceAll('_', ' ')))) x.k.fed[h.id] = w.now; if (p.mods && allOf(w, p)?.being.bread === 'sick') { p.body.stress = clamp(p.body.stress + 15, 0, 100); w.tell(p, 'It comes up again as soon as you have swallowed it.'); } return; }
  for (const q of w.humans()) { const k = q.id === p.id ? undefined : q.mods?.find((x) => x.from === p.id), v = k && inventionWith(w, k.id), c = v && kindOf(v, k.kind); if (!k || !c?.follows) continue; if (c.falls) { die(w, q, 'the one who made them is no more'); if (q.alive) shed(w, q, k.id, k.kind ?? ''); } else { delete k.errand; delete k.from; w.tell(q, 'Whoever you followed is dead. You owe nobody anything any more.'); w.touch(q); } }
  // Whoever dies of a wound after which the dead get up.
  for (const v of withModules(w)) { const b = v.bitten?.[p.id]; if (!b) continue; const left = { ...v.bitten }; delete left[p.id]; v.bitten = left; kept(w, v); const of = /Cause: (.*)$/.exec(e.text)?.[1] ?? p.body.lastHarm?.cause ?? ''; if (b.t > w.now - DAY && (of === b.cause || /blood|wound/.test(of))) w.store.after(b.hours * HOUR, 'module', { rises: p.id, module: v.id, from: b.from, ...(b.kind ? { kind: b.kind } : {}) }, 5); }
  for (const k of p.mods ?? []) { const v = inventionWith(w, k.id); if (v) { v.died = (v.died ?? 0) + 1; kept(w, v); } }
}
/** Called when a world is opened. */
export function settleModules(w: World): void { if (!MODULES.on) return; for (const p of w.store.t.person.values()) if (!p.alive && p.guise?.as) fellSo(p); for (const p of w.humans()) if (p.mods) { turnOver(w, p); BODY.renew?.(w, p); } }
