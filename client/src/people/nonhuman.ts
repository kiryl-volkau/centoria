import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Anim, PersonView, Posture } from '../../../shared/scene.ts';
import type { MoveLook } from '../../../shared/semblance.ts';
import { fcopy, fmove, frotX, frotY, frotZ, fset, type Frame } from '../gfx/frame.ts';
import { hex, lerp, mix, rng, shade, type P3, type RGB } from '../gfx/geo.ts';
import { ANIMALS } from './animals.ts';
import { beast } from './beasts.ts';
import { monster } from './monster.ts';
import { Skin } from './body.ts';
import type { Plan } from './turning.ts';

export interface OtherCtx { t: number; phase: number; speed: number; down: boolean; talking: boolean; look: number; cast: number; seed: number; anim: Anim; posture: Posture; since: number; dt: number; /** Somebody it knows stands close. */ near: boolean; /** Something only an ability can do. */ act?: { move: string; u: number; w: number; keys: MoveLook } | null; /** 0 on the ground to 1 in the air. */ air?: number }
/** A figure with its own bones. Frames are written in body space, as for people. */
export interface OtherRig { data: VertexData; rest: P3[]; H: number; stride?(speed: number): number; pose(c: OtherCtx, out: Frame[]): void; /** Which part is what, for when it turns into another body. */ plan?: Plan }

const off = (o: Frame, from: Frame, a: P3, b: P3): Frame => { fcopy(o, from); return fmove(o, b[0] - a[0], b[1] - a[1], b[2] - a[2]); };

/** A tall robed figure that reads as weathered stone. It glides; nothing under the hem ever shows. */
function warden(v: PersonView): OtherRig {
  const H = Math.max(1.2, v.height), r = rng(v.look.seed + 11), s = new Skin();
  const stone = mix(hex('#8d9490'), hex('#6f7a80'), r()), deep = shade(stone, 0.62), moss = hex('#7c8d4c'), pale = mix(stone, hex('#e8e0cc'), 0.55);
  const BASE = 0, BODY = 1, HEAD = 2, AL = 3, AR = 4, HEM = 5;
  const rest: P3[] = [[0, 0, 0], [0, H * 0.45, 0], [0, H * 0.80, -H * 0.012], [-H * 0.125, H * 0.735, 0], [H * 0.125, H * 0.735, 0], [0, H * 0.22, 0]];
  const flute = (_i: number, a: number): number => 1 + Math.abs(Math.sin(a * 6.5)) * 0.055;
  const tint = (i: number, a: number, c: RGB): RGB => mix(shade(c, 0.86 + Math.abs(Math.sin(a * 6.5)) * 0.18), moss, i < 2 ? 0.30 * Math.max(0, Math.sin(a * 3 + 1)) : 0);
  s.loft([
    { y: 0.004 * H, rx: H * 0.155, rz: H * 0.145, z: H * 0.012, w: [[HEM, 1]], c: deep },
    { y: H * 0.05, rx: H * 0.142, rz: H * 0.130, z: H * 0.008, w: [[HEM, 1]], c: stone },
    { y: H * 0.22, rx: H * 0.112, rz: H * 0.100, w: [[HEM, 0.6], [BASE, 0.4]], c: stone },
    { y: H * 0.42, rx: H * 0.094, rz: H * 0.082, w: [[BASE, 0.4], [BODY, 0.6]], c: shade(stone, 1.05) },
    { y: H * 0.60, rx: H * 0.098, rz: H * 0.080, w: [[BODY, 1]], c: shade(stone, 1.08) },
    { y: H * 0.74, rx: H * 0.104, rz: H * 0.070, w: [[BODY, 1]], c: shade(stone, 1.1) },
    { y: H * 0.80, rx: H * 0.045, rz: H * 0.045, w: [[BODY, 1]], c: deep },
  ], 20, 'bt', tint, flute);
  // Overlapping slabs across the shoulders.
  for (let i = 0; i < 3; i++) {
    const y = H * (0.775 - i * 0.045), k = 1 + i * 0.13;
    s.loft([
      { y: y - H * 0.035, rx: H * 0.108 * k, rz: H * 0.082 * k, w: [[BODY, 1]], c: shade(stone, 0.92 - i * 0.05) },
      { y, rx: H * 0.098 * k, rz: H * 0.074 * k, w: [[BODY, 1]], c: shade(stone, 1.12 - i * 0.05), next: mix(stone, moss, 0.45 - i * 0.1) },
      { y: y + H * 0.008, rx: H * 0.070 * k, rz: H * 0.052 * k, w: [[BODY, 1]], c: mix(stone, moss, 0.5 - i * 0.12) },
    ], 9, 't');
  }
  // A single band of pale inlay down the front.
  for (let i = 0; i < 6; i++) { const y = H * (0.18 + i * 0.075), w = H * 0.010, z = -H * lerp(0.112, 0.086, i / 5); s.decal([0, y, z], 0, [[-w, -w * 1.7], [w, -w * 1.7], [w, w * 1.7], [-w, w * 1.7]], pale, i < 2 ? [[HEM, 0.6], [BASE, 0.4]] : [[BODY, 1]], H * 0.004); }
  for (const e of [-1, 1] as const) {
    const A = e < 0 ? AL : AR, x = e * H * 0.125;
    s.tube([
      { p: [x * 0.86, H * 0.752, 0], r: H * 0.036 }, { p: [x * 1.05, H * 0.66, -H * 0.014], r: H * 0.040 }, { p: [x * 0.98, H * 0.56, -H * 0.055], r: H * 0.048 }, { p: [x * 0.70, H * 0.49, -H * 0.105], r: H * 0.058 },
    ], 8, [shade(stone, 1.1), stone, stone, deep], [[A, 1]]);
    s.tube([{ p: [x * 0.70, H * 0.495, -H * 0.104], r: H * 0.016 }, { p: [x * 0.48, H * 0.480, -H * 0.140], r: H * 0.017 }, { p: [x * 0.30, H * 0.470, -H * 0.158], r: H * 0.006 }], 6, pale, [[A, 1]]);
  }
  // Head: a smooth upright stone under a cowl, with two still, pale eyes.
  s.loft([
    { y: H * 0.795, rx: H * 0.030, rz: H * 0.032, w: [[HEAD, 1]], c: deep },
    { y: H * 0.835, rx: H * 0.043, rz: H * 0.046, w: [[HEAD, 1]], c: pale },
    { y: H * 0.890, rx: H * 0.048, rz: H * 0.050, w: [[HEAD, 1]], c: pale },
    { y: H * 0.945, rx: H * 0.043, rz: H * 0.046, w: [[HEAD, 1]], c: pale },
    { y: H * 0.985, rx: H * 0.022, rz: H * 0.026, w: [[HEAD, 1]], c: shade(pale, 0.95) },
  ], 12, 'bt');
  s.begin();
  const n = 11, rows = [0.80, 0.86, 0.93, 0.985, 1.02].map((y, j) => Array.from({ length: n }, (_, k) => {
    const g = 0.62 - j * 0.05, a = Math.PI / 2 + g + (k / (n - 1)) * (Math.PI * 2 - g * 2), R = H * [0.066, 0.064, 0.060, 0.044, 0.006][j];
    return s.v([Math.cos(a) * R, y * H, -Math.sin(a) * R + H * (0.006 + j * 0.004)], mix(shade(stone, 1.04), moss, j > 2 ? 0.4 : 0.08), [[HEAD, 1]]);
  }));
  for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k + 1 < n; k++) { s.tri(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1]); s.tri(rows[j][k], rows[j + 1][k + 1], rows[j + 1][k]); }
  for (const e of [-1, 1]) s.decal([e * H * 0.018, H * 0.900, -H * 0.0475], -e * 0.3, Array.from({ length: 8 }, (_, i): [number, number] => { const a = (i / 8) * 6.2832; return [Math.cos(a) * H * 0.0085, Math.sin(a) * H * 0.0042]; }), hex('#2b3638'), [[HEAD, 1]], H * 0.003);
  s.decal([0, H * 0.862, -H * 0.0485], 0, [[-H * 0.002, -H * 0.018], [H * 0.002, -H * 0.018], [H * 0.002, H * 0.010], [-H * 0.002, H * 0.010]], shade(pale, 0.6), [[HEAD, 1]], H * 0.002);
  return {
    data: s.data(), rest, H,
    pose(c, out) {
      const glide = Math.min(1, c.speed / 1.2), sway = Math.sin(c.t * 0.55 + c.seed) * 0.012;
      const base = fset(out[BASE], 0, Math.sin(c.t * 0.7 + c.seed) * H * 0.002, 0);
      if (c.down) { frotX(base, Math.PI / 2); fmove(base, 0, -H * 0.4, -H * 0.09); }
      off(out[HEM], base, rest[BASE], rest[HEM]);
      // The hem trails behind the movement.
      frotX(out[HEM], -glide * 0.10 + Math.sin(c.t * 1.7) * 0.012 * glide);
      const body = off(out[BODY], base, rest[BASE], rest[BODY]);
      frotX(body, -glide * 0.05 - sway); frotZ(body, sway);
      const head = off(out[HEAD], body, rest[BODY], rest[HEAD]);
      frotY(head, c.look); frotX(head, sway * 1.5 - (c.talking ? 0.05 + Math.sin(c.t * 1.4) * 0.03 : 0.03));
      for (const [i, e] of [[AL, -1], [AR, 1]] as const) {
        const a = off(out[i], body, rest[BODY], rest[i]);
        frotX(a, c.cast * 0.75 + (c.talking && e > 0 ? 0.16 + Math.sin(c.t * 1.1) * 0.08 : 0)); frotZ(a, e * (0.02 + c.cast * 0.35));
      }
    },
  };
}

/** Something small that belongs to the forest floor. */
function creature(v: PersonView): OtherRig {
  const H = Math.max(0.18, v.height), r = rng(v.look.seed + 23), s = new Skin();
  const moss = mix(hex('#6f8a48'), hex('#8a7a4d'), r()), dark = hex('#3b3a32'), bone = hex('#ded3b8');
  const BODY = 0, HEAD = 1, LEG = 2, TAIL = 8;
  const rest: P3[] = [[0, H * 0.52, 0], [0, H * 0.62, -H * 0.30]];
  for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1, z = (Math.floor(i / 2) - 1) * 0.26; rest.push([e * H * 0.20, H * 0.46, z * H]); }
  rest.push([0, H * 0.55, H * 0.36]);
  s.ball([0, H * 0.56, H * 0.04], [H * 0.27, H * 0.22, H * 0.38], shade(moss, 0.72), [[BODY, 1]], 10, 6, shade(moss, 1.25));
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, u = r() * 0.8; s.ball([Math.cos(a) * H * 0.18 * u, H * (0.72 + 0.05 * (1 - u)), H * 0.04 + Math.sin(a) * H * 0.26 * u], [H * 0.07, H * 0.045, H * 0.07], moss, [[BODY, 1]], 6, 3, mix(moss, hex('#c9c680'), 0.5)); }
  // Two small caps growing on its back.
  for (const [x, z, k] of [[0.07, 0.12, 1], [-0.06, 0.2, 0.7]]) {
    s.tube([{ p: [x * H, H * 0.74, z * H], r: H * 0.018 * k }, { p: [x * H, H * (0.74 + 0.10 * k), z * H], r: H * 0.014 * k }], 5, bone, [[BODY, 1]]);
    s.ball([x * H, H * (0.74 + 0.11 * k), z * H], [H * 0.065 * k, H * 0.035 * k, H * 0.065 * k], hex('#a4533c'), [[BODY, 1]], 8, 4, hex('#c97a52'));
  }
  const h = rest[HEAD];
  s.ball([0, h[1], h[2] - H * 0.10], [H * 0.155, H * 0.135, H * 0.14], shade(bone, 0.86), [[HEAD, 1]], 10, 6, bone);
  for (const e of [-1, 1]) {
    s.decal([e * H * 0.062, h[1] + H * 0.012, h[2] - H * 0.218], -e * 0.32, Array.from({ length: 10 }, (_, i): [number, number] => { const a = (i / 10) * 6.2832; return [Math.cos(a) * H * 0.030, Math.sin(a) * H * 0.040]; }), dark, [[HEAD, 1]], H * 0.01);
    s.decal([e * H * 0.062, h[1] + H * 0.012, h[2] - H * 0.218], -e * 0.32, Array.from({ length: 6 }, (_, i): [number, number] => { const a = (i / 6) * 6.2832; return [H * 0.010 + Math.cos(a) * H * 0.008, H * 0.016 + Math.sin(a) * H * 0.009]; }), hex('#f3ecd2'), [[HEAD, 1]], H * 0.018);
    s.tube([{ p: [e * H * 0.06, h[1] + H * 0.10, h[2] - H * 0.08], r: H * 0.016 }, { p: [e * H * 0.12, h[1] + H * 0.24, h[2] - H * 0.05], r: H * 0.011 }, { p: [e * H * 0.10, h[1] + H * 0.36, h[2] - H * 0.10], r: 0 }], 5, hex('#6b5138'), [[HEAD, 1]]);
    s.tube([{ p: [e * H * 0.11, h[1] + H * 0.22, h[2] - H * 0.055], r: H * 0.010 }, { p: [e * H * 0.20, h[1] + H * 0.30, h[2] - H * 0.03], r: 0 }], 4, hex('#6b5138'), [[HEAD, 1]]);
  }
  for (let i = 0; i < 6; i++) {
    const p = rest[LEG + i], e = i % 2 ? 1 : -1;
    s.tube([{ p, r: H * 0.028 }, { p: [p[0] + e * H * 0.13, H * 0.36, p[2] * 1.12], r: H * 0.020 }, { p: [p[0] + e * H * 0.15, H * 0.12, p[2] * 1.22], r: H * 0.014 }, { p: [p[0] + e * H * 0.17, 0, p[2] * 1.28 - H * 0.02], r: H * 0.020 }], 5, [shade(moss, 0.7), dark, dark, shade(dark, 0.8)], [[LEG + i, 1]]);
  }
  const t = rest[TAIL];
  s.tube([{ p: t, r: H * 0.07 }, { p: [0, t[1] + H * 0.05, t[2] + H * 0.14], r: H * 0.05 }, { p: [0, t[1] + H * 0.16, t[2] + H * 0.22], r: 0 }], 6, [shade(moss, 0.85), moss, mix(moss, hex('#c9c680'), 0.5)], [[TAIL, 1]]);
  return {
    data: s.data(), rest, H,
    pose(c, out) {
      const go = Math.min(1, c.speed / 0.25), w = c.phase * 6.2832;
      const body = fset(out[BODY], 0, rest[BODY][1] + Math.sin(c.t * 1.9 + c.seed) * H * 0.008 + Math.abs(Math.sin(w)) * H * 0.02 * go - (c.down ? H * 0.28 : 0), 0);
      frotZ(body, c.down ? 0.5 : Math.sin(w) * 0.05 * go);
      const head = off(out[HEAD], body, rest[BODY], rest[HEAD]);
      // Long stillness, then a quick tilt.
      const tilt = Math.sin(c.t * 0.37 + c.seed) > 0.75 ? 0.32 : 0;
      frotY(head, c.look); frotZ(head, tilt); frotX(head, c.down ? -0.4 : Math.sin(c.t * 0.9) * 0.05);
      for (let i = 0; i < 6; i++) {
        const l = off(out[LEG + i], body, rest[BODY], rest[LEG + i]), q = w + (i % 2 ? 0 : Math.PI) + Math.floor(i / 2) * 1.9;
        frotX(l, Math.sin(q) * 0.38 * go); frotZ(l, (i % 2 ? 1 : -1) * (Math.max(0, Math.cos(q)) * 0.26 * go + (c.down ? 0.9 : 0)));
      }
      frotX(off(out[TAIL], body, rest[BODY], rest[TAIL]), Math.sin(c.t * 1.3 + c.seed) * 0.12);
    },
  };
}

export const buildOther = (v: PersonView): OtherRig => (beast(v) ?? monster(v) ?? (v.nonhuman && ANIMALS[v.nonhuman]?.(v)) ?? (v.nonhuman === 'creature' ? creature(v) : warden(v)));
