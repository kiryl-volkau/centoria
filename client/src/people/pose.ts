import type { Anim, PersonView, Posture, ThingModel } from '../../../shared/scene.ts';
import type { P3 } from '../gfx/geo.ts';
import { clamp, lerp, smooth } from '../gfx/geo.ts';
import { act, explain, stance } from './acts.ts';
import type { Dims } from './body.ts';
import { ARM_DROP } from './body.ts';

/**
 * A pose is a flat list of numbers so that any two poses can be blended.
 * Hands and feet are targets in body space (feet on the ground at y 0, facing -z, left is -x);
 * joints are solved from them, which is what keeps a planted foot still.
 */
export const P = {
  rx: 0, ry: 1, rz: 2, pitch: 3, roll: 4, yaw: 5, pelvis: 6, lean: 7, twist: 8, side: 9, headPitch: 10, headYaw: 11, headRoll: 12,
  /** x y z, elbow swivel, wrist pitch, wrist roll. */
  handL: 13, handR: 19,
  /** x y z of the ankle, foot pitch, knee turn-out. */
  footL: 25, footR: 30,
} as const;
export const POSE = 35;
export type Pose = Float64Array;

export interface Ctx {
  d: Dims;
  anim: Anim;
  posture: Posture;
  stage: PersonView['stage'];
  /** Seconds of simulated body time, different for everybody. */
  t: number;
  /** Seconds shared by everybody, for people who move together. */
  beat: number;
  /** Seconds since this animation started. */
  since: number;
  /** Stride cycles, advanced by distance covered. */
  phase: number;
  /** Metres per stride cycle. */
  stride: number;
  speed: number;
  /** Radians per second of turning on the spot. */
  turn: number;
  seed: number;
  limp: number;
  guarded: 'left' | 'right' | null;
  shiver: number;
  faint: number;
  cough: number;
  /** Seat top above the feet, or null on open ground. */
  seat: number | null;
  /** The table before somebody seated: its top above the feet, and how far ahead of the seat it begins. */
  board: { y: number; gap: number } | null;
  /** Keyboard in body space. */
  keys: P3 | null;
  /** Table top above the feet. */
  table: number | null;
  /** Widest side of what both arms carry, and whether it is long enough to shoulder. */
  load: { w: number; long: boolean } | null;
  left: boolean;
  right: boolean;
  /** What a single hand holds, if anything. Length in body units. */
  tool: { model: ThingModel; len: number; side: 'left' | 'right' | 'both' } | null;
  /** The arm that carries a shield, and the hand that holds a bow. */
  shield: 'left' | 'right' | null;
  bow: 'left' | 'right' | null;
  /** The other hand already holds the one arrow that goes on the string. */
  dart: boolean;
  /** Somebody or something to be ready for, rather than a long watch. */
  alert: boolean;
  /** 0 silent to 1 speaking, following the syllables of an utterance. */
  voice: number;
  /** Whoever is attended to: place of the feet in body space and size, all in body units. */
  partner: { x: number; z: number; dist: number; H: number; shoulder: number; first: boolean } | null;
  /** Child on the arm or the back. */
  child: { H: number; how: Carry } | null;
  /** Under a cover, where limbs stay close. */
  bed: boolean;
  /** Swing angle under a person on a swing. */
  sway: number;
  // Written by the pose for whoever draws held things.
  /** Hand at the butt of a shaft held in both hands: 1 right, -1 left, 0 none. */
  butt: number;
  /** Which way the working edge of that shaft looks. */
  edge: 'edge' | 'blade' | 'hook';
  /** Pitch of a one-handed tool that points forward, or null to follow the fist. */
  aim: number | null;
  /** Bearing of that tool to the right, turn of its edge about its own length, and how far along a shaft the hand sits. */
  bear: number; roll: number; slide: number;
  /** 0 a shield hangs beside the leg, 1 it covers the front. */
  ward: number;
  /** The free hand is on the bowstring. */
  nock: boolean;
  /** Forward tilt of a vessel in both hands. */
  tip: number;
  /** Height of a ball above the hands that threw it. */
  fly: number;
  /** Seen out of these very eyes, where a follow-through down to the hip would take the weapon out of view. */
  eyes: boolean;
}
export type Carry = 'cradle' | 'hip' | 'back';

export const TAU = Math.PI * 2;
export const frac = (v: number): number => v - Math.floor(v);
export const hash = (n: number): number => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);

/** Seconds since somebody's present fit of coughing began. It takes up the first two of every few, the more often the worse it is. */
export const fitOf = (cough: number, seed: number, t: number): number => (t + hash(seed + 0.4) * 9) % spellOf(cough);
export const spellOf = (cough: number): number => 11 - 6 * Math.min(1, cough);
const BEAT = 9.5;
/** When in a fit the body jerks forward, each time with a cough. */
export const COUGHS = [0, 1, 2].map((n) => (Math.PI / 2 + n * TAU) / BEAT);

/** Repeating time with a personal rate and offset. n counts the repetitions, so that no two need to be alike. */
export function cyc(c: Ctx, hz: number, k = 0): { q: number; n: number } {
  const v = c.t * hz * (0.88 + hash(c.seed + k * 7.3) * 0.24) + hash(c.seed * 1.7 + k) * 9;
  return { q: frac(v), n: Math.floor(v) };
}
/** A choice that belongs to one repetition. */
export const draw = (c: Ctx, n: number, k = 0): number => hash(c.seed * 3.1 + n * 17.3 + k * 5.7);
/** Eased path through time, value pairs. */
export function keys(q: number, ...kv: number[]): number {
  if (q <= kv[0]) return kv[1];
  for (let i = 2; i < kv.length; i += 2) if (q <= kv[i]) return lerp(kv[i - 1], kv[i + 1], smooth(kv[i - 2], kv[i], q));
  return kv[kv.length - 1];
}

/** 1 for somebody who has only just learned to walk. */
export const toddling = (d: Dims): number => 1 - smooth(0.10, 0.34, d.grown);

export function strideOf(d: Dims, speed: number, anim: Anim, run: boolean): number {
  if (anim === 'crawl') return d.H * 0.46;
  const s = d.hip * (run ? 1.55 : 1.06) + speed * (run ? 0.42 : 0.28);
  return clamp(s, d.hip * 0.7, d.hip * (anim === 'skip' ? 2.5 : run ? 3.4 : 1.95)) * (1 - toddling(d) * 0.22) * lerp(1, d.kin.stride, d.grown);
}
export const runs = (d: Dims, anim: Anim, speed: number): boolean => anim === 'run' || anim === 'skip' || speed > d.hip * 3.1;

function rest(p: Pose, d: Dims): void {
  p.fill(0);
  const y = d.shoulderY - d.H * ARM_DROP - (d.upper + d.fore) * 0.985;
  p[P.handL] = -(d.shoulderW + d.H * 0.026); p[P.handL + 1] = y; p[P.handL + 2] = -d.H * 0.022;
  p[P.handR] = d.shoulderW + d.H * 0.026; p[P.handR + 1] = y; p[P.handR + 2] = -d.H * 0.022;
  foot(p, false, d.hipW * 1.12, d.ankle, 0, 0, 0.14);
  foot(p, true, d.hipW * 1.12, d.ankle, 0, 0, 0.14);
}
/** Outward x on that side. */
export function hand(p: Pose, right: boolean, x: number, y: number, z: number, pitch = 0, roll = 0, swivel = 0): void {
  const o = right ? P.handR : P.handL;
  p[o] = right ? x : -x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = swivel; p[o + 4] = pitch; p[o + 5] = right ? roll : -roll;
}
/** The same, reached only part of the way from where the hand already is. */
export function to(p: Pose, right: boolean, k: number, x: number, y: number, z: number, pitch = 0, roll = 0, swivel = 0): void {
  const o = right ? P.handR : P.handL, s = right ? 1 : -1;
  p[o] = lerp(p[o], s * x, k); p[o + 1] = lerp(p[o + 1], y, k); p[o + 2] = lerp(p[o + 2], z, k);
  p[o + 3] = lerp(p[o + 3], swivel, k); p[o + 4] = lerp(p[o + 4], pitch, k); p[o + 5] = lerp(p[o + 5], s * roll, k);
}
export function foot(p: Pose, right: boolean, x: number, y: number, z: number, pitch = 0, turn = 0.14): void {
  const o = right ? P.footR : P.footL;
  p[o] = right ? x : -x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = pitch; p[o + 4] = turn;
}
/** Mouth of a person bent like this, in body space. */
export function mouth(p: Pose, d: Dims): { y: number; z: number } {
  const l = p[P.lean] + p[P.pelvis], a = p[P.lean] * 0.5 + p[P.pelvis], up = d.torso * 0.42 + (d.H - d.head - d.shoulderY) + d.head * 0.2;
  const tilt = l * 0.45 - p[P.headPitch] * 0.8;
  return {
    y: d.hip + p[P.ry] + d.torso * (0.28 * Math.cos(p[P.pelvis]) + 0.30 * Math.cos(a)) + up * Math.cos(l) - Math.sin(tilt) * d.head * 0.3,
    z: p[P.rz] - d.torso * (0.28 * Math.sin(p[P.pelvis]) + 0.30 * Math.sin(a)) - up * Math.sin(l) - Math.cos(tilt) * d.head * 0.40,
  };
}

// Whole-body bases

function walk(p: Pose, c: Ctx, run: boolean): void {
  const { d } = c, H = d.H, tot = toddling(d), old = c.stage === 'elder' ? 1 : 0, kid = c.stage === 'child' ? 1 : 0;
  // How this one walks: spring, sway, swing and turn-out stay with a person.
  const a = hash(c.seed + 0.1), b = hash(c.seed + 0.2), e = hash(c.seed + 0.3), g = hash(c.seed + 0.4);
  const spring = (0.75 + a * 0.6 + kid * 0.35) * (1 - old * 0.45) * d.kin.spring, sway = (0.6 + b * 0.9) * d.kin.sway + tot * 1.6, swing = (0.65 + e * 0.7 + kid * 0.25) * (1 - old * 0.4);
  const skip = c.anim === 'skip', duty = run ? (skip ? 0.42 : 0.36) : 0.62 + old * 0.03 + tot * 0.04;
  const travel = Math.min(c.stride * duty, d.hip * 1.18);
  const slow = clamp(c.speed / 0.7, 0, 1), bad = c.seed % 2;
  let load = 0;
  for (let i = 0; i < 2; i++) {
    const o = i ? P.footR : P.footL, side = i ? 1 : -1;
    const hurt = c.limp > 0 && i === bad ? c.limp : 0;
    const q = frac(c.phase + i * 0.5), on = duty - hurt * 0.12;
    let z: number, y = 0, pitch = 0;
    if (q < on) {
      const u = q / on;
      // The planted foot goes back exactly as fast as the body goes forward.
      z = lerp(-travel / 2, travel / 2, u) * (on / duty);
      const heel = tot > 0.4 || run ? 0.06 : 0.32;
      pitch = u < 0.16 ? lerp(heel, 0, u / 0.16) : u > 0.66 ? -(((u - 0.66) / 0.34) ** 1.4) * (run ? 0.85 : 0.62) * (1 - tot * 0.7) : 0;
      if (u > 0.66) y = Math.sin(((u - 0.66) / 0.34) * 0.9) * d.foot * 0.42 * (1 - tot * 0.7);
    } else {
      const u = (q - on) / (1 - on), k = u * u * (3 - 2 * u);
      z = lerp(travel / 2, -travel / 2, k) * (on / duty);
      const lift = skip ? 0.17 : run ? 0.115 + kid * 0.03 : (0.040 + tot * 0.05) * (1 - old * 0.45);
      y = Math.sin(Math.PI * u) * H * lift * (1 - hurt * 0.65) + (1 - u) * d.foot * 0.32 * (1 - tot * 0.7);
      pitch = (u < 0.5 ? lerp(run ? -0.95 : -0.62, 0.1, u * 2) : lerp(0.1, 0.32, u * 2 - 1)) * (1 - tot * 0.7);
    }
    p[o] = side * d.hipW * (run ? 0.6 + tot * 0.7 : 0.80 + g * 0.16 + tot * 0.75 + old * 0.25);
    p[o + 1] = d.ankle + y * slow;
    p[o + 2] = z;
    p[o + 3] = pitch * slow * (1 - hurt * 0.6);
    p[o + 4] = 0.06 + g * 0.16 + tot * 0.2 + old * 0.1;
    load += hurt * (q < on ? 1 : 0);
  }
  const w = c.phase * TAU, reach = Math.min(1, travel / (d.hip * 1.1));
  // Lowest at double support, and never so high that a planted leg has to stretch.
  const leg = d.thigh + d.shin, half = travel / 2, need = d.hip - d.ankle - Math.sqrt(Math.max(0.01, leg * leg * 0.985 - half * half));
  p[P.ry] = run ? -H * 0.03 + Math.cos(w * 2 + 0.9) * H * 0.016 * spring : -Math.max(H * 0.006, need * 0.5) + Math.cos(w * 2 - 0.5) * -H * 0.0078 * slow * spring;
  if (skip) p[P.ry] += Math.max(0, Math.sin(w * 2 - 0.4)) ** 0.8 * H * 0.06;
  p[P.ry] -= load * H * 0.042 + old * H * 0.012;
  p[P.rx] = Math.sin(w + 1.57) * H * (run ? 0.004 : 0.010) * slow * sway;
  p[P.twist] = Math.cos(w) * (run ? 0.22 : 0.12) * reach * (0.7 + b * 0.6);
  p[P.side] = Math.sin(w + 1.57) * 0.026 * sway + load * 0.24 * (bad ? 1 : -1);
  p[P.lean] = (run ? (skip ? 0.05 : 0.22) : 0.02 + a * 0.05 + c.speed * 0.02) + d.kin.lean * d.grown + load * 0.10 + c.limp * 0.10 + tot * 0.06;
  p[P.headPitch] = run ? 0.10 : (e - 0.6) * 0.09 + Math.cos(w * 2) * 0.012 * spring;
  p[P.headRoll] = -p[P.side] * 0.6;
  const sw = (run ? 0.17 : 0.115 * swing) * reach * H * slow, y = d.shoulderY - H * ARM_DROP;
  for (const [right, s] of [[false, 1], [true, -1]] as const) {
    // Arms answer the opposite leg, a little late.
    const f = Math.cos(w - 0.22) * s, fwd = Math.max(0, f);
    if (skip) hand(p, right, d.shoulderW + H * 0.07, y - H * (0.17 - fwd * 0.14), -H * 0.06 - f * H * 0.17, 0.2, 0.2, 0.3);
    else if (run) hand(p, right, d.shoulderW + H * (0.02 + kid * a * 0.08), y - H * (0.155 - fwd * 0.05 - kid * 0.02 * b), -H * 0.085 - f * sw, 0.2, 0, 0.1 + kid * a * 0.3);
    else hand(p, right, d.shoulderW + H * 0.028, y - (d.upper + d.fore) * (0.968 - fwd * 0.05 * swing), -H * 0.026 - f * sw, 0, 0.15);
    // Small walkers keep their arms up and out for balance.
    if (tot > 0) to(p, right, tot * (run ? 0.75 : 0.9), d.shoulderW + H * 0.13, y - H * (0.055 + Math.sin(w + s) * 0.03), -H * (0.075 + f * 0.03), -0.2, 0.7, 0.3);
    // The hand on the hurt side holds the thigh.
    if (c.limp > 0.35 && !run && right === (bad === 1)) hand(p, right, d.hipW * 1.35, d.hip - d.thigh * 0.34 + p[P.ry], -H * 0.055 - (p[right ? P.footR + 2 : P.footL + 2] < 0 ? H * 0.03 : 0), 0.3, 0.9, 0.4);
    if (old && !run && right !== (c.seed % 2 === 0)) to(p, right, 0.5, H * 0.05, d.hip + H * 0.03, H * 0.085, -0.4, 0.6, -0.3);
  }
}

/** Down on open ground. Everybody has a favourite way of folding their legs. */
export function floor(p: Pose, c: Ctx, y0 = 0, legsOut = false): void {
  const { d } = c, H = d.H, y = y0 + H * 0.045, way = legsOut || d.grown < 0.3 ? 2 : c.seed % 3;
  p[P.ry] = y - d.hip;
  p[P.lean] = 0.10;
  if (way === 2) {
    // Legs in front, apart, knees a little up.
    for (const right of [false, true]) foot(p, right, d.hipW * 2.0, y0 + d.ankle * 0.9, -(d.thigh + d.shin) * (right ? 0.90 : 0.84), 1.05, 0.6);
    p[P.lean] = 0.06;
  } else if (way === 1) {
    // Both legs folded to one side.
    foot(p, false, -H * 0.10, y0 + d.ankle * 0.8, -d.shin * 0.25, -0.9, -0.9);
    foot(p, true, H * 0.17, y0 + d.ankle * 0.7, H * 0.05, -1.2, 0.7);
    p[P.side] = 0.07;
  } else for (const right of [false, true]) foot(p, right, -d.hipW * 0.9, y0 + d.ankle * 0.9, -d.shin * 0.62 - (right ? H * 0.035 : 0), -0.5, 1.25);
  for (const right of [false, true]) hand(p, right, d.hipW * 2.2, y + H * 0.06, -d.thigh * 0.62, 0.6, 1.0);
}

function sit(p: Pose, c: Ctx): void {
  const { d } = c, H = d.H, seat = c.seat;
  if (seat === null || seat < d.ankle + d.shin * 0.45) { floor(p, c, seat ?? 0); return; }
  const y = seat + H * 0.042, shift = keys(cyc(c, 0.05, 4).q, 0, 0, 0.1, 1, 0.5, 1, 0.6, 0, 1, 0), way = c.seed % 4;
  // How far the soles hang over the floor with level thighs. Short legs reach it from the front edge of the seat, the shortest dangle.
  const short = y - d.ankle - d.shin, dangling = short > d.thigh * 0.55, perch = dangling ? 0 : smooth(0, d.thigh * 0.5, short), reach = Math.sqrt(Math.max(0, d.thigh * d.thigh - Math.max(0, short) ** 2)) / d.thigh;
  p[P.ry] = y - d.hip;
  // With a table ahead they move up to the edge that is nearer to it.
  p[P.rz] = H * 0.02 - Math.max(perch * H * 0.07, c.board ? clamp(c.board.gap - H * 0.19, 0, H * 0.075) : 0);
  p[P.lean] = 0.05;
  p[P.side] = (shift - 0.5) * 0.05;
  for (const right of [false, true]) {
    const s = right ? 1 : -1;
    let x = d.hipW * 1.35, z = p[P.rz] - d.thigh * reach * (0.92 + s * 0.05 + (right ? shift * 0.18 : 0)), fy: number = d.ankle, pitch = 0;
    if (dangling) { fy = y - d.shin * 0.96; z += Math.sin(c.t * (1.4 + hash(c.seed) * 0.8) + (right ? 2.2 : 0)) * H * 0.045; pitch = -0.25; }
    else if (way === 1 && !right && perch < 0.3) { z = -d.thigh * 0.45; pitch = -0.55; fy = d.ankle + d.foot * 0.3; } // one foot tucked back
    else if (way === 2 && perch < 0.3) { x = -d.hipW * 0.55; z = -d.thigh * 1.15 - (right ? H * 0.03 : 0); pitch = right ? 0.15 : 0; fy = d.ankle + (right ? H * 0.012 : 0); } // crossed at the ankles
    foot(p, right, x, fy, z, pitch, way === 2 ? 0.5 : 0.16);
  }
  if (c.sway !== 0) {
    // Legs reach out on the way forward and tuck under on the way back.
    const out = Math.max(0, c.sway) * 2, back = Math.max(0, -c.sway) * 2;
    p[P.lean] = 0.05 - c.sway * 0.55;
    for (const o of [P.footL, P.footR]) { p[o + 1] = y - d.shin * (0.94 - out * 0.75); p[o + 2] = -d.thigh * 0.95 - out * d.shin * 0.6 + back * d.shin * 0.45; p[o + 3] = -0.25 - back * 0.3; }
    for (const right of [false, true]) hand(p, right, H * 0.155, d.shoulderY + p[P.ry] - H * 0.02, -H * 0.10, -0.2, 0.3, 0.3);
    return;
  }
  hand(p, true, d.hipW * 1.5, y + H * 0.055, -d.thigh * 0.62, 0.55, 1.0);
  hand(p, false, d.hipW * (1.5 - shift * 1.2), y + H * (0.055 + shift * 0.008), -d.thigh * (0.62 - shift * 0.1), 0.55, 1.0);
  const g = c.board, top = g ? upon(p, d, g) : null;
  if (!g || top === null) return;
  // A table within reach takes the forearms.
  p[P.lean] = Math.max(p[P.lean], top);
  for (const right of [false, true]) hand(p, right, H * (right ? 0.075 : 0.055 - shift * 0.02), g.y + H * 0.024, -g.gap - H * (right ? 0.045 : 0.065 + shift * 0.02), 0.25, 1.25, 0.25);
}

/** How far somebody has to lean to lay the hands on a table, or null if it is too high or too far for them. */
function upon(p: Pose, d: Dims, g: { y: number; gap: number }): number | null {
  const up = d.shoulderY - d.H * ARM_DROP - d.hip, arm = (d.upper + d.fore) * 0.96;
  for (let l = 0.05; l <= 0.34; l += 0.04) if (Math.hypot(d.hip + p[P.ry] + up * Math.cos(l) - g.y - d.H * 0.024, g.gap + d.H * 0.05 + p[P.rz] - up * Math.sin(l)) < arm) return l;
  return null;
}
/** What the hands do over a table is done above its top, and never through it. */
function above(p: Pose, c: Ctx): void {
  const g = c.board, H = c.d.H, y = g ? g.y + H * 0.022 : 0;
  if (g) for (const o of [P.handL, P.handR]) if (p[o + 1] < y && p[o + 2] < H * 0.03 - g.gap) p[o + 1] = y;
}

function crouch(p: Pose, c: Ctx): void {
  const { d } = c, H = d.H;
  p[P.ry] = -d.hip * 0.46;
  p[P.rz] = H * 0.05;
  p[P.lean] = 0.55;
  p[P.pelvis] = 0.22;
  p[P.headPitch] = -0.12;
  foot(p, false, d.hipW * 1.7, d.ankle, -H * 0.09, 0, 0.45);
  foot(p, true, d.hipW * 1.5, d.ankle + d.foot * 0.38, H * 0.11, -0.62, 0.3);
  hand(p, false, d.hipW * 1.5, d.shin + H * 0.055, -H * 0.17, 0.5, 0.9);
  hand(p, true, H * 0.07, H * 0.12, -H * 0.24, 0.2, 0.5);
}

/** On both knees: upright, or sitting back on the heels. */
export function kneel(p: Pose, c: Ctx, tall: boolean): void {
  const { d } = c, H = d.H;
  p[P.ry] = (tall ? d.thigh * 0.97 + H * 0.03 : H * 0.125) - d.hip;
  p[P.lean] = tall ? 0.10 : 0.06;
  for (const right of [false, true]) foot(p, right, d.hipW * (tall ? 1.3 : 1.0), H * 0.035, tall ? d.shin * 0.93 : H * 0.055, tall ? -1.9 : -2.6, tall ? 0.12 : 0.22);
  for (const right of [false, true]) hand(p, right, d.hipW * 1.4, (tall ? d.thigh : H * 0.125) + H * 0.045, -d.thigh * 0.55, 0.6, 1.1);
}

function crawl(p: Pose, c: Ctx): void {
  const { d } = c, H = d.H, w = c.phase * TAU, go = clamp(c.speed / 0.12, 0, 1), rock = (1 - go) * Math.sin(c.t * 1.9);
  p[P.ry] = d.thigh * 0.98 + H * 0.028 - d.hip;
  p[P.pelvis] = 0.62; p[P.lean] = 0.80;
  p[P.rz] = -rock * H * 0.022;
  p[P.headPitch] = 0.95 + Math.sin(c.t * 0.8) * 0.12 * (1 - go);
  p[P.headYaw] = Math.sin(c.t * 0.6 + c.seed) * 0.35;
  p[P.side] = Math.sin(w) * 0.07 * go;
  const lead = d.torso * Math.sin(1.05) + d.H * 0.02;
  for (const right of [false, true]) {
    const a = right ? 0 : Math.PI, q = Math.sin(w + a) * go, up = Math.max(0, Math.cos(w + a)) * go, legs = Math.sin(w + a + Math.PI) * go, lift = Math.max(0, Math.cos(w + a + Math.PI)) * go;
    hand(p, right, d.shoulderW * 1.12, H * 0.028 + up * H * 0.05, -lead - q * H * 0.085, -1.35 + up * 0.5, 1.35, 0.25);
    foot(p, right, d.hipW * 1.25, H * 0.035 + lift * H * 0.012, d.shin * 0.95 - legs * H * 0.075, -2.1, 0.15);
  }
}

/** Lying positions are written upright about the pelvis and then turned as a whole. */
function lie(p: Pose, c: Ctx, kind: 'sleep' | 'limp' | 'dead' | 'awake'): void {
  const { d, t } = c, H = d.H, thick = H * 0.062;
  p[P.ry] = thick - d.hip;
  const top = thick; // pelvis height, the pivot of the whole turn
  const leg = d.hip - d.ankle, sh = d.shoulderY - d.hip;
  const put = (right: boolean, x: number, down: number, fwd: number): void => foot(p, right, x, top - down, -fwd, -0.7, 0.2);
  p[P.pitch] = Math.PI / 2;
  if (kind === 'sleep') {
    // A favourite side for each, turned over now and then in the night.
    const night = cyc(c, 0.012, 2), s = (c.seed + night.n) % 3, breath = Math.sin(t * 1.05), slow = Math.max(0, breath);
    p[P.ry] += H * 0.008 + breath * H * 0.004;
    if (c.bed) {
      const m = s !== 0;
      p[P.roll] = (m ? 1 : -1) * 0.42;
      put(false, d.hipW * 1.1, leg * 0.97, 0); put(true, d.hipW * 1.1, leg * 0.985, 0);
      hand(p, m, d.shoulderW * 1.15, top + sh * 0.42, -H * 0.045, 0.2, 0.5);
      hand(p, !m, H * 0.055, top + sh * 1.12, -H * 0.075, 0.5, 0.6);
      p[P.headYaw] = (m ? -1 : 1) * 0.35; p[P.headPitch] = -0.05 + slow * 0.02; p[P.lean] = 0.05 + breath * 0.015;
    } else if (s === 2) {
      put(false, d.hipW * 1.5, leg * 0.985, H * 0.01); put(true, d.hipW * 1.2, leg * 0.86, H * 0.09);
      hand(p, false, d.shoulderW * 1.5, top + sh * 1.35, -H * 0.02, 0.3, 0, 0.6);
      hand(p, true, H * 0.02, top + sh * 0.42, -H * (0.085 + slow * 0.006), 0.9, 0.9);
      p[P.headYaw] = 0.45; p[P.headRoll] = 0.1;
    } else {
      p[P.roll] = (s ? 1 : -1) * 1.05;
      p[P.ry] += H * 0.027;
      p[P.rx] = (s ? 1 : -1) * H * 0.035;
      for (const right of [false, true]) { put(right, d.hipW, leg * (right ? 0.70 : 0.78), H * (right ? 0.085 : 0.035)); p[(right ? P.footR : P.footL)] += p[P.rx]; }
      hand(p, false, H * 0.02, top + sh * 0.92, -H * 0.17, 0.6);
      hand(p, true, H * 0.01, top + sh * 0.62, -H * 0.19, 0.6);
      p[P.lean] = 0.22 + breath * 0.02;
      p[P.headPitch] = -0.18;
    }
    p[P.side] = breath * 0.006;
    return;
  }
  if (kind === 'awake' && c.stage === 'infant') {
    // On the back: feet pedal, hands find each other and lose each other again.
    const w = t * 3.1, calm = 0.35 + 0.65 * smooth(-0.3, 0.5, Math.sin(t * 0.7 + c.seed));
    for (const right of [false, true]) {
      const a = Math.sin(w + (right ? 0 : 2.6)) * calm;
      put(right, d.hipW * 1.9, leg * (0.72 + a * 0.18), H * (0.13 - a * 0.07));
      hand(p, right, H * (0.10 + Math.sin(w * 0.7 + (right ? 1 : 0)) * 0.05 * calm), top + sh * (0.92 + Math.cos(w * 0.9 + (right ? 0 : 1.7)) * 0.22 * calm), -H * (0.13 + Math.sin(w * 0.8) * 0.03), 0, 0.4, 0.4);
    }
    p[P.headYaw] = Math.sin(t * 0.5 + c.seed) * 0.5; p[P.headPitch] = 0.08;
    return;
  }
  if (kind === 'limp') {
    const m = c.seed % 2 ? 1 : -1, a = m * 0.75, cs = Math.cos(a), sn = Math.sin(a);
    p[P.roll] = a;
    p[P.ry] += H * 0.02;
    // Aside and up from the pelvis, as the ground has it, turned into the rolled body.
    const rest = (o: number, l: number, h: number, y: number): void => { p[o] = l * cs + h * sn; p[o + 1] = y; p[o + 2] = l * sn - h * cs; };
    const under = m > 0 ? [P.footL, P.handL] : [P.footR, P.handR], over = m > 0 ? [P.footR, P.handR] : [P.footL, P.handL];
    put(false, 0, 0, 0); put(true, 0, 0, 0);
    rest(under[0], -m * H * 0.01, -thick * 0.55, top - leg * 0.96);
    rest(over[0], -m * H * 0.12, -thick * 0.35, top - leg * 0.80);
    hand(p, false, 0, 0, 0, 0.1, 0.2); hand(p, true, 0, 0, 0, 0.1, 0.2);
    rest(under[1], -m * H * 0.22, -thick * 0.5, top + sh * 1.12);
    rest(over[1], -m * H * 0.19, -thick * 0.4, top + sh * 0.50);
    p[P.lean] = 0.12;
    p[P.headYaw] = 0.4;
    return;
  }
  put(false, d.hipW, leg * 0.995, 0);
  put(true, d.hipW, leg * 0.995, 0);
  if (kind === 'awake') {
    put(true, d.hipW * 1.3, leg * (c.bed ? 0.97 : 0.80), c.bed ? 0 : H * 0.15);
    hand(p, false, H * 0.07, top + sh * 1.42, H * 0.035, -0.5, 0.9, 0.9);
    hand(p, true, H * 0.012, top + sh * 0.42, -H * 0.085, 0.9, 0.9);
    p[P.headPitch] = 0.02 + Math.sin(t * 0.3) * 0.05; p[P.headYaw] = Math.sin(t * 0.23 + c.seed) * 0.4;
    return;
  }
  hand(p, false, H * 0.012, top + sh * 0.40, -H * 0.082, 0.9, 0.5);
  hand(p, true, H * 0.016, top + sh * 0.44, -H * 0.095, 0.9, 0.5);
}

function swim(p: Pose, c: Ctx, floating: boolean): void {
  const { d } = c, H = d.H, w = c.t * (floating ? 2.2 : 3.4);
  p[P.ry] = -d.hip;
  if (floating) {
    p[P.pitch] = -0.16;
    for (const right of [false, true]) {
      const s = right ? 1 : -1;
      foot(p, right, d.hipW * (1.5 + Math.sin(w + s) * 0.5), -(d.hip - d.ankle) * (0.86 + Math.sin(w * 1.1 + s * 1.6) * 0.08), -H * 0.05 + Math.sin(w + s * 1.57) * H * 0.08, -0.6);
      hand(p, right, d.shoulderW * 2.1 + Math.sin(w * 0.8) * H * 0.07, d.torso * 0.55, -H * 0.12 + Math.cos(w * 0.8) * H * 0.04, 0.2, 1.2, 0.6);
    }
    p[P.headPitch] = 0.1;
    return;
  }
  // Breaststroke: glide, sweep, tuck, reach. The head stays above water.
  const q = frac(c.t * 0.62), pull = q < 0.45 ? q / 0.45 : 0, back = q >= 0.45 ? smooth(0.45, 0.8, q) : 0;
  p[P.pitch] = -1.30 + Math.sin(q * TAU) * 0.06;
  p[P.headPitch] = 0.85;
  p[P.lean] = -0.16;
  const kick = q > 0.35 && q < 0.75 ? Math.sin(((q - 0.35) / 0.4) * Math.PI) : 0;
  for (const right of [false, true]) foot(p, right, d.hipW + kick * H * 0.11, -(d.hip - d.ankle) * (0.97 - kick * 0.34), kick * H * 0.05, -0.9 + kick, 0.2 + kick);
  const out = Math.sin(pull * Math.PI) * H * 0.17, up = lerp(d.torso + (d.upper + d.fore) * 0.88, d.torso * 0.72, q < 0.45 ? smooth(0, 1, pull) : 1 - back);
  for (const right of [false, true]) hand(p, right, H * 0.035 + out, up, -H * 0.05, 0.1, 0.4, 0.5);
}

/** Held against a chest, on a hip or on a back. The bearer places the body, this folds it. */
function carried(p: Pose, c: Ctx): void {
  const { d, t } = c, H = d.H, how = c.child?.how ?? 'cradle', drowsy = c.anim === 'sleep' ? 1 : 0;
  if (how === 'cradle') {
    // On the back along the forearm with the head a little up. The cloth hides the limbs, so only the head and a wriggle are left.
    const wake = 1 - drowsy;
    p[P.ry] = -d.hip; p[P.pitch] = Math.PI / 2 - 0.24;
    p[P.roll] = 0.30 + wake * Math.sin(t * 0.9 + c.seed) * 0.05;
    p[P.headYaw] = -0.08 + wake * Math.sin(t * 0.5 + c.seed) * 0.20; p[P.headRoll] = drowsy * 0.10; p[P.headPitch] = 0.02 + Math.sin(t * 1.6) * 0.012;
    return;
  }
  p[P.ry] = -d.hip;
  p[P.lean] = 0.12 + drowsy * 0.12;
  // Legs around the waist, arms around the neck.
  for (const right of [false, true]) {
    foot(p, right, d.hipW + H * 0.105, -(d.thigh * 0.34 + d.shin * 0.8), -d.thigh * (how === 'back' ? 0.95 : 0.80), -0.5, 1.0);
    hand(p, right, how === 'back' ? H * 0.03 : H * 0.08, d.torso * (0.98 + (right ? 0.05 : 0)), -H * (how === 'back' ? 0.17 : 0.15), 0.4, 1.0, 0.5);
  }
  p[P.headYaw] = how === 'back' ? 0.25 : drowsy ? 0.9 : Math.sin(t * 0.4 + c.seed) * 0.7;
  p[P.headRoll] = drowsy * 0.35; p[P.headPitch] = -drowsy * 0.2;
}

/** Weight goes from one leg to the other, and once in a while a foot is set down anew. */
export function stand(p: Pose, c: Ctx): void {
  const { d, t } = c, H = d.H, old = c.stage === 'elder' ? 1 : 0;
  const w = clamp((Math.sin(t * 0.21 + c.seed) + Math.sin(t * 0.13 + c.seed * 2) * 0.6) * 1.4, -1, 1);
  p[P.rx] = w * d.hipW * 0.42;
  p[P.ry] = -H * 0.006 - Math.abs(w) * H * 0.004 - old * H * 0.012;
  p[P.side] = -w * 0.045;
  p[P.twist] = Math.sin(t * 0.17 + c.seed * 3) * 0.05;
  p[P.lean] += d.kin.lean * d.grown * 0.8;
  const wide = 1.05 + hash(c.seed + 0.6) * 0.5, out = 0.08 + hash(c.seed + 0.7) * 0.22;
  const re = cyc(c, 0.07, 6), up = keys(re.q, 0, 0, 0.90, 0, 0.94, 1, 0.98, 0, 1, 0), which = draw(c, re.n, 1) > 0.5;
  for (const right of [false, true]) {
    const s = right ? 1 : -1, free = clamp(-w * s, 0, 1);
    foot(p, right, d.hipW * wide + free * H * 0.012, d.ankle + free * H * 0.004, s * w * H * 0.022 - free * H * 0.03, 0, out + free * 0.12);
    if (right === which && up > 0) { p[(right ? P.footR : P.footL) + 1] += up * H * 0.018; p[(right ? P.footR : P.footL) + 3] = -up * 0.3; }
  }
  // Turning on the spot is done in small steps.
  const spin = clamp(Math.abs(c.turn) / 1.2, 0, 1);
  if (spin > 0.05) { const s = Math.sin(t * 11); p[P.footL + 1] += Math.max(0, s) * spin * H * 0.035; p[P.footR + 1] += Math.max(0, -s) * spin * H * 0.035; p[P.twist] += clamp(c.turn, -2, 2) * 0.12; }
}

const LOW = new Set<Anim>(['plant', 'harvest', 'wash']);
/** What the arms already carry stays in them during these. */
const BUSY = new Set<Anim>(['carry', 'carry_walk', 'read', 'write', 'eat', 'drink', 'chop', 'saw', 'hammer', 'push', 'pull', 'sweep', 'dig', 'hoe', 'fish', 'flute', 'row', 'pour', 'toss', 'sit_play', 'play']);

export function makePose(c: Ctx, p: Pose): void {
  const { d, t } = c, H = d.H;
  rest(p, d);
  c.butt = 0; c.aim = null; c.edge = 'blade'; c.tip = 0; c.fly = 0; c.bear = 0; c.roll = 0; c.slide = 0; c.ward = 0; c.nock = false;
  if (c.posture === 'dead') { lie(p, c, 'dead'); return; }
  if (c.posture === 'collapsed') { lie(p, c, 'limp'); return; }
  if (c.posture === 'carried') { carried(p, c); return; }
  if (c.posture === 'lie' || (c.anim === 'sleep' && c.posture !== 'sit')) { lie(p, c, c.anim === 'sleep' ? 'sleep' : 'awake'); return; }
  if (c.posture === 'swim' || c.anim === 'swim' || c.anim === 'float') { swim(p, c, c.anim !== 'swim'); return; }
  if (c.anim === 'fall') {
    // Goes down once and stays there until the world says otherwise.
    const k = smooth(0, 0.75, c.since), down = new Float64Array(POSE);
    lie(down, c, 'limp');
    p[P.footL + 2] = -H * 0.08; hand(p, true, H * 0.2, d.shoulderY - H * 0.1, -H * 0.2); hand(p, false, H * 0.2, d.shoulderY, -H * 0.15);
    for (let i = 0; i < POSE; i++) p[i] = lerp(p[i], down[i], k * k);
    return;
  }
  const low = c.anim === 'crawl' || c.anim === 'sit_play' || c.anim === 'kneel' || (c.anim === 'mourn' && c.seed % 3 === 0);
  const moving = c.speed > 0.06 && c.posture !== 'sit' && (!low || c.anim === 'crawl');
  if (c.anim === 'crawl' || (moving && c.stage === 'infant' && d.H < 0.8)) { crawl(p, c); return; }
  if (c.posture === 'sit') sit(p, c);
  else if (moving) walk(p, c, runs(d, c.anim, c.speed));
  else if (c.anim === 'sit_play') floor(p, c, 0, true);
  else if (low) kneel(p, c, false);
  else if (LOW.has(c.anim) || c.posture === 'crouch') { if (c.seed % 2) crouch(p, c); else { kneel(p, c, true); p[P.lean] = 0.62; p[P.pelvis] = 0.1; } }
  else stand(p, c);

  const legsOnly = moving && (c.anim === 'walk' || c.anim === 'run' || c.anim === 'limp' || c.anim === 'skip' || c.anim === 'idle' || c.anim === 'play' || c.anim === 'dance' || c.anim === 'stagger');
  const free = !c.load && !c.child;
  if (!moving && c.anim === 'idle' && free) stance(p, c, 1);
  if (!legsOnly) act(p, c, moving);
  else if (c.voice > 0.02 && free) explain(p, c, 0.7);
  if (c.child) nurse(p, c);
  else if (c.load && (legsOnly || !BUSY.has(c.anim))) act(p, { ...c, anim: 'carry' }, moving);

  if (c.anim === 'stagger') {
    // The top goes one way and the hips catch it, late, with the arms thrown out.
    const s = Math.sin(t * 2.7), q = Math.sin(t * 2.7 - 0.9);
    p[P.side] += s * 0.34; p[P.rx] += q * H * 0.055; p[P.lean] += 0.20 + Math.sin(t * 1.9) * 0.18; p[P.twist] += q * 0.25; p[P.headRoll] -= s * 0.22; p[P.headPitch] -= 0.14;
    p[P.footL] -= H * 0.03 * Math.max(0, -q); p[P.footR] += H * 0.03 * Math.max(0, q);
    // It begins with the blow itself: head and chest thrown back, knees giving.
    const jolt = keys(c.since, 0, 0, 0.07, 1, 0.20, 0.8, 0.55, 0), m = c.seed % 2 ? 1 : -1;
    p[P.lean] -= jolt * 0.62; p[P.headPitch] += jolt * 0.10; p[P.headYaw] += jolt * 0.35 * m; p[P.twist] += jolt * 0.45 * m; p[P.rz] += jolt * H * 0.055; p[P.ry] -= jolt * H * 0.035;
    if (!moving && c.posture === 'stand') { const o = m > 0 ? P.footR : P.footL; p[o + 2] += H * 0.13 * smooth(0.05, 0.22, c.since); p[o + 1] += H * 0.05 * keys(c.since, 0.03, 0, 0.12, 1, 0.22, 0); }
    if (free) for (const right of [false, true]) to(p, right, 0.85, d.shoulderW + H * (0.13 + (right ? s : -s) * 0.05), d.shoulderY + p[P.ry] - H * (0.13 + (right ? s : -s) * 0.09), -H * (0.10 + q * 0.05), -0.2, 0.7, 0.4);
  }
  // One full hand is held a little forward, so that its tool clears the leg.
  if ((c.anim === 'idle' || c.anim === 'listen' || legsOnly) && free) {
    for (const [on, right] of [[c.right, true], [c.left, false]] as const) if (on) hand(p, right, d.shoulderW + H * 0.035, d.shoulderY - H * 0.245 + p[P.ry], -H * 0.115 + (moving ? (right ? 1 : -1) * Math.cos(c.phase * TAU) * H * 0.02 : 0), 0.1);
  }
  if (c.voice > 0.02 && !moving && (c.anim === 'idle' || c.anim === 'nod' || c.anim === 'shake_head' || c.anim === 'listen') && free) explain(p, c, 0.85);
  if (c.shiver > 0.05 && c.anim !== 'shiver' && !c.left && !c.right && free) act(p, { ...c, anim: 'shiver' }, moving);
  if (c.guarded && free) { hand(p, c.guarded === 'right', H * 0.02, d.shoulderY + p[P.ry] - H * 0.215, -H * 0.125, 0.3, 0.9); p[P.lean] += 0.05; }
  if (c.faint > 0.05) { p[P.lean] += c.faint * 0.16; p[P.headPitch] -= c.faint * 0.30; p[P.side] += Math.sin(t * 1.1) * 0.08 * c.faint; p[P.ry] -= c.faint * H * 0.02; }
  // A fit of three coughs now and then, more often the worse it is, with a hand before the mouth.
  if (c.cough > 0.05) {
    const u = fitOf(c.cough, c.seed, t), up = smooth(0, 0.3, u) * (1 - smooth(1.9, 2.3, u)), k = up * Math.max(0, Math.sin(u * BEAT));
    p[P.lean] += up * 0.10 + k * 0.13; p[P.headPitch] -= up * 0.16 + k * 0.16;
    if (free && !c.right && !moving) to(p, true, up * 0.95, H * 0.01, d.H - d.head * 0.86 + p[P.ry] - H * 0.055, -H * 0.135, 0.5, 1.1, 0.5);
  }
  if (c.stage === 'elder') { const k = 0.6 + hash(c.seed + 0.9) * 0.7, s = c.posture === 'sit' ? 0.5 : 1; p[P.lean] += 0.24 * k * s; p[P.headPitch] += 0.19 * k * s; }
  const breath = Math.sin(t * (1.35 + hash(c.seed) * 0.4) + c.seed);
  p[P.lean] -= breath * 0.012; p[P.ry] += c.posture === 'sit' ? 0 : breath * H * 0.0012;
  if (c.posture === 'sit') above(p, c);
}

/** Arms around a child, whatever the legs are doing. */
function nurse(p: Pose, c: Ctx): void {
  const { d, t } = c, H = d.H, chest = d.shoulderY + p[P.ry], k = c.child;
  if (!k) return;
  const rock = Math.sin(t * 1.5) * (c.speed > 0.06 ? 0.2 : 1);
  if (k.how === 'back') {
    for (const right of [false, true]) hand(p, right, H * 0.125, chest - H * 0.255, -H * 0.015, -0.5, 0.8, 0.5);
    p[P.lean] += 0.20; p[P.headPitch] += 0.10;
    return;
  }
  p[P.lean] = p[P.lean] * 0.5 - 0.05; p[P.side] += rock * 0.05; p[P.twist] += rock * 0.05;
  if (k.how === 'cradle') {
    // The left forearm is the bed, the right hand lies around the other end.
    hand(p, false, -H * 0.020, chest - H * 0.205, -H * 0.170, 0.25, 1.1, 0.25);
    hand(p, true, H * 0.080, chest - H * 0.202, -H * 0.210, -0.75, 0.9, 0.45);
    p[P.headPitch] = -0.32; p[P.headYaw] = 0.34; p[P.headRoll] = 0.10;
    return;
  }
  hand(p, false, -H * 0.025, chest - Math.min(H * 0.27, k.H * 0.36), -H * 0.175, 0.2, -1.1, 0.35);
  if (!c.right || c.anim === 'hold_child') { const pat = Math.max(0, Math.sin(t * 5.5)) * 0.018 * smooth(-0.2, 0.4, Math.sin(t * 0.5 + c.seed)); hand(p, true, -H * 0.02, chest - H * 0.10, -H * (0.215 + pat), 0.3, 0.5, 0.35); }
  p[P.headYaw] += 0.25; p[P.headPitch] -= 0.10; p[P.headRoll] += 0.08;
}
