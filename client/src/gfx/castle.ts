// Great buildings: curtain walls with a walk, towers, gatehouses, halls, chapels and bridges. The floors and stairs are the ones the engine walks on, from shared/works.ts.
// The hand of the builders shows: a master lays even courses with carved bands, a beginner leaves wide joints and crooked rows.
import type { Crest, StructureView } from '../../../shared/scene.ts';
import { PASSAGE, STOREY, THICK, WALK, dais, floors, screen, surfaces, type Surface } from '../../../shared/works.ts';
import { Geo, clamp, hex, mix, rng, seedOf, shade, type P3, type RGB } from './geo.ts';
import { SIGNS } from './crest.ts';
import { gable, onWall, one, pyramid, type Kit, type Palette } from './kit.ts';

type Rand = () => number;
/** How a people builds: colours of its stone, height of a course, how rough at best, width of windows, steepness of roofs, and from which share of the height on it takes logs. */
interface Manner { lime: RGB[]; quoin: RGB[]; band: RGB[]; core: RGB; big: number; rough: number; window: number; steep: number; logs: number; roof?: 'slate' | 'clay' | 'copper' | 'thatch' }
const HUMAN: Manner = { lime: [hex('#d8ccb2'), hex('#cbbfa5'), hex('#e0d5bc'), hex('#c4b8a0'), hex('#d2c5aa')], quoin: [hex('#efe6d0'), hex('#e6dcc4')], band: [hex('#c7a283'), hex('#cfac8e')], core: hex('#978c79'), big: 0.44, rough: 0, window: 1, steep: 1, logs: 9 };
const MANNERS: Record<string, Manner> = {
  elf: { lime: [hex('#dfe6da'), hex('#d3ddd2'), hex('#e8ece0'), hex('#c9d6cd'), hex('#dbe3dc')], quoin: [hex('#f4f5ea'), hex('#e9efe2')], band: [hex('#9dbfae'), hex('#aecab8')], core: hex('#8f9a90'), big: 0.36, rough: 0, window: 1.12, steep: 1.17, logs: 9, roof: 'copper' },
  dwarf: { lime: [hex('#7f7b78'), hex('#726f6e'), hex('#8b8681'), hex('#696665'), hex('#857d74')], quoin: [hex('#a69a88'), hex('#9b907f')], band: [hex('#a5673f'), hex('#b0744a')], core: hex('#5b5857'), big: 0.66, rough: 0, window: 0.62, steep: 0.76, logs: 9, roof: 'slate' },
  orc: { lime: [hex('#a78f74'), hex('#97806a'), hex('#b39a7d'), hex('#8a7663'), hex('#9f8468')], quoin: [hex('#7a5a3e'), hex('#6d4f37')], band: [hex('#8c5a3c'), hex('#97623f')], core: hex('#75675a'), big: 0.72, rough: 0.45, window: 0.85, steep: 0.92, logs: 0.6, roof: 'thatch' },
};
let M = HUMAN, LIME = M.lime, QUOIN = M.quoin, BAND = M.band, CORE = M.core;
/** Everything drawn after this is drawn in the manner of that people. */
const dress = (people: string | undefined): void => { M = (people && MANNERS[people]) || HUMAN; LIME = M.lime; QUOIN = M.quoin; BAND = M.band; CORE = M.core; };
const roofOf = (s: StructureView): Exclude<StructureView['roof'], 'none'> => M.roof ?? (s.roof === 'none' ? 'slate' : s.roof);
const DAMP = hex('#7d8052'), SOOT = hex('#2b2522'), PLASTER = hex('#e9dfc6'), FLAG = [hex('#a89d88'), hex('#9a907d'), hex('#b5aa94')], OAK = [hex('#6f4c2f'), hex('#7d5735'), hex('#634329'), hex('#87603b')], IRON = hex('#45484b'), DARK = hex('#1d1916');
/** Colours for whoever has not chosen any. */
const COLOURS: [string, string][] = [['#8f2f33', '#e4c77a'], ['#2f4f7d', '#e9e2cc'], ['#3d6240', '#e6cf86'], ['#6a3f6e', '#e8ddc4'], ['#b5632d', '#f0e3c2'], ['#2c5f66', '#e6d7a0']];
export const crestOf = (s: Pick<StructureView, 'id' | 'of'>): Crest => { const r = rng(seedOf(s.of ?? s.id)), c = COLOURS[Math.floor(r() * COLOURS.length)]; return { field: c[0], charge: c[1], sign: Math.floor(r() * 8) }; };

/** A way through a wall. x runs along the wall as the offsets of doors do. */
export interface Opening { side: number; x: number; w: number; y0: number; y1: number; arch: 'flat' | 'round' | 'pointed'; door?: boolean; /** Index of the window whose light it shows. */ pane?: number }
export function openings(s: StructureView): Opening[] {
  const f = floors(s), out: Opening[] = s.doors.map((d) => { const wide = d.width > 1.4; return { side: d.side, x: d.offset, w: d.width, y0: 0, y1: s.kind === 'gatehouse' && wide ? 4.2 : wide ? 2.95 : 2.14, arch: wide ? 'round' : 'flat', door: true }; });
  if (s.kind === 'tower' || s.kind === 'gatehouse') for (const side of [0, 1, 2, 3]) if (((s.joins ?? 0) >> side) & 1) out.push({ side, x: 0, w: 1.2, y0: WALK, y1: WALK + 2.2, arch: 'round', door: true });
  s.windows.forEach((w, pane) => {
    const slim = s.people && MANNERS[s.people]?.window || 1, add = (x: number, wide0: number, y0: number, y1: number, arch: Opening['arch'] = 'pointed'): void => { const wide = wide0 * slim; if (!out.some((o) => o.side === w.side && Math.abs(o.x - x) < (o.w + wide) / 2 + 0.15 && o.y0 < y1 && o.y1 > y0)) out.push({ side: w.side, x, w: wide, y0, y1, arch, pane }); };
    if (s.kind === 'tower') { for (const [i, y] of f.slice(0, -1).entries()) add(w.offset + (i % 2 ? 0.7 : -0.7), 0.5, y + 1.15, y + 2.75); }
    else if (s.kind === 'keep') {
      const X = screen(s), mid = (dais(s).x1 + X) / 2, end = w.side === 1 || (w.side % 2 === 0 && w.offset > X - 0.4), up = f[0];
      if (w.side === 2 && Math.abs(w.offset - mid) < 1.9) return; if (end) { if (w.side !== 1) add(w.offset, 0.6, 1.3, 2.5); add(w.offset, 0.95, up + 1, up + 3.3); } else add(w.offset, 1.25, 2.3, 7.4);
    } else if (s.kind === 'chapel') { if (w.side === 2) add(w.offset, 2.4, 1.9, 5.7); else add(w.offset, 0.95, 1.5, 4.7); }
  });
  return out;
}

interface Look { good: number; wear: number; char: number; H: number }
const lookOf = (s: StructureView): Look => ({ good: Math.min(1 - M.rough, s.finish ?? 0.55), wear: s.wear, char: s.charred ?? 0, H: s.h });
interface Gap { a: number; b: number; y0: number; y1: number; arch: Opening['arch']; door: boolean }
const gapsOf = (s: StructureView, side: number, dir: 1 | -1): Gap[] => openings(s).filter((o) => o.side === side).map((o) => ({ a: o.x * dir - o.w / 2, b: o.x * dir + o.w / 2, y0: o.y0, y1: o.y1, arch: o.arch, door: !!o.door })).sort((p, q) => p.a - q.a);

const stoneOf = (r: Rand, L: Look, y: number, quoin = false, band = false): RGB => {
  let c = y > L.H * M.logs ? one(r, OAK) : quoin ? one(r, QUOIN) : band ? one(r, BAND) : one(r, LIME); c = shade(c, 1 + (r() - 0.5) * (0.06 + 0.16 * (1 - L.good)));
  if (r() < 0.10 * clamp(1.6 - y, 0, 1.6) + L.wear * 0.42) c = mix(c, DAMP, 0.35 + r() * 0.3); if (L.char && r() < L.char * (0.35 + 0.65 * clamp(y / Math.max(1, L.H), 0, 1))) c = mix(c, SOOT, 0.55 + 0.3 * r()); return c;
};
/** One dressed face with its joints. k is -1 for the outer face at z and 1 for one that looks inwards. */
function courses(g: Geo, r: Rand, L: Look, x0: number, x1: number, y0: number, y1: number, z: number, k: 1 | -1, gaps: readonly Gap[], top: (x: number) => number, quoins = false): void {
  const rough = 1 - L.good, big = M.big + 0.06 * L.good; let y = y0, j = 0; const joint = 0.013 + rough * 0.034;
  // Heavy timber on a stone foot: logs side by side, with a beam along them.
  const foot = M.logs < 1 && k < 0 ? L.H * M.logs : 1e9;
  if (y1 > foot) { const a0 = Math.max(y0, foot); for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.3) { let from = a0; for (const q of [...gaps.filter((q) => x > q.a - 0.1 && x < q.b + 0.1).sort((p, q) => p.y0 - q.y0), null]) { const to = Math.min(q ? q.y0 : y1, top(x)) + (q ? 0 : (r() - 0.5) * 0.06); if (to - from > 0.1) g.box(x, (from + to) / 2, z - 0.02, 0.27, to - from, 0.2 + r() * 0.05, stoneOf(r, L, L.H)); if (q) from = Math.max(from, q.y1); } } if (top((x0 + x1) / 2) > a0 + 0.3) g.box((x0 + x1) / 2, a0 + 0.05, z - 0.1, x1 - x0, 0.26, 0.22, shade(OAK[2], 0.85), 'Z'); y1 = Math.min(y1, foot); }
  while (y < y1 - 0.05) {
    let h = big * (1 + (r() - 0.5) * 0.55 * rough); if (y1 - y - h < 0.2) h = y1 - y; const m = y + h / 2, band = L.good > 0.62 && j % 9 === 8, spans: [number, number][] = []; let from = x0;
    for (const q of gaps) if (m > q.y0 && m < q.y1) { if (q.a > from) spans.push([from, q.a]); from = Math.max(from, q.b); } if (from < x1) spans.push([from, x1]);
    for (const [a, b] of spans) { let x = a, first = true; while (x < b - 0.01) {
      const corner = quoins && ((first && a === x0) || x + 0.1 > x1 - 0.95); let w = corner ? (j % 2 ? 0.52 : 0.86) : first && j % 2 ? 0.42 : 0.72 + r() * 0.62; if (b - x - w < 0.32) w = b - x; first = false; const u0 = x + joint, u1 = x + w - joint, c = x + w / 2; x += w;
      if (y + h > top(c) + 0.06 || (L.wear > 0.3 && r() < (L.wear - 0.25) * 0.16)) continue; const o = z + k * ((corner ? 0.05 : 0.018) + r() * (0.015 + 0.1 * rough * rough)), e = (): number => (r() - 0.5) * 0.13 * rough, col = stoneOf(r, L, m, corner, band);
      const p: P3[] = [[u1 + e(), y + joint + e(), o], [u0 + e(), y + joint + e(), o], [u0 + e(), y + h - joint + e(), o], [u1 + e(), y + h - joint + e(), o]]; g.poly(k < 0 ? p : p.reverse(), col);
      if (corner && k < 0) { g.quad([u0, y + h - joint, o], [u0, y + h - joint, z], [u1, y + h - joint, z], [u1, y + h - joint, o], shade(col, 1.1)); }
    } } y += h; j++;
  }
}
/** Arc over an opening, from its left foot to its right one. */
function arc(q: Gap, n = 8): [number, number][] {
  const w = q.b - q.a, m = (q.a + q.b) / 2; if (q.arch === 'flat') return [[q.a, q.y1], [q.b, q.y1]]; const rise = Math.min(q.arch === 'round' ? w / 2 : w * 0.866, (q.y1 - q.y0) * 0.6), y = q.y1 - rise;
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; if (q.arch === 'round') return [m - Math.cos(t * Math.PI) * (w / 2), y + Math.sin(t * Math.PI) * rise] as [number, number]; const left = t <= 0.5, a = (left ? t : 1 - t) * 2 * (Math.PI / 3), x = w * (1 - Math.cos(a)); return [left ? q.a + x : q.b - x, y + (Math.sin(a) / 0.866) * rise] as [number, number]; });
}
function frameOf(g: Geo, r: Rand, L: Look, q: Gap, t: number, inner: RGB | null): void {
  const p = arc(q), foot = p[0][1];
  for (let i = 0; i + 1 < p.length; i++) {
    const [x0, h0] = p[i], [x1, h1] = p[i + 1], c = stoneOf(r, L, h0);
    if (q.arch !== 'flat') { g.poly([[x1, h1, 0], [x0, h0, 0], [x0, q.y1, 0], [x1, q.y1, 0]], shade(c, 0.98)); g.poly([[x1, q.y1, t], [x0, q.y1, t], [x0, h0, t], [x1, h1, t]], inner ?? shade(c, 0.95)); g.poly([[x0, h0, 0], [x1, h1, 0], [x1, h1, t], [x0, h0, t]], shade(c, 0.86)); }
  }
  // Wedge stones over it and squared ones beside it, a little proud of the wall.
  const m = (q.a + q.b) / 2, wide = q.b - q.a > 1.1 ? 0.34 : 0.2, o = -0.07, out = (x: number, y: number): [number, number] => { const dx = x - m, dy = q.arch === 'flat' ? 9 : y - foot + 0.3, l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * wide, y + (dy / l) * wide]; };
  for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [c, d] = p[i + 1], [e, f] = out(a, b), [h, j] = out(c, d), col = shade(one(r, L.good > 0.6 && i % 2 ? BAND : QUOIN), 0.96 + r() * 0.08); g.poly([[c, d, o], [a, b, o], [e, f, o], [h, j, o]], col); g.poly([[h, j, o], [e, f, o], [e, f, 0.02], [h, j, 0.02]], shade(col, 1.08)); g.poly([[a, b, o], [c, d, o], [c, d, 0.05], [a, b, 0.05]], shade(col, 0.75)); }
  for (const [x, k] of [[q.a, -1], [q.b, 1]] as const) for (let y = q.y0, i = 0; y < foot - 0.05; i++) { const h = Math.min(0.4, foot - y), w = i % 2 ? wide : wide * 0.62; g.box(x + (k * w) / 2, y + h / 2, 0, w - 0.01, h - 0.014, 0.14, one(r, QUOIN), 'Z'); y += h; }
  if (!q.door) { g.box(m, q.y0 - 0.07, 0.02, q.b - q.a + 0.34, 0.14, 0.26, one(r, QUOIN), 'Z'); if (q.b - q.a > 0.9) g.box(m, (q.y0 + q.y1) / 2 - 0.05, t * 0.45, 0.09, q.y1 - q.y0 - 0.12, 0.12, one(r, QUOIN)); if (q.b - q.a > 1.8) for (const k of [-1, 1]) g.box(m + k * (q.b - q.a) * 0.25, (q.y0 + foot) / 2 + 0.1, t * 0.45, 0.08, foot - q.y0 + 0.3, 0.1, one(r, QUOIN)); }
}
interface Mass { len: number; t: number; y0: number; y1: number; gaps: Gap[]; L: Look; top: (x: number) => number; ragged: boolean; quoins?: boolean; inside: 'stone' | 'plaster' | 'none' }
/** A thick wall with both its faces. */
function masonry(g: Geo, r: Rand, o: Mass): void {
  const H = o.len / 2, cuts = new Set<number>([-H, H]); for (const q of o.gaps) { cuts.add(clamp(q.a, -H, H)); cuts.add(clamp(q.b, -H, H)); } if (o.ragged) for (let x = -H + 0.6; x < H; x += 0.6) cuts.add(x); const xs = [...cuts].sort((a, b) => a - b);
  g.ex = 0.6; for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, up = Math.min(o.y1, o.top(m)); if (b - a < 0.01) continue; let y = o.y0; for (const q of o.gaps.filter((k) => m > k.a && m < k.b).sort((p, k) => p.y0 - k.y0)) { if (Math.min(q.y0, up) > y + 0.01) g.box(m, (y + Math.min(q.y0, up)) / 2, o.t / 2, b - a, Math.min(q.y0, up) - y, o.t, CORE); y = Math.max(y, q.y1); } if (up > y + 0.01) g.box(m, (y + up) / 2, o.t / 2, b - a, up - y, o.t, CORE); }
  g.ex = 1; courses(g, r, o.L, -H, H, o.y0, o.y1, 0, -1, o.gaps, o.top, o.quoins);
  if (o.inside === 'stone') { g.ex = 0.3; courses(g, r, { ...o.L, wear: o.L.wear * 0.5 }, -H, H, Math.max(0, o.y0), o.y1, o.t, 1, o.gaps, o.top); }
  if (o.inside === 'plaster') { g.ex = 0; const y = 1.25; courses(g, r, { ...o.L, wear: 0 }, -H, H, 0, y, o.t, 1, o.gaps, o.top); const cols = xs.flatMap((a, i) => (i + 1 < xs.length ? [[a, xs[i + 1]] as const] : [])); for (const [a, b] of cols) { const m = (a + b) / 2, up = Math.min(o.y1, o.top(m)); let from = y; const put = (y0: number, y1: number): void => { if (y1 - y0 > 0.02 && b - a > 0.01) g.poly([[a, y0, o.t + 0.015], [b, y0, o.t + 0.015], [b, y1, o.t + 0.015], [a, y1, o.t + 0.015]], o.L.char ? mix(PLASTER, SOOT, o.L.char * 0.6) : PLASTER); }; for (const q of o.gaps.filter((k) => m > k.a && m < k.b).sort((p, k) => p.y0 - k.y0)) { put(from, Math.min(q.y0, up)); from = Math.max(from, q.y1); } put(from, up); } }
  g.ex = 1; for (const q of o.gaps) if (o.top((q.a + q.b) / 2) > q.y1 + 0.3) frameOf(g, r, o.L, q, o.t, o.inside === 'plaster' ? PLASTER : null);
}
/** The splayed foot that throws stones and rain outwards. */
function foot(g: Geo, r: Rand, L: Look, len: number, gaps: readonly Gap[], out = 0.42, y1 = 1.35, y0 = -1.3): void {
  for (let j = 0; j < 4; j++) { const a = y0 + ((y1 - y0) * j) / 4, b = y0 + ((y1 - y0) * (j + 1)) / 4, za = -out * (1 - j / 4) - 0.03, zb = -out * (1 - (j + 1) / 4) - 0.03; let x = -len / 2 - out * (1 - j / 4); const end = -x; while (x < end - 0.01) { let w = 0.7 + r() * 0.5; if (end - x - w < 0.3) w = end - x; if (!gaps.some((q) => q.door && q.y0 < 1 && x + w > q.a - 0.1 && x < q.b + 0.1)) g.poly([[x + w - 0.012, a + 0.012, za], [x + 0.012, a + 0.012, za], [x + 0.012, b, zb], [x + w - 0.012, b, zb]], shade(stoneOf(r, L, a), 0.92)); x += w; } }
}
/** Corbels, a parapet on them and merlons with sloping caps. The wall's outer face is z = 0. */
function battlement(g: Geo, r: Rand, L: Look, x0: number, x1: number, y: number, over = 0.34, skip: (x: number) => boolean = () => false): void {
  const n = Math.max(2, Math.round((x1 - x0) / 0.82)), z = -over, T = 0.42, low = 0.62;
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; if (skip(x)) continue; const c = one(r, QUOIN); g.box(x, y - 0.32, -over / 2, 0.3, 0.26, over, c, 'YZ'); g.box(x, y - 0.55, -over * 0.27, 0.26, 0.22, over * 0.54, shade(c, 0.9), 'YZ'); if (L.good > 0.7) g.box(x, y - 0.74, -over * 0.13, 0.2, 0.18, over * 0.26, shade(c, 0.82), 'YZ'); }
  const step = 1.72, m = Math.max(1, Math.floor((x1 - x0 + 0.72) / step)), lead = (x1 - x0 - (m * step - 0.72)) / 2;
  let x = x0; while (x < x1 - 0.01) { let w = 0.95 + r() * 0.35; if (x1 - x - w < 0.45) w = x1 - x; if (!skip(x + w / 2)) { g.box(x + w / 2, y - 0.11, z + T / 2, w - 0.012, 0.18, T + 0.12, one(r, QUOIN)); g.box(x + w / 2, y + low / 2, z + T / 2, w - 0.014, low, T, stoneOf(r, L, 3)); } x += w; }
  for (let i = 0; i < m; i++) {
    const a = x0 + lead + i * step, mx = a + 0.5; if (skip(mx) || (L.wear > 0.45 && r() < L.wear * 0.6)) continue; const h = 0.86 + (r() - 0.5) * 0.28 * (1 - L.good), c = stoneOf(r, L, 3), loop = i % 2 === 0, base = y + low;
    if (loop) { for (const k of [-1, 1]) g.box(mx + k * 0.29, base + h / 2, z + T / 2, 0.42, h, T, c); g.box(mx, base + h - 0.1, z + T / 2, 0.17, 0.2, T, c); g.box(mx, base + 0.09, z + T / 2, 0.17, 0.18, T, c); } else g.box(mx, base + h / 2, z + T / 2, 1, h, T, c);
    const q = base + h, X = 0.57, a0 = z - 0.07, a1 = z + T + 0.07, cap = one(r, QUOIN), ridge = z + T * 0.45; g.box(mx, q + 0.04, z + T / 2, X * 2, 0.08, T + 0.14, cap, 'Y'); g.poly([[mx + X, q + 0.08, a0], [mx - X, q + 0.08, a0], [mx - X, q + 0.3, ridge], [mx + X, q + 0.3, ridge]], shade(cap, 1.05)); g.poly([[mx - X, q + 0.08, a1], [mx + X, q + 0.08, a1], [mx + X, q + 0.3, ridge], [mx - X, q + 0.3, ridge]], cap); g.tri([mx + X, q + 0.08, a1], [mx + X, q + 0.08, a0], [mx + X, q + 0.3, ridge], shade(cap, 0.9)); g.tri([mx - X, q + 0.08, a0], [mx - X, q + 0.08, a1], [mx - X, q + 0.3, ridge], shade(cap, 0.9));
  }
}
function buttress(g: Geo, r: Rand, L: Look, x: number, y1: number, deep = 0.75, w = 0.8): void {
  let y = -1.2, j = 0; while (y < y1 - 0.05) { const d = deep * (y < y1 * 0.55 ? 1 : 0.62), h = Math.min(0.48, y1 - y); g.box(x, y + h / 2, -d / 2, w - 0.014 - (j % 2) * 0.03, h - 0.014, d, stoneOf(r, L, y, j % 3 === 0), 'Z'); y += h; j++; }
  for (const [y0, d] of [[y1 * 0.55, deep], [y1, deep * 0.62]] as const) { const c = one(r, QUOIN), a = y0 === y1 ? 0 : deep * 0.62; g.poly([[x + w / 2 + 0.04, y0 - 0.02, -d - 0.05], [x - w / 2 - 0.04, y0 - 0.02, -d - 0.05], [x - w / 2 - 0.04, y0 + 0.5, -a], [x + w / 2 + 0.04, y0 + 0.5, -a]], shade(c, 1.04)); for (const k of [-1, 1]) { const p: P3[] = [[x + k * (w / 2 + 0.04), y0 - 0.02, -d - 0.05], [x + k * (w / 2 + 0.04), y0 + 0.5, -a], [x + k * (w / 2 + 0.04), y0 - 0.02, -a]]; g.tri(p[0], p[k < 0 ? 2 : 1], p[k < 0 ? 1 : 2], shade(c, 0.88)); } }
}

/** Boards, slabs and steps exactly where the engine lets people walk. */
function floorsOf(k: Kit, s: StructureView, r: Rand, wood: boolean): void {
  const L = lookOf(s), g3 = (y: number): Geo => { const old = k.decks.find((d) => Math.abs(d.y - y) < 0.6); if (old) return old.geo; const d = { y, geo: new Geo() }; k.decks.push(d); return d.geo; };
  for (const f of surfaces(s)) {
    if (!f.axis && f.y0 < 0.6) continue; const g = s.kind === 'rampart' ? k.sides[0] : g3(Math.max(f.y0, f.y1)), w = f.x1 - f.x0, d = f.z1 - f.z0, cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2; g.ex = s.kind === 'rampart' || f.y0 >= s.h - 0.3 ? 1 : 0; if (f.axis) { stair(g, r, f); continue; }
    if (wood && f.y0 < s.h - 0.3 && Math.min(w, d) > 1.3) { const long = w >= d, n = Math.max(1, Math.round((long ? d : w) / 0.3)), q = (long ? d : w) / n; for (let i = 0; i < n; i++) { const v = (long ? f.z0 : f.x0) + q * (i + 0.5); g.box(long ? cx : v, f.y0 - 0.04, long ? v : cz, long ? w : q - 0.012, 0.08, long ? q - 0.012 : d, one(r, OAK)); } const m = Math.max(1, Math.round((long ? w : d) / 1.5)); for (let i = 0; i <= m; i++) { const v = (long ? f.x0 : f.z0) + 0.1 + (((long ? w : d) - 0.2) * i) / m; g.box(long ? v : cx, f.y0 - 0.22, long ? cz : v, long ? 0.2 : w, 0.28, long ? d : 0.2, shade(one(r, OAK), 0.82), 'Y'); } continue; }
    g.box(cx, f.y0 - 0.17, cz, w, 0.26, d, CORE, 'Y'); const nx = Math.max(1, Math.round(w / 0.85)), nz = Math.max(1, Math.round(d / 0.85)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = f.x0 + (w * i) / nx, z = f.z0 + (d * j) / nz, a = w / nx - 0.014, b = d / nz - 0.014, y = f.y0 - (1 - L.good) * 0.03 * r(); g.quad([x, y, z + b], [x + a, y, z + b], [x + a, y, z], [x, y, z], shade(one(r, FLAG), 1 - 0.1 * r())); } g.box(cx, f.y0 - 0.045, cz, w, 0.01, d, shade(CORE, 0.8), 'yxXzZ');
  }
}
function stair(g: Geo, r: Rand, f: Surface): void {
  const rise = Math.abs(f.y1 - f.y0), n = Math.max(2, Math.round(rise / 0.2)), up = f.y1 > f.y0, low = Math.min(f.y0, f.y1), len = f.axis === 'x' ? f.x1 - f.x0 : f.z1 - f.z0;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, v = (f.axis === 'x' ? f.x0 : f.z0) + len * (up ? t : 1 - t), y = low + (rise * (i + 1)) / n, deep = low < 0.1 ? y : Math.min(y, 0.42), c = shade(one(r, FLAG), 1.04), h = Math.min(deep, y - low + 0.24); if (f.axis === 'x') g.box(v, y - h / 2, (f.z0 + f.z1) / 2, len / n + 0.02, h, f.z1 - f.z0, c); else g.box((f.x0 + f.x1) / 2, y - h / 2, v, f.x1 - f.x0, h, len / n + 0.02, c); }
}
function rail(g: Geo, r: Rand, a: P3, b: P3): void { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 1.3)); for (const h of [0.5, 0.98]) g.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.08, h > 0.6 ? 0.12 : 0.07, one(r, OAK)); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; g.box(x, y + 0.52, z, 0.12, 1.06, 0.12, one(r, OAK)); g.cylinder(x, y + 1.05, z, 0.08, 0.02, 0.14, 5, one(r, OAK)); } }

/** The sign of a house on cloth or board, in a square of the given size around the origin, seen from -z. */
export function charge(g: Geo, c: Crest, size: number, z: number, both = true): void {
  const col = hex(c.charge), q = size / 2; for (const p of SIGNS[((c.sign % 8) + 8) % 8]) { const a = p.map(([u, v]): P3 => [-u * q, v * q, z]); if (both) g.leaf(a, col); else g.poly(a, col); }
}
/** Long cloth hanging flat against a wall, z towards the viewer negative. */
function hanging(g: Geo, c: Crest, x: number, y1: number, w: number, h: number, z: number): void {
  const f = hex(c.field), e = hex(c.charge), n = 6; g.push().move(x, 0, z); for (let i = 0; i < n; i++) { const a = y1 - (h * i) / n, b = y1 - (h * (i + 1)) / n, za = -0.03 * Math.sin(i * 1.3), zb = -0.03 * Math.sin((i + 1) * 1.3); g.leaf([[w / 2, b, zb], [-w / 2, b, zb], [-w / 2, a, za], [w / 2, a, za]], shade(f, 1 - i * 0.025)); for (const k of [-1, 1]) g.leaf([[k * (w / 2 - 0.05) + 0.03, b, zb - 0.02], [k * (w / 2 - 0.05) - 0.03, b, zb - 0.02], [k * (w / 2 - 0.05) - 0.03, a, za - 0.02], [k * (w / 2 - 0.05) + 0.03, a, za - 0.02]], e); }
  g.leaf([[w / 2, y1 - h, 0], [0, y1 - h - w * 0.42, 0], [-w / 2, y1 - h, 0]], shade(f, 0.84)); g.push().move(0, y1 - h * 0.45, -0.055); charge(g, c, w * 0.82, 0); g.pop(); g.box(0, y1 + 0.03, 0, w + 0.24, 0.07, 0.07, one(() => 0.4, OAK)); g.pop();
}
/** A flag on a pole, streaming along +x from the pole. */
function flag(k: Kit, c: Crest, x: number, y: number, z: number, h = 2.6, w = 1.9): void {
  k.body.cylinder(x, y, z, 0.055, 0.035, h, 6, one(() => 0.3, OAK)); k.body.cylinder(x, y + h, z, 0.07, 0, 0.2, 5, hex('#c9a24a')); const g = new Geo(), f = hex(c.field), e = hex(c.charge), n = 7, H = 0.92, at = (t: number): number => Math.sin(t * 5.2) * 0.13 * t;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, t = (u: number): number => H * (0.5 - 0.26 * u); if (i < n - 2) g.leaf([[b * w, -t(b), at(b)], [a * w, -t(a), at(a)], [a * w, t(a), at(a)], [b * w, t(b), at(b)]], shade(i === 2 ? e : f, 1 - (i % 2) * 0.08)); else for (const q of [-1, 1]) { const inner = (u: number): number => ((u - (n - 2) / n) / (2 / n)) * t(u) * 0.9; const p: P3[] = [[b * w, q * inner(b), at(b)], [a * w, q * inner(a), at(a)], [a * w, q * t(a), at(a)], [b * w, q * t(b), at(b)]]; g.leaf(q > 0 ? p : p.reverse(), shade(f, 0.95)); } }
  k.flags.push({ at: [x, y + h - 0.55, z], geo: g });
}

/** How high the walls of an unfinished part stand, and whether its roof timbers are up. */
const reached = (s: StructureView): { walls: number; roof: boolean; done: boolean } => { const b = s.built ?? 1; return { walls: b >= 1 ? 1e9 : 0.25 + (s.h + 0.4) * clamp((b - 0.03) / 0.8, 0, 1), roof: b >= 1 || b > 0.86, done: b >= 1 }; };
/** Broken line of the top: unfinished courses step down, a breach bites out of the middle. */
function skyline(s: StructureView, len: number, side: number): (x: number) => number {
  const up = reached(s).walls, seed = seedOf(s.id + side) % 97, b = s.breach ?? 0, bite = ((seed % 11) / 11 - 0.5) * len * (s.kind === 'rampart' ? 0 : 0.5), hit = b > 0 && (s.kind === 'rampart' || side === seed % 4 || b > 0.6);
  return (x) => { let y = up; if (up < 1e8) y += Math.sin(x * 1.7 + seed) * 0.28 + Math.sin(x * 4.1 + seed) * 0.14; if (hit) { const half = (len / 2) * (0.22 + b * 0.75), u = Math.abs(x - bite) / half; if (u < 1) y = Math.min(y, s.h * (1 - b * 1.25 * (1 - u * u)) + Math.sin(x * 5 + seed) * 0.25); } return Math.max(0.05, y); };
}
const ragged = (s: StructureView): boolean => (s.built ?? 1) < 1 || (s.breach ?? 0) > 0;
/** Burnt, broken or left for so long that nothing but a few rafters is up there. */
const roofless = (s: StructureView): boolean => (s.charred ?? 0) > 0.7 || s.wear > 0.8 || (s.breach ?? 0) > 0.6;
const rafter = (s: StructureView): RGB => ((s.charred ?? 0) > 0.7 ? SOOT : shade(OAK[0]!, 0.7));
/** Poles, platforms, a ladder and a hoist round what is being raised. */
function scaffold(k: Kit, s: StructureView, r: Rand, sides: number[], hoist: boolean): void {
  const b = s.built ?? 1; if (b >= 1 || b < 0.05) return; const g = k.body, H = Math.min(reached(s).walls, s.h), top = Math.max(1.6, H + 0.2); g.ex = 1;
  for (const side of sides) onWall(g, s, side, (len) => {
    const n = Math.max(2, Math.round(len / 2.3)), at = (i: number): number => -len / 2 - 0.25 + ((len + 0.5) * i) / n, near = -0.62, far = -1.6;
    for (let i = 0; i <= n; i++) for (const z of [near, far]) g.rod([at(i), -1, z], [at(i) + (r() - 0.5) * 0.1, top + 1.35 + r() * 0.5, z + (r() - 0.5) * 0.08], 0.07, 0.05, 6, one(r, OAK));
    for (let y = top - 0.55, d = 0; y > 0.9 && d < 3; y -= 1.95, d++) { for (const z of [near, far]) g.rod([at(0) - 0.3, y - 0.12, z], [at(n) + 0.3, y - 0.12, z], 0.045, 0.045, 5, one(r, OAK)); for (let i = 0; i <= n; i++) g.rod([at(i), y - 0.05, far - 0.2], [at(i), y - 0.05, 0.1], 0.04, 0.04, 5, one(r, OAK)); for (const z of [-0.78, -1.06, -1.34]) g.box(0, y + 0.02, z, len + 0.7, 0.05, 0.25, shade(one(r, OAK), 1.2)); if (d === 0) g.rod([at(0) - 0.2, y + 0.95, far], [at(n) + 0.2, y + 0.95, far], 0.035, 0.035, 5, one(r, OAK)); }
    for (let i = 0; i < n; i += 2) g.rod([at(i), 0.1, far - 0.06], [at(i + 1), Math.min(top, 3.6), far - 0.06], 0.04, 0.04, 5, one(r, OAK));
    const x = len * 0.22; for (const q of [-0.22, 0.22]) g.beam([x + q, -0.1, -2.5], [x + q, top - 0.3, -1.62], 0.05, 0.08, one(r, OAK)); for (let y = 0.25; y < top - 0.4; y += 0.32) g.box(x, y, -2.5 + (0.88 * y) / top, 0.44, 0.04, 0.05, one(r, OAK));
    if (side === sides[0]) { for (let i = 0; i < Math.ceil((1 - b) * 7); i++) g.push().move(-len * 0.3 + (i % 4) * 0.62, 0.17 + Math.floor(i / 4) * 0.33, -2.5).rotY((r() - 0.5) * 0.4).box(0, 0, 0, 0.56, 0.31, 0.4, stoneOf(r, lookOf(s), 2)).pop(); for (let i = 0; i < Math.ceil((1 - b) * 5); i++) g.beam([len * 0.32, 0.08 + i * 0.1, -2.9], [len * 0.32 + 2.6, 0.08 + i * 0.1, -2.7 + r() * 0.2], 0.16, 0.09, shade(one(r, OAK), 1.15)); }
  });
  if (hoist && H > 1.2) { const y = H + 0.1, x = s.w * 0.22, a: P3 = [x, y, 0], tip: P3 = [x + 0.4, y + 3.4, -s.d / 2 - 1.2]; for (const q of [-0.8, 0.8]) g.rod([x + q, y - 0.4, 0.5], [x, y + 2.6, 0], 0.08, 0.06, 6, one(r, OAK)); g.rod([x, y - 0.3, 0.9], tip, 0.09, 0.06, 6, one(r, OAK)); g.rod([a[0], y + 2.6, 0], tip, 0.02, 0.02, 4, hex('#cbb68a')); g.cylinder(tip[0] - 0.05, tip[1] - 0.16, tip[2], 0.14, 0.14, 0.1, 8, one(r, OAK)); const hang = tip[1] - 1.9; g.rod([tip[0], tip[1] - 0.1, tip[2]], [tip[0], hang + 0.4, tip[2]], 0.018, 0.018, 4, hex('#cbb68a')); g.box(tip[0], hang, tip[2], 0.62, 0.36, 0.44, one(r, QUOIN)); for (const q of [-0.24, 0.24]) g.rod([tip[0], hang + 0.42, tip[2]], [tip[0] + q, hang + 0.16, tip[2]], 0.014, 0.014, 4, hex('#cbb68a')); g.push().move(x - 0.02, y + 0.5, 0.75).rotZ(Math.PI / 2).cylinder(0, -0.7, 0, 0.16, 0.16, 1.4, 8, one(r, OAK)).pop(); }
}
function rubble(k: Kit, s: StructureView, r: Rand): void { const b = Math.max(s.breach ?? 0, (s.wear - 0.55) * 0.8); if (b <= 0.02) return; const L = lookOf(s), n = Math.round(10 + b * 34); for (let i = 0; i < n; i++) { const q = 0.16 + r() * 0.42 * (0.6 + b), side = r() < 0.65 ? -1 : 1, x = (r() + r() - 1) * s.w * 0.5, z = side * (s.d / 2 + r() * 1.9 * (0.5 + b)); k.body.push().move(x, q * 0.3 + Math.max(0, 0.5 * b * (1 - Math.abs(z) / (s.d / 2 + 2)) * 1.2), z).rotY(r() * 3).rotX((r() - 0.5) * 0.7).box(0, 0, 0, q * 1.5, q, q * 1.1, stoneOf(r, L, 1)).pop(); } }

function rampart(k: Kit, s: StructureView, r: Rand): void {
  const L = lookOf(s), g = k.sides[0], b = s.breach ?? 0, done = reached(s).done; onWall(g, s, 0, (len) => {
    const top = skyline(s, len, 0); masonry(g, r, { len, t: s.d, y0: -1.3, y1: s.h - 0.02, gaps: [], L, top, ragged: ragged(s), inside: 'stone' }); foot(g, r, L, len, [], 0.4, 1.4); const n = Math.max(1, Math.floor(len / 7)); for (let i = 1; i <= n; i++) { const x = -len / 2 + (len * i) / (n + 1); if (top(x) > s.h * 0.75) buttress(g, r, L, x, s.h - 1.1, 0.62, 1.05); }
    if (done) { battlement(g, r, L, -len / 2, len / 2, s.h, 0.36, (x) => top(x) < s.h); g.ex = 1; if (!b) { let x = -len / 2; while (x < len / 2 - 0.01) { const w = Math.min(1.3, len / 2 - x); g.box(x + w / 2, s.h + 0.07, s.d + 0.02, w - 0.012, 0.2, 0.26, one(r, QUOIN)); x += w; } } }
  }); if (done && b < 0.4) floorsOf(k, s, r, false); rubble(k, s, r); scaffold(k, s, r, [0, 2], false);
}
function shell(k: Kit, s: StructureView, r: Rand, inside: Mass['inside'], o: { foot?: number; quoins?: boolean; y1?: number } = {}): void {
  const L = lookOf(s), t = THICK[s.kind] ?? 0.4; for (let side = 0; side < 4; side++) onWall(k.sides[side], s, side, (len, dir) => { const g = k.sides[side], gaps = gapsOf(s, side, dir); masonry(g, r, { len, t, y0: -1.2, y1: o.y1 ?? s.h, gaps, L, top: skyline(s, len, side), ragged: ragged(s), quoins: o.quoins ?? true, inside }); if (o.foot !== 0) foot(g, r, L, len, gaps, o.foot ?? 0.4, 1.3); });
}
function flags(g: Geo, r: Rand, L: Look, x0: number, x1: number, z0: number, z1: number, y = 0.02): void { g.ex = 0; const nx = Math.max(1, Math.round((x1 - x0) / 0.95)), nz = Math.max(1, Math.round((z1 - z0) / 0.95)); g.box((x0 + x1) / 2, y - 0.09, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, shade(CORE, 0.75), 'y'); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz; g.quad([a + 0.012, y, d - 0.012], [b - 0.012, y, d - 0.012], [b - 0.012, y, c + 0.012], [a + 0.012, y, c + 0.012], shade((i + j) % 2 && L.good > 0.5 ? FLAG[0] : one(r, FLAG), (i + j) % 2 ? 1.1 : 0.95)); } g.ex = 1; }

function tower(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const L = lookOf(s), W = s.w / 2, f = floors(s), top = f.at(-1)!, done = reached(s).done, c = crestOf(s); shell(k, s, r, 'stone', { foot: 0.5 }); flags(k.body, r, L, -W + 0.9, W - 0.9, -W + 0.9, W - 0.9);
  if (!done) { scaffold(k, s, r, [0, 1, 2, 3], true); return; } floorsOf(k, s, r, true); rubble(k, s, r); const over = 0.42;
  for (let side = 0; side < 4; side++) onWall(k.sides[side], s, side, (len) => { const g = k.sides[side], sky = skyline(s, len, side); battlement(g, r, L, -len / 2 - over, len / 2 + over, top, over, (x) => sky(x) < top); for (const y of f.slice(0, -1)) if (sky(0) > y && L.good > 0.35) g.box(0, y - 0.12, -0.05, len + 0.2, 0.16, 0.16, one(r, QUOIN), 'Z'); });
  for (let i = 0; i + 1 < f.length; i++) { const d = k.decks.find((q) => Math.abs(q.y - f[i + 1]) < 0.6); void d; }
  if (s.roof === 'none') { if ((s.breach ?? 0) < 0.3 && s.wear < 0.6) flag(k, c, W - 0.55, top, W - 0.55, 3.6); return; }
  // An open belvedere under a steep spire.
  const post = 2.45, q = W - 0.75, g = k.roof, rise = s.w * (s.h > 15 ? 1.25 : 1.02) * (M.steep > 1 ? 1.45 : M.steep * M.steep), eave = top + post; if (roofless(s)) { for (const i of [-1, 1]) for (const j of [-1, 1]) g.beam([i * q, top, j * q], [i * q * 0.8, top + 1.4 + r() * 1.6, j * q * 0.8], 0.24, 0.24, rafter(s)); return; }
  for (const i of [-1, 1]) for (const j of [-1, 1]) { g.box(i * q, top + post / 2, j * q, 0.28, post, 0.28, one(r, OAK)); g.beam([i * q, top + 1.5, j * q], [i * (q - 0.9), eave - 0.05, j * q], 0.14, 0.16, one(r, OAK)); g.beam([i * q, top + 1.5, j * q], [i * q, eave - 0.05, j * (q - 0.9)], 0.14, 0.16, one(r, OAK)); } for (const i of [-1, 1]) { g.box(0, eave - 0.02, i * q, q * 2 + 0.5, 0.26, 0.26, one(r, OAK)); g.box(i * q, eave - 0.02, 0, 0.26, 0.26, q * 2 + 0.5, one(r, OAK)); }
  pyramid(g, r, q * 2, q * 2, eave + 0.1, rise, roofOf(s), pal, s.wear); g.cylinder(0, eave + rise, 0, 0.16, 0.05, 0.6, 7, hex('#b8923f')); g.blob(0, eave + rise + 0.62, 0, 0.13, 0.13, 0.13, 3, hex('#b8923f'), hex('#e2c06a'), 0.02); flag(k, c, 0, eave + rise + 0.6, 0, 2.3, 2.2);
  k.eave = eave; k.rise = rise;
  if (s.h > 15) for (const i of [-1, 1]) for (const j of [-1, 1]) turret(k, r, L, i * (W + 0.1), j * (W + 0.1), top - 2.6, 4.7, 0.82);
}
const CONE = { slate: ['#515b6c', '#47505f'], copper: ['#55aa91', '#458f7a'], thatch: ['#c2a263', '#a98a52'], clay: ['#b4573a', '#a54c32'] } as const;
/** A small round watch turret that hangs from a corner. */
function turret(k: Kit, r: Rand, L: Look, x: number, z: number, y: number, h: number, R: number): void {
  const g = k.body, n = 10; g.push().move(x, y, z); g.lathe([[0.12, -1.3], [R * 0.45, -0.85], [R * 0.75, -0.4], [R + 0.08, 0]], n, [one(r, QUOIN), one(r, LIME), one(r, QUOIN)]); const rows = Math.round(h / 0.45); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + (j % 2) * 0, b = a + 6.283 / n, y0 = (j * h) / rows, y1 = ((j + 1) * h) / rows - 0.014, q = R + r() * 0.03, slit = i % 3 === 0 && j >= rows - 5 && j < rows - 2; g.quad([Math.cos(a) * q, y0, -Math.sin(a) * q], [Math.cos(b) * q, y0, -Math.sin(b) * q], [Math.cos(b) * q, y1, -Math.sin(b) * q], [Math.cos(a) * q, y1, -Math.sin(a) * q], slit ? DARK : stoneOf(r, L, 5)); }
  g.lathe([[R + 0.02, h - 0.1], [R + 0.2, h], [R + 0.2, h + 0.14]], n, one(r, QUOIN)); const e = h + 0.1; for (let j = 0; j < 6; j++) { const a = (R + 0.3) * (1 - j / 6), b = (R + 0.3) * (1 - (j + 1) / 6) + 0.05; g.cylinder(0, e + j * 0.42, 0, a, j === 5 ? 0 : b, 0.44, n, shade(hex(CONE[M.roof ?? 'slate'][j % 2]), 0.95 + r() * 0.1), null); } g.cylinder(0, e + 2.45, 0, 0.05, 0, 0.45, 5, hex('#c9a24a')); g.pop();
}
function gatehouse(k: Kit, s: StructureView, r: Rand): void {
  const L = lookOf(s), W = s.w / 2, D = s.d / 2, f = floors(s), top = f.at(-1)!, done = reached(s).done, up = Math.min(reached(s).walls, top), c = crestOf(s), g = k.sides[0]; shell(k, s, r, 'stone', { foot: 0.3 }); const t = THICK.gatehouse!;
  // The way through, between two inner walls.
  for (const q of [-1, 1]) { const b = k.body, x = q * (PASSAGE + 0.25), h = Math.min(up, WALK - 0.2); b.ex = 0.3; b.box(x, h / 2, 0, 0.5, h, s.d - 0.1, CORE); b.push().move(q * PASSAGE, 0, 0).rotY(q > 0 ? Math.PI / 2 : -Math.PI / 2); courses(b, r, L, -D, D, 0, h, 0, -1, [], () => h); b.pop(); b.push().move(q * (PASSAGE + 0.5), 0, 0).rotY(q > 0 ? -Math.PI / 2 : Math.PI / 2); courses(b, r, L, -D + t, D - t, 0, h, 0, -1, [], () => h); b.pop(); b.ex = 1; }
  flags(k.body, r, L, -W + t, -PASSAGE - 0.5, -D + t, D - t); flags(k.body, r, L, PASSAGE + 0.5, W - t, -D + t, D - t); flags(k.body, r, { ...L, good: 0.2 }, -PASSAGE, PASSAGE, -D - 0.3, D + 0.3, 0.015);
  // Two round fronts stand out beside the arch.
  const R = 1.72, cx = W - R - 0.12, cz = -D + 0.75, n = 13, H = Math.min(up, top); for (const q of [-1, 1]) { g.push().move(q * cx, 0, cz); const rows = Math.max(1, Math.round((H + 1.2) / 0.47)); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, y0 = -1.2 + ((H + 1.2) * j) / rows, y1 = -1.2 + ((H + 1.2) * (j + 1)) / rows - 0.016, grow = 0.42 * clamp((1.3 - y0) / 2.4, 0, 1), up1 = 0.42 * clamp((1.3 - y1) / 2.4, 0, 1), o = R + r() * (0.02 + 0.04 * (1 - L.good)), slit = i === 6 && [1.5, 6.1].some((y) => y0 > y && y0 < y + 1.3); if (slit) { g.quad([Math.cos(a) * R * 0.97, y0, -Math.sin(a) * R * 0.97], [Math.cos(b) * R * 0.97, y0, -Math.sin(b) * R * 0.97], [Math.cos(b) * R * 0.97, y1, -Math.sin(b) * R * 0.97], [Math.cos(a) * R * 0.97, y1, -Math.sin(a) * R * 0.97], DARK); continue; } g.quad([Math.cos(a) * (o + grow), y0, -Math.sin(a) * (o + grow)], [Math.cos(b) * (o + grow), y0, -Math.sin(b) * (o + grow)], [Math.cos(b) * (o + up1), y1, -Math.sin(b) * (o + up1)], [Math.cos(a) * (o + up1), y1, -Math.sin(a) * (o + up1)], stoneOf(r, L, y0, false, L.good > 0.62 && j % 9 === 8)); }
    g.lathe([[R * 0.99, H - 0.02], [0.01, H - 0.02]], n, CORE); if (done) { g.lathe([[R, top - 0.8], [R + 0.3, top - 0.3], [R + 0.38, top - 0.3], [R + 0.38, top + 0.7]], 16, [one(r, LIME), one(r, QUOIN), one(r, LIME)]); g.lathe([[R - 0.02, top + 0.7], [R - 0.02, top]], 16, one(r, LIME)); g.lathe([[R + 0.38, top + 0.7], [R - 0.02, top + 0.7]], 16, one(r, QUOIN)); for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI; g.push().rotY(a).move(R + 0.18, top + 1.15, 0); g.box(0, 0, 0, 0.42, 0.95, 0.72, stoneOf(r, L, 4)); g.box(0, 0.52, 0, 0.56, 0.12, 0.86, one(r, QUOIN)); g.pop(); } } g.pop(); }
  if (!done) { scaffold(k, s, r, [0, 2], true); return; } floorsOf(k, s, r, true); rubble(k, s, r); const over = 0.38;
  for (let side = 0; side < 4; side++) onWall(k.sides[side], s, side, (len) => battlement(k.sides[side], r, L, -len / 2 - (side ? over : -3.7), len / 2 + (side ? over : -3.7), top, over));
  onWall(g, s, 0, () => { g.box(0, 5.1, -0.12, 3.5, 0.2, 0.3, one(r, QUOIN), 'Z'); g.push().move(0, 6.45, -0.16); const w = 0.98, F = hex(c.field), rim = hex(c.charge); for (const [m, z, col] of [[1.14, 0.03, rim], [1, -0.03, F]] as [number, number, RGB][]) g.poly(([[w, 0.95], [w, -0.15], [w * 0.62, -0.85], [0, -1.25], [-w * 0.62, -0.85], [-w, -0.15], [-w, 0.95]] as const).map(([x, y]): P3 => [x * m, y * m, z]), col); charge(g, c, 1.36, -0.07, false); g.pop(); g.box(0, 7.8, -0.1, 2.6, 0.18, 0.4, one(r, QUOIN)); });
  if (s.wear < 0.6) onWall(k.sides[2], s, 2, () => { hanging(k.sides[2], c, 0, 8.2, 1.3, 2.4, -0.12); });
  if (s.wear < 0.6) for (const q of [-1, 1]) flag(k, c, q * (W - 0.5), top, D - 0.5, 4.2, 2.2);
  // The windlass that lifts the gate.
  const w = k.decks[0]?.geo ?? k.body; w.ex = 0; for (const q of [-1, 1]) w.box(q * 0.85, WALK + 0.55, -D + t + 0.55, 0.16, 1.1, 0.5, one(r, OAK)); w.rod([-1.05, WALK + 0.9, -D + t + 0.55], [1.05, WALK + 0.9, -D + t + 0.55], 0.17, 0.17, 9, one(r, OAK)); for (let i = 0; i < 4; i++) w.push().move(1.02, WALK + 0.9, -D + t + 0.55).rotX((i * Math.PI) / 4).box(0, 0, 0, 0.06, 1.1, 0.07, one(r, OAK)).pop();
  // The iron grating, drawn up into the room above when the way is free.
  const p = new Geo(); p.ex = 0.4; for (let x = -1.55; x <= 1.56; x += 0.388) { p.box(x, 2.1, 0, 0.09, 4.1, 0.09, IRON); p.cylinder(x, 0.05, 0, 0, 0.06, -0.2, 4, IRON); } for (let y = 0.45; y < 4.2; y += 0.52) p.box(0, y, 0, 3.2, 0.08, 0.11, shade(IRON, 1.15)); k.moving = { geo: p, at: [0, 0.18, -D + 0.42], slide: 3.3, tilt: 0 };
}
function keep(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const L = lookOf(s), W = s.w / 2, D = s.d / 2, t = THICK.keep!, X = W - t, Z = D - t, at = reached(s), c = crestOf(s), d = dais(s), mid = screen(s), f = floors(s)[0], all = openings(s); shell(k, s, r, 'plaster', { foot: 0.45 });
  for (const side of [0, 2]) onWall(k.sides[side], s, side, (len, dir) => { const g = k.sides[side], sky = skyline(s, len, side), own = all.filter((o) => o.side === side); for (let x = -len / 2 + 0.45; x <= len / 2 - 0.4; x += (len - 0.9) / 6) if (sky(x) > s.h * 0.8 && !own.some((o) => Math.abs(o.x * dir - x) < o.w / 2 + 0.75)) buttress(g, r, L, x, s.h - 0.9, 0.85, 0.85); if (at.done) { g.box(0, s.h - 0.16, -0.12, len + 0.3, 0.24, 0.34, one(r, QUOIN), 'Z'); for (let x = -len / 2 + 0.3; x < len / 2; x += 0.62) g.box(x, s.h - 0.42, -0.1, 0.24, 0.26, 0.24, one(r, QUOIN), 'YZ'); } });
  const b = k.body; flags(b, r, L, -X, X, -Z, Z); b.ex = 0;
  // The raised end, with two broad steps.
  b.box((d.x0 + d.x1) / 2, d.y / 2, 0, d.x1 - d.x0, d.y, d.z1 - d.z0, one(r, FLAG)); b.box(d.x1 + 0.2, d.y / 4, 0, 0.4, d.y / 2, d.z1 - d.z0 - 1.2, one(r, QUOIN)); const F = hex(c.field), E = hex(c.charge), runner = (x0: number, x1: number, z0: number, z1: number, y: number): void => { b.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.012, z1 - z0, F, 'y'); for (const z of [z0 + 0.12, z1 - 0.12]) b.box((x0 + x1) / 2, y + 0.004, z, x1 - x0, 0.012, 0.08, E, 'y'); }; runner(d.x1 + 0.4, mid - 0.4, -0.75, 0.75, 0.034); runner(d.x0 + 0.15, d.x1, -0.75, 0.75, d.y + 0.012);
  if (!at.done) { scaffold(k, s, r, [0, 2, 3], true); if (at.roof) for (let x = -W + 0.4; x <= W; x += 1.5) for (const q of [-1, 1]) k.roof.beam([x, s.h, q * D], [x, s.h + D * 1.02, 0], 0.16, 0.2, one(r, OAK)); return; }
  floorsOf(k, s, r, true); rubble(k, s, r); const deck = k.decks[0]?.geo ?? b; deck.ex = 0; rail(deck, r, [mid - 1.66, f, -Z + 0.1], [mid - 1.66, f, Z - 0.1]); rail(deck, r, [X - 1.2, f, -Z + 1.3], [X - 1.2, f, -Z + 6.5]);
  // Panelling closes off the private end below the gallery, carved over the door.
  const door = -Z + 2.6; for (const [z0, z1] of [[-Z, door - 0.7], [door + 0.7, Z]]) { const n = Math.max(1, Math.round((z1 - z0) / 0.62)); b.box(mid + 0.15, f / 2 - 0.1, (z0 + z1) / 2, 0.14, f - 0.25, z1 - z0, shade(OAK[2], 0.8)); for (let i = 0; i < n; i++) { const z = z0 + ((i + 0.5) * (z1 - z0)) / n, w = (z1 - z0) / n - 0.12; for (const q of [-1, 1]) for (const [y, h] of [[0.85, 1.2], [2.25, 1.2], [3.45, 0.8]]) b.box(mid + 0.15 + q * 0.09, y, z, 0.05, h, w, one(r, OAK)); } } b.box(mid + 0.15, 2.35, door, 0.3, 0.3, 1.8, one(r, OAK)); b.box(mid + 0.15, 3.35, door, 0.14, 1.7, 1.4, one(r, OAK)); for (let z = -Z + 0.8; z < Z; z += (2 * Z - 1.6) / 3) { b.cylinder(mid - 1.55, 0, z, 0.2, 0.15, f - 0.3, 8, one(r, OAK)); b.box(mid - 1.55, 0.12, z, 0.5, 0.24, 0.5, one(r, QUOIN)); }
  // The hood over the great fire.
  const hood = k.sides[2]; onWall(hood, s, 2, (_l, dir) => { const x = ((d.x1 + mid) / 2) * dir; hood.ex = 0; for (const q of [-1, 1]) { hood.box(x + q * 1.35, 1.05, t + 0.42, 0.36, 2.1, 0.85, one(r, QUOIN)); hood.box(x + q * 1.35, 2.0, t + 0.5, 0.46, 0.2, 1.0, one(r, QUOIN)); } hood.box(x, 2.3, t + 0.5, 3.3, 0.42, 1.05, one(r, QUOIN)); const p = (u: number, y: number, z: number): P3 => [x + u, y, t + z]; hood.poly([p(-1.6, 2.5, 1.0), p(1.6, 2.5, 1.0), p(0.75, 5.8, 0.25), p(-0.75, 5.8, 0.25)], PLASTER); hood.poly([p(1.6, 2.5, 1), p(1.6, 2.5, 0), p(0.75, 5.8, 0), p(0.75, 5.8, 0.25)], shade(PLASTER, 0.9)); hood.poly([p(-1.6, 2.5, 0), p(-1.6, 2.5, 1), p(-0.75, 5.8, 0.25), p(-0.75, 5.8, 0)], shade(PLASTER, 0.9)); hood.push().move(x, 3.55, t + 0.9).rotX(0.22).rotY(Math.PI); charge(hood, c, 1, 0, false); hood.pop(); hood.box(x, 1, t + 0.02, 2.4, 2, 0.05, SOOT); hood.ex = 1; });
  // Cloth on the walls.
  onWall(k.sides[3], s, 3, () => { const g = k.sides[3]; g.push().rotY(Math.PI); g.ex = 0; for (const x of [-1.35, 0, 1.35]) hanging(g, x ? { ...c, field: c.charge, charge: c.field } : c, x, x ? 5.4 : 6.6, 1.15, x ? 2.8 : 4, -t - 0.1); g.ex = 1; g.pop(); });
  for (const side of [0, 2]) onWall(k.sides[side], s, side, (len, dir) => { const g = k.sides[side], own = all.filter((o) => o.side === side).map((o) => o.x * dir); g.push().rotY(Math.PI); g.ex = 0; for (let x = -len / 2 + 1.6; x < len / 2 - 6.2; x += 1.1) { const u = dir > 0 ? x : -x; if (own.every((o) => Math.abs(o - u) > 1.35) && Math.abs(u - ((d.x1 + mid) / 2) * dir) > (side === 2 ? 2.4 : 0)) { hanging(g, c, -u, 5.2, 0.8, 2.3, -t - 0.08); x += 1.2; } } g.ex = 1; g.pop(); });
  const roof = k.roof, burnt = roofless(s), pitch = 0.86 * M.steep; if (burnt) { for (let x = -W + 0.6; x < W; x += 1.9) for (const q of [-1, 1]) if (r() < 0.7) roof.beam([x, s.h, q * D], [x + (r() - 0.5), s.h + D * (0.4 + 0.6 * r()), q * D * 0.45], 0.16, 0.2, rafter(s)); return; }
  k.rise = gable(roof, r, s.w, s.d, s.h, pitch, roofOf(s), { ...pal, stone: LIME, timbered: false }, s, undefined, false); const ridge = s.h + Math.tan(pitch) * D;
  // Open trusses inside, a round window in each gable, a lantern on the ridge.
  roof.ex = 0; for (let x = -W + 1.6; x < W - 1; x += 2.9) { roof.box(x, s.h + 0.05, 0, 0.26, 0.32, s.d - 1.2, one(r, OAK)); roof.box(x, s.h + 1.5, 0, 0.22, 2.7, 0.22, one(r, OAK)); for (const q of [-1, 1]) { roof.beam([x, s.h - 1.5, q * (Z - 0.02)], [x, s.h + 0.0, q * (Z - 1.7)], 0.2, 0.22, one(r, OAK)); roof.beam([x, s.h + 0.1, q * (Z - 0.4)], [x, ridge - 0.7, q * 0.2], 0.2, 0.24, one(r, OAK)); } } for (const x of [(d.x1 + d.x0) / 2 + 1.6, (d.x1 + mid) / 2 + 1.2]) { const y = s.h - 3.6; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b2 = ((i + 1) / 12) * 6.283; roof.beam([x + Math.cos(a) * 1.05, y, Math.sin(a) * 1.05], [x + Math.cos(b2) * 1.05, y, Math.sin(b2) * 1.05], 0.09, 0.13, IRON); if (i % 2 === 0) { roof.cylinder(x + Math.cos(a) * 1.05, y + 0.06, Math.sin(a) * 1.05, 0.045, 0.04, 0.24, 6, hex('#efe3c4')); } } for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283; roof.rod([x + Math.cos(a) * 1.05, y, Math.sin(a) * 1.05], [x, y + 1.5, 0], 0.018, 0.018, 4, IRON); } roof.rod([x, y + 1.5, 0], [x, s.h + 0.1, 0], 0.025, 0.025, 4, IRON); } roof.ex = 1;
  for (const q of [-1, 1]) { const x = q * (W + 0.03), y = s.h + 2.1; roof.push().move(x, y, 0).rotY(q > 0 ? -Math.PI / 2 : Math.PI / 2); const ring = (R: number, z: number, col: RGB, n = 16): void => { roof.poly(Array.from({ length: n }, (_, i): P3 => [Math.cos((i / n) * 6.283) * R, -Math.sin((i / n) * 6.283) * R, z]), col); }; ring(1.15, -0.05, one(r, QUOIN)); ring(0.92, -0.07, hex('#2d3b44')); for (let i = 0; i < 6; i++) roof.push().rotZ((i * Math.PI) / 6).box(0, 0, -0.09, 0.07, 1.84, 0.05, one(r, QUOIN)).pop(); roof.pop(); }
  roof.box(0, ridge + 0.35, 0, 1.3, 1.1, 1.3, one(r, OAK)); for (const i of [-1, 1]) for (const j of [-1, 1]) roof.box(i * 0.55, ridge + 1.4, j * 0.55, 0.14, 1.1, 0.14, one(r, OAK)); pyramid(roof, r, 1.1, 1.1, ridge + 1.95, 2.2, roofOf(s), pal, s.wear);
  for (const i of [-1, 1]) for (const j of [-1, 1]) turret(k, r, L, i * (W + 0.05), j * (D + 0.05), s.h - 2.1, 3.3, 0.74);
  const hx = (d.x1 + mid) / 2; for (let y = s.h - 1.4; y < ridge + 1.6; y += 0.42) b.box(hx, y + 0.21, D - 0.55, 1.3 - (Math.round(y / 0.42) % 2) * 0.03, 0.405, 0.95, stoneOf(r, L, 6)); b.ex = 1; b.box(hx, ridge + 1.75, D - 0.55, 1.5, 0.2, 1.15, one(r, QUOIN)); for (const q of [-0.35, 0.35]) b.cylinder(hx + q, ridge + 1.8, D - 0.55, 0.19, 0.15, 0.6, 8, hex('#a8583a')); k.chimney = [hx, ridge + 2.5, D - 0.55]; k.eave = s.h;
}
function chapel(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const L = lookOf(s), W = s.w / 2, D = s.d / 2, t = THICK.chapel!, at = reached(s), c = crestOf(s), b = k.body, all = openings(s); shell(k, s, r, 'plaster', { foot: 0.32 });
  for (const side of [1, 3]) onWall(k.sides[side], s, side, (len, dir) => { const g = k.sides[side], sky = skyline(s, len, side), own = all.filter((o) => o.side === side); for (let i = 0; i <= 4; i++) { const x = -len / 2 + 0.4 + ((len - 0.8) * i) / 4; if (sky(x) > s.h * 0.8 && !own.some((o) => Math.abs(o.x * dir - x) < o.w / 2 + 0.5)) buttress(g, r, L, x, s.h - 0.7, 0.75, 0.62); } });
  flags(b, r, L, -W + t, W - t, -D + t, D - t); b.ex = 0; b.box(0, 0.06, D - t - 1.4, s.w - t * 2, 0.1, 2.8, one(r, QUOIN), 'y'); b.box(0, 0.034, -0.8, 1.15, 0.012, s.d - 4, hex(c.field), 'y'); for (const q of [-1, 1]) b.box(q * 0.48, 0.039, -0.8, 0.06, 0.012, s.d - 4, hex(c.charge), 'y');
  if (!at.done) { scaffold(k, s, r, [1, 3], false); if (at.roof) for (let z = -D + 0.4; z <= D; z += 1.4) for (const q of [-1, 1]) k.roof.beam([q * W, s.h, z], [0, s.h + W * 1.45, z], 0.14, 0.18, one(r, OAK)); return; }
  rubble(k, s, r); const g = k.roof, pitch = 0.98 * M.steep, rise = Math.tan(pitch) * W, ridge = s.h + rise; if (roofless(s)) { for (let z = -D + 0.5; z < D; z += 1.7) for (const q of [-1, 1]) if (r() < 0.7) g.beam([q * W, s.h, z], [q * W * 0.4, s.h + rise * (0.3 + 0.4 * r()), z], 0.14, 0.18, rafter(s)); return; }
  g.push().rotY(Math.PI / 2); k.rise = gable(g, r, s.d, s.w, s.h, pitch, roofOf(s), { ...pal, stone: LIME, timbered: false }, { ...s, w: s.d, d: s.w }, undefined, false); g.pop(); g.ex = 0; for (let z = -D + 1.6; z < D - 0.6; z += 2.2) for (const q of [-1, 1]) { g.beam([q * (W - t), s.h - 2, z], [q * (W - t - 0.9), s.h + 0.7, z], 0.18, 0.2, one(r, OAK)); g.beam([q * (W - t - 0.9), s.h + 0.7, z], [0, ridge - 1.1, z], 0.18, 0.2, one(r, OAK)); } g.ex = 1;
  // A slim bell-cote rides on the front gable.
  for (const q of [-1, 1]) g.box(q * 0.62, ridge + 0.3, -D + 0.3, 0.3, 2.4, 0.62, one(r, QUOIN)); g.box(0, ridge + 1.6, -D + 0.3, 1.7, 0.24, 0.78, one(r, QUOIN)); g.poly([[0.95, ridge + 1.7, -D - 0.1], [-0.95, ridge + 1.7, -D - 0.1], [0, ridge + 3, -D - 0.1]], one(r, LIME)); g.poly([[-0.95, ridge + 1.7, -D + 0.7], [0.95, ridge + 1.7, -D + 0.7], [0, ridge + 3, -D + 0.7]], one(r, LIME)); for (const q of [-1, 1]) { const p: P3[] = [[q * 1.02, ridge + 1.66, -D - 0.16], [q * 1.02, ridge + 1.66, -D + 0.76], [0, ridge + 3.1, -D + 0.76], [0, ridge + 3.1, -D - 0.16]]; g.poly(q > 0 ? p.reverse() : p, hex('#4b5564')); } g.push().move(0, 0, -D + 0.3).lathe([[0.34, 0], [0.26, 0.12], [0.2, 0.42], [0.05, 0.52]].map(([a, y]) => [a, ridge + 0.9 + y] as const), 10, hex('#ab8740')).pop();
  g.push().move(0, ridge + 3.05, -D + 0.3); g.box(0, 0.55, 0, 0.09, 1.1, 0.09, hex('#c9a24a')); for (let i = 0; i < 8; i++) g.push().move(0, 1.05, 0).rotZ((i * Math.PI) / 4).box(0, 0.24, 0, 0.05, 0.3, 0.05, hex('#c9a24a')).pop(); g.pop(); onWall(k.sides[0], s, 0, () => { const w = k.sides[0], y = 4.5; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, e = ((i + 1) / 16) * 6.283, p = (q: number, R: number, z: number): P3 => [Math.cos(q) * R, y - Math.sin(q) * R, z]; w.poly([p(a, 1.05, -0.09), p(e, 1.05, -0.09), p(e, 0.78, -0.09), p(a, 0.78, -0.09)], one(r, i % 2 ? QUOIN : BAND)); } for (let i = 0; i < 6; i++) w.push().move(0, y, 0).rotZ((i * Math.PI) / 6).box(0, 0, -0.07, 0.06, 1.6, 0.05, one(r, QUOIN)).pop(); w.poly(Array.from({ length: 16 }, (_, i): P3 => [Math.cos((i / 16) * 6.283) * 0.8, y - Math.sin((i / 16) * 6.283) * 0.8, -0.045]), hex('#33475c')); }); k.eave = s.h;
}
function cells(k: Kit, s: StructureView, r: Rand): void {
  const L = lookOf(s), at = reached(s); shell(k, s, r, 'stone', { foot: 0.2 }); flags(k.body, r, L, -s.w / 2 + 0.4, s.w / 2 - 0.4, -s.d / 2 + 0.4, s.d / 2 - 0.4); if (!at.done) { scaffold(k, s, r, [0], false); return; } rubble(k, s, r);
  const g = k.roof; g.box(0, s.h + 0.1, 0, s.w + 0.36, 0.24, s.d + 0.36, one(r, QUOIN)); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.box(-s.w / 2 + (s.w * (i + 0.5)) / 4, s.h + 0.27, -s.d / 2 + (s.d * (j + 0.5)) / 4, s.w / 4 - 0.02, 0.12, s.d / 4 - 0.02, stoneOf(r, L, 1)); for (const side of [1, 3]) onWall(k.sides[side], s, side, () => { const w = k.sides[side]; w.box(0, 1.95, -0.02, 0.62, 0.42, 0.05, DARK); for (let x = -0.22; x < 0.3; x += 0.15) w.box(x, 1.95, -0.07, 0.04, 0.44, 0.04, IRON); }); k.rise = 0.35;
}
function bridge(k: Kit, s: StructureView, r: Rand): void {
  const W = s.w / 2, D = s.d / 2, b = s.built ?? 1, L = lookOf(s), g = k.body, draw = s.way !== undefined, broken = (s.breach ?? 0) > 0.4; for (const q of [-1, 1]) for (let y = -2.6; y < -0.05; y += 0.44) for (let x = -W - 0.35; x < W + 0.3; x += 0.85) g.box(x + 0.42, y + 0.22, q * (D - 0.35), 0.83, 0.42, 0.9, stoneOf(r, L, y + 2));
  const deck = draw && b >= 1 ? new Geo() : g, off = draw && b >= 1 ? -D : 0; const n = Math.round(s.d / 0.3), have = b >= 1 ? n : Math.floor(n * b); for (let i = 0; i < have; i++) { if (broken && Math.abs(i / n - 0.5) < 0.28 && r() < 0.8) continue; deck.box((r() - 0.5) * 0.06, -0.05, -D + (s.d * (i + 0.5)) / n + off, s.w - 0.05, 0.1, s.d / n - 0.015, one(r, OAK)); } for (const q of [-1, 0, 1]) deck.box(q * (W - 0.25), -0.2, off, 0.2, 0.22, s.d * (b >= 1 ? 1 : b), shade(one(r, OAK), 0.85)); deck.ex = 1;
  if (draw && b >= 1) { for (const q of [-1, 1]) { deck.box(q * (W - 0.07), 0.06, off, 0.14, 0.14, s.d, one(r, OAK)); for (const z of [-D + 0.5, 0.2]) deck.box(q * (W - 0.12), 0.02, z + off, 0.28, 0.05, 0.12, IRON); } k.moving = { geo: deck, at: [0, 0.02, D], slide: 0, tilt: 1.32 }; return; }
  for (const q of [-1, 1]) { const m = Math.max(2, Math.round(s.d / 2.2)); for (let i = 0; i <= m; i++) { const z = -D + 0.15 + ((s.d - 0.3) * i) / m; g.box(q * (W - 0.08), 0.5, z, 0.14, 1.1, 0.14, one(r, OAK)); if (i && i < m && b > 0.15) { g.rod([q * (W - 0.2), -3.2, z], [q * (W - 0.2), -0.1, z], 0.14, 0.12, 7, one(r, OAK)); if (q > 0) g.beam([-W + 0.2, -1.9, z], [W - 0.2, -0.4, z], 0.1, 0.14, one(r, OAK)); } } if (b >= 1 && !broken) for (const y of [0.55, 1]) g.beam([q * (W - 0.08), y, -D + 0.1], [q * (W - 0.08), y, D - 0.1], 0.09, 0.1, one(r, OAK)); }
}
/** Stakes and stretched cords show where something large will stand. */
function stakes(k: Kit, s: StructureView, r: Rand): void {
  const g = k.body, W = s.w / 2, D = s.d / 2, c = crestOf(s), n = Math.max(1, Math.round(s.w / 7)), m = Math.max(1, Math.round(s.d / 7)), cord = hex('#e9dfc4'); const line = (a: P3, b: P3): void => { g.rod(a, b, 0.016, 0.016, 4, cord); }; g.ex = 1;
  for (let i = 0; i <= n; i++) for (const z of [-D, D]) g.rod([-W + (s.w * i) / n, -1.2, z], [-W + (s.w * i) / n, 0.95, z], 0.05, 0.04, 6, one(r, OAK)); for (let i = 1; i < m; i++) for (const x of [-W, W]) g.rod([x, -1.2, -D + (s.d * i) / m], [x, 0.95, -D + (s.d * i) / m], 0.05, 0.04, 6, one(r, OAK));
  for (const o of [0, 2.4]) { for (const z of [-D + o, D - o]) line([-W, 0.8, z], [W, 0.8, z]); for (const x of [-W + o, W - o]) line([x, 0.8, -D], [x, 0.8, D]); } for (const i of [-1, 1]) for (const j of [-1, 1]) { g.rod([i * W, -1, j * D], [i * W, 3, j * D], 0.07, 0.05, 7, one(r, OAK)); g.leaf([[i * W, 2.9, j * D], [i * W, 2.35, j * D], [i * W + 0.9, 2.62, j * D + 0.1]], hex(c.field)); }
}

export function castleKit(k: Kit, s: StructureView, r: Rand, pal: Palette): boolean {
  dress(s.people); switch (s.kind) {
    case 'rampart': rampart(k, s, r); break; case 'tower': tower(k, s, r, pal); break; case 'gatehouse': gatehouse(k, s, r); break; case 'keep': keep(k, s, r, pal); break;
    case 'chapel': chapel(k, s, r, pal); break; case 'cells': cells(k, s, r); break; case 'bridge': bridge(k, s, r); break; case 'road': stakes(k, s, r); break; default: return false;
  } for (const g of [k.body, k.roof, ...k.sides]) g.ex = 1; return true;
}
/** Light and glass of the openings: slits in towers, tall coloured windows in the hall and the chapel. */
export function castlePanes(g: Geo, s: StructureView, lit: boolean, gone: number): void {
  if ((s.built ?? 1) < 1) return; const bare = roofless(s);
  if (s.kind === 'keep' && lit && s.windows.some((w) => w.lit)) { const X = screen(s), d = dais(s); for (const x of [(d.x1 + d.x0) / 2 + 1.6, (d.x1 + X) / 2 + 1.2]) for (let i = 0; i < 12; i += 2) { const a = (i / 12) * 6.283, px = x + Math.cos(a) * 1.05, pz = Math.sin(a) * 1.05, y = s.h - 3.3; for (const [u, v] of [[0.05, 0], [0, 0.05]]) g.leaf([[px - u, y, pz - v], [px + u, y, pz + v], [px, y + 0.17, pz]], [[1, 0.72, 0.3], [1, 0.72, 0.3], [1, 0.95, 0.7]]); } }
  const c = crestOf(s), t = THICK[s.kind] ?? 0.4; for (const o of openings(s)) {
    if (o.pane === undefined || s.windows[o.pane].lit !== lit || gone & (1 << o.side)) continue; onWall(g, s, o.side, (_l, dir) => {
      const q: Gap = { a: o.x * dir - o.w / 2, b: o.x * dir + o.w / 2, y0: o.y0, y1: o.y1, arch: o.arch, door: false }, p = arc(q), holy = s.kind === 'chapel' || (s.kind === 'keep' && o.w > 1.1), tone = (i: number): RGB => { const base: RGB = lit ? [1, 0.78, 0.44] : [0.24, 0.32, 0.36]; if (!holy) return base; const h = [hex(c.field), hex('#d9a441'), hex('#3f6f9a'), hex(c.charge), hex('#4f8a5a')][i % 5]; /* Light behind coloured glass takes the colour of the glass, not the other way round. */ return lit ? shade(mix(base, h, 0.8), 0.72) : mix(base, h, 0.42); };
      const z = t * 0.45, rows = Math.max(1, Math.round((p[0][1] - q.y0) / 0.6)), cols = holy ? Math.max(2, Math.round(o.w / 0.42)) : 1; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const y0 = q.y0 + ((p[0][1] - q.y0) * i) / rows, y1 = q.y0 + ((p[0][1] - q.y0) * (i + 1)) / rows, a = q.a + (o.w * j) / cols, b = q.a + (o.w * (j + 1)) / cols; if (bare && seedOf(s.id + o.x + ':' + i + ':' + j) % 100 < 86) continue; g.leaf([[b, y0, z], [a, y0, z], [a, y1, z], [b, y1, z]], tone(i * 3 + j * 2)); }
      if (bare) return; const m: P3 = [(q.a + q.b) / 2, p[0][1], z]; for (let i = 0; i + 1 < p.length; i++) g.leaf([m, [p[i][0], p[i][1], z], [p[i + 1][0], p[i + 1][1], z]], tone(i));
    });
  }
}
export { STOREY };
