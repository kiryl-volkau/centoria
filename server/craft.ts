// Hands at work: gardens, the shore, everyday crafts, mending, raising huts, burying the dead and keeping order.
// Known household things only. Whatever else people think of, they put together themselves from pieces.
import { DAY, HOUR, MINUTE, SECOND, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import { CHUNK_SIZE } from '../shared/units.ts';
import { COVER, type Anim, type Material, type ThingModel } from '../shared/scene.ts';
import type { Step } from '../shared/mind.ts';
import type { Link, Person, Plant, Site, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Pad } from './terrain.ts';
import { PRESETS, extents } from './catalog.ts';
import { CROPS, rise as lift } from './found.ts';
import { consume, floating, gap, join, practise, practised, spawn, topOf } from './matter.ts';
import { joinShores, piers, whichShore } from './crossing.ts';
import { fullName } from './names.ts';
import { current } from './nature.ts';
import { HOMES, VERBS, arrive, cap, closed, fireNear, personOf, placeOf, reachable, resolve, stacked, thingOf, toiled, travel, waterNear, type Begin, type VerbDef } from './verbs.ts';
import { befriend, fleece, udder } from './animals.ts';
import { feel } from './ties.ts';
import { tail } from './gifts.ts';
import { wildNear } from './land.ts';
import { MASTERY, artOf, boon, entry, improve, knows, learnArt } from './arts.ts';
import { finishOf, hasty, paceOfWork } from './wits.ts';
import { MUSIC } from './music-switch.ts';
import { isWorked } from './shaping.ts';
import { DWELLING } from '../shared/works.ts';
import { chance, clamp, dist2, fromBearing, hash, list, newId, quatInv, rotate, sub, turn, yawOf, yawQuat, yawTowards } from './util.ts';
import { TENDER } from './money-switch.ts';

/** Steps continue themselves in short stretches, so that nobody is lost to one task for hours. */
interface Go extends Step { tries?: number; plot?: [number, number, number]; stage?: 'carry' | 'dig' }

// ---------------------------------------------------------------- small helpers
const who = (w: World, q: Person, p: Person): string => cap(w.nameFor(q, p));
const say = (w: World, p: Person, kind: string, filter: 'people' | 'work' | 'knowledge' | 'health' | 'places', text: string, seen: (q: Person) => string | null, o: { things?: Id[]; people?: Id[]; sound?: number; sight?: number; salience?: number; cues?: string[]; work?: Id } = {}): number =>
  w.happen({ kind, filter, text, people: [p.id, ...(o.people ?? [])], pos: w.at(p), ...(o.things ? { things: o.things } : {}), ...(o.work ? { work: o.work } : {}) }, { sight: o.sight ?? 25, ...(o.sound ? { sound: o.sound } : {}), tell: (q, visible) => (visible ? seen(q) : null), ...(o.salience ? { salience: o.salience } : {}), ...(o.cues ? { cues: o.cues } : {}) });
const able = (w: World, p: Person, age = 6): boolean => w.conscious(p) && !p.carriedBy && !p.riding && !w.swimming(p) && w.age(p) >= age;
/** World time for work of so many minutes by these hands. A visitor's own time is real, so theirs is short. */
const time = (w: World, p: Person, minutes: number, skill?: string): number => (p.visitor ? clamp(minutes * 0.35, 2.5, 14) * SECOND : Math.round((minutes * MINUTE * (1.2 - 0.5 * (skill ? practised(p, skill) : 0.4))) / clamp(w.strength(p), 0.35, 1.2)));
const plantsBy = (w: World, at: Vec3, r: number, ok: (l: Plant) => boolean): Plant[] => { wildNear(w, at[0], at[2], r); return w.store.plots.about(at[0], at[2], r, (l) => Math.abs(l.x - at[0]) < r && Math.abs(l.z - at[2]) < r && Math.hypot(l.x - at[0], l.z - at[2]) < r && ok(l)); };
const siteOf = (w: World, p: Person): Site | undefined => { const a = w.at(p), land = w.space.islandOf(a[0], a[2]) ?? p.island; return w.store.meta.sites.find((s) => s.id === land); };
/** Not somebody else's belongings, and not kept in somebody else's home. */
export function ours(w: World, p: Person, t: Thing): boolean {
  if (t.restricted || t.lock?.locked || t.special?.kind === 'guarded') return false; const o = t.owner && t.owner !== p.id ? w.person(t.owner) : undefined; if (o?.alive && (o.home !== p.home || !o.home)) return false;
  if (t.held) return t.held.person === p.id; const at = w.posOfThing(t), st = w.space.insideOf(at[0], at[2]); if (!st || st.id === p.home || !(st.household || DWELLING.has(st.kind))) return true; return !w.humans().some((q) => q.home === st.id);
}
/** Walk a little if the work lies further off. Comes back to the same step after arriving. */
function reach(w: World, p: Person, s: Go, x: number, z: number, near: number): Begin | string | undefined {
  if (Math.hypot(w.at(p)[0] - x, w.at(p)[2] - z) <= near) return undefined; if (p.visitor) return 'You have to go closer. It lies ' + w.where(p, [x, 0, z]) + '.'; if ((s.tries ?? 0) > 3) return 'You cannot get close enough.';
  const pts = w.space.route(w.at(p), { x, z }, Math.max(0.9, near * 0.75)); return pts?.length ? { ms: travel(w, p, pts), data: { again: { ...s, tries: (s.tries ?? 0) + 1 } } } : 'You see no way to get there.';
}
const arrived = (w: World, p: Person, d: Record<string, unknown> | undefined): boolean => { if (!d?.again) return false; arrive(w, p); p.plan.unshift(d.again as Step); return true; };
const face = (w: World, p: Person, x: number, z: number): void => { const a = w.at(p); if (!p.visitor && Math.hypot(x - a[0], z - a[2]) > 0.1) p.yaw = yawTowards(x - a[0], z - a[2]); };

// ---------------------------------------------------------------- material
type Stuff = 'timber' | 'wood' | 'cloth' | 'hide' | 'fibre' | 'tie' | 'clay' | 'stone' | 'cover' | 'sheets' | 'iron' | 'ore';
const WOOD = new Set<Material>(['pine', 'driftwood']);
const fibrous = (t: Thing): boolean => t.model === 'rope' && (t.special?.kind === 'fibre' || /fibre|flax|reed/.test(t.name));
const longest = (t: Thing): number => Math.max(...extents(t.shape));
const IS: Record<Stuff, (t: Thing) => boolean> = {
  timber: (t) => ['log', 'plank', 'part'].includes(t.model) && WOOD.has(t.material) && longest(t) > (t.model === 'log' ? 0.34 : 0.6),
  wood: (t) => ['log', 'plank', 'part', 'offcut', 'firewood'].includes(t.model) && WOOD.has(t.material),
  cloth: (t) => t.model === 'cloth', hide: (t) => t.model === 'cloth' && t.material === 'leather', fibre: fibrous, tie: (t) => (t.model === 'rope' && t.special?.kind !== 'net') || t.model === 'cord_reel',
  clay: (t) => t.material === 'clay' && !t.holds && !RAW.has(t.model), stone: (t) => t.model === 'boulder' && t.material === 'stone' && t.mass < 260 && !t.special,
  cover: (t) => fibrous(t) || t.model === 'cloth' || t.model === 'firewood' && /branch/.test(t.name) || t.material === 'fiber' && t.model === 'part', sheets: (t) => t.model === 'sheet' && !t.text && (t.portions ?? 0) > 0,
  iron: (t) => t.model === 'part' && t.material === 'iron', ore: (t) => t.special?.kind === 'ore',
};
const RAW = new Set<ThingModel>(['jar', 'pot', 'bowl']);
const CALLED: Record<Stuff, string> = { timber: 'timber', wood: 'wood', cloth: 'cloth', hide: 'leather', fibre: 'flax or reeds', tie: 'rope or cord', clay: 'clay', stone: 'stone', cover: 'reeds, branches or cloth', sheets: 'paper', iron: 'iron', ore: 'bog ore' };
/** Fibre, cord and paper are counted in portions, everything else in kilograms. */
const measured = (k: Stuff): boolean => k === 'fibre' || k === 'tie' || k === 'sheets';
const size = (t: Thing, k: Stuff): number => (measured(k) ? t.portions ?? 0 : t.mass);
/** Free pieces of one kind, those in hand first, then small leftovers, then whatever lies nearest. */
function pieces(w: World, p: Person, k: Stuff, at: Vec3, r: number): Thing[] {
  const tied = new Set<Id>(); for (const l of w.store.t.link.values()) { tied.add(l.a); if (l.b) tied.add(l.b); }
  const ok = (t: Thing): boolean => !t.fixed && !t.text && !t.device && !t.keyOf && !t.attached && !isWorked(t) && !tied.has(t.id) && IS[k](t) && (!!t.held || reachable(w, t)) && ours(w, p, t), rank = (t: Thing): number => (t.held ? -100 : 0) + dist2(w.posOfThing(t), at) + (t.model === 'log' ? 3 : t.model === 'cord_reel' ? 1 : 0) + (k === 'cover' && t.model === 'cloth' ? 6 : 0);
  return [...w.held(p), ...w.around(at, r)].filter(ok).sort((a, b) => rank(a) - rank(b));
}
const supply = (w: World, p: Person, k: Stuff, at: Vec3, r: number): number => pieces(w, p, k, at, r).reduce((n, t) => n + size(t, k), 0);
/** Use up material by mass. What is left of a piece stays as a smaller piece. */
function spend(w: World, p: Person, k: Stuff, want: number, at: Vec3, r: number): number {
  let left = want;
  for (const t of pieces(w, p, k, at, r)) {
    if (left <= 1e-6) break; if (measured(k)) { left -= consume(w, t, Math.min(left, t.portions ?? 0)); continue; }
    if (t.mass <= left * 1.03 + 0.05) { left -= t.mass; w.destroy(t, 'used up'); continue; }
    const f = 1 - left / t.mass, s = t.shape; t.mass *= f; if (t.fuel) t.fuel *= f; left = 0;
    if (s.type === 'sphere') t.shape = { type: 'sphere', radius: s.radius * Math.cbrt(f) }; else if (t.model === 'firewood') stacked(w, t);
    else if (s.type === 'cylinder') t.shape = { type: 'cylinder', radius: s.radius, length: s.length * f }; else { const e: Vec3 = [...s.size], i = e.indexOf(Math.max(...e)); e[i]! *= f; t.shape = { type: 'box', size: e }; }
    if (longest(t) < 0.14 && t.mass < 0.3) w.destroy(t, 'used up'); else { if (!t.held && !t.inside) w.physics.sync(t.id, true); w.touchThing(t); }
  }
  return want - Math.max(0, left);
}
/** Whoever works with round timber, clay or stones chocks them first, or they would roll off down the slope. */
function chock(w: World, p: Person, at: Vec3, r: number): void { for (const id of [...w.physics.awake]) { const t = w.thing(id); if (t && (t.model === 'log' || t.model === 'clay_lump' || t.model === 'boulder') && dist2(t.pos, at) < r && !floating(w, t) && Math.hypot(...w.physics.velocity(id)) < 2.5 && t.pos[1] - w.space.ground(t.pos[0], t.pos[2]) < extents(t.shape)[1] * 1.5 + 0.1 && ours(w, p, t)) { w.physics.setVelocity(id, [0, 0, 0]); w.physics.rest(id); } } }
const lacking = (k: Stuff, need: number, have: number, short = false): string => 'You need ' + (measured(k) ? need > 1 ? 'more ' : 'some ' : 'about ' + Math.max(0.1, need).toFixed(need < 3 ? 1 : 0) + ' kilograms of ') + CALLED[k] + (have > 0 ? '. There is not enough here.' : short ? '. The pieces here are too short.' : '. There is none here.');
function toolFor(w: World, p: Person, models: ThingModel[], r = 7): Thing | undefined { return w.held(p).find((t) => models.includes(t.model)) ?? [...w.around(w.at(p), r)].find((t) => models.includes(t.model) && reachable(w, t) && ours(w, p, t)); }

// ---------------------------------------------------------------- putting results down
/** A clear bit of floor near a person where something of this size can stand. */
function clearSpot(w: World, p: Person, a: number, b: number, most = 7): [number, number] | undefined {
  const at = w.at(p), room = w.space.insideOf(at[0], at[2])?.id, r = Math.hypot(a, b) / 2;
  for (let d = Math.max(0.75, r * 0.9); d < most; d += 0.45) for (let k = 0; k < 14; k++) {
    const x = at[0] + Math.cos(k * 0.449 - p.yaw) * d, z = at[2] + Math.sin(k * 0.449 - p.yaw) * d; if (w.space.insideOf(x, z)?.id !== room) continue;
    let ok = true; for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const) if (w.space.footing(x + (i * a) / 2, z + (j * b) / 2) % 2 !== 1 || w.space.insideOf(x + (i * a) / 2, z + (j * b) / 2)?.id !== room) { ok = false; break; }
    if (ok && ![...w.around([x, 0, z], r + 1.3)].some((t) => !t.inside && Math.hypot(t.pos[0] - x, t.pos[2] - z) < r * 0.85 + longest(t) * 0.42)) return [x, z];
  }
  return undefined;
}
/** Bring a finished thing into the world: into the hands when it fits, onto the floor when it does not. */
function yieldUp(w: World, p: Person, model: ThingModel, extra: Partial<Thing>, o: { hands?: boolean } = {}): Thing {
  const at = w.at(p), t = spawn(w, model, [at[0], at[1] + 1, at[2]], { madeBy: p.id, wear: 0, ...extra }), e = extents(t.shape), slot = o.hands === false ? undefined : w.freeSlot(p, t); if (slot && t.mass < 9 && !t.fixed) { w.hold(p, t, slot); return t; }
  const flat: [number, number] = PRESETS[model].upright ? [e[1], e[2]] : [e[0], e[2]], s = clearSpot(w, p, ...flat) ?? w.space.stand(at[0], at[2], 5) ?? [at[0], at[2]]; w.place(t, [s[0], w.space.ground(s[0], s[1]) + lift(t) + 0.01, s[1]], PRESETS[model].upright ? t.quat : yawQuat(p.yaw)); return t;
}
/** Food joins an equal stack at hand, so that stores stay in few heaps. */
function stack(w: World, p: Person, name: string, n: number, days: number, extra: Partial<Thing> = {}): Thing {
  const same = [...w.held(p), ...w.around(w.at(p), 3)].find((t) => t.model === 'food' && t.name === name && (t.held || reachable(w, t)) && ours(w, p, t) && (t.portions ?? 0) < 60), until = w.now + days * DAY;
  if (same) { const had = same.portions ?? 0; same.spoilT = Math.round(((same.spoilT ?? until) * had + until * n) / (had + n || 1)); same.portions = had + n; same.mass += 0.35 * n; w.touchThing(same); return same; }
  return yieldUp(w, p, 'food', { name, portions: n, mass: 0.2 + 0.35 * n, shape: { type: 'box', size: [0.28, 0.2, 0.24] }, spoilT: until, ...extra });
}
const foodBy = (w: World, p: Person, ok: (t: Thing) => boolean, r = 4): Thing | undefined => [...w.held(p), ...w.around(w.at(p), r)].filter((t) => t.model === 'food' && (t.portions ?? 0) >= 1 && ok(t) && (t.held || reachable(w, t)) && ours(w, p, t)).sort((a, b) => (b.portions ?? 0) - (a.portions ?? 0))[0];
const fresh = (w: World, t: Thing): boolean => !t.spoilT || t.spoilT > w.now;

// ---------------------------------------------------------------- the garden
const BEDS = new Set<Plant['kind']>(['greens', 'roots', 'grain', 'flax']);
const tendable = (w: World, p: Person, at = w.at(p)): Plant[] => plantsBy(w, at, 5.5, (l) => BEDS.has(l.kind) && !l.ripe && (l.soil ?? -1e12) < w.now - 7 * HOUR);
VERBS.tend = { means: 'Water, weed and hoe the crops around you.', fields: ['target', 'minutes'], reach: 2.4, offered: (w, p) => able(w, p, 4) && !p.inside && tendable(w, p).length > 0,
  begin(w, p, s) {
    if (!able(w, p, 4)) return 'You cannot do that like this.'; const n = tendable(w, p).length; if (!n) return plantsBy(w, w.at(p), 5.5, (l) => BEDS.has(l.kind)).length ? 'These beds need nothing more for now.' : 'Nothing is growing here that needs you.';
    const l = w.store.t.plant.get(resolve(p, s.target) ?? ''); if (l) face(w, p, l.x, l.z); return { ms: time(w, p, clamp(s.minutes ?? 5 + n * 1.2, 2, 90), 'growing'), anim: toolFor(w, p, ['hoe', 'spade'], 3) ? 'hoe' : 'harvest', data: { worth: clamp(s.minutes ?? 5 + n * 1.2, 2, 90) } };
  },
  finish(w, p, _s, a) {
    const beds = tendable(w, p).sort((x, y) => (x.soil ?? 0) - (y.soil ?? 0)).slice(0, clamp(Math.round(3 + (a.data!.worth as number) * 1.1), 3, 18)); if (!beds.length) return 'Nothing here needs you any more.';
    const hoe = toolFor(w, p, ['hoe', 'spade'], 3), vessel = [...w.held(p), ...w.around(w.at(p), 7)].find((t) => ['jar', 'bucket', 'barrel', 'bowl', 'pot'].includes(t.model) && (t.state?.fill ?? 0) > 0.03 && ours(w, p, t)), site = siteOf(w, p), dry = (site?.wetness ?? 0.4) < 0.4, skill = 0.7 + 0.6 * practised(p, 'growing');
    let watered = 0, more = 0;
    for (const l of beds) {
      const c = CROPS[l.kind]!, wet = dry && !!vessel && (vessel.state?.fill ?? 0) > 0; if (wet) { const big = vessel.model === 'barrel' ? 0.008 : 0.03; vessel.state = { ...vessel.state, fill: clamp(vessel.state!.fill! - big, 0, 1) }; watered++; }
      const k = skill * (hoe ? 1.15 : 0.9) * (dry ? (wet ? 1.6 : 0.6) : 1), least = l.plantedT + c.days * DAY * 0.65, to = Math.round(Math.max(least, w.now + MINUTE, l.ripeT - 0.05 * c.days * DAY * k));
      if (to < l.ripeT) { l.ripeT = to; w.store.at(to, 'ripe', { plant: l.id }, 6); } const was = l.scale; l.scale = Math.min(1.45, l.scale + 0.05 * k); if (was < 1.25 && l.scale >= 1.25 && l.yields < c.yields + 1) { l.yields++; more++; } l.soil = w.now; w.store.touch('plant', l.id);
    }
    if (vessel && watered) { w.touchThing(vessel); if (vessel.held) toiled(w, p, 'water'); } if (hoe) { hoe.wear = clamp(hoe.wear + 0.002, 0, 1); w.touchThing(hoe); } practise(w, p, 'growing', 1);
    say(w, p, 'crops.tended', 'work', p.name + ' tended ' + beds.length + ' plants' + (watered ? ' and watered them' : ''), (q) => who(w, q, p) + (watered ? ' is watering the beds.' : ' is weeding the beds.'));
    return more ? 'The plants stand strong. There will be more to bring in.' : watered ? 'The soil is dark and loose again.' : dry ? 'The weeds are out, but the soil is dry.' : 'The beds are clean.';
  } };

// ---------------------------------------------------------------- the shore
/** Fish near one coast. The stock grows back and the season sets how much there can be. */
type Coast = Site;
const SHOAL = 40;
function shoal(w: World, s: Coast): number { const cal = w.store.meta.calendar, d = dateOf(w.now, cal), part = (d.day - 1 + d.dayFraction) / cal.daysPerYear, rich = 0.8 + 0.35 * Math.sin((part - 0.1) * Math.PI * 2), most = SHOAL * rich; return clamp((s.fish ?? most * 0.8) + ((w.now - (s.fishT ?? w.now)) / DAY) * 20 * rich, 0, most); }
export function waterBy(w: World, at: Vec3, r = 7, deep = 0.4): [number, number] | undefined { for (let d = 0.6; d <= r; d += 0.8) for (let k = 0; k < 16; k++) { const x = at[0] + Math.cos(k * 0.3927) * d, z = at[2] + Math.sin(k * 0.3927) * d; if (w.terrain.height(x, z) < w.space.surface(x, z) - deep) return [x, z]; } return undefined; }
const net = (t: Thing): boolean => t.special?.kind === 'net';
VERBS.fish = { means: 'Fish from the shore or a pier with a rod or net, or feel for shellfish with bare hands.', fields: ['minutes'], offered: (w, p) => able(w, p, 5) && !p.inside && !!waterBy(w, w.at(p), 9),
  begin(w, p, s) {
    if (!able(w, p, 5)) return 'You cannot fish like this.'; const at = w.at(p), to = waterBy(w, at); if (!to) { const far = waterBy(w, at, 45); if (!far) return 'There is no water near enough.'; const l = Math.hypot(far[0] - at[0], far[1] - at[2]), b = w.space.straight(at, [(far[0] - at[0]) / l, (far[1] - at[2]) / l], l, false); return reach(w, p, s, b.x, b.z, 2.5) ?? 'You cannot get down to the water here.'; }
    face(w, p, to[0], to[1]); const gear = [...w.held(p), ...w.around(at, 4)].find((t) => (t.model === 'fishing_rod' || net(t)) && ours(w, p, t)), m = clamp(s.minutes ?? 45, 5, 180);
    return { ms: p.visitor ? time(w, p, m) : m * MINUTE, anim: gear ? 'fish' : 'harvest', data: { gear: gear?.id, worth: p.visitor ? 45 : m } };
  },
  finish(w, p, _s, a) {
    if (arrived(w, p, a.data)) return; const at = w.at(p), site = siteOf(w, p) as Coast | undefined, gear = w.thing(a.data!.gear as Id | undefined), hours = (a.data!.worth as number) / 60; if (!waterBy(w, at, 8)) return 'The water has drawn back.';
    const skill = practised(p, 'fishing'), air = w.weather.at(w.now, at[0], at[2]), light = w.weather.daylight(w.now), luck = chance(p.id, w.now, 'bite'); practise(w, p, 'fishing', 1 + hours);
    if (!gear) {
      const left = clamp((site?.shell ?? 12) + ((w.now - (site?.shellT ?? w.now)) / DAY) * 8, 0, 12), n = Math.min(Math.floor(hours * (2.2 + 2 * skill) * (w.space.tide < 0 ? 1.4 : 0.8) + luck), Math.floor(left)); if (site) { site.shell = left - n; site.shellT = w.now; } if (n <= 0) return left < 1 ? 'The rocks have been picked bare for now.' : 'Your hands find nothing but weed and sand.';
      stack(w, p, 'shellfish', n, 1.5); w.store.emit({ kind: 'food.gathered', filter: 'work', text: p.name + ' found ' + n + ' portions of shellfish by hand', people: [p.id], pos: at }); return 'You pry loose ' + (n > 1 ? n + ' portions' : 'a portion') + ' of shellfish.';
    }
    const have = site ? shoal(w, site) : 16, rate = (net(gear) ? 6.5 : 4) * (0.6 + 0.9 * skill) * (air.windSpeed > 11 ? 0.45 : 1) * (air.rain > 0.02 && air.rain < 0.5 ? 1.2 : 1) * (light > 0.08 && light < 0.5 ? 1.4 : light <= 0.08 ? 0.6 : 1) * Math.sqrt(have / SHOAL), n = Math.min(Math.floor(have), Math.floor(rate * hours + luck)); if (site) { site.fish = have - n; site.fishT = w.now; }
    gear.wear = clamp(gear.wear + 0.006 * hours, 0, 1); w.touchThing(gear); if (n <= 0) return have < 4 ? 'The water is empty. This shore needs time.' : air.windSpeed > 11 ? 'The wind drags the line about and nothing bites.' : 'Nothing bites.';
    stack(w, p, 'fresh fish', n, 2); say(w, p, 'food.fished', 'work', p.name + ' caught ' + n + ' portions of fish', (q) => who(w, q, p) + ' lands a catch.'); return 'You land ' + (n > 1 ? 'fish enough for ' + n + ' portions' : 'one good fish') + '.';
  } };

// ---------------------------------------------------------------- making everyday things
/** What a maker leaves of themselves in a finished piece, from mastery.ts. */
export const FINISHED: { by?: (w: World, p: Person, t: Thing, skill: string) => void } = {};
interface Craft {
  /** First the plain name, then other words for it. */
  names: string[]; skill: string; minutes: number; anim: Anim; age?: number;
  need?: Partial<Record<Stuff, number>>; tool?: ThingModel[]; at?: 'loom' | 'fire' | 'water' | 'anvil';
  model?: ThingModel; extra?: Partial<Thing>; clay?: boolean;
  /** Anything else that has to be there. Returns what is missing. */
  check?(w: World, p: Person, s: Step): string | undefined;
  done?(w: World, p: Person, s: Step): string;
}
const box = (x: number, y: number, z: number): Thing['shape'] => ({ type: 'box', size: [x, y, z] });
const BLADE: ThingModel[] = ['knife', 'axe', 'handsaw', 'saw'], SAW: ThingModel[] = ['handsaw', 'saw', 'axe'], SEW: ThingModel[] = ['needle', 'knife'];
const DYES: Record<string, string> = { red: '#8f3d35', blue: '#3f5f85', green: '#4f6b48', yellow: '#b8963f', brown: '#6d5038', grey: '#77797a', gray: '#77797a', white: '#d8d2c2', black: '#33343a', orange: '#b06a3a', purple: '#6a4d78', pink: '#b5828a' };
const helpTo = (w: World, p: Person, s: Step): Person | undefined => { const q = personOf(w, p, s.target); return q?.alive && dist2(w.at(q), w.at(p)) < 4 ? q : undefined; };
/** To play on. Their size and matter give the sound, see toneOf in shared/music.ts. */
const INSTRUMENTS: Craft[] = [
  { names: ['lute'], model: 'lute', skill: 'joining', minutes: 260, anim: 'saw', need: { timber: 2, wood: 0.8, tie: 2 }, tool: BLADE, age: 14 },
  { names: ['harp', 'lyre'], model: 'harp', skill: 'joining', minutes: 300, anim: 'saw', need: { timber: 4, tie: 4 }, tool: BLADE, age: 14 },
  { names: ['fiddle'], model: 'fiddle', skill: 'joining', minutes: 280, anim: 'saw', need: { timber: 1, wood: 0.8, tie: 2, hide: 0.05 }, tool: BLADE, age: 15 },
  { names: ['hand drum', 'drum', 'tambourine'], model: 'handdrum', skill: 'joining', minutes: 90, anim: 'bind', need: { wood: 0.6, hide: 0.25, tie: 1 }, tool: BLADE },
  { names: ['wooden horn', 'blowing horn', 'horn'], model: 'horn', skill: 'joining', minutes: 110, anim: 'saw', need: { timber: 1.2, tie: 1 }, tool: BLADE, extra: { name: 'a wooden horn', material: 'pine', shape: { type: 'cylinder', radius: 0.05, length: 0.9 }, mass: 0.9 } },
  { names: ['speaker box', 'speaker'], model: 'speaker', skill: 'wiring', minutes: 120, anim: 'bind', need: { wood: 0.5, hide: 0.05, iron: 0.1 }, tool: BLADE, age: 14, extra: { device: { kind: 'speaker', wiring: 0 } } },
  { names: ['hand bell'], model: 'handbell', skill: 'smithing', minutes: 120, anim: 'hammer', need: { iron: 0.4, wood: 0.1 }, tool: ['hammer'], at: 'anvil', age: 14, extra: { material: 'iron' } },
];
const CRAFTS: Craft[] = [
  { names: ['stool'], model: 'stool', skill: 'joining', minutes: 55, anim: 'saw', need: { timber: 5 }, tool: SAW },
  { names: ['bench', 'seat'], model: 'bench', skill: 'joining', minutes: 80, anim: 'saw', need: { timber: 14 }, tool: SAW },
  { names: ['table'], model: 'table', skill: 'joining', minutes: 150, anim: 'saw', need: { timber: 24 }, tool: SAW, extra: { shape: box(1.4, 0.75, 0.8), mass: 24 } },
  { names: ['shelf', 'shelves', 'rack'], model: 'shelf', skill: 'joining', minutes: 120, anim: 'saw', need: { timber: 22 }, tool: SAW, extra: { shape: box(1.2, 1.5, 0.34), mass: 22, holds: 20, fixed: false } },
  { names: ['bed'], model: 'bed', skill: 'joining', minutes: 180, anim: 'saw', need: { timber: 30, tie: 4 }, tool: SAW, extra: { mass: 31, fixed: false } },
  { names: ['cot', 'cradle', 'crib'], model: 'cot', skill: 'joining', minutes: 120, anim: 'saw', need: { timber: 12, tie: 2 }, tool: SAW, extra: { mass: 12, fixed: false } },
  { names: ['chest'], model: 'chest', skill: 'joining', minutes: 140, anim: 'saw', need: { timber: 18 }, tool: SAW, extra: { mass: 18 } },
  { names: ['box', 'small box'], model: 'box', skill: 'joining', minutes: 45, anim: 'saw', need: { wood: 1.6 }, tool: BLADE },
  { names: ['crate'], model: 'crate', skill: 'joining', minutes: 60, anim: 'hammer', need: { timber: 9 }, tool: SAW },
  { names: ['bucket', 'pail'], model: 'bucket', skill: 'joining', minutes: 75, anim: 'hammer', need: { wood: 1.8, tie: 1 }, tool: BLADE, extra: { state: { fill: 0 } } },
  { names: ['hoop'], model: 'hoop', skill: 'joining', minutes: 35, anim: 'bind', need: { wood: 0.6, tie: 1 }, tool: BLADE },
  { names: ['flute', 'pipe'], model: 'flute', skill: 'joining', minutes: 60, anim: 'reach', need: { wood: 0.1 }, tool: ['knife'] },
  ...(MUSIC.on ? INSTRUMENTS : []),
  { names: ['broom'], model: 'broom', skill: 'joining', minutes: 25, anim: 'bind', need: { wood: 0.6, fibre: 1 } },
  { names: ['fishing rod', 'rod'], model: 'fishing_rod', skill: 'joining', minutes: 40, anim: 'bind', need: { wood: 0.4, tie: 2 }, tool: BLADE },
  { names: ['tool handle', 'handle', 'handles'], model: 'part', skill: 'joining', minutes: 25, anim: 'saw', need: { wood: 0.7 }, tool: BLADE, extra: { name: 'a tool handle', shape: { type: 'cylinder', radius: 0.018, length: 0.95 }, mass: 0.6 } },
  { names: ['wooden bowl'], model: 'bowl', skill: 'joining', minutes: 45, anim: 'reach', need: { wood: 0.5 }, tool: ['knife'], extra: { name: 'a wooden bowl', material: 'pine', mass: 0.25 } },
  // A bored log with a plunger and a trough before it. It draws water up a man's height four times over and no further, so it stands on low ground.
  { names: ['pump', 'water pump'], model: 'barrel', skill: 'joining', minutes: 240, anim: 'hammer', need: { timber: 14, tie: 3 }, tool: SAW, age: 15, check: (w, p) => { const a = w.at(p); return p.inside ? 'There is a floor here.' : w.terrain.height(a[0], a[2]) > 7.2 ? 'The water lies too deep under this ground.' : [...w.around(a, 12)].some((t) => t.special?.kind === 'pump') ? 'A pump stands here already.' : undefined; }, extra: { name: 'a wooden pump with a trough', material: 'pine', mass: 30, fixed: true, special: { kind: 'pump', data: {} }, state: { fill: 0 } } },
  { names: ['firewood', 'split wood', 'kindling'], skill: 'timber', minutes: 25, anim: 'chop', need: { timber: 16 }, tool: ['axe', 'handsaw', 'saw'], done: (w, p) => { for (let i = 0; i < 2; i++) yieldUp(w, p, 'firewood', { fuel: 8, wet: 0.15 }, { hands: false }); return 'Two bundles lie ready to burn.'; } },
  { names: ['lantern', 'lamp', 'light'], model: 'lantern', skill: 'smithing', minutes: 70, anim: 'hammer', need: { wood: 0.6, tie: 1 }, tool: ['knife', 'hammer'], extra: { name: 'a wooden lantern', material: 'pine', mass: 0.6, fuel: 10, state: { lit: 0 } } },
  { names: ['jar', 'jug', 'water jar'], model: 'jar', skill: 'shaping', minutes: 70, anim: 'knead', need: { clay: 5.5 }, clay: true, extra: { state: { fill: 0 } } },
  { names: ['cooking pot', 'pot'], model: 'pot', skill: 'shaping', minutes: 60, anim: 'knead', need: { clay: 3.2 }, clay: true, extra: { name: 'a clay pot', mass: 2.8 } },
  { names: ['bowl', 'cup', 'dish'], model: 'bowl', skill: 'shaping', minutes: 30, anim: 'knead', need: { clay: 0.5 }, clay: true },
  { names: ['basket'], model: 'basket', skill: 'weaving', minutes: 60, anim: 'weave', need: { fibre: 3 } },
  { names: ['egg basket', 'nest basket'], model: 'egg_basket', skill: 'weaving', minutes: 35, anim: 'weave', need: { fibre: 2 }, extra: { state: { fill: 0 } } },
  { names: ['rope', 'cord', 'line'], model: 'rope', skill: 'weaving', minutes: 45, anim: 'weave', need: { fibre: 4 }, extra: { portions: 14, mass: 1.6 } },
  { names: ['net', 'fishing net'], model: 'rope', skill: 'weaving', minutes: 120, anim: 'weave', need: { tie: 8 }, extra: { name: 'a net', special: { kind: 'net', data: {} }, mass: 1.4 } },
  { names: ['cloth', 'linen'], model: 'cloth', skill: 'weaving', minutes: 110, anim: 'weave', need: { fibre: 4 }, at: 'loom' },
  { names: ['blanket'], model: 'blanket', skill: 'weaving', minutes: 70, anim: 'weave', need: { cloth: 1.4 }, tool: SEW },
  { names: ['doll'], model: 'doll', skill: 'weaving', minutes: 45, anim: 'reach', need: { cloth: 0.3 }, tool: SEW },
  { names: ['ball'], model: 'ball', skill: 'weaving', minutes: 30, anim: 'bind', need: { cloth: 0.4, tie: 1 }, extra: { name: 'a ball of cloth', material: 'cloth', mass: 0.35, shape: { type: 'sphere', radius: 0.1 } } },
  { names: ['garment', 'clothes', 'dress', 'coat', 'shirt', 'cloak', 'tunic'], skill: 'weaving', minutes: 120, anim: 'reach', need: { cloth: 1.2 }, tool: ['needle'], done(w, p, s) {
    const q = helpTo(w, p, s) ?? p, words = ((s.text ?? '') + ' ' + (s.label ?? '') + ' ' + (s.manner ?? '')).toLowerCase(), said = Object.keys(DYES).filter((c) => words.includes(c)).sort((x, y) => words.indexOf(x) - words.indexOf(y)).map((c) => DYES[c]!), all = Object.values(DYES), main = said[0] ?? all[hash(p.id, w.now) % all.length]!, trim = said[1] ?? all[hash(q.id, w.now, 'trim') % all.length]!;
    q.look = { ...q.look, garment: [main, trim] }; q.body.warmth = clamp(q.body.warmth + 4, 0, 100); w.touch(q); if (q.id !== p.id) { feel(w, q, p, 0.08, 0.06); w.tell(q, who(w, q, p) + ' has made you something new to wear.'); w.remember(q, who(w, q, p) + ' sewed clothes for me.', { salience: 0.55, cues: ['clothes', q.knows[p.id] ?? ''] }); }
    say(w, p, 'garment.made', 'work', p.name + ' sewed a garment for ' + (q.id === p.id ? 'themselves' : q.name), (x) => (x.id === q.id ? null : who(w, x, q) + ' wears something new.'), { people: q.id === p.id ? [] : [q.id] }); return q.id === p.id ? 'It fits. You wear something new.' : 'It fits them well.';
  } },
  { names: ['paper', 'sheets', 'sheet'], model: 'sheet', skill: 'writing', minutes: 80, anim: 'wash', need: { fibre: 2 }, at: 'water', extra: { name: 'a stack of paper', portions: 14, mass: 0.28, shape: box(0.2, 0.02, 0.28) } },
  { names: ['ink'], model: 'bowl', skill: 'writing', minutes: 20, anim: 'pour', need: { wood: 0.3 }, at: 'water', extra: { name: 'a bowl of ink', state: { fill: 1 } } },
  { names: ['book'], skill: 'writing', minutes: 60, anim: 'bind', need: { tie: 1 }, tool: SEW, check: (w, p) => (pages(w, p).length >= 2 || supply(w, p, 'sheets', w.at(p), 4) >= 8 ? undefined : 'You need written sheets of your own, or a stack of empty ones.'), done: bindBook },
  // For the hunt, for keeping watch, or for worse. The wood is anybody's work, the iron is a smith's.
  { names: ['club', 'cudgel'], model: 'club', skill: 'joining', minutes: 25, anim: 'saw', need: { wood: 1.6 }, tool: BLADE },
  { names: ['spear', 'wooden spear'], model: 'spear', skill: 'joining', minutes: 35, anim: 'saw', need: { wood: 1.6 }, tool: BLADE, extra: { name: 'a wooden spear' } },
  { names: ['bow'], model: 'bow', skill: 'joining', minutes: 100, anim: 'bind', need: { wood: 1, tie: 2 }, tool: BLADE, age: 12 },
  { names: ['arrows', 'arrow'], model: 'arrow', skill: 'joining', minutes: 50, anim: 'bind', need: { wood: 0.6, tie: 1 }, tool: BLADE, age: 12, extra: { portions: 10, mass: 0.5 } },
  { names: ['shield'], model: 'shield', skill: 'joining', minutes: 80, anim: 'hammer', need: { wood: 4, tie: 1 }, tool: SAW, age: 12 },
  { names: ['iron spear', 'spearhead'], model: 'spear', skill: 'smithing', minutes: 80, anim: 'hammer', need: { iron: 0.5, wood: 1.5, tie: 1 }, tool: ['hammer'], at: 'anvil', age: 14, extra: { name: 'an iron spear', material: 'iron', mass: 1.9 } },
  { names: ['axe'], model: 'axe', skill: 'smithing', minutes: 130, anim: 'hammer', need: { iron: 1.2, wood: 0.8 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['hammer'], model: 'hammer', skill: 'smithing', minutes: 80, anim: 'hammer', need: { iron: 0.9, wood: 0.5 }, tool: ['hammer', 'axe', 'boulder'], at: 'anvil', age: 14 },
  { names: ['handsaw'], model: 'handsaw', skill: 'smithing', minutes: 140, anim: 'hammer', need: { iron: 0.6, wood: 0.4 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['hoe'], model: 'hoe', skill: 'smithing', minutes: 80, anim: 'hammer', need: { iron: 0.8, wood: 0.8 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['spade', 'shovel'], model: 'spade', skill: 'smithing', minutes: 90, anim: 'hammer', need: { iron: 1.1, wood: 0.8 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['knife'], model: 'knife', skill: 'smithing', minutes: 60, anim: 'hammer', need: { iron: 0.25, wood: 0.1 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['needle', 'needles', 'needle case'], model: 'needle', skill: 'smithing', minutes: 50, anim: 'hammer', need: { iron: 0.06, wood: 0.1 }, tool: ['hammer'], at: 'anvil', age: 14 },
  { names: ['sword', 'blade'], model: 'sword', skill: 'smithing', minutes: 200, anim: 'hammer', need: { iron: 1.4, wood: 0.2 }, tool: ['hammer'], at: 'anvil', age: 14 },
  // What is worn over clothes turns a part of every blow, and tires whoever wears it.
  ...(!MASTERY.on ? [] : [
    { names: ['iron cap', 'helmet', 'cap of iron'], model: 'helmet', skill: 'smithing', minutes: 120, anim: 'hammer', need: { iron: 1.3 }, tool: ['hammer'], at: 'anvil', age: 15, extra: { name: 'an iron cap', material: 'iron', mass: 1.5, shape: box(0.24, 0.17, 0.28) } },
    { names: ['closed helmet', 'helm', 'great helm'], model: 'helmet', skill: 'smithing', minutes: 260, anim: 'hammer', need: { iron: 2.2 }, tool: ['hammer'], at: 'anvil', age: 16, extra: { name: 'a closed helmet', material: 'iron', mass: 2.4, shape: box(0.25, 0.32, 0.3) } },
    { names: ['ring coat', 'coat of rings', 'mail', 'chain mail'], model: 'armour', skill: 'smithing', minutes: 420, anim: 'hammer', need: { iron: 6 }, tool: ['hammer'], at: 'anvil', age: 16, extra: { name: 'a coat of iron rings', material: 'iron', mass: 8, shape: box(0.5, 0.75, 0.28) } },
    { names: ['plate armour', 'plates', 'breastplate'], model: 'armour', skill: 'smithing', minutes: 560, anim: 'hammer', need: { iron: 9, tie: 2 }, tool: ['hammer'], at: 'anvil', age: 17, extra: { name: 'an armour of iron plates', material: 'iron', mass: 11, shape: box(0.52, 0.72, 0.34) } },
    { names: ['leather cap'], model: 'helmet', skill: 'weaving', minutes: 60, anim: 'reach', need: { hide: 0.4, tie: 1 }, tool: SEW, age: 13, extra: { name: 'a leather cap', material: 'leather', mass: 0.4, shape: box(0.23, 0.16, 0.27) } },
    { names: ['leather jerkin', 'jerkin'], model: 'armour', skill: 'weaving', minutes: 130, anim: 'reach', need: { hide: 1.6, tie: 2 }, tool: SEW, age: 14, extra: { name: 'a leather jerkin', material: 'leather', mass: 2.4, shape: box(0.48, 0.62, 0.26) } },
    { names: ['padded coat', 'quilted coat'], model: 'armour', skill: 'weaving', minutes: 140, anim: 'reach', need: { cloth: 2.4, tie: 2 }, tool: SEW, age: 14, extra: { name: 'a padded coat', material: 'cloth', mass: 2.8, shape: box(0.5, 0.76, 0.3) } },
  ] satisfies Craft[]),
  { names: ['iron bar', 'bar of iron', 'raw iron'], model: 'part', skill: 'smithing', minutes: 120, anim: 'hammer', need: { ore: 6, wood: 8 }, at: 'fire', age: 14, extra: { name: 'a bar of iron', material: 'iron', shape: box(0.34, 0.03, 0.032), mass: 2.5 } },
  // Raw material anybody can bring in from the shore.
  { names: ['bog ore', 'ore', 'iron ore'], model: 'boulder', skill: 'smithing', minutes: 40, anim: 'dig', check: (w, p) => (p.inside ? 'There is a floor here.' : low(w, p) ? undefined : 'Rusty earth like that lies low, near the shore.'), extra: { name: 'a lump of bog ore', mass: 7, special: { kind: 'ore', data: {} }, shape: { type: 'sphere', radius: 0.09 } } },
  { names: ['clay'], model: 'clay_lump', skill: 'shaping', minutes: 30, anim: 'dig', check: (w, p) => (p.inside ? 'There is a floor here.' : low(w, p) ? undefined : 'Clay lies low, near the shore.'), extra: { mass: 8, shape: { type: 'sphere', radius: 0.102 } } },
  { names: ['stone', 'stones'], model: 'boulder', skill: 'timber', minutes: 20, anim: 'reach', check: (w, p) => (p.inside ? 'There is a floor here.' : low(w, p) ? undefined : 'The loose stones lie near the shore.'), extra: { mass: 12, shape: { type: 'sphere', radius: 0.105 } } },
  // Daily bread and stores that last.
  { names: ['flour', 'meal'], skill: 'cooking', minutes: 30, anim: 'knead', check: (w, p) => (!foodBy(w, p, (t) => t.name === 'grain' && fresh(w, t)) ? 'You have no grain here.' : milled(w, p) || toolFor(w, p, ['boulder', 'bowl', 'pot'], 4) ? undefined : 'You need a stone or a bowl to grind in.'), done(w, p) { const g = foodBy(w, p, (t) => t.name === 'grain' && fresh(w, t))!, n = consume(w, g, Math.min(Math.floor(g.portions!), milled(w, p) ? 14 : 4)); stack(w, p, 'flour', n, 70); return 'The flour is fine and dry.'; } },
  { names: ['bread', 'loaf', 'loaves'], skill: 'cooking', minutes: 55, anim: 'knead', at: 'fire', check: (w, p) => (foodBy(w, p, (t) => t.name === 'flour' || t.name === 'grain') ? undefined : 'You have no flour or grain here.'), done(w, p) { const f = foodBy(w, p, (t) => t.name === 'flour') ?? foodBy(w, p, (t) => t.name === 'grain')!, n = consume(w, f, Math.min(Math.floor(f.portions!), 8)), out = Math.max(1, Math.round(n * (f.name === 'flour' ? 1.4 : 1.1) * (1 + 0.15 * practised(p, 'cooking') + boon(p, 'bread').more))); stack(w, p, 'fresh bread', out, 6, { special: { kind: 'cooked', data: {} } }); return 'The bread comes out brown and warm.'; } },
  { names: ['dried food', 'dry food', 'preserves', 'smoked fish', 'dried fish'], skill: 'cooking', minutes: 90, anim: 'cook', check(w, p) { if (!foodBy(w, p, keepable(w))) return 'There is nothing here that would dry well.'; const a = w.at(p), air = w.weather.at(w.now, a[0], a[2]); return fireNear(w, p) || !p.inside && air.rain + air.snow < 0.02 && w.weather.daylight(w.now) > 0.4 ? undefined : 'You need a fire, or sun and dry air.'; }, done(w, p) { const f = foodBy(w, p, keepable(w))!, name = f.name.replace(/^(?:fresh|an?) /, ''), n = consume(w, f, Math.min(Math.floor(f.portions!), 12)), out = Math.max(1, Math.round(n * (0.92 + boon(p, 'drying').more))); stack(w, p, 'dried ' + name, out, 60); return 'It is dry through and will keep.'; } },
  { names: ['milk'], skill: 'herding', minutes: 12, anim: 'kneel', check(w, p) { const g = goat(w, p); return !g ? 'There is no goat with milk close by.' : toolFor(w, p, ['bucket', 'jar', 'bowl', 'pot'], 3) ? undefined : 'You need something to catch the milk in.'; }, done(w, p) { const g = goat(w, p)!, n = Math.floor(udder(g)); g.skills.milk = udder(g) - n; befriend(w, g, p, 0.08, 'milked'); stack(w, p, 'milk', n, 1.5); return n > 1 ? 'The goat stands still for you. There are ' + n + ' portions of milk.' : 'The goat gives a little milk.'; } },
  { names: ['wool', 'fleece'], skill: 'herding', minutes: 25, anim: 'kneel', tool: ['knife', 'needle'], check: (w, p) => (woolly(w, p) ? undefined : 'There is no goat with a full coat close by.'), done(w, p) { const g = woolly(w, p)!, n = Math.floor(fleece(g)) * 3; g.skills.wool = fleece(g) - Math.floor(fleece(g)); befriend(w, g, p, 0.02, 'shorn'); const heap = [...w.around(w.at(p), 12)].find((t) => t.name === 'goat wool' && !t.held && !t.owner && (t.portions ?? 0) + n <= 90); if (heap) { heap.portions = (heap.portions ?? 0) + n; heap.mass += 0.15 * n; w.touchThing(heap); } else yieldUp(w, p, 'rope', { name: 'goat wool', portions: n, mass: 0.15 * n, special: { kind: 'fibre', data: {} } }); return 'The coat comes off in one piece. There are ' + n + ' portions of wool.'; } },
  { names: ['cheese'], skill: 'cooking', minutes: 80, anim: 'cook', at: 'fire', check: (w, p) => ((foodBy(w, p, (t) => t.name === 'milk' && fresh(w, t))?.portions ?? 0) >= 2 ? undefined : 'You need more milk.'), done(w, p) { const m = foodBy(w, p, (t) => t.name === 'milk' && fresh(w, t))!, n = consume(w, m, Math.min(Math.floor(m.portions!), 8)); stack(w, p, 'cheese', Math.max(1, Math.round(n * (1 + boon(p, 'cheese').more))), 45); return 'The cheese is pressed and will keep.'; } },
];
const low = (w: World, p: Person): boolean => { const a = w.at(p); return w.terrain.height(a[0], a[2]) < 1.5 && !!waterBy(w, a, 26, 0.1); };
const milled = (w: World, p: Person): boolean => { const a = w.at(p); return [...w.store.t.structure.values()].some((s) => s.kind === 'mill' && dist2(s.pos, a) < Math.max(s.w, s.d) / 2 + 3); };
const keepable = (w: World) => (t: Thing): boolean => fresh(w, t) && t.special?.kind !== 'cooked' && !/dried|bread|loaf|cake|flour|cheese|grain|milk|soup|stew|honey|crate|sack/.test(t.name);
const woolly = (w: World, p: Person): Person | undefined => { const a = w.at(p); return w.living().filter((g) => fleece(g) >= 1 && dist2(w.at(g), a) < 3.5).sort((x, y) => fleece(y) - fleece(x))[0]; };
const goat = (w: World, p: Person): Person | undefined => { const a = w.at(p); return w.living().filter((g) => udder(g) >= 1 && dist2(w.at(g), a) < 3.5).sort((x, y) => udder(y) - udder(x))[0]; };
const pages = (w: World, p: Person): Thing[] => [...w.held(p), ...w.around(w.at(p), 3)].filter((t) => t.model === 'sheet' && t.text && (t.held ? t.held.person === p.id : t.owner === p.id || t.madeBy === p.id) && !t.restricted).slice(0, 40);
function bindBook(w: World, p: Person, s: Step): string {
  const own = pages(w, p), title = s.text ? w.language.render(p.tongue, s.text.slice(0, 80)) : undefined; if (own.length < 2) { spend(w, p, 'sheets', 8, w.at(p), 4); yieldUp(w, p, 'book', { name: 'a book of empty pages', owner: p.id }); return 'The empty pages are bound.'; }
  const eds = own.map((t) => w.store.t.edition.get(t.text!.edition)!).filter(Boolean), first = eds[0]!, by = p.named ? fullName(p) : 'someone', work = w.store.put('work', { id: newId('wk'), title: title ?? first.surface.slice(0, 40), kind: 'book', madeT: w.now, by, island: p.island, readers: [] });
  const ed = w.store.put('edition', { id: newId('ed'), work: work.id, label: 'bound pages', author: by, authorId: p.id, t: w.now, official: false, lang: first.lang, surface: eds.map((e) => e.surface).join('\n\n'), basedOn: first.id }); for (const t of own) w.destroy(t, 'bound into a book');
  const b = yieldUp(w, p, 'book', { name: title ? 'a book headed "' + title + '"' : 'a hand-bound book', text: { edition: ed.id }, owner: p.id }); say(w, p, 'text.bound', 'knowledge', p.name + ' bound ' + own.length + ' sheets into a book', (q) => who(w, q, p) + ' finishes binding a book.', { things: [b.id], work: work.id, salience: 0.4, cues: ['book'] }); return own.length + ' sheets are now one book.';
}
const RAWS = (w: World, p: Person): Thing[] => [...w.held(p), ...w.around(w.at(p), 5)].filter((t) => t.material === 'clay' && RAW.has(t.model) && ours(w, p, t)).slice(0, 8);
function bake(w: World, p: Person, raw: Thing[]): void { for (const t of raw) { t.material = 'fired_clay'; t.wet = 0; t.name = t.name.replace('a raw clay vessel', 'a clay jar').replace('raw ', ''); if (!t.held && !t.inside) w.physics.sync(t.id, true); w.touchThing(t); } practise(w, p, 'shaping', 1); }
const FIRING: Craft = { names: ['firing', 'fired clay'], skill: 'shaping', minutes: 60, anim: 'warm_hands', at: 'fire', check: (w, p) => (RAWS(w, p).length ? undefined : 'There is no raw clay ware here to fire.'), done(w, p) { const r = RAWS(w, p); bake(w, p, r); return r.length > 1 ? r.length + ' pieces come out hard and ringing.' : 'It comes out hard and rings when you tap it.'; } };
/** The everyday thing these words name. The longest matching name wins, so an egg basket is not a basket. */
export function craftOf(words: string): Craft | undefined {
  const t = ' ' + words.toLowerCase().replace(/[^a-z]+/g, ' ').trim() + ' '; let best: Craft | undefined, n = 0; for (const c of [...CRAFTS, FIRING]) for (const x of c.names) if (x.length > n && (t.includes(' ' + x + ' ') || t.includes(' ' + x + 's '))) { best = c; n = x.length; } return best;
}
const wordsOf = (s: Step): string => (s.label ?? '') + ' ' + (s.manner ?? '');
/** Work already put into something, kept while one goes on with the same thing. */
const benchwork = new WeakMap<Person, { what: Craft; done: number; t: number }>();
const NEAR = 7;
function lacks(w: World, p: Person, c: Craft, s: Step): string | undefined {
  const at = w.at(p); if (c.at === 'fire' && !fireNear(w, p)) return 'No fire is burning here.'; if (c.at === 'anvil') { if (!toolFor(w, p, ['anvil'], 5)) return 'That has to be done at an anvil.'; if (!fireNear(w, p)) return 'The metal has to be heated first. No fire is burning here.'; } if (c.at === 'loom' && !toolFor(w, p, ['loom'], 4)) return 'That needs a loom.'; if (c.at === 'water' && !waterNear(w, p) && !waterBy(w, at, 5, 0.05) && !(toolFor(w, p, ['jar', 'bucket', 'barrel'], 5)?.state?.fill ?? 0)) return 'You need water for that.';
  if (c.tool && !toolFor(w, p, c.tool)) return 'You need ' + (c.tool.length > 1 ? 'a tool for that, such as ' : '') + PRESETS[c.tool[0]!].name + '.'; const more = c.check?.(w, p, s); if (more) return more;
  for (const [k, n] of Object.entries(c.need ?? {}) as [Stuff, number][]) { const have = supply(w, p, k, at, NEAR); if (have < n * 0.98) return lacking(k, n, have, k === 'timber' && [...w.around(at, NEAR)].some((t) => ['log', 'plank', 'part', 'offcut'].includes(t.model) && WOOD.has(t.material))); } return undefined;
}
VERBS.make = { means: 'Make an everyday thing from material at hand. Manner names the thing. Target is a person it is for, if any. Text gives a title or colour.', fields: ['manner', 'target', 'text'], manners: [...CRAFTS.map((c) => c.names[0]!), 'firing'], offered: (w, p) => able(w, p, 6),
  begin(w, p, s) {
    if (!able(w, p, 6)) return 'You cannot do that like this.'; let c = craftOf(wordsOf(s)); if (!c) return 'You know no usual way to make that.'; if (c.age && w.age(p) < c.age) return 'That is beyond you yet.';
    if (c.clay && fireNear(w, p) && RAWS(w, p).some((t) => t.model === c!.model)) c = FIRING; const miss = lacks(w, p, c, s); if (miss) return miss; const art = artOf(c.names[0]!), knack = boon(p, art?.key), blind = !!art && !knows(p, art.key);
    chock(w, p, w.at(p), NEAR + 2); const old = benchwork.get(p), hot = !!c.clay && fireNear(w, p), total = time(w, p, c.minutes * (c.names[0] === 'flour' && milled(w, p) ? 0.5 : 1) + (hot ? 50 : 0), c.skill) * knack.time * (blind ? 1.6 : 1) * paceOfWork(p), done = old && old.what === c && w.now - old.t < DAY ? Math.min(old.done, total * 0.9) : 0, ms = Math.min(total - done, 25 * MINUTE);
    return { ms, anim: c.anim, data: { craft: c.names[0], last: done + ms >= total - 1, done: done + ms, hot } };
  },
  finish(w, p, s, a) {
    const c = craftOf(a.data!.craft as string)!; if (!a.data!.last) { benchwork.set(p, { what: c, done: a.data!.done as number, t: w.now }); p.plan.unshift({ ...s }); return; }
    benchwork.delete(p); const miss = lacks(w, p, c, s); if (miss) return miss; const at = w.at(p), skill = practised(p, c.skill), art = artOf(c.names[0]!);
    // Nobody ever showed them. It may hold all the same, and every try teaches a little.
    if (art && !knows(p, art.key)) { const far = (p.half?.[art.key]?.h ?? 0) / entry(art.key)!.hours, held = chance(p.id, w.now, c.names[0]!) < 0.08 + 0.5 * far + 0.2 * skill; if (!learnArt(w, p, art.key, (c.minutes / 60) * 0.45, 'tried') && !held) { for (const [k, n] of Object.entries(c.need ?? {}) as [Stuff, number][]) spend(w, p, k, n * 0.5, at, NEAR); practise(w, p, c.skill, 0.5); return 'It does not hold. Nobody has ever shown you how this is done, and half the material is spoiled.'; } }
    if (c.skill !== 'cooking' && hasty(w, p, c.names[0]!)) { for (const [k, n] of Object.entries(c.need ?? {}) as [Stuff, number][]) spend(w, p, k, n * 0.5, at, NEAR); practise(w, p, c.skill, 0.5); return 'You were too quick with it. It has gone crooked, and half the material is spoiled.'; }
    for (const [k, n] of Object.entries(c.need ?? {}) as [Stuff, number][]) spend(w, p, k, n, at, NEAR); const knack = boon(p, art?.key);
    practise(w, p, c.skill, 1 + c.minutes / 60); const tool = c.tool ? toolFor(w, p, c.tool) : undefined; if (tool && !tool.fixed) { tool.wear = clamp(tool.wear + 0.004 * (c.minutes / 60), 0, 1); w.touchThing(tool); }
    improve(w, p, c.names[0]!); if (c.done) { const text = c.done(w, p, s); if (!['garment', 'book'].includes(c.names[0]!)) say(w, p, 'thing.made', 'work', p.name + ' made ' + c.names[0], (q) => who(w, q, p) + ' has made ' + c.names[0] + '.'); return text; }
    const q = helpTo(w, p, s), raw = !!c.clay && !(a.data!.hot && fireNear(w, p)), name = c.extra?.name ?? PRESETS[c.model!].name, e: Partial<Thing> = { ...c.extra, ...(raw ? { material: 'clay' as Material, name: name.replace(/^a (clay )?/, 'a raw clay '), wet: 0.3 } : c.clay ? { material: 'fired_clay' as Material } : {}), wear: clamp(((1 - skill) * 0.16 - 0.03 - 0.5 * finishOf(p)) * knack.wear, 0, 0.2), ...(q ? { owner: q.id } : {}) };
    const t = yieldUp(w, p, c.model!, structuredCopy(e)); FINISHED.by?.(w, p, t, c.skill); if (!raw) TENDER.made?.(w, p, t); if (q) { const slot = t.held ? w.freeSlot(q, t) : undefined; if (slot) w.hold(q, t, slot); feel(w, q, p, 0.05, 0.04); w.tell(q, who(w, q, p) + ' has made ' + t.name + ' for you.'); w.remember(q, who(w, q, p) + ' made ' + t.name + ' for me.', { salience: 0.5, cues: [t.model, q.knows[p.id] ?? ''] }); }
    say(w, p, 'thing.made', 'work', p.name + ' made ' + t.name + (q ? ' for ' + q.name : ''), (x) => (x.id === q?.id ? null : who(w, x, p) + ' has finished making ' + t.name + '.'), { things: [t.id], ...(q ? { people: [q.id] } : {}) });
    return raw ? cap(t.name) + ' stands before you, soft still. It wants a fire.' : skill > 0.5 ? cap(t.name) + ', and a good one.' : cap(t.name) + ' is done.';
  } };
const structuredCopy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

// ---------------------------------------------------------------- mending
const STONY = new Set<Structure['wall']>(['stone', 'plaster']);
const bonds = (w: World, t: Thing): Link[] => [...w.store.t.link.values()].filter((l) => l.kind !== 'wire' && l.kind !== 'tether' && (l.a === t.id || l.b === t.id));
/** A fastening that gave way lately between two pieces that still lie together. */
function parted(w: World, t: Thing): Thing | undefined {
  const now = bonds(w, t); for (const e of w.store.events({ ref: t.id, limit: 12 })) { if (e.kind !== 'thing.broke' || w.now - e.t > 6 * DAY) continue; const o = w.thing(e.things.find((x) => x !== t.id)); if (o && !o.held && !t.held && !now.some((l) => l.a === o.id || l.b === o.id) && gap(t, o) < 0.4) return o; } return undefined;
}
interface Mend { minutes: number; skill: string; anim: Anim; need?: [Stuff, number]; miss?: string; bond?: 'worn' | 'parted' }
function mending(w: World, p: Person, t: Thing): Mend | string {
  const weak = bonds(w, t).find((l) => l.wear > 0.15 || l.strain > 0.7); if (weak) return { minutes: 12, skill: 'joining', anim: 'bind', need: ['tie', 1], bond: 'worn' }; if (parted(w, t)) return { minutes: 15, skill: 'joining', anim: 'bind', need: ['tie', 2], bond: 'parted' };
  if (t.wear < 0.03) return 'There is nothing wrong with it.'; const k = clamp(t.mass * 0.12, 0.1, 6);
  if (WOOD.has(t.material)) return { minutes: 30, skill: 'joining', anim: 'hammer', need: ['wood', k], ...(toolFor(w, p, [...BLADE, 'hammer']) ? {} : { miss: 'You need a tool to work the wood with.' }) };
  if (['cloth', 'leather', 'fiber', 'paper'].includes(t.material)) return { minutes: 25, skill: 'weaving', anim: 'reach', need: ['tie', 1] };
  if (['iron', 'bronze', 'copper'].includes(t.material)) return { minutes: 35, skill: 'smithing', anim: 'hammer', ...(!toolFor(w, p, ['anvil'], 5) ? { miss: 'That has to be done at an anvil.' } : !fireNear(w, p) ? { miss: 'The metal has to be heated first. No fire is burning here.' } : !toolFor(w, p, ['hammer']) ? { miss: 'You need a hammer.' } : {}) };
  if (['fired_clay', 'clay'].includes(t.material)) return { minutes: 25, skill: 'shaping', anim: 'knead', need: ['clay', clamp(k, 0.1, 2)] }; return 'You would not know how to mend that.';
}
VERBS.repair = { means: 'Mend something worn, a building, or a fastening that gave way.', fields: ['target'], reach: 1.9, offered: (w, p) => able(w, p, 8),
  begin(w, p, s) {
    if (!able(w, p, 8)) return 'You cannot do that like this.'; const st = w.store.t.structure.get(resolve(p, s.target) ?? ''), t = thingOf(w, p, s.target);
    if (st) { if ((st.built ?? 1) < 1) return VERBS.build.begin(w, p, s); if (st.kind === 'well' || st.kind === 'grave' || st.kind.startsWith('ruin') || st.kind === 'archive') return 'It has stood too long to be mended by one pair of hands.'; if (st.wear < 0.03) return 'It is sound.'; const [k, n] = patch(st), have = supply(w, p, k, w.at(p), 9); return have < n * 0.5 ? lacking(k, n, have) : { ms: time(w, p, 45, 'joining'), anim: 'hammer', data: { st: st.id } }; }
    if (!t) return 'It is not here.'; if (!ours(w, p, t) && t.owner) return 'It belongs to somebody else.'; const m = mending(w, p, t); if (typeof m === 'string') return m; if (m.miss) return m.miss; if (m.need) { const have = supply(w, p, m.need[0], w.at(p), NEAR); if (have < m.need[1] * 0.98) return lacking(m.need[0], m.need[1], have); } return { ms: time(w, p, m.minutes, m.skill), anim: m.anim };
  },
  finish(w, p, s, a) {
    if (arrived(w, p, a.data)) return; if (a.data?.site) return VERBS.build.finish!(w, p, s, a); const at = w.at(p), st = w.store.t.structure.get((a.data?.st as Id) ?? '');
    if (st) { const [k, n] = patch(st), got = spend(w, p, k, n, at, 9); if (!got) return lacking(k, n, 0); st.wear = clamp(st.wear - 0.1 * (got / n) * (0.7 + 0.6 * practised(p, 'joining')), 0, 1); w.store.touch('structure', st.id); practise(w, p, 'joining', 2); say(w, p, 'structure.repaired', 'work', p.name + ' mended ' + st.name, (q) => who(w, q, p) + ' is mending ' + w.structureName(st, q) + '.', { sound: 30 }); return st.wear < 0.05 ? 'It is sound again.' : 'It is better than it was. There is more to do.'; }
    const t = thingOf(w, p, s.target); if (!t) return 'It is gone.'; const m = mending(w, p, t); if (typeof m === 'string') return m; if (m.miss) return m.miss;
    if (m.bond === 'parted') { const o = parted(w, t)!, l = join(w, t, o, 'lashing', 0.8 + 0.45 * practised(p, 'joining'), p.id); if (typeof l === 'string') return l; spend(w, p, 'tie', 2, at, NEAR); }
    else if (m.bond === 'worn') { spend(w, p, 'tie', 1, at, NEAR); for (const l of bonds(w, t)) { l.wear = 0; l.strain *= 0.5; w.store.touch('link', l.id); } }
    else { if (m.need) spend(w, p, m.need[0], m.need[1], at, NEAR); t.wear = clamp(t.wear - (0.35 + 0.45 * practised(p, m.skill)), 0, 1); w.touchThing(t); }
    practise(w, p, m.skill, 2); say(w, p, 'thing.repaired', 'work', p.name + (m.bond ? ' fastened ' : ' mended ') + t.name, (q) => who(w, q, p) + (m.bond ? ' makes ' + t.name + ' fast again.' : ' mends ' + t.name + '.'), { things: [t.id] }); return m.bond ? 'The fastening holds again.' : t.wear < 0.05 ? 'It is as good as it ever was.' : 'It will serve again.';
  } };
const patch = (st: Structure): [Stuff, number] => (STONY.has(st.wall) && st.wear < 0.5 ? ['wood', 6] : ['timber', 9]);

// ---------------------------------------------------------------- raising something on open ground
interface Plan { names: string[]; name: string; kind: Structure['kind']; w: number; d: number; h: number; roof: Structure['roof']; wall: Structure['wall']; timber: number; cover: number; stone?: number; hours: number; doors: Omit<Structure['doors'][number], 'id'>[]; windows: Structure['windows'] }
const PLANS: Plan[] = [
  { names: ['hut', 'house', 'home', 'cabin', 'shelter', 'dwelling'], name: 'a hut', kind: 'hut', w: 4.6, d: 4, h: 2.2, roof: 'thatch', wall: 'timber', timber: 150, cover: 14, hours: 14, doors: [{ side: 0, offset: 0.5, width: 1.1, open: true }], windows: [{ side: 1, offset: 0, lit: false }] },
  { names: ['shed', 'store', 'storehouse', 'barn'], name: 'a shed', kind: 'shed', w: 3.4, d: 2.8, h: 2, roof: 'thatch', wall: 'timber', timber: 95, cover: 9, hours: 8, doors: [{ side: 0, offset: 0, width: 1.2, open: true }], windows: [] },
  { names: ['pen', 'fold'], name: 'a pen', kind: 'pen', w: 7, d: 6, h: 1.1, roof: 'none', wall: 'open', timber: 60, cover: 0, hours: 5, doors: [{ side: 0, offset: 0, width: 1.5, open: true }], windows: [] },
  { names: ['fence', 'garden', 'hedge'], name: 'a fenced bed', kind: 'fence', w: 6, d: 5, h: 0.9, roof: 'none', wall: 'open', timber: 40, cover: 0, hours: 4, doors: [{ side: 0, offset: 0, width: 1.4, open: true }], windows: [] },
  { names: ['shrine'], name: 'a shrine', kind: 'shrine', w: 3, d: 3, h: 2.2, roof: 'thatch', wall: 'open', timber: 55, cover: 7, stone: 20, hours: 7, doors: [{ side: 0, offset: 0, width: 1.6, open: true }], windows: [] },
];
/** Timber carries the first part of the work, the roof the last. */
const FRAME = 0.72;
const planOf = (s: Step): Plan | undefined => { const t = ' ' + wordsOf(s).toLowerCase().replace(/[^a-z]+/g, ' ') + ' '; return PLANS.find((x) => x.names.some((n) => t.includes(' ' + n + ' '))); };
const unfinished = (w: World, at: Vec3, r: number): Structure | undefined => [...w.store.t.structure.values()].filter((s) => s.built !== undefined && s.built < 1 && dist2(s.pos, at) < r + Math.max(s.w, s.d) / 2).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0];
/** Open level ground of this size, the nearest good patch first. */
function openGround(w: World, from: Vec3, W: number, D: number, yaw: number, least: number, most: number): [number, number, number] | undefined {
  const R = Math.hypot(W, D) / 2, grown = plantsBy(w, from, most + R + 1, (l) => l.kind !== 'bush' && l.kind !== 'stump'), near = [...w.store.t.structure.values()].filter((s) => dist2(s.pos, from) < most + R + 20); let best: [number, number, number] | undefined, score = Infinity;
  for (let r = least; r <= most; r += 2.5) for (let k = 0; k < Math.max(1, Math.round(r * 1.1)); k++) {
    const a = (k / Math.max(1, Math.round(r * 1.1))) * 6.283 + r, x = from[0] + Math.cos(a) * r, z = from[2] + Math.sin(a) * r, turned = r < 2 ? yaw : yawTowards(from[0] - x, from[2] - z); if (r * 0.12 >= score) continue;
    if (near.some((s) => Math.hypot(s.pos[0] - x, s.pos[2] - z) < R + Math.hypot(s.w, s.d) / 2 + 0.8)) continue; let lo = Infinity, hi = -Infinity, ok = true;
    for (let i = -2; i <= 2 && ok; i++) for (let j = -2; j <= 2; j++) { const [ox, oz] = turn((i / 4) * (W + 1.2), (j / 4) * (D + 1.2), turned), px = x + ox, pz = z + oz, h = w.terrain.height(px, pz), c = w.terrain.cover(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 1.05 || w.space.footing(px, pz) !== 1 || c === COVER.floor || c === COVER.soil || c === COVER.path) { ok = false; break; } }
    if (!ok || hi - lo > 1.7 || grown.some((l) => { const [lx, lz] = turn(l.x - x, l.z - z, -turned); return Math.abs(lx) < W / 2 + 0.9 && Math.abs(lz) < D / 2 + 0.9; })) continue; const v = (hi - lo) * 2 + r * 0.12; if (v < score && w.space.route(from, { x, z }, Math.max(1, R * 0.8))) { score = v; best = [x, z, turned]; }
  }
  return best;
}
/** Level a patch for good. Everything on it moves with the ground. */
function levelGround(w: World, pad: Pad): void {
  const r = Math.hypot(pad.w, pad.d) / 2 + pad.blend + 1, at: Vec3 = [pad.x, 0, pad.z], was = (x: number, z: number): number => w.terrain.height(x, z);
  const things = [...w.around(at, r)].filter((t) => !t.inside).map((t) => ({ t, h: was(t.pos[0], t.pos[2]) })), folk = w.living().filter((q) => !q.motion && !q.riding && !q.carriedBy && dist2(q.pos, at) < r).map((q) => ({ q, h: was(q.pos[0], q.pos[2]) }));
  w.terrain.addPad(pad); w.store.meta.geo.pads.push(pad);
  for (let i = Math.floor((pad.x - r) / CHUNK_SIZE); i <= Math.floor((pad.x + r) / CHUNK_SIZE); i++) for (let j = Math.floor((pad.z - r) / CHUNK_SIZE); j <= Math.floor((pad.z + r) / CHUNK_SIZE); j++) { const k = i + ',' + j; w.terrain.revs.set(k, (w.terrain.revs.get(k) ?? 1) + 1); w.physics.regrade((i + 0.5) * CHUNK_SIZE, (j + 0.5) * CHUNK_SIZE); }
  for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const) w.onEffect({ id: 'terrain', t: w.now, kind: 'dust', pos: [pad.x + a * r, pad.h ?? 0, pad.z + b * r] });
  for (const l of plantsBy(w, at, r, () => true)) { l.y = w.terrain.height(l.x, l.z); w.store.touch('plant', l.id); } w.space.rebuild();
  for (const { t, h } of things) { t.pos = [t.pos[0], t.pos[1] + w.terrain.height(t.pos[0], t.pos[2]) - h + 0.02, t.pos[2]]; w.physics.sync(t.id, true); w.touchThing(t); } for (const { q, h } of folk) { q.pos = [q.pos[0], q.pos[1] + w.terrain.height(q.pos[0], q.pos[2]) - h, q.pos[2]]; w.touch(q); }
}
/** Where a building of this kind could go up around a place. */
export const plotNear = (w: World, from: Vec3, kind: string): [number, number, number] | undefined => { const x = PLANS.find((y) => y.kind === kind); return x && (openGround(w, from, x.w, x.d, 0, 12, 34) ?? openGround(w, from, x.w, x.d, 0, 34, 66)); };
/** What a building still asks for and how much of it lies ready there. */
export function wants(w: World, p: Person, st: Structure): { kind: 'timber' | 'cover'; short: boolean; none: boolean } { const kind = (st.built ?? 1) < FRAME ? 'timber' : 'cover', x = PLANS.find((y) => y.kind === st.kind), need = !x ? 0 : kind === 'timber' ? x.timber * (1 - st.built! / FRAME) : x.cover * (1 - (st.built! - FRAME) / (1 - FRAME)); const have = supply(w, p, kind, st.pos, 20); return { kind, short: have < Math.min(need, kind === 'timber' ? 45 : 5), none: need > 0 && have < 1 }; }
function startBuilding(w: World, p: Person, plan: Plan, [x, z, yaw]: [number, number, number]): Structure {
  for (const l of plantsBy(w, [x, 0, z], Math.hypot(plan.w, plan.d) / 2 + 0.8, () => true)) w.store.drop('plant', l.id);
  levelGround(w, { x, z, w: plan.w + 1.2, d: plan.d + 1.2, yaw, blend: 2.6, cover: plan.kind === 'fence' ? COVER.soil : plan.kind === 'pen' ? COVER.meadow : COVER.floor });
  const id = newId('st'), st: Structure = { id, kind: plan.kind, name: plan.name, island: w.space.islandOf(x, z) ?? p.island, pos: [x, w.terrain.height(x, z) + (plan.wall === 'open' && plan.roof === 'none' ? 0 : 0.06), z], yaw, w: plan.w, d: plan.d, h: plan.h, roof: 'none', wall: plan.wall, style: 'pine', doors: plan.doors.map((d, i) => ({ ...d, id: id + '.door' + (i + 1) })), windows: plan.windows.map((o) => ({ ...o })), wear: 0, built: 0.01, labour: { done: 0, total: plan.hours }, by: p.id };
  w.store.put('structure', st); w.space.rebuild(); say(w, p, 'structure.begun', 'places', p.name + ' began to raise ' + plan.name, (q) => who(w, q, p) + ' marks out the ground for ' + plan.name + '.', { sight: 60, salience: 0.45, cues: ['building', plan.names[0]!] }); return st;
}
/** Loose things under the walls are set aside, so that nothing ends up inside timber. */
function clearWalls(w: World, st: Structure): void {
  for (const t of [...w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 1)]) { if (t.inside || t.fixed) continue; const [lx, lz] = turn(t.pos[0] - st.pos[0], t.pos[2] - st.pos[2], -st.yaw), r = longest(t) / 2 + 0.15; if (Math.abs(lx) > st.w / 2 + r || Math.abs(lz) > st.d / 2 + r || Math.abs(lx) < st.w / 2 - r && Math.abs(lz) < st.d / 2 - r) continue; const [ox, oz] = turn(lx, -st.d / 2 - r - 1, st.yaw); w.place(t, [st.pos[0] + ox, w.terrain.height(st.pos[0] + ox, st.pos[2] + oz) + 0.4, st.pos[2] + oz]); }
}
function finishBuilding(w: World, p: Person, st: Structure, plan: Plan | undefined): string {
  st.built = 1; delete st.labour; st.roof = plan?.roof ?? st.roof; clearWalls(w, st); w.store.touch('structure', st.id); w.space.rebuild(); w.physics.addStructure(st); w.physics.wakeNear(st.pos, Math.hypot(st.w, st.d) / 2 + 1);
  for (const q of w.living()) if (w.space.insideOf(w.at(q)[0], w.at(q)[2])?.id === st.id && !q.motion) { q.inside = st.id; w.touch(q); }
  say(w, p, 'structure.raised', 'places', p.name + ' finished ' + st.name, (q) => cap(st.name) + ' stands finished.', { sight: 70, salience: 0.6, cues: ['building', st.kind] });
  if (st.kind !== 'hut') return cap(st.name) + ' stands.'; const [bx, bz] = turn(-st.w / 2 + 0.75, st.d / 2 - 1.2, st.yaw); spawn(w, 'bed', [st.pos[0] + bx, st.pos[1] + 0.26, st.pos[2] + bz], { name: 'a bed of boughs', material: 'pine', shape: box(1.2, 0.5, 2), mass: 26, quat: yawQuat(st.yaw), madeBy: p.id });
  const by = w.person(st.by) ?? p, home = w.store.t.structure.get(by.home ?? ''); if (by.alive && !by.visitor && !by.being && (!home || home.island !== st.island)) { settleIn(w, by, st); return 'The hut stands, and it is yours to live in.'; } return 'The hut stands. Somebody could live here.';
}
/** Make a finished building somebody's home, together with the small children who have nobody else at the old one. */
export function settleIn(w: World, p: Person, st: Structure): void {
  const old = [...w.store.t.household.values()].find((h) => h.members.includes(p.id)), kids = w.humans().filter((q) => w.age(q) < 14 && q.home === p.home && (q.caregivers.includes(p.id) || q.parents.includes(p.id)) && ![...q.caregivers, ...q.parents].some((x) => x !== p.id && w.person(x)?.alive && w.person(x)!.home === p.home)), group = [p, ...kids];
  if (old) { old.members = old.members.filter((x) => !group.some((q) => q.id === x)); w.store.touch('household', old.id); } let hh = [...w.store.t.household.values()].find((h) => h.home === st.id); if (!hh) hh = w.store.put('household', { id: newId('hh'), name: p.name + '’s home', home: st.id, members: [], island: st.island }); for (const q of group) { if (!hh.members.includes(q.id)) hh.members.push(q.id); q.home = st.id; q.bed = undefined; if (!q.places.some((x) => x.id === st.id)) q.places.push({ id: st.id, name: 'home', x: st.pos[0], z: st.pos[2] }); w.touch(q); }
  st.household = hh.id; w.store.touch('household', hh.id); w.store.touch('structure', st.id); w.remember(p, 'I have a home of my own now, ' + st.name + ' that I live in.', { salience: 0.9, cues: ['home', st.kind] }); w.store.emit({ kind: 'home.made', filter: 'people', text: p.name + ' made a home in ' + st.name, people: group.map((q) => q.id), pos: st.pos, site: st.island });
}
/** Two people become one household. They live where there is more room, and across the water where they settle on together. */
HOMES.share = (w, a, b) => {
  const at = (p: Person): Structure | undefined => w.store.t.structure.get(p.home ?? ''), A = at(a), B = at(b), heads = (st: Structure): number => w.humans().filter((q) => q.home === st.id).length; if (!A || !B) { const st = A ?? B; if (st) for (const p of [a, b]) if (p.home !== st.id) settleIn(w, p, st); return; }
  if (A.island !== B.island) { const { stays, comes, far } = whichShore(w, a, b); settleIn(w, comes, at(stays)!); joinShores(w, stays, comes, far); return; } if (A.id === B.id) return; if (heads(A) < heads(B)) settleIn(w, b, A); else settleIn(w, a, B);
};
const HEARTH = 40;
VERBS.build = { means: 'Raise something on open ground from material lying near, or join in where something is being raised. Manner names it. Work goes on over many hours.', fields: ['target', 'manner', 'minutes'], manners: [...PLANS.map((x) => x.names[0]!), 'hearth', 'bench', 'marker'], reach: 3.4, offered: (w, p) => able(w, p, 10),
  begin(w, p, s: Go) {
    if (!able(w, p, 10)) return 'You cannot do that like this.'; const words = wordsOf(s).toLowerCase(), at = w.at(p), aim = w.store.t.structure.get(resolve(p, s.target) ?? '');
    if (/hearth|fireplace/.test(words)) { const st = w.space.insideOf(at[0], at[2]); if (!st || (st.built ?? 1) < 1) return 'A hearth belongs under a roof.'; if (!ours(w, p, { ...NOTHING, pos: at })) return 'This is not your home to change.'; if ([...w.around(st.pos, Math.hypot(st.w, st.d) / 2)].some((t) => t.model === 'hearth')) return 'There is a hearth here already.'; const have = supply(w, p, 'stone', at, 9) + supply(w, p, 'clay', at, 9); return have < HEARTH ? lacking('stone', HEARTH, have) : { ms: time(w, p, 120, 'joining'), anim: 'hammer', data: { hearth: st.id } }; }
    if (!aim && /\b(bench|seat)\b/.test(words)) return p.inside ? 'That belongs out of doors.' : VERBS.make.begin(w, p, { verb: 'make', manner: 'bench' }); if (!aim && /marker|sign|post/.test(words)) return p.inside ? 'That belongs out of doors.' : supply(w, p, 'timber', at, 9) < 6 ? lacking('timber', 6, supply(w, p, 'timber', at, 9)) : { ms: time(w, p, 40, 'joining'), anim: 'hammer', data: { marker: true } };
    const plan = planOf(s), found = aim ?? (s.plot ? undefined : unfinished(w, at, p.visitor ? 26 : plan ? 9 : 16)), st = found && (!plan || aim || found.kind === plan.kind) ? found : undefined;
    if (st) {
      if (st.built === undefined || st.built >= 1) return 'It is finished.'; if (st.holds) return digGrave(w, p, s, st); const go = reach(w, p, { ...s, target: '#' + st.id }, st.pos[0], st.pos[2], Math.max(st.w, st.d) / 2 + 2.2); if (go) return go;
      const k: Stuff = st.built < FRAME ? 'timber' : 'cover', of = PLANS.find((x) => x.kind === st.kind), need = !of ? 0 : k === 'timber' ? of.timber * (1 - st.built / FRAME) : of.cover * (1 - (st.built - FRAME) / (1 - FRAME)), have = need > 0 ? supply(w, p, k, st.pos, 20) : 1; if (!have) return lacking(k, need, 0);
      chock(w, p, st.pos, 14); face(w, p, st.pos[0], st.pos[2]); const m = clamp(s.minutes ?? 240, 3, 480), now = Math.min(m, 30); return { ms: p.visitor ? time(w, p, now) : now * MINUTE, anim: chance(p.id, w.now) < 0.5 ? 'hammer' : 'saw', data: { site: st.id, hours: now / 60, left: m - now } };
    }
    if (!plan) return 'Nothing is being raised here. You have to settle on what it should be.'; if (s.plot) { const go = p.visitor ? undefined : reach(w, p, s, s.plot[0], s.plot[1], Math.max(plan.w, plan.d) / 2 + 2); return go ?? { ms: time(w, p, 6), anim: 'look_around', data: { plan: plan.names[0], plot: s.plot } }; }
    if (p.inside) return 'You have to be out in the open.'; if (!toolFor(w, p, ['axe', 'handsaw', 'hammer', 'saw'], 12)) return 'You need an axe, a saw or a hammer.'; chock(w, p, at, 18); const have = supply(w, p, 'timber', at, 16); if (have < Math.min(20, plan.timber * 0.2)) return lacking('timber', plan.timber, have);
    const plot = openGround(w, at, plan.w, plan.d, p.yaw, 0, 12) ?? openGround(w, at, plan.w, plan.d, p.yaw, 12, 24); if (!plot) return 'You find no open level ground here.'; return VERBS.build.begin(w, p, { ...s, plot } as Go);
  },
  finish(w, p, s: Go, a) {
    if (arrived(w, p, a.data)) return; const d = a.data!, at = w.at(p); if (d.craft) return VERBS.make.finish!(w, p, { verb: 'make', manner: 'bench' }, a); if (d.grave) return graveWork(w, p, s, a.data!);
    if (d.marker) { if (spend(w, p, 'timber', 6, at, 9) < 5) return lacking('timber', 6, 0); const t = yieldUp(w, p, 'sign', { mass: 6 }, { hands: false }); t.fixed = true; w.physics.sync(t.id, false); w.touchThing(t); practise(w, p, 'joining', 1); say(w, p, 'structure.raised', 'places', p.name + ' set up a board on a post', (q) => who(w, q, p) + ' sets up a board on a post.', { things: [t.id] }); return 'The post stands firm. The board is empty.'; }
    if (d.hearth) { const st = w.store.t.structure.get(d.hearth as Id); if (!st) return 'It is gone.'; let need = HEARTH; need -= spend(w, p, 'stone', need, at, 9); if (need > 0) need -= spend(w, p, 'clay', need, at, 9); if (need > HEARTH * 0.2) return lacking('stone', HEARTH, 0); const [hx, hz] = turn(st.w / 2 - 0.85, st.d / 2 - 0.5, st.yaw), t = spawn(w, 'hearth', [st.pos[0] + hx, st.pos[1] + 0.46, st.pos[2] + hz], { quat: yawQuat(st.yaw), mass: 300, state: { burning: 0 }, fuel: 0, madeBy: p.id }); st.hearth = true; w.store.touch('structure', st.id); w.space.rebuild(); practise(w, p, 'joining', 2); say(w, p, 'structure.raised', 'places', p.name + ' built a hearth in ' + st.name, (q) => who(w, q, p) + ' has built a hearth.', { things: [t.id], salience: 0.4 }); return 'The hearth is built. It only needs wood.'; }
    if (d.plan) { const plan = PLANS.find((x) => x.names[0] === d.plan)!, other = unfinished(w, at, 6), st = other?.kind === plan.kind ? other : startBuilding(w, p, plan, d.plot as [number, number, number]), { plot: _p, tries: _t, ...rest } = s; if (p.visitor) return 'The ground is marked out ' + w.where(p, st.pos) + '. Now it needs hands and timber.'; p.plan.unshift({ ...rest, target: '#' + st.id }); return st === other ? undefined : 'You mark out the ground. Now it needs hands and timber.'; }
    const st = w.store.t.structure.get(d.site as Id); if (!st || (st.built ?? 1) >= 1) return 'It is finished.'; const plan = PLANS.find((x) => x.kind === st.kind), total = st.labour?.total ?? 8, tool = toolFor(w, p, ['hammer', 'axe', 'handsaw'], 12); let hours = (d.hours as number) * clamp(p.visitor ? 1 : w.strength(p), 0.25, 1.25) * (0.75 + 0.6 * practised(p, 'joining')) * (tool ? 1.15 : 0.7), used = false;
    const was = st.built!; let to = was, k: Stuff = 'timber';
    for (let i = 0; i < 2 && hours > 0.001 && to < 1; i++) { const frame = to < FRAME - 1e-6; k = frame ? 'timber' : 'cover'; const end = frame ? FRAME : 1, share = Math.min(hours / total, end - to), need = plan ? (frame ? (plan.timber * share) / FRAME : (plan.cover * share) / (1 - FRAME)) : 0, got = need > 0 ? spend(w, p, k, need, st.pos, 20) : need, part = need > 0 ? got / need : 1; if (part > 0) used = true; to += share * part; hours -= share * total; if (part < 0.98) break; if (frame && plan && !plan.cover && to >= FRAME - 1e-6) to = 1; }
    if (!used) return lacking(k, plan ? (k === 'timber' ? plan.timber * (1 - was / FRAME) : plan.cover) : 1, 0); st.built = clamp(to, 0, 1); st.labour = { total, done: total * st.built }; if (was < 0.5 !== st.built < 0.5) w.space.rebuild(); if (st.built >= FRAME && plan) st.roof = plan.roof; practise(w, p, 'joining', 1); p.body.energy = clamp(p.body.energy - 1.2, 0, 100); w.touch(p);
    if (st.built >= 0.995) return finishBuilding(w, p, st, plan); w.store.touch('structure', st.id); if (was < 0.5 && st.built >= 0.5) { clearWalls(w, st); w.space.rebuild(); } w.effect({ kind: 'sound', sound: 'hammer', pos: st.pos, loudness: 0.6 });
    if (Math.floor(was * 4) !== Math.floor(st.built * 4)) say(w, p, 'structure.grew', 'work', p.name + ' brought ' + st.name + ' to ' + Math.round(st.built * 100) + ' of 100', (q) => cap(st.name) + ' is ' + (st.built! < 0.5 ? 'taking shape.' : st.built! < FRAME ? 'standing as a frame.' : 'getting its roof.'), { sound: 45 });
    const left = d.left as number; if (left >= 3 && !p.visitor && p.body.energy > 16 && p.body.food > 14 && p.body.water > 14) { p.plan.unshift({ ...s, target: '#' + st.id, minutes: left } as Step); return; } return st.built < FRAME ? 'The frame is higher than it was.' : 'The roof is coming together.';
  } };
const NOTHING = { id: '', model: 'part', name: '', shape: box(1, 1, 1), material: 'pine', mass: 1, pos: [0, 0, 0], quat: [0, 0, 0, 1], wet: 0, wear: 0, tint: 0, rev: 0 } as Thing;

// ---------------------------------------------------------------- one flat piece out of several
const LASH = 2;
function likeTimber(w: World, p: Person, first?: Thing): Thing[] {
  const all = pieces(w, p, 'timber', first ? w.posOfThing(first) : w.at(p), 6).filter((t) => !t.held && longest(t) > 0.9), lead = first && all.includes(first) ? first : all[0]; if (!lead) return []; const e = extents(lead.shape), L = longest(lead);
  return [lead, ...all.filter((t) => { const f = extents(t.shape); return t !== lead && t.shape.type === lead.shape.type && Math.abs(longest(t) - L) < L * 0.3 && Math.abs(f[1] - e[1]) < e[1] * 0.45 + 0.02; }).sort((a, b) => dist2(a.pos, lead.pos) - dist2(b.pos, lead.pos))];
}
VERBS.lay = { means: 'Set several like logs or planks side by side and lash them into one flat piece. Amount is how many.', fields: ['target', 'amount'], reach: 3, offered: (w, p) => able(w, p, 12) && likeTimber(w, p).length > 1,
  begin(w, p, s) {
    if (!able(w, p, 12)) return 'You cannot do that like this.'; const first = thingOf(w, p, s.target), n = Math.min(likeTimber(w, p, first).length, clamp(Math.round(s.amount ?? 5), 2, 9)); if (n < 2) return 'You need at least two like pieces lying loose here.'; const tie = supply(w, p, 'tie', w.at(p), NEAR); if (tie < LASH * 2) return lacking('tie', LASH * 2, tie);
    const count = Math.min(n, 1 + Math.floor(tie / (LASH * 2))), l = likeTimber(w, p, first)[0]!; face(w, p, l.pos[0], l.pos[2]); return { ms: time(w, p, 8 + count * 11, 'joining'), anim: 'bind', data: { n: count, first: l.id } };
  },
  finish(w, p, s, a) {
    const lead = w.thing(a.data!.first as Id); if (!lead || dist2(lead.pos, w.at(p)) > 7) return 'The pieces are out of reach.'; const row = likeTimber(w, p, lead).slice(0, a.data!.n as number); if (row.length < 2 || row[0] !== lead) return 'There are not enough pieces left.';
    const e = extents(lead.shape), axis = e[0] >= e[2] ? 0 : 2, wide = (t: Thing): number => extents(t.shape)[axis === 0 ? 2 : 0], yaw = yawOf(lead.quat), q = yawQuat(yaw), total = row.reduce((x, t) => x + wide(t) + 0.012, 0), across = rotate(q, axis === 0 ? [0, 0, 1] : [1, 0, 0]), along = rotate(q, axis === 0 ? [1, 0, 0] : [0, 0, 1]), L = Math.min(...row.map(longest));
    const at = lead.pos, spot = (o: number): [number, number] => [at[0] + across[0] * o, at[2] + across[2] * o]; let y = -Infinity; for (let i = -4; i <= 4; i++) for (const j of [-0.45, 0, 0.45]) { const [x, z] = spot((i / 8) * total), px = x + along[0] * L * j, pz = z + along[2] * L * j; y = Math.max(y, w.terrain.height(px, pz) < w.space.tide - 0.1 ? w.space.tide - 0.05 : w.space.ground(px, pz)); }
    let o = -total / 2; for (const t of row) { const b = wide(t) + 0.012, [x, z] = spot(o + b / 2); o += b; w.place(t, [x, y + extents(t.shape)[1] / 2 + 0.02, z], q); }
    const quality = 0.85 + 0.45 * practised(p, 'joining'); let made = 0;
    for (let i = 1; i < row.length; i++) for (const j of [-0.38, 0.38]) { if (spend(w, p, 'tie', LASH, w.at(p), NEAR) < LASH * 0.9) break; const A = row[i - 1]!, B = row[i]!, m: Vec3 = [(A.pos[0] + B.pos[0]) / 2 + along[0] * L * j, (A.pos[1] + B.pos[1]) / 2, (A.pos[2] + B.pos[2]) / 2 + along[2] * L * j], l: Link = { id: newId('ln'), kind: 'lashing', a: A.id, b: B.id, pa: rotate(quatInv(A.quat), sub(m, A.pos)), pb: rotate(quatInv(B.quat), sub(m, B.pos)), strength: 2600 * clamp(quality, 0.4, 1.4), strain: 0, wear: 0, by: p.id }; w.store.put('link', l); w.physics.addLink(l); made++; }
    for (const t of row) { w.physics.wake(t.id); w.touchThing(t); } if (!made) return 'You ran out of rope before anything held.'; practise(w, p, 'joining', 1 + made / 2); say(w, p, 'thing.joined', 'work', p.name + ' lashed ' + row.length + ' pieces side by side', (x) => who(w, x, p) + ' lashes ' + row.length + ' lengths of timber side by side.', { things: row.map((t) => t.id), salience: 0.35, cues: ['timber', 'rope'] }); return cap(['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][row.length - 2]!) + ' pieces lie side by side, fast to one another.';
  } };

/** How much water somebody can move with what they hold. */
const blade = (w: World, p: Person): number => { let m = 0.012; for (const t of w.held(p)) { const e = [...extents(t.shape)].sort((a, b) => b - a); if (e[0]! > 0.4) m = Math.max(m, e[0]! * Math.max(e[1]!, 0.05) * 0.4); } return m; };
const STROKE = 2 * SECOND;
const voyages = new WeakMap<Person, { left: number; from: Vec3; slack: number; t: number }>();
/** Strokes at bow and stern bring the long side into line with the way, or the water holds a raft like a wall. */
function steer(w: World, base: Thing, parts: Thing[], x: number, z: number, force: number): void {
  const long = parts.reduce((a, t) => (longest(t) > longest(a) + 0.01 ? t : a), base), e = extents(long.shape), L = longest(long); if (L < 1.2) return; const k = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2; let a = rotate(long.quat, k === 0 ? [1, 0, 0] : k === 1 ? [0, 1, 0] : [0, 0, 1]);
  const l = Math.hypot(a[0], a[2]); if (l < 0.5) return; const s = a[0] * x + a[2] * z < 0 ? -1 : 1; a = [(a[0] * s) / l, 0, (a[2] * s) / l]; const off = a[0] * z - a[2] * x, side: Vec3 = [-a[2], 0, a[0]], f = clamp(off * 1.6, -1, 1) * force * 0.45 * (STROKE / 1000); if (Math.abs(off) < 0.04) return;
  for (const end of [1, -1]) w.physics.push(long.id, [side[0] * f * end, 0, side[2] * f * end], [long.pos[0] + a[0] * end * L * 0.45, long.pos[1], long.pos[2] + a[2] * end * L * 0.45]);
}
/** While weeks fly by, open water that carries the float freely is crossed leg by leg at the pace the same strokes, wind and current give, without every wave between. Launching, shallows and landing are always felt stroke by stroke. */
function glide(w: World, p: Person, base: Thing, parts: Thing[], mass: number, x: number, z: number, amount: number): Begin | undefined {
  if (w.speed < 1000 || p.visitor || parts.length < 4) return undefined; const at = base.pos, near = piers(w), clear = (l: number): boolean => { for (let s = -1.5; s <= l + 1.5; s += 1.5) for (const o of [-1.5, 0, 1.5]) { const a = at[0] + x * s - z * o, b = at[2] + z * s + x * o; if (w.terrain.height(a, b) > w.space.tide - 0.55 || near(a, b, 0.5)) return false; } return true; };
  let LEG = Math.min(40, amount + 0.1); while (LEG >= 2 && !clear(LEG)) LEG *= 0.6; if (LEG < 2) return undefined;
  const f = 330 * clamp(0.25 + blade(w, p) * 6, 0.3, 1.25) * clamp(w.strength(p), 0.3, 1.2) + tail(w, p), v = (1.5 * f) / (f + 0.45 * mass), c = current(w, at[0], at[2]), ms = Math.round((LEG / v) * 1000), old = voyages.get(p);
  if (!old || w.now - old.t > 20 * SECOND) voyages.set(p, { left: amount, from: w.at(p), slack: 0, t: w.now + ms }); else old.t = w.now + ms; for (const t of parts) w.physics.rest(t.id); p.yaw = yawTowards(x, z); w.touch(p);
  return { ms, anim: 'row', data: { paddle: { bearing: ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360 }, ms, leg: [x * LEG + (c[0] * ms) / 1000, w.space.tide, z * LEG + (c[2] * ms) / 1000] } };
}
/** Move whatever carries this person over the water, one real stroke at a time. bearing is in degrees, amount in metres. finish must hand over to paddled(). */
export function paddle(w: World, p: Person, bearing: number, amount: number): Begin | string {
  const base = w.thing(p.riding); if (!base) return 'Nothing carries you.'; if (!floating(w, base)) return 'It lies on the ground.'; if (p.body.energy < 6) return 'Your arms will not do any more.'; const parts = w.assembly(base.id), mass = parts.reduce((n, t) => n + t.mass, 0), [x, z] = fromBearing(bearing), v = w.physics.velocity(base.id), along = v[0] * x + v[2] * z;
  const far = glide(w, p, base, parts, mass, x, z, amount); if (far) return far;
  // A held blade grips better than hands. Nobody pushes water faster than the water runs past.
  const force = (330 * clamp(0.25 + blade(w, p) * 6, 0.3, 1.25) * clamp(w.strength(p), 0.3, 1.2) + tail(w, p)) * clamp(1.5 - along, 0.1, 1); for (const t of parts) w.physics.push(t.id, [(x * force * (STROKE / 1000) * t.mass) / mass, 0, (z * force * (STROKE / 1000) * t.mass) / mass]);
  const old = voyages.get(p), at = w.at(p); if (!old || w.now - old.t > 20 * SECOND) voyages.set(p, { left: amount, from: at, slack: 0, t: w.now }); else old.t = w.now;
  steer(w, base, parts, x, z, force);
  if (!p.visitor) p.yaw = yawTowards(x, z); p.body.energy = clamp(p.body.energy - 0.012, 0, 100); w.touch(p); if (chance(p.id, w.now) < 0.4) w.effect({ kind: 'splash', pos: [at[0] + x * 0.6, w.space.tide, at[2] + z * 0.6] }); return { ms: STROKE, anim: 'row', data: { paddle: { bearing } } };
}
/** The end of one stroke. Goes on by itself until the distance is covered, the ground is reached or nothing helps. */
export function paddled(w: World, p: Person, s: Step, a: { data?: Record<string, unknown> }): string | undefined {
  const d = a.data!.paddle as { bearing: number }, base = w.thing(p.riding), v = voyages.get(p); if (!base) { voyages.delete(p); return 'You are no longer being carried.'; }
  const leg = a.data!.leg as Vec3 | undefined; if (leg) { for (const t of w.assembly(base.id)) { t.pos = [t.pos[0] + leg[0], t.pos[1] + w.space.tide - leg[1], t.pos[2] + leg[2]]; w.physics.sync(t.id, false); w.touchThing(t); } p.pos = w.at(p); p.body.energy = clamp(p.body.energy - (0.012 * (a.data!.ms as number)) / STROKE, 0, 100); w.touch(p); }
  const at = w.at(p), [x, z] = fromBearing(d.bearing), step = v ? (at[0] - v.from[0]) * x + (at[2] - v.from[2]) * z : 0; if (chance(p.id, w.now, 'k') < 0.05) practise(w, p, 'paddling', 1);
  if (!v) return; v.left -= step; v.from = at; v.slack = step < 0.12 ? v.slack + 1 : Math.max(0, v.slack - 1); const parts = w.assembly(base.id), shoal = parts.some((t) => w.terrain.height(t.pos[0], t.pos[2]) > w.space.tide - 0.3), stop = (text: string): string => { voyages.delete(p); return text; };
  if (v.left <= 0) return stop('You have come as far as you meant to.'); if (shoal && v.slack > 2 || !floating(w, base)) return stop('It scrapes on the bottom. The shore is close enough to step off.'); if (v.slack > 25) return stop('Wind and water hold you where you are.'); if (p.body.energy < 6) return stop('Your arms will not do any more.');
  if (!p.visitor) p.plan.unshift({ ...s, ...(s.target ? {} : { amount: Math.max(1, v.left) }) }); return undefined;
}

// ---------------------------------------------------------------- the dead
const DIG = 2.4;
export const graveFor = (w: World, id: Id): Structure | undefined => [...w.store.t.structure.values()].find((s) => s.holds === id);
/** A place beside earlier graves of this island, or quiet open ground away from the doors. */
function plotFor(w: World, from: Vec3): [number, number, number] | undefined {
  const land = w.space.islandOf(from[0], from[2]), old = [...w.store.t.structure.values()].filter((s) => s.kind === 'grave' && s.island === land && dist2(s.pos, from) < 220).sort((a, b) => dist2(a.pos, from) - dist2(b.pos, from));
  for (const g of old) for (const o of [1.8, -1.8, 3.6, -3.6]) { const [dx, dz] = turn(o, 0, g.yaw), x = g.pos[0] + dx, z = g.pos[2] + dz; if (w.space.footing(x, z) === 1 && w.terrain.height(x, z) > 1 && w.terrain.slope(x, z) < 0.45 && !old.some((q) => q !== g && Math.hypot(q.pos[0] - x, q.pos[2] - z) < 1.5) && !w.space.insideOf(x, z) && !plantsBy(w, [x, 0, z], 1.1, (l) => l.kind !== 'bush').length && w.space.route(from, { x, z }, 1.5)) return [x, z, g.yaw]; }
  return openGround(w, from, 0.9, 1.9, 0, 9, 34) ?? openGround(w, from, 0.9, 1.9, 0, 1, 9);
}
function digGrave(w: World, p: Person, s: Go, g: Structure): Begin | string {
  if ((g.built ?? 1) >= 1) return 'They lie at rest already.'; const go = reach(w, p, { ...s, target: '#' + g.id }, g.pos[0], g.pos[2], 2.6); if (go) return go; face(w, p, g.pos[0], g.pos[2]); const m = clamp(s.minutes ?? 30, 5, 30); return { ms: p.visitor ? time(w, p, m) : m * MINUTE, anim: 'dig', data: { grave: g.id, hours: m / 60 } };
}
function graveWork(w: World, p: Person, s: Go, d: Record<string, unknown>): string | undefined {
  const g = w.store.t.structure.get(d.grave as Id), q = w.person(g?.holds); if (!g || !q || (g.built ?? 1) >= 1) return 'They lie at rest already.'; const spade = toolFor(w, p, ['spade', 'hoe'], 5), was = g.built!; g.built = clamp(was + ((d.hours as number) * clamp(p.visitor ? 1 : w.strength(p), 0.3, 1.2) * (spade ? 1.25 : 0.7)) / DIG, 0, 1); g.labour = { total: DIG, done: DIG * g.built }; w.store.touch('structure', g.id); p.body.energy = clamp(p.body.energy - 1, 0, 100); w.touch(p);
  if (g.built < 0.995) { if (p.visitor || s.verb === 'build') return 'The earth is open. There is more to do.'; p.plan.unshift({ ...s }); return; } g.built = 1; delete g.labour;
  q.carriedBy = undefined; for (const x of w.living()) if (x.grip?.target === q.id) { x.grip = undefined; w.touch(x); } for (const t of w.held(q)) { if (t.attached) continue; w.place(t, [g.pos[0] + 1, g.pos[1] + 0.3, g.pos[2]]); } q.pos = [g.pos[0], g.pos[1] - 1.4, g.pos[2]]; q.inside = g.id; q.posture = 'dead'; q.laid = { t: w.now, how: 'grave' }; w.touch(q);
  const cal = w.store.meta.calendar, yearOf = (t: number): number => dateOf(t, cal).year, text = 'Here lies ' + fullName(q) + '. Born in the year ' + yearOf(q.bornT) + ', died in the year ' + yearOf(q.diedT ?? w.now) + '.' + (s.text ? ' ' + s.text.slice(0, 160) : ''), surface = w.language.render(q.tongue, text), by = p.named ? p.name : 'someone';
  const work = w.store.put('work', { id: newId('wk'), title: surface.slice(0, 40), kind: 'inscription', madeT: w.now, by, island: g.island, readers: [] }), ed = w.store.put('edition', { id: newId('ed'), work: work.id, label: 'inscription', author: by, authorId: p.id, t: w.now, official: false, lang: q.tongue, surface }), [hx, hz] = turn(0, g.d / 2 + 0.12, g.yaw), x = g.pos[0] + hx, z = g.pos[2] + hz;
  g.name = 'the grave of ' + fullName(q); const board = spawn(w, 'sign', [x, w.terrain.height(x, z) + 0.36, z], { name: 'a small board at a grave', shape: box(0.46, 0.7, 0.05), mass: 3, fixed: true, quat: yawQuat(g.yaw), text: { edition: ed.id }, inscription: w.language.render(q.tongue, fullName(q)), madeBy: p.id }); w.space.rebuild(); w.store.touch('structure', g.id);
  const seq = w.happen({ kind: 'person.buried', filter: 'people', text: fullName(q) + ' was buried by ' + fullName(p), people: [p.id, q.id], pos: g.pos, things: [board.id] }, { sight: 45, tell: (v) => cap(w.nameFor(v, q)) + ' is laid in the earth.', salience: 0.9, cues: ['death', 'grave', q.name.toLowerCase()] }); void seq;
  w.remember(p, 'I buried ' + w.nameFor(p, q) + '.', { salience: 0.95, cues: ['death', 'grave', q.name.toLowerCase()] }); for (const v of w.humans()) if (dist2(w.at(v), g.pos) < 25 && w.conscious(v)) { v.body.stress = clamp(v.body.stress - 10, 0, 100); v.expression = 'sad'; if (!v.places.some((k) => k.id === g.id) && v.places.length < 60) v.places.push({ id: g.id, name: g.name, x: g.pos[0], z: g.pos[2] }); w.touch(v); } return 'The earth is closed. A board bears the name.';
}
VERBS.bury = { means: 'Lay a dead person to rest and mark the place. Others can help. Text is added to the inscription.', fields: ['target', 'text'], reach: 2, offered: (w, p) => able(w, p, 12) && [...w.store.t.person.values()].some((q) => !q.alive && !q.laid && !q.being && !q.visitor && dist2(w.at(q), w.at(p)) < 30 && (graveFor(w, q.id)?.built ?? 0) < 1),
  begin(w, p, s: Go) {
    if (!able(w, p, 12)) return 'You cannot do that like this.'; const st = w.store.t.structure.get(resolve(p, s.target) ?? ''), q = st?.holds ? w.person(st.holds) : personOf(w, p, s.target); if (!q) return 'There is nobody here to bury.'; if (q.alive) return 'They are alive.'; if (q.being) return 'It is better left where it lies.'; if (q.laid) return 'They lie at rest already.';
    const g = graveFor(w, q.id); if (g) return digGrave(w, p, s, g); if (q.carriedBy && q.carriedBy !== p.id && w.person(q.carriedBy)?.alive) return 'Somebody is carrying them already.'; if (s.stage !== 'carry' && dist2(w.at(q), w.at(p)) > 2.6 && q.carriedBy !== p.id) return 'They are out of reach.';
    if (s.stage === 'carry' && s.plot) { if (q.carriedBy !== p.id) return 'You had to lay them down.'; if (p.visitor) return { ms: 2000, anim: 'kneel', data: { lay: s.plot } }; const pts = w.space.route(w.at(p), { x: s.plot[0], z: s.plot[1] }, 1.2); return { ms: pts?.length ? travel(w, p, pts) : 1000, data: { lay: s.plot } }; }
    const plot = p.visitor ? openGround(w, w.at(p), 0.9, 1.9, 0, 1, 14) : plotFor(w, w.at(p)); if (!plot) return 'There is no open ground here to dig.'; return { ms: 20 * SECOND, anim: 'kneel', data: { lift: plot } };
  },
  finish(w, p, s: Go, a) {
    if (arrived(w, p, a.data)) return; const d = a.data!, q = personOf(w, p, s.target); if (d.grave) return graveWork(w, p, s, d); if (!q || q.alive) return 'There is nobody here to bury.';
    if (d.lift) { if (graveFor(w, q.id)) { if (!p.visitor) p.plan.unshift({ ...s }); return; } if (q.carriedBy && q.carriedBy !== p.id && w.person(q.carriedBy)?.alive) return 'Somebody is carrying them already.'; for (const t of w.held(p)) if (!t.attached && t.held!.slot !== 'back' && !['spade', 'hoe'].includes(t.model)) w.place(t, [w.at(p)[0] + 0.4, w.at(p)[1] + 0.4, w.at(p)[2]]); q.carriedBy = p.id; q.inside = undefined; q.seat = undefined; p.grip = { target: q.id, since: w.now }; w.touch(q); w.touch(p); say(w, p, 'person.lifted', 'people', p.name + ' lifted the body of ' + q.name, (v) => who(w, v, p) + ' lifts ' + w.nameFor(v, q) + ' and carries them away.', { people: [q.id], salience: 0.5, cues: ['death'] }); p.plan.unshift({ ...s, stage: 'carry', plot: d.lift } as Step); return; }
    const [x, z, yaw] = d.lay as [number, number, number]; if (p.motion) arrive(w, p); if (graveFor(w, q.id) || q.laid || q.carriedBy !== p.id) { if (p.grip?.target === q.id) { p.grip = undefined; w.touch(p); } return q.laid ? 'They lie at rest already.' : 'You had to lay them down.'; } const far = !p.visitor && Math.hypot(w.at(p)[0] - x, w.at(p)[2] - z) > 4; if (p.grip?.target === q.id) p.grip = undefined; q.carriedBy = undefined; const at: Vec3 = far ? w.at(p) : [x, w.terrain.height(x, z), z]; q.pos = [at[0], at[1], at[2]]; w.touch(p); w.touch(q); if (far) return 'You could not carry them further.';
    for (const l of plantsBy(w, [x, 0, z], 1, (k) => k.kind === 'bush' || k.kind === 'stump')) w.store.drop('plant', l.id); const st: Structure = { id: newId('st'), kind: 'grave', name: 'an open grave', island: w.space.islandOf(x, z) ?? p.island, pos: [x, w.terrain.height(x, z), z], yaw, w: 0.9, d: 1.9, h: 0.9, roof: 'none', wall: 'stone', style: 'pine', doors: [], windows: [], wear: 0, built: 0.02, labour: { done: 0, total: DIG }, by: p.id, holds: q.id };
    w.store.put('structure', st); w.space.rebuild(); const me = w.space.stand(w.at(p)[0], w.at(p)[2], 4); if (me && !p.visitor) { p.pos = [me[0], w.space.ground(me[0], me[1]), me[1]]; w.touch(p); } const { stage: _g, plot: _p, ...rest } = s; if (!p.visitor) p.plan.unshift(rest as Step); say(w, p, 'grave.begun', 'people', p.name + ' began to dig a grave for ' + q.name, (v) => who(w, v, p) + ' begins to dig a grave.', { people: [q.id], salience: 0.5, cues: ['death', 'grave'] }); return p.visitor ? cap(w.nameFor(p, q)) + ' lies ' + w.where(p, st.pos) + ', beside the first cut of the grave.' : undefined;
  } };

// ---------------------------------------------------------------- order
const HOLDERS = new Set<ThingModel>(['shelf', 'chest', 'cabinet', 'crate', 'basket', 'box']);
/** Portions that can be poured together without anybody noticing a difference. */
const alike = (a: Thing, b: Thing): boolean => a.model === b.model && a.name === b.name && a.material === b.material && a.special?.kind === b.special?.kind && a.special?.data.crop === b.special?.data.crop && a.owner === b.owner && !a.text && !b.text && !net(a);
const litter = (w: World, p: Person, t: Thing): boolean => !t.fixed && !t.held && !t.attached && ours(w, p, t) && !t.device;
function mess(w: World, p: Person): Thing[] { const at = w.at(p), st = w.space.insideOf(at[0], at[2]), all = [...w.around(st ? st.pos : at, st ? Math.hypot(st.w, st.d) / 2 + 0.2 : 7)]; return all.filter((t) => { const a = w.posOfThing(t); return litter(w, p, t) && w.space.insideOf(a[0], a[2])?.id === st?.id; }); }
VERBS.clean = { means: 'Sweep, wash up and put loose things back where they belong.', fields: ['minutes'], offered: (w, p) => able(w, p, 4),
  begin(w, p, s) { return able(w, p, 4) ? { ms: time(w, p, clamp(s.minutes ?? 12, 2, 60)), anim: toolFor(w, p, ['broom'], 6) ? 'sweep' : chance(p.id, w.now) < 0.5 ? 'wash' : 'reach', data: { n: clamp(Math.round((s.minutes ?? 12) * 1.2), 4, 20) } } : 'You cannot do that like this.'; },
  finish(w, p, _s, a) {
    let left = a.data!.n as number; const done = { merged: 0, stored: 0, burnt: 0, thrown: 0 }, all = mess(w, p), at = w.at(p), st = w.space.insideOf(at[0], at[2]), tied = new Set<Id>(); for (const l of w.store.t.link.values()) { tied.add(l.a); if (l.b) tied.add(l.b); }
    for (const t of all) if (left > 0 && !t.gone && t.model === 'food' && t.spoilT && t.spoilT < w.now - DAY / 2) { w.destroy(t, 'spoiled'); done.thrown++; left--; }
    const heaps = all.filter((t) => !t.gone && ((t.portions ?? 0) > 0 && ['food', 'rope', 'seed', 'herb', 'cord_reel', 'fastener', 'wire', 'sheet'].includes(t.model) || t.model === 'firewood')), gone = new Set<Id>();
    for (let i = 0; i < heaps.length && left > 0; i++) for (let j = i + 1; j < heaps.length && left > 0; j++) {
      const x = heaps[i]!, y = heaps[j]!; if (gone.has(x.id) || gone.has(y.id) || !alike(x, y)) continue;
      if (x.model === 'firewood') { if (x.mass + y.mass > 34 || dist2(w.posOfThing(x), w.posOfThing(y)) < 1.2 && x.mass > 6 && y.mass > 6) continue; x.fuel = (x.fuel ?? x.mass) + (y.fuel ?? y.mass); x.wet = (x.wet * x.mass + y.wet * y.mass) / (x.mass + y.mass); }
      else { const n = (x.portions ?? 0) + (y.portions ?? 0); if (n > 90) continue; if (x.spoilT && y.spoilT) x.spoilT = Math.round((x.spoilT * x.portions! + y.spoilT * y.portions!) / n); x.portions = n; }
      x.mass += y.mass; gone.add(y.id); w.destroy(y, 'put together with the rest'); if (x.model === 'firewood') stacked(w, x); else w.touchThing(x); done.merged++; left--;
    }
    const scraps = all.filter((t) => !t.gone && WOOD.has(t.material) && !tied.has(t.id) && ['offcut', 'part', 'plank', 'log'].includes(t.model) && t.mass < 0.9 && !/handle/.test(t.name)).slice(0, left);
    if (scraps.length) { const kg = scraps.reduce((n, t) => n + t.mass, 0), heap = all.find((t) => !t.gone && t.model === 'firewood' && t.mass < 30); for (const t of scraps) w.destroy(t, 'swept up'); if (heap) { heap.mass += kg; heap.fuel = (heap.fuel ?? 0) + kg; stacked(w, heap); } else yieldUp(w, p, 'firewood', { name: 'a bundle of scraps', mass: kg, fuel: kg, shape: box(0.3, 0.14, 0.2) }, { hands: false }); done.burnt = scraps.length; left -= scraps.length; }
    const homes = [...w.around(st ? st.pos : at, st ? Math.hypot(st.w, st.d) / 2 : 7)].filter((t) => HOLDERS.has(t.model) && t.holds && !t.inside && !t.lock?.locked && ours(w, p, t) && w.space.insideOf(t.pos[0], t.pos[2])?.id === st?.id), count = new Map(homes.map((t) => [t.id, w.contents(t).length]));
    for (const t of all) { if (left <= 0) break; if (t.gone || t.inside || tied.has(t.id) || t.holds || t.mass > 5 || longest(t) > 1.35 || ['stool', 'bench', 'firewood', 'boulder', 'broom', 'lantern', 'fishing_rod', 'ball', 'hoop'].includes(t.model) || topOf(t) - w.space.ground(t.pos[0], t.pos[2]) > 0.5 || w.now - (t.madeT ?? 0) < 20 * MINUTE && t.madeBy !== p.id) continue; const to = homes.filter((h) => count.get(h.id)! < h.holds! && longest(t) <= longest(h) * 1.05).sort((x, y) => Number(w.contents(y).some((c) => c.model === t.model)) - Number(w.contents(x).some((c) => c.model === t.model)) || count.get(x.id)! - count.get(y.id)!)[0]; if (!to) continue; w.store_(t, to); w.space.invalidate(t.pos[0], t.pos[2]); count.set(to.id, count.get(to.id)! + 1); done.stored++; left--; }
    if (st) { st.wear = clamp(st.wear - 0.002, 0, 1); w.store.touch('structure', st.id); } practise(w, p, 'care', 0.4); p.body.stress = clamp(p.body.stress - 2, 0, 100); w.touch(p); const n = done.merged + done.stored + done.burnt + done.thrown, words = [done.stored ? 'things are back in their places' : '', done.merged ? 'loose heaps are put together' : '', done.burnt ? 'the scraps will do for the fire' : '', done.thrown ? 'what had spoiled is gone' : ''].filter(Boolean);
    if (n) say(w, p, 'place.tidied', 'work', p.name + ' tidied ' + (st?.name ?? 'the ground') + ' (' + done.stored + ' stored, ' + done.merged + ' merged, ' + done.burnt + ' scraps, ' + done.thrown + ' spoiled)', (q) => who(w, q, p) + ' is cleaning up.', { sight: 15 }); return n ? cap(list(words)) + '.' : 'The floor is swept clean.';
  } };
void closed; void placeOf; export type { VerbDef }; export { CRAFTS, levelGround, spend, supply, time };
