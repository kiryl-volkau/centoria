// What the land of the dead sounds like: slow warm chords and a bell now and then above, nearly nothing on the shore, a deep breath in the rock below.
import { tone } from '../../../shared/beyond.ts';
import type { Synth } from './synth.ts';

const near = (v: number, by: number): number => v + (Math.random() - 0.5) * by;
const r = (a: number, b: number): number => a + Math.random() * (b - a);

export class Afterlife {
  private s: Synth;
  private bell = 4;
  private choir = 1;
  private breath = 1;
  private rock = 9;
  private lap = 2;
  constructor(s: Synth) { this.s = s; }

  update(dt: number, eye: { x: number; y: number; z: number }): void {
    const { s } = this; if (!s.ready) return;
    const k = tone(eye.z), shore = Math.max(0, 1 - k.high - k.low), calm = s.calm ? 1.6 : 1;
    this.bell -= dt; this.choir -= dt; this.breath -= dt; this.rock -= dt; this.lap -= dt;
    if (k.high > 0.05) {
      if (this.bell <= 0) { this.bell = r(7, 22) * calm; s.sound('heaven.bell', [near(eye.x, 70), eye.y + 6, near(eye.z, 70)], { bus: 'nature', gain: k.high * r(0.5, 1) }); }
      if (this.choir <= 0) { this.choir = r(17, 34) * calm; s.sound('heaven.chord', null, { bus: 'nature', sure: true, gain: k.high * r(0.6, 1) }); }
    }
    if (k.low > 0.05 && this.breath <= 0) { this.breath = r(16, 30) * calm; s.sound('hell.breath', null, { bus: 'nature', sure: true, gain: k.low * r(0.6, 1), rate: r(0.88, 1) }); }
    // Far off a stone gives way, or something that could be a voice.
    if (k.low > 0.3 && this.rock <= 0) { this.rock = r(20, 50) * calm; s.sound(Math.random() < 0.65 ? 'hell.rock' : 'cave.moan', [near(eye.x, 110), eye.y, near(eye.z, 110)], { bus: 'nature', gain: k.low * r(0.6, 1), near: 22 }); }
    if (shore > 0.2 && this.lap <= 0) { this.lap = r(5, 14) * calm; const side = eye.x < 0 ? -1 : 1; s.sound('lake.lap', [eye.x + side * 26, 0, near(eye.z, 24)], { bus: 'nature', gain: shore * r(0.5, 1), near: 9, rate: r(0.75, 0.95) }); }
  }
}
