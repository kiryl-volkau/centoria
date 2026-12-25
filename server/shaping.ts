// The machine bench and the things that come off it. What a list of operations makes of a block is reckoned in cutting.ts. Here it happens to a real piece,
// and whatever leaves the piece lies on a heap beside the bench afterwards. Also how worked pieces look to people, and how they turn on each other.
import type { Id, Quat, Vec3 } from '../shared/units.ts';
import type { Material, Shape } from '../shared/scene.ts';
import { axles, enters, remembered, type Axle, type Way } from '../shared/cuts.ts';
import type { Thing } from './state.ts';
import type { World } from './world.ts';
import { extents, volume } from './catalog.ts';
import { WORKABLE, type Piece, type Plan, type Zero } from './cutting.ts';
import { spawn } from './matter.ts';
import { stacked } from './verbs.ts';
import { add, cross, dot, len, quatMul, rotate, scale, sub } from './util.ts';

const STOCK = new Set<Thing['model']>(['log', 'plank', 'part', 'offcut']);
export const zeroOf = (t: Thing): Zero => ({ size: [...extents(t.shape)], at: [0, 0, 0] });
/** Why a thing cannot be worked at all, in words somebody at the desk could read. */
export function unfit(w: World, t: Thing): string | undefined {
  if (!WORKABLE[t.material]) return 'the tools of this bench do not cut ' + t.material.replace('_', ' ');
  if (!STOCK.has(t.model) || t.device || t.holds || t.text || t.portions !== undefined || t.shape.type === 'sphere') return 'only a plain solid piece can be worked here';
  if (w.store.linksOf(t.id).some((l) => l.kind !== 'wire')) return 'the piece is fastened to something else';
  return undefined;
}

// ---------------------------------------------------------------- doing it to the thing
export const shapeOf = (p: Piece): Shape => ({ type: 'box', size: p.size, ...(p.h === undefined ? {} : { worked: { cuts: p.cuts, v: p.v, h: p.h } }) });
/** The lumps for the collision were reckoned together with the shape. */
const shaped = (p: Piece, lumps: Vec3[][] | undefined): Shape => { const s = shapeOf(p); if (s.type === 'box' && s.worked && lumps) remembered(s.worked, lumps); return s; };
const HEAP = 40;
/** Chips and offcuts end up on one heap beside the bench, so that nothing is lost and the floor does not fill with bodies. */
export function sweep(w: World, b: Thing, material: Material, kg: number): void {
  if (kg <= 0) return; const wood = material === 'pine' || material === 'driftwood', old = [...w.around(b.pos, 3)].find((t) => t.special?.kind === 'chips' && t.material === material && !t.held && !t.inside && t.mass < HEAP);
  const h = kg + (old?.mass ?? 0), side = Math.cbrt(h / 300), shape: Shape = { type: 'box', size: [side * 1.5, side * 0.7, side] };
  if (old) { const was = extents(old.shape)[1]; old.mass = h; if (wood) old.fuel = h; if (wood) stacked(w, old); else { old.shape = shape; w.physics.sync(old.id, false); } old.pos = [old.pos[0], old.pos[1] + (extents(old.shape)[1] - was) / 2, old.pos[2]]; w.physics.sync(old.id, false); w.touchThing(old); return; }
  const at = w.space.stand(...(([x, , z]: Vec3): [number, number] => [x, z])(add(b.pos, rotate(b.quat, [-0.9, 0, 0.85]))), 3) ?? [b.pos[0], b.pos[2]], t = spawn(w, wood ? 'firewood' : 'part', [at[0], w.space.ground(...at) + 0.12, at[1]], { name: wood ? 'a heap of offcuts and shavings' : `a heap of ${material} chips`, material, mass: h, shape, ...(wood ? { fuel: h } : {}), special: { kind: 'chips', data: {} } }); if (wood) stacked(w, t);
}
/** Commit one operation. Mass before is mass after and what lies on the heap. */
export function apply(w: World, b: Thing, t: Thing, z: Zero, { out: o, hulls, rest }: Plan['steps'][number], by: Id): Thing | undefined {
  const V = volume(t.shape), m = t.mass, share = (v: number): number => (m * v) / V, kept = Math.min(m, share(o.piece.v)); let other: Thing | undefined;
  t.shape = shaped(o.piece, hulls); t.mass = kept; if (t.fuel) t.fuel *= kept / m; t.model = 'part';
  if (o.rest) { const x = share(o.rest.piece.v), long = Math.max(...o.rest.piece.size); other = spawn(w, long < 0.5 && !o.rest.piece.cuts.length ? 'offcut' : 'part', add(t.pos, add(rotate(t.quat, o.rest.at), [0, 0.02, 0])), { name: 'an offcut', material: t.material, mass: x, wet: t.wet, quat: t.quat, tint: t.tint, shape: shaped(o.rest.piece, rest), madeBy: by }); sweep(w, b, t.material, m - kept - x); } else sweep(w, b, t.material, m - kept);
  z.at = sub(z.at, o.at); if (o.text) t.inscription = [t.inscription, o.text].filter(Boolean).join(' ').slice(0, 160);
  // The clamps hold what is left where it was.
  const top = b.pos[1] + extents(b.shape)[1] / 2 + o.piece.size[1] / 2 + 0.01; w.place(t, [b.pos[0], top, b.pos[2]], b.quat); w.effect({ kind: 'sawdust', pos: t.pos }); return other;
}

// ---------------------------------------------------------------- what can be seen of it
export const isWorked = (t: Thing): boolean => t.shape.type === 'box' && !!t.shape.worked?.cuts.length;
const cm = (x: number): string => (x * 100).toFixed(x < 0.0995 ? 1 : 0).replace(/\.0$/, '');
/** What anybody sees who looks closely at a worked piece. Only its form, never what it might be for. */
export function formOf(s: Shape): string[] {
  if (s.type !== 'box' || !s.worked) return []; const c = s.worked.cuts, out: string[] = [], edges = c.filter((x) => x.k === 'edge'), holes = c.filter((x) => x.k === 'mill' && x.lo <= -s.size[x.a] / 2 && x.hi >= s.size[x.a] / 2), dents = c.filter((x) => x.k === 'mill' && !holes.includes(x)), n = (k: number, one: string, many: string): string => (k === 1 ? one : `${k} ${many}`);
  for (const x of edges.slice(-1)) if (x.k === 'edge') out.push(x.c ? 'its edge is a circle' : `its edge is cut to an outline with ${x.p!.length / 2} corners`);
  const t = c.find((x) => x.k === 'turn'); if (t?.k === 'turn') { const r = t.r.map((x) => x[1]), lo = Math.min(...r), hi = Math.max(...r); out.push(hi - lo < 1e-4 ? `it is round, ${cm(hi * 2)} centimetres thick` : `it is turned round, from ${cm(lo * 2)} to ${cm(hi * 2)} centimetres thick`); }
  const round = holes.filter((x) => x.k === 'mill' && x.c), odd = holes.length - round.length; if (round.length) out.push(`${n(round.length, 'a round hole goes', 'round holes go')} through it, ${[...new Set(round.map((x) => (x.k === 'mill' ? cm(x.c![2] * 2) : '')))].slice(0, 3).join(' and ')} centimetres wide`); if (odd) out.push(`${n(odd, 'an opening with corners goes', 'openings with corners go')} through it`);
  if (dents.length) out.push(`${n(dents.length, 'a hollow is', 'hollows are')} cut into it`); if (c.some((x) => x.k === 'bore')) out.push('it is hollowed out round'); if (c.some((x) => x.k === 'line')) out.push('lines are cut into its surface'); return out;
}
export function nameOf(t: Thing): string { const c = t.shape.type === 'box' ? t.shape.worked?.cuts ?? [] : [], of = t.material === 'pine' || t.material === 'driftwood' ? 'wood' : t.material; return c.some((x) => x.k === 'bore') ? `a hollowed piece of ${of}` : c.some((x) => x.k === 'turn') ? `a turned piece of ${of}` : c.some((x) => x.k === 'edge') ? `a cut-out piece of ${of}` : `a worked piece of ${of}`; }

// ---------------------------------------------------------------- turning on a pin
const towards = (a: Vec3, b: Vec3): Quat => { const c = cross(a, b), d = dot(a, b); if (d < -0.9999) { const u = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), l = len(u); return [u[0] / l, u[1] / l, u[2] / l, 0]; } const q: Quat = [c[0], c[1], c[2], 1 + d], l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const unit = (a: Way): Vec3 => [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0];
const thick = (t: Thing, u: Vec3): number => { const e = extents(t.shape); return ([0, 1, 2] as const).reduce<number>((n, k) => n + Math.abs(dot(rotate(t.quat, unit(k)), u)) * e[k], 0) / 2; };
/** The pin goes through a round hole, or along the middle of something turned. Without either the two are pinned as before. */
/** Where along a rod a piece with a hole comes to rest, from the middle of the rod. It stays a little inside the end, or stops at a thicker part. */
function seated(rod: Axle, half: number, hole: Axle, deep: number, side: number, middle: boolean): number | undefined {
  const lim = hole.r - 1.5e-4, far = ([1, -1] as const).map((s) => ({ s, l: enters(rod, half, s, lim) })).filter((e) => e.l >= Math.min(deep * 2, 0.01)); if (!far.length) return undefined;
  if (far.some((e) => e.l >= half * 2 - 1e-6)) return middle ? 0 : side * Math.max(0, half - deep - 0.02);
  const e = far.find((x) => x.s === side && x.l >= deep * 2) ?? far.sort((x, y) => y.l - x.l)[0]!; return e.s * Math.max(half - deep - 0.02, half - e.l + deep + 5e-4);
}
export function pinned(w: World, a: Thing, b: Thing, mine: boolean, level: Vec3 | undefined, from: Vec3, fast = false): { at: Vec3; axis: Vec3 } | string | undefined {
  const of = (t: Thing): Axle | undefined => { const l = t.shape.type === 'box' ? axles(t.shape.size, t.shape.worked) : t.shape.type === 'cylinder' && t.model !== 'motor' ? [{ a: 0 as Way, at: [0, 0, 0] as Vec3, r: t.shape.radius, hole: false }] : []; return l.sort((x, y) => Number(y.hole) - Number(x.hole) || len(x.at) - len(y.at))[0]; }, x = of(a), y = of(b), world = (t: Thing, q: Vec3): Vec3 => add(t.pos, rotate(t.quat, q));
  if (!x && !y || !x?.hole && !y?.hole && !isWorked(a) && !isWorked(b)) return undefined;
  const half = (t: Thing, l: Axle): number => extents(t.shape)[l.a] / 2;
  // Fastened so that neither turns, only a rod in a hole needs help to find its place.
  if (fast && !(mine && x && y && x.hole !== y.hole && seated(x.hole ? y : x, half(x.hole ? b : a, x.hole ? y : x), x.hole ? x : y, half(x.hole ? a : b, x.hole ? x : y), 1, false) !== undefined)) return undefined;
  // The shaft of a motor sticks out at its upper end and goes round about its length.
  const shaft = (t: Thing): Vec3 => rotate(t.quat, [1, 0, 0]);
  if (mine && x && b.model === 'motor') { const u = shaft(b), end = add(b.pos, scale(u, extents(b.shape)[0] / 2)); a.quat = quatMul(towards(rotate(a.quat, unit(x.a)), u), a.quat); w.place(a, sub(add(end, scale(u, thick(a, u) + 0.006)), rotate(a.quat, x.at)), a.quat); return { at: end, axis: u }; }
  if (mine && y && a.model === 'motor') { const l = rotate(b.quat, unit(y.a)), u = dot(sub(from, b.pos), l) < 0 ? scale(l, -1) : l, c = add(world(b, y.at), scale(u, thick(b, u) + 0.006)); a.quat = quatMul(towards(shaft(a), scale(u, -1)), a.quat); w.place(a, add(c, scale(u, extents(a.shape)[0] / 2)), a.quat); return { at: c, axis: u }; }
  if (!mine) { const [t, l] = x?.hole || !y ? [a, x!] : [b, y]; return { at: world(t, l.at), axis: rotate(t.quat, unit(l.a)) }; }
  if (x && y && x.hole !== y.hole) { const rod = x.hole ? y : x, hole = x.hole ? x : y, u = rotate(b.quat, unit(y.a)), off = seated(rod, half(x.hole ? b : a, rod), hole, half(x.hole ? a : b, hole), dot(sub(from, world(b, y.at)), u) >= 0 ? 1 : -1, !x.hole); if (off === undefined) return 'It does not go through the hole.';
    a.quat = quatMul(towards(rotate(a.quat, unit(x.a)), u), a.quat); let c = world(b, y.at); if (x.hole) c = add(c, scale(u, off)); w.place(a, sub(x.hole ? c : sub(c, scale(u, off)), rotate(a.quat, x.at)), a.quat); return { at: c, axis: u }; }
  if (x) { const u: Vec3 = level ? (dot(level, sub(from, b.pos)) < 0 ? scale(level, -1) : level) : [0, 1, 0]; a.quat = quatMul(towards(rotate(a.quat, unit(x.a)), u), a.quat); const base = y ? add(world(b, y.at), scale(u, 0)) : b.pos, c = add(base, scale(u, thick(b, u) + thick(a, u) + 0.006)); w.place(a, sub(c, rotate(a.quat, x.at)), a.quat); return { at: add(base, scale(u, thick(b, u))), axis: u }; }
  const l = rotate(b.quat, unit(y!.a)), u = dot(sub(from, b.pos), l) < 0 ? scale(l, -1) : l, c = world(b, y!.at); w.place(a, add(c, scale(u, thick(b, u) + thick(a, u) + 0.006)), a.quat); return { at: add(c, scale(u, thick(b, u))), axis: u };
}