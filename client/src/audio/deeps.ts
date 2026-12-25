// What is heard below the ground: hardly anything. Now and then a drop, a breath of air, a stone far away.
import type { Synth } from './synth.ts';

const r = (a: number, b: number): number => a + Math.random() * (b - a);

export class Below {
  private s: Synth;
  private drop = 2; private far = 20; private breath = 0; private loud = 0;
  private air: ReturnType<Synth['bed']> = null;
  private seen = 0;
  constructor(s: Synth) { this.s = s; }
  update(dt: number, eye: { x: number; y: number; z: number }): void {
    const { s } = this; if (!s.ready) return;
    const calm = s.calm ? 2 : 1, near = (by: number): number => (Math.random() - 0.5) * by; this.drop -= dt; this.far -= dt; this.breath -= dt; this.seen = s.now;
    // The air moves for a while and then stands still.
    if (!this.air) { this.air = s.bed('cave.air', null); this.loud = -1; if (this.air) { const go = window.setInterval(() => { if (s.now - this.seen > 1) { this.air?.stop(); this.air = null; window.clearInterval(go); } }, 500); } }
    if (this.air && (this.breath <= 0 || this.loud < 0)) { this.breath = r(7, 18); this.loud = this.loud > 0.05 ? 0.02 : r(0.07, 0.15); this.air.gain.setTargetAtTime(this.loud, s.now, 2.8); }
    if (this.drop <= 0) { this.drop = r(4, 17) * calm; s.sound('cave.drop', [eye.x + near(26), eye.y, eye.z + near(26)], { bus: 'nature', gain: r(0.4, 1), rate: r(0.85, 1.12) }); }
    if (this.far <= 0) { this.far = r(28, 80) * calm; const k = Math.random(), p: [number, number, number] = [eye.x + near(90), eye.y, eye.z + near(90)]; s.sound(k < 0.6 ? 'cave.stones' : k < 0.8 ? 'creak' : 'cave.moan', p, { bus: 'nature', gain: r(0.6, 1), near: 14, rate: r(0.8, 1) }); }
  }
}
