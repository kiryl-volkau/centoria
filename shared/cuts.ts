// The shape that tools leave in a piece of solid material: the block it was, and everything that was taken away from it.
// Nothing can be added, so the order of the cuts does not matter. The server reckons mass, collision and refusals from this, and the page draws from the same surfaces.
import type { Vec3 } from './units.ts';

/** Axis of the piece: 0 along its length, 1 its height, 2 its width. */
export type Way = 0 | 1 | 2;
/** All numbers are metres from the middle of the piece. Flat lists hold pairs of the two other axes, in the order of ACROSS. */
interface Flat<K> { k: K; a: Way; lo: number; hi: number; p?: number[]; c?: [number, number, number] }
interface Round<K> { k: K; a: Way; at: [number, number]; r: [number, number][]; /** This is how the tree grew, and there is bark on it. */ grown?: true }
export type Cut =
  /** Taken out inside an outline (mill) or outside of it (edge), between two depths along the axis. */
  | Flat<'mill'> | Flat<'edge'>
  /** Turned about an axis. turn leaves what lies inside the profile, bore takes it out. Beyond the ends of the profile nothing happens. */
  | Round<'turn'> | Round<'bore'>
  /** Grooves on one side. They are too shallow to change how the piece behaves, so they only cost material and are seen. */
  | { k: 'line'; a: Way; s: 1 | -1; z: number; w: number; d: number; l: number[][] };
export interface Worked { cuts: Cut[]; /** Cubic metres. */ v: number; /** The same shape has the same mark. */ h: string }

export const ACROSS: Record<Way, [Way, Way]> = { 0: [2, 1], 1: [0, 2], 2: [0, 1] };
export const CUT_LIMITS = { cuts: 48, corners: 160, points: 1200, hulls: 32 };
const FAR = 50, EPS = 1e-7;
type Plane = [number, number, number, number];
/** One flat convex face, counter-clockwise from outside. `of` is the cut that made it, -1 for the untouched block. */
export interface Facet { p: Vec3[]; n: Vec3; of: number }
interface Region { keep: boolean; hulls: Plane[][]; faces: Facet[]; lo: Vec3; hi: Vec3 }

const put = (a: Way, u: number, v: number, w: number): Vec3 => { const o: Vec3 = [0, 0, 0], [i, j] = ACROSS[a]; o[i] = u; o[j] = v; o[a] = w; return o; };
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Corners in the order that makes the face look along n. */
const face = (p: Vec3[], n: Vec3, of: number): Facet => { let x: Vec3 = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const c = cross(p[i]!, p[(i + 1) % p.length]!); x = [x[0] + c[0], x[1] + c[1], x[2] + c[2]]; } return { p: dot(x, n) < 0 ? [...p].reverse() : p, n, of }; };

// ---------------------------------------------------------------- outlines
export const sides = (r: number): number => (r < 0.02 ? 12 : r < 0.06 ? 20 : r < 0.2 ? 28 : 36);
/** A circle as corners. They lie a little outside of it, so that the area is that of the circle. */
export function ring(c: [number, number, number], n = sides(c[2])): number[] { const k = c[2] * Math.sqrt((2 * Math.PI) / (n * Math.sin((2 * Math.PI) / n))), out: number[] = []; for (let i = 0; i < n; i++) out.push(c[0] + Math.cos(((i + 0.5) / n) * 2 * Math.PI) * k, c[1] + Math.sin(((i + 0.5) / n) * 2 * Math.PI) * k); return out; }
export const area = (p: number[]): number => { let s = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; s += p[i]! * p[j + 1]! - p[j]! * p[i + 1]!; } return s / 2; };
const turnOf = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
/** Doubled corners and corners on a straight edge go, and the rest runs counter-clockwise. */
export function tidy(p: number[]): number[] {
  let q: [number, number][] = []; for (let i = 0; i + 1 < p.length; i += 2) if (!q.length || Math.hypot(p[i]! - q.at(-1)![0], p[i + 1]! - q.at(-1)![1]) > 1e-5) q.push([p[i]!, p[i + 1]!]); while (q.length > 1 && Math.hypot(q[0]![0] - q.at(-1)![0], q[0]![1] - q.at(-1)![1]) <= 1e-5) q.pop();
  for (let again = true; again && q.length > 3;) { again = false; const r = q.filter((b, i) => { const a = q[(i + q.length - 1) % q.length]!, c = q[(i + 1) % q.length]!, off = Math.abs(turnOf(...a, ...b, ...c)) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1); return off > 1e-6; }); if (r.length < q.length && r.length >= 3) { q = r; again = true; } }
  const o = q.flat(); if (area(o) < 0) { q.reverse(); return q.flat(); } return o;
}
/** Whether an outline crosses itself. */
export function crossed(p: number[]): boolean {
  const n = p.length / 2, at = (i: number): [number, number] => [p[(i % n) * 2]!, p[(i % n) * 2 + 1]!];
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = at(i), b = at(i + 1), c = at(j), d = at(j + 1); if (turnOf(...a, ...b, ...c) * turnOf(...a, ...b, ...d) < 0 && turnOf(...c, ...d, ...a) * turnOf(...c, ...d, ...b) < 0) return true; }
  return false;
}
const pieces_ = new WeakMap<number[], number[][]>();
/** Any plain outline as a few convex ones. */
export function convexes(p: number[]): number[][] { let l = pieces_.get(p); if (!l) pieces_.set(p, (l = parted(p))); return l; }
function parted(p: number[]): number[][] {
  const n = p.length / 2, X = (i: number): number => p[i * 2]!, Y = (i: number): number => p[i * 2 + 1]!, bend = (a: number, b: number, c: number): number => (X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a)), left = Array.from({ length: n }, (_, i) => i), tri: number[][] = [];
  // How well a corner can be cut off: -1 not at all, -2 only once others are gone.
  const worth = new Float64Array(n), look = (i: number, slack = -1e-12): void => {
    const m = left.length, a = left[(i + m - 1) % m]!, b = left[i]!, c = left[(i + 1) % m]!, s = bend(a, b, c); if (s <= 1e-12) { worth[b] = -1; return; }
    for (let k = 0; k < m; k++) { const q = left[k]!; if (q === a || q === b || q === c) continue; if (bend(a, b, q) >= slack && bend(b, c, q) >= slack && bend(c, a, q) >= slack) { worth[b] = -2; return; } }
    worth[b] = s / ((X(a) - X(c)) ** 2 + (Y(a) - Y(c)) ** 2 + 1e-9);
  };
  for (let i = 0; i < n; i++) look(i);
  while (left.length > 3) {
    let best = -1, wide = -1; const seek = (): void => { for (let i = 0; i < left.length; i++) if (worth[left[i]!]! > wide) { wide = worth[left[i]!]!; best = i; } }; seek();
    if (best < 0) { for (let i = 0; i < left.length; i++) if (worth[left[i]!] === -2) look(i); seek(); }
    // In an even outline corners often lie exactly on the line between two others. Those do not stand in the way.
    if (best < 0) { for (let i = 0; i < left.length; i++) if (worth[left[i]!] === -2) look(i, 1e-12); seek(); } if (best < 0) break;
    const m = left.length; tri.push([left[(best + m - 1) % m]!, left[best]!, left[(best + 1) % m]!]); left.splice(best, 1); look((best + left.length - 1) % left.length); look(best % left.length);
  }
  if (left.length === 3) tri.push([...left]);
  const convex = (q: number[]): boolean => q.every((b, i) => bend(q[(i + q.length - 1) % q.length]!, b, q[(i + 1) % q.length]!) >= -1e-10), of = new Map<number, number[]>(); for (const q of tri) q.forEach((v, i) => of.set(v * n + q[(i + 1) % q.length]!, q));
  // Neighbours grow together as long as the whole stays convex.
  const gone = new Set<number[]>(), todo = [...tri];
  for (const q of todo) for (let i = 0; !gone.has(q) && i < q.length; i++) {
    const a = q[i]!, b = q[(i + 1) % q.length]!, r = of.get(b * n + a); if (!r || r === q || gone.has(r)) continue;
    const j = r.indexOf(a), whole = [...q.slice(i + 1), ...q.slice(0, i + 1), ...r.slice(j + 1), ...r.slice(0, j)].filter((v, x, all) => all.indexOf(v) === x); if (!convex(whole)) continue;
    gone.add(q); gone.add(r); whole.forEach((v, k) => of.set(v * n + whole[(k + 1) % whole.length]!, whole)); todo.push(whole);
  }
  return todo.filter((q) => !gone.has(q)).map((q) => q.flatMap((i) => [X(i), Y(i)]));
}

// ---------------------------------------------------------------- regions
const cornersOf = (c: Flat<'mill'> | Flat<'edge'>): number[] => (c.c ? ring(c.c) : c.p!);
const prism = (a: Way, p: number[], lo: number, hi: number, grow: number): Plane[] => {
  const out: Plane[] = [], n = p.length / 2; for (let i = 0; i < n; i++) { const x = p[i * 2]!, y = p[i * 2 + 1]!, j = ((i + 1) % n) * 2, ex = p[j]! - x, ey = p[j + 1]! - y, l = Math.hypot(ex, ey) || 1, q = put(a, ey / l, -ex / l, 0); out.push([...q, (ey * x - ex * y) / l + grow]); }
  out.push([...put(a, 0, 0, 1), hi + grow], [...put(a, 0, 0, -1), -lo + grow]); return out;
};
function regionOf(c: Cut, i: number, size: Vec3): Region | undefined {
  // Faces of two cuts that would lie in one plane are kept a hair apart, or both would vanish or both would stay.
  const grow = 1e-5 + i * 2e-6, faces: Facet[] = [], hulls: Plane[][] = [];
  if (c.k === 'line') return undefined;
  if (c.k === 'mill' || c.k === 'edge') {
    const p = cornersOf(c), n = p.length / 2, keep = c.k === 'edge', parts = convexes(p), us = p.filter((_, k) => k % 2 === 0), vs = p.filter((_, k) => k % 2 === 1);
    for (const q of parts) hulls.push(prism(c.a, q, c.lo, c.hi, grow));
    for (let k = 0; k < n; k++) { const x = p[k * 2]!, y = p[k * 2 + 1]!, j = ((k + 1) % n) * 2, X = p[j]!, Y = p[j + 1]!, l = Math.hypot(X - x, Y - y) || 1, ou = (Y - y) / l, ov = -(X - x) / l, o = grow, s = keep ? 1 : -1; faces.push(face([put(c.a, x + ou * o, y + ov * o, c.lo - grow), put(c.a, X + ou * o, Y + ov * o, c.lo - grow), put(c.a, X + ou * o, Y + ov * o, c.hi + grow), put(c.a, x + ou * o, y + ov * o, c.hi + grow)], put(c.a, ou * s, ov * s, 0), i)); }
    if (!keep) for (const q of parts) for (const [w, s] of [[c.lo - grow, 1], [c.hi + grow, -1]] as const) if (Math.abs(w) < size[c.a] / 2) faces.push(face(Array.from({ length: q.length / 2 }, (_, k) => put(c.a, q[k * 2]!, q[k * 2 + 1]!, w)), put(c.a, 0, 0, s), i));
    if (keep) return { keep, hulls, faces, lo: [-FAR, -FAR, -FAR], hi: [FAR, FAR, FAR] };
    return { keep, hulls, faces, lo: put(c.a, Math.min(...us) - grow, Math.min(...vs) - grow, c.lo - grow), hi: put(c.a, Math.max(...us) + grow, Math.max(...vs) + grow, c.hi + grow) };
  }
  const keep = c.k === 'turn', most = Math.max(...c.r.map((x) => x[1])), n = sides(most), k = Math.sqrt((2 * Math.PI) / (n * Math.sin((2 * Math.PI) / n))), first = c.r[0]![0], last = c.r.at(-1)![0], side = keep ? 1 : -1, inner = [first > -size[c.a] / 2 + 1e-6, last < size[c.a] / 2 - 1e-6];
  const spot = (x: number, r: number, j: number): Vec3 => { const t = ((j + 0.5) / n) * 2 * Math.PI, q = r * k + (r > 0 ? grow : 0); return put(c.a, c.at[0] + Math.cos(t) * q, c.at[1] + Math.sin(t) * q, x); };
  for (let s = 0; s + 1 < c.r.length; s++) {
    const [x0, r0] = c.r[s]!, [x1, r1] = c.r[s + 1]!; if (x1 - x0 < 1e-6) { if (Math.abs(r0 - r1) < 1e-6) continue; for (let j = 0; j < n; j++) { const q = [spot(x0, r0, j), spot(x0, r0, j + 1), spot(x0, r1, j + 1), spot(x0, r1, j)].filter((_, m) => (m < 2 ? r0 : r1) > 0 || m === 0 || m === 2); faces.push(face(q, put(c.a, 0, 0, (r0 > r1 ? 1 : -1) * side), i)); } continue; }
    const hull: Plane[] = [[...put(c.a, 0, 0, 1), x1 + (keep ? (x1 === last && !inner[1] ? 1e-3 : 0) : grow)], [...put(c.a, 0, 0, -1), -x0 + (keep ? (x0 === first && !inner[0] ? 1e-3 : 0) : grow)]], tilt = ((r0 - r1) / (x1 - x0)) * k * Math.cos(Math.PI / n), f = Math.hypot(1, tilt);
    for (let j = 0; j < n; j++) {
      const t = ((j + 1) / n) * 2 * Math.PI, nn = put(c.a, Math.cos(t) / f, Math.sin(t) / f, tilt / f), at = r0 > r1 ? spot(x0, r0, j) : spot(x1, r1, j);
      hull.push([...nn, dot(nn, at)]);
      const q = [spot(x0, r0, j), spot(x0, r0, j + 1), spot(x1, r1, j + 1), spot(x1, r1, j)].filter((_, m) => (m < 2 ? r0 : r1) > 0 || m === 0 || m === 2); faces.push(face(q, [nn[0] * side, nn[1] * side, nn[2] * side], i));
    }
    if (r0 > 0 || r1 > 0) hulls.push(hull);
  }
  const reach = most * k * 1.01 + grow;
  for (const [x, r, s] of [[first, c.r[0]![1], 1], [last, c.r.at(-1)![1], -1]] as const) {
    if (!inner[s > 0 ? 0 : 1]) continue;
    // Where the turned stretch ends inside the piece, a shoulder is left. A hollow has a floor there.
    if (keep) { const big: Vec3[] = [put(c.a, -FAR, -FAR, x), put(c.a, FAR, -FAR, x), put(c.a, FAR, FAR, x), put(c.a, -FAR, FAR, x)], disc: Plane[] = Array.from({ length: n }, (_, j) => { const t = ((j + 1) / n) * 2 * Math.PI, nn = put(c.a, Math.cos(t), Math.sin(t), 0); return [...nn, dot(nn, spot(x, r, j))] as Plane; }); for (const q of r > 0 ? outside([big], disc) : [big]) faces.push(face(q, put(c.a, 0, 0, s), i)); }
    else if (r > 0) faces.push(face(Array.from({ length: n }, (_, j) => spot(x - s * grow, r, j)), put(c.a, 0, 0, s), i));
  }
  if (keep) { if (inner[0]) hulls.push([[...put(c.a, 0, 0, 1), first]]); if (inner[1]) hulls.push([[...put(c.a, 0, 0, -1), -last]]); return { keep, hulls, faces, lo: [-FAR, -FAR, -FAR], hi: [FAR, FAR, FAR] }; }
  return { keep, hulls, faces, lo: put(c.a, c.at[0] - reach, c.at[1] - reach, first - grow), hi: put(c.a, c.at[0] + reach, c.at[1] + reach, last + grow) };
}

// ---------------------------------------------------------------- cutting faces
/** The two sides of a flat convex face at a plane: what lies behind it and what lies before it. */
function split(p: Vec3[], [a, b, c, d]: Plane): [Vec3[] | undefined, Vec3[] | undefined] {
  let more = false, less = false; const s = p.map((q) => { const x = a * q[0] + b * q[1] + c * q[2] - d; if (x > EPS) more = true; else if (x < -EPS) less = true; return x; });
  if (!more) return [p, undefined]; if (!less) return [undefined, p];
  const back: Vec3[] = [], front: Vec3[] = [];
  for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, x = s[i]!, y = s[j]!, P = p[i]!; if (x <= EPS) back.push(P); if (x >= -EPS) front.push(P); if (x > EPS && y < -EPS || x < -EPS && y > EPS) { const t = x / (x - y), Q = p[j]!, m: Vec3 = [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t]; back.push(m); front.push(m); } }
  return [back.length > 2 ? back : undefined, front.length > 2 ? front : undefined];
}
const beyond = (p: Vec3[], [a, b, c, d]: Plane): boolean => { for (const q of p) if (a * q[0] + b * q[1] + c * q[2] - d < -EPS) return false; return true; };
function inside(p: Vec3[], h: Plane[]): Vec3[] | undefined { let q: Vec3[] | undefined = p; for (const x of h) { q = split(q, x)[0]; if (!q) return undefined; } return q; }
function outside(all: Vec3[][], h: Plane[]): Vec3[][] {
  const out: Vec3[][] = [];
  for (const p of all) { if (h.some((x) => beyond(p, x))) { out.push(p); continue; } let rest: Vec3[] | undefined = p; const bits: Vec3[][] = []; for (const x of h) { const [b, f] = split(rest, x); if (f) bits.push(f); rest = b; if (!rest) break; } if (rest) out.push(...bits); else out.push(p); }
  return out;
}
const blockOf = (e: Vec3): Plane[] => [[1, 0, 0, e[0] / 2], [-1, 0, 0, e[0] / 2], [0, 1, 0, e[1] / 2], [0, -1, 0, e[1] / 2], [0, 0, 1, e[2] / 2], [0, 0, -1, e[2] / 2]];
/** Every surface of the piece that is left. */
export function facets(size: Vec3, cuts: Cut[]): Facet[] {
  const regions = cuts.map((c, i) => regionOf(c, i, size)), block = blockOf(size), out: Facet[] = [], h: Vec3 = [size[0] / 2, size[1] / 2, size[2] / 2];
  const all: Facet[] = ([[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as [Way, number][]).map(([a, s]) => { const [i, j] = ACROSS[a], u = h[i], v = h[j]; return face([put(a, -u, -v, s * h[a]), put(a, u, -v, s * h[a]), put(a, u, v, s * h[a]), put(a, -u, v, s * h[a])], put(a, 0, 0, s), -1); });
  regions.forEach((r) => { if (r) for (const f of r.faces) { const q = inside(f.p, block); if (q) all.push({ ...f, p: q }); } });
  for (const f of all) {
    let bits = [f.p];
    for (let i = 0; i < regions.length && bits.length; i++) {
      const r = regions[i]; if (!r || i === f.of) continue;
      if (r.keep) { bits = bits.flatMap((b) => r.hulls.flatMap((x) => { const q = inside(b, x); return q ? [q] : []; })); continue; }
      bits = bits.flatMap((b) => { for (const k of [0, 1, 2] as const) { let lo = Infinity, hi = -Infinity; for (const q of b) { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); } if (hi <= r.lo[k] || lo >= r.hi[k]) return [b]; } let left = [b]; for (const x of r.hulls) { left = outside(left, x); if (!left.length) break; } return left; });
    }
    for (const p of bits) out.push({ p, n: f.n, of: f.of });
  }
  return out;
}
export function volumeOf(all: Facet[]): number { let s = 0; for (const f of all) for (let i = 1; i + 1 < f.p.length; i++) s += dot(f.p[0]!, cross(f.p[i]!, f.p[i + 1]!)); return s / 6; }

// ---------------------------------------------------------------- a coarse look inside
/** The piece in small cells, to see whether it still hangs together. */
export class Grid {
  n: Vec3; full: Uint8Array; size: Vec3;
  constructor(size: Vec3) {
    const long = Math.max(...size); let k = long / 128; for (;; k *= 1.15) { this.n = size.map((x) => Math.max(6, Math.ceil(x / k))) as Vec3; if (this.n[0] * this.n[1] * this.n[2] <= 220_000) break; }
    this.size = size; this.full = new Uint8Array(this.n[0] * this.n[1] * this.n[2]).fill(1);
  }
  private at(k: Way, i: number): number { return ((i + 0.5) / this.n[k] - 0.5) * this.size[k]; }
  /** Volume that a cut takes out here, in cubic metres. */
  take(c: Cut): number {
    if (c.k === 'line') return 0; const { n, full } = this, [i, j] = ACROSS[c.a], step: Vec3 = [1, n[0], n[0] * n[1]], nu = n[i], nv = n[j], nw = n[c.a]; let gone = 0;
    const p = c.k === 'mill' || c.k === 'edge' ? c.c ? undefined : c.p! : undefined;
    for (let v = 0; v < nv; v++) {
      const y = this.at(j, v), hits: number[] = []; if (p) for (let k = 0; k < p.length; k += 2) { const m = (k + 2) % p.length, y0 = p[k + 1]!, y1 = p[m + 1]!; if (y0 > y !== y1 > y) hits.push(p[k]! + ((y - y0) / (y1 - y0)) * (p[m]! - p[k]!)); } hits.sort((a, b) => a - b);
      for (let u = 0; u < nu; u++) {
        const x = this.at(i, u), base = u * step[i] + v * step[j]; let d2 = 0;
        if (c.k === 'mill' || c.k === 'edge') { let within: boolean; if (c.c) within = (x - c.c[0]) ** 2 + (y - c.c[1]) ** 2 < c.c[2] ** 2; else { let k = 0; while (k < hits.length && hits[k]! < x) k++; within = k % 2 === 1; } if (within !== (c.k === 'mill')) continue; } else d2 = Math.hypot(x - c.at[0], y - c.at[1]);
        for (let w = 0; w < nw; w++) {
          const cell = base + w * step[c.a]; if (!full[cell]) continue; const z = this.at(c.a, w);
          if (c.k === 'mill' || c.k === 'edge') { if (z > c.lo && z < c.hi) { full[cell] = 0; gone++; } continue; }
          const r = radiusAt(c.r, z); if (r === undefined) continue; if (c.k === 'turn' ? d2 > r : d2 < r) { full[cell] = 0; gone++; }
        }
      }
    }
    return (gone * this.size[0] * this.size[1] * this.size[2]) / full.length;
  }
  get left(): number { let s = 0; for (const x of this.full) s += x; return (s * this.size[0] * this.size[1] * this.size[2]) / this.full.length; }
  /** Cells of every piece it has fallen into, the largest first. */
  pieces(): number[] {
    const [a, b, c] = this.n, seen = Uint8Array.from(this.full, (x) => 1 - x), out: number[] = [], todo = new Int32Array(this.full.length);
    for (let s = 0; s < seen.length; s++) {
      if (seen[s]) continue; let head = 0, tail = 0; todo[tail++] = s; seen[s] = 1;
      while (head < tail) { const q = todo[head++]!, x = q % a, y = Math.floor(q / a) % b, z = Math.floor(q / (a * b)); for (let k = z ? -1 : 0; k <= (z < c - 1 ? 1 : 0); k++) for (let j = y ? -1 : 0; j <= (y < b - 1 ? 1 : 0); j++) for (let i = x ? -1 : 0; i <= (x < a - 1 ? 1 : 0); i++) { const o = q + i + a * (j + b * k); if (!seen[o]) { seen[o] = 1; todo[tail++] = o; } } }
      out.push(tail);
    }
    return out.sort((x, y) => y - x);
  }
  /** Whether there is material just below a point of one side. */
  under(a: Way, s: 1 | -1, u: number, v: number, w: number): boolean { const q = put(a, u, v, w - s * (this.size[a] / this.n[a]) * 0.6), c = [0, 1, 2].map((k) => Math.floor((q[k]! / this.size[k]! + 0.5) * this.n[k]!)); return c.every((x, k) => x >= 0 && x < this.n[k]!) && !!this.full[c[0]! + this.n[0] * (c[1]! + this.n[1] * c[2]!)]; }
}
export function radiusAt(r: [number, number][], x: number): number | undefined { if (x < r[0]![0] || x > r.at(-1)![0]) return undefined; for (let i = 0; i + 1 < r.length; i++) { const [a, p] = r[i]!, [b, q] = r[i + 1]!; if (x <= b && b > a) return p + ((q - p) * (x - a)) / (b - a); } return r.at(-1)![1]; }

// ---------------------------------------------------------------- the piece that is left
const fine = (x: number): number => Math.round(x * 1e5) / 1e5;
/** The same cut seen from another middle. */
export function moved(c: Cut, by: Vec3): Cut {
  const [i, j] = ACROSS[c.a], du = by[i], dv = by[j], dw = by[c.a], flat = (p: number[]): number[] => p.map((x, k) => fine(x - (k % 2 ? dv : du)));
  if (c.k === 'line') return { ...c, z: fine(c.z - dw), l: c.l.map(flat) };
  if (c.k === 'turn' || c.k === 'bore') return { ...c, at: [fine(c.at[0] - du), fine(c.at[1] - dv)], r: c.r.map(([x, r]) => [fine(x - dw), fine(r)]) };
  return { ...c, lo: fine(c.lo - dw), hi: fine(c.hi - dw), ...(c.p ? { p: flat(c.p) } : {}), ...(c.c ? { c: [fine(c.c[0] - du), fine(c.c[1] - dv), fine(c.c[2])] as [number, number, number] } : {}) };
}
export const lineLength = (l: number[][]): number => l.reduce((n, p) => { for (let i = 2; i < p.length; i += 2) n += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return n; }, 0);
const mark = (s: string): string => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** A little air stays between the block and the outermost cut. Two faces in the same place would be counted twice. */
const AIR = 1e-4;
/** The block is drawn in to what is left of it. at is where the new middle lies, seen from the old one. */
export function settled(size: Vec3, cuts: Cut[]): { size: Vec3; at: Vec3; worked: Worked } | undefined {
  const f = facets(size, cuts); if (!f.length) return undefined; const lo: Vec3 = [FAR, FAR, FAR], hi: Vec3 = [-FAR, -FAR, -FAR]; for (const x of f) for (const q of x.p) for (const k of [0, 1, 2] as const) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); }
  const v = volumeOf(f) - cuts.reduce((n, c) => n + (c.k === 'line' ? lineLength(c.l) * c.w * c.d : 0), 0), at = lo.map((x, k) => (x + hi[k]!) / 2) as Vec3, next = lo.map((x, k) => { const w = hi[k]! - x; return size[k]! - w < 3e-4 ? size[k]! : fine(w + AIR); }) as Vec3; for (const k of [0, 1, 2] as const) if (next[k] === size[k]) at[k] = 0;
  const kept = cuts.map((c) => moved(c, at)).filter((c) => { if (c.k !== 'mill' && c.k !== 'bore') return true; const r = regionOf(c, 0, next)!; return ([0, 1, 2] as const).every((k) => r.lo[k] < next[k] / 2 - 1e-5 && r.hi[k] > -next[k] / 2 + 1e-5); });
  return { size: next, at, worked: { cuts: kept, v, h: mark(JSON.stringify([next, kept])) } };
}

// ---------------------------------------------------------------- collision
/** Fewer corners where nobody would feel the difference. */
function coarse(p: number[], by: number): number[] {
  const q: [number, number][] = []; for (let i = 0; i < p.length; i += 2) q.push([p[i]!, p[i + 1]!]); if (q.length < 9) return p;
  let far = 0, best = -1; q.forEach((c, i) => { const d = Math.hypot(c[0] - q[0]![0], c[1] - q[0]![1]); if (d > best) { best = d; far = i; } });
  const thin = (a: number, b: number): [number, number][] => { let w = 0, k = -1; const A = q[a % q.length]!, B = q[b % q.length]!, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.abs(turnOf(...A, ...B, ...q[i % q.length]!)) / l; if (d > w) { w = d; k = i; } } return w > by && k > 0 ? [...thin(a, k), ...thin(k, b)] : [A]; };
  const out = [...thin(0, far), ...thin(far, q.length)].flat(); return out.length >= 6 && !crossed(out) ? tidy(out) : p;
}
type Solid = Vec3[][];
function halve(s: Solid, pl: Plane, front: boolean): Solid | undefined {
  const q: Plane = front ? [-pl[0], -pl[1], -pl[2], -pl[3]] : pl, out: Solid = [], rim: Vec3[] = []; let cut = false;
  for (const f of s) { const [b, o] = split(f, q); if (o) cut = true; if (b) { out.push(b); for (const x of b) if (Math.abs(x[0] * q[0] + x[1] * q[1] + x[2] * q[2] - q[3]) < 1e-6) rim.push(x); } }
  if (!cut) return s; if (out.length < 3) return undefined; const c = rim.reduce((a, x) => [a[0] + x[0] / rim.length, a[1] + x[1] / rim.length, a[2] + x[2] / rim.length] as Vec3, [0, 0, 0] as Vec3), n: Vec3 = [q[0], q[1], q[2]], u = Math.abs(n[0]) < 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]), v = cross(n, u);
  const lid = rim.filter((x, i) => !rim.slice(0, i).some((y) => Math.hypot(...minus(x, y)) < 1e-6)).map((x) => ({ x, t: Math.atan2(dot(minus(x, c), v), dot(minus(x, c), u)) })).sort((a, b) => a.t - b.t).map((x) => x.x); if (lid.length > 2) out.push(lid); return out.length > 3 ? out : undefined;
}
const bulk = (s: Solid): number => { const o = s[0]![0]!; let n = 0; for (const f of s) for (let i = 1; i + 1 < f.length; i++) n += Math.abs(dot(minus(f[0]!, o), cross(minus(f[i]!, o), minus(f[i + 1]!, o)))); return n / 6; };
/** The piece as a few convex lumps for the collision of moving bodies. Holes that go through stay open for what is put into them. */
export function hulls(size: Vec3, cuts: Cut[]): Vec3[][] {
  const h: Vec3 = [size[0] / 2, size[1] / 2, size[2] / 2], loose = Math.max(...size) * 0.008, whole = size[0] * size[1] * size[2];
  let all: Solid[] = [([[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as [Way, number][]).map(([a, s]) => { const [i, j] = ACROSS[a], u = h[i], v = h[j]; return face([put(a, -u, -v, s * h[a]), put(a, u, -v, s * h[a]), put(a, u, v, s * h[a]), put(a, -u, v, s * h[a])], put(a, 0, 0, s), -1).p; })];
  const within = (s: Solid, x: Plane[]): Solid | undefined => { let q: Solid | undefined = s; for (const pl of x) { q = halve(q, pl, false); if (!q) return undefined; } return q; };
  for (const c of cuts) {
    if (c.k !== 'edge' && c.k !== 'turn') continue; let regions: Plane[][];
    if (c.k === 'edge') regions = convexes(c.c ? ring(c.c, 16) : coarse(c.p!, loose)).map((p) => prism(c.a, p, -FAR, FAR, 0)); else regions = regionOf({ ...c, r: few(c.r, loose) }, 0, size)!.hulls;
    const next = all.flatMap((s) => regions.flatMap((x) => { const q = within(s, x); return q && bulk(q) > 1e-9 ? [q] : []; })); if (next.length && next.length <= CUT_LIMITS.hulls) all = next;
  }
  const out = cuts.filter((c): c is Extract<Cut, { k: 'mill' | 'bore' }> => c.k === 'mill' || c.k === 'bore').map((c) => {
    if (c.k === 'bore') { const lo = c.r[0]![0], hi = c.r.at(-1)![0], mean = Math.sqrt(c.r.slice(1).reduce((n, x, i) => n + (x[0] - c.r[i]![0]) * ((x[1] + c.r[i]![1]) / 2) ** 2, 0) / (hi - lo || 1)); return { v: Math.PI * mean * mean * (hi - lo), through: lo <= -h[c.a] && hi >= h[c.a], hulls: [prism(c.a, ring([...c.at, mean], 6), lo, hi, 0)] }; }
    // The hole is made a little wider than round, so that whatever fits into it goes in.
    const p = c.c ? ring([c.c[0], c.c[1], c.c[2] / Math.cos(Math.PI / 8)], 8) : coarse(c.p!, loose), lo = Math.max(c.lo, -h[c.a]), hi = Math.min(c.hi, h[c.a]); return { v: Math.abs(area(p)) * Math.max(0, hi - lo), through: c.lo <= -h[c.a] && c.hi >= h[c.a], hulls: convexes(p).map((q) => prism(c.a, q, c.lo, c.hi, 0)) };
  }).filter((x) => x.through ? x.v > whole * 2e-5 : x.v > whole * 0.01).sort((a, b) => b.v * (b.through ? 4 : 1) - a.v * (a.through ? 4 : 1));
  for (const c of out) {
    let next = all; for (const x of c.hulls) next = next.flatMap((s) => { if (!within(s, x)) return [s]; const bits: Solid[] = []; let rest: Solid | undefined = s; for (const pl of x) { const f = halve(rest, pl, true); if (f && f !== rest && bulk(f) > 1e-9) bits.push(f); else if (f === rest) return [s]; rest = halve(rest, pl, false); if (!rest) break; } return bits; });
    if (next.length && next.length <= CUT_LIMITS.hulls) all = next;
  }
  return all.map((s) => { const p = s.flat(); return p.filter((x, i) => !p.slice(0, i).some((y) => Math.hypot(...minus(x, y)) < 1e-6)); }).filter((p) => p.length > 3);
}
const kept = new WeakMap<Worked, Vec3[][]>();
/** The same lumps, reckoned once for each shape. */
export const lumpsOf = (size: Vec3, k: Worked): Vec3[][] => { let l = kept.get(k); if (!l) kept.set(k, (l = hulls(size, k.cuts))); return l; };
export const remembered = (k: Worked, lumps: Vec3[][]): void => { kept.set(k, lumps); };
const few = (r: [number, number][], by: number): [number, number][] => { if (r.length < 3) return r; const go = (a: number, b: number): [number, number][] => { let w = 0, k = -1; for (let i = a + 1; i < b; i++) { const t = (r[i]![0] - r[a]![0]) / (r[b]![0] - r[a]![0] || 1), d = Math.abs(r[i]![1] - r[a]![1] - t * (r[b]![1] - r[a]![1])); if (d > w) { w = d; k = i; } } return w > by && k > 0 ? [...go(a, k), ...go(k, b)] : [r[a]!]; }; return [...go(0, r.length - 1), r.at(-1)!]; };
/** Lines about which a piece could turn on a pin: its round holes and the middle of what was turned. */
export interface Axle { a: Way; at: Vec3; r: number; hole: boolean; /** How thick a turned rod is from end to end. */ p?: [number, number][] }
/** How far a rod goes into a hole of this radius, beginning at one of its ends. A thicker part stops it. */
export function enters(x: Axle, half: number, side: 1 | -1, hole: number): number {
  if (!x.p) return x.r < hole ? half * 2 : 0; const p = side < 0 ? x.p : x.p.map(([z, r]): [number, number] => [-z, r]).reverse(); if (p[0]![0] > -half + 3e-4) return 0;
  for (let i = 0; i + 1 < p.length; i++) { const [a, r] = p[i]!, [b, q] = p[i + 1]!; if (b < -half) continue; if (r > hole && a >= -half) return Math.max(0, a + half); if (q > hole) return Math.max(0, (b > a && r < hole ? a + ((hole - r) / (q - r)) * (b - a) : a) + half); }
  return Math.min(half * 2, p.at(-1)![0] + half);
}
export function axles(size: Vec3, worked: Worked | undefined): Axle[] {
  return (worked?.cuts ?? []).flatMap((c): Axle[] => { const h = size[c.a] / 2; if (c.k === 'mill' && c.c && c.lo <= -h && c.hi >= h) return [{ a: c.a, at: put(c.a, c.c[0], c.c[1], 0), r: c.c[2], hole: true }]; if (c.k === 'bore' && c.r[0]![0] <= -h && c.r.at(-1)![0] >= h) return [{ a: c.a, at: put(c.a, ...c.at, 0), r: Math.min(...c.r.map((x) => x[1])), hole: true }]; if (c.k === 'turn') return [{ a: c.a, at: put(c.a, ...c.at, 0), r: Math.max(...c.r.map((x) => x[1])), hole: false, p: c.r }]; return []; });
}