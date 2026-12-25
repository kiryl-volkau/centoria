import type { Semblance } from '../../../shared/semblance.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import type { Source } from '../gfx/aura.ts';
import type { How } from './synth.ts';

// The noises of beings that abilities make. They are few and soft: silence between two is long, and only the nearest is heard.

/** Which material each noise is, how loud beside it, how fast, and how long it is quiet afterwards, in seconds. */
const OF: Record<string, readonly [name: string, gain: number, rate: number, rest: readonly [number, number]]> = {
  howl: ['call.howl', 0.8, 1, [50, 120]], growl: ['monster', 0.55, 1.05, [18, 45]], roar: ['call.roar', 0.7, 1, [50, 120]], hiss: ['call.hiss', 0.8, 0.95, [20, 50]], shriek: ['call.shriek', 0.45, 0.8, [60, 140]], moan: ['call.moan', 0.8, 1, [22, 55]], whisper: ['call.whisper', 0.9, 1, [9, 22]], breath: ['breath', 1.2, 0.8, [5, 9]], heart: ['made.heart', 0.9, 1, [2.4, 3.4]], wings: ['made.wings', 0.9, 1, [0.9, 1.2]], song: ['made.song', 0.9, 1, [14, 30]], buzz: ['call.hum', 0.6, 1.5, [6, 14]],
  hum: ['call.hum', 0.7, 0.9, [7, 15]], bell: ['call.bell', 0.6, 1, [25, 60]], click: ['call.click', 0.8, 1, [8, 20]], grind: ['call.grind', 0.8, 0.9, [3, 6]], creak: ['call.creak', 0.8, 1, [6, 14]], clank: ['call.clank', 0.6, 0.9, [3, 6]], rumble: ['call.rumble', 0.8, 1, [20, 45]], fire: ['gift.heat', 0.6, 1.1, [6, 12]], whoosh: ['gift.air', 0.6, 1.5, [6, 12]], earth: ['cave.stones', 1, 0.8, [8, 18]], gnaw: ['call.chatter', 0.5, 0.8, [8, 18]], water: ['slosh', 0.8, 0.8, [6, 14]],
};
export class Noises {
  private next = new Map<string, number>(); private last = 0; private t = 0; private readonly out: (name: string, p: Vec3, o: How) => number;
  constructor(out: (name: string, p: Vec3, o: How) => number) { this.out = out; }
  clear(): void { this.next.clear(); }
  /** One noise now, by the name of a sound of this being or of the common ones. */
  call(sem: Semblance | null, name: string, p: Vec3): void { const own = sem?.sounds?.find((s) => s.name === name) ?? sem?.sounds?.find((s) => s.of === name), m = OF[own?.of ?? name]; if (m) this.out(m[0], p, { gain: m[1] * (0.4 + 0.6 * (own?.loud ?? 0.6)), rate: Math.min(2, Math.max(0.5, m[2] * (own?.pitch ?? 1))), sure: true, far: 90 }); }
  update(dt: number, eye: { x: number; y: number; z: number }, sources: Iterable<Source>): void {
    this.t += dt; if (this.t - this.last < 0.35) return; let best: { key: string; d: number; s: Source; i: number } | null = null; const seen = new Set<Id>();
    for (const s of sources) { if (!s.sem.sounds || s.dead || seen.has(s.id)) continue; seen.add(s.id); const d = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z); if (d > 45) continue; s.sem.sounds.forEach((q, i) => { const w = q.when ?? 'now and then', key = s.id + ' ' + i; if (w === 'called' || (w === 'near' && d > 6) || (w === 'moving' && s.speed < 0.3)) return; let n = this.next.get(key); if (n === undefined) { const m = OF[q.of]; this.next.set(key, n = this.t + (m && w === 'now and then' ? m[3][0] * Math.random() : 0.6)); } if (this.t >= n && (!best || d < best.d)) best = { key, d, s, i }; }); }
    const b = best as { key: string; d: number; s: Source; i: number } | null; if (!b) return; const q = b.s.sem.sounds![b.i]!, m = OF[q.of]; if (!m) { this.next.set(b.key, Infinity); return; } this.last = this.t; const [lo, hi] = m[3]; this.next.set(b.key, this.t + (lo + Math.random() * (hi - lo)) * (q.when === 'moving' ? 0.8 : 1));
    this.out(m[0], [b.s.x, b.s.y + b.s.height * 0.8, b.s.z], { gain: m[1] * (q.loud ?? 0.5), rate: Math.min(2, Math.max(0.5, m[2] * (q.pitch ?? 1) * (0.96 + Math.random() * 0.08))), far: 60 }); if (this.next.size > 300) this.next.clear();
  }
}
