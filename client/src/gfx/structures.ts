import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { StructureView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { clamp, detail, Geo, seedOf } from './geo.ts';
import { env, type Materials } from './materials.ts';
import { GREAT, PASSAGE, floors, holds, solids } from '../../../shared/works.ts';
import { Levels } from '../../../shared/levels.ts';
import { DOORWAY, enclosed, middleOf, outOfPlan, roomAt, standing, topOf, uprightOf, within as holding } from '../../../shared/house.ts';
import { openings } from './castle.ts';
import { THICK, type Cut } from './house.ts';
import { bellGeo, buildKit, DOOR_H, doorGeo, paneGeo, poolGeo, WALL, type Kit } from './kit.ts';
import type { Sky } from './sky.ts';

interface Door { mesh: Mesh; angle: number; shut: number; ajar: number; id: Id; /** The piece of wall it hangs in. */ side: number }
/** One side of a building that can be taken out of the view. gone runs from 0 to 1. */
interface Side { mesh: Mesh | null; gone: number; want: boolean }
interface Built {
  view: StructureView;
  shape: string;
  panes: string;
  /** A lamp or a fire shines inside, so the windows do too. */
  warm: boolean;
  /** In a building with a plan: the rooms where one shines. */
  lit: string;
  whole: Mesh | null;
  /** The same walls in pieces, made the first time somebody looks in. */
  cut: { body: Mesh | null; sides: Side[] } | null;
  sails: Mesh | null;
  roof: Mesh | null;
  cloth: Mesh | null;
  bell: Mesh | null;
  /** Upper floors by height, with their stairs. */
  decks: { y: number; mesh: Mesh }[];
  flags: Mesh[];
  /** A grating or a drawbridge. at runs from 0, open, to 1, shut. */
  moving: { mesh: Mesh; y: number; slide: number; tilt: number; at: number } | null;
  glass: Mesh[];
  /** Light thrown outside, drawn only after dusk. */
  pool: Mesh | null;
  doors: Door[];
  kit: Pick<Kit, 'chimney' | 'flues' | 'bell' | 'eave' | 'rise'>;
  /** Where every piece of wall of a building with a plan runs. */
  cuts: Cut[];
  lift: number;
  open: boolean;
  /** The roof is only in the way and goes without rising. */
  aside: boolean;
  swing: number;
  cos: number;
  sin: number;
  /** Radius around the middle of the building. */
  size: number;
}

/** What is narrower than this many pixels is left out. */
const LEAST = 0.6;
/** Within this distance a flag is drawn. */
const STREAM = 260;
/** Buildings with a room although no roof lies on them. */
const ROOMS: ReadonlySet<StructureView['kind']> = new Set<StructureView['kind']>(['tower', 'gatehouse', 'cells']);
/** Cloth on a line sways within this distance. */
const SWAY = 70;

/** Buildings with floors above the ground that the page has to know to walk on. */
const tall = (s: StructureView): boolean => GREAT.has(s.kind) || s.kind === 'building';

/** Everything that changes the walls. Doors and lamps change often and are drawn apart. */
function shapeKey(s: StructureView): string {
  return JSON.stringify([s.kind, s.pos, s.yaw, s.w, s.d, s.h, s.roof, s.wall, s.style, Math.round(s.wear * 12), Math.floor((s.built ?? 1) * 24), s.doors.map((d) => [d.side, d.offset, d.width]), s.windows.map((w) => [w.side, w.offset]), ...(s.plan ? [s.plan, s.up?.map((u) => Math.floor(u * 16)), s.sag?.map((v) => Math.round(v * 6)), s.people, Math.round((s.finish ?? 0.5) * 6), Math.round((s.charred ?? 0) * 6), s.doors.map((d) => [d.at, d.bare])] : []), ...(s.of ? [Math.round((s.finish ?? 0.5) * 6), Math.round((s.charred ?? 0) * 6), Math.round((s.breach ?? 0) * 8), s.joins, s.people] : [])]);
}

export class Structures {
  /** Bumped when roofs change, so that rain is worked out again. */
  stamp = 0;
  private built = new Map<Id, Built>();
  private queue = new Map<Id, StructureView>();
  /** Floors above the ground, the same ones the engine walks on. The page sets how high the ground lies. */
  readonly levels = new Levels({ ground: (x, z) => this.land(x, z), flat: () => undefined, stand: () => undefined });
  land: (x: number, z: number) => number = () => 0;
  private storeys = false;
  private look = 0;
  private scene: Scene;
  private mats: Materials;
  private sky: Sky;
  private hasBellThing: (s: StructureView) => boolean;

  constructor(scene: Scene, mats: Materials, sky: Sky, hasBellThing: (s: StructureView) => boolean) {
    this.scene = scene;
    this.mats = mats;
    this.sky = sky;
    this.hasBellThing = hasBellThing;
  }

  get count(): number { return this.built.size; }
  get(id: Id): StructureView | undefined { return this.built.get(id)?.view; }

  clear(): void {
    this.queue.clear();
    for (const id of [...this.built.keys()]) this.remove(id);
  }
  /** Lets go of whatever is not among these. */
  keep(ids: ReadonlyMap<Id, unknown>): void { for (const id of [...this.queue.keys(), ...this.built.keys()]) if (!ids.has(id)) this.remove(id); }
  remove(id: Id): void {
    this.queue.delete(id);
    const b = this.built.get(id);
    if (!b) return;
    for (const m of [b.whole, b.cut?.body ?? null, ...(b.cut?.sides.map((q) => q.mesh) ?? []), b.sails, ...b.glass, ...b.doors.map((d) => d.mesh), ...b.decks.map((d) => d.mesh), ...b.flags, b.moving?.mesh ?? null, b.roof, b.cloth, b.bell]) if (m) { this.sky.forget(m); m.dispose(); }
    this.built.delete(id);
    if (tall(b.view)) this.storeys = true;
    this.stamp++;
  }
  upsert(s: StructureView): void {
    const b = this.built.get(s.id);
    if (b && b.shape === shapeKey(s)) {
      b.view = s;
      for (const d of b.doors) { const v = s.doors.find((q) => q.id === d.id); if (v) d.angle = v.open ? d.ajar : d.shut; }
      this.glaze(b);
      return;
    }
    this.queue.set(s.id, s);
  }

  /** Draws these anew though nothing about them has changed. */
  redraw(ids: readonly Id[]): void { for (const id of ids) { const b = this.built.get(id); if (b) this.queue.set(id, b.view); } }

  private place(m: Mesh, s: StructureView): Mesh {
    m.position.set(s.pos[0], s.pos[1], s.pos[2]);
    m.rotation.y = s.yaw;
    return m;
  }

  private glaze(b: Built): void {
    let gone = 0;
    const away = new Set<number>(), s = b.view;
    b.cut?.sides.forEach((q, i) => { if (q.gone > 0.5) { away.add(i); if (i < 4) gone |= 1 << i; } });
    const v = s.plan ? { ...s, windows: this.shining(b) } : b.warm ? { ...s, windows: s.windows.map((w) => ({ ...w, lit: true })) } : s;
    const key = v.windows.map((w) => (w.lit ? '1' : '0')).join('') + (s.plan ? [...away].join() : gone);
    if (b.panes === key) return;
    b.panes = key;
    for (const g of b.glass) g.dispose();
    b.glass = [];
    b.pool = null;
    for (const lit of [true, false]) {
      const g = paneGeo(v, lit, gone, away);
      if (g.empty) continue;
      const m = this.place(g.mesh(`panes ${b.view.id}`, this.scene, lit ? this.mats.window : this.mats.sheet), b.view);
      m.receiveShadows = !lit;
      m.freezeWorldMatrix();
      b.glass.push(m);
    }
    const pool = poolGeo(v);
    if (pool.empty) return;
    const m = this.place(pool.mesh(`pool ${b.view.id}`, this.scene, this.mats.halo), b.view);
    m.applyFog = false;
    m.freezeWorldMatrix();
    m.setEnabled(this.sky.night > 0.02);
    b.glass.push(m);
    b.pool = m;
  }

  private add(s: StructureView, g: Geo, name: string, mat = this.mats.solid): Mesh | null {
    if (g.empty) return null;
    const m = this.place(g.mesh(`${name} ${s.id}`, this.scene, mat), s);
    m.receiveShadows = true;
    m.freezeWorldMatrix();
    this.sky.casts(m);
    return m;
  }
  /** Draws a resting mesh in its new place, and its shadow with it. */
  private settle(m: Mesh): void { m.freezeWorldMatrix(); this.sky.moves(m); }
  /** One mesh is cheaper than five, so walls are separate only where somebody has looked in. */
  private split(b: Built): NonNullable<Built['cut']> {
    if (b.cut) return b.cut;
    const kit = buildKit(b.view), body = this.add(b.view, kit.body, 'footing');
    b.cut = { body, sides: kit.sides.map((g, i) => ({ mesh: this.add(b.view, g, `side ${i}`), gone: 0, want: false })) };
    return b.cut;
  }

  private build(s: StructureView): void {
    this.remove(s.id);
    const kit = buildKit(s);
    const add = (g: Geo, name: string, mat = this.mats.solid): Mesh | null => this.add(s, g, name, mat);
    const all = new Geo().join(kit.body);
    for (const g of kit.sides) all.join(g);
    const whole = add(all, 'walls');
    let sails: Mesh | null = null;
    if (kit.sails) {
      const [x, y, z] = kit.sails.at, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      sails = add(kit.sails.geo, 'sails', this.mats.sheet);
      sails?.position.set(s.pos[0] + c * x + n * z, s.pos[1] + y, s.pos[2] - n * x + c * z);
      if (sails) { sails.rotation.y = s.yaw + kit.sails.yaw; sails.freezeWorldMatrix(); }
    }
    const roof = add(kit.roof, 'roof');
    const cloth = add(kit.cloth, 'cloth', this.mats.sheet);
    let bell: Mesh | null = null;
    if (kit.bell && !this.hasBellThing(s)) {
      bell = bellGeo(clamp(Math.min(s.w, s.d) / 2.6, 0.7, 1.4)).mesh(`bell ${s.id}`, this.scene, this.mats.solid);
      bell.position.set(s.pos[0], s.pos[1] + kit.bell[1], s.pos[2]);
      bell.rotation.y = s.yaw;
      bell.receiveShadows = true;
      bell.freezeWorldMatrix();
      this.sky.casts(bell);
    }
    const doors: Door[] = [];
    if (s.plan) this.hang(s, kit.cuts ?? [], doors);
    else if (s.wall !== 'open' && !s.kind.startsWith('ruin') && !['well', 'pier', 'banner', 'fence', 'belltower', 'pen', 'grave', 'shrine', 'bridge', 'road'].includes(s.kind) && (s.built ?? 1) >= 1) {
      const deep = GREAT.has(s.kind) && s.kind !== 'stable', own = deep ? openings(s) : [];
      for (const d of s.doors) {
        if (s.kind === 'gatehouse' && d.width > 2) continue;
        const height = deep ? (own.find((o) => o.door && o.side === d.side && o.x === d.offset)?.y1 ?? DOOR_H) - 0.03 : Math.min(s.h - 0.14, DOOR_H - 0.02);
        const m = doorGeo(d.width - 0.02, height, s.style, d.locked === true, seedOf(d.id)).mesh(`door ${d.id}`, this.scene, this.mats.solid);
        // The hinge sits on the left jamb seen from outside and the leaf folds inwards.
        const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
        const a = d.side === 0 ? 0 : d.side === 1 ? -Math.PI / 2 : d.side === 2 ? Math.PI : Math.PI / 2;
        const dir = d.side < 2 ? 1 : -1;
        const ox = d.side === 1 ? s.w / 2 : d.side === 3 ? -s.w / 2 : 0, oz = d.side === 0 ? -s.d / 2 : d.side === 2 ? s.d / 2 : 0;
        const lx = d.offset * dir - d.width / 2 + 0.01, lz = deep ? 0.34 : WALL * 0.5;
        const px = ox + Math.cos(a) * lx + Math.sin(a) * lz, pz = oz - Math.sin(a) * lx + Math.cos(a) * lz;
        m.position.set(s.pos[0] + c * px + n * pz, s.pos[1] + 0.01, s.pos[2] - n * px + c * pz);
        const shut = s.yaw + a;
        // Inwards is local +z, which a negative turn about y reaches from +x.
        const ajar = shut - 1.75;
        const angle = d.open ? ajar : shut;
        m.rotation.y = angle;
        m.receiveShadows = true;
        m.freezeWorldMatrix();
        this.sky.casts(m);
        doors.push({ mesh: m, angle, shut, ajar, id: d.id, side: d.side });
      }
    }
    const decks = kit.decks.sort((p, q) => p.y - q.y).flatMap((d) => { const mesh = add(d.geo, `floor ${Math.round(d.y)}`); return mesh ? [{ y: d.y, mesh }] : []; });
    const flags = kit.flags.flatMap((f, i) => { const m = add(f.geo, `flag ${i}`, this.mats.sheet); if (m) this.at(m, s, f.at); return m ? [m] : []; });
    const mover = kit.moving, gate = mover && add(mover.geo, 'gate'), shut = s.way === undefined ? 0 : 1 - s.way, moving = mover && gate ? { mesh: gate, y: s.pos[1] + mover.at[1], slide: mover.slide, tilt: mover.tilt, at: shut } : null;
    if (moving && mover) { this.at(moving.mesh, s, mover.at); this.swing(moving); }
    if (tall(s)) this.storeys = true;
    const b: Built = {
      decks, flags, moving,
      view: s, shape: shapeKey(s), panes: '', warm: false, lit: '', whole, cut: null, sails, roof, cloth, bell, glass: [], pool: null, doors,
      cuts: kit.cuts ?? [], kit: { chimney: kit.chimney, flues: kit.flues, bell: kit.bell, eave: kit.eave, rise: kit.rise }, lift: 0, open: false, aside: false, swing: 0, cos: Math.cos(s.yaw), sin: Math.sin(s.yaw), size: Math.hypot(s.w, s.d) / 2 + 1,
    };
    this.built.set(s.id, b);
    this.glaze(b);
    this.stamp++;
  }

  /** Leaves for the outer doors of a building with a plan. An open arch has none, and a door waits for its wall. */
  private hang(s: StructureView, cuts: readonly Cut[], doors: Door[]): void {
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), walls = standing(s).walls.filter((w) => !w.storey);
    for (const d of s.doors) {
      if (!d.at || !d.out || d.bare) continue; const [x, z] = d.at, [ox, oz] = d.out, w = walls.find((q) => q.other < 0 && Math.abs(x * q.nx + z * q.nz - q.ax * q.nx - q.az * q.nz) < 0.1 && Math.hypot(x - (q.ax + q.bx) / 2, z - (q.az + q.bz) / 2) < q.len / 2 + 0.1); if (!w || (s.up?.[w.room] ?? 1) < 0.95) continue;
      const m = doorGeo(d.width - 0.02, DOORWAY - 0.03, s.style, d.locked === true, seedOf(d.id)).mesh(`door ${d.id}`, this.scene, this.mats.solid), a = Math.atan2(-ox, -oz), lx = -d.width / 2 + 0.01, lz = THICK[w.mat] * 0.5, px = x + Math.cos(a) * lx + Math.sin(a) * lz, pz = z - Math.sin(a) * lx + Math.cos(a) * lz, shut = s.yaw + a, ajar = shut - 1.75, angle = d.open ? ajar : shut;
      m.position.set(s.pos[0] + c * px + n * pz, s.pos[1] + 0.01, s.pos[2] - n * px + c * pz); m.rotation.y = angle; m.receiveShadows = true; m.freezeWorldMatrix(); this.sky.casts(m);
      doors.push({ mesh: m, angle, shut, ajar, id: d.id, side: cuts.findIndex((q) => !q.storey && Math.abs(x * q.nx + z * q.nz - q.off) < 0.1 && x * q.tx + z * q.tz > q.a - 0.05 && x * q.tx + z * q.tz < q.b + 0.05) });
    }
  }
  /** The windows of a building with a plan. A light shows in those of its own room. */
  private shining(b: Built): StructureView['windows'] {
    const h = b.view.plan!, lit = new Set(b.lit.split(',').filter(Boolean).map(Number)), near = (e: { x: number; z: number; at?: number }): boolean => h.rooms.some((r, i) => lit.has(i) && (e.at ?? 0) >= (r.low ?? 0) && (e.at ?? 0) < topOf(r) && holding(r, e.x, e.z, 0.15));
    return h.gaps.filter((e) => e.kind === 'window').map((e) => ({ side: 0 as const, offset: 0, lit: near(e) }));
  }
  /** The room of a building with a plan around a point, or -1. Porches count where a roof is all that matters. */
  private chamber(b: Built, x: number, y: number, z: number, porch = false, grow = 0): number {
    const s = b.view, h = s.plan!, k = Math.max(0, Math.floor((y - s.pos[1] + 0.15) / h.tall)); if (y < s.pos[1] - 0.6 || y > s.pos[1] + b.kit.eave + b.kit.rise + 0.3) return -1;
    const [u, v] = this.local(b, x, z), [mx, mz] = middleOf(h), i = roomAt(h, u + mx, v + mz, k); if (i < 0 && grow) { const j = h.rooms.findIndex((r) => k >= (r.low ?? 0) && k < topOf(r) && holding(r, u + mx, v + mz, grow)); return j; }
    if (i < 0) return -1; const r = h.rooms[i]!, up = uprightOf(s)?.[i] ?? 1; return up >= 0.95 && (enclosed(r) || porch && r.wall === 'posts') && (r.roof !== 'none' || h.rooms.some((o) => (o.low ?? 0) === topOf(r) && holding(o, u + mx, v + mz))) ? i : -1;
  }
  /** The single room of a building with a plan around a point, as a rectangle of the world. */
  room(x: number, y: number, z: number): { id: Id; x: number; z: number; yaw: number; w: number; d: number; tall: number } | null {
    for (const b of this.built.values()) { if (!b.view.plan) continue; const i = this.chamber(b, x, y, z); if (i < 0) continue; const r = b.view.plan.rooms[i]!, [a, c] = outOfPlan(b.view, r.x, r.z); return { id: `${b.view.id}.${i}`, x: a, z: c, yaw: b.view.yaw, w: r.w, d: r.d, tall: b.view.plan.tall }; }
    return null;
  }

  /** Puts a mesh whose own origin lies somewhere in a building. */
  private at(m: Mesh, s: StructureView, p: readonly [number, number, number]): void {
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    m.position.set(s.pos[0] + c * p[0] + n * p[2], s.pos[1] + p[1], s.pos[2] - n * p[0] + c * p[2]);
    m.freezeWorldMatrix();
  }
  private swing(q: NonNullable<Built['moving']>): void { q.mesh.position.y = q.y + q.slide * (1 - q.at); q.mesh.rotation.x = q.tilt * q.at; this.settle(q.mesh); }
  private local(b: Built, x: number, z: number): [number, number] {
    const dx = x - b.view.pos[0], dz = z - b.view.pos[2];
    return [b.cos * dx - b.sin * dz, b.sin * dx + b.cos * dz];
  }
  private within(b: Built, x: number, y: number, z: number, grow = 0): boolean {
    const s = b.view;
    if (s.plan) return this.chamber(b, x, y, z, false, grow) >= 0;
    if ((s.roof === 'none' && !(ROOMS.has(s.kind) && (s.built ?? 1) >= 1)) || y < s.pos[1] - 0.6 || y > s.pos[1] + s.h + b.kit.rise + 0.3) return false;
    const [u, v] = this.local(b, x, z);
    // On the top of a tower and under the arch of a gate one is outside.
    if ((s.kind === 'tower' || s.kind === 'gatehouse') && y > s.pos[1] + (floors(s).at(-1) ?? s.h) - 0.1) return false;
    if (s.kind === 'gatehouse' && Math.abs(u) < PASSAGE + 0.05 && y < s.pos[1] + 4.6) return false;
    return Math.abs(u) < s.w / 2 + grow && Math.abs(v) < s.d / 2 + grow;
  }
  /** The roofed building around a point, if any. */
  inside(x: number, y: number, z: number): StructureView | null {
    for (const b of this.built.values()) if (this.within(b, x, y, z)) return b.view;
    return null;
  }
  chimney(p: Vec3): Vec3 | null {
    for (const b of this.built.values()) {
      if (!b.kit.chimney || !this.within(b, p[0], p[1], p[2])) continue;
      const [u, v] = this.local(b, p[0], p[2]), [x, y, z] = (b.kit.flues ?? [b.kit.chimney]).reduce((m, q) => (Math.hypot(q[0] - u, q[2] - v) < Math.hypot(m[0] - u, m[2] - v) ? q : m));
      return [b.view.pos[0] + b.cos * x + b.sin * z, b.view.pos[1] + y, b.view.pos[2] - b.sin * x + b.cos * z];
    }
    return null;
  }

  /** A committed bell sound swings the nearest drawn bell. */
  ring(p: Vec3): void {
    let best: Built | null = null, dist = 12;
    for (const b of this.built.values()) {
      if (!b.bell) continue;
      const d = Math.hypot(b.view.pos[0] - p[0], b.view.pos[2] - p[2]);
      if (d < dist) { dist = d; best = b; }
    }
    if (best) best.swing = 1;
  }

  update(dt: number, time: number, eye: Vector3, watched: readonly Vec3[]): void {
    // A few buildings a frame keep the first arrival smooth, the nearest first, so that no table stands in the open where a hall is.
    for (let n = 0; n < 3 && this.queue.size; n++) {
      let next: StructureView | undefined, near = Infinity;
      for (const s of this.queue.values()) { const far = Math.hypot(s.pos[0] - eye.x, s.pos[2] - eye.z); if (!next || far < near) { next = s; near = far; } }
      this.queue.delete(next!.id);
      this.build(next!);
    }
    if (this.storeys && !this.queue.size) { this.storeys = false; this.levels.build([...this.built.values()].map((b) => b.view)); }
    this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.5;
      const lamps = [...env.lamps].filter(([id, g]) => g.power > 0.4 && !id.startsWith('gift:'));
      for (const b of this.built.values()) {
        if (b.view.plan) { const lit = [...new Set(lamps.map(([, g]) => (Math.abs(g.x - b.view.pos[0]) + Math.abs(g.z - b.view.pos[2]) > b.size * 2 ? -1 : this.chamber(b, g.x, g.y, g.z, false, 0.3))))].filter((i) => i >= 0).sort((p, q) => p - q).join(); if (lit !== b.lit) { b.lit = lit; this.glaze(b); } continue; }
        const warm = b.view.windows.length > 0 && lamps.some(([, g]) => this.within(b, g.x, g.y, g.z));
        if (warm !== b.warm) { b.warm = warm; this.glaze(b); }
      }
    }
    for (const b of this.built.values()) {
      this.clearView(b, dt, eye, watched);
      const away = Math.max(0, Math.hypot(eye.x - b.view.pos[0], eye.y - b.view.pos[1] - b.view.h / 2, eye.z - b.view.pos[2]) - b.size), least = away * env.pixel * LEAST;
      for (const m of [b.whole, b.roof, b.cloth, b.sails]) if (m) detail(m, least);
      if (b.cut) { if (b.cut.body) detail(b.cut.body, least); for (const q of b.cut.sides) if (q.mesh) detail(q.mesh, least); }
      if (b.pool && b.pool.isEnabled() !== this.sky.night > 0.02) b.pool.setEnabled(this.sky.night > 0.02);
      if (b.sails) { b.sails.rotation.z -= dt * (0.12 + env.wind * 1.5); this.settle(b.sails); }
      for (const d of b.doors) {
        const off = d.angle - d.mesh.rotation.y;
        if (Math.abs(off) > 0.001) { d.mesh.rotation.y += off * Math.min(1, dt * 7); this.settle(d.mesh); }
      }
      for (const d of b.decks) detail(d.mesh, least);
      if (b.moving) { detail(b.moving.mesh, least); const to = b.view.way === undefined ? 0 : 1 - b.view.way, off = to - b.moving.at; if (off) { const most = dt / 3.2; b.moving.at = Math.abs(off) <= most ? to : b.moving.at + Math.sign(off) * most; this.swing(b.moving); } }
      b.flags.forEach((m, i) => { const on = away < STREAM; if (m.isEnabled() !== on) m.setEnabled(on); if (!on) return; const w = clamp(0.25 + env.wind, 0.25, 1.4), k = time * (1.6 + w * 1.7) + i * 1.9 + b.view.pos[0]; m.rotation.y = 0.7 + Math.sin(k) * 0.10 * w + Math.sin(k * 2.3) * 0.05; m.rotation.z = -0.34 * Math.max(0, 0.8 - w) + Math.sin(k * 1.4) * 0.05; m.freezeWorldMatrix(); });
      if (b.bell && b.swing > 0) {
        b.swing = Math.max(0, b.swing - dt * 0.16);
        b.bell.rotation.x = Math.sin(time * 3.4) * 0.42 * b.swing * b.swing;
        this.settle(b.bell);
      }
      if (b.cloth && away < SWAY) { b.cloth.rotation.y = b.view.yaw + Math.sin(time * 0.9 + b.view.pos[0]) * 0.05; this.settle(b.cloth); }
    }
    const night = this.sky.night;
    this.mats.setGlow('window', 0.62 + night * 0.62);
    this.mats.setGlow('halo', 0.18 + night * 0.72);
  }

  /** Takes out the roof and the walls that stand between the eye and what is watched. Whoever stands inside sees them all. */
  private clearView(b: Built, dt: number, eye: Vector3, watched: readonly Vec3[]): void {
    const s = b.view;
    if (s.plan) { this.clearHouse(b, dt, eye, watched); return; }
    if ((s.roof === 'none' && s.wall === 'open') || s.kind === 'bridge' || (s.kind === 'keep' && (s.built ?? 1) < 1)) return;
    const great = GREAT.has(s.kind);
    let lowest = Infinity;
    const [ex, ez] = this.local(b, eye.x, eye.z), hx = s.w / 2, hz = s.d / 2, ey = eye.y - s.pos[1];
    const indoors = Math.abs(ex) < hx + 0.1 && Math.abs(ez) < hz + 0.1 && ey > -0.6 && ey < s.h + 0.25;
    let open = false, aside = false, want = 0;
    if (!indoors) for (const p of watched) {
      const [px, pz] = this.local(b, p[0], p[2]), py = p[1] - s.pos[1] + 0.25, within = this.within(b, p[0], p[1] + 0.5, p[2]);
      if (!within && (Math.hypot(p[0] - eye.x, p[2] - eye.z) > 45 || Math.hypot(px - ex, pz - ez) < 1)) continue;
      if (within) {
        open = true;
        lowest = Math.min(lowest, py);
        // A wall on this side goes as soon as it would cover a good part of the floor.
        for (let i = 0; i < 4; i++) {
          const off = i === 0 ? -hz - ez : i === 1 ? ex - hx : i === 2 ? ez - hz : -hx - ex, deep = i % 2 === 0 ? s.d : s.w;
          if (off > 0 && (ey < s.h + 0.3 || (s.h * off) / (ey - s.h) > deep * (b.cut?.sides[i].want ? 0.12 : 0.18))) want |= 1 << i;
        }
        continue;
      }
      const hit = slab(ex, ey, ez, px - ex, py + 0.9 - ey, pz - ez, hx, 0, s.h + b.kit.rise * 0.6, hz);
      if (hit === null || hit >= 0.98) continue;
      aside = true;
      for (let i = 0; i < 4; i++) {
        const along = i % 2 === 0, at = i === 0 ? -hz : i === 1 ? hx : i === 2 ? hz : -hx, from = along ? ez : ex, to = along ? pz : px;
        if ((from - at) * (to - at) >= 0) continue;
        const t = (at - from) / (to - from), y = ey + (py - ey) * t, x = along ? ex + (px - ex) * t : ez + (pz - ez) * t, half = along ? hx : hz;
        // A wall already out needs a clear reason to come back, so that it does not flicker at the edge.
        const spare = b.cut?.sides[i].want ? 0.5 : 0;
        if (y < s.h + spare && Math.abs(x) < half + 0.6 + spare) want |= 1 << i;
      }
    }
    // The whole of a wall or a tower goes, not one face of it.
    if (want && aside && !open && great && s.kind !== 'keep' && s.kind !== 'chapel') want = 15;
    for (const d of b.decks) { const on = aside && !open && want === 15 ? false : d.y < lowest + 0.9; if (d.mesh.isEnabled() !== on) { d.mesh.setEnabled(on); this.sky.fresh(); } }
    this.part(b, dt, (i) => (want & (1 << i)) !== 0, want !== 0, open, aside);
  }
  /** The same for a building with a plan: the storeys above whoever is watched, and the walls of theirs that stand in the way. */
  private clearHouse(b: Built, dt: number, eye: Vector3, watched: readonly Vec3[]): void {
    const s = b.view, h = s.plan!, [ex, ez] = this.local(b, eye.x, eye.z), ey = eye.y - s.pos[1], want = new Set<number>(), rise = b.kit.rise * 0.6, deep = 5; let lowest = Infinity, open = false, aside = false;
    if (Math.hypot(eye.x - s.pos[0], eye.z - s.pos[2]) > 150 || this.chamber(b, eye.x, eye.y, eye.z) >= 0) { if (b.open || b.cut) this.part(b, dt, () => false, false, false, false); for (const d of b.decks) if (!d.mesh.isEnabled()) { d.mesh.setEnabled(true); this.sky.fresh(); } return; }
    for (const p of watched) {
      const [px, pz] = this.local(b, p[0], p[2]), py = p[1] - s.pos[1] + 0.25, within = this.chamber(b, p[0], p[1] + 0.5, p[2], true) >= 0;
      if (!within && (Math.hypot(p[0] - eye.x, p[2] - eye.z) > 45 || Math.hypot(px - ex, pz - ez) < 1)) continue; if (within) { open = true; lowest = Math.min(lowest, py); }
      const level = within ? Math.max(0, Math.floor((p[1] - s.pos[1] + 0.65) / h.tall)) : 0, foot = level * h.tall;
      b.cuts.forEach((q, i) => {
        const from = ex * q.nx + ez * q.nz - q.off, to = px * q.nx + pz * q.nz - q.off; if (from * to >= 0) return; const t = from / (from - to), x = (ex + (px - ex) * t) * q.tx + (ez + (pz - ez) * t) * q.tz, y = ey + (py + 0.65 - ey) * t, spare = b.cut?.sides[i]!.want ? 0.5 : 0;
        if (within) { if (q.storey !== level) return; const over = ey - q.y1, reach = 2.5 + spare; if (x > q.a - reach && x < q.b + reach && (over < 0.3 || ((q.y1 - foot) * Math.abs(from)) / over > deep * (spare ? 0.12 : 0.18))) want.add(i); return; }
        if (x < q.a - 0.6 - spare || x > q.b + 0.6 + spare || t > 0.98) return; if (y < q.y1 + rise) aside = true; if (y > q.y0 - 0.2 && y < q.y1 + spare) want.add(i);
      });
    }
    // Nothing hangs in the air: where a lower wall goes, the storeys on it go too.
    if (aside && !open && want.size && h.rooms.some((r) => topOf(r) > 1)) b.cuts.forEach((_q, i) => want.add(i));
    if (open) b.cuts.forEach((q, i) => { if (q.y0 > lowest + 0.9) want.add(i); });
    const bare = aside && !open && want.size === b.cuts.length;
    for (const d of b.decks) { const on = !bare && d.y < lowest + 0.9; if (d.mesh.isEnabled() !== on) { d.mesh.setEnabled(on); this.sky.fresh(); } }
    this.part(b, dt, (i) => want.has(i), want.size > 0, open, aside);
  }
  /** Moves roof and walls towards being in the view or out of it. */
  private part(b: Built, dt: number, want: (i: number) => boolean, any: boolean, open: boolean, aside: boolean): void {
    const s = b.view;
    if (any && !b.cut) this.split(b);
    b.open = open || aside;
    if (b.open) b.aside = !open;
    if (b.roof) {
      const to = b.open ? 1 : 0;
      if (b.lift !== to) {
        b.lift = Math.abs(to - b.lift) < 0.004 ? to : b.lift + (to - b.lift) * Math.min(1, dt * 6);
        b.roof.setEnabled(b.lift < 0.97);
        b.roof.position.y = s.pos[1] + (b.aside ? 0 : b.lift * b.lift * 2.4);
        b.roof.visibility = 1 - b.lift;
        this.settle(b.roof);
      }
    }
    if (!b.cut) return;
    let pieces = false, changed = false;
    const parted = b.cut.body ? b.cut.body.isEnabled() : !b.whole?.isEnabled();
    b.cut.sides.forEach((q, i) => {
      q.want = want(i);
      const to = q.want ? 1 : 0, was = q.gone;
      if (q.gone !== to) q.gone = Math.abs(to - q.gone) < 0.01 ? to : q.gone + (to - q.gone) * Math.min(1, dt * 7);
      if (q.gone > 0) pieces = true;
      if (was > 0.5 !== q.gone > 0.5) changed = true;
      if (q.mesh) q.mesh.visibility = 1 - q.gone;
      for (const d of b.doors) if (d.side === i) { d.mesh.setEnabled(q.gone < 0.97); d.mesh.visibility = 1 - q.gone; }
    });
    b.whole?.setEnabled(!pieces);
    b.cut.body?.setEnabled(pieces);
    for (const q of b.cut.sides) {
      const on = pieces && q.gone < 0.97;
      if (q.mesh && q.mesh.isEnabled() !== on) { q.mesh.setEnabled(on); this.sky.fresh(); }
    }
    if (parted !== pieces) this.sky.fresh();
    if (changed) this.glaze(b);
  }

  /** Raises a grid of heights to the roofs above it. */
  cover(x0: number, z0: number, cell: number, n: number, out: Float32Array): void {
    for (const b of this.built.values()) {
      const s = b.view;
      if (s.roof === 'none' && !s.plan) continue;
      const over = 0.38, R = Math.hypot(s.w, s.d) / 2 + over;
      const i0 = Math.max(0, Math.floor((s.pos[0] - R - x0) / cell)), i1 = Math.min(n - 1, Math.ceil((s.pos[0] + R - x0) / cell));
      const j0 = Math.max(0, Math.floor((s.pos[2] - R - z0) / cell)), j1 = Math.min(n - 1, Math.ceil((s.pos[2] + R - z0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const [u, v] = this.local(b, x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell);
        if (s.plan) {
          for (const r of standing(s).roofs) { const a = Math.abs(u - r.x) / (r.w / 2 + over), c = Math.abs(v - r.z) / (r.d / 2 + over); if (a > 1 || c > 1) continue; const top = s.pos[1] + r.y + r.rise * (1 - (r.shape === 'gable' || r.shape === 'shed' ? (r.along === 'x' ? c : a) : Math.max(a, c))) - 0.1; if (top > out[j * n + i]) out[j * n + i] = top; }
          continue;
        }
        if (Math.abs(u) > s.w / 2 + over || Math.abs(v) > s.d / 2 + over) continue;
        if (s.kind === 'tower' || s.kind === 'gatehouse') { const top = s.pos[1] + s.h + (b.kit.rise ? 2 : 0); if (top > out[j * n + i]) out[j * n + i] = top; continue; }
        const across = s.w >= s.d ? Math.abs(v) / (s.d / 2 + over) : Math.abs(u) / (s.w / 2 + over);
        const top = s.pos[1] + s.h + b.kit.rise * (1 - across) - 0.1;
        if (top > out[j * n + i]) out[j * n + i] = top;
      }
    }
  }

  /** Floor of a building or pier under a point, for the unseen walk. */
  floor(x: number, z: number): number | null {
    let best: number | null = null;
    for (const b of this.built.values()) {
      const s = b.view;
      if (['fence', 'banner', 'well', 'ruin_wall', 'pen', 'grave', 'rampart', 'road'].includes(s.kind) || s.kind === 'bridge' && ((s.built ?? 1) < 1 || (s.breach ?? 0) > 0.6 || (s.way ?? 1) < 0.5)) continue;
      const [u, v] = this.local(b, x, z);
      if (s.plan) { const i = this.ground(b, u, v); if (i < 0 || (uprightOf(s)?.[i] ?? 1) < 0.6) continue; }
      if (Math.abs(u) < s.w / 2 && Math.abs(v) < s.d / 2 && (best === null || s.pos[1] > best)) best = s.pos[1];
    }
    return best;
  }

  /** Whether a step at this height runs into the masonry of a great building, or off the edge of an upper floor. Undefined when none is near. */
  barred(x0: number, z0: number, x1: number, z1: number, y: number): boolean | undefined {
    let near: boolean | undefined;
    for (const b of this.built.values()) if (b.view.plan && Math.hypot(x1 - b.view.pos[0], z1 - b.view.pos[2]) < b.size + 1) { const r = this.stopped(b, x0, z0, x1, z1, y); if (r) return true; if (r === false) near = false; }
    if (this.levels.any) { const g = this.land(x0, z0); if (y > g + 0.45) { const h = this.levels.step([x0, y, z0], x1, z1); if (h === undefined) return true; if (h !== null) return false; } }
    for (const b of this.built.values()) {
      const s = b.view;
      if (!GREAT.has(s.kind) || (s.built ?? 1) < 0.3 || y - s.pos[1] > 2 || y < s.pos[1] - 3 || Math.hypot(x1 - s.pos[0], z1 - s.pos[2]) > b.size + 1) continue;
      const [u0, v0] = this.local(b, x0, z0), [u1, v1] = this.local(b, x1, z1);
      if (Math.abs(u1) > s.w / 2 + 0.3 || Math.abs(v1) > s.d / 2 + 0.3) continue;
      near = false;
      if (s.kind === 'gatehouse' && s.way !== undefined && s.way < 0.5 && Math.abs(u1) < PASSAGE + 0.1 && v0 > -s.d / 2 + 0.42 !== v1 > -s.d / 2 + 0.42) return true;
      for (const q of solids(s)) if (holds(q, u1, v1, 0.18) && !holds(q, u0, v0, 0.18)) return true;
      const t = 0.35; for (const d of s.doors) { if (d.locked !== true) continue; const along = d.side % 2 ? v1 : u1, at = d.side === 0 ? -s.d / 2 + t : d.side === 2 ? s.d / 2 - t : d.side === 1 ? s.w / 2 - t : -s.w / 2 + t, p = d.side % 2 ? u0 : v0, q = d.side % 2 ? u1 : v1; if (Math.abs(along - d.offset) < d.width / 2 && p > at !== q > at) return true; }
    }
    return near;
  }

  /** The room on the ground of a building with a plan at a spot of its own frame, or -1. Yards have grass for a floor. */
  private ground(b: Built, u: number, v: number, grow = 0): number { const h = b.view.plan!, [mx, mz] = middleOf(h), i = grow ? h.rooms.findIndex((r) => !r.low && r.wall !== 'fence' && holding(r, u + mx, v + mz, grow)) : roomAt(h, u + mx, v + mz); return i < 0 || h.rooms[i]!.wall === 'fence' ? -1 : i; }
  /** Whether a step runs into a wall, a shut door, a hearth or the underside of a stair. Undefined away from the building. */
  private stopped(b: Built, x0: number, z0: number, x1: number, z1: number, y: number): boolean | undefined {
    const s = b.view, foot = y - s.pos[1]; if (foot < -2.5 || foot > b.kit.eave + b.kit.rise) return undefined;
    const [u0, v0] = this.local(b, x0, z0), [u1, v1] = this.local(b, x1, z1), full = standing(s), chest = Math.max(0.3, foot + 0.9); if (Math.abs(u1) > s.w / 2 + 0.4 || Math.abs(v1) > s.d / 2 + 0.4) return undefined;
    for (const w of full.walls) {
      if (w.mat === 'posts' || chest < w.y0 || chest > (w.mat === 'fence' ? w.y0 + 1.3 : w.y1)) continue; const off = w.ax * w.nx + w.az * w.nz, p = u0 * w.nx + v0 * w.nz - off, q = u1 * w.nx + v1 * w.nz - off, half = THICK[w.mat] / 2 + 0.12;
      const through = p * q < 0 || Math.abs(q) < half && Math.abs(q) < Math.abs(p); if (!through) continue; const t = p * q < 0 ? p / (p - q) : 1, tx = (w.bx - w.ax) / w.len, tz = (w.bz - w.az) / w.len, at = (u0 + (u1 - u0) * t - w.ax) * tx + (v0 + (v1 - v0) * t - w.az) * tz; if (at < -0.05 || at > w.len + 0.05) continue;
      const hole = w.holes.find((o) => o.kind !== 'window' && at > o.a + 0.1 && at < o.b - 0.1); if (!hole) return true;
      if (p * q < 0 && w.other < 0 && !w.storey) { const m = (hole.a + hole.b) / 2, dx = w.ax + tx * m, dz = w.az + tz * m; if (s.doors.some((d) => d.locked && d.at && Math.hypot(d.at[0] - dx, d.at[1] - dz) < 0.3)) return true; }
    }
    if (foot < 0.6) { const up = this.levels.any ? this.levels.height(x1, z1, y + 0.45) : undefined; if (up === undefined || up < s.pos[1] + 0.05) for (const q of full.blocks) if (holds(q, u1, v1, 0.15) && !holds(q, u0, v0, 0.15)) return true; }
    return false;
  }

  /** Whether a lamp hangs inside thick masonry, which its shine must not pass. */
  walled(x: number, z: number): boolean {
    for (const b of this.built.values()) { const s = b.view; if (s.plan) { const i = this.ground(b, ...this.local(b, x, z)); if (i >= 0 && s.plan.rooms[i]!.wall === 'stone') return true; continue; } if (!GREAT.has(s.kind) || s.roof === 'none' && s.kind !== 'tower' && s.kind !== 'gatehouse') continue; const [u, v] = this.local(b, x, z); if (Math.abs(u) < s.w / 2 && Math.abs(v) < s.d / 2) return true; }
    return false;
  }

  /** Keeps cosmetic plants out of buildings. */
  occupied(x: number, z: number): boolean {
    for (const b of this.built.values()) {
      const s = b.view;
      if (['fence', 'pier', 'banner', 'pen', 'bridge', 'road'].includes(s.kind)) continue;
      const [u, v] = this.local(b, x, z);
      if (s.plan) { if (Math.abs(u) < s.w / 2 + 0.5 && Math.abs(v) < s.d / 2 + 0.5 && this.ground(b, u, v, 0.45) >= 0) return true; continue; }
      if (Math.abs(u) < s.w / 2 + 0.45 && Math.abs(v) < s.d / 2 + 0.45) return true;
    }
    return false;
  }

  /** Nearest hit of a ray with a footprint box, for selection. */
  pick(o: Vector3, d: Vector3): { id: Id; t: number } | null {
    let best: { id: Id; t: number } | null = null;
    for (const b of this.built.values()) {
      const s = b.view;
      const [ox, oz] = this.local(b, o.x, o.z);
      const dx = b.cos * d.x - b.sin * d.z, dz = b.sin * d.x + b.cos * d.z;
      let t = slab(ox, o.y - s.pos[1], oz, dx, d.y, dz, s.w / 2, 0, (s.plan ? b.kit.eave : s.h) + b.kit.rise, s.d / 2);
      if (t !== null && s.plan) t = this.struck(b, ox, o.y - s.pos[1], oz, dx, d.y, dz, o);
      if (t !== null && (!best || t < best.t)) best = { id: s.id, t };
    }
    return best;
  }

  /** Where a ray meets a wall or a roof of a building with a plan, 0 from inside of a room. */
  private struck(b: Built, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, o: Vector3): number | null {
    if (this.chamber(b, o.x, o.y, o.z) >= 0) return 0; const full = standing(b.view); let best: number | null = null; const take = (t: number): void => { if (t > 0 && (best === null || t < best)) best = t; };
    for (const w of full.walls) { if (w.mat === 'posts') continue; const run = dx * w.nx + dz * w.nz; if (Math.abs(run) < 1e-6) continue; const t = (w.ax * w.nx + w.az * w.nz - ox * w.nx - oz * w.nz) / run, y = oy + dy * t, at = ((ox + dx * t - w.ax) * (w.bx - w.ax) + (oz + dz * t - w.az) * (w.bz - w.az)) / w.len; if (at > 0 && at < w.len && y > w.y0 && y < (w.mat === 'fence' ? w.y0 + 1.3 : w.y1)) take(t); }
    for (const r of full.roofs) { const t = slab(ox - r.x, oy, oz - r.z, dx, dy, dz, r.w / 2, r.y, r.y + r.rise * 0.6 + 0.1, r.d / 2); if (t !== null) take(t); }
    return best;
  }
}

function slab(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, hx: number, y0: number, y1: number, hz: number): number | null {
  let a = 0, b = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, -hx, hx], [oy, dy, y0, y1], [oz, dz, -hz, hz]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue; }
    const p = (lo - o) / d, q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q));
    b = Math.min(b, Math.max(p, q));
  }
  return a <= b ? a : null;
}
