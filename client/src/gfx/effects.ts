import type { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { EffectView, FireView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { Batch, type Slot } from './batch.ts';
import { frame, frotX, frotY, frotZ, fset, type Frame } from './frame.ts';
import { clamp, Geo, hex, mix, rng, type RGB } from './geo.ts';
import { env, type Materials } from './materials.ts';

/** Anything that gives light, kept up to date by whoever draws it. */
export interface Glow { x: number; y: number; z: number; power: number; color: RGB; flicker: number }

interface Bit {
  slot: Slot; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; grow: number; gravity: number; drag: number; spin: number; floor: number;
}
interface Ring { slot: Slot; x: number; y: number; z: number; tx: number; ty: number; tz: number; radius: number; age: number; life: number; delay: number; color: RGB; mode: 'out' | 'in' | 'fly' }

const FAMILY: Record<'air' | 'heat' | 'bond' | 'echo', RGB> = { air: hex('#bfe6e4'), heat: hex('#ff9a4a'), bond: hex('#e8c25a'), echo: hex('#b9a5ea') };
const COLD = hex('#8fc8ff'), LEAF = [hex('#9caf5a'), hex('#c9a453'), hex('#b5743b'), hex('#d8cfae')];
/** cold and slip are sent along where they apply: warmth drawn away, and something that went wrong. */
type Gift = Extract<EffectView, { kind: 'gift' }> & { cold?: boolean; slip?: boolean };
interface Cast { family: 'air' | 'heat' | 'cold' | 'bond' | 'echo'; hand: Vec3; to: Vec3; wide: number; k: number; rank: number; life: number; age: number; due: number; c: RGB; form?: Gift['form']; strokes?: Slot[] }
const RANK = { bronze: 0, silver: 1, gold: 2, legendary: 3 } as const;
const TIER = { bronze: 1, silver: 1.25, gold: 1.55, legendary: 2 } as const;

/** A flat round shape whose strength falls off along its rings of [radius, strength]. */
function disc(g: Geo, n: number, rings: [number, number][], wobble: number): void {
  const r = rng(9), w = Array.from({ length: n }, () => 1 - wobble + r() * wobble * 2);
  const p = (i: number, k: number): [number, number, number] => { const a = (i / n) * Math.PI * 2, q = rings[k][0] * w[i % n]; return [Math.cos(a) * q, Math.sin(a) * q, 0]; };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
    const at = g.col.length / 4, inner = rings[k][1], outer = rings[k + 1][1];
    if (k === 0) g.tri(p(0, 0), p(i, 1), p(i + 1, 1), [1, 1, 1]); else g.poly([p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)], [1, 1, 1]);
    const v = k === 0 ? [inner, outer, outer] : [inner, outer, outer, inner];
    v.forEach((e, j) => { g.col[(at + j) * 4 + 3] = e; });
  }
}

export class Effects {
  glows = new Map<Id, Glow>();
  /** Set by the page: whether a light stands within thick walls. */
  walled?: (x: number, z: number) => boolean;
  private behind = new WeakMap<Glow, boolean>();
  private lights: { id: Id | null; level: number }[] = [];
  private flames: Batch;
  private fireSlots = new Map<Id, { slots: Slot[]; pos: Vec3; power: number; seed: number; puff: number; smokeAt: Vec3 | null; scale: number }>();
  private halos = new Map<Id, Slot>();
  private halo: Batch;
  private scene: Scene;
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private casts: Cast[] = [];
  private chip: Batch;
  private spark: Batch;
  private puff: Batch;
  private drop: Batch;
  private ring: Batch;
  private f: Frame = frame();
  private r = rng(77);
  private reduced: () => boolean;

  constructor(scene: Scene, mats: Materials, lights: number, reduced: () => boolean) {
    env.lamps = this.glows;
    this.reduced = reduced;
    this.scene = scene;
    for (let i = 0; i < Math.min(4, lights); i++) this.lights.push({ id: null, level: 0 });
    const flame = new Geo();
    flame.ex = 0;
    flame.lathe([[0.02, 0], [0.13, 0.10], [0.12, 0.26], [0.06, 0.5], [0, 0.78]], 6, [hex('#ffdf86'), hex('#ffc04d'), hex('#ff8c2f'), hex('#ee5a1f')]);
    this.flames = new Batch('flames', flame, scene, mats.fire, false);
    const chip = new Geo();
    chip.ex = 0;
    chip.box(0, 0, 0, 1, 0.3, 0.6, [1, 1, 1]);
    this.chip = new Batch('chips', chip, scene, mats.solid, false);
    const sp = new Geo();
    sp.ex = 0;
    sp.box(0, 0, 0, 1, 1, 1, [1, 1, 1]);
    this.spark = new Batch('sparks', sp, scene, mats.fire, false);
    const drop = new Geo();
    drop.ex = 0;
    drop.cylinder(0, 0, 0, 0.5, 0, 0.8, 4, [1, 1, 1]);
    drop.cylinder(0, -0.5, 0, 0, 0.5, 0.5, 4, [1, 1, 1], null);
    this.drop = new Batch('droplets', drop, scene, mats.solid, false);
    const puff = new Geo();
    puff.ex = 0;
    disc(puff, 11, [[0, 1], [0.45, 0.86], [0.8, 0.42], [1.08, 0]], 0.13);
    this.puff = new Batch('puffs', puff, scene, mats.smoke, false);
    this.puff.mesh.alphaIndex = 20;
    const halo = new Geo();
    disc(halo, 18, [[0, 1], [0.14, 0.80], [0.42, 0.48], [1, 0]], 0);
    this.halo = new Batch('halos', halo, scene, mats.halo, false);
    this.halo.mesh.applyFog = false;
    this.halo.mesh.alphaIndex = 25;
    const ring = new Geo();
    ring.ex = 0;
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, r0 = 0.93;
      ring.quad([Math.cos(a) * r0, 0, -Math.sin(a) * r0], [Math.cos(a), 0, -Math.sin(a)], [Math.cos(b), 0, -Math.sin(b)], [Math.cos(b) * r0, 0, -Math.sin(b) * r0], [1, 1, 1]);
    }
    this.ring = new Batch('rings', ring, scene, mats.ghost, false);
    this.ring.mesh.alphaIndex = 30;
  }

  clear(): void {
    this.glows.clear();
    for (const id of [...this.fireSlots.keys()]) this.fire(id, null, 0);
    for (const b of this.bits) b.slot.batch.remove(b.slot);
    for (const r of this.rings) r.slot.batch.remove(r.slot);
    for (const s of this.halos.values()) this.halo.remove(s);
    this.halos.clear();
    this.bits = [];
    this.rings = [];
    for (const q of this.casts) this.wipe(q);
    this.casts = [];
    for (const l of this.lights) { l.id = null; l.level = 0; }
    env.lampAt.fill(0);
  }

  /** Sets, moves or removes a visible fire. smokeAt is where its smoke leaves, for example a chimney. */
  fire(id: Id, pos: Vec3 | null, power: number, smokeAt: Vec3 | null = null, scale = 1): void {
    const old = this.fireSlots.get(id);
    if (!pos || power <= 0.01) {
      // A lamp has a glow without ever being a fire, so only a fire takes its own away.
      if (!old) return;
      for (const s of old.slots) this.flames.remove(s);
      this.fireSlots.delete(id);
      this.glows.delete(id);
      return;
    }
    const n = clamp(Math.round(3 + power * 5), 3, 9);
    const f = old ?? { slots: [], pos, power, seed: (this.r() * 1000) | 0, puff: 0, smokeAt, scale };
    while (f.slots.length < n) f.slots.push(this.flames.add());
    while (f.slots.length > n) { const s = f.slots.pop(); if (s) this.flames.remove(s); }
    f.pos = pos;
    f.power = power;
    f.smokeAt = smokeAt;
    f.scale = scale;
    this.fireSlots.set(id, f);
    this.glows.set(id, { x: pos[0], y: pos[1] + 0.45, z: pos[2], power: 0.8 + power * 0.9, color: [1, 0.62, 0.28], flicker: 1 });
  }
  fires(list: Iterable<FireView>, chimney: (p: Vec3) => Vec3 | null): void {
    const seen = new Set<Id>();
    for (const f of list) { const id = `fire:${f.id}`; seen.add(id); this.fire(id, f.pos, f.intensity, chimney(f.pos)); }
    for (const id of [...this.fireSlots.keys()]) if (id.startsWith('fire:') && !seen.has(id)) this.fire(id, null, 0);
  }

  private bit(batch: Batch, p: Vec3, v: Vec3, life: number, size: number, c: RGB, o: Partial<Bit> = {}): void {
    if (this.bits.length > 420) return;
    const slot = batch.add();
    batch.tint(slot, c);
    this.bits.push({ slot, x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], age: 0, life, size, grow: 0, gravity: 9, drag: 0.4, spin: this.r() * 9 - 4, floor: p[1] - 40, ...o });
  }

  /** Where the hands of somebody in sight are, set by main.ts. */
  hand: (id: string) => readonly [number, number, number] | undefined = () => undefined;
  play(e: EffectView): void {
    const r = this.r;
    const n = this.reduced() ? 0.4 : 1;
    if (e.kind === 'splash') {
      for (let i = 0; i < 16 * n; i++) {
        const a = r() * Math.PI * 2, s = 0.6 + r() * 1.5;
        this.bit(this.drop, e.pos, [Math.cos(a) * s, 1.8 + r() * 2.6, Math.sin(a) * s], 0.9, 0.035 + r() * 0.05, [0.80, 0.92, 0.92]);
      }
      this.wave([e.pos[0], e.pos[1] + 0.03, e.pos[2]], 1.6, 1.3, [0.9, 0.97, 0.96], 0);
    } else if (e.kind === 'dust') {
      for (let i = 0; i < 9 * n; i++) {
        const a = r() * Math.PI * 2;
        this.bit(this.puff, e.pos, [Math.cos(a) * 0.7, 0.3 + r() * 0.5, Math.sin(a) * 0.7], 1.5 + r(), 0.10, [0.80, 0.70, 0.56], { grow: 0.35, gravity: -0.05, drag: 1.6, spin: 0.4 });
      }
    } else if (e.kind === 'sawdust') {
      for (let i = 0; i < 18 * n; i++) {
        this.bit(this.chip, e.pos, [(r() - 0.5) * 1.6, 0.6 + r() * 1.4, (r() - 0.5) * 1.6], 1.4, 0.016 + r() * 0.02, mix(hex('#e8c88e'), hex('#c99a5c'), r()), { floor: e.pos[1] - 0.9 });
      }
    } else if (e.kind === 'sparks') {
      for (let i = 0; i < 16 * n; i++) {
        this.bit(this.spark, e.pos, [(r() - 0.5) * 3, 1 + r() * 2.4, (r() - 0.5) * 3], 0.5 + r() * 0.5, 0.018, mix(hex('#ffdf8a'), hex('#ff8a33'), r()));
      }
    } else if (e.kind === 'pieces') {
      // A few of them are seen, however many there are: they go over from the one hand to the other in a low arc.
      const a = this.hand(e.from) ?? [e.pos[0], e.pos[1] + 1, e.pos[2]], b = this.hand(e.to) ?? [e.pos[0] + 0.6, e.pos[1] + 1, e.pos[2]], c: [number, number, number] = [((e.tint >> 16) & 255) / 255, ((e.tint >> 8) & 255) / 255, (e.tint & 255) / 255], life = 0.55;
      for (let i = 0; i < Math.min(9, Math.max(1, Math.round(e.n))); i++) { const o = (): number => (r() - 0.5) * 0.09, from: [number, number, number] = [a[0] + o(), a[1] + o(), a[2] + o()]; this.bit(this.chip, from, [(b[0] - a[0]) / life + o(), (b[1] - a[1]) / life + 0.5 * 5 * life + o(), (b[2] - a[2]) / life + o()], life + r() * 0.12, 0.03 + r() * 0.012, c, { gravity: 5, drag: 0, spin: r() * 6 - 3 }); }
    } else if (e.kind === 'gift') this.gift(e);
  }

  /** A gift at work: something leaves the hand, goes to where it is meant, and stays there for a while. Each kind moves in its own way, and the strong ones can be seen from far off. */
  private gift(e: Gift): void {
    const r = this.r, cold = !!e.cold, c = cold ? COLD : FAMILY[e.family], k = TIER[e.tier], rank = RANK[e.tier], hand: Vec3 = [e.pos[0], e.pos[1] + 1.15, e.pos[2]], to: Vec3 = e.target ? [e.target[0], e.target[1] + (e.family === 'air' ? 0 : 0.25), e.target[2]] : [...hand];
    const life = clamp(e.durationMs / 1000, 1.6, [3, 5, 9, 16][rank]!), wide = Math.max(0.5, Math.min(e.radius, 14));
    if (this.casts.length > 11) this.wipe(this.casts.shift()!);
    this.casts.push({ family: cold ? 'cold' : e.family, hand, to, wide, k, rank, life, age: 0, due: 0, c, ...(e.form ? { form: e.form } : {}) });
    const ground: Vec3 = [to[0], (e.target ?? e.pos)[1] + 0.06, to[2]];
    // Warmth, wind and sound go out from there. Cold and a tie draw together.
    for (let i = 0; i < 2 + rank; i++) this.wave(ground, wide, Math.min(2.6, 1.5 + rank * 0.4), c, i * (e.family === 'echo' ? 0.42 : 0.3), cold || e.family === 'bond' ? 'in' : 'out');
    if (e.slip) for (let i = 0; i < 14 * k; i++) this.bit(this.spark, hand, [(r() - 0.5) * 5, r() * 3, (r() - 0.5) * 5], 0.5 + r() * 0.6, 0.02 * k, mix(c, [1, 1, 1], 0.4), { gravity: 3 });
    const hold = (id: string, x: number, y: number, z: number, power: number, flicker: number): void => { this.glows.set(id, { x, y, z, power, color: c, flicker }); window.setTimeout(() => this.glows.delete(id), life * 1000); };
    hold(`gift:${e.id}`, hand[0], hand[1], hand[2], 0.55 * k, 0.3); if (Math.hypot(to[0] - hand[0], to[2] - hand[2]) > 0.6) hold(`gift:${e.id}:to`, to[0], to[1] + 0.3, to[2], 0.75 * k, e.family === 'heat' && !cold ? 1 : 0.2);
    // Gold stands over the roofs, and what is vast is seen from across the water.
    for (let i = 1; i < [1, 1, 3, 6][rank]!; i++) hold(`gift:${e.id}:${i}`, to[0], to[1] + i * 2.6, to[2], k * (1.1 - i * 0.12), 0.4);
  }
  private casting(dt: number): void {
    const r = this.r, calm = this.reduced() ? 0.4 : 1;
    for (let i = this.casts.length - 1; i >= 0; i--) {
      const q = this.casts[i]!; q.age += dt; if (q.age >= q.life) { this.wipe(q); this.casts.splice(i, 1); continue; }
      const fade = Math.min(1, (q.life - q.age) / 1.2); if (q.form) this.outline(q, fade); q.due += dt * (q.family === 'air' || q.family === 'bond' ? 60 : 40) * q.k * calm * fade; const [hx, hy, hz] = q.hand, [tx, ty, tz] = q.to, dx = tx - hx, dy = ty - hy, dz = tz - hz, far = Math.hypot(dx, dz), ux = far > 0.1 ? dx / far : 0, uz = far > 0.1 ? dz / far : 0;
      while (q.due >= 1) {
        q.due--; const a = r() * Math.PI * 2, d = Math.sqrt(r()) * q.wide * 0.8, ca = Math.cos(a), sa = Math.sin(a), pale = mix(q.c, [1, 1, 1], r() * 0.5);
        if (q.form && r() < 0.6) continue;
        if (q.family === 'air') {
          // Pale streaks run from the hand to where the wind is sent, and leaves and chaff go round with them.
          const run = 3.5 + 2.5 * q.k, side = (r() - 0.5) * (0.5 + q.wide * 0.5), up = r() * (0.6 + q.rank * 0.5), still = far <= 0.1;
          if (r() < 0.6) this.bit(this.puff, still ? [hx + ca * d, hy - 0.5 + up, hz + sa * d] : [hx - uz * side + dx * r() * 0.4, hy - 0.5 + up, hz + ux * side + dz * r() * 0.4], still ? [-sa * run * 0.6, 0.3, ca * run * 0.6] : [ux * run, 0.15 + (r() - 0.5) * 0.5, uz * run], 0.8 + r() * 0.5, 0.07 + 0.02 * q.k, mix(pale, [1, 1, 1], 0.5), { grow: 0.3, gravity: 0, drag: 0.4, spin: 2 });
          else this.bit(this.chip, [tx + ca * d * 0.8, ty - 0.6 + r() * 0.5, tz + sa * d * 0.8], [-sa * run * 0.7 + ux * run * 0.5, 0.8 + r() * 1.6 + q.rank * 0.4, ca * run * 0.7 + uz * run * 0.5], 1.1 + r() * 0.9, 0.035 + r() * 0.035, LEAF[Math.floor(r() * LEAF.length)]!, { gravity: 0.9, drag: 0.5 });
        } else if (q.family === 'heat') {
          if (r() < 0.35 && far > 0.4) { const s = r(); this.bit(this.spark, [hx + dx * s, hy + dy * s + Math.sin(s * Math.PI) * 0.25, hz + dz * s], [ux * 1.4, 0.2, uz * 1.4], 0.4 + r() * 0.3, 0.016 * q.k, pale, { gravity: -0.3, drag: 0.8 }); }
          else if (r() < 0.85) this.bit(this.spark, [tx + ca * d * 0.7, ty + r() * 0.2, tz + sa * d * 0.7], [(r() - 0.5) * 0.4, 0.7 + r() * 0.9, (r() - 0.5) * 0.4], 0.9 + r() * 1.1, 0.014 + 0.012 * q.k * r(), mix(hex('#ffcf6a'), hex('#ff6a24'), r()), { gravity: -0.35, drag: 0.6 });
          else this.bit(this.puff, [tx + ca * d * 0.6, ty + 0.2, tz + sa * d * 0.6], [0, 0.7, 0], 1.2 + r() * 0.6, 0.07, [1, 0.86, 0.68], { grow: 0.16, gravity: -0.05, drag: 0.3, spin: 0.5 });
        } else if (q.family === 'cold') {
          // The warmth is seen going back to the hand, and what is left sinks as a low mist with frost in it.
          if (r() < 0.3 && far > 0.4) { const s = r(); this.bit(this.spark, [tx - dx * s, ty - dy * s, tz - dz * s], [-ux * 1.5, 0.1, -uz * 1.5], 0.4 + r() * 0.3, 0.014 * q.k, hex('#ffd9a8'), { gravity: 0, drag: 0.6 }); }
          else if (r() < 0.55) this.bit(this.spark, [tx + ca * d, ty + 0.5 + r() * 0.9, tz + sa * d], [-ca * 0.3, -0.25, -sa * 0.3], 1.4 + r() * 1.2, 0.012 + 0.012 * r() * q.k, mix(q.c, [1, 1, 1], r()), { gravity: 0.12, drag: 0.5, spin: 1 });
          else this.bit(this.puff, [tx + ca * d * 0.7, ty + 0.1, tz + sa * d * 0.7], [ca * 0.25, -0.04, sa * 0.25], 1.8 + r(), 0.09, [0.80, 0.90, 1], { grow: 0.2, gravity: 0, drag: 0.4, spin: 0.3 });
        } else if (q.family === 'bond') {
          // Golden threads close in from all sides and hold there.
          if (far > 0.4 && r() < 0.45) { const s = r(), w = Math.sin(s * 9 + q.age * 5) * 0.09; this.bit(this.spark, [hx + dx * s - uz * w, hy + dy * s + w, hz + dz * s + ux * w], [0, 0, 0], 0.5, 0.024 * q.k, mix(q.c, hex('#fff2b8'), r()), { gravity: 0, drag: 0 }); }
          else { const R0 = 0.35 + q.wide * 0.75, v = R0 / 1.05, y = ty - 0.1 + r() * 0.9; this.bit(this.spark, [tx + ca * R0, y, tz + sa * R0], [-ca * v - sa * 0.5, (ty + 0.25 - y) * 0.8, -sa * v + ca * 0.5], 1, 0.018 + 0.014 * q.k, mix(q.c, hex('#fff2b8'), r()), { gravity: 0, drag: 0 }); }
        } else {
          // Sound comes out of the walls towards whoever listens, as rings and slow violet motes.
          const R0 = 1 + q.wide * 0.7; this.bit(this.spark, [tx + ca * R0, ty + r() * 1.3, tz + sa * R0], [-ca * 0.7, 0.12 * Math.sin(a * 3), -sa * 0.7], 1.3 + r() * 0.5, 0.012 + 0.01 * q.k, pale, { gravity: -0.05, drag: 0.1, spin: 1 });
          if (r() < 0.045) this.wave([tx, ty - 0.2 + r() * 1.2, tz], q.wide, 1.5, q.c, 0);
        }
      }
    }
  }

  /** Spoken words give a gift an outline of light: a thread to its mark, a wall across the way, a ring, one point, or a veil around whoever speaks. */
  private outline(q: Cast, fade: number): void {
    const [hx, hy, hz] = q.hand, [tx, ty, tz] = q.to, t = q.age, grow = Math.min(1, t / 0.55), g = 1 - (1 - grow) ** 3, dx = tx - hx, dz = tz - hz, far = Math.hypot(dx, dz), ux = far > 0.1 ? dx / far : 0, uz = far > 0.1 ? dz / far : -1, wx = -uz, wz = ux;
    const out: [Vec3, Vec3, number][] = [], arc = (n: number, p: (u: number) => Vec3, w: number): void => { for (let i = 0; i < n; i++) out.push([p(i / n), p((i + 1) / n), w]); };
    if (q.form === 'thread') for (const turn of [0, Math.PI]) arc(16, (u) => { const s = u * g, a = s * 20 - t * 9 + turn, k = 0.075 * Math.sin(Math.min(1, s * 6) * 1.57) * (1 - s * 0.5); return far > 0.1 ? [hx + dx * s + wx * k * Math.cos(a), hy + (ty - hy) * s + k * Math.sin(a), hz + dz * s + wz * k * Math.cos(a)] : [hx + 0.12 * Math.cos(a), hy + s * 1.6, hz + 0.12 * Math.sin(a)]; }, 0.020);
    else if (q.form === 'wall') {
      const W = Math.max(1.1, q.wide * 0.8), top = 1.75 + q.rank * 0.35, at = (u: number, y: number): Vec3 => [tx + wx * u * W, ty - 0.45 + y, tz + wz * u * W];
      for (let i = 0; i <= 12; i++) { const u = (i / 12) * 2 - 1, h = top * g * (0.80 + 0.20 * Math.sin(i * 1.9 + t * 3.2)); out.push([at(u, 0), at(u, h), 0.022]); }
      arc(10, (u) => at(u * 2 - 1, 0.02), 0.016); arc(12, (u) => at(u * 2 - 1, top * g * (0.80 + 0.20 * Math.sin(u * 12 * 1.9 + t * 3.2))), 0.014);
    } else if (q.form === 'ring') { const R = Math.max(0.9, q.wide * 0.75) * g; for (const [y, v, k] of [[0.05, 1.5, 1], [0.55, -1.1, 0.96]] as const) for (let i = 0; i < 24; i++) { if (i % 6 === 5) continue; const p = (j: number): Vec3 => { const a = (j / 24) * Math.PI * 2 + t * v; return [tx + Math.cos(a) * R * k, ty + y - 0.3, tz + Math.sin(a) * R * k]; }; out.push([p(i), p(i + 1), 0.024]); } }
    else if (q.form === 'point') for (let i = 0; i < 18; i++) { const y = 1 - (2 * (i + 0.5)) / 18, s = Math.sqrt(1 - y * y), a = i * 2.4 + t * 0.6, in_ = 0.10 + 0.05 * Math.sin(t * 9 + i), u = (t * 1.7 + i * 0.37) % 1, r0 = in_ + (1 - u) * 0.75, r1 = r0 + 0.20; out.push([[tx + Math.cos(a) * s * r0, ty + 0.1 + y * r0, tz + Math.sin(a) * s * r0], [tx + Math.cos(a) * s * r1, ty + 0.1 + y * r1, tz + Math.sin(a) * s * r1], 0.016 + u * 0.014]); }
    else { const R = 0.95 + Math.min(1.4, q.wide * 0.18), y0 = hy - 1.12; for (let m = 0; m < 9; m++) { const a = (m / 9) * Math.PI * 2 + t * 0.35; arc(5, (u) => { const e = u * g * 1.45; return [hx + Math.cos(a + u * 0.5) * Math.cos(e) * R, y0 + Math.sin(e) * R * 1.75, hz + Math.sin(a + u * 0.5) * Math.cos(e) * R]; }, 0.015); } arc(24, (u) => [hx + Math.cos(u * 6.2832) * R, y0, hz + Math.sin(u * 6.2832) * R], 0.018); }
    const f = this.f, l = (q.strokes ??= []);
    while (l.length < out.length) { const s = this.spark.add(); this.spark.tint(s, mix(q.c, [1, 1, 1], 0.15 + (l.length % 3) * 0.14)); l.push(s); }
    out.forEach(([a, b, w], i) => {
      const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], n = Math.hypot(x, y, z) || 1e-4, X = [x / n, y / n, z / n] as const, flat = Math.hypot(X[0], X[2]), Z = flat > 0.05 ? [-X[2] / flat, 0, X[0] / flat] as const : [0, 0, 1] as const;
      fset(f, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      f[0] = X[0]; f[1] = X[1]; f[2] = X[2]; f[6] = Z[0]; f[7] = Z[1]; f[8] = Z[2]; f[3] = Z[1] * X[2] - Z[2] * X[1]; f[4] = Z[2] * X[0] - Z[0] * X[2]; f[5] = Z[0] * X[1] - Z[1] * X[0];
      const k = w * fade * (0.8 + 0.2 * q.k); this.spark.place(l[i]!, f, n, k, k);
    });
  }
  private wipe(q: Cast): void { for (const s of q.strokes ?? []) this.spark.remove(s); q.strokes = undefined; }

  private wave(p: Vec3, radius: number, life: number, color: RGB, delay: number, mode: 'out' | 'in' = 'out'): void {
    if (this.rings.length > 40) return;
    const slot = this.ring.add();
    this.ring.tint(slot, color);
    this.rings.push({ slot, x: p[0], y: p[1], z: p[2], tx: p[0], ty: p[1], tz: p[2], radius, age: 0, life, delay, color, mode });
  }
  /** A ring of light on the ground and a single spark, for whoever draws a light of their own. */
  ripple(p: Vec3, radius: number, life: number, color: RGB, delay: number, mode: 'out' | 'in' = 'out'): void { this.wave(p, radius, life, color, delay, mode); }
  mote(p: Vec3, v: Vec3, life: number, size: number, color: RGB): void { this.bit(this.spark, p, v, life, size, color, { gravity: 0, drag: 0.35, spin: 2 }); }
  /** Quiet ground mark under what the Keeper selected. */
  mark(p: Vec3): void { this.wave([p[0], p[1] + 0.05, p[2]], 0.8, 0.9, hex('#d5ae65'), 0); }

  update(dt: number, focus: Vector3): void {
    const f = this.f, t = env.time;
    for (const q of this.fireSlots.values()) {
      const size = (0.45 + q.power * 0.65) * q.scale;
      q.slots.forEach((s, i) => {
        const ph = q.seed + i * 2.4;
        const a = ph * 1.7, ring = i === 0 ? 0 : 0.11 * size * (1 + (i % 3) * 0.4);
        const beat = 0.75 + 0.25 * Math.sin(t * (7 + (i % 4)) + ph) + 0.12 * Math.sin(t * 17 + ph * 3);
        fset(f, q.pos[0] + Math.cos(a) * ring, q.pos[1], q.pos[2] + Math.sin(a) * ring);
        frotY(f, t * 0.8 + ph);
        frotX(f, Math.sin(t * 3 + ph) * 0.12);
        const k = size * (i === 0 ? 1.1 : 0.72);
        this.flames.place(s, f, k, k * beat, k);
      });
      q.puff -= dt;
      if (q.puff <= 0) {
        q.puff = 0.42 + this.r() * 0.35;
        const p = q.smokeAt ?? [q.pos[0], q.pos[1] + 0.7 * size, q.pos[2]];
        const w = 0.35 + env.wind * 0.9;
        this.bit(this.puff, p, [env.windX * w, 0.75, env.windZ * w], 4.2, 0.09 + q.power * 0.06, [0.80, 0.79, 0.78], { grow: 0.19, gravity: -0.05, drag: 0.12, spin: 0.3 });
        for (let n = q.power * (q.smokeAt ? 1 : 3); this.r() < n; n--) this.bit(this.spark, [q.pos[0], q.pos[1] + 0.3, q.pos[2]], [(this.r() - 0.5) * 0.5 + (q.smokeAt ? 0 : env.windX * env.wind * 0.8), 0.9 + this.r() * 0.6, (this.r() - 0.5) * 0.5 + (q.smokeAt ? 0 : env.windZ * env.wind * 0.8)], (q.smokeAt ? 0.4 : 1.1) + this.r() * 0.8, 0.008 + this.r() * 0.007, this.r() < 0.6 ? hex('#ffb35a') : hex('#ff7a30'), { gravity: -0.5, drag: 0.8 });
      }
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.age += dt;
      if (b.age >= b.life) { b.slot.batch.remove(b.slot); this.bits[i] = this.bits[this.bits.length - 1]; this.bits.pop(); continue; }
      const d = Math.exp(-b.drag * dt);
      b.vx *= d; b.vz *= d;
      b.vy = b.vy * d - b.gravity * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.floor) { b.y = b.floor; b.vx *= 0.5; b.vy = 0; b.vz *= 0.5; }
      const k = b.age / b.life;
      const s = (b.size + b.grow * b.age) * (b.grow > 0 ? Math.min(1, b.age * 4) * (1 - k * k) : 1 - k * k * k);
      fset(f, b.x, b.y, b.z);
      if (b.slot.batch === this.puff) this.face(f, b.age * b.spin);
      else { frotY(f, b.age * b.spin); frotX(f, b.age * b.spin * 0.7); }
      b.slot.batch.place(b.slot, f, s, s, s);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const q = this.rings[i];
      q.age += dt;
      const k = (q.age - q.delay) / q.life;
      if (k >= 1) { q.slot.batch.remove(q.slot); this.rings.splice(i, 1); continue; }
      const e = k <= 0 ? 0.0001 : q.mode === 'in' ? 1.03 - k * k : 1 - (1 - k) * (1 - k);
      fset(f, q.x, q.y + e * 0.12, q.z);
      frotZ(f, 0);
      q.slot.batch.place(q.slot, f, q.radius * e, 1, q.radius * e);
      this.ring.tint(q.slot, mix(q.color, [q.color[0] * 0.3, q.color[1] * 0.3, q.color[2] * 0.3], clamp(k, 0, 1)));
    }
    this.casting(dt);
    this.light(dt, focus);
    this.shine();
    for (const b of [this.halo, this.flames, this.chip, this.spark, this.puff, this.drop, this.ring]) b.flush();
  }

  /** Turns a flat shape to the eye. */
  private face(f: Frame, roll = 0): void {
    const e = this.scene.activeCamera?.globalPosition;
    if (!e) return;
    let x = e.x - f[9], y = e.y - f[10], z = e.z - f[11];
    const l = Math.hypot(x, y, z) || 1, h = Math.hypot(x, z) || 1e-6;
    x /= l; y /= l; z /= l;
    const rx = (z * l) / h, rz = (-x * l) / h, c = Math.cos(roll), s = Math.sin(roll);
    const ux = y * rz, uy = z * rx - x * rz, uz = -y * rx;
    f[0] = rx * c + ux * s; f[1] = uy * s; f[2] = rz * c + uz * s;
    f[3] = ux * c - rx * s; f[4] = uy * c; f[5] = uz * c - rz * s;
    f[6] = x; f[7] = y; f[8] = z;
  }
  /** A soft ring of light hangs around every lamp and fire, stronger in the dark. */
  private shine(): void {
    for (const [id, s] of this.halos) if (!this.glows.has(id)) { this.halo.remove(s); this.halos.delete(id); }
    const e = this.scene.activeCamera?.globalPosition;
    for (const [id, g] of this.glows) {
      let s = this.halos.get(id);
      if (!s) { s = this.halo.add(); this.halos.set(id, s); }
      const beat = 1 + g.flicker * (Math.sin(env.time * 7.3 + g.x) * 0.05 + Math.sin(env.time * 19.1 + g.z) * 0.04), d = e ? Math.hypot(e.x - g.x, e.y - g.y, e.z - g.z) || 1 : 1;
      // Far lamps keep a little size, so that a village is still a handful of lights from across the water.
      const full = Math.min(1.6, 0.35 + g.power * 0.62) * beat * clamp(d / 26, 1, 2.6), k = clamp((d - 0.35) / 1.4, 0, 1) * clamp(0.35 + g.power * 0.5, 0, 1);
      fset(this.f, g.x, g.y, g.z);
      this.face(this.f);
      // Held well in front of the lamp, or the ground would cut it with a straight line.
      let shut = this.behind.get(g); if (shut === undefined) this.behind.set(g, (shut = this.walled?.(g.x, g.z) ?? false));
      const near = Math.min(shut ? 0.22 : full * 1.15, d * 0.5) / d, size = full * (1 - near);
      if (e) { this.f[9] += (e.x - g.x) * near; this.f[10] += (e.y - g.y) * near; this.f[11] += (e.z - g.z) * near; }
      this.halo.place(s, this.f, size, size, size);
      this.halo.tint(s, [g.color[0] * k, g.color[1] * k, g.color[2] * k]);
    }
  }
  /** Warm breath over something that cooks. */
  steam(p: Vec3, width: number): void {
    this.bit(this.puff, [p[0] + (this.r() - 0.5) * width, p[1], p[2] + (this.r() - 0.5) * width], [env.windX * 0.05, 0.32 + this.r() * 0.14, env.windZ * 0.05], 1.5 + this.r() * 0.6, 0.035 + width * 0.12, [0.93, 0.93, 0.92], { grow: 0.07, gravity: -0.02, drag: 0.3, spin: 0.5 });
  }

  private light(dt: number, focus: Vector3): void {
    const score = (g: Glow): number => g.power / (1 + ((g.x - focus.x) ** 2 + (g.y - focus.y) ** 2 + (g.z - focus.z) ** 2) / 60);
    const best = [...this.glows].filter(([, g]) => g.power > 0.02).sort((a, b) => score(b[1]) - score(a[1])).slice(0, this.lights.length);
    const wanted = new Set(best.map((b) => b[0]));
    const held = new Set(this.lights.map((l) => l.id));
    const free = best.filter(([id]) => !held.has(id));
    this.lights.forEach((l, i) => {
      const keep = l.id !== null && wanted.has(l.id);
      // A light moves only after it has faded, so nothing jumps across a room.
      l.level += ((keep ? 1 : 0) - l.level) * Math.min(1, dt * 5);
      if (!keep && l.level < 0.03) { l.id = free.shift()?.[0] ?? null; l.level = 0; }
      const g = l.id === null ? undefined : this.glows.get(l.id);
      const o = i * 4, at = env.lampAt, tone = env.lampTone;
      if (!g) { if (l.level < 0.03) at[o + 3] = 0; else for (let k = 0; k < 3; k++) tone[o + k] *= 0.8; return; }
      const wob = 1 + g.flicker * (Math.sin(env.time * 9.1 + g.x) * 0.05 + Math.sin(env.time * 23.7 + g.z) * 0.04);
      const s = g.power * l.level * wob * (0.55 + 0.75 * env.night);
      at[o] = g.x; at[o + 1] = g.y; at[o + 2] = g.z; at[o + 3] = 1 / (4.5 + g.power * 3.6);
      for (let k = 0; k < 3; k++) tone[o + k] = g.color[k] * s;
    });
  }
}
