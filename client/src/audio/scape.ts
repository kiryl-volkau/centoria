import type { WeatherView } from '../../../shared/scene.ts';
import type { Vec3 } from '../../../shared/units.ts';
import type { Synth } from './synth.ts';

/** What the land around the ears is like, each from 0 to 1. */
export interface Around {
  /** Open sea and still water: 1 beside it, less with distance. */
  sea: number; lake: number;
  /** The way to the nearest water, seen from above. */
  toward: [x: number, z: number];
  /** Trees with leaves, trees with needles, open grass, wet ground, bare high land. */
  leaves: number; pines: number; grass: number; marsh: number; heights: number;
  /** Nothing lives here that sings or chirps. */
  still?: boolean;
}
/** The time as nature knows it. */
export interface Season { /** Hour of the day, 0 to 24. */ hour: number; /** 1 in the middle of summer to -1 in the middle of winter. */ warm: number; /** The year goes towards summer. */ rising: boolean }
export const NOWHERE: Around = { sea: 0, lake: 0, toward: [0, -1], leaves: 0.2, pines: 0.1, grass: 0.6, marsh: 0, heights: 0 };
/** Below the ground and beyond life. */
export const STILL: Around = { sea: 0, lake: 0, toward: [0, -1], leaves: 0, pines: 0, grass: 0, marsh: 0, heights: 0, still: true };
const NOON: Season = { hour: 12, warm: 0.5, rising: true };

type Bed = NonNullable<ReturnType<Synth['bed']>>;
interface Eye { x: number; y: number; z: number }
interface Sky { night: number; indoors: number; running: boolean }

const r = (a: number, b: number): number => a + Math.random() * (b - a);
/** Every endless sound is made at this loudness and brought to its place from here. */
const MADE = -30;
const amp = (lufs: number): number => (lufs < -75 ? 0 : 10 ** ((lufs - MADE) / 20));
/** How loud open land is in a gust at this wind, in m/s. */
const WIND: readonly (readonly [number, number])[] = [[0, -60], [1.2, -54], [3, -46], [6, -41.5], [10, -38], [16, -34.5], [25, -32]];
function blow(v: number): number { for (let i = 1; i < WIND.length; i++) if (v < WIND[i]![0]) { const [a, x] = WIND[i - 1]!, [b, y] = WIND[i]!; return x + ((y - x) * (v - a)) / (b - a); } return WIND[WIND.length - 1]![1]; }

interface Kind { name: string; /** How much it belongs here now, 0 for not at all. */ fits(a: Around, s: Season, w: WeatherView, night: number): number; /** Phrases in one visit, and the seconds between them. */ times: [number, number]; gap: [number, number]; high: number }
const day = (n: number): number => (n < 0.35 ? 1 : 0), dusky = (s: Season): number => ((s.hour > 4 && s.hour < 8.5) || (s.hour > 17.5 && s.hour < 21.5) ? 1 : 0.35), green = (s: Season): number => (s.warm > 0 || s.rising ? 1 : 0.12), wooded = (a: Around): number => a.leaves + a.pines;
const BIRDS: readonly Kind[] = [
  { name: 'bird.blackbird', fits: (a, s, _w, n) => day(n) * green(s) * dusky(s) * (0.25 + wooded(a)) * (1 - a.heights), times: [2, 4], gap: [6, 13], high: 9 },
  { name: 'bird.thrush', fits: (a, s, _w, n) => day(n) * green(s) * wooded(a) * 0.8, times: [1, 3], gap: [7, 15], high: 10 },
  { name: 'bird.tit', fits: (a, s, _w, n) => day(n) * (s.rising ? 0.6 : 0.25) * wooded(a), times: [1, 2], gap: [9, 18], high: 7 },
  { name: 'bird.dove', fits: (a, s, _w, n) => day(n) * green(s) * (0.2 + 0.7 * a.leaves + 0.3 * a.grass) * (1 - a.heights), times: [1, 3], gap: [8, 16], high: 9 },
  { name: 'bird.cuckoo', fits: (a, s, _w, n) => (s.rising && s.warm > -0.3 ? day(n) * 0.4 * wooded(a) : 0), times: [1, 2], gap: [14, 26], high: 12 },
  { name: 'bird.crow', fits: (a, s, _w, n) => day(n) * (0.15 + 0.9 * a.heights + (s.warm < 0 ? 0.5 * a.grass : 0)), times: [1, 2], gap: [6, 16], high: 22 },
  { name: 'bird.gull', fits: (a, _s, _w, n) => day(n) * a.sea * 1.6, times: [1, 3], gap: [5, 14], high: 20 },
  { name: 'bird.owl', fits: (a, _s, _w, n) => (n > 0.7 ? 0.7 * wooded(a) : 0), times: [1, 2], gap: [16, 34], high: 9 },
];

/** Wind, water, rain, birds and crickets. Silence belongs to it: most of the time nothing of this is heard but a breath of air. */
export class Scape {
  private s: Synth;
  private beds = new Map<string, { bed: Bed; idle: number }>();
  /** The gust that goes over the land now. */
  private gust = { strength: 0, until: 0, rising: false };
  private wave = 1;
  private lap = 2;
  private drip = 3;
  private bird = 5;
  private visit: { name: string; pos: Vec3; left: number; gap: [number, number] } | null = null;
  private cricket = 4;
  constructor(s: Synth) { this.s = s; }

  clear(): void { for (const { bed } of this.beds.values()) bed.stop(); this.beds.clear(); this.visit = null; }

  /** Brings an endless sound to a loudness. One that is not heard for a while costs nothing. */
  private hold(name: string, loud: number, pitch: number, slow: number, dt: number): void {
    if (!Number.isFinite(loud + pitch)) return;
    const had = this.beds.get(name), v = amp(loud), t = this.s.now;
    if (!had) { if (v <= 0) return; const bed = this.s.bed(name, null); if (!bed) return; bed.pitch.value = pitch; this.beds.set(name, { bed, idle: 0 }); bed.gain.setTargetAtTime(v, t, slow); return; }
    had.bed.gain.setTargetAtTime(v, t, slow); had.bed.pitch.setTargetAtTime(pitch, t, 0.4);
    had.idle = v > 0 ? 0 : had.idle + dt; if (had.idle > 9) { had.bed.stop(); this.beds.delete(name); }
  }

  update(dt: number, eye: Eye, forward: Eye, w: WeatherView, sky: Sky, a: Around = NOWHERE, time: Season = NOON): void {
    const { s } = this, t = s.now, { indoors, night } = sky; if (!s.ready) return;
    // A world at rest is heard faintly, so that a pause is not mistaken for a fault.
    const rest = sky.running ? 0 : -8, calm = s.calm ? 2 : 1, side = (x: number, z: number): number => { const long = Math.hypot(forward.x, forward.z) || 1; return ((-forward.z * x + forward.x * z) / long) * 0.55; };

    // A gust rises, passes and leaves the air still for a while, the shorter the harder it blows.
    if (t > this.gust.until) {
      if (this.gust.rising) this.gust = { strength: r(0.12, 0.3), until: t + r(6, 20) * Math.max(0.3, 1 - w.windSpeed / 22), rising: false };
      else this.gust = { strength: r(0.55, 1), until: t + r(4, 9), rising: true };
    }
    const g = this.gust, now = blow(w.windSpeed) + rest + 16 * Math.log10(Math.max(0.05, g.strength)) + a.heights * 3, slow = g.rising ? 1.6 : 2.8, inside = indoors * 13;
    this.hold('wind.open', now - inside, 1400 - indoors * 950, slow, dt);
    this.hold('wind.pines', now - 1 + 12 * Math.log10(Math.max(0.05, a.pines)) - inside, 2200 - indoors * 1700, slow * 1.2, dt);
    this.hold('wind.leaves', now - 3 + 12 * Math.log10(Math.max(0.05, a.leaves + a.grass * 0.15)) - (time.warm < -0.3 ? 8 : 0) - inside, 2600 - indoors * 2100, slow * 1.2, dt);
    this.hold('wind.hall', indoors > 0.5 && w.windSpeed > 5 ? now - 5 : -90, 500, slow, dt);

    // Rain by what it falls on. A roof makes it a dull drumming.
    const rain = Math.min(1, w.rain), wet = rain > 0.03 ? -49 + 12 * Math.sqrt(rain) + rest : -90;
    this.hold('rain.soft', rain > 0.03 ? wet - (rain > 0.45 ? 5 : 0) - inside : -90, 2800 - indoors * 2200, 2, dt);
    this.hold('rain.leaves', rain > 0.3 ? wet - 1 - inside : -90, 2400 - indoors * 1900, 2.5, dt);
    this.hold('rain.roof', rain > 0.03 && indoors > 0.4 ? wet - 1 : -90, 1200, 1, dt);

    if (!sky.running) return;
    const far = Math.min(1, 45 / Math.max(45, eye.y));
    this.wave -= dt; this.lap -= dt; this.drip -= dt; this.bird -= dt; this.cricket -= dt;
    if (this.wave <= 0 && a.sea > 0.05) {
      const near = a.sea > 0.5, hard = Math.min(1, w.windSpeed / 14);
      this.wave = near ? r(5.5, 11) - hard * 2 : r(8, 17);
      s.sound(near ? 'sea.wave' : 'sea.far', null, { bus: 'nature', sure: true, side: side(a.toward[0], a.toward[1]), gain: (near ? 0.35 + 0.3 * a.sea : 0.3) * (0.6 + 0.7 * hard) * r(0.6, 1) * far * (1 - indoors * 0.75), rate: r(0.9, 1.05) });
    }
    if (this.lap <= 0) { this.lap = r(2.5, 9) * calm; if (a.lake > 0.6 && indoors < 0.5) s.sound('lake.lap', [eye.x + a.toward[0] * 9 + r(-4, 4), eye.y - 1.5, eye.z + a.toward[1] * 9 + r(-4, 4)], { bus: 'nature', gain: r(0.5, 1), rate: r(0.85, 1.1) }); }
    // After rain the eaves go on for a while.
    if (this.drip <= 0) { this.drip = r(1.5, 7) * calm; if (rain < 0.1 && !a.still && w.wetness > 0.6 && w.temperature > 1 && w.snowDepth < 0.02 && indoors < 0.5) s.sound('drip', [eye.x + r(-9, 9), eye.y - 1, eye.z + r(-9, 9)], { bus: 'nature', gain: r(0.3, 0.9), rate: r(0.8, 1.15) }); }

    if (this.bird <= 0) this.sing(eye, w, a, time, night, indoors, calm);
    if (this.cricket <= 0) {
      this.cricket = r(14, 45) * calm;
      if (night > 0.4 && w.temperature > 13 && time.warm > -0.2 && rain < 0.05 && w.windSpeed < 6 && w.snowDepth < 0.02 && a.grass + a.leaves > 0.3 && eye.y < 400) { const b = r(0, 6.28), d = r(26, 48); s.sound('cricket', [eye.x + Math.cos(b) * d, eye.y - 1, eye.z + Math.sin(b) * d], { bus: 'nature', gain: 1.7 * (1 - indoors * 0.8), rate: r(0.9, 1.06) }); }
    }
  }

  /** One bird comes, sings a few times from its tree and flies on. Only one at a time. */
  private sing(eye: Eye, w: WeatherView, a: Around, time: Season, night: number, indoors: number, calm: number): void {
    const { s } = this;
    if (w.rain > 0.15 || w.snow > 0.1 || w.windSpeed > 10 || indoors > 0.7 || a.still) { this.bird = r(10, 25); this.visit = null; return; }
    if (this.visit && this.visit.left <= 0) { this.visit = null; this.bird = r(12, 40) * (time.hour > 4 && time.hour < 8.5 ? 0.6 : 1) * calm * (time.warm < -0.3 ? 2.5 : 1) * (night > 0.35 ? 1.6 : 1); return; }
    if (!this.visit) {
      const all = BIRDS.map((k) => ({ k, fit: k.fits(a, time, w, night) })), sum = all.reduce((q, x) => q + x.fit, 0);
      if (sum < 0.08) { this.bird = r(15, 30); return; }
      let pick = Math.random() * sum; const k = (all.find((x) => (pick -= x.fit) <= 0 && x.fit > 0) ?? all.find((x) => x.fit > 0))!.k, b = r(0, 6.28), d = r(28, 75);
      this.visit = { name: k.name, pos: [eye.x + Math.cos(b) * d, eye.y + k.high * r(0.5, 1), eye.z + Math.sin(b) * d], left: Math.round(r(k.times[0], k.times[1])), gap: k.gap };
    }
    const v = this.visit; v.left--;
    const long = s.sound(v.name, v.pos, { bus: 'nature', gain: r(1.5, 2.2) * (1 - indoors * 0.6), rate: r(0.96, 1.04) });
    this.bird = long + r(v.gap[0], v.gap[1]) * calm;
  }
}

/** The wild plants of each square of the ground, by what the wind makes of them: trees with leaves, trees with needles, reeds. */
export class Stands {
  private all = new Map<string, [number, number, number]>();
  clear(): void { this.all.clear(); }
  put(square: string, plants: Iterable<{ kind: string }>): void { const n: [number, number, number] = [0, 0, 0]; for (const p of plants) { if (p.kind === 'birch') n[0]++; else if (p.kind === 'pine') n[1]++; else if (p.kind === 'reeds') n[2]++; } this.all.set(square, n); if (this.all.size > 900) this.all.delete(this.all.keys().next().value!); }
  at(square: string): readonly [number, number, number] { return this.all.get(square) ?? [0, 0, 0]; }
}
/** This many trees in a square of 64 m, and one stands in the wood. */
const WOOD = 22;
/** Measures the land around a point. It asks only what the page already holds. */
export function surroundings(x: number, z: number, land: { height(x: number, z: number): number | null; level(x: number, z: number): number; cover(x: number, z: number): 'grass' | 'forest' | 'rock' | 'other'; stands(x: number, z: number): readonly [number, number, number] }): Around {
  let sea = 0, lake = 0, tx = 0, tz = 0, forest = 0, grass = 0, rock = 0, n = 0, leafy = 0, needles = 0, reeds = 0;
  for (const q of [12, 40, 95]) for (let i = 0; i < 8; i++) {
    const a = i * 0.785, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, h = land.height(px, pz); if (h === null) continue;
    const top = land.level(px, pz);
    if (h < top - 0.1) { const k = q < 20 ? 1 : q < 60 ? 0.62 : 0.28; if (Math.abs(top) < 0.01) sea = Math.max(sea, k); else lake = Math.max(lake, k); tx += Math.cos(a) * k; tz += Math.sin(a) * k; }
    if (q < 60) { n++; const c = land.cover(px, pz); if (c === 'forest') forest++; else if (c === 'grass') grass++; else if (c === 'rock') rock++; }
    if (q === 40) { const s = land.stands(px, pz); leafy += s[0] / 8; needles += s[1] / 8; reeds += s[2] / 8; }
  }
  const long = Math.hypot(tx, tz) || 1, all = Math.max(1, n), trees = leafy + needles, wood = Math.min(1, Math.max(trees / WOOD, (forest / all) * 0.6)), share = trees ? needles / trees : 0.5, y = land.height(x, z) ?? 0;
  return { sea, lake, toward: [tx / long, tz / long], leaves: wood * (1 - share), pines: wood * share, grass: grass / all, marsh: Math.min(1, reeds / 10), heights: Math.min(1, Math.max(0, (y - 90) / 160, (rock / all) * 0.6)) };
}
/** The warmest day comes round every 28 days, as the weather has it. */
export function seasonOf(t: number, hour: number): Season { const a = ((t / 86_400_000 + 6) / 28) * Math.PI * 2; return { hour, warm: Math.cos(a), rising: Math.sin(a) < 0 }; }
