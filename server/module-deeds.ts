// Deeds and senses of a module that reach further than one body: doors and pens that give way, livestock that breaks out, trails that are
// read days later, the smell of blood, and tracks in soft ground. Everything here is found by whoever is there, and nothing of it touches a child.
import { DAY, HOUR, MINUTE, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import type { Deed, Kind } from '../shared/module.ts';
import { COVER } from '../shared/scene.ts';
import type { Person, Structure } from './state.ts';
import type { World } from './world.ts';
import { grownUp, startle } from './animals.ts';
import { wake } from './life.ts';
import { allOf, count, dark, hungerOf, inMind, withModules, type Moduled, type Part } from './modules.ts';
import { cap, doorstep } from './verbs.ts';
import { clamp, dist2 } from './util.ts';

/** When the sun is up next. */
export function sunrise(w: World): number { let t = w.now, night = dark(w); for (let i = 0; i < 200; i++) { t += 10 * MINUTE; const l = w.weather.daylight(t) >= 0.2; if (night && l) return t; if (!l) night = true; } return w.now + 12 * HOUR; }
/** Whether a kind is over at this hour, before anybody is made one. */
export const overNow = (w: World, c: Kind | undefined): boolean => c?.ends?.night !== undefined && c.ends.night === dark(w);

// ------------------------------------------------------------ what gives way
const OF: Record<Extract<Deed, { do: 'break' }>['of'][number], { kinds: ReadonlySet<string>; hold: number }> = {
  door: { kinds: new Set(['house', 'hut', 'hall', 'building', 'keep', 'tower', 'cells', 'chapel', 'school', 'library', 'workshop', 'smithy', 'kitchen']), hold: 1.2 }, gate: { kinds: new Set(['gatehouse']), hold: 5 }, barn: { kinds: new Set(['shed', 'stable']), hold: 2 }, pen: { kinds: new Set(['pen', 'fence']), hold: 1 },
};
const holdOf = (d: Extract<Deed, { do: 'break' }>, st: Structure): number | undefined => d.of.map((k) => OF[k]).find((x) => x.kinds.has(st.kind))?.hold;
const childIn = (w: World, st: Structure): boolean => w.humans().some((q) => w.age(q) < 13 && (q.inside === st.id || dist2(w.at(q), st.pos) < Math.max(st.w, st.d) / 2 + 1));
/** The nearest one that still stands. What has just given way is let be for a while. */
const lately = new WeakMap<Structure, number>();
/** Doors and boards are what breaks. However often it happens, a household can put it right in a few days. */
const worse = (wear: number, by: number): number => Math.max(wear, Math.min(0.45, wear + by));
export function breakable(w: World, p: Person, d: Extract<Deed, { do: 'break' }>, far: number): { st: Structure; at: Vec3 } | undefined {
  const a = w.at(p); let best: { st: Structure; at: Vec3; v: number } | undefined;
  for (const st of w.store.t.structure.values()) { if (st.island !== p.island || !st.doors.length || (st.built ?? 1) < 0.6 || st.wear > 0.9 || (lately.get(st) ?? -1e15) > w.now - 4 * HOUR || dist2(st.pos, a) > far + Math.max(st.w, st.d) || holdOf(d, st) === undefined || st.id === p.home) continue; const to = doorstep(w, st, a), v = dist2(to, a); if (v < far && (!best || v < best.v) && !childIn(w, st)) best = { st, at: to, v }; } return best;
}
export function breaks(w: World, p: Person, x: Part, d: Extract<Deed, { do: 'break' }>, reach: number, seq: number): string {
  const f = breakable(w, p, d, reach + 3); if (!f) return 'Nothing here stands in the way.'; const { st, at } = f, hold = holdOf(d, st)! * (1 - 0.5 * st.wear), force = w.strength(p) * d.much, gives = force >= hold;
  /* Paths are only worked out anew when a way has opened. */ const shut = st.doors.some((y) => y.locked || !y.open && !y.bare) || st.kind === 'gatehouse' && (st.way ?? 1) < 1; st.wear = worse(st.wear, gives ? 0.2 : 0.1 * force / hold); if (gives) { for (const y of st.doors) { delete y.locked; if (!y.bare) y.open = true; } if (st.kind === 'gatehouse') { st.way = 1; st.breach = Math.max(st.breach ?? 0, 0.12); } lately.set(st, w.now); count(w, x.v, 'broken'); } w.store.touch('structure', st.id); if (gives && shut) w.space.rebuild();
  w.happen({ kind: gives ? 'module.broke' : 'module.battered', filter: 'places', text: p.name + (gives ? ' broke into ' : ' beat against ') + st.name, people: [p.id], things: [st.id], pos: at, parent: seq }, { sight: 40, sound: 60, interrupt: 'loud_sound', salience: 0.85, cues: ['door', st.kind], tell: (q, s) => (q.id === p.id ? null : gives ? cap(st.name) + (s ? ' is broken open by ' + w.nameFor(q, p) + '.' : ' is broken open, wood splits.') : 'Something beats against ' + st.name + '.') });
  w.effect({ kind: 'sound', sound: 'crash', pos: at, loudness: gives ? 0.9 : 0.5 }); w.effect({ kind: 'dust', pos: at }); for (const q of w.humans()) if (q.asleep && q.id !== p.id && !q.visitor && w.age(q) >= 3 && w.space.hears(at, w.at(q), 40) > 0.15) { wake(w, q); w.interrupt(q, 'always'); }
  if (gives && (st.kind === 'pen' || st.kind === 'stable')) for (const q of w.beings()) if (q.alive && !q.being!.form && dist2(w.at(q), st.pos) < Math.max(st.w, st.d) / 2 + 2) startle(w, q, at); return gives ? cap(st.name) + ' gives way.' : 'It groans in its joints and holds.';
}
const STOCK: ReadonlySet<string> = new Set(['goat', 'hen', 'horse', 'cow', 'sheep', 'pig']);
/** Livestock breaks out. A pen that held some is the worse for it and stands open. */
export function scatters(w: World, p: Person, x: Part, metres: number, seq: number): string | undefined {
  const at = w.at(p), herd = w.beings().filter((q) => q.alive && !q.being!.form && STOCK.has(q.being!.kind) && !q.carriedBy && q.island === p.island && dist2(w.at(q), at) < metres && grownUp(w, q)).slice(0, 60); if (!herd.length) return undefined;
  for (const st of [...w.store.t.structure.values()]) { if ((st.kind !== 'pen' && st.kind !== 'stable') || st.island !== p.island || !herd.some((q) => dist2(w.at(q), st.pos) < Math.max(st.w, st.d) / 2 + 2)) continue; const shut = st.doors.some((y) => y.locked || !y.open && !y.bare); st.wear = worse(st.wear, 0.15); for (const y of st.doors) { delete y.locked; if (!y.bare) y.open = true; } w.store.touch('structure', st.id); if (shut) w.space.rebuild(); count(w, x.v, 'broken'); w.happen({ kind: 'module.broke', filter: 'places', text: 'The animals broke out of ' + st.name, people: [p.id], things: [st.id], pos: st.pos, parent: seq }, { sight: 50, sound: 50, salience: 0.8, interrupt: 'loud_sound', cues: ['animals', st.kind], tell: (_q, s) => (s ? 'The animals break out of ' + st.name + '. Boards lie on the ground.' : 'Boards crack where the animals are kept.') }); }
  for (const q of herd) startle(w, q, at); count(w, x.v, 'scattered', herd.length); return undefined;
}

// ------------------------------------------------------------ trails
/** Where grown people went, an hour apart. Only kept while somebody lives who can read it. */
type Trod = Record<Id, [t: number, x: number, z: number][]>;
const LONG = 72, hourly = new WeakMap<World, number>();
const reads = (v: Moduled): number => Math.max(0, ...[v.mod, ...(v.mod.kinds ?? [])].flatMap((c) => c.acts).flatMap((a) => a.does ?? []).map((d) => (d.do === 'trail' ? d.days : 0)));
function keepTrails(w: World, v: Moduled, on: ReadonlySet<Id>): void {
  const days = reads(v); if (!days) return; const all: Trod = {}; for (const q of w.humans()) { if (q.visitor || w.age(q) < 13 || !on.has(q.island)) continue; const l = (v.trod?.[q.id] ?? []).filter((x) => x[0] > w.now - days * DAY), at = w.at(q), z = l.at(-1); if (!z || Math.hypot(z[1] - at[0], z[2] - at[2]) > 12) l.push([w.now, Math.round(at[0]), Math.round(at[2])]); else z[0] = w.now; all[q.id] = l.slice(-LONG); } v.trod = all; w.store.touch('strange', v.id);
}
const ago = (w: World, t: number): string => { const h = (w.now - t) / HOUR; return h < 2 ? 'an hour ago' : h < 20 ? Math.round(h) + ' hours ago' : h < 36 ? 'a day ago' : Math.round(h / 24) + ' days ago'; };
export function readTrail(w: World, p: Person, x: Part, d: Extract<Deed, { do: 'trail' }>): string {
  const at = w.at(p), out: { t: number; say: string }[] = []; for (const [i, l] of Object.entries(x.v.trod ?? {})) { const q = w.store.t.person.get(i as Id); if (!q || q.id === p.id || !p.knows[q.id] || w.age(q) < 13) continue; const n = l.findLastIndex((y) => y[0] > w.now - d.days * DAY && y[0] < w.now - 0.5 * HOUR && Math.hypot(y[1] - at[0], y[2] - at[2]) < d.metres), y = l[n]; if (!y) continue; const on = l[n + 1]; out.push({ t: y[0], say: (p.knows[q.id] ?? '') + ', ' + ago(w, y[0]) + (on ? ', and from here ' + w.where(p, [on[1], at[1], on[2]]) : '') }); }
  if (!out.length) return 'Nobody whom you know has gone by here.'; const l = out.sort((a, b) => b.t - a.t).slice(0, 5); count(w, x.v, 'trails read', l.length); const say = 'You know by the smell who went by here: ' + l.map((y) => y.say).join('; ') + '.'; w.remember(p, inMind(say), { salience: 0.6, cues: ['trail'] }); return say;
}

// ------------------------------------------------------------ blood
const bleeds = (w: World, q: Person): boolean => (q.being ? q.body.vitality < 70 : q.body.impairments.some((i) => i.severity > 0.12 && /blow|bite|teeth|blood|wound|arrow|sword|knife|axe|spear|stone|fall/.test(i.cause ?? '')) && w.now - (q.body.lastHarm?.t ?? -1e15) < 1.5 * DAY);
/** How far they smell blood just now. */
export const noses = (w: World, p: Person, x: Part): number => Math.max(0, ...(x.c.being.smells ?? []).filter((s) => !s.need || hungerOf(w, x, s.need) >= (s.least ?? 1)).map((s) => s.metres));
/** Whether this is one whose blood they smell. Never a child. */
export const smelt = (w: World, q: Person): boolean => q.alive && (q.being ? !q.being.form : w.age(q) >= 13 && !q.visitor) && bleeds(w, q);
const toldT = new WeakMap<Person, Map<string, number>>(), since = (p: Person, key: string): number => toldT.get(p)?.get(key) ?? -1e15, said = (p: Person, key: string, t: number): void => { const m = toldT.get(p) ?? new Map<string, number>(); m.set(key, t); toldT.set(p, m); };
function smell(w: World, p: Person, x: Part): void {
  const far = noses(w, p, x); if (!far || p.asleep || since(p, 'blood') > w.now - 40 * MINUTE) return; const at = w.at(p), q = [...w.humans(), ...w.beings()].filter((y) => y.id !== p.id && y.island === p.island && smelt(w, y) && dist2(w.at(y), at) < far).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; if (!q) return; said(p, 'blood', w.now);
  const s = x.c.being.smells!.filter((y) => !y.need || hungerOf(w, x, y.need) >= (y.least ?? 1)).sort((a, b) => b.metres - a.metres)[0]!, sees = x.c.being.smells!.find((y) => y.sees && (!y.need || hungerOf(w, x, y.need) >= (y.least ?? 1)))?.sees, to = w.where(p, w.at(q)), tell = s.feels.replace(/\.$/, '') + '. It comes from ' + (to === 'within reach' ? 'right beside you' : to) + '.'; w.tell(p, tell); w.remember(p, inMind(tell), { salience: 0.6, cues: ['blood'] }); count(w, x.v, 'smelt blood'); w.interrupt(p, 'something_unfamiliar');
  if (sees) w.happen({ kind: 'module.smelt', filter: 'health', text: cap(sees.replaceAll('{who}', p.name)), people: [p.id], pos: at }, { sight: 16, salience: 0.6, cues: ['blood'], interrupt: 'something_unfamiliar', tell: (y, seen) => (seen && y.id !== p.id ? cap(sees.replaceAll('{who}', w.nameFor(y, p))) : null) });
}

// ------------------------------------------------------------ tracks
const SOFT: ReadonlySet<number> = new Set([COVER.sand, COVER.grass, COVER.forest, COVER.soil, COVER.clay, COVER.meadow]);
/** The night that ends the first day of a year, and the hours after it until noon. */
const firstNight = (w: World): boolean => { const d = dateOf(w.now, w.store.meta.calendar); return d.day === 1 && d.hour >= 12 || d.day === 2 % Math.max(2, w.store.meta.calendar.daysPerYear) && d.hour < 12; };
function tread(w: World, p: Person, x: Part): void {
  if (!x.c.living.tracks || p.guise?.by !== x.v.id || p.inside || p.carriedBy) return; const [a, , c] = w.at(p), l = (x.k.trod ??= []), z = l.at(-1); if (z && Math.hypot(z.x - a, z.z - c) < 8) return; if (w.space.depth(a, c) > 0 || !SOFT.has(w.terrain.cover(a, c))) return; l.push({ t: w.now, x: Math.round(a * 10) / 10, z: Math.round(c * 10) / 10, ...(firstNight(w) ? { first: true } : {}) }); if (l.length > 60) l.shift(); w.touch(p);
}
/** Whoever walks by finds them. */
function tracked(w: World, p: Person, x: Part, all: readonly Person[]): void {
  const l = x.k.trod, s = x.c.living.tracks; if (!l?.length || !s) return; const gone = l.filter((y) => y.t < w.now - 2 * DAY || y.t < w.now - 10 * MINUTE && w.weather.at(w.now, y.x, y.z).rain > 0.35); if (gone.length) { x.k.trod = l.filter((y) => !gone.includes(y)); w.touch(p); if (!x.k.trod.length) delete x.k.trod; }
  const up = !dark(w), noon = dateOf(w.now, w.store.meta.calendar).hour >= 12 && up; for (const q of all) { if (q.id === p.id || q.asleep || q.inside || q.island !== p.island || w.age(q) < 6) continue; const at = w.at(q), f = (x.k.trod ?? []).find((y) => Math.hypot(y.x - at[0], y.z - at[2]) < 3.5); if (!f) continue; const key = 'track ' + x.v.id + (up ? ' day' : ' night'); if (since(q, key) > w.now - 10 * HOUR) continue; said(q, key, w.now);
    const line = (up && s.turned ? s.turned : s.as).replace(/\.$/, '') + '.' + (f.first && s.first && !noon ? ' ' + cap(s.first.replace(/\.$/, '')) + '.' : ''); w.tell(q, line); w.remember(q, line, { salience: 0.65, cues: ['tracks', 'ground'] }); w.interrupt(q, 'something_unfamiliar'); count(w, x.v, 'tracks found'); if (f.first && s.first && !noon) count(w, x.v, 'tracks of the first night found'); }
}
/** Every few seconds of the world, at every pace. */
export function watchTrails(w: World): void {
  const all = w.humans(), on = new Map<Id, Set<Id>>(); for (const p of all) if (p.mods) for (const x of allOf(w, p)?.parts ?? []) { (on.get(x.v.id) ?? on.set(x.v.id, new Set()).get(x.v.id)!).add(p.island); smell(w, p, x); tread(w, p, x); tracked(w, p, x, all); }
  if ((hourly.get(w) ?? -1e15) > w.now - HOUR && hourly.get(w)! <= w.now) return; hourly.set(w, w.now); for (const v of withModules(w)) { const l = on.get(v.id); if (l) keepTrails(w, v, l); }
}
/** Whom they know of without seeing them, by their smell. */
export function scented(w: World, p: Person): string[] {
  const parts = allOf(w, p)?.parts ?? [], far = Math.max(0, allOf(w, p)?.being.scents ?? 0, p.guise?.as ? Math.max(0, ...parts.flatMap((x) => (x.c.being.turns ?? []).flatMap((t) => (t.form === p.guise!.as ? [t.scents ?? 0] : [])))) : 0); if (!far) return []; const at = w.at(p);
  const l = w.humans().filter((q) => q.id !== p.id && q.island === p.island && w.age(q) >= 16 && dist2(w.at(q), at) < far && !w.canSee(p, w.at(q), far)).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at)).slice(0, 5); return l.length ? ['You know by the smell who of the grown people is near without seeing them: ' + l.map((q) => (p.knows[q.id] ?? 'somebody strange to you') + ', ' + w.where(p, w.at(q))).join('; ') + '.'] : [];
}
