// Great works: castles, towers, walls, halls and bridges that many hands raise over seasons. A plan is a sheet anybody may read, copy and change.
// Nothing here decides that something is built. It gives people who have a reason the means, and lets stone, timber, skill and weather do the rest.
import { CHUNK_SIZE, DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import { COVER, type StructureKind } from '../shared/scene.ts';
import type { Step, Verb } from '../shared/mind.ts';
import { GREAT, PASSAGE, dais, floors, screen, THICK } from '../shared/works.ts';
import type { GreatWork, Person, Routine, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id as ref, spot, type Habit } from './habit.ts';
import { PRESETS, extents } from './catalog.ts';
import { rise as lift } from './found.ts';
import { wildNear } from './land.ts';
import { practise, practised, spawn } from './matter.ts';
import { impact } from './life.ts';
import { VERBS, arrive, cap, resolve, thingOf, travel, type Begin, type VerbDef } from './verbs.ts';
import { CRAFTS, levelGround, ours, spend, supply, time } from './craft.ts';
import { knows, learnArt } from './arts.ts';
import { tieOf } from './ties.ts';
import { CALLED, DESIGNS, GREAT_WORKS, LINK, altered, cost, designOf, planFor, total, written, type Design, type GreatPlan, type PlanPart } from './plans.ts';
import { chance, clamp, dist2, hash, list, newId, turn, quatMul, yawQuat, yawTowards } from './util.ts';
export { GREAT_WORKS, LINK } from './plans.ts';

/** Something that speaks for building: by whom, in words for the record, which designs would answer it, and how strongly it draws people, 1 for an ordinary need. */
export interface Ground { by?: Id; why: string; kinds: Design[]; pull: number }
/** Asked once in a while for each settled place. Whoever knows of another reason adds it here. */
export const REASONS: ((w: World, site: Id) => Ground | undefined)[] = [];

interface Go extends Step { tries?: number; stage?: string; spot?: [number, number, number] }
const CRAFT = 'masonry';
/** From 0 for a beginner to 1 for a master. */
export const mastery = (p: Person): number => Math.max(practised(p, CRAFT), LINK.depth?.(p, CRAFT) ?? 0, 0.35 * practised(p, 'joining'));
const who = (w: World, q: Person, p: Person): string => cap(w.nameFor(q, p));
const able = (w: World, p: Person, age: number): boolean => w.conscious(p) && !p.carriedBy && !p.riding && !w.swimming(p) && w.age(p) >= age;
const tell = (w: World, p: Person, kind: string, filter: 'work' | 'places' | 'knowledge', text: string, seen: (q: Person) => string | null, o: { sight?: number; sound?: number; salience?: number; cues?: string[]; things?: Id[]; people?: Id[] } = {}): number =>
  w.happen({ kind, filter, text, people: [p.id, ...(o.people ?? [])], pos: w.at(p), ...(o.things ? { things: o.things } : {}) }, { sight: o.sight ?? 45, ...(o.sound ? { sound: o.sound } : {}), tell: (q, visible) => (visible ? seen(q) : null), ...(o.salience ? { salience: o.salience } : {}), ...(o.cues ? { cues: o.cues } : {}) });

// ---------------------------------------------------------------- the works themselves
const works = (w: World): IterableIterator<GreatWork> => w.store.t.raising.values();
export const worksOf = (w: World, island: Id): GreatWork[] => [...works(w)].filter((g) => g.island === island);
export const partsOf = (w: World, g: GreatWork): Structure[] => g.parts.flatMap((x) => (x && w.store.t.structure.get(x)) || []);
export const workOf = (w: World, st: Structure | undefined): GreatWork | undefined => (st?.of ? w.store.t.raising.get(st.of) : undefined);
const inWork = (g: GreatWork, x: number, z: number): [number, number] => turn(x - g.x, z - g.z, -g.yaw);
const place = (g: GreatWork, x: number, z: number): [number, number] => { const [a, b] = turn(x, z, g.yaw); return [g.x + a, g.z + b]; };
const inPart = (w: World, st: Structure, x: number, z: number, y = 0): Vec3 => { const [a, b] = turn(x, z, st.yaw); return [st.pos[0] + a, st.pos[1] + y, st.pos[2] + b]; };
/** Height of the ground over the water that belongs there: the sea, a lake or a river. */
const above = (w: World, x: number, z: number): number => w.terrain.height(x, z) - w.terrain.level(x, z);
/** Along the walls of the upper chamber of a hall, or of a tower's first floor, where nothing stands yet. */
LINK.room = (w, st) => {
  if (st.kind !== 'keep' && st.kind !== 'tower') return undefined; const y = floors(st)[0]!, Z = st.d / 2 - THICK[st.kind]! - 1.1, [a, b] = st.kind === 'keep' ? [screen(st) + 1.2, st.w / 2 - THICK.keep! - 2.3] : [-0.4, st.w / 2 - THICK.tower! - 1.1]; let best: Vec3 | undefined, score = -1;
  for (let x = a; x <= b + 0.01; x += 0.5) for (let z = st.kind === 'keep' ? -Z : -0.4; z <= Z; z += 0.5) { const at = inPart(w, st, x, z, y), free = Math.min(3, ...[...w.around(at, 3)].filter((t) => Math.abs(t.pos[1] - at[1]) < 1.6 && !t.held).map((t) => dist2(t.pos, at))), v = free + 0.2 * Math.max(Math.abs(x - (a + b) / 2), Math.abs(z)); if (free > 1.25 && v > score) { score = v; best = at; } }
  return best && '@' + best[0].toFixed(2) + ',' + best[2].toFixed(2) + ',' + best[1].toFixed(2);
};
export const yardOf = (w: World, workId: Id): Vec3 | undefined => { const g = w.store.t.raising.get(workId); if (!g) return undefined; const [x, z] = place(g, ...g.plan.yard); return [x, w.terrain.height(x, z), z]; };
const standing = (w: World, workId: Id, ...kinds: StructureKind[]): Structure | undefined => { const g = w.store.t.raising.get(workId); return g && partsOf(w, g).find((s) => kinds.includes(s.kind) && (s.built ?? 1) >= 1 && s.wear < 0.9); };
export const hallOf = (w: World, workId: Id): Structure | undefined => standing(w, workId, 'keep');
LINK.hall = hallOf;
/** Where arms may hang: the room beside the gate, else the foot of a tower. */
export const armouryOf = (w: World, workId: Id): Structure | undefined => standing(w, workId, 'gatehouse', 'tower');
/** Hours each person has given to a work, all kinds of labour together. */
export const hoursOf = (w: World, workId: Id): Record<Id, number> => Object.fromEntries(Object.entries(w.store.t.raising.get(workId)?.hours ?? {}).map(([k, v]) => [k, Object.values(v).reduce((a, b) => a + b, 0)]));
/** Places to look out from: the walks and the tops of the towers. Each carries its height. */
export function watchPosts(w: World, island: Id): Vec3[] {
  const out: Vec3[] = []; if (!GREAT_WORKS.on) return out;
  for (const g of worksOf(w, island)) for (const s of partsOf(w, g)) { if ((s.built ?? 1) < 1 || (s.breach ?? 0) > 0.4 || s.wear > 0.85) continue; if (s.kind === 'rampart') out.push(inPart(w, s, 0, 0, s.h)); else if (s.kind === 'tower') out.push(inPart(w, s, 0.6, 0.6, floors(s).at(-1)!)); else if (s.kind === 'gatehouse') out.push(inPart(w, s, 0, 0, floors(s).at(-1)!)); }
  return out;
}
const credit = (w: World, g: GreatWork, p: Person, kind: 'building' | 'quarrying' | 'hauling' | 'digging' | 'timber', h: number): void => { const o = (g.hours[p.id] ??= {}); o[kind] = (o[kind] ?? 0) + h; w.store.touch('raising', g.id); };
/** The one whose hand counts for most on the building site: the best mason who has worked there and is still about. */
export const leaderOf = (w: World, g: GreatWork): Person | undefined => [g.by, ...Object.keys(g.hours)].map((x) => w.person(x)).filter((q): q is Person => !!q?.alive && !q.visitor && q.island === g.island).sort((a, b) => mastery(b) - mastery(a))[0];

// ---------------------------------------------------------------- where it can stand
interface Lie { x: number; z: number; yaw: number; y: number }
/** Ground for a whole plan around a place. The gate looks towards where people come from. */
export function groundFor(w: World, plan: GreatPlan, from: Vec3, least: number, most: number, island?: Id): Lie | undefined {
  const ditch = plan.ditch ? 11 : 4, W = plan.w + 3, D = plan.d + ditch, R = Math.hypot(W, D) / 2, near = [...w.store.t.structure.values()].filter((s) => dist2(s.pos, from) < most + R + 25), slack = clamp(Math.min(W, D) * 0.16, 1.2, 6), green = w.store.t.thing.get(island + '.commons')?.pos; let best: Lie | undefined, score = Infinity;
  for (let r = least; r <= most; r += Math.max(2.5, R * 0.16)) { const n = Math.max(1, Math.round((r * 6.28) / Math.max(3, R * 0.25))); for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + r, x = from[0] + Math.cos(a) * r, z = from[2] + Math.sin(a) * r; if (above(w, x, z) < 1.2 || w.terrain.roof(x, z) !== undefined || island && w.space.islandOf(x, z) !== island || r * 0.05 >= score) continue;
    const yaw = r < 1 ? 0 : yawTowards(from[0] - x, from[2] - z), [cx, cz] = turn(0, -(ditch - 4) / 2, yaw); if (green && Math.hypot(green[0] - x, green[2] - z) < Math.min(W, D) / 2 + 7) continue; if (near.some((s) => { const [lx, lz] = turn(s.pos[0] - x - cx, s.pos[2] - z - cz, -yaw), q = Math.hypot(s.w, s.d) / 2 + 0.8; return Math.abs(lx) < W / 2 + q && Math.abs(lz) < D / 2 + q; })) continue;
    let lo = Infinity, hi = -Infinity, sum = 0, m = 0, ok = true; const step = Math.max(1, Math.ceil(Math.max(W, D) / 9));
    for (let i = -W / 2; i <= W / 2 + 0.01 && ok; i += W / Math.max(2, Math.round(W / step))) for (let j = -D / 2; j <= D / 2 + 0.01; j += D / Math.max(2, Math.round(D / step))) { const [ox, oz] = turn(i, j, yaw), px = x + cx + ox, pz = z + cz + oz, h = w.terrain.height(px, pz), c = w.terrain.cover(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; m++; if (h - w.terrain.level(px, pz) < 1.05 || c === COVER.floor || c === COVER.soil || W < 20 && c === COVER.path) { ok = false; break; } }
    if (!ok || hi - lo > slack * 1.6) continue; const v = (hi - lo) * 1.4 + r * 0.05; if (v >= score) continue; const [gx, gz] = turn(0, -D / 2 - 2, yaw); if (!w.space.route(from, { x: x + gx, z: z + gz }, 2)) continue; score = v; best = { x, z, yaw, y: sum / m };
  } }
  return best;
}
const grown = (w: World, x: number, z: number, W: number, D: number, yaw: number): { id: Id; kind: string; scale: number }[] => { wildNear(w, x, z, W + D); const out = []; for (const l of w.store.t.plant.values()) { if (Math.abs(l.x - x) > W + D || Math.abs(l.z - z) > W + D) continue; const [a, b] = turn(l.x - x, l.z - z, -yaw); if (Math.abs(a) < W / 2 && Math.abs(b) < D / 2) out.push(l); } return out; };

// ---------------------------------------------------------------- setting it down
const raw = (w: World, g: GreatWork, p: PlanPart, by: Id | undefined, built: number): Structure => {
  const id = newId('st'), [x, z] = place(g, p.x, p.z), hours = cost(p).hours;
  return { id, of: g.id, kind: p.kind, name: p.name, island: g.island, pos: [x, g.y + 0.06, z], yaw: g.yaw + p.yaw, w: p.w, d: p.d, h: p.h, roof: p.roof, wall: p.wall, style: 'terrace', doors: p.doors.map((d, i) => ({ ...d, id: id + '.door' + (i + 1) })), windows: p.windows.map((o) => ({ ...o })), wear: 0, finish: 0.4, ...(g.people ? { people: g.people } : {}), ...(p.joins ? { joins: p.joins } : {}), ...(p.way !== undefined ? { way: p.way } : {}), ...(built < 1 ? { built, labour: { done: hours * built, total: hours } } : {}), ...(by ? { by } : {}) };
};
/** Level the court, fell what grows there and dig the ditch. */
function prepare(w: World, g: GreatWork, by?: Person): void {
  const { plan } = g, W = plan.w + 3, D = plan.d + 3; const [mx, mz] = place(g, 0, -(plan.d - 7) / 2 - 7), logs = [...grown(w, g.x, g.z, W, D, g.yaw), ...(plan.ditch ? grown(w, mx, mz, plan.w + 8, 7, g.yaw) : [])], trees = logs.filter((l) => l.kind === 'pine' || l.kind === 'birch'); for (const id of new Set(logs.map((l) => l.id))) w.store.drop('plant', id);
  levelGround(w, { x: g.x, z: g.z, w: plan.w + 1.5, d: plan.d + 1.5, yaw: g.yaw, h: g.y, blend: clamp(Math.min(plan.w, plan.d) * 0.16, 1.6, 6.5), ...(plan.w > 20 ? { cover: COVER.path } : plan.parts[0]!.kind === 'road' ? {} : { cover: COVER.floor }) });
  const [yx, yz] = place(g, plan.yard[0] + 4, plan.yard[1]); if (by) for (let i = 0; i < Math.min(9, trees.length); i++) { const len = 1.5, t = spawn(w, 'log', [yx, g.y + 0.2 + 0.3 * Math.floor(i / 3), yz + (i % 3) * 0.34], { name: 'a log', mass: 34, shape: { type: 'cylinder', radius: 0.12, length: len }, quat: yawQuat(g.yaw) }); w.physics.rest(t.id); }
  if (plan.ditch) { const z0 = -(plan.d - 7) / 2 - 7, out = plan.w / 2 + 3; trench(w, g, -out, out, z0, 4.4, 2.3); }
}
/** Lower the ground along a strip across the front. At both ends it rises gently, so whoever is down there walks out. */
function trench(w: World, g: GreatWork, x0: number, x1: number, z: number, wide: number, deep: number): void {
  const { dug } = w.terrain, tiles = new Set<string>(), seen = new Set<string>();
  for (let a = x0 - 1; a <= x1 + 1; a += 0.5) for (let b = z - wide / 2 - 0.5; b <= z + wide / 2 + 0.5; b += 0.5) { const [x, zz] = place(g, a, b), ix = Math.round(x), iz = Math.round(zz), k = ix + ',' + iz; if (seen.has(k)) continue; seen.add(k); const [lx, lz] = inWork(g, ix, iz), rim = lx <= x1 && lx >= x0 ? clamp(Math.min((wide / 2 + 0.5 + lz - z) / 0.9, /* Steeper towards the wall, nobody climbs there. */ (wide / 2 + 0.2 - lz + z) / 0.4), 0, 1) : 0; if (!rim) continue; dug.set(k, Math.min(dug.get(k) ?? 0, -deep * rim * clamp(Math.min(lx - x0, x1 - lx) / 8, 0, 1))); tiles.add(Math.floor(ix / CHUNK_SIZE) + ',' + Math.floor(iz / CHUNK_SIZE)); }
  spread(w, tiles, [g.x, g.y, g.z]);
}
/** The ground changed in these tiles: tell the store, the walkers, the stones and the page. */
function spread(w: World, tiles: Set<string>, at: Vec3): void {
  w.terrain.forget(); w.store.meta.dug = Object.fromEntries(w.terrain.dug);
  // What stands or lies there comes down with the ground.
  const on = (x: number, z: number): boolean => tiles.has(Math.floor(x / CHUNK_SIZE) + ',' + Math.floor(z / CHUNK_SIZE));
  for (const l of w.store.t.plant.values()) if (on(l.x, l.z)) { const h = w.terrain.height(l.x, l.z); if (Math.abs(l.y - h) > 0.1) { l.y = h; w.store.touch('plant', l.id); } }
  for (const t of w.store.t.thing.values()) if (!t.gone && !t.held && !t.inside && !t.attached && on(t.pos[0], t.pos[2]) && !w.space.insideOf(t.pos[0], t.pos[2])) { const y = w.terrain.height(t.pos[0], t.pos[2]) + extents(t.shape)[1] / 2 + 0.02, up = t.pos[1] - y; if (up > 0.25 && up < 4 && ![...w.around(t.pos, 1.2)].some((x) => x.id !== t.id && !x.held && !x.inside && x.pos[1] < t.pos[1])) { w.place(t, [t.pos[0], y, t.pos[2]]); w.physics.wakeNear(t.pos, 1.5); } }
  for (const k of tiles) { const [i, j] = k.split(',').map(Number) as [number, number]; w.terrain.revs.set(k, (w.terrain.revs.get(k) ?? 1) + 1); w.physics.regrade((i + 0.5) * CHUNK_SIZE, (j + 0.5) * CHUNK_SIZE); w.onEffect({ id: 'terrain', t: w.now, kind: 'dust', pos: [(i + 0.5) * CHUNK_SIZE, at[1], (j + 0.5) * CHUNK_SIZE] }); } w.space.rebuild();
}
/** The people whose manner of building somebody grew up with: the largest share of their blood, nothing for humans. */
const mannerOf = (p: Person | undefined): string | undefined => { const b = Object.entries((p?.look as { blood?: Record<string, number> } | undefined)?.blood ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0]; return b === 'human' ? undefined : b; };
/** Mark out a plan on the ground. From here on it needs hands. */
export function begin(w: World, by: Person | undefined, plan: GreatPlan, lie: Lie, o: { wish?: Id; why?: string; sheet?: Id; people?: string } = {}): GreatWork {
  const people = o.people ?? mannerOf((o.wish && w.store.t.person.get(o.wish)) || by);
  const g: GreatWork = { id: newId('gw'), name: plan.name, plan, by: by?.id ?? '', island: w.space.islandOf(lie.x, lie.z) ?? by?.island ?? '', x: lie.x, z: lie.z, y: Math.max(w.terrain.level(lie.x, lie.z) + 1.3, lie.y), yaw: lie.yaw, begunT: w.now, hours: {}, parts: plan.parts.map(() => null), ground: { done: 0, total: Math.max(1, (plan.w * plan.d) / 28 + (plan.ditch ? plan.w * 0.9 : 0)) }, ...(o.wish ? { wish: o.wish } : {}), ...(o.why ? { why: o.why } : {}), ...(o.sheet ? { sheet: o.sheet } : {}), ...(people && people !== 'human' ? { people } : {}) };
  w.store.put('raising', g);
  const id = newId('st'); g.marked = id; w.store.put('structure', { id, of: g.id, kind: 'road', name: 'the ground marked out for ' + plan.name, island: g.island, pos: [g.x, w.terrain.height(g.x, g.z), g.z], yaw: g.yaw, w: plan.w, d: plan.d, h: 0.9, roof: 'none', wall: 'open', style: 'terrace', doors: [], windows: [], wear: 0, built: 0.01, labour: { done: 0, total: g.ground!.total }, ...(by ? { by: by.id } : {}) }); w.space.rebuild();
  // What a village begins for a reason of its own belongs to nobody, until somebody claims it.
  LINK.entrust?.(w, g.id, o.wish ?? (o.why ? undefined : by?.id), 'built'); if (by) tell(w, by, 'work.begun', 'places', by.name + ' marked out the ground for ' + plan.name + (o.why ? ', because ' + o.why : ''), (q) => who(w, q, by) + ' drives in stakes and stretches cords between them. It is the outline of ' + plan.name + '.', { sight: 90, salience: 0.6, cues: ['building', plan.kind, by.name] }); return g;
}
/** Parts that may be worked on now, those under way first. */
export function open(w: World, g: GreatWork): number[] {
  if (g.ground || g.doneT) return []; const done = (i: number): boolean => { const s = g.parts[i] && w.store.t.structure.get(g.parts[i]!); return !!s && (s.built ?? 1) >= 1; };
  const all = g.plan.parts.map((_, i) => i).filter((i) => g.parts[i] !== '' && !done(i) && (g.plan.parts[i]!.after ?? []).every((k) => g.parts[k] === '' || done(k))), hands = Object.keys(g.hours).length, most = clamp(1 + Math.floor(hands / 5), 1, 4);
  return [...all.filter((i) => g.parts[i]), ...all.filter((i) => !g.parts[i]).sort((a, b) => +(g.plan.parts[b]!.kind === 'bridge') - +(g.plan.parts[a]!.kind === 'bridge'))].slice(0, most);
}
function lay(w: World, g: GreatWork, i: number, p: Person | undefined): Structure {
  const st = raw(w, g, g.plan.parts[i]!, p?.id, 0.01); delete st.finish; g.parts[i] = st.id; w.store.put('structure', st); w.store.touch('raising', g.id); w.space.rebuild(); if (p) tell(w, p, 'structure.begun', 'places', p.name + ' laid the first stones of ' + st.name, (q) => who(w, q, p) + ' lays the first stones of ' + st.name + '.', { salience: 0.35, cues: ['building', st.kind] }); return st;
}
const put = (w: World, st: Structure, model: Thing['model'], x: number, z: number, y: number, extra: Partial<Thing> & { turn?: number } = {}): Thing => { const { turn: t = 0, ...o } = extra, at = inPart(w, st, x, z, y), size = { shape: o.shape ?? PRESETS[model].shape, model }; return spawn(w, model, [at[0], at[1] + lift(size) + 0.01, at[2]], { quat: PRESETS[model].upright ? quatMul(yawQuat(st.yaw + t), [0, 0, Math.SQRT1_2, Math.SQRT1_2]) : yawQuat(st.yaw + t), ...(st.by ? { madeBy: st.by } : {}), ...o }); };
/** What belongs into a room once it has a roof: made by the same hands from the same timber. */
function furnish(w: World, st: Structure): void {
  const W = st.w / 2, D = st.d / 2, t = THICK[st.kind] ?? 0.3, X = W - t, Z = D - t, Q = Math.PI / 2, box = (x: number, y: number, z: number): Thing['shape'] => ({ type: 'box', size: [x, y, z] });
  /** A lamp on a bracket at a wall, where neither door nor window is in the way, and no higher than somebody can reach to light it. */
  const lamp = (side: number, o: number, y = 1.6, out = false): void => {
    if (st.doors.some((v) => v.side === side && Math.abs(v.offset - o) < v.width / 2 + 0.3) || !out && st.windows.some((v) => v.side === side && Math.abs(v.offset - o) < 1)) return; const q = (side % 2 ? W : D) + (out ? 0.17 : -t - 0.17), n = side === 0 || side === 3 ? -1 : 1;
    put(w, st, 'lantern', side % 2 ? n * q : o, side % 2 ? o : n * q, y, { name: 'a wall lamp', shape: { type: 'cylinder', radius: 0.13, length: 0.46 }, mass: 3, fuel: 60, fixed: true, turn: [0, -Q, Math.PI, Q][side]! + (out ? Math.PI : 0) });
  };
  if (st.kind === 'keep') {
    const d = dais(st), up = floors(st)[0]!, s = screen(st), mid = (d.x1 + s) / 2; put(w, st, 'throne', d.x0 + 0.7, 0, d.y, { name: 'a high seat of carved pine', turn: -Q, fixed: true });
    put(w, st, 'hearth', mid, Z - 0.6, 0, { name: 'the great hearth', mass: 600, state: { burning: 0 }, fuel: 0, fixed: true }); st.hearth = true;
    const tight = 2 * (Z - 3.4) < 2.7; if (tight) put(w, st, 'bench', mid, 0, 0, { name: 'a long bench', shape: box(3.2, 0.44, 0.34), mass: 20 }); /* In a small hall the two tables share the bench between them. */
     for (const z of [-Z + 3.4, Z - 3.4]) { put(w, st, 'table', mid, z, 0, { name: 'a long table', shape: box(3.4, 0.76, 0.85), mass: 60 }); for (const k of tight ? [0.8 * Math.sign(z)] : [-0.8, 0.8]) put(w, st, 'bench', mid, z + k, 0, { name: 'a long bench', shape: box(3.2, 0.44, 0.34), mass: 20 }); }
    for (const [i, z] of [-Z + 1.5, Z - 1.6].entries()) put(w, st, 'bed', s + 1.8, z, up, { name: i ? 'a wide bed' : 'a bed with posts', material: 'pine', turn: Q }); put(w, st, 'chest', s + 0.6, 0.4, up, { name: 'a heavy chest', turn: Q });
    for (const [x, z, y] of [[d.x1 + 0.4, -Z + 0.6, 0], [s - 0.6, Z - 0.6, 0], [s + 0.7, 1.4, up]] as const) put(w, st, 'lantern', x, z, y, { fuel: 60 });
    for (const side of [0, 2]) for (const o of [d.x0 + 0.5, d.x1 + 1, mid - 2.7, mid + 2.7, s - 0.6]) lamp(side, o); lamp(1, 0, up + 1.6); for (const v of st.doors) for (const k of [-1, 1]) lamp(v.side, v.offset + k * (v.width / 2 + 0.75), 1.6, true);
  } else if (st.kind === 'chapel') { put(w, st, 'table', 0, Z - 1.3, 0, { name: 'an altar', material: 'stone', shape: box(1.7, 0.95, 0.75), mass: 320, fixed: true }); for (let z = -Z + 2.6; z < Z - 3; z += 1.5) for (const x of [-1.65, 1.65]) put(w, st, 'bench', x, z, 0, { name: 'a bench', shape: box(1.9, 0.44, 0.36) }); for (const x of [-1.6, 1.6]) put(w, st, 'lantern', x, Z - 1.2, 0, { fuel: 60 }); for (const side of [1, 3]) for (const o of [-Z + 1, 0, Z - 1.6]) lamp(side, o); lamp(0, 1.5, 1.6, true); }
  else if (st.kind === 'stable') { put(w, st, 'barrel', -X + 0.6, -Z + 0.7, 0, { state: { fill: 1 } }); put(w, st, 'bench', X - 1.4, -Z + 0.5, 0, {}); }
  else if (st.kind === 'smithy') { put(w, st, 'anvil', -0.4, 0.3, 0, {}); put(w, st, 'hearth', 1.6, Z - 0.8, 0, { name: 'a forge', state: { burning: 0 }, fuel: 0, fixed: true }); st.hearth = true; }
  else if (st.kind === 'cells') { put(w, st, 'cot', X - 0.6, 0.4, 0, { name: 'a plank bed', turn: 0 }); for (const v of st.doors) lamp(v.side, v.offset + v.width / 2 + 0.6, 1.6, true); }
  else if (st.kind === 'gatehouse') { put(w, st, 'bench', -X + 1.2, -0.2, 0, { turn: Q }); put(w, st, 'lantern', -X + 0.7, 1.9, floors(st)[0]!, { fuel: 60 }); put(w, st, 'stool', -1.4, -0.6, floors(st)[0]!, {}); for (const z of [-D + 0.5, D - 0.5]) for (const k of [-1, 1]) put(w, st, 'lantern', k * (PASSAGE - 0.17), z, 1.6, { name: 'a wall lamp', shape: { type: 'cylinder', radius: 0.13, length: 0.46 }, mass: 3, fuel: 60, fixed: true, turn: -k * Q }); }
  else if (st.kind === 'tower') { const y = floors(st).at(st.h > 10 ? -2 : -1)!; put(w, st, 'lantern', X - 0.6, X - 0.6, y, { fuel: 60 }); if (st.h > 10) put(w, st, 'stool', 0.7, 0.9, y, {}); for (const v of st.doors) lamp(v.side, v.offset + v.width / 2 + 0.6, 1.6, true); }
}
/** Whether somebody could go on from here. Anything under forty square metres with stone all round is a trap, whatever gates are shut. */
function wayOn(w: World, x: number, z: number): boolean {
  const cell = (v: number): number => Math.floor(v * 2), at = [[cell(x), cell(z)]] as [number, number][], seen = new Set([at[0]!.join()]), free = (i: number, j: number): boolean => w.space.footing(i / 2 + 0.25, j / 2 + 0.25) % 4 !== 0; if (!free(...at[0]!)) return false;
  for (let n = 0; n < at.length; n++) { if (n > 160) return true; const [i, j] = at[n]!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = i + a + ',' + (j + b); if (!seen.has(k) && free(i + a, j + b)) { seen.add(k); at.push([i + a, j + b]); } } } return false;
}
/** Whoever stood where the masonry closed, or in a gap that it closed off, steps out to where the land lies open. Nobody is let out of a room. */
function letOut(w: World, g: GreatWork, at: Vec3, r: number): void {
  for (const q of w.living()) {
    if (q.carriedBy || q.riding) continue; const a = w.at(q), end = q.motion?.points.at(-1)?.pos; if (dist2(a, at) > r) continue; const shut = (p: Vec3): boolean => !w.space.levels.on(p) && !w.space.insideOf(p[0], p[2]) && !wayOn(w, p[0], p[2]); const stop = (): void => { if (q.being) w.halt(q); else w.free(q); }; if (!shut(a)) { if (end && shut(end)) stop(); continue; }
    const [yx, yz] = place(g, ...g.plan.yard); if (w.space.footing(a[0], a[2]) % 4 && w.space.route(a, { x: yx, z: yz }, 3)) continue; let s: [number, number] | undefined;
    for (let d = 0.5; d < 18 && !s; d += 0.5) for (let k = 0; k < d * 12 && !s; k++) { const t = (k / (d * 12)) * Math.PI * 2, x = a[0] + Math.cos(t) * d, z = a[2] + Math.sin(t) * d; if (w.space.footing(x, z) % 2 === 1 && !w.space.insideOf(x, z) && wayOn(w, x, z)) s = [x, z]; }
    if (!s) continue; if (q.motion) stop(); q.pos = [s[0], w.space.ground(...s), s[1]]; w.touch(q);
  }
}
function stand(w: World, g: GreatWork, i: number, st: Structure): void {
  delete st.built; delete st.labour; if (st.kind === 'cells') st.keyed = st.id; w.store.touch('structure', st.id); w.space.rebuild();
  letOut(w, g, st.pos, Math.hypot(st.w, st.d) / 2 + 12);
  for (const t of [...w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 1)]) { if (t.inside || t.held) continue; const [lx, lz] = turn(t.pos[0] - st.pos[0], t.pos[2] - st.pos[2], -st.yaw); if (Math.abs(lx) > st.w / 2 + 0.3 || Math.abs(lz) > st.d / 2 + 0.3 || st.kind === 'bridge') continue; const [yx, yz] = place(g, g.plan.yard[0] + 3, g.plan.yard[1] + 1), s = w.space.stand(yx, yz, 8) ?? [yx, yz]; w.place(t, [s[0], w.space.ground(...s) + lift(t) + 0.02, s[1]]); }
  w.physics.addStructure(st); furnish(w, st); w.store.touch('structure', st.id); if (st.kind === 'road') pave(w, g, i, st); w.space.rebuild();
}
/** A trodden and gravelled way from the gate to where people live. */
function pave(w: World, g: GreatWork, i: number, st: Structure): void {
  const s = w.store.meta.sites.find((x) => x.id === g.island), hub = w.thing(g.island + '.commons')?.pos ?? (s ? [s.x, 0, s.z] as Vec3 : undefined), from = inPart(w, st, 0, st.d / 2 + (g.plan.ditch ? 7 : 3)); g.parts[i] = ''; w.store.drop('structure', st.id); w.space.rebuild(); if (!hub) return;
  const way = w.space.route(from, { x: hub[0], z: hub[2] }, 3); if (!way?.length) return; const line = { points: [[from[0], from[2]] as [number, number], ...way.map((q) => [q[0], q[1]] as [number, number])], width: 2.4 }, tiles = new Set<string>();
  w.terrain.addPath(line); w.store.meta.geo.paths.push(line); for (let k = 1; k < line.points.length; k++) { const [a, b] = [line.points[k - 1]!, line.points[k]!], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) + 1; for (let j = 0; j <= n; j++) tiles.add(Math.floor((a[0] + ((b[0] - a[0]) * j) / n) / CHUNK_SIZE) + ',' + Math.floor((a[1] + ((b[1] - a[1]) * j) / n) / CHUNK_SIZE)); } spread(w, tiles, from);
}
function finished(w: World, g: GreatWork, i: number, st: Structure, p: Person): string {
  stand(w, g, i, st); const good = st.finish ?? 0.3, how = good > 0.75 ? ' The joints are so close that no blade goes between them.' : good < 0.3 ? ' The joints are wide and the courses are not level.' : '';
  tell(w, p, 'structure.raised', 'places', p.name + ' and others finished ' + st.name, () => cap(st.name) + ' stands.' + how, { sight: 90, salience: 0.5, cues: ['building', st.kind] });
  if (g.plan.parts.every((_, k) => g.parts[k] === '' || (g.parts[k] && (w.store.t.structure.get(g.parts[k]!)?.built ?? 1) >= 1))) complete(w, g, p); return cap(st.name) + ' stands.' + how;
}
function complete(w: World, g: GreatWork, p: Person): void {
  g.doneT = w.now; w.store.touch('raising', g.id); const all = Object.entries(hoursOf(w, g.id)).sort((a, b) => b[1] - a[1]), best = all.slice(0, 4).flatMap(([x]) => w.person(x)?.name ?? []), days = Math.max(1, Math.round((w.now - g.begunT) / DAY));
  for (const [x, h] of all) { const q = w.person(x); if (q?.alive && h > 1) w.remember(q, 'I helped to raise ' + g.name + '. It took ' + days + ' days, and now it stands.', { salience: h > 20 ? 0.85 : 0.6, cues: ['building', g.plan.kind, ...best] }); }
  tell(w, p, 'work.finished', 'places', cap(g.name) + ' stands finished after ' + days + ' days. ' + all.length + ' people worked on it' + (best.length ? ', most of all ' + list(best) : ''), () => 'The last scaffold comes down. ' + cap(g.name) + ' stands finished.', { sight: 160, salience: 0.8, cues: ['building', g.plan.kind], people: all.slice(1, 9).map(([x]) => x) });
}
/** One finished work at once, for a founded realm or by a power. The ids are those another part of the engine may ask for. */
export function finishedCastle(w: World, o: { island: Id; near: Vec3; by?: Person; name?: string; kind?: Design; finish?: number; most?: number; people?: string; /** How far from near it has to stand at least. */ least?: number }): { work: Id; keep?: Id; throne?: Id; gate?: Id; cells: Id[]; chapel?: Id } | undefined {
  let plan: GreatPlan | undefined, lie: Lie | undefined; for (const p of o.kind === 'castle' ? [planFor('castle'), planFor('castle', { ditch: false, wide: 42, deep: 38 })] : o.kind ? [planFor(o.kind)] : [planFor('castle'), planFor('castle', { ditch: false, wide: 42, deep: 38 }), planFor('hold', { ditch: true }), planFor('hold')]) { lie = groundFor(w, p, o.near, o.least ?? (p.w > 20 ? Math.min(18, (o.most ?? 150) / 3) : 0), o.most ?? 150, o.island); if (lie) { plan = p; break; } }
  if (!plan || !lie) return undefined; const g = begin(w, undefined, o.name ? { ...plan, name: o.name } : plan, lie, { ...(o.by ? { wish: o.by.id } : {}), ...(o.people ? { people: o.people } : {}) }); if (g.marked) w.store.drop('structure', g.marked); delete g.marked; delete g.ground; prepare(w, g);
  for (const [i, x] of plan.parts.entries()) { const st = raw(w, g, x, o.by?.id, 1); st.finish = clamp((o.finish ?? 0.72) + 0.12 * (chance(st.id, 'finish') - 0.5), 0.1, 1); g.parts[i] = st.id; w.store.put('structure', st); }
  w.space.rebuild(); for (const [i, x] of g.parts.entries()) { const st = x ? w.store.t.structure.get(x) : undefined; if (st) stand(w, g, i, st); } g.doneT = w.now; w.store.touch('raising', g.id);
  const of = (k: StructureKind): Structure[] => partsOf(w, g).filter((s) => s.kind === k), keep = of('keep')[0], throne = keep && [...w.around(keep.pos, 14)].find((t) => t.model === 'throne'), gate = of('gatehouse')[0], church = of('chapel')[0];
  return { work: g.id, cells: of('cells').map((s) => s.id), ...(keep ? { keep: keep.id } : {}), ...(throne ? { throne: throne.id } : {}), ...(gate ? { gate: gate.id } : {}), ...(church ? { chapel: church.id } : {}) };
}

/** What a power raises out of the ground: the best place near where it is aimed, or why there is none. It belongs to nobody. */
export function conjure(w: World, p: Person, at: Vec3, what: Design): string | { said: string } {
  if (!GREAT_WORKS.on) return 'Nothing of that kind can stand in this world.'; const plan = planFor(what), island = w.space.islandOf(at[0], at[2]); if (!island) return 'There is no land there.'; const c = finishedCastle(w, { island, near: at, kind: what, finish: 0.95, most: plan.w > 20 ? 170 : 60, least: 0 }), g = c && w.store.t.raising.get(c.work); if (!g) return 'There is no ground there wide and level enough for ' + plan.name + '.';
  w.happen({ kind: 'work.appeared', filter: 'places', text: p.name + ' raised ' + g.name + ' out of the ground', pos: [g.x, g.y, g.z], people: [p.id] }, { sight: 220, sound: 160, tell: (_q, seen) => (seen ? cap(g.name) + ' rises out of the ground, stone upon stone, where nothing stood before.' : 'The ground trembles and something heavy grinds.'), interrupt: 'loud_sound', salience: 0.9, cues: ['building', plan.kind] }); w.effect({ kind: 'dust', pos: [g.x, g.y + 1, g.z] }); w.effect({ kind: 'sound', sound: 'crash', pos: [g.x, g.y, g.z], loudness: 1 }); return { said: cap(g.name) + ' stands ' + w.where(p, [g.x, g.y, g.z]) + '.' };
}
/** What somebody who is no resident could do for a work within reach. */
export function atHand(w: World, p: Person): { ref: Id; what: string; at: Vec3; use: 'cut' | 'use' }[] {
  if (!GREAT_WORKS.on) return []; const g = meant(w, p, undefined, 160); if (!g || g.ground) return []; const here = w.at(p), q = quarryOf(w, g), rock: Vec3 = [q[0], here[1], q[1]], [x, z] = inWork(g, here[0], here[2]), next = open(w, g).find((i) => !g.parts[i]);
  return [...(dist2(rock, here) < 6 ? [{ ref: g.id, what: 'the rock that is quarried here', at: rock, use: 'cut' as const }] : []), ...(next !== undefined && Math.abs(x) < g.plan.w / 2 + 4 && Math.abs(z) < g.plan.d / 2 + 6 ? [{ ref: g.id, what: g.plan.parts[next]!.name + ', to be begun', at: here, use: 'use' as const }] : [])];
}

// ---------------------------------------------------------------- stone
const FULL = 1100, /** Stone lies ready within so many metres of the middle of the yard. */ YARD = 13;
const isPile = (t: Thing): boolean => t.model === 'ashlar' && !t.held && !t.inside && !t.gone;
const heap = (kg: number): Thing['shape'] => ({ type: 'box', size: [1.25, 0.24 + 0.72 * clamp(kg / FULL, 0, 1), 0.95] });
const piles = (w: World, at: Vec3, r: number): Thing[] => [...w.around(at, r)].filter(isPile);
export const stoneAt = (w: World, at: Vec3, r = YARD): number => piles(w, at, r).reduce((n, t) => n + t.mass, 0);
/** Set dressed stone down on a pile, or begin a new one beside it. */
function heapUp(w: World, x: number, z: number, kg: number, by?: Person): Thing {
  const at: Vec3 = [x, 0, z], old = piles(w, at, 7).filter((t) => t.mass < FULL).sort((a, b) => b.mass - a.mass)[0]; if (old) { old.mass += kg; const h = heap(old.mass), y = old.pos[1] - extents(old.shape)[1] / 2; old.shape = h; old.pos = [old.pos[0], y + extents(h)[1] / 2, old.pos[2]]; w.physics.sync(old.id, false); w.touchThing(old); return old; }
  let s: [number, number] = [x, z]; out: for (let r = 0; r < 7; r += 1.45) for (let k = 0; k < Math.max(1, r * 4); k++) { const a = (k / Math.max(1, r * 4)) * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (w.space.footing(px, pz) % 2 === 1 && !w.space.insideOf(px, pz) && !piles(w, [px, 0, pz], 1.6).length) { s = [px, pz]; break out; } }
  const h = heap(kg); return spawn(w, 'ashlar', [s[0], w.space.ground(...s) + extents(h)[1] / 2, s[1]], { name: 'a stack of dressed stone', mass: kg, shape: h, fixed: true, ...(by ? { madeBy: by.id } : {}), quat: yawQuat(hash(Math.round(s[0]), Math.round(s[1])) % 3) });
}
function takeStone(w: World, at: Vec3, r: number, want: number): number {
  let left = want; for (const t of piles(w, at, r).sort((a, b) => a.mass - b.mass)) { if (left <= 1e-6) break; const n = Math.min(left, t.mass); left -= n; if (t.mass - n < 1) { w.destroy(t, 'used up'); continue; } t.mass -= n; const h = heap(t.mass), y = t.pos[1] - extents(t.shape)[1] / 2; t.shape = h; t.pos = [t.pos[0], y + extents(h)[1] / 2, t.pos[2]]; w.physics.sync(t.id, false); w.touchThing(t); } return want - left;
}
/** Where rock comes to the surface nearest to a work: a bare ledge if there is one, else the stony shore. */
export function quarryOf(w: World, g: GreatWork): [number, number] {
  if (g.quarry) return g.quarry; let best: [number, number] | undefined, score = Infinity; const at: Vec3 = [g.x, g.y, g.z], [fx, fz] = place(g, 0, -g.plan.d / 2 - 12), from: Vec3 = [fx, w.terrain.height(fx, fz), fz], R = Math.hypot(g.plan.w, g.plan.d) / 2 + 20;
  for (let r = R; r < R + 95; r += 6) for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.283 + r, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r, h = above(w, x, z); if (h < 0.5 || w.terrain.roof(x, z) !== undefined || w.space.footing(x, z) % 2 !== 1 || w.space.insideOf(x, z)) continue; const c = w.terrain.cover(x, z), s = w.terrain.slope(x, z), v = r * 0.035 + (c === COVER.rock ? 0 : s > 0.45 ? 1.2 : h < 1.5 ? 2.6 : 5); if (v < score && !w.around([x, w.terrain.height(x, z), z], 5).some((t) => !!t.owner) && w.space.route(from, { x, z }, 2)) { score = v; best = [x, z]; } }
  g.quarry = best ?? [from[0], from[2]]; w.store.touch('raising', g.id); void at;
  // Where turf covers the rock it is cleared away first.
  const [qx, qz] = g.quarry; if (w.terrain.cover(qx, qz) !== COVER.rock && above(w, qx, qz) > 1.2) levelGround(w, { x: qx, z: qz, w: 7, d: 5.5, yaw: g.yaw + 0.4, h: w.terrain.height(qx, qz), blend: 3, cover: COVER.rock });
  return g.quarry;
}
/** Every few tons leave a mark in the hillside. */
function hollow(w: World, g: GreatWork, kg: number): void { const was = g.cut ?? 0; g.cut = was + kg; if (Math.floor(was / 700) === Math.floor(g.cut / 700)) return; const [x, z] = quarryOf(w, g), n = Math.floor(g.cut / 700), a = n * 2.4, r = Math.min(6, 0.7 * Math.sqrt(n)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (above(w, px, pz) < 0.9) return; const tiles = w.terrain.dig(px, pz, -0.32); spread(w, new Set(tiles.map((t) => t.join(','))), [px, 0, pz]); }

// ---------------------------------------------------------------- what hands do
const reachOut = (w: World, p: Person, s: Go, x: number, z: number, near: number): Begin | string | undefined => {
  if (Math.hypot(w.at(p)[0] - x, w.at(p)[2] - z) <= near) return undefined; if (p.visitor) return 'You have to go closer. It lies ' + w.where(p, [x, 0, z]) + '.'; if ((s.tries ?? 0) > 3) return 'You cannot get close enough.';
  const pts = w.space.route(w.at(p), { x, z }, Math.max(0.9, near * 0.75)); return pts?.length ? { ms: travel(w, p, pts), data: { again: { ...s, tries: (s.tries ?? 0) + 1 } } } : 'You see no way to get there.';
};
const arrived = (w: World, p: Person, d: Record<string, unknown> | undefined): boolean => { if (!d?.again) return false; arrive(w, p); p.plan.unshift(d.again as Step); return true; };
const face = (w: World, p: Person, x: number, z: number): void => { const a = w.at(p); if (!p.visitor && Math.hypot(x - a[0], z - a[2]) > 0.1) p.yaw = yawTowards(x - a[0], z - a[2]); };
const TOOLS: Thing['model'][] = ['hammer', 'axe', 'handsaw', 'lever', 'spade'];
const tool = (w: World, p: Person, r = 12): Thing | undefined => w.held(p).find((t) => TOOLS.includes(t.model)) ?? [...w.around(w.at(p), r)].find((t) => TOOLS.includes(t.model) && !t.held && !t.inside);
const strength = (w: World, p: Person): number => clamp(p.visitor ? 1 : w.strength(p), 0.25, 1.3);
/** The work somebody means: by its name, by one of its parts, or the nearest one that is not finished. */
function meant(w: World, p: Person, target: string | undefined, far = 220): GreatWork | undefined {
  const x = resolve(p, target) ?? '', g = w.store.t.raising.get(x) ?? workOf(w, w.store.t.structure.get(x)); if (g) return g; const at = w.at(p); return worksOf(w, p.island).filter((q) => !q.doneT && Math.hypot(q.x - at[0], q.z - at[2]) < far).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))[0];
}
const site = (w: World, p: Person): boolean => GREAT_WORKS.on && !!meant(w, p, undefined);

const quarry: VerbDef = { means: 'Break stone where the rock shows and dress it into blocks for a work that is being raised. It goes on for hours.', fields: ['target', 'minutes'], offered: (w, p) => GREAT_WORKS.on && able(w, p, 13) && site(w, p),
  begin(w, p, s: Go) { if (!able(w, p, 13)) return 'You cannot do that like this.'; const g = meant(w, p, s.target); if (!g) return 'Nothing is being raised here that needs stone.'; const [x, z] = quarryOf(w, g), a = chance(p.id, 'quarry') * 6.283, r = 1.5 + 2.5 * chance(p.id, 'ledge'), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, go = reachOut(w, p, s, w.space.footing(px, pz) % 2 === 1 ? px : x, w.space.footing(px, pz) % 2 === 1 ? pz : z, 3.4); if (go) return go; face(w, p, x, z); const m = clamp(s.minutes ?? 120, 5, 300), now = Math.min(m, 40); return { ms: p.visitor ? time(w, p, now) : now * MINUTE, anim: 'hammer', data: { work: g.id, hours: now / 60, left: m - now } }; },
  finish(w, p, s: Go, a) {
    if (arrived(w, p, a.data)) return; const g = w.store.t.raising.get(a.data!.work as Id); if (!g) return 'It is no longer needed.'; const h = a.data!.hours as number, k = mastery(p), kg = h * strength(w, p) * (38 + 52 * k) * (tool(w, p) ? 1.15 : 0.6), [x, z] = quarryOf(w, g), at = w.at(p);
    const t = heapUp(w, x + (at[0] - x) * 0.4, z + (at[2] - z) * 0.4, kg, p); hollow(w, g, kg); credit(w, g, p, 'quarrying', h); practise(w, p, CRAFT, 0.3 * h); if (!knows(p, 'stone')) learnArt(w, p, 'stone', h * 0.4, 'tried'); p.body.energy = clamp(p.body.energy - 2.4 * h, 0, 100); w.touch(p); w.effect({ kind: 'sound', sound: 'hammer', pos: at, loudness: 0.7 });
    if (Math.floor(((g.hours[p.id]?.quarrying ?? 0) - h) / 4) !== Math.floor((g.hours[p.id]?.quarrying ?? 0) / 4)) tell(w, p, 'stone.dressed', 'work', p.name + ' dressed stone for ' + g.name, (q) => who(w, q, p) + ' squares blocks of stone with hammer and wedge.', { sound: 60, things: [t.id] });
    const left = a.data!.left as number; if (left > 4) p.plan.unshift({ ...s, tries: 0, minutes: left } as Go); return left > 4 ? undefined : 'There are ' + Math.round(t.mass) + ' kilograms of dressed stone on the stack.';
  } };
const sledgeNear = (w: World, p: Person, r: number): Thing | undefined => w.held(p).find((t) => t.model === 'sledge') ?? [...w.around(w.at(p), r)].filter((t) => t.model === 'sledge' && !t.held && !t.inside).sort((a, b) => dist2(a.pos, w.at(p)) - dist2(b.pos, w.at(p)))[0];
const HANDS_FULL = 'Your hands are full.';
/** Something heavy needs both hands: what is in them goes on the back, or beside the way. */
const freeHands = (w: World, p: Person): void => { if (p.visitor) return; for (const t of w.held(p)) if (!t.attached && t.model !== 'sledge' && !['back', 'head', 'body'].includes(t.held!.slot)) { if (w.held(p).filter((x) => x.held!.slot === 'back').length < 4 && t.mass < 9) w.hold(p, t, 'back'); else { const a = w.at(p); w.place(t, [a[0] + 0.5, a[1] + extents(t.shape)[1] / 2 + 0.02, a[2]]); } } };
const wooden = (t: Thing): boolean => t.model === 'log' || t.model === 'plank';
/** Felled wood that lies about in pieces one person can lift, too far from the yard to be used there. */
const strewn = (w: World, p: Person, yard: Vec3, at: Vec3, r: number): Thing[] => [...w.around(at, r)].filter((t) => wooden(t) && (t.material === 'pine' || t.material === 'driftwood') && t.mass > 3 && t.mass < 45 && !t.held && !t.inside && !t.fixed && !t.attached && !t.text && dist2(t.pos, yard) > 16 && w.assembly(t.id).length < 2 && ours(w, p, t));
/** Where so much of it lies together that it is worth going there with a sledge. */
const woodpile = (w: World, p: Person, yard: Vec3): Thing | undefined => { const all = strewn(w, p, yard, yard, 160).sort((a, b) => dist2(a.pos, yard) - dist2(b.pos, yard)); return all.find((t) => { let kg = 0; for (const x of all) if (dist2(x.pos, t.pos) < 9) kg += x.mass; return kg > 40; }) ?? (all.length > 5 ? all[0] : undefined); };
const haul: VerbDef = { means: 'Carry dressed stone from a stack to where something is being raised, or felled wood with a sledge. A sledge takes four times as much stone.', fields: ['target', 'other'], offered: (w, p) => GREAT_WORKS.on && able(w, p, 12) && site(w, p),
  begin(w, p, s: Go) {
    if (!able(w, p, 12)) return 'You cannot do that like this.'; const g = meant(w, p, s.other ?? s.target); if (!g) return 'Nothing is being raised here that needs stone.'; const yard = yardOf(w, g.id)!, load = w.held(p).flatMap((t) => (t.model === 'ashlar' ? [t] : t.model === 'sledge' ? w.contents(t).filter((x) => x.model === 'ashlar' || wooden(x)) : []))[0];
    if (load && p.visitor) return dist2(w.at(p), yard) > 8 ? 'You have to carry it to the building yard. It lies ' + w.where(p, yard) + '.' : { ms: 900, anim: 'reach', data: { work: g.id, load: load.id } };
    if (load) { const pts = w.space.route(w.at(p), { x: yard[0], z: yard[2] }, 2.6); if (!pts) return 'You see no way to get there.'; return { ms: pts.length ? travel(w, p, pts) : 500, data: { work: g.id, load: load.id } }; }
    const own = thingOf(w, p, s.target); if (own && wooden(own)) { const go = reachOut(w, p, s, own.pos[0], own.pos[2], 2.4); if (go) return go; return sledgeNear(w, p, 5) ? { ms: 4 * MINUTE, anim: 'reach', data: { work: g.id, wood: own.id } } : 'There is no sledge here to put it on.'; }
    const far = (t: Thing): boolean => dist2(t.pos, yard) > YARD, q = quarryOf(w, g), pile = own && isPile(own) ? own : piles(w, [q[0], 0, q[1]], 22).filter(far).sort((a, b) => b.mass - a.mass)[0]; if (!pile) return 'There is no dressed stone to carry.';
    const go = reachOut(w, p, s, pile.pos[0], pile.pos[2], 2.4); if (go) return go; face(w, p, pile.pos[0], pile.pos[2]); return { ms: p.visitor ? 2500 : 80 * SECOND, anim: 'reach', data: { work: g.id, pile: pile.id } };
  },
  finish(w, p, s: Go, a) {
    if (arrived(w, p, a.data)) return; const d = a.data!, g = w.store.t.raising.get(d.work as Id); if (!g) return 'It is no longer needed.'; if (p.motion) arrive(w, p);
    if (d.load) { const t = w.thing(d.load as Id); if (!t) return 'You no longer have it.'; const kg = t.mass, yard = yardOf(w, g.id)!; if (dist2(w.at(p), yard) > 9) return 'You did not get that far.';
      if (wooden(t)) { const box = w.thing(t.inside), l = box ? w.contents(box).filter(wooden) : [t], a0 = w.at(p); l.forEach((x, i) => { const o = turn(1.6, (i % 5 - 2) * 0.36, hash(Math.round(yard[0]), Math.round(yard[2])) % 6), px = a0[0] + o[0], pz = a0[2] + o[1]; w.place(x, [px, w.space.ground(px, pz) + 0.14 + 0.24 * Math.floor(i / 5), pz], yawQuat(hash(Math.round(yard[0]), Math.round(yard[2])) % 6)); w.physics.rest(x.id); }); credit(w, g, p, 'timber', ((s as { from?: number }).from ? w.now - (s as { from?: number }).from! : 6 * MINUTE) / HOUR); practise(w, p, 'timber', 0.2); p.body.energy = clamp(p.body.energy - 0.8, 0, 100); w.touch(p); return 'The wood lies where it is needed.'; }
      w.destroy(t, 'set down'); heapUp(w, yard[0], yard[2], kg, p); credit(w, g, p, 'hauling', ((s as { from?: number }).from ? w.now - (s as { from?: number }).from! : 6 * MINUTE) / HOUR); practise(w, p, 'timber', 0.2); p.body.energy = clamp(p.body.energy - 0.8, 0, 100); w.touch(p); return 'The stone lies where it is needed.'; }
    if (!w.held(p).some((t) => t.model === 'sledge')) freeHands(w, p); if (d.wood) { const first = w.thing(d.wood as Id), sledge = sledgeNear(w, p, 5); if (!first || !sledge) return 'Somebody has taken it already.'; if (!sledge.held) { const slot = w.freeSlot(p, sledge); if (slot !== 'both') return HANDS_FULL; w.hold(p, sledge, slot); } if (sledge.held?.person !== p.id) return 'Somebody has taken it already.';
      let kg = 0; const most = 130 * strength(w, p); for (const x of strewn(w, p, yardOf(w, g.id)!, first.pos, 9).sort((x, y) => dist2(x.pos, first.pos) - dist2(y.pos, first.pos))) { if (kg + x.mass > most) break; kg += x.mass; w.store_(x, sledge); } if (!kg) return 'There is none left.'; if (p.visitor) return 'You have the wood. The building yard lies ' + w.where(p, yardOf(w, g.id)!) + '.'; const { target: _t, ...rest } = s; p.plan.unshift({ ...rest, tries: 0, other: ref(g.id), from: w.now } as Go); return; }
    const pile = w.thing(d.pile as Id); if (!pile || !isPile(pile)) return 'Somebody has taken it already.'; const sledge = sledgeNear(w, p, 5); if (sledge && !sledge.held) { const slot = w.freeSlot(p, sledge); if (slot === 'both') w.hold(p, sledge, slot); } const pulls = sledge?.held?.person === p.id, most = (pulls ? 130 : 32) * strength(w, p), n = takeStone(w, pile.pos, 0.6, most); if (!n) return 'There is none left.';
    const t = spawn(w, 'ashlar', w.at(p), { name: 'a load of dressed stone', mass: n, shape: { type: 'box', size: pulls ? [0.8, 0.34, 0.6] : [0.42, 0.24, 0.28] }, madeBy: p.id }); if (pulls) w.store_(t, sledge!); else { const slot = w.freeSlot(p, t); if (slot !== 'both') { w.destroy(t, 'set down'); heapUp(w, pile.pos[0], pile.pos[2], n); return HANDS_FULL; } w.hold(p, t, slot); } if (p.visitor) return 'You have the stone. The building yard lies ' + w.where(p, yardOf(w, g.id)!) + '.'; p.plan.unshift({ ...s, tries: 0, other: ref(g.id), from: w.now } as Go);
  } };

export const drawing = (w: World, x: Thing | undefined): GreatPlan | undefined => { const e = x?.text && w.store.t.edition.get(x.text.edition); if (!e?.sketch?.startsWith('{"kind"')) return undefined; try { return JSON.parse(e.sketch) as GreatPlan; } catch { return undefined; } };
export const canDraw = (p: Person): boolean => !!p.visitor || knows(p, 'plans') || mastery(p) > 0.3;
/** A sheet with a plan on it. A changed plan is a new sheet that names the old one. */
export function sketch(w: World, p: Person, plan: GreatPlan, from?: Thing): Thing {
  const old = from?.text ? w.store.t.edition.get(from.text.edition) : undefined, name = p.named ? p.name : 'somebody', lang = p.visitor ? w.store.meta.languages[0]!.id : p.tongue, text = w.language.render(lang, written(plan)), work = old?.work ?? newId('wk');
  if (!old) w.store.put('work', { id: work, title: 'Plan of ' + plan.name, kind: 'plan', madeT: w.now, by: name, island: p.island, readers: [] }); const ed = w.store.put('edition', { id: newId('ed'), work, label: old ? 'changed plan' : 'plan', author: name, authorId: p.id, t: w.now, official: false, lang, surface: text, sketch: JSON.stringify(plan), ...(old ? { basedOn: old.id } : {}) });
  if (from && !from.text) { if ((from.portions ?? 1) > 1) { from.portions!--; w.touchThing(from); } else w.destroy(from, 'used'); }
  const t = spawn(w, 'sheet', [w.at(p)[0], w.at(p)[1] + 0.8, w.at(p)[2]], { name: 'a plan of ' + plan.name.replace(/^an? /, 'a '), text: { edition: ed.id }, madeBy: p.id, owner: p.id }), slot = w.freeSlot(p, t); t.portions = undefined; if (slot) w.hold(p, t, slot); w.touchThing(t); return t;
}
const draw: VerbDef = { means: 'Draw the plan of something large that many could raise together. Manner says what. With a plan as target, text says what should be different in it.', fields: ['target', 'manner', 'text'], manners: [...DESIGNS], offered: (w, p) => GREAT_WORKS.on && able(w, p, 14) && canDraw(p),
  begin(w, p, s) { if (!able(w, p, 14)) return 'You cannot do that like this.'; if (!canDraw(p)) return 'You would not know how such a thing holds together.'; const old = drawing(w, thingOf(w, p, s.target)); if (old && s.text && !altered(old, s.text)) return 'You cannot see how that would go into the plan.'; if (!old && !designOf((s.manner ?? '') + ' ' + (s.text ?? ''))) return 'You have to settle on what it should be.'; return { ms: p.visitor ? 9000 : Math.round((70 - 40 * mastery(p)) * MINUTE), anim: 'write' }; },
  finish(w, p, s) { const t = thingOf(w, p, s.target), old = drawing(w, t), plan = old && s.text ? altered(old, s.text) : (() => { const k = designOf((s.manner ?? '') + ' ' + (s.text ?? '')); return k && planFor(k); })(); if (!plan) return 'It does not come together.'; const made = sketch(w, p, plan, old || (t?.model === 'sheet' && !t.text) ? t : undefined); practise(w, p, CRAFT, 1.5); if (!knows(p, 'plans')) learnArt(w, p, 'plans', 1.2, 'tried'); tell(w, p, 'plan.drawn', 'knowledge', p.name + (old ? ' changed the plan of ' : ' drew the plan of ') + plan.name, (q) => who(w, q, p) + ' draws lines and measures on a sheet. It is the plan of ' + plan.name + '.', { things: [made.id], salience: 0.4, cues: ['plan', plan.kind] }); const n = total(plan); return 'The plan is drawn. It asks for ' + Math.round(n.stone / 100) / 10 + ' tons of stone and ' + Math.round(n.hours / 10) * 10 + ' hours of building.'; } };

/** Hours of building on one part, as far as stone and timber reach. */
function raise(w: World, p: Person, g: GreatWork, i: number, st: Structure, hours: number): string | undefined {
  const c = cost(g.plan.parts[i]!), yard = yardOf(w, g.id)!, was = st.built ?? 1, area = Math.max(24, Math.hypot(g.plan.w, g.plan.d) / 2), k = mastery(p), lead = leaderOf(w, g), led = lead && lead !== p && dist2(w.at(lead), w.at(p)) < 45 && w.conscious(lead) ? mastery(lead) : k, craft = Math.max(k, 0.6 * led);
  let share = Math.min((hours * strength(w, p) * (0.6 + 0.8 * craft) * (tool(w, p, 20) ? 1.1 : 0.7)) / c.hours, 1 - was); const stone = c.stone * share, wood = c.timber * share, s = stone > 0 ? takeStone(w, yard, YARD, stone) / stone : 1; if (s < 0.02) return 'There is no dressed stone here.';
  const t = wood > 0.5 ? spend(w, p, 'timber', wood, yard, area) / wood : 1; if (t < 0.02) { heapUp(w, yard[0], yard[2], stone * s, p); return 'There is no timber here for scaffolds and beams.'; }
  share *= Math.min(s, Math.max(t, 0.25)); if (s > t) heapUp(w, yard[0], yard[2], stone * (s - Math.max(t, 0.25)) > 1 ? stone * (s - Math.max(t, 0.25)) : 0.01, p);
  const q = clamp(0.1 + 0.78 * craft + 0.12 * led, 0, 1); st.finish = ((st.finish ?? q) * was + q * share) / (was + share); st.built = clamp(was + share, 0, 1); st.labour = { total: c.hours, done: c.hours * st.built }; w.store.touch('structure', st.id); if (was < 0.5 !== st.built < 0.5 || was < 0.3 !== st.built < 0.3) w.space.rebuild();
  practise(w, p, CRAFT, 0.36 * hours); if (!knows(p, 'stone')) learnArt(w, p, 'stone', hours * 0.3, 'tried'); w.effect({ kind: 'sound', sound: 'hammer', pos: st.pos, loudness: 0.7 }); if (st.built >= 0.995) return finished(w, g, i, st, p);
  if (st.h > 2 && Math.floor(was * 5) !== Math.floor(st.built * 5) && st.built > 0.35 && chance(st.id, Math.floor(st.built * 5), 'sag') < (0.34 - st.finish!) * 1.5 * Math.min(1.3, st.h / 8)) return fall(w, st, 0.28, 'The courses were not level, and ');
  if (Math.floor(was * 4) !== Math.floor(st.built * 4)) tell(w, p, 'structure.grew', 'work', p.name + ' and others brought ' + st.name + ' to ' + Math.round(st.built * 100) + ' of 100', () => cap(st.name) + (st.built! < 0.5 ? ' rises above the scaffold poles.' : st.built! < 0.75 ? ' is higher than a house.' : ' is nearly at its full height.'), { sound: 45 }); return undefined;
}
/** Masonry comes down. Whoever stands right beside it may be struck. */
export function fall(w: World, st: Structure, by: number, why = '', cause?: number): string {
  const line = why + (why ? 'a part of ' : 'A part of ') + st.name + ' comes down.'; if (st.built !== undefined) st.built = Math.max(0.05, st.built - by); else st.breach = clamp((st.breach ?? 0) + by, 0, 0.95); st.wear = clamp(st.wear + by * 0.3, 0, 1); w.store.touch('structure', st.id); w.space.rebuild();
  const seq = w.happen({ kind: 'structure.fell', filter: 'places', text: why + (why ? 'a part of ' : 'A part of ') + st.name + ' came down', pos: st.pos, ...(cause ? { parent: cause } : {}) }, { sight: 90, sound: 120, tell: (_q, seen) => (seen ? cap(line) : 'You hear stones crashing down.'), interrupt: 'loud_sound', salience: 0.7, cues: ['building', st.kind] }); w.effect({ kind: 'dust', pos: st.pos }); w.effect({ kind: 'sound', sound: 'crash', pos: st.pos, loudness: 1 });
  for (const q of w.humans()) { const a = w.at(q), [lx, lz] = turn(a[0] - st.pos[0], a[2] - st.pos[2], -st.yaw); if (w.age(q) < 13 || Math.abs(lx) > st.w / 2 + 1.4 || Math.abs(lz) > st.d / 2 + 1.4) continue; const up = a[1] - st.pos[1]; if (up > 1.5) { const s = w.space.stand(a[0], a[2], 9); if (s) { q.pos = [s[0], w.space.ground(...s), s[1]]; w.halt(q); w.touch(q); impact(w, q, up * 150, 'right leg', 'a fall', seq); } } else if (chance(q.id, w.now, 'stone') < 0.3) impact(w, q, 90 + 240 * chance(q.id, w.now, 'hit'), chance(q.id, w.now, 'side') < 0.5 ? 'left arm' : 'right leg', 'a falling stone', seq); } return cap(line);
}
function clearGround(w: World, p: Person, g: GreatWork, hours: number): string | undefined {
  const o = g.ground!, st = w.store.t.structure.get(g.marked ?? ''); o.done += hours * strength(w, p) * (tool(w, p, 20) ? 1.1 : 0.8); if (st) { st.built = clamp(o.done / o.total, 0.01, 0.99); st.labour = { ...o }; w.store.touch('structure', st.id); } w.store.touch('raising', g.id); if (o.done < o.total) return undefined;
  delete g.ground; if (st) w.store.drop('structure', st.id); delete g.marked; prepare(w, g, p); tell(w, p, 'ground.levelled', 'places', p.name + ' and others levelled the ground for ' + g.name, () => 'The ground for ' + g.name + ' lies level.', { sight: 90, salience: 0.4, cues: ['building'] }); return 'The ground lies level. Now it needs stone.';
}
/** What this file adds to the rest of the engine. Nothing of it runs while modules load, so their order does not matter. */
const JOBS: (() => void)[] = [];
/** Wrap a verb: what concerns a great work is dealt with here, everything else goes on as before. */
function over(verb: Verb, begin_: (w: World, p: Person, s: Go) => Begin | string | undefined, finish_?: (w: World, p: Person, s: Go, d: Record<string, unknown>) => string | undefined): void {
  JOBS.push(() => { const old = VERBS[verb]; VERBS[verb] = { ...old, begin(w, p, s) { if (GREAT_WORKS.on) { const r = begin_(w, p, s as Go); if (r !== undefined) return r; } return old.begin(w, p, s); }, finish(w, p, s, a) { if (a.data?.great) { if (p.motion) arrive(w, p); return finish_?.(w, p, s as Go, a.data); } return old.finish?.(w, p, s, a); } }; });
}
const pick = (w: World, g: GreatWork, p: Person): [number, Structure] | undefined => { const l = open(w, g); if (!l.length) return undefined; const n = l.map((i) => ({ i, st: g.parts[i] ? w.store.t.structure.get(g.parts[i]!) : undefined })), crowd = (st: Structure | undefined): number => (st ? w.humans().filter((q) => q.act?.data?.part === st.id).length : 0), best = n.sort((a, b) => crowd(a.st) - crowd(b.st) || a.i - b.i)[0]!; return [best.i, best.st ?? lay(w, g, best.i, p)]; };
over('build', (w, p, s) => {
  const x = resolve(p, s.target) ?? '', t = w.thing(x), plan = drawing(w, t), st = w.store.t.structure.get(x), g = w.store.t.raising.get(x) ?? workOf(w, st);
  if (plan) { if (s.stage === 'habit' && worksOf(w, p.island).some((q) => !q.doneT)) return 'Others have marked out something already.'; if (!able(w, p, 14)) return 'You cannot do that like this.'; if (p.inside) return 'You have to be out in the open.'; const lie = s.spot ? { x: s.spot[0], z: s.spot[2], yaw: s.stage === 'habit' ? s.amount ?? p.yaw : p.yaw, y: s.spot[1] } : groundFor(w, plan, w.at(p), 0, 90, p.island) ?? groundFor(w, plan, w.at(p), 90, 190, p.island); if (!lie) return 'You find no ground here wide and level enough for ' + plan.name + '.'; const [fx, fz] = turn(0, -plan.d / 2 - (plan.ditch ? 12 : 3), lie.yaw); if (!p.visitor) { /* Settled on once. Seen from further along another place might look better, and nobody would ever arrive. */ const go = reachOut(w, p, { ...s, stage: 'habit', spot: [lie.x, lie.y, lie.z], amount: lie.yaw }, lie.x + fx, lie.z + fz, 6); if (go) return go; } return { ms: time(w, p, 40), anim: 'look_around', data: { great: 'stake', lie: { ...lie }, sheet: x } }; }
  if (!g || g.doneT && (st?.built ?? 1) >= 1) return undefined; if (!able(w, p, 12)) return 'You cannot do that like this.'; const i = st ? g.parts.indexOf(st.id) : -1, got = g.ground ? undefined : i >= 0 && (st!.built ?? 1) < 1 ? [i, st!] as const : pick(w, g, p); if (!g.ground && !got) return 'There is nothing to be done on it just now.';
  const part = got?.[1], a = chance(p.id, w.now, 'where'), aim: [number, number] = part ? (() => { const v = inPart(w, part, (a - 0.5) * part.w * 0.8, (chance(p.id, w.now, 'side') < 0.5 ? -1 : 1) * (part.d / 2 + 1)); return [v[0], v[2]]; })() : place(g, (a - 0.5) * g.plan.w * 0.8, (chance(p.id, w.now, 'row') - 0.5) * g.plan.d * 0.8);
  const go = p.visitor ? (Math.hypot(w.at(p)[0] - (part?.pos[0] ?? g.x), w.at(p)[2] - (part?.pos[2] ?? g.z)) > (part ? Math.hypot(part.w, part.d) / 2 + 3 : g.plan.w) ? 'You have to go closer.' : undefined) : reachOut(w, p, s, ...aim, 2.6); if (go) return go;
  if (part) face(w, p, part.pos[0], part.pos[2]); const m = clamp(s.minutes ?? 120, 3, 300), now = Math.min(m, 30); return { ms: p.visitor ? time(w, p, now) : now * MINUTE, anim: g.ground ? 'hoe' : chance(p.id, w.now) < 0.7 ? 'hammer' : 'reach', data: { great: 'raise', work: g.id, ...(part ? { part: part.id } : {}), hours: now / 60, left: m - now } };
}, (w, p, s, d) => {
  if (d.great === 'stake') { const t = w.thing(d.sheet as Id), plan = drawing(w, t); if (!plan) return 'The plan is gone.'; const why = grounds(w, p.island).find((x) => x.kinds.includes(plan.kind)), g = begin(w, p, plan, d.lie as Lie, { ...(why ? { why: why.why } : {}), ...(why?.by ? { wish: why.by } : {}), sheet: t!.text!.edition }); credit(w, g, p, 'building', 0.7); return 'The ground is marked out. Now it needs hands, stone and timber.'; }
  const g = w.store.t.raising.get(d.work as Id); if (!g) return 'It is no longer there.'; const h = d.hours as number, done = (g.hours[p.id] ??= {}), kind = g.ground ? 'digging' : 'building'; done[kind] = (done[kind] ?? 0) + h; p.body.energy = clamp(p.body.energy - 1.8 * h, 0, 100); w.touch(p); const i = g.parts.indexOf(d.part as Id), st = w.store.t.structure.get(d.part as Id ?? ''), out = g.ground ? clearGround(w, p, g, h) : st && i >= 0 && st.built !== undefined ? raise(w, p, g, i, st, h) : 'It is finished.'; /* Hours that moved nothing are no part of the work. */ if (out && /^There is no /.test(out)) done[kind]! -= h; w.store.touch('raising', g.id);
  if (!out && (d.left as number) > 2) p.plan.unshift({ ...s, tries: 0, minutes: d.left as number } as Go); return out;
});

// ---------------------------------------------------------------- mending, breaking, burning, opening
export const hurt = (st: Structure): number => Math.max(st.wear, (st.breach ?? 0) * 1.2, (st.charred ?? 0) * 0.8);
over('repair', (w, p, s) => {
  const st = w.store.t.structure.get(resolve(p, s.target) ?? ''), g = workOf(w, st); if (!st || !g) return undefined; if ((st.built ?? 1) < 1) return VERBS.build.begin(w, p, s); if (hurt(st) < 0.03) return 'It is sound.'; const go = p.visitor ? undefined : reachOut(w, p, s, st.pos[0], st.pos[2], Math.hypot(st.w, st.d) / 2 + 2.4); if (go) return go; const yard = yardOf(w, g.id)!; if (st.wall === 'stone' && stoneAt(w, yard) < 12) return 'There is no dressed stone here.'; return { ms: time(w, p, 45, CRAFT), anim: 'hammer', data: { great: 'mend', part: st.id } };
}, (w, p, _s, d) => {
  const st = w.store.t.structure.get(d.part as Id), g = workOf(w, st); if (!st || !g) return 'It is gone.'; const yard = yardOf(w, g.id)!, k = mastery(p), i = g.parts.indexOf(st.id), c = i < 0 ? { stone: 900, timber: 60, hours: 40 } : cost(g.plan.parts[i]!), /* A ruin made whole again asks for a good third of what it took to raise it. */ step = clamp((0.75 * strength(w, p) * (0.5 + 0.9 * k)) / Math.max(6, 0.35 * c.hours), 0.002, 0.14), stone = Math.max(6, 0.35 * c.stone * step), wood = Math.max(2, 0.35 * c.timber * step), burnt_ = (st.charred ?? 0) > 0.2;
  const got = Math.min(st.wall === 'stone' ? takeStone(w, yard, YARD, stone) / stone : 1, st.wall !== 'stone' || burnt_ ? spend(w, p, 'timber', wood, yard, Math.max(24, Math.hypot(g.plan.w, g.plan.d) / 2)) / wood : 1); if (got < 0.1) return 'There is nothing here to mend it with.'; const was = (st.breach ?? 0) > 0.4, f = got * step; st.wear = clamp(st.wear - f, 0, 1); if (st.breach) { st.breach = Math.max(0, st.breach - f * 0.7); if (st.breach < 0.02) delete st.breach; } if (st.charred) { st.charred = Math.max(0, st.charred - f); if (st.charred < 0.02) delete st.charred; } st.finish = clamp((st.finish ?? 0.4) * 0.97 + 0.03 * k, 0, 1);
  credit(w, g, p, 'building', 0.75); practise(w, p, CRAFT, 0.3); w.store.touch('structure', st.id); if (was !== ((st.breach ?? 0) > 0.4)) w.space.rebuild(); tell(w, p, 'structure.repaired', 'work', p.name + ' mended ' + st.name, (q) => who(w, q, p) + ' is mending ' + st.name + '.', { sound: 30 }); return hurt(st) < 0.05 ? 'It is sound again.' : 'It is better than it was. There is more to do.';
});
/** Heavy blows. How much a wall gives depends on the hands that built it, on what strikes, and on how many swing together. */
over('strike', (w, p, s) => {
  const st = w.store.t.structure.get(resolve(p, s.target) ?? ''); if (!st || !GREAT.has(st.kind)) return undefined; if (!able(w, p, 14)) return 'You cannot do that like this.'; if (s.manner === 'warn' || (st.breach ?? 0) > 0.9) return 'It is a wall.'; const go = p.visitor ? undefined : reachOut(w, p, s, st.pos[0], st.pos[2], Math.max(st.w, st.d) / 2 + 2); return go ?? { ms: p.visitor ? 1200 : 5 * MINUTE, anim: 'hammer', data: { great: 'batter', part: st.id } };
}, (w, p, _s, d) => {
  const st = w.store.t.structure.get(d.part as Id); if (!st) return 'It is gone.'; const at = w.at(p), ram = [...w.around(at, 4)].find((t) => t.model === 'ram') ?? w.held(p).find((t) => t.model === 'ram'), with_ = w.humans().filter((q) => q.id !== p.id && q.act?.data?.great === 'batter' && q.act.data.part === st.id).length, t = tool(w, p, 0.5), gate = st.kind === 'gatehouse' && st.doors[0]?.locked;
  const force = strength(w, p) * (ram ? 5 + 3 * Math.min(7, with_) : t ? 1 : 0.05), hold = (gate ? 260 : st.wall === 'stone' ? 1500 : 320) * (0.45 + 0.9 * (st.finish ?? 0.5)) * (1 - 0.6 * st.wear), give = force / hold; w.effect({ kind: 'sound', sound: 'crash', pos: st.pos, loudness: ram ? 0.9 : 0.4 }); p.body.energy = clamp(p.body.energy - 1.5, 0, 100); if (give < 0.0004) return 'The stone does not even notice.';
  const was = st.wear, seq = tell(w, p, 'structure.battered', 'places', p.name + ' battered ' + st.name + (ram ? ' with a ram' : ''), (q) => who(w, q, p) + (ram ? ' and the ram strike ' : ' strikes at ') + st.name + '.', { sight: 80, sound: 90, salience: 0.5 }); st.wear = clamp(st.wear + give, 0, 1); w.store.touch('structure', st.id);
  if (gate && st.wear - was > 0 && st.wear > 0.35) { for (const x of st.doors) { x.locked = false; x.open = true; } st.way = 1; st.breach = Math.max(st.breach ?? 0, 0.12); const g = workOf(w, st); if (g) for (const x of partsOf(w, g)) if (x.kind === 'bridge' && x.way !== undefined) { x.way = 1; w.store.touch('structure', x.id); } w.space.rebuild(); w.happen({ kind: 'gate.broken', filter: 'places', text: 'The gate of ' + st.name + ' burst', pos: st.pos, parent: seq }, { sight: 90, sound: 110, tell: () => 'The gate bursts open.', interrupt: 'loud_sound', salience: 0.8, cues: ['gate'] }); return 'The gate bursts open.'; }
  if (Math.floor(st.wear * 5) > Math.floor(was * 5) && st.wear > 0.4) return fall(w, st, 0.22, '', seq); return st.wear > 0.3 ? 'Cracks run through the stone.' : 'Dust falls from the joints.';
});
/** Fire in a part, called by whoever moves the flames on. Roofs, floors and scaffolds burn, masonry only blackens. */
export function burnt(w: World, st: Structure, amount: number): void {
  if (!GREAT.has(st.kind)) return; const was = st.charred ?? 0, wood = st.wall === 'timber' ? 1 : 0.55; st.charred = clamp(was + amount * wood * 1.6, 0, 1); st.wear = clamp(st.wear + amount * wood * 0.5, 0, 0.95); if (st.built !== undefined && st.built < 1) st.built = Math.max(0.02, st.built - amount * 0.6); w.store.touch('structure', st.id);
  if (was < 0.7 && st.charred >= 0.7 && st.roof !== 'none') { w.happen({ kind: 'structure.roofless', filter: 'places', text: 'The roof of ' + st.name + ' fell in', pos: st.pos }, { sight: 90, sound: 100, tell: () => 'The roof of ' + st.name + ' falls in with a rush of sparks.', interrupt: 'loud_sound', salience: 0.8, cues: ['fire', st.kind] }); if (st.kind === 'bridge') { st.breach = 0.7; w.space.rebuild(); } }
}
/** The gate and the drawbridge answer to whoever stands inside, at the windlass above the way. */
function swing(open_: boolean): void {
  over(open_ ? 'open' : 'close', (w, p, s) => { const st = w.store.t.structure.get(resolve(p, s.target) ?? ''), g = workOf(w, st); if (!st || !g || st.way === undefined || (st.built ?? 1) < 1) return undefined; const gate = st.kind === 'gatehouse' ? st : standing(w, g.id, 'gatehouse') ?? st, [, lz] = inWork(g, w.at(p)[0], w.at(p)[2]), in_ = gate.kind !== 'gatehouse' || lz > gatez(g) - 1.8; if ((gate.way ?? 1) > 0.5 === open_) return open_ ? 'It stands open.' : 'It is shut.'; if (!in_) return open_ ? 'It is shut fast from within.' : 'The windlass is on the inner side.'; const at = w.at(p); if (dist2(at, gate.pos) > 9) { const go = reachOut(w, p, s, ...((): [number, number] => { const v = inPart(w, gate, 0, gate.d / 2 + 1.4); return [v[0], v[2]]; })(), 3); if (go) return go; } return { ms: p.visitor ? 2500 : 50 * SECOND, anim: 'pull', data: { great: open_ ? 'open' : 'shut', work: g.id } }; },
    (w, p, _s, d) => { gates(w, w.store.t.raising.get(d.work as Id)!, open_); const g = w.store.t.raising.get(d.work as Id)!; tell(w, p, open_ ? 'gate.opened' : 'gate.shut', 'places', p.name + (open_ ? ' opened the gate of ' : ' shut the gate of ') + g.name, (q) => who(w, q, p) + (open_ ? ' turns the windlass. The gate goes up.' : ' turns the windlass. The gate comes down.'), { sight: 70, sound: 60 }); return open_ ? 'The way is open.' : 'The gate is down.'; });
}
const gatez = (g: GreatWork): number => g.plan.parts.find((x) => x.kind === 'gatehouse')?.z ?? -Infinity;
export function gates(w: World, g: GreatWork, open_: boolean): void { for (const st of partsOf(w, g)) if (st.way !== undefined && (st.built ?? 1) >= 1 && !((st.breach ?? 0) > 0.1 && !open_)) { st.way = open_ ? 1 : 0; if (st.kind === 'gatehouse') { const d = st.doors[0]!; d.open = open_; d.locked = !open_; } w.store.touch('structure', st.id); } w.space.rebuild(); }
swing(true); swing(false);
JOBS.push(() => { VERBS.quarry = quarry; VERBS.haul = haul; VERBS.draw_plan = draw; }, () => void CRAFTS.push({ names: ['sledge'], model: 'sledge', skill: 'joining', minutes: 70, anim: 'saw', need: { timber: 30 }, tool: ['handsaw', 'axe', 'saw'], age: 14 }, { names: ['ram', 'battering ram'], model: 'ram', skill: 'joining', minutes: 60, anim: 'saw', need: { timber: 60 }, tool: ['axe', 'handsaw'], age: 14 }));

// ---------------------------------------------------------------- years and weather
/** When a world is opened and once a day. */
export function freeWalled(w: World): void { if (GREAT_WORKS.on) for (const g of works(w)) letOut(w, g, [g.x, g.y, g.z], Math.hypot(g.plan.w, g.plan.d) / 2 + 6); }
/** Once a day: rain and frost find the joints. Well laid stone hardly minds, bad work opens, and what nobody mends becomes a ruin. */
export function weathered(w: World): void {
  if (!GREAT_WORKS.on) return; freeWalled(w); for (const g of works(w)) for (const st of partsOf(w, g)) {
    if ((st.built ?? 1) < 1) continue; const air = w.weather.at(w.now, st.pos[0], st.pos[2]), storm = Math.max(0, air.windSpeed - 10) / 10, good = st.finish ?? 0.4, was = st.wear; st.wear = clamp(st.wear + (0.0011 + 0.004 * (1 - good) ** 2 + 0.003 * storm * (1 - good)) * (st.wall === 'timber' ? 1.6 : 1) * (1 + (st.breach ?? 0)), 0, 0.97); w.store.touch('structure', st.id);
    const crack = [0.3, 0.55, 0.8].find((x) => was < x && st.wear >= x); if (crack) w.happen({ kind: 'structure.cracked', filter: 'places', text: 'A crack opened in ' + st.name, pos: st.pos }, { sight: 45, tell: () => 'A crack runs through ' + st.name + ' that was not there before.', salience: 0.45, cues: ['building', st.kind] });
    if (st.wear > 0.6 && (st.breach ?? 0) < 0.9 && chance(st.id, Math.floor(w.now / DAY), 'fall') < (st.wear - 0.55) * 0.12 * (1 + storm)) fall(w, st, 0.12 + 0.2 * chance(st.id, w.now, 'much'));
  }
}

// ---------------------------------------------------------------- reasons
const asked = new WeakMap<World, Map<Id, { t: number; l: Ground[] }>>();
/** What speaks for building in a place, from the record of what happened there and from what its people hold with. */
export function grounds(w: World, island: Id): Ground[] {
  let m = asked.get(w); if (!m) asked.set(w, (m = new Map())); const old = m.get(island); if (old && w.now >= old.t && w.now - old.t < 5 * HOUR) return old.l; const l = REASONS.flatMap((f) => f(w, island) ?? []).sort((a, b) => b.pull - a.pull); m.set(island, { t: w.now, l }); return l;
}
const adults = (w: World, island: Id): Person[] => w.humans().filter((q) => q.island === island && !q.visitor && w.age(q) >= 16);
const has = (w: World, island: Id, ...kinds: StructureKind[]): boolean => [...w.store.t.structure.values()].some((s) => s.island === island && kinds.includes(s.kind) && s.wear < 0.7);
const HARM = /^(?:person\.killed|person\.robbed|fight\.(?:struck|shot|began)|thing\.stolen|raid\.)/;
REASONS.push(
  // People who have buried their neighbours after an attack want something to stand behind.
  (w, island) => { let n = 0; for (const e of w.store.events({ filter: 'health', limit: 160 })) if (e.site === island && w.now - e.t < 3 * w.year && HARM.test(e.kind)) n += e.kind === 'person.killed' ? 3 : 1; const many = adults(w, island).length; return n >= 6 && many >= 6 ? { why: 'people have been attacked here', kinds: many > 22 ? ['castle', 'hold', 'tower'] : many > 11 ? ['hold', 'tower'] : ['tower'], pull: clamp(n / 10, 0.6, 1.6) } : undefined; },
  (w, island) => { const lord = LINK.isLord && adults(w, island).find((q) => (w.store.t.structure.get(q.home ?? '')?.island ?? q.island) === island && LINK.isLord!(w, q)); return lord && !has(w, island, 'keep') ? { by: lord.id, why: lord.name + ' wishes for a seat', kinds: adults(w, island).length > 18 ? ['castle', 'hold'] : ['hold'], pull: 1.1 } : undefined; },
  (w, island) => { const all = adults(w, island), n = all.filter((q) => q.trade === 'priest' || q.dispositions.some((d) => /devout/.test(d))).length; return n >= 2 && n / all.length > 0.12 && all.length > 10 && !has(w, island, 'chapel', 'shrine') ? { why: 'there is no house to pray in', kinds: ['chapel'], pull: 0.6 } : undefined; },
  // Somebody who has set their mind on it is a reason too.
  (w, island) => { const q = adults(w, island).find((x) => x.aim && w.now - (x.aimT ?? 0) < 6 * DAY && /castle|tower|rampart|great hall|chapel|замок|замк|башн|часовн/i.test(x.aim)), k = q && designOf(q.aim!); return q && k && !worksOf(w, island).some((g) => g.plan.kind === k) ? { by: q.id, why: q.name + ' has set their mind on it', kinds: [k], pull: 0.8 } : undefined; },
);

// ---------------------------------------------------------------- days on the building site
const daylight = (h: number, light: number): boolean => h > 6.3 && h < 19 && light > 0.2;
const fair = (rain: number): number => (rain > 0.5 ? 0.08 : rain > 0.15 ? 0.45 : 1);
const hale = (age: number): number => (age < 12 ? 0 : age < 15 ? 0.4 : age > 70 ? 0.2 : age > 60 ? 0.6 : 1);
const under = (w: World, p: Person): GreatWork | undefined => (GREAT_WORKS.on ? meant(w, p, undefined, 260) : undefined);
const TRADED: Record<string, number> = { carpenter: 2, smith: 1.5, mender: 1.6, guard: 1.3, healer: 0.4, priest: 0.6, cook: 0.6, teacher: 0.5 };
const keen = (w: World, p: Person, g: GreatWork): number => { const why = grounds(w, g.island)[0]?.pull ?? 0.7, lead = w.person(g.wish) ?? w.person(g.by), t = lead && lead.id !== p.id ? tieOf(p, lead) : undefined; return clamp(why, 0.6, 1.6) * (t ? clamp(0.8 + 0.6 * t.warmth + 0.3 * t.closeness, 0.25, 1.6) : 1.5) * (TRADED[p.trade ?? ''] ?? 1) * (0.8 + 0.6 * mastery(p)) * (p.dispositions.some((d) => /hard-working|ambitious|steady|patient/.test(d)) ? 1.25 : 1); };
const MASONS: Occupation[] = [
  { name: 'raising walls', means: 'work on the walls and towers that are being raised: dress stone, haul it, build', as: 'working on the walls', minutes: 190, listed: true,
    pull: (w, p, c) => { const g = c.age >= 12 && daylight(c.h, c.light) ? under(w, p) : undefined; return g ? 3.2 * keen(w, p, g) * hale(c.age) * fair(c.rain) * (p.body.energy < 30 ? 0.3 : 1) : 0; },
    lay(w, p, c, r) {
      const g = under(w, p); if (!g) return null; const now: Habit = { verb: 'build', target: ref(g.id), minutes: 60 }; if (w.held(p).some((t) => t.model === 'ashlar' || t.model === 'sledge' && w.contents(t).length)) return [{ verb: 'haul', other: ref(g.id) }]; if (g.ground) return [now];
      const l = open(w, g); if (!l.length) return null; const yard = yardOf(w, g.id)!, need = l.reduce((n, i) => { const x = cost(g.plan.parts[i]!), left = 1 - (g.parts[i] ? w.store.t.structure.get(g.parts[i]!)?.built ?? 1 : 0); return { stone: n.stone + x.stone * left, timber: n.timber + x.timber * left }; }, { stone: 0, timber: 0 }), area = Math.max(24, Math.hypot(g.plan.w, g.plan.d) / 2), here = stoneAt(w, yard), wood = supply(w, p, 'timber', yard, area), bare = need.timber > 8 && wood < 6, d = (r.data ??= {}), roll = chance(p.id, w.now, 'task');
      if (wood < Math.min(need.timber, 60) && c.age > 15 && (roll < 0.45 || wood < 12) && (d.wood as number | undefined ?? 0) < (bare ? 12 : 4)) { d.wood = ((d.wood as number | undefined) ?? 0) + 1; const sled = nearSledge(w, p, g), pile = sled && woodpile(w, p, yard); if (pile) return [{ verb: 'go', target: ref(sled!.id) }, { verb: 'take', target: ref(sled!.id) }, { verb: 'haul', target: ref(pile.id), other: ref(g.id) }]; const x = LINK.timber?.(w, p, r, { id: g.id, pos: yard, yard: area }); if (x) { credit(w, g, p, 'timber', 0.4); return x; } }
      const q = quarryOf(w, g), ready = piles(w, [q[0], 0, q[1]], 22).filter((t) => dist2(t.pos, yard) > YARD).reduce((n, t) => n + t.mass, 0), short = here < Math.min(need.stone, 700);
      // Everybody goes where it is wanted most: stone before walls, and hands to carry before more is cut.
      const cut = ready > 900 ? 0.05 : ready > 250 ? 0.35 : 0.85, build = need.stone > 0 && here < 40 || bare ? 0 : short ? 0.35 : 0.8; if (roll < build) return [now]; if (need.stone > here || short) { if (chance(p.id, w.now, 'cut') < cut && c.age > 13) return [{ verb: 'quarry', target: ref(g.id), minutes: 80 }]; if (ready > 20) { const sled = nearSledge(w, p, g); return [...(sled ? [{ verb: 'go', target: ref(sled.id) } as Habit, { verb: 'take', target: ref(sled.id) } as Habit] : []), { verb: 'haul', other: ref(g.id) }]; } return [{ verb: 'quarry', target: ref(g.id), minutes: 60 }]; } return bare ? null : [now];
    } },
  { name: 'building a sledge', means: 'build a sledge to haul stone with', as: 'building a sledge', minutes: 80,
    pull: (w, p, c) => { const g = daylight(c.h, c.light) && c.age > 15 ? under(w, p) : undefined; if (!g || g.ground) return 0; const yard = yardOf(w, g.id)!, n = w.store.near.number('sledge', (t) => dist2(w.posOfThing(t), yard) < 160); return n < clamp(Object.keys(g.hours).length / 5, 1, 4) && supply(w, p, 'timber', yard, YARD) > 32 ? 1.5 * (p.trade === 'carpenter' ? 4 : 1) * fair(c.rain) : 0; },
    lay(w, p, _c, r) { const g = under(w, p); if (!g || r.data?.made) return null; (r.data ??= {}).made = 1; const y = yardOf(w, g.id)!; return [{ verb: 'go', target: spot(y[0] + 2, y[2]) }, { verb: 'make', manner: 'sledge' }]; } },
  { name: 'drawing a plan', means: 'draw and mark out something large that many could raise together', as: 'drawing on a sheet', minutes: 120,
    pull: (w, p, c) => { if (!GREAT_WORKS.on || c.age < 18 || !daylight(c.h, c.light) || !canDraw(p) || worksOf(w, p.island).some((g) => !g.doneT) || w.humans().some((q) => q.id !== p.id && q.island === p.island && q.routine?.name === 'drawing a plan')) return 0; const x = wish(w, p); return x ? 1.6 * x.pull * (p.id === x.by ? 1.4 : 1) * (0.5 + mastery(p)) * fair(c.rain) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), own = w.held(p).find((t) => drawing(w, t)); if (d.staked) return null; if (own) { d.staked = 1; return [...(p.inside ? [{ verb: 'go', target: spot(...outside(w, p)) } as Habit] : []), { verb: 'build', target: ref(own.id), stage: 'habit' } as Habit]; } if (d.drawn) return null; const x = wish(w, p); if (!x) return null;
      // The largest thing there is ground for here.
      const k = x.kinds.find((y) => groundFor(w, planFor(y), w.at(p), 0, 180, p.island)); d.drawn = 1; if (!k) { r.last['!drawing a plan'] = w.now + 6 * DAY; return null; } return [{ verb: 'draw_plan', manner: k }];
    } },
  { name: 'mending the walls', means: 'close cracks and set fallen stones back in the walls and towers', as: 'mending the walls', minutes: 100, listed: true,
    pull: (w, p, c) => { const st = c.age > 15 && daylight(c.h, c.light) ? cracked(w, p) : undefined; return st ? (0.5 + 2.2 * hurt(st)) * (0.4 + 1.6 * mastery(p)) * fair(c.rain) * hale(c.age) : 0; },
    lay(w, p, _c, r) { const st = cracked(w, p), g = workOf(w, st); if (!st || !g) return null; const y = yardOf(w, g.id)!; if (st.wall !== 'stone' || (st.charred ?? 0) > 0.2) { const d = (r.data ??= {}), n = (d.wood as number | undefined) ?? 0; if (supply(w, p, 'timber', y, Math.max(24, Math.hypot(g.plan.w, g.plan.d) / 2)) < 10) { d.wood = n + 1; const x = n < 4 ? LINK.timber?.(w, p, r, { id: g.id, pos: y, yard: Math.max(24, Math.hypot(g.plan.w, g.plan.d) / 2) }) : undefined; if (x) return x; if (st.wall !== 'stone') return null; } } if (st.wall === 'stone' && stoneAt(w, y) < 50) { const q = quarryOf(w, g), n = piles(w, [q[0], 0, q[1]], 22).reduce((a, t) => a + t.mass, 0); return n > 40 ? [{ verb: 'haul', other: ref(g.id) }] : [{ verb: 'quarry', target: ref(g.id), minutes: 45 }]; } return [{ verb: 'repair', target: ref(st.id) }]; } },
];
const cracked = (w: World, p: Person): Structure | undefined => (GREAT_WORKS.on ? worksOf(w, p.island).filter((g) => g.doneT).flatMap((g) => partsOf(w, g)).filter((s) => (s.built ?? 1) >= 1 && (hurt(s) > 0.16 || (s.breach ?? 0) > 0.02 || (s.charred ?? 0) > 0.05) && dist2(s.pos, w.at(p)) < 220).sort((a, b) => hurt(b) - hurt(a))[0] : undefined);
const nearSledge = (w: World, p: Person, g: GreatWork): Thing | undefined => { if (w.held(p).some((t) => t.model === 'sledge' || t.held!.slot === 'both') || w.strength(p) < 0.6) return undefined; const q = quarryOf(w, g), y = yardOf(w, g.id)!; return [...new Set([...w.around([q[0], 0, q[1]], 30), ...w.around(y, 30)])].find((t) => t.model === 'sledge' && !t.held && !t.inside); };
const wish = (w: World, p: Person): Ground | undefined => { const mine = worksOf(w, p.island); return grounds(w, p.island).map((x) => ({ ...x, kinds: x.kinds.filter((k) => !mine.some((g) => g.plan.kind === k || g.plan.kind === 'castle' && ['hold', 'tower', 'chapel', 'hall'].includes(k) || g.plan.kind === 'hold' && k === 'tower')) })).find((x) => x.kinds.length && (mine.length === 0 || !mine.some((g) => !g.doneT || w.now - g.doneT < 4 * DAY)) && adults(w, p.island).length >= 6); };
const outside = (w: World, p: Person): [number, number] => { const st = w.store.t.structure.get(p.inside ?? ''), at = w.at(p); if (!st) return [at[0], at[2]]; const r = Math.hypot(st.w, st.d) / 2 + 2; for (let k = 0; k < 12; k++) { const x = st.pos[0] + Math.cos(k * 0.52) * r, z = st.pos[2] + Math.sin(k * 0.52) * r; if (w.space.footing(x, z) % 2 === 1 && !w.space.insideOf(x, z)) return [x, z]; } return [at[0], at[2]]; };
export const CALLS = CALLED;
export { heapUp, takeStone, sledgeNear, freeHands };
let arranged = false;
/** Put the verbs in place once and hand over the habits. With the switch off nothing changes. */
export function arrangeWorks(): Occupation[] { if (!GREAT_WORKS.on || arranged) return []; arranged = true; for (const f of JOBS) f(); return MASONS; }
