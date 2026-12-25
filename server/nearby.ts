// Where loose things lie, who holds what and what lies in what. Kept current by the store, so nobody has to look through the whole world.
import type { Id, Vec3 } from '../shared/units.ts';
import type { Plant, Thing } from './state.ts';
import { extents } from './catalog.ts';

const CELL = 8;
const key = (x: number, z: number): number => (Math.floor(x / CELL) + 50_000) * 100_000 + Math.floor(z / CELL) + 50_000;
/** Lighter or flatter things are stepped over or pushed aside. Everything else can stand in somebody's way. */
const HEAVY = 12, LOW = 0.3, SLACK = 0.005;
const stands = (t: Thing): boolean => !!t.fixed || t.mass >= HEAVY && extents(t.shape)[1] >= LOW;

/** Where something was when the store last heard of it. */
interface Spot { t: Thing; cell: number; x: number; z: number; holds: boolean; by: Id | undefined; box: Id | undefined; model: string; text: boolean; special: string | undefined }
/** What to look among: a model, TEXT for whatever carries writing, or '#' and the kind of something special. */
export type Sort = Thing['model'] | `#${string}`;
export const TEXT: Sort = '#text';
/** Everything within reach of one point, and how far away each thing is. */
export interface Round { x: number; z: number; r: number; things: Thing[]; far: number[]; uses: number; order?: number[] }

export class Nearby {
  private cells = new Map<number, Map<Id, Thing>>(); private spots = new Map<Id, Spot>();
  private holder = new Map<Id, Map<Id, Thing>>(); private box = new Map<Id, Map<Id, Thing>>();
  private sorts = new Map<string, Map<Id, Thing>>();
  /** Things that give light or burn. */
  readonly glow = new Set<Id>(); private flames: Thing[] | undefined;
  /** Whatever burns just now. Everybody asks for it with every breath, so the list is kept until one of the lights changes. */
  burning(): readonly Thing[] { if (this.flames) return this.flames; const out: Thing[] = []; for (const id of this.glow) { const t = this.spots.get(id)?.t; if (t && !t.gone && (t.state?.burning ?? 0) > 0) out.push(t); } return (this.flames = out); }
  /** Loose or fixed things that nobody holds and that are big enough to stand in the way, with the place where they were last taken account of. */
  readonly bulky = new Map<Id, { t: Thing; x: number; y: number; z: number; q: Thing['quat']; size: Vec3; fixed: boolean }>();
  /** Something big appeared here or went away. */
  onBulk: (x: number, z: number) => void = () => {};
  private rounds: Round[] = [];

  clear(): void { for (const m of [this.sorts, this.cells, this.spots, this.holder, this.box, this.glow, this.bulky]) m.clear(); this.rounds = []; this.flames = undefined; }
  update(id: Id, t: Thing | undefined): void {
    const live = t && !t.gone ? t : undefined, old = this.spots.get(id); if (this.glow.has(id)) this.flames = undefined;
    if (!live) { if (old) { this.leave(id, old); this.unsort(id, old); this.spots.delete(id); this.rounds = []; } this.glow.delete(id); this.stand(id, undefined); return; }
    const lies = !live.held && !live.inside, x = live.pos[0], z = live.pos[2], by = live.held?.person, box = live.inside, holds = !!live.holds;
    if (!old || old.t !== live || old.x !== x || old.z !== z || old.by !== by || old.box !== box || old.holds !== holds || (old.cell >= 0) !== lies) {
      const cell = lies ? key(x, z) : -1; this.rounds = [];
      if (old && (old.t !== live || old.cell !== cell || old.by !== by || old.box !== box)) this.leave(id, old, cell, by, box);
      if (cell >= 0) enter(this.cells, cell, id, live); if (by) enter(this.holder, by, id, live); if (box) enter(this.box, box, id, live);
      if (old) { old.t = live; old.cell = cell; old.x = x; old.z = z; old.holds = holds; old.by = by; old.box = box; } else this.spots.set(id, { t: live, cell, x, z, holds, by, box, model: '', text: false, special: undefined });
    }
    const spot = this.spots.get(id)!, text = !!live.text, special = live.special?.kind;
    if (spot.model !== live.model || spot.text !== text || spot.special !== special || this.sorts.get(live.model)?.get(id) !== live) {
      this.unsort(id, spot); spot.model = live.model; spot.text = text; spot.special = special;
      enter(this.sorts, live.model, id, live); if (text) enter(this.sorts, TEXT, id, live); if (special) enter(this.sorts, '#' + special, id, live);
    }
    this.stand(id, lies && stands(live) ? live : undefined);
    if ((live.state?.lit ?? 0) > 0 || (live.state?.burning ?? 0) > 0) { this.glow.add(id); this.flames = undefined; } else this.glow.delete(id);
  }
  private unsort(id: Id, old: Spot): void { if (old.model) quit(this.sorts, old.model, id); if (old.text) quit(this.sorts, TEXT, id); if (old.special) quit(this.sorts, '#' + old.special, id); }
  /** Take a thing out of every list it no longer belongs in. A list it stays in keeps its place. */
  private leave(id: Id, old: Spot, cell = -1, by?: Id, box?: Id): void {
    if (old.cell >= 0 && old.cell !== cell) this.cells.get(old.cell)?.delete(id);
    if (old.by && old.by !== by) quit(this.holder, old.by, id); if (old.box && old.box !== box) quit(this.box, old.box, id);
  }
  private stand(id: Id, t: Thing | undefined): void {
    const was = this.bulky.get(id); if (!t) { if (was) { this.bulky.delete(id); this.onBulk(was.x, was.z); } return; }
    const size = extents(t.shape), fixed = !!t.fixed;
    // A log that was sawn through lies where it lay and takes up less room.
    if (was && was.t === t && was.fixed === fixed && was.size.every((v, i) => v === size[i]) && Math.abs(was.x - t.pos[0]) < SLACK && Math.abs(was.z - t.pos[2]) < SLACK && Math.abs(was.y - t.pos[1]) < 0.2 && (was.q === t.quat || was.q.every((v, i) => Math.abs(v - t.quat[i]!) < SLACK))) return;
    if (was) this.onBulk(was.x, was.z); this.bulky.set(id, { t, x: t.pos[0], y: t.pos[1], z: t.pos[2], q: t.quat, size, fixed }); this.onBulk(t.pos[0], t.pos[2]);
  }
  /** Whether something of a sort lies at most r metres away, by itself or in something else. */
  some(pos: Vec3, r: number, s: Sort): boolean { for (const t of this.sorts.get(s)?.values() ?? NOTHING) { const o = t.inside ? this.root(t) : t; if (o && !t.held && Math.hypot(o.pos[0] - pos[0], o.pos[2] - pos[2]) <= r * 1.001) return true; } return false; }
  /** Whether anything within r metres will do, by itself or in something else. It stops at the first, so a heap is settled by its nearest piece. */
  any(pos: Vec3, r: number, ok: (t: Thing) => boolean): boolean {
    const x = pos[0], z = pos[2], inner = (t: Thing): boolean => { for (const y of this.inside(t.id)) if (y.inside === t.id && !y.gone && (ok(y) || y.holds && inner(y))) return true; return false; };
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) for (const t of this.cells.get((a + 50_000) * 100_000 + b + 50_000)?.values() ?? NOTHING) if (!t.gone && !t.held && !t.inside && Math.hypot(t.pos[0] - x, t.pos[2] - z) <= r && (ok(t) || t.holds && inner(t))) return true;
    return false;
  }
  held(person: Id): Iterable<Thing> { return this.holder.get(person)?.values() ?? NOTHING; }
  inside(box: Id): Iterable<Thing> { return this.box.get(box)?.values() ?? NOTHING; }
  /** Loose things within r metres on the ground plane, each followed by whatever lies in it. The answer is kept until something moves, so it must not be changed. */
  round(pos: Vec3, r: number): Round {
    const x = pos[0], z = pos[2]; for (const o of this.rounds) if (o.x === x && o.z === z && o.r === r) { o.uses++; return o; }
    const things: Thing[] = [], far: number[] = [], sure = r * r * (1 - 1e-9), never = r * r * (1 + 1e-9);
    const within = (t: Thing, d: number): void => { for (const y of this.inside(t.id)) if (y.inside === t.id && !y.gone) { things.push(y); far.push(d); if (y.holds) within(y, d); } };
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) {
      const s = this.cells.get((a + 50_000) * 100_000 + b + 50_000); if (!s?.size) continue;
      for (const t of s.values()) {
        const dx = t.pos[0] - x, dz = t.pos[2] - z, dd = dx * dx + dz * dz; if (dd > never || t.gone || t.held || t.inside) continue;
        const d = Math.hypot(dx, dz); if (dd > sure && d > r) continue; things.push(t); far.push(d); if (t.holds) within(t, d);
      }
    }
    const o: Round = { x, z, r, things, far, uses: 0 }; if (this.rounds.length > 23) this.rounds.shift(); this.rounds.push(o); return o;
  }
  /** The loose thing something lies in at last, itself if it lies free, nothing if it cannot be come by from the ground. */
  private root(t: Thing): Thing | undefined { let o = t; for (let i = 0; o.inside; i++) { const b = this.spots.get(o.inside)?.t; if (!b || b.gone || !b.holds || i > 8) return undefined; o = b; } return o.held || o.gone ? undefined : o; }
  /** How many things of one sort will do, wherever they are. */
  number(s: Sort, ok: (t: Thing) => boolean): number { let n = 0; for (const t of this.sorts.get(s)?.values() ?? NOTHING) if (!t.gone && ok(t)) n++; return n; }
  /** The closest thing of some sorts that will do, the same one that `closest` would find. */
  private among(pos: Vec3, r: number, ok: (t: Thing) => boolean, sorts: readonly Sort[]): Thing | undefined {
    const x = pos[0], z = pos[2]; let best: Thing | undefined, d = Infinity;
    for (const s of sorts) for (const t of this.sorts.get(s)?.values() ?? NOTHING) {
      if (t.gone || t.held || t === best) continue; const o = t.inside ? this.root(t) : t; if (!o) continue;
      const dx = o.pos[0] - x, dz = o.pos[2] - z; if (dx > d || dx < -d || dx > r || dx < -r) continue; const n = Math.hypot(dx, dz); if (n > r || n > d || !ok(t)) continue;
      if (n < d) { best = t; d = n; continue; }
      if (t.inside !== best!.inside || !t.inside) return this.closest(pos, r, ok); // Equally far and not side by side in one box, so the order of the ground decides.
      for (const y of this.inside(t.inside)) if (y === t || y === best) { best = y; break; }
    }
    return best;
  }
  /** The closest thing that will do. Whoever asks again from the same point gets the things in order of distance, so that most of them are never looked at. */
  closest(pos: Vec3, r: number, ok: (t: Thing) => boolean, sorts?: readonly Sort[]): Thing | undefined {
    if (sorts) return this.among(pos, r, ok, sorts); const o = this.round(pos, r), { things, far } = o;
    if (o.uses > 1) { const order = (o.order ??= far.map((_d, i) => i).sort((a, b) => far[a]! - far[b]! || a - b)); for (const i of order) if (ok(things[i]!)) return things[i]; return undefined; }
    let best: Thing | undefined, d = Infinity; for (let i = 0; i < things.length; i++) if (far[i]! < d && ok(things[i]!)) { best = things[i]; d = far[i]!; } return best;
  }
}
interface Grown { p: Plant; k: number; n: number }
/** What grows where. Plants never move, so a square keeps them until they are gone. */
export class Plots {
  private squares = new Map<number, Grown[]>(); private known = new Map<Id, Grown>(); private n = 0;
  clear(): void { this.squares.clear(); this.known.clear(); }
  set(p: Plant): void {
    const old = this.known.get(p.id); if (old?.p === p) return; const k = key(p.x, p.z), n = old ? old.n : this.n++; if (old) this.take(old);
    const g = { p, k, n }; this.known.set(p.id, g); const s = this.squares.get(k); if (s) s.push(g); else this.squares.set(k, [g]);
  }
  delete(id: Id): void { const old = this.known.get(id); if (old) { this.known.delete(id); this.take(old); } }
  private take(g: Grown): void { const s = this.squares.get(g.k); if (!s) return; if (s.length === 1) this.squares.delete(g.k); else s.splice(s.indexOf(g), 1); }
  /** Whatever may grow within r metres to every side, and will do, in the order in which it came up. */
  about(x: number, z: number, r: number, ok: (p: Plant) => boolean): Plant[] {
    const out: Grown[] = []; for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const s = this.squares.get((a + 50_000) * 100_000 + b + 50_000); if (s) for (const g of s) if (ok(g.p)) out.push(g); }
    if (out.length > 1) out.sort((a, b) => a.n - b.n); return out.map((g) => g.p);
  }
  /** The same without any order, for whoever only asks whether there is something. */
  any(x: number, z: number, r: number, ok: (p: Plant) => boolean): boolean {
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const s = this.squares.get((a + 50_000) * 100_000 + b + 50_000); if (s) for (const g of s) if (ok(g.p)) return true; }
    return false;
  }
}
const NOTHING: Thing[] = [];
function enter(of: Map<unknown, Map<Id, Thing>>, k: unknown, id: Id, t: Thing): void { let s = of.get(k); if (!s) of.set(k, (s = new Map())); if (s.get(id) !== t) s.set(id, t); }
function quit(of: Map<string, Map<Id, Thing>>, k: string, id: Id): void { const s = of.get(k); s?.delete(id); if (s && !s.size) of.delete(k); }
