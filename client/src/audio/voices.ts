import { VOICE_FRAME, VOICE_HEAD, type VoiceDown, type VoiceNear, type VoiceUp } from '../../../shared/players.ts';
import type { Id } from '../../../shared/units.ts';
import { sounding } from './played.ts';
import { Reel } from './reel.ts';
import { OPEN_AIR, WALL, type Synth } from './synth.ts';

/** Seconds in hand before the first sound of somebody, against the unevenness of the line. */
const AHEAD = 0.1;
/** Past this the quiet pieces are left out, until the voice has caught up. */
const BEHIND = 0.26;
/** Whoever has sent nothing for so long is done speaking. */
const DONE = 500;

const BIAS = 132;
/** One sample as the telephone writes it: fine where it is quiet, coarse where it is loud. */
function squeeze(v: number): number {
  const sign = v < 0 ? 0x80 : 0, a = Math.min(32_635, Math.abs(v)) + BIAS;
  let e = 7;
  for (let m = 0x4000; e > 0 && !(a & m); m >>= 1) e--;
  return ~(sign | (e << 4) | ((a >> (e + 3)) & 15)) & 255;
}
const OUT = Int16Array.from({ length: 256 }, (_, i) => { const u = ~i & 255, a = (((u & 15) << 3) + BIAS) << ((u >> 4) & 7); return u & 0x80 ? BIAS - a : a - BIAS; });

/** 40 ms of the microphone at 24 kHz as the line takes them. Each new sample is the mean of the stretch it stands for. */
export function pack(p: Int16Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(VOICE_FRAME), step = p.length / VOICE_FRAME;
  for (let i = 0; i < VOICE_FRAME; i++) {
    let sum = 0;
    for (let x = i * step; x < (i + 1) * step - 1e-9;) { const k = Math.floor(x + 1e-9), to = Math.min(k + 1, (i + 1) * step); sum += (p[k] ?? 0) * (to - x); x = to; }
    out[i] = squeeze(Math.round(sum / step));
  }
  return out;
}

interface Talker { reel: Reel; next: number; into: BiquadFilterNode; gain: GainNode; pan: PannerNode; heard: number; end(): void }
export interface VoicesHost {
  sound: Synth;
  /** Where one's own body stands, for the server tells where a voice comes from as seen from there. */
  ear(): { x: number; y: number; z: number };
  lips(id: Id, ms: number): void;
  changed(list: VoiceNear[], on: boolean): void;
}

/** The line that carries the real voices of people in the world. Opened with the body and closed with it. Sound passes through and is kept nowhere. */
export class Voices {
  private host: VoicesHost;
  private ws: WebSocket | null = null;
  private wanted = false;
  private timer = 0;
  private loudness: VoiceUp['loudness'] = 'normal';
  private talkers = new Map<number, Talker>();
  private ids = new Map<number, Id>();
  private moved = new Map<Id, number>();
  private allowed = true;
  constructor(host: VoicesHost) { this.host = host; window.setInterval(() => this.tidy(), 250); }

  /** Whether words said now reach other people as a voice. */
  get on(): boolean { return this.ws?.readyState === WebSocket.OPEN && this.allowed; }

  open(): void {
    if (this.wanted) return;
    this.wanted = true;
    this.dial();
  }
  close(): void {
    this.wanted = false;
    window.clearTimeout(this.timer);
    this.ws?.close();
    this.ws = null;
    for (const [n, t] of this.talkers) { t.end(); this.talkers.delete(n); }
    this.host.changed([], true);
  }
  private dial(): void {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/voice`);
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => this.loud(this.loudness);
    ws.onmessage = (e: MessageEvent<unknown>) => {
      if (this.ws !== ws) return;
      if (e.data instanceof ArrayBuffer) { this.play(e.data); return; }
      let m: VoiceDown;
      try { m = JSON.parse(String(e.data)) as VoiceDown; } catch { return; }
      if (m.type !== 'voices') return;
      this.allowed = m.on;
      this.ids = new Map(m.list.map((v) => [v.n, v.id]));
      this.host.changed(m.list, m.on);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      // 4001: another window of the same person has the line now.
      if (this.wanted && e.code !== 4001) this.timer = window.setTimeout(() => { if (this.wanted) this.dial(); }, 2500);
    };
  }

  loud(l: VoiceUp['loudness']): void { this.loudness = l; if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'loud', loudness: l } satisfies VoiceUp)); }
  /** One piece of the microphone on its way to whoever stands near. */
  push(p: Int16Array): void { const ws = this.ws; if (ws?.readyState === WebSocket.OPEN && this.allowed && p.length && ws.bufferedAmount < 32_000) ws.send(pack(p)); }

  private play(b: ArrayBuffer): void {
    if (b.byteLength <= VOICE_HEAD || document.hidden) return;
    const v = new DataView(b), n = v.getUint16(1, true), id = this.ids.get(n), hall = this.host.sound.hall, now = performance.now();
    if (id && now - (this.moved.get(id) ?? 0) > 600) { this.moved.set(id, now); this.host.lips(id, 900); }
    if (!hall) return;
    const c = hall.ctx, sound = new Uint8Array(b, VOICE_HEAD), pcm = new Int16Array(sound.length);
    let top = 0;
    for (let i = 0; i < sound.length; i++) { pcm[i] = OUT[sound[i]]; top = Math.max(top, Math.abs(pcm[i])); }
    let t = this.talkers.get(n);
    if (!t) {
      const into = c.createBiquadFilter(), gain = c.createGain(), pan = c.createPanner(), over = sounding(id ?? `voice ${n}`, 'own');
      into.type = 'lowpass';
      into.frequency.value = OPEN_AIR;
      gain.gain.value = 0;
      pan.panningModel = 'HRTF';
      // How much of it arrives is decided on the server. Here it only comes from the right side.
      pan.rolloffFactor = 0;
      into.connect(gain).connect(pan).connect(hall.out);
      // The reel reads 24 kHz. At 16 kHz one and a half times as many samples come out of each.
      t = { reel: new Reel(c.sampleRate * 1.5), next: 0, into, gain, pan, heard: now, end: () => { over(); window.setTimeout(() => { into.disconnect(); gain.disconnect(); pan.disconnect(); }, 600); } };
      this.talkers.set(n, t);
    }
    t.heard = now;
    const at = c.currentTime, e = this.host.ear(), wall = v.getUint8(4) === 1;
    t.gain.gain.setTargetAtTime(Math.min(1.4, 0.12 + 1.3 * (v.getUint8(3) / 255)) * (wall ? WALL.loud : 1), at, 0.05);
    t.into.frequency.setTargetAtTime(wall ? WALL.pitch * 1.6 : OPEN_AIR, at, 0.05);
    for (const [k, axis] of (['positionX', 'positionY', 'positionZ'] as const).entries()) t.pan[axis].setTargetAtTime([e.x, e.y, e.z][k] + v.getInt16(5 + 2 * k, true) / 10, at, 0.05);
    if (t.next - at > BEHIND && top < 900 || t.next - at > 1) return;
    const d = t.reel.feed(new Uint8Array(pcm.buffer));
    if (!d.length) return;
    if (t.next < at + 0.01) t.next = at + AHEAD;
    const buf = c.createBuffer(1, d.length, c.sampleRate), s = c.createBufferSource();
    buf.copyToChannel(d, 0);
    s.buffer = buf;
    s.connect(t.into);
    s.start(t.next);
    t.next += d.length / c.sampleRate;
  }
  private tidy(): void { const now = performance.now(); for (const [n, t] of this.talkers) if (now - t.heard > DONE) { t.end(); this.talkers.delete(n); } }
}
