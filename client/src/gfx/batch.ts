import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Material } from '@babylonjs/core/Materials/material.js';
import type { Geo, RGB } from './geo.ts';
import { fwrite, type Frame } from './frame.ts';
import { origin } from './origin.ts';

export interface Slot { batch: Batch; index: number }

/** Many copies of one geometry in a single draw call, with add and remove in constant time. */
export class Batch {
  mesh: Mesh;
  count = 0;
  triangles: number;
  /** Told when an instance came, went or moved. */
  onMove: (() => void) | null = null;
  private cap = 0;
  private mats = new Float32Array(0);
  private cols = new Float32Array(0);
  private slots: Slot[] = [];
  private moved = false;
  private tinted = false;
  /** What the places of the copies are counted from. */
  private ox = 0; private oz = 0;

  constructor(name: string, geo: Geo, scene: Scene, mat: Material, shadows: boolean) {
    this.mesh = geo.mesh(name, scene, mat);
    this.mesh.doNotSyncBoundingInfo = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.receiveShadows = shadows;
    this.mesh.setEnabled(false);
    this.triangles = geo.triangles;
  }

  private grow(): void {
    this.cap = Math.max(8, this.cap * 2);
    const m = new Float32Array(this.cap * 16);
    m.set(this.mats);
    const c = new Float32Array(this.cap * 4).fill(1);
    c.set(this.cols);
    this.mats = m;
    this.cols = c;
    this.mesh.thinInstanceSetBuffer('matrix', m, 16, false);
    this.mesh.thinInstanceSetBuffer('color', c, 4, false);
    this.mesh.thinInstanceCount = this.count;
  }

  add(): Slot {
    if (this.count === this.cap) this.grow();
    const s: Slot = { batch: this, index: this.count };
    this.slots.push(s);
    this.count++;
    this.cols.fill(1, s.index * 4, s.index * 4 + 4);
    this.moved = true;
    this.tinted = true;
    return s;
  }

  remove(s: Slot): void {
    const last = this.count - 1;
    if (s.index < 0 || s.index > last) return;
    if (s.index !== last) {
      this.mats.copyWithin(s.index * 16, last * 16, last * 16 + 16);
      this.cols.copyWithin(s.index * 4, last * 4, last * 4 + 4);
      const other = this.slots[last];
      other.index = s.index;
      this.slots[s.index] = other;
    }
    this.slots.pop();
    s.index = -1;
    this.count = last;
    this.moved = true;
    this.tinted = true;
  }

  place(s: Slot, f: Frame, sx = 1, sy = 1, sz = 1): void {
    const o = s.index * 16; if (this.ox !== origin.x || this.oz !== origin.z) this.shift();
    fwrite(f, this.mats, o, sx, sy, sz); this.mats[o + 12] = f[9] - this.ox; this.mats[o + 14] = f[11] - this.oz;
    this.moved = true;
  }
  tint(s: Slot, c: RGB): void {
    const o = s.index * 4;
    if (this.cols[o] === Math.fround(c[0]) && this.cols[o + 1] === Math.fround(c[1]) && this.cols[o + 2] === Math.fround(c[2])) return;
    this.cols[o] = c[0];
    this.cols[o + 1] = c[1];
    this.cols[o + 2] = c[2];
    this.tinted = true;
  }

  private shift(): void {
    const x = this.ox - origin.x, z = this.oz - origin.z; for (let i = 0; i < this.count; i++) { this.mats[i * 16 + 12] += x; this.mats[i * 16 + 14] += z; }
    this.ox = origin.x; this.oz = origin.z; this.mesh.unfreezeWorldMatrix(); this.mesh.position.set(this.ox, 0, this.oz); this.moved = true;
  }

  flush(): void {
    if (this.ox !== origin.x || this.oz !== origin.z) this.shift();
    if (!this.moved && !this.tinted) return;
    // With no instances left Babylon would draw the bare mesh once at the origin.
    this.mesh.setEnabled(this.count > 0);
    if (this.count > 0) {
      this.mesh.thinInstanceCount = this.count;
      if (this.moved) this.mesh.thinInstanceBufferUpdated('matrix');
      if (this.tinted) this.mesh.thinInstanceBufferUpdated('color');
    }
    if (this.moved) this.onMove?.();
    this.moved = false;
    this.tinted = false;
  }

  dispose(): void { this.mesh.dispose(); }
}

/** One-off static scatter from ready matrices. */
export function scatter(name: string, geo: Geo, scene: Scene, mat: Material, mats: Float32Array, cols: Float32Array | null, shadows: boolean): Mesh {
  const m = geo.mesh(name, scene, mat), x = Math.round((mats[12] ?? 0) / 64) * 64, z = Math.round((mats[14] ?? 0) / 64) * 64;
  // Far out the copies are counted from a point among them.
  if (Math.max(Math.abs(x), Math.abs(z)) > 8000) { mats = mats.slice(); for (let i = 12; i < mats.length; i += 16) { mats[i] -= x; mats[i + 2] -= z; } m.position.set(x, 0, z); }
  m.thinInstanceSetBuffer('matrix', mats, 16, true);
  if (cols) m.thinInstanceSetBuffer('color', cols, 4, true);
  m.thinInstanceRefreshBoundingInfo(true);
  m.receiveShadows = shadows;
  m.freezeWorldMatrix();
  m.doNotSyncBoundingInfo = true;
  return m;
}
