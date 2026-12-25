import type { Scene } from '@babylonjs/core/scene.js';
import { reducedMotion } from '../settings.ts';
import { Batch, type Slot } from './batch.ts';
import { frame, frotX, frotY, frotZ, fset, type Frame } from './frame.ts';
import { clamp, Geo, hex, mix, rng, type P3, type RGB } from './geo.ts';
import { env, type Materials } from './materials.ts';
import type { Terrain } from './terrain.ts';

/** Small life that belongs to nobody. It is drawn from cosmetic time, is never reported and cannot be touched. */
interface Bird { body: Slot; left: Slot; right: Slot; turn: number; radius: number; height: number; speed: number; phase: number; x: number; z: number }
interface Moth { left: Slot; right: Slot; x: number; z: number; y: number; yaw: number; phase: number; color: RGB; rest: number }
interface Mote { slot: Slot; x: number; y: number; z: number; phase: number; kind: 'fly' | 'pollen' | 'leaf' }

const WINGS: RGB[] = [hex('#f2e6c4'), hex('#e0a24a'), hex('#9db8d8'), hex('#f4f0e6'), hex('#c9704a')];

export class Wild {
  private birds: Bird[] = [];
  private moths: Moth[] = [];
  private motes: Mote[] = [];
  private batches: Batch[] = [];
  private terrain: Terrain;
  private f: Frame = frame();
  private r = rng(515);
  private last = 0;
  private look = 0;
  private scene: Scene;
  private roofed: (x: number, z: number) => boolean;
  private home = { x: 0, z: 0, sea: false, set: false };

  constructor(scene: Scene, mats: Materials, terrain: Terrain, roofed: (x: number, z: number) => boolean) {
    this.roofed = roofed;
    this.terrain = terrain;
    this.scene = scene;
    const make = (name: string, mat: 'sheet' | 'fire', fn: (g: Geo) => void): Batch => { const g = new Geo(); g.ex = 0; fn(g); const b = new Batch(name, g, scene, mats[mat], false); this.batches.push(b); return b; };
    // Forward is -z, as for people.
    const gull = make('gulls', 'sheet', (g) => {
      const w = hex('#f1f0ea'), k = hex('#8d969c');
      g.push().rotX(Math.PI / 2).lathe([[0, -0.34], [0.045, -0.27], [0.085, -0.06], [0.07, 0.14], [0.02, 0.32]], 7, [w, w, w, k, w]).pop();
      g.rod([0, 0.0, -0.33], [0, -0.012, -0.42], 0.014, 0.004, 4, hex('#e0a24a'));
      g.leaf([[-0.03, 0, 0.26], [-0.08, 0, 0.42], [0.08, 0, 0.42], [0.03, 0, 0.26]], w);
    });
    const wing = (side: number) => make(`gull wing ${side}`, 'sheet', (g) => {
      const p = (x: number, y: number, z: number): P3 => [x * side, y, z], top = hex('#b9c1c6'), tip = hex('#3e4246');
      const put = (pts: P3[], c: RGB): void => { g.leaf(side > 0 ? pts : pts.reverse(), c, hex('#eeeeea')); };
      put([p(0.03, 0.02, -0.12), p(0.32, 0.09, -0.17), p(0.32, 0.08, 0.05), p(0.03, 0.02, 0.10)], top);
      put([p(0.32, 0.09, -0.17), p(0.62, 0.03, -0.05), p(0.60, 0.025, 0.05), p(0.32, 0.08, 0.05)], top);
      put([p(0.62, 0.03, -0.05), p(0.82, -0.02, 0.08), p(0.60, 0.025, 0.05)], tip);
    });
    const gl = wing(-1), gr = wing(1), r = this.r;
    for (let i = 0; i < 7; i++) this.birds.push({ body: gull.add(), left: gl.add(), right: gr.add(), turn: r() * 6.28, radius: 9 + r() * 26, height: 9 + r() * 13, speed: (r() < 0.5 ? -1 : 1) * (5 + r() * 2.5), phase: r() * 9, x: (r() - 0.5) * 24, z: (r() - 0.5) * 24 });
    const flap = (side: number) => make(`moth wing ${side}`, 'sheet', (g) => { const p = (x: number, z: number): P3 => [x * side, 0, z]; const a = [p(0, -0.012), p(0.024, -0.034), p(0.04, -0.024), p(0.03, 0.002), p(0.03, 0.02), p(0.014, 0.028), p(0, 0.012)]; g.leaf(side > 0 ? a : a.reverse(), [1, 1, 1]); });
    const ml = flap(-1), mr = flap(1);
    for (let i = 0; i < 16; i++) { const q: Moth = { left: ml.add(), right: mr.add(), x: 1e9, z: 0, y: 0.5, yaw: r() * 6, phase: r() * 60, color: WINGS[i % WINGS.length], rest: 0 }; ml.tint(q.left, q.color); mr.tint(q.right, q.color); this.moths.push(q); }
    const fly = make('fireflies', 'fire', (g) => g.blob(0, 0, 0, 1, 1, 1, 2, [0.86, 1, 0.42], [1, 1, 0.62], 0));
    for (let i = 0; i < 36; i++) this.motes.push({ slot: fly.add(), x: 1e9, y: 0, z: 0, phase: r() * 50, kind: 'fly' });
    const seed = make('pollen', 'sheet', (g) => g.blob(0, 0, 0, 1, 1, 1, 2, [0.98, 0.93, 0.74], [1, 0.98, 0.86], 0));
    for (let i = 0; i < 46; i++) this.motes.push({ slot: seed.add(), x: 1e9, y: 0, z: 0, phase: r() * 50, kind: 'pollen' });
    const leaf = make('blown leaves', 'sheet', (g) => g.leaf([[0, 0, -0.05], [-0.024, 0.006, 0], [0, 0, 0.05], [0.024, 0.006, 0]], [1, 1, 1]));
    for (let i = 0; i < 14; i++) { const q: Mote = { slot: leaf.add(), x: 1e9, y: 0, z: 0, phase: r() * 50, kind: 'leaf' }; leaf.tint(q.slot, mix(hex('#c98a3a'), hex('#8fa04a'), r())); this.motes.push(q); }
  }

  update(x: number, z: number): void {
    const t = env.time, dt = clamp(t - this.last, 0, 0.1), f = this.f, still = reducedMotion();
    this.last = t;
    const day = 1 - env.night, dry = clamp(1 - env.wet * 1.6, 0, 1) * (env.snow > 0.05 ? 0 : 1);
    const eye = this.scene.activeCamera?.globalPosition, close = (): boolean => eye !== undefined && Math.abs(f[9] - eye.x) + Math.abs(f[10] - eye.y) + Math.abs(f[11] - eye.z) < 2.6;
    if (t > this.look || Math.hypot(x - this.home.x, z - this.home.z) > 90) this.roost(x, z, t);
    for (const b of this.birds) {
      const out = day > 0.25 && !still;
      b.turn += (b.speed / b.radius) * dt;
      const cx = this.home.x + b.x, cz = this.home.z + b.z, s = Math.sign(b.speed), px = cx + Math.cos(b.turn) * b.radius, pz = cz + Math.sin(b.turn) * b.radius * 0.8;
      const py = b.height + Math.sin(t * 0.21 + b.phase) * 2.4 + (this.home.sea ? 0 : 6);
      // Beats come in short runs between long glides.
      const run = clamp(Math.sin(t * 0.5 + b.phase * 3) * 3 - 0.8, 0, 1), beat = Math.sin(t * 8.5 + b.phase) * 0.55 * run + 0.10, k = out ? 1.25 : 0;
      fset(f, px, py, pz);
      frotY(f, Math.atan2(Math.sin(b.turn) * s * 1, -Math.cos(b.turn) * s * 0.8));
      frotZ(f, s * 0.30);
      b.body.batch.place(b.body, f, k, k, k);
      const g = f.slice() as Frame;
      frotZ(g, -beat);
      b.left.batch.place(b.left, g, k, k, k);
      frotZ(f, beat);
      b.right.batch.place(b.right, f, k, k, k);
    }
    for (const m of this.moths) {
      const near = Math.hypot(m.x - x, m.z - z) < 15;
      if (!near) this.settle(m, x, z);
      const ground = this.terrain.height(m.x, m.z), out = near && ground !== null && ground > 0.4 && day > 0.5 && dry > 0.5 && env.wind < 0.75 && !still && !this.roofed(m.x, m.z);
      m.rest -= dt;
      if (m.rest < -5 - (m.phase % 7)) m.rest = 1.5 + (m.phase % 3);
      const sit = m.rest > 0;
      if (!sit) { m.yaw += (Math.sin(t * 1.7 + m.phase) + Math.sin(t * 0.63 + m.phase * 2.1)) * dt * 2.1; const v = 0.75 + Math.sin(t * 2.3 + m.phase) * 0.3; m.x -= Math.sin(m.yaw) * v * dt; m.z -= Math.cos(m.yaw) * v * dt; }
      const want = sit ? 0.24 : 0.65 + Math.sin(t * 1.1 + m.phase) * 0.35;
      m.y += (want - m.y) * Math.min(1, dt * 2);
      const open = sit ? 1.15 + Math.sin(t * 1.4 + m.phase) * 0.25 : Math.sin(t * 26 + m.phase) * 0.95 + 0.2, k = out ? 1.15 : 0;
      fset(f, m.x, (ground ?? 0) + m.y + (sit ? 0 : Math.sin(t * 9 + m.phase) * 0.03), m.z);
      frotY(f, m.yaw);
      const g = f.slice() as Frame;
      frotZ(g, -open);
      m.left.batch.place(m.left, g, k, k, k);
      frotZ(f, open);
      m.right.batch.place(m.right, f, k, k, k);
    }
    for (const m of this.motes) {
      const reach = m.kind === 'fly' ? 20 : 12;
      if (Math.abs(m.x - x) > reach || Math.abs(m.z - z) > reach) this.settle(m, x, z, reach);
      const ground = this.terrain.height(m.x, m.z) ?? -9;
      let k = 0;
      if (m.kind === 'fly') {
        const on = clamp(Math.sin(t * 1.15 + m.phase * 5) * 2.2 - 0.7, 0, 1) * clamp((env.night - 0.45) * 3, 0, 1) * dry * (env.wind < 0.7 ? 1 : 0);
        k = ground > 0.5 ? 0.017 * on : 0;
        m.x += Math.sin(t * 0.7 + m.phase) * dt * 0.35; m.z += Math.cos(t * 0.53 + m.phase * 1.7) * dt * 0.35;
        fset(f, m.x, ground + 0.45 + (m.phase % 1) * 0.9 + Math.sin(t * 0.9 + m.phase) * 0.2, m.z);
      } else {
        const v = (m.kind === 'leaf' ? 3.4 : 1.5) * env.wind + 0.06;
        m.x += (env.windX * v + Math.sin(t * 0.8 + m.phase) * 0.12) * dt; m.z += (env.windZ * v + Math.cos(t * 0.7 + m.phase) * 0.12) * dt;
        if (m.kind === 'leaf') { k = env.wind > 0.34 && ground > 0.4 ? 1 : 0; fset(f, m.x, ground + 0.35 + Math.abs(Math.sin(t * 0.55 + m.phase)) * 1.5, m.z); frotY(f, t * 1.7 + m.phase); frotX(f, t * 2.6 + m.phase); }
        else { k = day > 0.6 && dry > 0.6 && ground > 0.4 ? 0.0055 * (0.5 + 0.5 * Math.sin(t * 0.9 + m.phase * 3)) : 0; fset(f, m.x, ground + 0.3 + (m.phase % 1) * 2.1 + Math.sin(t * 0.5 + m.phase) * 0.25, m.z); }
      }
      if (still || (k > 0 && (close() || this.roofed(m.x, m.z)))) k = 0;
      m.slot.batch.place(m.slot, f, k, k, k);
    }
    for (const b of this.batches) b.flush();
  }

  private settle(m: { x: number; z: number }, x: number, z: number, reach = 12): void {
    m.x = x + (this.r() - 0.5) * reach * 1.9;
    m.z = z + (this.r() - 0.5) * reach * 1.9;
  }
  /** Gulls keep to the nearest water, or pass high over the land when there is none. */
  private roost(x: number, z: number, t: number): void {
    this.look = t + 9;
    let best: [number, number] | null = null;
    for (const d of [18, 40, 70]) for (let i = 0; i < 10 && !best; i++) { const a = i * 0.6283, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = this.terrain.height(px, pz); if (h !== null && h < -0.3) best = [px, pz]; }
    const to = best ?? [x, z], h = this.home, k = h.set && Math.hypot(to[0] - h.x, to[1] - h.z) < 90 ? 0.12 : 1;
    h.x += (to[0] - h.x) * k; h.z += (to[1] - h.z) * k; h.sea = best !== null; h.set = true;
  }
}
