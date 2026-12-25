// Authoritative rigid bodies. The world decides what exists; this decides how loose matter moves.
import Jolt from 'jolt-physics';
import type { Id, Quat, Vec3 } from '../shared/units.ts';
import type { Link, Store, Structure, Thing } from './state.ts';
import type { Terrain } from './terrain.ts';
import { PRESETS, UPTAKE, extents, volume } from './catalog.ts';
import { GREAT, surfaces } from '../shared/works.ts';
import { standing } from '../shared/house.ts';
import { lumpsOf } from '../shared/cuts.ts';
import { add, clamp, cross, dot, len, quatInv, quatMul, rotate, scale, sub, turn, yawQuat } from './util.ts';

type J = Awaited<ReturnType<typeof Jolt>>;
type JBody = InstanceType<J['Body']>;
export const SUBSTEP = 1000 / 60;
const DT = SUBSTEP / 1000, STATIC = 0, MOVING = 1;
/** Bodies there can be at once, and tiles of ground that are kept before those that nothing moves on are given back. */
const MOST = 65_536, TILES = 600;
const RHO = 1025, G = 9.81;

export interface Rider { person: Id; assembly: Id; mass: number; pos: Vec3 }
export interface Impact { thing: Id; pos: Vec3; vel: Vec3; mass: number }
export interface Broken { link: Id; at: Vec3 }

/** Where a far place lies in the space of the engine, whose numbers are too short to be exact there. Around the middle of the world nothing is moved. */
interface Frame { key: string; x: number; y: number; z: number }
const HOME: Frame = { key: '', x: 0, y: 0, z: 0 }, NEAR = 32_768, ZONE = 16_384, EDGE = 40;

/** Half of the upright box around a thing as it lies. */
function half(t: Thing): Vec3 { const e = extents(t.shape), x = rotate(t.quat, [e[0], 0, 0]), y = rotate(t.quat, [0, e[1], 0]), z = rotate(t.quat, [0, 0, e[2]]); return [(Math.abs(x[0]) + Math.abs(y[0]) + Math.abs(z[0])) / 2, (Math.abs(x[1]) + Math.abs(y[1]) + Math.abs(z[1])) / 2, (Math.abs(x[2]) + Math.abs(y[2]) + Math.abs(z[2])) / 2]; }

/** The outermost points of a piece, few enough for one hull. */
const WAYS: Vec3[] = Array.from({ length: 96 }, (_, i) => { const y = 1 - (2 * i + 1) / 96, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function outer(all: Vec3[][]): Vec3[] { const p = all.flat(), far = new Set<Vec3>(); if (!p.length) return []; for (const u of WAYS) far.add(p.reduce((a, b) => (dot(b, u) > dot(a, u) ? b : a))); return [...far]; }
export class Physics {
  private j: J; private world: InstanceType<J['JoltInterface']>; private store: Store; private terrain: Terrain;
  private bodies = new Map<Id, JBody>();
  private idOf = new Map<number, Id>();
  /** In which order the bodies came to be. */
  private since = new Map<Id, number>(); private count = 0;
  private joints = new Map<Id, { c: InstanceType<J['HingeConstraint']>; motor?: { speed: number; torque: number } }>();
  private tiles = new Set<string>();
  private statics = new Map<Id, JBody[]>();
  private frames = new Map<string, Frame>(); private frameOf = new Map<Id, Frame>();
  private v: InstanceType<J['Vec3']>; private r: InstanceType<J['RVec3']>;
  awake = new Set<Id>();
  /** Woken by a hand or a force since the last step, and not merely by a neighbour. */
  readonly stirred = new Set<Id>();
  tide = 0;
  wind: (x: number, z: number) => Vec3 = () => [0, 0, 0];
  /** Drift of the water itself. */
  current: (x: number, z: number) => Vec3 = () => [0, 0, 0];
  gusts: { pos: Vec3; radius: number; force: Vec3; untilT: number }[] = [];

  private constructor(j: J, store: Store, terrain: Terrain) {
    this.j = j; this.store = store; this.terrain = terrain;
    const s = new j.JoltSettings();
    const pairs = new j.ObjectLayerPairFilterTable(2);
    pairs.EnableCollision(STATIC, MOVING); pairs.EnableCollision(MOVING, MOVING);
    const layers = new j.BroadPhaseLayerInterfaceTable(2, 2);
    const a = new j.BroadPhaseLayer(0), b = new j.BroadPhaseLayer(1);
    layers.MapObjectToBroadPhaseLayer(STATIC, a); layers.MapObjectToBroadPhaseLayer(MOVING, b);
    j.destroy(a); j.destroy(b);
    s.mObjectLayerPairFilter = pairs; s.mBroadPhaseLayerInterface = layers;
    s.mObjectVsBroadPhaseLayerFilter = new j.ObjectVsBroadPhaseLayerFilterTable(layers, 2, pairs, 2);
    // Everything that lies about is a body, and a large world has more than ten thousand of them, which is where the engine would stop by itself.
    s.mMaxWorkerThreads = 0; s.mMaxBodies = MOST;
    this.world = new j.JoltInterface(s);
    j.destroy(s);
    this.v = new j.Vec3(0, 0, 0); this.r = new j.RVec3(0, 0, 0);
  }
  /** The engine wakes whatever a moving body touches. The record follows those bodies too, or they would drift away from where everybody sees them. */
  private listen(): void {
    const { j } = this, l = new j.BodyActivationListenerJS(); l.OnBodyActivated = (id: number) => { const x = this.idOf.get(j.wrapPointer(id, j.BodyID).GetIndexAndSequenceNumber()); if (x) this.awake.add(x); }; l.OnBodyDeactivated = () => {};
    this.system.SetBodyActivationListener(l);
  }
  static async create(store: Store, terrain: Terrain): Promise<Physics> {
    const p = new Physics(await Jolt(), store, terrain);
    for (const st of store.t.structure.values()) p.addStructure(st);
    for (const t of store.t.thing.values()) p.sync(t.id, false);
    for (const l of store.t.link.values()) p.addLink(l);
    p.system.OptimizeBroadPhase(); p.listen();
    return p;
  }
  private get system(): InstanceType<J['PhysicsSystem']> { return this.world.GetPhysicsSystem(); }
  private get iface(): InstanceType<J['BodyInterface']> { return this.system.GetBodyInterfaceNoLock(); }
  private vec(a: Vec3): InstanceType<J['Vec3']> { this.v.Set(a[0], a[1], a[2]); return this.v; }
  private rvec(a: Vec3, f: Frame): InstanceType<J['RVec3']> { this.r.Set(a[0] - f.x, a[1] - f.y, a[2] - f.z); return this.r; }
  /** The frame a place belongs to. Every zone far out gets a spot of its own, the first ones nearest to the middle, high above or deep below everything else. */
  private frame(x: number, z: number): Frame {
    if (Math.abs(x) < NEAR && Math.abs(z) < NEAR) return HOME; const i = Math.round(x / ZONE), j = Math.round(z / ZONE), key = i + ',' + j; let f = this.frames.get(key); if (f) return f;
    const n = this.frames.size, level = Math.floor(n / 9), a = n % 9, up = (level % 2 ? -1 : 1) * (Math.floor(level / 2) + 1) * 8192, put = (k: number): number => (k === 0 ? 0 : k === 1 ? 1 : -1) * ZONE;
    f = { key, x: i * ZONE - put(a % 3), y: -up, z: j * ZONE - put(Math.floor(a / 3)) }; this.frames.set(key, f); return f;
  }
  /** Whether something has left the spot its body stands in. */
  private strayed(f: Frame, x: number, z: number): boolean {
    if (f === HOME) return Math.abs(x) > NEAR + EDGE || Math.abs(z) > NEAR + EDGE; const [i, j] = f.key.split(',').map(Number) as [number, number]; return Math.abs(x - i * ZONE) > ZONE / 2 + EDGE || Math.abs(z - j * ZONE) > ZONE / 2 + EDGE || Math.abs(x) < NEAR - EDGE && Math.abs(z) < NEAR - EDGE;
  }
  /** Whatever hangs together moves to the frame of the place it has come to, with its speed. */
  private move(id: Id): void {
    const t = this.store.t.thing.get(id)!, f = this.frame(t.pos[0], t.pos[2]), all = [id], seen = new Set(all); for (const x of all) for (const l of this.store.linksOf(x)) for (const o of [l.a, l.b]) if (o && !seen.has(o) && this.bodies.has(o)) { seen.add(o); all.push(o); }
    for (const x of all) { const b = this.bodies.get(x)!, v = this.velocity(x), a = b.IsStatic() ? undefined : b.GetAngularVelocity(), w: Vec3 = a ? [a.GetX(), a.GetY(), a.GetZ()] : [0, 0, 0], on = this.awake.has(x), was = this.stirred.has(x); this.sync(x, on, f); const c = this.bodies.get(x); if (c?.IsDynamic() && on) { c.SetLinearVelocity(this.vec(v)); c.SetAngularVelocity(this.vec(w)); } if (!was) this.stirred.delete(x); }
  }

  private boxBody(size: Vec3, pos: Vec3, q: Quat): JBody {
    const { j } = this;
    const half = new j.Vec3(size[0] / 2, size[1] / 2, size[2] / 2), f = this.frame(pos[0], pos[2]), at = new j.RVec3(pos[0] - f.x, pos[1] - f.y, pos[2] - f.z), rot = new j.Quat(...q);
    const shape = new j.BoxShape(half, Math.min(0.02, Math.min(...size) / 4));
    const s = new j.BodyCreationSettings(shape, at, rot, j.EMotionType_Static, STATIC);
    const body = this.made(this.iface.CreateBody(s));
    this.iface.AddBody(body.GetID(), j.EActivation_DontActivate);
    for (const o of [s, half, at, rot]) j.destroy(o);
    return body;
  }
  /** Walls, floors and all of a building go, before it is put up in another shape or for good. */
  dropStructure(id: Id): void { for (const b of this.statics.get(id) ?? []) { this.iface.RemoveBody(b.GetID()); this.iface.DestroyBody(b.GetID()); } this.statics.delete(id); }
  /** A building somebody thought up, as far as it stands. It may be given again whenever a room is added or falls. */
  private housed(st: Structure): void {
    this.dropStructure(st.id); if (!st.plan) return; const s = standing(st), out: JBody[] = [], q = yawQuat(st.yaw), local = (x: number, y: number, z: number): Vec3 => { const [a, b] = turn(x, z, st.yaw); return [st.pos[0] + a, st.pos[1] + y, st.pos[2] + b]; };
    for (const f of s.walls.some((w) => w.mat !== 'fence') ? [{ x0: -s.w / 2, x1: s.w / 2, z0: -s.d / 2, z1: s.d / 2, y0: 0 }] : []) out.push(this.boxBody([f.x1 - f.x0, 0.3, f.z1 - f.z0], local(0, -0.15, 0), q));
    for (const f of s.floors) if (!('axis' in f && f.axis) && f.x1 - f.x0 > 0.7 && f.z1 - f.z0 > 0.7) out.push(this.boxBody([f.x1 - f.x0, 0.2, f.z1 - f.z0], local((f.x0 + f.x1) / 2, f.y0 - 0.1, (f.z0 + f.z1) / 2), q));
    for (const w of s.walls) {
      if (w.mat === 'posts' || w.mat === 'fence') continue; const ux = (w.bx - w.ax) / w.len, uz = (w.bz - w.az) / w.len, turned = yawQuat(st.yaw + Math.atan2(-uz, ux)); let from = 0;
      for (const [a, b] of [...w.holes.filter((h) => h.kind !== 'window').map((h) => [h.a, h.b]), [w.len, w.len]] as [number, number][]) { if (a - from > 0.15) { const m = (from + a) / 2; out.push(this.boxBody([a - from, w.y1 - w.y0, 0.2], local(w.ax + ux * m, (w.y0 + w.y1) / 2, w.az + uz * m), turned)); } from = b; }
    }
    this.statics.set(st.id, out);
  }
  addStructure(st: Structure): void {
    if (st.kind === 'building') { this.housed(st); return; }
    if (['fence', 'banner', 'well', 'grave', 'pen', 'road'].includes(st.kind) || (st.built ?? 1) < 1) return;
    const out: JBody[] = [], q = yawQuat(st.yaw), local = (x: number, y: number, z: number): Vec3 => { const [a, b] = turn(x, z, st.yaw); return [st.pos[0] + a, st.pos[1] + y, st.pos[2] + b]; };
    if (GREAT.has(st.kind)) {
      if (st.kind === 'bridge') { if ((st.way ?? 1) > 0.5) out.push(this.boxBody([st.w, 0.3, st.d], local(0, -0.15, 0), q)); }
      else if (st.kind === 'rampart') out.push(this.boxBody([st.w, st.h * (1 - (st.breach ?? 0)), st.d], local(0, (st.h * (1 - (st.breach ?? 0))) / 2, 0), q));
      else out.push(this.boxBody([st.w, 0.3, st.d], local(0, -0.15, 0), q));
      if (st.kind !== 'rampart') for (const s of surfaces(st)) if (!s.axis) out.push(this.boxBody([s.x1 - s.x0, 0.2, s.z1 - s.z0], local((s.x0 + s.x1) / 2, s.y0 - 0.1, (s.z0 + s.z1) / 2), q));
      if (st.kind === 'bridge' || st.kind === 'rampart') { this.statics.set(st.id, out); return; }
    } else out.push(this.boxBody([st.w, 0.3, st.d], local(0, -0.15, 0), q));
    for (const side of st.kind === 'pier' ? [] : st.kind === 'ruin_wall' ? [0] : [0, 1, 2, 3] as const) {
      const w = side % 2 === 0 ? st.w : st.d, cuts = st.doors.filter((d) => d.side === side).map((d) => [d.offset - d.width / 2, d.offset + d.width / 2]).sort((a, b) => a[0]! - b[0]!);
      let from = -w / 2;
      for (const [a, b] of [...cuts, [w / 2, w / 2]] as [number, number][]) {
        if (a - from > 0.15) { const m = (from + a) / 2, l = a - from; out.push(side % 2 === 0 ? this.boxBody([l, st.h, 0.2], local(m, st.h / 2, side === 0 ? -st.d / 2 : st.d / 2), q) : this.boxBody([0.2, st.h, l], local(side === 1 ? st.w / 2 : -st.w / 2, st.h / 2, m), q)); }
        from = b;
      }
    }
    this.statics.set(st.id, out);
  }
  /** Ground near moving matter. Materialised per 64 m tile on first need. */
  private ground(x: number, z: number, f: Frame): void {
    const { j } = this, S = 64, n = 64, step = S / (n - 1);
    for (const [ox, oz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]] as const) {
      const tx = Math.floor((x + ox) / S), tz = Math.floor((z + oz) / S), k = tx + ',' + tz + (f.key && '@' + f.key);
      if (this.tiles.has(k)) continue;
      this.tiles.add(k);
      const set = new j.HeightFieldShapeSettings();
      set.mOffset.Set(tx * S - f.x, -f.y, tz * S - f.z); set.mScale.Set(step, 1, step); set.mSampleCount = n; set.mBlockSize = 4;
      set.mHeightSamples.resize(n * n);
      const data = new Float32Array(j.HEAPF32.buffer, j.getPointer(set.mHeightSamples.data()), n * n);
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) data[b * n + a] = this.terrain.height(tx * S + a * step, tz * S + b * step);
      const res = set.Create();
      const at = new j.RVec3(0, 0, 0), rot = new j.Quat(0, 0, 0, 1);
      const s = new j.BodyCreationSettings(res.Get(), at, rot, j.EMotionType_Static, STATIC);
      s.mFriction = 0.8;
      const body = this.made(this.iface.CreateBody(s));
      this.iface.AddBody(body.GetID(), j.EActivation_DontActivate);
      this.statics.set('ground' + k, [body]);
      for (const o of [s, at, rot, set]) j.destroy(o);
    }
  }
  /** Travellers touch new ground all the time. Tiles far from everything that moves go, and come back when something stirs there. */
  private thin(): void {
    const S = 64, keep = new Set<string>(); for (const id of this.awake) { const t = this.store.t.thing.get(id), f = this.frameOf.get(id); if (t && f) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) keep.add(Math.floor(t.pos[0] / S) + a + ',' + (Math.floor(t.pos[2] / S) + b) + (f.key && '@' + f.key)); }
    for (const k of this.tiles) if (!keep.has(k)) { for (const b of this.statics.get('ground' + k) ?? []) { this.iface.RemoveBody(b.GetID()); this.iface.DestroyBody(b.GetID()); } this.statics.delete('ground' + k); this.tiles.delete(k); }
  }
  /** The engine hands out nothing when it is full, and every use of nothing ends in a crash far from here. */
  private made(b: JBody): JBody { if (!this.j.getPointer(b)) throw new Error('No room for another body, there are ' + this.system.GetNumBodies() + '.'); return b; }
  regrade(x: number, z: number): void {
    const f = this.frame(x, z), k = Math.floor(x / 64) + ',' + Math.floor(z / 64) + (f.key && '@' + f.key);
    for (const b of this.statics.get('ground' + k) ?? []) { this.iface.RemoveBody(b.GetID()); this.iface.DestroyBody(b.GetID()); }
    this.statics.delete('ground' + k); this.tiles.delete(k); this.ground(x, z, f);
  }

  private block(e: Vec3): InstanceType<J['Shape']> { const { j } = this, half = new j.Vec3(Math.max(e[0], 0.01) / 2, Math.max(e[1], 0.01) / 2, Math.max(e[2], 0.01) / 2), s = new j.BoxShape(half, Math.min(0.01, Math.min(...e) / 5)); j.destroy(half); return s; }
  /** A body out of convex lumps, or nothing if the engine cannot use them. Whoever gets it has to release it. */
  private lumped(solid: Vec3[][]): InstanceType<J['Shape']> | undefined {
    if (!solid.length || solid.some((p) => p.length < 4)) return undefined;
    const { j } = this, all = new j.StaticCompoundShapeSettings(), zero = new j.Vec3(0, 0, 0), still = new j.Quat(0, 0, 0, 1), one = new j.Vec3(0, 0, 0); let only: InstanceType<J['ConvexHullShapeSettings']> | undefined;
    for (const p of solid) { const h = new j.ConvexHullShapeSettings(); let thin = Infinity; for (const k of [0, 1, 2] as const) { const l = p.map((q) => q[k]); thin = Math.min(thin, Math.max(...l) - Math.min(...l)); } for (const q of p) { one.Set(q[0], q[1], q[2]); h.mPoints.push_back(one); } h.mMaxConvexRadius = Math.min(0.002, thin / 10); if (solid.length === 1) only = h; else all.AddShapeShapeSettings(zero, still, h, 0); }
    const made = only ? only.Create() : all.Create(), shape = made.HasError() ? undefined : made.Get(); shape?.AddRef(); if (only) j.destroy(only); for (const o of [all, zero, still, one]) j.destroy(o); return shape;
  }
  /** Loose pieces with many lumps that keep them all, and those that got one plain hull instead. */
  private fine = new Map<Id, number>();
  private plain = new Set<Id>();
  /** Holes and teeth matter where a piece is fastened or alone. A heap of loose ones would cost more than everything else that moves, so there each is one hull. */
  private detail(t: Thing, all: Vec3[][]): Vec3[][] {
    if (all.length <= 4) return all; const held = !!t.fixed || this.store.linksOf(t.id).some((l) => l.kind !== 'wire');
    let near = all.length; for (const [id, n] of this.fine) { const o = this.store.t.thing.get(id); if (o && Math.hypot(o.pos[0] - t.pos[0], o.pos[1] - t.pos[1], o.pos[2] - t.pos[2]) < 2) near += n; }
    if (near <= (held ? 600 : 120)) { this.fine.set(t.id, all.length); return all; }
    // A fastened one may stand between the teeth of the next. Its thickest lump never reaches further than the piece itself.
    if (held) { const wide = (p: Vec3[]): number => [0, 1, 2].reduce((n, k) => { const l = p.map((q) => q[k]!); return n * (Math.max(...l) - Math.min(...l)); }, 1); return [all.reduce((a, b) => (wide(b) > wide(a) ? b : a))]; }
    this.plain.add(t.id); return [outer(all)];
  }
  /** Make the simulated body match the record: created, moved, removed or reshaped. */
  sync(id: Id, wake = true, into?: Frame): void {
    const t = this.store.t.thing.get(id);
    this.remove(id);
    if (!t || t.gone || t.held || t.inside) return;
    const { j } = this, e = extents(t.shape);
    const turnIn = new j.Quat(0, 0, -Math.SQRT1_2, Math.SQRT1_2), zero = new j.Vec3(0, 0, 0);
    let shape: InstanceType<J['Shape']>, own = false;
    if (t.shape.type === 'cylinder') { const inner = new j.CylinderShapeSettings(t.shape.length / 2, t.shape.radius, Math.min(0.01, t.shape.radius / 4)), outer = new j.RotatedTranslatedShapeSettings(zero, turnIn, inner), made = outer.Create(); if (made.HasError()) throw new Error('Shape refused: ' + made.GetError().c_str()); shape = made.Get(); shape.AddRef(); own = true; j.destroy(outer); }
    else if (t.shape.type === 'sphere') shape = new j.SphereShape(t.shape.radius);
    else if (t.shape.worked) {
      const all = lumpsOf(t.shape.size, t.shape.worked), made = this.lumped(this.detail(t, all)) ?? this.lumped([outer(all)]);
      if (made) { shape = made; own = true; } else shape = this.block(e);
    } else shape = this.block(e);
    const f = into ?? this.frame(t.pos[0], t.pos[2]), at = new j.RVec3(t.pos[0] - f.x, t.pos[1] - f.y, t.pos[2] - f.z), rot = new j.Quat(...t.quat); this.frameOf.set(id, f);
    const s = new j.BodyCreationSettings(shape, at, rot, t.fixed ? j.EMotionType_Static : j.EMotionType_Dynamic, t.fixed ? STATIC : MOVING);
    // Thin things thrown hard would otherwise pass through the ground between two steps.
    s.mMotionQuality = j.EMotionQuality_LinearCast; s.mFriction = 0.6; s.mRestitution = 0.08; s.mLinearDamping = 0.05; s.mAngularDamping = 0.08;
    if (!t.fixed) { s.mOverrideMassProperties = j.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = Math.max(0.05, t.mass * (1 + t.wet * UPTAKE[t.material])); }
    const body = this.made(this.iface.CreateBody(s));
    if (!t.fixed && wake) this.ground(t.pos[0], t.pos[2], f);
    this.iface.AddBody(body.GetID(), wake && !t.fixed ? j.EActivation_Activate : j.EActivation_DontActivate);
    this.bodies.set(id, body); this.since.set(id, ++this.count); this.idOf.set(body.GetID().GetIndexAndSequenceNumber(), id);
    if (wake && !t.fixed) { this.awake.add(id); this.stirred.add(id); }
    for (const o of [s, at, rot, turnIn, zero]) j.destroy(o);
    if (own) shape.Release();
    for (const l of this.store.linksOf(id)) this.addLink(l);
  }
  private remove(id: Id): void {
    const b = this.bodies.get(id);
    if (!b) return;
    for (const l of this.store.linksOf(id)) this.dropLink(l.id);
    this.idOf.delete(b.GetID().GetIndexAndSequenceNumber());
    this.iface.RemoveBody(b.GetID()); this.iface.DestroyBody(b.GetID());
    this.bodies.delete(id); this.fine.delete(id); this.plain.delete(id); this.frameOf.delete(id); this.since.delete(id); this.awake.delete(id);
  }
  /** Whatever is fastened together wakes together. */
  wake(id: Id): void {
    const due = [id], seen = new Set(due);
    while (due.length) {
      const x = due.pop()!, b = this.bodies.get(x), t = this.store.t.thing.get(x); if (!b || !t || t.fixed) continue;
      this.ground(t.pos[0], t.pos[2], this.frameOf.get(x)!); this.iface.ActivateBody(b.GetID()); this.awake.add(x); this.stirred.add(x);
      for (const k of this.joints.keys()) { const l = this.store.t.link.get(k); if (!l?.b || l.a !== x && l.b !== x) continue; const o = l.a === x ? l.b : l.a; if (!seen.has(o)) { seen.add(o); if (!this.awake.has(o)) due.push(o); } }
    }
  }
  /** Let a quiet body rest where it is until something touches it. */
  rest(id: Id): void { const b = this.bodies.get(id); if (b?.IsDynamic()) this.iface.DeactivateBody(b.GetID()); this.awake.delete(id); }
  wakeNear(p: Vec3, radius: number): void { for (const t of this.store.near.round(p, radius).things.filter((x) => !x.inside && !x.fixed && this.bodies.has(x.id)).sort((a, b) => this.since.get(a.id)! - this.since.get(b.id)!)) this.wake(t.id); }

  /** Something was taken away from here. Whatever lay on it or leaned against it gives way, and nothing else has a reason to stir. */
  release(t: Thing, was: Vec3): void {
    const a = half(t); for (const o of this.store.near.round(was, Math.hypot(a[0], a[2]) + 2.5).things.filter((o) => {
      if (o.inside || o.fixed || o.id === t.id || !this.bodies.has(o.id)) return false; const b = half(o); return o.pos[1] + b[1] > was[1] && o.pos[1] - b[1] < was[1] + a[1] + 0.08 && Math.abs(o.pos[0] - was[0]) < a[0] + b[0] + 0.05 && Math.abs(o.pos[2] - was[2]) < a[2] + b[2] + 0.05;
    }).sort((x, y) => this.since.get(x.id)! - this.since.get(y.id)!)) this.wake(o.id);
  }

  addLink(l: Link): void {
    if (l.kind === 'wire' || this.joints.has(l.id)) return;
    // What gets fastened needs its holes back.
    for (const x of [l.a, l.b]) if (x && this.plain.has(x)) this.sync(x, this.awake.has(x), this.frameOf.get(x)); if (this.joints.has(l.id)) return;
    const a = this.bodies.get(l.a), b = l.b ? this.bodies.get(l.b) : undefined, ta = this.store.t.thing.get(l.a);
    const f = this.frameOf.get(l.a); if (!a || !ta || !f || (l.b && (!b || this.frameOf.get(l.b) !== f))) return;
    const { j } = this;
    const s = new j.HingeConstraintSettings();
    const p1 = add(ta.pos, rotate(ta.quat, l.pa));
    let axis: Vec3 = l.axis ? rotate(ta.quat, l.axis) : [0, 1, 0];
    const len_ = len(axis) || 1; axis = scale(axis, 1 / len_);
    const n = Math.abs(axis[1]) < 0.9 ? cross(axis, [0, 1, 0]) : cross(axis, [1, 0, 0]);
    const nn = scale(n, 1 / (len(n) || 1));
    s.mPoint1 = this.rvec(p1, f); s.mPoint2 = this.rvec(p1, f);
    s.mHingeAxis1 = this.vec(axis); s.mHingeAxis2 = this.vec(axis); s.mNormalAxis1 = this.vec(nn); s.mNormalAxis2 = this.vec(nn);
    if (l.kind !== 'pivot') { s.mLimitsMin = 0; s.mLimitsMax = 0; } else s.mMaxFrictionTorque = 0.4;
    // A wheel on a thin axle weighs more than what carries it. Such joints need more passes before they hold.
    if ([l.a, l.b].some((x) => { const w = x && this.store.t.thing.get(x)?.shape; return w && w.type === 'box' && !!w.worked; })) { s.mNumVelocityStepsOverride = 40; s.mNumPositionStepsOverride = 12; }
    const c = j.castObject(s.Create(a, b ?? this.fixedWorld()), j.HingeConstraint);
    c.AddRef();
    this.system.AddConstraint(c);
    this.joints.set(l.id, { c });
    j.destroy(s); this.fitted(l.a);
  }
  private groups = 0;
  /** An axle lies in the hole of its wheel. Worked pieces would jam there, so a pair with a pin inside both or a pivot between them does not push against each other. Pieces that only stand against each other do. */
  private fitted(id: Id): void {
    const { j } = this, all = [id], pairs: [Id, Id][] = [], within = (x: Id, p: Vec3): boolean => { const t = this.store.t.thing.get(x), e = t && extents(t.shape); return !!e && p.every((v, i) => Math.abs(v) < e[i]! / 2 - 0.003); }; for (const x of all) for (const l of this.store.linksOf(x)) { if (!l.b || !this.joints.has(l.id)) continue; const o = l.a === x ? l.b : l.a; if (l.a === x && (l.kind === 'pivot' || (within(l.a, l.pa) && within(l.b, l.pb)))) pairs.push([x, o]); if (!all.includes(o)) all.push(o); }
    const made = (x: Id): boolean => { const s = this.store.t.thing.get(x)?.shape; return s?.type === 'box' && !!s.worked; }; if (!all.some(made)) return;
    const table = new j.GroupFilterTable(all.length), group = ++this.groups; for (const [a, b] of pairs) if (made(a) || made(b)) table.DisableCollision(all.indexOf(a), all.indexOf(b));
    all.forEach((x, i) => { const b = this.bodies.get(x); if (!b) return; const g = new j.CollisionGroup(table, group, i); this.iface.SetCollisionGroup(b.GetID(), g); j.destroy(g); });
  }
  private anchor?: JBody;
  private fixedWorld(): JBody { return (this.anchor ??= this.boxBody([0.1, 0.1, 0.1], [0, -200, 0], [0, 0, 0, 1])); }
  dropLink(id: Id): void { const l = this.joints.get(id); if (!l) return; this.system.RemoveConstraint(l.c); l.c.Release(); this.joints.delete(id); const k = this.store.t.link.get(id); if (k) { this.fitted(k.a); if (k.b) this.fitted(k.b); } }
  /** Limited torque on a pivot. The mount and the load decide the actual speed. */
  drive(id: Id, speed: number, torque: number): void {
    const l = this.joints.get(id);
    if (!l) return;
    if (!torque) { if (l.motor) { l.c.SetMotorState(this.j.EMotorState_Off); delete l.motor; } return; }
    const m = l.c.GetMotorSettings();
    m.mMinTorqueLimit = -torque; m.mMaxTorqueLimit = torque;
    l.c.SetMotorState(this.j.EMotorState_Velocity); l.c.SetTargetAngularVelocity(speed); l.motor = { speed, torque };
    const r = this.store.t.link.get(id); if (r) { this.wake(r.a); if (r.b) this.wake(r.b); }
  }
  /** Electrical work done by a driven pivot in the last substep, in joules. */
  work(id: Id): number { const l = this.joints.get(id); return l?.motor ? Math.abs(l.c.GetTotalLambdaMotor() * l.motor.speed) : 0; }
  push(id: Id, impulse: Vec3, at?: Vec3): void {
    const b = this.bodies.get(id);
    if (!b || !b.IsDynamic()) return;
    this.wake(id);
    if (at) b.AddImpulse(this.vec(impulse), this.rvec(at, this.frameOf.get(id)!)); else b.AddImpulse(this.vec(impulse));
  }
  velocity(id: Id): Vec3 { const b = this.bodies.get(id); if (!b || b.IsStatic()) return [0, 0, 0]; const v = b.GetLinearVelocity(); return [v.GetX(), v.GetY(), v.GetZ()]; }
  setVelocity(id: Id, v: Vec3): void { const b = this.bodies.get(id); if (b?.IsDynamic()) { this.wake(id); b.SetLinearVelocity(this.vec(v)); } }

  private forces(id: Id, t: Thing, b: JBody, nowT: number): void {
    const home = this.frameOf.get(id)!, e = extents(t.shape), vol = volume(t.shape) * (PRESETS[t.model].upright && t.shape.type === 'cylinder' ? 1 : 1);
    const lv = b.GetLinearVelocity(), v: Vec3 = [lv.GetX(), lv.GetY(), lv.GetZ()];
    const av = b.GetAngularVelocity(), w: Vec3 = [av.GetX(), av.GetY(), av.GetZ()];
    const reach = Math.max(...e) / 2;
    const water = this.terrain.level(t.pos[0], t.pos[2]) || this.tide;
    if (t.pos[1] - reach < water && this.terrain.height(t.pos[0], t.pos[2]) < water) {
      // Eight sample cells carry displaced volume and flat-plate drag, so tilt, thrust and stability come from geometry.
      const axes: Vec3[] = [rotate(t.quat, [1, 0, 0]), rotate(t.quat, [0, 1, 0]), rotate(t.quat, [0, 0, 1])];
      const area = [e[1] * e[2], e[0] * e[2], e[0] * e[1]];
      const half = (Math.abs(axes[0]![1]) * e[0] + Math.abs(axes[1]![1]) * e[1] + Math.abs(axes[2]![1]) * e[2]) / 4 || 0.01;
      const m = Math.max(0.05, t.mass), stream = this.current(t.pos[0], t.pos[2]);
      for (let i = 0; i < 8; i++) {
        const o = rotate(t.quat, [(i & 1 ? 1 : -1) * e[0] / 4, (i & 2 ? 1 : -1) * e[1] / 4, (i & 4 ? 1 : -1) * e[2] / 4]);
        const p = add(t.pos, o), under = clamp((water - p[1]) / (2 * half) + 0.5, 0, 1);
        if (!under) continue;
        const pv = sub(add(v, cross(w, o)), stream);
        let f: Vec3 = [0, (RHO * G * vol * under) / 8, 0];
        for (let k = 0; k < 3; k++) {
          const vn = dot(pv, axes[k]!);
          const mag = clamp(0.5 * RHO * 1.15 * (area[k]! / 8) * under * Math.abs(vn) + 0.8 * m / 8, 0, (0.45 * m) / 8 / DT);
          f = add(f, scale(axes[k]!, -vn * mag));
        }
        b.AddForce(this.vec(f), this.rvec(p, home));
      }
    }
    if (t.pos[1] + reach > water) {
      const wind = this.wind(t.pos[0], t.pos[2]), rel = sub(wind, v);
      let f: Vec3 = [0, 0, 0];
      for (const [k, a] of [[[1, 0, 0], e[1] * e[2]], [[0, 1, 0], e[0] * e[2]], [[0, 0, 1], e[0] * e[1]]] as [Vec3, number][]) { const n = rotate(t.quat, k), vn = dot(rel, n); f = add(f, scale(n, 0.5 * 1.225 * 1.2 * a * Math.abs(vn) * vn)); }
      for (const g of this.gusts) if (g.untilT > nowT && Math.hypot(g.pos[0] - t.pos[0], g.pos[2] - t.pos[2]) < g.radius) f = add(f, scale(g.force, e[0] * e[1] + e[1] * e[2]));
      if (len(f) > 0.02 * t.mass) b.AddForce(this.vec(f));
    }
  }

  /** One fixed substep. Returns joints that failed and fast bodies for contact checks. */
  step(nowT: number, riders: Rider[]): { broken: Broken[]; fast: Impact[]; moved: Id[] } {
    for (const id of this.awake) { const t = this.store.t.thing.get(id), b = this.bodies.get(id); if (t && b) this.forces(id, t, b, nowT); }
    for (const r of riders) { const b = this.bodies.get(r.assembly); if (b?.IsActive()) b.AddForce(this.vec([0, -r.mass * G, 0]), this.rvec(r.pos, this.frameOf.get(r.assembly)!)); }
    this.world.Step(DT, 1);
    const fast: Impact[] = [], moved: Id[] = [], broken: Broken[] = [], strays: Id[] = [];
    for (const id of [...this.awake]) {
      const t = this.store.t.thing.get(id), b = this.bodies.get(id);
      if (!t || !b) { this.awake.delete(id); continue; }
      const p = b.GetPosition(), q = b.GetRotation(), f = this.frameOf.get(id)!;
      t.pos = [p.GetX() + f.x, p.GetY() + f.y, p.GetZ() + f.z]; t.quat = [q.GetX(), q.GetY(), q.GetZ(), q.GetW()];
      const floor = this.terrain.height(t.pos[0], t.pos[2]); if (t.pos[1] < floor - 0.25 && !t.fixed) { const e = extents(t.shape), up = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).reduce((n, k, i) => n + Math.abs(rotate(t.quat, k)[1]) * e[i]! / 2, 0); t.pos = [t.pos[0], floor + Math.min(up, 0.6) + 0.02, t.pos[2]]; this.iface.SetPosition(b.GetID(), this.rvec(t.pos, f), this.j.EActivation_Activate); b.SetLinearVelocity(this.vec([0, 0, 0])); }
      moved.push(id);
      if (!b.IsActive()) { this.awake.delete(id); continue; }
      const v = b.GetLinearVelocity(), vel: Vec3 = [v.GetX(), v.GetY(), v.GetZ()];
      if (len(vel) > 1.8) fast.push({ thing: id, pos: t.pos, vel, mass: t.mass });
      if ((nowT / SUBSTEP) % 30 < 1) { if (this.strayed(f, t.pos[0], t.pos[2])) strays.push(id); else this.ground(t.pos[0], t.pos[2], f); }
    }
    for (const id of strays) if (this.bodies.has(id) && this.strayed(this.frameOf.get(id)!, this.store.t.thing.get(id)!.pos[0], this.store.t.thing.get(id)!.pos[2])) this.move(id);
    if (this.tiles.size > TILES && (nowT / SUBSTEP) % 30 < 1) this.thin();
    for (const [id, l] of this.joints) {
      const r = this.store.t.link.get(id);
      if (!r || !(this.awake.has(r.a) || (r.b && this.awake.has(r.b)))) continue;
      const f = l.c.GetTotalLambdaPosition();
      const load = Math.hypot(f.GetX(), f.GetY(), f.GetZ()) / DT;
      const limit = r.strength * (1 - 0.6 * r.wear) * (r.boost && r.boost.untilT > nowT ? r.boost.factor : 1);
      r.strain = clamp(r.strain * 0.9 + 0.1 * (load / limit), 0, 1.5);
      if (r.kind === 'lashing' && r.strain > 0.6) r.wear = Math.min(1, r.wear + 0.00002 * r.strain);
      if (r.strain > 1) { const t = this.store.t.thing.get(r.a)!; broken.push({ link: id, at: add(t.pos, rotate(t.quat, r.pa)) }); }
    }
    return { broken, fast, moved };
  }
  angle(id: Id): number { return this.joints.get(id)?.c.GetCurrentAngle() ?? 0; }
  spin(id: Id): number { const l = this.joints.get(id); if (!l) return 0; const r = this.store.t.link.get(id)!; const w = (x: Id | null): Vec3 => { const b = x ? this.bodies.get(x) : undefined; if (!b || b.IsStatic()) return [0, 0, 0]; const a = b.GetAngularVelocity(); return [a.GetX(), a.GetY(), a.GetZ()]; }; const t = this.store.t.thing.get(r.a)!; return dot(sub(w(r.b), w(r.a)), rotate(t.quat, r.axis ?? [0, 1, 0])); }
  relative(a: Thing, b: Thing): { pos: Vec3; quat: Quat } { const i = quatInv(a.quat); return { pos: rotate(i, sub(b.pos, a.pos)), quat: quatMul(i, b.quat) }; }
}