import { clamp, lerp, smooth } from '../gfx/geo.ts';
import { form, isForm } from './forms.ts';
import { cyc, draw, foot, frac, hand, hash, keys, mouth, P, TAU, to, type Ctx, type Pose } from './pose.ts';

/**
 * What arms, torso and head do on top of a standing, sitting, kneeling or walking body.
 * Every loop asks for its own repetition number and varies with it, so that a long afternoon of work never shows the same stroke twice.
 */

const both = [false, true] as const;

/** Upper hand at a place, shaft away from it at a pitch (0 level, negative down) and a bearing (positive to the right). The other hand holds further along. */
function shaft(p: Pose, c: Ctx, butt: 1 | -1, x: number, y: number, z: number, pitch: number, bearing: number, grip: number, edge: Ctx['edge']): void {
  const r = Math.cos(pitch) * grip, ex = x + Math.sin(bearing) * r, ey = y + Math.sin(pitch) * grip, ez = z - Math.cos(bearing) * r, right = butt > 0;
  hand(p, right, right ? x : -x, y, z, 0.2, 0.3, 0.25);
  hand(p, !right, right ? -ex : ex, ey, ez, 0.2, 0.3, 0.2);
  c.butt = butt; c.edge = edge;
}
/** The same with the far end resting at a height above the feet, whatever the length of the tool. */
function planted(p: Pose, c: Ctx, butt: 1 | -1, x: number, y: number, z: number, ground: number, bearing: number, grip: number, edge: Ctx['edge']): void {
  const L = (c.tool?.len ?? c.d.H * 0.74) - c.d.H * 0.05, a = Math.min(y, ground + L * 0.93);
  shaft(p, c, butt, x, a, z, -Math.asin(clamp((a - ground) / L, -1, 1)), bearing, Math.min(grip, L * 0.55), edge);
}
/** One foot ahead, one behind. */
function brace(p: Pose, c: Ctx, k: number, leftAhead = c.seed % 2 === 0): void {
  const { d } = c, H = d.H;
  for (const right of both) {
    const ahead = right !== leftAhead;
    foot(p, right, d.hipW * 1.35, d.ankle + (ahead ? 0 : d.foot * 0.12 * k), ahead ? -H * 0.10 * k : H * 0.10 * k, ahead ? 0 : -0.22 * k, ahead ? 0.1 : 0.4);
  }
  p[P.ry] -= H * 0.022 * k;
}

/** Wrist of a hand whose fingers are at the mouth. */
function lips(p: Pose, d: Ctx['d']): { y: number; z: number } { const m = mouth(p, d); m.y -= d.H * 0.078; m.z -= d.H * 0.026; return m; }

// Standing about

/** Ways to wait. Each person has a few favourites and moves between them. */
export function stance(p: Pose, c: Ctx, k: number): void {
  const { d, t } = c, H = d.H;
  const look = cyc(c, 0.09, 8), glance = keys(look.q, 0, 0, 0.12, 1, 0.45, 1, 0.6, 0, 1, 0);
  p[P.headYaw] += (draw(c, look.n, 3) - 0.5) * 0.9 * glance; p[P.headPitch] += (draw(c, look.n, 4) - 0.6) * 0.22 * glance;
  p[P.headRoll] += Math.sin(t * 0.19 + c.seed) * 0.04;
  if (c.left || c.right || c.stage === 'infant') return;
  const s = cyc(c, 0.045, 9), e = smooth(0, 0.09, s.q);
  ways(p, c, s.n - 1, k * (1 - e), 1);
  ways(p, c, s.n, k * e, s.q);
}
function ways(p: Pose, c: Ctx, n: number, k: number, q: number): void {
  if (k <= 0) return;
  const { d, t } = c, H = d.H, chest = d.shoulderY + p[P.ry], sit = c.posture === 'sit';
  const child = c.stage === 'child', fav = Math.floor(draw(c, Math.floor(hash(n + 0.5) * 3), 11) * (child ? 5 : 8)), m = hash(c.seed + 3) > 0.5;
  if (sit) {
    // Seated hands stay near the lap: folded, on the knees, propping the chin.
    if (fav % 4 === 1) { const o = lips(p, d); to(p, m, k, H * 0.02, o.y - d.head * 0.26, o.z + H * 0.012, -0.1, 0.3, 0.05); to(p, !m, k, H * 0.0, chest - H * 0.235, -H * 0.12, 0.3, 1.0, 0.1); p[P.lean] += 0.16 * k; }
    else if (fav % 4 === 2) for (const r of both) to(p, r, k, H * 0.015, d.hip + p[P.ry] + H * 0.075, -H * 0.13 - (r ? H * 0.01 : 0), 0.5, 0.8);
    return;
  }
  if (child) {
    // Children sway, swing their arms and rock on their heels.
    const w = Math.sin(t * 2.6 + c.seed) * k;
    if (fav < 2) { for (const r of both) to(p, r, k, d.shoulderW + H * 0.05, chest - H * 0.27, -H * 0.02 + (r ? w : -w) * H * 0.08, 0, 0.1); p[P.twist] += w * 0.16; }
    else if (fav === 2) { for (const r of both) to(p, r, k, H * 0.01, chest - H * 0.25, H * 0.10, -0.4, 0.6, -0.4); p[P.lean] += w * 0.05; }
    else if (fav === 3) { const o = lips(p, d); to(p, m, k, H * 0.03, o.y - H * 0.004, o.z + H * 0.005, -0.1, 0.8, 0.08); }
    else { p[P.lean] += w * 0.03; p[P.footL + 3] += Math.max(0, w) * 0.25; p[P.footR + 3] += Math.max(0, w) * 0.25; for (const r of both) to(p, r, k, d.shoulderW + H * 0.03, d.hip + p[P.ry] + d.torso * 0.12, 0, -0.4, 0.8, 0.6); }
    return;
  }
  switch (fav) {
    case 1: for (const r of both) to(p, r, k, H * 0.012, chest - H * (r ? 0.31 : 0.30), -H * 0.112, 0.5, 0.6); break;
    case 2: to(p, m, k, d.shoulderW + H * 0.03, d.hip + p[P.ry] + d.torso * 0.22, -H * 0.012, -0.6, 0.9, 0.7); break;
    case 3: to(p, m, k, H * 0.030, chest - H * 0.155, -H * 0.118, -0.25, 1.2, 0.05); to(p, !m, k, H * 0.030, chest - H * 0.185, -H * 0.094, -0.25, 1.2, 0.05); break;
    case 4: for (const r of both) to(p, r, k, H * 0.01, chest - H * (r ? 0.30 : 0.31), H * 0.09, -0.4, 0.6, -0.4); break;
    case 5: {
      // A hand through the hair, then down again.
      const u = k * keys(q, 0.12, 0, 0.2, 1, 0.34, 1, 0.44, 0);
      to(p, m, u, H * 0.075, d.H - d.head * 0.30 + p[P.ry], -d.head * (0.22 - Math.sin(q * 60) * 0.06), 0.4, 0.5, 0.5);
      p[P.headRoll] += (m ? 1 : -1) * 0.12 * u; p[P.headPitch] -= 0.08 * u;
      break;
    }
    case 6: for (const r of both) to(p, r, k, d.hipW * 1.65, d.hip + p[P.ry] + H * 0.035, -H * 0.055, 0.5, 0.4, 0.35); break;
    case 7: { const o = lips(p, d); to(p, m, k, H * 0.022, o.y - d.head * 0.26, o.z + H * 0.005, -0.1, 0.4, 0.05); to(p, !m, k, H * 0.03, chest - H * 0.225, -H * 0.108, -0.2, 1.2, 0.05); break; }
    default: break;
  }
}

/** Hands and head of somebody speaking. A phrase picks its gesture, the voice drives its beats. */
export function explain(p: Pose, c: Ctx, k: number): void {
  const { d, t } = c, H = d.H, chest = d.shoulderY + p[P.ry], on = Math.min(1, c.voice * 2) * k, tap = (c.voice - 0.5) * on;
  const s = cyc(c, 0.34, 12), pick = Math.floor(draw(c, s.n) * 7), m = draw(c, s.n, 1) > 0.35, amp = 0.75 + hash(c.seed + 8) * 0.5;
  const e = on * keys(s.q, 0, 0.35, 0.16, 1, 0.78, 1, 1, 0.35), free = (r: boolean): boolean => !(r ? c.right : c.left);
  const beat = (tap * 0.045 + Math.sin(t * 4.6 + c.seed) * 0.010) * H * amp, out = H * 0.03 * amp;
  if (pick <= 1) { for (const r of both) if (free(r)) to(p, r, e, H * 0.115 + out, chest - H * 0.165 + beat, -H * 0.175 - beat * 0.7, 0.2, -1.1, 0.1); }
  else if (pick === 2) { if (free(m)) to(p, m, e, H * 0.10 + out, chest - H * 0.075 + beat * 1.4, -H * 0.19, 0.0, 0.3, 0.15); }
  else if (pick === 3) { if (free(m)) to(p, m, e, H * 0.03, chest - H * 0.115, -H * (0.100 + tap * 0.02), -0.2, 0.9, 0.2); }
  else if (pick === 4) { if (free(m)) to(p, m, e, H * 0.235 + out, chest - H * 0.055 + beat, -H * 0.13, -0.2, -0.4, 0.2); p[P.twist] += (m ? -0.12 : 0.12) * e; }
  else if (pick === 5) { for (const r of both) if (free(r)) to(p, r, e, H * 0.17 + out, chest - H * 0.115, -H * 0.13, -0.3, -1.3, 0.35); p[P.ry] += H * 0.004 * e; p[P.headRoll] += 0.12 * e * (m ? 1 : -1); }
  else if (free(m)) { const g = t * 5; to(p, m, e, H * (0.10 + Math.cos(g) * 0.03), chest - H * (0.13 + Math.sin(g) * 0.03), -H * 0.19, 0.3, 0.3, 0.15); }
  p[P.headPitch] += (tap * 0.10 + Math.sin(t * 2.3 + c.seed) * 0.03) * on; p[P.headRoll] += Math.sin(t * 1.1 + c.seed * 2) * 0.07 * on;
  p[P.headYaw] += Math.sin(t * 0.9 + c.seed) * 0.08 * on; p[P.twist] += Math.sin(t * 0.8 + c.seed) * 0.07 * on; p[P.lean] += tap * 0.05;
}

export function carry(p: Pose, c: Ctx): void {
  const { d } = c, H = d.H, chest = d.shoulderY + p[P.ry];
  if (c.load?.long) {
    // Long timber rides on the right shoulder with one hand over it.
    hand(p, true, d.shoulderW * 0.82, chest + H * 0.055, -H * 0.125, 0.6, 0.2, 0.7);
    p[P.side] -= 0.07; p[P.lean] += 0.06; p[P.headRoll] = -0.10;
    return;
  }
  const w = clamp((c.load?.w ?? H * 0.2) / 2, H * 0.045, H * 0.19);
  for (const r of both) hand(p, r, w + H * 0.012, chest - H * 0.195, -H * 0.200, 0.5, -0.5);
  p[P.lean] = p[P.lean] * 0.4 - 0.07;
}

function shiver(p: Pose, c: Ctx, k: number): void {
  const { d, t } = c, H = d.H, chest = d.shoulderY + p[P.ry], rub = Math.sin(t * 5) * smooth(0, 0.5, Math.sin(t * 0.8 + c.seed)), j = Math.sin(t * 31) * H * 0.0035 * k;
  hand(p, true, -H * 0.02 + j, chest - H * (0.095 + rub * 0.025), -H * 0.106, -0.3, 0.8);
  hand(p, false, -H * 0.02 - j, chest - H * (0.130 - rub * 0.025), -H * 0.120, -0.3, 0.8);
  p[P.lean] += 0.18 * k; p[P.headPitch] -= 0.16 * k; p[P.rx] += j; p[P.headRoll] += j * 3;
}

/** A sob or a laugh: a fast flutter inside a slow swell. */
const flutter = (t: number, hz: number, swell: number): number => Math.max(0, Math.sin(t * hz)) * smooth(-0.35, 0.4, swell);

export function act(p: Pose, c: Ctx, moving: boolean): void {
  const { d, t } = c, H = d.H, up = c.posture === 'stand' && !moving;
  const chest = d.shoulderY + p[P.ry], waist = d.hip + p[P.ry];
  const work = c.table !== null ? c.table + H * 0.03 : chest - H * 0.25;
  switch (c.anim) {
    case 'talk': case 'gesture': {
      if (up) { p[P.lean] += 0.03; if (c.voice < 0.1) stance(p, c, 0.8); }
      const still = c.voice > 0.02 ? c : { ...c, voice: c.anim === 'gesture' ? 0.7 : 0 };
      if (!c.load && !c.child) explain(p, still, 1); else p[P.headPitch] += Math.sin(t * 3.1 + c.seed) * 0.05;
      if (c.anim === 'talk' && c.voice < 0.1) attend(p, c);
      break;
    }
    case 'listen': if (up) stance(p, c, 0.9); attend(p, c); break;
    case 'laugh': {
      const s = cyc(c, 0.21, 1), bout = keys(s.q, 0, 0.35, 0.14, 1, 0.55, 1, 0.8, 0.35, 1, 0.35), ha = flutter(t, 21, 1) * bout, back = draw(c, s.n) > 0.45 ? 1 : -1, m = c.seed % 2 === 0;
      p[P.lean] += (back > 0 ? -0.24 : 0.46) * bout + ha * 0.09; p[P.headPitch] += (back > 0 ? 0.34 : -0.05) * bout + ha * 0.10; p[P.ry] += ha * H * 0.012 - bout * H * 0.018; p[P.headRoll] += Math.sin(t * 2.3) * 0.14 * bout; p[P.side] += Math.sin(t * 1.7) * 0.05 * bout;
      if (!c.load) {
        hand(p, m, -H * 0.01, waist + d.torso * 0.32 + ha * H * 0.006, -H * 0.105 + (back > 0 ? H * 0.02 : -H * 0.05) * bout, 0.6, 0.9, 0.35);
        if (draw(c, s.n, 1) > 0.5) { const o = lips(p, d); to(p, !m, bout, H * 0.018, o.y, o.z, -0.2, 0.8, 0.08); }
        else if (up) to(p, !m, bout, d.hipW * 1.5, waist - H * 0.09 + (back > 0 ? H * 0.07 : 0), -H * (back > 0 ? 0.06 : 0.17), 0.5, 1.0, 0.2);
      }
      break;
    }
    case 'cry': {
      const s = cyc(c, 0.11, 1), sob = flutter(t, 13, Math.sin(t * 1.15 + c.seed)), hide = draw(c, s.n) > 0.35;
      p[P.lean] += 0.24 + sob * 0.05; p[P.headPitch] -= 0.36 - sob * 0.07; p[P.ry] -= H * 0.016 - sob * H * 0.006; p[P.headRoll] += Math.sin(t * 0.7) * 0.05;
      if (c.load) break;
      const o = lips(p, d), k = keys(s.q, 0, 0.6, 0.08, 1, 0.92, 1, 1, 0.6);
      if (hide) for (const r of both) to(p, r, k, H * 0.034, o.y + d.head * 0.17, o.z - H * 0.004, -0.2, 0.5, 0.03);
      else { to(p, c.seed % 2 === 0, k, H * (0.04 + Math.sin(t * 3) * 0.012), o.y + d.head * 0.22, o.z, -0.2, 0.7, 0.08); to(p, c.seed % 2 !== 0, k, -H * 0.05, chest - H * 0.19, -H * 0.12, 0.2, 1.1, 0.2); }
      break;
    }
    case 'embrace': {
      const q = c.partner, k = smooth(0, 0.6, c.since), pat = Math.max(0, Math.sin(t * 5)) * smooth(0, 0.6, Math.sin(t * 0.5 + c.seed)) * H * 0.014, sway = Math.sin(c.beat * 1.1) * 0.05;
      const far = clamp(q ? q.dist : H * 0.16, H * 0.11, H * 0.34), theirs = q?.shoulder ?? chest, taller = theirs < chest;
      // The taller one goes over the shoulders, the shorter one around the waist.
      const hi = clamp(taller ? theirs - H * 0.055 : Math.min(theirs * 0.80, chest - H * 0.02), H * 0.2, chest + H * 0.06), low = taller ? H * 0.02 : -H * 0.05;
      if (q && up && q.H < H * 0.72) { p[P.ry] -= Math.min(d.hip * 0.42, (chest - theirs) * 0.62); p[P.lean] += 0.26; foot(p, false, d.hipW * 1.5, d.ankle, -H * 0.05, 0, 0.5); foot(p, true, d.hipW * 1.4, d.ankle + d.foot * 0.3, H * 0.12, -0.55, 0.3); }
      const y0 = Math.min(hi, d.shoulderY + p[P.ry] + H * 0.03);
      to(p, true, k, -H * 0.015, y0 + pat, -far - H * 0.052, -0.3, 1.25, 0.75);
      to(p, false, k, -H * 0.005, y0 + low - H * 0.045, -far - H * 0.048, -0.3, 1.25, 0.75);
      p[P.lean] += 0.09 * k; p[P.side] += sway; p[P.headRoll] += 0.20 * k; p[P.headYaw] += -0.42 * k; p[P.headPitch] += (taller ? -0.16 : 0.12) * k;
      if (up) { p[P.footL + 2] -= H * 0.02; p[P.footR + 2] += H * 0.03; }
      break;
    }
    case 'dance': if (moving) break; dance(p, c, up, chest); break;
    case 'teach': {
      const s = cyc(c, 0.13, 1), pick = Math.floor(draw(c, s.n) * 3), k = keys(s.q, 0, 0, 0.12, 1, 0.8, 1, 0.95, 0), m = c.seed % 2 === 0;
      explain(p, { ...c, voice: Math.max(c.voice, 0.35) }, 0.8);
      const free = !(m ? c.right : c.left);
      if (pick === 0 && free) { to(p, m, k, H * 0.20, chest + H * (0.10 + Math.sin(t * 2) * 0.02), -H * 0.16, 0, 0.8, 0.3); p[P.twist] += (m ? -0.35 : 0.35) * k; p[P.headYaw] += (m ? -0.25 : 0.25) * k * Math.max(0, Math.sin(t * 1.3)); }
      else if (pick === 1 && free) { to(p, m, k, H * 0.17, chest + H * (0.01 + Math.sin(t * 5) * 0.012), -H * 0.15, 0, 0.2, 0.25); p[P.headPitch] += 0.05 * k; }
      if (up) p[P.lean] += 0.04 + Math.sin(t * 0.5) * 0.04;
      break;
    }
    case 'play': play(p, c, up, chest); break;
    case 'skip': if (up) play(p, c, up, chest); break;
    case 'toss': {
      const s = cyc(c, 0.52, 2), a = 0.8 + draw(c, s.n) * 0.5, dip = keys(s.q, 0, 0.15, 0.17, 1, 0.30, -0.9, 0.42, 0, 0.80, 0, 0.88, 0.55, 1, 0.15), high = Math.max(0, dip * -1);
      for (const r of both) hand(p, r, H * 0.05, chest - H * (0.13 + Math.max(0, dip) * 0.09 - high * 0.20), -H * (0.21 - high * 0.03), 0.1 - high * 0.4, -1.3, 0.25);
      p[P.lean] += 0.04 + Math.max(0, dip) * 0.14 - high * 0.08; p[P.headPitch] += keys(s.q, 0, -0.15, 0.2, -0.2, 0.42, 0.45, 0.62, 0.45, 0.85, -0.1, 1, -0.15);
      if (up) { p[P.ry] -= Math.max(0, dip) * H * 0.05 - high * H * 0.008; if (high > 0) for (const o of [P.footL, P.footR]) { p[o + 1] += high * d.foot * 0.3; p[o + 3] -= high * 0.45; } }
      const air = (s.q - 0.30) / 0.54;
      c.fly = air > 0 && air < 1 ? 4 * air * (1 - air) * H * 0.42 * a : 0;
      break;
    }
    case 'sit_play': {
      const s = cyc(c, 0.24, 3), pick = Math.floor(draw(c, s.n) * 4), y = waist, k = keys(s.q, 0, 0, 0.15, 1, 0.85, 1, 1, 0), z = -d.thigh * 0.95, w = Math.sin(t * 3.2 + c.seed);
      p[P.lean] += 0.18; p[P.headPitch] -= 0.18;
      for (const r of both) hand(p, r, H * 0.09, y + H * 0.03, z * 0.8, 0.5, 0.9);
      if (pick === 0) { for (const r of both) to(p, r, k, H * (0.05 + Math.abs(w) * 0.07), y + H * 0.17, z * 0.72, 0.1, 0.2, 0.3); p[P.headPitch] += 0.2 * k; p[P.lean] -= 0.1 * k; } // claps
      else if (pick === 1) { to(p, true, k, H * (0.05 + w * 0.12), y + H * (0.02 + Math.abs(Math.cos(t * 1.6 + c.seed)) * 0.05), z - H * 0.05, 0.4, 0.7); p[P.lean] += 0.12 * k; p[P.twist] -= w * 0.12 * k; }
      else if (pick === 2) { for (const r of both) to(p, r, k, H * 0.03, y + H * (0.10 + Math.max(0, w) * 0.05), z * 0.75, 0.5, 0.2); p[P.headRoll] += 0.14 * k * Math.sin(t * 0.9); }
      else { for (const r of both) to(p, r, k, H * 0.07, y + H * (0.03 + Math.max(0, r ? w : -w) * 0.12), z * 0.95, 0.2, 0.9); p[P.lean] += Math.abs(w) * 0.04; }
      break;
    }
    case 'kneel': p[P.headPitch] -= 0.18 + Math.sin(t * 0.4 + c.seed) * 0.05; p[P.lean] += 0.05; for (const r of both) hand(p, r, H * 0.012, waist + H * 0.075, -H * 0.13, 0.5, 0.8); break;
    case 'mourn': {
      const sob = flutter(t, 9, Math.sin(t * 0.5 + c.seed) - 0.5);
      p[P.headPitch] -= 0.44 - sob * 0.05; p[P.lean] += 0.10 + sob * 0.03; p[P.side] += Math.sin(t * 0.45) * 0.02; p[P.ry] -= H * 0.008;
      if (c.seed % 3 === 1) { hand(p, true, H * 0.028, chest - H * 0.125, -H * 0.112, -0.2, 0.9, 0.1); hand(p, false, H * 0.028, chest - H * 0.160, -H * 0.116, -0.2, 0.9, 0.1); }
      else for (const r of both) hand(p, r, H * 0.010, c.seed % 3 === 0 ? waist + H * 0.08 : chest - H * 0.29, -H * (c.seed % 3 === 0 ? 0.13 : 0.112), 0.5, 0.6);
      break;
    }
    case 'type': {
      const k = c.keys, kx = k ? k[0] : 0, ky = k ? k[1] : work, kz = k ? k[2] : -H * 0.24, s = cyc(c, 0.12, 1), think = keys(s.q, 0.7, 0, 0.76, 1, 0.93, 1, 1, 0) * (draw(c, s.n) > 0.4 ? 1 : 0);
      const tap = (o: number): number => Math.max(0, Math.sin(t * 11.3 + o) * Math.sin(t * 3.7 + o * 2.1)) * H * 0.011 * (1 - think);
      for (const r of both) { const m = r ? 1 : -1; hand(p, r, H * 0.052 + m * kx + Math.sin(t * (r ? 1.9 : 2.3) + (r ? 1 : 0)) * H * 0.013, ky + H * 0.038 + tap(r ? 2 : 0), kz + H * 0.034, 0.24, 1.35, 0.25); }
      p[P.lean] = 0.13 - think * 0.10; p[P.headPitch] = -0.10 - 0.10 * smooth(0.7, 1, Math.sin(t * 0.5 + c.seed)) + think * 0.12; p[P.headRoll] += think * 0.08;
      if (think > 0 && c.seed % 2) { const o = lips(p, d); to(p, true, think, H * 0.02, o.y - d.head * 0.26, o.z, -0.1, 0.4, 0.05); }
      break;
    }
    case 'read': {
      const s = cyc(c, 0.09, 1), turn = keys(s.q, 0.90, 0, 0.94, 1, 1, 0);
      hand(p, false, H * 0.075, chest - H * 0.165, -H * 0.185, 0.45, -0.9);
      hand(p, true, H * (0.075 - turn * 0.10), chest - H * (0.165 - turn * 0.02), -H * (0.185 + turn * 0.02), 0.45, -0.9);
      p[P.headPitch] = -0.42 + Math.sin(t * 0.4) * 0.03; p[P.headYaw] = lerp(0.08, -0.08, frac(t * 0.23 + c.seed * 0.1)); p[P.lean] += 0.06; p[P.headRoll] += Math.sin(t * 0.21 + c.seed) * 0.05;
      break;
    }
    case 'write': {
      const s = cyc(c, 0.22, 1), x = keys(s.q, 0, -0.5, 0.85, 0.5, 1, -0.5) * H * 0.10, dip = keys(s.q, 0.84, 0, 0.92, 1, 1, 0);
      hand(p, true, H * 0.06 + x, work + H * (0.035 + dip * 0.04) + Math.sin(t * 9) * H * 0.003, -H * 0.215 + Math.cos(t * 7) * H * 0.004, 0.35, 0.5, 0.2);
      hand(p, false, H * 0.09, work + H * 0.03, -H * 0.18, 0.2, 1.2, 0.2);
      p[P.lean] += 0.20; p[P.headPitch] = -0.38; p[P.headYaw] = -x / H * 1.2; p[P.headRoll] += 0.06;
      break;
    }
    case 'eat': {
      const s = cyc(c, 0.27, 1), k = keys(s.q, 0.05, 0, 0.30, 1, 0.42, 1, 0.62, 0), chew = keys(s.q, 0.4, 0, 0.5, 1, 0.9, 1, 1, 0);
      p[P.lean] += 0.05 + k * 0.07; p[P.headPitch] = -0.20 * (1 - k * 0.6) + Math.sin(t * 9) * 0.012 * chew;
      const o = lips(p, d), scoop = Math.sin(smooth(0.62, 1, s.q) * TAU) * H * 0.012, m = !c.left || c.right;
      hand(p, m, H * 0.08 + scoop, work + H * 0.035, -H * 0.205, 0.3, 0.4, 0.15);
      to(p, m, k, H * 0.018, o.y - H * 0.004, o.z - H * 0.004, -0.25, 0.9, 0.06);
      hand(p, !m, H * 0.075, work + H * 0.02, -H * 0.19, 0.3, c.table !== null ? 1.0 : -0.8);
      break;
    }
    case 'drink': {
      const s = cyc(c, 0.15, 1), k = keys(s.q, 0.08, 0, 0.28, 1, 0.62, 1, 0.82, 0), m = !c.left || c.right;
      p[P.lean] += 0.04 - k * 0.08; p[P.headPitch] = -0.10 + k * 0.32;
      const o = lips(p, d);
      hand(p, m, H * 0.07, work + H * 0.035, -H * 0.20, 0.3, 0.3, 0.1);
      to(p, m, k, H * 0.055, o.y - H * 0.008, o.z - H * 0.020, 0.05, 0.7, 0.08);
      hand(p, !m, H * 0.075, work + H * 0.02, -H * 0.18, 0.3, 0.9);
      c.tip = k * 0.7;
      break;
    }
    case 'plant': case 'harvest': case 'wash': low(p, c); break;
    case 'saw': {
      const q = Math.sin(t * 6.0 * (0.9 + hash(c.seed) * 0.2)), rest = keys(cyc(c, 0.08, 2).q, 0.86, 1, 0.9, 0.1, 0.97, 0.1, 1, 1);
      if (up) brace(p, c, 0.8, true);
      hand(p, true, H * 0.075, work + H * 0.085, -H * (0.215 + q * 0.085 * rest), 1.0, 0.1);
      hand(p, false, H * 0.12, work + H * 0.035, -H * 0.265, 0.4, 0.9);
      c.aim = -0.12 + q * 0.05;
      p[P.lean] = 0.32 + q * 0.05 * rest; p[P.twist] = 0.16 + q * 0.10 * rest; p[P.headPitch] = -0.22; p[P.rz] -= q * H * 0.008 * rest;
      break;
    }
    case 'chop': {
      if (c.tool && c.tool.len < H * 0.3) { // at the board, with a knife
        const q = frac(t * 2.6), cut = Math.max(0, Math.sin(q * TAU)), s = cyc(c, 0.2, 1);
        hand(p, true, H * (0.07 - s.q * 0.03), work + H * (0.055 + cut * 0.035), -H * 0.215, 0.1, 0.1, 0.1); hand(p, false, H * (0.03 + s.q * 0.05), work + H * 0.03, -H * 0.235, 0.2, 1.1, 0.1); c.aim = -0.25 + cut * 0.35;
        p[P.lean] += 0.18; p[P.headPitch] = -0.34;
        break;
      }
      const s = cyc(c, 0.46, 1), u = keys(s.q, 0, 0, 0.42, 1, 0.52, 1, 0.62, -0.15, 0.80, 0, 1, 0), lift = Math.max(0, u), hit = keys(s.q, 0.54, 0, 0.62, 1, 0.80, 0.8, 1, 0);
      const block = c.table ?? H * 0.24, L = (c.tool?.len ?? H * 0.42) - H * 0.05;
      if (up) { brace(p, c, 0.6); for (const o of [P.footL, P.footR]) p[o] *= 1.35; }
      p[P.lean] += 0.12 - lift * 0.30 + hit * 0.50; p[P.ry] += lift * H * 0.012 - hit * H * 0.07; p[P.headPitch] = -0.22 + lift * 0.16 + hit * 0.06; p[P.twist] += lift * 0.10;
      const y = lerp(block + L * 0.62, d.H * 1.0 + p[P.ry], lift), z = lerp(-H * 0.21, -H * 0.055, lift);
      shaft(p, c, -1, 0, y, z, lerp(-Math.asin(clamp((y - block) / L, -0.95, 0.95)), 2.05, smooth(0, 0.8, lift)), 0, lerp(H * 0.05, H * 0.16, lift), 'edge');
      break;
    }
    case 'hammer': {
      const s = cyc(c, 1.35, 1), pause = Math.floor(s.n / 5), stop = draw(c, pause) > 0.62 && s.n % 5 === 0 ? 0.25 : 1, u = keys(s.q, 0, 0, 0.46, 1, 0.58, 1, 0.70, 0, 0.78, 0.08, 0.88, 0, 1, 0) * stop;
      if (up) brace(p, c, 0.5, true);
      p[P.lean] = 0.24 - u * 0.07; p[P.twist] = -0.06 - u * 0.14; p[P.headPitch] = -0.28; p[P.ry] -= (1 - u) * H * 0.004;
      hand(p, true, H * (0.08 + u * 0.075), work + H * (0.045 + u * 0.22), -H * (0.215 - u * 0.09), lerp(0.2, 0.1, u), 0.1, 0.12);
      c.aim = lerp(-0.08, 1.75, u);
      hand(p, false, H * 0.06, work + H * 0.035, -H * 0.245, 0.4, 0.8);
      break;
    }
    case 'bind': case 'weave': {
      if (c.anim === 'weave') { weave(p, c, work); break; }
      const a = t * 4.1, tug = keys(cyc(c, 0.3, 1).q, 0.72, 0, 0.8, 1, 0.92, 1, 1, 0);
      hand(p, true, H * (0.045 + tug * 0.06) + Math.cos(a) * H * 0.030 * (1 - tug), work + H * 0.07 + Math.sin(a) * H * 0.030 * (1 - tug), -H * 0.21, 0.4, 0.5);
      hand(p, false, H * (0.045 + tug * 0.06) - Math.cos(a) * H * 0.018 * (1 - tug), work + H * 0.07 - Math.sin(a) * H * 0.020, -H * 0.21, 0.4, 0.5);
      p[P.lean] += 0.16; p[P.headPitch] = -0.34;
      break;
    }
    case 'reach': { const k = keys(c.since, 0, 0, 0.15, -0.12, 0.6, 1); to(p, true, k, H * 0.05, chest + H * 0.02, -H * 0.31, 0, 0.6, 0.1); p[P.lean] += 0.14 * k; p[P.twist] += 0.20 * k; if (up) { p[P.footL + 2] -= H * 0.06 * k; p[P.footR + 3] -= 0.3 * k; p[P.footR + 1] += d.foot * 0.15 * k; } break; }
    case 'push': case 'pull': {
      const s = c.anim === 'push' ? 1 : -1, q = Math.sin(t * 2.2);
      for (const r of both) hand(p, r, H * 0.085, chest - H * (s > 0 ? 0.135 : 0.12), -H * (s > 0 ? 0.405 + q * 0.012 : 0.235 + q * 0.02), s > 0 ? -0.9 : 0.4, s > 0 ? 0.3 : 0.6);
      p[P.lean] = s > 0 ? 0.46 + q * 0.03 : -0.26 + q * 0.04; p[P.ry] -= H * 0.035; p[P.rz] += s > 0 ? -H * 0.02 : H * 0.06; p[P.headPitch] = s > 0 ? 0.12 : 0;
      if (up) { foot(p, false, d.hipW * 1.3, d.ankle, -H * 0.12 * s, 0, 0.15); foot(p, true, d.hipW * 1.3, d.ankle + (s > 0 ? d.foot * 0.2 : 0), H * 0.17 * s, s > 0 ? -0.4 : 0.1, 0.25); }
      break;
    }
    case 'support': hand(p, false, d.shoulderW + H * 0.13, chest - H * 0.05, -H * 0.10, 0.1, 0.4, 0.4); hand(p, true, H * 0.06, chest - H * 0.16, -H * 0.19, 0.5, 0.5); p[P.side] += 0.10; p[P.ry] -= H * 0.012; p[P.headYaw] += 0.3; break;
    case 'point': { const k = keys(c.since, 0, 0, 0.16, -0.15, 0.55, 1), j = Math.sin(t * 2.4) * smooth(0.2, 0.9, Math.sin(t * 0.7)) * H * 0.012; to(p, true, k, H * 0.085, chest + H * 0.012 + j, -H * 0.31, 0, 0.9); p[P.twist] += 0.16 * k; p[P.headPitch] += 0.03; if (up) p[P.lean] += 0.05 * k; break; }
    case 'wave': { const k = keys(c.since, 0, 0, 0.45, 1), w = Math.sin(t * 8.2) * smooth(-0.8, 0, Math.sin(t * 1.3 + c.seed)); to(p, true, k, d.shoulderW + H * (0.075 + w * 0.045), chest + H * 0.195, -H * 0.06, -0.2, 0.6, 0.45); p[P.side] += 0.05 * k + w * 0.02; p[P.headRoll] += 0.06; if (up) p[P.ry] += H * 0.004 * k; break; }
    case 'nod': p[P.headPitch] += (Math.sin(t * 6.5) * 0.27 - 0.10) * smooth(-0.6, 0.1, Math.sin(t * 1.4)); p[P.lean] += 0.03; break;
    case 'shake_head': p[P.headYaw] += Math.sin(t * 6.4) * 0.60 * smooth(-0.7, 0, Math.sin(t * 1.3)); p[P.headPitch] -= 0.05; break;
    case 'shiver': shiver(p, c, 1); break;
    case 'sing': {
      const w = Math.sin(c.beat * 1.7), open = 0.5 + 0.5 * Math.sin(c.beat * 0.43 + c.seed);
      for (const r of both) if (!(r ? c.right : c.left)) hand(p, r, H * (0.09 + open * 0.075), chest - H * (0.15 - open * 0.075 - w * 0.012), -H * 0.17, 0.1, -1.0, 0.15);
      p[P.lean] += -0.05 + w * 0.03; p[P.headPitch] = 0.10 + open * 0.10; p[P.side] += w * 0.05; p[P.rx] += w * H * 0.010; p[P.headRoll] += w * 0.06;
      break;
    }
    case 'cast': {
      const u = smooth(0, 0.7, c.since);
      for (const r of both) hand(p, r, H * lerp(0.1, 0.15, u) + Math.sin(t * 1.8) * H * 0.008, chest + H * lerp(-0.2, 0.05, u), -H * lerp(0.12, 0.24, u), -0.5 * u, -1.1 * u, 0.3);
      p[P.headPitch] = 0.06; p[P.lean] = -0.05 * u;
      break;
    }
    case 'sweep': {
      const s = cyc(c, 0.55, 1), a = keys(s.q, 0, 1, 0.45, -1, 0.55, -1.05, 1, 1), lift = keys(s.q, 0.52, 0, 0.7, 1, 0.9, 0.6, 1, 0), m = c.seed % 2 ? 1 : -1, slow = Math.sin(t * 0.2 + c.seed) * 0.3;
      p[P.lean] += 0.20; p[P.twist] += -a * m * 0.26 + slow * 0.3; p[P.headPitch] = -0.26; p[P.rx] += a * m * H * 0.012;
      planted(p, c, m as 1 | -1, m * H * 0.055 - a * m * H * 0.02, chest - H * 0.10, -H * 0.16, H * 0.012 + lift * H * 0.035, a * m * 0.62 + slow, H * 0.24, 'blade');
      break;
    }
    case 'dig': {
      const s = cyc(c, 0.27, 1), q = s.q, m = (c.seed % 2 ? 1 : -1) as 1 | -1;
      // Set, tread, lever, lift, throw aside, return.
      const tread = keys(q, 0.05, 0, 0.14, 1, 0.26, 1, 0.34, 0), bite = keys(q, 0.10, 0, 0.24, 1, 0.42, 1, 0.54, 0), heave = keys(q, 0.40, 0, 0.58, 1, 0.68, 1, 0.84, 0), fling = keys(q, 0.54, 0, 0.66, 1, 0.74, 1, 0.92, 0);
      if (up) { brace(p, c, 0.6, m > 0); const o = m > 0 ? P.footL : P.footR; p[o + 1] += tread * H * 0.075; p[o + 2] -= tread * H * 0.05; }
      p[P.lean] += 0.24 + bite * 0.20 - heave * 0.08; p[P.pelvis] += 0.08; p[P.ry] -= bite * H * 0.035; p[P.twist] += fling * 0.55 * m; p[P.headPitch] = -0.26;
      const g = lerp(H * 0.02 - bite * H * 0.06, H * 0.30, heave);
      planted(p, c, m, m * H * 0.05, lerp(chest - H * (0.14 + bite * 0.05), chest - H * 0.20, heave), -H * lerp(0.17, 0.12, heave), g, -m * fling * 1.0, H * lerp(0.22, 0.28, heave), 'blade');
      break;
    }
    case 'hoe': {
      const s = cyc(c, 0.58, 1), k = keys(s.q, 0, 0, 0.36, 1, 0.46, 1, 0.58, 0, 1, 0), drag = keys(s.q, 0.58, 0, 0.92, 1, 1, 0.9), m = (c.seed % 2 ? 1 : -1) as 1 | -1, side = Math.sin(t * 0.33 + c.seed) * 0.28;
      if (up) brace(p, c, 0.75, m > 0);
      p[P.lean] += 0.34 - k * 0.22 + (1 - k) * drag * -0.05; p[P.pelvis] += 0.06; p[P.ry] -= (1 - k) * H * 0.02; p[P.headPitch] = -0.24; p[P.twist] += m * 0.12;
      planted(p, c, m, m * H * 0.05, lerp(chest - H * 0.16, chest - H * 0.07, k), -H * lerp(0.20 - drag * 0.09, 0.15, k), lerp(H * 0.005, H * 0.62, k), side, H * 0.26, 'hook');
      break;
    }
    case 'fish': {
      const s = cyc(c, 0.05, 1), throwIt = keys(s.q, 0, 0, 0.05, 1, 0.075, -0.35, 0.12, 0, 1, 0) * (draw(c, s.n) > 0.5 ? 1 : 0), nib = keys(s.q, 0.55, 0, 0.57, 1, 0.6, 0, 0.63, 0.8, 0.67, 0, 1, 0);
      p[P.lean] += -0.03 - throwIt * 0.12; p[P.headPitch] = -0.08; p[P.twist] += throwIt * -0.2;
      shaft(p, c, 1, H * 0.085, waist + H * (0.045 + Math.max(0, throwIt) * 0.18), -H * 0.09, 0.42 + Math.sin(t * 0.8) * 0.02 + nib * 0.10 + throwIt * 0.95, -0.12, H * 0.17, 'blade');
      break;
    }
    case 'row': {
      const s = cyc(c, 0.42, 1), pull = keys(s.q, 0, 0, 0.5, 1, 0.6, 1, 1, 0), raise = keys(s.q, 0.48, 0, 0.6, 1, 0.9, 1, 1, 0);
      p[P.lean] += lerp(0.42, -0.24, pull); p[P.headPitch] = lerp(0.12, 0.02, pull); p[P.rz] += pull * H * 0.03;
      const o = d.shoulderY + p[P.ry];
      for (const r of both) hand(p, r, H * 0.10, lerp(o - H * 0.16, o - H * 0.17, pull) - raise * H * 0.045, lerp(-H * 0.37, -H * 0.075, pull), 0.4, 1.2, 0.2);
      break;
    }
    case 'cook': {
      const s = cyc(c, 0.12, 1), taste = c.right && !c.tool ? 0 : draw(c, s.n) > 0.55 ? keys(s.q, 0.66, 0, 0.74, 1, 0.86, 1, 0.94, 0) : 0, salt = draw(c, s.n) < 0.4 ? keys(s.q, 0.5, 0, 0.58, 1, 0.8, 1, 0.9, 0) : 0, a = t * 2.7;
      p[P.lean] += 0.15 - taste * 0.12; p[P.headPitch] = -0.34 + taste * 0.26; p[P.twist] += Math.cos(a) * 0.04;
      hand(p, true, H * (0.05 + Math.cos(a) * 0.045), work + H * 0.13, -H * (0.215 + Math.sin(a) * 0.032), 0.7, 0.4, 0.3);
      if (taste > 0) { const o = lips(p, d); to(p, true, taste, H * 0.015, o.y - H * 0.005, o.z - H * 0.02, 0.1, 0.7, 0.08); }
      if (!c.left) { if (up) hand(p, false, d.shoulderW + H * 0.025, waist + d.torso * 0.2, -H * 0.02, -0.5, 0.9, 0.6); else hand(p, false, H * 0.08, work + H * 0.03, -H * 0.19, 0.4, 0.8); to(p, false, salt, H * 0.02, work + H * (0.20 + Math.sin(t * 13) * 0.008), -H * 0.21, 0.9, 0.9, 0.3); }
      break;
    }
    case 'knead': {
      const s = cyc(c, 0.85, 1), k = keys(s.q, 0, 0, 0.42, 1, 0.55, 1, 1, 0), fold = s.n % 4 === 3 ? 1 : 0, y = work + H * 0.045;
      if (up) brace(p, c, 0.5);
      p[P.lean] += 0.22 + k * 0.15; p[P.headPitch] = -0.32; p[P.ry] -= k * H * 0.012; p[P.twist] += (s.n % 2 ? 1 : -1) * 0.05 * k;
      for (const r of both) hand(p, r, H * (0.035 + fold * k * 0.07), y + (1 - k) * H * 0.022 + fold * k * H * 0.06, -H * (0.175 + k * 0.07 - fold * k * 0.05), 0.0 - k * 0.7, 1.2, 0.3);
      break;
    }
    case 'pour': {
      const s = cyc(c, 0.16, 1), k = keys(s.q, 0.08, 0, 0.3, 1, 0.72, 1, 0.9, 0), w = clamp((c.load?.w ?? H * 0.16) / 2, H * 0.03, H * 0.16);
      if (c.load || (!c.left && !c.right)) for (const r of both) hand(p, r, w + H * 0.012, work + H * (0.09 + k * 0.05), -H * (0.19 + k * 0.03), 0.4, -0.3, 0.2 + k * 0.2);
      else { hand(p, c.right, H * 0.06, work + H * (0.09 + k * 0.10), -H * 0.215, 0.4, 0.2, 0.3 + k * 0.25); hand(p, !c.right, H * 0.05, work + H * 0.03, -H * 0.22, 0.3, -0.6); }
      p[P.lean] += 0.10 + k * 0.10; p[P.headPitch] = -0.30; c.tip = k * 1.25;
      break;
    }
    case 'flute': {
      const w = Math.sin(c.beat * 1.7), o0 = Math.sin(t * 0.6 + c.seed) * 0.05;
      p[P.lean] += 0.03 + w * 0.035; p[P.side] += w * 0.035; p[P.headRoll] += -0.10 + o0; p[P.headPitch] = -0.05 + w * 0.05; p[P.headYaw] += 0.12;
      const o = lips(p, d), f = Math.max(0, Math.sin(t * 9)) * Math.sin(t * 2.3) * H * 0.004;
      hand(p, false, -H * 0.055, o.y + H * 0.026 + f, o.z - H * 0.018, 0.1, -0.6, 0.12);
      hand(p, true, H * 0.150, o.y + H * 0.016 - f, o.z - H * 0.004, 0.1, 0.6, 0.02);
      c.butt = -1; c.edge = 'blade';
      break;
    }
    case 'stretch': {
      const s = cyc(c, 0.13, 1), k = keys(s.q, 0.04, 0, 0.12, -0.08, 0.36, 1, 0.66, 1, 0.84, 0), pick = draw(c, s.n) > 0.4, m = draw(c, s.n, 1) > 0.5 ? 1 : -1, reach = keys(s.q, 0.36, 0, 0.5, 1, 0.62, 1, 0.7, 0);
      if (pick || !up) { for (const r of both) to(p, r, k, H * (0.06 + reach * 0.03), d.H * 1.10 + p[P.ry], H * 0.01, -0.5, 0.9, 0.7); p[P.lean] -= 0.16 * k; p[P.headPitch] += 0.22 * k; p[P.side] += m * reach * 0.20; if (up) { p[P.ry] += reach * H * 0.018; for (const f of [P.footL, P.footR]) { p[f + 1] += reach * d.foot * 0.22; p[f + 3] -= reach * 0.35; } } }
      else { for (const r of both) to(p, r, k, d.hipW * 1.1, waist + H * 0.03, H * 0.07, -0.8, 0.4, -0.3); p[P.lean] -= 0.32 * k; p[P.headPitch] += 0.28 * k; p[P.rz] -= H * 0.035 * k; p[P.twist] += m * reach * 0.2; }
      break;
    }
    case 'warm_hands': {
      const s = cyc(c, 0.11, 1), rub = keys(s.q, 0.55, 0, 0.62, 1, 0.85, 1, 0.94, 0), j = Math.sin(t * 13) * rub;
      const y = Math.min(chest - H * 0.13, H * 0.62);
      for (const r of both) { const m = r ? 1 : -1; hand(p, r, lerp(H * 0.075, H * 0.014, rub), y + rub * H * 0.02, -H * lerp(0.245, 0.185, rub) + m * j * H * 0.012, lerp(-1.0, 0.3, rub), lerp(0.6, 0.0, rub), 0.15); }
      p[P.lean] += 0.12; p[P.headPitch] -= 0.18;
      break;
    }
    case 'look_around': {
      const s = cyc(c, 0.16, 1), a0 = (draw(c, s.n - 1) - 0.5) * 2, a1 = (draw(c, s.n) - 0.5) * 2, a = lerp(a0, a1, smooth(0, 0.22, s.q)), shade = draw(c, Math.floor(s.n / 2), 2) > 0.5, m = a > 0 ? 1 : 0;
      p[P.headYaw] += a * 0.95; p[P.twist] += a * 0.30; p[P.headPitch] += 0.06 + (draw(c, s.n, 4) - 0.5) * 0.15; p[P.rx] -= a * H * 0.012;
      if (shade && !(m ? c.left : c.right) && !c.load) {
        // The shading hand goes round with the head.
        const g = a * 1.05, r = d.head * 0.52, e = d.head * 0.42, s1 = m ? -1 : 1;
        to(p, !m, keys(s.q, 0, 0.7, 0.2, 1, 0.8, 1, 1, 0.7), s1 * (-Math.sin(g) * r + s1 * Math.cos(g) * e), d.H - d.head * 0.46 - H * 0.045 + p[P.ry], -Math.cos(g) * r - s1 * Math.sin(g) * e, 0.1, 1.3, 0.5);
      }
      else if (up) stance(p, c, 0.8);
      break;
    }
    case 'hold_child': if (!c.child) { hand(p, false, -H * 0.075, chest - H * 0.20, -H * 0.15, 0.2, -1.2, 0.35); hand(p, true, H * 0.045, chest - H * 0.18, -H * 0.19, 0.4, -0.9, 0.3); p[P.headPitch] = -0.26; p[P.headRoll] = 0.12; p[P.side] += Math.sin(t * 1.3) * 0.045; p[P.lean] = -0.05; } break;
    case 'carry': case 'carry_walk': carry(p, c); break;
    case 'swing': case 'thrust': case 'shoot': case 'guard': case 'brandish': if (c.stage !== 'infant' && !c.load && !c.child) { fight(p, c, up, chest, waist); inSight(p, c, chest); } break;
    default: if (isForm(c.anim) && c.stage !== 'infant' && !c.load && !c.child) { form(p, c, up, chest); inSight(p, c, chest); } break;
  }
}
/** Out of one's own eyes a weapon or a shield held before the body would lie below the picture. It comes up as far as the arms allow. */
function inSight(p: Pose, c: Ctx, chest: number): void {
  if (!c.eyes || c.bow || !c.tool && !c.shield) return; const H = c.d.H;
  for (const o of [P.handL, P.handR]) { const low = clamp((chest - H * 0.03 - p[o + 1]!) / (H * 0.13), 0, 1), ward = c.shield === (o === P.handR ? 'right' : 'left'); p[o + 1]! += low * H * (ward ? 0.085 : 0.09); p[o + 2]! -= low * H * (ward ? 0.15 : 0.10); if (ward) p[o]! += low * H * (o === P.handR ? 0.13 : -0.13); }
}

/**
 * Arms: one hand, both hands on a shaft, a bow or bare fists, each with a shield if there is one.
 * A stroke is told by c.since, lands about 0.4 s after it began (an arrow leaves at 0.75 s) and ends in the same ready stance that guard keeps.
 */
function fight(p: Pose, c: Ctx, up: boolean, chest: number, waist: number): void {
  const { d, t } = c, H = d.H, tool = c.tool && c.tool.model !== 'shield' && c.tool.model !== 'bow' && (c.tool.model !== 'arrow' || !c.bow) ? c.tool : null;
  const main = tool ? tool.side !== 'left' : c.shield !== 'right', m = main ? 1 : -1, s = c.since * (c.stage === 'elder' ? 0.85 : c.stage === 'child' ? 1.08 : 1);
  const both_ = tool !== null && !c.bow && (tool.side === 'both' || (tool.len > H * 0.62 && c.shield === null && !(c.left && c.right)));
  // Which cut it is stays the same through one stroke and changes with the next.
  const cut = hash(c.seed * 1.3 + Math.floor((t - c.since) * 5 + 0.5)), sway = Math.sin(t * 2.1 + c.seed), drift = Math.sin(t * 0.83 + c.seed * 2);
  if (c.anim === 'guard' && !c.alert) { watch(p, c, up, tool, main, chest); return; }
  if (c.anim === 'brandish') { brandish(p, c, up, tool, main, both_, chest); return; }
  if (c.bow || c.anim === 'shoot') { if (c.bow) archer(p, c, up, chest, c.anim === 'shoot' ? c.since : -1); else hurl(p, c, up, tool, main, chest, s); return; }

  // Ready: side on, weight low, never quite still. A feint now and then.
  const guard = c.anim === 'guard', feint = guard ? keys(cyc(c, 0.23, 3).q, 0.80, 0, 0.86, 1, 0.92, -0.2, 1, 0) : 0, thrust = c.anim === 'thrust';
  const k = (...kv: number[]): number => (guard ? 0 : keys(s, ...kv)), wind = k(0, 0, 0.25, 1, 0.38, 0), hit = k(0.25, 0, 0.40, 1, 0.54, 1, 1.0, 0), past = k(0.38, 0, 0.56, 1, 0.68, 1, 1.15, 0);
  if (up) {
    const step = Math.sin(t * 1.6 + c.seed), low = 0.034 + hit * 0.026;
    foot(p, !main, d.hipW * 1.35, d.ankle, -H * (0.105 + hit * 0.075) + wind * H * 0.02, wind * 0.15, 0.10); foot(p, main, d.hipW * 1.6, d.ankle + d.foot * (0.10 + hit * 0.30), H * (0.115 + hit * 0.03), -0.18 - hit * 0.45, 0.55);
    p[P.ry] += -H * low + sway * H * 0.004; p[P.rz] += H * 0.02 * wind - H * 0.055 * hit - feint * H * 0.02; p[P.rx] += step * H * 0.008;
  }
  p[P.lean] += 0.10 - wind * 0.20 + hit * (thrust ? 0.26 : 0.20) + past * 0.06 + feint * 0.05; p[P.twist] += m * (-0.26 - wind * 0.34 + hit * 0.62 + past * (thrust ? 0 : 0.22) + feint * 0.08); p[P.headPitch] += 0.03 - hit * 0.05;

  // The other arm: behind the shield, or up for balance.
  if (c.shield) { const r = c.shield === 'right'; hand(p, r, H * (0.045 + drift * 0.006 + hit * 0.05), chest - H * (0.155 - sway * 0.006 - wind * 0.03 + hit * 0.03), -H * (0.20 - hit * 0.05), 0.1, 0.6, 0.15); c.ward = 1 - hit * 0.35; }
  else if (!both_ && tool) hand(p, !main, H * (0.10 + hit * 0.06), chest - H * (0.17 + sway * 0.008), -H * (0.15 - hit * 0.13), 0.2, 0.7, 0.25);

  if (!tool) {
    // Bare hands: fists before the chin, a blow or a shove.
    const o = lips(p, d);
    const v = c.eyes ? 1 : 0;
    for (const r of both) hand(p, r, H * ((r === main ? 0.070 : 0.088) + v * 0.045 + drift * 0.006), o.y - d.head * (r === main ? 0.26 : 0.10) + (v * 0.012 + sway * 0.008) * H, o.z - H * ((r === main ? 0.035 : 0.130) + v * (r === main ? 0.18 : 0.13)), -1.0, 1.5, 0.12);
    if (thrust) for (const r of both) { to(p, r, wind, H * 0.09, chest - H * 0.15, -H * 0.10, -0.5, 0.8, 0.2); to(p, r, hit, H * 0.065, chest - H * 0.095, -H * (r === main ? 0.47 : 0.45), -1.2, 0.8, 0.1); }
    else if (cut > 0.4) { to(p, main, wind, H * 0.10, chest - H * 0.12, H * 0.01, 0, 0.6, 0.3); to(p, main, hit, H * 0.005, chest - H * 0.055, -H * 0.485, 0, 1.4, 0.2); }
    else { to(p, main, wind, H * 0.20, chest - H * 0.09, H * 0.02, 0, 0.8, 0.6); to(p, main, hit, H * 0.02, chest - H * 0.03, -H * 0.37, 0, 1.4, 0.7); to(p, main, past, -H * 0.10, chest - H * 0.08, -H * 0.25, 0, 1.4, 0.7); }
    return;
  }
  // Every quantity goes ready, wound up, landed, followed through, ready.
  const way = (a: number, b: number, h: number, f: number): number => (guard ? a : keys(s, 0, a, 0.25, b, 0.40, h, 0.56, f, 0.68, f, 1.15, a));
  if (both_) {
    const butt = (main ? -1 : 1) as 1 | -1, long = tool.len > H * 0.62;
    if (long && (thrust || guard || tool.model === 'spear')) {
      // A long shaft: the main hand drives from the hip, the other one guides.
      const grip = H * 0.235, sweep = !thrust && !guard;
      const z = sweep ? way(0.01, 0.02, -0.10, -0.08) : way(0.01, 0.075, -0.225, -0.21), y = way(waist + H * 0.115, waist + H * (sweep ? 0.17 : 0.13), chest - H * (sweep ? 0.20 : 0.15), chest - H * (sweep ? 0.22 : 0.16)), bearing = sweep ? way(-0.10, 1.15, -0.35, -1.15) : way(-0.10, -0.06, -0.06, -0.06);
      shaft(p, c, main ? 1 : -1, m * H * (sweep ? 0.05 : 0.095), y + sway * H * 0.004, H * z - feint * H * 0.03, way(0.16, sweep ? 0.3 : 0.02, 0.02, 0) + drift * 0.03, m * bearing, grip, sweep ? 'edge' : 'blade');
      c.slide = way(0.24, 0.24, thrust ? 0.17 : 0.16, 0.18);
    } else {
      const y = way(waist + H * 0.10, d.H * 0.97 + p[P.ry], chest - H * 0.10, waist + H * 0.02), side = way(0.06, 0.15, 0.01, -0.07);
      shaft(p, c, butt, m * H * side, y + sway * H * 0.004, -H * way(0.17, 0.045, 0.315, 0.26), way(1.02, 2.15, 0.10, -0.62) + drift * 0.05, m * way(-0.12, -0.20, -0.05, -0.55), H * 0.085, 'edge');
    }
    return;
  }
  const v = c.eyes ? 1 : 0;
  if (thrust) {
    hand(p, main, H * way(0.105, 0.155, 0.030, 0.035), chest - H * way(0.17, 0.20, 0.115, 0.125), -H * way(0.175, -0.03, 0.465, 0.45), 0.1, 0.3, 0.2);
    c.aim = way(0.85, 0.06, 0.03, 0) + drift * 0.04; c.bear = -m * way(0.14, 0.06, 0.02, 0.02); c.slide = 0.10;
  } else if (cut > 0.42 || guard) {
    // From above, across the body.
    hand(p, main, H * way(0.105, 0.150, 0.035, lerp(-0.085, -0.030, v)), chest + H * way(-0.17, 0.115, -0.085, lerp(-0.285, -0.150, v)) + sway * H * 0.005, -H * (way(0.175, 0.005, 0.420, lerp(0.25, 0.36, v)) + feint * 0.05), 0.1, 0.2, 0.3);
    c.aim = way(0.98, 2.30, 0.18, lerp(-0.72, -0.02, v)) + drift * 0.07 - feint * 0.35; c.bear = m * way(-0.16, 0.35, -0.12, lerp(-1.05, -0.72, v)); c.roll = m * way(0, 0.2, 0.5, 0.9);
  } else {
    // Level, from the outside.
    hand(p, main, H * way(0.105, 0.225, 0.060, lerp(-0.13, -0.040, v)), chest - H * way(0.17, 0.06, 0.14, lerp(0.18, 0.135, v)), -H * way(0.175, 0.01, 0.420, lerp(0.26, 0.37, v)), 0.1, 0.5, 0.4);
    c.aim = way(0.98, 0.55, 0.06, 0.10); c.bear = m * way(-0.16, 1.75, 0.05, lerp(-1.45, -0.80, v)); c.roll = m * way(0, 1.3, 1.55, 1.6);
  }
}

/** A long watch: weapon at rest, eyes going round. */
function watch(p: Pose, c: Ctx, up: boolean, tool: Ctx['tool'], main: boolean, chest: number): void {
  const { d, t } = c, H = d.H, s = cyc(c, 0.11, 1), a = lerp((draw(c, s.n - 1) - 0.5) * 2, (draw(c, s.n) - 0.5) * 2, smooth(0, 0.25, s.q));
  p[P.headYaw] += a * 0.75; p[P.twist] += a * 0.14; p[P.headPitch] += 0.05; p[P.lean] -= 0.035;
  if (up) for (const r of both) p[(r ? P.footR : P.footL)] *= 1.18;
  const rest = (r: boolean): void => hand(p, r, d.shoulderW + H * 0.034, d.shoulderY - H * 0.250 + p[P.ry], -H * 0.05, 0.1, 0.2, 0.1);
  if (c.shield) { rest(c.shield === 'right'); c.ward = 0.25; }
  if (c.bow) { hand(p, c.bow === 'right', d.shoulderW + H * 0.04, d.shoulderY - H * 0.235 + p[P.ry], -H * 0.08, 0.1, 0.2, 0.1); return; }
  if (!tool) { if (!c.shield) for (const r of both) hand(p, r, H * 0.012, chest - H * (r ? 0.30 : 0.31), H * 0.09, -0.4, 0.6, -0.4); return; }
  if (tool.len > H * 0.62) hand(p, main, d.shoulderW + H * 0.055, chest - H * (0.135 + Math.sin(t * 0.4 + c.seed) * 0.004), -H * 0.115, 0.1, 0.3, 0.3);
  else if (up && !c.shield && tool.len > H * 0.40 && tool.len * 0.88 < chest - p[P.ry] - H * 0.12) {
    // Point on the ground, both hands on the hilt.
    const y = tool.len * 0.885 + H * 0.010;
    hand(p, main, 0, y + H * 0.045, -H * 0.165, 0.5, 0.5, 0.25); hand(p, !main, H * 0.004, y + H * 0.066, -H * 0.158, 0.5, 0.5, 0.25);
    c.aim = -Math.PI / 2 + 0.03; c.roll = Math.PI / 2;
  } else rest(main);
}

/** Holds up what there is, shakes it and shouts. Between two bouts it sinks a little. */
function brandish(p: Pose, c: Ctx, up: boolean, tool: Ctx['tool'], main: boolean, two: boolean, chest: number): void {
  const { d, t } = c, H = d.H, s = cyc(c, 0.24, 1), m = main ? 1 : -1, bout = keys(s.q, 0, 0.45, 0.12, 1, 0.70, 1, 0.86, 0.45, 1, 0.45), beat = Math.sin(t * 9.2 + c.seed) * smooth(0.6, 1, bout), arm = c.bow ? c.bow === 'right' : main;
  p[P.lean] += -0.10 * bout + 0.03; p[P.headPitch] += 0.12 * bout; p[P.twist] += m * (0.10 + beat * 0.04); p[P.side] -= m * 0.05 * bout;
  if (up) { const stamp = keys(s.q, 0.10, 0, 0.17, 1, 0.23, 0); foot(p, !main, d.hipW * 1.7, d.ankle + stamp * H * 0.07, -H * 0.075, -stamp * 0.3, 0.25); foot(p, main, d.hipW * 1.7, d.ankle, H * 0.075, 0, 0.45); p[P.ry] += -H * 0.020 + Math.abs(beat) * H * 0.006; }
  if (c.shield) { const r = c.shield === 'right'; hand(p, r, H * 0.10, chest - H * (0.15 - bout * 0.05), -H * 0.19, 0.1, 0.6, 0.3); c.ward = 0.8; }
  else if (!two) hand(p, !arm, H * 0.12, chest - H * (0.19 - bout * 0.03), -H * 0.13, 0.1, 0.6, 0.35);
  if (two && tool) { shaft(p, c, main ? 1 : -1, m * H * 0.16, lerp(chest - H * 0.10, d.H * 1.02 + p[P.ry], bout) + beat * H * 0.02, -H * lerp(0.17, 0.06, bout), 0.10 + beat * 0.08, -m * 1.45, H * 0.32, 'edge'); c.slide = 0.30; return; }
  hand(p, arm, H * lerp(0.15, 0.135, bout), chest + H * (lerp(-0.08, 0.205, bout) + beat * 0.026), -H * lerp(0.16, 0.075, bout), 0.1, 0.4, 0.45);
  c.aim = c.bow ? 0.1 : lerp(1.0, 1.42, bout) + beat * 0.22; c.bear = (arm ? 1 : -1) * 0.12; c.slide = 0.02;
}

/** Side on to the mark. q is the time since the shot began, below 0 for waiting with an arrow on a slack string. */
function archer(p: Pose, c: Ctx, up: boolean, chest: number, q: number): void {
  const { d, t } = c, H = d.H, bow = c.bow === 'right', m = bow ? -1 : 1, wait = q < 0, still = Math.sin(t * 2.3 + c.seed) * 0.003;
  const raise = wait ? 0.35 : keys(q, 0, 0.15, 0.30, 1, 1.05, 1, 1.7, 0.35), pull = wait ? 0.12 : keys(q, 0.14, 0, 0.56, 1, 0.75, 1), gone = !wait && q > 0.75, after = gone ? keys(q, 0.75, 0, 0.86, 1, 1.15, 1, 1.7, 0) : 0, y = lerp(chest - H * 0.20, chest + H * 0.022, raise);
  if (up) { foot(p, bow, d.hipW * 1.45, d.ankle, -H * 0.10, 0, 0.15); foot(p, !bow, d.hipW * 1.7, d.ankle, H * 0.095, 0, 0.85); p[P.ry] -= H * 0.014; }
  p[P.twist] -= m * (0.30 + raise * 0.38); p[P.lean] += 0.02 - raise * 0.05; p[P.headRoll] += m * 0.10 * raise * (1 - after); p[P.headPitch] -= 0.02;
  hand(p, bow, H * lerp(0.05, 0.012, raise), y + H * still, -H * lerp(0.235, 0.345, raise), 0.2, 0.2, 0.15);
  const rest = lerp(0.235, 0.345, raise) - bowHand(d), back = lerp(rest, 0.010, pull);
  hand(p, !bow, H * lerp(0.020, 0.030, pull), y + H * still, -H * back, 0.1, 0.8, lerp(0.35, 0.75, pull));
  // The fingers open and the hand goes on past the ear.
  if (after > 0) to(p, !bow, after, H * 0.115, y + H * 0.01, H * 0.055, 0.1, 0.8, 0.75);
  c.aim = lerp(-0.42, 0.045, raise); c.bear = -m * 0.02; c.nock = !gone;
}
/** From the grip back to a string at rest, in body heights. */
const bowHand = (d: Ctx['d']): number => 0.17 / d.H;

/** Overarm, with whatever was in the hand. */
function hurl(p: Pose, c: Ctx, up: boolean, tool: Ctx['tool'], main: boolean, chest: number, s: number): void {
  const { d } = c, H = d.H, m = main ? 1 : -1, wind = keys(s, 0, 0, 0.34, 1, 0.50, 0), hit = keys(s, 0.34, 0, 0.52, 1, 0.66, 1, 1.25, 0), way = (a: number, b: number, h: number, f: number): number => keys(s, 0, a, 0.34, b, 0.52, h, 0.72, f, 0.80, f, 1.3, a);
  if (up) { foot(p, !main, d.hipW * 1.3, d.ankle + wind * H * 0.03, -H * (0.10 + hit * 0.09), wind * 0.2, 0.1); foot(p, main, d.hipW * 1.5, d.ankle + d.foot * hit * 0.4, H * 0.12, -0.15 - hit * 0.5, 0.5); p[P.ry] -= H * (0.03 + hit * 0.03); p[P.rz] += H * (wind * 0.03 - hit * 0.06); }
  p[P.lean] += 0.06 - wind * 0.26 + hit * 0.34; p[P.twist] += m * (-0.20 - wind * 0.50 + hit * 0.72); p[P.headPitch] += 0.05;
  hand(p, !main, H * 0.09, chest - H * lerp(0.17, 0.02, wind), -H * lerp(0.13, 0.28, wind), 0, 0.5, 0.2);
  hand(p, main, H * way(0.11, 0.175, 0.075, -0.05), chest + H * way(-0.16, 0.10, 0.045, -0.23), -H * way(0.17, -0.085, 0.40, 0.27), 0.1, 0.3, 0.4);
  if (tool) { c.aim = way(0.6, 0.10, 0.0, -0.4); c.slide = -0.02; }
}

/** Follows somebody else's words: small nods, a tilt that changes, now and then a slow yes. */
function attend(p: Pose, c: Ctx): void {
  const { t } = c, s = cyc(c, 0.17, 5), nod = draw(c, s.n) > 0.35 ? keys(s.q, 0.3, 0, 0.34, 1, 0.9, 0) : 0;
  p[P.headPitch] += Math.sin(s.q * TAU * 6) * 0.11 * nod - 0.03; p[P.headRoll] += (draw(c, s.n, 1) - 0.5) * 0.26 * keys(s.q, 0, 0, 0.2, 1, 0.85, 1, 1, 0); p[P.lean] += 0.05 + Math.sin(t * 0.3 + c.seed) * 0.03;
}

function dance(p: Pose, c: Ctx, up: boolean, chest: number): void {
  const { d } = c, H = d.H, q = c.partner, b = c.beat * 1.75, n = Math.floor(b), u = frac(b);
  const pair = q !== null && q.dist < H * 0.75 && q.H > H * 0.6, bounce = Math.abs(Math.sin(b * Math.PI));
  if (pair) {
    // Two people share one step: their sideways is the same way in the world.
    const s = Math.sin(b * Math.PI / 2) * (q.first ? 1 : -1), y = Math.min(chest - H * 0.10, q.shoulder - H * 0.05);
    if (up) for (const r of both) { const m = r ? 1 : -1, lift = Math.max(0, -s * m) * bounce; foot(p, r, d.hipW * 1.3 + m * s * H * 0.055, d.ankle + lift * H * 0.045, Math.cos(b * Math.PI / 2) * m * H * 0.03, -lift * 0.4); }
    p[P.rx] += s * H * 0.045; p[P.ry] += (bounce - 1) * H * 0.018; p[P.side] += -s * 0.10; p[P.twist] += s * 0.10; p[P.headRoll] += s * 0.08;
    for (const r of both) hand(p, r, H * 0.15 + (r ? 1 : -1) * s * H * 0.03, y + s * (r ? -1 : 1) * H * 0.05, -q.dist * 0.5 + (r ? 1 : -1) * s * H * 0.02, 0.1, r === q.first ? -0.6 : 0.8, 0.25);
    return;
  }
  const bar = Math.floor(n / 4), pick = Math.floor(draw(c, bar) * 4), s = (n % 2 ? 1 : -1) * Math.sin(u * Math.PI);
  p[P.ry] += (bounce - 1) * H * 0.028 + (1 - bounce) * H * 0.004; p[P.rx] += s * H * 0.04; p[P.side] += -s * 0.13; p[P.headRoll] += s * 0.10; p[P.headPitch] += 0.06; p[P.twist] += s * 0.16;
  if (up) for (const r of both) { const m = r ? 1 : -1, lift = Math.max(0, -s * m); foot(p, r, d.hipW * 1.35 + H * 0.02, d.ankle + lift * H * (pick === 2 ? 0.13 : 0.06), -lift * H * (pick === 2 ? 0.10 : 0.02), -lift * 0.45, 0.25); }
  if (pick === 0) for (const r of both) hand(p, r, H * (0.17 + s * (r ? 0.05 : -0.05)), d.H * 0.98 + p[P.ry] + bounce * H * 0.03, -H * 0.05, -0.2, 0.5, 0.7);
  else if (pick === 1) { const k = Math.max(0, Math.cos(u * TAU)); for (const r of both) hand(p, r, H * (0.10 - k * 0.09), chest - H * 0.10, -H * 0.19, -0.1, 0.2, 0.4); }
  else if (pick === 2) { hand(p, true, d.shoulderW + H * 0.025, d.hip + p[P.ry] + d.torso * 0.2, -H * 0.02, -0.5, 0.9, 0.7); hand(p, false, d.shoulderW + H * 0.025, d.hip + p[P.ry] + d.torso * 0.2, -H * 0.02, -0.5, 0.9, 0.7); }
  else { const turn = smooth(0, 1, frac(b / 4)); if (up && draw(c, bar, 1) > 0.4) p[P.yaw] = turn * TAU; for (const r of both) hand(p, r, d.shoulderW + H * 0.20, chest - H * 0.03 + s * (r ? 1 : -1) * H * 0.05, -H * 0.05, -0.2, 0.9, 0.3); }
}

/** Games without a prop: hops, claps, crouch and pounce, aeroplane arms. */
function play(p: Pose, c: Ctx, up: boolean, chest: number): void {
  const { d, t } = c, H = d.H, s = cyc(c, 0.36, 1), pick = Math.floor(draw(c, s.n) * 5), q = s.q, jump = (a: number, b: number): number => { const v = (q - a) / (b - a); return v > 0 && v < 1 ? 4 * v * (1 - v) : 0; };
  const off = (y: number, tuck: number): void => { if (!up) return; p[P.ry] += y; for (const o of [P.footL, P.footR]) { p[o + 1] += Math.max(0, y) * tuck; if (y > 0.001) p[o + 3] = -0.4 * Math.min(1, y / (H * 0.05)); } };
  const e = keys(q, 0, 0, 0.14, 1, 0.86, 1, 1, 0);
  if (pick === 0) {
    const j = jump(0.22, 0.42) + jump(0.52, 0.72) * 0.8, squat = keys(q, 0, 0, 0.16, 1, 0.24, 0, 0.42, 0.8, 0.46, 0.8, 0.54, 0, 0.72, 0.7, 0.9, 0);
    off(j * H * 0.10 - squat * H * 0.07, 1.1); p[P.lean] += squat * 0.2;
    for (const r of both) to(p, r, e, d.shoulderW + H * (0.10 + j * 0.04), chest - H * 0.10 + j * H * 0.24 - squat * H * 0.08, -H * 0.05, -0.3, 0.8, 0.5);
    p[P.headPitch] += j * 0.15;
  } else if (pick === 1) {
    const k = Math.abs(Math.sin(t * 5.2)); off((k - 0.6) * H * 0.02, 0);
    for (const r of both) to(p, r, e, H * (0.012 + k * 0.10), chest - H * 0.09, -H * 0.18, -0.1, 0.2, 0.4);
    p[P.headRoll] += Math.sin(t * 2.6) * 0.12; p[P.side] += Math.sin(t * 2.6) * 0.06;
  } else if (pick === 2) {
    // Sneaks low, then springs up.
    const low = keys(q, 0, 0, 0.2, 1, 0.55, 1, 0.64, 0, 1, 0), hop = jump(0.60, 0.80);
    if (up) { p[P.ry] -= low * d.hip * 0.30; p[P.lean] += low * 0.45; p[P.headPitch] += low * 0.20; p[P.footL + 2] -= low * H * 0.05; p[P.footR + 2] += low * H * 0.06; }
    off(hop * H * 0.11, 1.0);
    for (const r of both) to(p, r, e, H * (0.09 + hop * 0.14), chest - H * (0.14 + low * 0.20 - hop * 0.36), -H * (0.19 - hop * 0.10), -0.5, 0.9, 0.4);
  } else if (pick === 3) {
    const w = Math.sin(t * 2.4);
    for (const r of both) to(p, r, e, d.shoulderW + H * 0.25, chest - H * 0.03 + (r ? w : -w) * H * 0.08, 0, -0.1, 1.2, 0.2);
    p[P.side] += -w * 0.22 * e; p[P.lean] += 0.12 * e; p[P.twist] += w * 0.3 * e; if (up) { p[P.rx] += w * H * 0.03; p[P.ry] -= Math.abs(w) * H * 0.02; }
  } else {
    const m = draw(c, s.n, 2) > 0.5, k = keys(q, 0.1, 0, 0.3, 1, 0.75, 1, 0.95, 0);
    to(p, m, k, H * 0.10, chest + H * (0.10 + Math.sin(t * 7) * 0.02), -H * 0.21, -0.2, 0.7, 0.3); to(p, !m, k, d.shoulderW + H * 0.05, chest - H * 0.18, H * 0.03, 0, 0.3, 0.4);
    off(Math.abs(Math.sin(t * 6)) * H * 0.028 * k, 0.8); p[P.headPitch] += 0.12 * k; p[P.twist] += (m ? 1 : -1) * 0.2 * k;
  }
}

function low(p: Pose, c: Ctx): void {
  const { d, t } = c, H = d.H, seated = c.posture === 'sit', y0 = seated ? (c.table ?? 0) : 0, s = cyc(c, c.anim === 'wash' ? 0.75 : 0.30, 1), far = -H * (seated ? 0.24 : 0.30);
  p[P.headPitch] = -0.10 + Math.sin(t * 0.35 + c.seed) * 0.05;
  if (c.anim === 'wash') {
    const k = Math.sin(s.q * TAU), wring = s.n % 7 > 4 ? 1 : 0, y = y0 + H * 0.07;
    if (wring) { const a = Math.sin(t * 4); hand(p, true, H * 0.05, y + H * 0.17, far + H * 0.02, 0.3, 0.6 + a * 0.5, 0.4); hand(p, false, H * 0.05, y + H * 0.17, far + H * 0.02, 0.3, 0.6 - a * 0.5, 0.4); p[P.lean] -= 0.1; }
    else { hand(p, true, H * 0.045, y + H * 0.005, far - k * H * 0.055, 0.0, 1.2, 0.2); hand(p, false, H * 0.06, y, far + k * H * 0.02, 0.0, 1.2, 0.2); p[P.lean] += k * 0.05; }
    p[P.twist] += k * 0.05;
    return;
  }
  const m = s.n % 2 === 0, side = (draw(c, s.n, 1) - 0.4) * H * 0.14;
  if (c.anim === 'plant') {
    // Opens the soil, sets something in, presses it down with both hands.
    const digs = keys(s.q, 0, 0, 0.35, 1, 0.42, 0), press = keys(s.q, 0.55, 0, 0.66, 1, 0.74, 0.4, 0.82, 1, 0.95, 0), scr = Math.sin(t * 9) * digs;
    hand(p, m, H * 0.05 + side * 0.3, H * (0.05 - press * 0.015) + Math.max(0, scr) * H * 0.02 + y0, far - scr * H * 0.02, 0.1, 0.6, 0.2);
    hand(p, !m, H * 0.05, y0 + lerp(H * 0.10, H * 0.035, press), far + H * 0.015, 0.1, 0.6, 0.2);
    p[P.lean] += press * 0.06;
  } else {
    // Takes hold, tugs, brings it to the side.
    const grab = keys(s.q, 0, 0, 0.22, 1, 0.42, 1, 0.52, 0.2, 1, 0), pull = keys(s.q, 0.40, 0, 0.55, 1, 0.75, 1, 1, 0);
    hand(p, m, H * 0.07 + side * grab + pull * H * 0.13, y0 + H * lerp(0.14, 0.05, grab) + pull * H * 0.13, far - grab * H * 0.02 + pull * H * 0.12, 0.2, 0.4, 0.25);
    hand(p, !m, H * 0.09, y0 + H * 0.06, far + H * 0.03, 0.1, 0.8, 0.2);
    p[P.lean] -= pull * 0.12; p[P.twist] += (m ? -1 : 1) * pull * 0.22;
  }
}

function weave(p: Pose, c: Ctx, work: number): void {
  const { d } = c, H = d.H, s = cyc(c, 0.42, 1), dir = s.n % 2 ? 1 : -1, pass = keys(s.q, 0, 0, 0.34, 1), beat = keys(s.q, 0.5, 0, 0.62, 1, 0.70, 0, 0.78, 0.8, 0.88, 0);
  const y = Math.max(work, d.shoulderY + p[P.ry] - H * 0.17), x = lerp(-dir, dir, pass) * H * 0.11;
  // The shuttle hand crosses over, the other one meets it, then both beat the weft down.
  hand(p, true, H * 0.05 + Math.max(0, x) + beat * H * 0.04, y + H * (0.03 - beat * 0.05), -H * (0.24 - beat * 0.05), 0.3, 0.9, 0.25);
  hand(p, false, H * 0.05 + Math.max(0, -x) + beat * H * 0.04, y + H * (0.03 - beat * 0.05), -H * (0.24 - beat * 0.05), 0.3, 0.9, 0.25);
  p[P.lean] += 0.12 - beat * 0.06; p[P.twist] += -x / H * 0.9; p[P.headPitch] = -0.18; p[P.headYaw] += -x / H * 1.6;
  if (c.posture === 'sit') { const o = dir > 0 ? P.footR : P.footL; p[o + 3] -= beat * 0.35; }
}
