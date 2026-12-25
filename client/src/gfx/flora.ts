import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { COVER, type PlantView } from '../../../shared/scene.ts';
import { CHUNK_SIZE, CHUNK_VERTS, type Id } from '../../../shared/units.ts';
import { scatter } from './batch.ts';
import { clamp, detail, Geo, hex, mix, rng, seedOf, shade, shape, type P3, type RGB } from './geo.ts';
import { BOUGH, env, type Materials } from './materials.ts';
import type { Sky } from './sky.ts';
import type { Chunk, Terrain } from './terrain.ts';
import { greenAt } from './beyond.ts';
import { Wild } from './wild.ts';
import type { Growth } from '../../../shared/wide.ts';

const BARK = [hex('#7a4b33'), hex('#6b412d'), hex('#88573b'), hex('#5f3a29')];
const NEEDLE = [hex('#2f4a3a'), hex('#3a5a3d'), hex('#49693c'), hex('#5e7d3e')];

/** Trunk and stacked boughs; each bough is a folded plate that droops at the tip. */
function pine(seed: number, far: boolean): Geo {
  const g = new Geo();
  const r = rng(seed);
  const H = 9.2 + r() * 1.6, seg = far ? 5 : 7;
  const lean = (r() - 0.5) * 0.3;
  const at = (t: number): P3 => [lean * t * t, H * t, lean * 0.4 * t];
  for (let i = 0; i < (far ? 1 : 3); i++) {
    const a = at(i / (far ? 1 : 3) * 0.92), b = at((i + 1) / (far ? 1 : 3) * 0.92);
    const k = far ? 1 : 3;
    g.rod(a, b, 0.24 * (1 - (i / k) * 0.8) + 0.03, 0.24 * (1 - ((i + 1) / k) * 0.8) + 0.03, seg, BARK[i % 4]);
  }
  if (!far) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + r(); g.poly([[Math.cos(a - 0.35) * 0.2, 0.5, -Math.sin(a - 0.35) * 0.2], [Math.cos(a) * 0.56, -0.12, -Math.sin(a) * 0.56], [Math.cos(a + 0.35) * 0.2, 0.5, -Math.sin(a + 0.35) * 0.2]], BARK[i % 4]); }
    for (let i = 0; i < 4; i++) { const a = r() * 6.28, y = H * (0.16 + r() * 0.18), l = 0.35 + r() * 0.4; g.rod([0, y, 0], [Math.cos(a) * l, y + 0.1, Math.sin(a) * l], 0.035, 0.012, 4, BARK[3]); }
  }
  const layers = far ? 4 : 7;
  for (let k = 0; k < layers; k++) {
    const t = k / (layers - 1);
    const y = H * (0.34 + t * 0.56), R = (2.15 - t * 1.62) * (0.9 + r() * 0.2), drop = 0.62 + (1 - t) * 0.35, up = 0.95 - t * 0.1;
    const n = far ? 5 : Math.round(8 - t * 3), turn = r() * 6.28;
    const [cx, , cz] = at(y / H);
    const base = mix(NEEDLE[Math.min(3, Math.floor(t * 3 + r() * 1.4))], NEEDLE[1], 0.3);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.2832 + (r() - 0.5) * 0.25, half = (3.14159 / n) * (1.14 + r() * 0.2), q = R * (0.82 + r() * 0.34);
      const d = drop * (0.8 + r() * 0.5);
      const p = (ang: number, rad: number, yy: number): P3 => [cx + Math.cos(ang) * rad, yy, cz - Math.sin(ang) * rad];
      const root: P3 = [cx, y + up, cz], tip = p(a, q, y - d), left = p(a - half, q * 0.66, y - d * 0.42), right = p(a + half, q * 0.66, y - d * 0.42), ridge = p(a, q * 0.55, y + up * 0.22);
      const lit = shade(base, 0.92 + r() * 0.28);
      const sun = mix(lit, hex('#8fa348'), 0.22 + r() * 0.2);
      g.poly([root, left, ridge], lit).poly([left, tip, ridge], sun).poly([root, ridge, right], shade(lit, 1.08)).poly([ridge, tip, right], sun);
      if (!far) g.poly([left, right, tip], shade(base, 0.52)).poly([left, root, right], shade(base, 0.48));
    }
  }
  return g;
}

function birch(seed: number, far: boolean): Geo {
  const g = new Geo();
  const r = rng(seed);
  const H = 6.6 + r() * 1.5, lx = (r() - 0.5) * 0.9, lz = (r() - 0.5) * 0.7;
  const white = hex('#e6dfcf');
  const n = far ? 1 : 5;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, w0 = 0.14 * (1 - a * 0.7), w1 = 0.14 * (1 - b * 0.7);
    const p: P3 = [lx * a * a, H * 0.86 * a, lz * a * a], q: P3 = [lx * b * b, H * 0.86 * b, lz * b * b];
    g.rod(p, q, w0, w1, far ? 4 : 7, white);
    if (!far) g.rod([p[0], p[1] + 0.12 + r() * 0.5, p[2]], [p[0] + (q[0] - p[0]) * 0.12, p[1] + 0.2 + r() * 0.5, p[2]], w0 * 1.03, w0 * 1.02, 6, hex('#4b443c'));
  }
  const m = far ? 3 : 8;
  for (let i = 0; i < m; i++) {
    const a = i * 2.4 + r(), t = 0.42 + (i / m) * 0.55, R = (1.05 - Math.abs(t - 0.62) * 1.3) * (0.7 + r() * 0.5);
    const c: P3 = [lx * t * t + Math.cos(a) * R, H * t, lz * t * t + Math.sin(a) * R], s = (far ? 1.15 : 0.74) * (0.8 + r() * 0.45);
    if (!far && i % 2 === 0) g.rod([lx * t * t * 0.8, H * (t - 0.12), lz * t * t * 0.8], c, 0.035, 0.012, 4, hex('#cfc6b3'));
    g.blob(c[0], c[1], c[2], s, s * 0.78, s, seed + i, hex('#7d8f3c'), hex('#c0b852'), 0.24, !far && i < 3);
  }
  return g;
}

/** A tree that has stood for centuries: a trunk that parts into boughs, roots over the ground and a crown like a roof. */
function old(seed: number, far: boolean, glow: boolean): Geo {
  const g = new Geo(), r = rng(seed), H = 6.4 + r() * 0.8, bark = glow ? [hex('#8d9aa6'), hex('#76838f')] : [hex('#6a5241'), hex('#57432f')], lo = glow ? hex('#3f8f9a') : hex('#4c6b2c'), hi = glow ? hex('#a9ecdf') : hex('#9aa845');
  const fork: P3 = [(r() - 0.5) * 0.3, H * 0.36, (r() - 0.5) * 0.3], n = far ? 4 : 6;
  g.rod([0, -0.1, 0], [fork[0] * 0.5, H * 0.18, fork[2] * 0.5], 0.44, 0.32, far ? 5 : 9, bark[0]); g.rod([fork[0] * 0.5, H * 0.18, fork[2] * 0.5], fork, 0.32, 0.27, far ? 5 : 9, bark[0]);
  if (!far) for (let i = 0; i < 7; i++) { const a = i * 0.9 + r() * 0.5, l = 0.75 + r() * 0.5; g.rod([Math.cos(a) * 0.22, 0.38, Math.sin(a) * 0.22], [Math.cos(a) * l, -0.08, Math.sin(a) * l], 0.15, 0.04, 5, bark[i % 2]); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + r() * 0.5, R = 1.5 + r() * 0.7, y = H * (0.6 + r() * 0.14), tip: P3 = [Math.cos(a) * R, y, Math.sin(a) * R]; if (!far) g.rod(fork, [tip[0] * 0.55, H * 0.52, tip[2] * 0.55], 0.17, 0.1, 6, bark[1]).rod([tip[0] * 0.55, H * 0.52, tip[2] * 0.55], tip, 0.1, 0.05, 5, bark[1]);
    const s = 1.12 + r() * 0.35; g.blob(tip[0], tip[1], tip[2], s, s * 0.58, s, seed + i, lo, hi, 0.26, !far && i < 3);
    if (!far) { const q = 0.7 + r() * 0.3; g.blob(tip[0] * 0.62 + (r() - 0.5) * 0.6, y + 0.55 + r() * 0.3, tip[2] * 0.62 + (r() - 0.5) * 0.6, q, q * 0.62, q, seed + 40 + i, shade(lo, 1.06), hi, 0.25); }
  }
  g.blob(0, H * 0.86, 0, 1.5, 0.92, 1.5, seed + 90, lo, hi, 0.24, !far); return g;
}
function dead(seed: number, far: boolean): Geo {
  const g = new Geo(), r = rng(seed), H = 5.4 + r() * 2.4, c = [hex('#4a4442'), hex('#37322f'), hex('#6b625c')], lean = (r() - 0.5) * 0.9;
  g.rod([0, -0.1, 0], [lean * 0.4, H * 0.5, 0], 0.2, 0.13, far ? 4 : 7, c[0]); g.rod([lean * 0.4, H * 0.5, 0], [lean, H, (r() - 0.5) * 0.5], 0.13, 0.02, far ? 3 : 6, c[1]);
  for (let i = 0; i < (far ? 3 : 8); i++) { const a = i * 2.4 + r(), y = H * (0.34 + 0.07 * i), l = (1.3 - i * 0.1) * (0.7 + r() * 0.6), e: P3 = [lean * 0.4 + Math.cos(a) * l, y + 0.35 + r() * 0.5, Math.sin(a) * l]; g.rod([lean * 0.4, y, 0], e, 0.06, 0.02, 4, c[i % 3]); if (!far) g.rod(e, [e[0] + Math.cos(a + 0.8) * 0.4, e[1] + 0.35, e[2] + Math.sin(a + 0.8) * 0.4], 0.02, 0.006, 3, c[2]); }
  return g;
}
function thorn(seed: number): Geo {
  const g = new Geo(), r = rng(seed), lo = hex('#7c7a48'), hi = hex('#b3a567');
  if (seed % 3 === 0) { for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(), R = i ? 0.34 : 0, h = (i ? 0.7 : 1.5) + r() * 0.4; g.rod([Math.cos(a) * R * 0.3, i ? 0.35 : -0.05, Math.sin(a) * R * 0.3], [Math.cos(a) * R, h * 0.5, Math.sin(a) * R], 0.12, 0.13, 7, hex('#6f8451')); g.rod([Math.cos(a) * R, h * 0.5, Math.sin(a) * R], [Math.cos(a) * R, h, Math.sin(a) * R], 0.13, 0.07, 7, hex('#7f935c')); } return g; }
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + r(), l = 0.4 + r() * 0.5, e: P3 = [Math.cos(a) * l, 0.35 + r() * 0.6, Math.sin(a) * l]; g.rod([0, 0, 0], e, 0.025, 0.008, 3, hex('#8a7352')); g.blob(e[0], e[1], e[2], 0.13, 0.07, 0.13, i + seed, lo, hi, 0.3); } return g;
}
/** Trees from so far off that only their outline and colour are left. */
function sketch(kind: string, form: string, seed: number): Geo {
  const g = new Geo(), r = rng(seed); if (form === 'dead') return dead(seed, true);
  if (kind === 'pine') { const H = 9.8, c = form === 'white' ? hex('#8fa3a0') : NEEDLE[1], n = 5; for (const [y, R, h, t] of [[H * 0.2, 2.1, H * 0.46, 0], [H * 0.5, 1.35, H * 0.5, 0.6]]) for (let i = 0; i < n; i++) { const a = t + (i / n) * 6.2832, b = t + ((i + 1) / n) * 6.2832; g.poly([[Math.cos(a) * R, y, -Math.sin(a) * R], [Math.cos(b) * R, y, -Math.sin(b) * R], [0, y + h, 0]], shade(mix(c, hex('#8fa348'), 0.14 + r() * 0.16), 0.9 + r() * 0.2)); } return g; }
  const big = form === 'old' || form === 'glow', lo = form === 'glow' ? hex('#4f9aa2') : big ? hex('#4c6b2c') : hex('#7d8f3c'), hi = form === 'glow' ? hex('#a9ecdf') : big ? hex('#9aa845') : hex('#c0b852');
  if (big) { g.rod([0, 0, 0], [0, 3, 0], 0.4, 0.26, 3, hex('#6a5241')); g.blob(0, 4.5, 0, 2.6, 1.7, 2.6, seed, lo, hi, 0.24, true); } else { g.rod([0, 0, 0], [0, 3, 0], 0.14, 0.1, 3, hex('#e6dfcf')); g.blob(0, 4.7, 0, 1.45, 2.1, 1.45, seed, lo, hi, 0.24); } return g;
}

function bush(seed: number, berries: boolean, ripe: boolean): Geo {
  const g = new Geo();
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + r(), R = i === 0 ? 0 : 0.3 + r() * 0.16, s = 0.28 + r() * 0.16;
    g.blob(Math.cos(a) * R, 0.26 + r() * 0.18, Math.sin(a) * R, s, s * 0.86, s, seed + i, hex('#4c6a35'), hex('#8ba244'), 0.26, i === 0);
  }
  // Down to the roots, so that it does not hang in the air on a slope.
  g.blob(0, 0.04, 0, 0.5, 0.36, 0.5, seed + 9, hex('#34492a'), hex('#4c6a35'), 0.2);
  if (berries) for (let i = 0; i < 22; i++) {
    const a = r() * 6.28, u = r() * 0.8, R = 0.42 + r() * 0.12;
    g.blob(Math.cos(a) * R * Math.cos(u), 0.3 + Math.sin(u) * 0.34, Math.sin(a) * R * Math.cos(u), 0.032, 0.032, 0.032, i, ripe ? hex('#a92d36') : hex('#8e9c58'), ripe ? hex('#d9483f') : hex('#b3bd74'), 0.02);
  } else if (seed % 2) for (let i = 0; i < 9; i++) { const a = r() * 6.28, R = 0.4; g.box(Math.cos(a) * R, 0.42 + r() * 0.2, Math.sin(a) * R, 0.05, 0.04, 0.05, hex('#f1ead4')); }
  return g;
}

const blade = (g: Geo, x: number, z: number, h: number, w: number, a: number, bend: number, low: RGB, high: RGB): void => {
  const c = Math.cos(a), s = Math.sin(a);
  const p = (u: number, v: number, f: number): P3 => [x + c * u - s * f, v, z + s * u + c * f];
  g.poly([p(-w, 0, 0), p(w, 0, 0), p(w * 0.7, h * 0.55, bend * 0.35), p(-w * 0.7, h * 0.55, bend * 0.35)], [low, low, mix(low, high, 0.6), mix(low, high, 0.6)]);
  g.poly([p(-w * 0.7, h * 0.55, bend * 0.35), p(w * 0.7, h * 0.55, bend * 0.35), p(0, h, bend)], [mix(low, high, 0.6), mix(low, high, 0.6), high]);
};

/** The same blade from afar, where one triangle does. */
const spear = (g: Geo, x: number, z: number, h: number, w: number, a: number, bend: number, low: RGB, high: RGB): void => {
  const c = Math.cos(a), s = Math.sin(a);
  g.poly([[x - c * w, 0, z - s * w], [x + c * w, 0, z + s * w], [x - s * bend, h, z + c * bend]], [low, low, high]);
};

/** Turns normals towards the sky, so blades take the light of the ground they stand on. */
function soften(g: Geo): Geo {
  for (let i = 0; i < g.nor.length; i += 3) {
    const x = g.nor[i] * 0.3, y = Math.abs(g.nor[i + 1]) * 0.3 + 0.8, z = g.nor[i + 2] * 0.3, l = Math.hypot(x, y, z);
    g.nor[i] = x / l; g.nor[i + 1] = y / l; g.nor[i + 2] = z / l;
  }
  return g;
}

function crop(kind: PlantView['kind'], seed: number, stage: number, ripe: boolean): Geo {
  const g = new Geo();
  const r = rng(seed);
  const k = 0.35 + stage * 0.217;
  if (kind === 'grain') {
    const lo = ripe ? hex('#b18d42') : hex('#6f8a3b'), hi = ripe ? hex('#dfbb68') : hex('#a3b256');
    for (let i = 0; i < 11; i++) {
      const x = (r() - 0.5) * 0.44, z = (r() - 0.5) * 0.44, h = (0.72 + r() * 0.22) * k, a = r() * 6.28, b = 0.06 + r() * 0.1;
      blade(g, x, z, h, 0.012, a, b, lo, hi);
      if (stage >= 2) { const tx = x - Math.sin(a) * b, tz = z + Math.cos(a) * b; g.blob(tx, h + 0.03, tz, 0.022, 0.075, 0.022, i, hi, ripe ? hex('#edcf83') : hex('#bcc672'), 0.1); }
    }
  } else if (kind === 'flax') {
    for (let i = 0; i < 13; i++) {
      const x = (r() - 0.5) * 0.42, z = (r() - 0.5) * 0.42, h = (0.62 + r() * 0.2) * k, a = r() * 6.28, b = 0.05 + r() * 0.08;
      blade(g, x, z, h, 0.008, a, b, ripe ? hex('#a48c4c') : hex('#5f8148'), ripe ? hex('#c9ac66') : hex('#87a463'));
      if (stage >= 2) {
        const tx = x - Math.sin(a) * b, tz = z + Math.cos(a) * b;
        if (ripe) g.blob(tx, h, tz, 0.017, 0.017, 0.017, i, hex('#b08c4a'), hex('#d0ac66'), 0.05);
        else for (let q = 0; q < 4; q++) { const e = q * 1.57 + i; g.poly([[tx, h, tz], [tx + Math.cos(e) * 0.036, h + 0.012, tz + Math.sin(e) * 0.036], [tx + Math.cos(e + 0.9) * 0.036, h + 0.012, tz + Math.sin(e + 0.9) * 0.036]], hex('#6f96cf')); }
      }
    }
  } else if (kind === 'roots') {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.15 + (r() - 0.5) * 0.05, z = (r() - 0.5) * 0.12;
      if (stage >= 2) g.cylinder(x, -0.02, z, 0.032 * k, 0.045 * k, 0.07 * k, 7, hex('#d9772f'), hex('#e58d42'));
      for (let q = 0; q < 6; q++) blade(g, x, z, (0.2 + r() * 0.12) * k, 0.022 * k, q * 1.05 + r(), 0.13 * k, hex('#4f7a34'), hex('#8fb04a'));
    }
  } else if (kind === 'greens') {
    const R = 0.25 * k;
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + ring * 0.5, q = R * (1.1 - ring * 0.3), y = 0.03 + ring * 0.05 * k, up = (0.08 + ring * 0.07) * k;
      const p = (e: number, rad: number, yy: number): P3 => [Math.cos(e) * rad, yy, -Math.sin(e) * rad];
      const c = mix(hex('#5f8f45'), hex('#b2cb7a'), ring / 3 + r() * 0.12);
      g.poly([p(a, q * 0.12, y), p(a - 0.52, q * 0.75, y + up * 0.8), p(a, q * 1.12, y + up), p(a + 0.52, q * 0.75, y + up * 0.8)], c);
    }
    if (stage >= 2) g.blob(0, 0.1 * k, 0, 0.1 * k, 0.09 * k, 0.1 * k, seed, hex('#97b766'), hex('#cfe0a0'), 0.1);
  } else if (kind === 'reeds') {
    for (let i = 0; i < 12; i++) {
      const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, h = (1.2 + r() * 0.55) * k;
      blade(g, x, z, h, 0.017, r() * 6.28, 0.12 + r() * 0.2, hex('#6d7d3e'), hex('#b3a65c'));
      if (i % 3 === 0 && stage >= 2) { g.rod([x, 0, z], [x + 0.03, h * 1.02, z], 0.007, 0.006, 4, hex('#8c8a4c')); g.rod([x + 0.026, h * 0.86, z], [x + 0.03, h * 1.0, z], 0.026, 0.024, 6, hex('#6e4527')); }
    }
  } else {
    for (let i = 0; i < 9; i++) blade(g, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12, (0.16 + r() * 0.14) * k, 0.02, i * 0.7 + r(), 0.09, hex('#567a44'), hex('#9ab866'));
    if (stage >= 2) for (let i = 0; i < 5; i++) { const a = i * 1.3, h = 0.26 * k; g.rod([0, 0, 0], [Math.cos(a) * 0.06, h, Math.sin(a) * 0.06], 0.004, 0.003, 3, hex('#6d8f4c')); g.blob(Math.cos(a) * 0.06, h + 0.02, Math.sin(a) * 0.06, 0.018, 0.035, 0.018, i, ripe ? hex('#a77fc0') : hex('#8aa65c'), ripe ? hex('#cba6da') : hex('#a9c07a'), 0.1); }
  }
  return g;
}

function stump(seed: number): Geo {
  const g = new Geo();
  const r = rng(seed);
  const n = 11, R = 0.34, h = 0.46;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, c = BARK[i % 4], f = i % 3 === 0 ? 1.85 : 1.22, f2 = (i + 1) % 3 === 0 ? 1.85 : 1.22;
    const p = (e: number, rad: number, y: number): P3 => [Math.cos(e) * rad, y, -Math.sin(e) * rad];
    g.poly([p(a, R * f, -0.1), p(b, R * f2, -0.1), p(b, R * 1.08, h * 0.45), p(a, R * 1.08, h * 0.45)], c);
    g.poly([p(a, R * 1.08, h * 0.45), p(b, R * 1.08, h * 0.45), p(b, R, h), p(a, R, h)], shade(c, 1.1));
    for (const [q0, q1, cc] of [[0.9, 1, hex('#a8713f')], [0.62, 0.9, hex('#d7a468')], [0.34, 0.62, hex('#c08a50')], [0, 0.34, hex('#dcae74')]] as const) {
      if (q0 === 0) g.tri([0, h, 0], p(a, R * q1, h), p(b, R * q1, h), cc); else g.quad(p(a, R * q0, h), p(a, R * q1, h), p(b, R * q1, h), p(b, R * q0, h), cc);
    }
    if (r() < 0.4) g.blob(Math.cos(a) * R * 1.12, h * (0.3 + r() * 0.5), -Math.sin(a) * R * 1.12, 0.055, 0.06, 0.055, i, hex('#a9ad72'), hex('#c6c794'), 0.3);
  }
  return g;
}

function plantGeo(key: string): Geo {
  const [kind, vs, st, rp, fr, form = ''] = key.split('|');
  const v = Number(vs), s = Number(st), ripe = rp === '1', far = fr === '1';
  if (fr === '2') return sketch(kind, form, v * 31 + 7);
  if (form === 'old' || form === 'glow' && kind === 'birch') return old(v * 77 + 9, far, form === 'glow');
  if (form === 'glow' && kind === 'bush') { const g = bush(v * 13 + 5, false, false); for (let i = 0; i < g.col.length; i += 4) { g.col[i] *= 0.42; g.col[i + 1] *= 1.05; g.col[i + 2] = Math.max(g.col[i + 2] * 2, g.col[i + 1] * 0.95); } return g; }
  if (form === 'dead') return dead(v * 41 + 3, far); if (form === 'thorn') return thorn(v * 19 + v);
  if (form === 'white') { const g = pine(v * 91 + 5, far); for (let i = 0; i < g.nor.length / 3; i++) for (let q = 0; q < 3; q++) if (g.nor[i * 3 + 1] > 0.12) g.col[i * 4 + q] = g.col[i * 4 + q] * 0.32 + [0.88, 0.92, 0.95][q] * 0.68; else if (g.nor[i * 3 + 1] < -0.05) g.col[i * 4 + q] = g.col[i * 4 + q] * 0.5 + [0.52, 0.62, 0.72][q] * 0.6; /* The snow below throws light up under the boughs. */ return g; }
  switch (kind) {
    case 'pine': return pine(v * 91 + 5, far);
    case 'birch': return birch(v * 57 + 3, far);
    case 'bush': return bush(v * 13 + 2, false, false);
    case 'berries': return bush(v * 17 + 4, s >= 2, ripe);
    case 'stump': return stump(v * 7 + 1);
    default: return soften(crop(kind as PlantView['kind'], v * 29 + 1, s, ripe));
  }
}

/** Every plant has a shade of its own. */
function tone(p: PlantView): RGB { const t = (seedOf(p.id) % 97) / 97, k = 0.90 + t * 0.2; return [k * (0.97 + t * 0.07), k, k * (1.02 - t * 0.09)]; }

interface Cell { plants: Map<Id, PlantView>; meshes: Mesh[]; /** 0 near, 1 simpler, 2 only an outline. */ far: 0 | 1 | 2; dirty: boolean; x: number; z: number }

export class Plants {
  private cells = new Map<string, Cell>();
  private where = new Map<Id, string>();
  private scene: Scene;
  private mats: Materials;
  private sky: Sky;
  private geos = new Map<string, Geo>();

  constructor(scene: Scene, mats: Materials, sky: Sky) { this.scene = scene; this.mats = mats; this.sky = sky; }

  get count(): number { return this.where.size; }

  clear(): void {
    for (const c of this.cells.values()) this.wipe(c);
    this.cells.clear();
    this.where.clear();
    this.away.clear();
  }
  private wipe(c: Cell): void {
    for (const m of c.meshes) { this.sky.forget(m); m.dispose(); }
    c.meshes = [];
  }
  upsert(p: PlantView): void {
    const cx = Math.floor(p.x / CHUNK_SIZE), cz = Math.floor(p.z / CHUNK_SIZE), key = `${cx},${cz}`;
    const old = this.where.get(p.id);
    if (old && old !== key) this.remove(p.id);
    let c = this.cells.get(key);
    if (!c) { c = { plants: new Map(), meshes: [], far: 0, dirty: true, x: (cx + 0.5) * CHUNK_SIZE, z: (cz + 0.5) * CHUNK_SIZE }; this.cells.set(key, c); }
    c.plants.set(p.id, p);
    c.dirty = true;
    if (p.id.startsWith('w_')) this.away.delete(p.id);
    this.where.set(p.id, key);
  }
  /** Wild plants of endless land that somebody took away. */
  private away = new Set<Id>();
  /** What grows wild on a square, unless it is gone or the server has told of it as it is now. */
  sow(list: readonly Growth[], bare: readonly number[], known: (id: Id) => PlantView | undefined): void {
    const gone = new Set(bare); for (const g of list) { const n = Number(g.id.slice(g.id.lastIndexOf('_') + 1)); if (gone.has(n) || this.away.has(g.id)) continue; this.upsert(known(g.id) ?? { id: g.id, kind: g.kind, ...(g.form ? { form: g.form } : {}), x: g.x, y: g.y, z: g.z, yaw: g.yaw, scale: g.scale, growth: 1, ripe: true }); }
  }
  /** Forget what grows on a square that is too far away now. */
  reap(key: string): void { const c = this.cells.get(key); if (!c) return; for (const id of [...c.plants.keys()]) if (id.startsWith('w_')) { this.where.delete(id); c.plants.delete(id); } c.dirty = true; if (!c.plants.size) { this.wipe(c); this.cells.delete(key); } }
  took(id: Id): void { if (id.startsWith('w_')) this.away.add(id); this.remove(id); }
  /** All plants of the squares round a point. */
  *round(x: number, z: number, r: number): Generator<PlantView> { for (let i = Math.floor((x - r) / CHUNK_SIZE); i <= Math.floor((x + r) / CHUNK_SIZE); i++) for (let j = Math.floor((z - r) / CHUNK_SIZE); j <= Math.floor((z + r) / CHUNK_SIZE); j++) { const c = this.cells.get(`${i},${j}`); if (c) yield* c.plants.values(); } }
  remove(id: Id): void {
    const key = this.where.get(id);
    if (key === undefined) return;
    this.where.delete(id);
    const c = this.cells.get(key);
    if (c) { c.plants.delete(id); c.dirty = true; }
  }

  update(x: number, z: number, reach: number): void {
    let work = 2;
    const eye = this.scene.activeCamera?.globalPosition, up = eye?.y ?? 0;
    for (const [key, c] of this.cells) {
      const d = Math.hypot(c.x - x, c.z - z), least = Math.hypot(Math.max(0, d - CHUNK_SIZE * 0.7), up) * env.pixel * 0.6;
      const show = d < reach + 60;
      for (const m of c.meshes) { if (m.isEnabled() !== show) m.setEnabled(show); detail(m, least); }
      if (!show) continue;
      const far = d > (c.far === 2 ? 205 : 225) && reach > 300 ? 2 : d > (c.far ? 125 : 145) ? 1 : 0;
      if (far !== c.far) { c.far = far; c.dirty = true; }
      if (!c.dirty || work <= 0) continue;
      work--;
      c.dirty = false;
      this.wipe(c);
      if (c.plants.size === 0) { this.cells.delete(key); continue; }
      this.fill(c);
    }
  }

  private fill(c: Cell): void {
    const groups = new Map<string, PlantView[]>();
    for (const p of c.plants.values()) {
      const tree = p.kind === 'pine' || p.kind === 'birch';
      const variants = tree ? 4 : 3;
      const stage = tree || p.kind === 'bush' || p.kind === 'stump' ? 3 : clamp(Math.floor(p.growth * 3.999), 0, 3);
      const key = `${p.kind}|${seedOf(p.id) % variants}|${stage}|${p.ripe ? 1 : 0}|${tree ? c.far : 0}|${p.form ?? ''}`;
      const g = groups.get(key);
      if (g) g.push(p); else groups.set(key, [p]);
    }
    const wood: [Geo, PlantView[]][] = [];
    for (const [key, list] of groups) {
      let geo = this.geos.get(key);
      if (!geo) { geo = plantGeo(key); this.geos.set(key, geo); }
      const kind = list[0].kind, tree = kind === 'pine' || kind === 'birch';
      if (tree || kind === 'bush' || kind === 'berries' || kind === 'stump') { wood.push([geo, list]); continue; }
      const mats = new Float32Array(list.length * 16), cols = new Float32Array(list.length * 4);
      list.forEach((p, i) => {
        const s = p.scale;
        const cs = Math.cos(p.yaw) * s, sn = Math.sin(p.yaw) * s;
        mats.set([cs, 0, -sn, 0, 0, s, 0, 0, sn, 0, cs, 0, p.x, p.y, p.z, 1], i * 16);
        cols.set([...tone(p), 1], i * 4);
      });
      const m = scatter(`plants ${key}`, geo, this.scene, this.mats.grass, mats, cols, true);
      if (!c.far) this.sky.casts(m);
      c.meshes.push(m);
    }
    if (wood.length) c.meshes.push(this.bake(c, wood));
  }

  /** Trees, bushes and stumps of a cell as one mesh. They stand for years, and one draw is much cheaper than one for each kind. */
  private bake(c: Cell, wood: [Geo, PlantView[]][]): Mesh {
    let verts = 0, tris = 0;
    for (const [g, list] of wood) { verts += (g.pos.length / 3) * list.length; tris += g.triangles * list.length; }
    const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = new Float32Array(verts * 4), idx = verts > 65535 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
    let v = 0, t = 0;
    for (const [g, list] of wood) for (const p of list) {
      const rigid = p.kind === 'stump', s = p.scale * (rigid ? 1 : 0.18 + 0.82 * clamp(p.growth, 0, 1)), cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), k = tone(p), n = g.pos.length / 3;
      for (let i = 0; i < g.idx.length; i++) idx[t++] = g.idx[i] + v;
      for (let i = 0; i < n; i++, v++) {
        const o = i * 3, w = v * 3, x = g.pos[o], y = g.pos[o + 1], z = g.pos[o + 2], nx = g.nor[o], nz = g.nor[o + 2];
        pos[w] = p.x - c.x + (x * cs + z * sn) * s; pos[w + 1] = p.y + y * s; pos[w + 2] = p.z - c.z + (z * cs - x * sn) * s;
        nor[w] = nx * cs + nz * sn; nor[w + 1] = g.nor[o + 1]; nor[w + 2] = nz * cs - nx * sn;
        for (let q = 0; q < 3; q++) col[v * 4 + q] = g.col[i * 4 + q] * k[q];
        col[v * 4 + 3] = rigid ? 0 : clamp(y / BOUGH, 0, 1);
      }
    }
    const m = new Mesh(`plants ${c.x},${c.z}`, this.scene), d = new VertexData();
    d.positions = pos; d.normals = nor; d.colors = col; d.indices = idx;
    shape(m, d);
    m.material = this.mats.boughs;
    m.hasVertexAlpha = false;
    m.position.set(c.x, 0, c.z);
    m.receiveShadows = true;
    m.isPickable = false;
    m.freezeWorldMatrix();
    m.doNotSyncBoundingInfo = true;
    this.sky.casts(m);
    return m;
  }
}

/** Purely decorative tufts, flowers and pebbles. They stand for nothing and are never selectable. */
export class Undergrowth {
  private wild: Wild;
  private sets = new Map<string, { near: Mesh[]; far: Mesh[]; counts: number[]; version: number }>();
  private scene: Scene;
  private mats: Materials;
  private terrain: Terrain;
  private blocked: (x: number, z: number) => boolean;
  /** Each as it is close by and from afar. */
  private kinds: Record<'tuft' | 'tall' | 'flower' | 'pebble' | 'fern', [Geo, Geo]>;
  /** Tufts per square metre in open grass. */
  density = 0.62;
  reach = 85;
  /** Whether this world has a land of the dead. What grows there has other colours, and none of the small life. */
  beyond = false;

  constructor(scene: Scene, mats: Materials, terrain: Terrain, blocked: (x: number, z: number) => boolean) {
    this.scene = scene;
    this.mats = mats;
    this.terrain = terrain;
    this.blocked = blocked;
    const lo = hex('#75873a'), hi = hex('#b4b75a');
    const r = rng(4), k = this.kinds = { tuft: [new Geo(), new Geo()], tall: [new Geo(), new Geo()], flower: [new Geo(), new Geo()], pebble: [new Geo(), new Geo()], fern: [new Geo(), new Geo()] };
    const grow = (to: [Geo, Geo], far: boolean, ...q: [number, number, number, number, number, number, RGB, RGB]): void => { blade(to[0], ...q); if (far) { q[3] *= 1.35; spear(to[1], ...q); } };
    for (let i = 0; i < 7; i++) grow(k.tuft, i < 5, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2, 0.15 + r() * 0.16, 0.016, r() * 6.28, 0.05 + r() * 0.08, lo, hi);
    for (let i = 0; i < 9; i++) grow(k.tall, i < 7, (r() - 0.5) * 0.26, (r() - 0.5) * 0.26, 0.3 + r() * 0.32, 0.015, r() * 6.28, 0.12 + r() * 0.16, hex('#7d8b40'), hex('#cdbb6c'));
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * 0.24, z = (r() - 0.5) * 0.24, h = 0.16 + r() * 0.12, [g, f] = k.flower;
      grow(k.flower, true, x, z, h, 0.008, r() * 6, 0.01, [0.36, 0.46, 0.2], [0.42, 0.52, 0.24]);
      for (let q = 0; q < 5; q++) { const a = q * 1.257; g.poly([[x, h, z], [x + Math.cos(a) * 0.036, h + 0.013, z + Math.sin(a) * 0.036], [x + Math.cos(a + 1.05) * 0.036, h + 0.013, z + Math.sin(a + 1.05) * 0.036]], [1, 1, 1]); }
      g.box(x, h + 0.008, z, 0.016, 0.012, 0.016, [0.95, 0.78, 0.32]);
      f.poly([0, 1, 2, 3].map((q): P3 => [x + Math.cos(q * 1.5708) * 0.033, h + 0.01, z + Math.sin(q * 1.5708) * 0.033]), [0.99, 0.95, 0.85]);
    }
    for (const [i, g] of k.pebble.entries()) {
      g.rock(0, 0.02, 0, 0.13, 0.085, 0.11, 8, [0.60, 0.59, 0.57], undefined, 0, i === 1);
      g.rock(0.17, 0.01, 0.06, 0.06, 0.045, 0.055, 12, [0.66, 0.64, 0.60], undefined, 0, i === 1);
    }
    for (let i = 0; i < 7; i++) grow(k.fern, true, 0, 0, 0.2 + r() * 0.08, 0.05, i * 0.9 + r() * 0.3, 0.27, hex('#3f6034'), hex('#7c9a46'));
    for (const n of ['tuft', 'tall', 'flower', 'fern'] as const) for (const g of k[n]) soften(g);
    this.wild = new Wild(scene, mats, terrain, blocked);
  }

  drop(key: string): void {
    const s = this.sets.get(key);
    if (s) for (const m of [...s.near, ...s.far]) m.dispose();
    this.sets.delete(key);
  }
  clear(): void { for (const k of [...this.sets.keys()]) this.drop(k); }

  update(x: number, z: number, version: number): void {
    if (!this.beyond || !greenAt(x, z)) this.wild.update(x, z);
    let work = 1;
    const eye = this.scene.activeCamera?.globalPosition;
    for (const c of this.terrain.chunks.values()) {
      const near = Math.hypot(Math.max(0, Math.abs((c.cx + 0.5) * CHUNK_SIZE - x) - 32), Math.max(0, Math.abs((c.cz + 0.5) * CHUNK_SIZE - z) - 32));
      const s = this.sets.get(c.key);
      if (near > this.reach + 12 || this.density <= 0) { if (s) this.drop(c.key); continue; }
      if (s && eye) {
        // Blades thinner than a pixel only shimmer, so there are fewer and simpler ones the farther they are.
        const d = Math.hypot(Math.max(0, Math.abs((c.cx + 0.5) * CHUNK_SIZE - eye.x) - 32), Math.max(0, eye.y - c.max), Math.max(0, Math.abs((c.cz + 0.5) * CHUNK_SIZE - eye.z) - 32));
        const wide = d > (s.far[0]?.isEnabled() ? 20 : 24), share = clamp(1.3 - d / 170, 0.5, 1);
        for (const [i, m] of s.far.entries()) { if (m.isEnabled() !== wide) { m.setEnabled(wide); s.near[i].setEnabled(!wide); } const n = Math.ceil(s.counts[i] * share); if (wide && Math.abs(m.thinInstanceCount - n) > s.counts[i] * 0.04) m.thinInstanceCount = n; }
      }
      if (near > this.reach || work <= 0) continue;
      if (s && s.version === version) continue;
      work--;
      this.drop(c.key);
      this.sets.set(c.key, { ...this.grow(c), version });
    }
    for (const k of this.sets.keys()) if (!this.terrain.chunks.has(k)) this.drop(k);
  }

  private grow(c: Chunk): { near: Mesh[]; far: Mesh[]; counts: number[] } {
    const r = rng((c.cx * 92821) ^ (c.cz * 68917));
    type Bag = { m: number[]; c: number[] };
    const bag = (): Bag => ({ m: [], c: [] });
    const tuft = bag(), tall = bag(), flower = bag(), pebble = bag(), fern = bag();
    const put = (b: Bag, x: number, y: number, z: number, s: number, sy: number, col: RGB): void => {
      const a = r() * 6.2832, cs = Math.cos(a) * s, sn = Math.sin(a) * s;
      b.m.push(cs, 0, -sn, 0, 0, sy, 0, 0, sn, 0, cs, 0, x, y, z, 1);
      const k = b === pebble || b === flower ? 0 : 1; b.c.push(col[0] * (k ? clime[0] : 1), col[1] * (k ? clime[1] : 1), col[2] * (k ? clime[2] : 1), 1);
    };
    const FL: RGB[] = [[0.97, 0.95, 0.87], [0.97, 0.95, 0.87], [0.93, 0.78, 0.42], [0.72, 0.62, 0.85], [0.86, 0.50, 0.42]];
    const n = Math.round(CHUNK_SIZE * CHUNK_SIZE * this.density);
    const V = CHUNK_VERTS, other = this.beyond, own = c.tone, clime = [1, 1, 1];
    // On endless land grass stands in drifts, with thinner ground between.
    let left = 0, nu = 0, nw = 0;
    for (let i = own ? -Math.round(n * 0.7) : 0; i < n; i++) {
      if (left > 0) left--; else { nu = r() * CHUNK_SIZE; nw = r() * CHUNK_SIZE; if (own && r() < 0.3) left = 2 + Math.floor(r() * 5); }
      const u = own ? clamp(nu + (left ? (r() - 0.5) * 1.5 : 0), 0, CHUNK_SIZE - 0.01) : nu, w = own ? clamp(nw + (left ? (r() - 0.5) * 1.5 : 0), 0, CHUNK_SIZE - 0.01) : nw;
      const x = c.cx * CHUNK_SIZE + u, z = c.cz * CHUNK_SIZE + w;
      const k = c.cover[Math.min(V - 1, Math.round(w / 2)) * V + Math.min(V - 1, Math.round(u / 2))];
      if (k === COVER.sea || k === COVER.floor || k === COVER.soil) continue;
      const y = this.terrain.height(x, z);
      const at = Math.min(V - 1, Math.round(w / 2)) * V + Math.min(V - 1, Math.round(u / 2)), top = c.level?.[at] ?? 0;
      if (y === null || y < top + 0.25 || this.blocked(x, z)) continue;
      if (own) { // Grass takes the colour of its climate, and hardly any looks out of the snow.
        const o = at * 3, a = own[o], b = own[o + 1], e = own[o + 2]; if (b > 0.66 && e > 0.66) { clime[0] = clime[1] = clime[2] = 1; if (r() < 0.012) put(tall, x, y, z, 0.7, 0.6 + r() * 0.5, [0.8, 0.72, 0.62]); continue; } clime[0] = clamp(a / 0.53, 0.45, 1.7); clime[1] = clamp(b / 0.58, 0.45, 1.5); clime[2] = clamp(e / 0.28, 0.6, 2.6); }
      // Slow patches, so that flowers and tall grass gather in drifts.
      const patch = Math.sin(x * 0.17 + Math.sin(z * 0.11) * 2) + Math.sin(z * 0.21 + Math.sin(x * 0.09) * 2);
      const q = r();
      const g = 0.86 + r() * 0.26, green = other ? greenAt(x, z) : null;
      if (green) {
        if (k === COVER.path || k === COVER.sand) { if (q > 0.96) put(pebble, x, y - 0.02, z, 0.4 + r(), 0.4 + r() * 0.6, [g * green.stone, g * green.stone, g * green.stone]); }
        else if (k === COVER.grass || k === COVER.meadow) { if (patch > 0.25 && q < 0.6) put(flower, x, y, z, 1 + r() * 0.7, 1 + r() * 0.8, green.bloom[Math.floor(r() * green.bloom.length)]!); else put(patch < -0.7 && q < 0.4 ? tall : tuft, x, y - 0.01, z, 0.9 + r() * 0.6, 0.7 + r() * 0.8, [g * green.leaf[0], g * green.leaf[1], g * green.leaf[2]]); }
        else if (q > 0.93) put(pebble, x, y - 0.03, z, 0.7 + r() * 2.2, 0.7 + r() * 1.8, [g * green.stone, g * green.stone, g * green.stone]);
        else if (q < green.dry) put(tall, x, y, z, 0.9, 0.7 + r() * 0.5, [g * 0.42, g * 0.36, g * 0.62]);
      } else if (k === COVER.grass || k === COVER.meadow) {
        if (patch > 0.9 && q < (k === COVER.meadow ? 0.5 : 0.24)) put(flower, x, y, z, 0.9 + r() * 0.5, 0.9 + r() * 0.6, FL[Math.floor((Math.sin(x * 0.05) + Math.cos(z * 0.06) + 2) * 1.24) % 5]);
        else if (patch < -0.7 && q < 0.5) put(tall, x, y, z, 1, 0.8 + r() * 0.6, [g, g, g * 0.95]);
        else if (q > 0.985) put(pebble, x, y, z, 0.6 + r(), 0.6 + r() * 0.8, [g, g, g]);
        else if (own && q > 0.955) put(fern, x, y, z, 0.7 + r() * 0.7, 0.9 + r() * 0.9, [g, g, g * 0.9]);
        else put(tuft, x, y - 0.01, z, 0.9 + r() * 0.6, 0.7 + r() * 0.8, [g, g, g]);
      } else if (k === COVER.forest) {
        if (q < 0.22) put(fern, x, y, z, 0.8 + r() * 0.9, 0.8 + r() * 0.9, [g, g, g]);
        else if (q < 0.55) put(tuft, x, y, z, 1, 0.9 + r() * 0.6, [g * 0.82, g * 0.86, g * 0.72]);
        else if (q > 0.98) put(pebble, x, y, z, 0.8 + r() * 1.6, 0.8 + r() * 1.2, [g * 0.9, g * 0.95, g * 0.85]);
      } else if (k === COVER.path) {
        if (q > 0.975) put(pebble, x, y - 0.02, z, 0.35 + r() * 0.4, 0.4, [g, g * 0.96, g * 0.88]);
        else if (q < 0.03) put(tuft, x, y - 0.01, z, 0.7, 0.45, [g, g, g]);
      } else if (k === COVER.sand) {
        if (q > 0.965) put(pebble, x, y - 0.02, z, 0.5 + r() * 1.3, 0.5 + r() * 0.9, [g * 1.05, g, g * 0.92]);
        else if (y > 1.3 && q < 0.10) put(tall, x, y, z, 1, 0.8 + r() * 0.5, [1.1 * g, g, g * 0.8]);
      } else if (q > 0.95) put(pebble, x, y - 0.02, z, 0.6 + r() * 1.8, 0.6 + r() * 1.5, [g, g, g]);
      // The floor of a hall in the rock has the colour of its stone, and nothing green on it.
      else if (q < 0.06 && !(own && c.stone && Math.abs(own[at * 3] - c.stone[at * 3] * 0.8) < 1e-3)) put(tuft, x, y, z, 0.8, 0.7, [g, g, g * 0.9]);
    }
    const near: Mesh[] = [], far: Mesh[] = [], counts: number[] = [];
    for (const [name, b] of Object.entries({ tuft, tall, flower, fern, pebble }) as [keyof Undergrowth['kinds'], Bag][]) {
      if (b.m.length === 0) continue;
      const m = new Float32Array(b.m), t = new Float32Array(b.c), mat = name === 'pebble' ? this.mats.solid : this.mats.grass;
      const [a, z] = this.kinds[name].map((g) => scatter(`${name} ${c.key}`, g, this.scene, mat, m, t, true));
      z.setEnabled(false);
      near.push(a); far.push(z); counts.push(m.length / 16);
    }
    return { near, far, counts };
  }
}
