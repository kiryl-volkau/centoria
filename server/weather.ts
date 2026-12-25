// One moving front, sampled locally. A pure function of the seed, the place and the time, and of what was laid over a land on purpose.
import { DAY, HOUR, type Calendar, dateOf } from '../shared/units.ts';
import type { WeatherView } from '../shared/scene.ts';
import { beyond, tone } from '../shared/beyond.ts';
import { inDeeps } from '../shared/deeps.ts';
import { BEYOND } from './beyond-switch.ts';
import { DEEPS } from './deeps-switch.ts';
import type { Sky } from './state.ts';
import { chance, clamp, hash, lerp, noise, smooth } from './util.ts';

/** Seasons run on their own cycle because a biological year lasts only a few days. */
const SEASON_DAYS = 28;
type Air = Omit<WeatherView, 'snowDepth' | 'wetness'>;
/** What each called sky turns the present air into. */
const SKIES: Record<Sky['sky'], (a: Air) => Partial<Record<'rain' | 'snow' | 'cloud' | 'fog' | 'windSpeed' | 'temperature', number>>> = {
  clear: (a) => ({ rain: 0, snow: 0, cloud: 0.05, fog: 0, windSpeed: Math.min(a.windSpeed, 5) }), rain: (a) => ({ rain: 0.7, snow: 0, cloud: 0.95, fog: 0, temperature: Math.max(a.temperature, 3) }), snow: (a) => ({ rain: 0, snow: 0.7, cloud: 0.92, fog: 0, temperature: Math.min(a.temperature, -3) }),
  storm: (a) => ({ rain: 0.95, snow: 0, cloud: 1, fog: 0, windSpeed: Math.max(a.windSpeed, 17), temperature: Math.max(a.temperature, 3) }), fog: (a) => ({ rain: 0, snow: 0, cloud: 0.7, fog: 0.95, windSpeed: Math.min(a.windSpeed, 1.5) }), still: () => ({ windSpeed: 0.1 }),
};

export class Weather {
  private seed: number; private calendar: Calendar;
  constructor(seed: string, calendar: Calendar) { this.seed = hash(seed, 'weather'); this.calendar = calendar; }

  /** Set by the world. Read afresh each time, because a restored record brings its own list. */
  over: () => readonly Sky[] = () => [];

  /** Yearly mean and wetness of a place, on land that has climates. Set by the world. */
  place: ((x: number, z: number) => { warmth: number; wet: number; mist: number }) | undefined;

  tide(t: number): number { return 0.55 * Math.sin((t / (12.4 * HOUR)) * Math.PI * 2 + 1.1) + 0.12 * Math.sin((t / (14 * DAY)) * Math.PI * 2); }

  daylight(t: number): number { const f = dateOf(t, this.calendar).dayFraction; return smooth(0.21, 0.3, f) * (1 - smooth(0.78, 0.87, f)); }

  at(t: number, x: number, z: number): Air {
    if (DEEPS.on && inDeeps(x, z)) return { t, windBearing: 0, windSpeed: 0, rain: 0, snow: 0, cloud: 1, fog: 0, temperature: 11, tide: this.tide(t) };
    // No weather of the islands reaches the land of the dead, and nothing that was called over a land does.
    if (BEYOND.on && beyond(x, z)) { const { high, low } = tone(z); return { t, windBearing: 2.4, windSpeed: 1.2, rain: 0, snow: 0, cloud: 0.4, fog: 0, temperature: 9 + 9 * high - 4 * low, tide: 0 }; }
    const a = this.natural(t, x, z);
    for (const s of this.over()) {
      if (t < s.fromT || t >= s.untilT) continue; const k = 1 - smooth(s.radius * 1.3, s.radius * 1.8, Math.hypot(x - s.x, z - s.z)); if (k <= 0) continue;
      for (const [key, v] of Object.entries(SKIES[s.sky](a)) as ['rain', number][]) a[key] = lerp(a[key], v, k);
    }
    return a;
  }
  private natural(t: number, x: number, z: number): Air {
    const s = this.seed, h = t / HOUR;
    const dir = noise(s, h / 90, 1) * Math.PI * 4;
    const drift = h * 28;
    const px = (x - Math.sin(dir) * drift) / 900, pz = (z + Math.cos(dir) * drift) / 900;
    const c = this.place?.(x, z), front = noise(s + 1, px + h / 40, pz) * 0.65 + noise(s + 2, h / 17, 9) * 0.35 + (c ? (c.wet - 0.5) * 0.4 : 0);
    const cloud = smooth(0.3, 0.68, front), wet = smooth(0.6, 0.86, front);
    const season = Math.cos(((t / DAY + 6) / SEASON_DAYS) * Math.PI * 2); // 1 at the warmest
    const sun = Math.sin((dateOf(t, this.calendar).dayFraction - 0.27) * Math.PI * 2);
    const temperature = (c ? 10 + (c.warmth - 10) * 0.8 + season * 8 : 10 + season * 10) + sun * 4.5 * (1 - 0.5 * cloud) - wet * 3 + 3 * (noise(s + 4, h / 30, 3) - 0.5);
    const cold = 1 - smooth(-0.5, 2, temperature);
    return {
      t, windBearing: ((dir % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), windSpeed: 1 + 11 * wet + 4.5 * noise(s + 5, h / 3, x / 700) * (0.4 + cloud),
      rain: wet * (1 - cold), snow: wet * cold, cloud, fog: clamp(smooth(0.72, 0.9, noise(s + 6, h / 9, 4)) * (1 - this.daylight(t) * 0.6) * (1 - wet) + (c ? c.mist * (1 - 0.75 * this.daylight(t)) * (1 - wet) * smooth(0.35, 0.65, noise(s + 7, h / 7, x / 1500)) : 0), 0, 1),
      temperature, tide: this.tide(t),
    };
  }
  /** Lightning in one ten-minute slot over one land, or null. Drawn once from the slot number. */
  strike(slot: number, land: string, storm: number, cx: number, cz: number, radius: number): { x: number; z: number; delay: number } | null {
    if (storm < 0.7 || chance(this.seed, land, slot, 'l') > (storm - 0.65) * 1.1) return null;
    const a = chance(this.seed, land, slot, 'a') * 6.283, r = radius * (0.3 + 0.8 * chance(this.seed, land, slot, 'r'));
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, delay: chance(this.seed, land, slot, 'd') * 600000 };
  }
  sight(w: { rain: number; snow: number; fog: number }, light: number): number { return 120 * (1 - 0.7 * w.fog) * (1 - 0.45 * Math.max(w.rain, w.snow)) * (0.22 + 0.78 * light); }
}
