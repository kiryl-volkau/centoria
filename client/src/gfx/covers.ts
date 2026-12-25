import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { At, Semblance } from '../../../shared/semblance.ts';
import type { PlantView, StructureView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import type { Source } from './aura.ts';
import { fcopy, fpoint, frame, frotY, fset, type Frame } from './frame.ts';
import { hex, type P3, shape } from './geo.ts';
import type { Materials } from './materials.ts';
import type { Sky } from './sky.ts';
import { dimsOf } from '../people/body.ts';
import { paintMesh } from '../people/hide.ts';
import { Maker } from '../people/pieces.ts';

// Looks that an ability gives to things, plants and buildings. Parts are added to the thing as it was, or stand in its place.

/** Where something is and how large. up: its places are counted from the ground, 100 to its top. Otherwise 100 is its longest side, from end to end. */
export interface Seat { at: Frame; size: P3; up: boolean; hidden?: boolean }
const PLAINLY = { skin: hex('#b9a98c'), hair: hex('#4a3c2c'), cloth: hex('#8a7a62'), trim: hex('#5c4a36') };
let standard: ReturnType<typeof dimsOf> | null = null;
/** Only the maker of bodies asks for it, a thing has no use for its numbers. */
const measures = (): ReturnType<typeof dimsOf> => (standard ??= dimsOf({ height: 1.75, seed: 1, build: 0.5, skin: 0.3, hairHue: 0, hairDark: 0.5, hairStyle: 0, eyeHue: 0, garment: [], beard: 0 } as unknown as Parameters<typeof dimsOf>[0], 1.75));

/** Works on a thing as the other one works on a body: no joints, only its own three directions. */
class Smith extends Maker {
  constructor(sem: Semblance, long: number) { super(measures(), sem, PLAINLY, 3); this.H = long; }
  override place(_j: string, p: At): P3 { const o = this.H / 100; return [p[0] * o, p[1] * o, -p[2] * o]; }
}
interface Look { sem: Semblance; mesh: Mesh | null; gauze: Mesh | null; used: number }
interface Cover { id: Id; key: string; look: Look; mesh: Mesh | null; gauze: Mesh | null; seat: () => Seat | null; at: Frame; size: P3; up: boolean; x: number; y: number; z: number; speed: number; seen: boolean; source: Source }

export class Covers {
  /** No more than so many are drawn at a time, the nearest first. */ static MOST = 60; static FAR = 140;
  private all = new Map<Id, Cover>(); private looks = new Map<string, Look>(); private bad = new Set<string>(); private m = new Matrix(); private tick = 0;
  private readonly scene: Scene; private readonly mats: Materials; private readonly sky: Sky;
  /** Something looks different from a moment ago. */ onChange: (s: Source, sem: Semblance) => void = () => {};
  constructor(scene: Scene, mats: Materials, sky: Sky) { this.scene = scene; this.mats = mats; this.sky = sky; }
  get sources(): Source[] { const out: Source[] = []; for (const c of this.all.values()) if (c.seen) out.push(c.source); return out; }
  /** Whether what was there before is not drawn any more. */
  replaces(id: Id): boolean { const c = this.all.get(id); return !!c?.look.mesh && !c.look.sem.keep; }
  clear(): void { for (const id of [...this.all.keys()]) this.drop(id); for (const l of this.looks.values()) for (const m of [l.mesh, l.gauze]) if (m) { this.sky.forget(m); m.material?.dispose(); m.dispose(); } this.looks.clear(); this.bad.clear(); }
  drop(id: Id): void { const c = this.all.get(id); if (!c) return; for (const m of [c.mesh, c.gauze]) if (m) { this.sky.forget(m); m.dispose(); } this.all.delete(id); c.look.used--; }

  private look(key: string, sem: Semblance, seat: Seat): Look | null {
    // The same look on things of different sizes is drawn once for each size.
    const long = Math.max(0.05, seat.up ? seat.size[1] : Math.max(...seat.size)), k = key + ' ' + Math.round(long * 25); const old = this.looks.get(k); if (old) return old; if (this.bad.has(k)) return null;
    try {
      const m = new Smith(sem, long); for (const q of sem.parts ?? []) m.piece(q); const make = (h: Maker['s'], thin: boolean): Mesh | null => { if (h.empty) return null; const data = h.data(); if (data.positions!.some((x) => !Number.isFinite(x))) throw new Error('A place is not a number.'); const mesh = new Mesh('cover ' + key + (thin ? ' thin' : ''), this.scene); shape(mesh, data); paintMesh(mesh, h); mesh.material = this.mats.hide(thin).mat; mesh.hasVertexAlpha = false; mesh.numBoneInfluencers = 0; mesh.receiveShadows = !thin; mesh.isPickable = false; mesh.setEnabled(false); return mesh; };
      const l: Look = { sem, mesh: make(m.s, false), gauze: make(m.g, true), used: 0 }; this.looks.set(k, l); return l;
    } catch (e) { console.warn('A semblance of a thing could not be built.', key, e); this.bad.add(k); return null; }
  }
  /** Gives something this look. False when it cannot be built: then it stays as it was. */
  put(id: Id, key: string, sem: Semblance, seat: () => Seat | null): boolean {
    const old = this.all.get(id); if (old?.key === key) { old.seat = seat; return true; } const now = seat(); if (!now) return false; const look = this.look(key, sem, now); if (!look) { this.drop(id); return false; }
    const copy = (m: Mesh | null, casts: boolean): Mesh | null => { if (!m) return null; const c = m.clone('cover ' + id, null, true); c.setEnabled(true); c.rotationQuaternion = new Quaternion(); if (casts) this.sky.casts(c); return c; };
    this.drop(id); look.used++; const c: Cover = { id, key, look, mesh: copy(look.mesh, true), gauze: copy(look.gauze, false), seat, at: frame(), size: now.size, up: now.up, x: NaN, y: 0, z: 0, speed: 0, seen: false, source: null as unknown as Source };
    const long = now.up ? now.size[1] : Math.max(...now.size), p = [0, 0, 0]; c.source = { id: 'cover ' + id, sem, x: 0, y: 0, z: 0, yaw: 0, height: now.up ? long : Math.max(0.3, long * 0.5), speed: 0, joint: (name, out) => { fcopy(out, c.at); fpoint(p, c.at, name === 'tip' ? long / 2 : name === 'root' ? -long / 2 : 0, now.up && name === 'top' ? long : 0, 0); out[9] = p[0]!; out[10] = p[1]!; out[11] = p[2]!; return true; }, ...(now.up ? {} : { along: (out: Vec3) => { const u = Math.random() - 0.5; fpoint(p, c.at, u * now.size[0], (Math.random() - 0.5) * now.size[1], (Math.random() - 0.5) * now.size[2]); out[0] = p[0]!; out[1] = p[1]!; out[2] = p[2]!; } }) };
    this.all.set(id, c); this.follow(c, 0); if (old) this.onChange(c.source, sem); return true;
  }
  private follow(c: Cover, dt: number): void {
    const s = c.seat(); if (!s) { c.seen = false; return; } fcopy(c.at, s.at); c.seen = !s.hidden; const f = c.at, x = f[9]!, y = f[10]!, z = f[11]!, d = Math.hypot(x - c.x, y - c.y, z - c.z); if (dt > 0) c.speed += (Math.min(9, Number.isFinite(d) ? d / dt : 0) - c.speed) * Math.min(1, dt * 8); c.x = x; c.y = y; c.z = z; const q = c.source; q.x = x; q.z = z; q.y = c.up ? y : y - q.height * 0.55; q.yaw = Math.atan2(f[6]!, f[8]!); q.speed = c.speed;
    for (const m of [c.mesh, c.gauze]) if (m) { Matrix.FromValuesToRef(f[0]!, f[1]!, f[2]!, 0, f[3]!, f[4]!, f[5]!, 0, f[6]!, f[7]!, f[8]!, 0, 0, 0, 0, 1, this.m); Quaternion.FromRotationMatrixToRef(this.m, m.rotationQuaternion!); m.position.set(x, y, z); }
  }
  update(dt: number, eye: { x: number; y: number; z: number }): void {
    if (!this.all.size) return; const near: [number, Cover][] = []; for (const c of this.all.values()) { this.follow(c, dt); const d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z); near.push([d, c]); }
    if (near.length > Covers.MOST) near.sort((a, b) => a[0] - b[0]); near.forEach(([d, c], i) => { const on = c.seen && d < Covers.FAR * Math.max(1, c.size[1] / 2) && i < Covers.MOST; if (!on) c.seen = false; c.mesh?.setEnabled(on); c.gauze?.setEnabled(on); });
    if (++this.tick % 600 === 0) for (const [k, l] of this.looks) if (!l.used) { for (const m of [l.mesh, l.gauze]) if (m) { m.material?.dispose(); m.dispose(); } this.looks.delete(k); }
  }
}

const TALL: Partial<Record<PlantView['kind'], number>> = { pine: 7, birch: 6.5, bush: 1.1, flax: 0.8, grain: 0.9, roots: 0.4, greens: 0.4, berries: 0.9, reeds: 1.6, herb: 0.4, stump: 0.5 };
export function plantSeat(p: PlantView): () => Seat { const at = frame(); fset(at, p.x, p.y, p.z); frotY(at, p.yaw); const h = (TALL[p.kind] ?? 1) * p.scale * (0.25 + 0.75 * p.growth); return () => ({ at, size: [h, h, h], up: true }); }
export function houseSeat(s: StructureView): () => Seat { const at = frame(); fset(at, ...s.pos); frotY(at, s.yaw); return () => ({ at, size: [s.w, Math.max(2, s.h * 1.6), s.d], up: true }); }
