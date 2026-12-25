import type { Climate, Wide } from '../../../shared/wide.ts';
import type { RGB } from './geo.ts';

// Written out here, so that the worker does not carry the whole drawing engine along.
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v), lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as unknown as RGB, mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Colours of the endless land. The same function paints the ground at one's feet, the hills far away and the map. */
type Clime = 'meadow' | 'heath' | 'wood' | 'pines' | 'snow' | 'marsh' | 'desert' | 'broken' | 'ash' | 'glow';
const GROUND: Record<Clime, RGB> = {
  meadow: hex('#74873f'), heath: hex('#7f7850'), wood: hex('#61733a'), pines: hex('#5f6d47'), snow: hex('#8d9379'), marsh: hex('#6b7044'), desert: hex('#e0b97c'), broken: hex('#bf7f52'), ash: hex('#5c5655'), glow: hex('#4c7f70'),
};
const STONE: Record<Clime, RGB> = {
  meadow: hex('#8f8c82'), heath: hex('#85827c'), wood: hex('#7f8278'), pines: hex('#7d8288'), snow: hex('#8f98a3'), marsh: hex('#75766c'), desert: hex('#cb9561'), broken: hex('#a95f3f'), ash: hex('#3f3a3d'), glow: hex('#6d7f92'),
};
const KINDS = Object.keys(GROUND) as Clime[];
const SNOW = hex('#d9e1e8'), SAND = hex('#e2c391'), MUD = hex('#8b7a58'), HIGH = hex('#7f8465'), LEAF: RGB = hex('#4f6b32'), NEEDLES: RGB = hex('#3f5a41'), BLOOM: RGB = hex('#5f9f98');
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const blend = (of: Record<Clime, RGB>, c: Climate): RGB => { let r = 0, g = 0, b = 0, n = 0; for (const k of KINDS) { const w = c[k]; if (w > 0.004) { r += of[k][0] * w; g += of[k][1] * w; b += of[k][2] * w; n += w; } } return n ? [r / n, g / n, b / n] : of.meadow; };

export interface Hue { ground: RGB; stone: RGB }
export function hueAt(w: Wide, x: number, z: number, y: number, water: number): Hue {
  const c = w.climate(x, z); let ground = blend(GROUND, c), stone = blend(STONE, c);
  // Broad patches, so that no plain is one colour.
  const spot = w.noise(x / 87, z / 87, 501) * 0.6 + w.noise(x / 31, z / 31, 502) * 0.4 - 0.5; ground = [ground[0] * (1 + spot * 0.2), ground[1] * (1 + spot * 0.13), ground[2] * (1 + spot * 0.1)];
  const high = smooth(55, 120, y); ground = mix(ground, mix(HIGH, stone, 0.55), high * (1 - c.broken) * (1 - c.desert) * 0.85);
  /* Layers of rock, thick and thin, that rise and fall over the land. */ const lie = y + (w.noise(x / 130, z / 130, 503) - 0.5) * 46 + (w.noise(x / 23, z / 23, 504) - 0.5) * 5, band = (w.noise(lie / 13, 3.5, 505) - 0.5) * 2.4 + (w.noise(lie / 4.3, 8.5, 506) - 0.5) * 1.1; stone = [stone[0] * (1 + band * 0.07), stone[1] * (1 + band * 0.06), stone[2] * (1 + band * 0.05)];
  const cap = w.frost(x, z); if (cap > 0) { ground = mix(ground, SNOW, cap); stone = mix(stone, SNOW, cap * 0.35); }
  if (water === 0) ground = mix(SAND, ground, smooth(0.9, 1.7, y)); else ground = mix(mix(MUD, ground, 0.35), ground, smooth(0, 0.9, y - water)); return { ground, stone };
}
/** How the land looks from so far off that no tree is drawn by itself: the crowns become its surface. */
export function canopyAt(w: Wide, x: number, z: number, y: number, water: number, slope: number): { rise: number; tone: RGB } {
  const h = hueAt(w, x, z, y, water), c = w.climate(x, z); let tone = mix(h.ground, h.stone, smooth(0.62, 1.05, slope)); if (y < water + 0.4 || slope > 0.95) return { rise: 0, tone };
  const top = 1 - smooth(85, 135, y), clear = w.homes.reduce((m, q) => Math.min(m, smooth(95, 150, Math.hypot(q.x - x, q.z - z))), 1), grove = smooth(0.5, 0.7, w.noise(x / 95, z / 95, 155)), leaf = c.wood * 0.95 + c.meadow * grove * 0.6 + c.marsh * 0.2, needle = c.pines * 0.85 + c.heath * grove * 0.4 + c.snow * grove * 0.4, bloom = c.glow * 0.8, all = clamp(leaf + needle + bloom, 0, 1) * top * clear;
  if (all <= 0.02) return { rise: 0, tone }; const dab = 0.86 + 0.3 * w.noise(x / 17, z / 17, 505), sum = leaf + needle + bloom; const crown: RGB = [(LEAF[0] * leaf + NEEDLES[0] * needle + BLOOM[0] * bloom) / sum * dab, (LEAF[1] * leaf + NEEDLES[1] * needle + BLOOM[1] * bloom) / sum * dab, (LEAF[2] * leaf + NEEDLES[2] * needle + BLOOM[2] * bloom) / sum * dab];
  tone = mix(tone, crown, all * 0.85); return { rise: all * lerp(4, 9, dab - 0.86), tone };
}
