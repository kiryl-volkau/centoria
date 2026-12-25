import type { Tongue } from '../settings.ts';

/** What the page uses of the recogniser that Google Chrome carries. The library of types does not know it. */
interface Recogniser extends EventTarget {
  lang: string; continuous: boolean; interimResults: boolean; unspokenPunctuation?: boolean;
  start(track: MediaStreamTrack): void; stop(): void; abort(): void;
}
type Told = Event & { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Spring = MediaStreamTrack & { writable: WritableStream<AudioData> };
const own = window as unknown as { webkitSpeechRecognition?: new () => Recogniser; MediaStreamTrackGenerator?: new (o: { kind: 'audio' }) => Spring };

/** From this version on the page can hand over the sound itself. Before it the browser would listen to the whole room. */
const SINCE = 135;
/** Offered only in Google's own browser. Others carry the same interface and send the sound to somebody else, or nowhere. */
export function carried(): boolean {
  const { userAgentData: a } = navigator as unknown as { userAgentData?: { brands: { brand: string; version: string }[] } };
  return !!own.webkitSpeechRecognition && !!own.MediaStreamTrackGenerator && !!a?.brands.some((b) => b.brand === 'Google Chrome' && Number(b.version) >= SINCE);
}

export type ChromeFault = 'refused' | 'network' | 'language' | 'service' | 'sound';
/** The sentence brought no words, and this is why. */
export class ChromeError extends Error { fault: ChromeFault; constructor(fault: ChromeFault) { super(fault); this.fault = fault; } }
const FAULTS: Record<string, ChromeFault> = { 'not-allowed': 'refused', 'service-not-allowed': 'service', network: 'network', 'language-not-supported': 'language', 'audio-capture': 'sound' };
const RATE = 24_000;
/** What was said before the line stood is made up for at this pace. All of it at once would lose the first words. */
const FASTER = 3;
/** A little silence behind the last syllable, in samples. */
const TAIL = RATE / 5;
/** The words are wanted while they are still fresh. */
const PATIENCE = 6000;
/** Below this a stretch of sound is only the room. */
const QUIET = 0.008;

/** Words from the recogniser of Google Chrome. The sound goes to Google, so this is used only by whoever chose it, and it is given only the sentences that the page took for the visitor's. One session for each sentence. */
export class ChromeEar {
  /** What was understood so far. */
  onPart: (text: string) => void = () => {};
  private fault: ChromeFault | undefined;
  private r: Recogniser | null = null;
  private track: Spring | null = null;
  private to: WritableStreamDefaultWriter<AudioData> | null = null;
  private queue: Int16Array[] = [];
  private on = false;
  private over = false;
  private peak = 0;
  private text = '';
  private from = 0;
  private sent = 0;
  private pump = 0;
  private timer = 0;
  private settle: { ok: (text: string | null) => void; no: (e: ChromeError) => void } | null = null;

  get busy(): boolean { return this.on; }
  get waiting(): boolean { return this.settle !== null; }

  begin(language: Tongue): void {
    this.finish(null);
    this.on = true;
    this.over = false;
    this.peak = this.sent = 0;
    this.text = '';
    const r = this.r = new own.webkitSpeechRecognition!(), track = this.track = new own.MediaStreamTrackGenerator!({ kind: 'audio' });
    this.to = track.writable.getWriter();
    r.lang = language === 'ru' ? 'ru-RU' : 'en-US';
    r.continuous = r.interimResults = true;
    if ('unspokenPunctuation' in r) r.unspokenPunctuation = true;
    r.addEventListener('result', (e) => { if (this.r === r) this.heard(e as Told); });
    r.addEventListener('error', (e) => { if (this.r === r) this.fault = FAULTS[(e as Event & { error: string }).error]; });
    r.addEventListener('end', () => { if (this.r !== r) return; this.over = true; if (this.settle) this.finish(this.text); });
    try { r.start(track); } catch { this.fault = 'service'; this.over = true; return; }
    this.from = performance.now();
    this.pump = window.setInterval(() => this.pour(), 20);
  }
  push(pcm: ArrayBuffer): void {
    if (!this.on) return;
    const d = new Int16Array(pcm);
    let sum = 0;
    for (const v of d) sum += v * v;
    this.peak = Math.max(this.peak, Math.sqrt(sum / Math.max(1, d.length)) / 32_768);
    this.queue.push(d);
    this.pour();
  }
  /** What was heard, '' when it was no word, or null when there was hardly a sound. Fails with a ChromeError. */
  end(): Promise<string | null> {
    if (!this.on || this.peak < QUIET) { this.drop(); return Promise.resolve(null); }
    this.on = false;
    const said = new Promise<string | null>((ok, no) => { this.settle = { ok, no }; });
    // The one who waits may still be busy with the sentence before.
    said.catch(() => {});
    if (this.over) this.finish(this.text); else this.queue.push(new Int16Array(TAIL));
    return said;
  }
  /** Nothing that was handed over is asked about any more. */
  drop(): void { if (this.on) this.finish(null); }
  close(): void { this.finish(null); }

  /** Hands on what waits, at a pace at which nothing is lost. */
  private pour(): void {
    const w = this.to;
    if (!w) return;
    // Time in which nothing came is not saved up for a burst.
    const now = performance.now(), due = ((now - this.from) / 1000) * RATE * FASTER;
    if (due - this.sent > RATE / 4) this.sent = due - RATE / 4;
    while (this.queue.length && this.sent < due) {
      const p = this.queue.shift()!;
      w.write(new AudioData({ format: 's16', sampleRate: RATE, numberOfFrames: p.length, numberOfChannels: 1, timestamp: Math.round(now * 1000), data: p as Int16Array<ArrayBuffer> })).catch(() => {});
      this.sent += p.length;
    }
    if (this.queue.length || !this.settle || this.timer) return;
    window.clearInterval(this.pump);
    const r = this.r;
    window.setTimeout(() => { if (this.r === r) r?.stop(); }, 60);
    this.timer = window.setTimeout(() => { this.fault = 'network'; this.finish(null); }, PATIENCE);
  }
  private heard(e: Told): void {
    let sure = '', maybe = '';
    for (let i = 0; i < e.results.length; i++) { const q = e.results[i], s = q[0]?.transcript ?? ''; if (q.isFinal) sure += ` ${s}`; else maybe += ` ${s}`; }
    const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim();
    this.text = tidy(sure);
    const all = tidy(sure + maybe);
    if (all && this.on) this.onPart(all);
  }
  /** Ends the session, whatever state it is in. */
  private finish(text: string | null): void {
    const { r, to, track, settle, fault } = this;
    window.clearInterval(this.pump);
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.r = this.to = this.track = this.settle = null;
    this.queue = [];
    this.on = false;
    this.fault = undefined;
    if (r && !this.over) r.abort();
    void to?.close().catch(() => {});
    track?.stop();
    if (fault) settle?.no(new ChromeError(fault)); else settle?.ok(text);
  }
}
