// Plays what somebody sings or plays, exactly the notes of the piece, at the moment of the world at which each of them falls.
import type { Id, Vec3 } from '../../../shared/units.ts';
import { TICK, lengthOf, type Heard, type Piece } from '../../../shared/music.ts';
import { get } from '../net/api.ts';
import type { Asked, Given } from './music.worker.ts';
import type { Bus, Synth } from './synth.ts';
import { RATE } from './timbre.ts';

/** Somebody or something that music comes from. */
export interface Player { id: Id; pos: Vec3; music: Heard }
/** How far music is followed, how many are heard at once, and how many seconds ahead a phrase is reckoned. */
const REACH = 60, MOST = 12, AHEAD = 2.6, KEPT = 60;
interface Part { gain: GainNode; at: PannerNode | null; src: AudioBufferSourceNode; until: number }
interface Voice { key: string; /** Phrases that were asked for, counted through all rounds. */ next: number; parts: Part[]; seen: number; /** Frames in which they were not in sight. */ missed: number; gone: boolean }

export class Music {
  private s: Synth;
  private worker: Worker | null = null;
  private n = 0;
  private asked = new Map<number, { id: Id; key: string; from: number; /** Nowhere: right at the ears. */ pos: Vec3 | null }>();
  private pieces = new Map<string, Piece | null>();
  private voices = new Map<Id, Voice>();
  /** When each performance began, on the clock of the ears. All who sing in it share this moment, and it never moves while they do: the clock of the world trembles, and music must not. */
  private began = new Map<string, { at: number; seen: number }>();
  constructor(s: Synth) { this.s = s; }

  /** Whoever sounds here now, so that the page can say so. */
  sounds(id: Id): boolean { return !!this.voices.get(id)?.parts.length; }
  clear(): void { for (const v of this.voices.values()) this.end(v, 0.05); this.voices.clear(); this.asked.clear(); this.began.clear(); }

  /** The world falls silent. What somebody listens to for themselves goes on. */
  private leave(seconds: number): void { for (const [id, v] of this.voices) if (v.seen < 1e12) { this.end(v, seconds); this.voices.delete(id); } this.began.clear(); }
  private piece(id: string): Piece | null {
    const had = this.pieces.get(id); if (had !== undefined) return had;
    this.pieces.set(id, null); if (this.pieces.size > KEPT) this.pieces.delete(this.pieces.keys().next().value!);
    void get<Piece>('/api/music/' + encodeURIComponent(id)).then((p) => this.pieces.set(id, p)).catch(() => { setTimeout(() => { if (this.pieces.get(id) === null) this.pieces.delete(id); }, 5000); });
    return null;
  }
  private end(v: Voice, seconds: number): void {
    const t = this.s.now; v.gone = true;
    for (const p of v.parts) { p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, seconds / 3); try { p.src.stop(t + seconds * 1.5); } catch { /* it has ended by itself */ } }
  }
  private give(g: Given): void {
    const a = this.asked.get(g.n), c = this.s.ctx; this.asked.delete(g.n); if (!a || !c || !g.data) return;
    const v = this.voices.get(a.id); if (!v || v.key !== a.key) return;
    const at = a.from + g.t, late = this.s.now + 0.02 - at, long = g.data.length / RATE; if (late > long - 0.2) return;
    const at_ = a.pos ? this.s.at(a.pos, 4.5, 'music', 120) : null, out: AudioNode | undefined = at_ ?? (a.pos ? undefined : (this.s as unknown as { buses: Partial<Record<Bus, AudioNode>> | null }).buses?.music); if (!out) return;
    const b = c.createBuffer(1, g.data.length, RATE), src = c.createBufferSource(), gain = c.createGain(); b.copyToChannel(g.data, 0); src.buffer = b; src.connect(gain).connect(out);
    // Whoever comes along in the middle hears it rise and not break in.
    if (late > 0) { gain.gain.setValueAtTime(0, this.s.now); gain.gain.linearRampToValueAtTime(1, this.s.now + 0.4); src.start(at + late, late); } else src.start(at);
    const part: Part = { gain, at: at_, src, until: at + long }; v.parts.push(part); src.onended = () => { v.parts = v.parts.filter((x) => x !== part); gain.disconnect(); at_?.disconnect(); };
  }

  /** Called for every picture. A fault in here costs the music and never the picture, and is told once. */
  update(eye: { x: number; y: number; z: number }, now: number, rate: number, list: Iterable<Player>): void {
    try { this.follow(eye, now, rate, list); } catch (e) { if (!this.failed) { this.failed = true; console.error('music', e); } }
  }
  private failed = false;
  private follow(eye: { x: number; y: number; z: number }, now: number, rate: number, list: Iterable<Player>): void {
    const s = this.s; if (!s.ready || !s.ctx) return;
    if (rate <= 0 || rate > 4) { this.leave(0.2); return; }
    const near = [...list].map((p) => ({ p, d: Math.hypot(p.pos[0] - eye.x, p.pos[1] - eye.y, p.pos[2] - eye.z) })).filter((x) => x.d < REACH).sort((a, b) => a.d - b.d).slice(0, MOST);
    for (const { p } of near) {
      const h = p.music, key = [h.tune, h.t, h.part, h.home].join('|'), same = String(h.t), x = this.piece(h.tune); let v = this.voices.get(p.id);
      if (v && v.key !== key) { this.end(v, 0.25); v = undefined; } if (!x) continue;
      const len = lengthOf(x), n = x.phrases.length, begins = x.phrases.reduce<number[]>((l, q) => [...l, l.at(-1)! + (q.reduce((a, y) => a + y.len, 0) / TICK) * (60 / x.pace)], [0]);
      let own = this.began.get(same); if (!own) this.began.set(same, own = { at: s.now + (h.t - now) / 1000, seen: 0 }); own.seen = s.now;
      const from = own.at, start = (k: number): number => from + Math.floor(k / n) * len + begins[k % n]!;
      if (!v) { v = { key, next: 0, parts: [], seen: 0, missed: 0, gone: false }; this.voices.set(p.id, v); while (v.next < n * h.times && start(v.next + 1) < s.now + 0.3) v.next++; }
      v.seen = s.now; for (const q of v.parts) if (q.at) { q.at.positionX.setTargetAtTime(p.pos[0], s.now, 0.08); q.at.positionY.setTargetAtTime(p.pos[1], s.now, 0.08); q.at.positionZ.setTargetAtTime(p.pos[2], s.now, 0.08); }
      if (v.next < n * h.times && start(v.next) < s.now + AHEAD) {
        const k = v.next++, round = Math.floor(k / n); this.worker ??= this.hire(); this.asked.set(++this.n, { id: p.id, key, from: from + round * len, pos: p.pos });
        this.worker.postMessage({ n: this.n, piece: x, phrase: k % n, round, as: h, key: p.id + h.t } satisfies Asked);
      }
    }
    // Whoever stops, falls asleep or walks away is let fade and not cut.
    for (const [id, v] of this.voices) if (v.seen < s.now) { if (++v.missed > 6 && v.seen < s.now - 0.4) { this.end(v, 0.5); this.voices.delete(id); } } else v.missed = 0;
    for (const [k, b] of this.began) if (b.seen < s.now - 6) this.began.delete(k);
  }
  private hire(): Worker { const w = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Given>) => this.give(e.data); return w; }

  /** Once through close to the ears, by one voice or several, for whoever looks through the pieces. What it gives back ends it. */
  alone(piece: Piece, l: readonly Omit<Heard, 't' | 'times' | 'tune'>[], ended: () => void = () => {}): () => void {
    const s = this.s, w = this.worker ??= this.hire(), from = s.now + 0.35, mine: [string, Voice, (typeof l)[number]][] = l.map((h) => { const id = 'alone' + ++this.n; const v: Voice = { key: id, next: 0, parts: [], seen: 1e12, missed: 0, gone: false }; this.voices.set(id, v); return [id, v, h]; });
    const begins = piece.phrases.reduce<number[]>((a, q) => [...a, a.at(-1)! + (q.reduce((x, y) => x + y.len, 0) / TICK) * (60 / piece.pace)], [0]);
    const feed = (): void => { for (const [id, v, h] of mine) while (v.next < piece.phrases.length && from + begins[v.next]! < s.now + AHEAD) { this.asked.set(++this.n, { id, key: id, from, pos: null }); w.postMessage({ n: this.n, piece, phrase: v.next++, round: 0, as: { ...h, of: l.length, tune: '', t: 0, times: 1 }, key: id } satisfies Asked); } };
    const timer = setInterval(feed, 60), over = setTimeout(() => stop(), (begins.at(-1)! + 2.5) * 1000); let done = false; feed();
    const stop = (): void => { if (done) return; done = true; clearInterval(timer); clearTimeout(over); for (const [id, v] of mine) { this.end(v, 0.25); if (this.voices.get(id) === v) this.voices.delete(id); } ended(); };
    return stop;
  }
}
