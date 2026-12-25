import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { ChurchView } from '../../../shared/rite.ts';
import type { EffectView, StructureView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { HOLY, bowls, outer } from './church.ts';
import { Sheet } from './divine.ts';
import type { Effects } from './effects.ts';
import { mix, type RGB } from './geo.ts';

type Rite = Extract<EffectView, { kind: 'rite' }>;
interface Beam { mesh: Mesh; mat: StandardMaterial; ring: Mesh; ringMat: StandardMaterial; pos: Vec3; until: number; level: number; high: number; low: boolean; tone: RGB }
interface Show { e: Rite; from: number; age: number; tone: RGB; due: number }
const WARM: RGB = [1, 0.88, 0.62];
/** A colour by its place on the wheel, light enough to shine. */
export const tone = (hue: number, light = 0.62): RGB => { const f = (n: number): number => { const k = (n + hue / 30) % 12; return light - 0.95 * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };

/** The light over a church on the day of a giving, and what is to be seen at the altar, in the door, and wherever somebody uses what they were given. */
export class Rites {
  private scene: Scene; private fx: Effects; private beams = new Map<string, Beam>(); private shows: Show[] = []; private time = 0;
  constructor(scene: Scene, fx: Effects) { this.scene = scene; this.fx = fx; }
  /** Returns the buildings that have to be drawn anew. */
  set(list: readonly ChurchView[]): Id[] { const old = [...HOLY.keys()].sort().join(), now = list.map((c) => c.id).sort().join(); if (old === now) return []; const all = [...HOLY.keys(), ...list.map((c) => c.id)]; HOLY.clear(); for (const c of list) HOLY.set(c.id, c); return all; }
  clear(): void { for (const k of [...this.beams.keys()]) this.drop(k); this.shows = []; }
  private drop(k: string): void { const b = this.beams.get(k); if (!b) return; for (const m of [b.mesh, b.ring]) m.dispose(); for (const m of [b.mat, b.ringMat]) m.dispose(); this.beams.delete(k); this.fx.glows.delete('rite ' + k); }
  /** A column that ends in no edge, and a broken ring that turns above the roof. */
  private beam(pos: Vec3, c: RGB, wide: number, tall: number): Beam {
    const pale = mix(c, [1, 1, 1], 0.45), s = new Sheet().add(10, 14, (u, v) => [(u - 0.5) * 2 * wide * (1 + v * 0.8), v * tall, 0], (u, v) => [mix(c, [1, 1, 1], 0.3 * (1 - v)), (1 - Math.abs(u * 2 - 1)) ** 2 * (1 - v) ** 1.5 * 0.6]).add(4, 12, (u, v) => [(u - 0.5) * wide * 0.4, v * tall * 0.8, 0], (u, v) => [pale, (1 - Math.abs(u * 2 - 1)) * (1 - v) ** 1.7 * 0.8]).mesh('rite beam', this.scene);
    const r = new Sheet(); for (let i = 0; i < 3; i++) r.arc(2.5, 0.16, i * 2.094, i * 2.094 + 1.75, pale, 0.95, 24, true).arc(2.5, 0.8, i * 2.094, i * 2.094 + 1.75, c, 0.22, 24, true); r.arc(3.3, 0.07, 0, 6.2832, c, 0.5, 48, true); const o = r.mesh('rite ring', this.scene);
    s.mesh.position.set(pos[0], pos[1] - 0.2, pos[2]); return { mesh: s.mesh, mat: s.mat, ring: o.mesh, ringMat: o.mat, pos, until: 0, level: 0, high: 9, low: false, tone: c };
  }
  /** Whether it is something new, and not the same light once more for whoever has just come. */
  play(e: Rite, now: number): boolean {
    const k = e.pos[0].toFixed(0) + ',' + e.pos[2].toFixed(0), c = e.stage === 'light' || e.stage === 'gather' || e.stage === 'end' ? WARM : tone(e.hue);
    if (e.stage === 'light' || e.stage === 'gather') { let b = this.beams.get(k); const fresh = !b || e.stage === 'gather' && !b.low; if (!b) this.beams.set(k, (b = this.beam(e.pos, WARM, 1.7, 95))); b.until = Math.max(b.until, e.t + e.durationMs); if (e.stage === 'gather') b.low = true; return fresh; }
    if (e.stage === 'end') { const b = this.beams.get(k); if (b) b.until = Math.min(b.until, now + 6000); }
    if (e.stage === 'given') { const id = 'given ' + e.id, b = this.beam(e.pos, c, 1.3 + e.tier * 0.8, 40 + e.tier * 45); b.until = e.t + e.durationMs; b.high = 0.4; this.beams.set(id, b); for (let i = 0; i < 3 + e.tier * 2; i++) this.fx.ripple([e.pos[0], e.pos[1] + 0.08, e.pos[2]], 5 + e.tier * 5, 2.4 + e.tier * 0.5, c, i * 0.45); }
    if (e.stage === 'step') for (let i = 0; i < 6; i++) this.fx.ripple([e.pos[0], e.pos[1] + 0.1, e.pos[2]], 4.5, 1.8, WARM, i * 1.4, 'in');
    if (e.stage === 'worked') this.fx.ripple([e.pos[0], e.pos[1] + 0.05, e.pos[2]], 0.9 + e.tier * 0.9, 1.1, c, 0);
    { this.shows.push({ e, from: now, age: 0, tone: c, due: 0 }); if (this.shows.length > 14) this.shows.shift(); }
    return true;
  }
  /** at finds where somebody stands just now. */
  update(dt: number, now: number, night: number, eye: { x: number; y: number; z: number }, still: boolean, at: (id: Id) => { x: number; y: number; z: number } | null, church: (id: Id) => StructureView | undefined): void {
    this.time += dt; const t = this.time, calm = still ? 0.35 : 1;
    for (const c of HOLY.values()) {
      const s = church(c.id); if (!s) continue; const near = Math.hypot(eye.x - s.pos[0], eye.z - s.pos[2]) < 260, lit = near && night > 0.25;
      if (c.kind === 'ground') bowls(s).forEach((p, i) => this.fx.fire(c.id + ':bowl' + i, lit ? outer(s, p[0], p[1] - 0.22, p[2]) : null, 0.34, null, 0.75));
      else for (const i of [-1, 1]) { const id = 'candle ' + c.id + i; if (!lit) { this.fx.glows.delete(id); continue; } this.fx.glows.set(id, { x: c.altar[0] + Math.cos(c.yaw) * 1.05 * i, y: c.altar[1] + 1.5, z: c.altar[2] - Math.sin(c.yaw) * 1.05 * i, power: 0.5, color: [1, 0.76, 0.4], flicker: 0.8 }); }
    }
    for (const [k, b] of this.beams) {
      const over = now > b.until; b.level += ((over ? 0 : 1) - b.level) * Math.min(1, dt * (over ? 1.1 : k.startsWith('given') ? 3 : 0.8)); if (over && b.level < 0.02) { this.drop(k); continue; }
      const breath = 0.93 + 0.07 * Math.sin(t * 1.1), away = Math.hypot(b.pos[0] - eye.x, b.pos[2] - eye.z), near = Math.min(1, Math.max(0.24, (away - 5) / 18)), power = b.level * breath * (0.42 + 0.58 * night) * near; b.mat.alpha = Math.max(0.001, power); b.ringMat.alpha = Math.max(0.001, power); b.mesh.rotation.y = Math.atan2(b.pos[0] - eye.x, b.pos[2] - eye.z);
      const want = k.startsWith('given') ? 7 : b.low ? 6.4 : 15; b.high += (want - b.high) * Math.min(1, dt * (k.startsWith('given') ? 0.6 : 0.35)); b.ring.position.set(b.pos[0], b.pos[1] + b.high, b.pos[2]); b.ring.rotation.y = t * (b.low ? 0.5 : 0.22) * calm; b.ring.scaling.setAll(b.low ? 1.25 : 1);
      this.fx.glows.set('rite ' + k, { x: b.pos[0], y: b.pos[1] + 1.6, z: b.pos[2], power: (0.55 + 0.75 * near) * b.level, color: b.tone, flicker: 0.1 });
      if (b.low && Math.random() < dt * 9 * calm) { const a = Math.random() * 6.283, r = 1 + Math.random() * 9; this.fx.mote([b.pos[0] + Math.cos(a) * r, b.pos[1] + 7 + Math.random() * 3, b.pos[2] + Math.sin(a) * r], [0, -0.55, 0], 7, 0.03, WARM); }
    }
    for (let i = this.shows.length - 1; i >= 0; i--) {
      const q = this.shows[i]!, e = q.e; q.age += dt; const last = Math.min(e.durationMs / 1000, 40); if (q.age > last) { this.fx.glows.delete('rite ' + e.id); this.shows.splice(i, 1); continue; }
      const who = e.person ? at(e.person) : null, p: Vec3 = who ? [who.x, who.y, who.z] : e.pos, fade = Math.min(1, (last - q.age) / 2); q.due += dt * calm * fade * (e.stage === 'given' ? 70 + e.tier * 40 : e.stage === 'door' ? 26 + e.tier * 14 : e.stage === 'step' ? 46 : e.stage === 'worked' ? 34 + e.tier * 18 : 6);
      if (e.stage === 'door' || e.stage === 'worked' || e.stage === 'given') this.fx.glows.set('rite ' + e.id, { x: p[0], y: p[1] + 1.2, z: p[2], power: (e.stage === 'worked' ? 0.7 : 1.5) * fade * (1 + e.tier * 0.25), color: q.tone, flicker: 0.2 });
      while (q.due >= 1) {
        q.due--; const a = Math.random() * 6.283, ca = Math.cos(a), sa = Math.sin(a), pale = mix(q.tone, [1, 1, 1], Math.random() * 0.6), size = 0.016 + 0.022 * Math.random() * (1 + e.tier * 0.3);
        // Drawn in to the altar, thrown up in the colour of what is given, then a slow rise around whoever stands in the door.
        if (e.stage === 'step') { const r = 2 + Math.random() * 2.6; this.fx.mote([e.pos[0] + ca * r, e.pos[1] + 0.3 + Math.random() * 2, e.pos[2] + sa * r], [-ca * r * 0.7 - sa * 0.9, 0.2, -sa * r * 0.7 + ca * 0.9], 1.5, size, pale); }
        else if (e.stage === 'given') { const r = 0.3 + Math.random() * 0.8, up = 2.4 + Math.random() * (2.5 + e.tier * 2); this.fx.mote([p[0] + ca * r, p[1] + 0.4 + Math.random(), p[2] + sa * r], [-sa * 1.8 + ca * 0.5, up, ca * 1.8 + sa * 0.5], 1.8 + Math.random() * 1.6, size * 1.3, pale); }
        else if (e.stage === 'door') { const r = 0.55 + Math.random() * 0.25; this.fx.mote([p[0] + ca * r, p[1] + 0.1, p[2] + sa * r], [-sa * 1.1, 0.75 + Math.random() * 0.4, ca * 1.1], 2.2, size, pale); }
        else if (e.stage === 'worked') { const g = e.target, far = g && Math.hypot(g[0] - p[0], g[2] - p[2]) > 0.7; if (far && Math.random() < 0.55) { const s = Math.random(); this.fx.mote([p[0] + (g[0] - p[0]) * s, p[1] + 1.2 + Math.sin(s * 3.14) * 0.3, p[2] + (g[2] - p[2]) * s], [(g[0] - p[0]) * 0.5, 0.1, (g[2] - p[2]) * 0.5], 0.8, size, pale); } else { const o = far && Math.random() < 0.5 ? g : p; this.fx.mote([o[0] + ca * 0.35, o[1] + 0.8 + Math.random() * 0.6, o[2] + sa * 0.35], [-sa * 0.7, 0.5, ca * 0.7], 1.1, size, pale); } }
        else if (e.stage === 'end') this.fx.mote([e.pos[0] + ca * 2, e.pos[1] + 2 + Math.random() * 3, e.pos[2] + sa * 2], [ca * 0.8, 1.6, sa * 0.8], 3, size, pale);
      }
    }
  }
}
