import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Pattern } from '../../../shared/semblance.ts';
import { PATTERNS } from '../gfx/hide.ts';
import { clamp, hex, mix, shade, type P3, type RGB } from '../gfx/geo.ts';
import { B, Skin, type W } from './body.ts';

/** What is drawn on a surface. size in metres. */
export interface Paint { kind: number; size: number; much: number; glow: number; tone: RGB }
export const PLAIN: Paint = { kind: 0, size: 1, much: 0, glow: 0, tone: [0, 0, 0] };
export const paintOf = (p: Pattern | undefined, tone: (t: string | undefined, or: RGB) => RGB, H: number): Paint => (p ? { kind: PATTERNS[p.kind] ?? 0, size: Math.max(0.004, ((p.size ?? 8) * H) / 100), much: p.much ?? 0.5, glow: p.glow ?? 0, tone: tone(p.tone, [0.2, 0.1, 0.1]) } : PLAIN);

export interface Eyes { tone: RGB; white: RGB | null; glow: number; pupil: 'round' | 'slit' | 'none' }
const LINEN = hex('#ece0c6'), lum = (c: RGB): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** A skin whose every vertex also knows what is drawn on it and how much it shines. The ordinary body can be built into it too, see Dress in body.ts. */
export class Hide extends Skin {
  pat: number[] = []; two: number[] = [];
  paint: Paint = PLAIN;
  /** 0 to 1: shines by itself. */ own = 0;
  /** Only in thin pieces: how solid. */ solid = 1;
  /** While the ordinary body is built: its skin, its eyes and its hair are found and changed on the way. */
  dress: { tone: RGB; paint: Paint; eyes: Eyes | null; hair: RGB | null; /** What plain linen becomes. */ linen: RGB | null; /** Where the head begins, and how high it is. */ head: [base: number, high: number]; part: 'body' | 'head' | 'hair' } | null = null;
  private hair0 = 0; private irises = new Map<number, number>();

  override v(p: P3, c: RGB, w: W): number {
    let paint = this.paint, own = this.own, col = c;
    const q = this.dress;
    if (q) {
      const b = w[0]![0], eye = b === B.eyeL || b === B.eyeR, iris = b === B.irisL || b === B.irisR;
      if (q.part === 'hair') { if (q.hair) { const l = lum(c); this.hair0 ||= Math.max(0.05, l); col = shade(q.hair, clamp(l / this.hair0, 0.6, 1.7)); } }
      else if (iris && q.eyes) own = this.iris;
      else if (eye) { if (q.eyes?.white && lum(c) > 0.6) { col = q.eyes.white; own = q.eyes.glow > 0.7 && lum(q.eyes.white) > 0.3 ? 0.4 : 0; } }
      else if (b === B.browL || b === B.browR) { if (q.hair) col = shade(q.hair, 0.95); }
      else if (c === q.tone || (q.part === 'head' && (b === B.head || b === B.neck))) {
        paint = q.paint;
        // A face stays one that can be read: around the eyes, nose and mouth the pattern is finer and hardly seen.
        if (paint.kind && b === B.head) { const h = q.head[1], front = clamp((-p[2] / h - 0.18) * 5, 0, 1) * clamp(1.5 - Math.abs(p[0]) / (h * 0.24), 0, 1) * clamp(4.2 - (Math.abs((p[1] - q.head[0]) / h - 0.36) / 0.10), 0, 1); paint = { ...paint, size: paint.kind === 3 || paint.kind === 5 ? paint.size * 0.62 : paint.size, much: paint.much * (1 - 0.88 * front) }; }
      }
      else if (q.linen && q.part === 'body' && Math.abs(c[1] / c[0] - LINEN[1] / LINEN[0]) < 0.02 && Math.abs(c[2] / c[0] - LINEN[2] / LINEN[0]) < 0.03) col = shade(q.linen, c[0] / LINEN[0]);
    }
    this.pat.push(paint.kind, paint.size, paint.much, this.solid < 1 ? this.solid : paint.glow); this.two.push(paint.tone[0], paint.tone[1], paint.tone[2], own);
    return super.v(p, col, w);
  }
  private iris = 0;
  /** The eye is drawn in thin layers, always in the same order: rim, iris, light in it, pupil, two glints. */
  override decal(at: P3, yaw: number, pts: readonly (readonly [number, number])[], c: RGB, w: W, lift = 0): this {
    const e = this.dress?.eyes, b = w[0]![0];
    if (!e || (b !== B.irisL && b !== B.irisR)) return super.decal(at, yaw, pts, c, w, lift);
    const n = this.irises.get(b) ?? 0; this.irises.set(b, n + 1); this.iris = 0;
    if (e.pupil === 'none') { if (n > 1) return this; this.iris = Math.max(0.3, e.glow); return super.decal(at, yaw, n ? pts : pts.map(([u, y]) => [u * 1.06, y * 1.06] as const), n ? mix(e.tone, [1, 1, 1], 0.35) : e.tone, w, lift); }
    if (n === 0) { this.iris = e.glow * 0.5; return super.decal(at, yaw, pts, shade(e.tone, 0.5), w, lift); }
    if (n === 1) { this.iris = e.glow; return super.decal(at, yaw, pts, e.tone, w, lift); }
    if (n === 2) { this.iris = e.glow; return super.decal(at, yaw, pts, mix(e.tone, [1, 0.95, 0.8], 0.45), w, lift); }
    if (n === 3) return super.decal(at, yaw, e.pupil === 'slit' ? pts.map(([u, y]) => [u * 0.38, y * 1.75] as const) : pts, c, w, lift);
    return super.decal(at, yaw, pts, c, w, lift);
  }
  /** Same triangles, but every one with its own flat face. */
  flat(a: P3, b: P3, c: P3, col: RGB, w: W): void { this.begin(); this.tri(this.v(a, col, w), this.v(b, col, w), this.v(c, col, w)); }
  get empty(): boolean { return this.idx.length === 0; }
}

/** Gives a mesh what its patterns need. */
export function paintMesh(m: Mesh, h: Hide): void { m.setVerticesData('cxPat', new Float32Array(h.pat), false, 4); m.setVerticesData('cxTwo', new Float32Array(h.two), false, 4); }
export type { VertexData };
export const INK = hex('#17140f'), IVORY = hex('#efe6cf');
