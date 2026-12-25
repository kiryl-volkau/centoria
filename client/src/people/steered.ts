import type { Anim, Motion, PersonView, Posture } from '../../../shared/scene.ts';

// Whoever is steered by hand has no way that is known ahead. The world tells every piece of it when it is already over, and a long
// line hands the pieces on unevenly. So such a body is drawn a little in the past, between places that are known, at an even pace.

/** Real milliseconds between two messages about somebody who moves, with the beat of the world and one picture on top. */
const BETWEEN = 150;
const LEAST = 150, MOST = 600;
/** How long the worst delay of the line is remembered. */
const REMEMBERED = 12_000;
/** Longer without a word about them, and they stood still in between. */
const PAUSE = 320;
/** Metres beyond which nobody walks from one place to the next. */
const LEAP = 3;
const AFOOT = new Set<Anim>(['walk', 'run', 'limp', 'carry_walk', 'swim', 'crawl', 'skip']);

const wrap = (a: number): number => { const r = (a + Math.PI) % (Math.PI * 2); return (r < 0 ? r + Math.PI * 2 : r) - Math.PI; };
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** How late the news comes, and how far in the past those are drawn who are steered by hand. */
export class Line {
  /** Simulated time of the page without the small starts of its clock, and its pace. */
  now = 0; rate = 1;
  /** The newest moment of the world that anything was heard about. */
  known = 0;
  delay = 240;
  private late: { real: number; lag: number }[] = [];
  heard(t: number, real: number): void {
    this.known = Math.max(this.known, t);
    if (this.rate > 2 || this.now === 0) return;
    const lag = this.now - t; if (lag > 5000 || lag < -5000) return;
    while (this.late.length && this.late[this.late.length - 1]!.lag <= lag) this.late.pop();
    this.late.push({ real, lag });
  }
  step(seconds: number, now: number, rate: number, real: number): void {
    // The world measures its pace anew every moment. Near the pace of life that is only noise, and nobody walks by it.
    const on = this.now + seconds * 1000 * this.rate, off = now - on;
    this.now = this.now === 0 || rate === 0 || Math.abs(off) > 1500 * Math.max(1, rate) ? now : on + clamp(off * seconds / 1.5, -40 * seconds * Math.max(1, rate), 40 * seconds * Math.max(1, rate)); this.rate = rate > 0.6 && rate < 1.4 ? 1 : rate;
    while (this.late.length > 1 && real - this.late[0]!.real > REMEMBERED) this.late.shift();
    const want = clamp((this.late[0]?.lag ?? 90) + BETWEEN, LEAST, MOST);
    // Never in a jump: later by at most a tenth of the time that passes, and earlier more slowly still.
    this.delay += clamp(want - this.delay, -30 * seconds, 100 * seconds);
  }
  reset(): void { this.late = []; this.delay = 240; this.known = 0; this.now = 0; }
}

interface Spot { t: number; x: number; y: number; z: number; yaw: number; /** Whether they moved on the way here from the place before. */ on: boolean; leap: boolean; q: Motion | null }
export interface Place { x: number; y: number; z: number; yaw: number; moving: boolean }

export class Steered {
  /** The moment that is drawn now. */
  at = 0;
  speed = 0; moving = false; leapt = false;
  /** The motion that is drawn, how they hold themselves at that moment, and where they look. */
  motion: Motion | null = null;
  held: { anim: Anim; posture: Posture };
  glance = 0;
  /** The newest place heard of, when that was, and how fast they went, for whoever steers this body. Undefined on a way that is known ahead. */
  last: { t: number; x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;
  private trail: Spot[] = [];
  private poses: { t: number; anim: Anim; posture: Posture; yaw: number }[] = [];
  private line: Line;
  /** By how much the drawn moment is behind where it should be, evened out. */
  private late = 0;
  private ox = 0; private oy = 0; private oz = 0;
  private px = 0; private py = 0; private pz = 0; private vx = 0; private vz = 0;
  private born = false; private back = false; private turning = false;
  private o = { x: 0, y: 0, z: 0 };
  /** What the body keeps of the place it left, when it gets up from a chair. */
  private sx = 0; private sy = 0; private sz = 0; private went = false;

  constructor(line: Line, view: PersonView, from: Motion['points'][number]) {
    this.line = line; this.held = { anim: view.anim, posture: view.posture }; this.glance = view.yaw;
    const { t, pos } = from; this.trail.push({ t, x: pos[0], y: pos[1], z: pos[2], yaw: view.yaw, on: false, leap: false, q: null });
    this.poses.push({ t, anim: view.anim, posture: view.posture, yaw: view.yaw });
  }

  /** A piece that is over when it is told. Any other way is known ahead. */
  static piece(q: Motion, known: number): boolean { const p = q.points; return p.length >= 2 && p[p.length - 1]!.t <= known + 30; }

  /** Where the drawn moment lies on the way that is known, before and after news about it. */
  private changed(news: () => void): void {
    const a = this.place(this.at), x = a.x, y = a.y, z = a.z; news(); if (!this.born) return;
    const b = this.place(this.at), dx = x - b.x, dy = y - b.y, dz = z - b.z;
    if (Math.hypot(dx, dy, dz) > LEAP) { this.ox = this.oy = this.oz = 0; this.leapt = true; } else { this.ox += dx; this.oy += dy; this.oz += dz; }
  }

  add(q: Motion): void { this.changed(() => {
    const first = q.points[0]!, end = q.points[q.points.length - 1]!, l = this.trail, rest = l[l.length - 1]!.on || q.anim === 'idle' ? null : l[l.length - 1]!;
    if (end.t < l[0]!.t) return;
    while (l.length > 1 && l[l.length - 1]!.t >= first.t) l.pop();
    let was = l[l.length - 1]!; if (was.t >= first.t) was.t = first.t - 1;
    // Between two pieces of one walk the world was only busy. After a rest a gap is a rest.
    const pause = was.on ? 1200 : PAUSE, gap = first.t - was.t, far = Math.hypot(first.pos[0] - was.x, first.pos[1] - was.y, first.pos[2] - was.z), span = end.t - first.t;
    const pace = span > 0 ? Math.hypot(end.pos[0] - first.pos[0], end.pos[2] - first.pos[2]) / span * 1000 : 0;
    // The world leaves out pieces between two messages. What lies between two known places is gone evenly.
    if (gap > pause && far > 0.02) { was = { ...was, t: first.t - Math.min(gap, 150), on: false, leap: false, q: null }; l.push(was); }
    const single = q.points.length === 1;
    for (const [i, p] of q.points.entries()) {
      const o = q.points[i - 1], goes = o !== undefined && Math.hypot(p.pos[0] - o.pos[0], p.pos[1] - o.pos[1], p.pos[2] - o.pos[2]) > 0.002;
      const leap = i === 0 && far > LEAP && far > pace * (gap / 1000) * 2 + LEAP;
      l.push({ t: p.t, x: p.pos[0], y: p.pos[1], z: p.pos[2], yaw: p.yaw, on: !leap && (goes || i === 0 && (far > 0.02 || !single && gap <= pause)), leap, q });
    }
    // They stopped after this piece, and that was told a moment before it.
    if (rest && rest.t > end.t && !rest.on) l.push({ ...rest, x: end.pos[0], y: end.pos[1], z: end.pos[2], on: false });
    // How fast they went at the end of it, over its last tenth of a second.
    const by = Steered.piece(q, this.line.known); let k = q.points.length - 1; const stood = k > 0 && end.pos.every((v, i) => Math.abs(v - q.points[k - 1]!.pos[i]!) < 0.002); while (k > 0 && !stood && end.t - q.points[k]!.t < 90) k--;
    const from = q.points[k]!, long = end.t - from.t, v = (i: number): number => (long > 0 ? (end.pos[i]! - from.pos[i]!) / long * 1000 : 0);
    this.last = by || single ? { t: end.t, x: end.pos[0], y: end.pos[1], z: end.pos[2], vx: v(0), vy: v(1), vz: v(2) } : null;
    this.prune();
  }); }

  view(v: PersonView, t: number): void {
    const p = this.poses[this.poses.length - 1]!; if (p.anim !== v.anim || p.posture !== v.posture || p.yaw !== v.yaw) this.poses.push({ t, anim: v.anim, posture: v.posture, yaw: v.yaw });
    const e = this.trail[this.trail.length - 1]!; if (AFOOT.has(v.anim) || t < e.t || e.q?.anim === 'idle' && t - e.t < PAUSE) return;
    const far = Math.hypot(v.pos[0] - e.x, v.pos[1] - e.y, v.pos[2] - e.z);
    if (!e.on && far < 0.01) return;
    this.changed(() => {
      if (far > 0.01 && t - e.t > 150) this.trail.push({ ...e, t: t - 150, on: false, leap: false, q: null });
      this.trail.push({ t: Math.max(t, e.t + 1), x: v.pos[0], y: v.pos[1], z: v.pos[2], yaw: v.yaw, on: false, leap: far > LEAP, q: null });
      if (this.last && far > 0.01) this.last = { t, x: v.pos[0], y: v.pos[1], z: v.pos[2], vx: 0, vy: 0, vz: 0 }; else if (this.last) { this.last.vx = this.last.vy = this.last.vz = 0; }
      this.prune();
    });
  }
  private prune(): void { const l = this.trail; while (l.length > 2 && l[1]!.t < this.at - 1000) l.shift(); while (l.length > 400) l.shift(); while (this.poses.length > 1 && this.poses[1]!.t <= this.at) this.poses.shift(); }

  /** The place on the way at a moment. After its known end it goes on for a quarter of a second at most and comes to rest softly. */
  private place(t: number): { x: number; y: number; z: number; on: boolean; yaw: number; q: Motion | null } {
    const l = this.trail; let i = l.length - 1; while (i > 0 && l[i - 1]!.t > t) i--;
    const b = l[i]!;
    if (t <= b.t && i > 0) {
      const a = l[i - 1]!, k = b.leap ? (t >= b.t ? 1 : 0) : clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1), stands = !b.on && Math.hypot(b.x - a.x, b.z - a.z) < 0.02;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, on: !stands && !b.leap, yaw: a.yaw + wrap(b.yaw - a.yaw) * k, q: b.q ?? a.q };
    }
    const over = t - b.t; if (!b.on || over <= 0 || i === 0 || this.line.known > b.t + PAUSE && over > 0 && b.q?.anim !== 'idle') return { x: b.x, y: b.y, z: b.z, on: false, yaw: b.yaw, q: b.q };
    let j = i - 1; while (j > 0 && b.t - l[j]!.t < 90 && l[j]!.on) j--; const a = l[j]!, s = Math.max(1, b.t - a.t), g = (over < 120 ? over : 120 + 130 * (1 - Math.exp((120 - over) / 130))) / s;
    return { x: b.x + (b.x - a.x) * g, y: b.y + (b.y - a.y) * g * 0.5, z: b.z + (b.z - a.z) * g, on: over < 500, yaw: b.yaw, q: b.q };
  }

  /** Goes on by one picture and says where the body is to be drawn, and which way its feet point. */
  draw(seconds: number, facing: number, out: Place): Place {
    const { line } = this, want = line.now - line.delay, off = want - this.at, l = this.trail;
    if (!this.born || Math.abs(off) > 1500) { this.at = want; }
    else {
      const here = this.place(this.at);
      if (!here.on && !this.moving) {
        // Nobody sees at which moment somebody stands. The next way begins at its beginning all the same.
        const next = l.find((s) => s.on && s.t > this.at), from = next ? l[l.indexOf(next) - 1]?.t ?? next.t : Infinity;
        this.at = Math.max(this.at, Math.min(want, Math.max(this.at, from))); this.late = want - this.at;
      } else {
        this.late += (off - this.late) * (1 - Math.exp(-seconds / 0.5));
        const end = l[l.length - 1]!, step = seconds * 1000 * line.rate, to = this.at + step * (1 + clamp(this.late / 1500, -0.08, 0.1));
        // Without news the drawn moment waits at the end of what is known, so that nothing is left out afterwards.
        this.at = end.on && to > end.t + 250 ? Math.max(this.at, Math.min(to, end.t + 250)) : to;
      }
    }
    const p = this.place(this.at), k = Math.exp(-seconds * 4.5); this.ox *= k; this.oy *= k; this.oz *= k;
    const x = p.x + this.ox, y = p.y + this.oy, z = p.z + this.oz;
    if (!this.born) { this.born = true; this.px = x; this.py = y; this.pz = z; }
    if (Math.hypot(x - this.px, y - this.py, z - this.pz) > LEAP * 0.7 + this.speed * seconds * 2) { this.leapt = true; this.px = x; this.pz = z; }
    const e = 1 - Math.exp(-seconds * 14), n = Math.max(seconds, 1e-3);
    this.vx += ((x - this.px) / n - this.vx) * e; this.vz += ((z - this.pz) / n - this.vz) * e; const rise = Math.abs(y - this.py) / n;
    this.px = x; this.py = y; this.pz = z; this.speed = Math.hypot(this.vx, this.vz);
    this.moving = p.on && (this.speed > (this.moving ? 0.12 : 0.25) || p.q?.anim === 'idle' && rise > 0.2); this.motion = p.q; if (!this.moving && !p.on) this.speed = 0;
    let pose = this.poses[0]!; for (const q of this.poses) if (q.t <= this.at || q === pose) pose = q; this.held = pose; this.glance = p.on ? p.yaw : pose.yaw;
    out.x = x; out.y = y; out.z = z; out.moving = this.moving; out.yaw = this.feet(facing); return out;
  }

  /** The body follows the way it goes. Whoever stands turns their feet only after a wider glance. */
  private feet(facing: number): number {
    if (this.moving && this.speed > 0.2) {
      const way = Math.atan2(-this.vx, -this.vz), aside = Math.abs(wrap(way - this.glance));
      this.back = aside > (this.back ? 1.75 : 2.1); this.turning = false; return this.back ? wrap(way + Math.PI) : way;
    }
    this.back = false; if (this.held.posture !== 'stand' || this.held.anim !== 'idle' && this.held.anim !== 'talk' && this.held.anim !== 'listen') return this.glance;
    const aside = Math.abs(wrap(this.glance - facing)); this.turning = aside > (this.turning ? 0.12 : 0.85); return this.turning ? this.glance : facing;
  }
  /** They have stood for a while, and nothing is left to be drawn late. */
  get over(): boolean { const e = this.trail[this.trail.length - 1]!; return !this.moving && this.at > e.t + 10_000; }
  get backwards(): boolean { return this.back; }
  /** Puts a body on its drawn place. What is left of a chair or a push goes away on the first steps. */
  put(a: { x: number; y: number; z: number; yaw: number }, s: Place, seconds: number): void {
    if (!this.went) { this.sx = a.x - s.x; this.sy = a.y - s.y; this.sz = a.z - s.z; if (Math.hypot(this.sx, this.sy, this.sz) > LEAP) this.sx = this.sy = this.sz = 0; this.went = true; }
    const k = Math.exp(-seconds * 7); this.sx *= k; this.sy *= k; this.sz *= k;
    a.x = s.x + this.sx; a.z = s.z + this.sz; a.y += (s.y + this.sy - a.y) * (1 - Math.exp(-seconds * 22)); a.yaw += clamp(wrap(s.yaw - a.yaw) * (1 - Math.exp(-seconds * 10)), -7 * seconds, 7 * seconds);
  }
  rests(): void { this.went = false; }
}

/** The steps of whoever looks out of this body. They go at once as the wish does, and the world, which hears of it later, is met without being seen. */
export class Ahead {
  /** How much later than the wish the world moves this body, in milliseconds of its own time. */
  round = 250;
  /** What the world does with the wish: its speed for each way of going, and where it is held up or slides along something. */
  private paces = new Map<string, number>();
  private path: { t: number; x: number; z: number; wx: number; wz: number; way: string }[] = [];
  private newest = -1; private ex = 0; private ez = 0; private since = 0; private wished = false; private timed = false; private restX = 0; private restZ = 0;
  private barred = 0; private slideX = 0; private slideZ = 0; private closing = false;
  reset(): void { this.path = []; this.newest = -1; this.ex = this.ez = 0; this.wished = false; this.barred = 0; this.closing = false; }

  /** Metres between the body as it is seen from inside and the one in the world, both at the same moment. */
  get gap(): number { return Math.hypot(this.ex, this.ez); }

  /** Moves the feet by one picture. `free` says whether a step goes through. */
  step(f: { x: number; z: number }, seconds: number, now: number, wish: { x: number; z: number }, way: string, guess: number, s: NonNullable<Steered['last']>, free: (x: number, z: number) => boolean): void {
    const going = wish.x !== 0 || wish.z !== 0, l = this.path;
    if (going && !this.wished) { this.since = now; this.timed = false; this.restX = s.x; this.restZ = s.z; }
    this.wished = going;
    if (s.t !== this.newest) { this.newest = s.t; this.news(s, now, guess); }
    const v = this.paces.get(way) ?? guess;
    if (going) {
      const b = this.barred, x = f.x + ((wish.x * (1 - b)) * v + this.slideX * b) * seconds, z = f.z + ((wish.z * (1 - b)) * v + this.slideZ * b) * seconds;
      if (free(x, z)) { f.x = x; f.z = z; } else if (free(x, f.z)) f.x = x; else if (free(f.x, z)) f.z = z;
    } else if (now - s.t > 300 + this.round && now - this.last(going) > 300 + this.round) { this.ex = s.x - f.x; this.ez = s.z - f.z; }
    const e = Math.hypot(this.ex, this.ez); if (e > 0.02) {
      // On the way a little faster or slower is not noticed. Whoever stands is left alone, unless the gap is one that matters.
      if (!going) this.closing = e > (this.closing ? 0.22 : 0.45); else this.closing = false;
      const most = going ? Math.max(0.08 * v, e > 1.2 ? (e - 1.2) * 1.5 : 0, this.barred * e * 3) : this.closing ? Math.max(0.3, (e - 0.8) * 2) : 0, d = Math.min(e * 1.5, most) * seconds / e, dx = this.ex * d, dz = this.ez * d;
      f.x += dx; f.z += dz; this.ex -= dx; this.ez -= dz; for (const p of l) { p.x += dx; p.z += dz; }
    }
    l.push({ t: now, x: f.x, z: f.z, wx: wish.x, wz: wish.z, way }); while (l.length > 2 && now - l[1]!.t > 3000) l.shift();
  }
  private last(going: boolean): number { if (going) return this.newest; for (let i = this.path.length - 1; i >= 0; i--) { const p = this.path[i]!; if (p.wx || p.wz) return p.t; } return -1e12; }
  private when(t: number): { x: number; z: number; wx: number; wz: number; way: string } | null { const l = this.path; if (!l.length || t < l[0]!.t) return null; let i = l.length - 1; while (i > 0 && l[i - 1]!.t >= t) i--; const b = l[i]!, a = l[i - 1]; if (!a || t >= b.t) return b; const k = (t - a.t) / Math.max(1, b.t - a.t); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, wx: b.wx, wz: b.wz, way: b.way }; }

  private news(s: NonNullable<Steered['last']>, now: number, guess: number): void {
    const v = Math.hypot(s.vx, s.vz);
    if (this.wished && !this.timed && v > 0.2 && s.t > this.since) {
      // The first steps in the world tell when it heard the wish.
      const began = s.t - Math.hypot(s.x - this.restX, s.z - this.restZ) / v * 1000, r = began - this.since; if (r > -150 && r < 2500) this.round = Math.max(0, r); this.timed = true;
    }
    const q = this.when(s.t - this.round); if (!q) return; const w = this.when(s.t - this.round - 220), wish = Math.hypot(q.wx, q.wz) > 0, steady = wish && w !== null && Math.hypot(w.wx - q.wx, w.wz - q.wz) < 0.35 && w.way === q.way;
    if (steady) {
      // Snow, a load or a hurt leg make every step slower and leave its direction alone. A wall turns or stops it.
      const usual = this.paces.get(q.way) ?? guess, along = (s.vx * q.wx + s.vz * q.wz);
      if (v > 0.12 && along > v * 0.9) { this.barred *= 0.4; if (this.barred < 0.05) this.barred = 0; this.paces.set(q.way, this.paces.has(q.way) ? usual + (v - usual) * 0.3 : v); }
      else { this.barred += (1 - this.barred) * 0.6; this.slideX = s.vx; this.slideZ = s.vz; }
    } else if (this.barred) this.barred *= 0.6;
    this.ex = s.x - q.x; this.ez = s.z - q.z; void now;
  }
}
