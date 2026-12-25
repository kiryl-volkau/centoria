import type { Made, Wanted } from './bank.worker.ts';
import { RATE } from './clay.ts';
import { MATERIALS, mould } from './materials.ts';

/** Samples kept at most, about 50 MB. What was not heard for longest goes first and is made again when it is needed. */
const MOST = 12_000_000;
interface Piece { sound: AudioBuffer | null; used: number; then: (() => void)[] }

/** The materials that were made so far. */
export class Bank {
  private ctx: BaseAudioContext;
  private worker: Worker | null = null;
  private pieces = new Map<string, Piece>();
  private last = new Map<string, number>();
  private size = 0;
  private turn = 0;
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    try {
      const w = new Worker(new URL('./bank.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<Made>) => this.keep(e.data);
      // Without a worker the pieces are made here, one at a time.
      w.onerror = () => { this.worker = null; for (const [k, p] of this.pieces) if (!p.sound) { const [name, v] = k.split('#') as [string, string]; this.keep({ name, v: Number(v), ears: mould(name, Number(v)) }); } };
      this.worker = w;
    } catch { /* The same. */ }
  }

  private keep(m: Made): void {
    const p = this.pieces.get(m.name + '#' + m.v); if (!p) return;
    if (!m.ears?.[0]?.length) { p.then = []; return; }
    const b = this.ctx.createBuffer(m.ears.length, m.ears[0].length, RATE); m.ears.forEach((d, i) => b.copyToChannel(d, i));
    p.sound = b; this.size += b.length * b.numberOfChannels;
    const then = p.then; p.then = []; for (const f of then) f();
    if (this.size > MOST) for (const [k, q] of [...this.pieces].filter(([, x]) => x.sound && x !== p).sort((x, y) => x[1].used - y[1].used)) { if (this.size <= MOST * 0.8) break; this.size -= q.sound!.length * q.sound!.numberOfChannels; this.pieces.delete(k); }
  }
  private ask(name: string, v: number, then?: () => void): void {
    const k = name + '#' + v, had = this.pieces.get(k);
    if (had) { if (then && !had.sound) had.then.push(then); return; }
    this.pieces.set(k, { sound: null, used: ++this.turn, then: then ? [then] : [] });
    if (this.worker) this.worker.postMessage({ name, v } satisfies Wanted); else this.keep({ name, v, ears: mould(name, v) });
  }
  /** Makes these ready before they are needed. */
  warm(names: readonly string[]): void { for (const name of names) for (let v = 0; v < (MATERIALS[name]?.n ?? 0); v++) this.ask(name, v); }
  /** Some piece of a material, not the one heard last. If none is made yet, `then` is told as soon as there is one. */
  take(name: string, then?: () => void): AudioBuffer | null {
    const m = MATERIALS[name]; if (!m) return null;
    const was = this.last.get(name) ?? -1, from = Math.floor(Math.random() * m.n);
    let v = m.n > 1 && from === was ? (from + 1) % m.n : from, p = this.pieces.get(name + '#' + v);
    if (!p?.sound) { this.ask(name, v); p = this.pieces.get(name + '#' + v); }
    if (!p?.sound) for (let i = 0; i < m.n && !p?.sound; i++) { const q = this.pieces.get(name + '#' + i); if (q?.sound) { p = q; v = i; } }
    if (!p?.sound) { if (then) this.ask(name, v, then); return null; }
    this.last.set(name, v); p.used = ++this.turn; return p.sound;
  }
}
