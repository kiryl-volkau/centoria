// Pure geometry of great buildings: which floors, stairs and thick walls a part has. The engine walks on it and the page draws it.
// Local metres: x along the width, z along the depth, y above the foot of the part. Side 0 is -z, 1 is +x, 2 is +z, 3 is -x.
import type { StructureKind, StructureView } from './scene.ts';
import { standing } from './house.ts';

/** Height of the walk along a rampart, and of every doorway that opens onto it. */
export const WALK = 5;
/** Height of each further storey. */
export const STOREY = 4.2;
export const GREAT: ReadonlySet<StructureKind> = new Set<StructureKind>(['rampart', 'tower', 'gatehouse', 'bridge', 'keep', 'chapel', 'stable', 'cells']);
/** Where people live. What stands in one of these belongs to whoever is at home there. */
export const DWELLING: ReadonlySet<StructureKind> = new Set<StructureKind>(['house', 'hut', 'keep', 'tower', 'building']);
/** Thickness of the masonry inside the outline. */
export const THICK: Partial<Record<StructureKind, number>> = { tower: 0.9, gatehouse: 0.8, keep: 0.8, chapel: 0.6, stable: 0.3, cells: 0.4 };

/** A flat floor, or a flight of stairs when y0 and y1 differ. y0 belongs to the low coordinate along the axis, y1 to the high one. */
export interface Surface { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; axis?: 'x' | 'z' }
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export type Part = Pick<StructureView, 'kind' | 'w' | 'd' | 'h' | 'doors' | 'built' | 'breach' | 'way' | 'joins' | 'plan' | 'up' | 'sag'>;

const flat = (x0: number, x1: number, z0: number, z1: number, y: number): Surface => ({ x0, x1, z0, z1, y0: y, y1: y });
const flight = (axis: 'x' | 'z', x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Surface => ({ x0, x1, z0, z1, y0, y1, axis });

/** Width of a stair. */
const STAIR = 1.1;
/** Two flights round the corner of a square room, from one floor to the next. The foot is a landing in the corner at -x and +z. */
function corner(r: number, y: number, up: number): Surface[] {
  const a = -r, b = -r + STAIR, c = r - STAIR + 0.1;
  return [flight('z', a, b, b, c, y + up / 2, y), flat(a, b, a, b, y + up / 2), flight('x', b, c, a, b, y + up / 2, y + up), flat(c, r, a, b, y + up)];
}
/** Heights of the floors above the ground, lowest first. */
export function floors(s: Pick<Part, 'kind' | 'h'>): number[] {
  if (s.kind === 'tower' || s.kind === 'gatehouse') { const out = [WALK]; while (out.at(-1)! + STOREY < s.h + 0.5) out.push(out.at(-1)! + STOREY); return out; }
  return s.kind === 'keep' ? [4.4] : s.kind === 'rampart' ? [s.h] : [];
}
/** Where the private end of a great hall begins. */
export const screen = (s: Pick<Part, 'w'>): number => s.w / 2 - 0.8 - 4.6;
/** The raised end of a great hall. */
export const dais = (s: Pick<Part, 'w' | 'd'>): Rect & { y: number } => ({ x0: -s.w / 2 + 0.8, x1: -s.w / 2 + 4, z0: -s.d / 2 + 0.8, z1: s.d / 2 - 0.8, y: 0.34 });

/** Everything above the ground that somebody can walk on once the part stands. */
export function surfaces(s: Part): Surface[] {
  if (s.kind === 'building') return s.plan ? standing(s).floors : [];
  if ((s.built ?? 1) < 1 || (s.breach ?? 0) > 0.4) return [];
  const W = s.w / 2, D = s.d / 2, out: Surface[] = [];
  if (s.kind === 'rampart') return [flat(-W, W, -D + 0.45, D - 0.1, s.h)];
  if (s.kind === 'tower') {
    const r = W - THICK.tower!, b = -r + STAIR, c = r - STAIR + 0.1, all = floors(s); let y = 0;
    for (const [i, f] of all.entries()) {
      out.push(...corner(r, y, f - y), flat(b, r, b, r, f), flat(-r, b, c, r, f));
      if (!i) for (const [side, rect] of [[1, [r, W, -0.6, 0.6]], [2, [-0.6, 0.6, r, D]]] as [number, [number, number, number, number]][]) if (((s.joins ?? 0) >> side) & 1) out.push(flat(...rect, f));
      y = f;
    }
    return out;
  }
  if (s.kind === 'gatehouse') {
    const X = W - THICK.gatehouse!, Z = D - THICK.gatehouse!, f = WALK, m = X - 1.2, n = m - 1.25, foot = Z - 1, back = -Z + 1.1;
    out.push(flight('z', m, X, back, foot, f / 2, 0), flat(n, X, -Z, back, f / 2), flight('z', n, m - 0.05, back, foot, f / 2, f));
    out.push(flat(-X, n, -Z, Z, f), flat(n, X, foot, Z, f), flat(m, X, -Z, foot, f), flat(n, m, -Z, back, f));
    for (const side of [1, 3]) if (((s.joins ?? 0) >> side) & 1) out.push(side === 1 ? flat(X, W, -0.6, 0.6, f) : flat(-W, -X, -0.6, 0.6, f));
    const top = floors(s)[1];
    if (top) { const lo = -X + STAIR, hi = lo + 5.2, edge = Z - STAIR; out.push(flight('x', lo, hi, edge, Z, top, f), flat(-X, lo, edge, Z, top), flat(-X, X, -Z, edge, top), flat(hi, X, edge, Z, top)); }
    return out;
  }
  if (s.kind === 'keep') {
    const X = W - THICK.keep!, Z = D - THICK.keep!, f = floors(s)[0]!, from = -Z + 1.2, to = from + 5.4, edge = X - 1.15;
    const { x0, x1, z0, z1, y } = dais(s);
    return [flat(x0, x1, z0, z1, y), flight('z', edge, X, from, to, 0, f), flat(edge, X, to, Z, f), flat(screen(s) - 1.7, edge, -Z, Z, f)];
  }
  return [];
}
export const heightOn = (s: Surface, x: number, z: number): number => { if (!s.axis) return s.y0; const [v, a, b] = s.axis === 'x' ? [x, s.x0, s.x1] : [z, s.z0, s.z1], f = (v - a) / (b - a); return s.y0 + (s.y1 - s.y0) * (f < 0 ? 0 : f > 1 ? 1 : f); };
export const holds = (r: Rect, x: number, z: number, rim = 0): boolean => x >= r.x0 - rim && x <= r.x1 + rim && z >= r.z0 - rim && z <= r.z1 + rim;

/** What stands in the way on the ground: thick walls, the room under a low stair, inner walls. */
export function solids(s: Part): Rect[] {
  const W = s.w / 2, D = s.d / 2;
  if (s.kind === 'rampart') { const b = s.breach ?? 0; return b > 0.6 ? [{ x0: -W, x1: -W * b * 0.6, z0: -D, z1: D }, { x0: W * b * 0.6, x1: W, z0: -D, z1: D }] : [{ x0: -W, x1: W, z0: -D, z1: D }]; }
  const t = THICK[s.kind]; if (!t || (s.built ?? 1) < 0.3) return [];
  const out: Rect[] = [];
  for (const side of [0, 1, 2, 3] as const) {
    const half = side % 2 ? D : W, cuts = s.doors.filter((d) => d.side === side).map((d) => [d.offset - d.width / 2, d.offset + d.width / 2] as const).sort((a, b) => a[0] - b[0]); let from = -half;
    for (const [a, b] of [...cuts, [half, half] as const]) { if (a - from > 0.05) out.push(side === 0 ? { x0: from, x1: a, z0: -D, z1: -D + t } : side === 2 ? { x0: from, x1: a, z0: D - t, z1: D } : side === 1 ? { x0: W - t, x1: W, z0: from, z1: a } : { x0: -W, x1: -W + t, z0: from, z1: a }); from = Math.max(from, b); }
  }
  if (s.kind === 'gatehouse') for (const k of [-1, 1]) out.push({ x0: Math.min(k * PASSAGE, k * (PASSAGE + 0.5)), x1: Math.max(k * PASSAGE, k * (PASSAGE + 0.5)), z0: -D, z1: D });
  if (s.kind === 'keep') { const x = screen(s), door = -D + THICK.keep! + 2.6; out.push({ x0: x, x1: x + 0.3, z0: -D, z1: door - 0.7 }, { x0: x, x1: x + 0.3, z0: door + 0.7, z1: D }); }
  // Nobody walks where a stair hangs lower than a head.
  for (const f of surfaces(s)) if (f.axis && Math.min(f.y0, f.y1) < 2) {
    const up = f.y1 > f.y0, lo = Math.min(f.y0, f.y1), hi = Math.max(f.y0, f.y1), a = (0.5 - lo) / (hi - lo), b = Math.min(1, (2.1 - lo) / (hi - lo)); if (lo > 0.4) continue;
    const [p, q] = up ? [a, b] : [1 - b, 1 - a]; out.push(f.axis === 'z' ? { x0: f.x0, x1: f.x1, z0: f.z0 + (f.z1 - f.z0) * p, z1: f.z0 + (f.z1 - f.z0) * q } : { z0: f.z0, z1: f.z1, x0: f.x0 + (f.x1 - f.x0) * p, x1: f.x0 + (f.x1 - f.x0) * q });
  }
  return out;
}
/** Half the width of the way through a gatehouse. */
export const PASSAGE = 1.6;

/** One floor or flight as it lies in the world. */
export interface Deck { id: string; s: Surface; x: number; y: number; z: number; cos: number; sin: number }
export const decksOf = (st: Part & Pick<StructureView, 'id' | 'pos' | 'yaw'>): Deck[] => surfaces(st).map((s) => ({ id: st.id, s, x: st.pos[0], y: st.pos[1], z: st.pos[2], cos: Math.cos(st.yaw), sin: Math.sin(st.yaw) }));
/** Height of a deck under a point, or undefined beside it. */
export function deckHeight(d: Deck, x: number, z: number, rim = 0): number | undefined {
  const dx = x - d.x, dz = z - d.z, lx = dx * d.cos - dz * d.sin, lz = dx * d.sin + dz * d.cos;
  return holds(d.s, lx, lz, rim) ? d.y + heightOn(d.s, lx, lz) : undefined;
}
export const toWorld = (d: Deck, lx: number, lz: number): [number, number] => [d.x + lx * d.cos + lz * d.sin, d.z - lx * d.sin + lz * d.cos];
/** The step a leg can take without climbing. */
export const RISE = 0.65;
