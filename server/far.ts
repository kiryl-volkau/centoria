// Long ways over open land. A coarse look at the lie of the land first, as somebody has who sees the hills and the river from afar.
import type { Terrain } from './terrain.ts';

const GRID = 12, KEEP = 3000, MOST = 220_000;
/** Steepest ground a way may cross, a little less than what stops a body. */
const STEEP = 1.22;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], BACK = [1, 0, 3, 2, 7, 6, 5, 4];
/** Half-metre cells to a metre and to a step of the grid, and how far round itself each end of a way is looked at on foot, wider only when it proves shut in. */
const CELLS = 2, SPAN = GRID * CELLS, ROUND = [24, 90, 300, 400, 520, 680, 900, 1200, 1600];
/** Beyond round OPEN feet only follow what is no more than NARROW cells wide in all, as the one gully that leads down from a mountain top. Anything wider the grid finds by itself, and on foot it would be half the country. */
const OPEN = 2, NARROW = 400;
/** What the feet know: whether a body can be on a half-metre cell, and where somebody stands who gets up from a place. */
export interface Feet { open(i: number, j: number): boolean; stand(x: number, z: number): [number, number] | undefined }
/** Everything that is reached on foot round one end of a way. What lies beyond the round waits at the rim. */
interface Flood { x: number; z: number; round: number; due: number[]; next: number; rim: number[]; seen: Map<number, Uint32Array>; any: boolean }
const holds = (f: Flood, x: number, z: number): boolean => { if (Math.hypot(f.x - x, f.z - z) < 1) return true; const i = Math.floor(x * CELLS), j = Math.floor(z * CELLS), s = f.seen.get(keyOf(i >> 6, j >> 6)); return !!s && (s[(j & 63) * 2 + ((i & 63) >> 5)]! >>> (i & 31) & 1) === 1; };
/** 32 grid points by 32. What a height or a step was found to be holds until somebody changes the ground there. */
const SIDE = 32, UNSEEN = -Infinity;
const keyOf = (a: number, b: number): number => (a + 3e5) * 6e5 + b + 3e5;
/** Heights, NaN where deep water lies, and for each of the eight steps from a point 1 if a body gets along it and 2 if not. */
interface Square { high: Float64Array; firm: Uint8Array }

/** One search, which can be left and taken up again. Entries lie in one long list, and the heap only sorts their numbers. */
interface Job { x: number; z: number; gx: number; gz: number; from: Flood; to: Flood; goals: Set<number>; met?: [number, number]; came: Map<number, Int8Array>; done: number; rank: Float64Array; slot: Int32Array; size: number; at: Int32Array; cost: Float64Array; n: number; back: { due: number[]; seen: Set<number>; next: number } }
const FREE = 9;
/** A way, how many of its first points only lead round a rock to the open land, and how many after them lie on the grid. */
interface Found { way: [number, number][]; lead: number; land: number }
/** After so many points a search also looks from the other end, whether the goal lies in a closed pocket. */
const LONG = 2000;
const pointOf = (i: number, j: number): number => (i + 3e6) * 6e6 + j + 3e6;
/** From where a point was reached, -1 for the start and FREE if it was not reached yet. */
const reached = (q: Job, i: number, j: number): number => { const s = q.came.get(keyOf(i >> 5, j >> 5)); return s ? s[(i & 31) * SIDE + (j & 31)]! : FREE; };

export class Far {
  private terrain: Terrain; private laid = -1; private dug = 0; private edit = 0;
  private squares = new Map<number, Square>(); private k0 = NaN; private s0!: Square;
  /** The last answers. Several people often go the same way, and one person asks again after every stretch. */
  private last: { gx: number; gz: number; way: [number, number][]; lead: number; land: number }[] = [];
  /** Ends between which no way was found lately, so that nobody looks for one again and again. It holds for the ground that was walked over then, and for no place across a rock from it. */
  private none: [Flood, Flood][] = []; private feet: Feet;
  private jobs: Job[] = [];
  /** The last question has no answer yet. Whoever asked looks round for a while and asks again. */
  busy = false;
  /** The last answer was found before, for somebody else or at an earlier stretch. */
  known = false;
  /** Milliseconds one question may take. */
  span = 9;
  constructor(terrain: Terrain, feet: Feet) { this.terrain = terrain; this.feet = feet; }

  private square(a: number, b: number): Square { const k = keyOf(a, b); if (k === this.k0) return this.s0; let s = this.squares.get(k); if (!s) { if (this.squares.size > KEEP) this.squares.clear(); this.squares.set(k, (s = { high: new Float64Array(SIDE * SIDE).fill(UNSEEN), firm: new Uint8Array(SIDE * SIDE * 8) })); } this.k0 = k; return (this.s0 = s); }
  private at(i: number, j: number): number { const { high } = this.square(i >> 5, j >> 5), o = (i & 31) * SIDE + (j & 31); let h = high[o]!; if (h === UNSEEN) { const x = i * GRID, z = j * GRID, t = this.terrain; h = t.height(x, z); if (h < t.level(x, z) - 0.5) h = NaN; high[o] = h; } return h; }
  /** What a step to the next grid point costs by the look of it, Infinity where nobody gets through. */
  private step(i: number, j: number, d: number, h: number): number { const n = this.at(i + DX[d]!, j + DZ[d]!); if (n !== n) return Infinity; const l = d > 3 ? GRID * 1.4142 : GRID, steep = Math.abs(n - h) / l; return steep > 1.05 ? Infinity : l * (1 + steep * steep * 5); }
  /** A step is the same step in both directions, so that whoever found a way there finds one back. */
  private firm(i: number, j: number, d: number): boolean { if (d !== 0 && d !== 2 && d !== 4 && d !== 5) { i += DX[d]!; j += DZ[d]!; d = BACK[d]!; } const { firm } = this.square(i >> 5, j >> 5), o = ((i & 31) * SIDE + (j & 31)) * 8 + d; return (firm[o] ||= this.tread(i, j, d) ? 1 : 2) === 1; }
  /** Something was built, opened or dug on 32 metres of land. What was found shut in there may be open now. */
  shift(tx: number, tz: number): void { const k = keyOf(tx, tz), on = (f: Flood): boolean => f.seen.has(k); this.none = this.none.filter(([a, b]) => !on(a) && !on(b)); this.jobs = this.jobs.filter((q) => !on(q.from) && !on(q.to)); }
  /** Feet found no way along a step that looked good from afar. */
  bar(a: [number, number], b: [number, number]): boolean {
    let i = Math.round(a[0] / GRID), j = Math.round(a[1] / GRID); const u = Math.round(b[0] / GRID) - i, v = Math.round(b[1] / GRID) - j; let d = -1; for (let k = 0; k < 8; k++) if (DX[k] === u && DZ[k] === v) d = k; if (d < 0) return false;
    if (d !== 0 && d !== 2 && d !== 4 && d !== 5) { i += u; j += v; d = BACK[d]!; } this.square(i >> 5, j >> 5).firm[((i & 31) * SIDE + (j & 31)) * 8 + d] = 2; return true;
  }
  /** Forget what was known of the ground that somebody changed, steps at once and heights together with the last answers. */
  private renew(edit: number, heights: boolean): void {
    this.k0 = NaN;
    for (const [x, z] of this.terrain.since(edit)) for (let i = Math.floor((x - 14) / GRID); i <= Math.ceil((x + 46) / GRID); i++) for (let j = Math.floor((z - 14) / GRID); j <= Math.ceil((z + 46) / GRID); j++) {
      const s = this.squares.get(keyOf(i >> 5, j >> 5)); if (!s) continue; const o = (i & 31) * SIDE + (j & 31); s.firm.fill(0, o * 8, o * 8 + 8); if (heights) s.high[o] = UNSEEN;
    }
  }
  /** Whether a body really gets along a step. Only asked for steps that a way would use, because it takes a close look at the ground. */
  private tread(i: number, j: number, d: number): boolean {
    const t = this.terrain, x0 = i * GRID, z0 = j * GRID, ux = DX[d]! * GRID, uz = DZ[d]! * GRID, n = d > 3 ? 6 : 4, l = Math.hypot(ux, uz) / n; let h = this.at(i, j);
    // A brook two metres wide stops a body as well as a lake does, so water is looked for closer than the steepness.
    for (let k = 1; k <= n; k++) { const x = x0 + (ux * k) / n, z = z0 + (uz * k) / n, y = t.height(x, z); for (let q = 5 * k - 4; q <= 5 * k; q++) { const a = x0 + (ux * q) / (5 * n), b = z0 + (uz * q) / (5 * n); if ((q === 5 * k ? y : t.height(a, b)) < t.level(a, b) - 0.5) return false; } if (Math.abs(y - h) / l > 0.3 && t.slope(x, z) > STEEP) return false; h = y; } return true;
  }
  /** Points to make for next on the way to a goal, the farthest first, and none that lies behind, or somebody before a cliff would walk to and fro for ever. Empty when no way was found, or none yet. Whoever cannot get to any of them on foot asks afresh, from where they stand. */
  way(x: number, z: number, gx: number, gz: number, leg: number, fresh = false): [number, number][] {
    this.busy = false; const { laid, edit } = this.terrain; if (this.dug !== edit) { this.renew(this.dug, false); this.dug = edit; } if (this.laid !== laid) { this.renew(this.edit, true); this.edit = edit; this.laid = laid; this.last = []; this.none = []; this.jobs = []; }
    let way: [number, number][] | undefined, lead = 0, land = 0; if (!fresh) for (const l of this.last) if (Math.hypot(l.gx - gx, l.gz - gz) < 6 && l.way.some(([a, b]) => Math.hypot(a - x, b - z) < 20)) { way = l.way; lead = l.lead; land = l.land; break; }
    const known = (this.known = !!way); if (!way && this.none.some(([a, b]) => holds(a, x, z) && holds(b, gx, gz) || holds(b, x, z) && holds(a, gx, gz))) return [];
    if (!way) {
      let job = this.jobs.find((q) => Math.hypot(q.gx - gx, q.gz - gz) < 6 && holds(q.from, x, z)); if (!job) { this.jobs.unshift((job = this.begin(x, z, gx, gz))); this.jobs.length = Math.min(this.jobs.length, 6); }
      const got = this.look(job); if (got === 'later') { this.busy = true; return []; } this.jobs = this.jobs.filter((q) => q !== job);
      if (!got) { this.none.unshift([job.from, job.to]); this.none.length = Math.min(this.none.length, 24); return []; } way = got.way; lead = got.lead; land = got.land; this.last.unshift({ gx, gz, way, lead, land }); this.last.length = Math.min(this.last.length, 24);
    }
    // Whoever has to walk round a rock begins at the beginning, for the nearest point may lie across it.
    let from = 0, near = 1e9; (lead && !known ? way.slice(0, 1) : way).forEach(([a, b], n) => { const d = Math.hypot(a - x, b - z); if (d < near) { near = d; from = n; } }); let to = from; while (to < way.length - 1 && Math.hypot(way[to + 1]![0] - x, way[to + 1]![1] - z) < leg - 20 && to - from < leg / 8) to++;
    // Round a rock the next points only, for one farther on may be close by and yet out of reach.
    const out: [number, number][] = [], last = way.length - 1; for (const k of [...(from < lead || from >= lead + land ? [from + 8, from + 4] : [to, from + Math.ceil((to - from) * 0.7), from + Math.ceil((to - from) * 0.4)]), from + 2, from + 1, ...(known || near <= 8 && from < last - 1 ? [] : [from, 0])]) { const p = way[Math.min(k, last)]!; if (Math.hypot(p[0] - x, p[1] - z) > 8 && !out.includes(p)) out.push(p); }
    this.first = !known && !lead && near <= 8 && from < land - 1 ? [way[from]!, way[from + 1]!] : undefined; return out;
  }
  /** The step that a fresh way begins with, when whoever asked stands at its foot. */
  first: [[number, number], [number, number]] | undefined;
  private begin(x: number, z: number, gx: number, gz: number): Job {
    const flood = (a: number, b: number): Flood => { const s = this.feet.stand(a, b) ?? [a, b], f: Flood = { x: a, z: b, round: 0, due: [], next: 0, rim: [], seen: new Map(), any: false }; this.mark(f, Math.floor(s[0] * CELLS), Math.floor(s[1] * CELLS)); return f; };
    return { x, z, gx, gz, from: flood(x, z), to: flood(gx, gz), goals: new Set(), came: new Map(), done: 0, rank: new Float64Array(1024), slot: new Int32Array(1024), size: 0, at: new Int32Array(3072), cost: new Float64Array(1024), n: 0, back: { due: [], seen: new Set(), next: 0 } };
  }
  private mark(f: Flood, i: number, j: number): void { const k = keyOf(i >> 6, j >> 6), o = (j & 63) * 2 + ((i & 63) >> 5), b = 1 << (i & 31); let s = f.seen.get(k); if (!s) f.seen.set(k, (s = new Uint32Array(128))); if (s[o]! & b) return; s[o]! |= b; (Math.hypot(i / CELLS - f.x, j / CELLS - f.z) > ROUND[f.round]! ? f.rim : f.due).push(i, j); }
  /** Walks on round one end until its round is full, and hands over every grid point that is reached. False when the time is up. */
  private spread(f: Flood, end: number, found: (i: number, j: number) => void): boolean {
    const off = (v: number): number => { const m = ((v % SPAN) + SPAN) % SPAN; return m === SPAN - 1 ? -1 : m; };
    for (let n = 0; f.next < f.due.length; ) {
      if ((++n & 255) === 0 && performance.now() > end) return false; const i = f.due[f.next++]!, j = f.due[f.next++]!, a = off(i), b = off(j);
      if (a <= 1 && b <= 1) { const u = (i - a) / SPAN, v = (j - b) / SPAN; if (!Number.isNaN(this.at(u, v))) { f.any = true; found(u, v); } }
      if (this.feet.open(i + 1, j)) this.mark(f, i + 1, j); if (this.feet.open(i - 1, j)) this.mark(f, i - 1, j); if (this.feet.open(i, j + 1)) this.mark(f, i, j + 1); if (this.feet.open(i, j - 1)) this.mark(f, i, j - 1);
    }
    f.due = []; f.next = 0; return true;
  }
  private wider(f: Flood): boolean { if (!f.rim.length || f.round >= ROUND.length - 1 || f.round >= OPEN && f.rim.length > NARROW * 2) return false; f.round++; const r = f.rim; f.rim = []; for (let k = 0; k < r.length; k += 2) (Math.hypot(r[k]! / CELLS - f.x, r[k + 1]! / CELLS - f.z) > ROUND[f.round]! ? f.rim : f.due).push(r[k]!, r[k + 1]!); return true; }
  /** Behind a lock or on a thing no grid point is reached on foot. Then the nearest one has to do. */
  private near(x: number, z: number): [number, number] | undefined { const i = Math.round(x / GRID), j = Math.round(z / GRID); for (let r = 0; r < 4; r++) for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) if (Math.max(Math.abs(u), Math.abs(v)) === r && !Number.isNaN(this.at(i + u, j + v))) return [i + u, j + v]; return undefined; }
  private trace(q: Job, [i, j]: [number, number]): Found {
    // The goal itself was reached on foot, so there is no need to look over the land.
    if (q.from.round && holds(q.from, q.gx, q.gz)) { const all = this.afoot(q.from, q.gx, q.gz); if (all) return { way: [...all, [q.gx, q.gz]], lead: all.length, land: 0 }; }
    const out: [number, number][] = [], end: [number, number] = [i * GRID, j * GRID]; for (;;) { const t = reached(q, i, j); out.push([i * GRID, j * GRID]); if (t < 0) break; i -= DX[t]!; j -= DZ[t]!; }
    out.reverse(); const pre = q.from.round ? this.afoot(q.from, ...out[0]!) ?? [] : [], post = q.to.round ? this.afoot(q.to, ...end) ?? [] : []; return { way: [...pre, ...out, ...post.reverse(), [q.gx, q.gz]], lead: pre.length, land: out.length };
  }
  /** The way on foot from the middle of a round to a place in it, a point every few metres. Where a rock has to be walked round, nobody finds that from the end of it alone. */
  private afoot(f: Flood, x: number, z: number): [number, number][] | undefined {
    const m = this.feet.stand(f.x, f.z) ?? [f.x, f.z], si = Math.floor(m[0] * CELLS), sj = Math.floor(m[1] * CELLS), gi = Math.floor(x * CELLS), gj = Math.floor(z * CELLS), r = (ROUND[f.round]! + 8) * CELLS, i0 = Math.floor(f.x * CELLS) - r, j0 = Math.floor(f.z * CELLS) - r, W = 2 * r + 1;
    if (si < i0 || sj < j0 || si >= i0 + W || sj >= j0 + W) return undefined; const came = new Int8Array(W * W).fill(FREE), due = [(sj - j0) * W + si - i0]; came[due[0]!] = -1;
    const been = (i: number, j: number): boolean => { const s = f.seen.get(keyOf(i >> 6, j >> 6)); return !!s && (s[(j & 63) * 2 + ((i & 63) >> 5)]! >>> (i & 31) & 1) === 1; };
    for (let n = 0; n < due.length; n++) {
      const c = due[n]!, i = c % W + i0, j = Math.floor(c / W) + j0;
      if (Math.abs(i - gi) <= 1 && Math.abs(j - gj) <= 1) { const out: [number, number][] = []; let k = c; for (let s = 0; ; s++) { if (s && s % SPAN === 0) out.push([(k % W + i0 + 0.5) / CELLS, (Math.floor(k / W) + j0 + 0.5) / CELLS]); const d = came[k]!; if (d < 0) break; k -= DZ[d]! * W + DX[d]!; } return out.reverse(); }
      for (let d = 0; d < 4; d++) { const u = i + DX[d]!, v = j + DZ[d]!; if (u < i0 || v < j0 || u >= i0 + W || v >= j0 + W) continue; const k = (v - j0) * W + u - i0; if (came[k] !== FREE || !been(u, v)) continue; came[k] = d; due.push(k); }
    }
    return undefined;
  }
  /** Goes on with a search for a while. Several ways to one point may wait at once, and the cheapest that proves firm is kept. */
  private look(q: Job): Found | undefined | 'later' {
    const end = performance.now() + this.span, begin = (i: number, j: number): void => { if (reached(q, i, j) === FREE) this.push(q, Math.hypot(i * GRID - q.gx, j * GRID - q.gz) * 1.25, i, j, -1, 0); }; let n = 0;
    const goal = (i: number, j: number): void => { const k = pointOf(i, j); if (q.goals.has(k)) return; q.goals.add(k); if (reached(q, i, j) !== FREE) q.met ??= [i, j]; if (q.back.next >= 0 && !q.back.seen.has(k)) { q.back.seen.add(k); q.back.due.push(i, j); } };
    for (;;) {
      if (!this.spread(q.from, end, begin) || !this.spread(q.to, end, goal)) return 'later';
      if (!q.from.any) { if (this.wider(q.from)) continue; const s = this.near(q.x, q.z); if (!s) return undefined; q.from.any = true; begin(...s); }
      if (!q.to.any) { if (this.wider(q.to)) continue; const g = this.near(q.gx, q.gz); if (!g) return undefined; q.to.any = true; goal(...g); }
      let shut = false;
      while (q.size && q.done < MOST && !q.met) {
        if ((++n & 7) === 0 && performance.now() > end) return 'later';
        if (q.done > LONG && this.pocket(q)) { shut = true; break; }
        const e = this.pop(q), i = q.at[e * 3]!, j = q.at[e * 3 + 1]!, d = q.at[e * 3 + 2]!, c = q.cost[e]!; if (reached(q, i, j) !== FREE) continue; if (d >= 0 && !this.firm(i - DX[d]!, j - DZ[d]!, d)) continue;
        const k = keyOf(i >> 5, j >> 5); let s = q.came.get(k); if (!s) q.came.set(k, (s = new Int8Array(SIDE * SIDE).fill(FREE))); s[(i & 31) * SIDE + (j & 31)] = d; q.done++;
        if (q.goals.has(pointOf(i, j))) { q.met = [i, j]; break; }
        const h = this.at(i, j); for (let t = 0; t < 8; t++) { const u = i + DX[t]!, v = j + DZ[t]!; if (reached(q, u, v) === FREE) { const w = c + this.step(i, j, t, h); if (w < Infinity) this.push(q, w + Math.hypot(u * GRID - q.gx, v * GRID - q.gz) * 1.25, u, v, t, w); } }
      }
      if (q.met) return this.trace(q, q.met);
      if (q.done >= MOST || !(shut ? this.wider(q.to) || this.wider(q.from) : this.wider(q.from) || this.wider(q.to))) return undefined;
    }
  }
  /** One step back from the goal. True once everything from where it can be reached is known and whoever goes there is not among it, so that no search over the whole country has to find that out. */
  private pocket(q: Job): boolean {
    const b = q.back; if (b.next < 0) return false; if (b.next >= b.due.length) return true;
    const i = b.due[b.next++]!, j = b.due[b.next++]!; for (let d = 0; d < 8; d++) { const u = i - DX[d]!, v = j - DZ[d]!, k = pointOf(u, v); if (b.seen.has(k)) continue; const h = this.at(u, v); if (h !== h || this.step(u, v, d, h) === Infinity || !this.firm(u, v, d)) continue; if (reached(q, u, v) !== FREE || b.seen.size > MOST / 8) { b.next = -1; b.due = []; b.seen.clear(); return false; } b.seen.add(k); b.due.push(u, v); }
    return false;
  }
  private push(q: Job, f: number, i: number, j: number, d: number, c: number): void {
    const e = q.n++; if (e >= q.cost.length) { const more = (a: Float64Array): Float64Array => { const b = new Float64Array(a.length * 2); b.set(a); return b; }, room = (a: Int32Array): Int32Array => { const b = new Int32Array(a.length * 2); b.set(a); return b; }; q.cost = more(q.cost); q.at = room(q.at); q.rank = more(q.rank); q.slot = room(q.slot); }
    q.at[e * 3] = i; q.at[e * 3 + 1] = j; q.at[e * 3 + 2] = d; q.cost[e] = c; const { rank, slot } = q; let n = q.size++; while (n) { const p = (n - 1) >> 1; if (rank[p]! <= f) break; rank[n] = rank[p]!; slot[n] = slot[p]!; n = p; } rank[n] = f; slot[n] = e;
  }
  private pop(q: Job): number {
    const { rank, slot } = q, top = slot[0]!, last = --q.size, f = rank[last]!, e = slot[last]!; let n = 0;
    for (;;) { let m = n * 2 + 1; if (m >= last) break; if (m + 1 < last && rank[m + 1]! < rank[m]!) m++; if (rank[m]! >= f) break; rank[n] = rank[m]!; slot[n] = slot[m]!; n = m; } rank[n] = f; slot[n] = e; return top;
  }
}
