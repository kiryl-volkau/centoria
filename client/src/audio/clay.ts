// Pure sound making: numbers in, samples out. No page and no clock, so it runs in a worker and can be measured anywhere.

/** Enough for everything that is meant to be soft, and half the work of the full rate. */
export const RATE = 24_000;
export type Rng = () => number;
type Curve = (u: number) => number;
type Of = number | Curve;
const at = (v: Of, u: number): number => (typeof v === 'number' ? v : v(u));

export function dice(seed: number): Rng { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const among = (r: Rng, a: number, b: number): number => a + r() * (b - a);
export const one = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
/** Rises softly until the share `up`, then dies away. The larger `fall`, the sooner. */
export const swell = (up: number, fall = 2): Curve => (u) => (u < up ? Math.sin((Math.PI / 2) * (u / up)) ** 2 : ((1 - u) / (1 - up)) ** fall);
/** In and out over the given shares, even in between. */
export const held = (up: number, down: number): Curve => (u) => (u < up ? Math.sin((Math.PI / 2) * (u / up)) ** 2 : u > 1 - down ? Math.sin((Math.PI / 2) * ((1 - u) / down)) ** 2 : 1);
/** Smoothly from point to point, points spread evenly. */
export const path = (...p: number[]): Curve => (u) => { const k = Math.min(p.length - 1.000001, Math.max(0, u * (p.length - 1))), i = Math.floor(k), f = k - i, s = f * f * (3 - 2 * f); return p[i]! + (p[i + 1]! - p[i]!) * s; };
/** Slow chance between 0 and 1 that comes round again after `seconds`. */
export function drift(r: Rng, seconds: number, perSecond: number): (t: number) => number {
  const n = Math.max(2, Math.round(seconds * perSecond)), v = Float64Array.from({ length: n }, () => r());
  return (t) => { const k = (((t / seconds) % 1) + 1) % 1 * n, i = Math.floor(k), f = k - i, s = f * f * (3 - 2 * f); return v[i % n]! + (v[(i + 1) % n]! - v[i % n]!) * s; };
}

export class Clay {
  readonly d: Float32Array<ArrayBuffer>;
  private r: Rng;
  constructor(seconds: number, r: Rng) { this.d = new Float32Array(Math.ceil(seconds * RATE)); this.r = r; }
  get seconds(): number { return this.d.length / RATE; }

  /** Air that is stirred: noise through a filter that may move while it sounds. */
  air(t: number, long: number, gain: number, env: Curve, f: Of, q: Of = 0.7, way: 'band' | 'low' | 'high' = 'band'): this {
    const { d, r } = this, a = Math.max(0, Math.round(t * RATE)), n = Math.round(long * RATE);
    let i1 = 0, i2 = 0, a1 = 0, a2 = 0, a3 = 0, k = 1;
    for (let i = 0; i < n && a + i < d.length; i++) {
      const u = i / n;
      if (i % 32 === 0) { const g = Math.tan((Math.PI * Math.min(RATE * 0.45, Math.max(20, at(f, u)))) / RATE); k = 1 / at(q, u); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const x = r() * 2 - 1, v3 = x - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3;
      i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
      d[a + i]! += gain * env(u) * (way === 'band' ? v1 * k : way === 'low' ? v2 : x - k * v1 - v2);
    }
    return this;
  }
  /** Something solid that was struck: each part has a pitch, a strength and the seconds until it is gone. */
  struck(t: number, parts: readonly (readonly [f: number, gain: number, gone: number])[], gain = 1, soft = 0.0015): this {
    const { d } = this, a = Math.max(0, Math.round(t * RATE));
    for (const [f, g, gone] of parts) {
      const w = (2 * Math.PI * f) / RATE, c = 2 * Math.cos(w), n = Math.min(d.length - a, Math.ceil(gone * 1.1 * RATE)), fade = Math.exp(-6.9 / (gone * RATE)), s = Math.max(1, soft * RATE);
      let y1 = -Math.sin(w), y2 = -Math.sin(2 * w), e = gain * g;
      for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; const up = i < s ? 0.5 - 0.5 * Math.cos((Math.PI * i) / s) : 1; d[a + i]! += y * e * up; e *= fade; }
    }
    return this;
  }
  /** Many tiny knocks at chance moments: grit, drops, embers, dry stalks. */
  grains(t: number, long: number, perSecond: number, gain: number, low: number, high: number, gone: number, env: Curve = () => 1): this {
    const { r } = this;
    for (let q = -Math.log(1 - r()) / perSecond; q < long; q += -Math.log(1 - r()) / perSecond) this.struck(t + q, [[low * (high / low) ** r(), 1, gone * among(r, 0.6, 1.6)]], gain * env(q / long) * Math.min(3, -Math.log(1 - r())), 0.0008);
    return this;
  }
  /** A bubble of air that closes in water. */
  bubble(t: number, f: number, gain: number, gone = 0.05, rise = 0.5): this {
    const { d } = this, a = Math.max(0, Math.round(t * RATE)), n = Math.min(d.length - a, Math.round(gone * RATE)); let p = 0;
    for (let i = 0; i < n; i++) { const u = i / n; p += (2 * Math.PI * f * (1 + rise * u * u)) / RATE; d[a + i]! += gain * Math.sin(p) * Math.min(1, i / 40) * (1 - u) ** 2.2; }
    return this;
  }
  /** A clear tone that glides, as birds and glass make it. */
  pipe(t: number, long: number, f: Curve, env: Curve, gain: number, second = 0.06, breath = 0): this {
    const { d, r } = this, a = Math.max(0, Math.round(t * RATE)), n = Math.round(long * RATE); let p = 0, low = 0;
    for (let i = 0; i < n && a + i < d.length; i++) { const u = i / n; p += (2 * Math.PI * f(u)) / RATE; low += 0.12 * (r() * 2 - 1 - low); d[a + i]! += gain * env(u) * (Math.sin(p) * (1 + breath * low * 4) + second * Math.sin(2 * p)); }
    return this;
  }
  /** A throat: puffs of air from the cords, shaped by the mouth. `shake` is how uneven the cords beat, `breath` how much air slips past them. */
  throat(t: number, long: number, f0: Curve, env: Curve, mouth: readonly (readonly [f: Of, width: number, gain: number])[], gain: number, o: { shake?: number; breath?: number; open?: number } = {}): this {
    const { d, r } = this, a = Math.max(0, Math.round(t * RATE)), n = Math.round(long * RATE), open = o.open ?? 0.62, shake = o.shake ?? 0.015, breath = o.breath ?? 0.05;
    const m = mouth.map(() => ({ i1: 0, i2: 0, a1: 0, a2: 0, a3: 0, k: 1 }));
    let p = 0, was = 0, wob = 0, amp = 1;
    for (let i = 0; i < n && a + i < d.length; i++) {
      const u = i / n; p += (f0(u) * (1 + wob)) / RATE;
      if (p >= 1) { p -= 1; wob = (r() - 0.5) * 2 * shake; amp = 1 - r() * shake * 4; }
      const flow = p < open ? amp * 6.75 * (p / open) ** 2 * (1 - p / open) : 0, x = (flow - was) * 6 + breath * (r() * 2 - 1) * (0.35 + 0.65 * flow); was = flow;
      let y = 0;
      for (let j = 0; j < m.length; j++) {
        const q = m[j]!, [f, wide, g] = mouth[j]!;
        if (i % 32 === 0) { const v = at(f, u), z = Math.tan((Math.PI * Math.min(RATE * 0.45, v)) / RATE); q.k = wide / v; q.a1 = 1 / (1 + z * (z + q.k)); q.a2 = z * q.a1; q.a3 = z * q.a2; }
        const v3 = x - q.i2, v1 = q.a1 * q.i1 + q.a2 * v3, v2 = q.i2 + q.a2 * q.i1 + q.a3 * v3; q.i1 = 2 * v1 - q.i1; q.i2 = 2 * v2 - q.i2; y += v1 * q.k * g;
      }
      d[a + i]! += gain * env(u) * y;
    }
    return this;
  }
  /** What the place gives back: many faint, dull answers that thin out. */
  room(gone: number, wet: number, dull: number, first = 0.018): this {
    const { d, r } = this, from = d.slice(), k = 1 - Math.exp((-2 * Math.PI * dull) / RATE), taps = Math.min(70, Math.round(24 + gone * 22)); let low = 0, low2 = 0;
    for (let i = 0; i < from.length; i++) { low += k * (from[i]! - low); low2 += k * (low - low2); from[i] = low2; }
    for (let j = 0; j < taps; j++) { const t = first + (gone - first) * ((j + r()) / taps) ** 1.4, o = Math.round(t * RATE), g = (wet * (r() < 0.5 ? -1 : 1) * Math.exp((-4.6 * t) / gone) * 2.2) / Math.sqrt(taps); for (let i = 0; i + o < d.length; i++) d[i + o]! += from[i]! * g; }
    return this;
  }
  /** Makes everything loud or soft by a curve over its whole length. */
  shape(f: (t: number) => number): this { const { d } = this; for (let i = 0; i < d.length; i++) d[i]! *= f(i / RATE); return this; }
  blend(o: Clay, gain: number): this { const { d } = this; for (let i = 0; i < d.length && i < o.d.length; i++) d[i]! += o.d[i]! * gain; return this; }
}

function pass(d: Float32Array, b: readonly number[], a: readonly number[]): Float32Array<ArrayBuffer> { const y = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i]!, v = b[0]! * x + b[1]! * x1 + b[2]! * x2 - a[0]! * y1 - a[1]! * y2; x2 = x1; x1 = x; y2 = y1; y1 = v; y[i] = v; } return y; }
function cut(d: Float32Array, f: number, way: 'low' | 'high', q = 0.707): Float32Array<ArrayBuffer> { const w = (2 * Math.PI * Math.min(f, RATE * 0.45)) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), n = 1 + al, s = way === 'low' ? (1 - c) / 2 : (1 + c) / 2; return pass(d, [s / n, (way === 'low' ? 1 - c : -1 - c) / n, s / n], [(-2 * c) / n, (1 - al) / n]); }
/** Weighs a sound as an ear does, by the filters of BS.1770. */
function weighed(d: Float32Array): Float32Array {
  let k = Math.tan((Math.PI * 1681.97) / RATE); const q = 0.70718, h = 10 ** (3.99984 / 20), b = h ** 0.49967; let n = 1 + k / q + k * k;
  const x = pass(d, [(h + (b * k) / q + k * k) / n, (2 * (k * k - h)) / n, (h - (b * k) / q + k * k) / n], [(2 * (k * k - 1)) / n, (1 - k / q + k * k) / n]);
  k = Math.tan((Math.PI * 38.135) / RATE); n = 1 + k / 0.50033 + k * k; return pass(x, [1, -2, 1], [(2 * (k * k - 1)) / n, (1 - k / 0.50033 + k * k) / n]);
}
/** The loudest 400 ms of all channels together, in LUFS. */
export function loudest(ears: readonly Float32Array[]): number {
  const w = ears.map(weighed), hop = RATE / 50, n = Math.ceil(ears[0]!.length / hop), e = new Float64Array(n + 20);
  for (const d of w) for (let i = 0; i < d.length; i++) e[Math.floor(i / hop)]! += d[i]! * d[i]!;
  let run = 0, top = 0; for (let i = 0; i < n + 20; i++) { run += e[i]!; if (i >= 20) run -= e[i - 20]!; top = Math.max(top, run); }
  return top > 0 ? -0.691 + 10 * Math.log10(top / (0.4 * RATE)) : -120;
}

/** The last touch: no rumble, no edge, a soft beginning and end, and the loudness that was asked for. */
export function finish(ears: Float32Array<ArrayBuffer>[], o: { loud: number; peak: number; low: number; high: number; loop?: number }): Float32Array<ArrayBuffer>[] {
  let out = ears.map((d) => cut(cut(cut(d, o.low, 'high'), o.high, 'low'), o.high * 1.25, 'low'));
  if (o.loop) {
    // The end runs into the beginning without a seam.
    const f = Math.round(o.loop * RATE);
    out = out.map((d) => { const n = d.length - f, q = d.slice(0, n); for (let i = 0; i < f; i++) { const u = ((i / f) * Math.PI) / 2; q[i] = d[i]! * Math.sin(u) + d[n + i]! * Math.cos(u); } return q; });
  } else for (const d of out) {
    const a = Math.round(0.002 * RATE), b = Math.min(d.length >> 2, Math.round(0.05 * RATE));
    for (let i = 0; i < a; i++) d[i]! *= i / a;
    for (let i = 0; i < b; i++) d[d.length - 1 - i]! *= Math.sin(((i / b) * Math.PI) / 2) ** 2;
  }
  const g = 10 ** ((o.loud - loudest(out)) / 20), top = 10 ** (o.peak / 20), knee = top * 0.6;
  // Peaks bend instead of breaking.
  for (const d of out) for (let i = 0; i < d.length; i++) { const v = d[i]! * g, m = Math.abs(v); d[i] = m <= knee ? v : Math.sign(v) * (knee + (top - knee) * Math.tanh((m - knee) / (top - knee))); }
  return out;
}
