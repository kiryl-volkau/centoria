import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Look, PersonView } from '../../../shared/scene.ts';
import { shapeOf, type Shape } from '../../../shared/races.ts';
import { hairOf } from '../../../shared/looks.ts';
import { helm, wear, type Suit } from './armour.ts';
import { bySize, clamp, hex, hsl, lerp, mix, rng, shade, smooth, type P3, type RGB } from '../gfx/geo.ts';

/** One skeleton family for everybody. Index order is the matrix order in the skin. */
export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4,
  armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10,
  legL: 11, shinL: 12, footL: 13, legR: 14, shinR: 15, footR: 16,
  eyeL: 17, eyeR: 18, irisL: 19, irisR: 20, browL: 21, browR: 22, lips: 23, mouth: 24, tail: 25,
  /** The cloth around somebody small on an arm. Without a bearer it is not there. */
  wrap: 26,
  /** Four fingers in one, from the knuckles on. They close to a fist. */
  fingL: 27, fingR: 28,
} as const;
export const BONES = 29;
/** Small enough to lie along a forearm. */
export const cradled = (stage: PersonView['stage'], height: number): boolean => stage === 'infant' || height < 0.72;

export interface Dims {
  H: number; head: number; hip: number; thigh: number; shin: number; ankle: number; foot: number;
  hipW: number; shoulderY: number; shoulderW: number; upper: number; fore: number; hand: number; torso: number;
  build: number; eyeY: number; eyeX: number;
  /** 0 newborn to 1 adult proportions. */
  grown: number;
  /** What their people differ by. */
  kin: Shape;
}

export function dimsOf(look: Look, height: number): Dims {
  const H = Math.max(0.4, height);
  const g = smooth(0.28, 1, H / Math.max(1.2, look.height));
  const kin = shapeOf(look.blood), grow = (k: number): number => lerp(1 + (k - 1) * 0.35, k, g);
  const head = H * lerp(0.27, 0.176, g) * grow(kin.head);
  const hip = H * lerp(0.335, 0.487, g) * grow(kin.leg);
  const ankle = H * 0.048;
  const shoulderY = H - head - H * lerp(0.012, 0.034, g) * grow(kin.neck);
  return {
    H, head, hip, ankle, shoulderY, grown: g, kin, build: look.build + kin.build * lerp(0.3, 1, g),
    thigh: (hip - ankle) * 0.515, shin: (hip - ankle) * 0.485, foot: H * lerp(0.13, 0.142, g) * grow(kin.foot),
    hipW: H * lerp(0.05, 0.053, g) * grow(kin.hip), shoulderW: H * lerp(0.092, 0.095 + look.build * 0.026, g) * grow(kin.shoulder),
    upper: H * lerp(0.135, 0.163, g) * grow(kin.arm), fore: H * lerp(0.12, 0.142, g) * grow(kin.arm), hand: H * lerp(0.050, 0.053, g) * grow(kin.hand), torso: shoulderY - hip,
    eyeY: head * lerp(0.40, 0.455, g), eyeX: head * lerp(0.205, 0.19, g),
  };
}

/** The shoulder joint sits this far below the base of the neck, in body heights. */
export const ARM_DROP = 0.030;

/** Rest position of every bone, arms hanging, feet on the ground, facing -z. Left is -x. */
export function restOf(d: Dims): P3[] {
  const o: P3[] = new Array<P3>(BONES);
  const headY = d.H - d.head, face = -d.head * 0.4;
  o[B.hips] = [0, d.hip, 0];
  o[B.spine] = [0, d.hip + d.torso * 0.28, 0];
  o[B.chest] = [0, d.hip + d.torso * 0.58, 0];
  o[B.neck] = [0, d.shoulderY, 0];
  o[B.head] = [0, headY, 0];
  for (const [s, a, l] of [[-1, B.armL, B.legL], [1, B.armR, B.legR]] as const) {
    const x = s * d.shoulderW, y = d.shoulderY - d.H * ARM_DROP;
    o[a] = [x, y, 0];
    o[a + 1] = [x, y - d.upper, 0];
    o[a + 2] = [x, y - d.upper - d.fore, 0];
    o[s < 0 ? B.fingL : B.fingR] = [x, y - d.upper - d.fore - d.hand * 0.92, -d.hand * 0.06];
    o[l] = [s * d.hipW, d.hip, 0];
    o[l + 1] = [s * d.hipW, d.ankle + d.shin, 0];
    o[l + 2] = [s * d.hipW, d.ankle, 0];
    const e = s < 0 ? 0 : 1;
    o[B.eyeL + e] = [s * d.eyeX, headY + d.eyeY, face];
    o[B.irisL + e] = [s * d.eyeX, headY + d.eyeY, face];
    o[B.browL + e] = [s * d.eyeX, headY + d.eyeY + d.head * 0.17, face];
  }
  o[B.lips] = [0, headY + d.head * 0.185, face];
  o[B.mouth] = [0, headY + d.head * 0.175, face];
  o[B.tail] = [0, headY + d.head * 0.62, d.head * 0.42];
  o[B.wrap] = [0, d.hip, 0];
  return o;
}

export type W = readonly (readonly [bone: number, weight: number])[];
export interface Ring { y: number; x?: number; z?: number; rx: number; rz: number; w: W; c: RGB; /** Second colour starting here. */ next?: RGB }

/** Skinned, smoothly shaded triangles. */
export class Skin {
  pos: number[] = [];
  col: number[] = [];
  bi: number[] = [];
  bw: number[] = [];
  idx: number[] = [];
  /** How freely the next vertices hang, 0 to 1. The skin shader lets the wind take them. */
  loose = 0;
  private smoothGroup: number[] = [];
  private group = 0;

  begin(): this { this.group++; return this; }
  v(p: P3, c: RGB, w: W): number {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(c[0], c[1], c[2], this.loose);
    let n = 0, sum = 0;
    for (const [, k] of w) sum += k;
    for (const [b, k] of w) { if (n === 4) break; this.bi.push(b); this.bw.push(k / (sum || 1)); n++; }
    for (; n < 4; n++) { this.bi.push(0); this.bw.push(0); }
    this.smoothGroup.push(this.group);
    return this.pos.length / 3 - 1;
  }
  /** Counter-clockwise from outside, stored the way Babylon expects. */
  tri(a: number, b: number, c: number): void { this.idx.push(a, c, b); }

  /** Horizontal rings from bottom to top. */
  loft(rings: readonly Ring[], seg: number, caps = '', paint?: (ring: number, angle: number, c: RGB) => RGB, bulge?: (ring: number, angle: number) => number): this {
    this.begin();
    const rows: number[][] = [];
    const add = (r: Ring, i: number, c: RGB): void => {
      const row: number[] = [];
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2, m = bulge ? bulge(i, a) : 1;
        row.push(this.v([(r.x ?? 0) + Math.cos(a) * r.rx * m, r.y, (r.z ?? 0) - Math.sin(a) * r.rz * m], paint ? paint(i, a, c) : c, r.w));
      }
      rows.push(row);
    };
    rings.forEach((r, i) => { add(r, i, r.c); if (r.next) add(r, i, r.next); });
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      this.tri(rows[j][k], rows[j][n], rows[j + 1][n]);
      this.tri(rows[j][k], rows[j + 1][n], rows[j + 1][k]);
    }
    const cap = (r: Ring, row: number[], up: boolean, c: RGB): void => {
      const m = this.v([r.x ?? 0, r.y, r.z ?? 0], c, r.w);
      for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; if (up) this.tri(m, row[k], row[n]); else this.tri(m, row[n], row[k]); }
    };
    const last = rings[rings.length - 1];
    if (caps.includes('b')) cap(rings[0], rows[0], false, rings[0].c);
    if (caps.includes('t')) cap(last, rows[rows.length - 1], true, last.next ?? last.c);
    return this;
  }

  /** Tube through points; flat squeezes it along its second axis. */
  tube(path: readonly { p: P3; r: number; w?: W }[], seg: number, c: RGB | readonly RGB[], w: W, flat = 1, side?: P3): this {
    this.begin();
    const rows: number[][] = [];
    const per = Array.isArray(c[0]) ? (c as readonly RGB[]) : null, loose = this.loose;
    for (let i = 0; i < path.length; i++) {
      this.loose = loose * (i / (path.length - 1)) ** 1.5;
      const p = path[i].p, q = path[Math.min(path.length - 1, i + 1)].p, o = path[Math.max(0, i - 1)].p;
      const d = unit([q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
      const ref: P3 = side ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      const b = unit(cross(d, ref)), a = cross(b, d);
      const cc = per ? per[Math.min(i, per.length - 1)] : (c as RGB);
      if (path[i].r < 1e-4) { rows.push([this.v(p, cc, path[i].w ?? w)]); continue; }
      rows.push(Array.from({ length: seg }, (_, k) => {
        const t = (k / seg) * Math.PI * 2, u = Math.cos(t) * path[i].r, v = Math.sin(t) * path[i].r * flat;
        return this.v([p[0] + a[0] * u + b[0] * v, p[1] + a[1] * u + b[1] * v, p[2] + a[2] * u + b[2] * v], cc, path[i].w ?? w);
      }));
    }
    this.loose = loose;
    for (let j = 0; j + 1 < rows.length; j++) {
      const A = rows[j], C = rows[j + 1];
      for (let k = 0; k < seg; k++) {
        const n = (k + 1) % seg;
        if (A.length === 1 && C.length === 1) break;
        if (A.length === 1) this.tri(A[0], C[n], C[k]);
        else if (C.length === 1) this.tri(A[k], A[n], C[0]);
        else { this.tri(A[k], A[n], C[n]); this.tri(A[k], C[n], C[k]); }
      }
    }
    for (const [row, up] of [[rows[0], false], [rows[rows.length - 1], true]] as const) {
      if (row.length === 1) continue;
      for (let k = 1; k + 1 < row.length; k++) { if (up) this.tri(row[0], row[k], row[k + 1]); else this.tri(row[0], row[k + 1], row[k]); }
    }
    return this;
  }

  ball(c: P3, r: P3, col: RGB, w: W, seg = 8, rows = 5, top?: RGB): this {
    this.begin();
    const grid: number[][] = [];
    for (let j = 0; j <= rows; j++) {
      const t = (j / rows) * Math.PI - Math.PI / 2, cc = top ? mix(col, top, j / rows) : col;
      if (j === 0 || j === rows) { grid.push([this.v([c[0], c[1] + Math.sin(t) * r[1], c[2]], cc, w)]); continue; }
      grid.push(Array.from({ length: seg }, (_, k) => { const a = (k / seg) * Math.PI * 2; return this.v([c[0] + Math.cos(a) * Math.cos(t) * r[0], c[1] + Math.sin(t) * r[1], c[2] - Math.sin(a) * Math.cos(t) * r[2]], cc, w); }));
    }
    for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg, A = grid[j], C = grid[j + 1];
      if (A.length === 1) this.tri(A[0], C[n], C[k]);
      else if (C.length === 1) this.tri(A[k], A[n], C[0]);
      else { this.tri(A[k], A[n], C[n]); this.tri(A[k], C[n], C[k]); }
    }
    return this;
  }

  /** Flat shape facing -z, turned by yaw about its middle. Points are (right as the viewer sees it, up). */
  decal(at: P3, yaw: number, pts: readonly (readonly [number, number])[], c: RGB, w: W, lift = 0): this {
    this.begin();
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const ids = pts.map(([u, y]) => this.v([at[0] - u * cs - sn * lift, at[1] + y, at[2] + u * sn - cs * lift], c, w));
    for (let i = 1; i + 1 < ids.length; i++) this.tri(ids[0], ids[i], ids[i + 1]);
    return this;
  }

  data(): VertexData {
    const n = this.pos.length / 3, { pos, idx, smoothGroup } = this;
    // Corners of one smooth piece that lie in the same place share a normal. They are found by whole numbers in an open table.
    let room = 16; while (room < n * 2) room *= 2;
    const table = new Int32Array(room).fill(-1), at = new Int32Array(n * 3), same = new Int32Array(n), acc = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = (at[i * 3] = Math.round(pos[i * 3] * 5000)), y = (at[i * 3 + 1] = Math.round(pos[i * 3 + 1] * 5000)), z = (at[i * 3 + 2] = Math.round(pos[i * 3 + 2] * 5000)), g = smoothGroup[i];
      let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(g, 2654435761); h = (h ^ (h >>> 15)) & (room - 1);
      for (;;) { const o = table[h]; if (o < 0) { table[h] = i; same[i] = i; break; } if (at[o * 3] === x && at[o * 3 + 1] === y && at[o * 3 + 2] === z && smoothGroup[o] === g) { same[i] = o; break; } h = (h + 1) & (room - 1); }
    }
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 2] * 3, c = idx[t + 1] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      const mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx;
      for (let k = 0; k < 3; k++) { const s = same[idx[t + k]] * 3; acc[s] += mx; acc[s + 1] += my; acc[s + 2] += mz; }
    }
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const s = same[i] * 3, l = Math.hypot(acc[s], acc[s + 1], acc[s + 2]); if (l < 1e-12) nor[i * 3 + 1] = 1; else { nor[i * 3] = acc[s] / l; nor[i * 3 + 1] = acc[s + 1] / l; nor[i * 3 + 2] = acc[s + 2] / l; } }
    const d = new VertexData();
    d.positions = new Float32Array(this.pos);
    d.normals = nor;
    d.colors = new Float32Array(this.col);
    d.matricesIndices = new Float32Array(this.bi);
    d.matricesWeights = new Float32Array(this.bw);
    d.indices = n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    // A part is as large as the middle one of its three extents.
    const parts = this.group + 1, box = new Float64Array(parts * 6); for (let g = 0; g < parts; g++) for (let k = 0; k < 3; k++) { box[g * 6 + k] = 1e9; box[g * 6 + 3 + k] = -1e9; }
    for (let i = 0; i < n; i++) { const o = smoothGroup[i] * 6; for (let k = 0; k < 3; k++) { const p = pos[i * 3 + k]; if (p < box[o + k]) box[o + k] = p; if (p > box[o + 3 + k]) box[o + 3 + k] = p; } }
    const size = Float64Array.from({ length: parts }, (_, g) => { const o = g * 6, x = box[o + 3] - box[o], y = box[o + 4] - box[o + 1], z = box[o + 5] - box[o + 2]; return Math.max(Math.min(x, y), Math.min(Math.max(x, y), z)); });
    bySize(d, Array.from({ length: idx.length / 3 }, (_, t) => size[smoothGroup[idx[t * 3]]] ?? 1));
    return d;
  }
}

function cross(a: P3, b: P3): P3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function unit(a: P3): P3 { const l = Math.hypot(a[0], a[1], a[2]); return l < 1e-12 ? [0, 1, 0] : [a[0] / l, a[1] / l, a[2] / l]; }

const PROFILE: readonly (readonly [y: number, x: number, front: number, back: number])[] = [
  [0.00, 0.10, 0.20, -0.05], [0.035, 0.20, 0.33, 0.02], [0.10, 0.29, 0.385, 0.16], [0.20, 0.355, 0.405, 0.30], [0.32, 0.40, 0.41, 0.39],
  [0.46, 0.425, 0.41, 0.43], [0.60, 0.43, 0.41, 0.44], [0.74, 0.405, 0.375, 0.415], [0.86, 0.32, 0.28, 0.33], [0.95, 0.19, 0.16, 0.20], [1.0, 0.03, 0.02, 0.03],
];
/** Point on the head surface. angle 0 is +x, a quarter turn is the face (-z). y runs from 0 at the chin to 1. */
export function headAt(d: Dims, y: number, a: number, grow = 1): P3 {
  let i = 0;
  while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < y) i++;
  const p = PROFILE[i], q = PROFILE[i + 1], t = clamp((y - p[0]) / (q[0] - p[0]), 0, 1);
  const x = lerp(p[1], q[1], t), f = lerp(p[2], q[2], t), b = lerp(p[3], q[3], t);
  const cheeks = 1 + (1 - d.grown) * 0.08 * Math.exp(-((y - 0.25) ** 2) / 0.02);
  const s = Math.sin(a), h = d.head * grow, jaw = lerp(1 + (d.kin.jaw - 1) * d.grown, 1, smooth(0.16, 0.52, y));
  return [Math.cos(a) * x * h * cheeks * jaw, d.H - d.head + y * d.head + (grow - 1) * d.head * (y - 0.5), -(s > 0 ? s * f : s * b) * h];
}

const rgb = (c: readonly number[]): RGB => [c[0]! / 255, c[1]! / 255, c[2]! / 255];
export function skinTone(look: Look): RGB {
  const s = clamp(look.skin, 0, 1);
  if (look.blood) { const k = shapeOf(look.blood); return s < 0.5 ? mix(rgb(k.pale), rgb(k.mid), s * 2) : mix(rgb(k.mid), rgb(k.dark), s * 2 - 1); }
  return s < 0.5 ? mix(hex('#f8d8bf'), hex('#d79f74'), s * 2) : mix(hex('#d79f74'), hex('#6d4530'), s * 2 - 1);
}
/** Beyond the hues that run in families lie grey and, for dyed hair, any hue there is. The words people have for it come from the same place. */
export const hairTone = (look: Look, stage: PersonView['stage']): RGB => hairOf(look, stage) as RGB;

const LINEN = hex('#ece0c6');

/** What a grown body wears follows from its seed: 0 trousers and vest, 1 long skirt, 2 long tunic, 3 trousers and short tunic. The second number drawn below. */
export function cutOf(seed: number): number { const r = rng(seed * 7919 + 13); r(); return Math.floor(r() * 4); }
/** What an ability changes about a body while it is built: another kind of skin to write into, its tone, and pieces that are added once the clothes are known. */
export interface Dress { skin: Skin; tone?: RGB; head: boolean; hair: boolean; part?(name: 'body' | 'head' | 'hair'): void; after?(fit: Fit): void }
/** Pale takes the blood out of the skin, 0 to 1. It changes colours only, never the shape. */
export function buildBody(look: Look, stage: PersonView['stage'], d: Dims, pale = 0, suit: Suit = {}, dress?: Dress): { data: VertexData; triangles: number } {
  const s = dress?.skin ?? new Skin();
  const r = rng(look.seed * 7919 + 13);
  const H = d.H, sk = dress?.tone ?? mix(skinTone(look), mix(shade(skinTone(look), 0.96), hex('#b9b29c'), 0.5 - 0.2 * look.skin), pale), skDark = mix(shade(sk, 0.80), hex('#a4523c'), 0.18);
  // Costly cloth is deep in colour with a gilt hem, cloth that was mended often has faded.
  const dyed = hex(look.garment[0]), primary = look.cloth === 'fine' ? mix(shade(dyed, 0.86), hex('#5a2038'), 0.30) : look.cloth === 'patched' ? mix(shade(dyed, 0.90), hex('#857a68'), 0.55) : dyed, accent = look.cloth === 'fine' ? mix(hex('#c9a24a'), hex(look.garment[1]), 0.25) : look.cloth === 'patched' ? mix(hex(look.garment[1]), hex('#857a68'), 0.5) : hex(look.garment[1]);
  const leather = mix(hex('#6b452c'), hex('#3d2a1f'), r());
  const boots = shade(leather, 0.8);
  const small = stage === 'infant';
  const cut = small ? 2 : Math.floor(r() * 4); // 0 trousers and vest, 1 long skirt, 2 long tunic, 3 trousers and short tunic
  const rolled = !small && r() < 0.55;
  const lower = cut === 1 ? accent : mix(accent, hex('#5a5340'), 0.35);
  const top = cut === 0 ? LINEN : primary;
  const b = d.build;

  // Legs, or the wrapped lower body of an infant.
  for (const e of [-1, 1] as const) {
    const L = e < 0 ? B.legL : B.legR, x = e * d.hipW;
    const kn = d.ankle + d.shin, fat = 1 + b * 0.16 + (1 - d.grown) * 0.25;
    const loose = cut === 1 || cut === 2 ? 0.92 : 1.12;
    const leg = cut === 1 || cut === 2 ? mix(lower, hex('#4b4438'), 0.3) : lower;
    s.loft([
      { y: d.ankle * 1.1, x, rx: H * 0.026 * fat, rz: H * 0.028 * fat, w: [[L + 1, 1]], c: boots },
      { y: d.ankle + d.shin * 0.42, x, z: H * 0.004, rx: H * 0.034 * fat, rz: H * 0.036 * fat, w: [[L + 1, 1]], c: boots, next: shade(boots, 1.25) },
      { y: d.ankle + d.shin * 0.50, x, z: H * 0.004, rx: H * 0.039 * fat, rz: H * 0.041 * fat, w: [[L + 1, 1]], c: shade(boots, 1.25), next: leg },
      { y: d.ankle + d.shin * 0.56, x, z: H * 0.003, rx: H * 0.040 * fat * loose, rz: H * 0.042 * fat * loose, w: [[L + 1, 1]], c: leg },
      { y: kn - H * 0.014, x, rx: H * 0.037 * fat * loose, rz: H * 0.039 * fat * loose, w: [[L + 1, 0.7], [L, 0.3]], c: leg },
      { y: kn + H * 0.02, x, rx: H * 0.039 * fat * loose, rz: H * 0.041 * fat * loose, w: [[L + 1, 0.3], [L, 0.7]], c: leg },
      { y: kn + d.thigh * 0.55, x, rx: H * 0.046 * fat * loose, rz: H * 0.050 * fat * loose, w: [[L, 1]], c: leg },
      { y: d.hip + H * 0.012, x: x * 0.96, rx: H * 0.050 * fat, rz: H * 0.056 * fat, w: [[L, 0.5], [B.hips, 0.5]], c: leg },
    ], 8);
    // Boot: a rounded sole forward of the ankle.
    const F = L + 2, f = d.foot, wide = H * 0.028 * fat;
    s.tube([
      { p: [x, d.ankle * 0.55, f * 0.30], r: wide * 0.78 }, { p: [x, d.ankle * 0.62, f * 0.12], r: wide * 1.12 }, { p: [x, d.ankle * 0.60, -f * 0.18], r: wide * 1.10 },
      { p: [x, d.ankle * 0.46, -f * 0.46], r: wide * 0.98 }, { p: [x, d.ankle * 0.36, -f * 0.68], r: wide * 0.55 },
    ], 8, boots, [[F, 1]], 1, [0, 1, 0]);
    s.loft([
      { y: 0, x, z: -f * 0.17, rx: wide * 1.12, rz: f * 0.53, w: [[F, 1]], c: shade(boots, 0.55) },
      { y: d.ankle * 0.24, x, z: -f * 0.17, rx: wide * 1.14, rz: f * 0.54, w: [[F, 1]], c: shade(boots, 0.6) },
    ], 10, 'tb');
  }

  // Torso.
  const waistY = d.hip + d.torso * 0.24;
  const T = (y: number): W => {
    const t = (y - d.hip) / d.torso;
    if (t < 0.28) return [[B.hips, 1 - t / 0.28 * 0.6], [B.spine, (t / 0.28) * 0.6]];
    if (t < 0.58) { const q = (t - 0.28) / 0.3; return [[B.spine, 1 - q * 0.7], [B.hips, 0.3 * (1 - q)], [B.chest, q * 0.7]]; }
    return [[B.chest, 1]];
  };
  const wide = (k: number): number => H * k * (1 + (1 - d.grown) * 0.08);
  const Y = (t: number): number => d.hip + d.torso * t;
  const fig = r() < 0.5 ? 1 : 0; // two quiet body shapes, not tied to anything else
  const belly = stage === 'elder' ? 0.006 : 0;
  s.loft([
    { y: Y(-0.10), rx: wide(0.080 + b * 0.016), rz: wide(0.062 + b * 0.012), w: [[B.hips, 1]], c: cut === 1 ? lower : top },
    { y: Y(0.06), rx: wide(0.086 + b * 0.018 + fig * 0.005), rz: wide(0.066 + b * 0.014), w: T(Y(0.06)), c: cut === 1 ? lower : top },
    { y: Y(0.24), rx: wide(0.074 + b * 0.026 - fig * 0.006), rz: wide(0.056 + b * 0.022 + belly), z: -wide(belly), w: T(Y(0.24)), c: top },
    { y: Y(0.45), rx: wide(0.080 + b * 0.026 - fig * 0.004), rz: wide(0.060 + b * 0.018 + belly), z: -wide(belly), w: T(Y(0.45)), c: top },
    { y: Y(0.68), rx: wide(0.094 + b * 0.026), rz: wide(0.066 + b * 0.014 + fig * 0.004), w: T(Y(0.68)), c: top },
    { y: Y(0.84), rx: wide(0.094 + b * 0.024), rz: wide(0.060 + b * 0.012), w: [[B.chest, 1]], c: top },
    { y: Y(0.925), rx: wide(0.078 + b * 0.020), rz: wide(0.052 + b * 0.006), w: [[B.chest, 1]], c: top },
    { y: Y(0.985), rx: wide(0.053 + b * 0.010), rz: wide(0.043), w: [[B.chest, 1]], c: top },
    { y: Y(1.03), rx: wide(0.036), rz: wide(0.036), w: [[B.chest, 0.7], [B.neck, 0.3]], c: top },
  ], 12, 'b');
  const hem = cut === 1 ? d.ankle * 2.1 : cut === 2 ? d.ankle + d.shin * (small ? 0.1 : 0.62) : cut === 3 ? d.hip - d.thigh * 0.42 : d.hip - d.thigh * 0.10;
  const cloth = cut === 1 ? lower : cut === 0 ? LINEN : primary;
  const flare = cut === 1 ? 0.135 : cut === 2 ? 0.112 : 0.102 + b * 0.02;
  /** Half width of the hanging cloth at a height, always clear of the body under it. */
  const cover = (y: number): number => {
    const t = clamp((y - hem) / (waistY - hem), 0, 1), low = clamp((waistY - y) / (d.torso * 0.18), 0, 1);
    // Legs may be set wide against a slim chest, and the cloth has to clear them.
    const legs = (d.hipW / H + 0.054 * (1 + b * 0.16)) * 1.1 * (1 - smooth(d.hip + d.torso * 0.02, waistY, y));
    return Math.max(lerp(flare, 0.080 + b * 0.027, Math.sqrt(t)), lerp(0.074 + b * 0.026, 0.092 + b * 0.019, low) * 1.05, legs);
  };
  if (cut === 0 || (cut === 1 && r() < 0.6)) {
    // Open waistcoat: a second shell with a gap down the front.
    const vest = cut === 0 ? primary : shade(accent, 0.85), o = 1.07;
    const ring = (t: number, rx: number, rz: number): Ring => ({ y: Y(t), rx: wide(rx) * o, rz: wide(rz) * o, w: T(Y(t)), c: vest });
    const over = (t: number): Ring => ({ ...ring(t, 0, 0), rx: wide(cover(Y(t))) * 1.09, rz: wide(cover(Y(t)) * 0.80 + belly) * 1.10 });
    shell(s, [over(-0.02), over(0.10), over(0.20), ring(0.27, 0.076 + b * 0.026 - fig * 0.006, 0.058 + b * 0.022 + belly), ring(0.45, 0.081 + b * 0.026, 0.061 + b * 0.018 + belly), ring(0.68, 0.095 + b * 0.026, 0.067 + b * 0.014), ring(0.84, 0.095 + b * 0.024, 0.060 + b * 0.012), ring(0.925, 0.079 + b * 0.020, 0.052 + b * 0.006), ring(0.98, 0.056 + b * 0.010, 0.045)], 0.30, vest, shade(vest, 0.75));
  }
  // Collar.
  s.loft([{ y: Y(0.98), rx: wide(0.043), rz: wide(0.042), w: [[B.chest, 1]], c: cut === 0 ? LINEN : accent }, { y: Y(1.06), rx: wide(0.036), rz: wide(0.036), w: [[B.chest, 0.6], [B.neck, 0.4]], c: cut === 0 ? shade(LINEN, 1.05) : shade(accent, 1.1) }], 10);

  // Skirt or tunic tails go with both thighs, so that they swing with the stride and no leg comes through.
  const rows: Ring[] = [];
  const steps = cut === 1 || cut === 2 ? 5 : 3;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, y = lerp(hem, waistY, t), out = cover(y);
    rows.push({ y, rx: wide(out), rz: wide(out * 0.80 + belly * t), w: [[B.hips, 1]], c: cloth });
  }
  const bandC = cut === 1 ? shade(accent, 0.72) : cut === 0 ? LINEN : accent;
  rows.splice(1, 0, { ...rows[0], y: rows[0].y + H * 0.018, c: bandC, next: cloth });
  rows[0].c = bandC;
  // Under a knight's coat every layer goes with the thigh, or the inner one would come through in a deep stance.
  const coated = look.over === 'surcoat' && !small;
  const hang = (y: number, a: number): W => {
    if (coated) { const k = 0.94 * smooth(waistY, d.hip - d.thigh * 0.35, y), r = clamp(0.5 + Math.cos(a) * 1.4, 0, 1), low = clamp((d.ankle + d.shin - y) / d.shin, 0, 1) * 0.35; return [[B.hips, 1 - k], [B.legR, k * r * (1 - low)], [B.legL, k * (1 - r) * (1 - low)], [r > 0.5 ? B.shinR : B.shinL, k * low]]; }
    const t = Math.max(clamp((waistY - y) / (waistY - (d.ankle + d.shin * 0.5)), 0, 1) * 0.86, 0.9 * smooth(waistY, d.hip - d.thigh * 0.4, y)), side = clamp(0.5 + Math.cos(a) * 1.2, 0, 1);
    const kn = d.ankle + d.shin, low = clamp((kn - y) / d.shin, 0, 1) * 0.35;
    return [[B.hips, 1 - t], [B.legR, t * side * (1 - low)], [B.legL, t * (1 - side) * (1 - low)], [side > 0.5 ? B.shinR : B.shinL, t * low]];
  };
  const skirtW = (i: number, a: number): W => hang(rows[i].y, a);
  drape(s, rows, 14, skirtW, cut === 1 ? 0.05 : 0.03, look.seed);
  if (cut === 1 && r() < 0.6) {
    // Apron over the front.
    const ap = shade(LINEN, 0.95), w = wide(0.062);
    const y1 = waistY - H * 0.01, y0 = lerp(waistY, hem, 0.72);
    s.begin();
    const q: number[][] = [];
    for (let i = 0; i <= 4; i++) { const t = i / 4, y = lerp(y0, y1, t), z = -wide(cover(y) * 0.80 + belly) * 1.08; q.push([-1, 0, 1].map((k) => s.v([k * w * lerp(1.25, 0.8, t), y, z * (k === 0 ? 1.03 : 0.97)], ap, skirtW(clamp(Math.round(lerp(1, rows.length - 1, t)), 0, rows.length - 1), Math.PI / 2 - k * 0.5)))); }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { s.tri(q[i][k + 1], q[i][k], q[i + 1][k]); s.tri(q[i][k + 1], q[i + 1][k], q[i + 1][k + 1]); }
  }
  // Belt and pouch.
  if (!small) {
    const over = cut === 0 ? 1.13 : 1.04, bw = wide(cover(waistY)) * over, bz = wide(cover(waistY) * 0.80 + belly) * over;
    s.loft([{ y: waistY - H * 0.012, rx: bw, rz: bz, z: -wide(belly), w: [[B.hips, 0.6], [B.spine, 0.4]], c: leather }, { y: waistY + H * 0.012, rx: bw * 0.98, rz: bz * 0.98, z: -wide(belly), w: [[B.hips, 0.6], [B.spine, 0.4]], c: shade(leather, 1.2) }], 12);
    s.decal([0, waistY, -bz - wide(belly) - H * 0.002], 0, [[-H * 0.013, -H * 0.012], [H * 0.013, -H * 0.012], [H * 0.013, H * 0.012], [-H * 0.013, H * 0.012]], hex('#b7903f'), [[B.hips, 0.6], [B.spine, 0.4]], H * 0.002);
    const px = (r() < 0.5 ? -1 : 1) * bw * 0.86;
    s.ball([px, waistY - H * 0.03, -bz * 0.42], [H * 0.021, H * 0.026, H * 0.018], shade(leather, 0.86), [[B.hips, 0.8], [px < 0 ? B.legL : B.legR, 0.2]], 7, 4, shade(leather, 1.15));
  }

  if (look.cloth === 'patched' && !small) for (const [k, t, tone] of [[-0.45, 0.62, '#6d5a3f'], [0.5, 0.34, '#4f5a55']] as const) { const y = Y(t), q = H * 0.024; s.decal([k * wide(0.09), y, -wide(0.066 + b * 0.016 + belly) * 1.09], k * 0.5, [[-q, -q * 0.9], [q * 0.9, -q], [q, q], [-q * 0.85, q * 0.95]], hex(tone), T(y), H * 0.003); }
  const fit: Fit = { Y, T, wide, cover, hang, hem: Math.min(hem, d.ankle + d.shin * 0.9), waistY, belly };
  if ((suit.body || look.over === 'surcoat') && !small) wear(s, look, d, fit, suit);
  if (look.over && look.over !== 'surcoat' && !small) outer(s, look, d, fit);

  // Arms.
  for (const e of [-1, 1] as const) {
    const A = e < 0 ? B.armL : B.armR, x = e * d.shoulderW, y0 = d.shoulderY - H * ARM_DROP, el = y0 - d.upper, wr = el - d.fore;
    const f = 1 + b * 0.24 + (1 - d.grown) * 0.2, sl = cut === 0 ? LINEN : primary, bare = rolled;
    s.loft([
      { y: wr + d.fore * 0.02, x, rx: H * 0.0165 * f, rz: H * 0.0185 * f, w: [[A + 1, 0.75], [A + 2, 0.25]], c: bare ? sk : cut === 0 ? shade(sl, 0.9) : accent },
      { y: wr + d.fore * 0.16, x, rx: H * (bare ? 0.019 : 0.024) * f, rz: H * (bare ? 0.020 : 0.025) * f, w: [[A + 1, 1]], c: bare ? sk : cut === 0 ? shade(sl, 0.9) : accent, next: bare ? sk : sl },
      { y: wr + d.fore * 0.62, x, rx: H * 0.0245 * f, rz: H * 0.0245 * f, w: [[A + 1, 1]], c: bare ? sk : sl },
      { y: el + d.upper * 0.03, x, rx: H * 0.0235 * f, rz: H * 0.0240 * f, w: [[A + 1, 0.5], [A, 0.5]], c: bare ? sk : sl },
      { y: el + d.upper * 0.18, x, rx: H * 0.0290 * f, rz: H * 0.0290 * f, w: [[A, 1]], c: bare ? shade(sl, 0.88) : sl, next: sl },
      { y: el + d.upper * 0.60, x, rx: H * 0.0300 * f, rz: H * 0.0310 * f, w: [[A, 1]], c: sl },
      { y: y0 - H * 0.012, x: x * 0.97, rx: H * 0.0300 * f, rz: H * 0.0330 * f, w: [[A, 0.85], [B.chest, 0.15]], c: sl },
      { y: y0 + H * 0.004, x: x * 0.92, rx: H * 0.0275 * f, rz: H * 0.0310 * f, w: [[A, 0.6], [B.chest, 0.4]], c: sl },
      { y: y0 + H * 0.015, x: x * 0.83, rx: H * 0.0220 * f, rz: H * 0.0250 * f, w: [[A, 0.3], [B.chest, 0.7]], c: sl },
      { y: y0 + H * 0.022, x: x * 0.72, rx: H * 0.0130 * f, rz: H * 0.0160 * f, w: [[A, 0.1], [B.chest, 0.9]], c: sl },
    ], 8, 't');
    // Mitten hand with a separate thumb and a soft curl.
    const h = d.hand, HW: W = [[A + 2, 1]], FW: W = [[e < 0 ? B.fingL : B.fingR, 1]];
    s.tube([{ p: [x, wr + h * 0.12, 0], r: h * 0.36 }, { p: [x, wr - h * 0.35, -h * 0.04], r: h * 0.50 }, { p: [x, wr - h * 0.95, -h * 0.10], r: h * 0.50, w: [[A + 2, 0.5], [FW[0][0], 0.5]] }, { p: [x - e * h * 0.06, wr - h * 1.42, -h * 0.24], r: h * 0.40, w: FW }, { p: [x - e * h * 0.16, wr - h * 1.72, -h * 0.46], r: h * 0.22, w: FW }], 7, sk, HW, 0.62, [0, 0, 1]);
    s.tube([{ p: [x - e * h * 0.05, wr - h * 0.3, -h * 0.30], r: h * 0.19 }, { p: [x - e * h * 0.14, wr - h * 0.72, -h * 0.66], r: h * 0.17, w: [[A + 2, 0.6], [FW[0][0], 0.4]] }, { p: [x - e * h * 0.18, wr - h * 1.05, -h * 0.74], r: h * 0.09, w: FW }], 5, sk, HW);
    for (const m of look.scars ?? []) if (m.at === (e < 0 ? 'left hand' : 'right hand')) s.decal([x + e * h * 0.34, wr - h * 0.62, -h * 0.07], -e * Math.PI / 2, m.of === 'burn' ? oval(h * 0.24, h * 0.34, 10) : [[-h * 0.22, h * 0.34], [-h * 0.12, h * 0.38], [h * 0.22, -h * 0.30], [h * 0.14, -h * 0.36]].reverse() as [number, number][], mix(sk, hex('#a83a34'), 0.36), HW, h * 0.02);
  }

  dress?.part?.('head');
  if (dress && !dress.head) { dress.after?.(fit); return { data: s.data(), triangles: s.idx.length / 3 }; }
  // Neck and head.
  s.loft([{ y: d.shoulderY - H * 0.015, rx: H * 0.027 * (1 + b * 0.2), rz: H * 0.028 * (1 + b * 0.2), w: [[B.chest, 0.5], [B.neck, 0.5]], c: shade(sk, 0.86) }, { y: d.H - d.head + d.head * 0.12, z: H * 0.004, rx: H * 0.025 * (1 + b * 0.2), rz: H * 0.027 * (1 + b * 0.2), w: [[B.neck, 0.4], [B.head, 0.6]], c: shade(sk, 0.86) }], 8);
  const HEAD: W = [[B.head, 1]];
  s.begin();
  const seg = 18, ys = [0, 0.03, 0.09, 0.17, 0.27, 0.38, 0.50, 0.62, 0.74, 0.85, 0.94, 1];
  const grid = ys.map((y) => Array.from({ length: seg }, (_, k) => {
    const a = (k / seg) * Math.PI * 2;
    const blush = Math.exp(-(((y - 0.25) / 0.09) ** 2)) * (Math.exp(-(((a - 1.05) / 0.28) ** 2)) + Math.exp(-(((a - 2.09) / 0.28) ** 2)));
    return s.v(headAt(d, y, a), mix(sk, mix(sk, hex('#e0705a'), 0.42), blush * (1 - look.skin * 0.5) * (1 - pale)), HEAD);
  }));
  for (let j = 0; j + 1 < grid.length; j++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; s.tri(grid[j][k], grid[j][n], grid[j + 1][n]); s.tri(grid[j][k], grid[j + 1][n], grid[j + 1][k]); }
  const under = s.v([0, d.H - d.head - d.head * 0.01, -d.head * 0.06], shade(sk, 0.85), HEAD);
  for (let k = 0; k < seg; k++) s.tri(under, grid[0][(k + 1) % seg], grid[0][k]);
  for (const e of [-1, 1]) {
    const p = headAt(d, 0.40, e < 0 ? Math.PI : 0);
    s.ball([p[0] * 1.0, p[1], p[2] + d.head * 0.03], [d.head * 0.035, d.head * 0.085, d.head * 0.055], sk, HEAD, 6, 4);
    s.ball([p[0] * 1.045, p[1], p[2] + d.head * 0.015], [d.head * 0.022, d.head * 0.05, d.head * 0.03], skDark, HEAD, 5, 3);
    if (d.kin.ear > 0.03) pointed(s, d, e, p, sk, skDark);
  }
  face(s, look, stage, d, sk, skDark);
  if (d.kin.brow > 0.05 || d.kin.tusk > 0.01) heavy(s, d, sk);
  dress?.part?.('hair');
  if (suit.head !== 'closed' && dress?.hair !== false) hair(s, look, stage, d, suit.head);
  dress?.part?.('body');
  if (suit.head) helm(s, look, d, suit.head);
  if (cradled(stage, H)) swaddle(s, look, d, sk);
  dress?.after?.(fit);
  return { data: s.data(), triangles: s.idx.length / 3 };
}

/** The long end of an ear: a leaf that rises outwards and back, darker in its hollow. */
function pointed(s: Skin, d: Dims, e: number, p: P3, sk: RGB, dark: RGB): void {
  const h = d.head, len = h * d.kin.ear * lerp(0.62, 1, d.grown), up = d.kin.earUp * 1.25, c = Math.cos(up), n = Math.sin(up), w: W = [[B.head, 1]], tip = mix(sk, hex('#d9806a'), 0.18);
  const at = (t: number, off = 0): P3 => [p[0] * 0.96 + e * (c * len * t + 0.10 * len * t * t), p[1] + h * 0.01 + n * len * t, p[2] + h * 0.035 + len * 0.34 * t - off], side: P3 = [-e * n, c, 0], wide = h * (0.088 + 0.02 * d.kin.ear);
  s.tube([{ p: at(-0.08), r: wide * 0.72 }, { p: at(0.16), r: wide }, { p: at(0.42), r: wide * 0.80 }, { p: at(0.72), r: wide * 0.42 }, { p: at(1), r: 0 }], 7, [sk, sk, sk, tip, tip], w, 0.30, side);
  s.tube([{ p: at(0.06, h * 0.026), r: wide * 0.30 }, { p: at(0.22, h * 0.030), r: wide * 0.56 }, { p: at(0.46, h * 0.022), r: wide * 0.36 }, { p: at(0.74, h * 0.010), r: 0 }], 5, mix(dark, sk, 0.25), w, 0.16, side);
}
/** A strong ridge over the eyes, and teeth of the lower jaw that show beside the lips. */
function heavy(s: Skin, d: Dims, sk: RGB): void {
  const h = d.head, w: W = [[B.head, 1]], base = d.H - h, k = d.kin.brow * smooth(0.35, 1, d.grown), t = h * d.kin.tusk * smooth(0.55, 1, d.grown);
  if (k > 0.03) for (const e of [-1, 1]) { const p = headAt(d, (d.eyeY + h * 0.15) / h, Math.PI / 2 - e * 0.40); s.ball([p[0], p[1] + h * 0.012, p[2] + h * 0.020], [h * 0.135, h * (0.026 + 0.022 * k), h * (0.024 + 0.030 * k)], shade(sk, 0.93), w, 9, 5, shade(sk, 1.05)); }
  if (t > h * 0.012) for (const e of [-1, 1]) {
    const p = headAt(d, 0.150, Math.PI / 2 - e * 0.21), x = e * h * 0.083, z = p[2] - h * 0.014;
    s.tube([{ p: [x, base + h * 0.140, z + h * 0.012], r: h * 0.021 }, { p: [x + e * h * 0.007, base + h * 0.150 + t * 0.45, z - h * 0.012], r: h * 0.019 }, { p: [x + e * h * 0.014, base + h * 0.150 + t, z - h * 0.004], r: 0 }], 6, [hex('#cdbf9c'), hex('#e6dbbd'), hex('#f3ecd8')], w);
  }
}

export interface Fit { Y(t: number): number; T(y: number): W; wide(k: number): number; cover(y: number): number; hang(y: number, a: number): W; hem: number; waistY: number; belly: number }
/** What marks an office, worn over everything else: a mantle with a long stole, a hood on a short cape, or a sash across the chest. */
function outer(s: Skin, look: Look, d: Dims, q: Fit): void {
  const H = d.H, { Y, T, wide } = q, b = d.build, accent = hex(look.garment[1]), front = (y: number): number => (y > q.waistY ? wide(lerp(q.cover(q.waistY) * 0.80, 0.060 + b * 0.012, smooth(0, 0.5, (y - q.waistY) / d.torso))) : wide(q.cover(y) * 0.80)) + wide(q.belly);
  if (look.over === 'sash') {
    // From the right shoulder to the left hip and back up again, with a knot and two loose ends.
    const c = look.crest ? hex(look.crest.field) : mix(hex('#a5342c'), accent, 0.14), deep = shade(c, 0.80), hem = hex(look.crest?.charge ?? '#e6d3a4'), n = 22, half = H * 0.025, top = Y(0.985), low = d.hip + d.torso * 0.10;
    s.begin();
    const rows = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, u = (1 + Math.cos(a)) / 2, y = lerp(low, top, u), t = clamp((y - d.hip) / d.torso, 0, 1);
      const rx = t > 0.84 ? wide(lerp(0.104 + b * 0.026, 0.064 + b * 0.012, (t - 0.84) / 0.145)) : Math.max(wide(0.104 + b * 0.028), wide(q.cover(y)) * 1.12), rz = Math.max(front(y) * 1.13, wide(0.076 + b * 0.016) * (t > 0.84 ? lerp(1, 0.72, (t - 0.84) / 0.145) : 1));
      const w = T(y), x = Math.cos(a) * rx, z = -Math.sin(a) * rz, k = Math.abs(Math.cos(a));
      // The strip stands on its edge at both ends and lies across the chest in between.
      return [-1, -0.60, -0.60, 0.60, 0.60, 1].map((e, g) => s.v([x - e * half * 0.55 * (1 - k), y + e * half * (1 - k * 0.35), z * (1.01 - e * 0.01)], g < 2 || g > 3 ? hem : g === 2 ? deep : c, w));
    });
    for (let i = 0; i < n; i++) for (const g of [0, 2, 4]) { const j = (i + 1) % n; s.tri(rows[i][g], rows[j][g], rows[j][g + 1]); s.tri(rows[i][g], rows[j][g + 1], rows[i][g + 1]); }
    const kx = -wide(q.cover(low)) * 1.04, kz = -front(low) * 0.52;
    s.ball([kx, low, kz], [H * 0.017, H * 0.020, H * 0.020], c, q.hang(low, Math.PI), 7, 4, shade(c, 1.15));
    for (const e of [-1, 1]) {
      const y1 = low - H * (e < 0 ? 0.135 : 0.105);
      s.loose = 0.5;
      s.tube([{ p: [kx, low, kz], r: H * 0.010 }, { p: [kx - H * 0.012, lerp(low, y1, 0.5), kz + e * H * 0.014], r: H * 0.017 }, { p: [kx - H * 0.016, y1, kz + e * H * 0.024], r: H * 0.019 }], 5, [deep, c, c], q.hang(lerp(low, y1, 0.6), Math.PI), 0.35, [1, 0, 0]);
      s.loose = 0;
    }
    return;
  }
  const hood = look.over === 'hood', c = hood ? mix(shade(hex(look.garment[0]), 0.72), hex('#4a4640'), 0.35) : mix(hex('#e9e1cd'), accent, 0.08), edge = hood ? shade(c, 1.35) : mix(hex('#8a2f3c'), accent, 0.35), lining = shade(c, 0.74);
  const R = d.shoulderW + H * 0.038, open = hood ? 0.10 : 0.30;
  // The cape goes over both shoulders. Its sides follow the arms, so that a raised hand lifts it.
  const cape: [y: number, rx: number, rz: number, c: RGB][] = [
    [Y(1.045), wide(0.044), wide(0.043), c], [Y(1.0) + H * 0.006, wide(0.066), wide(0.056), c], [d.shoulderY + H * 0.004, d.shoulderW * 0.88, wide(0.072 + b * 0.006), c], [d.shoulderY - H * 0.010, d.shoulderW + H * 0.022, wide(0.080 + b * 0.010), c], [d.shoulderY - H * 0.050, R, wide(0.088 + b * 0.012), c],
    [Y(0.62), R + H * 0.010, wide(0.094 + b * 0.016), c], [Y(0.495), R + H * 0.018, wide(0.102 + b * 0.018), c], [Y(0.49), R + H * 0.018, wide(0.1025 + b * 0.018), edge], [Y(0.455), R + H * 0.020, wide(0.104 + b * 0.018), edge],
  ];
  const sheet = (rows: readonly (readonly [number, number, number, RGB])[], from: number, to: number, n: number, weigh: (y: number, a: number, j: number) => W, fold: number, loose = 0): void => {
    s.begin();
    const v = rows.map(([y, rx, rz, col], j) => Array.from({ length: n }, (_, k) => {
      const a = lerp(from, to, k / (n - 1)), t = j / (rows.length - 1), m = 1 + (k % 2 ? fold : 0) * t;
      s.loose = loose * t * t;
      return s.v([Math.cos(a) * rx * m, y, -Math.sin(a) * rz * m + (Math.sin(a) > 0 ? -wide(q.belly) * t : 0)], k % 2 ? col : shade(col, 1 - 0.07 * t), weigh(y, a, j));
    }));
    s.loose = 0;
    for (let j = 0; j + 1 < v.length; j++) for (let k = 0; k + 1 < n; k++) { s.tri(v[j][k], v[j + 1][k + 1], v[j][k + 1]); s.tri(v[j][k], v[j + 1][k], v[j + 1][k + 1]); }
  };
  sheet(cape, Math.PI / 2 + open, Math.PI * 2.5 - open, 21, (_y, a, j) => {
    const u = Math.cos(a), arm = smooth(0.55, 0.95, Math.abs(u)) * clamp((j - 1) / 3, 0, 1) * 0.72;
    return [[B.chest, 1 - arm], [u < 0 ? B.armL : B.armR, arm]];
  }, 0.035);
  if (hood) {
    const h = d.head, y = (k: number): number => H - h + h * k, w: W = [[B.head, 1]];
    s.begin();
    const rings: [number, number, number, number, number][] = [[-0.16, 0.40, 0.40, 0.04, 0.95], [0.06, 0.55, 0.57, 0.06, 0.92], [0.34, 0.61, 0.65, 0.05, 0.86], [0.66, 0.60, 0.65, 0.04, 0.82], [0.92, 0.48, 0.55, 0.05, 0.80], [1.10, 0.25, 0.34, 0.09, 0.80], [1.15, 0.02, 0.05, 0.14, 0.80]];
    const v = rings.map(([k, rx, rz, z, gap]) => Array.from({ length: 15 }, (_, i) => { const a = Math.PI / 2 + gap + (i / 14) * (Math.PI * 2 - gap * 2); return s.v([Math.cos(a) * rx * h, y(k), z * h - Math.sin(a) * rz * h], i === 0 || i === 14 ? edge : i % 2 ? c : shade(c, 0.95), k < 0 ? [[B.head, 0.45], [B.chest, 0.55]] : w); }));
    for (let j = 0; j + 1 < v.length; j++) for (let i = 0; i < 14; i++) { s.tri(v[j][i], v[j][i + 1], v[j + 1][i + 1]); s.tri(v[j][i], v[j + 1][i + 1], v[j + 1][i]); }
    return;
  }
  // The long back of the mantle, wider towards the calves.
  const back: [number, number, number, RGB][] = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6, y = lerp(Y(0.55), q.hem, t); back.push([y, lerp(R * 0.96, wide(0.150), t), y > q.waistY ? wide(0.096 + b * 0.016) : Math.max(wide(0.108), wide(q.cover(y)) * 1.02), i === 0 ? lining : c]); }
  const [ly, lx, lz] = back[6];
  back.splice(6, 1, [ly + H * 0.020, lx * 0.99, lz * 0.99, c], [ly + H * 0.018, lx * 0.99, lz * 0.99, edge], [ly, lx, lz, edge]);
  sheet(back, Math.PI * 1.14, Math.PI * 1.86, 11, (y, a) => (y > q.waistY ? T(y) : q.hang(y, a)), 0.06, 0.8);
  // The stole: two bands from the neck to below the knee, each with a bar of colour at its end.
  for (const e of [-1, 1]) {
    s.begin();
    const y1 = Y(0.99), y0 = lerp(q.waistY, q.hem, 0.80), n = 9, hw = H * 0.017;
    const v = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, y = lerp(y1, y0, t), x = e * lerp(H * 0.036, H * 0.046, smooth(0, 0.3, t)), z = y > Y(0.93) ? lerp(-front(Y(0.93)) * 1.36, -wide(0.050), (y - Y(0.93)) / (Y(0.99) - Y(0.93))) : -front(y) * (y > q.waistY ? 1.36 : 1.16) - (y > Y(0.465) ? H * 0.012 : H * 0.004), a = Math.PI / 2 - e * 0.45, col = i >= n - 1 ? mix(hex('#c9a24a'), accent, 0.1) : edge;
      s.loose = t > 0.7 ? (t - 0.7) * 0.8 : 0;
      return [-1, 1].map((g) => s.v([x + g * hw, y, z], col, y > q.waistY ? T(y) : q.hang(y, a)));
    });
    s.loose = 0;
    for (let i = 0; i < n; i++) { s.tri(v[i][0], v[i + 1][0], v[i + 1][1]); s.tri(v[i][0], v[i + 1][1], v[i][1]); }
  }
}

/** Cloth folded around a small body up to the chin, with a hood behind the head. Knees and elbows only show as a rounder shape. */
function swaddle(s: Skin, look: Look, d: Dims, sk: RGB): void {
  const H = d.H, w: W = [[B.wrap, 1]], accent = hex(look.garment[1]), c = mix(LINEN, hex(look.garment[0]), 0.38), deep = shade(c, 0.80), b = look.build * 0.016;
  const ring = (y: number, rx: number, rz: number, z = 0, col: RGB = c): Ring => ({ y: H * y, rx: H * (rx + b), rz: H * (rz + b), z: H * z, w, c: col });
  const body = [ring(0.150, 0.030, 0.028, -0.026, deep), ring(0.168, 0.076, 0.070, -0.028, shade(c, 0.90)), ring(0.215, 0.110, 0.106, -0.032), ring(0.295, 0.131, 0.124, -0.032), ring(0.390, 0.134, 0.114, -0.018), ring(0.520, 0.131, 0.104, -0.006), ring(0.630, 0.128, 0.098), ring(0.690, 0.118, 0.092)];
  s.loft(body, 14, 'b', (i, a, q) => shade(q, 1 + 0.05 * Math.sin(a * 2 + i * 0.9)));
  // A thick rolled edge under the chin closes the cloth.
  s.loft([ring(0.680, 0.120, 0.094, 0, accent), ring(0.704, 0.126, 0.100, 0, accent), ring(0.722, 0.112, 0.090, 0, shade(accent, 1.12)), ring(0.726, 0.070, 0.060, 0, deep)], 14, 't');
  // The loose corner goes once around, from a shoulder to the other knee.
  const on = (y: number, a: number): P3 => {
    let i = 0;
    while (i < body.length - 2 && body[i + 1].y < H * y) i++;
    const p = body[i], q = body[i + 1], t = clamp((H * y - p.y) / (q.y - p.y), 0, 1);
    return [Math.cos(a) * lerp(p.rx, q.rx, t) * 1.02, H * y, lerp(p.z ?? 0, q.z ?? 0, t) - Math.sin(a) * lerp(p.rz, q.rz, t) * 1.02];
  };
  s.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return { p: on(lerp(0.665, 0.245, t), lerp(2.75, 0.10, t)), r: H * 0.013 * (0.7 + Math.sin(t * Math.PI) * 0.5) }; }), 6, accent, w, 0.7);
  shell(s, [ring(0.690, 0.122, 0.104, 0.010), ring(0.760, 0.134, 0.130, 0.014), ring(0.850, 0.140, 0.138, 0.014), ring(0.930, 0.134, 0.134, 0.010), ring(0.990, 0.100, 0.104, 0.006), ring(1.030, 0.022, 0.024, 0.006)], 1.12, c, accent);
  // One fist has worked itself free.
  s.ball([-H * 0.045, H * 0.715, -H * (0.100 + b)], [H * 0.022, H * 0.020, H * 0.020], sk, w, 7, 5);
}

/** Rings with an opening of the given half angle at the front. */
function shell(s: Skin, rings: readonly Ring[], gap: number, c: RGB, edge: RGB): void {
  s.begin();
  const n = 13;
  const rows = rings.map((q, i) => Array.from({ length: n }, (_, k) => {
    const g = gap * (1 + (i / rings.length) * 0.9), a = Math.PI / 2 + g + (k / (n - 1)) * (Math.PI * 2 - g * 2);
    return s.v([Math.cos(a) * q.rx, q.y, (q.z ?? 0) - Math.sin(a) * q.rz], k === 0 || k === n - 1 || i === 0 ? edge : c, q.w);
  }));
  for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k + 1 < n; k++) { s.tri(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1]); s.tri(rows[j][k], rows[j + 1][k + 1], rows[j + 1][k]); }
}

export function drape(s: Skin, rings: readonly Ring[], seg: number, w: (ring: number, a: number) => W, fold: number, seed: number): void {
  s.begin();
  const rows: number[][] = [];
  rings.forEach((q, i) => {
    const t = 1 - i / (rings.length - 1);
    s.loose = t * t * Math.min(1, fold * 22);
    const add = (c: RGB): void => {
      rows.push(Array.from({ length: seg }, (_, k) => {
        const a = (k / seg) * Math.PI * 2, m = 1 + (Math.cos(a * 7 + seed) + 1) * fold * t;
        return s.v([Math.cos(a) * q.rx * m, q.y, -Math.sin(a) * q.rz * m], c, w(i, a));
      }));
    };
    add(q.c);
    if (q.next) add(q.next);
  });
  s.loose = 0;
  for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; s.tri(rows[j][k], rows[j][n], rows[j + 1][n]); s.tri(rows[j][k], rows[j + 1][n], rows[j + 1][k]); }
}

const oval = (rx: number, ry: number, n: number, cx = 0, cy = 0): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

function face(s: Skin, look: Look, stage: PersonView['stage'], d: Dims, sk: RGB, dark: RGB): void {
  const h = d.head, r = rng(look.seed * 31 + 5);
  const big = lerp(1.22, 1, d.grown) * (0.95 + r() * 0.1) * (stage === 'elder' ? 0.90 : 1) * lerp(1, d.kin.eye, 0.4 + 0.6 * d.grown);
  const iris = hsl(look.eyeHue, 0.46, 0.36), lash = mix(hairTone(look, 'adult'), hex('#231a18'), 0.72);
  const ew = h * 0.098 * big, eh = h * 0.115 * big, tilt = (r() - 0.45) * 0.10 + d.kin.slant;
  const base = d.H - d.head;
  for (const e of [-1, 1] as const) {
    const eye = e < 0 ? B.eyeL : B.eyeR, ir = e < 0 ? B.irisL : B.irisR, br = e < 0 ? B.browL : B.browR;
    const a = Math.PI / 2 - e * Math.asin(clamp(d.eyeX / (h * 0.42), -0.95, 0.95));
    const p = headAt(d, d.eyeY / h, a);
    // The patch turns with the cheek, so that eyes still read from the side.
    const yaw = -e * 0.30;
    const at: P3 = [e * d.eyeX, base + d.eyeY, p[2] - h * 0.012];
    const W1: W = [[eye, 1]], W2: W = [[ir, 1]];
    const skew = (pts: [number, number][]): [number, number][] => pts.map(([u, y]) => [u, y - u * e * tilt]);
    s.decal(at, yaw, skew(oval(ew, eh, 14)), hex('#fbf7ee'), W1, 0);
    s.decal(at, yaw, skew(oval(ew, eh, 14).filter(([, y]) => y > eh * 0.35)), shade(hex('#d9d3cb'), 0.98), W1, h * 0.002);
    const ix = ew * 0.70, iy = eh * 0.86;
    s.decal(at, yaw, oval(ix, iy, 14), shade(iris, 0.5), W2, h * 0.004);
    s.decal(at, yaw, oval(ix * 0.86, iy * 0.88, 14), iris, W2, h * 0.006);
    s.decal(at, yaw, oval(ix * 0.62, iy * 0.34, 10, 0, -iy * 0.44), shade(iris, 1.75), W2, h * 0.007);
    s.decal(at, yaw, oval(ix * 0.40, iy * 0.46, 10, 0, iy * 0.08), hex('#15110f'), W2, h * 0.008);
    s.decal(at, yaw, oval(ix * 0.26, iy * 0.22, 8, ix * 0.32, iy * 0.42), [1, 1, 1], W2, h * 0.010);
    s.decal(at, yaw, oval(ix * 0.12, iy * 0.10, 6, -ix * 0.34, -iy * 0.34), [1, 1, 1], W2, h * 0.010);
    // Upper lash line, thicker towards the temple. Positive u is the viewer's right.
    const out = -e, top: [number, number][] = [], bot: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, ang = lerp(0.10, Math.PI - 0.10, t), u = Math.cos(ang) * ew * 1.05, y = Math.sin(ang) * eh;
      const thick = h * 0.016 * (0.6 + 0.8 * clamp((u * out) / ew + 0.4, 0, 1.3));
      top.push([u, y + thick]); bot.push([u, y - h * 0.004]);
    }
    for (let i = 0; i < 8; i++) s.decal(at, yaw, skew([bot[i], top[i], top[i + 1], bot[i + 1]]), lash, W1, h * 0.012);
    const wing: [number, number][] = [[out * ew * 1.0, eh * 0.10], [out * ew * 1.30, eh * 0.44], [out * ew * 0.92, eh * 0.50]];
    s.decal(at, yaw, skew(out > 0 ? wing : wing.reverse()), lash, W1, h * 0.012);
    s.decal(at, yaw, skew([[-ew * 0.55, -eh * 0.93], [ew * 0.55, -eh * 0.93], [ew * 0.4, -eh * 0.86], [-ew * 0.4, -eh * 0.86]]), mix(lash, sk, 0.45), W1, h * 0.010);
    // Eyebrow.
    const bt = h * lerp(0.012, 0.018 + look.beard * 0.008, d.grown), bl = ew * 1.05;
    const bp = headAt(d, (d.eyeY + h * 0.17) / h, a);
    const bc = mix(hairTone(look, stage), hex('#2a1e18'), 0.25);
    for (const [u0, u1, y0, y1, k0, k1] of [[-1, 0, -0.3, 0.35, 1, 1.1], [0, 1, 0.35, -0.3, 1.1, 0.45]] as const) {
      const q: [number, number][] = [[u0 * bl, y0 * bt * 1.4 - bt * (u0 * out < 0 ? k0 : 2 - k0)], [u1 * bl, y1 * bt * 1.4 - bt], [u1 * bl, y1 * bt * 1.4 + bt * (u1 * out > 0 ? k1 : 1)], [u0 * bl, y0 * bt * 1.4 + bt * (u0 * out > 0 ? 0.45 : 1)]];
      s.decal([e * d.eyeX, base + d.eyeY + h * (0.17 - 0.012 * d.kin.brow), bp[2] - h * (0.014 + 0.036 * d.kin.brow * smooth(0.35, 1, d.grown))], yaw, d.kin.slant ? q.map(([u, y]): [number, number] => [u, y - u * e * d.kin.slant * 1.2]) : q, bc, [[br, 1]], 0);
    }
  }
  // What a wound left: a pale line across the cheek or the brow, or a patch of tight skin where it burned.
  for (const m of look.scars ?? []) {
    const e = m.at === 'left cheek' ? -1 : m.at === 'right cheek' ? 1 : m.at === 'forehead' ? 0.4 : 0, y = m.at === 'forehead' ? 0.70 : m.at === 'chin' ? 0.09 : 0.255; if (!e && m.at !== 'chin') continue;
    const p = headAt(d, y, Math.PI / 2 - e * 0.68, 1.004), l = h * 0.115, tone = m.of === 'burn' ? mix(sk, hex('#a84b3c'), 0.42) : mix(sk, hex('#a83a34'), 0.34), k = e < 0 ? -1 : 1;
    if (m.of === 'burn') { s.decal(p, -e * 0.62, oval(h * 0.085, h * 0.070, 12), tone, [[B.head, 1]], h * 0.004); s.decal(p, -e * 0.62, oval(h * 0.050, h * 0.038, 10, h * 0.012, h * 0.008), mix(tone, hex('#f0c8b4'), 0.4), [[B.head, 1]], h * 0.007); }
    else for (const [wide, long, c, lift] of [[0.26, 1.1, mix(sk, hex('#8e2f2a'), 0.5), 0.005], [0.11, 0.98, mix(sk, hex('#f6d9c8'), 0.6), 0.008]] as const) {
      // A narrow lozenge that leans outwards from under the eye.
      const u = 0.58 * k, v = -0.81, at = (a: number, b: number): [number, number] => [l * (a * u - b * v), l * (a * v + b * u)], line = [at(-long, 0), at(0, -wide), at(long, 0), at(0, wide)];
      s.decal(p, -e * 0.62, line, c, [[B.head, 1]], h * lift);
    }
  }
  // Nose: a small wedge that throws one clean shadow.
  const HEAD: W = [[B.head, 1]], ny = 0.305 + r() * 0.02, thick = lerp(1, d.kin.nose, d.grown), nw = h * lerp(0.022, 0.032 + r() * 0.012, d.grown) * thick, nl = h * lerp(0.028, 0.05 + r() * 0.03, d.grown) * lerp(1, thick, 0.7);
  const n0 = headAt(d, ny + 0.12, Math.PI / 2), n1 = headAt(d, ny - 0.03, Math.PI / 2);
  s.begin();
  const tip = s.v([0, base + h * ny, n1[2] - nl], mix(sk, hex('#e08a70'), 0.14), HEAD), bridge = s.v([0, n0[1], n0[2] + h * 0.004], sk, HEAD);
  const lf = s.v([-nw, base + h * (ny - 0.02), n1[2] + h * 0.01], sk, HEAD), rt = s.v([nw, base + h * (ny - 0.02), n1[2] + h * 0.01], sk, HEAD);
  s.tri(tip, bridge, rt); s.tri(tip, lf, bridge);
  s.begin();
  const t2 = s.v([0, base + h * ny, n1[2] - nl], dark, HEAD), l2 = s.v([-nw, base + h * (ny - 0.02), n1[2] + h * 0.01], dark, HEAD), r2 = s.v([nw, base + h * (ny - 0.02), n1[2] + h * 0.01], dark, HEAD);
  s.tri(t2, r2, l2);
  // Lips are one curved line. Its bone scales it from a smile through flat to a frown.
  const my = 0.185, mz = headAt(d, my, Math.PI / 2)[2] - h * 0.008, mw = h * 0.088, lipc = mix(shade(sk, 0.52), hex('#8c3a34'), 0.45);
  for (let i = 0; i < 8; i++) {
    const u0 = -1 + i / 4, u1 = -1 + (i + 1) / 4, c = (u: number): number => (u * u - 0.35) * h * 0.040, k = (u: number): number => h * 0.0075 * (1.15 - Math.abs(u) * 0.55);
    s.decal([0, base + h * my, mz + h * 0.012 * ((u0 + u1) / 2) ** 2], 0, [[u0 * mw, c(u0) - k(u0)], [u1 * mw, c(u1) - k(u1)], [u1 * mw, c(u1) + k(u1)], [u0 * mw, c(u0) + k(u0)]], lipc, [[B.lips, 1]], 0);
  }
  const mo: P3 = [0, base + h * 0.175, mz];
  s.decal(mo, 0, oval(h * 0.066, h * 0.066, 14), hex('#5a1f22'), [[B.mouth, 1]], h * 0.002);
  s.decal(mo, 0, oval(h * 0.046, h * 0.030, 10, 0, -h * 0.030), hex('#d0716a'), [[B.mouth, 1]], h * 0.004);
  s.decal(mo, 0, [[-h * 0.042, h * 0.040], [h * 0.042, h * 0.040], [h * 0.034, h * 0.054], [-h * 0.034, h * 0.054]], hex('#f6efe4'), [[B.mouth, 1]], h * 0.004);
  if (stage === 'elder') {
    // Two soft folds and a crease under each eye.
    for (const e of [-1, 1]) {
      const p = headAt(d, 0.26, Math.PI / 2 - e * 0.42);
      s.decal([p[0], p[1], p[2] - h * 0.008], -e * 0.36, [[-h * 0.006, -h * 0.05], [h * 0.006, -h * 0.05], [e * -h * 0.022 + h * 0.004, h * 0.045], [e * -h * 0.022 - h * 0.004, h * 0.045]], shade(sk, 0.78 + 0.22 * (1 - d.kin.wrinkle)), HEAD);
      const q = headAt(d, 0.335, Math.PI / 2 - e * 0.48);
      s.decal([q[0], q[1], q[2] - h * 0.008], -e * 0.36, [[-h * 0.055, -h * 0.004], [h * 0.055, -h * 0.004], [h * 0.045, h * 0.004], [-h * 0.045, h * 0.004]], shade(sk, 0.82 + 0.18 * (1 - d.kin.wrinkle)), HEAD);
    }
  }
}

function hair(s: Skin, look: Look, stage: PersonView['stage'], d: Dims, under?: Suit['head']): void {
  const h = d.head, c = hairTone(look, stage), lite = mix(shade(c, 1.28), hex('#c98a4a'), 0.12), deep = shade(c, 0.74);
  const r = rng(look.seed * 101 + look.hairStyle * 7);
  const HEAD: W = [[B.head, 1]], TAIL: W = [[B.tail, 1]];
  const style = stage === 'infant' ? 8 : ((Math.floor(look.hairStyle) % 8) + 8) % 8;
  const at = (y: number, a: number, g = 1.05): P3 => headAt(d, y, a, g);
  /** Close cap whose lower edge follows a hairline: higher over the face, low at the nape. */
  const cap = (front: number, side: number, back: number, g: number, col: RGB): void => {
    s.begin();
    const n = 20, m = 6;
    const line = (a: number): number => {
      const f = Math.sin(a);
      return f > 0 ? lerp(side, front, smooth(0.25, 0.85, f)) : lerp(side, back, smooth(0, 0.8, -f));
    };
    const rows = Array.from({ length: m }, (_, j) => Array.from({ length: n }, (_v, k) => {
      const a = (k / n) * Math.PI * 2, y = lerp(line(a), 0.985, (j / (m - 1)) ** 0.8);
      return s.v(at(y, a, g + 0.02 * Math.sin((j / (m - 1)) * Math.PI)), j === 0 ? shade(col, 0.82) : mix(col, lite, (j / m) * 0.35), HEAD);
    }));
    for (let j = 0; j + 1 < m; j++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; s.tri(rows[j][k], rows[j][q], rows[j + 1][q]); s.tri(rows[j][k], rows[j + 1][q], rows[j + 1][k]); }
    const top = s.v([0, d.H + (g - 1) * h * 0.5 + h * 0.012, 0], lite, HEAD);
    for (let k = 0; k < n; k++) s.tri(top, rows[m - 1][k], rows[m - 1][(k + 1) % n]);
  };
  /** Tapered tuft from a root on the scalp through a bend to a point. */
  const lock = (p0: P3, p1: P3, p2: P3, w: number, w8: W = HEAD, col = c): void => {
    const q = (t: number): P3 => [0, 1, 2].map((i) => (1 - t) ** 2 * p0[i] + 2 * t * (1 - t) * p1[i] + t * t * p2[i]) as unknown as P3;
    s.loose = 0.7;
    s.tube([{ p: p0, r: w * 0.8 }, { p: q(0.35), r: w }, { p: q(0.7), r: w * 0.62 }, { p: p2, r: 0 }], 5, [shade(col, 0.88), col, mix(col, lite, 0.5), lite], w8, 0.6);
    s.loose = 0;
  };
  const fringe = (n: number, y: number, len: number, w: number, part = 0): void => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1), a = lerp(0.55, Math.PI - 0.55, t), root = at(y + 0.07, a, 1.06);
      const dir = (t - 0.5 - part) * 0.34, l = len * (0.78 + r() * 0.5);
      const tip = at(y - l, a - dir, 1.10), mid = at(y - l * 0.3, a - dir * 0.3, 1.19);
      lock(root, mid, tip, h * w * (0.85 + r() * 0.3));
    }
  };
  const curtain = (bottom: number, gap: number, g: number, flareOut: number, sway: boolean): void => {
    // Hanging hair around the sides and back, open at the face.
    s.begin();
    const n = 15, m = 6, rows: number[][] = [];
    for (let j = 0; j < m; j++) {
      const t = j / (m - 1), y = lerp(bottom, 0.66, t);
      s.loose = (1 - t) ** 1.4;
      rows.push(Array.from({ length: n }, (_, k) => {
        const a = Math.PI / 2 + gap + (k / (n - 1)) * (Math.PI * 2 - gap * 2);
        const p = at(Math.max(0.30, y), a, g + 0.03 * Math.sin(k * 2.1 + look.seed) * (1 - t));
        const lowY = d.H - h + y * h, o = 1 + flareOut * (1 - t);
        const w: W = sway && y < 0.1 ? [[B.head, 0.45], [B.chest, 0.55]] : HEAD;
        return s.v([p[0] * o, lowY, p[2] * o + (y < 0.1 ? h * 0.03 : 0)], j === 0 ? deep : mix(c, lite, t * 0.3 + (k % 3 === 0 ? 0.14 : 0)), w);
      }));
    }
    s.loose = 0;
    for (let j = 0; j + 1 < m; j++) for (let k = 0; k + 1 < n; k++) { s.tri(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1]); s.tri(rows[j][k], rows[j + 1][k + 1], rows[j + 1][k]); }
  };

  if (under) { cap(0.70, 0.36, 0.14, 1.04, c); if (style === 3 || style === 5) curtain(-0.12, 1.15, 1.05, 0.03, true); } else if (look.over === 'hood') { cap(0.80, 0.44, 0.24, 1.03, c); fringe(6, 0.80, 0.18, 0.09); } else switch (style) {
    case 0: // tousled crop
      cap(0.76, 0.50, 0.24, 1.06, c);
      fringe(6, 0.80, 0.18, 0.095);
      for (let i = 0; i < 20; i++) {
        const a = r() * Math.PI * 2, y = 0.62 + r() * 0.36, p = at(y, a, 1.05), o = 1.24 + r() * 0.16, up = h * (0.05 + r() * 0.13);
        lock(p, [p[0] * 1.16, p[1] + up * 0.9, p[2] * 1.16], [p[0] * o + (r() - 0.5) * h * 0.2, p[1] + up - (Math.sin(a) < -0.3 ? h * 0.12 : 0), p[2] * o], h * (0.075 + r() * 0.035));
      }
      break;
    case 1: // blunt bob
      cap(0.80, 0.42, 0.20, 1.07, c);
      curtain(0.06, 0.82, 1.12, 0.05, false);
      fringe(8, 0.80, 0.21, 0.085);
      break;
    case 2: // high bun with loose strands
      cap(0.77, 0.44, 0.22, 1.05, c);
      s.ball([0, d.H + h * 0.10, h * 0.20], [h * 0.19, h * 0.17, h * 0.19], c, HEAD, 9, 6, lite);
      s.tube([{ p: [0, d.H - h * 0.03, h * 0.14], r: h * 0.13 }, { p: [0, d.H + h * 0.02, h * 0.17], r: h * 0.13 }], 8, mix(hex(look.garment[1]), deep, 0.2), HEAD);
      for (const e of [-1, 1]) { const p = at(0.70, e < 0 ? 2.45 : 0.69, 1.06); lock(p, [p[0] * 1.18, p[1] - h * 0.24, p[2] * 1.10], [p[0] * 1.05, p[1] - h * 0.55, p[2] * 1.06], h * 0.05); }
      fringe(5, 0.79, 0.14, 0.085, 0.3);
      break;
    case 3: // long and straight
      cap(0.80, 0.44, 0.20, 1.07, c);
      curtain(-0.95, 0.90, 1.11, 0.10, true);
      fringe(6, 0.82, 0.18, 0.09, -0.24);
      break;
    case 4: { // ponytail on its own bone
      cap(0.77, 0.46, 0.26, 1.05, c);
      fringe(5, 0.80, 0.20, 0.09, 0.22);
      const y = d.H - h + h * 0.70, z = h * 0.43;
      s.tube([{ p: [0, y, z - h * 0.05], r: h * 0.085 }, { p: [0, y + h * 0.03, z + h * 0.05], r: h * 0.09 }], 7, hex(look.garment[1]), TAIL);
      s.tube([{ p: [0, y + h * 0.03, z + h * 0.03], r: h * 0.09 }, { p: [0, y + h * 0.06, z + h * 0.22], r: h * 0.155 }, { p: [0, y - h * 0.22, z + h * 0.34], r: h * 0.165 }, { p: [0, y - h * 0.62, z + h * 0.30], r: h * 0.125 }, { p: [0, y - h * 1.0, z + h * 0.20], r: 0 }], 7, [deep, c, mix(c, lite, 0.35), c, lite], TAIL);
      break;
    }
    case 5: // two braids over the shoulders
      cap(0.78, 0.40, 0.20, 1.06, c);
      fringe(7, 0.81, 0.17, 0.08, 0);
      for (const e of [-1, 1]) for (let i = 0; i < 7; i++) {
        const t = i / 6, w: W = d.kin.build > 0.3 ? [[B.head, (1 - t) ** 2], [B.chest, 1 - (1 - t) ** 2]] : t < 0.35 ? HEAD : [[B.head, 0.35], [B.chest, 0.65]];
        // On a broad chest they lie further out and in front.
        const y = d.H - h * (0.74 + t * 0.92), out = d.kin.build > 0.3 && y < d.shoulderY + h * 0.12 ? -d.H * (0.062 + d.build * 0.014) * 1.12 - h * 0.05 : Infinity;
        s.ball([e * h * (0.46 + t * 0.10 + (i % 2) * 0.012), y, Math.min(h * (0.06 - t * 0.34), out)], [h * (0.095 - t * 0.022), h * 0.105, h * (0.09 - t * 0.02)], i % 2 ? mix(c, lite, 0.3) : c, w, 7, 4, lite);
        if (i === 6) s.ball([e * h * 0.56, d.H - h * 1.72, Math.min(-h * 0.29, out)], [h * 0.05, h * 0.045, h * 0.05], hex(look.garment[1]), [[B.chest, 1]], 6, 3);
      }
      break;
    case 6: // shaved sides, tall sweep
      cap(0.80, 0.46, 0.24, 1.025, mix(c, skinTone(look), 0.42));
      for (let i = 0; i < 15; i++) {
        const t = i / 14, x = (r() - 0.5) * 0.44, y = 0.80 + Math.sin(t * Math.PI) * 0.18, z = lerp(-0.36, 0.40, t);
        const p: P3 = [x * h, d.H - h + y * h, z * h];
        lock(p, [p[0] * 1.2, p[1] + h * (0.30 - t * 0.08), p[2] - h * 0.02], [p[0] * 1.3 + h * 0.05, p[1] + h * (0.26 - t * 0.12), p[2] + h * (0.24 + r() * 0.1)], h * 0.105);
      }
      break;
    case 7: // curls
      cap(0.77, 0.44, 0.22, 1.05, deep);
      for (let i = 0; i < 34; i++) {
        const a = i * 2.39996, u = 1 - (i / 34) * 1.05, y = clamp(0.36 + u * 0.66, 0.30, 1), f = Math.sin(a);
        if (f > 0.45 && y < 0.80) continue;
        const p = at(y, a, 1.12), q = h * (0.125 + r() * 0.05);
        s.ball([p[0] * 1.03, p[1] + h * 0.03, p[2] * 1.03], [q, q * 0.95, q], mix(c, deep, r() * 0.4), HEAD, 6, 4, lite);
      }
      break;
    default: // the first wisp
      cap(0.86, 0.72, 0.50, 1.02, mix(c, skinTone(look), 0.35));
      lock([0, d.H - h * 0.02, -h * 0.08], [h * 0.03, d.H + h * 0.14, -h * 0.10], [h * 0.09, d.H + h * 0.07, -h * 0.20], h * 0.05);
  }
  if (look.crown) {
    // A plain band with eight points, set over whatever hair there is.
    s.begin();
    const gold = hex('#d8ac3f'), n = 32, line = (g: number, y: (k: number) => number, col: RGB): number[] => Array.from({ length: n }, (_, k) => { const p = at(0.80, (k / n) * Math.PI * 2, g); return s.v([p[0], d.H - h + y(k) * h, p[2]], col, HEAD); });
    const rim = (k: number): number => (k % 4 === 0 ? 1.16 : k % 4 === 2 ? 0.99 : 1.06), rows = [line(1.19, () => 0.80, shade(gold, 0.72)), line(1.22, () => 0.90, gold), line(1.26, rim, shade(gold, 1.2)), line(1.21, rim, shade(gold, 0.8)), line(1.16, () => 0.82, shade(gold, 0.55))];
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; s.tri(rows[j]![k]!, rows[j]![q]!, rows[j + 1]![q]!); s.tri(rows[j]![k]!, rows[j + 1]![q]!, rows[j + 1]![k]!); }
    for (let k = 0; k < 4; k++) { const p = at(0.80, Math.PI / 4 + (k * Math.PI) / 2, 1.24); s.ball([p[0], d.H - h * 0.14, p[2]], [h * 0.035, h * 0.035, h * 0.035], hex(k % 2 ? '#7f2f4a' : '#2f5f7f'), HEAD, 6, 4); }
  }
  const beard = stage === 'adult' || stage === 'elder' ? look.beard * Math.min(1, d.kin.beard) : 0;
  if (beard > 0.25 && d.kin.beard > 1.4) long(s, look, d, stage === 'elder' ? 1.15 : 1, c, lite, deep);
  if (beard > 0.12) {
    s.begin();
    const n = 11, low = lerp(0.02, -0.20, beard), rows: number[][] = [];
    for (let j = 0; j < 4; j++) {
      const t = j / 3;
      rows.push(Array.from({ length: n }, (_, k) => {
        const a = lerp(0.02, Math.PI - 0.02, k / (n - 1)), f = Math.sin(a);
        const y = lerp(low * f + 0.05, lerp(0.40, 0.155, smooth(0.2, 0.75, f)), t), p = headAt(d, Math.max(0.02, y), a, 1.05 + beard * 0.06 * Math.sin(t * Math.PI));
        return s.v([p[0], d.H - h + y * h, p[2] - (y < 0.02 ? h * 0.02 : 0)], j === 0 ? deep : mix(c, lite, t * 0.3), HEAD);
      }));
    }
    for (let j = 0; j < 3; j++) for (let k = 0; k + 1 < n; k++) { s.tri(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1]); s.tri(rows[j][k], rows[j + 1][k + 1], rows[j + 1][k]); }
    if (beard > 0.3) for (const e of [-1, 1]) {
      const p = headAt(d, 0.235, Math.PI / 2, 1.06);
      lock([0, p[1], p[2]], [e * h * 0.09, p[1] + h * 0.015, p[2] - h * 0.015], [e * h * 0.17, p[1] - h * 0.05, p[2] + h * 0.07], h * 0.032);
    }
  }
}
/** A beard that is somebody's pride: it hangs over the chest, bound once or plaited into two. */
function long(s: Skin, look: Look, d: Dims, more: number, c: RGB, lite: RGB, deep: RGB): void {
  const h = d.head, base = d.H - h, len = h * 0.42 * (d.kin.beard - 0.8) * (0.55 + 0.45 * look.beard) * more, ring = mix(hex('#b98d3e'), hex(look.garment[1]), 0.2), way = Math.floor(look.seed) % 3, chest = -d.H * (0.062 + d.build * 0.014) * 1.05;
  const z = (t: number): number => lerp(-h * 0.27, Math.min(-h * 0.30, chest - h * 0.04), smooth(0, 0.6, t)), w = (t: number): W => (t < 0.25 ? [[B.head, 1]] : [[B.head, lerp(0.75, 0.30, t)], [B.chest, lerp(0.25, 0.70, t)]]), y = (t: number): number => base + h * 0.10 - len * t;
  s.loose = 0.25;
  if (way < 2) {
    const end = way ? 0.62 : 0.80;
    s.tube([0, 0.2, 0.45, end].map((t, i) => ({ p: [0, y(t), z(t)] as P3, r: h * [0.34, 0.40, 0.35, way ? 0.17 : 0.13][i]!, w: w(t) })), 9, [c, mix(c, lite, 0.25), c, deep], w(0), 0.46, [1, 0, 0]);
    s.tube([{ p: [0, y(end - 0.03), z(end)], r: h * 0.15 }, { p: [0, y(end + 0.05), z(end)], r: h * 0.15 }], 8, ring, w(end), 0.8, [1, 0, 0]);
    s.tube([{ p: [0, y(end + 0.03), z(end)], r: h * 0.13 }, { p: [0, y(end + 0.18), z(1)], r: h * 0.16 }, { p: [0, y(end + 0.36), z(1)], r: 0 }], 7, [c, mix(c, lite, 0.4), lite], w(1), 0.7, [1, 0, 0]);
  } else {
    s.tube([0, 0.2, 0.42].map((t, i) => ({ p: [0, y(t), z(t)] as P3, r: h * [0.34, 0.40, 0.31][i]!, w: w(t) })), 9, [c, mix(c, lite, 0.25), deep], w(0), 0.55, [1, 0, 0]);
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const t = 0.40 + i * 0.13; s.ball([e * h * (0.13 + i * 0.012), y(t), z(t) - h * 0.02], [h * (0.105 - i * 0.012), h * 0.10, h * (0.085 - i * 0.008)], i === 3 ? ring : i % 2 ? mix(c, lite, 0.35) : c, w(t), 7, 4, i === 3 ? shade(ring, 1.2) : lite); }
  }
  s.loose = 0;
}
