import type { Vec3 } from '../../../shared/units.ts';
import { Bank } from './bank.ts';
import { MATERIALS } from './materials.ts';
import { played, session } from './played.ts';

export type Bus = 'voices' | 'nature' | 'life' | 'music';
/** Small sounds that may be heard at once. Past this they are left out. What matters is always heard. */
export const CROWD = 9;
/** What a wall leaves of a sound: the highest pitch that gets through, and how much of its loudness. */
export const WALL = { pitch: 720, loud: 0.55 };
export const OPEN_AIR = 18_000;
/** The guard against peaks makes everything louder by itself. This takes it back. */
const GUARD = 0.67;
/** What is left of everything else while somebody nearby speaks. */
const BENEATH: Record<Bus, number> = { voices: 1, nature: 0.6, life: 0.55, music: 0.5 };
/** Calm sound: how loud, and the highest pitch. */
const CALM: Partial<Record<Bus, readonly [loud: number, pitch: number]>> = { nature: [0.6, 1500], life: [0.6, 1500], music: [0.8, 4000] };

export interface How {
  bus?: Bus;
  gain?: number;
  /** Faster is higher. */
  rate?: number;
  /** Seconds until it is heard. */
  wait?: number;
  near?: number;
  far?: number;
  /** Heard even in a crowd. */
  sure?: boolean;
  /** Only for what is all around: -1 left to 1 right. */
  side?: number;
}

/** The few building blocks every sound here is made of. */
export class Synth {
  ctx: AudioContext | null = null;
  live = 0;
  calm = false;
  bank: Bank | null = null;
  protected master: GainNode | null = null;
  protected buses: Record<Bus, GainNode> | null = null;
  private soft: Partial<Record<Bus, BiquadFilterNode>> = {};
  private beneath = false;
  protected levels: Record<Bus | 'master', number> = { master: 0.7, voices: 1, nature: 1, life: 1, music: 1 };
  /** True when a wall stands between the ears and a point. */
  behind: (p: Vec3) => boolean = () => false;

  get ready(): boolean { return this.ctx?.state === 'running'; }
  get now(): number { return this.ctx?.currentTime ?? 0; }

  protected raise(): AudioContext | null {
    let c: AudioContext;
    session('playback');
    try { c = new AudioContext({ latencyHint: 'interactive' }); } catch { return null; }
    this.ctx = c;
    const master = c.createGain(), limit = c.createDynamicsCompressor(), out = c.createGain();
    master.gain.value = this.levels.master;
    // It only holds back what would hurt. Everything softer passes as it is.
    limit.threshold.value = -9;
    limit.knee.value = 6;
    limit.ratio.value = 20;
    limit.attack.value = 0.002;
    limit.release.value = 0.2;
    out.gain.value = GUARD;
    master.connect(limit).connect(out).connect(c.destination);
    this.master = master;
    played.ctx = c;
    played.out = out;
    const bus = (k: Bus): GainNode => {
      const g = c.createGain(); g.gain.value = 0;
      if (CALM[k]) { const f = this.soft[k] = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = OPEN_AIR; g.connect(f).connect(master); } else g.connect(master);
      return g;
    };
    this.buses = { voices: bus('voices'), nature: bus('nature'), life: bus('life'), music: bus('music') };
    this.bank = new Bank(c);
    this.settle(0);
    return c;
  }
  /** Brings every part to its loudness: the sliders, calm sound, and whether somebody speaks. */
  protected settle(over = 0.05): void {
    const c = this.ctx; if (!c || !this.buses || !this.master) return;
    const to = (p: AudioParam, v: number, slow = over): void => { if (over) p.setTargetAtTime(v, c.currentTime, slow); else p.value = v; };
    to(this.master.gain, this.levels.master);
    for (const k of Object.keys(this.buses) as Bus[]) { const q = this.calm ? CALM[k] : undefined; to(this.buses[k].gain, this.levels[k] * (q?.[0] ?? 1) * (this.beneath ? BENEATH[k] : 1)); const f = this.soft[k]; if (f) to(f.frequency, q?.[1] ?? OPEN_AIR); }
  }
  /** Voices are always clear above everything. */
  protected yield(on: boolean): void { if (this.beneath !== on) { this.beneath = on; this.settle(on ? 0.12 : 0.9); } }

  /** Where the voices of other people in person come in, beside those of residents. */
  get hall(): { ctx: AudioContext; out: AudioNode } | null { return this.ctx?.state === 'running' && this.buses ? { ctx: this.ctx, out: this.buses.voices } : null; }
  /** A place to sound from. Everything started into it is released with its last note. */
  at(p: Vec3, near: number, bus: Bus = 'life', far = 400): PannerNode | null {
    const n = this.spot(p, near, far, false), c = this.ctx;
    if (!n || !c || !this.buses) return null;
    if (this.behind(p)) {
      const f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'lowpass';
      f.frequency.value = WALL.pitch;
      g.gain.value = WALL.loud;
      n.connect(f).connect(g).connect(this.buses[bus]);
    } else n.connect(this.buses[bus]);
    return n;
  }
  /** The same without a way to the ears yet. fine: heard with both ears, for voices. */
  protected spot(p: Vec3, near: number, far: number, fine: boolean): PannerNode | null {
    const c = this.ctx;
    if (!c || !this.buses || c.state !== 'running') return null;
    const n = c.createPanner();
    n.panningModel = fine ? 'HRTF' : 'equalpower';
    n.distanceModel = 'inverse';
    n.refDistance = near;
    n.maxDistance = far;
    n.rolloffFactor = 1.1;
    n.positionX.value = p[0];
    n.positionY.value = p[1];
    n.positionZ.value = p[2];
    return n;
  }
  private away(p: Vec3): number { const l = this.ctx!.listener; return l.positionX ? Math.hypot(p[0] - l.positionX.value, p[1] - l.positionY.value, p[2] - l.positionZ.value) : 0; }

  /** Sounds one piece of a material at a place, or all around where there is none. Gives its length in seconds, 0 when nothing was heard. */
  sound(name: string, p: Vec3 | null, o: How = {}): number {
    const c = this.ctx, m = MATERIALS[name], bus = o.bus ?? 'life';
    if (!c || !m || !this.buses || c.state !== 'running' || (!o.sure && this.live >= CROWD)) return 0;
    // One wrong number would throw here, and the picture would stop with the sound.
    if (!Number.isFinite((p ? p[0] + p[1] + p[2] : 0) + (o.gain ?? 1) + (o.rate ?? 1) + (o.wait ?? 0) + (o.side ?? 0))) return 0;
    const d = p ? this.away(p) : 0, far = o.far ?? 400; if (d > far) return 0;
    // What matters may come a moment late the first time, everything else is left out until it is made.
    const asked = c.currentTime, b = this.bank?.take(name, o.sure ? () => { if (this.now - asked < 1.2) this.sound(name, p, o); } : undefined);
    if (!b) return 0;
    const s = c.createBufferSource(), g = c.createGain(), rate = o.rate ?? 1, used: AudioNode[] = [s, g];
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = o.gain ?? 1; s.connect(g);
    if (p) {
      const n = this.at(p, o.near ?? m.near ?? 3, bus, far); if (!n) return 0;
      // The way through the air takes the edges off.
      if (d > 14) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = Math.max(450, 4200 / (1 + d / 45)); g.connect(f).connect(n); used.push(f); } else g.connect(n);
      used.push(n);
    } else if (o.side) { const n = c.createStereoPanner(); n.pan.value = Math.max(-0.8, Math.min(0.8, o.side)); g.connect(n).connect(this.buses[bus]); used.push(n); } else g.connect(this.buses[bus]);
    this.live++;
    s.addEventListener('ended', () => { this.live--; for (const n of used) n.disconnect(); }, { once: true });
    s.start(c.currentTime + 0.01 + (o.wait ?? 0));
    return b.duration / rate;
  }
  /** A sound without an end, silent at first. null until it is made. */
  bed(name: string, into: AudioNode | null, bus: Bus = 'nature'): { gain: AudioParam; pitch: AudioParam; stop(): void } | null {
    const c = this.ctx, b = this.bank?.take(name); if (!c || !b || !this.buses) return null;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; s.loop = true; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = OPEN_AIR; g.gain.value = 0;
    s.connect(f).connect(g).connect(into ?? this.buses[bus]);
    s.start(c.currentTime, Math.random() * b.duration);
    return { gain: g.gain, pitch: f.frequency, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.15); s.stop(c.currentTime + 0.9); s.addEventListener('ended', () => { for (const n of [s, f, g]) n.disconnect(); into?.disconnect(); }, { once: true }); } };
  }

  tone(out: AudioNode, type: OscillatorType, f0: number, f1: number, when: number, attack: number, decay: number, gain: number, hold = 0): void {
    const c = this.ctx as AudioContext, o = c.createOscillator(), g = c.createGain(), end = when + attack + hold + decay;
    // Until its first moment a gain stands at 1, and one sample of the bare source would slip through as a click.
    g.gain.value = 0;
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), when);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), end);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + attack);
    if (hold) g.gain.setValueAtTime(gain, when + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g).connect(out);
    o.start(when);
    o.stop(end + 0.05);
    this.count(o);
  }
  /** A sung vowel without words: a buzz through two resonances, with a little vibrato. */
  hum(out: AudioNode, f0: number, when: number, length: number, gain: number, vowel: readonly [number, number], glide = 1): void {
    const c = this.ctx as AudioContext, o = c.createOscillator(), v = c.createOscillator(), d = c.createGain(), g = c.createGain(), a = c.createBiquadFilter(), b = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, when);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * glide), when + length);
    v.frequency.value = 5.2;
    d.gain.value = f0 * 0.011;
    g.gain.value = 0;
    v.connect(d).connect(o.frequency);
    a.type = b.type = 'bandpass';
    a.frequency.value = vowel[0]; a.Q.value = 5;
    b.frequency.value = vowel[1]; b.Q.value = 7;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + Math.min(0.09, length * 0.3));
    g.gain.setValueAtTime(gain, when + length * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(a).connect(g); o.connect(b).connect(g);
    g.connect(out);
    o.start(when); v.start(when);
    o.stop(when + length + 0.03); v.stop(when + length + 0.03);
    this.count(o);
  }
  count(n: AudioScheduledSourceNode): void { this.live++; n.addEventListener('ended', () => { this.live--; n.disconnect(); }, { once: true }); }
}
