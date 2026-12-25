// What somebody from outside can do beyond ordinary hands. Everything ends in the same matter, heat, wind and bodies.
// Whoever stands by meets only what could be seen, heard or felt. What they make of it is left to them.
import { z } from 'zod';
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { ThingModel } from '../shared/scene.ts';
import type { Deed, Power, PowerEffect, VisitorMessage, VisitorSelf } from '../shared/visitor.ts';
import type { Step, Verb } from '../shared/mind.ts';
import type { Person, Plant, Sky, Thing } from './state.ts';
import type { Lasting, World } from './world.ts';
import { cap, ignite, leaveDesk, letGo, reachable, VERBS } from './verbs.ts';
import { giftFeeling, impact, wake } from './life.ts';
import { RANK, cast } from './gifts.ts';
import { small } from './fight.ts';
import { regrow, ripen } from './nature.ts';
import { spawn, topOf } from './matter.ts';
import { CROPS, lookOf, rise } from './found.ts';
import { PRESETS, extents } from './catalog.ts';
import { FAMILIES, MODELS, RANGE, SKIES, TIERS } from './ranges.ts';
import { DESIGNS } from './plans.ts';
import { conjure } from './works.ts';
import { PROGRAMS, carry, settlePrograms, shownProgram, switched } from './programs.ts';
import { id as raw } from './habit.ts';
import { godPowers, isLight, ownerOf, wornBy } from './divine-switch.ts';
import { clamp, dist2, dist3, forward, list, newId, rotate, yawQuat } from './util.ts';
import { wholly } from './looks.ts';
import { yearsAt } from './peoples.ts';
import { PEOPLES, RACED } from './peoples.ts';
import { RACES } from '../shared/races.ts';

export const BODY = 'pp_visitor';
export { FAMILIES, MODELS, RANGE, SKIES, TIERS };
export const PLAIN = ['fly', 'unseen', 'unhurt', 'untiring', 'through_walls', 'on_water', 'glow'] as const;
const REACH = 60, OWN = 300, SKY = 160;

// ---------------------------------------------------------------- what is kept
const within = ([a, b]: readonly [number, number]) => z.number().min(a).max(b), ident = z.string().regex(/^[\w-]{1,60}$/), unit = z.number().min(0).max(1), hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const only = <K extends string>(k: K) => z.strictObject({ kind: z.literal(k) }), by = <K extends string>(k: K, r: readonly [number, number]) => z.strictObject({ kind: z.literal(k), by: within(r) }), wide = <K extends string>(k: K, r: readonly [number, number]) => z.strictObject({ kind: z.literal(k), radius: within(r) });
export const Effect = z.discriminatedUnion('kind', [
  only('fly'), only('unseen'), only('unhurt'), only('untiring'), only('through_walls'), only('on_water'), only('glow'), by('speed', RANGE.speed), by('strength', RANGE.strength), by('size', RANGE.size),
  z.strictObject({ kind: z.literal('leap'), far: within(RANGE.far) }), z.strictObject({ kind: z.literal('gift'), family: z.enum(FAMILIES), tier: z.enum(TIERS) }), z.strictObject({ kind: z.literal('make'), model: z.enum(MODELS), name: z.string().trim().min(1).max(60).optional(), count: within(RANGE.count).int() }), only('unmake'), only('lift'),
  z.strictObject({ kind: z.literal('push'), force: within(RANGE.force) }), wide('heal', RANGE.heal), wide('mend', RANGE.heal), wide('wake', RANGE.heal), wide('sleep', RANGE.heal), wide('grow', RANGE.grow), wide('light', RANGE.light), wide('douse', RANGE.light),
  z.strictObject({ kind: z.literal('weather'), sky: z.enum(SKIES), hours: within(RANGE.hours) }), wide('voice', RANGE.voice), z.strictObject({ kind: z.literal('raise'), what: z.enum(DESIGNS) }), z.strictObject({ kind: z.literal('bestow'), family: z.enum(['air', 'heat', 'bond', 'echo']), tier: z.enum(TIERS) }),
]);
const PowerBody = z.strictObject({ id: ident, name: z.string().trim().min(1).max(60), key: z.number().int().min(1).max(9).optional(), does: z.array(Effect).max(6), program: z.object({ id: ident }).optional() }).refine((x) => x.does.length > 0 || PROGRAMS.on && !!x.program, 'A power has to do something.');
const LookBody = z.strictObject({ seed: z.number().int().min(0).max(4294967295), skin: unit, hairHue: z.number().min(0).max(360), hairDark: unit, hairStyle: z.number().int().min(0).max(7), eyeHue: z.number().min(0).max(360), height: z.number().min(1.1).max(2.3), build: unit, garment: z.tuple([hex, hex]), beard: unit, over: z.enum(['mantle', 'hood', 'sash']).optional(),
  blood: z.record(z.string(), unit).refine((b) => { const l = Object.keys(b); return l.length > 0 && l.length <= 2 && l.every((k) => RACES[k]) && Math.abs(Object.values(b).reduce((n, v) => n + v, 0) - 1) < 0.01; }, 'Nobody knows such a people.').optional() });
const Body = z.strictObject({ name: z.string().trim().min(1).max(40), years: z.number().min(18).max(90), look: LookBody, seen: z.enum(['woman', 'man']).optional(), powers: z.array(PowerBody).max(40) })
  .refine((s) => new Set(s.powers.map((x) => x.id)).size === s.powers.length, 'Two powers share one id.').refine((s) => { const k = s.powers.flatMap((x) => x.key ?? []); return new Set(k).size === k.length; }, 'Two powers share one key.');

/** Of a program the page sends nothing but its id. Code that comes from outside is never run. */
export const SelfBody = z.preprocess((x) => { if (!x || typeof x !== 'object' || !('god' in x || 'peoples' in x)) return x; const { god: _god, peoples: _peoples, ...self } = x as Record<string, unknown>; return self; }, Body) as unknown as z.ZodType<VisitorSelf>;
/** The body and the powers of somebody from outside. Each has their own, by the id of the person they are in the world. */
const own = (w: World, who: Id): VisitorSelf => (who === BODY ? w.store.meta.visitor : w.store.meta.selves?.[who]) ?? { name: 'A visitor', years: 34, look: { ...lookOf(w.seed, who, true), height: 1.7 }, powers: [] };
/** With what is open to them as God, whichever of the two bodies they are in. */
export const selfOf = (w: World, who: Id = BODY): VisitorSelf => { const s = own(w, ownerOf(who)), g = wornBy(w, who); return g ? { ...s, powers: [...s.powers, ...godPowers(g)] } : s; };
/** Keep a new body and, for somebody who is inside, wear it at once. */
export function dress(w: World, self: VisitorSelf, p: Person | undefined, who: Id = ownerOf(p?.id ?? BODY)): VisitorSelf {
  /* The figure of light keeps its own look. */ if (isLight(p?.id)) p = undefined;
  if (!RACED.on && self.look.blood) { const { blood: _blood, ...look } = self.look; self = { ...self, look }; }
  self = { ...self, powers: settlePrograms(w, self.powers, who) }; if (who === BODY) w.store.meta.visitor = self; else w.store.meta.selves = { ...w.store.meta.selves, [who]: self };
  if (p) {
    const old = new Map(w.living().filter((q) => q.id !== p.id && !q.being && w.canSee(q, w.at(p), 60)).map((q) => [q.id, w.nameFor(q, p)])), was = wholly(w, p);
    p.name = self.name; p.look = { ...self.look }; p.bornT = w.now - yearsAt(self.look.blood, self.years) * w.year; w.touch(p);
    if (wholly(w, p) !== was) fact(w, p, 'changed how they look', w.at(p), (q, name) => (name ? cap(old.get(q.id) ?? was) + ' changes and is now ' + wholly(w, p) + '.' : null));
    const l = w.lasting.get(p.id); if (l) apply(w, p, new Set([...l.on].filter((x) => x.startsWith('god-') || self.powers.some((y) => y.id === x))));
  }
  w.store.commit(); return shownSelf(w, who);
}
/** With what the page has to know about programs. */
export function shownSelf(w: World, who: Id = BODY): VisitorSelf { const o = own(w, ownerOf(who)), s = RACED.on ? { ...o, peoples: Object.keys(PEOPLES) } : o; return PROGRAMS.on ? { ...s, powers: s.powers.map((x) => (x.program ? shownProgram(w, x, who) : x)) } : s; }

// ---------------------------------------------------------------- telling
const startledT = new Map<Id, number>();
/** A plain fact for everybody who can see the place. name is missing for whoever cannot see who did it. */
function fact(w: World, p: Person, did: string, pos: Vec3, say: (q: Person, name: string | undefined) => string | null, o: { sight?: number; things?: Id[]; people?: Id[]; cues?: string[] } = {}): number {
  // Whoever stands close looks up from what they are doing, though not at every one of a row of wonders.
  const close = w.now - (startledT.get(p.id) ?? -1e12) > 20_000 ? w.humans().filter((q) => q.id !== p.id && !q.asleep && dist2(w.at(q), pos) < 14 && w.canSee(q, w.at(p))).map((q) => q.id) : []; if (close.length) startledT.set(p.id, w.now);
  return w.happen({ kind: 'power.used', filter: 'people', text: p.name + ' ' + did, people: [p.id, ...(o.people ?? [])], pos, ...(o.things ? { things: o.things } : {}) }, { sight: o.sight ?? 60, tell: (q, seen) => (seen && q.id !== p.id ? say(q, w.canSee(q, w.at(p)) ? cap(w.nameFor(q, p)) : undefined) : null), interrupt: 'something_unfamiliar', urgent: close, salience: 0.8, cues: o.cues ?? [] });
}
const tall = (m: number): string => (m >= 3 ? Math.round(m) + ' metres' : m.toFixed(1) + ' metres');

// ---------------------------------------------------------------- lasting ones
const LASTING = new Set<PowerEffect['kind']>([...PLAIN, 'speed', 'strength', 'size']);
export const lasts = (x: Power): boolean => x.does.some((e) => LASTING.has(e.kind) || e.kind === 'lift');
const lastingOf = (w: World, p: Person): Lasting => { let l = w.lasting.get(p.id); if (!l) w.lasting.set(p.id, (l = { on: new Set(), speed: 1, strength: 1, size: 1 })); return l; };
function tally(w: World, p: Person, on: Set<Id>): Omit<Lasting, 'on' | 'lift' | 'wall'> {
  const e = selfOf(w, p.id).powers.filter((x) => on.has(x.id)).flatMap((x) => x.does), has = (k: PowerEffect['kind']): boolean => e.some((x) => x.kind === k), of = (k: 'speed' | 'strength' | 'size'): number => clamp(e.reduce((n, x) => (x.kind === k ? n * x.by : n), 1), RANGE[k][0], RANGE[k][1]);
  return { fly: has('fly'), unseen: has('unseen'), unhurt: has('unhurt'), untiring: has('untiring'), through: has('through_walls'), onWater: has('on_water'), glow: has('glow'), speed: of('speed'), strength: of('strength'), size: of('size') };
}
/** Change what is on, with what that looks like and what gravity makes of it. */
function apply(w: World, p: Person, on: Set<Id>): void {
  const l = lastingOf(w, p), was = { ...l }, now = tally(w, p, on), gone = now.unseen && !was.unseen; if (p.motion) w.halt(p); else p.pos = w.at(p);
  const high = w.aloft(p), stood = w.height(p); l.on = on; Object.assign(l, now, { unseen: gone ? false : now.unseen });
  if (was.unseen && !now.unseen) fact(w, p, 'can be seen again', w.at(p), (_q, name) => (name ? name + ' stands there, where nobody was to be seen.' : null));
  if (now.fly && !was.fly) { if (p.seat) { leaveDesk(w, p); p.seat = undefined; } p.riding = undefined; p.rideAt = undefined; const at: Vec3 = p.pos, room = w.space.insideOf(at[0], at[2]), y = at[1] + (room ? 0.4 : 1.2); p.posture = 'stand'; p.anim = 'idle'; p.pos = [at[0], y, at[2]]; slide(w, p, at, 900); fact(w, p, 'rose into the air', p.pos, (_q, name) => (name ? name + ' rises from the ground and hangs in the air.' : null)); }
  if (!now.fly && was.fly) { if (high > 0.3) fact(w, p, 'came down', w.at(p), (_q, name) => (name ? name + ' comes down to the ground.' : null)); fall(w, p, undefined, true); }
  if (was.through && !now.through && w.space.footing(p.pos[0], p.pos[2]) % 4 === 0) { const s = w.space.stand(p.pos[0], p.pos[2], 12); if (s) p.pos = [s[0], Math.max(p.pos[1], w.space.ground(...s)), s[1]]; } if (!now.through) delete l.wall;
  if (now.onWater !== was.onWater && !now.fly && w.terrain.height(p.pos[0], p.pos[2]) < w.space.surface(p.pos[0], p.pos[2])) { const deep = w.swimming(p); p.pos = [p.pos[0], now.onWater || deep ? w.space.surface(p.pos[0], p.pos[2]) : w.space.ground(p.pos[0], p.pos[2]), p.pos[2]]; p.posture = deep ? 'swim' : 'stand'; p.anim = deep ? 'float' : 'idle'; if (!now.onWater) w.effect({ kind: 'splash', pos: p.pos }); }
  if (now.glow !== was.glow) fact(w, p, now.glow ? 'began to give off light' : 'stopped giving off light', w.at(p), (_q, name) => (name ? (now.glow ? 'Light comes from the body of ' + name.charAt(0).toLowerCase() + name.slice(1) + '.' : name + ' no longer gives off light.') : null));
  if (now.size !== was.size) { const h = w.height(p); fact(w, p, 'became ' + tall(h) + ' tall', w.at(p), (_q, name) => (name ? name + (h > stood ? ' grows' : ' shrinks') + ' until they are ' + tall(h) + ' tall.' : null)); }
  if (gone) { fact(w, p, 'went unseen', w.at(p), (_q, name) => (name ? name + ' is there, and then is not to be seen any more.' : null)); l.unseen = true; }
  if (p.motion) w.halt(p); const st = w.space.insideOf(p.pos[0], p.pos[2]); if (st && p.pos[1] < w.space.top(p.pos[0], p.pos[2]) - 0.05) p.inside = st.id; else p.inside = undefined; w.touch(p);
}
const slide = (w: World, p: Person, from: Vec3, ms: number): void => w.onMotion({ actor: p.id, anim: p.anim, points: [{ t: w.now, pos: from, yaw: p.yaw }, { t: w.now + ms, pos: p.pos, yaw: p.yaw }] });
/** Whoever is in the air without anything to hold them comes down as hard as the height makes it. A small child is spared the blow. */
export function fall(w: World, q: Person, parent?: number, gently = false): void {
  const from = q.pos; let [x, , z] = from;
  // Nobody drops through a roof. They slide off beside it.
  if (from[1] > w.space.top(x, z) - 0.05 && w.space.top(x, z) > -50) out: for (let r = 0.5; r < 24; r += 0.5) for (let i = 0; i < 16; i++) { const a = x + Math.cos(i * 0.3927) * r, b = z + Math.sin(i * 0.3927) * r; if (w.space.top(a, b) < -50 && w.space.footing(a, b) % 4 !== 0) { x = a; z = b; break out; } }
  const deep = w.space.depth(x, z) > 0.55, y = Math.max(w.space.ground(x, z), deep ? w.space.surface(x, z) : -99), h = from[1] - y; q.pos = [x, y, z]; const wet = w.swimming(q); if (wet) { q.posture = 'swim'; q.anim = 'float'; } slide(w, q, from, Math.max(200, Math.sqrt(Math.max(0, h) / 4.9) * SECOND)); w.touch(q); if (h < 0.05) return; if (deep) w.effect({ kind: 'splash', pos: q.pos });
  if (gently) return; const hard = h - (deep ? 5 : 0.8); if (h > 2.5) { w.tell(q, 'You fall.'); w.interrupt(q, 'always'); } if (hard <= 0 || h <= 2.5 && !q.being && q.visitor || small(w, q)) return;
  impact(w, q, hard * 650, h > 4 ? 'torso' : 'right leg', 'a fall', parent); if (h > 8) impact(w, q, (h - 8) * 400, 'head', 'a fall', parent);
}
/** Lets go of whoever is carried, at whatever height that happens. */
export function lower(w: World, p: Person): void { const q = w.person(p.grip?.target), at = w.at(p), up = w.aloft(p); letGo(w, p); if (!q || up < 0.5) return; q.pos = [q.pos[0], at[1], q.pos[2]]; fall(w, q, fact(w, p, 'let go of ' + q.name + ' in the air', at, (x, name) => cap(w.nameFor(x, q)) + ' falls' + (name ? ' from the arms of ' + name.charAt(0).toLowerCase() + name.slice(1) : '') + '.', { people: [q.id] })); }
/** Nothing of it outlasts the visit. */
export function end(w: World, p: Person): void { const l = w.lasting.get(p.id); if (!l) return; if (p.grip) lower(w, p); delete l.lift; w.lasting.delete(p.id); }
export const active = (w: World, p: Person): Id[] => { const on = [...(w.lasting.get(p.id)?.on ?? [])]; return PROGRAMS.on ? [...new Set([...on, ...selfOf(w, p.id).powers.filter((x) => switched(w, x)).map((x) => x.id)])] : on; };

/** Called for every slice of time in which something is switched on. */
export function keep(w: World): void {
  for (const [id, l] of w.lasting) {
    const p = w.person(id); if (!p?.alive) continue; if (l.untiring && p.body.energy < 100) p.body.energy = 100; if (!l.lift) continue;
    if (w.person(l.lift)) { if (p.grip?.target !== l.lift) release(w, p, l); continue; }
    const t = w.thing(l.lift); if (!t || t.held || t.inside || t.fixed) { release(w, p, l); continue; }
    const e = extents(t.shape), at = w.at(p), f = forward(p.yaw), far = 1.1 * l.size + Math.hypot(e[0], e[2]) / 2, goal: Vec3 = [at[0] + f[0] * far, at[1] + 0.9 * w.height(p) * 0.8 + e[1] / 2, at[2] + f[1] * far], d: Vec3 = [goal[0] - t.pos[0], goal[1] - t.pos[1], goal[2] - t.pos[2]], n = Math.hypot(...d), k = n < 0.01 ? 0 : Math.min(6, 9 * Math.max(1, l.speed) / n);
    for (const x of w.assembly(t.id)) w.physics.setVelocity(x.id, [d[0] * k, d[1] * k + 0.1, d[2] * k]);
  }
}
const release = (w: World, p: Person, l: Lasting): void => { const t = w.thing(l.lift); delete l.lift; for (const x of selfOf(w, p.id).powers) if (x.does.some((e) => e.kind === 'lift') && !x.does.some((e) => LASTING.has(e.kind))) l.on.delete(x.id); if (t) w.physics.wake(t.id); };
/** What a step just taken looks like when it went through a wall or over water. */
export function stepped(w: World, p: Person, l: Lasting): void {
  const at = w.at(p), here = p.inside ?? ''; if (l.through) { if (w.space.footing(at[0], at[2]) % 4 === 0) l.wall ??= here; else if (l.wall !== undefined) { if (l.wall !== here) fact(w, p, 'went through a wall', at, (_q, name) => (name ? name + ' comes through the solid wall.' : null), { sight: 40, cues: ['wall'] }); delete l.wall; } }
  if (l.onWater && !l.fly && w.terrain.height(at[0], at[2]) < w.space.surface(at[0], at[2]) - 0.3 && (l.wateredT ?? -1e12) < w.now - 10 * MINUTE) { l.wateredT = w.now; fact(w, p, 'walked on the water', at, (_q, name) => (name ? name + ' walks on top of the water and does not sink.' : null), { cues: ['water'] }); }
}

// ---------------------------------------------------------------- aiming
type Use = Extract<VisitorMessage, { type: 'power' }>;
interface Aim { person?: Person; thing?: Thing; plant?: Plant; pos: Vec3; meant: boolean }
/** Whether a thing lies open to the visitor's eyes. */
function shows(w: World, p: Person, t: Thing, far: number): boolean {
  if (t.gone || t.attached) return false; if (t.held) { const q = w.person(t.held.person); return q?.id === p.id || !!q && w.canSee(p, w.at(q), far); }
  return reachable(w, t) && dist3(w.at(p), w.posOfThing(t)) <= far && w.space.sees(w.at(p), w.posOfThing(t), far);
}
function aimed(w: World, p: Person, m: Use, far = REACH): Aim | string {
  const at = w.at(p), f = forward(p.yaw);
  if (m.target) {
    const person = w.person(m.target), thing = w.thing(m.target), plant = w.store.t.plant.get(m.target);
    if (person && (person.id === p.id || w.canSee(p, w.at(person), far))) return { person, pos: w.at(person), meant: true }; if (thing && shows(w, p, thing, far)) return { thing, pos: w.posOfThing(thing), meant: true };
    if (plant && Math.hypot(plant.x - at[0], plant.z - at[2]) <= far && w.space.sees(at, [plant.x, plant.y, plant.z], far)) return { plant, pos: [plant.x, plant.y, plant.z], meant: true }; return 'You cannot see that from here.';
  }
  const pos: Vec3 = m.at ? [...m.at] : [at[0] + f[0] * 1.8, at[1], at[2] + f[1] * 1.8], span = dist2(pos, at); if (span > far) { pos[0] = at[0] + ((pos[0] - at[0]) * far) / span; pos[2] = at[2] + ((pos[2] - at[2]) * far) / span; } pos[1] = clamp(pos[1], -20, SKY);
  const near = <T>(all: Iterable<T>, of: (x: T) => Vec3, r: number, ok: (x: T) => boolean): T | undefined => { let best: T | undefined, d = r; for (const x of all) { const n = dist2(of(x), pos); if (n < d && ok(x)) { d = n; best = x; } } return best; };
  const person = near(w.living(), (q) => w.at(q), 1.2, (q) => q.id !== p.id && w.canSee(p, w.at(q), far)), thing = person ? undefined : near(w.around(pos, 1.2), (t) => t.pos, 1.2, (t) => shows(w, p, t, far)); return { ...(person ? { person } : {}), ...(thing ? { thing } : {}), pos, meant: !!m.at };
}

// ---------------------------------------------------------------- those that happen once
/** [true, what came of it] or [false, why nothing did]. */
type Came = [boolean, string];
const no = (why: string): Came => [false, why], yes = (what = ''): Came => [true, what];
const mass = (w: World, q: Person): number => 8 + 62 * (w.height(q) / 1.75) ** 2.6;
const harmful = (e: PowerEffect): boolean => e.kind === 'push' || e.kind === 'lift' || e.kind === 'gift' && e.family !== 'bond' && e.family !== 'echo';

/** Use a power. Returns why nothing came of it. */
export function use(w: World, p: Person, m: Use, meant?: string): string | undefined {
  const x = selfOf(w, p.id).powers.find((q) => q.id === m.id); if (!x) return 'You have no such power.'; if (!w.conscious(p)) return 'You are in no state to do that.';
  if (PROGRAMS.on && x.program) {
    const a = aimed(w, p, m), aim = typeof a === 'string' ? undefined : { ...(a.person ? { person: a.person } : {}), ...(a.thing ? { id: a.thing.id } : a.plant ? { id: a.plant.id } : {}), pos: a.pos }, first = x.does.length ? effects(w, p, x, m, meant) : undefined, [came, said] = carry(w, p, x, aim, m.text?.trim() ?? '', m.on);
    if (said && came) p.outcome.push('power: ' + said); w.touch(p); return came || x.does.length && first === undefined ? undefined : said || first;
  }
  return effects(w, p, x, m, meant);
}
/** The fixed effects of a power. */
function effects(w: World, p: Person, x: Power, m: Use, meant?: string): string | undefined {
  const l = lastingOf(w, p), stays = x.does.some((e) => LASTING.has(e.kind)), lifts = x.does.some((e) => e.kind === 'lift'), was = l.on.has(x.id) || lifts && !!l.lift, on = lasts(x) ? m.on ?? !was : true;
  if (lasts(x) && on === was) return undefined;
  if (!on) { const next = new Set(l.on); next.delete(x.id); if (lifts && l.lift) { if (w.person(l.lift)) lower(w, p); else { const t = w.thing(l.lift); if (t) fact(w, p, 'let go of ' + t.name, t.pos, () => cap(t.name) + ' drops out of the air.', { things: [t.id] }); } release(w, p, l); } l.on.delete(x.id); if (stays) { l.on.add(x.id); apply(w, p, next); } w.touch(p); return undefined; }
  if (x.does.some(harmful)) { const a = aimed(w, p, m); if (typeof a !== 'string' && a.person && a.person.id !== p.id && small(w, a.person)) return 'That is a child. It will not turn on them.'; }
  const came: Came[] = []; if (stays) { apply(w, p, new Set([...l.on, x.id])); came.push(yes()); }
  for (const e of x.does) if (!LASTING.has(e.kind)) { const c = once(w, p, e, m, meant); came.push(c); if (e.kind === 'lift' && c[0]) l.on.add(x.id); if (!p.alive) break; }
  const said = [...new Set(came.filter((c) => c[1] && (c[0] || came.some((q) => q[0]))).map((c) => c[1]))]; if (came.every((c) => !c[0])) return came[0]![1]; if (said.length) p.outcome.push('power: ' + said.join(' ')); w.touch(p); return undefined;
}

export function once(w: World, p: Person, e: PowerEffect, m: Use, meant?: string): Came {
  const at = w.at(p), a = aimed(w, p, m, e.kind === 'leap' ? Math.max(REACH, e.far) : REACH);
  switch (e.kind) {
    case 'leap': { if (typeof a === 'string') return no(a); return leap(w, p, a, e.far); }
    case 'gift': {
      if (typeof a === 'string') return no(a); const own = p.gifts, energy = p.body.energy, family = e.family === 'cold' ? 'heat' as const : e.family;
      // The same act as anybody else's gift, lent for a moment and paid for by nobody.
      p.gifts = [{ family, tier: e.tier, drawnT: w.now, stage: 'adult', readyT: 0 }]; const id = a.person?.id ?? a.thing?.id;
      try { const f = forward(p.yaw), said = cast(w, p, { verb: 'gift', manner: e.family, amount: 1, ...(id ? { target: raw(id) } : {}) }, a.meant || id ? a.pos : [at[0] + f[0], at[1], at[2] + f[1]], id); return p.gifts[0]!.readyT ? yes(said) : no(said); } finally { p.gifts = own; p.body.energy = energy; }
    }
    case 'make': { if (typeof a === 'string') return no(a); return make(w, p, a, e); }
    case 'raise': { if (typeof a === 'string') return no(a); const c = conjure(w, p, a.pos, e.what); return typeof c === 'string' ? no(c) : yes(c.said); }
    case 'unmake': {
      if (typeof a === 'string') return no(a); const t = a.thing, l = a.plant; if (a.person) return no('It takes no hold on the living.');
      if (l) { w.store.drop('plant', l.id); w.space.invalidate(l.x, l.z); fact(w, p, 'made a ' + l.kind + ' vanish', a.pos, (_q, name) => 'The ' + l.kind + ' that stood there is gone from one moment to the next.' + (name ? ' ' + name + ' has a hand held out towards the place.' : '')); return yes('It is gone.'); }
      if (!t) return no('There is nothing there to unmake.'); if (/\.(desk|screen|seat|bench|saw)$/.test(t.id)) return no('It belongs to the place and stays.'); const where = w.posOfThing(t); w.destroy(t, 'unmade');
      fact(w, p, 'made ' + t.name + ' vanish', where, (_q, name) => cap(t.name) + ' is gone from one moment to the next.' + (name ? ' ' + name + ' has a hand held out towards the place.' : ''), { things: [t.id] }); return yes('It is gone.');
    }
    case 'lift': {
      if (typeof a === 'string') return no(a); const l = lastingOf(w, p), q = a.person, t = a.thing;
      if (q) { if (q.id === p.id) return no('You cannot lift yourself.'); if (q.being?.kind === 'warden') return no('It does not stir.'); if (p.grip) lower(w, p); if (q.carriedBy) return no('Somebody else is carrying them.'); w.halt(q); if (q.act?.timer) w.store.cancel(q.act.timer); q.act = undefined; q.plan = []; leaveDesk(w, q); q.seat = undefined; q.riding = undefined; q.rideAt = undefined; p.grip = { target: q.id, since: w.now }; q.carriedBy = p.id; q.posture = 'carried'; l.lift = q.id; w.touch(q); fact(w, p, 'lifted ' + q.name + ' without touching them', w.at(p), (x, name) => (x.id === q.id ? 'Your feet leave the ground and nothing holds you.' : cap(w.nameFor(x, q)) + ' is lifted off the ground' + (name ? ' before ' + name.charAt(0).toLowerCase() + name.slice(1) : '') + '. No hand touches them.'), { people: [q.id] }); w.interrupt(q, 'always'); return yes('They hang before you.'); }
      if (!t) return no('There is nothing there to lift.'); if (t.fixed) return no('It is held fast.'); if (t.held && t.held.person !== p.id) return no('Somebody is holding it.'); if (t.held || t.inside) w.place(t, [w.posOfThing(t)[0], w.posOfThing(t)[1] + 1, w.posOfThing(t)[2]]); l.lift = t.id; w.physics.wake(t.id);
      fact(w, p, 'lifted ' + t.name + ' without touching it', t.pos, (_q, name) => cap(t.name) + ' rises off the ground and hangs in the air' + (name ? ' before ' + name.charAt(0).toLowerCase() + name.slice(1) : '') + '. No hand touches it.', { things: [t.id] }); return yes('It hangs before you.');
    }
    case 'push': { if (typeof a === 'string') return no(a); return thrust(w, p, a, e.force); }
    case 'heal': case 'mend': case 'wake': case 'sleep': case 'grow': case 'light': case 'douse': { if (typeof a === 'string') return no(a); return about(w, p, e.kind, m.target ? a.pos : at, e.radius, m.target ? a : undefined); }
    case 'weather': return weather(w, p, e.sky, e.hours);
    case 'voice': { const text = m.text?.trim(); if (!text) return no('You found no words.'); w.speak(p, text, 'visitor', 'normal', undefined, w.language.duration(text), undefined, undefined, meant, e.radius); return yes(); }
    case 'bestow': {
      if (typeof a === 'string') return no(a); const q = a.person; if (!q || q.id === p.id) return no('There is nobody there to give it to.'); if (q.being) return no('It does not take.'); const g = q.gifts.find((x) => x.family === e.family); if (g && RANK[g.tier] >= RANK[e.tier]) return no('They already have as much.');
      if (g) { g.tier = e.tier; g.readyT = w.now; g.knownT ??= w.now; } else q.gifts.push({ family: e.family, tier: e.tier, drawnT: w.now, stage: 'adult', readyT: w.now, knownT: w.now }); w.touch(q); w.tell(q, 'Something new settles in you. ' + giftFeeling(e.family)); w.interrupt(q, 'always'); w.remember(q, 'Something new settled in me. ' + giftFeeling(e.family), { salience: 0.9, cues: ['gift', e.family] });
      w.store.emit({ kind: 'gift.drawn', filter: 'people', text: p.name + ' gave ' + q.name + ' a ' + e.tier + ' gift of ' + e.family, people: [q.id, p.id], pos: w.at(q) }); fact(w, p, 'held out a hand towards ' + q.name, w.at(p), (x, name) => (name ? name + ' holds out a hand towards ' + w.nameFor(x, q) + '.' : null), { people: [q.id] }); return yes('It has passed to them.');
    }
    default: return no('Nothing in you answers.');
  }
}

function leap(w: World, p: Person, a: Aim, far: number): Came {
  const from = w.at(p), l = w.lasting.get(p.id), to: Vec3 = a.pos, span = dist2(from, to), k = span > far ? far / span : a.person && span > 1.3 ? (span - 1.3) / span : 1, x = from[0] + (to[0] - from[0]) * k, z = from[2] + (to[2] - from[2]) * k, sea = w.terrain.height(x, z) < -0.55, s = w.space.stand(x, z, a.person || a.thing ? 3 : 4), spot: [number, number] | undefined = s ?? (sea ? [x, z] : undefined); if (!spot) return no('There is nowhere to stand there.');
  if (p.grip) lower(w, p); if (l?.lift) release(w, p, l); if (p.motion) w.halt(p); if (p.act?.timer) w.store.cancel(p.act.timer); p.act = undefined; leaveDesk(w, p); p.seat = undefined; p.riding = undefined; p.rideAt = undefined;
  const base = Math.max(w.space.ground(...spot), w.space.depth(...spot) > 0.55 || l?.onWater ? w.space.surface(...spot) : -99), pos: Vec3 = [spot[0], l?.fly ? clamp(Math.max(base, to[1]), base, base + SKY) : base, spot[1]];
  // Whoever sees both places is told once, about the second.
  const ends = new Set<Id>(); for (const q of w.living()) if (q.id !== p.id && w.canSee(q, pos, 60)) ends.add(q.id); fact(w, p, 'was gone from where they stood', from, (q, name) => (name && !ends.has(q.id) ? name + ' is gone from one moment to the next.' : null)); const saw = new Set(w.living().filter((q) => w.canSee(q, from, 60)).map((q) => q.id));
  p.pos = pos; const st = w.space.insideOf(pos[0], pos[2]); if (st) p.inside = st.id; else p.inside = undefined; p.posture = w.swimming(p) ? 'swim' : 'stand'; p.anim = p.posture === 'swim' ? 'float' : 'idle'; p.island = w.space.islandOf(pos[0], pos[2]) ?? p.island; slide(w, p, pos, 1); w.touch(p);
  fact(w, p, 'stood elsewhere at once', pos, (q, name) => (name ? name + (saw.has(q.id) ? ' is no longer where they stood. They stand ' + w.where(q, pos) + ' instead.' : ' stands there all at once. Nobody came walking.') : null)); return yes();
}

const DEVICES: readonly ThingModel[] = ['controller', 'battery', 'generator', 'switch', 'lamp', 'light_sensor', 'compass', 'motor', 'actuator', 'saw'];
/** What a thing of this kind needs before it can be used like any other. */
export function fitted(w: World, model: ThingModel, name: string | undefined): Partial<Thing> {
  if (DEVICES.includes(model)) return { device: { kind: model, wiring: 0, ...(model === 'battery' ? { charge: 180_000, capacity: 180_000 } : model === 'switch' ? { on: false } : {}) } };
  switch (model) {
    case 'food': return { portions: 8, spoilT: w.now + 14 * DAY }; case 'fish': return { spoilT: w.now + 2 * DAY }; case 'firewood': return { fuel: 7 }; case 'lantern': return { fuel: 60 }; case 'arrow': return { portions: 12, mass: 0.6 };
    case 'seed': { const crop = Object.keys(CROPS).find((c) => ['greens', 'roots', 'grain', 'flax'].includes(c) && name?.toLowerCase().includes(c)) ?? 'greens'; return { name: 'a pouch of ' + crop + ' seed', portions: 24, special: { kind: 'seed', data: { crop } } }; }
    case 'cradle': return { special: { kind: 'cradle', data: { charge: 0, sand: 'smooth sand', stored: null } } }; default: return {};
  }
}
function make(w: World, p: Person, a: Aim, e: Extract<PowerEffect, { kind: 'make' }>): Came {
  let own = 0; for (const t of w.store.t.thing.values()) if (t.madeBy === p.id && !t.gone) own++; const n = Math.min(e.count, OWN - own); if (n <= 0) return no('There is already too much of your making in the world.');
  const at = w.at(p), f = forward(p.yaw), size = extents(PRESETS[e.model].shape), far = 0.9 + Math.max(size[0], size[2]) / 2, on = a.thing && !a.thing.held && ['table', 'bench', 'desk', 'workbench'].includes(a.thing.model) && Math.max(...size) < 0.8 ? a.thing : undefined, c: Vec3 = a.meant ? a.pos : [at[0] + f[0] * far, at[1], at[2] + f[1] * far], made: Thing[] = [], name = e.name?.replace(/[^\p{L}\p{N}' ,-]/gu, '').trim();
  // Long pieces lie side by side, everything else in a loose heap.
  for (let i = 0; i < n; i++) {
    const ring = Math.ceil((Math.sqrt(i + 1) - 1) / 2), side = Math.max(0.12, size[0], size[2]) + 0.08, k = i ? i - (2 * ring - 1) ** 2 : 0, turn = ring ? (k / (8 * ring)) * Math.PI * 2 : 0, r = on ? Math.min(0.3, ring * 0.12) : ring * side * 1.2, row = size[0] > 3 * size[2] && !on ? rotate(yawQuat(p.yaw), [0, 0, Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (size[2] + 0.01)]) : undefined, x = c[0] + (row ? row[0] : Math.cos(turn) * r), z = c[2] + (row ? row[2] : Math.sin(turn) * r), floor = on ? topOf(on) : Math.max(w.space.ground(x, z), w.terrain.height(x, z) < -0.55 ? w.space.tide : -99);
    const extra = fitted(w, e.model, name), t = spawn(w, e.model, [x, 0, z], { ...extra, ...(name && e.model !== 'seed' ? { name } : {}), madeBy: p.id }); w.place(t, [x, (!a.meant && w.aloft(p) > 1 ? at[1] : floor) + rise(t) + 0.03, z], t.model === 'arrow' || PRESETS[t.model].upright ? t.quat : yawQuat(p.yaw)); made.push(t);
  }
  const t = made[0]!, words = n > 1 ? n + ' of these are' : 'It is'; fact(w, p, 'made ' + t.name + (n > 1 ? ' ' + n + ' times' : '') + ' out of nothing', t.pos, (_q, name_) => 'Where there was nothing, there is now ' + t.name + (n > 1 ? ', and ' + (n - 1) + ' more like it' : '') + '.' + (name_ ? ' ' + name_ + ' stands with a hand held out.' : ''), { things: made.map((x) => x.id) }); return yes(words + ' there.');
}

function thrust(w: World, p: Person, a: Aim, force: number): Came {
  const at = w.at(p), q = a.person, t = a.thing, sign = Math.sign(force) || 1, far = dist2(at, a.pos), f = forward(p.yaw), dir: [number, number] = far > 0.05 ? [((a.pos[0] - at[0]) / far) * sign, ((a.pos[2] - at[2]) / far) * sign] : [f[0] * sign, f[1] * sign];
  if (q) {
    if (q.id === p.id) return no('You cannot push yourself.'); if (q.being?.kind === 'warden') return no('It does not stir.'); const m = mass(w, q), v = Math.min(40, Math.abs(force) / m), d = Math.min(v * v / 12, 25, sign < 0 ? Math.max(0, far - 1) : 99); if (d < 0.15) return no('They hardly notice.');
    const seq = fact(w, p, (sign > 0 ? 'pushed ' : 'pulled ') + q.name + ' without touching them', w.at(q), (x, name) => (x.id === q.id ? null : cap(w.nameFor(x, q)) + ' is thrown ' + (sign > 0 ? 'back' : 'forward') + ' though nothing touched them.' + (name ? ' ' + name + ' has a hand held out towards them.' : '')), { people: [q.id] }), b = w.at(q);
    w.tell(q, 'Something strikes you and throws you ' + (sign > 0 ? 'back' : 'towards ' + w.nameFor(q, p)) + '. No hand touched you.'); w.halt(q, 'stagger'); leaveDesk(w, q); q.seat = undefined; q.riding = undefined; q.rideAt = undefined; if (q.carriedBy) return yes();
    const go = w.space.straight(b, dir, d, true), y = Math.max(w.space.ground(go.x, go.z), w.space.depth(go.x, go.z) > 0.55 ? w.space.surface(go.x, go.z) : -99), drop = Math.max(0, b[1] - y); q.pos = [go.x, y, go.z]; if (w.swimming(q)) { q.posture = 'swim'; q.anim = 'float'; } w.onMotion({ actor: q.id, anim: 'stagger', points: [{ t: w.now, pos: b, yaw: q.yaw }, { t: w.now + 350 + Math.round((d / v) * 1500), pos: q.pos, yaw: q.yaw }] }); w.touch(q);
    impact(w, q, 0.25 * m * Math.max(0, v - 1.5) ** 2 + (w.swimming(q) ? 0 : drop * 650) + (go.stopped === 'blocked' ? 0.2 * m * v * v : 0), drop > 1 ? 'right leg' : 'torso', go.stopped === 'blocked' ? 'a blow against something hard' : 'a fall', seq); w.interrupt(q, 'always'); return yes();
  }
  if (!t) return no('There is nothing there to push.'); if (t.held && t.held.person !== p.id) return no('Somebody is holding it.'); if (t.fixed) return no('It is held fast.'); if (t.held || t.inside) { const b = w.posOfThing(t); w.place(t, [b[0] + f[0] * 0.5, b[1] + 1.2, b[2] + f[1] * 0.5]); }
  const all = w.assembly(t.id).reduce((n, x) => n + x.mass * (1 + x.wet * 0.3), 0), j = Math.min(Math.abs(force), 40 * all); if (j / all < 0.3) return no('It barely stirs.'); w.physics.push(t.id, [dir[0] * j, j * 0.15, dir[1] * j]); fact(w, p, (sign > 0 ? 'pushed ' : 'pulled ') + t.name + ' without touching it', t.pos, (_q, name) => cap(t.name) + (sign > 0 ? ' is flung away' : ' is pulled along') + ' though nothing touched it.' + (name ? ' ' + name + ' has a hand held out towards it.' : ''), { things: [t.id] }); return yes();
}

function about(w: World, p: Person, kind: 'heal' | 'mend' | 'wake' | 'sleep' | 'grow' | 'light' | 'douse', c: Vec3, r: number, only?: Aim): Came {
  const at = w.at(p), folk = w.living().filter((q) => dist2(w.at(q), c) <= r), done: string[] = [], hand = (name: string | undefined): string => (name ? ' ' + name + ' stands with both hands held out.' : '');
  if (kind === 'heal') {
    for (const q of folk) { const b = q.body, bad = b.impairments.length > 0 || b.vitality < 99; if (!bad) continue; b.impairments = []; b.vitality = 100; if (q.expression === 'pain') q.expression = 'neutral'; if (q.posture === 'collapsed') { q.posture = 'stand'; q.anim = 'idle'; w.onIdle(q.id); } done.push(q.id); w.touch(q); if (q.id !== p.id) { w.tell(q, 'What hurt you no longer hurts. The wounds have closed.'); w.interrupt(q, 'always'); } }
    if (!done.length) return no('Nobody there is hurt.'); fact(w, p, 'healed ' + done.length + ' people', at, (q, name) => { const o = done.filter((x) => x !== q.id && x !== p.id).slice(0, 3).map((x) => w.person(x)!).filter((x) => w.canSee(q, w.at(x), 40)); return o.length ? 'The wounds of ' + list(o.map((x) => w.nameFor(q, x))) + ' close by themselves.' + hand(name) : null; }, { people: done.filter((x) => x !== p.id) }); return yes('What was hurt is whole.');
  }
  if (kind === 'wake') { for (const q of folk) if (q.asleep && q.id !== p.id) { wake(w, q); done.push(q.id); } if (!done.length) return no('Nobody there is asleep.'); fact(w, p, 'woke ' + done.length + ' people', at, (_q, name) => (name ? name + ' holds out both hands. Those who slept open their eyes.' : null), { people: done }); return yes('They wake.'); }
  if (kind === 'sleep') {
    for (const q of folk) { if (q.id === p.id || q.being || q.asleep || !w.conscious(q) || w.swimming(q) || q.carriedBy) continue; w.halt(q); if (q.act?.timer) w.store.cancel(q.act.timer); q.plan = []; w.onCancelMind(q.id); q.mind.need = false; leaveDesk(w, q); if (q.grip) letGo(w, q); if (!q.riding) q.seat = undefined; q.posture = 'lie'; q.anim = 'sleep'; q.asleep = true; const ms = 2 * HOUR; q.act = { step: { verb: 'sleep', minutes: ms / MINUTE }, startT: w.now, endT: w.now + ms, attempt: 0 }; q.act.timer = w.store.after(ms, 'act', { person: q.id }, 3); w.touch(q); done.push(q.id); }
    if (!done.length) return no('Nobody there is awake.'); fact(w, p, 'put ' + done.length + ' people to sleep', at, (q, name) => { const o = done.filter((x) => x !== q.id).slice(0, 3).map((x) => w.person(x)!).filter((x) => w.canSee(q, w.at(x), 40)); return done.includes(q.id) ? null : o.length ? cap(list(o.map((x) => w.nameFor(q, x)))) + (o.length > 1 ? ' sink' : ' sinks') + ' to the ground and sleep' + (o.length > 1 ? '' : 's') + '.' + hand(name) : null; }, { people: done }); return yes('They sleep.');
  }
  if (kind === 'mend') {
    let n = 0; const one = only?.thing, some = one ? w.assembly(one.id) : [...w.around(c, r)], ids = new Set(some.map((t) => t.id)); for (const t of some) if (t.wear > 0.01) { t.wear = 0; w.touchThing(t); n++; }
    for (const l of w.store.t.link.values()) if (ids.has(l.a) && (l.wear > 0.01 || l.strain > 0.5)) { l.wear = 0; l.strain = 0; w.store.touch('link', l.id); n++; } if (!one) for (const s of w.store.t.structure.values()) if (dist2(s.pos, c) <= r + Math.max(s.w, s.d) / 2 && s.wear > 0.01 && !s.kind.startsWith('ruin')) { s.wear = 0; w.store.touch('structure', s.id); n++; }
    if (!n) return no('Everything there is sound.'); fact(w, p, 'mended ' + n + ' things', at, (_q, name) => 'Cracks close and worn things are whole again.' + hand(name)); return yes('It is whole again.');
  }
  if (kind === 'grow') {
    let n = 0; const seen: Record<string, number> = {}; for (const l of [...w.store.t.plant.values()]) { if (only?.plant ? l.id !== only.plant.id : Math.hypot(l.x - c[0], l.z - c[2]) > r) continue; const was = l.growth, ripe = l.ripe, tree = ['pine', 'birch', 'stump'].includes(l.kind);
      if (tree) { if (l.kind !== 'stump' && l.growth >= 1) continue; for (let i = 0; i < 4 && l.growth < 1 || i < 1; i++) { l.ripeT = w.now; if (l.plantedT >= w.now) l.plantedT = w.now - 1; regrow(w, l); if (!w.store.t.plant.has(l.id)) break; } } else { if (l.ripe && l.growth >= 1) continue; l.ripeT = w.now; l.plantedT = Math.min(l.plantedT, w.now - 1); l.growth = 1; ripen(w, l.id); w.store.touch('plant', l.id); } if (l.growth !== was || l.ripe !== ripe) { n++; seen[l.kind] = (seen[l.kind] ?? 0) + 1; } }
    if (!n) return no('Nothing there has any growing left to do.'); fact(w, p, 'made ' + n + ' plants grow', at, (_q, name) => 'Plants shoot up and ripen while one looks: ' + list(Object.keys(seen).slice(0, 4)) + '.' + hand(name)); return yes('It has grown.');
  }
  let n = 0; const lit = kind === 'light';
  for (const t of only?.thing ? [only.thing] : w.around(c, r)) {
    const lantern = t.model === 'lantern' || t.model === 'lamp' && !t.device, hearth = t.model === 'hearth' || t.model === 'oven'; if (!lantern && !hearth || lantern && !!t.state?.lit === lit || hearth && ((t.state?.burning ?? 0) > 0) === lit) continue;
    if (lit && lantern && !((t.fuel ?? 0) > 0)) t.fuel = 60; if (lit && hearth && !((t.fuel ?? 0) > 0)) { const wood = [...w.around(t.pos, 4)].find((x) => x.model === 'firewood' && x.wet < 0.5); if (!wood) continue; t.fuel = wood.fuel ?? 6; w.destroy(wood, 'burned'); } t.state = { ...t.state, ...(lantern ? { lit: lit ? 1 : 0 } : { burning: lit ? 1 : 0 }) }; w.touchThing(t); n++;
  }
  if (lit && only?.thing && !n && only.thing.model === 'firewood' && only.thing.wet < 0.45) { ignite(w, c[0], c[2], 0.3, p.id); n++; } if (!lit) for (const x of w.store.t.cell.values()) if (x.fire > 0 && Math.hypot(x.x - c[0], x.z - c[2]) <= r + 2) { x.fire = 0; x.heat = Math.min(x.heat, 4); w.store.touch('cell', x.id); n++; }
  if (!n) return no(lit ? 'There is nothing there that could be lit.' : 'Nothing burns there.'); fact(w, p, (lit ? 'lit ' : 'put out ') + n + ' fires and lights', at, (_q, name) => (lit ? 'Lights and fires catch by themselves.' : 'Lights and fires go out all at once.') + hand(name)); return yes(lit ? 'They burn.' : 'They are out.');
}

export const TURNS: Record<Sky['sky'], string> = { clear: 'The clouds draw apart and the sky is clear.', rain: 'Clouds close over the sky and rain begins to fall.', snow: 'Clouds close over the sky and snow begins to fall.', storm: 'Clouds close over the sky, the wind rises and rain lashes down.', fog: 'Fog rises and closes in.', still: 'The wind drops to nothing.' };
function weather(w: World, p: Person, sky: Sky['sky'], hours: number): Came {
  const at = w.at(p), near = [...w.store.meta.sites].sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) / a.radius - Math.hypot(b.x - at[0], b.z - at[2]) / b.radius)[0], id = w.space.islandOf(at[0], at[2]), site = w.store.meta.sites.find((s) => s.id === id) ?? near; if (!site || Math.hypot(site.x - at[0], site.z - at[2]) > site.radius * 1.8) return no('There is no land under this sky.');
  w.store.meta.sky = [...(w.store.meta.sky ?? []).filter((s) => s.site !== site.id && s.untilT > w.now), { site: site.id, x: site.x, z: site.z, radius: site.radius, sky, fromT: w.now, untilT: w.now + Math.round(hours * HOUR) }].slice(-24);
  const told = new Set<Id>(); fact(w, p, 'turned the weather over ' + site.label + ' to ' + sky + ' for ' + hours + ' hours', at, (q, name) => { told.add(q.id); return (name ? name + ' raises both hands to the sky. ' : '') + TURNS[sky]; }, { cues: ['weather'] });
  for (const q of w.living()) { const b = w.at(q); if (told.has(q.id) || q.id === p.id || q.being || q.asleep || q.inside || Math.hypot(b[0] - site.x, b[2] - site.z) > site.radius * 1.5) continue; w.tell(q, TURNS[sky]); w.interrupt(q, 'something_unfamiliar'); } w.store.commit(); return yes(TURNS[sky]);
}

// ---------------------------------------------------------------- deeds
/** Steps of a mind rather than of hands, an end to a household, and a keyboard the visitor has under their own fingers. */
const APART = new Set<string>(['guess_word', 'remember', 'work', 'part', 'visit', 'click', 'type', 'press', 'scroll', 'terminal', 'open_file', 'save_file', 'publish', 'withdraw']);
/** What can be done while hanging in the air. */
const AIRBORNE = new Set<string>(['say', 'gesture', 'look', 'turn', 'wait', 'rest', 'sing', 'eat', 'read', 'write', 'put', 'give', 'take', 'hold', 'release', 'embrace', 'feed', 'strike', 'shoot', 'guard', 'use', 'open', 'close', 'unlock', 'lock']);
const FIELDS = ['target', 'other', 'text', 'manner', 'amount', 'minutes', 'bearing', 'label'] as const, INTIMATE = new Set(['household', 'child', 'care']);
export function deeds(w: World, p: Person): Deed[] {
  if (!w.conscious(p)) return []; const up = w.aloft(p) > 0.5;
  return (Object.keys(VERBS) as Verb[]).filter((v) => !APART.has(v) && (!up || AIRBORNE.has(v)) && VERBS[v].offered(w, p)).map((v) => { const d = VERBS[v], manners = v === 'propose' ? d.manners?.filter((x) => !INTIMATE.has(x)) : d.manners; return { verb: v, means: v === 'propose' ? 'Privately offer something to a person who may refuse: a trade, or anything else in words.' : d.means, fields: FIELDS.filter((f) => (d.fields as readonly string[]).includes(f)), ...(manners ? { manners: [...manners] } : {}) }; });
}
/** Only what the visitor can see or has in hand counts, whatever the page says. */
function known(w: World, p: Person, id: Id): boolean {
  const at = w.at(p); if (id === p.id) return true; const q = w.person(id); if (q) return w.canSee(p, w.at(q), 120); const t = w.thing(id); if (t) return shows(w, p, t, 120); const s = w.store.t.structure.get(id); if (s) return dist2(s.pos, at) < 160; const l = w.store.t.plant.get(id); if (l) return Math.hypot(l.x - at[0], l.z - at[2]) < 80; const o = w.store.t.offer.get(id); return o?.to === p.id && o.state === 'open';
}
export function stepFrom(w: World, p: Person, m: Extract<VisitorMessage, { type: 'deed' }>): Step | string {
  const d = deeds(w, p).find((x) => x.verb === m.verb); if (!d) return 'That is not possible now.'; const has = (f: Deed['fields'][number]): boolean => d.fields.includes(f), s = { verb: d.verb } as Step, up = w.aloft(p);
  for (const f of ['target', 'other'] as const) { const id = m[f]; if (!id || !has(f)) continue; if (!known(w, p, id)) return 'You cannot see that from here.'; const at = w.person(id) ? w.at(w.person(id)!) : w.thing(id) ? w.posOfThing(w.thing(id)!) : undefined; if (at && !['say', 'gesture', 'look', 'turn', 'shoot'].includes(d.verb) && Math.abs(at[1] - w.at(p)[1]) > (up > 0.5 ? 2.2 : 3) * Math.max(1, w.lasting.get(p.id)?.size ?? 1) && VERBS[d.verb as Verb].reach) return 'It is out of reach from up here.'; s[f] = raw(id); }
  if (m.manner !== undefined && has('manner')) { if (d.manners && !d.manners.includes(m.manner)) return 'It cannot be done that way.'; s.manner = m.manner; } if (m.text !== undefined && has('text')) s.text = m.text; if (m.label !== undefined && has('label')) s.label = m.label;
  if (m.amount !== undefined && has('amount')) s.amount = clamp(m.amount, -100, 100); if (m.minutes !== undefined && has('minutes')) s.minutes = clamp(m.minutes, 0.05, 480); if (m.bearing !== undefined && has('bearing')) s.bearing = ((m.bearing % 360) + 360) % 360;
  if (d.verb === 'answer') { const o = w.store.t.offer.get(m.target ?? ''); if (!o) return 'There is no such offer any more.'; if (INTIMATE.has(o.kind) && s.manner !== 'decline') return 'That is not something you can agree to.'; }
  // Whatever is let go in the air falls.
  if (up > 0.5 && d.verb === 'put' && !m.other) { const t = w.thing(m.target); if (t?.held?.person !== p.id) return 'You are not holding that.'; const at = w.at(p), f = forward(p.yaw); w.place(t, [at[0] + f[0] * 0.7, at[1] + 0.8, at[2] + f[1] * 0.7]); return ''; } if (up > 0.5 && d.verb === 'release' && p.grip) { lower(w, p); return ''; }
  return s;
}
export const draftId = (): Id => newId('pw');
