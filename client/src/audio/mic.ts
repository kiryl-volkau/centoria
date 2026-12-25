import { played, session } from './played.ts';
import tap from './tap.ts?worker&url';

/** blocked: the system itself keeps the browser from the microphone. */
export type MicFault = 'refused' | 'blocked' | 'missing' | 'unsupported' | 'busy';
export class MicError extends Error { kind: MicFault; constructor(kind: MicFault) { super(kind); this.kind = kind; } }

const RATE = 16_000;
/** The server takes thirty seconds. A little less leaves room for rounding. */
export const LONGEST = 29_000;
/** The microphone is let go this long after the last word, so that a quick second sentence starts at once. */
const LINGER = 15_000;

/** A piece of the microphone and what the page played in the same moment. */
export type Sink = (pcm: ArrayBuffer, played: ArrayBuffer | null) => void;
export interface Take { wav: Blob; ms: number; /** Loudest stretch, 0 to 1. */ peak: number }

/** Records only while asked to. Sound leaves this page only for the server on this computer: one finished sentence, or the same sentence while it is said. Only whoever chose Google Chrome's recogniser has their sentences go to Google instead. An open microphone is listened to by this page alone. */
export class Mic {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private parts: Blob[] = [];
  private ctx: AudioContext | null = null;
  /** The clock of the voices is shared, so that both sides can be compared sample by sample. */
  private lent = false;
  private meter: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private tap: AudioWorkletNode | null = null;
  private sink: Sink | null = null;
  private flushed: (() => void) | null = null;
  private data = new Float32Array(1024);
  private timer = 0;
  private began = 0;

  get supported(): boolean { return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia; }
  get recording(): boolean { return this.rec?.state === 'recording'; }
  get elapsed(): number { return this.recording ? performance.now() - this.began : 0; }

  /** Told when the microphone went away by itself while it was kept open. */
  onLost: () => void = () => {};
  private kept = false;

  private async acquire(): Promise<void> {
    if (!this.supported) throw new MicError('unsupported');
    window.clearTimeout(this.timer);
    if (!this.stream?.getAudioTracks().some((q) => q.readyState === 'live')) {
      this.release();
      session('play-and-record');
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) {
        session('playback');
        const name = e instanceof DOMException ? e.name : '';
        throw new MicError(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : name === 'NotReadableError' || name === 'AbortError' ? 'busy' : /system/i.test(e instanceof Error ? e.message : '') ? 'blocked' : 'refused');
      }
      this.lent = played.ctx?.state === 'running';
      this.ctx = this.lent ? played.ctx as AudioContext : new AudioContext();
      this.meter = this.ctx.createAnalyser();
      this.meter.fftSize = 1024;
      this.source = this.ctx.createMediaStreamSource(this.stream);
      this.source.connect(this.meter);
      for (const q of this.stream.getAudioTracks()) q.addEventListener('ended', () => { if (this.kept) this.onLost(); });
    }
    void this.ctx?.resume().catch(() => {});
  }
  /** Keeps the microphone open and hands on everything it hears, until release(). */
  async keep(sink: Sink): Promise<void> {
    await this.acquire();
    if (!(await this.feed(sink))) { this.release(); throw new MicError('unsupported'); }
    this.kept = true;
  }
  async start(): Promise<void> {
    await this.acquire();
    this.parts = [];
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(this.stream as MediaStream); rec.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); }; rec.start(); } catch { this.release(); throw new MicError('unsupported'); }
    this.rec = rec;
    this.began = performance.now();
  }
  /** Hands on the sound while it is recorded. false when this browser cannot. */
  async feed(sink: Sink): Promise<boolean> {
    const c = this.ctx, source = this.source;
    if (!c || !source) return false;
    this.sink = sink;
    if (!this.tap) {
      try { await c.audioWorklet.addModule(tap); } catch { return false; }
      if (this.ctx !== c) return false;
      if (!this.tap) {
        const n = this.tap = new AudioWorkletNode(c, 'tap', { numberOfInputs: 2, numberOfOutputs: 0 });
        n.port.onmessage = (e: MessageEvent<[ArrayBuffer, ArrayBuffer] | null>) => { if (e.data) this.sink?.(e.data[0], this.lent ? e.data[1] : null); else this.flushed?.(); };
        source.connect(n, 0, 0);
        if (this.lent) played.out?.connect(n, 0, 1);
      }
    }
    if (this.sink === sink) this.tap.port.postMessage(true);
    return true;
  }
  /** Ends the handing on once the last piece has been handed on. */
  async unfeed(): Promise<void> {
    if (this.tap && this.sink) await new Promise<void>((done) => { this.flushed = done; window.setTimeout(done, 200); this.tap?.port.postMessage(false); });
    this.flushed = null;
    this.sink = null;
  }
  /** Loudness now, for the ring around the button. */
  level(): number {
    if (!this.meter) return 0;
    this.meter.getFloatTimeDomainData(this.data);
    let sum = 0;
    for (const v of this.data) sum += v * v;
    return Math.min(1, Math.sqrt(sum / this.data.length) * 7);
  }
  async stop(): Promise<Take | null> {
    const rec = this.rec, parts = this.parts;
    if (!rec) return null;
    this.rec = null;
    if (rec.state !== 'inactive') await new Promise<void>((done) => { rec.addEventListener('stop', () => done(), { once: true }); rec.stop(); });
    this.timer = window.setTimeout(() => this.release(), LINGER);
    if (!parts.length) return null;
    return bring(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
  }
  /** Throws away what was recorded. */
  drop(): void {
    const rec = this.rec;
    this.rec = null;
    this.parts = [];
    if (rec && rec.state !== 'inactive') rec.stop();
    if (this.stream) this.timer = window.setTimeout(() => this.release(), LINGER);
  }
  release(): void {
    window.clearTimeout(this.timer);
    this.kept = false;
    if (this.rec) { const rec = this.rec; this.rec = null; if (rec.state !== 'inactive') rec.stop(); }
    for (const q of this.stream?.getTracks() ?? []) q.stop();
    if (this.stream) session('playback');
    this.stream = null;
    this.source?.disconnect();
    if (this.tap) { if (this.lent) played.out?.disconnect(this.tap); this.tap.port.onmessage = null; this.tap.port.postMessage(null); }
    this.meter = this.source = this.tap = this.sink = null;
    if (!this.lent) void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

/** Any recording the browser can read, as the one kind the server takes. */
async function bring(raw: ArrayBuffer): Promise<Take | null> {
  let heard: AudioBuffer;
  // An offline context of the wanted rate brings the sound down to it while decoding.
  try { heard = await new OfflineAudioContext(1, RATE, RATE).decodeAudioData(raw); } catch { return null; }
  const mono = new Float32Array(Math.min(heard.length, (LONGEST / 1000) * RATE));
  for (let c = 0; c < heard.numberOfChannels; c++) { const d = heard.getChannelData(c); for (let i = 0; i < mono.length; i++) mono[i] += d[i] / heard.numberOfChannels; }
  return { wav: wav(mono, RATE), ms: (mono.length / RATE) * 1000, peak: loudest(mono) };
}
/** A sentence cut out of an open microphone, in the pieces it was handed on in. */
export async function whole(pieces: Int16Array[], rate = 24_000): Promise<Take | null> {
  const d = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) for (const v of p) d[at++] = v / 32_768;
  return bring(await wav(d, rate).arrayBuffer());
}

/** Loudest tenth of a second. */
function loudest(d: Float32Array): number {
  const n = RATE / 10;
  let top = 0;
  for (let i = 0; i < d.length; i += n) { let sum = 0; const m = Math.min(d.length, i + n); for (let j = i; j < m; j++) sum += d[j] * d[j]; top = Math.max(top, Math.sqrt(sum / Math.max(1, m - i))); }
  return top;
}
function wav(d: Float32Array, rate: number): Blob {
  const b = new DataView(new ArrayBuffer(44 + d.length * 2)), word = (o: number, s: string): void => { for (let i = 0; i < 4; i++) b.setUint8(o + i, s.charCodeAt(i)); };
  word(0, 'RIFF'); b.setUint32(4, 36 + d.length * 2, true); word(8, 'WAVE'); word(12, 'fmt ');
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true);
  word(36, 'data'); b.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32_767, true);
  return new Blob([b.buffer], { type: 'audio/wav' });
}