import { Constants } from '@babylonjs/core/Engines/constants.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { EffectView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { hex, mix, type RGB } from './geo.ts';
import type { Glow } from './effects.ts';

type Sign = Extract<EffectView, { kind: 'sign' }>;
interface Figure { mesh: Mesh; mat: StandardMaterial; colour: string; level: number }
interface Stand { mesh: Mesh; mat: StandardMaterial; e: Sign; from: number; brief: boolean; level: number }
export interface Lit { id: Id; light: string; x: number; y: number; z: number; height: number; head: Vec3 | null }
const GOLD = hex('#ffe9b4'), BOW = ['#e0705c', '#e6a05a', '#ecd479', '#8fc07c', '#6fb0bd', '#7d83c0', '#a07fb8'].map(hex);

/** A sheet of light, one row of points after the other. Its strength lies in the corners, so it has no edge anywhere. */
export class Sheet {
  private pos: number[] = []; private col: number[] = []; private idx: number[] = [];
  add(us: number, vs: number, at: (u: number, v: number) => Vec3, c: (u: number, v: number) => readonly [RGB, number]): this {
    const base = this.pos.length / 3;
    for (let j = 0; j <= vs; j++) for (let i = 0; i <= us; i++) { const [tone, a] = c(i / us, j / vs); this.pos.push(...at(i / us, j / vs)); this.col.push(...tone, a); }
    for (let j = 0; j < vs; j++) for (let i = 0; i < us; i++) { const a = base + j * (us + 1) + i, b = a + us + 1; this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    return this;
  }
  /** Part of a circle standing upright, or lying when flat. */
  arc(r: number, wide: number, from: number, to: number, tone: RGB, power: number, n = 48, flat = false): this {
    return this.add(n, 4, (u, v) => { const a = from + (to - from) * u, q = r + (v - 0.5) * wide; return flat ? [Math.cos(a) * q, 0, Math.sin(a) * q] : [Math.cos(a) * q, Math.sin(a) * q, 0]; }, (u, v) => { const end = to - from > 6.2 ? 1 : Math.min(1, Math.sin(u * Math.PI) * 2.2); return [tone, power * (1 - Math.abs(v * 2 - 1)) ** 1.4 * end]; });
  }
  disc(r: number, tone: RGB, power: number): this { return this.add(28, 6, (u, v) => { const a = u * Math.PI * 2; return [Math.cos(a) * r * v, Math.sin(a) * r * v, 0]; }, (_u, v) => [tone, power * (1 - v) ** 1.8]); }
  mesh(name: string, scene: Scene): { mesh: Mesh; mat: StandardMaterial } {
    const d = new VertexData(), mesh = new Mesh(name, scene), mat = new StandardMaterial(name, scene);
    d.positions = this.pos; d.colors = this.col; d.indices = this.idx; d.applyToMesh(mesh);
    mat.disableLighting = true; mat.emissiveColor = Color3.White(); mat.specularColor = Color3.Black(); mat.backFaceCulling = false; mat.alphaMode = Constants.ALPHA_ADD; mat.disableDepthWrite = true; mat.alpha = 0.001;
    mesh.hasVertexAlpha = true; mesh.material = mat; mesh.applyFog = false; mesh.isPickable = false; mesh.alphaIndex = 40; mesh.alwaysSelectAsActiveMesh = true; return { mesh, mat };
  }
}

/** The light round a figure that is light itself, and what stands in the sky by the will of somebody. */
export class Divine {
  private scene: Scene; private glows: Map<Id, Glow>; private figures = new Map<Id, Figure>(); private signs = new Map<Id, Stand>(); private time = 0;
  constructor(scene: Scene, glows: Map<Id, Glow>) { this.scene = scene; this.glows = glows; }
  clear(): void { for (const id of [...this.figures.keys()]) this.dim(id); for (const id of [...this.signs.keys()]) this.fall(id); }
  private dim(id: Id): void { const f = this.figures.get(id); if (!f) return; f.mesh.dispose(); f.mat.dispose(); this.figures.delete(id); this.glows.delete('light ' + id); }
  private fall(id: Id): void { const s = this.signs.get(id); if (!s) return; s.mesh.dispose(); s.mat.dispose(); this.signs.delete(id); this.glows.delete('sign ' + id); }

  /** Two broken circles behind the head and a soft shine behind the whole body. All sizes are parts of its height. */
  private figure(q: Lit): Figure {
    const c = hex(q.light), pale = mix(c, [1, 1, 1], 0.45), s = new Sheet().disc(0.95, c, 0.34).arc(0.235, 0.02, -0.75, Math.PI + 0.75, pale, 0.95).arc(0.33, 0.012, 0.2, Math.PI - 0.2, pale, 0.6).arc(0.43, 0.007, 0.75, Math.PI - 0.75, pale, 0.4);
    for (let i = 0; i < 9; i++) { const a = 0.35 + (i / 8) * (Math.PI - 0.7), w = 0.012 + (i % 2) * 0.008, far = i % 2 ? 0.72 : 0.95; s.add(2, 6, (u, v) => { const r = 0.27 + (far - 0.27) * v, o = (u - 0.5) * 2 * w * (1 + v * 2.4); return [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o, 0]; }, (u, v) => [pale, (u === 0.5 ? 0.42 : 0) * (1 - v) ** 1.5]); }
    return { ...s.mesh('light ' + q.id, this.scene), colour: q.light, level: 0 };
  }
  sign(e: Sign, now: number): void {
    this.fall(e.id); const s = new Sheet();
    if (e.sign === 'pillar') { const brief = e.durationMs < 60_000, wide = brief ? 2.6 : 7, tall = brief ? 90 : 340; s.add(8, 14, (u, v) => [(u - 0.5) * 2 * wide * (1 + v * 0.5), v * tall, 0], (u, v) => [mix(GOLD, [1, 1, 1], 0.4 * (1 - v)), (1 - Math.abs(u * 2 - 1)) ** 2.2 * (1 - v) ** 1.3 * 0.75]).add(4, 10, (u, v) => [(u - 0.5) * wide * 0.36, v * tall, 0], (u, v) => [[1, 0.98, 0.9], (1 - Math.abs(u * 2 - 1)) * (1 - v) ** 1.6 * 0.6]); }
    else if (e.sign === 'ring') s.arc(64, 16, 0, Math.PI * 2, GOLD, 0.8, 80, true).arc(64, 46, 0, Math.PI * 2, GOLD, 0.18, 80, true);
    else if (e.sign === 'star') { s.disc(26, GOLD, 0.5).disc(6, [1, 1, 0.96], 1); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, far = k % 2 ? 64 : 34; s.add(2, 8, (u, v) => { const r = far * v, o = (u - 0.5) * 3.2 * (1 - v); return [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o, 0]; }, (u, v) => [GOLD, (u === 0.5 ? 0.9 : 0) * (1 - v) ** 1.6]); } }
    else BOW.forEach((c, i) => s.arc(150 - i * 4, 7, 0, Math.PI, c, 0.34, 64));
    const { mesh, mat } = s.mesh('sign ' + e.id, this.scene), up = e.sign === 'ring' ? 120 : e.sign === 'star' ? 190 : e.sign === 'bow' ? -6 : -0.5;
    mesh.position.set(e.pos[0], e.pos[1] + up, e.pos[2]); this.signs.set(e.id, { mesh, mat, e, from: now, brief: e.durationMs < 60_000, level: 0 });
  }
  /** Once a picture. now is the time of the world, for signs that stand for hours. */
  update(dt: number, now: number, eye: { x: number; y: number; z: number }, lit: Iterable<Lit>, still: boolean): void {
    this.time += still ? 0 : dt; const seen = new Set<Id>();
    for (const q of lit) {
      seen.add(q.id); let f = this.figures.get(q.id); if (f && f.colour !== q.light) { this.dim(q.id); f = undefined; } if (!f) { f = this.figure(q); this.figures.set(q.id, f); }
      const [hx, hy, hz] = q.head ?? [q.x, q.y + q.height * 0.9, q.z], dx = hx - eye.x, dz = hz - eye.z, d = Math.hypot(dx, dz) || 1, back = q.height * 0.14; f.level = Math.min(1, f.level + dt * 0.8); const breath = 1 + Math.sin(this.time * 1.3) * 0.05;
      f.mesh.position.set(hx + dx / d * back, hy, hz + dz / d * back); f.mesh.rotation.y = Math.atan2(dx, dz); f.mesh.scaling.setAll(q.height * (1.25 - 0.25 * f.level) * breath); f.mat.alpha = Math.max(0.001, f.level * (0.86 + 0.14 * breath)); const c = hex(q.light); this.glows.set('light ' + q.id, { x: q.x, y: q.y + q.height * 0.7, z: q.z, power: 2.6 * f.level, color: c, flicker: 0 });
    }
    for (const id of [...this.figures.keys()]) if (!seen.has(id)) this.dim(id);
    for (const [id, s] of this.signs) {
      const age = now - s.from, left = s.e.t + s.e.durationMs - now; if (s.brief ? age > s.e.durationMs : left <= 0) { this.fall(id); continue; }
      const want = s.brief ? Math.min(1, age / 500, (s.e.durationMs - age) / 3500) : Math.min(1, left / 60_000); s.level += (want - s.level) * Math.min(1, dt * (s.brief ? 9 : 1.2)); s.mat.alpha = Math.max(0.001, s.level * (0.94 + Math.sin(this.time * 0.9 + s.from % 7) * 0.06));
      if (s.e.sign === 'ring') s.mesh.rotation.y = this.time * 0.05; else s.mesh.rotation.y = Math.atan2(s.mesh.position.x - eye.x, s.mesh.position.z - eye.z);
      if (s.brief) this.glows.set('sign ' + id, { x: s.e.pos[0], y: s.e.pos[1] + 2, z: s.e.pos[2], power: 3 * s.level, color: [1, 0.9, 0.66], flicker: 0 });
    }
  }
}
