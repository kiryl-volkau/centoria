import type { PlantView } from '../../../shared/scene.ts';

/** Rough shape of a grown tree as it is drawn: a trunk, and a crown that is a cone or a ball. */
interface Tree { x: number; y: number; z: number; trunk: number; low: number; high: number; wide: number; tip: number }
export function treeOf(p: PlantView): Tree | null {
  if (p.kind !== 'pine' && p.kind !== 'birch') return null;
  const k = p.scale * (0.18 + 0.82 * Math.min(1, Math.max(0, p.growth))), pine = p.kind === 'pine';
  return { x: p.x, y: p.y, z: p.z, trunk: 0.3 * k, low: (pine ? 2.4 : 2.1) * k, high: (pine ? 10.4 : 8) * k, wide: (pine ? 2.5 : 1.9) * k, tip: (pine ? 0.4 : 1.2) * k };
}

/** How far a straight look gets from one point towards another before a tree is in the way. Infinity when the way is clear. */
export function untilTree(trees: Iterable<Tree>, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6, flat = dx * dx + dz * dz;
  let first = Infinity;
  for (const t of trees) {
    const ox = ax - t.x, oz = az - t.z;
    // Only a look that passes within reach of the widest boughs needs a closer check.
    const near = flat > 1e-9 ? Math.min(1, Math.max(0, -(ox * dx + oz * dz) / flat)) : 0;
    if (Math.hypot(ox + dx * near, oz + dz * near) > t.wide) continue;
    const half = Math.sqrt(Math.max(0, t.wide * t.wide)) / Math.max(1e-6, Math.sqrt(flat)), from = Math.max(0, near - half), to = Math.min(1, near + half);
    const steps = Math.max(4, Math.ceil(((to - from) * l) / 0.3));
    for (let i = 0; i <= steps; i++) {
      const s = from + ((to - from) * i) / steps, off = Math.hypot(ox + dx * s, oz + dz * s), y = ay + dy * s - t.y;
      if (y < -0.5 || y > t.high) continue;
      const crown = y >= t.low ? t.wide + (t.tip - t.wide) * ((y - t.low) / (t.high - t.low)) : 0;
      if (off < Math.max(t.trunk, crown)) { first = Math.min(first, s * l); break; }
    }
  }
  return first;
}
export type { Tree };
