// Tells the visitor's voice from the voices that come out of the loudspeakers and back into the microphone. The page knows
// what it is playing at every moment. Whatever the microphone hears that has the same shape a little later is an echo,
// however loud it is. What does not fit that shape is somebody in the room.

const SIZE = 512;
/** Two steps in every piece of 40 ms. */
export const STEP = 480;
/** Edges of the bands, in lines of the spectrum, from about 190 Hz to 5.4 kHz. */
const EDGES = [4, 7, 10, 14, 19, 25, 33, 43, 55, 70, 90, 115];
const BANDS = EDGES.length - 1;
/** Three seconds are remembered. */
const KEPT = 150;
/** The way out through the loudspeaker and back in, at most 600 ms. */
const LAGS = 30;
/** So many steps with sound before a likeness means anything. */
const ENOUGH = 10;
/** This alike, and the microphone hears the loudspeaker. Two people who talk at once hardly ever come this close by chance. */
const ALIKE = 0.7;
/** Less alike than this, and it is somebody in the room. */
const APART = 0.5;
/** What a canceller leaves over is less alike. It counts once it kept the same distance for so many looks, six a second. */
const TRACE = 0.35, STEADY = 15;
/** Less alike than this for so many steps with sound, and nothing comes back at all. An echo varies by about this much. */
const NONE = 0.3, HEARD = 60, SPREAD = Math.log(6);
/** This many times stronger than the expected echo, a band belongs to somebody else. */
const ABOVE = Math.log(1.8);
/** No loudspeaker brings a sound back this many times stronger than it was played, whatever the room is like. */
const MOST = Math.log(60);
/** How fast a room falls silent, for each step. */
const FADE = 0.28;
const FAINT = Math.log(1e-7);

const COS = new Float64Array(SIZE / 2), SIN = new Float64Array(SIZE / 2), WINDOW = new Float64Array(SIZE), TURN = new Uint16Array(SIZE);
for (let i = 0; i < SIZE / 2; i++) { COS[i] = Math.cos((2 * Math.PI * i) / SIZE); SIN[i] = Math.sin((2 * Math.PI * i) / SIZE); }
for (let i = 0; i < SIZE; i++) { WINDOW[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE); let r = 0; for (let b = 1, v = i; b < SIZE; b <<= 1, v >>= 1) r = (r << 1) | (v & 1); TURN[i] = r; }

/** The loudness of each band as a logarithm. */
class Shape {
  private tail = new Float64Array(SIZE);
  private re = new Float64Array(SIZE);
  private im = new Float64Array(SIZE);
  take(p: Int16Array, at: number): Float64Array {
    const { tail, re, im } = this;
    tail.copyWithin(0, STEP);
    for (let i = 0; i < STEP; i++) tail[SIZE - STEP + i] = (p[at + i] ?? 0) / 32_768;
    for (let i = 0; i < SIZE; i++) { re[TURN[i]] = tail[i] * WINDOW[i]; im[i] = 0; }
    for (let n = 2; n <= SIZE; n <<= 1) for (let i = 0; i < SIZE; i += n) for (let k = 0, w = 0, half = n >> 1; k < half; k++, w += SIZE / n) {
      const a = i + k, b = a + half, x = re[b] * COS[w] + im[b] * SIN[w], y = im[b] * COS[w] - re[b] * SIN[w];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
    const out = new Float64Array(BANDS);
    for (let b = 0; b < BANDS; b++) { let sum = 0; for (let i = EDGES[b]; i < EDGES[b + 1]; i++) sum += re[i] * re[i] + im[i] * im[i]; out[b] = Math.max(FAINT, Math.log(sum / (EDGES[b + 1] - EDGES[b]) / SIZE + 1e-12)); }
    return out;
  }
}

export interface Judged {
  /** Something is being played that could come back. */
  played: boolean;
  /** Share of the audible bands that nothing played can explain, 0 to 1. Without anything played it is 1. */
  own: number;
  /** It is known how the loudspeakers sound in this room. Before that only a clear voice should count. */
  known: boolean;
}

export class Echo {
  private heard = new Shape();
  private out = new Shape();
  private mic: Float64Array[] = [];
  private ref: Float64Array[] = [];
  /** Steps with sound among those remembered. */
  private since = 0;
  /** What comes back in each band, compared with what went out. Unknown until something was played. */
  private way: Float64Array | null = null;
  private lag = -1;
  private alike = 0;
  private steady = 0;
  private near = -1;
  private turn = 0;
  /** The least that ever comes back while something is played. With headphones that is nothing. */
  private least: number[][] = Array.from({ length: BANDS }, () => []);
  private clear: Float64Array | null = null;
  private floor = new Float64Array(BANDS).fill(Math.log(1e-5));
  /** Rain, wind and surf, which are played all the time and are no voice. */
  private bed = new Float64Array(BANDS).fill(FAINT);

  /** One piece of the microphone and what was played in the same moment. */
  judge(mic: Int16Array, played: Int16Array | null, /** Somebody speaks through the loudspeakers, or did a moment ago. */ voices = true): Judged {
    let own = 0, any = false;
    for (let at = 0; at + STEP <= mic.length; at += STEP) {
      const m = this.heard.take(mic, at), r = this.out.take(played ?? mic.subarray(0, 0), at);
      this.mic.push(m);
      this.ref.push(r);
      if (this.mic.length > KEPT) { this.mic.shift(); this.ref.shift(); }
      for (let b = 0; b < BANDS; b++) this.floor[b] += m[b] < this.floor[b] ? (m[b] - this.floor[b]) * 0.2 : Math.min(0.004, (m[b] - this.floor[b]) * 0.004);
      if (this.mic.length < ENOUGH) for (let b = 0; b < BANDS; b++) this.bed[b] = Math.min(r[b], this.mic.length === 1 ? 0 : this.bed[b]);
      const s = this.step(m, voices);
      any ||= s.played;
      own += s.own / 2;
    }
    if (++this.turn % 4 === 0 || this.mic.length < ENOUGH * 4) this.learn();
    return { played: any, own, known: (this.way ?? this.clear) !== null };
  }
  /** Another microphone or other loudspeakers: everything is learned anew. */
  forget(): void { this.mic = []; this.ref = []; this.way = this.clear = null; this.least = this.least.map(() => []); this.lag = this.near = -1; this.alike = this.steady = 0; }

  /** What was played around the moment that is heard now, its fading in the room included. */
  private expected(b: number): number {
    const from = this.lag < 0 ? 0 : Math.max(0, this.lag - 1), to = this.lag < 0 ? LAGS : this.lag + 1;
    let top = FAINT;
    for (let l = from; l <= to + 14; l++) { const r = this.ref[this.ref.length - 1 - l]; if (!r) break; top = Math.max(top, r[b] - Math.max(0, l - to) * FADE); }
    return top;
  }
  private step(m: Float64Array, voices: boolean): { played: boolean; own: number } {
    const way = this.way ?? this.clear;
    let audible = 0, free = 0, played = false;
    for (let b = 0; b < BANDS; b++) {
      const r = this.expected(b);
      if (r > Math.max(FAINT + 4, this.bed[b] + 2)) { played = true; const l = this.least[b]; l.push(m[b] - r); if (l.length > KEPT) l.shift(); }
      if (m[b] < this.floor[b] + 2.2) continue;
      audible++;
      if (r <= FAINT + 2 || m[b] > r + (way ? way[b] + ABOVE : MOST)) free++;
    }
    if (!played) return { played, own: 1 };
    // While nothing is known about this room, a likeness decides. A fire that crackles somewhere hides nobody, and no words come out of it.
    const open = !way && (!voices || this.since >= ENOUGH && this.alike < APART);
    return { played, own: audible > 1 ? (open ? audible : free) / Math.max(4, audible) : 0 };
  }

  /** Finds how late and how loud the loudspeakers come back. */
  private learn(): void {
    const n = this.mic.length, when: number[] = [];
    const mean = (d: Float64Array): number => { let s = 0; for (const v of d) s += v; return s / BANDS; };
    const outs = this.ref.map(mean);
    // Speech has gaps. What is left in them is the background.
    if (n >= ENOUGH) for (let b = 0; b < BANDS; b++) this.bed[b] = this.ref.map((r) => r[b]).sort((x, y) => x - y)[Math.floor(n * 0.1)];
    const still = Math.max(FAINT + 3, mean(this.bed) + 1.2);
    for (let i = 0; i < n; i++) if (outs[i] > still) when.push(i);
    this.since = when.length;
    if (when.length < ENOUGH) { this.alike = 0; return; }
    let best = -1, at = -1;
    const score = (lag: number): number => {
      let sum = 0, mm = 0, rr = 0;
      for (let b = 0; b < BANDS; b++) {
        let k = 0, am = 0, ar = 0;
        for (const i of when) if (i + lag < n) { k++; am += Math.max(this.mic[i + lag][b], this.floor[b] + 0.7); ar += this.ref[i][b]; }
        if (k < ENOUGH) return -1;
        am /= k; ar /= k;
        for (const i of when) if (i + lag < n) { const x = Math.max(this.mic[i + lag][b], this.floor[b] + 0.7) - am, y = this.ref[i][b] - ar; sum += x * y; mm += x * x; rr += y * y; }
      }
      // Hardly any movement in the microphone: nothing comes back.
      return mm / (BANDS * when.length) < 0.05 ? 0 : sum / Math.sqrt(mm * rr + 1e-9);
    };
    for (let lag = 0; lag <= LAGS; lag++) { const s = score(lag) + (lag === this.near ? 0.03 : 0); if (s > best) { best = s; at = lag; } }
    this.alike = best;
    // Nobody speaks in every band at every moment. If nothing alike is heard and the quiet moments stay quiet, these are headphones.
    this.clear = best < NONE && this.least.every((l) => l.length >= HEARD) ? Float64Array.from(this.least, (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length * 0.2)] + SPREAD) : best < TRACE ? this.clear : null;
    this.steady = Math.abs(at - this.near) <= 1 && best > TRACE ? this.steady + (outs[n - 1] > still ? 1 : 0) : 0;
    this.near = at;
    if (best < ALIKE && this.steady < STEADY || when.length < ENOUGH * 2) return;
    this.lag = at;
    const fresh = new Float64Array(BANDS);
    for (let b = 0; b < BANDS; b++) {
      const d: number[] = [];
      for (const i of when) if (i + at < n && this.ref[i][b] > FAINT + 3) d.push(this.mic[i + at][b] - this.ref[i][b]);
      d.sort((x, y) => x - y);
      fresh[b] = d.length > 6 ? d[Math.floor(d.length * (best >= ALIKE ? 0.6 : 0.95))] : (this.way?.[b] ?? 0);
    }
    // Two people at once make the way look louder than it is, so it hardly rises unless the likeness is clear.
    if (!this.way) this.way = fresh; else for (let b = 0; b < BANDS; b++) this.way[b] += (fresh[b] - this.way[b]) * (best >= ALIKE ? 0.45 : 0.04);
  }
}
