import type { PersonView } from '../../../shared/scene.ts';
import { fcopy, fmove, frotX, frotY, frotZ, fset, type Frame } from '../gfx/frame.ts';
import { clamp, hex, lerp, mix, rng, shade, smooth, type P3, type RGB } from '../gfx/geo.ts';
import { Skin } from './body.ts';
import type { OtherCtx, OtherRig } from './nonhuman.ts';
import { frac, hash, keys, TAU } from './pose.ts';

type Pt = { p: P3; r: number; w?: [number, number][] };
const off = (o: Frame, from: Frame, a: P3, b: P3): Frame => { fcopy(o, from); return fmove(o, b[0] - a[0], b[1] - a[1], b[2] - a[2]); };
const oval = (rx: number, ry: number, n = 10): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * ry]; });

/** Two-bone leg in the plane of travel. The foot is where it was put, whatever the body does. fold 1 sends the joint back. */
function leg(up: Frame, low: Frame, l1: number, l2: number, fx: number, fy: number, fz: number, fold: number): void {
  const x = up[9], y = up[10], z = up[11], dy = fy - y, dz = fz - z, dx = fx - x;
  const full = Math.hypot(dx, dy, dz), L = clamp(full, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999), a = Math.atan2(-dz, -dy), side = Math.atan2(dx, Math.hypot(dy, dz));
  const u = Math.acos(clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1)), w = Math.acos(clamp((l2 * l2 + L * L - l1 * l1) / (2 * l2 * L), -1, 1));
  fset(up, x, y, z); frotZ(up, side); frotX(up, a - fold * u);
  fcopy(low, up); fmove(low, 0, -l1, 0); frotX(low, fold * (u + w));
}
/** Slow personal choice: which of n things to do now, how far into it, 0 to 1. */
const mood = (c: OtherCtx, hz: number, k: number): { n: number; q: number } => { const v = c.t * hz + c.seed * 0.37 + k; return { n: Math.floor(v), q: frac(v) }; };

interface Spec {
  /** Height of the back, half the body between hip and shoulder, trunk at chest and belly, all in total heights. */
  back: number; half: number; chest: number; belly: number; gauge: number;
  neck: number; rise: number; thick: number;
  head: number; snout: number; muzzle: number;
  limb: number;
  coat: RGB; under: RGB; point: RGB; eye: RGB;
  ears: 'prick' | 'drop' | 'side';
  tail: number[]; tailR: number;
  horns: number; beard: number;
  patch: RGB | null; stripes: boolean;
  /** Stride length per height. */
  pace: number;
}
const BODY = 0, CHEST = 1, NECK = 2, HEAD = 3, LEGS = 4, TAIL = 12, TIP = 13, EARL = 14, EARR = 15;

function beast(v: PersonView, s: Spec, kind: 'goat' | 'dog' | 'cat'): OtherRig {
  const H = Math.max(0.1, v.height), k = new Skin(), r = rng(v.look.seed + 41);
  const by = s.back * H, h = s.half * H, cr = s.chest * H, br = s.belly * H, gx = s.gauge * H, axis = by - cr;
  const hipY = axis - cr * 0.15, foot = s.limb * H * 1.1, l1 = (hipY - foot) * 0.50, l2 = (hipY - foot) * 0.50 + foot * 0.2;
  const neckAt: P3 = [0, axis + cr * 0.45, -h - cr * 0.35], ny = Math.sin(s.rise), nz = Math.cos(s.rise);
  const headAt: P3 = [0, neckAt[1] + ny * s.neck * H, neckAt[2] - nz * s.neck * H], hr = s.head * H;
  const tailAt: P3 = [0, axis + br * 0.6, h + br * 0.75];
  const rest: P3[] = [[0, axis, h], [0, axis, 0], neckAt, headAt];
  for (const z of [-h, h]) for (const e of [-1, 1]) rest.push([e * gx, hipY, z]);
  for (const z of [-h, h]) for (const e of [-1, 1]) rest.push([e * gx, hipY - l1, z]);
  const tl = s.tail.length > 2 ? 0.5 : 1, tp = (i: number): P3 => { let y = tailAt[1], z = tailAt[2]; for (let j = 0; j < i; j++) { y += s.tail[j * 2] * H; z += s.tail[j * 2 + 1] * H; } return [0, y, z]; };
  const segs = s.tail.length / 2, mid = Math.max(1, Math.round(segs * tl));
  rest.push(tailAt, tp(mid));
  const earY = headAt[1] + hr * 0.75, earZ = headAt[2] + hr * 0.15;
  for (const e of [-1, 1]) rest.push([e * hr * 0.55, earY, earZ]);

  // Trunk, drawn as one tube so that the back stays a single line.
  const trunk: Pt[] = [
    { p: [0, axis + br * 0.1, h + br * 1.0], r: br * 0.35, w: [[BODY, 1]] }, { p: [0, axis + br * 0.06, h + br * 0.72], r: br * 0.82, w: [[BODY, 1]] }, { p: [0, axis, h * 0.75], r: br * 1.03, w: [[BODY, 1]] },
    { p: [0, axis - (kind === 'goat' ? br * 0.12 : 0), h * 0.1], r: br * (kind === 'goat' ? 1.12 : 0.96), w: [[BODY, 0.5], [CHEST, 0.5]] }, { p: [0, axis - cr * 0.05, -h * 0.6], r: cr, w: [[CHEST, 1]] },
    { p: [0, axis + cr * 0.05, -h - cr * 0.35], r: cr * 0.86, w: [[CHEST, 1]] }, { p: [0, axis + cr * 0.15, -h - cr * 0.85], r: cr * 0.42, w: [[CHEST, 1]] },
  ];
  k.tube(trunk, 12, [s.coat, s.coat, shade(s.coat, 1.05), s.coat, shade(s.coat, 1.04), s.coat, s.under], [[CHEST, 1]], kind === 'goat' ? 0.84 : 0.88);
  k.ball([0, axis - br * 0.42, -h * 0.1], [br * 0.66, br * 0.60, h * 0.95], s.under, [[CHEST, 0.5], [BODY, 0.5]], 9, 5);
  for (const e of [-1, 1]) { k.ball([e * gx * 0.95, hipY + l1 * 0.05, h], [br * 0.42, l1 * 0.62, br * 0.70], s.coat, [[BODY, 0.6], [LEGS + (e < 0 ? 2 : 3), 0.4]], 9, 5); k.ball([e * gx * 0.95, hipY + l1 * 0.05, -h], [cr * 0.36, l1 * 0.52, cr * 0.52], s.coat, [[CHEST, 0.6], [LEGS + (e < 0 ? 0 : 1), 0.4]], 9, 5); }
  if (s.patch) for (let i = 0; i < 4; i++) { const e = r() > 0.5 ? 1 : -1, z = lerp(-h, h, r()), q = br * (0.42 + r() * 0.4); k.ball([e * br * 0.50, axis + br * (0.22 + r() * 0.25), z], [br * 0.50, q * 0.8, q], s.patch, [[z > 0 ? BODY : CHEST, 1]], 8, 5); }
  if (s.stripes) for (let i = 0; i < 6; i++) { const z = lerp(-h * 0.9, h * 1.1, i / 5), q = br * 1.02; k.tube([-1.25, -0.6, 0, 0.6, 1.25].map((a) => ({ p: [Math.sin(a) * q * 0.88, axis + Math.cos(a) * q, z + Math.abs(a) * br * 0.12] as P3, r: Math.abs(a) > 1 ? 0 : br * 0.075 })), 4, shade(s.coat, 0.55), [[z > 0 ? BODY : CHEST, 1]], 1, [0, 0, 1]); }

  // Neck and head.
  k.tube([{ p: [0, axis + cr * 0.12, -h - cr * 0.1], r: cr * 0.72, w: [[CHEST, 1]] }, { p: neckAt, r: s.thick * H * 1.12, w: [[NECK, 0.7], [CHEST, 0.3]] }, { p: [0, (neckAt[1] + headAt[1]) / 2, (neckAt[2] + headAt[2]) / 2], r: s.thick * H * 0.95, w: [[NECK, 1]] }, { p: [0, headAt[1] + hr * 0.1, headAt[2] + hr * 0.1], r: s.thick * H * 0.78, w: [[NECK, 0.4], [HEAD, 0.6]] }], 10, s.coat, [[NECK, 1]]);
  const hc: P3 = [0, headAt[1] + hr * 0.25, headAt[2] - hr * 0.25], sl = s.snout * H, drop = kind === 'goat' ? 0.55 : 0.28;
  k.ball(hc, [hr * (kind === 'cat' ? 1.06 : 0.88), hr * 0.92, hr * 1.02], s.coat, [[HEAD, 1]], 12, 7);
  k.tube([{ p: [0, hc[1] - hr * 0.12, hc[2] - hr * 0.4], r: hr * 0.68 }, { p: [0, hc[1] - hr * 0.24 - sl * drop * 0.5, hc[2] - hr * 0.75 - sl * 0.5], r: s.muzzle * H * 1.05 }, { p: [0, hc[1] - hr * 0.28 - sl * drop, hc[2] - hr * 0.75 - sl], r: s.muzzle * H * 0.86 }, { p: [0, hc[1] - hr * 0.30 - sl * drop, hc[2] - hr * 0.80 - sl - s.muzzle * H * 0.4], r: s.muzzle * H * 0.4 }], 10, [s.coat, mix(s.coat, s.under, 0.6), s.under, s.under], [[HEAD, 1]], 0.88);
  const nose: P3 = [0, hc[1] - hr * 0.26 - sl * drop + s.muzzle * H * 0.42, hc[2] - hr * 0.80 - sl - s.muzzle * H * 0.32];
  k.ball(nose, [s.muzzle * H * (kind === 'dog' ? 0.44 : 0.30), s.muzzle * H * 0.28, s.muzzle * H * 0.28], kind === 'cat' ? hex('#c98a80') : hex('#2f2927'), [[HEAD, 1]], 7, 4);
  k.decal([0, nose[1] - s.muzzle * H * 0.62, nose[2] - s.muzzle * H * 0.06], 0, [[-s.muzzle * H * 0.42, -s.muzzle * H * 0.06], [s.muzzle * H * 0.42, -s.muzzle * H * 0.06], [0, s.muzzle * H * 0.08]], shade(s.point, 0.6), [[HEAD, 1]], H * 0.002);
  for (const e of [-1, 1]) {
    const yaw = -e * (kind === 'goat' ? 0.95 : 0.52), n = hr * (kind === 'goat' ? 0.90 : 0.95), at: P3 = [Math.sin(-yaw) * n, hc[1] + hr * 0.16, hc[2] - Math.cos(yaw) * n * 1.03], q = hr * (kind === 'cat' ? 0.25 : 0.19);
    k.decal(at, yaw, oval(q * 1.15, q * 1.2), kind === 'dog' ? shade(s.coat, 0.5) : hex('#2c2622'), [[HEAD, 1]], hr * 0.03);
    k.decal(at, yaw, oval(q * 0.95, q), s.eye, [[HEAD, 1]], hr * 0.05);
    k.decal(at, yaw, kind === 'goat' ? oval(q * 0.7, q * 0.28, 8) : kind === 'cat' ? oval(q * 0.24, q * 0.85, 8) : oval(q * 0.58, q * 0.66, 8), hex('#1c1917'), [[HEAD, 1]], hr * 0.07);
    k.decal([at[0], at[1], at[2]], yaw, oval(q * 0.2, q * 0.2, 6).map(([x, y]) => [x + q * 0.28, y + q * 0.36]), hex('#fbf6ea'), [[HEAD, 1]], hr * 0.09);
    const E = e < 0 ? EARL : EARR, a: P3 = [e * hr * 0.55, earY, earZ], inner = mix(s.under, hex('#d9a090'), 0.5);
    if (s.ears === 'prick') { k.tube([{ p: [a[0], a[1] - hr * 0.25, a[2]], r: hr * 0.42 }, { p: [a[0] + e * hr * 0.10, a[1] + hr * 0.25, a[2]], r: hr * 0.27 }, { p: [a[0] + e * hr * 0.18, a[1] + hr * 0.78, a[2] + hr * 0.04], r: 0 }], 7, s.point, [[E, 1]], 0.42); k.tube([{ p: [a[0] + e * hr * 0.02, a[1] - hr * 0.1, a[2] - hr * 0.13], r: hr * 0.24 }, { p: [a[0] + e * hr * 0.15, a[1] + hr * 0.55, a[2] - hr * 0.06], r: 0 }], 5, inner, [[E, 1]], 0.3); }
    else if (s.ears === 'drop') k.tube([{ p: a, r: hr * 0.22 }, { p: [a[0] + e * hr * 0.42, a[1] - hr * 0.12, a[2]], r: hr * 0.34 }, { p: [a[0] + e * hr * 0.56, a[1] - hr * 0.72, a[2] - hr * 0.04], r: hr * 0.32 }, { p: [a[0] + e * hr * 0.52, a[1] - hr * 1.15, a[2] - hr * 0.08], r: hr * 0.05 }], 7, s.point, [[E, 1]], 0.36);
    else k.tube([{ p: a, r: hr * 0.18 }, { p: [a[0] + e * hr * 0.65, a[1] - hr * 0.10, a[2] + hr * 0.1], r: hr * 0.25 }, { p: [a[0] + e * hr * 1.30, a[1] - hr * 0.38, a[2] + hr * 0.16], r: hr * 0.04 }], 6, s.point, [[E, 1]], 0.4);
    if (s.horns > 0) k.tube([0, 0.33, 0.66, 1].map((u) => ({ p: [e * hr * (0.30 + u * 0.42), hc[1] + hr * 0.78 + Math.sin(u * 1.9) * s.horns * H, hc[2] + hr * 0.12 + (1 - Math.cos(u * 1.9)) * s.horns * H * 0.9] as P3, r: hr * 0.19 * (1 - u * 0.9) })), 6, [hex('#8d7d66'), hex('#6f614e')], [[HEAD, 1]]);
  }
  if (s.beard > 0) { k.loose = 0.5; k.tube([{ p: [0, nose[1] - s.muzzle * H * 1.05, nose[2] + s.muzzle * H * 0.8], r: s.muzzle * H * 0.42 }, { p: [0, nose[1] - s.muzzle * H * 1.9, nose[2] + s.muzzle * H * 0.9], r: s.muzzle * H * 0.26 }, { p: [0, nose[1] - s.beard * H - s.muzzle * H, nose[2] + s.muzzle * H * 1.0], r: 0 }], 6, shade(s.under, 0.92), [[HEAD, 1]]); k.loose = 0; }
  if (kind === 'cat') for (const e of [-1, 1]) for (let i = 0; i < 3; i++) k.tube([{ p: [e * s.muzzle * H * 0.6, nose[1] - H * 0.012, nose[2] + H * 0.02], r: H * 0.0035 }, { p: [e * H * 0.20, nose[1] + H * (i - 1.2) * 0.035, nose[2] + H * 0.05], r: 0 }], 3, hex('#f0ead8'), [[HEAD, 1]]);

  for (let i = 0; i < 4; i++) {
    const back = i > 1, a = rest[LEGS + i], b = rest[LEGS + 4 + i], t = s.limb * H, sock = kind === 'goat' ? s.coat : s.under;
    k.tube([{ p: [a[0], a[1] + l1 * 0.1, a[2]], r: t * (back ? 1.75 : 1.5) }, { p: [a[0], a[1] - l1 * 0.55, a[2]], r: t * 1.2 }, { p: [b[0], b[1], b[2]], r: t * 1.02, w: [[LEGS + i, 0.5], [LEGS + 4 + i, 0.5]] }], 7, s.coat, [[LEGS + i, 1]]);
    k.tube([{ p: b, r: t * 1.0, w: [[LEGS + i, 0.5], [LEGS + 4 + i, 0.5]] }, { p: [b[0], b[1] - l2 * 0.5, b[2]], r: t * 0.82 }, { p: [b[0], b[1] - l2 * 0.88, b[2]], r: t * 0.86 }], 7, [s.coat, mix(s.coat, sock, 0.5), sock], [[LEGS + 4 + i, 1]]);
    k.ball([b[0], b[1] - l2 - foot * 0.02 + t * 0.55, b[2] - t * 0.55], [t * 1.12, t * 0.75, t * 1.5], kind === 'goat' ? hex('#40372f') : sock, [[LEGS + 4 + i, 1]], 8, 4);
  }
  const path: Pt[] = Array.from({ length: segs + 1 }, (_, i) => ({ p: tp(i), r: s.tailR * H * (i === segs ? 0.25 : kind === 'dog' ? 0.8 + Math.sin((i / segs) * Math.PI) * 0.5 : 1 - i / segs * 0.3), w: i < mid ? [[TAIL, 1]] : i === mid && segs > 1 ? [[TAIL, 0.5], [TIP, 0.5]] : [[TIP, 1]] }));
  k.tube(path, 7, path.map((_, i) => (i === segs ? s.under : s.coat)), [[TAIL, 1]]);

  const fx = Array.from({ length: 4 }, (_, i) => (i % 2 ? 1 : -1) * gx * 0.92), fz = Array.from({ length: 4 }, (_, i) => (i > 1 ? h : -h)), reach = l1 + l2, sole = hipY - l1 - l2;
  let lie = 0, sit = 0, graze = 0, last = 0;
  return {
    data: k.data(), rest, H,
    stride: (speed) => Math.max(H * s.pace, H * s.pace * 0.7 + speed * 0.22),
    pose(c, out) {
      const t = c.t, ease = 1 - Math.exp(-Math.min(0.2, Math.abs(t - last)) * 5), go = clamp(c.speed / (H * 0.6), 0, 1), run = c.anim === 'run' || c.speed > H * 4 ? go : 0;
      last = t;
      const rests = mood(c, 0.035, 2), down = c.down || c.posture === 'lie' || c.anim === 'sleep', asleep = c.anim === 'sleep' || c.posture === 'dead';
      // An idle dog or cat sits down by itself now and then. That is posture, not news.
      const seat = !down && go < 0.05 && c.anim !== 'eat' && (c.posture === 'sit' || (kind !== 'goat' && hash(rests.n + c.seed * 3.3) > 0.45));
      const eats = !down && go < 0.05 && (c.anim === 'eat' || (kind === 'goat' && c.anim === 'idle' && hash(rests.n * 1.7 + c.seed) > 0.4)), look = mood(c, 0.13, 5);
      lie += ((down ? 1 : 0) - lie) * ease; sit += ((seat ? 1 : 0) - sit) * ease; graze += ((eats ? keys(frac(t * 0.09 + c.seed * 0.21), 0, 0, 0.06, 1, 0.8, 1, 0.88, 0) : 0) - graze) * ease;
      const w = c.phase * TAU, breath = Math.sin(t * (asleep ? 1.6 : 2.6) + c.seed) * H * 0.006;
      const bob = Math.sin(w * 2) * H * 0.012 * go * (1 - run) + run * Math.sin(w) * H * 0.045, rock = run * Math.cos(w) * 0.16;
      const stand = axis - H * 0.012, y = lerp(stand, br * 0.86, lie) + breath + bob, lift = sit * (kind === 'cat' ? 0.92 : 0.78);
      const drop = sit * (axis - br * 1.0);
      const b = fset(out[BODY], 0, y - drop, h * (1 - sit * 0.35));
      const cat = kind === 'cat', curl = lie * (asleep && kind !== 'goat' ? 1 : 0.15) * (c.seed % 2 ? 1 : -1);
      frotX(b, lift + rock - graze * 0.10); frotY(b, Math.sin(w) * 0.05 * go - curl * 0.35); frotZ(b, lie * 0.16 * (c.seed % 2 ? 1 : -1) + Math.sin(w) * 0.03 * go);
      const ch = off(out[CHEST], b, rest[BODY], rest[CHEST]);
      frotX(ch, -rock * 0.8 - sit * 0.12 - graze * 0.06); frotY(ch, curl * 0.95 - Math.sin(w) * 0.06 * go);
      const n = off(out[NECK], ch, rest[CHEST], rest[NECK]);
      const idle = (1 - graze) * (1 - lie), nod = Math.sin(w * 2 + 0.6) * 0.06 * go * (1 - run), scan = (hash(look.n + c.seed) - 0.5) * 1.1 * keys(look.q, 0, 0, 0.12, 1, 0.8, 1, 1, 0) * (1 - go) * (1 - graze);
      const chew = eats ? Math.sin(t * 7) * 0.05 : 0, down0 = -(s.rise + (kind === 'goat' ? 0.92 : 0.75));
      frotX(n, graze * (down0 + Math.sin(t * 2.1) * 0.06) - sit * 0.42 - lie * (asleep ? s.rise + 0.25 : 0.05) - run * 0.30 + nod); frotY(n, (c.look * 0.5 + scan * 0.5) * idle + curl * 0.95);
      const hd = off(out[HEAD], n, rest[NECK], rest[HEAD]);
      frotY(hd, (c.look * 0.5 + scan * 0.5) * idle + curl * 0.75); frotX(hd, graze * (kind === 'goat' ? 0.35 : 0.2) - lie * (asleep ? -0.1 : 0) - sit * (lift - 0.55) + run * 0.25 - nod + chew + (c.talking ? Math.abs(Math.sin(t * 9)) * 0.25 : 0)); frotZ(hd, (hash(look.n * 2.3) - 0.5) * 0.4 * idle * (1 - go));
      for (let i = 0; i < 4; i++) {
        const back = i > 1, a = off(out[LEGS + i], back ? b : ch, rest[back ? BODY : CHEST], rest[LEGS + i]), e = i % 2 ? 1 : -1;
        // Walk: hind, fore, hind, fore. Run: hind pair, then fore pair.
        const p0 = back ? (i === 2 ? 0 : 0.5) : i === 0 ? 0.25 : 0.75, p1 = back ? (i === 2 ? 0 : 0.10) : i === 0 ? 0.48 : 0.58, q = frac(c.phase + lerp(p0, p1, run)), duty = lerp(0.62, 0.42, run), st = H * s.pace * lerp(0.62, 0.95, run) * 0.5 * go;
        const on = q < duty, u = on ? q / duty : (q - duty) / (1 - duty), sw = u * u * (3 - 2 * u);
        let z = fz[i] + (on ? lerp(-st, st, u) : lerp(st, -st, sw)), yy = on ? 0 : Math.sin(u * Math.PI) * H * lerp(0.075, 0.16, run) * go, x = fx[i];
        if (sit > 0.01) { z = lerp(z, back ? h * 0.65 - reach * 0.26 : h * 0.65 - Math.cos(lift) * 2 * h * 0.94, sit); x *= 1 + (back ? 0.55 : -0.12) * sit; }
        if (lie > 0.01) { z = lerp(z, back ? h - reach * 0.48 : -h - reach * (asleep && !cat ? 0.72 : 0.56), lie); yy = lerp(yy, s.limb * H * 0.35, lie); x = lerp(x, e * gx * (back ? 1.45 : 1.0), lie); }
        leg(a, out[LEGS + 4 + i], l1, l2, x, sole + yy + (sole < 0 ? -sole : 0), z, back ? 1 : lie > 0.5 ? 1 : -1);
      }
      const tail = off(out[TAIL], b, rest[BODY], rest[TAIL]), wag = kind === 'dog' ? Math.sin(t * (c.near ? 15 : 7)) * (c.near ? 0.65 : 0.22) * (asleep ? 0 : 1) : kind === 'cat' ? Math.sin(t * 1.1 + c.seed) * 0.35 : Math.sin(t * 13) * 0.5 * (hash(look.n * 3.1 + c.seed) > 0.75 ? 1 : 0);
      frotX(tail, -lift * 0.85 - lie * (kind === 'goat' ? 0.1 : cat ? 1.35 : 0.9) - run * 0.35 + (cat && go > 0.1 ? 0.45 : 0)); frotY(tail, wag * (1 - lie * 0.7) + curl * (cat ? 1.5 : 0.8));
      const tip = off(out[TIP], tail, rest[TAIL], rest[TIP]); frotY(tip, wag * 0.8 + curl * 1.1); frotX(tip, cat ? Math.sin(t * 0.8 + c.seed) * 0.3 * (1 - lie) : 0);
      for (const [E, e] of [[EARL, -1], [EARR, 1]] as const) { const o = off(out[E], hd, rest[HEAD], rest[E]), fl = keys(frac(t * 0.21 + c.seed * 0.3 + e * 0.13), 0.9, 0, 0.93, 1, 0.96, 0) * 0.5; frotZ(o, -e * (fl + run * 0.4)); frotX(o, -run * 0.4); }
    },
  };
}

const pick = <T>(list: readonly T[], u: number): T => list[Math.floor(u * list.length) % list.length];

function goat(v: PersonView): OtherRig {
  const r = rng(v.look.seed + 5), kid = v.height < 0.6, coat = pick([hex('#efe7d6'), hex('#8a5f3d'), hex('#d8c6a4'), hex('#6d625a')], r());
  return beast(v, { back: 0.70, half: 0.235, chest: 0.155, belly: 0.165, gauge: 0.088, neck: 0.22, rise: 0.92, thick: 0.078, head: kid ? 0.108 : 0.090, snout: kid ? 0.075 : 0.105, muzzle: 0.050, limb: 0.028, coat, under: mix(coat, hex('#f3ecdc'), 0.55), point: shade(coat, 0.72), eye: hex('#d9a948'), ears: 'side', tail: [0.03, 0.05, 0.045, 0.035], tailR: 0.032, horns: kid ? 0.03 : 0.12 + r() * 0.04, beard: kid ? 0 : v.look.beard > 0 || r() > 0.4 ? 0.07 : 0, patch: r() > 0.5 ? shade(coat, coat[0] > 0.8 ? 0.55 : 1.4) : null, stripes: false, pace: 0.78 }, 'goat');
}
function dog(v: PersonView): OtherRig {
  const r = rng(v.look.seed + 6), pup = v.height < 0.4, coat = pick([hex('#c08a4e'), hex('#4c4541'), hex('#9c6b43'), hex('#e2d5bb')], r());
  return beast(v, { back: 0.70, half: 0.27, chest: 0.160, belly: 0.130, gauge: 0.092, neck: 0.17, rise: 0.85, thick: 0.092, head: pup ? 0.165 : 0.132, snout: pup ? 0.055 : 0.105, muzzle: 0.066, limb: 0.034, coat, under: hex('#f1e6d0'), point: shade(coat, 0.72), eye: hex('#7a4a25'), ears: r() > 0.5 ? 'drop' : 'prick', tail: [0.10, 0.06, 0.12, 0.01, 0.09, -0.05], tailR: 0.042, horns: 0, beard: 0, patch: r() > 0.55 ? shade(coat, 0.6) : null, stripes: false, pace: 0.95 }, 'dog');
}
function cat(v: PersonView): OtherRig {
  const r = rng(v.look.seed + 7), kit = v.height < 0.2, n = r(), coat = pick([hex('#d58b45'), hex('#8b8a86'), hex('#3d3936'), hex('#ece3d2'), hex('#a88b66')], n);
  return beast(v, { back: 0.74, half: 0.38, chest: 0.175, belly: 0.170, gauge: 0.098, neck: 0.15, rise: 0.75, thick: 0.120, head: kit ? 0.235 : 0.205, snout: 0.030, muzzle: 0.080, limb: 0.046, coat, under: hex('#f4ecdc'), point: shade(coat, 0.82), eye: pick([hex('#b9c74e'), hex('#e0b13f'), hex('#7fb7a4')], r()), ears: 'prick', tail: [0.12, 0.14, 0.18, 0.10, 0.20, 0.02, 0.16, -0.07], tailR: 0.050, horns: 0, beard: 0, patch: n > 0.6 && n < 0.8 ? hex('#c98a4a') : null, stripes: n < 0.4 || n > 0.8, pace: 1.35 }, 'cat');
}

function hen(v: PersonView): OtherRig {
  const H = Math.max(0.08, v.height), r = rng(v.look.seed + 8), s = new Skin(), chick = H < 0.22;
  const coat = chick ? hex('#efcf6a') : pick([hex('#b8683a'), hex('#efe6d3'), hex('#5a4a42'), hex('#d9a35c')], r()), dark = shade(coat, 0.7), red = hex('#c43c30'), horn = hex('#e0a63e');
  const [B0, NK, HD, WL, WR, TL, L1, R1, L2, R2] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const c0: P3 = [0, H * 0.46, 0], hipY = H * 0.34, l = hipY * 0.52, gx = H * 0.095;
  const rest: P3[] = [c0, [0, H * 0.56, -H * 0.20], [0, H * 0.82, -H * 0.29], [-H * 0.185, H * 0.54, -H * 0.06], [H * 0.185, H * 0.54, -H * 0.06], [0, H * 0.54, H * 0.24], [-gx, hipY, H * 0.01], [gx, hipY, H * 0.01], [-gx, hipY - l, H * 0.01], [gx, hipY - l, H * 0.01]];
  const body: [number, number][] = [[B0, 1]];
  s.tube([{ p: [0, H * 0.60, H * 0.36], r: H * 0.06 }, { p: [0, H * 0.54, H * 0.24], r: H * 0.17 }, { p: [0, H * 0.47, H * 0.05], r: H * 0.232 }, { p: [0, H * 0.46, -H * 0.12], r: H * 0.215 }, { p: [0, H * 0.52, -H * 0.24], r: H * 0.12 }], 12, [dark, coat, coat, shade(coat, 1.08), shade(coat, 1.12)], body, 0.88);
  s.tube([{ p: [0, H * 0.50, -H * 0.14], r: H * 0.155, w: [[B0, 0.6], [NK, 0.4]] }, { p: [0, H * 0.64, -H * 0.235], r: H * 0.098, w: [[NK, 1]] }, { p: [0, H * 0.78, -H * 0.285], r: H * 0.070, w: [[NK, 0.5], [HD, 0.5]] }, { p: [0, H * 0.84, -H * 0.295], r: H * 0.058, w: [[HD, 1]] }], 10, [coat, shade(coat, 1.12), shade(coat, 1.15), shade(coat, 1.12)], [[NK, 1]]);
  const hc: P3 = [0, H * 0.865, -H * 0.305], hw: [number, number][] = [[HD, 1]], big = chick ? 1.35 : 1;
  s.ball(hc, [H * 0.074 * big, H * 0.074 * big, H * 0.082 * big], shade(coat, 1.12), hw, 10, 6);
  s.tube([{ p: [0, hc[1] - H * 0.006, hc[2] - H * 0.055], r: H * 0.030 }, { p: [0, hc[1] - H * 0.022, hc[2] - H * 0.145], r: 0 }], 6, horn, hw);
  if (!chick) { for (let i = 0; i < 4; i++) s.ball([0, hc[1] + H * (0.082 + (i % 2 ? 0.016 : 0)), hc[2] + H * (-0.055 + i * 0.036)], [H * 0.013, H * 0.034, H * 0.024], red, hw, 6, 4); for (const e of [-1, 1]) s.ball([e * H * 0.018, hc[1] - H * 0.062, hc[2] - H * 0.062], [H * 0.013, H * 0.032, H * 0.018], red, hw, 6, 4); }
  for (const e of [-1, 1]) {
    const yaw = -e * 1.05, n = H * 0.076 * big, at: P3 = [e * Math.sin(1.05) * n, hc[1] + H * 0.012, hc[2] - Math.cos(1.05) * n * 1.08];
    s.decal(at, yaw, oval(H * 0.020 * big, H * 0.021 * big), hex('#e7a23a'), hw, H * 0.004); s.decal(at, yaw, oval(H * 0.013 * big, H * 0.014 * big, 8), hex('#1c1917'), hw, H * 0.006); s.decal(at, yaw, oval(H * 0.004, H * 0.004, 5).map(([x, y]) => [x + H * 0.005, y + H * 0.007]), hex('#fff8ea'), hw, H * 0.008);
    const W = e < 0 ? WL : WR;
    for (let i = 0; i < 3; i++) s.tube([{ p: [e * H * (0.190 - i * 0.004), H * (0.555 - i * 0.055), -H * 0.09], r: H * (0.072 - i * 0.012) }, { p: [e * H * (0.212 - i * 0.004), H * (0.525 - i * 0.050), H * 0.05], r: H * (0.082 - i * 0.012) }, { p: [e * H * 0.175, H * (0.545 - i * 0.045), H * (0.25 - i * 0.03)], r: 0 }], 7, [shade(coat, 1.02 - i * 0.1), shade(coat, 0.94 - i * 0.1), dark], [[W, 1]], 0.34, [e, 0, 0]);
    const L = e < 0 ? L1 : R1, K = e < 0 ? L2 : R2, x = e * gx, z = H * 0.01, y = hipY - l;
    s.tube([{ p: [x, hipY + H * 0.05, z], r: H * 0.075 }, { p: [x, y + l * 0.35, z], r: H * 0.045 }, { p: [x, y, z], r: H * 0.018 }], 7, [coat, coat, horn], [[L, 1]]);
    s.tube([{ p: [x, y, z], r: H * 0.016 }, { p: [x, H * 0.012, z], r: H * 0.014 }], 5, horn, [[K, 1]]);
    for (const a of [-0.55, 0, 0.55, Math.PI]) s.tube([{ p: [x, H * 0.014, z], r: H * 0.013 }, { p: [x + Math.sin(a) * H * 0.075, H * 0.008, z - Math.cos(a) * H * (a > 2 ? 0.045 : 0.085)], r: H * 0.004 }], 4, horn, [[K, 1]]);
  }
  if (!chick) { s.loose = 0.35; for (let i = -3; i <= 3; i++) { const a = i * 0.20; s.tube([{ p: [i * H * 0.018, H * 0.56, H * 0.27], r: H * 0.045 }, { p: [Math.sin(a) * H * 0.16, H * 0.72, H * 0.41], r: H * 0.052 }, { p: [Math.sin(a) * H * 0.26, H * (0.90 - Math.abs(i) * 0.03), H * (0.46 + (i % 2) * 0.012)], r: 0 }], 5, [coat, dark, shade(dark, 0.8)], [[TL, 1]], 0.35); } s.loose = 0; }
  let sleep = 0, last = 0, sit = 0;
  return {
    data: s.data(), rest, H,
    stride: () => H * 0.85,
    pose(c, out) {
      const t = c.t, ease = 1 - Math.exp(-Math.min(0.2, Math.abs(t - last)) * 5), go = clamp(c.speed / (H * 0.5), 0, 1), w = c.phase * TAU;
      last = t;
      const down = c.down || c.anim === 'sleep' || c.posture === 'sit' || c.posture === 'lie';
      sleep += ((c.anim === 'sleep' ? 1 : 0) - sleep) * ease; sit += ((down ? 1 : 0) - sit) * ease;
      // Pecks come in short bursts with a look around in between.
      const m = mood(c, 0.22, 1), feeds = !down && go < 0.05 && (c.anim === 'eat' || hash(m.n + c.seed * 5.1) > 0.45), low = feeds ? keys(m.q, 0.04, 0, 0.12, 1, 0.74, 1, 0.84, 0) : 0, jab = low * Math.max(0, Math.sin(t * 9.5 + c.seed)) ** 3;
      const scratch = low > 0 && hash(m.n * 3.3 + c.seed) > 0.6 ? keys(m.q, 0.04, 0, 0.1, 1, 0.2, 0) : 0, flap = (c.anim === 'run' ? go : 0) + (hash(m.n * 7.7 + c.seed) > 0.9 && !down ? keys(m.q, 0.4, 0, 0.45, 1, 0.55, 1, 0.6, 0) : 0);
      const b = fset(out[B0], 0, c0[1] - sit * H * 0.27 + Math.abs(Math.sin(w)) * H * 0.022 * go + Math.sin(t * 2.4 + c.seed) * H * 0.004, 0);
      frotX(b, -low * 0.52 - jab * 0.10 + sit * 0.06); frotZ(b, Math.sin(w) * 0.09 * go); frotY(b, Math.sin(w) * 0.06 * go);
      // The head holds still in the world while the body walks under it, then darts ahead.
      const dart = go * (frac(c.phase * 2) < 0.7 ? lerp(-1, 1, frac(c.phase * 2) / 0.7) : lerp(1, -1, (frac(c.phase * 2) - 0.7) / 0.3)), l0 = mood(c, 0.9, 3), turn = Math.round((hash(l0.n + c.seed * 2) - 0.5) * 4) * 0.42 * (1 - low) * (1 - sleep) * (1 - go);
      const n = off(out[NK], b, rest[B0], rest[NK]);
      frotX(n, -low * 1.12 - jab * 0.62 + sleep * 0.35); fmove(n, 0, -sleep * H * 0.10, dart * H * 0.035); frotY(n, turn * 0.4 + sleep * 1.3);
      const h = off(out[HD], n, rest[NK], rest[HD]);
      frotY(h, turn * 0.6 + c.look * 0.4 + sleep * 1.3); frotX(h, low * 0.75 + jab * 0.2 - sleep * 0.3 + (c.talking ? 0.3 : 0)); frotZ(h, (hash(l0.n * 1.9) - 0.5) * 0.5 * (1 - low) * (1 - go));
      for (const [W, e] of [[WL, -1], [WR, 1]] as const) { const o = off(out[W], b, rest[B0], rest[W]); frotZ(o, e * flap * (0.75 + Math.sin(t * 34) * 0.6)); frotY(o, -e * flap * 0.3); }
      frotX(off(out[TL], b, rest[B0], rest[TL]), low * 0.2 - sleep * 0.25 + Math.sin(w * 2) * 0.06 * go);
      for (const [L, K, e] of [[L1, L2, -1], [R1, R2, 1]] as const) {
        const a = off(out[L], b, rest[B0], rest[L]), q = frac(c.phase + (e > 0 ? 0.5 : 0)), on = q < 0.6, u = on ? q / 0.6 : (q - 0.6) / 0.4, st = H * 0.255 * go;
        const kick = e > 0 ? scratch * Math.sin(t * 16) : 0;
        leg(a, out[K], l, l, e * gx, (on ? 0 : Math.sin(u * Math.PI) * H * 0.10 * go) + Math.max(0, kick) * H * 0.05, H * 0.01 + (on ? lerp(-st, st, u) : lerp(st, -st, smooth(0, 1, u))) - sit * H * 0.05 + kick * H * 0.10, 1);
      }
    },
  };
}

export const ANIMALS: Partial<Record<NonNullable<PersonView['nonhuman']>, (v: PersonView) => OtherRig>> = { hen, goat, cat, dog };
