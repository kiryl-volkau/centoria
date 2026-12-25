import type { P3 } from './geo.ts';

type Dot = readonly [u: number, v: number];
const ring = (n: number, r: number, turn = 0): Dot[] => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
const bar = (x0: number, y0: number, x1: number, y1: number): Dot[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const band = (v: number, h: number): Dot[][] => Array.from({ length: 10 }, (_, i) => { const a = -0.92 + i * 0.184, b = a + 0.184, y = (u: number): number => v + Math.sin(u * 6.6) * 0.15; return [[a, y(a) - h], [b, y(b) - h], [b, y(b) + h], [a, y(a) + h]]; });

/** Eight plain signs as convex pieces between -1 and 1, u to the right and v up: cross, bend, chevron, disc, star, wave, tree, tower. */
export const SIGNS: readonly (readonly (readonly Dot[])[])[] = [
  [bar(-0.24, -0.95, 0.24, 0.95), bar(-0.85, -0.10, -0.24, 0.38), bar(0.24, -0.10, 0.85, 0.38)],
  [[[-0.95, 0.52], [0.52, -0.95], [0.95, -0.52], [-0.52, 0.95]]],
  [[[-0.92, -0.62], [0, 0.22], [0, 0.78], [-0.92, -0.08]], [[0, 0.22], [0.92, -0.62], [0.92, -0.08], [0, 0.78]]],
  [ring(18, 0.74)],
  [ring(5, 0.40, -Math.PI / 2), ...Array.from({ length: 5 }, (_, i): Dot[] => { const a = Math.PI / 2 + (i / 5) * Math.PI * 2, p = (t: number, r: number): Dot => [Math.cos(t) * r, Math.sin(t) * r]; return [p(a, 0.98), p(a + Math.PI / 5, 0.40), p(a - Math.PI / 5, 0.40)]; })],
  [...band(0.42, 0.15), ...band(-0.36, 0.15)],
  [bar(-0.12, -0.95, 0.12, -0.45), [[-0.74, -0.50], [0.74, -0.50], [0, 0.20]], [[-0.58, -0.08], [0.58, -0.08], [0, 0.56]], [[-0.40, 0.34], [0.40, 0.34], [0, 0.96]]],
  [bar(-0.46, -0.92, -0.15, 0.40), bar(0.15, -0.92, 0.46, 0.40), bar(-0.15, -0.34, 0.15, 0.40), bar(-0.64, 0.40, 0.64, 0.62), bar(-0.64, 0.62, -0.36, 0.92), bar(-0.14, 0.62, 0.14, 0.92), bar(0.36, 0.62, 0.64, 0.92)],
];

/** The sign as counter-clockwise triangles small enough to lie on something round. */
export function signTriangles(sign: number, fine = 2): readonly (readonly [Dot, Dot, Dot])[] {
  let out: [Dot, Dot, Dot][] = [];
  for (const p of SIGNS[((Math.floor(sign) % 8) + 8) % 8]!) for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, c] = [p[0]!, p[i]!, p[i + 1]!];
    out.push((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]);
  }
  const half = (a: Dot, b: Dot): Dot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let n = 0; n < fine; n++) out = out.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]] as [Dot, Dot, Dot][]; });
  return out;
}

/** Lays the sign on a surface that gives a point for u and v. The front has to be the side from which u runs to the right. */
export function layCrest(sign: number, fine: number, on: (u: number, v: number) => P3, tri: (a: P3, b: P3, c: P3) => void): void {
  for (const t of signTriangles(sign, fine)) tri(on(t[0][0], t[0][1]), on(t[1][0], t[1][1]), on(t[2][0], t[2][1]));
}
