import type { Bone } from '@babylonjs/core/Bones/bone.js';
import { Bone as Joint } from '@babylonjs/core/Bones/bone.js';
import { Skeleton } from '@babylonjs/core/Bones/skeleton.js';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js';
import type { Material } from '@babylonjs/core/Materials/material.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { clamp, lerp, smooth, type P3 } from '../gfx/geo.ts';
import { B, type Dims } from './body.ts';
import type { Extra } from './pieces.ts';

// One body becomes another. For as long as that lasts, the skin of both is laid over one and the same shape, which goes from the first to the second:
// the back bends, arms become forelegs or wings, a face grows into a muzzle. One of the two is always whole. The other lies closely over it and comes
// or goes in patches, so under every gap there is a body and never a hole. Whatever only one of them has, such as a tail, grows out of the other or draws into it.

export const PARTS = ['trunk', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR'] as const;
export type PartName = (typeof PARTS)[number];
const OVER = [-1, 0, 1, 0, 3, 0, 5, 0, 7, 0, 9], HEAD = 2, TAU = Math.PI * 2;
/** A place on the body at rest, and the bone that carries it. */
export interface Place { bone: number; at: P3 }
/** A stretch of the body from a to b. hint says where its back or front is. For a head b is the middle of it. r: how thick it is where nothing is drawn. */
export interface Seg { bones: readonly number[]; a: Place; b: Place; hint: P3; r?: number; /** It carries a skin that is stretched far out from it, as a wing does. */ sheet?: boolean }
/** What the bones of a body are. Bones that nothing is said of belong to the one they hang on. loose: what others do not have, tails for example. cloud: no body at all, but many. */
export interface Plan { segs: Partial<Record<PartName, Seg>>; up: readonly number[]; loose: readonly number[]; cloud?: boolean; /** Built like a person. */ person?: boolean }

/** The plan of everybody who has the bones of a person. */
export function personPlan(d: Dims, rest: readonly P3[], extras: readonly Extra[]): Plan {
  const p = (bone: number, at: P3 = rest[bone]!): Place => ({ bone, at }), front: P3 = [0, 0, -1], up: number[] = new Array<number>(rest.length).fill(B.head), segs: Plan['segs'] = {
    trunk: { bones: [B.hips, B.spine, B.chest, B.wrap], a: p(B.hips), b: p(B.neck), hint: [0, 0, 1] }, neck: { bones: [B.neck], a: p(B.neck), b: p(B.head), hint: [0, 0, 1], r: d.head * 0.25 }, head: { bones: [B.head], a: p(B.head), b: p(B.head, [0, d.H - d.head * 0.5, 0]), hint: front },
  };
  for (const [s, a, l, f] of [['L', B.armL, B.legL, B.fingL], ['R', B.armR, B.legR, B.fingR]] as const) {
    const tip = rest[f]!; segs[`arm${s}`] = { bones: [a], a: p(a), b: p(a + 1), hint: front }; segs[`fore${s}`] = { bones: [a + 1, a + 2, f], a: p(a + 1), b: p(a + 2, tip), hint: front };
    segs[`leg${s}`] = { bones: [l], a: p(l), b: p(l + 1), hint: front }; segs[`shin${s}`] = { bones: [l + 1, l + 2], a: p(l + 1), b: p(l + 2, [rest[l + 2]![0], 0, 0]), hint: front };
  }
  const base = rest.length - extras.length, loose: number[] = []; extras.forEach((x, i) => { up[base + i] = x.up; if (/^(?:wing|tail|arm2|fore2|halo|chain)/.test(x.name)) loose.push(base + i); }); up[B.hips] = -1;
  return { segs, up, loose, person: true };
}

// ---------------------------------------------------------------- small mathematics

/** Three axes and an origin, as in gfx/frame.ts. */
type F = Float64Array;
const unit = (x: number, y: number, z: number): P3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** The second axis goes from a to b, the third as near to the hint as it can. */
function along(o: F, a: P3, b: P3, hint: P3, was: F | null): void {
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz); if (l < 1e-4) { if (was) { o.set(was); o[9] = a[0]; o[10] = a[1]; o[11] = a[2]; return; } dy = -1; dx = dz = 0; } else { dx /= l; dy /= l; dz /= l; }
  const k = hint[0] * dx + hint[1] * dy + hint[2] * dz; let z = unit(hint[0] - dx * k, hint[1] - dy * k, hint[2] - dz * k); if (Math.abs(k) > 0.995 * Math.hypot(...hint)) { const h: P3 = Math.abs(dy) > 0.7 ? [0, 0, 1] : [0, 1, 0], q = h[0] * dx + h[1] * dy + h[2] * dz; z = unit(h[0] - dx * q, h[1] - dy * q, h[2] - dz * q); }
  o[0] = dy * z[2] - dz * z[1]; o[1] = dz * z[0] - dx * z[2]; o[2] = dx * z[1] - dy * z[0]; o[3] = dx; o[4] = dy; o[5] = dz; o[6] = z[0]; o[7] = z[1]; o[8] = z[2]; o[9] = a[0]; o[10] = a[1]; o[11] = a[2];
}
const into = (f: F, x: number, y: number, z: number): P3 => { const a = x - f[9]!, b = y - f[10]!, c = z - f[11]!; return [f[0]! * a + f[1]! * b + f[2]! * c, f[3]! * a + f[4]! * b + f[5]! * c, f[6]! * a + f[7]! * b + f[8]! * c]; };
const outOf = (f: F, p: P3): P3 => [f[0]! * p[0] + f[3]! * p[1] + f[6]! * p[2] + f[9]!, f[1]! * p[0] + f[4]! * p[1] + f[7]! * p[2] + f[10]!, f[2]! * p[0] + f[5]! * p[1] + f[8]! * p[2] + f[11]!];
type Q4 = [number, number, number, number];
function quat(f: F): Q4 {
  const [a, b, c, d, e, g, h, i, j] = f as unknown as number[], t = a! + e! + j!; let q: Q4;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(g! - i!) / s, (h! - c!) / s, (b! - d!) / s, s / 4]; }
  else if (a! > e! && a! > j!) { const s = Math.sqrt(1 + a! - e! - j!) * 2; q = [s / 4, (d! + b!) / s, (h! + c!) / s, (g! - i!) / s]; }
  else if (e! > j!) { const s = Math.sqrt(1 + e! - a! - j!) * 2; q = [(d! + b!) / s, s / 4, (i! + g!) / s, (h! - c!) / s]; }
  else { const s = Math.sqrt(1 + j! - a! - e!) * 2; q = [(h! + c!) / s, (i! + g!) / s, s / 4, (b! - d!) / s]; }
  const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
/** Turns o the shortest way from a to b. */
function between(o: F, a: F, b: F, t: number): void {
  const p = quat(a), q = quat(b); let c = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3], s = 1; if (c < 0) { c = -c; s = -1; }
  let u = 1 - t, v = t; if (c < 0.9995) { const w = Math.acos(c), n = Math.sin(w); u = Math.sin((1 - t) * w) / n; v = Math.sin(t * w) / n; } v *= s;
  let x = p[0] * u + q[0] * v, y = p[1] * u + q[1] * v, z = p[2] * u + q[2] * v, w = p[3] * u + q[3] * v; const l = Math.hypot(x, y, z, w) || 1; x /= l; y /= l; z /= l; w /= l;
  o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w); o[3] = 2 * (x * y - z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z + x * w); o[6] = 2 * (x * z + y * w); o[7] = 2 * (y * z - x * w); o[8] = 1 - 2 * (x * x + y * y);
}
/** Turns a frame about its own first axis. */
const nod = (f: F, a: number): void => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const y = f[3 + i]!, z = f[6 + i]!; f[3 + i] = y * c + z * s; f[6 + i] = z * c - y * s; } };
const roll = (f: F, a: number): void => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = f[i]!, z = f[6 + i]!; f[i] = x * c - z * s; f[6 + i] = z * c + x * s; } };

// ---------------------------------------------------------------- one of the two bodies

const NU = 14, NV = 16;
/** How far out a stretch of the body goes at every place along it and around it. */
interface Girth { r: Float32Array; y0: number; y1: number; full: boolean; /** From joint to joint. */ long: number }

/** What is needed of a body that turns or that something turns into. */
export interface Turned { mesh: Mesh; bones: readonly Bone[]; rest: readonly P3[]; plan: Plan; scale: number; skin: Material; own: Float32Array | null; /** Whether it has a dark outline. */ ink: boolean }

class Shape {
  n = 0; out = new Float32Array(0); nor = this.out; rest = this.out; private move: Float32Array | null = null;
  readonly of: Turned; mesh: Mesh; hull: Mesh; private bones: Skeleton;
  private bi: ArrayLike<number> = []; private bw: ArrayLike<number> = []; private n0: ArrayLike<number> = []; private idx: ArrayLike<number> = [];
  /** Which stretch a bone belongs to, or -1 and the bone where the loose piece begins. */ part = new Int8Array(0); root = new Int16Array(0); private rootAt = new Map<number, Place>();
  /** The frames of all stretches at rest and now. */ still: F[] = []; now: F[] = []; girth: Girth[] = []; private at = this.out; private lin = this.out;
  /** Where a vertex lies on the other body, for its two chief stretches. */ private qp = this.part; private q = this.out; private qw = this.out; private rootQ = new Map<number, P3>(); private under = new Map<number, number>();
  constructor(scene: Scene, of: Turned, outline: Material, name: string) {
    this.of = of; const make = (k: string): Mesh => { const x = new Mesh(k + ' ' + name, scene); x.hasVertexAlpha = false; x.numBoneInfluencers = 4; x.isPickable = false; x.setEnabled(false); return x; };
    this.mesh = make('turning'); this.mesh.material = of.skin; this.mesh.receiveShadows = true; this.hull = make('turning outline'); this.hull.material = outline; this.hull.parent = this.mesh;
    // Bones that never move: the same drawing program as for everybody, and nothing to wait for.
    this.bones = new Skeleton('turning ' + name, 'turning ' + name, scene); for (let i = 0; i < of.rest.length; i++) new Joint('b' + i, this.bones, null, Matrix.Identity()); this.mesh.skeleton = this.hull.skeleton = this.bones;
  }
  /** Measures the body and gives its skin to the graphics card, in small pieces with a stop after each. */
  *make(shared: readonly boolean[]): Generator<void> {
    const of = this.of, m = of.mesh, s = of.scale, get = (k: string): ArrayLike<number> => m.getVerticesData(k) ?? [], pos = get('position'); this.n = pos.length / 3; this.rest = Float32Array.from(pos); this.n0 = get('normal'); this.bi = get('matricesIndices'); this.bw = get('matricesWeights'); this.idx = m.getIndices() ?? [];
    this.out = new Float32Array(pos.length); this.nor = new Float32Array(pos.length); const nb = of.rest.length; this.at = new Float32Array(nb * 12); this.lin = new Float32Array(nb * 24);
    // Every bone finds the stretch it belongs to.
    const { segs, up, loose } = of.plan, own = new Int8Array(nb).fill(-2); PARTS.forEach((k, i) => { for (const b of segs[k]?.bones ?? []) own[b] = i; }); this.part = new Int8Array(nb).fill(0); this.root = new Int16Array(nb).fill(-1);
    for (let b = 0; b < nb; b++) { let i = b, first = -1; for (let g = 0; i >= 0 && g < 40; g++, i = up[i] ?? -1) { if (loose.includes(i)) { first = i; continue; } if (own[i]! >= 0) { if (first < 0 && !shared[own[i]!]) { let k = own[i]!; while (OVER[k]! > 0 && !shared[OVER[k]!]) k = OVER[k]!; const seg = segs[PARTS[k]!]!; first = seg.bones[0] ?? seg.a.bone; } break; } } if (first >= 0) { this.part[b] = -1; this.root[b] = first; } else this.part[b] = i >= 0 ? own[i]! : 0; }
    for (const r of new Set(this.root)) if (r >= 0) { this.rootAt.set(r, { bone: r, at: of.rest[r]! }); let i = up[r] ?? -1; while (i >= 0 && !(own[i]! >= 0 && shared[own[i]!] && !loose.includes(i))) i = up[i] ?? -1; this.under.set(r, i >= 0 ? own[i]! : 0); }
    for (const k of ['legL', 'legR'] as const) { const b = segs[k]?.bones[0]; if (b !== undefined && !shared[PARTS.indexOf(k)]) this.legs.push(b); }
    for (let k = 0; k < PARTS.length; k++) { this.still.push(new Float64Array(12)); this.now.push(new Float64Array(12)); } this.stand(this.still, null, s); yield; yield* this.girths();
    this.qp = new Int8Array(this.n * 2).fill(-1); this.q = new Float32Array(this.n * 6); this.qw = new Float32Array(this.n * 2);
    for (const [k, d, size] of [['position', this.out, 3], ['normal', this.nor, 3], ['color', get('color'), 4], ['matricesIndices', this.bi, 4], ['matricesWeights', this.bw, 4]] as const) { this.mesh.setVerticesData(k, k === 'position' || k === 'normal' ? this.out === d ? this.out : this.nor : Float32Array.from(d), size === 3, size); yield; }
    this.mesh.setIndices(Array.from(this.idx)); yield;
    if (of.own) { this.move = new Float32Array(this.n * 4); for (const k of ['cxPat', 'cxTwo']) { this.mesh.setVerticesData(k, Float32Array.from(get(k)), false, 4); yield; } for (let i = 0; i < this.n; i++) { let own1 = 0; for (let j = 0; j < 4; j++) if (this.part[this.bi[i * 4 + j]!]! < 0) own1 += this.bw[i * 4 + j]!; this.move[i * 4 + 3] = own1 > 0.5 ? 0 : 1; } this.mesh.setVerticesData('cxMove', this.move, true, 4); yield; }
    this.mesh.geometry!.applyToMesh(this.hull); yield;
  }
  private place(p: Place, lin: Float32Array | null, s: number): P3 { const [x, y, z] = p.at; if (!lin) return [x * s, y * s, z * s]; const o = p.bone * 12; return [lin[o]! * x + lin[o + 3]! * y + lin[o + 6]! * z + lin[o + 9]!, lin[o + 1]! * x + lin[o + 4]! * y + lin[o + 7]! * z + lin[o + 10]!, lin[o + 2]! * x + lin[o + 5]! * y + lin[o + 8]! * z + lin[o + 11]!]; }
  /** Where every stretch is, at rest or as the bones hold it now. */
  private stand(to: F[], lin: Float32Array | null, s: number): void {
    PARTS.forEach((k, i) => { const g = this.of.plan.segs[k], f = to[i]!; if (this.of.plan.cloud) { f.fill(0); f[0] = f[4] = f[8] = 1; } if (!g) return; const a = this.place(g.a, lin, s), turn = (h: P3): P3 => { if (!lin) return h; const o = (g.bones[0] ?? g.a.bone) * 12; return unit(lin[o]! * h[0] + lin[o + 3]! * h[1] + lin[o + 6]! * h[2], lin[o + 1]! * h[0] + lin[o + 4]! * h[1] + lin[o + 7]! * h[2], lin[o + 2]! * h[0] + lin[o + 5]! * h[1] + lin[o + 8]! * h[2]); };
      if (i === HEAD) { const y = turn([0, 1, 0]), z = turn([0, 0, 1]); along(f, a, [a[0] + y[0], a[1] + y[1], a[2] + y[2]], z, null); } else along(f, a, this.place(g.b, lin, s), turn(g.hint), OVER[i]! >= 0 ? to[OVER[i]!]! : null); });
  }
  /** Along, around and out: where a place lies in the measure of a stretch. */
  private cell(k: number, p: P3): [u: number, v: number, r: number] {
    if (k === HEAD) { const c = this.mid, x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], r = Math.hypot(x, y, z); return [Math.sqrt(Math.acos(clamp(-z / (r || 1), -1, 1)) / Math.PI), (Math.atan2(x, y) / TAU + 1) % 1, r]; }
    const g = this.girth[k]; return [g ? clamp((p[1] - g.y0) / (g.y1 - g.y0 || 1), 0, 1) : 0, (Math.atan2(p[0], p[2]) / TAU + 1) % 1, Math.hypot(p[0], p[2])];
  }
  /** The whole one of the two, that lies beneath. */ inner = false;
  private mid: P3 = [0, 0, 0]; private legs: number[] = [];
  private *girths(): Generator<void> {
    const s = this.of.scale, lead = new Int8Array(this.n), local: P3[] = new Array<P3>(this.n), h = this.of.plan.segs.head; if (h) this.mid = into(this.still[HEAD]!, h.b.at[0] * s, h.b.at[1] * s, h.b.at[2] * s);
    PARTS.forEach((name, i) => { const g = this.of.plan.segs[name], f = this.still[i]!, l = g ? Math.hypot(...into(f, g.b.at[0] * s, g.b.at[1] * s, g.b.at[2] * s)) : 0; this.girth.push({ r: new Float32Array(NU * NV), y0: 1e9, y1: -1e9, full: false, long: l }); });
    for (let i = 0; i < this.n; i++) { let best = 0, w = -1; for (let j = 0; j < 4; j++) if (this.bw[i * 4 + j]! > w) { w = this.bw[i * 4 + j]!; best = this.bi[i * 4 + j]!; } if (i % 400 === 399) yield; const k = this.part[best]!; lead[i] = k; if (k < 0) continue; const p = (local[i] = into(this.still[k]!, this.rest[i * 3]! * s, this.rest[i * 3 + 1]! * s, this.rest[i * 3 + 2]! * s)), g = this.girth[k]!; g.y0 = Math.min(g.y0, p[1]); g.y1 = Math.max(g.y1, p[1]); g.full = true; if (k === HEAD ? p[1] < -0.02 : k === 0 && p[1] > g.long * 1.02) this.hang.push(i); }
    // Hair that lies on the back does not make the back longer.
    const back = this.girth[0]!; back.y1 = Math.min(back.y1, back.long * 1.25);
    // Every triangle is sampled, since a long limb has corners only at its ends.
    for (let t = 0; t < this.idx.length; t += 3) { if (t % 300 === 297) yield; const a = this.idx[t]!, b = this.idx[t + 1]!, c = this.idx[t + 2]!, k = lead[a]!; if (k < 0 || lead[b] !== k || lead[c] !== k) continue; const A = local[a]!, U = local[b]!, V = local[c]!, g = this.girth[k]!, long = Math.max(Math.hypot(A[0] - U[0], A[1] - U[1], A[2] - U[2]), Math.hypot(A[0] - V[0], A[1] - V[1], A[2] - V[2]), Math.hypot(U[0] - V[0], U[1] - V[1], U[2] - V[2])), m = clamp(Math.ceil(long / 0.035), 1, 12);
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v, q = this.cell(k, [A[0] * w + U[0] * u + V[0] * v, A[1] * w + U[1] * u + V[1] * v, A[2] * w + U[2] * u + V[2] * v]), at = Math.min(NU - 1, Math.floor(q[0] * NU)) * NV + (Math.floor(q[1] * NV) % NV); if (q[2] > g.r[at]!) g.r[at] = q[2]; } }
    for (const [k, name] of PARTS.entries()) { yield; const g = this.girth[k]!, seg = this.of.plan.segs[name]; if (!seg) continue; if (!g.full) { const b = into(this.still[k]!, seg.b.at[0] * s, seg.b.at[1] * s, seg.b.at[2] * s); g.y0 = 0; g.y1 = Math.max(0.001, b[1]); g.r.fill((seg.r ?? 0) * s); continue; }
      for (let pass = 0; pass < 24; pass++) { const was = g.r.slice(); let gaps = 0; for (let u = 0; u < NU; u++) for (let v = 0; v < NV; v++) if (!was[u * NV + v]) { let sum = 0, n = 0; for (const [du, dv] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { const x = u + du; if (x < 0 || x >= NU) continue; const r = was[x * NV + ((v + dv + NV) % NV)]!; if (r) { sum += r; n++; } } if (n) g.r[u * NV + v] = sum / n; else gaps++; } if (!gaps) break; } }
  }
  /** How far out this body goes there. */
  private reach(k: number, u: number, v: number): number { const g = this.girth[k]!.r, a = clamp(u * NU - 0.5, 0, NU - 1), b = v * NV - 0.5 + NV, i = Math.floor(a), j = Math.floor(b), s = a - i, t = b - j, i1 = Math.min(NU - 1, i + 1), at = (x: number, y: number): number => g[x * NV + (y % NV)]!; return lerp(lerp(at(i, j), at(i, j + 1), t), lerp(at(i1, j), at(i1, j + 1), t), s); }
  /** How thick the limb itself is there, without the skin it carries. */
  private core(k: number, u: number): number { const g = this.girth[k]!.r, i = clamp(Math.floor(u * NU), 0, NU - 1); let m = 1e9; for (let v = 0; v < NV; v++) m = Math.min(m, g[i * NV + v]!); return m * 1.6; }
  private sheet(k: number): boolean { return !!this.of.plan.segs[PARTS[k]!]?.sheet; }
  /** Whether a place belongs to such a skin. */
  private far(k: number, p: P3): boolean { if (!this.sheet(k)) return false; const [u, , r] = this.cell(k, p); return r > this.core(k, u) || p[1] > this.girth[k]!.long * 1.05; }
  /** The same place on the other body, in the measure of the same stretch there. */
  private over(o: Shape | null, k: number, p: P3): P3 {
    if (!o) return k === HEAD ? [...this.mid] : [0, p[1], 0]; const [u, v, r] = this.cell(k, p), to = o.sheet(k) ? Math.min(o.reach(k, u, v), o.core(k, clamp((lerp(0, o.girth[k]!.long, u) - o.girth[k]!.y0) / (o.girth[k]!.y1 - o.girth[k]!.y0 || 1), 0, 1))) : this.far(k, p) ? Math.min(0.5 * o.reach(k, u, v), r) : o.reach(k, u, v), own = this.reach(k, u, v); let z = to / Math.max(1e-4, own, r / 1.15); if (Math.abs(to / Math.max(1e-4, own) - 1) < 0.10) z = 1;
    if (k === HEAD) return [o.mid[0] + (p[0] - this.mid[0]) * z, o.mid[1] + (p[1] - this.mid[1]) * z, o.mid[2] + (p[2] - this.mid[2]) * z];
    // From one person to another the clothes beneath do not swell to the coat above them.
    if (o.of.plan.person && this.of.plan.person) z = Math.min(1, z);
    if (this.inner && k > HEAD) z = Math.min(1.15, z);
    // Without legs to stand on, what hung about them is drawn up into the body, and smoke hides nothing behind its torn hem.
    if (!o.of.ink) z *= lerp(0.15, 1, smooth(0, 0.6, u));
    const g = this.girth[k]!, h = o.girth[k]!; if (k < HEAD && this.legs.length) z *= 0.45; if (k === 0 && this.legs.length) return [p[0] * z, p[1] < 0 ? h.y0 + p[1] * 0.1 : lerp(h.y0, h.y1, clamp(p[1] / g.y1, 0, 1)), p[2] * z]; if (o.sheet(k) !== this.sheet(k)) return [p[0] * z, o.sheet(k) ? lerp(0, h.long, clamp(p[1] / g.y1, 0, 1)) : clamp(p[1] / g.long, 0, 1) * h.y1 * 0.96, p[2] * z]; const same = Math.abs(g.y0 - h.y0) < 0.02 && Math.abs(g.y1 - h.y1) < 0.02; return [p[0] * z, same ? p[1] : lerp(h.y0, h.y1, u), p[2] * z];
  }
  /** Lays every vertex onto the other body. Without one it goes to the middle of its own limb. */
  *bind(o: Shape | null): Generator<void> {
    const s = this.of.scale; for (const [r, p] of this.rootAt) { const k = this.under.get(r)!, l = into(this.still[k]!, p.at[0] * s, p.at[1] * s, p.at[2] * s); this.rootQ.set(r, this.over(o, k, k === HEAD ? l : [l[0] * 0.85, l[1], l[2] * 0.85])); }
    for (let i = 0; i < this.n; i++) { if (i % 100 === 99) yield; const w = [0, 0, 0, 0], ks = [-1, -1, -1, -1]; let n = 0; for (let j = 0; j < 4; j++) { const x = this.bw[i * 4 + j]!; if (x <= 0) continue; const k = this.part[this.bi[i * 4 + j]!]!; if (k < 0) continue; let at = ks.indexOf(k); if (at < 0) { at = n++; ks[at] = k; } w[at] = w[at]! + x; }
      if (!n) continue; let a = 0; for (let j = 1; j < n; j++) if (w[j]! > w[a]!) a = j; let b = -1; for (let j = 0; j < n; j++) if (j !== a && (b < 0 || w[j]! > w[b]!)) b = j; const all = w[0]! + w[1]! + w[2]! + w[3]!, two = w[a]! + (b < 0 ? 0 : w[b]!);
      for (const [j, x] of [[0, a], [1, b]] as const) if (x >= 0) { const k = ks[x]!, q = [...this.over(o, k, into(this.still[k]!, this.rest[i * 3]! * s, this.rest[i * 3 + 1]! * s, this.rest[i * 3 + 2]! * s))]; if (o && k > HEAD) this.lap(k, i, q as [number, number, number]); if (o && j === 0 && this.move && this.far(k, into(this.still[k]!, this.rest[i * 3]! * s, this.rest[i * 3 + 1]! * s, this.rest[i * 3 + 2]! * s))) this.move[i * 4 + 3] = 0; this.qp[i * 2 + j] = k; this.qw[i * 2 + j] = (w[x]! / two) * all; this.q.set(q, i * 6 + j * 3); } }
  }
  /** The two halves of a limb go into each other at the joint, so that it stays closed however far it bends. */
  private lap(k: number, i: number, q: [number, number, number]): void { const s = this.of.scale, p = into(this.still[k]!, this.rest[i * 3]! * s, this.rest[i * 3 + 1]! * s, this.rest[i * 3 + 2]! * s), g = this.girth[k]!, long = g.y1 - g.y0, r = Math.hypot(q[0], q[2]); if (k % 2 && p[1] > g.y1 - long * 0.06) q[1] += r * 1.3; else if (k % 2 === 0 && p[1] < g.y0 + long * 0.06) q[1] -= r * 1.3; }
  /** Long hair hangs from the head past everything else. It is drawn up before the head is covered. */
  private hang: number[] = [];
  /** Reads where the bones are now. */
  read(scale: number): void {
    const l = this.lin; this.of.bones.forEach((b, i) => { const m = b.getLocalMatrix().m, r = this.of.rest[i]!, o = i * 12; for (let k = 0; k < 9; k++) l[o + k] = m[Math.floor(k / 3) * 4 + (k % 3)]! * scale; for (let k = 0; k < 3; k++) l[o + 9 + k] = m[12 + k]! * scale - l[o + k]! * r[0] - l[o + 3 + k]! * r[1] - l[o + 6 + k]! * r[2]; }); this.stand(this.now, l, 1);
  }
  /** is: the shared shape. e: how far each stretch is this body and no longer the other. loose: how far grown what only this one has. out: how far the skin stands off. */
  lay(is: readonly F[], e: readonly number[], grown: number, off: number, up = 0): void {
    // Legs that the other body has not stay upright and on the ground: the body comes down on them.
    const legs = this.legs, trunk = this.now[0]!; let stand = grown; if (legs.length) { const a = this.place(this.rootAt.get(legs[0]!)!, this.lin, 1), q = into(trunk, ...a), z = this.rootQ.get(legs[0]!)!, w = e[0]!, y = outOf(is[0]!, [lerp(z[0], q[0], w), lerp(z[1], q[1], w), lerp(z[2], q[2], w)])[1]; stand = Math.min(1, clamp(y / Math.max(0.05, a[1]), 0, 1) * smooth(0, 0.55, grown)); }
    const nb = this.of.rest.length, G = this.at, N = this.lin.subarray(nb * 12), l = this.lin;
    for (let b = 0; b < nb; b++) {
      const k0 = this.part[b]!, r = this.root[b]!, k = k0 >= 0 ? k0 : this.under.get(r)!, f = this.now[k]!, g = is[k]!, o = b * 12, leg = k0 < 0 && legs.includes(r), s = k0 >= 0 ? e[k]! : leg ? stand : grown; let tx = 0, ty = 0, tz = 0;
      if (k0 < 0) { const a = into(f, ...this.place(this.rootAt.get(r)!, l, 1)), q = this.rootQ.get(r)!, w = e[k]!; tx = lerp(q[0], a[0], w) - s * a[0]; ty = lerp(q[1], a[1], w) - s * a[1]; tz = lerp(q[2], a[2], w) - s * a[2]; }
      // T = g * (s * inverse(f) * bone + t)
      for (let c = 0; c < 4; c++) { const x = l[o + c * 3]! - (c === 3 ? f[9]! : 0), y = l[o + c * 3 + 1]! - (c === 3 ? f[10]! : 0), z = l[o + c * 3 + 2]! - (c === 3 ? f[11]! : 0), a = f[0]! * x + f[1]! * y + f[2]! * z, h = f[3]! * x + f[4]! * y + f[5]! * z, d = f[6]! * x + f[7]! * y + f[8]! * z, a1 = a * s + (c === 3 ? tx : 0), h1 = h * s + (c === 3 ? ty : 0), d1 = d * s + (c === 3 ? tz : 0);
        if (leg) { for (let j = 0; j < 3; j++) { G[o + c * 3 + j] = c < 3 ? l[o + c * 3 + j]! * s : 0; if (c < 3) N[o + c * 3 + j] = l[o + c * 3 + j]!; } continue; }
        for (let j = 0; j < 3; j++) { G[o + c * 3 + j] = g[j]! * a1 + g[3 + j]! * h1 + g[6 + j]! * d1 + (c === 3 ? (k0 >= 0 ? s * g[9 + j]! : g[9 + j]!) : 0); if (c < 3) N[o + c * 3 + j] = g[j]! * a + g[3 + j]! * h + g[6 + j]! * d; } }
      if (leg) { const a = this.place(this.rootAt.get(r)!, l, 1), q = into(f, ...a), z = this.rootQ.get(r)!, w = e[k]!, h = outOf(g, [lerp(z[0], q[0], w), lerp(z[1], q[1], w), lerp(z[2], q[2], w)]); for (let j = 0; j < 3; j++) G[o + 9 + j] = h[j]! + s * (l[o + 9 + j]! - a[j]!); }
    }
    // A face moves as a whole towards the middle of the head, or the eye would come before what is painted on it.
    const face = this.of.plan.segs.head ? outOf(is[HEAD]!, this.mid) : null;
    const { n, rest, out, nor, bi, bw, n0, qp, q, qw } = this;
    for (let i = 0; i < n; i++) {
      const x = rest[i * 3]!, y = rest[i * 3 + 1]!, z = rest[i * 3 + 2]!, a = n0[i * 3]!, b = n0[i * 3 + 1]!, c = n0[i * 3 + 2]!; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) { const w = bw[j]!; if (w <= 0) continue; const o = bi[j]! * 12; px += w * (G[o]! * x + G[o + 3]! * y + G[o + 6]! * z + G[o + 9]!); py += w * (G[o + 1]! * x + G[o + 4]! * y + G[o + 7]! * z + G[o + 10]!); pz += w * (G[o + 2]! * x + G[o + 5]! * y + G[o + 8]! * z + G[o + 11]!); nx += w * (N[o]! * a + N[o + 3]! * b + N[o + 6]! * c); ny += w * (N[o + 1]! * a + N[o + 4]! * b + N[o + 7]! * c); nz += w * (N[o + 2]! * a + N[o + 5]! * b + N[o + 8]! * c); }
      for (let j = 0; j < 2; j++) { const k = qp[i * 2 + j]!; if (k < 0) break; const w = qw[i * 2 + j]! * (1 - e[k]!); if (w <= 0) continue; const g = is[k]!, o = i * 6 + j * 3, u = q[o]!, v = q[o + 1]!, t = q[o + 2]!; px += w * (g[0]! * u + g[3]! * v + g[6]! * t + g[9]!); py += w * (g[1]! * u + g[4]! * v + g[7]! * t + g[10]!); pz += w * (g[2]! * u + g[5]! * v + g[8]! * t + g[11]!); }
      const m = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= m; ny *= m; nz *= m; let ox = nx, oy = ny, oz = nz; const fine = qp[i * 2]! < 0 ? 0.3 * grown : qp[i * 2]! > HEAD ? 0.4 : this.legs.length && qp[i * 2] !== HEAD ? (qw[i * 2]! < 0.95 ? 0 : 0.2) : 1; if (fine !== 1) { ox *= fine; oy *= fine; oz *= fine; } if (face && qp[i * 2] === HEAD) { ox = px - face[0]; oy = py - face[1]; oz = pz - face[2]; const d = 1 / (Math.hypot(ox, oy, oz) || 1); ox *= d; oy *= d; oz *= d; } out[i * 3] = px + ox * off; out[i * 3 + 1] = py + oy * off; out[i * 3 + 2] = pz + oz * off; nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz;
    }
    if (up > 0) { const h = is[HEAD]!; for (const i of this.hang) for (let k = 0; k < 3; k++) out[i * 3 + k] = lerp(out[i * 3 + k]!, h[9 + k]!, up); }
  }
  /** A cloud comes off the skin of the other body, one after the other, or settles on it. */
  drift(o: Shape, s: number): void {
    this.lay(this.now, new Array<number>(PARTS.length).fill(1), 1, 0); const nb = this.of.rest.length; for (let b = 0; b < nb; b++) { const at = this.place({ bone: b, at: this.of.rest[b]! }, this.lin, 1), i = Math.floor(((b * 0.618034) % 1) * o.n) * 3, late = ((b * 0.37) % 1) * 0.5, w = 1 - smooth(late, late + 0.5, s); for (let k = 0; k < 3; k++) this.at[b * 12 + k] = (o.out[i + k]! - at[k]!) * w; this.at[b * 12 + 3] = 1 - w * 0.75; this.at.set(at, b * 12 + 4); }
    for (let i = 0; i < this.n; i++) { const b = this.bi[i * 4]! * 12, z = this.at[b + 3]!; for (let k = 0; k < 3; k++) { const c = this.at[b + 4 + k]!; this.out[i * 3 + k] = c + (this.out[i * 3 + k]! - c) * z + this.at[b + k]!; } }
  }
  send(): void {
    this.mesh.updateVerticesData('position', this.out); this.mesh.updateVerticesData('normal', this.nor);
    // What is drawn on the skin stays where it is on the skin.
    const m = this.move; if (m) { for (let i = 0; i < this.n; i++) { m[i * 4] = this.rest[i * 3]! - this.out[i * 3]!; m[i * 4 + 1] = this.rest[i * 3 + 1]! - this.out[i * 3 + 1]!; m[i * 4 + 2] = this.rest[i * 3 + 2]! - this.out[i * 3 + 2]!; } this.mesh.updateVerticesData('cxMove', m); }
  }
  box(H: number): void { for (const m of [this.mesh, this.hull]) m.setBoundingInfo(new BoundingInfo(new Vector3(-H, -H * 0.6, -H), new Vector3(H, H * 1.9, H))); }
  dispose(): void { this.hull.dispose(); this.mesh.dispose(); this.bones.dispose(); }
}

// ---------------------------------------------------------------- the change

/** When the second skin begins to show, and when it covers everything. */
const FROM = 0.14, WHOLE = 0.66;
/** Milliseconds of a frame that go into making ready what is needed for a change. */
const PIECE = 2.5;
export class Turning {
  private a: Shape; private b: Shape; private is: F[] = PARTS.map(() => new Float64Array(12)); private shared: boolean[]; private how: string; private seed: number;
  /** Whether the new skin comes over the old one. Otherwise the old one goes from over the new one. */ private comes: boolean;
  constructor(scene: Scene, from: Turned, to: Turned, o: { how: string; seed: number; outline: Material; H: number }) {
    this.how = o.how; this.seed = o.seed; const cloud = from.plan.cloud || to.plan.cloud; this.shared = PARTS.map((k) => cloud ? true : !!from.plan.segs[k] && !!to.plan.segs[k]);
    this.a = new Shape(scene, from, o.outline, 'from'); this.b = new Shape(scene, to, o.outline, 'to'); this.comes = cloud ? !!to.plan.cloud : to.own !== null; this.a.inner = this.comes; this.b.inner = !this.comes;
    this.making = this.make(o.H);
  }
  private making: Generator<void> | null; private static worked = 0;
  private *make(H: number): Generator<void> {
    const { a, b } = this; yield* a.make(this.shared); yield* b.make(this.shared); if (!a.of.plan.cloud) yield* a.bind(b.of.plan.cloud ? null : b); if (!b.of.plan.cloud) yield* b.bind(a.of.plan.cloud ? null : a); a.box(H); b.box(H);
  }
  get meshes(): Mesh[] { return [this.a.mesh, this.b.mesh]; }
  /** Whether both can be drawn at once. Before that nothing is changed, so that nobody is gone for a moment. */
  get ready(): boolean {
    // Every time it is asked it makes the next piece. Only one of all that change does so in a frame.
    if (this.making) { const from = performance.now(); if (from - Turning.worked < 4) return false; while (performance.now() - from < PIECE) if (this.making.next().done) { this.making = null; break; } Turning.worked = performance.now(); return false; }
    return [this.a, this.b].every((s) => s.mesh.isReady(true) && s.hull.isReady(true));
  }
  /** t from 0 to 1. T in seconds, for the shudder. */
  update(t: number, T: number, scaleA: number, scaleB: number): void {
    if (this.making) { while (!this.making.next().done); this.making = null; }
    const { a, b, is } = this, cloud = !!(a.of.plan.cloud || b.of.plan.cloud); a.read(scaleA); b.read(scaleB);
    if (cloud) { const [body, many, s] = b.of.plan.cloud ? [a, b, t] as const : [b, a, 1 - t] as const, e = 1 - smooth(0.15, 0.72, s); body.lay(body.now, PARTS.map(() => e), e, 0); many.drift(body, smooth(0.02, 0.9, s)); body.send(); many.send(); this.see(body, e > 0.02, true); this.see(many, s > 0.02, false); return; }
    // The back goes first, then the limbs, and last the head.
    const e = PARTS.map((_, k) => (k === 0 ? smooth(0.05, 0.84, t) : k === HEAD ? smooth(0.14, 0.95, t) : k === 1 ? smooth(0.08, 0.90, t) : smooth(k < 7 ? 0.04 : 0.10, k < 7 ? 0.82 : 0.88, t))), swell = Math.sin(Math.PI * clamp(t / 0.8, 0, 1)) ** 2;
    PARTS.forEach((_, k) => { if (!this.shared[k]) return; const f = is[k]!, A = a.now[k]!, Z = b.now[k]!, w = e[k]!; between(f, A, Z, w); let up = OVER[k]!; while (up > 0 && !this.shared[up]) up = OVER[up]!;
      if (up < 0) { for (let i = 9; i < 12; i++) f[i] = lerp(A[i]!, Z[i]!, i === 10 && !this.shared[7] ? smooth(0.05, 0.58, b.of.plan.segs.legL ? t - 0.36 : t) : w); const h = this.shared[7] ? (this.how === 'mist' || this.how === 'light' ? 0.4 : 1) : 0.2; nod(f, (-0.24 * swell + Math.sin(T * 41 + this.seed) * 0.022 * swell) * h); roll(f, Math.sin(T * 33) * 0.018 * swell * h); }
      else { const p = into(a.now[up]!, A[9]!, A[10]!, A[11]!), q = into(b.now[up]!, Z[9]!, Z[10]!, Z[11]!), v = e[up]!, at = outOf(is[up]!, [lerp(p[0], q[0], v), lerp(p[1], q[1], v), lerp(p[2], q[2], v)]); f[9] = at[0]; f[10] = at[1]; f[11] = at[2]; if (k === HEAD) nod(f, 0.42 * swell + Math.sin(T * 47 + 2) * 0.02 * swell); } });
    this.ground(e); const c = smooth(FROM, WHOLE, t), gone = 1 - smooth(1 - WHOLE, 1 - FROM, t), bare = !this.shared[7];
    if (this.comes) { a.lay(is, e.map((x) => (1 - x) * (bare ? 1 - smooth(0.2, 0.95, c) : 1)), 1 - smooth(0.05, WHOLE, t), -0.003 - 0.022 * c - 0.04 * smooth(0.6, 1, c), smooth(0.12, 0.75, c)); b.lay(is, e, smooth(FROM, 0.96, t), 0.006 * (1 - smooth(0.6, 1, t))); this.skin(b, 1 - c, t); this.skin(a, 0, t); }
    else { a.lay(is, e.map((x) => 1 - x), 1 - smooth(0.04, 1 - FROM, t), 0.006 * smooth(0, 0.4, t)); b.lay(is, e.map((x) => x * (bare ? 1 - smooth(0.2, 0.95, gone) : 1)), smooth(1 - WHOLE, 0.96, t), -0.003 * (1 - smooth(0.85, 1, t)) - 0.022 * gone * smooth(0, 0.2, t) - 0.04 * smooth(0.6, 1, gone) * smooth(0, 0.15, t), smooth(0.12, 0.75, gone)); this.skin(a, 1 - gone, t); }
    const seeA = this.comes ? c < 1 : gone > 0, seeB = this.comes ? c > 0 : gone < 1; if (seeA) a.send(); if (seeB) b.send(); this.see(a, seeA, this.comes ? !bare || c < 0.25 : gone > 0.97); this.see(b, seeB, this.comes ? c > 0.97 : !bare || gone < 0.25);
  }
  /** Feet stay on the ground while the legs change under them. */
  private ground(e: readonly number[]): void {
    const { a, b, is } = this; let off = 0, n = 0; for (const k of [8, 10]) { if (!this.shared[k]) continue; const name = PARTS[k]!, at = (s: Shape): P3 => { const g = s.girth[k]!; return [0, g.full ? g.y1 : 0, 0]; }, p = at(a), q = at(b), w = e[k]!, y = (f: F, l: number): number => f[4]! * l + f[10]!; void name; off += lerp(y(a.now[k]!, p[1]), y(b.now[k]!, q[1]), w) - y(is[k]!, lerp(p[1], q[1], w)); n++; }
    if (n) for (const f of is) f[10] = f[10]! + off / n;
  }
  private skin(s: Shape, away: number, t: number): void { const o = s.of.own; if (!o) return; o[0] = away <= 0 ? 0 : Math.max(0.0001, away * 1.02); o[2] = this.how === 'shadow' ? 0.72 * Math.sin(Math.PI * clamp(t * 1.1, 0, 1)) : 0; }
  private see(s: Shape, on: boolean, ink: boolean): void { if (s.mesh.isEnabled(false) !== on) s.mesh.setEnabled(on); ink &&= s.of.ink; if (s.hull.isEnabled(false) !== ink) s.hull.setEnabled(ink); }
  put(x: number, y: number, z: number, yaw: number, fade: number): void { for (const m of this.meshes) { m.position.set(x, y, z); m.rotation.y = yaw; if (m.visibility !== fade) m.visibility = fade; } for (const s of [this.a, this.b]) s.hull.visibility = fade; }
  hide(): void { if (this.making) return; for (const s of [this.a, this.b]) this.see(s, false, false); }
  dispose(): void { this.a.dispose(); this.b.dispose(); }
}
