import type { ChurchView } from '../../../shared/rite.ts';
import type { StructureView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { Geo, hex, mix, shade, type RGB } from './geo.ts';
import type { Kit } from './kit.ts';

/** Which buildings and grounds are the church of their place. Known from the session, so before anything is drawn. */
export const HOLY = new Map<Id, ChurchView>();
const PALE = hex('#e3d9c2'), STONE = hex('#b9b1a0'), GOLD = hex('#e2b650'), LEAD = hex('#3a3540'), COPPER = hex('#4f8a7c'), WINE = hex('#7c2f3c'), NIGHT = hex('#2f4668');
const GLASS = ['#d9534a', '#e9a63a', '#3f7fc0', '#4f9a63', '#8a5bb0', '#f0dc8a'].map(hex);

export const churchAt = (p: Vec3): string | undefined => [...HOLY.values()].find((c) => Math.hypot(c.altar[0] - p[0], c.altar[2] - p[2]) < 1)?.name;
/** From the world into the building, whose own origin lies in its middle. */
const inner = (s: StructureView, p: Vec3): [number, number] => { const x = p[0] - s.pos[0], z = p[2] - s.pos[2], c = Math.cos(s.yaw), q = Math.sin(s.yaw); return [x * c - z * q, x * q + z * c]; };
export const outer = (s: StructureView, x: number, y: number, z: number): Vec3 => { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); return [s.pos[0] + x * c + z * q, s.pos[1] + y, s.pos[2] - x * q + z * c]; };
/** The sign of the giving: an open ring over a rising ray, with a drop of light between. */
function sign(g: Geo, r: number, w: number, c: RGB): void {
  const n = 18; for (let i = 0; i < n; i++) { const a = 0.5 + (i / n) * (Math.PI * 2 - 1) - Math.PI / 2 + 0, b = 0.5 + ((i + 1) / n) * (Math.PI * 2 - 1) - Math.PI / 2; g.beam([Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], w, w, c); }
  g.beam([0, -r * 1.55, 0], [0, -r * 0.35, 0], w, w * 0.9, c); g.blob(0, 0.05 * r, 0, r * 0.24, r * 0.32, r * 0.16, 3, mix(c, [1, 1, 1], 0.5), [1, 0.98, 0.86], 0.02);
}
/** A tall window with a point, of many colours. Outside is towards -z. */
function pane(g: Geo, x: number, y0: number, w: number, h: number, seed: number): void {
  for (const z of [-0.03, 0.2]) {
    const rows = Math.max(3, Math.round(h / 0.34)), top = h * 0.72; g.box(x, y0 + top / 2, z, w + 0.12, top + 0.1, 0.03, LEAD);
    for (let j = 0; j < rows; j++) for (const i of [-1, 1]) g.box(x + (i * w) / 4, y0 + ((j + 0.5) * top) / rows, z + (z < 0 ? -0.018 : 0.018), w / 2 - 0.03, top / rows - 0.03, 0.02, GLASS[(seed + j * 2 + (i > 0 ? 1 : 0)) % GLASS.length]!);
    const e = z + (z < 0 ? -0.02 : 0.05), a: [number, number, number] = [x - w / 2 - 0.06, y0 + top, e], b: [number, number, number] = [x + w / 2 + 0.06, y0 + top, e], t: [number, number, number] = [x, y0 + h, e]; g.leaf([a, b, t], LEAD);
    const k = e + (z < 0 ? -0.03 : 0.03); g.leaf([[x - w / 2, y0 + top + 0.03, k], [x - 0.015, y0 + top + 0.03, k], [x - 0.015, y0 + h - 0.1, k]], GLASS[seed % 6]!); g.leaf([[x + 0.015, y0 + top + 0.03, k], [x + w / 2, y0 + top + 0.03, k], [x + 0.015, y0 + h - 0.1, k]], GLASS[(seed + 3) % 6]!);
  }
  g.box(x, y0 - 0.06, -0.06, w + 0.3, 0.09, 0.2, PALE);
}
/** Where the coloured windows stand in a wall: along it, from the floor, and how tall. */
const panes = (s: StructureView, side: number): { x: number; h: number; seed: number }[] => { const len = side % 2 ? s.d : s.w, dir = side < 2 ? 1 : -1, busy = [...s.doors.filter((d) => d.side === side).map((d) => [d.offset * dir, d.width / 2 + 0.75]), ...s.windows.filter((w) => w.side === side).map((w) => [w.offset * dir, 0.85])] as [number, number][], n = Math.floor(len / 1.45); return Array.from({ length: n }, (_, i) => ({ x: -len / 2 + (len * (i + 0.5)) / n, h: Math.min(1.95, s.h - 1.1), seed: i * 5 + side * 2 })).filter((q) => clearOf(s, side, q.x)).filter((q) => !busy.some(([a, r]) => Math.abs(a - q.x) < r)); };
/** Behind the altar hangs the cloth, so no window is there. */
const clearOf = (s: StructureView, side: number, x: number): boolean => { const c = HOLY.get(s.id); if (!c) return true; const [ax, az] = inner(s, c.altar), [px, pz] = side === 0 ? [x, -s.d / 2] : side === 1 ? [s.w / 2, x] : side === 2 ? [-x, s.d / 2] : [-s.w / 2, -x]; return Math.hypot(px - ax, pz - az) > 1.5; };
const facing = (g: Geo, s: StructureView, side: number): number => { g.push(); if (side === 0) g.move(0, 0, -s.d / 2); else if (side === 1) g.move(s.w / 2, 0, 0).rotY(-Math.PI / 2); else if (side === 2) g.move(0, 0, s.d / 2).rotY(Math.PI); else g.move(-s.w / 2, 0, 0).rotY(Math.PI / 2); return side % 2 ? s.d : s.w; };

/** A hall that is a church: a portal of pale stone, coloured windows, a spire on the ridge, and inside the way to the altar. */
function house(k: Kit, s: StructureView, c: ChurchView): void {
  const door = s.doors[0];
  for (let side = 0; side < 4; side++) {
    const g = k.sides[side]!, dir = side < 2 ? 1 : -1; facing(g, s, side); g.ex = 0;
    if (door && door.side === side) {
      const x = door.offset * dir, w = door.width / 2 + 0.2, y = Math.min(2.3, s.h - 0.7), top = s.h - 0.04;
      for (const i of [-1, 1]) { g.box(x + i * w, y / 2, -0.13, 0.28, y, 0.3, PALE); g.box(x + i * w, 0.12, -0.16, 0.4, 0.24, 0.4, STONE); g.box(x + i * w, y, -0.16, 0.4, 0.16, 0.38, shade(PALE, 1.06)); g.beam([x + i * w, y + 0.05, -0.15], [x, top + 0.3, -0.15], 0.24, 0.24, PALE); }
      g.leaf([[x - w, y + 0.06, -0.1], [x + w, y + 0.06, -0.1], [x, top + 0.24, -0.1]], NIGHT); g.push().move(x, y + 0.36, -0.2); sign(g, 0.2, 0.05, GOLD); g.pop();
    }
    for (const q of panes(s, side)) pane(g, q.x, 0.95, 0.52, q.h, q.seed);
    g.ex = 1; g.pop();
  }
  // The spire stands over the door, so that it can be seen from the square.
  const q = k.roof, long = s.w >= s.d, x = long ? 0 : 0, y = s.h + k.rise; q.push().move(x, y, 0); q.box(0, 0.1, 0, 1.15, 1.5, 1.15, PALE); q.box(0, 0.9, 0, 1.4, 0.14, 1.4, STONE);
  for (let i = 0; i < 4; i++) { q.push().rotY((i * Math.PI) / 2); q.box(0, 0.42, -0.585, 0.42, 0.62, 0.03, LEAD); for (let j = 0; j < 3; j++) q.box(0, 0.24 + j * 0.18, -0.605, 0.36, 0.06, 0.03, GLASS[(i + j) % 6]!); q.pop(); }
  q.cylinder(0, 0.97, 0, 0.95, 0.03, 3.1, 4, COPPER, null, Math.PI / 4); q.rod([0, 3.9, 0], [0, 4.5, 0], 0.035, 0.03, 6, GOLD); q.push().move(0, 5.0, 0); if (door && door.side % 2) q.rotY(Math.PI / 2); sign(q, 0.36, 0.075, GOLD); q.pop(); q.pop();
  // Inside: a red way from the door, a low step, candles and a cloth behind the altar.
  const g = k.body, [ax, az] = inner(s, c.altar), [dx, dz] = inner(s, c.door), l = Math.hypot(dx - ax, dz - az) || 1, ux = (dx - ax) / l, uz = (dz - az) / l, turn = Math.atan2(ux, uz); g.ex = 0; g.push().move(ax, 0, az).rotY(turn);
  g.box(0, 0.034, (l + 0.2) / 2, 1.05, 0.016, l - 0.5, WINE, 'y'); for (const i of [-1, 1]) g.box(i * 0.46, 0.038, (l + 0.2) / 2, 0.06, 0.016, l - 0.5, GOLD, 'y'); g.box(0, 0.02, 0.1, 2.5, 0.05, 1.5, STONE);
  for (const i of [-1, 1]) { g.cylinder(i * 1.05, 0.04, 0.05, 0.16, 0.05, 0.12, 8, GOLD); g.rod([i * 1.05, 0.1, 0.05], [i * 1.05, 1.2, 0.05], 0.022, 0.022, 6, GOLD); g.cylinder(i * 1.05, 1.18, 0.05, 0.03, 0.11, 0.05, 8, GOLD); g.cylinder(i * 1.05, 1.22, 0.05, 0.035, 0.03, 0.24, 7, hex('#f6efdc')); }
  g.box(0, 1.92, -0.46, 1.3, 1.5, 0.02, NIGHT); g.box(0, 2.7, -0.46, 1.5, 0.05, 0.05, GOLD); g.push().move(0, 2.0, -0.43); sign(g, 0.34, 0.06, GOLD); g.pop(); g.pop(); g.ex = 1;
}
/** The glass of a church. By night, when somebody is inside, it shines in all its colours. Returns false for every other building. */
export function stained(g: Geo, s: StructureView, lit: boolean, gone: number, y0: number, y1: number, wide: number): boolean {
  if (HOLY.get(s.id)?.kind !== 'house') return false; const on = s.windows.some((w) => w.lit), shine = (c: RGB): RGB => (lit ? mix(c, [1, 0.85, 0.55], 0.22) : shade(c, 0.55));
  const tile = (x: number, y: number, w: number, h: number, z: number, c: RGB): void => { g.leaf([[x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z], [x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z]], shine(c)); };
  for (const w of s.windows) { if (w.lit !== lit || gone & (1 << w.side)) continue; const len = facing(g, s, w.side), dir = w.side < 2 ? 1 : -1, x = Math.min(len / 2 - 0.2 - wide / 2, Math.max(-(len / 2 - 0.2 - wide / 2), w.offset * dir)); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tile(x + ((i - 1.5) * wide) / 4, y0 + ((j + 0.5) * (y1 - y0)) / 4, wide / 4 - 0.02, (y1 - y0) / 4 - 0.02, 0.1, GLASS[(i * 2 + j * 3 + w.side) % GLASS.length]!); g.pop(); }
  if (lit && on) for (let side = 0; side < 4; side++) { if (gone & (1 << side)) continue; facing(g, s, side); for (const q of panes(s, side)) { const top = q.h * 0.72, rows = Math.max(3, Math.round(q.h / 0.34)); for (let j = 0; j < rows; j++) for (const i of [-1, 1]) tile(q.x + i * 0.13, 0.95 + ((j + 0.5) * top) / rows, 0.22, top / rows - 0.04, -0.062, GLASS[(q.seed + j * 2 + (i > 0 ? 1 : 0)) % GLASS.length]!); g.leaf([[q.x - 0.25, 0.98 + top, -0.064], [q.x, 0.95 + q.h - 0.1, -0.064], [q.x, 0.98 + top, -0.064]], shine(GLASS[q.seed % 6]!)); g.leaf([[q.x, 0.98 + top, -0.064], [q.x, 0.95 + q.h - 0.1, -0.064], [q.x + 0.25, 0.98 + top, -0.064]], shine(GLASS[(q.seed + 3) % 6]!)); } g.pop(); }
  return true;
}
/** Where fire burns by night around a church under the open sky, in its own measure. */
export const bowls = (s: StructureView): Vec3[] => { const x = s.w / 2 + 0.55, z = s.d / 2 + 0.4; return [[-x, 2.72, -z], [x, 2.72, -z], [-x, 1.62, z], [x, 1.62, z]]; };
/** How each people marks its holy ground: the stone, two colours, and what stands at the corners. */
interface Manner { rock: RGB; warm: RGB; deep: RGB; bowl: RGB; corner: 'stone' | 'trunk' | 'pillar' | 'tusk' }
const PLAIN: Manner = { rock: hex('#6f6a72'), warm: hex('#c98a3a'), deep: hex('#a8402f'), bowl: hex('#4a4248'), corner: 'stone' };
const MANNERS: Readonly<Record<string, Manner>> = {
  elf: { rock: hex('#cfd3c4'), warm: hex('#bcd8c0'), deep: hex('#3f7a63'), bowl: hex('#aebfb6'), corner: 'trunk' },
  dwarf: { rock: hex('#7d8089'), warm: hex('#e0b04a'), deep: hex('#2f4a78'), bowl: hex('#8a6a34'), corner: 'pillar' },
  orc: { rock: hex('#5a4a44'), warm: hex('#d8c7a4'), deep: hex('#9c2f22'), bowl: hex('#332a2a'), corner: 'tusk' },
};
/** One corner, up to the bowl it carries. i is the side it stands on, h the height of the bowl. */
function corner(g: Geo, m: Manner, x: number, z: number, h: number, i: number): void {
  const { rock } = m;
  if (m.corner === 'trunk') {
    g.cylinder(x, 0, z, 0.2, 0.09, h, 7, rock); for (const a of [0.4, 2.5, 4.6]) { g.rod([x, h * 0.12, z], [x + Math.cos(a) * 0.42, 0, z + Math.sin(a) * 0.42], 0.08, 0.03, 5, rock); const b: Vec3 = [x + Math.cos(a) * 0.5, h + 0.5, z + Math.sin(a) * 0.5]; g.rod([x, h * 0.72, z], b, 0.05, 0.02, 5, rock); g.blob(b[0], b[1] + 0.06, b[2], 0.26, 0.2, 0.26, 3, m.deep, mix(m.deep, m.warm, 0.35), 0.12); }
  } else if (m.corner === 'pillar') {
    g.box(x, 0.16, z, 0.74, 0.34, 0.66, rock); g.box(x, h * 0.5, z, 0.5, h, 0.44, shade(rock, 1.1)); g.box(x, h - 0.1, z, 0.66, 0.2, 0.58, shade(rock, 1.2)); for (const y of [0.42, h * 0.5, h - 0.28]) g.box(x, y, z, 0.54, 0.05, 0.48, m.warm);
  } else if (m.corner === 'tusk') {
    g.box(x, h * 0.3, z, 0.56, h * 0.6 + 0.2, 0.46, rock); g.box(x - i * 0.06, h * 0.78, z, 0.4, h * 0.46, 0.36, shade(rock, 1.14));
    let from: Vec3 = [x + i * 0.3, 0, z]; for (let j = 1; j <= 5; j++) { const t = j / 5, to: Vec3 = [x + i * (0.3 + 0.55 * Math.sin(t * 2.2)), h * 1.25 * t, z]; g.rod(from, to, 0.11 * (1.15 - t), 0.11 * (0.95 - t) + 0.01, 6, m.warm); from = to; }
  } else { g.box(x, h * 0.2, z, 0.52, h * 0.4 + 0.3, 0.42, rock); g.box(x, h * 0.55, z, 0.44, h * 0.42, 0.36, shade(rock, 1.08)); g.box(x, h * 0.86, z, 0.36, h * 0.28, 0.3, shade(rock, 1.16)); }
}
/** A holy ground of its own kind: bowls of fire at the corners, the great ring over the roof, cloths, and the ring laid into the floor. */
function ground(k: Kit, s: StructureView, people?: string): void {
  const g = k.body, m = (people && MANNERS[people]) || PLAIN, { rock, warm, deep } = m;
  for (const [x, y, z] of bowls(s)) {
    const h = y - 0.32, i = Math.sign(x), front = z < 0; g.ex = 0.4; corner(g, m, x, z, h, i); g.push().move(x, h - 0.02, z).lathe([[0.1, 0], [0.24, 0.08], [0.31, 0.24], [0.27, 0.25], [0.18, 0.12], [0, 0.1]], 10, m.bowl).pop();
    g.ex = 0; g.push().move(x, h * 0.6, z - (m.corner === 'pillar' ? 0.25 : m.corner === 'tusk' ? 0.26 : 0.2) * (front ? 1 : -1)); if (!front) g.rotY(Math.PI); sign(g, 0.13, 0.035, m.corner === 'stone' ? warm : GOLD); g.pop();
    if (front) for (let j = 0; j < 4; j++) k.cloth.leaf([[x - i * (0.2 + j * 0.02), h - 0.35 - j * 0.32, z - 0.02], [x - i * (0.52 - j * 0.03), h - 0.35 - j * 0.32, z - 0.02], [x - i * (0.5 - j * 0.03), h - 0.66 - j * 0.32, z - 0.05], [x - i * (0.22 + j * 0.02), h - 0.66 - j * 0.32, z - 0.05]], j % 2 ? warm : deep);
  }
  for (const [r, c] of [[1.15, warm], [0.62, deep]] as const) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, b = ((i + 1) / 26) * Math.PI * 2; g.beam([Math.cos(a) * r, 0.02, -0.35 + Math.sin(a) * r], [Math.cos(b) * r, 0.02, -0.35 + Math.sin(b) * r], 0.07, 0.012, c); }
  g.ex = 1; const q = k.roof; q.push().move(0, s.h + k.rise - 0.1, 0); q.rod([0, 0, 0], [0, 0.55, 0], 0.09, 0.07, 7, rock); q.push().move(0, 1.2, 0); sign(q, 0.62, 0.12, m.corner === 'stone' ? warm : GOLD); q.pop(); q.pop();
}
export function hallow(k: Kit, s: StructureView): void { const c = HOLY.get(s.id); if (!c || (s.built ?? 1) < 1) return; if (s.kind === 'chapel') return; if (c.kind === 'house') house(k, s, c); else ground(k, s, c.people); }
