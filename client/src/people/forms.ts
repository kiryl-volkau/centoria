import { lerp } from '../gfx/geo.ts';
import { foot, hand, keys, P, TAU, type Ctx, type Pose } from './pose.ts';

/**
 * The movements that techniques are made of: seven blows, a push, a parry, a step back, a feint, two guards and two greetings.
 * Each is a few key poses of the weapon hand and of the body, run through in about two thirds of a second. A chain of them flows, because every pose begins where the last one was.
 */

/** Hand out to the side, above the chest and forward, in body heights. Then the weapon: up, to the outside, and turned about its own length. */
type Grip = readonly [out: number, up: number, ahead: number, aim: number, bear: number, roll: number];
/** Lean, twist to the outside, sink, front foot ahead, back foot behind, the whole body forward. */
type Body = readonly [lean: number, twist: number, sink: number, front: number, back: number, go: number];
interface Move { at: readonly [wind: number, hit: number, past: number]; blade: readonly [Grip, Grip, Grip]; shaft: readonly [Grip, Grip, Grip]; body: readonly [Body, Body, Body]; /** Stays in the last pose. */ held?: true; turn?: true }

const READY: Grip = [0.105, -0.17, 0.175, 0.98, -0.16, 0], SHAFT: Grip = [0.095, -0.21, -0.01, 0.16, -0.10, 0], STAND: Body = [0.10, -0.26, 0.034, 0.105, 0.115, 0];
const MOVES: Partial<Record<Ctx['anim'], Move>> = {
  // Down from over the head, with the whole weight behind it.
  cut_high: { at: [0.21, 0.35, 0.50], blade: [[0.075, 0.175, 0.00, 2.45, 0.22, 0], [0.020, -0.035, 0.425, 0.22, -0.05, 0.1], [-0.030, -0.285, 0.270, -0.72, -0.40, 0.2]], shaft: [[0.10, 0.12, -0.03, 1.95, 0.10, 0], [0.04, -0.10, 0.13, 0.05, -0.05, 0], [0.02, -0.21, 0.11, -0.30, -0.15, 0]], body: [[-0.16, -0.30, 0.004, 0.07, 0.11, -0.03], [0.26, 0.10, 0.060, 0.19, 0.15, 0.06], [0.38, 0.22, 0.075, 0.19, 0.15, 0.07]] },
  // At the legs, out of bent knees.
  cut_low: { at: [0.20, 0.36, 0.52], blade: [[0.215, -0.15, 0.00, 0.55, 1.45, 1.2], [0.075, -0.350, 0.325, -0.46, 0.35, 1.5], [-0.125, -0.365, 0.205, -0.46, -1.30, 1.6]], shaft: [[0.12, -0.10, -0.02, 0.45, 1.15, 0], [0.06, -0.23, 0.10, -0.30, 0.10, 0], [-0.02, -0.24, 0.07, -0.27, -1.10, 0]], body: [[0.06, -0.52, 0.055, 0.10, 0.13, -0.02], [0.34, 0.12, 0.135, 0.20, 0.18, 0.05], [0.36, 0.44, 0.135, 0.20, 0.18, 0.05]] },
  // Level, from the outside right across.
  cut_side: { at: [0.21, 0.35, 0.50], blade: [[0.240, -0.045, -0.02, 0.32, 1.95, 1.3], [0.060, -0.115, 0.425, 0.05, 0.05, 1.55], [-0.130, -0.125, 0.255, 0.12, -1.50, 1.6]], shaft: [[0.05, -0.13, -0.02, 0.30, 1.25, 0], [0.05, -0.16, 0.10, 0.03, -0.15, 0], [0.02, -0.17, 0.08, 0.02, -1.25, 0]], body: [[-0.02, -0.66, 0.030, 0.09, 0.12, -0.02], [0.20, 0.14, 0.052, 0.17, 0.14, 0.05], [0.18, 0.62, 0.052, 0.17, 0.14, 0.05]] },
  // Up from beside the hip, and out over the other shoulder.
  cut_rise: { at: [0.19, 0.34, 0.50], blade: [[0.150, -0.335, 0.03, -0.85, 0.95, 2.6], [0.045, -0.120, 0.405, 0.28, 0.10, 2.9], [-0.075, 0.165, 0.200, 1.45, -0.75, 3.0]], shaft: [[0.10, -0.23, -0.01, -0.55, 0.70, 0], [0.05, -0.14, 0.10, 0.20, 0.00, 0], [0.00, 0.02, 0.07, 1.10, -0.50, 0]], body: [[0.24, -0.50, 0.095, 0.09, 0.13, -0.01], [0.08, 0.10, 0.030, 0.17, 0.13, 0.04], [-0.12, 0.36, -0.004, 0.17, 0.12, 0.05]] },
  // Once round, and all of that into the blow.
  turn_cut: { at: [0.26, 0.50, 0.62], turn: true, blade: [[0.215, -0.10, 0.06, 0.25, 1.70, 1.4], [0.080, -0.105, 0.420, 0.08, 0.15, 1.55], [-0.115, -0.120, 0.280, 0.10, -1.35, 1.6]], shaft: [[0.06, -0.12, -0.02, 0.22, 1.10, 0], [0.05, -0.15, 0.11, 0.03, 0.00, 0], [0.02, -0.17, 0.08, 0.02, -1.15, 0]], body: [[0.02, -0.55, 0.050, 0.05, 0.06, 0.01], [0.20, 0.16, 0.060, 0.18, 0.15, 0.06], [0.20, 0.60, 0.060, 0.18, 0.15, 0.06]] },
  // As far as an arm and a stride will go.
  lunge: { at: [0.19, 0.33, 0.52], blade: [[0.155, -0.175, -0.05, 0.10, 0.10, 0.4], [0.012, -0.070, 0.475, 0.00, 0.00, 0.4], [0.015, -0.080, 0.465, -0.02, 0.00, 0.4]], shaft: [[0.095, -0.18, -0.11, 0.03, -0.06, 0], [0.085, -0.13, 0.28, 0.00, -0.05, 0], [0.085, -0.14, 0.26, 0.00, -0.05, 0]], body: [[-0.05, -0.44, 0.045, 0.06, 0.13, -0.05], [0.36, 0.30, 0.115, 0.30, 0.24, 0.12], [0.36, 0.30, 0.115, 0.30, 0.24, 0.12]] },
  // Taken on the flat and led past.
  parry: { at: [0.10, 0.20, 0.42], blade: [[0.060, -0.100, 0.20, 1.20, -0.35, 1.2], [-0.020, -0.045, 0.235, 1.10, -1.05, 1.5], [-0.115, -0.115, 0.215, 0.72, -1.45, 1.6]], shaft: [[0.14, -0.09, 0.14, 0.40, -0.80, 0], [0.17, -0.01, 0.21, 0.30, -1.35, 0], [0.13, -0.05, 0.22, 0.10, -1.45, 0]], body: [[-0.02, -0.10, 0.035, 0.09, 0.12, -0.01], [-0.07, 0.18, 0.045, 0.07, 0.15, -0.03], [-0.05, 0.36, 0.045, 0.07, 0.15, -0.03]] },
  shield_push: { at: [0.18, 0.32, 0.50], blade: [[0.150, -0.170, 0.05, 1.05, 0.20, 0], [0.170, -0.190, 0.00, 0.95, 0.45, 0], [0.165, -0.185, 0.02, 0.98, 0.40, 0]], shaft: [SHAFT, SHAFT, SHAFT], body: [[-0.02, 0.18, 0.060, 0.07, 0.13, -0.04], [0.32, -0.42, 0.070, 0.22, 0.19, 0.10], [0.30, -0.40, 0.070, 0.22, 0.19, 0.09]] },
  step_back: { at: [0.12, 0.28, 0.50], blade: [[0.085, -0.150, 0.20, 0.70, -0.05, 0], [0.060, -0.120, 0.34, 0.22, 0.00, 0], [0.075, -0.140, 0.29, 0.38, -0.04, 0]], shaft: [SHAFT, [0.095, -0.17, 0.08, 0.02, -0.05, 0], [0.095, -0.19, 0.05, 0.06, -0.06, 0]], body: [[-0.05, -0.20, 0.050, 0.05, 0.09, 0.01], [-0.12, -0.28, 0.018, 0.15, 0.10, -0.12], [-0.02, -0.28, 0.050, 0.14, 0.14, -0.13]] },
  // One line shown, another one taken.
  feint: { at: [0.16, 0.31, 0.48], blade: [[0.100, 0.090, 0.17, 1.75, 0.30, 0], [0.030, 0.000, 0.30, 0.95, -0.55, 0.8], [0.130, -0.135, 0.36, 0.18, 0.42, 1.3]], shaft: [[0.095, -0.15, 0.10, 0.25, -0.25, 0], [0.095, -0.19, -0.06, 0.10, 0.10, 0], [0.095, -0.17, 0.16, -0.06, 0.12, 0]], body: [[0.06, -0.22, 0.020, 0.15, 0.11, 0.03], [0.02, 0.10, 0.045, 0.09, 0.12, -0.02], [0.18, -0.12, 0.062, 0.17, 0.14, 0.04]] },
  high_guard: { at: [0.16, 0.28, 0.42], held: true, blade: [[0.110, 0.040, 0.10, 1.65, 0.00, 0], [0.085, 0.170, 0.035, 2.18, 0.16, 0], [0.085, 0.170, 0.035, 2.18, 0.16, 0]], shaft: [[0.11, -0.05, 0.02, 0.10, -0.10, 0], [0.13, 0.10, -0.03, -0.16, -0.12, 0], [0.13, 0.10, -0.03, -0.16, -0.12, 0]], body: [[0.02, -0.28, 0.026, 0.11, 0.12, 0], [-0.03, -0.32, 0.022, 0.12, 0.13, -0.01], [-0.03, -0.32, 0.022, 0.12, 0.13, -0.01]] },
  low_guard: { at: [0.16, 0.28, 0.42], held: true, blade: [[0.115, -0.250, 0.16, 0.20, 0.00, 0], [0.125, -0.315, 0.135, -0.42, 0.18, 0.4], [0.125, -0.315, 0.135, -0.42, 0.18, 0.4]], shaft: [SHAFT, [0.10, -0.22, 0.00, -0.30, -0.12, 0], [0.10, -0.22, 0.00, -0.30, -0.12, 0]], body: [[0.10, -0.30, 0.050, 0.12, 0.13, 0], [0.13, -0.34, 0.072, 0.14, 0.15, 0], [0.13, -0.34, 0.072, 0.14, 0.15, 0]] },
};
export const isForm = (a: Ctx['anim']): boolean => a in MOVES || a === 'salute' || a === 'accolade';
/** How long until the blow lands, for whoever hears or shouts it. */
export const landing = (a: Ctx['anim']): number => MOVES[a]?.at[1] ?? 0.4;

export function form(p: Pose, c: Ctx, up: boolean, chest: number): void {
  const { d, t } = c, H = d.H, tool = c.tool && c.tool.model !== 'shield' && c.tool.model !== 'bow' && c.tool.model !== 'arrow' ? c.tool : null, main = tool ? tool.side !== 'left' : c.shield !== 'right', m = main ? 1 : -1;
  const s = c.since * (c.stage === 'elder' ? 0.85 : 1), two = tool !== null && (tool.side === 'both' || (tool.len > H * 0.62 && c.shield === null && !(c.left && c.right)));
  if (c.anim === 'salute' || c.anim === 'accolade') { greet(p, c, up, chest, tool, main, two); return; }
  const v = MOVES[c.anim]; if (!v) return; const [a, b, f] = v.at, hold = v.held ? 1e6 : f + 0.10, end = v.held ? 2e6 : f + 0.55, sway = Math.sin(t * 2.1 + c.seed) * (v.held ? 1 : 0.4), first = c.eyes ? 0.55 : 0;
  const run = (r: number, k: readonly [number, number, number]): number => keys(s, 0, r, a, k[0], b, k[1], f, k[2], hold, k[2], end, r), of = <T extends readonly number[]>(l: readonly [T, T, T], i: number, soft = 0): [number, number, number] => [l[0][i]!, l[1][i]!, lerp(l[2][i]!, l[1][i]!, soft)];
  const B = (i: number): number => run(STAND[i]!, of(v.body, i)), lean = B(0), twist = B(1), sink = B(2), front = B(3), back = B(4), go = B(5);
  if (v.turn) p[P.yaw] -= m * TAU * keys(s, 0, 0, 0.10, 0.06, 0.40, 0.82, 0.54, 1, 2, 1);
  if (up) {
    // The front foot lifts for as long as it travels, the back one turns on its ball.
    const travel = v.held ? 0 : keys(s, a * 0.5, 0, (a + b) / 2, 1, b, 0), push = Math.max(0, go) * 4.5, wheel = v.turn ? keys(s, 0.06, 0, 0.22, 1, 0.44, 0) : 0;
    foot(p, !main, d.hipW * 1.35, d.ankle + travel * H * (c.anim === 'lunge' ? 0.050 : 0.026) + wheel * H * 0.03, -H * front, travel * 0.22, 0.10); foot(p, main, d.hipW * 1.65, d.ankle + d.foot * (0.10 + push * 0.45) + wheel * H * 0.045, H * back, -0.18 - push * 0.55, 0.55);
    if (c.anim === 'step_back') { const hop = keys(s, 0.06, 0, 0.18, 1, 0.30, 0); p[P.footL + 1] += hop * H * 0.03; p[P.footR + 1] += hop * H * 0.045; }
    p[P.ry] -= H * sink + sway * H * -0.003; p[P.rz] -= H * go;
  }
  p[P.lean] += lean; p[P.twist] += m * twist; p[P.headPitch] += 0.03 + lean * 0.42; p[P.headYaw] -= m * twist * 0.62;
  // The other arm: behind the shield, up for balance, or before the face.
  if (c.shield) { const r = c.shield === 'right', k = c.anim === 'shield_push' ? keys(s, 0, 0, a, -0.35, b, 1, f, 0.9, f + 0.1, 0.9, f + 0.55, 0) : 0; hand(p, r, H * (0.045 - k * 0.02), chest - H * (0.155 - Math.max(0, k) * 0.055), -H * (0.19 + k * 0.235), 0.1, 0.6, 0.15); c.ward = k > 0 ? 1 : c.anim === 'high_guard' || c.anim === 'parry' ? 1 : 0.8 - Math.max(0, go) * 2.5; }
  else if (!two && tool) { const o = Math.max(0, go) * 5; hand(p, !main, H * (0.10 + o * 0.10), chest - H * (0.17 - o * 0.10 + sway * 0.006), -H * (0.15 - o * 0.26), 0.2, 0.7, 0.25); }
  if (two) {
    const g = (i: number): number => run(SHAFT[i]!, of(v.shaft, i, i === 4 ? first : 0)), poke = c.anim === 'lunge' || c.anim === 'feint' || c.anim === 'step_back' || v.held;
    shaft(p, c, main, m * H * g(0), chest + H * (g(1) + sway * 0.003), -H * g(2), g(3), m * g(4), H * (tool!.len > H * 0.8 ? 0.235 : 0.17), poke ? 'blade' : 'edge'); c.slide = c.anim === 'lunge' ? run(0.24, [0.26, 0.14, 0.15]) : 0.22; return;
  }
  const g = (i: number): number => run(READY[i]!, of(v.blade, i, first));
  if (!tool) {
    // Fists: the same lines, closer to the body, the other hand before the chin.
    if (!c.shield) hand(p, !main, H * 0.085, chest + H * (0.025 + sway * 0.004), -H * (c.eyes ? 0.24 : 0.17), -1.0, 1.4, 0.12);
    hand(p, main, H * Math.max(-0.08, g(0) * 0.8), chest + H * (g(1) * 0.62 + 0.02), -H * Math.min(0.47, g(2) * 1.02 + 0.015), -0.6, 1.3, 0.25); return;
  }
  hand(p, main, H * g(0), chest + H * (g(1) + sway * 0.004), -H * g(2), 0.1, 0.3, 0.3 + Math.max(0, g(0)) * 0.6);
  c.aim = g(3) + sway * 0.03; c.bear = m * g(4); c.roll = m * g(5); if (c.anim === 'lunge' || tool.model === 'spear') c.slide = 0.10;
}

/** Upper hand at a place, the shaft away from it, the other hand further along. */
function shaft(p: Pose, c: Ctx, main: boolean, x: number, y: number, z: number, pitch: number, bearing: number, grip: number, edge: Ctx['edge']): void {
  const r = Math.cos(pitch) * grip, ex = x + Math.sin(bearing) * r, ey = y + Math.sin(pitch) * grip, ez = z - Math.cos(bearing) * r;
  hand(p, main, main ? x : -x, y, z, 0.2, 0.3, 0.25); hand(p, !main, main ? -ex : ex, ey, ez, 0.2, 0.3, 0.2); c.butt = main ? 1 : -1; c.edge = edge;
}

/** Before a duel the hilt goes up to the face and out to the side. An accolade is slow: one shoulder, over the head, the other shoulder. */
function greet(p: Pose, c: Ctx, up: boolean, chest: number, tool: Ctx['tool'], main: boolean, two: boolean): void {
  const { d } = c, H = d.H, m = main ? 1 : -1, s = c.since;
  if (up) { foot(p, !main, d.hipW * 1.05, d.ankle, -H * 0.012, 0, 0.14); foot(p, main, d.hipW * 1.05, d.ankle, H * 0.012, 0, 0.22); }
  if (c.shield) hand(p, c.shield === 'right', d.shoulderW + H * 0.02, chest - H * 0.22, -H * 0.07, 0.1, 0.3, 0.15);
  else if (!two) hand(p, !main, d.shoulderW + H * 0.03, d.shoulderY - H * 0.245 + p[P.ry], -H * 0.02, 0.1, 0.2, 0.1);
  if (c.anim === 'salute') {
    const bow = keys(s, 0.95, 0, 1.25, 1, 1.65, 1, 2.1, 0), q = (r: number, a: number, b: number): number => keys(s, 0, r, 0.42, a, 0.95, a, 1.30, b, 2.4, b);
    p[P.headPitch] -= bow * 0.30; p[P.lean] += bow * 0.13 - 0.03; p[P.twist] += m * keys(s, 0.9, 0, 1.3, 0.16);
    if (two) { shaft(p, c, main, m * H * q(0.10, 0.05, 0.12), chest + H * q(-0.21, -0.12, -0.13), -H * q(0, 0.15, 0.14), q(0.4, 1.50, 1.46), 0, H * 0.20, 'blade'); return; }
    if (!tool) { hand(p, main, H * q(0.10, 0.015, 0.03), chest - H * q(0.2, 0.10, 0.11), -H * q(0.1, 0.13, 0.12), -0.4, 1.0, 0.2); return; }
    hand(p, main, H * q(0.105, 0.015, 0.215), chest + H * q(-0.17, 0.010, -0.225), -H * q(0.175, 0.175, 0.13), 0.1, 0.4, 0.4); c.aim = q(0.98, 1.54, -0.42); c.bear = m * q(-0.1, 0, 0.55); c.roll = m * q(0, 1.57, 1.2); return;
  }
  const q = (...k: readonly [number, number, number, number, number]): number => keys(s, 0, k[0], 0.7, k[1], 1.25, k[1], 1.75, k[2], 2.3, k[3], 2.85, k[3], 3.5, k[4], 4.4, k[4]);
  p[P.lean] += q(0.02, 0.12, 0.04, 0.12, 0); p[P.headPitch] -= q(0.1, 0.24, 0.16, 0.24, 0.05); p[P.twist] += m * q(-0.1, 0.10, 0, -0.16, -0.05);
  if (two || !tool) { hand(p, main, H * 0.03, chest - H * q(0.2, 0.13, 0.06, 0.13, 0.18), -H * q(0.15, 0.36, 0.32, 0.36, 0.17), 0.1, 0.4, 0.3); if (two) shaft(p, c, main, m * H * 0.06, chest - H * q(0.2, 0.12, 0.05, 0.12, 0.16), -H * 0.06, q(0.3, -0.18, 0.25, -0.18, 1.1), m * q(0, 0.18, 0, -0.18, 0), H * 0.22, 'blade'); return; }
  hand(p, main, H * q(0.105, 0.065, 0.03, -0.005, 0.03), chest + H * q(-0.17, -0.105, -0.02, -0.105, -0.05), -H * q(0.175, 0.350, 0.300, 0.350, 0.19), 0.1, 0.4, 0.3);
  c.aim = q(0.98, -0.20, 0.42, -0.20, 1.50); c.bear = m * q(-0.1, 0.20, 0.0, -0.22, 0); c.roll = m * q(0, 1.45, 1.0, 1.45, 1.5);
}
