import type { StructureView } from '../../../shared/scene.ts';
import { castleKit, castlePanes } from './castle.ts';
import { GREAT } from '../../../shared/works.ts';
import { Geo, clamp, hex, mix, rng, seedOf, shade, type P3, type RGB } from './geo.ts';
import { HOLY, hallow, stained } from './church.ts';
import { houseKit, housePanes, litWindows, type Cut } from './house.ts';

/** Parts of one building in its own frame: floor centre at the origin, front towards -z. */
export interface Kit {
  body: Geo;
  /** Walls by side, without their footing, so that the ones in the way can be taken out. */
  sides: Geo[];
  /** Where each of these walls runs, for buildings that have more than four. */
  cuts?: Cut[];
  roof: Geo;
  /** Turns in the wind about an axis pointing out of the front of a mill. */
  sails: { geo: Geo; at: P3; yaw: number } | null;
  cloth: Geo;
  chimney: P3 | null;
  /** Every chimney of a building with several hearths. */
  flues?: P3[];
  bell: P3 | null;
  /** Upper floors with their stairs, lowest first. Whoever looks at somebody below looks past them. */
  decks: { y: number; geo: Geo }[];
  /** Flags that stream from a pole. */
  flags: { at: P3; geo: Geo }[];
  /** A grating that slides up or a bridge that tilts about its end, by how far the way is shut. */
  moving: { geo: Geo; at: P3; slide: number; tilt: number } | null;
  /** Height of the walls and rise of the roof, for rain and for hiding roofs. */
  eave: number;
  rise: number;
}

const WOOD = [hex('#7a5232'), hex('#6d482c'), hex('#865c39'), hex('#744d30')];
const PALE = [hex('#a98a62'), hex('#9c7d57'), hex('#b4966d'), hex('#a28460')];
const GREY = [hex('#7f786c'), hex('#8c8475'), hex('#746d62'), hex('#968d7c')];
const CHALK = hex('#efe4cf');
const STONE = [hex('#8d8f90'), hex('#7f8284'), hex('#9b9c99'), hex('#86888c')];
const SANDSTONE = [hex('#cbb894'), hex('#bda982'), hex('#d6c5a3'), hex('#c3b08c')];
const OLD = [hex('#8d8b7e'), hex('#7d7c71'), hex('#9c998b'), hex('#6f6f66')];
const MOSS = hex('#6f8a3d');
const LICHEN = hex('#b9b46a');
export type TileKind = 'slate' | 'clay' | 'copper' | 'thatch' | 'shingle' | 'turf';
const TILES: Record<TileKind, RGB[]> = {
  shingle: [hex('#7d6146'), hex('#6f563e'), hex('#8a6c4f'), hex('#77604a'), hex('#8f7860')],
  turf: [hex('#68823a'), hex('#5d7633'), hex('#748f45'), hex('#6f8440'), hex('#7f9550')],
  slate: [hex('#434b5b'), hex('#4d5667'), hex('#3a4150'), hex('#525b69'), hex('#474c57')],
  clay: [hex('#b4573a'), hex('#a54c32'), hex('#c26a46'), hex('#ab5338'), hex('#ba6240')],
  copper: [hex('#4ea189'), hex('#5cb29a'), hex('#418f79'), hex('#6bb89f'), hex('#4a9a86')],
  thatch: [hex('#c2a263'), hex('#b39357'), hex('#cfb075'), hex('#a98a52')],
};
const IRON = hex('#4a4d50');
const T = 0.22;

type Rand = () => number;
export const one = (r: Rand, list: readonly RGB[]): RGB => shade(list[Math.floor(r() * list.length) % list.length], 0.94 + r() * 0.12);

export interface Palette { wood: RGB[]; stone: RGB[]; wall: RGB; timbered: boolean }
function palette(s: StructureView): Palette {
  if (s.style === 'terrace') return { wood: PALE, stone: SANDSTONE, wall: hex('#ece0c4'), timbered: false };
  if (s.style === 'ruin') return { wood: GREY, stone: OLD, wall: hex('#b9b09a'), timbered: false };
  return { wood: WOOD, stone: STONE, wall: CHALK, timbered: true };
}

/** Moves into one wall: x runs along it, -z looks outside, z = 0 is the outer face. */
function onWall(g: Geo, s: StructureView, side: number, fn: (len: number, dir: 1 | -1) => void): void {
  g.push();
  const ew = side === 1 || side === 3;
  if (side === 0) g.move(0, 0, -s.d / 2);
  else if (side === 1) g.move(s.w / 2, 0, 0).rotY(-Math.PI / 2);
  else if (side === 2) g.move(0, 0, s.d / 2).rotY(Math.PI);
  else g.move(-s.w / 2, 0, 0).rotY(Math.PI / 2);
  fn(ew ? s.d : s.w, side < 2 ? 1 : -1);
  g.pop();
}

function stones(g: Geo, r: Rand, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, list: readonly RGB[], size = 0.42, moss = 0): void {
  const rows = Math.max(1, Math.round((y1 - y0) / (size * 0.62)));
  const rh = (y1 - y0) / rows;
  for (let j = 0; j < rows; j++) {
    let x = x0;
    let shift = j % 2 ? size * 0.5 : 0;
    while (x < x1 - 0.01) {
      let w = Math.min(x1 - x, size * (0.75 + r() * 0.6) - shift * 0.6);
      if (x1 - x - w < size * 0.3) w = x1 - x;
      shift = 0;
      const out = r() * 0.035;
      let c = one(r, list);
      if (moss > 0 && r() < moss) c = mix(c, r() < 0.75 ? MOSS : LICHEN, 0.6);
      g.box(x + w / 2, y0 + rh * (j + 0.5), (z0 + z1) / 2 - out / 2, w - 0.012, rh - 0.012, z1 - z0 + out, c);
      x += w;
    }
  }
}

interface Hole { a: number; b: number; y0: number; y1: number; door: boolean }
const DOOR_H = 2.08;
const SILL = 1.0;
const HEAD = 1.82;
const PANE = 0.78;

function holesOf(s: StructureView, side: number, len: number, dir: 1 | -1): Hole[] {
  const lim = len / 2 - 0.2;
  const out: Hole[] = [];
  for (const d of s.doors) if (d.side === side) {
    const c = d.offset * dir;
    out.push({ a: clamp(c - d.width / 2, -lim, lim), b: clamp(c + d.width / 2, -lim, lim), y0: 0, y1: Math.min(s.h - 0.12, DOOR_H), door: true });
  }
  for (const w of s.windows) if (w.side === side) {
    const c = w.offset * dir;
    const h: Hole = { a: clamp(c - PANE / 2, -lim, lim), b: clamp(c + PANE / 2, -lim, lim), y0: Math.min(SILL, s.h * 0.45), y1: Math.min(HEAD, s.h - 0.2), door: false };
    if (!out.some((o) => o.a < h.b + 0.1 && o.b > h.a - 0.1)) out.push(h);
  }
  return out.filter((h) => h.b - h.a > 0.2).sort((p, q) => p.a - q.a);
}

/** How far a building has come: how high its walls stand and how far up its tiles reach. */
const raised = (s: StructureView): { walls: number; roof: number; done: boolean } => { const b = s.built ?? 1; return { walls: s.h * clamp((b - 0.30) / 0.42, 0, 1), roof: clamp((b - 0.70) / 0.28, 0, 1), done: b >= 1 }; };

function wall(k: Kit, s: StructureView, side: number, r: Rand, pal: Palette): void {
  const to = raised(s).walls, daub = s.kind === 'hut' && s.wall === 'plaster';
  onWall(k.body, s, side, (len, dir) => {
    // The footing stays when a wall is taken out of the view.
    const g = k.body, L = len / 2;
    let x = -L;
    for (const h of [...holesOf(s, side, len, dir).filter((q) => q.door), null]) { const b = h ? h.a : L; if (b - x > 0.02) stones(g, r, x, b, -0.02, 0.46, s.wall === 'stone' ? 0 : -0.07, T, pal.stone, 0.44, s.style === 'ruin' ? 0.3 : s.wear * 0.2); if (h) x = h.b; }
  });
  onWall(k.sides[side], s, side, (len, dir) => {
    const g = k.sides[side];
    const H = s.h, L = len / 2;
    const holes = holesOf(s, side, len, dir);
    const spans: [number, number][] = [];
    let x = -L;
    for (const h of holes) { spans.push([x, h.a]); x = h.b; }
    spans.push([x, L]);
    const plinth = 0.46;
    const fill = (a: number, b: number, y0: number, top: number): void => {
      const y1 = Math.min(top, to);
      if (daub && b - a > 0.05 && y1 - y0 > 0.05) { wattle(g, r, a, b, y0, y1, s.wear); return; }
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      if (s.wall === 'stone') { stones(g, r, a, b, y0, y1, 0, T, pal.stone, 0.46, s.style === 'ruin' ? 0.25 + s.wear * 0.3 : s.wear * 0.2); return; }
      if (s.wall === 'timber') {
        // Upright boards with a visible gap of shadow.
        const n = Math.max(1, Math.round((b - a) / 0.24)), w = (b - a) / n;
        g.box((a + b) / 2, (y0 + y1) / 2, T / 2, b - a, y1 - y0, 0.04, hex('#2a1d14'));
        for (let i = 0; i < n; i++) g.box(a + w * (i + 0.5), (y0 + y1) / 2, T / 2 + (r() - 0.5) * 0.02, w - 0.014, y1 - y0, 0.09, one(r, pal.wood));
        return;
      }
      // Plaster in large hand-spread patches of slightly different chalk.
      const n = Math.max(1, Math.round((b - a) / 1.1)), w = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const c = shade(mix(pal.wall, hex('#cdb693'), r() * 0.16 + s.wear * 0.35), 0.97 + r() * 0.05);
        g.box(a + w * (i + 0.5), (y0 + y1) / 2, T / 2, w, y1 - y0, T, c, i > 0 && i < n - 1 ? 'xX' : i > 0 ? 'x' : i < n - 1 ? 'X' : '');
      }
      if (r() < 0.3 + s.wear && y1 - y0 > 1) {
        // A worn corner where the stone shows through.
        const w2 = 0.24 + r() * 0.3, px = a + w2 / 2 + r() * Math.max(0, b - a - w2);
        stones(g, r, px - w2 / 2, px + w2 / 2, y0 + 0.02, y0 + 0.2 + r() * 0.25, -0.012, 0.03, pal.stone, 0.2);
      }
    };
    for (const [a, b] of spans) {
      if (b - a < 0.02) continue;
      fill(a, b, plinth, H);
      if (!daub && (s.built ?? 1) >= 0.2 && (s.wall === 'plaster' ? pal.timbered : to < H)) {
        const c = (): RGB => one(r, pal.wood);
        const wide = b - a;
        if (wide > 1.7) {
          const m = (a + b) / 2 + (r() - 0.5) * 0.2;
          g.box(m, (plinth + H) / 2, -0.015, 0.15, H - plinth, 0.08, c());
        }
        if (wide > 0.9) {
          const lean = Math.min(0.75, wide * 0.42);
          if (a < -L + 0.05) g.beam([a + 0.12, plinth + 0.1, -0.018], [a + 0.12 + lean, H - 0.18, -0.018], 0.07, 0.13, c());
          if (b > L - 0.05) g.beam([b - 0.12, plinth + 0.1, -0.018], [b - 0.12 - lean, H - 0.18, -0.018], 0.07, 0.13, c());
        }
      }
    }
    for (const h of holes) {
      const w = h.b - h.a, m = (h.a + h.b) / 2;
      fill(h.a, h.b, h.y1, H);
      if (!h.door) {
        fill(h.a, h.b, plinth, h.y0);
      }
      if (to < h.y1 + 0.1) continue;
      const c = (): RGB => one(r, pal.wood);
      const lintel = s.style === 'pine' && !h.door ? c : s.wall === 'stone' ? (): RGB => one(r, pal.stone) : c;
      g.box(m, h.y1 + 0.07, 0.075, w + 0.34, 0.15, T + 0.13, lintel());
      if (h.door) {
        g.box(h.a - 0.05, h.y1 / 2, 0.085, 0.12, h.y1, T + 0.11, c());
        g.box(h.b + 0.05, h.y1 / 2, 0.085, 0.12, h.y1, T + 0.11, c());
        // Doorstep, two worn slabs.
        g.box(m, -0.07, -0.30, w + 0.5, 0.14, 0.6, one(r, pal.stone));
        g.box(m + 0.05, -0.2, -0.72, w + 0.8, 0.14, 0.56, one(r, pal.stone));
      } else {
        g.box(h.a - 0.035, (h.y0 + h.y1) / 2, 0.05, 0.08, h.y1 - h.y0, T + 0.04, c());
        g.box(h.b + 0.035, (h.y0 + h.y1) / 2, 0.05, 0.08, h.y1 - h.y0, T + 0.04, c());
        g.box(m, h.y0 - 0.03, 0.02, w + 0.26, 0.08, T + 0.16, c());
        g.box(m, (h.y0 + h.y1) / 2, 0.08, 0.035, h.y1 - h.y0, 0.05, c());
        g.box(m, (h.y0 + h.y1) / 2, 0.08, w, 0.035, 0.05, c());
        if (s.style === 'pine' && s.kind !== 'ruin_hall') {
          for (const q of [-1, 1]) {
            g.push().move(m + q * (w / 2 + 0.05), (h.y0 + h.y1) / 2, -0.04).rotY(q * (0.18 + r() * 0.2)).move(q * w * 0.27, 0, 0);
            const cc = c();
            g.box(0, 0, 0, w * 0.52, h.y1 - h.y0 + 0.04, 0.035, cc);
            g.box(0, 0.24, -0.025, w * 0.48, 0.06, 0.02, shade(cc, 0.8));
            g.box(0, -0.24, -0.025, w * 0.48, 0.06, 0.02, shade(cc, 0.8));
            g.pop();
          }
          if (r() < 0.6) planter(g, r, m, h.y0 - 0.13, -0.17, w + 0.05, pal);
        }
        if (s.style === 'terrace') {
          // A woven screen, rolled up over the opening.
          g.rod([h.a - 0.1, h.y1 - 0.02, -0.07], [h.b + 0.1, h.y1 - 0.02, -0.07], 0.06, 0.06, 6, hex('#c9ac70'), hex('#a88a55'));
        }
      }
    }
    if ((s.built ?? 1) < 0.2) return;
    g.box(0, H - 0.07, T / 2 - 0.02, len + 0.04, 0.16, T + 0.06, one(r, pal.wood));
    if (pal.timbered && s.wall === 'plaster') g.box(0, plinth + 0.05, T / 2 - 0.03, len, 0.11, T + 0.03, one(r, pal.wood), holes.some((h) => h.door) ? 'YyZzXx' : '');
  });
}

/** Woven sticks behind patchy clay, the wall of a hut. */
function wattle(g: Geo, r: Rand, a: number, b: number, y0: number, y1: number, wear: number): void {
  const n = Math.max(1, Math.round((b - a) / 0.42)), w = (b - a) / n, rows = Math.max(1, Math.round((y1 - y0) / 0.15)), h = (y1 - y0) / rows, clay = hex('#c9a27a');
  g.box((a + b) / 2, (y0 + y1) / 2, T * 0.62, b - a, y1 - y0, T * 0.5, shade(clay, 0.82));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const bare = r() < 0.34 + wear * 0.4, y = y0 + (j + 0.5) * h, x = a + (i + 0.5) * w;
    if (bare) g.rod([x - w / 2 - 0.02, y, 0.06 + ((i + j) % 2) * 0.05], [x + w / 2 + 0.02, y + (r() - 0.5) * 0.02, 0.11 - ((i + j) % 2) * 0.05], h * 0.36, h * 0.32, 5, shade(hex('#8f6f45'), 0.85 + r() * 0.35));
    else g.box(x, y, 0.09 + r() * 0.02, w + 0.01, h + 0.01, 0.12, shade(clay, 0.93 + r() * 0.13), 'Z');
  }
  for (let i = 0; i <= n; i++) g.rod([a + i * w, y0, 0.05], [a + i * w + (r() - 0.5) * 0.03, y1, 0.05], 0.03, 0.026, 5, shade(hex('#7d5f3d'), 0.9 + r() * 0.2));
}

function planter(g: Geo, r: Rand, x: number, y: number, z: number, w: number, pal: Palette): void {
  g.box(x, y, z, w, 0.15, 0.17, one(r, pal.wood));
  const n = Math.round(w / 0.11);
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (i + 0.5) * (w / n);
    g.blob(px, y + 0.13, z - 0.01, 0.075, 0.075, 0.075, Math.floor(r() * 999), hex('#5c7d35'), hex('#86a84a'));
    if (r() < 0.5) g.box(px + 0.01, y + 0.21, z - 0.03, 0.04, 0.035, 0.04, r() < 0.5 ? hex('#f1e9d2') : hex('#d98a5a'));
  }
}

function corners(g: Geo, s: StructureView, r: Rand, pal: Palette): void {
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = i * (s.w / 2 - 0.07), z = j * (s.d / 2 - 0.07);
    if (s.wall === 'stone' || !pal.timbered) {
      const n = Math.max(2, Math.round(s.h / 0.42));
      for (let k = 0; k < n; k++) g.box(x + i * 0.02, (k + 0.5) * (s.h / n), z + j * 0.02, k % 2 ? 0.36 : 0.26, s.h / n - 0.012, k % 2 ? 0.26 : 0.36, one(r, pal.stone));
    } else {
      g.box(x + i * 0.02, 0.24, z + j * 0.02, 0.34, 0.5, 0.34, one(r, pal.stone));
      g.box(x + i * 0.02, s.h / 2 + 0.2, z + j * 0.02, 0.22, s.h - 0.4, 0.22, one(r, pal.wood));
    }
  }
}

function floor(g: Geo, s: StructureView, r: Rand, pal: Palette, planks: boolean): void {
  g.ex = 0;
  g.push().move(0, 0.012, 0);
  if (planks) {
    const n = Math.max(2, Math.round(s.d / 0.27)), w = (s.d - 0.1) / n;
    for (let i = 0; i < n; i++) {
      const cut = (r() - 0.5) * s.w * 0.5, z = -s.d / 2 + 0.05 + w * (i + 0.5);
      const a = -s.w / 2 + 0.05, b = s.w / 2 - 0.05;
      g.box((a + cut) / 2, -0.03, z, cut - a - 0.012, 0.06, w - 0.014, shade(one(r, pal.wood), 1.12), 'y');
      g.box((b + cut) / 2, -0.03, z, b - cut - 0.012, 0.06, w - 0.014, shade(one(r, pal.wood), 1.12), 'y');
    }
  } else {
    const nx = Math.max(1, Math.round(s.w / 0.62)), nz = Math.max(1, Math.round(s.d / 0.62));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (s.style === 'ruin' && r() < s.wear * 0.3) continue;
      const c = one(r, pal.stone);
      g.box(-s.w / 2 + (i + 0.5) * (s.w / nx), -0.03 - r() * 0.015, -s.d / 2 + (j + 0.5) * (s.d / nz), s.w / nx - 0.02, 0.06, s.d / nz - 0.02, s.style === 'ruin' && r() < 0.25 ? mix(c, MOSS, 0.5) : c, 'y');
    }
  }
  g.pop();
  g.ex = 1;
  // The footing reaches down so that a house on a slope never floats.
  g.box(0, -0.86, 0, s.w + 0.1, 1.6, s.d + 0.1, shade(pal.stone[1], 0.86), 'y');
}

/** One roof face in the current frame: origin at the middle of the eave, x along it, z up the slope, y out. */
function tiles(g: Geo, r: Rand, len: number, run: number, kind: keyof typeof TILES, wear: number, miss: (u: number, v: number) => boolean = () => false, trim: (v: number) => number = () => 1): void {
  const list = TILES[kind];
  if (kind === 'thatch') {
    // Bundles of straw with ragged ends, thick at the eave, each course over the next.
    const rows = Math.max(3, Math.round(run / 0.46)), rh = run / rows;
    for (let j = 0; j < rows; j++) {
      const L = len * trim((j + 0.5) / rows), n = Math.max(1, Math.round(L / 0.17)), w = L / n;
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + w * (i + 0.5);
        if (miss(x / len, (j + 0.5) / rows)) continue;
        const e = -0.05 - r() * 0.09 * (j ? 1 : 1.7), top = rh * 1.12, y = 0.15 + r() * 0.035, c = mix(shade(list[Math.floor(r() * 4)], 0.90 + r() * 0.2), MOSS, r() < 0.05 + wear * 0.2 ? 0.4 : 0), a = x - w / 2, b = x + w / 2, m = x + (r() - 0.5) * 0.05;
        const z = rh * j, p = (px: number, py: number, pz: number): P3 => [px, py, z + pz];
        g.poly([p(a, y - 0.03, e), p(a, y - 0.07, top), p(m, y - 0.05, top), p(m, y + 0.01, e)], shade(c, 0.94));
        g.poly([p(m, y + 0.01, e), p(m, y - 0.05, top), p(b, y - 0.07, top), p(b, y - 0.03, e)], c);
        g.poly([p(a, 0, e + 0.05), p(a, y - 0.03, e), p(m, y + 0.01, e), p(b, y - 0.03, e), p(b, 0, e + 0.05)], shade(c, 0.66));
        if (i === 0 || i === n - 1) { const q = i ? b : a; const f = [p(q, 0, e + 0.05), p(q, y - 0.03, e), p(q, y - 0.07, top), p(q, 0, top)]; g.poly(i ? f : f.reverse(), shade(c, 0.8)); }
      }
    }
    // Hazel rods pin the straw down.
    for (const v of [0.16, 0.86]) if (trim(v) >= 1 && !miss(0, v)) g.rod([-len / 2, 0.17, run * v], [len / 2, 0.17, run * v], 0.018, 0.018, 5, hex('#7d5f3d'));
    return;
  }
  const tw = kind === 'clay' ? 0.32 : kind === 'copper' ? 0.46 : 0.42, th = kind === 'clay' ? 0.34 : 0.4;
  const rows = Math.max(2, Math.round(run / th)), rh = run / rows;
  for (let j = 0; j < rows; j++) {
    const L = len * trim((j + 0.5) / rows), n = Math.max(1, Math.round(L / tw)), w = L / n;
    const off = j % 2 ? w * 0.5 : 0;
    for (let i = j % 2 ? -1 : 0; i < n; i++) {
      let a = -L / 2 + w * i + off, b = a + w;
      a = Math.max(a, -L / 2); b = Math.min(b, L / 2);
      if (b - a < 0.05 || miss((a + b) / 2 / len, (j + 0.5) / rows)) continue;
      let c = one(r, list);
      if (kind === 'slate' && r() < 0.05) c = mix(c, hex('#8a6a55'), 0.5);
      if (kind === 'copper' && r() < 0.16) c = mix(c, hex('#8a6b45'), 0.55);
      if (r() < wear * 0.35 || (kind !== 'copper' && j < 2 && r() < 0.05)) c = mix(c, MOSS, 0.45);
      g.push().move((a + b) / 2 + (r() - 0.5) * 0.016, 0.022 + r() * 0.012, rh * j - 0.03 + (r() - 0.5) * 0.03).rotX(0.075).rotZ((r() - 0.5) * 0.02);
      if (kind === 'clay') {
        // Half-round pan: three facets read as a curve at any distance.
        const h = 0.05, l = rh * 1.3, x = (b - a) / 2 - 0.004;
        const p = (px: number, py: number, pz: number): P3 => [px, py, pz];
        g.quad(p(-x, 0, 0), p(-x, 0, l), p(-x * 0.45, h, l), p(-x * 0.45, h, 0), shade(c, 0.93));
        g.quad(p(-x * 0.45, h, 0), p(-x * 0.45, h, l), p(x * 0.45, h, l), p(x * 0.45, h, 0), c);
        g.quad(p(x * 0.45, h, 0), p(x * 0.45, h, l), p(x, 0, l), p(x, 0, 0), shade(c, 0.93));
        g.quad(p(-x, 0, 0), p(-x * 0.45, h, 0), p(x * 0.45, h, 0), p(x, 0, 0), shade(c, 0.7));
      } else {
        g.box(0, 0.015, rh * 0.62, b - a - 0.012, 0.034, rh * 1.3, c, 'yZ');
      }
      g.pop();
    }
  }
}

export function gable(g: Geo, r: Rand, L: number, S: number, H: number, pitch: number, kind: keyof typeof TILES, pal: Palette, s: StructureView, hole: ((u: number, v: number) => boolean) | undefined, open: boolean): number {
  const rise = Math.tan(pitch) * (S / 2);
  const eave = s.style === 'terrace' ? 0.3 : 0.42, side = s.style === 'terrace' ? 0.22 : 0.34;
  const full = L + side * 2;
  const run = (S / 2 + eave) / Math.cos(pitch);
  const c = Math.cos(pitch), n = Math.sin(pitch);
  for (const turn of [0, Math.PI]) {
    g.push().rotY(turn);
    g.basis([1, 0, 0], [0, c, -n], [0, n, c], [0, H - Math.tan(pitch) * eave + 0.09, -(S / 2 + eave)]);
    if (!hole) {
      g.ex = 0;
      g.box(0, -0.03, run / 2, full - 0.06, 0.05, run - 0.02, shade(one(r, pal.wood), 0.9));
      g.ex = 1;
    }
    tiles(g, r, full, run, kind, s.wear, hole);
    // Rafters show under the eave.
    const k = Math.max(2, Math.round(full / 0.9));
    for (let i = 0; i <= k; i++) g.box(-full / 2 + 0.07 + (i * (full - 0.14)) / k, -0.10, run / 2, 0.09, 0.12, run - 0.06, one(r, pal.wood));
    g.pop();
  }
  // Ridge caps.
  const cap = Math.max(3, Math.round(full / 0.42));
  const list = TILES[kind];
  for (let i = 0; i < cap; i++) {
    if (hole?.((i + 0.5) / cap - 0.5, 1)) continue;
    const x = -full / 2 + (i + 0.5) * (full / cap);
    g.push().move(x, H + rise + 0.15, 0).rotX(Math.PI / 4);
    g.box(0, 0, 0, full / cap + 0.02, 0.16, 0.16, one(r, list));
    g.pop();
  }
  for (const q of [-1, 1]) {
    const x = q * (L / 2 - T / 2);
    if (!open) {
      // Gable infill under the roof.
      const wallC = s.wall === 'stone' ? one(r, pal.stone) : s.wall === 'timber' ? one(r, pal.wood) : shade(pal.wall, 0.98);
      const f = (px: number): [P3, P3, P3] => [[px, H - 0.02, -S / 2], [px, H - 0.02, S / 2], [px, H + rise - 0.02, 0]];
      const out = f(x + (q * T) / 2), inn = f(x - (q * T) / 2);
      if (q > 0) { g.tri(out[0], out[2], out[1], wallC); g.tri(inn[0], inn[1], inn[2], shade(wallC, 0.9)); }
      else { g.tri(out[0], out[1], out[2], wallC); g.tri(inn[0], inn[2], inn[1], shade(wallC, 0.9)); }
      if (pal.timbered) {
        const xx = x + q * (T / 2 + 0.015);
        g.beam([xx, H + 0.02, 0], [xx, H + rise - 0.1, 0], 0.07, 0.16, one(r, pal.wood));
        g.beam([xx, H + rise * 0.45, -S * 0.26], [xx, H + rise * 0.45, S * 0.26], 0.07, 0.13, one(r, pal.wood));
      }
    } else {
      g.beam([x, H + 0.02, 0], [x, H + rise - 0.05, 0], 0.18, 0.18, one(r, pal.wood));
      g.beam([x, H + 0.05, -S * 0.30], [x, H + rise * 0.55, -S * 0.02], 0.12, 0.13, one(r, pal.wood));
      g.beam([x, H + 0.05, S * 0.30], [x, H + rise * 0.55, S * 0.02], 0.12, 0.13, one(r, pal.wood));
    }
    // Barge boards along the slope.
    const bx = q * (full / 2 - 0.02);
    for (const z of [-1, 1]) {
      g.beam([bx, H - Math.tan(pitch) * eave + 0.02, z * (S / 2 + eave)], [bx, H + rise + 0.03, 0], 0.06, 0.2, one(r, pal.wood));
    }
  }
  return rise + 0.2;
}

export function pyramid(g: Geo, r: Rand, w: number, d: number, H: number, rise: number, kind: keyof typeof TILES, pal: Palette, wear: number): void {
  const o = 0.45;
  for (let i = 0; i < 4; i++) {
    const along = i % 2 ? d : w, deep = (i % 2 ? w : d) / 2 + o;
    const p = Math.atan2(rise, deep), run = Math.hypot(rise, deep), c = Math.cos(p), n = Math.sin(p);
    g.push().rotY((i * Math.PI) / 2).basis([1, 0, 0], [0, c, -n], [0, n, c], [0, H, -deep]);
    const L = along + o * 2;
    g.ex = 0;
    g.poly([[-L / 2, -0.02, 0], [0, -0.02, run], [L / 2, -0.02, 0]].reverse() as unknown as P3[], shade(one(r, pal.wood), 0.8));
    g.poly([[-L / 2, -0.01, 0], [0, -0.01, run], [L / 2, -0.01, 0]] as P3[], one(r, TILES[kind]));
    g.ex = 1;
    tiles(g, r, L, run, kind, wear, undefined, (v) => Math.max(0.05, 1 - v));
    g.box(0, -0.09, 0.03, L, 0.14, 0.09, one(r, pal.wood));
    g.beam([-L / 2, 0.05, 0], [0, 0.06, run], 0.1, 0.07, one(r, TILES[kind]));
    g.pop();
  }
  g.cylinder(0, H + rise - 0.05, 0, 0.11, 0.03, 0.34, 6, one(r, TILES[kind]));
}

function chimney(g: Geo, r: Rand, x: number, z: number, y0: number, y1: number, pal: Palette): void {
  const n = Math.max(2, Math.round((y1 - y0) / 0.24));
  for (let i = 0; i < n; i++) g.box(x, y0 + (i + 0.5) * ((y1 - y0) / n), z, 0.56 - (i % 2) * 0.02, (y1 - y0) / n - 0.008, 0.56 - (i % 2) * 0.02, one(r, pal.stone));
  g.box(x, y1 + 0.05, z, 0.7, 0.1, 0.7, one(r, pal.stone));
  for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(x + i * 0.22, y1 + 0.2, z + j * 0.22, 0.12, 0.2, 0.12, one(r, pal.stone));
  g.box(x, y1 + 0.34, z, 0.62, 0.08, 0.62, mix(one(r, pal.stone), hex('#a8583a'), 0.5));
}

function ivy(g: Geo, r: Rand, x: number, z: number, h: number, out: number): void {
  let y = 0.05, px = x;
  while (y < h) {
    const s = 0.12 + r() * 0.12;
    g.blob(px, y + s, z - out * 0.02, s, s * 0.9, 0.08 + r() * 0.05, Math.floor(r() * 9999), hex('#4f7031'), hex('#7d9c42'), 0.3);
    if (r() < 0.6) g.blob(px + (r() - 0.5) * 0.5, y + s * 1.4, z, s * 0.7, s * 0.7, 0.07, Math.floor(r() * 9999), hex('#587a35'), hex('#8aa84a'), 0.3);
    y += s * 1.35;
    px += (r() - 0.45) * 0.17;
  }
}

const roofKind = (s: StructureView): keyof typeof TILES => (s.roof === 'none' ? 'slate' : s.roof);

function post(g: Geo, r: Rand, x: number, z: number, y0: number, y1: number, w: number, pal: Palette, base = true): void {
  if (base) {
    g.box(x, y0 + 0.16, z, w * 2.1, 0.32, w * 2.1, one(r, pal.stone));
    g.box(x, y0 + 0.42, z, w * 1.7, 0.22, w * 1.7, one(r, pal.stone));
  }
  const b = base ? y0 + 0.5 : y0;
  g.box(x, (b + y1) / 2, z, w, y1 - b, w, one(r, pal.wood));
}

function building(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body;
  const open = s.wall === 'open', up = raised(s);
  const rough = s.kind === 'shed' || s.kind === 'workshop' || s.kind === 'archive';
  floor(g, s, r, pal, s.style !== 'ruin' && s.kind !== 'archive');
  if (open) {
    // Posts, plates and braces, a boarded back and a half-boarded side keep the work visible.
    const nx = Math.max(1, Math.round(s.w / 3.2)), nz = Math.max(1, Math.round(s.d / 3.2));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      if (i > 0 && i < nx && j > 0 && j < nz) continue;
      const x = -s.w / 2 + 0.13 + (i * (s.w - 0.26)) / nx, z = -s.d / 2 + 0.13 + (j * (s.d - 0.26)) / nz;
      if (s.doors.some((q) => q.side === 0 && j === 0 && Math.abs(q.offset - x) < q.width / 2)) continue;
      post(g, r, x, z, -0.05, s.h, 0.22, pal);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ex = x + dx * 0.75, ez = z + dz * 0.75;
        if (Math.abs(ex) > s.w / 2 || Math.abs(ez) > s.d / 2) continue;
        if ((dx !== 0 && j > 0 && j < nz) || (dz !== 0 && i > 0 && i < nx)) continue;
        g.beam([x + dx * 0.08, s.h - 0.82, z + dz * 0.08], [ex, s.h - 0.1, ez], 0.11, 0.12, one(r, pal.wood));
      }
    }
    for (const z of [-1, 1]) g.box(0, s.h - 0.08, z * (s.d / 2 - 0.13), s.w + 0.1, 0.22, 0.2, one(r, pal.wood));
    for (const x of [-1, 1]) g.box(x * (s.w / 2 - 0.13), s.h - 0.08, 0, 0.2, 0.22, s.d + 0.1, one(r, pal.wood));
    const back = Math.round(s.w / 0.26), w = (s.w - 0.3) / back;
    for (let i = 0; i < back; i++) {
      const x = -s.w / 2 + 0.15 + w * (i + 0.5);
      if (s.doors.some((q) => q.side === 2 && Math.abs(q.offset - x) < q.width / 2)) continue;
      g.box(x, s.h * 0.46, s.d / 2 - 0.1, w - 0.015, s.h * 0.88 - r() * 0.05, 0.05, one(r, pal.wood));
    }
    g.box(0, 1.55, s.d / 2 - 0.17, s.w - 0.5, 0.1, 0.06, one(r, pal.wood));
    for (let i = 0; i < 7; i++) g.box(-s.w / 2 + 0.7 + (i * (s.w - 1.4)) / 6, 1.55, s.d / 2 - 0.24, 0.03, 0.03, 0.1, IRON);
    const half = Math.round(s.d / 0.28), hw = (s.d - 0.3) / half;
    for (let i = 0; i < half; i++) {
      const z = -s.d / 2 + 0.15 + hw * (i + 0.5);
      if (s.doors.some((q) => q.side === 3 && Math.abs(q.offset - z) < q.width / 2)) continue;
      g.box(-s.w / 2 + 0.1, 0.5, z, 0.05, 1 - r() * 0.05, hw - 0.015, one(r, pal.wood));
    }
    // Kerb of cut stones around the floor.
    const kerb = Math.round((s.w + 0.6) / 0.6);
    for (let i = 0; i < kerb; i++) g.box(-s.w / 2 - 0.1 + (i + 0.5) * ((s.w + 0.2) / kerb), -0.08, -s.d / 2 - 0.16, (s.w + 0.2) / kerb - 0.03, 0.2, 0.3, one(r, pal.stone));
  } else {
    for (let i = 0; i < 4; i++) wall(k, s, i, r, pal);
    if ((s.built ?? 1) < 0.12) { /* Only the footing is laid. */ }
    else if (s.kind === 'hut') for (const i of [-1, 1]) for (const j of [-1, 1]) g.rod([i * (s.w / 2 - 0.06), -0.2, j * (s.d / 2 - 0.06)], [i * (s.w / 2 - 0.06), s.h, j * (s.d / 2 - 0.06)], 0.10, 0.085, 7, one(r, pal.wood));
    else if (up.walls < s.h && (s.wall === 'stone' || !pal.timbered)) for (const i of [-1, 1]) for (const j of [-1, 1]) post(g, r, i * (s.w / 2 - 0.12), j * (s.d / 2 - 0.12), -0.05, s.h, 0.16, pal, false);
    else if (!(s.wall === 'timber' && rough)) corners(g, s, r, pal);
    else for (const i of [-1, 1]) for (const j of [-1, 1]) post(g, r, i * (s.w / 2 - 0.06), j * (s.d / 2 - 0.06), -0.05, s.h, 0.2, pal, false);
  }
  if (s.kind === 'library' && up.done) {
    // Empty shelving. Books are things and arrive from the world.
    const L = s.w - 0.7, n = Math.max(2, Math.round(L / 1.1));
    if (!s.doors.some((q) => q.side === 2)) {
      g.ex = 0;
      const top = Math.min(2.3, s.h - 0.25);
      for (let i = 0; i <= n; i++) g.box(-L / 2 + (i * L) / n, top / 2, s.d / 2 - T - 0.17, 0.05, top, 0.3, one(r, pal.wood));
      for (let j = 0; j < 6; j++) g.box(0, 0.1 + (j * (top - 0.12)) / 5, s.d / 2 - T - 0.17, L, 0.035, 0.3, one(r, pal.wood));
      g.box(0, top / 2, s.d / 2 - T - 0.03, L, top, 0.03, shade(one(r, pal.wood), 0.7));
      g.ex = 1;
    }
  }
  if (s.kind === 'hall') {
    // Tie beams across the room, carried by the walls.
    const n = Math.max(1, Math.round(Math.max(s.w, s.d) / 2.6));
    for (let i = 1; i < n; i++) {
      const x = -s.w / 2 + (i * s.w) / n;
      if (s.w >= s.d) k.roof.box(x, s.h - 0.05, 0, 0.2, 0.22, s.d, one(r, pal.wood));
      else k.roof.box(0, s.h - 0.05, -s.d / 2 + (i * s.d) / n, s.w, 0.22, 0.2, one(r, pal.wood));
    }
  }
  k.eave = s.h;
  if (s.roof !== 'none' && (s.built ?? 1) >= 0.42) {
    const long = s.w >= s.d, L = long ? s.w : s.d, S = long ? s.d : s.w;
    const pitch = s.style === 'terrace' ? 0.36 : s.roof === 'thatch' ? 0.82 : s.kind === 'shed' || s.kind === 'workshop' ? 0.56 : 0.70;
    const broken = s.wear > 0.55 || s.style === 'ruin' ? s.wear : 0;
    const bite = (r() - 0.5) * 0.6;
    const hole = !up.done ? (_u: number, v: number): boolean => v >= up.roof : broken > 0 ? (u: number, v: number): boolean => Math.abs(u - bite) < broken * 0.38 * (0.5 + v * 0.8) + Math.sin(v * 17 + u * 23) * 0.04 : undefined;
    const q = k.roof;
    q.push();
    if (!long) q.rotY(Math.PI / 2);
    k.rise = gable(q, r, L, S, s.h, pitch, roofKind(s), pal, s, hole, open || up.roof < 0.5);
    q.pop();
    if (HEARTHS.has(s.kind) && !hole) {
      const cx = (r() < 0.5 ? -1 : 1) * L * 0.27, cz = S * 0.20;
      const top = s.h + k.rise + 0.42;
      const p: [number, number] = long ? [cx, cz] : [cz, -cx];
      chimney(q, r, p[0], p[1], s.h + (k.rise - 0.2) * 0.6 - 0.2, top, pal);
      k.chimney = [p[0], top + 0.45, p[1]];
    } else if (s.kind === 'hut' && !hole) {
      // No chimney: smoke finds its way out under a raised cap of straw.
      q.push(); if (!long) q.rotY(Math.PI / 2);
      q.box(0, s.h + k.rise + 0.16, 0, 0.7, 0.05, 0.62, one(r, TILES.thatch)); for (const i of [-1, 1]) q.box(i * 0.27, s.h + k.rise + 0.03, 0, 0.05, 0.26, 0.05, one(r, pal.wood));
      q.pop();
      k.chimney = [0, s.h + k.rise + 0.2, 0];
    }
    if (s.kind === 'house' && s.style === 'pine' && s.doors[0] && up.done) porch(k, s, r, pal);
  }
  if (!up.done) { site(k, s, r, pal); return; }
  if (s.style === 'terrace' && s.doors[0] && !open && s.kind !== 'hut') pergola(k, s, r, pal);
  if (!HOLY.has(s.id)) furnish(k, s, r, pal);
  if (s.style === 'pine' && s.kind !== 'hut' && s.wall === 'plaster' && s.kind !== 'archive') {
    const d = s.doors.find((q) => q.side === 0);
    const x = d ? d.offset + (SIGNS.has(s.kind) || d.offset > 0 ? -1 : 1) * (d.width / 2 + 0.45) : -s.w * 0.3;
    if (Math.abs(x) < s.w / 2 - 0.2 && !s.windows.some((w) => w.side === 0 && Math.abs(w.offset - x) < 0.9) && r() < 0.7) ivy(k.sides[0], r, x, -s.d / 2 - 0.06, s.h * 0.92, 1);
  }
}

const RISES = new Set<StructureView['kind']>(['belltower', 'well', 'fence', 'pier', 'banner', 'pen', 'grave', 'shrine', 'ruin_wall']);
const SIGNS = new Set<StructureView['kind']>(['kitchen', 'smithy', 'school', 'mill']);
const HEARTHS = new Set<StructureView['kind']>(['house', 'hall', 'kitchen', 'school', 'smithy']);

/** Poles, planks and piles around something half raised. */
function site(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, b = s.built ?? 1, x = s.w / 2 + 0.85, z = s.d / 2 + 0.85;
  if (b < 0.16) {
    // Pegs and string show where the walls will stand.
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.rod([i * x, -0.2, j * z], [i * x, 0.55, j * z], 0.03, 0.025, 5, one(r, pal.wood));
    for (const i of [-1, 1]) { g.rod([i * x, 0.42, -z], [i * x, 0.42, z], 0.007, 0.007, 3, hex('#e6dcc3')); g.rod([-x, 0.42, i * z], [x, 0.42, i * z], 0.007, 0.007, 3, hex('#e6dcc3')); }
  } else if (b > 0.32 && s.h > 1.6) {
    // Two decks along the back and a ladder up to them.
    const n = Math.max(2, Math.round((s.w + 1) / 2.2)), top = Math.min(s.h, 0.9 + b * s.h);
    for (let i = 0; i <= n; i++) { const px = -s.w / 2 - 0.3 + (i * (s.w + 0.6)) / n; for (const q of [0.28, 1.05]) g.rod([px, -0.3, s.d / 2 + q], [px + (r() - 0.5) * 0.06, top + 0.7, s.d / 2 + q], 0.05, 0.042, 6, one(r, pal.wood)); g.rod([px, top - 0.75, s.d / 2 + 0.2], [px, top - 0.75, s.d / 2 + 1.13], 0.035, 0.035, 5, one(r, pal.wood)); }
    for (const q of [0.42, 0.66, 0.90]) g.box(0, top - 0.69, s.d / 2 + q, s.w + 0.8, 0.045, 0.21, one(r, pal.wood));
    g.rod([-s.w / 2 - 0.4, top - 0.1, s.d / 2 + 1.05], [s.w / 2 + 0.4, top - 0.1, s.d / 2 + 1.05], 0.03, 0.03, 5, one(r, pal.wood));
    for (const q of [-1, 1]) g.beam([s.w * 0.25 + q * 0.2, -0.05, s.d / 2 + 1.75], [s.w * 0.25 + q * 0.2, top + 0.1, s.d / 2 + 1.12], 0.045, 0.07, one(r, pal.wood));
    for (let i = 1; i < top / 0.3; i++) { const t = (i * 0.3) / (top + 0.1); g.box(s.w * 0.25, t * (top + 0.1), s.d / 2 + 1.75 - t * 0.63, 0.4, 0.035, 0.045, one(r, pal.wood)); }
  }
  // What is still to be used lies beside it and grows less.
  const left = Math.ceil((1 - b) * 5);
  for (let j = 0; j < left; j++) for (let i = 0; i < 4; i++) g.box(-x - 0.7 + i * 0.22, 0.05 + j * 0.075, -s.d * 0.1 + (r() - 0.5) * 0.12, 0.2, 0.06, Math.min(2.6, s.d * 0.7), shade(one(r, pal.wood), 1.25));
  if (s.wall !== 'timber') for (let i = 0; i < left * 3; i++) g.push().move(-x - 0.4 + (r() - 0.5) * 0.9, 0.1 + Math.floor(i / 6) * 0.17, s.d * 0.42 + (r() - 0.5) * 0.6).rotY(r() * 3).box(0, 0, 0, 0.34, 0.18, 0.24, one(r, pal.stone)).pop();
}

/** Things nobody can pick up: rugs, hooks, drying herbs, signs over doors. They hang high or lie flat, out of the way of real ones. */
function furnish(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const home = s.kind === 'house' || s.kind === 'hut', indoor = s.wall !== 'open' && !s.kind.startsWith('ruin') && s.kind !== 'archive';
  if (indoor && (home || s.kind === 'hall' || s.kind === 'school' || s.kind === 'library')) {
    const g = k.body, c = [hex('#a5523a'), hex('#4f6f7a'), hex('#8a7a42'), hex('#7a4a5c')][Math.floor(r() * 4)], w = Math.min(s.w * 0.42, 2.8), d = Math.min(s.d * 0.36, 1.9);
    g.ex = 0;
    g.push().move((r() - 0.5) * 0.4, 0.022, (r() - 0.5) * 0.3).rotY((r() - 0.5) * 0.12);
    g.box(0, 0, 0, w, 0.014, d, c, 'y');
    for (const q of [-1, 1]) { g.box(q * (w / 2 - 0.12), 0.002, 0, 0.07, 0.014, d - 0.1, hex('#e6d5ae'), 'y'); g.box(0, 0.002, q * (d / 2 - 0.12), w - 0.3, 0.014, 0.05, hex('#e6d5ae'), 'y'); for (let i = 0; i < 12; i++) g.box(q * (w / 2 + 0.035), -0.002, -d / 2 + (i + 0.5) * (d / 12), 0.07, 0.008, 0.03, hex('#d9c79c'), 'y'); }
    for (let i = -1; i <= 1; i++) g.push().move(i * w * 0.24, 0.003, 0).rotY(Math.PI / 4).box(0, 0, 0, 0.26, 0.014, 0.26, i ? hex('#d9b46a') : hex('#e6d5ae'), 'y').pop();
    g.pop();
    g.ex = 1;
  }
  if (indoor) for (let side = 0; side < 4; side++) onWall(k.sides[side], s, side, (len, dir) => {
    const g = k.sides[side], holes = holesOf(s, side, len, dir), free = (x: number, w: number): boolean => Math.abs(x) + w / 2 < len / 2 - 0.35 && !holes.some((h) => h.a < x + w / 2 + 0.12 && h.b > x - w / 2 - 0.12), y = Math.min(s.h - 0.35, 2.0), z = T + 0.02;
    g.ex = 0;
    for (const h of holes) if (!h.door && (home || s.kind === 'school' || s.kind === 'kitchen')) {
      const c = home ? [hex('#c9805a'), hex('#d9c08a'), hex('#8fa58a')][Math.floor(r() * 3)] : hex('#e2d6ba');
      for (const q of [-1, 1]) for (let i = 0; i < 3; i++) g.box((h.a + h.b) / 2 + q * ((h.b - h.a) / 2 + 0.04 - i * 0.07), (h.y0 + h.y1) / 2 - 0.02, z + 0.02 + (i % 2) * 0.015, 0.072, h.y1 - h.y0 + 0.14, 0.02, shade(c, 0.92 + (i % 2) * 0.12));
      g.rod([h.a - 0.12, h.y1 + 0.06, z + 0.04], [h.b + 0.12, h.y1 + 0.06, z + 0.04], 0.02, 0.02, 6, one(r, pal.wood));
    }
    for (let n = 0; n < Math.floor(len / 1.7); n++) {
      const x = -len / 2 + 0.85 + n * 1.7 + (r() - 0.5) * 0.3, what = r();
      if (!free(x, 0.9)) continue;
      if (what < 0.32) {
        // A rail of hooks: herbs and onions, pans in a kitchen, tongs in a smithy.
        g.box(x, y, z + 0.015, 0.85, 0.06, 0.03, one(r, pal.wood));
        for (let i = 0; i < 4; i++) {
          const px = x - 0.32 + i * 0.21;
          g.rod([px, y - 0.01, z + 0.02], [px, y - 0.03, z + 0.075], 0.008, 0.008, 4, IRON);
          if (s.kind === 'kitchen' && i % 2) { g.rod([px, y - 0.04, z + 0.06], [px, y - 0.20, z + 0.05], 0.010, 0.010, 4, IRON); g.push().move(px, y - 0.29, z + 0.03).rotX(Math.PI / 2).cylinder(0, 0, 0, 0.085, 0.10, 0.035, 10, hex('#b9703f'), hex('#8a4f2c')).pop(); }
          else if (s.kind === 'smithy' || s.kind === 'workshop') { g.rod([px - 0.015, y - 0.04, z + 0.05], [px - 0.03, y - 0.42, z + 0.05], 0.009, 0.009, 4, IRON); g.rod([px + 0.015, y - 0.04, z + 0.05], [px + 0.03, y - 0.42, z + 0.05], 0.009, 0.009, 4, IRON); }
          else if (r() < 0.7) for (let j = 0; j < 4; j++) { const a = (j - 1.5) * 0.16; g.push().move(px, y - 0.04, z + 0.06).rotZ(a); g.leaf([[0, 0, 0], [0.02, -0.13, 0.01], [0, -0.25, 0], [-0.02, -0.13, 0.01]], shade(i % 3 ? hex('#7c9a4a') : hex('#b9a05a'), 0.85 + r() * 0.3)); g.pop(); }
          else for (let j = 0; j < 4; j++) g.blob(px + (j % 2 ? 0.02 : -0.02), y - 0.07 - j * 0.055, z + 0.06, 0.035, 0.035, 0.035, j, hex('#c98a4a'), hex('#e0b070'), 0.05);
        }
      } else if (what < 0.58 && s.h > 2.2) {
        // A plank shelf above everybody's head with a few painted jars.
        g.box(x, y - 0.1, z + 0.11, 0.8, 0.035, 0.22, one(r, pal.wood)); for (const q of [-1, 1]) g.beam([x + q * 0.3, y - 0.28, z], [x + q * 0.3, y - 0.12, z + 0.18], 0.03, 0.04, one(r, pal.wood));
        for (let i = 0; i < 4; i++) { const px = x - 0.29 + i * 0.19, q = 0.045 + r() * 0.02, h2 = 0.10 + r() * 0.07; if (r() < 0.2) continue; g.push().move(px, y - 0.08, z + 0.11).lathe([[q * 0.7, 0], [q, h2 * 0.4], [q * 0.6, h2 * 0.85], [q * 0.7, h2], [0, h2]], 8, [hex('#b9603e'), hex('#d8c08a'), hex('#5f7f86'), hex('#8f7a52')][Math.floor(r() * 4)]).pop(); }
      } else if (what < 0.72 && (home || s.kind === 'hall')) {
        const c = [hex('#8f4b3a'), hex('#3f6074'), hex('#a58a3f')][Math.floor(r() * 3)];
        g.rod([x - 0.34, y + 0.1, z + 0.03], [x + 0.34, y + 0.1, z + 0.03], 0.014, 0.014, 5, one(r, pal.wood));
        for (let i = 0; i < 5; i++) g.box(x, y + 0.02 - i * 0.15, z + 0.02 + (i % 2) * 0.004, 0.6, 0.15, 0.014, i % 2 ? hex('#e2d2a8') : shade(c, 1 - i * 0.04));
      }
    }
    g.ex = 1;
  });
  // A sign that says what is done here, for those who cannot read.
  const d = s.doors[0];
  if (d && SIGNS.has(s.kind)) onWall(k.sides[d.side], s, d.side, (len, dir) => {
    const g = k.sides[d.side], x = clamp(d.offset * dir + d.width / 2 + 0.55, -len / 2 + 0.3, len / 2 - 0.3), y = Math.min(s.h - 0.1, 2.55);
    g.rod([x, y, 0], [x, y, -0.85], 0.025, 0.02, 5, IRON); g.rod([x, y - 0.25, 0], [x, y - 0.02, -0.4], 0.014, 0.014, 4, IRON);
    for (const z of [-0.28, -0.72]) g.rod([x, y, z], [x, y - 0.12, z], 0.008, 0.008, 4, IRON);
    g.box(x, y - 0.36, -0.5, 0.05, 0.48, 0.58, one(r, pal.wood)); g.box(x, y - 0.36, -0.5, 0.06, 0.40, 0.50, hex('#ead9b0'));
    for (const e of [-1, 1]) {
      g.push().move(x + e * 0.033, y - 0.36, -0.5).rotY(e * Math.PI / 2);
      const ink = hex('#4a3a2c'), b = (px: number, py: number, w: number, h: number, c = ink): void => { g.box(px, py, 0, w, h, 0.008, c); };
      if (s.kind === 'kitchen') { b(0, -0.05, 0.30, 0.08, hex('#a5583a')); b(0, -0.10, 0.18, 0.04, hex('#8a4a32')); for (let i = -1; i <= 1; i++) b(i * 0.07 + 0.01, 0.06, 0.018, 0.10, hex('#8a8a80')); }
      else if (s.kind === 'smithy') { b(0, 0.05, 0.32, 0.06); b(0, 0, 0.12, 0.08); b(0, -0.07, 0.22, 0.05); }
      else if (s.kind === 'school') { b(-0.075, 0, 0.13, 0.20, hex('#3f6074')); b(0.075, 0, 0.13, 0.20, hex('#5f8494')); for (let i = 0; i < 3; i++) { b(-0.075, 0.05 - i * 0.05, 0.08, 0.012, hex('#ead9b0')); b(0.075, 0.05 - i * 0.05, 0.08, 0.012, hex('#ead9b0')); } }
      else { for (const a of [0.785, 2.356]) g.push().rotZ(a).box(0, 0, 0, 0.34, 0.05, 0.008, ink).pop(); }
      g.pop();
    }
  });
  if (s.kind === 'school' && s.roof !== 'none') {
    // A little hand bell under its own roof on the ridge.
    const g = k.roof, y = s.h + k.rise;
    for (const e of [-1, 1]) g.box(e * 0.24, y + 0.35, 0, 0.09, 0.75, 0.09, one(r, pal.wood)); g.box(0, y + 0.70, 0, 0.62, 0.07, 0.09, one(r, pal.wood));
    for (const e of [-1, 1]) g.push().move(0, y + 0.80, e * 0.14).rotX(e * 0.62).box(0, 0, 0, 0.78, 0.05, 0.42, one(r, TILES[roofKind(s)])).pop();
    g.push().move(0, y + 0.66, 0).lathe([[0.15, -0.30], [0.13, -0.22], [0.09, -0.08], [0, -0.02]], 10, [hex('#8f7440'), hex('#a88a4c')]).lathe([[0.14, -0.30], [0, -0.06]], 10, hex('#4a3d25'), true).pop();
  }
  if (s.kind === 'smithy' && s.wall !== 'open') {
    const g = k.sides[1];
    onWall(g, s, 1, (len) => { for (let i = 0; i < 9; i++) { const a = i * 0.7 + 2.26, R = 0.11; for (const q of [-1, 1]) if (len > 3) g.rod([q * len * 0.3 + Math.cos(a) * R, 1.9 + Math.sin(a) * R, -0.03], [q * len * 0.3 + Math.cos(a + 0.7) * R, 1.9 + Math.sin(a + 0.7) * R, -0.03], 0.018, 0.018, 4, IRON); if (i > 6) break; } });
  }
  if (indoor) verge(k, s, r);
  if (home && s.style !== 'ruin' && r() < 0.6) washing(k, s, r, pal);
  if ((home || s.kind === 'kitchen' || s.kind === 'school') && indoor) lean(k, s, r, pal);
}

/** Laundry between two poles along a wall without a door. */
function washing(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const side = ([2, 1, 3] as const).find((q) => !s.doors.some((d) => d.side === q));
  if (side === undefined) return;
  for (const g of [k.sides[side], k.cloth]) onWall(g, s, side, (len) => {
    const L = Math.min(len - 0.4, 3.6), y = 1.92, z = -0.95, n = Math.floor(L / 0.55);
    if (g !== k.cloth) { for (const q of [-1, 1]) { g.rod([q * L / 2, -0.4, z], [q * (L / 2 + 0.05), y + 0.12, z], 0.045, 0.035, 6, one(r, pal.wood)); g.box(q * (L / 2 + 0.05), y + 0.02, z, 0.05, 0.05, 0.4, one(r, pal.wood)); } for (let i = 0; i < 6; i++) { const f = (u: number): P3 => [(u - 0.5) * L, y - 0.20 * u * (1 - u), z]; g.rod(f(i / 6), f((i + 1) / 6), 0.006, 0.006, 3, hex('#d8caa0')); } return; }
    for (let i = 0; i < n; i++) {
      if (r() < 0.2) continue;
      const x = -L / 2 + 0.3 + i * 0.55, w = 0.32 + r() * 0.14, h = 0.42 + r() * 0.38, u = (x + L / 2) / L, y0 = y - 0.20 * u * (1 - u), c = [hex('#efe6d0'), hex('#c98a5a'), hex('#7f9aa0'), hex('#d8c078'), hex('#a55a48')][Math.floor(r() * 5)], bow = (v: number): number => z + Math.sin(v * 2.2) * 0.04;
      if (r() < 0.4) { g.leaf([[x - w * 0.8, y0, z], [x + w * 0.8, y0, z], [x + w * 0.8, y0 - 0.13, bow(0.3)], [x + w / 2, y0 - 0.15, bow(0.3)], [x - w / 2, y0 - 0.15, bow(0.3)], [x - w * 0.8, y0 - 0.13, bow(0.3)]], c); g.leaf([[x - w / 2, y0 - 0.13, bow(0.3)], [x + w / 2, y0 - 0.13, bow(0.3)], [x + w * 0.55, y0 - h, bow(1)], [x - w * 0.55, y0 - h, bow(1)]], shade(c, 0.96)); }
      else for (let j = 0; j < 3; j++) g.leaf([[x - w / 2, y0 - (j * h) / 3, bow(j / 3)], [x + w / 2, y0 - (j * h) / 3, bow(j / 3)], [x + w / 2, y0 - ((j + 1) * h) / 3, bow((j + 1) / 3)], [x - w / 2, y0 - ((j + 1) * h) / 3, bow((j + 1) / 3)]], j === 2 ? shade(c, 0.86) : c);
    }
  });
}

/** Leafy growth where the wall meets the ground, away from the doors. */
function verge(k: Kit, s: StructureView, r: Rand): void {
  const g = k.body;
  for (let side = 0; side < 4; side++) onWall(g, s, side, (len, dir) => {
    for (let x = -len / 2 - 0.1; x < len / 2; x += 0.45 + r() * 1.5) {
      if (s.doors.some((d) => d.side === side && Math.abs(d.offset * dir - x) < d.width / 2 + 0.75) || r() < 0.35) continue;
      const n = 2 + Math.floor(r() * 3), bloom = r() < 0.4 ? [hex('#f4efe0'), hex('#d9a0b0'), hex('#e6b85a')][Math.floor(r() * 3)] : null;
      for (let i = 0; i < n; i++) {
        const q = 0.10 + r() * 0.13, px = x + (r() - 0.5) * 0.45, z = -0.2 - r() * 0.2;
        g.blob(px, q * 0.6, z, q, q * (0.9 + r() * 0.5), q, Math.floor(r() * 9999), hex('#4c6a30'), hex('#86a146'), 0.3);
        if (bloom) for (let j = 0; j < 3; j++) g.box(px + (r() - 0.5) * q * 1.4, q * (1.3 + r() * 0.5), z - r() * q * 0.7, 0.045, 0.04, 0.045, bloom);
      }
    }
  });
}

/** Firewood under the eave and a couple of flower pots. */
function lean(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const side = ([3, 1, 2] as const).find((q) => !s.doors.some((d) => d.side === q) && !s.windows.some((w) => w.side === q && Math.abs(w.offset) > 0.9));
  if (side !== undefined && r() < 0.75) onWall(k.sides[side], s, side, (len) => {
    const g = k.sides[side], x0 = (r() < 0.5 ? -1 : 1) * (len / 2 - 0.9), rows = 5 + Math.floor(r() * 3);
    for (let j = 0; j < rows; j++) for (let i = 0; i < 7 - (j % 2); i++) g.rod([x0 - 0.45 + i * 0.15 + (j % 2) * 0.075, 0.08 + j * 0.135, -0.10], [x0 - 0.45 + i * 0.15 + (j % 2) * 0.075, 0.08 + j * 0.135, -0.48 - r() * 0.05], 0.073, 0.068, 6, shade(hex('#6a4a31'), 0.85 + r() * 0.3), hex('#d8ae74'));
    for (const q of [-1, 1]) g.rod([x0 + q * 0.62, -0.2, -0.3], [x0 + q * 0.62, 1.15, -0.3], 0.035, 0.03, 5, one(r, pal.wood));
  });
  const d = s.doors[0];
  if (d) onWall(k.sides[d.side], s, d.side, (len, dir) => {
    const g = k.sides[d.side];
    for (const q of [-1, 1]) {
      const x = d.offset * dir + q * (d.width / 2 + 0.42);
      if (Math.abs(x) > len / 2 - 0.1 || r() < 0.35) continue;
      g.push().move(x, 0, -0.32).lathe([[0.10, -0.1], [0.15, 0.20], [0.165, 0.24], [0.13, 0.24]], 9, hex('#b9603e')).pop();
      g.cylinder(x, 0.2, -0.32, 0.13, 0.13, 0.02, 8, hex('#5a4330')); for (let i = 0; i < 5; i++) { const a = i * 1.3, f = [hex('#e9d6e0'), hex('#d98a5a'), hex('#f0e2a8')][Math.floor(r() * 3)]; g.blob(x + Math.cos(a) * 0.07, 0.33 + r() * 0.08, -0.32 + Math.sin(a) * 0.07, 0.07, 0.07, 0.07, i, hex('#5c7d35'), hex('#86a84a')); g.box(x + Math.cos(a) * 0.09, 0.42 + r() * 0.05, -0.32 + Math.sin(a) * 0.09, 0.045, 0.04, 0.045, f); }
    }
  });
}

/** A round or square tower with four sails on a side without a door. */
function mill(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  building(k, s, r, pal);
  const side = ([2, 1, 3, 0] as const).find((q) => !s.doors.some((d) => d.side === q)) ?? 2, a = side === 0 ? 0 : side === 1 ? -Math.PI / 2 : side === 2 ? Math.PI : Math.PI / 2, reach = (side % 2 ? s.w : s.d) / 2 + 0.75;
  if ((s.built ?? 1) < 0.95) return;
  const cy = s.h + k.rise * 0.32, L = Math.min(cy - 0.7, 3.8), at: P3 = [-Math.sin(a) * reach, cy, -Math.cos(a) * reach];
  k.body.rod([0, cy, 0], [at[0], cy, at[2]], 0.13, 0.11, 8, one(r, pal.wood), IRON);
  const g = new Geo();
  g.cylinder(0, 0, 0, 0.001, 0.001, 0.001, 3, IRON);
  g.push().rotX(-Math.PI / 2).cylinder(0, -0.12, 0, 0.19, 0.14, 0.26, 9, IRON).pop();
  for (let i = 0; i < 4; i++) {
    g.push().rotZ((i * Math.PI) / 2).rotY(0.16);
    g.beam([0, 0, 0], [0, L, 0], 0.09, 0.11, one(r, pal.wood));
    for (let j = 0; j <= 9; j++) g.box(0.32, L * (0.2 + j * 0.087), 0, 0.72, 0.028, 0.03, one(r, pal.wood));
    for (const x of [0.32, 0.68]) g.box(x, L * 0.59, 0, 0.03, L * 0.80, 0.03, one(r, pal.wood));
    for (let j = 0; j < 4; j++) g.leaf([[0.05, L * (0.21 + j * 0.19), 0.03], [0.67, L * (0.21 + j * 0.19), 0.03], [0.67, L * (0.39 + j * 0.19), 0.05], [0.05, L * (0.39 + j * 0.19), 0.05]], shade(hex('#efe4c9'), 1 - (j % 2) * 0.05));
    g.pop();
  }
  k.sails = { geo: g, at, yaw: a };
}

/** Steps, four posts and a stone to leave something on. */
function shrine(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, x = s.w / 2 - 0.22, z = s.d / 2 - 0.22, red = s.style === 'pine' ? hex('#9c4a36') : hex('#b98a4a'), up = raised(s);
  for (let i = 0; i < 2; i++) g.box(0, -0.36 + i * 0.16, 0, s.w + 0.7 - i * 0.4, 0.17, s.d + 0.7 - i * 0.4, one(r, pal.stone));
  floor(g, s, r, pal, false);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { g.cylinder(i * x, -0.02, j * z, 0.2, 0.17, 0.16, 8, one(r, pal.stone)); g.rod([i * x, 0.1, j * z], [i * x, s.h, j * z], 0.105, 0.09, 8, shade(red, 0.94 + r() * 0.1)); g.beam([i * x, s.h - 0.6, j * z], [i * (x - 0.5), s.h - 0.1, j * z], 0.08, 0.09, shade(red, 0.85)); }
  for (const j of [-1, 1]) { g.box(0, s.h - 0.07, j * z, s.w + 0.35, 0.16, 0.14, red); g.box(0, s.h - 0.34, j * z, s.w - 0.2, 0.09, 0.09, shade(red, 0.88)); }
  for (const i of [-1, 1]) { g.box(i * x, s.h - 0.07, 0, 0.14, 0.16, s.d + 0.35, red); for (let j = 0; j < 5; j++) g.box(i * x, 0.52, -z + 0.25 + (j * (2 * z - 0.5)) / 4, 0.04, 0.8, 0.05, shade(red, 0.82)); g.box(i * x, 0.93, 0, 0.09, 0.07, 2 * z, shade(red, 0.9)); }
  if (up.done) {
    // The stone, smooth from hands, with a bowl-shaped hollow and a few pebbles.
    g.ex = 0.2;
    g.box(0, 0.24, z - 0.42, 1.25, 0.5, 0.62, one(r, pal.stone)); g.box(0, 0.52, z - 0.42, 1.4, 0.09, 0.74, shade(one(r, pal.stone), 1.12)); g.rock(0, 0.95, z - 0.30, 0.30, 0.46, 0.22, 7, shade(pal.stone[2], 1.05), MOSS, 0.2);
    for (let i = 0; i < 6; i++) g.blob(-0.45 + i * 0.17 + r() * 0.05, 0.585, z - 0.62 + r() * 0.12, 0.03, 0.022, 0.03, i, hex('#c9c2b0'), hex('#efe8d6'), 0.05);
    // Twisted rope with paper folds across the front.
    for (let i = 0; i < 12; i++) { const f = (u: number): P3 => [(u - 0.5) * 2 * x, s.h - 0.42 - Math.sin(u * Math.PI) * 0.16, -z]; g.rod(f(i / 12), f((i + 1) / 12), 0.045, 0.045, 6, shade(hex('#d2b878'), i % 2 ? 0.88 : 1.08)); }
    for (let i = 1; i < 5; i++) { const u = i / 5, px = (u - 0.5) * 2 * x, py = s.h - 0.48 - Math.sin(u * Math.PI) * 0.16; for (let j = 0; j < 3; j++) k.cloth.leaf([[px + j * 0.03, py - j * 0.10, -z - 0.02], [px + 0.07 + j * 0.03, py - j * 0.10, -z - 0.02], [px + 0.09 + j * 0.03, py - 0.11 - j * 0.10, -z - 0.03], [px + 0.02 + j * 0.03, py - 0.11 - j * 0.10, -z - 0.03]], hex('#f4eddb')); }
    g.ex = 1;
  }
  k.eave = s.h; k.rise = Math.min(1.7, s.w * 0.42);
  if (s.roof !== 'none' && (up.done || up.roof > 0.3)) pyramid(k.roof, r, s.w, s.d, s.h + 0.02, k.rise, roofKind(s), pal, s.wear);
}

/** Railings or a dry wall, a rain roof in the far corner, a trough and straw. */
function pen(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  if (s.wall === 'stone') for (let i = 0; i < 4; i++) onWall(k.body, s, i, (len, dir) => {
    const g = k.body, holes = s.doors.filter((d) => d.side === i).map((d) => d.offset * dir), w = s.doors.find((d) => d.side === i)?.width ?? 0;
    let x = -len / 2 - 0.12;
    for (const e of [...holes.map((h) => [h - w / 2, h + w / 2]), [len / 2 + 0.12, 0]]) { if (e[0] > x) stones(g, r, x, e[0], -0.25, Math.min(s.h, 1.1), -0.17, 0.17, pal.stone, 0.4, 0.14 + s.wear * 0.3); x = e[1]; }
    for (const h of holes) for (const q of [-1, 1]) g.box(h + q * (w / 2 + 0.02), 0.6, 0, 0.16, 1.4, 0.16, one(r, pal.wood));
  }); else fence(k, s, r, pal);
  if ((s.built ?? 1) < 1) return;
  const g = k.body, x = -s.w / 2, z = s.d / 2, w = Math.min(3, s.w * 0.36), d = 1.9;
  for (const [px, pz, y] of [[x + 0.2, z - 0.2, 1.75], [x + w, z - 0.2, 1.75], [x + 0.2, z - d, 2.05], [x + w, z - d, 2.05]]) g.rod([px, -0.3, pz], [px, y, pz], 0.075, 0.065, 6, one(r, pal.wood));
  g.beam([x, 2.05, z - d], [x + w + 0.2, 2.05, z - d], 0.1, 0.1, one(r, pal.wood));
  for (let j = 0; j < 5; j++) for (let i = 0; i < Math.round(w / 0.5) + 1; i++) g.push().move(x + 0.15 + i * 0.5, 1.80 + (4 - j) * 0.075, z + 0.05 - (4 - j) * 0.46).rotX(0.16).box(0, 0, 0, 0.53, 0.13, 0.62, one(r, TILES.thatch)).pop();
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = Math.sqrt(r()); g.push().move(x + w * 0.5 + Math.cos(a) * q * w * 0.5, 0.03 + r() * 0.04, z - d * 0.5 + Math.sin(a) * q * d * 0.45).rotY(r() * 3).box(0, 0, 0, 0.42, 0.03, 0.10, shade(hex('#d8bf74'), 0.85 + r() * 0.3)).pop(); }
  const tx = s.w / 2 - 0.65; // trough along the fence
  g.box(tx, 0.2, 0.4, 0.42, 0.05, 1.5, one(r, pal.wood)); for (const q of [-1, 1]) { g.box(tx + q * 0.2, 0.32, 0.4, 0.045, 0.24, 1.5, one(r, pal.wood)); g.box(tx, 0.32, 0.4 + q * 0.74, 0.42, 0.24, 0.045, one(r, pal.wood)); g.box(tx, 0.08, 0.4 + q * 0.5, 0.36, 0.2, 0.09, one(r, pal.wood)); }
  g.box(tx, 0.36, 0.4, 0.36, 0.02, 1.42, hex('#4f7f80'));
}

/** Low mound, a stone at its head, flowers when it is still tended. */
function grave(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, z = s.d / 2 - 0.12, old = s.wear, n = 9, m = 6;
  const p = (i: number, j: number): P3 => { const u = (i / n) * 2 - 1, v = (j / m) * 2 - 1; return [v * s.w * 0.5, -0.04 + (0.26 - old * 0.17) * Math.max(0, 1 - v * v) ** 0.7 * Math.max(0, 1 - u ** 4) ** 0.8, -0.12 + u * s.d * 0.42]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), mix(shade(hex('#6b5138'), 0.9 + r() * 0.2), shade(hex('#7f9a48'), 0.9 + r() * 0.2), clamp(old * 1.6 + (r() - 0.6) * 0.5, 0, 1)));
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.2832; g.rock(Math.cos(a) * s.w * 0.52, 0.02, -0.12 + Math.sin(a) * s.d * 0.44, 0.09 + r() * 0.04, 0.07, 0.09, i, one(r, pal.stone), MOSS, 0.2 + old * 0.5); }
  const c = old > 0.3 ? mix(one(r, pal.stone), MOSS, old * 0.35) : one(r, pal.stone), h = Math.max(0.55, s.h * 0.9);
  g.push().move(0, 0, z).rotX(-0.04 - old * 0.12).rotZ((r() - 0.5) * old * 0.3);
  g.box(0, h * 0.40, 0, s.w * 0.56, h * 0.9, 0.14, c);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI, R = s.w * 0.28, y = h * 0.85, q = (t: number, zz: number): P3 => [Math.cos(t) * R, y + Math.sin(t) * R * 0.7, zz]; g.tri([0, y, -0.07], q(b, -0.07), q(a, -0.07), c); g.tri([0, y, 0.07], q(a, 0.07), q(b, 0.07), c); g.quad(q(a, 0.07), q(a, -0.07), q(b, -0.07), q(b, 0.07), shade(c, 1.06)); }
  for (let i = 0; i < 3; i++) g.box((r() - 0.5) * 0.04, h * (0.72 - i * 0.13), -0.073, s.w * (0.34 - i * 0.06), 0.022, 0.006, shade(c, old > 0.5 ? 0.86 : 0.6));
  g.pop();
  for (let i = 0; i < Math.round((1 - old) * 9); i++) { const x = (r() - 0.5) * s.w * 0.5, zz = z - 0.24 - r() * 0.3, y = 0.12 + r() * 0.06; g.rod([x, 0.02, zz], [x, y, zz], 0.006, 0.006, 3, hex('#5c7d35')); g.blob(x, y + 0.02, zz, 0.035, 0.03, 0.035, i, [hex('#f1e9d2'), hex('#d98a5a'), hex('#c9a8c4')][i % 3], hex('#fff6e0'), 0.15); }
  k.eave = s.h;
}

/** Keeps what already stands below a height. */
function upTo(g: Geo, y: number): void {
  const keep: number[] = [], size: number[] = [];
  for (let i = 0; i < g.idx.length; i += 3) if (Math.max(g.pos[g.idx[i] * 3 + 1], g.pos[g.idx[i + 1] * 3 + 1], g.pos[g.idx[i + 2] * 3 + 1]) <= y) { keep.push(g.idx[i], g.idx[i + 1], g.idx[i + 2]); size.push(g.size[i / 3]); }
  g.idx = keep;
  g.size = size;
}

/** A small lean-to over the first door, on two posts. */
function porch(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const d = s.doors[0];
  if (!d) return;
  for (const g of [k.sides[d.side], k.roof]) {
    onWall(g, s, d.side, (_len, dir) => {
      const x = d.offset * dir, w = d.width + 1.3, deep = 1.25, y = Math.min(s.h - 0.05, 2.5), low = y - 0.42;
      if (g !== k.roof) {
        for (const q of [-1, 1]) {
          post(g, r, x + q * (w / 2 - 0.1), -deep, -0.2, low, 0.14, pal);
          g.beam([x + q * (w / 2 - 0.1), low - 0.45, -deep], [x + q * (w / 2 - 0.55), low - 0.04, -deep], 0.08, 0.09, one(r, pal.wood));
        }
        g.box(x, low, -deep, w, 0.14, 0.13, one(r, pal.wood));
        for (let i = 0; i < 4; i++) g.box(x - w / 2 + (i + 0.5) * (w / 4), -0.09, -0.62, w / 4 - 0.03, 0.12, 1.25, one(r, pal.stone));
      } else {
        const p = Math.atan2(y - low, deep), c = Math.cos(p), n = Math.sin(p);
        g.push().basis([1, 0, 0], [0, c, -n], [0, n, c], [x, low - 0.03, -deep - 0.25]);
        const run = (deep + 0.25) / c;
        g.box(0, -0.02, run / 2, w + 0.2, 0.04, run, one(r, pal.wood));
        tiles(g, r, w + 0.3, run, roofKind(s), s.wear);
        g.pop();
      }
    });
  }
}

/** Poles with a woven shade, the terrace village's answer to a porch. */
function pergola(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const d = s.doors[0];
  if (!d) return;
  onWall(k.sides[d.side], s, d.side, (len, dir) => {
    const g = k.sides[d.side], w = Math.min(len - 0.2, d.width + 2.4), deep = 1.7, y = Math.min(s.h - 0.1, 2.35);
    const x = clamp(d.offset * dir, -(len - w) / 2, (len - w) / 2);
    for (const q of [-1, 1]) g.rod([x + q * (w / 2 - 0.1), -0.3, -deep], [x + q * (w / 2 - 0.1), y, -deep], 0.055, 0.045, 6, one(r, pal.wood));
    g.rod([x - w / 2, y, -deep], [x + w / 2, y, -deep], 0.045, 0.045, 6, one(r, pal.wood));
    const n = Math.round(w / 0.13);
    for (let i = 0; i < n; i++) {
      if (r() < 0.06) continue;
      const px = x - w / 2 + (i + 0.5) * (w / n);
      g.beam([px, y + 0.06, 0.02], [px + (r() - 0.5) * 0.05, y + 0.05 + r() * 0.03, -deep - 0.12 - r() * 0.2], 0.075, 0.02, shade(hex('#c8ab6e'), 0.86 + r() * 0.26));
    }
    // A woven screen beside the doorway.
    const sx = x + (d.offset * dir > 0 ? -1 : 1) * (w / 2 - 0.15);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
      g.box(sx, 0.18 + i * 0.2, -deep + 0.14 + j * 0.3, 0.02 + ((i + j) % 2) * 0.022, 0.19, 0.29, shade(hex('#c2a262'), (i + j) % 2 ? 0.94 : 1.1));
    }
  });
}

function belltower(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, x = s.w / 2 - 0.25, z = s.d / 2 - 0.25;
  for (let i = 0; i < 3; i++) {
    const e = 0.75 - i * 0.28;
    g.box(0, -0.42 + i * 0.16, 0, s.w + e * 2, 0.17, s.d + e * 2, shade(one(r, pal.stone), 1 - (2 - i) * 0.05));
  }
  floor(g, s, r, pal, false);
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    stones(g, r, i * x - 0.34, i * x + 0.34, -0.1, 0.95, j * z - 0.34, j * z + 0.34, pal.stone, 0.34);
    g.box(i * x, (0.95 + s.h) / 2, j * z, 0.28, s.h - 0.95, 0.28, one(r, pal.wood));
  }
  for (const y of [s.h - 0.12, s.h * 0.52]) {
    for (const j of [-1, 1]) {
      if (y < s.h * 0.6 && j < 0) continue;
      g.box(0, y, j * z, s.w - 0.2, 0.22, 0.2, one(r, pal.wood));
    }
    for (const i of [-1, 1]) g.box(i * x, y, 0, 0.2, 0.22, s.d - 0.2, one(r, pal.wood));
  }
  g.box(0, s.h - 0.12, -z, s.w - 0.2, 0.22, 0.2, one(r, pal.wood));
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    g.beam([i * x, s.h - 1.1, j * z], [i * (x - 0.8), s.h - 0.2, j * z], 0.13, 0.15, one(r, pal.wood));
    g.beam([i * x, s.h - 1.1, j * z], [i * x, s.h - 0.2, j * (z - 0.8)], 0.13, 0.15, one(r, pal.wood));
  }
  g.box(0, s.h - 0.02, 0, s.w - 0.3, 0.24, 0.24, one(r, pal.wood));
  k.bell = [0, s.h - 0.14, 0];
  k.eave = s.h;
  k.rise = Math.min(2.4, s.w * 0.55);
  if (s.roof !== 'none') pyramid(k.roof, r, s.w, s.d, s.h + 0.06, k.rise, roofKind(s), pal, s.wear);
}

export function bellGeo(scale = 1): Geo {
  const g = new Geo();
  g.ex = 0.4;
  const b = [hex('#6d5a33'), hex('#8f7440'), hex('#a88a4c'), hex('#8b7a4c'), hex('#5f8a70')];
  g.scale(scale);
  g.lathe([[0.46, -0.92], [0.49, -0.86], [0.42, -0.74], [0.32, -0.45], [0.28, -0.22], [0.19, -0.08], [0, -0.03]], 14, b);
  g.lathe([[0.43, -0.92], [0.30, -0.45], [0.24, -0.2], [0, -0.1]], 14, hex('#4a3d25'), true);
  g.lathe([[0.43, -0.92], [0.46, -0.92]], 14, hex('#8f7440'));
  g.cylinder(0, -0.05, 0, 0.05, 0.05, 0.12, 6, hex('#4a3d25'));
  g.rod([0, -0.2, 0], [0, -0.86, 0], 0.018, 0.018, 5, hex('#3a3a3a'));
  g.blob(0, -0.9, 0, 0.075, 0.08, 0.075, 3, hex('#4a4a4a'), hex('#6a6a66'), 0.06);
  return g;
}

function well(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, R = Math.min(s.w, s.d) / 2 - 0.05, top = 0.78, n = 12;
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
    g.push().rotY(((i + (j % 2) * 0.5) / n) * Math.PI * 2).move(0, (j + 0.5) * (top / 3), -R + 0.12);
    g.box(0, 0, 0, (2 * Math.PI * R) / n - 0.02, top / 3 - 0.012, 0.25 + r() * 0.03, r() < 0.14 ? mix(one(r, pal.stone), MOSS, 0.5) : one(r, pal.stone));
    g.pop();
  }
  g.cylinder(0, -0.6, 0, R + 0.2, R + 0.12, 0.62, n, shade(pal.stone[1], 0.85), null);
  g.ex = 0;
  g.cylinder(0, 0.2, 0, R - 0.2, R - 0.2, 0.02, 12, hex('#1d3a40'), hex('#2c5a60'));
  g.ex = 1;
  const h = Math.max(1.9, s.h);
  for (const q of [-1, 1]) g.box(q * (R - 0.02), h / 2, 0, 0.13, h, 0.13, one(r, pal.wood));
  g.rod([-R, h - 0.62, 0], [R, h - 0.62, 0], 0.07, 0.07, 8, one(r, pal.wood));
  g.rod([-0.16, h - 0.62, 0], [0.16, h - 0.62, 0], 0.105, 0.105, 9, hex('#b79c6b'));
  g.rod([0.05, h - 0.68, 0], [0.05, top + 0.32, 0], 0.014, 0.014, 4, hex('#b79c6b'));
  g.cylinder(0.05, top + 0.04, 0, 0.11, 0.14, 0.24, 8, one(r, pal.wood), hex('#3a2a1c'));
  g.rod([R, h - 0.62, 0], [R + 0.18, h - 0.62, 0], 0.025, 0.025, 5, IRON);
  g.rod([R + 0.18, h - 0.62, 0], [R + 0.18, h - 0.86, 0], 0.022, 0.022, 5, IRON);
  k.eave = h;
  k.rise = 0.6;
  if (s.roof !== 'none') gable(k.roof, r, R * 2 + 0.1, R * 1.5, h, 0.62, roofKind(s), pal, { ...s, wall: 'open', style: 'terrace' }, undefined, true);
}

function fence(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, h = clamp(s.h || 1, 0.6, 1.6);
  const line = (a: P3, b: P3, side: number): void => {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(L / 1.35));
    const at = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t];
    const gap = (t: number): boolean => s.doors.some((d) => d.side === side && Math.abs((t - 0.5) * L - d.offset) < d.width / 2);
    for (let i = 0; i <= n; i++) {
      const p = at(i / n), hh = h + r() * 0.1;
      g.push().move(p[0], 0, p[2]).rotZ((r() - 0.5) * 0.05).rotX((r() - 0.5) * 0.05);
      if (s.style === 'terrace') g.rod([0, -0.4, 0], [0, hh, 0], 0.05, 0.04, 6, one(r, pal.wood));
      else {
        g.box(0, hh / 2 - 0.2, 0, 0.13, hh + 0.4, 0.13, one(r, pal.wood));
        g.box(0, hh + 0.025, 0, 0.16, 0.05, 0.16, shade(one(r, pal.wood), 1.1));
      }
      g.pop();
    }
    for (let i = 0; i < n; i++) {
      if (gap((i + 0.5) / n)) continue;
      const p = at(i / n), q = at((i + 1) / n);
      if (s.style === 'terrace') {
        for (let j = 0; j < 6; j++) {
          const y = 0.1 + j * (h / 6.4);
          g.beam([p[0], y, p[2]], [q[0], y + (r() - 0.5) * 0.04, q[2]], 0.03, h / 7.5, shade(hex('#bfa063'), 0.85 + r() * 0.3));
        }
      } else {
        for (const y of [h * 0.42, h * 0.82]) g.beam([p[0], y + (r() - 0.5) * 0.05, p[2]], [q[0], y + (r() - 0.5) * 0.05, q[2]], 0.05, 0.12, one(r, pal.wood));
      }
    }
  };
  const x = s.w / 2, z = s.d / 2;
  if (s.d < 0.7) line([-x, 0, 0], [x, 0, 0], 0);
  else if (s.w < 0.7) line([0, 0, -z], [0, 0, z], 1);
  else {
    line([-x, 0, -z], [x, 0, -z], 0);
    line([x, 0, -z], [x, 0, z], 1);
    line([-x, 0, z], [x, 0, z], 2);
    line([-x, 0, -z], [-x, 0, z], 3);
  }
}

function pier(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, along = s.d >= s.w, L = along ? s.d : s.w, W = along ? s.w : s.d;
  g.push();
  if (!along) g.rotY(Math.PI / 2);
  const n = Math.max(2, Math.round(L / 0.3));
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (i + 0.5) * (L / n);
    g.push().move((r() - 0.5) * 0.06, -0.03, z).rotY((r() - 0.5) * 0.03);
    g.box(0, 0, 0, W + (r() - 0.5) * 0.12, 0.06, L / n - 0.025, one(r, GREY));
    g.pop();
  }
  const m = Math.max(1, Math.round(L / 2.4));
  for (let i = 0; i <= m; i++) for (const q of [-1, 1]) {
    const z = -L / 2 + 0.15 + (i * (L - 0.3)) / m;
    const up = i % 2 === 0 ? 0.55 : -0.05;
    g.rod([q * (W / 2 - 0.08), -4, z], [q * (W / 2 - 0.08), up, z], 0.13, 0.11, 7, one(r, pal.wood), hex('#b08a5a'));
    if (i % 2 === 0) g.rod([q * (W / 2 - 0.08), 0.28, z], [q * (W / 2 - 0.08), 0.38, z], 0.135, 0.135, 7, hex('#c4a873'));
  }
  for (const q of [-1, 1]) g.box(q * (W / 2 - 0.2), -0.15, 0, 0.14, 0.18, L, one(r, pal.wood));
  g.pop();
}

function banner(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, h = Math.max(2.4, s.h);
  g.box(0, 0.08, 0, 0.5, 0.3, 0.5, one(r, pal.stone));
  g.box(0, h / 2, 0, 0.13, h, 0.13, one(r, pal.wood));
  g.beam([-0.16, h - 0.22, 0], [1.05, h - 0.18, 0], 0.09, 0.09, one(r, pal.wood));
  g.beam([0.05, h - 0.62, 0], [0.42, h - 0.24, 0], 0.06, 0.07, one(r, pal.wood));
  g.cylinder(0, h, 0, 0.09, 0, 0.16, 5, one(r, pal.wood));
  // Cloth hangs from the arm; the foliage material sways it from the ground up, so it is built separately.
  const c = k.cloth, top = h - 0.27, W = 0.78, H = Math.min(1.5, h * 0.45), x0 = 0.18;
  const base = s.style === 'pine' ? hex('#e6dcc3') : s.style === 'terrace' ? hex('#d9b46a') : hex('#a79f8c');
  const mark = s.style === 'pine' ? hex('#354f40') : s.style === 'terrace' ? hex('#35648a') : hex('#6b6a60');
  const rows = 6;
  const bow = (v: number): number => Math.sin(v * 2.6) * 0.05;
  for (let i = 0; i < rows; i++) {
    const a = i / rows, b = (i + 1) / rows;
    const col = i >= 4 && s.style !== 'ruin' ? (i === 4 ? mark : mix(base, mark, 0.35)) : shade(base, 1 - i * 0.012);
    const fray = s.style === 'ruin' && i === rows - 1 ? 0.12 : 0;
    c.leaf([[x0, top - H * a, bow(a)], [x0, top - H * b, bow(b)], [x0 + W, top - H * (b - fray), bow(b) * 1.6], [x0 + W, top - H * a, bow(a) * 1.6]], col);
  }
  const mx = x0 + W / 2, my = top - H * 0.36;
  for (const z of [-0.035, 0.09]) {
    if (s.style === 'pine') for (let i = 0; i < 3; i++) {
      const w = 0.13 + i * 0.055, y = my + 0.13 - i * 0.12;
      c.leaf([[mx - w, y - 0.14, z], [mx + w, y - 0.14, z], [mx, y + 0.07, z]], mark);
    } else if (s.style === 'terrace') for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      c.leaf([[mx, my, z], [mx + Math.cos(a - 0.4) * 0.12, my + Math.sin(a - 0.4) * 0.12, z], [mx + Math.cos(a) * 0.2, my + Math.sin(a) * 0.2, z], [mx + Math.cos(a + 0.4) * 0.12, my + Math.sin(a + 0.4) * 0.12, z]], mark);
    } else c.leaf([[mx - 0.12, my - 0.12, z], [mx + 0.1, my - 0.1, z], [mx + 0.12, my + 0.12, z], [mx - 0.1, my + 0.1, z]], mark);
  }
  k.eave = h;
}

/** Courses of old blocks that fall away towards a broken edge. */
function ruinWall(g: Geo, r: Rand, L: number, H: number, thick: number, wear: number, pal: Palette, holes: Hole[] = []): void {
  const rh = 0.42, rows = Math.max(1, Math.round(H / rh));
  const ph = r() * 9, dip = r() * 0.8 - 0.4;
  const top = (x: number): number => {
    const u = x / L;
    const bite = Math.max(0, 1 - Math.abs(u - dip) / 0.28) * wear * 0.9;
    return H * clamp(1 - wear * 0.45 - bite + Math.sin(u * 9 + ph) * 0.10 * wear + Math.sin(u * 23 + ph) * 0.05, 0.14, 1);
  };
  for (let j = 0; j < rows; j++) {
    let x = -L / 2 + (j % 2 ? 0.28 : 0);
    if (j % 2) x -= 0.28;
    while (x < L / 2 - 0.02) {
      let w = Math.min(L / 2 - x, 0.45 + r() * 0.45);
      if (L / 2 - x - w < 0.2) w = L / 2 - x;
      const m = x + w / 2, y = (j + 0.5) * rh;
      x += w;
      if (y > top(m)) continue;
      if (holes.some((h) => m > h.a - 0.05 && m < h.b + 0.05 && y > h.y0 && y < h.y1)) continue;
      const edge = y + rh > top(m);
      let c = one(r, pal.stone);
      if (r() < (edge ? 0.55 : 0.16) + wear * 0.12) c = mix(c, r() < 0.8 ? MOSS : LICHEN, 0.62);
      g.push().move(m, y, 0).rotY((r() - 0.5) * 0.03 * (edge ? 3 : 1)).rotZ(edge ? (r() - 0.5) * 0.1 : 0);
      g.box(0, 0, 0, w - 0.02, rh - 0.018, thick * (0.94 + r() * 0.1), c);
      // The same small diamond appears on the oldest blocks: repeated careful work, now worn.
      if (!edge && j === 2 && r() < 0.35) {
        for (const q of [-1, 1]) g.push().move(0, 0, q * thick * 0.5).rotZ(Math.PI / 4).box(0, 0, 0, 0.15, 0.15, 0.06, shade(c, 0.8)).pop();
      }
      if (edge && r() < 0.3) g.blob(0, rh * 0.55, 0, w * 0.35, 0.11, thick * 0.4, Math.floor(r() * 999), hex('#5f7a35'), hex('#86a048'), 0.3);
      g.pop();
    }
  }
  // Fallen stones at the foot.
  for (let i = 0; i < 2 + wear * L * 0.9; i++) {
    const s = 0.14 + r() * 0.24;
    g.push().move((r() - 0.5) * L, s * 0.35, (r() < 0.5 ? -1 : 1) * (thick * 0.6 + r() * 0.8)).rotY(r() * 3).rotX((r() - 0.5) * 0.6);
    g.box(0, 0, 0, s * 1.6, s, s * 1.2, r() < 0.4 ? mix(one(r, pal.stone), MOSS, 0.5) : one(r, pal.stone));
    g.pop();
  }
}

function ruin(k: Kit, s: StructureView, r: Rand, pal: Palette): void {
  const g = k.body, wear = Math.max(0.25, s.wear);
  if (s.kind === 'ruin_wall') {
    g.push();
    if (s.d > s.w) g.rotY(Math.PI / 2);
    ruinWall(g, r, Math.max(s.w, s.d), s.h, clamp(Math.min(s.w, s.d), 0.4, 1.2), wear, pal);
    g.pop();
    return;
  }
  floor(g, s, r, pal, false);
  for (let i = 0; i < 4; i++) {
    onWall(g, s, i, (len, dir) => {
      g.push().move(0, 0, 0.3);
      ruinWall(g, r, len, s.h * (s.kind === 'ruin_tower' ? 0.75 + 0.25 * r() : 1), 0.55, clamp(wear * (0.7 + r() * 0.6), 0, 1), pal, holesOf(s, i, len, dir));
      g.pop();
    });
  }
  if (s.kind === 'ruin_hall') {
    // Two rows of broken columns with fluted drums.
    const n = Math.max(2, Math.round(Math.max(s.w, s.d) / 2.6)), long = s.w >= s.d;
    for (let i = 0; i < n; i++) for (const q of [-1, 1]) {
      const a = ((i + 0.5) / n - 0.5) * Math.max(s.w, s.d), b = q * Math.min(s.w, s.d) * 0.24;
      const h = s.h * clamp(0.25 + r() * 0.8, 0.2, 1);
      const x = long ? a : b, z = long ? b : a;
      g.box(x, 0.1, z, 0.85, 0.2, 0.85, one(r, pal.stone));
      for (let y = 0.2; y < h; y += 0.55) g.cylinder(x + (r() - 0.5) * 0.03, y, z + (r() - 0.5) * 0.03, 0.31, 0.3, Math.min(0.54, h - y), 9, r() < 0.2 ? mix(one(r, pal.stone), MOSS, 0.5) : one(r, pal.stone));
    }
  }
  if (s.kind === 'ruin_tower') {
    // Stubs of a stair that once wound up the inside.
    const R = Math.min(s.w, s.d) / 2 - 0.75;
    for (let i = 0; i < 16; i++) {
      const a = i * 0.42, y = 0.2 + i * 0.24;
      if (y > s.h * 0.75 || r() < 0.15) continue;
      g.push().rotY(a).move(0, y, -R).box(0, 0, 0, 0.55, 0.13, 0.85, one(r, pal.stone)).pop();
    }
  }
  for (let i = 0; i < 5; i++) ivy(g, r, (r() - 0.5) * s.w * 0.8, (r() < 0.5 ? -1 : 1) * (s.d / 2 + 0.02), s.h * (0.3 + r() * 0.35), 0);
  k.eave = s.h * 0.4;
  if (s.roof !== 'none') {
    const long = s.w >= s.d;
    const bite = r() * 0.4 - 0.2;
    k.roof.push();
    if (!long) k.roof.rotY(Math.PI / 2);
    k.rise = gable(k.roof, r, long ? s.w : s.d, long ? s.d : s.w, s.h, 0.6, roofKind(s), pal, { ...s, wall: 'open' }, (u, v) => Math.abs(u - bite) < 0.18 + wear * 0.3 + Math.sin(v * 13 + u * 31) * 0.05, true);
    k.roof.pop();
  }
}

export function buildKit(s: StructureView): Kit {
  const k: Kit = { body: new Geo(), sides: [new Geo(), new Geo(), new Geo(), new Geo()], sails: null, roof: new Geo(), cloth: new Geo(), chimney: null, bell: null, decks: [], flags: [], moving: null, eave: s.h, rise: 0 };
  const r = rng(seedOf(s.id));
  const pal = palette(s);
  if (s.kind === 'building') { if (s.plan) houseKit(k, s, r); return k; }
  if (castleKit(k, s, r, pal)) return k;
  switch (s.kind) {
    case 'belltower': belltower(k, s, r, pal); break;
    case 'well': well(k, s, r, pal); break;
    case 'fence': fence(k, s, r, pal); break;
    case 'pier': pier(k, s, r, pal); break;
    case 'banner': banner(k, s, r, pal); break;
    case 'ruin_wall': case 'ruin_hall': case 'ruin_tower': ruin(k, s, r, pal); break;
    case 'mill': mill(k, s, r, pal); break;
    case 'shrine': shrine(k, s, r, pal); break;
    case 'pen': pen(k, s, r, pal); break;
    case 'grave': grave(k, s, r, pal); break;
    case 'loft': {
      // A raised store on posts, with a ladder to its first door.
      const lift = 1.5;
      for (const i of [-1, 1]) for (const j of [-1, 1]) post(k.body, r, i * (s.w / 2 - 0.2), j * (s.d / 2 - 0.2), -lift, 0, 0.2, pal);
      building(k, s, r, pal);
      const d = s.doors[0];
      if (d) onWall(k.body, s, d.side, (_l, dir) => {
        const x = d.offset * dir;
        for (const q of [-1, 1]) k.body.beam([x + q * 0.24, -lift, -1.15], [x + q * 0.24, 0.05, -0.2], 0.05, 0.08, one(r, pal.wood));
        for (let i = 1; i < 6; i++) k.body.box(x, -lift + i * 0.26, -1.15 + i * 0.16, 0.5, 0.035, 0.06, one(r, pal.wood));
      });
      break;
    }
    default: building(k, s, r, pal);
  }
  hallow(k, s);
  if (s.built !== undefined && s.built < 1 && RISES.has(s.kind)) {
    // Everything without rooms simply grows out of the ground.
    const top = Math.max(0.12, (s.h + k.rise + 0.4) * s.built);
    for (const g of [k.body, k.roof, k.cloth]) upTo(g, top);
    k.bell = null;
    if (s.kind !== 'grave' && s.kind !== 'pier') site(k, s, r, pal);
  }
  return k;
}

/** Door leaf hung at the origin, opening along +x, 0.05 thick. */
export function doorGeo(width: number, height: number, style: StructureView['style'], locked: boolean, seed: number): Geo {
  const g = new Geo();
  const r = rng(seed);
  g.ex = 0.3;
  const list = style === 'terrace' ? PALE : style === 'ruin' ? GREY : WOOD;
  const n = Math.max(3, Math.round(width / 0.2)), w = width / n;
  for (let i = 0; i < n; i++) g.box(w * (i + 0.5), height / 2, 0, w - 0.01, height - 0.02, 0.045, shade(one(r, list), style === 'terrace' ? 0.95 : 0.86));
  for (const y of [height * 0.2, height * 0.8]) {
    g.box(width * 0.45, y, -0.03, width * 0.84, 0.055, 0.02, IRON);
    g.box(width * 0.45, y, 0.03, width * 0.84, 0.055, 0.02, IRON);
  }
  g.box(width - 0.12, height * 0.48, -0.05, 0.03, 0.16, 0.05, hex('#8a7340'));
  g.box(width - 0.12, height * 0.48, 0.05, 0.03, 0.16, 0.05, hex('#8a7340'));
  if (locked) {
    g.box(width * 0.5, height * 0.52, -0.055, width * 0.95, 0.09, 0.035, IRON);
    g.box(width - 0.24, height * 0.50, -0.09, 0.13, 0.15, 0.05, hex('#a88a4c'));
  }
  return g;
}

const NONE: ReadonlySet<number> = new Set();
/** Glass of every window, one quad each side. */
export function paneGeo(s: StructureView, lit: boolean, gone = 0, away: ReadonlySet<number> = NONE): Geo {
  const g = new Geo();
  g.ex = 0;
  if (s.kind === 'building') { if (s.plan) housePanes(g, s, lit, away); return g; }
  if (GREAT.has(s.kind) && s.kind !== 'stable') { castlePanes(g, s, lit, gone); return g; }
  if (s.wall === 'open' || s.kind.startsWith('ruin') || (s.built ?? 1) < 0.9) return g;
  if (stained(g, s, lit, gone, Math.min(SILL, s.h * 0.45), Math.min(HEAD, s.h - 0.2), PANE)) return g;
  s.windows.forEach((w, i) => {
    if (w.lit !== lit || gone & (1 << w.side)) return;
    onWall(g, s, w.side, (len, dir) => {
      const x = clamp(w.offset * dir, -(len / 2 - 0.2 - PANE / 2), len / 2 - 0.2 - PANE / 2);
      const y0 = Math.min(SILL, s.h * 0.45), y1 = Math.min(HEAD, s.h - 0.2);
      const c: RGB = lit ? [1, 0.80 - (i % 3) * 0.03, 0.46] : [0.25, 0.33, 0.36];
      const low: RGB = lit ? [1, 0.68, 0.32] : [0.18, 0.24, 0.27];
      g.leaf([[x - PANE / 2, y1, 0.1], [x + PANE / 2, y1, 0.1], [x + PANE / 2, y0, 0.1], [x - PANE / 2, y0, 0.1]], [c, c, low, low]);
    });
  });
  return g;
}

/** What lit windows throw on the ground outside, and a breath of light around each. */
export function poolGeo(s: StructureView): Geo {
  const g = new Geo(), fresh = (i: number): number[] => [...new Set(g.idx.slice(i))].sort((a, b) => a - b);
  const cast = (x: number, half: number, y: number): void => {
    const c: RGB = [1, 0.62, 0.28];
    const strip = (a: P3, b: P3, d: P3, e: P3, from: number, to: number): void => { const i = g.idx.length; g.poly([a, b, d, e], c); const v = [from, from, to, to]; fresh(i).forEach((q, n) => { g.col[q * 4 + 3] = v[n % 4]; }); };
    const at = (u: number, v: number): P3 => [x + u * (half + v * 0.55), 0.11, -0.35 - v * 2.4], power = [0.10, 0.62, 0.52, 0.30, 0];
    for (let j = 0; j < 4; j++) {
      const v0 = [0, 0.12, 0.4, 0.7][j], v1 = [0.12, 0.4, 0.7, 1][j];
      strip(at(-1, v0), at(1, v0), at(1, v1), at(-1, v1), power[j], power[j + 1]);
      for (const q of [-1, 1]) { const a = at(q, v0), b = at(q, v1), i = g.idx.length; g.poly([a, b, [b[0] + q * 0.45, 0.11, b[2]], [a[0] + q * 0.3, 0.11, a[2]]], c); const p = [power[j], power[j + 1], 0, 0]; fresh(i).forEach((e, n) => { g.col[e * 4 + 3] = p[n % 4]; }); }
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832, k = g.idx.length; g.poly([[x, y, -0.2], [x + Math.cos(a) * 0.95, y + Math.sin(a) * 0.95, -0.2], [x + Math.cos(b) * 0.95, y + Math.sin(b) * 0.95, -0.2]], c); fresh(k).forEach((e, n) => { g.col[e * 4 + 3] = n % 3 ? 0 : 0.42; }); }
  };
  if (s.kind === 'building') { if (s.plan) litWindows(g, s, cast); return g; }
  if (s.wall === 'open' || s.kind.startsWith('ruin') || (s.built ?? 1) < 1 || (GREAT.has(s.kind) && s.kind !== 'stable')) return g;
  for (const w of s.windows) if (w.lit) onWall(g, s, w.side, (len, dir) => cast(clamp(w.offset * dir, -(len / 2 - 0.2 - PANE / 2), len / 2 - 0.2 - PANE / 2), 0.42, (Math.min(SILL, s.h * 0.45) + Math.min(HEAD, s.h - 0.2)) / 2));
  return g;
}

export { DOOR_H, chimney, onWall, stones, tiles, wattle, T as WALL };
