import { Echo } from './echo.ts';

/** Pieces of 40 ms arrive one after the other. */
const PIECE = 40;
const pieces = (ms: number): number => Math.round(ms / PIECE);
/** A pause this long ends the sentence. */
const PAUSE = pieces(720);
/** Already after this much silence the words can be made out. If the visitor goes on, it was for nothing. */
const SOON = pieces(280);
/** Kept from before the first loud piece, so that a soft beginning is not lost. */
const LEAD = pieces(360);
const LEAST = pieces(240);
const MOST = pieces(28_500);
/** Speech falls almost silent again and again. A sound that does not is a machine or the wind. */
const STEADY = pieces(1600);
/** Speech leaves gaps within this time. */
const GAPS = pieces(3000);
/** Quieter than this is nobody, however still the room. */
const FAINT = 0.009;

/** This share of a piece has to be somebody's own before it counts while voices are being played, and to go on once somebody speaks. */
const OWN = 0.15, STILL = 0.12;

export interface Hearer {
  /** Somebody began to speak. The pieces from just before come along. */
  begin(lead: Int16Array[]): void;
  piece(p: Int16Array, /** A pause. What was held back is wanted only if speech goes on. */ quiet: boolean): void;
  /** The sentence may be over. It counts only if end follows with the same pieces. */
  pause(all: Int16Array[]): void;
  /** The whole sentence, or null when it was no speech after all. on: speech went on after the last pause. */
  end(all: Int16Array[] | null, on: boolean): void;
}

/** Tells sentences from silence in an open microphone by loudness, and the visitor's voice from the ones this page plays by their shape. Nothing it hears leaves it except as a sentence. */
export class Ear {
  private to: Hearer;
  private echo = new Echo();
  /** The visitor could not be speaking to anybody now. */
  private deaf: () => boolean;
  private floor = 0.003;
  private lead: Int16Array[] = [];
  private all: Int16Array[] = [];
  private on = false;
  private forced = false;
  private sure = 0;
  /** Pieces since the first sign of a voice. */
  private since = 0;
  private paused = false;
  private loud = 0;
  private quiet = 0;
  private recent: number[] = [];
  private lately: number[] = [];

  constructor(to: Hearer, deaf: () => boolean) { this.to = to; this.deaf = deaf; }

  /** One piece from the microphone, and what this page was playing meanwhile. */
  feed(pcm: ArrayBuffer, played: ArrayBuffer | null = null, voices = true): void {
    const p = new Int16Array(pcm);
    let sum = 0;
    for (const v of p) sum += v * v;
    const rms = Math.sqrt(sum / Math.max(1, p.length)) / 32_768;
    if (this.deaf()) { this.stop(); return; }
    // Whatever is there in the gaps of the last seconds is the room, or rain from the loudspeakers.
    this.lately.push(rms);
    if (this.lately.length > GAPS) this.lately.shift();
    if (this.lately.length === GAPS) this.floor = Math.max(this.floor, [...this.lately].sort((a, b) => a - b)[Math.floor(GAPS * 0.1)]);
    // A voice from the loudspeakers must not pass for the visitor, however loud it comes back. A second voice beside it does.
    const e = this.echo.judge(p, played && new Int16Array(played), voices), unsure = e.played && !e.known && voices, bar = Math.max(FAINT, this.floor * 3.2) * (unsure ? 2.5 : 1);
    if (!this.on) {
      if (rms < this.floor) this.floor += (rms - this.floor) * 0.3; else if (!e.played) this.floor += (Math.min(rms, this.floor * 4) - this.floor) * 0.02;
      this.lead.push(p);
      this.sure = rms > bar && e.own >= OWN ? this.sure + 1 : Math.max(0, this.sure - 1);
      this.since = this.sure ? this.since + 1 : 0;
      while (this.lead.length > LEAD + this.since) this.lead.shift();
      if (this.sure >= (!e.played ? 3 : unsure ? 7 : 5)) this.begin();
      return;
    }
    this.all.push(p);
    if (rms > bar * 0.6 && e.own >= STILL) { this.loud++; this.quiet = 0; this.paused = false; } else this.quiet++;
    this.to.piece(p, this.quiet > 3);
    this.recent.push(rms);
    if (this.recent.length > STEADY) this.recent.shift();
    if (this.forced) { if (this.all.length >= MOST) this.end(); return; }
    if (this.recent.length === STEADY) {
      const low = Math.min(...this.recent), mean = this.recent.reduce((a, b) => a + b, 0) / STEADY;
      if (low > mean * 0.6 && low > bar * 0.6) { this.floor = mean; this.end(true); return; }
    }
    if (this.quiet >= SOON && !this.paused && this.loud >= LEAST) { this.paused = true; this.to.pause(this.all.slice()); }
    if (this.quiet >= PAUSE || this.all.length >= MOST) this.end();
  }
  /** While the key is held everything belongs to the sentence, pauses too. */
  hold(on: boolean): void {
    if (on) { this.forced = true; if (!this.on) this.begin(); return; }
    this.forced = false;
    if (this.on) this.end();
  }
  /** Forgets the sentence that is being said. */
  stop(): void { this.forced = false; if (this.on) this.end(true); this.lead = []; this.sure = this.since = 0; }

  private begin(): void {
    this.on = true;
    this.all = this.lead;
    this.lead = [];
    this.loud = this.sure;
    this.sure = this.since = this.quiet = 0;
    this.paused = false;
    this.recent = [];
    this.to.begin(this.all.slice());
  }
  private end(nothing = false): void {
    const all = this.all;
    this.on = this.forced = false;
    this.all = [];
    this.to.end(nothing || this.loud < LEAST ? null : all, !this.paused);
  }
}