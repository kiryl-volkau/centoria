import type { Crest, Look, ThingView } from '../../../shared/scene.ts';
import { layCrest } from '../gfx/crest.ts';
import { clamp, hex, lerp, mix, shade, smooth, type P3, type RGB } from '../gfx/geo.ts';
import { ARM_DROP, B, drape, headAt, type Dims, type Fit, type Ring, type Skin, type W } from './body.ts';

/** What somebody has on over the clothes, drawn as part of the body so that it bends with it. */
export interface Suit { head?: 'cap' | 'closed' | 'leather'; body?: 'padded' | 'leather' | 'rings' | 'plate' }

/** Which of the drawn kinds a helmet or an armour is, by what it is made of and how large it is. */
export function suitOf(v: ThingView): Suit {
  const s = v.shape, [, h, d] = s.type === 'box' ? s.size : [0, 0.2, 0.28];
  if (v.model === 'helmet') return { head: v.material === 'iron' ? (h >= 0.25 ? 'closed' : 'cap') : 'leather' };
  return v.model === 'armour' ? { body: v.material === 'cloth' ? 'padded' : v.material !== 'iron' ? 'leather' : d >= 0.32 ? 'plate' : 'rings' } : {};
}

const STEEL = hex('#a7b0b5'), DARK = hex('#5d666c'), HIDE = hex('#7a5133'), QUILT = hex('#c3b189'), BRASS = hex('#b8964e');
const TORSO: readonly (readonly [t: number, rx: number, rz: number])[] = [[-0.10, 0.080, 0.062], [0.06, 0.088, 0.066], [0.24, 0.076, 0.058], [0.45, 0.081, 0.062], [0.68, 0.095, 0.068], [0.84, 0.095, 0.062], [0.925, 0.079, 0.053], [0.985, 0.055, 0.045]];

/** Half width and half depth of the dressed body at a height. */
function girth(d: Dims, q: Fit, y: number): [number, number] {
  const t = (y - d.hip) / d.torso, b = d.build;
  let i = 0;
  while (i < TORSO.length - 2 && TORSO[i + 1]![0] < t) i++;
  const m = TORSO[i]!, n = TORSO[i + 1]!, k = clamp((t - m[0]) / (n[0] - m[0]), 0, 1), fat = b * (t > 0.84 ? 0.018 : 0.026), low = y < q.waistY + d.torso * 0.05;
  const rx = lerp(m[1], n[1], k) + fat, rz = lerp(m[2], n[2], k) + fat * 0.7 + q.belly;
  return [q.wide(low ? Math.max(rx, q.cover(y)) : rx), q.wide(low ? Math.max(rz, q.cover(y) * 0.80 + q.belly) : rz)];
}
const around = (d: Dims, q: Fit, t: number, o: number, c: RGB, next?: RGB): Ring => { const y = q.Y(t), [rx, rz] = girth(d, q, y); return { y, rx: rx * o, rz: rz * o * 1.02, w: q.T(y), c, ...(next ? { next } : {}) }; };
/** Cloth, leather or rings hanging from the waist, wide enough to clear whatever hangs under it. */
function skirt(s: Skin, d: Dims, q: Fit, hem: number, o: number, c: RGB, edge: RGB, fold: number, seed: number, n = 5, bands = 0, flare = 1): void {
  const rings: Ring[] = [0, 0.035, ...Array.from({ length: n }, (_, i) => 0.036 + (i / (n - 1)) * 0.964)].map((t, i) => { const y = lerp(hem, q.waistY + d.torso * 0.02, t), [rx, rz] = girth(d, q, y); return { y, rx: rx * o * (1 + (1 - t) * 0.05 * flare), rz: rz * o * (1 + (1 - t) * 0.07 * flare), w: [[B.hips, 1]], c: i < 2 ? edge : shade(c, i % 2 ? 1 + bands : 1 - bands) }; });
  drape(s, rings, 20, (i, a) => { const y = rings[i]!.y; if (y > q.waistY) return q.T(y); return q.hang(y, a); }, fold, seed);
}
/** A sleeve or a plate around an arm, from one height to another, 0 at the shoulder, 1 at the elbow, 2 at the wrist. */
function sleeve(s: Skin, d: Dims, e: number, from: number, to: number, r: number, c: RGB, edge: RGB, paint?: (i: number, a: number, c: RGB) => RGB): void {
  const A = e < 0 ? B.armL : B.armR, x = e * d.shoulderW, y0 = d.shoulderY - d.H * ARM_DROP, el = y0 - d.upper, f = 1 + d.build * 0.24, n = 5;
  s.loft(Array.from({ length: n + 1 }, (_, i): Ring => {
    const t = lerp(to, from, i / n), y = t < 1 ? y0 - d.upper * t : el - d.fore * (t - 1), k = t < 0.9 ? 0.0312 : t < 1.2 ? 0.0262 : lerp(0.0255, 0.0205, clamp((t - 1.4) / 0.6, 0, 1));
    const w: W = t < 0.25 ? [[A, 0.75], [B.chest, 0.25]] : t < 0.85 ? [[A, 1]] : t < 1.15 ? [[A, 0.5], [A + 1, 0.5]] : t < 1.9 ? [[A + 1, 1]] : [[A + 1, 0.8], [A + 2, 0.2]];
    return { y, x, rx: d.H * k * f * r, rz: d.H * k * f * r * 1.04, w, c: i === 0 ? edge : c };
  }), 9, '', paint);
}

/** A sign on the breast or the back, bent to the body. */
function emblem(s: Skin, d: Dims, q: Fit, crest: Crest, o: number): void {
  const c = hex(crest.charge), half = d.H * 0.050, y0 = q.Y(0.61);
  for (const face of [-1, 1]) {
    s.begin();
    const on = (u: number, v: number): P3 => { const y = y0 + v * half * 1.08, [rx, rz] = girth(d, q, y), x = -face * -u * half; return [x, y, face * (rz * o * 1.02 * Math.sqrt(Math.max(0.05, 1 - (x / (rx * o)) ** 2)) + d.H * 0.0035)]; };
    layCrest(crest.sign, 2, on, (a, b, k) => { const w = q.T(y0), i = [a, b, k].map((p) => s.v(p, c, w)); s.tri(i[0]!, i[1]!, i[2]!); });
  }
}

export function wear(s: Skin, look: Look, d: Dims, q: Fit, suit: Suit): void {
  const H = d.H, { Y } = q, kind = suit.body, rows = (k: number) => (i: number, a: number, c: RGB): RGB => shade(c, (i % 2 ? 1 + k : 1 - k) * (Math.round((a / (Math.PI * 2)) * 24) % 2 ? 1.05 : 0.95));
  const coat = (top: number, o: number, c: RGB, n: number, paint?: (i: number, a: number, c: RGB) => RGB): void => { s.loft(Array.from({ length: n }, (_, i) => around(d, q, lerp(0.18, top, i / (n - 1)), o, c)), 24, '', paint); };
  const belt = (o: number, c: RGB): void => { s.loft([around(d, q, 0.185, o, shade(c, 0.8)), around(d, q, 0.19, o * 1.03, c), around(d, q, 0.265, o * 1.03, c), around(d, q, 0.27, o, shade(c, 0.8))], 16); const [, rz] = girth(d, q, Y(0.23)); s.ball([0, Y(0.228), -rz * o * 1.05], [H * 0.013, H * 0.013, H * 0.005], BRASS, q.T(Y(0.23)), 8, 4); };
  const thigh = (k: number): number => d.hip - d.thigh * k;
  if (kind === 'padded') {
    const c = mix(QUILT, hex(look.garment[0]), 0.25), seam = (i: number, a: number, k: RGB): RGB => shade(k, Math.round((a / (Math.PI * 2)) * 24) % 3 ? 1.05 : 0.62);
    coat(0.985, 1.17, c, 8, seam); skirt(s, d, q, thigh(0.55), 1.13, shade(c, 0.96), shade(c, 0.66), 0.03, look.seed);
    for (const e of [-1, 1]) sleeve(s, d, e, 0.02, 1.80, 1.26, c, shade(c, 0.66), (_i, a, k) => shade(k, Math.round((a / (Math.PI * 2)) * 9) % 3 ? 1.03 : 0.76));
    belt(1.19, HIDE);
  } else if (kind === 'leather') {
    coat(0.965, 1.16, HIDE, 6); skirt(s, d, q, thigh(0.30), 1.12, shade(HIDE, 0.92), shade(HIDE, 0.62), 0.045, look.seed);
    for (const e of [-1, 1]) sleeve(s, d, e, 0.0, 0.42, 1.24, shade(HIDE, 1.1), shade(HIDE, 0.66));
    const lace = (y: number): number => -girth(d, q, y)[1] * 1.20; for (let i = 0; i < 5; i++) { const y = Y(0.40 + i * 0.1); for (const e of [-1, 1]) s.tube([{ p: [-H * 0.010, y - e * H * 0.008, lace(y)], r: H * 0.0022 }, { p: [H * 0.010, y + e * H * 0.008, lace(y)], r: H * 0.0022 }], 4, hex('#d9c79a'), q.T(y)); }
    belt(1.18, shade(HIDE, 0.6));
  } else if (kind === 'rings') {
    const c = mix(STEEL, DARK, 0.30);
    coat(1.0, 1.16, c, 17, rows(0.13)); skirt(s, d, q, thigh(0.72), 1.12, c, shade(DARK, 0.9), 0.02, look.seed, 13, 0.13);
    for (const e of [-1, 1]) sleeve(s, d, e, 0.0, 1.10, 1.24, c, shade(DARK, 0.9), rows(0.13));
    belt(1.18, HIDE);
  } else if (kind === 'plate') {
    const c = STEEL, lit = shade(c, 1.22), edge = BRASS;
    // Breast and back with a ridge down the front, then two hoops and a short skirt of plates.
    s.loft([around(d, q, 0.27, 1.17, edge), around(d, q, 0.285, 1.20, edge, c), around(d, q, 0.45, 1.23, c), around(d, q, 0.62, 1.25, lit), around(d, q, 0.76, 1.22, lit), around(d, q, 0.90, 1.18, c, edge), around(d, q, 0.925, 1.17, edge)], 24, '', undefined, (_i, a) => 1 + (look.over === 'surcoat' ? 0 : 0.10) * Math.exp(-(((a - Math.PI / 2) / 0.16) ** 2)));
    for (let i = 0; i < 3; i++) { const t0 = 0.26 - i * 0.135, o = 1.18 + i * 0.03; s.loft([around(d, q, t0 - 0.15, o * 1.03, shade(c, 0.62), c), around(d, q, t0, o * 0.98, i % 2 ? c : lit)], 20); }
    for (const e of [-1, 1]) {
      const A = e < 0 ? B.armL : B.armR, L = e < 0 ? B.legL : B.legR, x = e * d.shoulderW, y0 = d.shoulderY - H * ARM_DROP, hx = e * d.hipW;
      s.ball([x * 1.05, y0 + H * 0.004, 0], [H * 0.043, H * 0.032, H * 0.046], c, [[A, 0.7], [B.chest, 0.3]], 12, 6, lit);
      s.ball([x * 1.07, y0 - H * 0.026, 0], [H * 0.039, H * 0.024, H * 0.042], shade(c, 0.86), [[A, 1]], 12, 5, c);
      sleeve(s, d, e, 0.30, 0.86, 1.18, shade(c, 0.95), DARK); sleeve(s, d, e, 1.14, 1.93, 1.32, c, edge);
      s.ball([x, y0 - d.upper, H * 0.004], [H * 0.032, H * 0.027, H * 0.034], c, [[A, 0.5], [A + 1, 0.5]], 9, 5, lit);
      // Greaves and a cup over the knee.
      const kn = d.ankle + d.shin, fat = 1 + d.build * 0.16;
      s.loft([{ y: d.ankle * 1.25, x: hx, z: -H * 0.002, rx: H * 0.034 * fat, rz: H * 0.037 * fat, w: [[L + 1, 1]], c: edge, next: c }, { y: d.ankle + d.shin * 0.50, x: hx, rx: H * 0.046 * fat, rz: H * 0.050 * fat, w: [[L + 1, 1]], c }, { y: kn - d.shin * 0.14, x: hx, rx: H * 0.046 * fat, rz: H * 0.050 * fat, w: [[L + 1, 1]], c: lit }], 12);
      if (look.over !== 'surcoat') s.ball([hx, kn + H * 0.002, -H * 0.010], [H * 0.046 * fat, H * 0.036, H * 0.050 * fat], c, [[L + 1, 0.5], [L, 0.5]], 10, 5, lit);
    }
    belt(1.20, HIDE);
  }
  if (look.over === 'surcoat') {
    const crest = look.crest ?? { field: '#8f3b32', charge: '#e9dfc4', sign: 0 }, c = hex(crest.field), k = hex(crest.charge), o = kind === 'plate' ? 1.33 : kind ? 1.25 : 1.17, hem = Math.min(thigh(1.12), q.hem - H * 0.01);
    // Sleeveless, with a light border at the neck and the hem, held by a belt.
    s.loft([around(d, q, 0.16, o, c), around(d, q, 0.28, o * 0.98, c), around(d, q, 0.45, o, c), around(d, q, 0.62, o * 1.01, c), around(d, q, 0.78, o, c), around(d, q, 0.88, o * 1.03, c), around(d, q, 0.945, o * 1.04, c), around(d, q, 0.975, o * 1.02, c, k), around(d, q, 0.995, o, k)], 20);
    skirt(s, d, q, hem, o * 0.99, c, k, 0.07, look.seed, 6, 0, 3.8);
    belt(o, shade(HIDE, 0.7)); emblem(s, d, q, crest, o);
  }
}

/** Helmets sit on whatever is left of the hair. */
export function helm(s: Skin, look: Look, d: Dims, kind: NonNullable<Suit['head']>): void {
  const HEAD: W = [[B.head, 1]];
  const h = d.head, up = (k: number): number => d.H - h + h * k, n = 22, c = kind === 'leather' ? shade(HIDE, 1.05) : STEEL, lit = shade(c, 1.25), edge = kind === 'leather' ? shade(HIDE, 0.6) : shade(DARK, 1.05);
  const rows = (v: readonly (readonly [y: number, g: number, c: RGB])[], at: (y: number, a: number, g: number) => P3): number[][] => { s.begin(); const r = v.map(([y, g, k]) => Array.from({ length: n }, (_, i) => s.v(at(y, (i / n) * Math.PI * 2, g), k, HEAD))); for (let j = 0; j + 1 < r.length; j++) for (let i = 0; i < n; i++) { const m = (i + 1) % n; s.tri(r[j]![i]!, r[j]![m]!, r[j + 1]![m]!); s.tri(r[j]![i]!, r[j + 1]![m]!, r[j + 1]![i]!); } return r; };
  const close = (last: number[], y: number, k: RGB): void => { const m = s.v([0, y, h * 0.02], k, HEAD); last.forEach((v, i) => s.tri(m, v, last[(i + 1) % n]!)); };
  if (kind === 'closed') {
    // A tall pot over the whole head, a cross of brass, a slit to see through and holes to breathe.
    const at = (y: number, a: number, g: number): P3 => { const f = Math.sin(a); return [Math.cos(a) * h * 0.50 * g, up(y), -f * h * (f > 0 ? 0.55 * g + 0.06 * f ** 6 : 0.54 * g)]; };
    close(rows([[-0.13, 1.06, edge], [-0.06, 1.05, edge], [-0.055, 1.02, c], [0.30, 1.04, c], [0.46, 1.05, c], [0.62, 1.05, lit], [0.98, 1.0, lit], [1.00, 1.01, edge], [1.05, 0.97, edge], [1.09, 0.80, c]], at).at(-1)!, up(1.13), lit);
    const front = (u: number, y: number, lift: number): P3 => { const a = Math.PI / 2 - u, p = at(y, a, 1.05); return [p[0] * (1 + lift), p[1], p[2] * (1 + lift)]; };
    const strip = (u0: number, u1: number, y0: number, y1: number, lift: number, k: RGB, m = 6): void => { s.begin(); for (let i = 0; i < m; i++) { const a = lerp(u0, u1, i / m), b = lerp(u0, u1, (i + 1) / m), v = [front(a, y0, lift), front(b, y0, lift), front(b, y1, lift), front(a, y1, lift)].map((p) => s.v(p, k, HEAD)); s.tri(v[0]!, v[1]!, v[2]!); s.tri(v[0]!, v[2]!, v[3]!); } };
    strip(-1.15, 1.15, 0.36, 0.56, 0.018, BRASS, 12); strip(-0.12, 0.12, -0.04, 0.94, 0.024, BRASS, 2);
    for (const e of [-1, 1]) { strip(e < 0 ? -0.95 : 0.14, e < 0 ? -0.14 : 0.95, 0.425, 0.495, 0.030, hex('#14171a'), 6); for (let i = 0; i < 6; i++) { const u = e * (0.34 + (i % 3) * 0.17), y = 0.10 + Math.floor(i / 3) * 0.13; strip(u - 0.035, u + 0.035, y, y + 0.05, 0.02, hex('#23282c'), 1); } }
    return;
  }
  const iron = kind === 'cap', line = (a: number): number => { const f = Math.sin(a); return f > 0 ? lerp(iron ? 0.56 : 0.34, 0.72, smooth(0.35, 0.85, f)) : lerp(iron ? 0.56 : 0.34, iron ? 0.44 : 0.24, smooth(0, 0.8, -f)); };
  const at = (t: number, a: number, g: number): P3 => { const y = lerp(line(a), 0.985, Math.max(0, t)), p = headAt(d, y, a, g); return [p[0], p[1] + (t < 0 ? h * t : 0) + (iron ? h * 0.10 * smooth(0.6, 1, t) : 0), p[2]]; };
  close(rows([[-0.03, 1.13, edge], [0.02, 1.17, edge], [0.13, 1.17, edge], [0.14, 1.14, c], [0.35, 1.15, c], [0.60, 1.15, c], [0.82, 1.14, lit], [1, 1.10, lit]], at).at(-1)!, d.H + h * (iron ? 0.22 : 0.09), lit);
  const over = (k: number, w: number, a0: number, col: RGB): void => { s.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, side = t < 0.5 ? a0 : a0 + Math.PI, r = 1 - Math.abs(t - 0.5) * 2; const p = at(Math.min(0.97, 0.1 + r * 0.9), side, k); return { p: i === 4 ? [0, d.H + h * (iron ? 0.215 : 0.085), 0] as P3 : p, r: h * w }; }), 5, col, HEAD, 0.6); };
  if (iron) {
    // Two bands crossing at the top, and a bar down over the nose.
    over(1.155, 0.030, Math.PI / 2, edge); over(1.155, 0.030, 0, edge);
    s.tube([{ p: at(0.05, Math.PI / 2, 1.18), r: h * 0.040 }, { p: [0, up(0.52), -h * 0.52], r: h * 0.036 }, { p: [0, up(0.34), -h * 0.545], r: h * 0.044 }], 6, [edge, c, lit], HEAD, 0.45, [1, 0, 0]);
    for (let i = 0; i < 10; i++) { const p = at(0.07, (i / 10) * Math.PI * 2 + 0.3, 1.185); s.ball(p, [h * 0.018, h * 0.018, h * 0.018], BRASS, HEAD, 5, 3); }
  } else {
    over(1.15, 0.014, Math.PI / 2, edge);
    for (const e of [-1, 1]) { const a = e < 0 ? Math.PI : 0, p = (y: number, g: number, t = 0): P3 => headAt(d, y, a + e * t, g); s.tube([{ p: p(0.42, 1.12), r: h * 0.10 }, { p: p(0.24, 1.13, 0.15), r: h * 0.085 }, { p: p(0.08, 1.12, 0.35), r: h * 0.035 }, { p: [0, up(-0.045), -h * 0.24], r: h * 0.016 }], 6, [c, c, edge, edge], HEAD, 0.3, [0, 0, 1]); }
  }
}
