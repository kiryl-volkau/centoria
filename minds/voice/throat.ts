// Gives a synthetic voice the cords, the breath and the melody of one person. The system speaks every sentence alike,
// whoever says it, and for Russian it may have one single voice for women, men, children and old people. The sound is
// taken apart into what the vocal cords do and what the throat and mouth make of it. The beats of the cords are laid down
// again in another rhythm, and the same throat turns them into speech, so nothing is left hollow between two of them.

const HOP_MS = 5;
const LOWEST = 65;
const HIGHEST = 420;
/** This alike from one beat to the next, and it is a voice and no hiss. */
const VOICED = 0.62;
/** Without a voice the pieces only follow one another. */
const PLAIN_MS = 8;

const middle = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

/** Length of one beat in samples for every hop, 0 where there is no voice. */
function beats(d: Int16Array, rate: number): number[] {
  // A coarse look at a seventh of the work, then a fine one around what it found.
  const by = Math.max(1, Math.round(rate / 7000)), n = Math.floor(d.length / by), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < by; k++) s += d[i * by + k]!; x[i] = s / by; }
  let all = 0;
  for (const v of x) all += v * v;
  const floor = (all / Math.max(1, n)) * 0.02, r = rate / by, from = Math.floor(r / HIGHEST), to = Math.ceil(r / LOWEST), wide = Math.round(r * 0.024), out: number[] = [];
  for (let at = 0; at < d.length; at += (rate * HOP_MS) / 1000) {
    const s = Math.round(at / by - wide / 2);
    if (s < 0 || s + wide + to >= n) { out.push(0); continue; }
    let own = 0;
    for (let i = 0; i < wide; i++) own += x[s + i]! ** 2;
    if (own / wide < floor) { out.push(0); continue; }
    let best = 0, lag = 0;
    for (let l = from; l <= to; l++) {
      let both = 0, other = 0;
      for (let i = 0; i < wide; i++) { both += x[s + i]! * x[s + i + l]!; other += x[s + i + l]! ** 2; }
      const v = both / Math.sqrt(own * other + 1);
      // Two beats are as alike as one. The shorter one is meant.
      if (v > best + 0.03) { best = v; lag = l; }
    }
    if (best < VOICED) { out.push(0); continue; }
    let top = -Infinity, fine = lag * by;
    for (let l = Math.max(2, (lag - 1) * by); l <= (lag + 1) * by; l++) { let both = 0; for (let i = 0, p = Math.round(at - (wide * by) / 2); i < wide * by; i += 2) both += d[p + i]! * (d[p + i + l] ?? 0); if (both > top) { top = both; fine = l; } }
    out.push(fine);
  }
  // A single odd value is a slip and no leap of the voice.
  return out.map((v, i) => (v ? middle(out.slice(Math.max(0, i - 2), i + 3).filter(Boolean)) : 0));
}

/** The usual pitch of a voice, or 0 when there is none in it. */
export function pitchOf(d: Int16Array, rate: number): number {
  const all = beats(d, rate).filter(Boolean);
  return all.length > 5 ? rate / middle(all) : 0;
}

/** What somebody's cords and breath do with a sentence. */
export interface Way {
  /** The middle of the melody in hertz. */ pitch: number;
  /** How far the melody of the voice used goes up and down, times. */ range: number;
  /** Ups and downs of one's own, in semitones. */ sway: number;
  /** Which words are drawn out and which are hurried, as a share of their length. */ rubato: number;
  /** How uneven one beat is against the next, 0 to 1. */ rough: number;
  tremble: { hz: number; semitones: number };
  /** Air beside the voice, 0 to 1. At 1 there is only air, which is a whisper. */ breath: number;
  /** Decides where the ups and downs fall. */ seed: number;
}

const EMPHASIS = 0.94;
const HEARD = 0.03;

/** Even numbers from 0 to 1, the same again for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
}
/** A soft line through random points from -1 to 1, one every so many seconds. */
function line(next: () => number, seconds: number, every: number): (t: number) => number {
  const at = Array.from({ length: Math.ceil(seconds / every) + 3 }, () => next() * 2 - 1);
  return (t) => { const x = Math.max(0, t / every), i = Math.min(at.length - 2, Math.floor(x)), k = x - i, s = k * k * (3 - 2 * k); return at[i]! * (1 - s) + at[i + 1]! * s; };
}

/** The shape of throat and mouth around every hop, as a filter that takes it away. */
function shapes(x: Float32Array, rate: number, hop: number, order: number): Float32Array[] {
  const wide = Math.round(rate * 0.028), w = Float32Array.from({ length: wide }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / wide)), out: Float32Array[] = [], r = new Float64Array(order + 1), part = new Float32Array(wide);
  for (let at = 0; at < x.length + hop; at += hop) {
    const from = Math.round(at - wide / 2);
    for (let i = 0; i < wide; i++) part[i] = (x[from + i] ?? 0) * w[i]!;
    for (let l = 0; l <= order; l++) { let s = 0; for (let i = l; i < wide; i++) s += part[i]! * part[i - l]!; r[l] = s * Math.exp(-0.5 * ((2 * Math.PI * 45 * l) / rate) ** 2); }
    r[0] = r[0]! * 1.0002 + 1;
    const a = new Float64Array(order + 1); a[0] = 1; let left = r[0]!;
    for (let i = 1; i <= order; i++) {
      let k = r[i]!;
      for (let j = 1; j < i; j++) k += a[j]! * r[i - j]!;
      k = -k / left;
      for (let j = 1; j <= i >> 1; j++) { const p = a[j]!, q = a[i - j]!; a[j] = p + k * q; if (j !== i - j) a[i - j] = q + k * p; }
      a[i] = k;
      left *= 1 - k * k;
    }
    out.push(Float32Array.from(a));
  }
  return out;
}

/** The same words out of the same throat, said by other cords. usual: the middle pitch of the voice used, 0 when unknown. */
export function revoiced(d: Int16Array, rate: number, usual: number, w: Way): Int16Array {
  if (!d.length || !usual) return d;
  const next = dice(w.seed), hop = (rate * HOP_MS) / 1000, order = Math.round(rate / 1000) + 2, beat = beats(d, rate), x = new Float32Array(d.length), left = new Float32Array(d.length), seconds = d.length / rate;
  for (let i = 0; i < x.length; i++) x[i] = d[i]! - EMPHASIS * (d[i - 1] ?? 0);
  const shape = shapes(x, rate, hop, order), shapeAt = (i: number): Float32Array => shape[Math.min(shape.length - 1, Math.round(i / hop))]!;
  for (let i = 0; i < x.length; i++) { const a = shapeAt(i); let s = x[i]!; for (let k = 1; k <= order && k <= i; k++) s += a[k]! * x[i - k]!; left[i] = s; }
  // How strong the sound of the cords is around every hop.
  const strong = shape.map((_, i) => { let s = 0; const from = Math.max(0, Math.round((i - 1.5) * hop)), to = Math.min(left.length, Math.round((i + 1.5) * hop)); for (let k = from; k < to; k++) s += left[k]! ** 2; return Math.sqrt(s / Math.max(1, to - from)); });
  // Semitones above the middle of the voice used, without single slips and carried through the sounds that have none.
  const melody = new Float32Array(beat.length); let last = 0;
  for (let i = 0; i < beat.length; i++) { const near = beat.slice(Math.max(0, i - 4), i + 5).filter(Boolean); if (near.length > 2) last = Math.max(-9, Math.min(9, 12 * Math.log2(rate / middle(near) / usual))); melody[i] = last; }
  const sway = line(next, seconds, 0.42), slow = line(next, seconds, 1.3), hurry = line(next, seconds, 0.3), phase = next() * 6.28;
  const pitchAt = (i: number): number => { const t = i / rate; return w.pitch * 2 ** ((melody[Math.min(melody.length - 1, Math.round(i / hop))]! * w.range + sway(t) * w.sway + slow(t) * w.sway * 0.6 + Math.sin(phase + t * 6.283 * w.tremble.hz) * w.tremble.semitones) / 12); };

  const plain = Math.round((rate * PLAIN_MS) / 1000), marks: { at: number; long: number; voiced: boolean }[] = [];
  for (let at = 0, was = 0; at < d.length;) {
    const t = beat[Math.min(beat.length - 1, Math.round(at / hop))] ?? 0;
    if (!t) { marks.push({ at, long: plain, voiced: false }); was = 0; at += plain; continue; }
    // Every piece has the stroke of the cords in the middle.
    const reach = Math.round(t * (was ? 0.2 : 0.5)); let top = -1, peak = at;
    for (let i = Math.max(1, at - reach); i <= Math.min(d.length - 2, at + reach); i++) { const v = Math.abs(left[i - 1]!) + 2 * Math.abs(left[i]!) + Math.abs(left[i + 1]!); if (v > top) { top = v; peak = i; } }
    const before = marks.at(-1)?.at ?? -1;
    if (peak <= before) peak = before + Math.max(1, Math.round(t / 2));
    marks.push({ at: peak, long: t, voiced: true }); was = t; at = peak + t;
  }

  const room = Math.ceil(d.length * (1 + w.rubato) + rate * 0.1), cords = new Float32Array(room), from = new Float32Array(room), voiced = new Uint8Array(room);
  let end = 0;
  for (let s = 0, at = 0, k = 0; s < d.length && at < room - 1;) {
    while (k + 1 < marks.length && Math.abs(marks[k + 1]!.at - s) <= Math.abs(marks[k]!.at - s)) k++;
    const m = marks[k]!, long = m.voiced ? Math.max(rate / 700, (rate / pitchAt(s)) * (1 + w.rough * 0.014 * (next() + next() - 1))) : m.long, stretch = 1 + hurry(s / rate) * w.rubato;
    // Fewer beats carry the same strength, so that a deep voice does not sink below its own hiss.
    const loud = m.voiced ? Math.sqrt(long / m.long) * (1 + w.rough * 0.22 * (next() + next() - 1)) : 1, half = m.voiced ? Math.min(m.long, long) : m.long;
    for (let i = -Math.ceil(half); i <= half; i++) { const a = m.at + i, b = Math.round(at) + i; if (a >= 0 && a < left.length && b >= 0 && b < room) cords[b]! += left[a]! * loud * (0.5 + 0.5 * Math.cos((Math.PI * i) / half)); }
    const step = long / stretch;
    for (let i = 0; i <= long && Math.round(at) + i < room; i++) { from[Math.round(at) + i] = s + (i / long) * step; voiced[Math.round(at) + i] = m.voiced ? 1 : 0; }
    s += step; at += long; end = Math.min(room, Math.round(at));
  }

  const out = new Int16Array(end), y = new Float32Array(end), air = w.breath, keep = Math.sqrt(1 - Math.min(1, air));
  for (let i = 0, soft = 0, was = 0, noise = 0; i < end; i++) {
    const s = from[i]!, a = shapeAt(s);
    let e = cords[i]!;
    if (voiced[i]) { const n = next() + next() + next() - 1.5; noise = n - 0.6 * was; was = n; e = e * keep + noise * strong[Math.min(strong.length - 1, Math.round(s / hop))]! * 1.5 * air; }
    for (let k = 1; k <= order && k <= i; k++) e -= a[k]! * y[i - k]!;
    y[i] = e; soft = e + EMPHASIS * soft;
    out[i] = Math.max(-32_768, Math.min(32_767, Math.round(soft)));
  }
  return out;
}

/** A gentle hill or valley in the sound: how a mouth differs from another one. */
export function coloured(d: Int16Array, rate: number, hills: { hz: number; db: number; wide: number }[]): void {
  for (const { hz, db, wide } of hills) {
    if (Math.abs(db) < 0.2 || hz > rate * 0.45) continue;
    const a = 10 ** (db / 40), o = (2 * Math.PI * hz) / rate, q = Math.sin(o) / (2 * wide), b0 = 1 + q * a, b1 = -2 * Math.cos(o), b2 = 1 - q * a, a0 = 1 + q / a, a2 = 1 - q / a;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) { const x = d[i]!, y = (b0 * x + b1 * x1 + b2 * x2 - b1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = Math.max(-32_768, Math.min(32_767, Math.round(y))); }
  }
}

/** Air drawn in before somebody goes on, for so many samples. */
export function inhaled(length: number, rate: number, loud: number, seed: number): Int16Array {
  const next = dice(seed), out = new Int16Array(length), centre = 1500 + next() * 700;
  let low = 0, band = 0;
  for (let i = 0; i < length; i++) {
    const t = i / length, f = 2 * Math.sin((Math.PI * centre * (0.85 + 0.4 * t)) / rate), x = next() * 2 - 1;
    low += f * band; band += f * (x - low - 0.9 * band);
    out[i] = Math.round(Math.max(-1, Math.min(1, (band * 0.8 + x * 0.12) * Math.sin(Math.PI * t ** 0.7) ** 1.5 * loud)) * 32_767);
  }
  return out;
}

/** Where the sound begins and ends, without the silence around it. */
export function trimmed(d: Int16Array, rate: number): Int16Array {
  let top = 1; for (const v of d) top = Math.max(top, Math.abs(v));
  const bar = Math.min(400, top * HEARD); let a = 0, z = d.length - 1;
  while (a < z && Math.abs(d[a]!) < bar) a++;
  while (z > a && Math.abs(d[z]!) < bar) z--;
  return d.subarray(Math.max(0, a - Math.round(rate * 0.02)), Math.min(d.length, z + Math.round(rate * 0.06)));
}
