import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { PersonView } from '../../../shared/scene.ts';
import { moveOf, type At, type Bearing, type Key, type MoveLook, type Semblance, type Way } from '../../../shared/semblance.ts';
import { fcopy, fmove, type Frame } from '../gfx/frame.ts';
import { clamp, hex, lerp, mix, shade, smooth, type P3, type RGB } from '../gfx/geo.ts';
import type { Suit } from './armour.ts';
import { ARM_DROP, buildBody, dimsOf, hairTone, skinTone, type Dims, type Dress } from './body.ts';
import { beastBody, boneBody, insectBody, plainFit, shadeBody, stoneBody } from './frames.ts';
import { Hide, paintOf, PLAIN } from './hide.ts';
import type { OtherRig } from './nonhuman.ts';
import { Maker, RAD, TAU, type Extra, type Live } from './pieces.ts';
import { P, POSE, type Pose } from './pose.ts';
import { wild } from './wildforms.ts';
import type { Face } from './solve.ts';

/** A body as an ability makes it, ready to be drawn. */
export interface Dressed { sem: Semblance; dims: Dims | null; other: OtherRig | null; rest: P3[]; data: VertexData; hide: Hide; gauze: { hide: Hide; data: VertexData } | null; extras: Extra[]; tall: number }

/** Several at once: what comes later goes over what was there before, and pieces add up. */
export function together(list: readonly Semblance[]): Semblance {
  if (list.length === 1) return list[0]!;
  const out: Semblance = { v: 1 };
  for (const s of list) {
    out.tones = { ...out.tones, ...s.tones }; if (s.form) { out.form = s.form; delete out.body; out.parts = []; } if (s.body) { out.body = { ...out.body, ...s.body, shape: { ...out.body?.shape, ...s.body.shape } }; if (s.body.as) delete out.form; }
    const makes = new Set((s.parts ?? []).filter((p) => !('at' in p || 'path' in p)).map((p) => p.make)); out.parts = [...(out.parts ?? []).filter((p) => !makes.has(p.make)), ...(s.parts ?? [])].slice(0, 60); out.joints = [...(out.joints ?? []), ...(s.joints ?? [])];
    out.moves = { ...out.moves, ...s.moves }; out.ways = { ...out.ways, ...s.ways }; out.aura = [...(out.aura ?? []), ...(s.aura ?? [])].slice(-6); out.sounds = [...(out.sounds ?? []), ...(s.sounds ?? [])].slice(-8); for (const k of ['bearing', 'end', 'change', 'keep'] as const) if (s[k] !== undefined) Object.assign(out, { [k]: s[k] });
  }
  return out;
}

const STYLES = ['short', 'chin', 'knot', 'loose', 'tail', 'braids', 'shaved', 'curls'];
function shaped(d: Dims, q: NonNullable<Semblance['body']>['shape']): Dims {
  if (!q) return d; const o = { ...d }, head = d.head * (q.head ?? 1); o.shoulderY = d.shoulderY - (head - d.head); o.head = head; o.eyeY = d.eyeY * (q.head ?? 1); o.eyeX = d.eyeX * (q.head ?? 1);
  if (q.legs) { o.hip = Math.min(o.shoulderY - d.torso * 0.72, d.ankle + (d.hip - d.ankle) * q.legs); o.thigh = (o.hip - o.ankle) * 0.515; o.shin = (o.hip - o.ankle) * 0.485; } o.torso = o.shoulderY - o.hip;
  o.upper = d.upper * (q.arms ?? 1); o.fore = d.fore * (q.arms ?? 1); o.shoulderW = d.shoulderW * (q.shoulders ?? 1); o.build = clamp(d.build + ((q.bulk ?? 1) - 1) * (q.bulk && q.bulk < 1 ? 1.9 : 1.4), -0.9, Math.max(d.build, 2.4)); return o;
}
const tintOf = (c: string): string => c;

/** Builds the body. It throws nothing that a caller could not answer with the plain body. */
export function dressUp(v: PersonView, sem: Semblance, suit: Suit, pale: number): Dressed {
  const q = sem.body, tall = q?.shape?.tall ?? 1, h0 = v.look, hexOf = (t: string | undefined): string | undefined => (t ? (t.startsWith('#') ? t : sem.tones?.[t]) : undefined);
  const look = { ...h0, garment: [tintOf(hexOf(q?.cloth?.main) ?? h0.garment[0]), tintOf(hexOf(q?.cloth?.trim) ?? h0.garment[1])] as [string, string] }; if (q?.cloth) delete look.cloth;
  const born = skinTone(h0), skin = q?.skin ? mix(born, hexOf(q.skin.tone) ? hex(hexOf(q.skin.tone)!) : born, q.skin.by ?? 1) : pale ? mix(born, mix(shade(born, 0.96), hex('#b9b29c'), 0.5 - 0.2 * h0.skin), pale) : born, hair = hexOf(q?.hair?.tone) ? hex(hexOf(q!.hair!.tone)!) : hairTone(h0, v.stage), tones = { skin, hair, cloth: hex(look.garment[0]), trim: hex(look.garment[1]) };
  if (sem.form) { const w = wild(v, sem, tones); return { sem, dims: null, other: w.rig, rest: w.rig.rest, data: w.rig.data, hide: w.hide, gauze: w.gauze && !w.gauze.empty ? { hide: w.gauze, data: w.gauze.data() } : null, extras: [], tall: 1 }; }
  const d = shaped(dimsOf(look, v.height * tall), q?.shape), m = new Maker(d, sem, tones, h0.seed), as = q?.as ?? 'person', has = (k: string): boolean => (sem.parts ?? []).some((p) => p.make === k), paint = paintOf(q?.pattern, m.tone, d.H);
  m.joints();
  // One outer garment is enough: what an office puts over the clothes would stand through a coat.
  if (['coat', 'gown', 'mane', 'shell', 'hood'].some(has)) delete look.over;
  if (as === 'person') {
    if (q?.hair?.style && q.hair.style !== 'none') { look.hairStyle = STYLES.indexOf(q.hair.style); }
    const e = q?.eyes, mask = has('skull');
    m.s.dress = { tone: skin, paint, eyes: e ? { tone: m.tone(e.tone, [0.6, 0.1, 0.1]), white: e.white ? m.tone(e.white, [1, 1, 1]) : null, glow: e.glow ?? 0, pupil: e.pupil ?? 'round' } : null, hair: q?.hair?.tone ? hair : null, linen: q?.cloth?.main ? mix(shade(tones.cloth, 1.25), tones.trim, 0.12) : null, head: [d.H - d.head, d.head], part: 'body' };
    const dress: Dress = { skin: m.s, tone: skin, head: !mask, hair: q?.hair?.style !== 'none' && !has('hair') && !has('hood'), part: (n) => { if (m.s.dress) m.s.dress.part = n; }, after: (f) => { m.fit = f; m.s.dress = null; m.s.paint = PLAIN; pieces(m); } };
    const built = buildBody(look, v.stage, d, pale, suit, dress);
    return finish(m, built.data, tall);
  }
  m.fit = plainFit(d); m.s.paint = as === 'none' ? PLAIN : paint;
  if (as === 'beast') beastBody(m, has('skull')); else if (as === 'bones') boneBody(m); else if (as === 'stone') stoneBody(m); else if (as === 'shade') shadeBody(m); else if (as === 'insect') insectBody(m);
  pieces(m, as === 'bones' ? ['skull'] : []);
  if (m.s.empty) m.s.ball([0, -9, 0], [0.01, 0.01, 0.01], [0, 0, 0], [[0, 1]], 3, 2);
  return finish(m, m.s.data(), tall);
}
function pieces(m: Maker, done: string[] = []): void { for (const p of m.sem.parts ?? []) if (!done.includes(p.make)) { try { m.piece(p); } catch { /* One bad piece does not take the rest with it. */ } } }
function finish(m: Maker, data: VertexData, tall: number): Dressed { return { sem: m.sem, dims: m.d, other: null, rest: [...m.rest, ...m.extras.map((x) => x.at)], data, hide: m.s, gauze: m.g.empty ? null : { hide: m.g, data: m.g.data() }, extras: m.extras, tall }; }

// ---------------------------------------------------------------- movement

/** Heights on the body that is 100 tall and on a real one, so that a hand at the throat is at the throat of anybody. */
const MARKS = [0, 4.8, 26.1, 48.7, 76, 82.4, 100], marks = (d: Dims): number[] => [0, d.ankle, d.ankle + d.shin, d.hip, d.shoulderY - d.H * ARM_DROP, d.H - d.head, d.H];
function height(d: Dims, up: number, m: number[]): number { if (up <= 0) return (up * d.H) / 100; if (up >= 100) return d.H + ((up - 100) * d.H) / 100; let i = 0; while (i < MARKS.length - 2 && MARKS[i + 1]! < up) i++; return lerp(m[i]!, m[i + 1]!, (up - MARKS[i]!) / (MARKS[i + 1]! - MARKS[i]!)); }

const CH = ['lean', 'twist', 'side', 'hips', 'lift', 'head', 'handL', 'handR', 'footL', 'footR', 'turn', 'mouth', 'eyes', 'wings', 'fists'] as const;
type Ch = (typeof CH)[number];
interface Mark { v: number[]; w: number }
/** What a movement asks for at one moment, and how firmly. Where no key says anything, the body keeps what it does. */
export function sample(m: MoveLook, u: number): { ch: Partial<Record<Ch, Mark>>; joints: Record<string, At> | null } {
  const k = m.keys; let i = 0; while (i < k.length && k[i]!.at <= u) i++;
  const wrap = m.loop && k.length > 1, a: Key = i > 0 ? k[i - 1]! : wrap ? { ...k[k.length - 1]!, at: k[k.length - 1]!.at - 1 } : { at: 0 }, b: Key = i < k.length ? k[i]! : wrap ? { ...k[0]!, at: k[0]!.at + 1 } : k[k.length - 1]!, span = b.at - a.at, x = span > 1e-4 ? clamp((u - a.at) / span, 0, 1) : 1, t = b.ease === 'snap' ? 1 - (1 - x) ** 3 : smooth(0, 1, x), ch: Partial<Record<Ch, Mark>> = {};
  for (const c of CH) { const p = a[c], q = b[c]; if (p === undefined && q === undefined) continue; const pv = p === undefined ? null : typeof p === 'number' ? [p] : (p as number[]), qv = q === undefined ? null : typeof q === 'number' ? [q] : (q as number[]); ch[c] = pv && qv ? { v: pv.map((n, j) => lerp(n, qv[j]!, t)), w: 1 } : pv ? { v: pv, w: 1 - t } : { v: qv!, w: t }; }
  let joints: Record<string, At> | null = null; for (const n of new Set([...Object.keys(a.joints ?? {}), ...Object.keys(b.joints ?? {})])) { const p = a.joints?.[n] ?? [0, 0, 0], q = b.joints?.[n] ?? [0, 0, 0]; (joints ??= {})[n] = [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; }
  return { ch, joints };
}

/** Somebody else's movement that this body is part of, or its own. */
export interface Doing { keys: MoveLook; u: number; w: number }
export interface Extra2 { mouth: Mark | null; eyes: Mark | null; wings: Mark | null; fists: Mark | null; joints: Record<string, At> | null; calm: number }

/** Bends a pose the way a movement asks. The feet stay where they are unless it names them. */
export function overlay(p: Pose, d: Dims, list: readonly Doing[], more: Extra2): void {
  const m = marks(d), one = d.H / 100, wide = d.shoulderW / 10.8, reach = (d.upper + d.fore) / 30.5;
  for (const { keys, u, w } of list) {
    if (w <= 0.001) continue; const { ch, joints } = sample(keys, u), k = (c: Ch): number => (ch[c]?.w ?? 0) * w;
    if (ch.lean) p[P.lean] += ch.lean.v[0]! * RAD * k('lean'); if (ch.twist) p[P.twist] += ch.twist.v[0]! * RAD * k('twist'); if (ch.side) p[P.side] += ch.side.v[0]! * RAD * k('side');
    if (ch.hips) { const t = k('hips'); p[P.rx] += ch.hips.v[0]! * one * t; p[P.ry] += ch.hips.v[1]! * one * t; p[P.rz] -= ch.hips.v[2]! * one * t; }
    if (ch.head) { const t = k('head'); p[P.headPitch] = lerp(p[P.headPitch], ch.head.v[0]! * RAD, t); p[P.headYaw] = lerp(p[P.headYaw], ch.head.v[1]! * RAD, t); p[P.headRoll] = lerp(p[P.headRoll], ch.head.v[2]! * RAD, t); more.calm = Math.max(more.calm, t); }
    for (const [c, o, s] of [['handL', P.handL, -1], ['handR', P.handR, 1]] as const) if (ch[c]) { const t = k(c), v = ch[c]!.v; p[o] = lerp(p[o], s * v[0]! * wide, t); p[o + 1] = lerp(p[o + 1], height(d, v[1]!, m), t); p[o + 2] = lerp(p[o + 2], -v[2]! * Math.min(1.15 * one, reach), t); p[o + 3] = lerp(p[o + 3], 0, t); p[o + 4] = lerp(p[o + 4], clamp((v[2]! - 8) / 22, 0, 1) * 0.35, t); p[o + 5] = lerp(p[o + 5], 0, t); }
    for (const [c, o, s] of [['footL', P.footL, -1], ['footR', P.footR, 1]] as const) if (ch[c]) { const t = k(c), v = ch[c]!.v; p[o] = lerp(p[o], s * v[0]! * one, t); p[o + 1] = lerp(p[o + 1], height(d, v[1]!, m), t); p[o + 2] = lerp(p[o + 2], -v[2]! * one, t); p[o + 3] = lerp(p[o + 3], v[2]! < -8 ? -0.5 : 0, t); }
    if (ch.lift) { const y = ch.lift.v[0]! * one * k('lift'); for (const o of [P.ry, P.handL + 1, P.handR + 1, P.footL + 1, P.footR + 1]) p[o] += y; }
    if (ch.turn) { const t = k('turn'); p[P.pitch] -= ch.turn.v[0]! * RAD * t; p[P.yaw] += ch.turn.v[1]! * RAD * t; p[P.roll] += ch.turn.v[2]! * RAD * t; }
    for (const c of ['mouth', 'eyes', 'wings', 'fists'] as const) if (ch[c]) { const was = more[c], t = k(c); more[c] = { v: [was ? lerp(was.v[0]!, ch[c]!.v[0]!, t) : ch[c]!.v[0]!], w: was ? Math.max(was.w, t) : t }; }
    if (joints) more.joints = { ...more.joints, ...joints };
  }
}

/** Keeps for one body what its semblance adds to every moment. */
export class Guise {
  readonly dressed: Dressed; pose: Pose = new Float64Array(POSE); more: Extra2 = { mouth: null, eyes: null, wings: null, fists: null, joints: null, calm: 0 };
  /** Own movement that goes on, and how far it is blended in. */ way: { name: string; w: number; u: number } | null = null; wings = 0.06; fly = 0;
  private live: Live = { t: 0, seed: 0, phase: 0, go: 0, speed: 0, down: false, wings: 0, fly: 0, mouth: 0, turn: 0, swing: 0, joints: null, dt: 0 };
  constructor(q: Dressed) { this.dressed = q; }
  get sem(): Semblance { return this.dressed.sem; }
  get step(): number { return this.sem.bearing?.step ?? 1; }

  /** list: movements asked for just now. free: 0 to 1, how free the arms are of work. */
  bend(from: Pose, d: Dims, o: { list: readonly Doing[]; way: Way; free: number; stands: number; phase: number; go: number; dt: number; t: number }): Pose {
    const p = this.pose, b: Bearing = this.sem.bearing ?? {}, one = d.H / 100, more = this.more, k = o.stands; p.set(from); more.mouth = more.eyes = more.wings = more.fists = null; more.joints = null; more.calm = 0;
    let own = o.list.length ? 1 - Math.min(1, Math.max(...o.list.map((x) => x.w))) : 1; own = own * 0.6 + 0.4;
    if (k > 0) {
      const crouch = (b.crouch ?? 0) * k, gait = Math.sin(o.phase * TAU);
      p[P.lean] += ((b.lean ?? 0) * RAD + crouch * 0.22) * k * own; p[P.ry] -= crouch * d.H * 0.13;
      if (b.head) { p[P.headPitch] += b.head[0] * RAD * k * own; p[P.headYaw] += b.head[1] * RAD * k * own; p[P.headRoll] += b.head[2] * RAD * k * own; }
      if (b.sway !== undefined) { p[P.side] += gait * 0.055 * (b.sway - 0.4) * o.go * k; p[P.rx] += gait * one * 0.9 * (b.sway - 0.4) * o.go * k; }
      if (b.stiff) { const s = b.stiff * k; p[P.twist] *= 1 - s; for (const [h, e] of [[P.handL, -1], [P.handR, 1]] as const) { const f = s * 0.75 * o.free * o.go; p[h] = lerp(p[h], e * (d.shoulderW + d.H * 0.034), f); p[h + 2] = lerp(p[h + 2], -d.H * 0.03, f); } }
      if (b.arms && b.arms !== 'hang' && o.free > 0) { const m = marks(d), w = d.shoulderW / 10.8, [x, y, z] = b.arms === 'forward' ? [13.5, 52, 15] : b.arms === 'spread' ? [19, 50, 6] : [2.5, 63, 14.5]; for (const [h, e, i] of [[P.handL, -1, 0], [P.handR, 1, 1]] as const) { const f = o.free * k * 0.85, br = Math.sin(o.t * 1.3 + i * 1.4) * 0.8; p[h] = lerp(p[h], e * x * w, f); p[h + 1] = lerp(p[h + 1], height(d, y + br + (b.arms === 'folded' ? i * 1.5 : 0), m), f); p[h + 2] = lerp(p[h + 2], -(z + gait * (i ? -4 : 4) * o.go + br) * one, f); p[h + 3] = lerp(p[h + 3], b.arms === 'spread' ? 0.25 : 0.1, f); p[h + 4] = lerp(p[h + 4], b.arms === 'forward' ? 0.3 : 0.1, f); } }
      if (b.float) { const y = (b.float + Math.sin(o.t * 1.1) * 0.9) * one * k; for (const q of [P.ry, P.handL + 1, P.handR + 1]) p[q] += y; for (const [f, e] of [[P.footL, -1], [P.footR, 1]] as const) { p[f] = lerp(p[f], e * d.hipW * 0.8, k * 0.8); p[f + 1] = lerp(p[f + 1], d.ankle, k * 0.8) + y; p[f + 2] = lerp(p[f + 2], one * (e > 0 ? 3 : 1), k * 0.8); p[f + 3] = lerp(p[f + 3], 0.75, k * 0.8); } }
    }
    const name = k > 0.5 || o.way === 'sleep' || o.way === 'sit' || o.way === 'dead' ? this.sem.ways?.[o.way] : undefined, m = name ? moveOf(this.sem, name) : undefined;
    if (m && (!this.way || this.way.name !== name)) this.way = { name: name!, w: 0, u: this.way?.u ?? 0 }; const list = [...o.list];
    if (this.way) { const w = this.way, q = moveOf(this.sem, w.name)!; w.w = clamp(w.w + (m && w.name === name ? o.dt : -o.dt) * 3, 0, 1); w.u += (o.dt * 1000) / q.ms * (o.way === 'run' ? 1.6 : 1); if (q.loop !== false) w.u %= 1; else w.u = Math.min(1, w.u); if (w.w <= 0) this.way = null; else list.unshift({ keys: q, u: w.u, w: smooth(0, 1, w.w) * (o.list.length ? 1 - o.list[0]!.w : 1) }); }
    overlay(p, d, list, more); return p;
  }
  /** Mouth and eyes, where a movement says something about them. */
  face(f: Face): void { const { mouth, eyes } = this.more; if (mouth && mouth.w > 0.02) { f.open = lerp(f.open, mouth.v[0]! * 0.95, mouth.w); if (mouth.v[0]! > 0.3) f.wide = lerp(f.wide, 1.25, mouth.w); } if (eyes && eyes.w > 0.02) f.lidL = f.lidR = lerp(f.lidL, Math.max(0.05, eyes.v[0]! * 1.04), eyes.w); }
  /** Places the joints that only this body has. */
  extend(rest: readonly P3[], frames: Frame[], base: number, o: { t: number; seed: number; phase: number; go: number; speed: number; down: boolean; mouth: number; turn: number; swing: number; dt: number; fly: number }): void {
    const l = this.live, w = this.more.wings, open = Math.max(o.fly, w ? w.v[0]! * w.w : 0); this.wings += (Math.max(0.05, open) - this.wings) * Math.min(1, o.dt * 5); this.fly += (o.fly - this.fly) * Math.min(1, o.dt * 4); Object.assign(l, o); l.wings = this.wings; l.fly = Math.max(this.fly, w && w.v[0]! > 0.9 ? w.w * 0.8 : 0); l.joints = this.more.joints; l.mouth = o.mouth;
    this.dressed.extras.forEach((x, i) => { const f = frames[base + i]!, a = rest[x.up]!; fcopy(f, frames[x.up]!); fmove(f, x.at[0] - a[0], x.at[1] - a[1], x.at[2] - a[2]); x.move?.(l, f); });
  }
}
export type { RGB };
