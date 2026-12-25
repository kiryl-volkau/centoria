import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_SIZE } from '../../../shared/units.ts';
import type { Answer, Ask, FarTile, Square } from './land.worker.ts';
import { pack, shape } from './geo.ts';
import type { Materials } from './materials.ts';

/** Two rings of far land: how wide a tile is, its cells, and how far they reach. */
const RINGS = [{ size: 512, cells: 32, reach: 2300 }, { size: 2048, cells: 16, reach: 8200 }] as const;
interface Tile { mesh: Mesh; x: number; z: number; ring: number; stamp: string; made: number }

/** The endless land in the page: everything that has not been changed is made here from the seed, and the hills far away are drawn whole and coarse. */
export class Land {
  readonly seed: string;
  /** Squares that only the server knows as they are now. */
  readonly changed: Set<string>;
  private workers: Worker[] = []; private next = 0; private n = 0;
  private waiting = new Map<number, (a: Answer) => void>();
  private tiles = new Map<string, Tile>(); private asked = new Set<string>();
  private scene: Scene; private mats: Materials; private closed = false; /** Counts the tiles that came and went. */ private made = 0; private shown = true;

  constructor(scene: Scene, mats: Materials, land: { seed: string; changed: [number, number][] }) {
    this.scene = scene; this.mats = mats; this.seed = land.seed; this.changed = new Set(land.changed.map((c) => c.join(',')));
    for (let i = 0; i < 2; i++) { const w = new Worker(new URL('./land.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Answer>) => { const f = this.waiting.get(e.data.n); this.waiting.delete(e.data.n); f?.(e.data); }; this.workers.push(w); }
  }
  private ask(q: { square: [number, number] } | { far: [number, number, number, number] }): Promise<Answer> { const n = ++this.n; return new Promise((done) => { this.waiting.set(n, done); this.workers[this.next++ % this.workers.length].postMessage({ n, seed: this.seed, ...q } as Ask); }); }
  async square(cx: number, cz: number): Promise<Square> { const a = await this.ask({ square: [cx, cz] }); return (a as { square: Square }).square; }
  close(): void { this.closed = true; for (const w of this.workers) w.terminate(); for (const t of this.tiles.values()) t.mesh.dispose(); this.tiles.clear(); }

  /** Far land round a point. Where nearer ground is drawn, the coarse one leaves a gap for it. */
  update(x: number, z: number, near: ReadonlyMap<string, unknown>, shown = true): void {
    if (shown !== this.shown) { this.shown = shown; for (const t of this.tiles.values()) { t.stamp = ''; t.made = -1; t.mesh.setEnabled(false); } } if (!shown) return;
    for (const [ring, r] of RINGS.entries()) {
      const a = Math.floor((x - r.reach) / r.size), b = Math.floor((x + r.reach) / r.size), c = Math.floor((z - r.reach) / r.size), d = Math.floor((z + r.reach) / r.size), want: [number, number, number][] = [];
      for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const far = Math.hypot((i + 0.5) * r.size - x, (j + 0.5) * r.size - z), k = ring + ':' + i + ',' + j; if (far < r.reach + r.size * 0.5 && !this.tiles.has(k) && !this.asked.has(k)) want.push([far, i, j]); }
      want.sort((p, q) => p[0] - q[0]); for (const [, i, j] of want.slice(0, Math.max(0, 8 - this.asked.size))) void this.fetch(ring, i, j);
    }
    for (const [k, t] of this.tiles) { const r = RINGS[t.ring]; if (Math.hypot(t.x + r.size / 2 - x, t.z + r.size / 2 - z) > r.reach + r.size * 1.6) { t.mesh.dispose(); this.tiles.delete(k); this.made++; } }
    for (const t of this.tiles.values()) if (t.ring) { if (t.made !== this.made) { t.made = this.made; this.cut(t, near, true); } } else { const s = RINGS[0].size; this.cut(t, near, Math.hypot(Math.max(t.x - x, x - t.x - s, 0), Math.max(t.z - z, z - t.z - s, 0)) < 900); }
  }
  private async fetch(ring: number, i: number, j: number): Promise<void> {
    const r = RINGS[ring], k = ring + ':' + i + ',' + j; this.asked.add(k); const a = await this.ask({ far: [i * r.size, j * r.size, r.size / r.cells, r.cells] }); this.asked.delete(k); if (this.closed) return; const f = (a as { far: FarTile }).far, all: number[] = [], v = r.cells + 1;
    for (let q = 0; q < r.cells; q++) for (let p = 0; p < r.cells; p++) { const o = q * v + p; all.push(o, o + v + 1, o + v, o, o + 1, o + v + 1); }
    const m = new Mesh('far ' + k, this.scene), d = new VertexData(); d.positions = f.pos; d.normals = f.nor; d.colors = f.col; d.indices = new Uint16Array(all); shape(m, d); pack(m, 'cov', f.cov, 4, 255); m.material = this.mats.terrain; m.hasVertexAlpha = false; m.position.set(i * r.size, 0, j * r.size); m.receiveShadows = false; m.isPickable = false; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.setEnabled(false);
    this.tiles.set(k, { mesh: m, x: i * r.size, z: j * r.size, ring, stamp: '', made: -1 }); this.made++;
  }
  private cut(t: Tile, near: ReadonlyMap<string, unknown>, close: boolean): void {
    const r = RINGS[t.ring], n = r.cells, s = r.size / n, open: boolean[] = []; let stamp = ''; if (!close && t.stamp === 'whole') return;
    // One cell reaches in under the nearer ground, so that no gap opens at a cliff.
    const lain = (x: number, z: number): boolean => near.has(Math.floor(x / CHUNK_SIZE) + ',' + Math.floor(z / CHUNK_SIZE));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = t.x + (i + 0.5) * s, z = t.z + (j + 0.5) * s, o = t.ring ? !this.tiles.has('0:' + Math.floor(x / RINGS[0].size) + ',' + Math.floor(z / RINGS[0].size)) : !close || !(lain(x - s, z) && lain(x + s, z) && lain(x, z - s) && lain(x, z + s)); open.push(o); stamp += o ? '1' : '0'; }
    if (!close && !t.ring) stamp = 'whole'; if (stamp === t.stamp) return; t.stamp = stamp; const idx: number[] = [], v = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (open[j * n + i]) { const o = j * v + i; idx.push(o, o + v + 1, o + v, o, o + 1, o + v + 1); }
    t.mesh.setEnabled(idx.length > 0); if (idx.length) t.mesh.setIndices(new Uint16Array(idx), v * v);
  }
}
