import { fcopy, fmove, frame, frotX, frotY, frotZ, fset, type Frame } from '../gfx/frame.ts';
import { clamp, smooth, type P3 } from '../gfx/geo.ts';
import { B, type Dims } from './body.ts';
import { P, type Pose } from './pose.ts';

export interface Face {
  /** 1 open, 0 shut. */
  lidL: number; lidR: number;
  /** Gaze offset, -1 to 1. */
  gazeX: number; gazeY: number;
  browY: number;
  /** Positive lifts the inner ends. */
  browTilt: number;
  /** 1 smile to -1 frown. */
  lips: number;
  open: number;
  wide: number;
}

const v = { sx: 0, sy: 0, sz: 0 };
const root: Frame = frame();

/** Fills one frame per bone in body space. The grip closes the fingers: 0 as they hang, 1 a fist. */
export function solve(p: Pose, d: Dims, rest: readonly P3[], look: { yaw: number; pitch: number; torso: number }, face: Face, swing: number, grip: readonly [left: number, right: number], out: Frame[], /** A table before them, on which hands come to lie flat. */ board: { y: number; gap: number } | null = null): void {
  const py = d.hip + p[P.ry];
  fset(root, p[P.rx], py, p[P.rz]);
  frotY(root, p[P.yaw]);
  frotX(root, p[P.pitch]);
  frotY(root, p[P.roll]);
  const turned = p[P.pitch] !== 0 || p[P.yaw] !== 0 || p[P.roll] !== 0;

  const lean = p[P.lean], tw = p[P.twist] + look.torso, sd = p[P.side];
  const hips = fcopy(out[B.hips], root);
  frotY(hips, -tw * 0.4);
  frotX(hips, -p[P.pelvis]);
  const step = (o: Frame, from: Frame, a: number, b: number): Frame => { fcopy(o, from); return fmove(o, rest[b][0] - rest[a][0], rest[b][1] - rest[a][1], rest[b][2] - rest[a][2]); };
  step(out[B.wrap], hips, B.hips, B.wrap);
  const spine = step(out[B.spine], hips, B.hips, B.spine);
  frotY(spine, tw * 0.7); frotZ(spine, sd * 0.5); frotX(spine, -lean * 0.5);
  const chest = step(out[B.chest], spine, B.spine, B.chest);
  frotY(chest, tw * 0.7); frotZ(chest, sd * 0.5); frotX(chest, -lean * 0.5);
  const neck = step(out[B.neck], chest, B.chest, B.neck);
  frotY(neck, -tw * 0.5 + (p[P.headYaw] + look.yaw) * 0.4); frotZ(neck, -sd * 0.4); frotX(neck, (p[P.headPitch] + look.pitch) * 0.4 + lean * 0.3);
  const head = step(out[B.head], neck, B.neck, B.head);
  frotY(head, (p[P.headYaw] + look.yaw) * 0.6 - tw * 0.4); frotZ(head, p[P.headRoll] - sd * 0.3); frotX(head, (p[P.headPitch] + look.pitch) * 0.6 + lean * 0.35);
  step(out[B.tail], head, B.head, B.tail);
  frotX(out[B.tail], swing);

  // A deep chest pushes a hand that lies before it further out, and the elbow with it. pushed says how far, from 0 to 1.
  const broad = d.kin.build > 0.3; let pushed = 0;
  const target = (o: number, arm = false): void => {
    let x = p[o], y = p[o + 1], z = p[o + 2]; pushed = 0;
    if (arm && broad) { const top = d.shoulderY + p[P.ry]; pushed = (1 - smooth(0.55, 1.2, Math.abs(x) / (d.H * (0.095 + d.build * 0.026)))) * smooth(0, 0.05, -z / d.H) * smooth(d.hip - d.H * 0.06, d.hip + d.H * 0.02, y - p[P.ry]) * (1 - 0.6 * smooth(top, top + d.H * 0.1, y)); z -= pushed * d.H * (0.03 + 0.017 * Math.max(0, d.build - 0.6)); }
    if (turned) {
      const a = x - p[P.rx], b = y - py, c = z - p[P.rz];
      x = root[0] * a + root[3] * b + root[6] * c + root[9];
      y = root[1] * a + root[4] * b + root[7] * c + root[10];
      z = root[2] * a + root[5] * b + root[8] * c + root[11];
    }
    v.sx = x; v.sy = y; v.sz = z;
  };

  for (const s of [-1, 1] as const) {
    const o = s < 0 ? P.handL : P.handR, A = s < 0 ? B.armL : B.armR;
    step(out[A], chest, B.chest, A);
    target(o, true);
    // A raised hand lets its elbow hang below, a low one sends it back.
    const w = p[o + 3] * 1.6 + pushed * 0.7, high = smooth(-0.13, 0.04, (v.sy - out[A][10]) / d.H) * (turned ? 0 : 1);
    pole(root, s * (0.28 + w), -0.45 - high * 1.5, 0.85 - Math.max(0, w) * 0.5 - high * 0.45);
    limb(out[A], out[A + 1], out[A + 2], d.upper, d.fore, 1);
    const h = out[A + 2];
    frotX(h, -p[o + 4]);
    frotY(h, p[o + 5]);
    if (board && h[11] - h[5] * d.hand < -board.gap) flat(h, d.hand * 1.2, board.y + d.H * 0.012);

    const f = s < 0 ? P.footL : P.footR, L = s < 0 ? B.legL : B.legR;
    step(out[L], hips, B.hips, L);
    target(f);
    const turn = p[f + 4];
    pole(root, s * Math.sin(turn), 0.08, -Math.cos(turn));
    limb(out[L], out[L + 1], out[L + 2], d.thigh, d.shin, -1);
    const t = out[L + 2], ax = t[9], ay = t[10], az = t[11];
    fcopy(t, root);
    t[9] = ax; t[10] = ay; t[11] = az;
    frotY(t, -s * turn * 0.55);
    frotX(t, p[f + 3]);

    const e = s < 0 ? 0 : 1;
    step(out[B.eyeL + e], head, B.head, B.eyeL + e);
    step(out[B.irisL + e], head, B.head, B.irisL + e);
    fmove(out[B.irisL + e], face.gazeX * d.head * 0.030, face.gazeY * d.head * 0.026, face.gazeX * d.head * 0.030 * s * EYE_TURN);
    step(out[B.browL + e], head, B.head, B.browL + e);
    fmove(out[B.browL + e], 0, face.browY * d.head * 0.05, 0);
    frotZ(out[B.browL + e], -s * face.browTilt * 0.42);
  }
  for (const [f, h, close] of [[B.fingL, B.handL, grip[0]], [B.fingR, B.handR, -grip[1]]] as const) { step(out[f], out[h], h, f); frotZ(out[f], close * 2.5); }
  step(out[B.lips], head, B.head, B.lips);
  step(out[B.mouth], head, B.head, B.mouth);
}

/** The eye patches turn with the cheek, so a gaze must slide along that slope or the iris sinks into the white. */
const EYE_TURN = Math.tan(0.30);

const pl = [0, 0, 0];
function pole(f: Frame, x: number, y: number, z: number): void {
  pl[0] = f[0] * x + f[3] * y + f[6] * z;
  pl[1] = f[1] * x + f[4] * y + f[7] * z;
  pl[2] = f[2] * x + f[5] * y + f[8] * z;
}

/** Two-bone limb from the origin of a to the target. bend 1 is an elbow (folds forward), -1 a knee. */
function limb(a: Frame, b: Frame, c: Frame, l1: number, l2: number, bend: 1 | -1): void {
  const ox = a[9], oy = a[10], oz = a[11];
  let dx = v.sx - ox, dy = v.sy - oy, dz = v.sz - oz;
  const full = Math.hypot(dx, dy, dz) || 1e-6;
  dx /= full; dy /= full; dz /= full;
  const L = clamp(full, Math.abs(l1 - l2) + 0.002, (l1 + l2) * 0.9985);
  const k = pl[0] * dx + pl[1] * dy + pl[2] * dz;
  let px = pl[0] - dx * k, py = pl[1] - dy * k, pz = pl[2] - dz * k;
  let m = Math.hypot(px, py, pz);
  if (m < 1e-4) { px = a[6]; py = a[7]; pz = a[8]; m = 1; }
  px /= m; py /= m; pz /= m;
  const along = (l1 * l1 - l2 * l2 + L * L) / (2 * L), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ex = ox + dx * along + px * off, ey = oy + dy * along + py * off, ez = oz + dz * along + pz * off;
  // Hinge axis: +x at rest for both elbows and knees.
  const nx = bend * (py * dz - pz * dy), ny = bend * (pz * dx - px * dz), nz = bend * (px * dy - py * dx);
  bone(a, nx, ny, nz, ox, oy, oz, ex, ey, ez);
  const tx = ox + dx * L, ty = oy + dy * L, tz = oz + dz * L;
  bone(b, nx, ny, nz, ex, ey, ez, tx, ty, tz);
  fcopy(c, b);
  c[9] = tx; c[10] = ty; c[11] = tz;
}
/** Tilts a hand up at the wrist until its fingertips are no lower than this. */
function flat(h: Frame, long: number, low: number): void {
  const x = -h[3], y = -h[4], z = -h[5], want = clamp((low - h[10]) / long, -1, 0.7), across = Math.hypot(x, z);
  if (y >= want || across < 0.05) return;
  // About the level axis across the fingers.
  const ax = -z / across, az = x / across, a = Math.asin(want) - Math.asin(clamp(y, -1, 1)), c = Math.cos(a), s = Math.sin(a);
  for (const i of [0, 3, 6]) {
    const vx = h[i], vy = h[i + 1], vz = h[i + 2], k = (ax * vx + az * vz) * (1 - c);
    h[i] = vx * c - az * vy * s + ax * k; h[i + 1] = vy * c + (az * vx - ax * vz) * s; h[i + 2] = vz * c + ax * vy * s + az * k;
  }
}
/** Frame at u whose -y points to w. */
function bone(f: Frame, nx: number, ny: number, nz: number, ux: number, uy: number, uz: number, wx: number, wy: number, wz: number): void {
  let x = ux - wx, y = uy - wy, z = uz - wz;
  const l = Math.hypot(x, y, z) || 1;
  x /= l; y /= l; z /= l;
  f[0] = nx; f[1] = ny; f[2] = nz;
  f[3] = x; f[4] = y; f[5] = z;
  f[6] = ny * z - nz * y; f[7] = nz * x - nx * z; f[8] = nx * y - ny * x;
  f[9] = ux; f[10] = uy; f[11] = uz;
}
