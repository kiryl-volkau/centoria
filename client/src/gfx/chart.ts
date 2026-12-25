// A map of endless land, painted from its seed: the colours of the climates in thin washes, light from the north-west, and the water.
import type { Climate, Wide } from '../../../shared/wide.ts';

type RGB = readonly [number, number, number];
const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as RGB;
const WASH: Partial<Record<keyof Climate, RGB>> = { meadow: hex('#b3bd78'), heath: hex('#b5a673'), wood: hex('#7f9c62'), pines: hex('#64856a'), snow: hex('#a9ad95'), marsh: hex('#869268'), desert: hex('#e0c78f'), broken: hex('#c58460'), ash: hex('#7d716c'), glow: hex('#6fb0a4') };
const STONE = hex('#a39a8e'), PEAK = hex('#eceeea'), SAND = hex('#ddcfa6'), SHOAL = hex('#7fb0ab'), DEEP = hex('#2f6a72'), LAKE = hex('#5b98a0');
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One square of the map, n by n points, as RGBA. */
export function chart(w: Wide, x0: number, z0: number, size: number, n: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(n * n * 4), s = size / n, v = n + 1, high = new Float32Array(v * v); for (let j = 0; j < v; j++) for (let i = 0; i < v; i++) { const x = x0 + (i - 0.5) * s, z = z0 + (j - 0.5) * s; high[j * v + i] = w.roof(x, z) ?? w.height(x, z); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * s, z = z0 + (j + 0.5) * s, o = j * v + i, y = high[o + v + 1]!, level = w.water(x, z); let q: RGB;
    if (y < level) q = level > 0.02 ? mix(SHOAL, LAKE, smooth(0, 2.5, level - y)) : mix(SHOAL, DEEP, smooth(0, 9, -y));
    else {
      const c = w.climate(x, z); let sum = 0; q = [0, 0, 0]; for (const k in WASH) { const f = c[k as keyof Climate]; if (f > 0) { sum += f; q = [q[0] + WASH[k as keyof Climate]![0] * f, q[1] + WASH[k as keyof Climate]![1] * f, q[2] + WASH[k as keyof Climate]![2] * f]; } } q = sum ? [q[0] / sum, q[1] / sum, q[2] / sum] : STONE;
      q = mix(q, STONE, smooth(0.1, 0.45, w.rock(x, z)) * 0.8); q = mix(q, PEAK, Math.max(smooth(190, 270, y), w.frost(x, z) * 0.92)); if (level < 0.02 && y < 2.2) q = mix(SAND, q, smooth(0.8, 2.2, y));
      // Slopes that face the north-west are lit. The wider the map, the steeper they are drawn.
      const slant = ((y - high[o]!) / s) * 0.9 * Math.min(2.4, 0.8 + s / 14), lit = Math.max(-0.42, Math.min(0.26, slant)); q = lit > 0 ? mix(q, [252, 247, 230], lit) : mix(q, [58, 62, 66], -lit);
      // A line for every sixty metres of height.
      const a = Math.floor(y / 60); if (s < 20 && y > 30 && (a !== Math.floor(high[o + 1]! / 60) || a !== Math.floor(high[o + v]! / 60))) q = mix(q, [70, 62, 50], 0.16);
    }
    const t = (j * n + i) * 4; out[t] = q[0]; out[t + 1] = q[1]; out[t + 2] = q[2]; out[t + 3] = 255;
  }
  return out;
}
