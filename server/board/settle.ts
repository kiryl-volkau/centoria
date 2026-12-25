// Tools for laying out a settlement: level the ground first, then raise walls, then furnish. Generic, never tied to one board.
import type { Id, Vec3 } from '../../shared/units.ts';
import { DAY } from '../../shared/units.ts';
import { COVER, type ThingModel } from '../../shared/scene.ts';
import { PRESETS } from '../catalog.ts';
import { MUSIC } from '../music-switch.ts';
import { CROPS, makeThing, rise, type Board } from '../found.ts';
import type { Meta, Plant, Store, Structure, Thing } from '../state.ts';
import type { Pad, Terrain } from '../terrain.ts';
import { add, chance, clamp, hash, quatInv, rotate, sub, turn, yawQuat, yawTowards } from '../util.ts';

export interface Anchor { pos: Vec3; inside?: Id; container?: Id }
type Site = Board['sites'][number];
type Folk = Board['people'][number];
type Extra = Partial<Thing> & { up?: number; turn?: number; anchor?: string };
type Plan = Pick<Structure, 'kind' | 'w' | 'd' | 'h' | 'roof' | 'wall'> & Partial<Structure>;
/** Where a dwelling stands. Its size follows from the household. */
export interface Slot { house: string; at: [number, number]; to: [number, number]; roof: Structure['roof']; empty: string }

const FIBRE = { special: { kind: 'fibre', data: {} }, portions: 8, name: 'a bundle of flax fibre' };
/** Portions a village holds at founding for every person: thirteen days at three a day. */
export const RESERVE = 39;
/** What is set into the ground where people build that way. */
const SUNK = new Set<Structure['kind']>(['house', 'hall', 'school', 'kitchen', 'smithy', 'library']);
const OPENGROUND = new Set<Structure['kind']>(['well', 'banner', 'ruin_wall', 'grave', 'pier']);

export class Settler {
  readonly store: Store; readonly terrain: Terrain; readonly board: Board; readonly seed: string; readonly s: Site; readonly id: Id;
  readonly anchors: Map<string, Anchor>;
  /** Who sleeps where. */
  readonly beds: Map<Id, Id>;
  private meta: Meta; private n = 0; private pads = new Map<Id, Pad>(); private waiting: Structure[] = [];

  constructor(o: { store: Store; terrain: Terrain; board: Board; site: Site; anchors: Map<string, Anchor>; beds: Map<Id, Id> }) {
    this.store = o.store; this.terrain = o.terrain; this.board = o.board; this.seed = o.board.seed; this.s = o.site; this.id = o.site.id; this.anchors = o.anchors; this.beds = o.beds; this.meta = o.store.meta;
  }

  // ---------------------------------------------------------------- ground
  /** From the plan to the land and back. A plan may lie turned. */
  private spot(dx: number, dz: number): [number, number] { const t = this.s.turned, [x, z] = t ? turn(dx, dz, t) : [dx, dz]; return [this.s.x + x, this.s.z + z]; }
  private own(x: number, z: number): [number, number] { const t = this.s.turned, a = x - this.s.x, b = z - this.s.z; return t ? turn(a, b, -t) : [a, b]; }
  private pad(p: Pad): Pad { this.terrain.addPad(p); this.meta.geo.pads.push(p); return p; }
  /** Plan a building. Its floor is final only after settle(). */
  build(name: string, dx: number, dz: number, turned: number, spec: Plan & { beside?: Structure }): Structure {
    const { beside, ...rest } = spec, { s } = this, [x, z] = this.spot(dx, dz), yaw = turned + (s.turned ?? 0), sunk = s.features?.includes('sunk') && SUNK.has(spec.kind) && spec.wall !== 'open' && !beside, h = beside ? this.pads.get(beside.id)?.h : sunk ? Math.max(1.1, this.terrain.height(x, z) - 1) : undefined;
    if (!OPENGROUND.has(spec.kind)) {
      const yard = sunk ? 1 : spec.kind === 'fence' || spec.kind === 'pen' ? 1.2 : 3;
      this.pads.set(this.id + '.' + name, this.pad({ x, z, w: spec.w + yard, d: spec.d + yard, yaw, blend: sunk ? 1.8 : 4, ...(h !== undefined ? { h } : {}) }));
      // A gentle way down to every door of a house that is set into the ground.
      if (sunk) for (const d of spec.doors ?? []) { const side = d.side % 2 === 0, out = (side ? spec.d : spec.w) / 2 + 1.6, [ox, oz] = side ? turn(d.offset, d.side ? out : -out, yaw) : turn(d.side === 1 ? out : -out, d.offset, yaw); this.pad({ x: x + ox, z: z + oz, w: 2.4, d: 2.4, yaw, h: h!, blend: 5 }); }
    }
    const st: Structure = {
      id: this.id + '.' + name, island: this.id, name, pos: [x, 0, z], yaw, style: s.style === 'ruin' ? 'ruin' : s.style === 'terrace' ? 'terrace' : 'pine',
      doors: [], windows: [], wear: s.style === 'ruin' ? 0.75 : 0.06 + 0.14 * chance(this.seed, this.id, name, 'wear'), ...rest,
    };
    st.doors = st.doors.map((d, i) => ({ ...d, id: st.id + '.door' + (i + 1) }));
    this.waiting.push(st);
    return st;
  }
  /** Level a small patch so that furniture and stacks stand flat. */
  level(dx: number, dz: number, w: number, d: number, yaw = 0): void { const [x, z] = this.spot(dx, dz); this.pad({ x, z, w, d, yaw: yaw + (this.s.turned ?? 0), blend: 3 }); }
  /** Give every planned building its floor. Floors go last, so no neighbour's slope reaches into a room. */
  settle(): void {
    for (const st of this.waiting) { const p = this.pads.get(st.id); if (p) this.pad({ x: p.x, z: p.z, w: st.w + 1.2, d: st.d + 1.2, yaw: p.yaw, h: p.h!, blend: 0.9, cover: st.kind === 'fence' ? COVER.soil : st.id.endsWith('.ring') ? COVER.sand : st.kind === 'pen' ? COVER.meadow : st.wall === 'open' && st.roof === 'none' ? COVER.path : COVER.floor }); }
    for (const st of this.waiting) {
      st.pos[1] = this.terrain.height(st.pos[0], st.pos[2]) + (['fence', 'pen', 'well', 'banner', 'grave'].includes(st.kind) ? 0 : 0.06);
      this.store.put('structure', st); this.anchors.set(st.id, { pos: st.pos, inside: st.id });
    }
    this.waiting = [];
  }
  path(width: number, ...pts: [number, number][]): void { const p = { width, points: pts.map(([x, z]): [number, number] => this.spot(x, z)) }; this.terrain.addPath(p); this.meta.geo.paths.push(p); }
  /** A point outside a door, in the settlement's own coordinates. */
  door(st: Structure, out = 1.3, i = 0): [number, number] {
    const d = st.doors[i]!, n: [number, number] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as [number, number][])[d.side]!, half = (d.side % 2 === 0 ? st.d : st.w) / 2 + out;
    const [x, z] = d.side % 2 === 0 ? turn(d.offset, n[1] * half, st.yaw) : turn(n[0] * half, d.offset, st.yaw);
    return this.own(st.pos[0] + x, st.pos[2] + z);
  }
  /** Yaw that turns a front towards a point. */
  face(from: [number, number], to: [number, number]): number { return yawTowards(to[0] - from[0], to[1] - from[1]); }
  /** First water along a bearing, as a distance from the centre. */
  shore(bearing: number): number { const { s } = this; for (let r = 25; r < s.radius * 1.4; r += 0.5) if (this.terrain.height(s.x + Math.sin(bearing) * r, s.z - Math.cos(bearing) * r) < 0) return r; return s.radius; }
  /** In endless land the water may be a lake or a stream at any height, or too far off for a landing. */
  private inland(bearing: number): { r: number; level: number; d: number } | undefined {
    const { s, terrain } = this, wet = (r: number): number | undefined => { const x = s.x + Math.sin(bearing) * r, z = s.z - Math.cos(bearing) * r, l = terrain.level(x, z); return terrain.height(x, z) < l - 0.12 ? l : undefined; };
    for (let r = 60; r < 240; r += 0.5) { const level = wet(r); if (level === undefined) continue; let over = r; while (over < r + 24 && wet(over) !== undefined) over += 0.5; return { r, level, d: clamp((over - r) / 2 + 4, 6, 15) }; } return undefined;
  }
  /** A landing place over a low bank, so that its deck is ordinary ground to stand on. Returns where the way to it ends, or nothing where no water is near. */
  pier(name: string, bearing: number): { st: Structure; at: [number, number] } | undefined {
    const near = this.s.on === undefined ? undefined : this.inland(bearing); if (this.s.on !== undefined && !near) return undefined;
    const r = near?.r ?? this.shore(bearing), w = 2.6, d = near?.d ?? 15, c = r + d / 2 - 3, x = this.s.x + Math.sin(bearing) * c, z = this.s.z - Math.cos(bearing) * c, yaw = -bearing;
    this.pad({ x, z, w: w + 0.4, d: d + 0.4, yaw, h: 0.88 + (near?.level ?? 0), blend: 3 });
    const st = this.build('pier', ...this.own(x, z), yaw - (this.s.turned ?? 0), { kind: 'pier', name, w, d, h: 0.4, roof: 'none', wall: 'open', doors: [{ id: '', side: 2, offset: 0, width: w, open: true }] });
    st.wear = 0.3;
    return { st, at: this.own(this.s.x + Math.sin(bearing) * (r - 4), this.s.z - Math.cos(bearing) * (r - 4)) };
  }

  // ---------------------------------------------------------------- things
  thing(model: ThingModel, at: Vec3, extra: Partial<Thing> = {}): Thing { return this.store.put('thing', makeThing(extra.id ?? 'th_' + hash(this.seed, this.id, model, ++this.n).toString(36) + this.n, model, at, extra)); }
  /** Put a thing at a local point of a structure. up is the surface height above its floor. */
  put(st: Structure, model: ThingModel, lx: number, lz: number, extra: Extra = {}): Thing { return this.set(st, model, lx, lz, extra, ['fence', 'pen'].includes(st.kind)); }
  /** The same, but on the ground just outside the walls. */
  yard(st: Structure, model: ThingModel, lx: number, lz: number, extra: Extra = {}): Thing { return this.set(st, model, lx, lz, extra, true); }
  private set(st: Structure, model: ThingModel, lx: number, lz: number, extra: Extra, outside: boolean): Thing {
    const { up = 0, turn: t = 0, anchor, ...rest } = extra, [ox, oz] = turn(lx, lz, st.yaw), x = st.pos[0] + ox, z = st.pos[2] + oz;
    const made = this.thing(model, [x, (outside ? this.terrain.height(x, z) : st.pos[1]) + up + rise({ shape: rest.shape ?? PRESETS[model].shape, model }), z], { ...(st.household ? { household: st.household } : {}), ...rest });
    if (!PRESETS[model].upright) made.quat = yawQuat(st.yaw + t);
    if (anchor) this.anchors.set(this.id + '.' + anchor, { pos: made.pos, ...(outside ? {} : { inside: st.id }), ...(made.holds ? { container: made.id } : {}) });
    return made;
  }
  into(box: Thing, model: ThingModel, extra: Partial<Thing> = {}): Thing { return this.thing(model, [...box.pos], { ...(box.household ? { household: box.household } : {}), ...extra, inside: box.id }); }
  outdoors(model: ThingModel, dx: number, dz: number, extra: Extra & { yaw?: number } = {}): Thing {
    const { up = 0, yaw = 0, anchor, turn: _t, ...rest } = extra, [x, z] = this.spot(dx, dz), shape = rest.shape ?? PRESETS[model].shape;
    const made = this.thing(model, [x, this.terrain.height(x, z) + up + rise({ shape, model }), z], rest);
    if (!PRESETS[model].upright) made.quat = yawQuat(yaw + (this.s.turned ?? 0));
    if (anchor) this.anchors.set(this.id + '.' + anchor, { pos: made.pos, ...(made.holds ? { container: made.id } : {}) });
    return made;
  }
  plant(kind: Plant['kind'], dx: number, dz: number, growth: number, extra: Partial<Plant> = {}): Plant {
    const n = ++this.n, [x, z] = this.spot(dx, dz), c = CROPS[kind];
    return this.store.put('plant', {
      id: 'pl_' + hash(this.seed, this.id, kind, n).toString(36) + n, kind, island: this.id, x, z, y: this.terrain.height(x, z), yaw: chance(this.seed, this.id, n, 'y') * 6.28, scale: 0.75 + 0.5 * chance(this.seed, this.id, n, 's'),
      growth, ripe: growth >= 1 && !!c, plantedT: 0, ripeT: 0, yields: c?.yields ?? 0, ...(c && growth < 1 ? { ripeT: Math.round((1 - growth) * c.days * DAY), plantedT: Math.round(-growth * c.days * DAY) } : {}), ...extra,
    });
  }
  /** A stack of split wood along a wall. */
  woodpile(st: Structure, lx: number, lz: number, n: number, across = false): void {
    const low = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) { const k = i < low ? i : i - low + 0.5, o = (k - (low - 1) / 2) * 0.34; this.yard(st, 'firewood', lx + (across ? o : 0), lz + (across ? 0 : o), { up: i < low ? 0 : 0.25, turn: across ? Math.PI / 2 : 0, fuel: 8, wet: 0.05 }); }
  }
  /** Lights on posts beside the paths. */
  lanterns(...at: [number, number][]): void {
    for (const [x, z] of at) { this.outdoors('part', x, z, { name: 'a lantern post', shape: { type: 'box', size: [0.14, 1.6, 0.14] }, fixed: true }); this.outdoors('lantern', x, z, { up: 1.6, fuel: 40, fixed: true, state: { lit: 0 } }); }
  }
  seatOutside(dx: number, dz: number, to: [number, number], extra: Partial<Thing> = {}): Thing { return this.outdoors('bench', dx, dz, { yaw: this.face([dx, dz], to), ...extra }); }

  // ---------------------------------------------------------------- households
  folk(house: string): { id?: Id; name?: string; people: Folk[] } { const h = this.board.households.find((x) => x.site === this.id && x.house === house); return { ...(h ? { id: h.id, name: h.name } : {}), people: h ? this.board.people.filter((p) => p.household === h.id) : [] }; }
  /** What a household sleeps on: couples share, small ones get short beds and cots. */
  private sleepers(people: Folk[]): { model: 'bed' | 'cot'; w: number; l: number; h: number; who: Id[] }[] {
    const out: { model: 'bed' | 'cot'; w: number; l: number; h: number; who: Id[] }[] = [], done = new Set<Id>();
    const order = [...people].sort((a, b) => b.years - a.years);
    for (const p of order) {
      if (done.has(p.id) || p.years < 16) continue;
      const mate = order.find((q) => q.id !== p.id && !done.has(q.id) && (p.partners?.includes(q.id) || q.partners?.includes(p.id)));
      done.add(p.id); if (mate) done.add(mate.id);
      const bed = mate ? { model: 'bed' as const, w: 1.45, l: 2, h: 0.5, who: [p.id, mate.id] } : { model: 'bed' as const, w: 0.95, l: 2, h: 0.5, who: [p.id] };
      if (mate) out.unshift(bed); else out.push(bed);
    }
    const small = order.filter((p) => p.years < 3), young = order.filter((p) => p.years >= 3 && p.years < 16);
    out.splice(out[0]?.who.length === 2 ? 1 : out.length, 0, ...small.map((p) => ({ model: 'cot' as const, w: 0.62, l: 1.05, h: 0.4, who: [p.id] })));
    for (const p of young) out.push(p.years < 11 ? { model: 'bed', w: 0.75, l: 1.5, h: 0.42, who: [p.id] } : { model: 'bed', w: 0.85, l: 1.8, h: 0.46, who: [p.id] });
    return out;
  }
  private bedsFor(slot: Slot): ReturnType<Settler['sleepers']> {
    const { people } = this.folk(slot.house);
    return people.length ? this.sleepers(people) : [{ model: 'bed', w: 1.45, l: 2, h: 0.5, who: [] }, { model: 'cot', w: 0.62, l: 1.05, h: 0.4, who: [] }, { model: 'bed', w: 0.75, l: 1.5, h: 0.42, who: [] }];
  }
  /** Plan a dwelling large enough for whoever lives there. */
  dwelling(slot: Slot): Structure {
    const hh = this.folk(slot.house), row = this.bedsFor(slot).reduce((n, b) => n + b.w + 0.22, 0), w = clamp(Math.ceil((row + 2.4) * 5) / 5, 7, 10.4), d = hh.people.length > 3 ? 7 : 6.4;
    const st = this.build(slot.house, slot.at[0], slot.at[1], this.face(slot.at, slot.to), {
      kind: 'house', name: hh.name ?? slot.empty, w, d, h: 2.6, roof: slot.roof, wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: 0.4, width: 1.1, open: false }],
      windows: [{ side: 0, offset: -w / 2 + 1.5, lit: false }, { side: 0, offset: w / 2 - 1.5, lit: false }, { side: 1, offset: -d / 2 + 2.1, lit: false }, { side: 3, offset: d / 2 - 1.25, lit: false }],
    });
    if (hh.id) st.household = hh.id;
    return st;
  }
  /** Beds along the back wall, the hearth beside them, a table by the right window, storage on the left. */
  furnish(slot: Slot, st: Structure): void {
    const { w, d } = st, { people } = this.folk(slot.house), L = -w / 2, F = -d / 2, B = d / 2, Q = w / 2, name = slot.house, lived = people.length > 0;
    let x = L + 0.3;
    for (const b of this.bedsFor(slot)) {
      const bed = this.put(st, b.model, x + b.w / 2, B - 0.25 - b.l / 2, { shape: { type: 'box', size: [b.w, b.h, b.l] }, name: b.model === 'cot' ? 'a cot' : b.w > 1.2 ? 'a wide bed' : b.l < 1.7 ? 'a small bed' : 'a bed', ...(b.who.length === 1 ? { owner: b.who[0]! } : {}) });
      for (const p of b.who) this.beds.set(p, bed.id);
      x += b.w + 0.22;
    }
    const heads = people.filter((p) => p.years >= 1.5).length, long = heads > 3, tx = Q - (long ? 1.95 : 1.75), tz = F + 2.05, tw = long ? 1.7 : 1.2;
    this.put(st, 'table', tx, tz, { shape: { type: 'box', size: [tw, 0.74, 0.8] }, mass: long ? 28 : 22, anchor: name + '.table' });
    const seats: [number, number][] = long ? [[-0.42, 0.72], [0.42, 0.72], [-0.42, -0.72], [0.42, -0.72], [-1.15, 0], [1.15, 0]] : [[-0.9, 0], [0.9, 0], [0, 0.72], [0, -0.72]];
    for (const [a, b] of seats.slice(0, Math.max(2, heads))) this.put(st, 'stool', tx + a, tz + b);
    this.put(st, 'hearth', Q - 0.95, B - 0.5, { anchor: name + '.hearth', state: { burning: 0 } });
    this.put(st, 'pot', Q - 0.95, B - 0.5, { up: 0.9 });
    this.put(st, 'firewood', Q - 0.45, B - 1.2, { turn: Math.PI / 2, fuel: 8 }); if (lived) this.put(st, 'firewood', Q - 0.45, B - 1.2, { up: 0.25, turn: Math.PI / 2, fuel: 8 });
    const shelf = this.put(st, 'shelf', L + 0.32, F + 2.6, { turn: Math.PI / 2, shape: { type: 'box', size: [1.4, 1.8, 0.35] }, name: 'the house shelf', anchor: name + '.shelf' });
    const chest = this.put(st, 'chest', L + 1.5, F + 0.45, { anchor: name + '.chest' });
    this.put(st, 'jar', Q - 0.4, F + 0.45, { name: 'a water jar', state: { fill: 1 } });
    if (!lived) return;
    this.into(shelf, 'needle'); this.into(shelf, 'cord_reel'); for (let i = 0; i < Math.min(5, heads + 1); i++) this.into(shelf, 'bowl');
    for (let i = 0; i < people.length; i++) this.into(chest, 'blanket');
    for (let i = 0; i < Math.min(3, heads); i++) this.put(st, 'bowl', tx - tw / 2 + 0.2 + i * 0.32, tz + 0.18, { up: 0.74 });
    this.put(st, 'knife', tx + tw / 2 - 0.25, tz - 0.2, { up: 0.74 }); this.put(st, 'lantern', tx, tz - 0.18, { up: 0.74, fuel: 12 });
    this.put(st, 'broom', L + 0.22, F + 0.98, { turn: Math.PI / 2 }); this.put(st, 'bucket', Q - 0.4, F + 0.85, { state: { fill: 0 } });
    this.larder(st, Math.round(people.length * RESERVE * 0.28), Q - 0.45, tz + 1.4, 'a crate of bread and roots');
    const kids = people.filter((p) => p.years >= 1 && p.years < 11);
    kids.forEach((p, i) => this.into(chest, (['doll', 'ball', 'hoop', 'flute'] as const)[(hash(this.seed, p.id) + i) % 4]!, { owner: p.id }));
    this.woodpile(st, Q + 0.5, 0.4, 6);
    this.yard(st, 'bench', L + 1.2, F - 0.5); this.yard(st, 'barrel', Q + 0.55, F + 0.6, { name: 'a rain barrel', state: { fill: 0.8 } });
  }
  larder(st: Structure, portions: number, lx: number, lz: number, name: string, extra: Extra = {}): Thing {
    const k = clamp(Math.cbrt(portions / 90), 0.7, 1.15);
    return this.put(st, 'food', lx, lz, { name, portions, mass: 4 + portions * 0.35, shape: { type: 'box', size: [0.5 * k, 0.45 * k, 0.4 * k] }, spoilT: 40 * DAY, ...extra });
  }

  // ---------------------------------------------------------------- rooms every settlement knows
  workshop(st: Structure): void {
    const id = this.id;
    this.put(st, 'desk', -3, 1.9, { id: id + '.desk', anchor: 'workshop.desk', name: 'the desk with the computer' });
    this.put(st, 'monitor', -3, 2.0, { up: 0.75, id: id + '.screen', state: { screen: false }, owner: id });
    this.put(st, 'stool', -3, 1.15, { id: id + '.seat' });
    this.put(st, 'workbench', 2.6, -0.6, { id: id + '.bench', anchor: 'workshop.bench' });
    this.put(st, 'saw', 2.2, -0.6, { up: 0.85, id: id + '.saw', device: { kind: 'saw', wiring: 0 } });
    this.put(st, 'scale', 3.2, -0.6, { up: 0.85, id: id + '.scale' }); this.put(st, 'ruler', 2.9, -0.85, { up: 0.85, id: id + '.ruler' });
    const tools = this.put(st, 'shelf', 0.2, 2.9, { name: 'the tool shelf', anchor: 'workshop.shelf' });
    for (const m of ['axe', 'axe', 'handsaw', 'handsaw', 'hammer', 'knife', 'spade', 'hoe', 'needle', 'cord_reel', 'cord_reel', 'rope', 'rope', 'fastener', 'fastener', 'fastener'] as const) this.into(tools, m);
    const parts = this.put(st, 'crate', 3.9, 2.5, { name: 'a crate of electrical parts', anchor: 'workshop.parts' });
    const device = (model: ThingModel, extra: Partial<Thing['device']> = {}): void => { this.into(parts, model, { device: { kind: model, wiring: 0, ...extra } as never }); };
    device('controller'); device('controller');
    device('battery', { charge: 180_000, capacity: 180_000 }); device('battery', { charge: 180_000, capacity: 180_000 });
    device('generator'); for (let i = 0; i < 4; i++) this.into(parts, 'wire');
    device('switch', { on: false }); device('switch', { on: false }); device('lamp'); device('lamp'); device('light_sensor'); device('light_sensor');
    if (MUSIC.on) device('speaker');
    device('compass'); device('motor'); device('motor'); device('actuator'); device('actuator');
    this.put(st, 'stool', 1.2, 0.6);
  }
  garden(st: Structure, rows: Plant['kind'][]): void {
    rows.forEach((kind, r) => {
      const lz = -st.d / 2 + 1.1 + r * ((st.d - 2.2) / Math.max(1, rows.length - 1));
      for (let lx = -st.w / 2 + 1.7; lx <= st.w / 2 - 0.9; lx += 0.85) { const [ox, oz] = turn(lx, lz, st.yaw); this.plant(kind, ...this.own(st.pos[0] + ox, st.pos[2] + oz), clamp(0.35 + 0.9 * chance(this.seed, st.id, r, lx.toFixed(2)), 0, 1), { scale: 1 }); }
    });
  }
  storehouse(st: Structure, sorts: string[], seeds: Plant['kind'][], portions: number): void {
    const { w, d } = st, gap = (w - 1.4) / Math.max(1, sorts.length - 1);
    sorts.forEach((name, i) => this.larder(st, Math.round(portions / sorts.length), -w / 2 + 0.7 + i * gap, d / 2 - 0.6, name, i ? {} : { anchor: 'store.sacks' }));
    seeds.forEach((crop, i) => this.put(st, 'seed', -w / 2 + 0.45, -d / 2 + 0.6 + i * 0.3, { name: `a pouch of ${crop} seed`, portions: 60, special: { kind: 'seed', data: { crop } } }));
    const rack = this.put(st, 'shelf', w / 2 - 0.35, -0.2, { turn: Math.PI / 2, shape: { type: 'box', size: [1.5, 1.8, 0.35] }, name: 'the garden rack', anchor: 'store.shelf' });
    for (const m of ['hoe', 'hoe', 'spade', 'spade', 'basket', 'basket', 'bucket', 'rope'] as const) this.into(rack, m);
    this.woodpile(st, -w / 2 - 0.5, 0, 8);
  }
  school(st: Structure): void {
    this.put(st, 'slate_board', 0, 3.33, { up: 0.85, id: this.id + '.slate', anchor: 'school.board' });
    this.put(st, 'table', -2.7, 2.4, { shape: { type: 'box', size: [1.2, 0.74, 0.6] }, mass: 18, name: 'the teacher’s table', anchor: 'school.table' }); this.put(st, 'stool', -2.7, 2.95);
    for (const x of [-1.75, 1.75]) for (const z of [0.95, -0.7]) {
      this.put(st, 'table', x, z, { shape: { type: 'box', size: [1.5, 0.62, 0.5] }, mass: 14, name: 'a school table' });
      for (const o of [-0.4, 0.4]) this.put(st, 'stool', x + o, z - 0.5, { shape: { type: 'box', size: [0.36, 0.38, 0.36] } });
    }
    const books = this.put(st, 'shelf', -4.2, -0.4, { turn: Math.PI / 2, name: 'the school shelf', anchor: 'school.shelf' });
    this.into(books, 'sheet', { name: 'a stack of paper', portions: 30 }); this.into(books, 'flute');
    this.put(st, 'hearth', 3.6, 3.05, { state: { burning: 0 } }); this.put(st, 'firewood', 4.15, 2.3, { turn: Math.PI / 2, fuel: 8 }); this.put(st, 'jar', 4.15, -3.1, { name: 'a water jar', state: { fill: 1 } });
  }
  kitchen(st: Structure, portions: number): void {
    this.put(st, 'oven', -2.95, 2.15, { anchor: 'kitchen.oven', state: { burning: 0 } }); this.put(st, 'hearth', -0.9, 2.5, { anchor: 'kitchen.hearth', state: { burning: 0 } }); this.put(st, 'pot', -0.9, 2.5, { up: 0.9, name: 'the big iron pot', shape: { type: 'cylinder', radius: 0.22, length: 0.3 }, mass: 6 });
    this.put(st, 'firewood', -3.6, 1.2, { turn: Math.PI / 2, fuel: 8 }); this.put(st, 'firewood', -3.6, 1.2, { up: 0.25, turn: Math.PI / 2, fuel: 8 });
    this.put(st, 'table', 1.5, -0.4, { shape: { type: 'box', size: [2.2, 0.76, 0.85] }, mass: 40, name: 'the kitchen table', anchor: 'kitchen.table' });
    for (const [x, z] of [[-0.6, 0.72], [0.6, 0.72], [-0.6, -0.72], [0.6, -0.72]] as const) this.put(st, 'stool', 1.5 + x, -0.4 + z);
    for (let i = 0; i < 4; i++) this.put(st, 'bowl', 0.7 + i * 0.3, -0.2, { up: 0.76 }); this.put(st, 'knife', 2.2, -0.55, { up: 0.76 }); this.put(st, 'pot', 1.4, -0.58, { up: 0.76 });
    const shelf = this.put(st, 'shelf', 2.2, 2.72, { name: 'the kitchen shelf', anchor: 'kitchen.shelf' }); for (const m of ['bowl', 'bowl', 'bowl', 'pot', 'basket'] as const) this.into(shelf, m); this.into(shelf, 'herb', { name: 'dried cooking herbs', portions: 6 });
    this.larder(st, portions, 3.5, 1.7, 'a crate of bread and roots', { anchor: 'kitchen.larder' });
    this.put(st, 'barrel', -3.55, -2.45, { name: 'a water barrel', state: { fill: 1 } }); this.put(st, 'broom', -3.7, -0.9, { turn: Math.PI / 2 });
    this.woodpile(st, 4.5, 0.2, 7);
  }
  smithy(st: Structure): void {
    this.put(st, 'anvil', 0, 0, { anchor: 'smithy.anvil' }); this.put(st, 'hearth', 0, 2.2, { name: 'the forge', anchor: 'smithy.forge', state: { burning: 0 } });
    this.put(st, 'workbench', 2.55, 0.2, { turn: Math.PI / 2, shape: { type: 'box', size: [1.7, 0.85, 0.7] }, anchor: 'smithy.bench' }); this.put(st, 'hammer', 2.5, 0.3, { up: 0.85 });
    const shelf = this.put(st, 'shelf', -2.95, 0.4, { turn: Math.PI / 2, name: 'the smith’s shelf', anchor: 'smithy.shelf' }); for (const m of ['hammer', 'knife', 'axe', 'hoe', 'needle', 'fastener', 'fastener', 'fastener'] as const) this.into(shelf, m);
    this.put(st, 'barrel', -2.4, 2.2, { name: 'a water barrel', state: { fill: 1 } }); this.put(st, 'firewood', 1.3, 2.4, { fuel: 8 }); this.put(st, 'firewood', 1.3, 2.4, { up: 0.25, fuel: 8 }); this.put(st, 'stool', 1.4, -1.4);
    this.woodpile(st, 3.8, 0.2, 8);
  }
  looms(st: Structure): void {
    this.put(st, 'loom', -2.1, 1.6, { anchor: 'loomhouse.loom' }); this.put(st, 'bench', -2.1, 0.75, { shape: { type: 'box', size: [1.2, 0.45, 0.35] } }); this.put(st, 'loom', 0.6, 1.6); this.put(st, 'bench', 0.6, 0.75, { shape: { type: 'box', size: [1.2, 0.45, 0.35] } });
    const shelf = this.put(st, 'shelf', -3.35, -1.2, { turn: Math.PI / 2, name: 'the yarn shelf', anchor: 'loomhouse.shelf' }); this.yarn(shelf);
    this.put(st, 'hearth', 2.7, 2.5, { state: { burning: 0 } }); this.put(st, 'firewood', 3.2, 1.7, { turn: Math.PI / 2, fuel: 8 });
    this.put(st, 'table', 1.8, -1.5, { shape: { type: 'box', size: [1.5, 0.74, 0.8] }, mass: 24, name: 'the cutting table' }); this.put(st, 'stool', 1.8, -0.8); this.put(st, 'cloth', 1.8, -1.5, { up: 0.74, shape: { type: 'box', size: [1.2, 0.02, 0.7] } });
  }
  yarn(shelf: Thing): void { for (let i = 0; i < 3; i++) this.into(shelf, 'rope', FIBRE); for (const m of ['cord_reel', 'cord_reel', 'needle', 'needle', 'cloth', 'cloth', 'blanket', 'knife'] as const) this.into(shelf, m); }
  shrine(st: Structure): void { this.put(st, 'table', 0, 1.1, { name: 'a low stone where people leave things', material: 'stone', shape: { type: 'box', size: [1.3, 0.6, 0.6] }, fixed: true, anchor: 'shrine.stone' }); this.put(st, 'lantern', -0.45, 1.15, { up: 0.6, fuel: 40 }); this.put(st, 'bowl', 0.35, 1.05, { up: 0.6 }); }
  pen(st: Structure): void {
    const { w, d } = st;
    for (let i = 0; i < 2; i++) this.put(st, 'crate', w / 2 - 0.9 - i * 0.9, -d / 2 + 0.8, { name: 'a nest box with straw', shape: { type: 'box', size: [0.7, 0.55, 0.6] }, mass: 14, ...(i ? {} : { anchor: 'pen.nest' }) });
    this.put(st, 'egg_basket', w / 2 - 2.6, -d / 2 + 0.8); this.put(st, 'barrel', w / 2 - 0.8, d / 2 - 0.8, { name: 'a trough of water', shape: { type: 'cylinder', radius: 0.4, length: 0.4 }, state: { fill: 1 } });
    this.put(st, 'bucket', -w / 2 + 1, -d / 2 + 0.7, { state: { fill: 0 } }); this.put(st, 'stool', -w / 2 + 1.6, -d / 2 + 0.8);
    this.put(st, 'part', 0.4, d / 2 - 0.9, { name: 'a heap of hay', material: 'fiber', shape: { type: 'box', size: [1.4, 0.5, 0.9] }, mass: 30 });
  }
  /** Great old trees between the houses, where neither a wall nor a way nor a bed of plants is. */
  trees(n: number): void {
    const all = [...this.store.t.structure.values()].filter((x) => x.island === this.id), ways = this.meta.geo.paths.flatMap((p) => p.points), got: [number, number][] = [], far = (a: [number, number], b: [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const clear = (q: [number, number]): boolean => all.every((x) => far(q, [x.pos[0], x.pos[2]]) > Math.hypot(x.w, x.d) / 2 + (x.kind === 'fence' ? 4 : 2.8)) && got.every((g) => far(q, g) > 11) && !this.meta.geo.paths.some((p) => p.points.some((b, i) => { const a = p.points[i - 1]; if (!a) return false; const l = far(a, b) || 1, t = clamp(((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (l * l), 0, 1); return far(q, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) < p.width / 2 + 1.8; }));
    if (!ways.length) return; for (let i = 0; i < 400 && got.length < n; i++) { const a = 6.283 * chance(this.seed, this.id, 'tree', i), r = 12 + 62 * Math.sqrt(chance(this.seed, this.id, 'tree far', i)), q: [number, number] = [this.s.x + Math.cos(a) * r, this.s.z + Math.sin(a) * r]; if (!clear(q)) continue; got.push(q); this.plant('birch', ...this.own(...q), 1, { form: 'old', scale: 1.2 + 0.8 * chance(this.seed, this.id, 'tree size', i) }); }
  }
  play(dx: number, dz: number, yaw: number): void {
    this.outdoors('swing', dx, dz, { yaw, id: this.id + '.swing', anchor: 'playground' });
    const [ax, az] = turn(-2.6, -1.8, yaw), [bx, bz] = turn(1, -2.3, yaw), [cx, cz] = turn(-0.8, -3.4, yaw), [ex, ez] = turn(3.3, -0.4, yaw);
    this.outdoors('ball', dx + ax, dz + az); this.outdoors('hoop', dx + bx, dz + bz); this.outdoors('hoop', dx + bx + 0.9, dz + bz + 0.3, { name: 'a small wooden hoop', shape: { type: 'cylinder', radius: 0.28, length: 0.03 } });
    this.outdoors('ball', dx + cx, dz + cz, { name: 'a ball of rags', material: 'cloth', shape: { type: 'sphere', radius: 0.09 }, mass: 0.2 }); this.outdoors('bench', dx + ex, dz + ez, { yaw: yaw + Math.PI / 2 });
  }
  landing(st: Structure): void {
    const e = st.d / 2 - 7.5; this.put(st, 'bench', -0.75, -4.6 - e, { turn: Math.PI / 2, anchor: 'pier.bench' }); this.put(st, 'fishing_rod', 0.6, -5.4 - e, { turn: Math.PI / 2 }); this.put(st, 'fishing_rod', 0.75, -5.4 - e, { turn: Math.PI / 2 }); this.put(st, 'bucket', 0.7, -3.9 - e, { state: { fill: 0 } }); this.put(st, 'basket', 0.75, -3.2 - e, { name: 'a fish basket' });
    if (this.s.features?.includes('raft')) this.raft(st);
  }
  /** Five logs under a deck, aground at the edge of the water beside the landing until a high tide lifts it. It draws less than the 0.2 m in which people wade, so whoever arrives can step off. */
  raft(st: Structure): void {
    const bed = (lx: number, lz: number): number => { const [x, z] = turn(lx, lz, st.yaw); return this.terrain.height(st.pos[0] + x, st.pos[2] + z); }, side = bed(-4.2, 0) < bed(4.2, 0) ? -4.2 : 4.2;
    let lz = st.d / 2 + 6; while (lz > -st.d && bed(side, lz) > -0.1) lz -= 0.25;
    const q = yawQuat(st.yaw + Math.PI / 2), r = 0.13, L = 3, low = Math.max(...[-1.5, 0, 1.5].flatMap((a) => [-0.7, 0.7].map((b) => bed(side + b, lz + a)))), [ox, oz] = turn(side, lz, st.yaw), pos: Vec3 = [st.pos[0] + ox, low + 2 * r + 0.03, st.pos[2] + oz];
    const deck = this.thing('part', pos, { id: this.id + '.raft', name: 'the raft', shape: { type: 'box', size: [L, 0.05, 1.7] }, quat: q });
    this.anchors.set(this.id + '.raft', { pos: [...pos] });
    for (const o of [-0.7, -0.35, 0, 0.35, 0.7]) {
      const log = this.thing('log', add(pos, rotate(q, [0, -r - 0.025, o])), { name: 'a log under the raft', shape: { type: 'cylinder', radius: r, length: L }, quat: q });
      for (const a of [-1.1, 1.1]) { const m = add(pos, rotate(q, [a, -0.025, o])), pin = (t: Thing): Vec3 => rotate(quatInv(t.quat), sub(m, t.pos)), id = `ln_${this.id}_${o}_${a}`; this.store.put('link', { id, kind: 'lashing', a: deck.id, b: log.id, pa: pin(deck), pb: pin(log), strength: 6000, strain: 0, wear: 0 }); }
    }
    for (const o of [0.95, 0.65]) this.put(st, 'part', (side > 0 ? 1 : -1) * o, 4.6, { turn: Math.PI / 2, name: 'a paddle', shape: { type: 'box', size: [1.5, 0.04, 0.17] } });
  }
  /** Sand inside a low wall, where the grown measure themselves against one another. */
  ring(st: Structure): void {
    const { w, d } = st;
    this.put(st, 'shelf', w / 2 - 0.6, 0, { turn: Math.PI / 2, name: 'the rack by the ring', holds: 8, shape: { type: 'box', size: [1.5, 1.4, 0.35] }, anchor: 'ring.rack' });
    this.put(st, 'bench', 0, d / 2 - 0.6); this.put(st, 'bench', -w / 2 + 0.6, 0.6, { turn: Math.PI / 2 }); this.put(st, 'bucket', w / 2 - 0.7, d / 2 - 0.7, { state: { fill: 1 } });
    this.put(st, 'part', -w / 2 + 1.5, d / 2 - 1.5, { name: 'a scarred practice post', shape: { type: 'box', size: [0.26, 1.7, 0.26] }, fixed: true });
  }
  /** Earlier generations. The board names them, otherwise the stones are worn blank. */
  graves(spots: [number, number, number][]): void {
    const known = (this.board.graves ?? []).filter((g) => g.site === this.id);
    spots.slice(0, Math.max(4, known.length)).forEach(([x, z, yaw], i) => { const g = known[i]; this.build('grave' + (i + 1), x, z, yaw, { kind: 'grave', name: g ? `the grave of ${g.name}` : 'an old grave with a worn stone', w: 0.9, d: 1.9, h: 0.9, roof: 'none', wall: 'stone', wear: g ? clamp(-g.year / 60, 0.05, 0.7) : 0.8 }); });
  }
}
