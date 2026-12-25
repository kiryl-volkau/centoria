import type { Scene } from '@babylonjs/core/scene.js';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { LinkView, ThingView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { Batch, type Slot } from './batch.ts';
import type { Effects } from './effects.ts';
import { fcopy, fmul, fpoint, fquat, frame, frotX, frotZ, fset, type Frame } from './frame.ts';
import { clamp, Geo, hex, mix, shade, type P3, type RGB } from './geo.ts';
import type { Materials } from './materials.ts';
import { buildModel, DESK_KEYS, modelKey, WORKED, type Model } from './models.ts';
import type { Sky } from './sky.ts';

export interface HoldInfo { id: Id; model: ThingView['model']; size: P3; grip: Model['grip'];
  /** Written by the holder of a bow: how far the string is drawn, and whether an arrow lies on it. */
  pull?: number; nock?: boolean }
/** Writes the canonical frame of a held thing; false when the holder is not drawn. */
export type Holder = (person: Id, slot: 'left' | 'right' | 'both' | 'back' | 'head' | 'body', info: HoldInfo, out: Frame) => boolean;

interface Rec {
  v: ThingView;
  key: string;
  model: Model;
  slot: Slot | null;
  parts: Slot[];
  /** Canonical frame as drawn. */
  draw: Frame;
  p: Float64Array; // x y z qx qy qz qw as shown
  a: Float64Array;
  b: Float64Array;
  k: number; // 1 when it has arrived
  rate: number;
  hidden: boolean;
  dirty: boolean;
  lastWall: number;
  gap: number;
  /** Only a swing uses these. */
  angle: number;
  swell: number;
  ridden: number;
  /** Height of whoever lies here, and whether the cover is drawn over them. */
  guest: number;
  tucked: boolean;
  /** A bow in use. */
  pull: number;
  nock: boolean;
  /** An arrow in the air points along its way until this moment. */
  fly: number;
  way: Float64Array;
}

const SEATS = new Set<ThingView['model']>(['stool', 'bench', 'throne', 'bed', 'boulder', 'log', 'chest', 'crate', 'swing', 'cot']);
const BEDS = new Set<ThingView['model']>(['bed', 'cradle', 'cot']);
/** Work tops, and how high up their body the work happens. */
const TOPS: Partial<Record<ThingView['model'], number>> = { table: 1, desk: 1, workbench: 1, hearth: 1, oven: 0.62, anvil: 1, loom: 0.66, pot: 1, crate: 1, chest: 1, barrel: 1 };
/** Seat of a swing: how far it hangs below its beam. */
export const SWING_DROP = 0.72;

/** `floor` is what the seat itself stands on, nothing for one that hangs. */
export interface Seat { x: number; y: number; z: number; floor: number | null; pull: number; swing: { id: Id; x: number; z: number; yaw: number; drop: number } | null }

export class Things {
  private recs = new Map<Id, Rec>();
  private models = new Map<string, Model>();
  private batches = new Map<string, Batch>();
  private children = new Map<Id, Set<Id>>();
  private links = new Map<Id, { v: LinkView; slots: Slot[]; dirty: boolean }>();
  private linksOf = new Map<Id, Set<Id>>();
  private linkKit: { coil: Batch; bolt: Batch; pin: Batch; strand: Batch };
  private scene: Scene;
  private mats: Materials;
  private sky: Sky;
  private fx: Effects;
  private chimney: (p: Vec3) => Vec3 | null;
  private f1: Frame = frame();
  private f2: Frame = frame();
  private f3: Frame = frame();
  private time = 0;
  private boil = 0;

  constructor(scene: Scene, mats: Materials, sky: Sky, fx: Effects, chimney: (p: Vec3) => Vec3 | null) {
    this.scene = scene;
    this.mats = mats;
    this.sky = sky;
    this.fx = fx;
    this.chimney = chimney;
    const kit = (name: string, g: Geo): Batch => { const b = new Batch(name, g, scene, mats.solid, true); sky.casts(b.mesh); b.onMove = () => sky.moves(b.mesh, 3); return b; };
    const coil = new Geo();
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.2832, b = ((i + 1) / 9) * 6.2832, y = (k - 1.5) * 0.36;
      coil.rod([Math.cos(a), y, Math.sin(a)], [Math.cos(b), y + 0.04, Math.sin(b)], 0.2, 0.2, 4, shade([0.80, 0.70, 0.48], 0.86 + ((i + k) % 3) * 0.1));
    }
    coil.rod([1, 0.5, 0], [1.5, 1.2, 0.3], 0.14, 0.05, 4, [0.80, 0.70, 0.48]);
    const bolt = new Geo();
    bolt.cylinder(0, -0.5, 0, 1, 1, 1, 6, hex('#7c8387'), hex('#99a0a3'));
    bolt.cylinder(0, 0.5, 0, 0.5, 0.45, 0.5, 6, hex('#8d9497'));
    const pin = new Geo();
    pin.cylinder(0, -1.4, 0, 0.55, 0.55, 2.8, 8, hex('#8a7340'), hex('#b0935a'));
    pin.cylinder(0, 0.9, 0, 0.95, 0.95, 0.3, 8, hex('#a88a4c'));
    pin.cylinder(0, -1.2, 0, 0.95, 0.95, 0.3, 8, hex('#a88a4c'));
    const strand = new Geo();
    strand.cylinder(0, 0, 0, 1, 1, 1, 5, [1, 1, 1], null);
    this.linkKit = { coil: kit('lashings', coil), bolt: kit('bolts', bolt), pin: kit('hinges', pin), strand: kit('strands', strand) };
  }

  get count(): number { return this.recs.size; }
  get drawCalls(): number { return this.batches.size + 4; }

  clear(): void {
    for (const id of [...this.links.keys()]) this.dropLink(id);
    for (const id of [...this.recs.keys()]) this.remove(id);
    for (const b of this.batches.values()) { this.sky.forget(b.mesh); b.dispose(); }
    this.batches.clear();
    this.models.clear();
    this.children.clear();
    this.linksOf.clear();
  }

  private batch(key: string, geo: Geo, glow: boolean): Batch {
    let b = this.batches.get(key);
    if (!b) {
      b = new Batch(key, geo, this.scene, glow ? this.mats.glow : this.mats.solid, !glow);
      if (!glow) { const m = b.mesh; this.sky.casts(m); b.onMove = () => this.sky.moves(m, 3); }
      this.batches.set(key, b);
    }
    return b;
  }

  upsert(v: ThingView): void {
    const key = modelKey(v);
    let r = this.recs.get(v.id);
    if (r && r.key !== key) { this.release(r); r = this.assign(r, v, key); }
    if (!r) {
      const p = Float64Array.of(...v.pos, ...v.quat);
      const model = this.model(key, v);
      r = { v, key, model, slot: null, parts: [], draw: frame(), p, a: p.slice(), b: p.slice(), k: 1, rate: 8, hidden: false, dirty: true, lastWall: 0, gap: 120, angle: 0, swell: 0, ridden: -99, guest: 1.7, tucked: false, pull: 0, nock: false, fly: 0, way: new Float64Array(3) };
      this.recs.set(v.id, r);
      this.assign(r, v, key);
    } else {
      if (r.v.inside !== v.inside && r.v.inside) this.children.get(r.v.inside)?.delete(v.id);
      const wasHeld = r.v.heldBy !== undefined;
      r.v = v;
      if (r.model.stretch) r.model = this.model(key, v);
      // A thing let go starts from the hand, not from an old place on the ground.
      if (wasHeld && !v.heldBy) this.fromDraw(r);
      this.aim(r, v.pos, v.quat);
    }
    if (v.inside) {
      let s = this.children.get(v.inside);
      if (!s) { s = new Set(); this.children.set(v.inside, s); }
      s.add(v.id);
    }
    this.see(r);
    for (const c of this.children.get(v.id) ?? []) { const q = this.recs.get(c); if (q) this.see(q); }
    this.paint(r);
    this.shine(r);
    r.dirty = true;
  }

  private model(key: string, v: ThingView): Model {
    let m = this.models.get(key);
    if (!m) { m = buildModel(v); this.models.set(key, m); }
    if (!m.stretch) return m;
    // One unit geometry serves every size, so only the measurements are per thing.
    return { ...buildSize(v, m) };
  }
  private assign(r: Rec, v: ThingView, key: string): Rec {
    r.key = key;
    r.model = this.model(key, v);
    r.slot = r.model.geo ? this.batch(key, r.model.geo, false).add() : null;
    r.parts = r.model.parts.map((p, i) => this.batch(`${key}#${i}`, p.geo, p.mat === 'glow').add());
    r.dirty = true;
    return r;
  }
  private release(r: Rec): void {
    if (r.slot) r.slot.batch.remove(r.slot);
    for (const s of r.parts) s.batch.remove(s);
    if (r.key.startsWith(WORKED)) { const b = this.batches.get(r.key); if (b && !b.count) { this.sky.forget(b.mesh); b.dispose(); this.batches.delete(r.key); this.models.delete(r.key); } }
    r.slot = null;
    r.parts = [];
  }

  /** Things that something else is drawn in place of. */
  covered: (id: Id) => boolean = () => false;
  /** Where a thing is drawn now, and how large it is. */
  drawn(id: Id): { at: Frame; size: P3; up: boolean; hidden: boolean } | null { const r = this.recs.get(id); return r ? { at: r.draw, size: r.model.size, up: false, hidden: r.hidden || r.v.heldBy?.slot === 'head' || r.v.heldBy?.slot === 'body' } : null; }

  /** Lets go of whatever is not among these. */
  keep(ids: ReadonlyMap<Id, unknown>): void { for (const id of [...this.recs.keys()]) if (!ids.has(id)) this.remove(id); }
  remove(id: Id): void {
    const r = this.recs.get(id);
    if (r) {
      this.release(r);
      if (r.v.inside) this.children.get(r.v.inside)?.delete(id);
      this.fx.glows.delete(id);
      this.fx.fire(id, null, 0);
      this.recs.delete(id);
      for (const l of this.linksOf.get(id) ?? []) { const q = this.links.get(l); if (q) q.dirty = true; }
      for (const c of this.children.get(id) ?? []) { const q = this.recs.get(c); if (q) this.see(q); }
    }
    this.dropLink(id);
  }

  private see(r: Rec): void {
    const box = r.v.inside ? this.recs.get(r.v.inside) : undefined;
    // Contents are part of the stream, but only a shelf shows what stands on it.
    const hidden = r.v.inside !== undefined && box?.v.model !== 'shelf';
    if (hidden !== r.hidden) { r.hidden = hidden; r.dirty = true; }
  }
  private paint(r: Rec): void {
    const v = r.v;
    let k = 0.9 + v.tint * 0.2;
    k *= 1 - 0.32 * clamp(v.wet, 0, 1);
    let c: RGB = [k, k, k];
    if (v.wear > 0.2) c = mix(c, [k * 0.82, k * 0.80, k * 0.78], clamp(v.wear, 0, 1));
    if ((v.state?.burning ?? 0) > 0.02) c = shade(c, 0.6);
    if (r.slot) r.slot.batch.tint(r.slot, c);
    r.parts.forEach((s, i) => { if (r.model.parts[i].mat === 'solid') s.batch.tint(s, c); });
  }
  private shine(r: Rec): void {
    const v = r.v, m = r.model;
    const on = m.glow && !r.hidden ? (v.model === 'monitor' ? (v.state?.screen ? 1 : 0) : clamp(v.state?.lit ?? 0, 0, 1)) : 0;
    if (m.glow && on > 0.02) {
      const at = [0, 0, 0];
      fpoint(at, r.draw, ...m.glow.at);
      this.fx.glows.set(v.id, { x: at[0], y: at[1], z: at[2], power: m.glow.power * on, color: m.glow.color, flicker: v.model === 'lantern' ? 0.6 : 0 });
    } else if ((v.state?.burning ?? 0) <= 0.02) this.fx.glows.delete(v.id);
    const burn = v.state?.burning ?? 0;
    if (burn > 0.02 && !r.hidden) {
      const p: Vec3 = [r.draw[9], r.draw[10] - (v.model === 'hearth' ? m.size[1] / 2 - 0.08 : 0), r.draw[11]], h = m.size[1];
      let out: Vec3 | null = null;
      if (v.model === 'oven') { fpoint(p, r.draw, 0, h * -0.02, m.size[2] * -0.2); out = [0, 0, 0]; fpoint(out, r.draw, m.size[0] * 0.1, h * 0.52, m.size[2] * 0.1); }
      // A walled hearth has its own flue when no roof carries one for it.
      else if (v.model === 'hearth' && h >= 0.55) { out = [0, 0, 0]; fpoint(out, r.draw, 0, h / 2 + 1.7, m.size[2] * 0.33); }
      this.fx.fire(v.id, p, burn, (out && this.chimney(p)) ?? out, v.model === 'oven' ? 0.5 : out ? 0.7 : 1);
    } else this.fx.fire(v.id, null, 0);
  }

  /** A filled pot beside something that burns gives off steam. Nothing is known about its heat, this only dresses the fire. */
  private simmer(dt: number): void {
    this.boil -= dt;
    if (this.boil > 0) return;
    this.boil = 0.22;
    const hot: Rec[] = [];
    for (const r of this.recs.values()) if ((r.v.state?.burning ?? 0) > 0.05 && !r.hidden) hot.push(r);
    if (!hot.length) return;
    for (const r of this.recs.values()) {
      if (r.v.model !== 'pot' || r.hidden || (r.v.state?.fill ?? 0) < 0.05) continue;
      const near = hot.some((q) => Math.hypot(q.draw[9] - r.draw[9], q.draw[11] - r.draw[11]) < 1.25);
      if (near) this.fx.steam([r.draw[9], r.draw[10] + r.model.size[1] * 0.45, r.draw[11]], r.model.size[0] * 0.4);
    }
  }

  private fromDraw(r: Rec): void {
    this.canonOut(r, this.f1);
    r.p[0] = this.f1[9]; r.p[1] = this.f1[10]; r.p[2] = this.f1[11];
    r.a.set(r.p);
  }
  private aim(r: Rec, pos: Vec3, q: readonly number[]): void {
    const b = r.b;
    if (b[0] === pos[0] && b[1] === pos[1] && b[2] === pos[2] && b[3] === q[0] && b[4] === q[1] && b[5] === q[2] && b[6] === q[3]) return;
    const now = performance.now();
    const gap = now - r.lastWall;
    if (gap < 1000) r.gap += (clamp(gap, 16, 400) - r.gap) * 0.3; else r.gap = 110;
    r.lastWall = now;
    r.a.set(r.p);
    b[0] = pos[0]; b[1] = pos[1]; b[2] = pos[2]; b[3] = q[0]; b[4] = q[1]; b[5] = q[2]; b[6] = q[3];
    // A long leap is a correction, not a flight.
    const x = b[0] - r.p[0], y = b[1] - r.p[1], z = b[2] - r.p[2], leap = Math.hypot(x, y, z), shot = r.v.model === 'arrow' && !r.v.heldBy && leap > 0.9 && leap < 90;
    const far = leap > 6 && !shot;
    if (far) { r.p.set(b); r.a.set(b); }
    r.k = far ? 1 : 0;
    r.rate = 1000 / (r.gap * 1.15);
    // An arrow known only by where it ended still needs time to get there.
    if (shot) { r.rate = Math.min(r.rate, SHOT / leap); r.fly = this.time + 1 / r.rate + 0.12; r.way[0] = x / leap; r.way[1] = y / leap; r.way[2] = z / leap; }
    r.dirty = true;
  }

  /** Moving matter: positions arrive as facts, the path between two of them is drawn. */
  transforms(ids: Id[], data: number[]): void {
    for (let i = 0; i < ids.length; i++) {
      const r = this.recs.get(ids[i]);
      const o = i * 7;
      if (r) this.aim(r, [data[o], data[o + 1], data[o + 2]], [data[o + 3], data[o + 4], data[o + 5], data[o + 6]]);
    }
  }

  /** The thing's own frame, undoing the canonical turn. */
  private canonOut(r: Rec, out: Frame): Frame {
    const c = r.model.canon, t = this.f3;
    t[0] = c[0]; t[1] = c[3]; t[2] = c[6]; t[3] = c[1]; t[4] = c[4]; t[5] = c[7]; t[6] = c[2]; t[7] = c[5]; t[8] = c[8]; t[9] = 0; t[10] = 0; t[11] = 0;
    return fmul(out, r.draw, t);
  }

  update(dt: number, time: number, hold: Holder): void {
    this.time = time;
    for (const r of this.recs.values()) {
      const v = r.v;
      if (v.model === 'swing') {
        const idle = time - r.ridden, amp = idle < 1 ? 0.42 : 0.42 * Math.exp(-(idle - 1) * 0.35) + 0.015;
        r.swell += (amp - r.swell) * (1 - Math.exp(-dt * 0.6));
        r.angle = Math.sin(time * Math.sqrt(9.8 / (r.model.size[1] * SWING_DROP)) + v.tint * 9) * r.swell;
        r.dirty = true;
      }
      if (r.tucked !== time - r.ridden <= 1.3 && BEDS.has(v.model)) { r.tucked = !r.tucked; r.dirty = true; }
      const held = v.heldBy;
      const spins = (v.state?.spin ?? 0) !== 0;
      if (!held && r.k >= 1 && !r.dirty && !spins && r.fly === 0) continue;
      if (r.fly > 0 && (time >= r.fly || held)) r.fly = 0;
      let known = false;
      if (held) {
        const info: HoldInfo = { id: v.id, model: v.model, size: inHand(r), grip: r.model.grip };
        known = hold(held.person, held.slot, info, r.draw);
        r.pull = info.pull ?? 0; r.nock = info.nock ?? false;
      } else if (r.pull > 0 || r.nock) { r.pull = 0; r.nock = false; }
      if (!known) {
        if (r.k < 1) {
          r.k = Math.min(1, r.k + dt * r.rate);
          const { a, b, p, k } = r;
          for (let i = 0; i < 3; i++) p[i] = a[i] + (b[i] - a[i]) * k;
          const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
          let l = 0;
          for (let i = 3; i < 7; i++) { p[i] = a[i] * s + (b[i] - a[i] * s) * k; l += p[i] * p[i]; }
          l = Math.sqrt(l) || 1;
          for (let i = 3; i < 7; i++) p[i] /= l;
        }
        const p = r.p;
        fquat(this.f1, p[3], p[4], p[5], p[6], p[0], p[1], p[2]);
        fmul(r.draw, this.f1, r.model.canon);
        if (r.fly > 0) along(r.draw, r.way);
      }
      // What is worn is drawn with the body.
      const z = r.hidden || held?.slot === 'head' || held?.slot === 'body' || (v.guise !== undefined && this.covered(v.id)) ? 0 : 1;
      const [sx, sy, sz] = r.model.stretch ? r.model.size : [1, 1, 1];
      if (r.slot) r.slot.batch.place(r.slot, r.draw, sx * z, sy * z, sz * z);
      r.parts.forEach((s, i) => {
        const shown = r.model.parts[i].pose(v, time, this.f2, r);
        fmul(this.f1, r.draw, this.f2);
        const q = shown ? z : 0;
        s.batch.place(s, this.f1, q, q, q);
      });
      if (r.model.glow || (v.state?.burning ?? 0) > 0.02) this.shine(r);
      for (const l of this.linksOf.get(v.id) ?? []) { const q = this.links.get(l); if (q) q.dirty = true; }
      r.dirty = false;
    }
    this.simmer(dt);
    for (const l of this.links.values()) if (l.dirty) { l.dirty = false; this.drawLink(l); }
    for (const [k, b] of this.batches) {
      if (b.count === 0) { this.sky.forget(b.mesh); b.dispose(); this.batches.delete(k); this.models.delete(k); continue; }
      b.flush();
    }
    for (const b of [this.linkKit.coil, this.linkKit.bolt, this.linkKit.pin, this.linkKit.strand]) b.flush();
  }

  // Links

  link(v: LinkView): void {
    this.dropLink(v.id);
    const n = v.kind === 'wire' ? 8 : v.kind === 'tether' ? 10 : 1;
    const b = v.kind === 'lashing' ? this.linkKit.coil : v.kind === 'rigid' ? this.linkKit.bolt : v.kind === 'pivot' ? this.linkKit.pin : this.linkKit.strand;
    const slots = Array.from({ length: n }, () => b.add());
    const l = { v, slots, dirty: true };
    this.links.set(v.id, l);
    for (const id of [v.a, v.b]) {
      if (!id) continue;
      let s = this.linksOf.get(id);
      if (!s) { s = new Set(); this.linksOf.set(id, s); }
      s.add(v.id);
    }
    const warm = clamp(v.strain, 0, 1);
    const c: RGB = v.kind === 'wire' ? mix(hex('#b8683a'), hex('#e0a070'), warm) : v.kind === 'tether' ? mix(hex('#c4ab74'), hex('#8f6a4a'), warm) : mix([1, 1, 1], [0.72, 0.5, 0.42], warm * warm);
    for (const s of slots) s.batch.tint(s, c);
  }
  dropLink(id: Id): void {
    const l = this.links.get(id);
    if (!l) return;
    for (const s of l.slots) s.batch.remove(s);
    this.links.delete(id);
    for (const t of [l.v.a, l.v.b]) if (t) this.linksOf.get(t)?.delete(id);
  }

  private drawLink(l: { v: LinkView; slots: Slot[] }): void {
    const v = l.v;
    const a = this.recs.get(v.a), b = v.b ? this.recs.get(v.b) : undefined;
    const f = this.f2;
    if (!a || (v.b && !b)) { for (const s of l.slots) s.batch.place(s, fset(f), 0, 0, 0); return; }
    const p = [0, 0, 0], q = [0, 0, 0];
    this.canonOut(a, this.f1);
    fpoint(p, this.f1, ...v.pa);
    if (l.slots.length === 1) {
      fcopy(f, this.f1);
      f[9] = p[0]; f[10] = p[1]; f[11] = p[2];
      const thin = Math.min(...a.model.size, ...(b ? b.model.size : [1]));
      if (v.kind === 'lashing') {
        // The coil wraps the longer piece, so its axis follows that piece.
        const host = b && b.model.size[0] > a.model.size[0] ? b : a;
        fcopy(f, host.draw);
        f[9] = p[0]; f[10] = p[1]; f[11] = p[2];
        frotZ(f, Math.PI / 2);
        const s = clamp(thin * 0.62, 0.025, 0.2);
        l.slots[0].batch.place(l.slots[0], f, s, s, s);
      } else if (v.kind === 'rigid') {
        const s = clamp(thin * 0.22, 0.008, 0.04);
        l.slots[0].batch.place(l.slots[0], f, s, s, s);
      } else {
        frotX(f, Math.PI / 2);
        const s = clamp(thin * 0.4, 0.012, 0.07);
        l.slots[0].batch.place(l.slots[0], f, s, s, s);
      }
      return;
    }
    if (b) { this.canonOut(b, this.f1); fpoint(q, this.f1, ...v.pb); } else { q[0] = v.pb[0]; q[1] = v.pb[1]; q[2] = v.pb[2]; }
    const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const sag = d * (v.kind === 'wire' ? 0.13 : 0.16) * (1 - clamp(v.strain, 0, 1));
    const n = l.slots.length, rad = v.kind === 'wire' ? 0.006 : 0.014;
    const at = (t: number, o: number[]): void => {
      o[0] = p[0] + (q[0] - p[0]) * t;
      o[1] = p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t);
      o[2] = p[2] + (q[2] - p[2]) * t;
    };
    const u = [0, 0, 0], w = [0, 0, 0];
    l.slots.forEach((s, i) => {
      at(i / n, u);
      at((i + 1) / n, w);
      const len = segment(f, u, w);
      s.batch.place(s, f, rad, len, rad);
    });
  }

  // Questions other parts of the client ask about drawn things

  view(id: Id): ThingView | undefined { return this.recs.get(id)?.v; }
  position(id: Id): Vec3 | null { const r = this.recs.get(id); return r ? [r.draw[9], r.draw[10], r.draw[11]] : null; }
  info(id: Id): HoldInfo | null { const r = this.recs.get(id); return r ? { id, model: r.v.model, size: inHand(r), grip: r.model.grip } : null; }

  private nearest(x: number, y: number, z: number, reach: number, ok: (r: Rec) => boolean): Rec | null {
    let best: Rec | null = null, dist = reach;
    for (const r of this.recs.values()) {
      if (r.v.heldBy || !ok(r)) continue;
      if (Math.abs(r.draw[10] - y) > 1.8) continue;
      // Distance to the footprint, so that the end of a bench is as good as its middle.
      const dx = x - r.draw[9], dz = z - r.draw[11];
      const u = Math.max(0, Math.abs(dx * r.draw[0] + dz * r.draw[2]) - r.model.size[0] / 2);
      const w = Math.max(0, Math.abs(dx * r.draw[6] + dz * r.draw[8]) - r.model.size[2] / 2);
      const d = Math.hypot(u, w);
      if (d < dist) { dist = d; best = r; }
    }
    return best;
  }
  /** The seat under a sitting person, or null for the ground. */
  seat(x: number, y: number, z: number): Seat | null {
    const r = this.nearest(x, y, z, 0.35, (q) => SEATS.has(q.v.model));
    if (!r) return null;
    const f = r.draw, s = r.model.size, m = r.v.model;
    if (m === 'swing') { const drop = s[1] * SWING_DROP; return { x: f[9], y: f[10] + s[1] * (0.47 - SWING_DROP), z: f[11], floor: null, pull: 1, swing: { id: r.v.id, x: f[9], z: f[11], yaw: Math.atan2(f[6], f[8]), drop } }; }
    const top = f[10] + halfUp(r) * (m === 'bed' ? 0.3 : m === 'cot' ? -0.2 : 1);
    // Whoever sits down is put on top of the seat. Others were left standing beside it.
    if (top - y < -0.6 || top - y > 1.1) return null;
    // Nearest place on the seat itself, a little in from its edge.
    const dx = x - f[9], dz = z - f[11], u = dx * f[0] + dz * f[2], w = dx * f[6] + dz * f[8], a = Math.max(0, s[0] / 2 - 0.17), b = Math.max(0, s[2] / 2 - 0.15), cu = clamp(u, -a, a), cw = clamp(w, -b, b);
    return { x: f[9] + f[0] * cu + f[6] * cw, y: top, z: f[11] + f[2] * cu + f[8] * cw, floor: f[10] - halfUp(r), pull: 1, swing: null };
  }
  /** The table straight ahead of somebody who sits here: its top, and how far off its near edge is. */
  board(x: number, y: number, z: number, yaw: number): { y: number; gap: number } | null {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw); let best: { y: number; gap: number } | null = null;
    for (const r of this.recs.values()) {
      const m = r.v.model;
      if (m !== 'table' && m !== 'desk' && m !== 'workbench' || r.v.heldBy || r.v.inside !== undefined) continue;
      const f = r.draw, s = r.model.size, h = halfUp(r), ox = x - f[9], oz = z - f[11];
      if (Math.abs(ox) > 4 || Math.abs(oz) > 4 || Math.abs(f[10] - y) > 1.2) continue;
      let a = 0, b = 0.95;
      for (const i of [0, 2]) {
        const o = ox * f[i * 3] + oz * f[i * 3 + 2], d = dx * f[i * 3] + dz * f[i * 3 + 2];
        if (Math.abs(d) < 1e-6) { if (Math.abs(o) > s[i] / 2) b = -1; continue; }
        const p = (-s[i] / 2 - o) / d, q = (s[i] / 2 - o) / d;
        a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q));
      }
      if (a < b && (!best || a < best.gap)) best = { y: f[10] + h, gap: a };
    }
    return best;
  }
  /** Angle of a swing. It goes for as long as somebody sits on it and then runs down. */
  sway(id: Id, ridden = false): number {
    const r = this.recs.get(id);
    if (!r) return 0;
    if (ridden) r.ridden = this.time;
    return r.angle;
  }
  bed(x: number, y: number, z: number, height = 0): { x: number; y: number; z: number; yaw: number; length: number } | null {
    const r = this.nearest(x, y, z, 0.5, (q) => BEDS.has(q.v.model) && q.v.material !== 'bronze');
    if (!r) return null;
    if (height > 0) { r.ridden = this.time; r.guest = height; }
    const [w, h, d] = r.model.size, long = d >= w;
    // The pillow is at -z (or the matching end of a bed that is long in x); a sleeper's head points there.
    const ax = long ? r.draw[6] : r.draw[0], az = long ? r.draw[8] : r.draw[2];
    return { x: r.draw[9], y: r.draw[10] + h * (r.v.model === 'bed' ? 0.09 : r.v.model === 'cot' ? -0.12 : 0.06), z: r.draw[11], yaw: Math.atan2(-ax, -az), length: Math.max(w, d) };
  }
  /** Keyboard under the hands of someone sitting at a desk. */
  keys(x: number, y: number, z: number): Vec3 | null {
    const r = this.nearest(x, y, z, 0.9, (q) => q.v.model === 'desk');
    if (!r) return null;
    const o = [0, 0, 0];
    fpoint(o, r.draw, ...DESK_KEYS(r.model.size));
    return [o[0], o[1], o[2]];
  }
  /** A table or bench top within reach, for eating, writing and making. */
  surface(x: number, y: number, z: number): number | null {
    const r = this.nearest(x, y, z, 0.7, (q) => TOPS[q.v.model] !== undefined && q.v.inside === undefined && halfUp(q) > 0.16);
    if (!r) return null;
    const h = halfUp(r);
    return r.draw[10] - h + 2 * h * (TOPS[r.v.model] ?? 1);
  }

  pick(o: Vector3, d: Vector3, far: number): { id: Id; t: number } | null {
    let best: { id: Id; t: number } | null = null;
    for (const r of this.recs.values()) {
      if (r.hidden) continue;
      const f = r.draw, s = r.model.size;
      const x = o.x - f[9], y = o.y - f[10], z = o.z - f[11];
      const reach = Math.hypot(s[0], s[1], s[2]);
      const along = -(x * d.x + y * d.y + z * d.z);
      if (along < -reach || along > far + reach) continue;
      const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
      if (off > reach) continue;
      let a = 0, b = far;
      for (let i = 0; i < 3 && a <= b; i++) {
        const oo = x * f[i * 3] + y * f[i * 3 + 1] + z * f[i * 3 + 2];
        const dd = d.x * f[i * 3] + d.y * f[i * 3 + 1] + d.z * f[i * 3 + 2];
        // Small things get a little slack, or nobody could ever click a key.
        const h = Math.max(s[i] / 2, 0.05 + along * 0.004);
        if (Math.abs(dd) < 1e-9) { if (Math.abs(oo) > h) b = -1; continue; }
        const p = (-h - oo) / dd, q = (h - oo) / dd;
        a = Math.max(a, Math.min(p, q));
        b = Math.min(b, Math.max(p, q));
      }
      if (a <= b && (!best || a < best.t)) best = { id: r.v.id, t: a };
    }
    return best;
  }
}

/** A blanket is folded to be carried. */
const inHand = (r: Rec): P3 => (r.v.model === 'blanket' ? [0.46, 0.15, 0.34] : r.v.model === 'cloth' && r.model.size[0] > 0.6 ? [0.5, r.model.size[1], Math.min(0.4, r.model.size[2])] : r.model.size);

/** Metres a second of an arrow whose flight was told only by its end. */
const SHOT = 55;
/** Turns the long axis into a direction, keeping the place. */
function along(f: Frame, w: Float64Array): void {
  const l = Math.hypot(w[0], w[2]) || 1e-6, x = l < 1e-3 ? 1 : -w[2] / l, z = l < 1e-3 ? 0 : w[0] / l;
  f[0] = w[0]; f[1] = w[1]; f[2] = w[2];
  f[6] = x; f[7] = 0; f[8] = z;
  f[3] = f[7] * f[2] - f[8] * f[1]; f[4] = f[8] * f[0] - f[6] * f[2]; f[5] = f[6] * f[1] - f[7] * f[0];
}

function halfUp(r: Rec): number {
  const f = r.draw, s = r.model.size;
  return (Math.abs(f[1]) * s[0] + Math.abs(f[4]) * s[1] + Math.abs(f[7]) * s[2]) / 2;
}

function buildSize(v: ThingView, unit: Model): Model {
  const fresh = buildMeasures(v);
  return { ...unit, size: fresh.size, canon: fresh.canon };
}
function buildMeasures(v: ThingView): { size: P3; canon: Frame } {
  const s = v.shape;
  if (s.type === 'cylinder') return { size: [s.length, s.radius * 2, s.radius * 2], canon: frame() };
  if (s.type === 'sphere') return { size: [s.radius * 2, s.radius * 2, s.radius * 2], canon: frame() };
  const b = s.size;
  const o = [0, 1, 2].sort((p, q) => b[q] - b[p]);
  const c = frame();
  c.fill(0);
  c[o[0]] = 1;
  c[3 + o[1]] = 1;
  c[6 + o[2]] = (o[1] - o[0] + 3) % 3 === 1 ? 1 : -1;
  return { size: [b[o[0]], b[o[1]], b[o[2]]], canon: c };
}

/** Frame with +y on the segment from u to w. Returns the length. */
function segment(f: Frame, u: readonly number[], w: readonly number[]): number {
  const dx = w[0] - u[0], dy = w[1] - u[1], dz = w[2] - u[2];
  const l = Math.hypot(dx, dy, dz) || 1e-6;
  const y = [dx / l, dy / l, dz / l];
  const ref = Math.abs(y[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let x = [ref[1] * y[2] - ref[2] * y[1], ref[2] * y[0] - ref[0] * y[2], ref[0] * y[1] - ref[1] * y[0]];
  const xl = Math.hypot(x[0], x[1], x[2]);
  x = x.map((q) => q / xl);
  f[0] = x[0]; f[1] = x[1]; f[2] = x[2];
  f[3] = y[0]; f[4] = y[1]; f[5] = y[2];
  f[6] = x[1] * y[2] - x[2] * y[1]; f[7] = x[2] * y[0] - x[0] * y[2]; f[8] = x[0] * y[1] - x[1] * y[0];
  f[9] = u[0]; f[10] = u[1]; f[11] = u[2];
  return l;
}
