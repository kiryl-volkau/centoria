// Floors above the ground: walks on ramparts, tower rooms, halls with an upper storey. Where nothing of the kind stands, all of this is empty and nobody pays for it.
import type { StructureView } from './scene.ts';
import type { Vec3 } from './units.ts';
import { GREAT, RISE, deckHeight, decksOf, heightOn, toWorld, type Deck, type Part } from './works.ts';

/** A place where one floor passes into another, or into the open ground when to is -1. */
interface Link { to: number; x: number; z: number; y: number }
export type Way = [number, number][];
interface Below { ground(x: number, z: number): number; flat(from: Vec3, to: { x: number; z: number }, near: number): Way | undefined; stand(x: number, z: number, max?: number): [number, number] | undefined }
const CELL = 16;
const key = (x: number, z: number): number => (Math.floor(x / CELL) + 50_000) * 100_000 + Math.floor(z / CELL) + 50_000;

export class Levels {
  private decks: Deck[] = [];
  private at = new Map<number, number[]>();
  private links: Link[][] = [];
  private below: Below;
  /** Whether anybody can stand above the ground anywhere. Asked before everything else here. */
  any = false;
  constructor(below: Below) { this.below = below; }

  build(parts: (Part & Pick<StructureView, 'id' | 'pos' | 'yaw'>)[]): void {
    this.any = false; if (!parts.length && !this.decks.length) return;
    this.decks = parts.filter((s) => GREAT.has(s.kind) || s.kind === 'building').flatMap(decksOf); this.at.clear(); this.links = this.decks.map(() => []); this.any = this.decks.length > 0; if (!this.any) return;
    for (const [i, d] of this.decks.entries()) {
      const c = [[d.s.x0, d.s.z0], [d.s.x1, d.s.z0], [d.s.x1, d.s.z1], [d.s.x0, d.s.z1]].map(([x, z]) => toWorld(d, x!, z!)), xs = c.map((q) => q[0]), zs = c.map((q) => q[1]);
      for (let x = Math.floor((Math.min(...xs) - 0.5) / CELL); x <= Math.floor((Math.max(...xs) + 0.5) / CELL); x++) for (let z = Math.floor((Math.min(...zs) - 0.5) / CELL); z <= Math.floor((Math.max(...zs) + 0.5) / CELL); z++) { const k = key(x * CELL, z * CELL), l = this.at.get(k); if (l) l.push(i); else this.at.set(k, [i]); }
    }
    for (let i = 0; i < this.decks.length; i++) this.join(i);
  }
  /** Along the rim of a floor, whatever lies level with it is the way on. */
  private join(i: number): void {
    const d = this.decks[i]!, { x0, x1, z0, z1 } = d.s, hits = new Map<number, [number, number, number][]>();
    for (const [ax, az, bx, bz, ox, oz] of [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0]] as const) {
      const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3));
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n, lx = ax + (bx - ax) * f, lz = az + (bz - az) * f, y = d.y + heightOn(d.s, lx, lz), [px, pz] = toWorld(d, lx + ox * 0.25, lz + oz * 0.25);
        for (const j of this.at.get(key(px, pz)) ?? []) { if (j === i) continue; const h = deckHeight(this.decks[j]!, px, pz); if (h === undefined || Math.abs(h - y) > 0.45) continue; const l = hits.get(j), [wx, wz] = toWorld(d, lx, lz); if (l) l.push([wx, wz, y]); else hits.set(j, [[wx, wz, y]]); }
      }
    }
    for (const [j, l] of hits) { const [x, z, y] = l[Math.floor(l.length / 2)]!; this.links[i]!.push({ to: j, x, z, y }); if (!this.links[j]!.some((b) => b.to === i)) this.links[j]!.push({ to: i, x, z, y }); }
    // The foot of a stair stands on the ground.
    if (d.s.axis && Math.min(d.s.y0, d.s.y1) < 0.3) { const low = d.s.y0 < d.s.y1, mx = d.s.axis === 'x' ? (low ? x0 - 0.45 : x1 + 0.45) : (x0 + x1) / 2, mz = d.s.axis === 'z' ? (low ? z0 - 0.45 : z1 + 0.45) : (z0 + z1) / 2, [x, z] = toWorld(d, mx, mz); this.links[i]!.push({ to: -1, x, z, y: d.y }); }
  }

  /** The highest floor under a point that does not lie above "most". */
  private under(x: number, z: number, most: number, rim = 0): number {
    let best = -1, top = -Infinity; for (const i of this.at.get(key(x, z)) ?? []) { const h = deckHeight(this.decks[i]!, x, z, rim); if (h !== undefined && h <= most && h > top) { top = h; best = i; } } return best;
  }
  height(x: number, z: number, most: number): number | undefined { const i = this.under(x, z, most); return i < 0 ? undefined : deckHeight(this.decks[i]!, x, z)!; }
  /** The floor somebody stands on, or -1 for the ground. */
  private of(p: Vec3): number { if (p[1] < this.below.ground(p[0], p[2]) + 0.5) return -1; const i = this.under(p[0], p[2], p[1] + 0.35, 0.3); return i < 0 || deckHeight(this.decks[i]!, p[0], p[2], 0.3)! < p[1] - 1.6 ? -1 : i; }
  on(p: Vec3): boolean { return this.any && this.of(p) >= 0; }
  /** A free place on the same floor as somebody up there. */
  rest(p: Vec3): [number, number, number] | undefined { const i = this.of(p); if (i < 0) return undefined; const [x, z] = this.within(i, p[0], p[2], 0.3); return [x, z, deckHeight(this.decks[i]!, x, z, 0.1)!]; }
  private within(i: number, x: number, z: number, rim: number): [number, number] {
    const d = this.decks[i]!, dx = x - d.x, dz = z - d.z, lx = dx * d.cos - dz * d.sin, lz = dx * d.sin + dz * d.cos, fit = (v: number, a: number, b: number): number => (b - a < rim * 2 ? (a + b) / 2 : Math.min(b - rim, Math.max(a + rim, v)));
    return toWorld(d, fit(lx, d.s.x0, d.s.x1), fit(lz, d.s.z0, d.s.z1));
  }

  /** One step of a body that is steered by hand. A height, undefined where a parapet or a wall stops it, or null when the ground alone decides. */
  step(from: Vec3, x: number, z: number): number | undefined | null {
    const up = this.height(x, z, from[1] + RISE), g = this.below.ground(x, z), high = from[1] > this.below.ground(from[0], from[2]) + 0.45;
    if (up !== undefined && up > g + 0.02 && up > from[1] - 1) return up;
    return high ? (from[1] - g < RISE ? null : undefined) : null;
  }

  /** From one place among the floors to another. Null when both lie on the ground, so that the usual search decides. */
  way(from: Vec3, to: { x: number; z: number; y?: number }, near: number): Way | undefined | null {
    const a = this.of(from), b = to.y === undefined ? -1 : this.of([to.x, to.y, to.z]); if (a < 0 && b < 0) return null;
    const point = (x: number, z: number, y: number): [number, number] => [x, z, y] as unknown as [number, number];
    if (b >= 0) {
      const { cost, came } = this.spread(b, to.x, to.z), end = (): [number, number] => { const [x, z] = this.within(b, to.x, to.z, 0.25); return point(x, z, deckHeight(this.decks[b]!, x, z, 0.1)!); };
      const trace = (i: number): Way => { const out: Way = []; for (let l = came[i]; l; l = came[l.next]) { out.push(point(l.x, l.z, l.y)); if (l.next === b) break; } out.push(end()); return out; };
      if (a >= 0 && cost[a]! < Infinity) return a === b ? (Math.hypot(from[0] - to.x, from[2] - to.z) <= near ? [] : [end()]) : trace(a);
      if (a >= 0) { const down = this.exits(a, from[0], from[2], to)[0]; if (!down) return undefined; const rest = this.way([down.x, down.y, down.z], to, near); return rest ? [...down.path, ...rest] : undefined; }
      for (const e of this.feet(cost, from)) { const s = this.foot(e.l), way = s && this.below.flat(from, { x: s[0], z: s[1] }, 0.5); if (way) return [...way, point(s[0], s[1], this.below.ground(s[0], s[1])), ...trace(e.i)]; }
      return undefined;
    }
    for (const e of this.exits(a, from[0], from[2], to)) { const rest = this.below.flat([e.x, e.y, e.z], to, near); if (rest) return [...e.path, ...rest]; }
    return undefined;
  }
  private foot(l: Link): [number, number] | undefined { return this.below.stand(l.x, l.z, 1.5); }
  private feet(cost: Float64Array, from: Vec3): { i: number; l: Link }[] {
    const all: { i: number; l: Link; c: number }[] = []; for (const [i, ls] of this.links.entries()) for (const l of ls) if (l.to < 0 && cost[i]! < Infinity) all.push({ i, l, c: cost[i]! + Math.hypot(l.x - from[0], l.z - from[2]) }); return all.sort((p, q) => p.c - q.c).slice(0, 4);
  }
  /** The ways down to the ground, the one that lies best for the goal first. */
  private exits(a: number, x: number, z: number, to: { x: number; z: number }): { x: number; y: number; z: number; path: Way }[] {
    const { cost, came } = this.spread(a, x, z), all: { c: number; i: number; l: Link }[] = []; for (const [i, ls] of this.links.entries()) for (const l of ls) if (l.to < 0 && cost[i]! < Infinity) all.push({ i, l, c: cost[i]! + Math.hypot(l.x - to.x, l.z - to.z) });
    return all.sort((p, q) => p.c - q.c).slice(0, 4).flatMap(({ i, l }) => { const s = this.foot(l); if (!s) return []; const path: Way = []; for (let k = came[i], j = i; k; k = came[j]) { path.unshift([k.x, k.z, k.y] as unknown as [number, number]); j = k.next; if (j === a) break; } const y = this.below.ground(s[0], s[1]); path.push([s[0], s[1], y] as unknown as [number, number]); return [{ x: s[0], y, z: s[1], path }]; });
  }
  /** How far every floor lies from one of them, and through which passage one comes there. */
  private spread(start: number, x: number, z: number): { cost: Float64Array; came: ({ next: number; x: number; z: number; y: number } | undefined)[] } {
    const n = this.decks.length, cost = new Float64Array(n).fill(Infinity), came: ({ next: number; x: number; z: number; y: number } | undefined)[] = new Array(n).fill(undefined), px = new Float64Array(n), pz = new Float64Array(n), due = new Set([start]); cost[start] = 0; px[start] = x; pz[start] = z;
    while (due.size) { let i = -1; for (const k of due) if (i < 0 || cost[k]! < cost[i]!) i = k; due.delete(i); for (const l of this.links[i]!) { if (l.to < 0) continue; const c = cost[i]! + Math.hypot(l.x - px[i]!, l.z - pz[i]!) + 0.2; if (c < cost[l.to]!) { cost[l.to] = c; came[l.to] = { next: i, x: l.x, z: l.z, y: l.y }; px[l.to] = l.x; pz[l.to] = l.z; due.add(l.to); } } }
    return { cost, came };
  }
}
