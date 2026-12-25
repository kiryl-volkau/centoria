import type { PersonView } from '../../../shared/scene.ts';
import { fcopy, fmove, frotX, frotY, frotZ, fset, type Frame } from '../gfx/frame.ts';
import { hex, mix, rng, shade, type P3, type RGB } from '../gfx/geo.ts';
import { Skin } from './body.ts';
import type { OtherRig } from './nonhuman.ts';

// Creatures with a body of their own: gaunt or hulking and upright, or on four legs, with whatever parts they were given.

const HIDE: Record<string, RGB> = { pale: hex('#c9beb0'), grey: hex('#77797a'), black: hex('#2a2a2e'), brown: hex('#6a4a33'), green: hex('#53683f'), red: hex('#8a3429'), blue: hex('#3f5a78'), white: hex('#dcdcd6'), golden: hex('#b98a35') };
const EYE: Record<string, RGB> = { dark: hex('#14110f'), red: hex('#ff3a22'), yellow: hex('#ffd23c'), green: hex('#7dff5a'), blue: hex('#6cc7ff'), white: hex('#ffffff') };
const BONE = hex('#d8ccb0'), DARK = hex('#1b1716');
const off = (o: Frame, from: Frame, a: P3, b: P3): Frame => { fcopy(o, from); return fmove(o, b[0] - a[0], b[1] - a[1], b[2] - a[2]); };
const oval = (rx: number, ry: number, n = 9): [number, number][] => Array.from({ length: n }, (_, i): [number, number] => { const a = (i / n) * 6.2832; return [Math.cos(a) * rx, Math.sin(a) * ry]; });
const HELD = new Set(['swing', 'thrust', 'brandish', 'guard', 'shoot', 'cast']);

const HIP = 0, CHEST = 1, HEAD = 2, UPPER = 3, LOWER = 5, THIGH = 7, SHIN = 9, TAIL = 11, WING = 12;

/** Horns, eyes, jaws and a mane, alike for all bodies. c is the middle of the skull, k its size. The face looks along -z. */
function head(s: Skin, v: PersonView, c: P3, k: number, snout: number, hide: RGB): void {
  const f = v.form!, has = (p: string): boolean => (f.parts as readonly string[]).includes(p), w: [number, number][] = [[HEAD, 1]], eye = EYE[f.eyes] ?? EYE.dark, dark = shade(hide, 0.55);
  s.ball(c, [k * 0.8, k * 0.92, k], hide, w, 12, 8, shade(hide, 1.12));
  s.ball([c[0], c[1] - k * 0.34, c[2] - k * (0.62 + snout * 0.5)], [k * 0.5, k * 0.36, k * (0.5 + snout * 0.5)], shade(hide, 0.9), w, 10, 6, hide);
  const front = c[2] - k * (1.12 + snout);
  s.ball([c[0], c[1] - k * 0.5, front + k * 0.14], [k * 0.34, k * 0.1, k * 0.16], DARK, w, 8, 4);
  for (const e of [-1, 1]) {
    // A heavy brow, and an eye that catches what light there is.
    s.ball([c[0] + e * k * 0.36, c[1] + k * 0.24, c[2] - k * 0.8], [k * 0.27, k * 0.12, k * 0.2], dark, w, 8, 4);
    s.ball([c[0] + e * k * 0.35, c[1] + k * 0.08, c[2] - k * 0.84], [k * (f.glow ? 0.15 : 0.125), k * (f.glow ? 0.13 : 0.1), k * 0.1], eye, w, 8, 6, mix(eye, hex('#ffffff'), 0.35));
    s.decal([c[0] + e * k * 0.35, c[1] + k * 0.08, c[2] - k * 0.945], 0, oval(k * 0.028, k * 0.075), DARK, w, k * 0.012);
    s.tube([{ p: [c[0] + e * k * 0.7, c[1] + k * 0.12, c[2] + k * 0.05], r: k * 0.18 }, { p: [c[0] + e * k * 1.08, c[1] + k * 0.42, c[2] + k * 0.22], r: 0 }], 5, [hide, dark], w, 0.45);
    if (has('horns')) s.tube([{ p: [c[0] + e * k * 0.45, c[1] + k * 0.62, c[2] - k * 0.12], r: k * 0.2 }, { p: [c[0] + e * k * 0.95, c[1] + k * 1.15, c[2]], r: k * 0.15 }, { p: [c[0] + e * k * 1.12, c[1] + k * 1.75, c[2] - k * 0.25], r: k * 0.08 }, { p: [c[0] + e * k * 0.92, c[1] + k * 2.2, c[2] - k * 0.6], r: 0 }], 7, [shade(BONE, 0.55), shade(BONE, 0.75), BONE, BONE], w);
    if (has('fangs')) for (const [x, l] of [[0.2, 0.42], [0.08, 0.26]]) s.tube([{ p: [c[0] + e * k * x, c[1] - k * 0.44, front + k * 0.1], r: k * 0.055 }, { p: [c[0] + e * k * x, c[1] - k * (0.44 + l), front + k * 0.06], r: 0 }], 5, BONE, w);
  }
}
/** Three curved nails at the end of an arm or a leg, or short toes. */
function nails(s: Skin, at: P3, k: number, long: boolean, bone: number, down: boolean, hide: RGB): void {
  for (const i of [-1, 0, 1]) { const x = at[0] + i * k * 0.42, tip: P3 = down ? [x + i * k * 0.15, at[1] - k * (long ? 1.5 : 0.7), at[2] - k * (long ? 0.7 : 0.4)] : [x + i * k * 0.1, 0.004, at[2] - k * (long ? 1.7 : 1.05)]; s.tube([{ p: [x, at[1], at[2]], r: k * 0.2 }, { p: [(x + tip[0]) / 2, (at[1] + tip[1]) / 2 + (down ? 0 : k * 0.18), (at[2] + tip[2]) / 2 - (down ? k * 0.3 : 0)], r: k * 0.14 }, { p: tip, r: long ? 0 : k * 0.07 }], 5, long ? [hide, BONE, BONE] : hide, [[bone, 1]]); }
}
function wing(s: Skin, root: P3, e: number, H: number, bone: number, hide: RGB): void {
  const at = (x: number, y: number, z: number): P3 => [root[0] + e * x * H, root[1] + y * H, root[2] + z * H], tips = [at(0.62, 0.34, 0.12), at(0.66, 0.02, 0.2), at(0.5, -0.2, 0.22), at(0.26, -0.3, 0.18)], elbow = at(0.28, 0.24, 0.1), skin = shade(hide, 0.62), w: [number, number][] = [[bone, 1]];
  s.tube([{ p: root, r: H * 0.026 }, { p: elbow, r: H * 0.02 }, { p: tips[0], r: 0 }], 6, shade(hide, 0.85), w); for (const t of tips.slice(1)) s.tube([{ p: elbow, r: H * 0.012 }, { p: t, r: 0 }], 4, shade(hide, 0.8), w);
  // Both sides of the skin between the fingers.
  s.begin(); const mid = s.v(elbow, skin, w), low = s.v(at(0.02, -0.14, 0.05), skin, w), near = s.v(root, skin, w), p = tips.map((t) => s.v(t, shade(skin, 1.2), w)), sheet = [[mid, p[0], p[1]], [mid, p[1], p[2]], [mid, p[2], p[3]], [mid, p[3], low], [mid, low, near]]; for (const [a, b, c] of sheet) { s.tri(a, b, c); s.tri(a, c, b); }
}

function upright(v: PersonView): OtherRig {
  const f = v.form!, H = Math.max(0.3, v.height), big = f.body === 'hulking', r = rng(v.look.seed + 41), s = new Skin(), hide = HIDE[f.colour] ?? HIDE.grey, belly = mix(hide, BONE, 0.18), dark = shade(hide, 0.62), has = (p: string): boolean => (f.parts as readonly string[]).includes(p);
  const W = big ? 0.185 : 0.095, limb = big ? 0.058 : 0.029, hipY = big ? 0.42 : 0.5, chestY = big ? 0.66 : 0.72, k = big ? 0.075 : 0.068;
  const rest: P3[] = [[0, hipY, 0.02], [0, chestY, -0.02], [0, chestY + 0.15, -0.09], [-W * 1.12, chestY + 0.07, -0.03], [W * 1.12, chestY + 0.07, -0.03], [-W * 1.42, chestY - 0.17, -0.02], [W * 1.42, chestY - 0.17, -0.02], [-W * 0.62, hipY, 0.02], [W * 0.62, hipY, 0.02], [-W * 0.72, hipY * 0.52, -0.05], [W * 0.72, hipY * 0.52, -0.05], [0, hipY, 0.07], [-W * 0.5, chestY + 0.06, 0.06], [W * 0.5, chestY + 0.06, 0.06]].map(([x, y, z]): P3 => [x * H, y * H, z * H]);
  s.loft([
    { y: H * (hipY - 0.055), rx: H * W * 0.6, rz: H * W * 0.62, z: H * 0.02, w: [[HIP, 1]], c: dark },
    { y: H * hipY, rx: H * W * 0.86, rz: H * W * 0.72, z: H * 0.02, w: [[HIP, 1]], c: hide },
    { y: H * (hipY + 0.1), rx: H * W * (big ? 0.98 : 0.58), rz: H * W * (big ? 0.9 : 0.52), z: H * 0.005, w: [[HIP, 0.5], [CHEST, 0.5]], c: belly },
    { y: H * chestY, rx: H * W * 1.02, rz: H * W * 0.84, z: -H * 0.015, w: [[CHEST, 1]], c: hide },
    { y: H * (chestY + 0.075), rx: H * W * 1.08, rz: H * W * 0.74, z: -H * 0.02, w: [[CHEST, 1]], c: shade(hide, 1.08) },
    { y: H * (chestY + 0.12), rx: H * W * 0.5, rz: H * W * 0.52, z: -H * 0.045, w: [[CHEST, 1]], c: hide },
  ], 14, 'bt');
  // Ribs stand out on a thin body.
  if (!big) for (let i = 0; i < 4; i++) for (const e of [-1, 1]) s.tube([{ p: [e * H * W * 0.2, H * (chestY + 0.02 - i * 0.034), -H * (W * 0.86 + 0.012)], r: H * 0.0065 }, { p: [e * H * W * 0.95, H * (chestY + 0.035 - i * 0.034), -H * 0.03], r: H * 0.005 }], 4, shade(hide, 1.25), [[CHEST, 1]]);
  s.tube([{ p: [0, H * (chestY + 0.09), -H * 0.04], r: H * W * 0.46 }, { p: rest[HEAD], r: H * W * 0.38 }], 9, [hide, shade(hide, 0.95)], [[CHEST, 0.5], [HEAD, 0.5]]); head(s, v, [0, rest[HEAD][1] + H * k * 0.55, rest[HEAD][2] - H * k * 0.35], H * k, big ? 0.15 : 0.35, hide);
  for (const [i, e] of [[0, -1], [1, 1]] as const) {
    const a = rest[UPPER + i], b = rest[LOWER + i], hand: P3 = [b[0] + e * H * 0.012, b[1] - H * (big ? 0.2 : 0.235), b[2] - H * 0.045];
    s.ball(a, [H * limb * 1.35, H * limb * 1.3, H * limb * 1.3], shade(hide, 1.05), [[UPPER + i, 1]], 8, 6); s.tube([{ p: a, r: H * limb }, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] + H * 0.012], r: H * limb * 1.12 }, { p: b, r: H * limb * 0.78 }], 8, [hide, hide, dark], [[UPPER + i, 1]]);
    s.tube([{ p: b, r: H * limb * 0.82 }, { p: [(b[0] + hand[0]) / 2, (b[1] + hand[1]) / 2, (b[2] + hand[2]) / 2 + H * 0.01], r: H * limb * 0.95 }, { p: hand, r: H * limb * 0.6 }], 8, [dark, hide, dark], [[LOWER + i, 1]]); s.ball(hand, [H * limb * 0.85, H * limb * 0.9, H * limb * 0.6], dark, [[LOWER + i, 1]], 7, 5); nails(s, [hand[0], hand[1] - H * limb * 0.5, hand[2]], H * limb * 1.05, has('claws'), LOWER + i, true, dark);
    const t = rest[THIGH + i], q = rest[SHIN + i], foot: P3 = [q[0], H * 0.028, H * 0.045]; s.tube([{ p: t, r: H * limb * 1.45 }, { p: q, r: H * limb * 0.92 }], 8, [hide, dark], [[THIGH + i, 1]]); s.tube([{ p: q, r: H * limb * 0.95 }, { p: [q[0], H * hipY * 0.22, H * 0.055], r: H * limb * 0.72 }, { p: foot, r: H * limb * 0.66 }], 8, [dark, hide, dark], [[SHIN + i, 1]]); s.ball([foot[0], H * 0.026, foot[2] - H * 0.035], [H * limb * 0.95, H * 0.026, H * 0.06], dark, [[SHIN + i, 1]], 8, 5); nails(s, [foot[0], H * 0.026, foot[2] - H * 0.075], H * limb * 0.85, has('claws'), SHIN + i, false, dark);
    if (has('wings')) wing(s, rest[WING + i], e, H, WING + i, hide);
  }
  rough(s, v, H, hide, r, (u) => ({ p: [0, H * (hipY + (chestY + 0.1 - hipY) * u), H * (0.02 + W * (0.62 + 0.18 * Math.sin(u * 3)))], bone: u < 0.4 ? HIP : CHEST, out: [0, 0.35, 1] }), H * W);
  if (has('tail')) tail(s, rest[TAIL], H, hide, limb);
  return { data: s.data(), rest, H, stride: (speed) => H * (0.55 + 0.12 * Math.min(4, speed)),
    pose(c, out) {
      const go = Math.min(1, c.speed / 1.1), run = Math.min(1, Math.max(0, c.speed - 2) / 3), w = c.phase * 6.2832, breath = Math.sin(c.t * 1.5 + c.seed), fight = HELD.has(c.anim), blow = c.anim === 'swing' || c.anim === 'thrust' ? Math.max(0, Math.sin(Math.min(1, c.since * 2.4) * Math.PI)) : 0;
      const hip = fset(out[HIP], 0, rest[HIP][1] + Math.abs(Math.sin(w)) * H * 0.018 * go - (fight ? H * 0.03 : 0), rest[HIP][2]); if (c.down) { frotX(hip, -Math.PI / 2 * 0.94); fmove(hip, 0, 0, 0); hip[10] = H * W * 0.7; } else frotX(hip, -0.1 - 0.22 * run); frotY(hip, Math.sin(w) * 0.1 * go);
      const chest = off(out[CHEST], hip, rest[HIP], rest[CHEST]); frotX(chest, c.down ? 0.1 : -(big ? 0.12 : 0.2) + breath * 0.02 - blow * 0.3 + (c.anim === 'brandish' ? 0.24 : 0)); frotY(chest, -Math.sin(w) * 0.16 * go);
      const h = off(out[HEAD], chest, rest[CHEST], rest[HEAD]); frotY(h, c.down ? 0.7 : c.look + Math.sin(c.t * 0.6 + c.seed) * 0.12 * (1 - go)); frotX(h, c.down ? 0 : (big ? 0.16 : 0.3) + 0.2 * run + (c.anim === 'brandish' ? 0.3 + Math.sin(c.t * 22) * 0.02 : 0));
      for (const [i, e] of [[0, -1], [1, 1]] as const) {
        const swing = Math.sin(w + (i ? Math.PI : 0)), up = c.anim === 'brandish' ? 1.5 : fight ? 0.85 : 0, a = off(out[UPPER + i], chest, rest[CHEST], rest[UPPER + i]); frotZ(a, e * (c.down ? 0.9 : 0.1 + up * 0.35 + breath * 0.02)); frotX(a, c.down ? 0 : swing * 0.55 * go + up + (blow && i ? 1.3 * blow : 0) + 0.16);
        frotX(off(out[LOWER + i], a, rest[UPPER + i], rest[LOWER + i]), c.down ? 0.2 : 0.35 + 0.3 * go + up * 0.35 - (blow && i ? 0.5 * blow : 0));
        const step = Math.sin(w + (i ? 0 : Math.PI)), t = off(out[THIGH + i], hip, rest[HIP], rest[THIGH + i]); frotX(t, c.down ? 0.05 + i * 0.12 : 0.2 + step * (0.5 + 0.25 * run) * go + 0.22 * run); frotZ(t, e * 0.05); frotX(off(out[SHIN + i], t, rest[THIGH + i], rest[SHIN + i]), c.down ? -0.2 : -0.1 - Math.max(0, Math.cos(w + (i ? 0 : Math.PI))) * (0.7 + 0.4 * run) * go);
        const g = off(out[WING + i], chest, rest[CHEST], rest[WING + i]); frotY(g, -e * (0.5 - (fight ? 0.45 : 0))); frotZ(g, e * (c.down ? -0.5 : Math.sin(c.t * (fight ? 5 : 0.9)) * (fight ? 0.28 : 0.06)));
      }
      const t = off(out[TAIL], hip, rest[HIP], rest[TAIL]); frotY(t, Math.sin(c.t * 1.1 + c.seed) * 0.28); frotX(t, c.down ? 0.3 : 0.2 * run);
    } };
}

function onFours(v: PersonView): OtherRig {
  const f = v.form!, H = Math.max(0.3, v.height), r = rng(v.look.seed + 43), s = new Skin(), hide = HIDE[f.colour] ?? HIDE.grey, belly = mix(hide, BONE, 0.2), dark = shade(hide, 0.62), has = (p: string): boolean => (f.parts as readonly string[]).includes(p), k = 0.105, back = 0.6;
  const legs: [number, number][] = [[-0.12, -0.3], [0.12, -0.3], [-0.12, 0.36], [0.12, 0.36]];
  // The same bones: the front legs are the arms, the hind legs the legs.
  const rest: P3[] = [[0, back, 0.32], [0, back + 0.02, -0.24], [0, back + 0.22, -0.52], [-0.12, back - 0.03, -0.3], [0.12, back - 0.03, -0.3], [-0.125, 0.29, -0.27], [0.125, 0.29, -0.27], [-0.12, back - 0.03, 0.36], [0.12, back - 0.03, 0.36], [-0.125, 0.29, 0.43], [0.125, 0.29, 0.43], [0, back + 0.02, 0.48], [-0.06, back + 0.12, -0.18], [0.06, back + 0.12, -0.18]].map(([x, y, z]): P3 => [x * H, y * H, z * H]);
  s.tube([{ p: [0, H * (back + 0.01), H * 0.5], r: H * 0.075, w: [[HIP, 1]] }, { p: [0, H * back, H * 0.36], r: H * 0.15, w: [[HIP, 1]] }, { p: [0, H * (back - 0.01), H * 0.08], r: H * 0.135, w: [[HIP, 0.5], [CHEST, 0.5]] }, { p: [0, H * (back + 0.0), -H * 0.2], r: H * 0.172, w: [[CHEST, 1]] }, { p: [0, H * (back + 0.05), -H * 0.36], r: H * 0.12, w: [[CHEST, 1]] }], 14, [dark, hide, belly, hide, hide], [[CHEST, 1]]);
  s.tube([{ p: [0, H * (back + 0.03), -H * 0.32], r: H * 0.115, w: [[CHEST, 1]] }, { p: [0, H * (back + 0.13), -H * 0.44], r: H * 0.088, w: [[CHEST, 0.5], [HEAD, 0.5]] }, { p: rest[HEAD], r: H * 0.074, w: [[HEAD, 1]] }], 10, [hide, shade(hide, 1.05), hide], [[CHEST, 1]]); head(s, v, [0, rest[HEAD][1] + H * 0.03, rest[HEAD][2] - H * 0.05], H * k, 0.65, hide);
  legs.forEach(([x, z], i) => { const hind = i > 1, up = i < 2 ? UPPER + i : THIGH + i - 2, low = i < 2 ? LOWER + i : SHIN + i - 2, a = rest[up], b = rest[low], foot: P3 = [x * 1.05 * H, H * 0.03, (hind ? z + 0.02 : z - 0.01) * H]; s.ball(a, [H * 0.075, H * 0.1, H * 0.09], hide, [[up, 1]], 9, 6); s.tube([{ p: a, r: H * 0.066 }, { p: b, r: H * 0.038 }], 8, [hide, dark], [[up, 1]]); s.tube([{ p: b, r: H * 0.039 }, { p: [foot[0], H * 0.13, foot[2] + H * 0.015], r: H * 0.028 }, { p: foot, r: H * 0.032 }], 8, [dark, hide, dark], [[low, 1]]); s.ball([foot[0], H * 0.027, foot[2] - H * 0.03], [H * 0.044, H * 0.027, H * 0.055], dark, [[low, 1]], 8, 5); nails(s, [foot[0], H * 0.026, foot[2] - H * 0.065], H * 0.034, has('claws'), low, false, dark); });
  if (has('wings')) for (const [i, e] of [[0, -1], [1, 1]] as const) wing(s, rest[WING + i], e, H, WING + i, hide);
  rough(s, v, H, hide, r, (u) => ({ p: [0, H * (back + 0.12 + 0.03 * Math.sin(u * 3.1)), H * (0.42 - 0.72 * u)], bone: u < 0.45 ? HIP : CHEST, out: [0, 1, 0.3] }), H * 0.14); if (has('tail')) tail(s, rest[TAIL], H * 1.1, hide, 0.045);
  return { data: s.data(), rest, H, stride: (speed) => H * (0.8 + 0.2 * Math.min(5, speed)),
    pose(c, out) {
      const go = Math.min(1, c.speed / 1), run = Math.min(1, Math.max(0, c.speed - 2.5) / 3), w = c.phase * 6.2832, breath = Math.sin(c.t * 1.4 + c.seed), fight = HELD.has(c.anim), blow = c.anim === 'swing' || c.anim === 'thrust' ? Math.max(0, Math.sin(Math.min(1, c.since * 2.4) * Math.PI)) : 0;
      const hip = fset(out[HIP], 0, rest[HIP][1] + Math.sin(w * 2) * H * 0.012 * go, rest[HIP][2]); if (c.down) { frotZ(hip, 1.35); hip[10] = H * 0.16; } frotX(hip, c.down ? 0 : Math.sin(w) * 0.08 * run + (c.anim === 'brandish' ? 0.16 : 0) + blow * 0.14);
      const chest = off(out[CHEST], hip, rest[HIP], rest[CHEST]); frotX(chest, c.down ? 0 : breath * 0.012 - Math.sin(w) * 0.12 * run); const h = off(out[HEAD], chest, rest[CHEST], rest[HEAD]); frotY(h, c.down ? 0.2 : c.look + Math.sin(c.t * 0.5 + c.seed) * 0.16 * (1 - go)); frotX(h, c.down ? 0 : -0.06 + breath * 0.02 - blow * 0.45 + (fight ? 0.16 : 0) - 0.12 * run);
      for (let i = 0; i < 4; i++) { const hind = i > 1, up = i < 2 ? UPPER + i : THIGH + i - 2, low = i < 2 ? LOWER + i : SHIN + i - 2, q = w + (run > 0.5 ? (hind ? Math.PI * 0.85 : 0) + (i % 2) * 0.5 : (i % 2 ? Math.PI : 0) + (hind ? Math.PI : 0)), from = hind ? hip : chest, a = off(out[up], from, rest[hind ? HIP : CHEST], rest[up]); frotX(a, c.down ? (hind ? -0.3 : 0.4) : Math.sin(q) * (0.38 + 0.3 * run) * go + (blow && i === 1 ? 1.1 * blow : 0)); frotX(off(out[low], a, rest[up], rest[low]), c.down ? 0.3 : (hind ? 1 : -1) * Math.max(0, Math.cos(q)) * (0.55 + 0.4 * run) * go * (hind ? -1 : 1)); }
      for (const [i, e] of [[0, -1], [1, 1]] as const) { const g = off(out[WING + i], chest, rest[CHEST], rest[WING + i]); frotX(g, -0.35); frotY(g, -e * (fight ? 0.05 : 0.55)); frotZ(g, e * (c.down ? 0 : Math.sin(c.t * (fight ? 5 : 0.8)) * (fight ? 0.3 : 0.05) + (fight ? 0.3 : 0))); }
      const t = off(out[TAIL], hip, rest[HIP], rest[TAIL]); frotY(t, Math.sin(c.t * 1.2 + c.seed) * 0.3); frotX(t, c.down ? 0 : 0.12 * run);
    } };
}
/** Spines along the back, and tufts of fur. */
function rough(s: Skin, v: PersonView, H: number, hide: RGB, r: () => number, at: (u: number) => { p: P3; bone: number; out: P3 }, wide: number): void {
  const parts = v.form!.parts as readonly string[]; if (parts.includes('spines')) for (let i = 0; i < 8; i++) { const { p, bone, out } = at((i + 0.5) / 8), l = H * (0.05 + 0.055 * Math.sin((i + 0.5) / 8 * 3.14)); s.tube([{ p, r: H * 0.014 }, { p: [p[0], p[1] + out[1] * l, p[2] + out[2] * l], r: 0 }], 5, [shade(hide, 0.6), BONE], [[bone, 1]]); }
  if (parts.includes('fur')) for (let i = 0; i < 90; i++) { const { p, bone, out } = at(r()), x = (r() * 2 - 1) * 0.95, l = H * (0.035 + r() * 0.03), drop = Math.abs(x); s.tube([{ p: [x * wide, p[1] - drop * drop * wide * 0.75 * out[1], p[2] - drop * drop * wide * 0.8 * out[2]], r: H * 0.013 }, { p: [x * wide * 1.25, p[1] - drop * drop * wide * out[1] - l * 0.5 * out[2] + l * 0.5 * out[1], p[2] + l * (0.7 + 0.4 * out[2]) - drop * wide * 0.5 * out[2]], r: 0 }], 4, [shade(hide, 0.75 + r() * 0.3), shade(hide, 1.15 + r() * 0.25)], [[bone, 1]]); }
}
function tail(s: Skin, t: P3, H: number, hide: RGB, limb: number): void { s.tube([{ p: t, r: H * limb * 1.15 }, { p: [0, t[1] - H * 0.09, t[2] + H * 0.17], r: H * limb * 0.85 }, { p: [0, t[1] - H * 0.2, t[2] + H * 0.34], r: H * limb * 0.5 }, { p: [0, t[1] - H * 0.19, t[2] + H * 0.5], r: 0 }], 8, [hide, hide, shade(hide, 0.8), shade(hide, 0.6)], [[TAIL, 1]]); }

export const monster = (v: PersonView): OtherRig | undefined => (v.form ? (v.form.body === 'four-legged' ? onFours(v) : upright(v)) : undefined);
