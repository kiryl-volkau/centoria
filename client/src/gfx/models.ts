import type { FoodLook, Material, Shape, ThingModel, ThingView } from '../../../shared/scene.ts';
import type { Worked } from '../../../shared/cuts.ts';
import { layCrest } from './crest.ts';
import { frame, frotX, frotY, frotZ, fset, type Frame } from './frame.ts';
import { clamp, Geo, hex, hsl, mix, rng, shade, type P3, type RGB } from './geo.ts';
import { bellGeo } from './kit.ts';
import { ACROSS, facets } from '../../../shared/cuts.ts';

export const MATERIAL: Record<Material, RGB> = {
  pine: hex('#c99a60'), driftwood: hex('#b3a893'), fiber: hex('#c9b27c'), cloth: hex('#d9cbae'), stone: hex('#8f9193'), clay: hex('#a8694a'),
  fired_clay: hex('#b9603e'), copper: hex('#c8794a'), iron: hex('#62676c'), bronze: hex('#ab8740'), paper: hex('#ede3cb'), leather: hex('#7c5235'),
  glass: hex('#a9cfcb'), food: hex('#d6a75a'), plastic: hex('#dcd4bd'), sand: hex('#dcc08d'), water: hex('#3c8b8c'), ash: hex('#8a8681'), resin: hex('#c98a2e'),
};
const DARK = hex('#33291f');
const IRON = MATERIAL.iron;
const LEAF = hex('#6d8f3c');
const PAPER = MATERIAL.paper;

/** A piece that moves or glows with the thing's state. pose returns false to hide it. */
export interface Part { geo: Geo; mat: 'solid' | 'glow'; pose: (v: ThingView, time: number, out: Frame, live?: { draw: Frame; angle: number; ridden: number; guest: number; pull: number; nock: boolean; fly: number }) => boolean }
export interface Model {
  geo: Geo | null;
  parts: Part[];
  /** Images of the canonical axes in the thing's own frame. Canonical x is the long axis or handle, y is up. */
  canon: Frame;
  /** Canonical size. */
  size: P3;
  /** Set when one unit geometry is stretched to size. */
  stretch: boolean;
  /** How a hand takes it. */
  grip: 'handle' | 'flat' | 'body';
  glow: { at: P3; color: RGB; power: number } | null;
}

export function boundsOf(s: Shape): P3 {
  if (s.type === 'box') return s.size;
  if (s.type === 'cylinder') return [s.length, s.radius * 2, s.radius * 2];
  return [s.radius * 2, s.radius * 2, s.radius * 2];
}

function upright(s: Shape): { size: P3; canon: Frame } {
  const canon = frame();
  if (s.type !== 'cylinder') return { size: boundsOf(s), canon };
  // A cylinder lies along x in its own frame, so canonical up is +x there.
  canon.set([0, -1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0]);
  return { size: [s.radius * 2, s.length, s.radius * 2], canon };
}
function lengthwise(s: Shape): { size: P3; canon: Frame } {
  const b = boundsOf(s);
  const order = [0, 1, 2].sort((p, q) => b[q] - b[p]);
  const canon = frame();
  canon.fill(0);
  canon[order[0]] = 1;
  canon[3 + order[1]] = 1;
  const even = (order[1] - order[0] + 3) % 3 === 1;
  canon[6 + order[2]] = even ? 1 : -1;
  return { size: [b[order[0]], b[order[1]], b[order[2]]], canon };
}

/** Every shape that tools made is of its own, so its model is dropped with the last thing that has it. */
export const WORKED = 'worked|';
const PLAIN = new Set<ThingModel>(['part', 'plank', 'offcut', 'log', 'firewood']);
const HANDLED = new Set<ThingModel>(['axe', 'knife', 'handsaw', 'hammer', 'spade', 'hoe', 'needle', 'key', 'lever', 'seal', 'ruler', 'broom', 'fishing_rod', 'flute', 'lute', 'harp', 'horn', 'fiddle', 'handdrum', 'handbell', 'sword', 'spear', 'club', 'arrow']);
const LONG = new Set<ThingModel>([...HANDLED, 'bow', 'shield', 'rope', 'wire', 'fastener', 'resonator', 'sheet', 'plaque', 'relief', 'doll', 'fish']);
const HUED = new Set<ThingModel>(['cloth', 'book', 'register', 'jar', 'box', 'chest', 'basket', 'doll', 'blanket', 'cot', 'bed', 'fish', 'shield']);

export function modelKey(v: ThingView): string {
  const b = boundsOf(v.shape);
  if (v.heap) return `heap|${v.heap.sort}|${v.heap.tint}|${Math.min(6, Math.ceil(Math.log2(v.heap.n + 1)))}|${Math.round(b[0] * 100)}`;
  if (PLAIN.has(v.model) && v.shape.type === 'box' && v.shape.worked) return `${WORKED}${v.material}|${v.shape.worked.h}`;
  if (PLAIN.has(v.model)) return `${v.shape.type}|${v.material}|${v.model === 'log' || v.model === 'firewood' ? 'bark' : ''}`;
  const q = (n: number): number => Math.round(n * 100);
  const fill = v.state?.fill === undefined ? '' : Math.round(v.state.fill * 6);
  const arms = v.crest ? v.crest.field + v.crest.charge + v.crest.sign : '';
  return `${v.model}|${arms}${v.shape.type}|${q(b[0])},${q(b[1])},${q(b[2])}|${v.material}|${HUED.has(v.model) ? Math.floor(v.tint * 7) : ''}|${fill}${v.food ? '|' + v.food : ''}`;
}

function unit(v: ThingView): Geo {
  const g = new Geo();
  g.ex = 0.5;
  const c = MATERIAL[v.material];
  const wood = v.material === 'pine' || v.material === 'driftwood';
  if (v.shape.type === 'sphere') { g.blob(0, 0, 0, 0.5, 0.5, 0.5, 11, shade(c, 0.9), shade(c, 1.08), 0.02, true); return g; }
  if (v.shape.type === 'cylinder') {
    const bark = v.model === 'log' || v.model === 'firewood';
    const side = bark ? hex('#6a4a31') : c;
    const seg = 12;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const k = shade(side, bark ? 0.86 + ((i * 7) % 5) * 0.07 : 0.97 + (i % 2) * 0.05);
      g.quad([-0.5, Math.sin(a) / 2, Math.cos(a) / 2], [0.5, Math.sin(a) / 2, Math.cos(a) / 2], [0.5, Math.sin(b) / 2, Math.cos(b) / 2], [-0.5, Math.sin(b) / 2, Math.cos(b) / 2], k);
      for (const [r0, r1, cc] of wood ? [[0, 0.17, hex('#b98a52')], [0.17, 0.33, hex('#dcb47a')], [0.33, 0.5, hex('#c99f66')]] as [number, number, RGB][] : [[0, 0.5, shade(c, 1.05)]] as [number, number, RGB][]) {
        const p = (x: number, r: number, t: number): P3 => [x, Math.sin(t) * r, Math.cos(t) * r];
        if (r0 === 0) { g.tri(p(0.5, 0, a), p(0.5, r1, b), p(0.5, r1, a), cc); g.tri(p(-0.5, 0, a), p(-0.5, r1, a), p(-0.5, r1, b), cc); }
        else { g.quad(p(0.5, r0, a), p(0.5, r0, b), p(0.5, r1, b), p(0.5, r1, a), cc); g.quad(p(-0.5, r0, a), p(-0.5, r1, a), p(-0.5, r1, b), p(-0.5, r0, b), cc); }
      }
    }
    return g;
  }
  if (v.model === 'firewood') {
    // A stack of split logs, whatever the size of the bundle.
    const q = rng(5), bark = hex('#6a4a31');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j % 2); i++) {
      const z = (i - 1 + (j % 2) * 0.5) * 0.33, y = -0.34 + j * 0.33, e = 0.46 + q() * 0.04, t = q() * 6.28, n = 7;
      const at = (k: number, x: number): P3 => [x, y + Math.sin(t + (k / n) * 6.2832) * 0.168, z + Math.cos(t + (k / n) * 6.2832) * 0.168];
      for (let k = 0; k < n; k++) { const flat = k < 2; g.quad(at(k, -e), at(k, e), at(k + 1, e), at(k + 1, -e), flat ? shade(hex('#d3a467'), 0.94 + q() * 0.1) : shade(bark, 0.8 + q() * 0.4)); }
      g.poly(Array.from({ length: n }, (_, k) => at(n - k, e)), hex('#dcb47a')); g.poly(Array.from({ length: n }, (_, k) => at(k, -e)), hex('#dcb47a'));
    }
    return g;
  }
  if (!wood) { g.box(0, 0, 0, 1, 1, 1, c); return g; }
  // Grain: long strips of slightly different tone, pale end grain.
  const tones = [1.03, 0.95, 1.06, 0.98];
  for (let i = 0; i < 4; i++) {
    const a = -0.5 + i * 0.25, cc = shade(c, tones[i]);
    g.box(0, 0, a + 0.125, 1, 1, 0.25, cc, i === 0 ? 'Z' : i === 3 ? 'z' : 'zZ', shade(mix(c, hex('#ecd3a2'), 0.5), tones[3 - i]));
  }
  return g;
}

/** The surfaces the tools left, in the same places where the world has them. */
function hewn(size: P3, worked: Worked, material: Material, canon: Frame): Geo {
  const g = new Geo(), c = MATERIAL[material], wood = material === 'pine' || material === 'driftwood', bark = hex('#6a4a31'), pale = mix(c, hex('#ecd3a2'), 0.5), own = (p: P3): P3 => [p[0] * canon[0] + p[1] * canon[1] + p[2] * canon[2], p[0] * canon[3] + p[1] * canon[4] + p[2] * canon[5], p[0] * canon[6] + p[1] * canon[7] + p[2] * canon[8]];
  const long = size[0] >= size[1] && size[0] >= size[2] ? 0 : size[2] > size[1] ? 2 : 1; g.ex = 0.5;
  for (const f of facets([size[0], size[1], size[2]], worked.cuts)) {
    const cut = f.of < 0 ? undefined : worked.cuts[f.of], end = wood && Math.abs(f.n[long]) > 0.9, inside = cut?.k === 'mill' || cut?.k === 'bore', raw = cut?.k === 'turn' && cut.grown && !end;
    g.poly(f.p.map(own), raw ? shade(bark, 0.92 + ((f.p[0][1] * 40 + f.p[0][2] * 23) % 1) * 0.08) : shade(end ? pale : c, inside ? 0.8 : cut ? 1.05 : 1));
  }
  // Grooves are drawn as dark strips a hair above the surface.
  for (const l of worked.cuts) if (l.k === 'line') { const [i, j] = ACROSS[l.a], dark = shade(c, 0.36), lift = l.z + l.s * 0.0007, at = (u: number, v: number): P3 => { const o: [number, number, number] = [0, 0, 0]; o[i] = u; o[j] = v; o[l.a] = lift; return own(o); }, hand = (l.a === 1 ? -1 : 1) * l.s;
    for (const p of l.l) for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], n = Math.hypot(dx, dy) || 1, ex = (dx / n) * l.w * 0.4, ey = (dy / n) * l.w * 0.4, px = (-dy / n) * l.w * 0.5, py = (dx / n) * l.w * 0.5, q = [at(p[k] - ex - px, p[k + 1] - ey - py), at(p[k + 2] + ex - px, p[k + 3] + ey - py), at(p[k + 2] + ex + px, p[k + 3] + ey + py), at(p[k] - ex + px, p[k + 1] - ey + py)]; g.poly(hand > 0 ? q : q.reverse(), dark); } }
  return g;
}

const hidden = (out: Frame): boolean => { fset(out); return false; };
/** A bow bends about its grip. How deep it is, from the grip to the string at rest. */
export const bowDepth = (s: P3): number => Math.max(s[1], s[0] * 0.13);

/** Two-edged blade along x with a ridge down the middle. wide says where it is widest, 0 at the hilt to 1 at the point. */
function blade(g: Geo, x0: number, x1: number, half: number, thick: number, c: RGB, wide = 0, root = 1): void {
  const xm = x0 + (x1 - x0) * wide, xt = Math.max(xm, x1 - half * 3.4), at: [number, number][] = wide > 0 ? [[x0, half * root], [xm, half], [x1, 0]] : [[x0, half], [xt, half * 0.84], [x1, 0]];
  for (const z of [-1, 1]) for (const y of [-1, 1]) for (let i = 0; i < 2; i++) {
    const [a, p] = at[i], [b, q] = at[i + 1], tone = shade(c, y * z > 0 ? 1.12 : 0.80);
    g.leaf(q > 0 ? [[a, 0, z * thick], [b, 0, z * thick], [b, y * q, 0], [a, y * p, 0]] : [[a, 0, z * thick], [b, 0, 0], [a, y * p, 0]], tone);
  }
}
/** Shaft, head and three feathers along x. The point is at x1. */
function dart(g: Geo, x0: number, x1: number, y: number, z: number, rad: number, metal: RGB, feather: RGB): void {
  g.rod([x0, y, z], [x1 - 0.03, y, z], rad, rad, 5, hex('#cfa96e'), hex('#5a4030'));
  g.push().move(x1 - 0.055, y, z); blade(g, 0, 0.055, rad * 2.6, rad * 1.1, metal, 0.3, 0.5); g.pop();
  for (let i = 0; i < 3; i++) { g.push().move(x0, y, z).rotX(i * 2.094 + 0.5); g.leaf([[0.012, rad, 0], [0.14, rad, 0], [0.10, rad + 0.017, 0], [0.002, rad + 0.022, 0]], i ? feather : hex('#efe6d2')); g.pop(); }
}

/** Small things in a heap, each of them as it is: shells, beads and coins as little rounds, rings with their hole, salt as cakes, furs one on the other. However many there are, some dozens are drawn. */
function heaped(o: NonNullable<ThingView['heap']>, size: P3): Geo {
  const g = new Geo(), c = shade(hex('#' + o.tint.toString(16).padStart(6, '0')), 1.12), r = rng(o.n * 13 + o.sort.length), R = size[0] / 2, H = size[1], many = Math.min(44, o.n); g.ex = 0.4;
  for (let i = 0; i < many; i++) {
    const a = r() * 6.283, q = many === 1 ? 0 : Math.sqrt(r()) * R, up = many < 6 ? 0 : (1 - q / R) * H * r(), k = shade(c, 0.86 + r() * 0.3), tilt = up ? (r() - 0.5) * 0.9 : 0;
    if (o.sort === 'fur') { g.push().move(0, -H / 2 + 0.012 + i * Math.min(0.022, H / many), 0).rotY((r() - 0.5) * 0.5).box(0, 0, 0, 0.34, 0.02, 0.22, k); g.pop(); continue; }
    g.push().move(Math.cos(a) * q, -H / 2 + 0.002 + up, Math.sin(a) * q).rotY(a).rotX(tilt);
    if (o.sort === 'salt') g.box(0, 0.018, 0, 0.055, 0.03, 0.04, k);
    else if (o.sort === 'shell') g.cylinder(0, 0, 0, 0.02, 0.005, 0.013, 7, k, shade(k, 0.8));
    else if (o.sort === 'bead') g.cylinder(0, 0, 0, 0.013, 0.013, 0.018, 7, k, shade(k, 1.25));
    else if (o.sort === 'ring') g.lathe([[0.011, 0], [0.019, 0], [0.019, 0.006], [0.011, 0.006], [0.011, 0]], 9, k);
    else g.cylinder(0, 0, 0, 0.018, 0.018, 0.005, 10, k, shade(k, 1.18));
    g.pop();
  }
  return g;
}
/** Builds the look of a thing at its true size. Cosmetic detail stays inside the physical shape. */
export function buildModel(v: ThingView): Model {
  const m = v.model;
  if (v.heap) { const { size, canon } = upright(v.shape); return { geo: heaped(v.heap, size), parts: [], canon, size, stretch: false, grip: 'body', glow: null }; }
  if (PLAIN.has(m) && v.shape.type === 'box' && v.shape.worked) { const { size, canon } = lengthwise(v.shape); return { geo: hewn(v.shape.size, v.shape.worked, v.material, canon), parts: [], canon, size, stretch: false, grip: 'body', glow: null }; }
  if (PLAIN.has(m)) {
    const l = v.shape.type === 'box' ? lengthwise(v.shape) : { size: boundsOf(v.shape), canon: frame() };
    return { geo: unit(v), parts: [], canon: l.canon, size: l.size, stretch: true, grip: 'body', glow: null };
  }
  const { size, canon } = LONG.has(m) ? lengthwise(v.shape) : upright(v.shape);
  const [w, h, d] = size;
  const g = new Geo();
  g.ex = 0.4;
  const parts: Part[] = [];
  const part = (mat: 'solid' | 'glow', pose: Part['pose']): Geo => { const p = new Geo(); p.ex = 0.4; parts.push({ geo: p, mat, pose }); return p; };
  let glow: Model['glow'] = null;
  const c = MATERIAL[v.material];
  const wood = v.material === 'driftwood' ? MATERIAL.driftwood : hex('#a8763f');
  const hue = Math.floor(v.tint * 7);
  const r = rng(hue * 31 + 7);
  const fill = v.state?.fill ?? 0;
  const T = (k = 1): RGB => shade(wood, (0.92 + r() * 0.16) * k);
  const top = (th: number, inset = 0): void => {
    const n = Math.max(2, Math.round(d / 0.19));
    for (let i = 0; i < n; i++) g.box(0, h / 2 - th / 2, -d / 2 + (i + 0.5) * (d / n), w - inset, th, d / n - 0.008, T(1.08));
  };
  const legs = (t: number, y1: number, splay = 0): void => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.beam([i * (w / 2 - t * 0.8), -h / 2, j * (d / 2 - t * 0.8)], [i * (w / 2 - t * 0.8 - splay), y1, j * (d / 2 - t * 0.8 - splay * 0.5)], t, t, T(0.88));
  };
  const crate = (y0: number, y1: number): void => {
    const n = Math.max(1, Math.round((y1 - y0) / 0.16)), s = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const y = y0 + (i + 0.5) * s;
      g.box(0, y, -d / 2 + 0.012, w - 0.02, s - 0.01, 0.024, T());
      g.box(0, y, d / 2 - 0.012, w - 0.02, s - 0.01, 0.024, T());
      g.box(-w / 2 + 0.012, y, 0, 0.024, s - 0.01, d - 0.02, T(0.94));
      g.box(w / 2 - 0.012, y, 0, 0.024, s - 0.01, d - 0.02, T(0.94));
    }
    g.box(0, y0 + 0.012, 0, w - 0.05, 0.024, d - 0.05, T(0.8));
    for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(i * (w / 2 - 0.02), (y0 + y1) / 2, j * (d / 2 - 0.02), 0.045, y1 - y0, 0.045, T(0.84));
  };
  const handle = (x0: number, x1: number, rad: number): void => { g.rod([x0, 0, 0], [x1, 0, 0], rad, rad * 0.92, 6, T(0.95), shade(wood, 1.2)); };

  switch (m) {
    case 'rope': case 'wire': case 'cord_reel': {
      const col = m === 'wire' ? hex('#c0703c') : c;
      if (m === 'cord_reel') {
        const R = Math.min(w, d) / 2;
        g.cylinder(0, -h / 2, 0, R, R, h * 0.12, 14, T());
        g.cylinder(0, h / 2 - h * 0.12, 0, R, R, h * 0.12, 14, T());
        for (let i = 0; i < 5; i++) g.cylinder(0, -h / 2 + h * (0.12 + i * 0.152), 0, R * 0.76, R * 0.76, h * 0.145, 14, shade(v.material === 'pine' ? hex('#c0703c') : c, 0.88 + (i % 2) * 0.2), null);
        break;
      }
      if (w > h * 3) {
        // Laid rope: short twisted segments.
        const n = Math.min(60, Math.max(4, Math.round(w / Math.max(0.05, h * 1.6))));
        for (let i = 0; i < n; i++) g.rod([-w / 2 + (i * w) / n, 0, 0], [-w / 2 + ((i + 1) * w) / n, 0, 0], h / 2, h * 0.42, 6, shade(col, i % 2 ? 0.88 : 1.08));
      } else {
        const R = Math.min(w, h) / 2;
        for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2, q = R * (0.88 - k * 0.09), z = (k - 1) * d * 0.28;
          g.rod([Math.cos(a) * q, Math.sin(a) * q, z], [Math.cos(b) * q, Math.sin(b) * q, z], d * 0.17, d * 0.17, 5, shade(col, 0.9 + ((i + k) % 3) * 0.08));
        }
      }
      break;
    }
    case 'cloth': {
      const col = mix(c, hsl(hue / 7, 0.38, 0.5), hue === 0 ? 0 : 0.62);
      if (h < 0.05 && w > 0.5 && d > 0.5) {
        // A length that lies loose: folds run through it, the edge wavers and two borders are woven in.
        const nx = 12, nz = 9, f = r() * 6, at = (i: number, j: number): P3 => { const u = i / nx - 0.5, q = j / nz - 0.5, e = 1 - Math.max(Math.abs(u), Math.abs(q)) * 2, up = Math.max(0, Math.sin(u * 9 + q * 4 + f) * 0.6 + Math.sin(q * 11 - u * 5 + f * 2) * 0.4) * (0.35 + 0.65 * Math.min(1, e * 3)); return [(u + 0.02 * Math.sin(q * 17 + f)) * w * 0.94, -h / 2 + 0.006 + up * 0.075, (q + 0.025 * Math.sin(u * 14 + f)) * d * 0.94]; };
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g.leaf([at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], shade(col, i === 1 || i === nx - 2 ? 0.76 : 1.02 + ((i + j) % 2) * 0.04));
      } else if (h < 0.05 || d < 0.05) {
        g.box(0, 0, 0, w, h, d, col);
        g.box(0, 0, d / 2 - 0.05, w * 1.001, h * 1.02, 0.03, shade(col, 0.74));
      } else for (let i = 0; i < 4; i++) g.box((r() - 0.5) * w * 0.03, -h / 2 + (i + 0.5) * (h / 4), 0, w * (0.95 + r() * 0.05), h / 4 - 0.004, d * (0.95 + r() * 0.05), shade(col, 0.93 + i * 0.04));
      break;
    }
    case 'boulder': g.ex = 1; g.rock(0, 0, 0, w * 0.55, h * 0.55, d * 0.55, 5 + hue, c, hex('#7f8f4a'), 0.22); break;
    case 'clay_lump': g.rock(0, 0, 0, w * 0.54, h * 0.54, d * 0.54, 9, c); break;
    case 'table': if (v.material === 'stone') {
        // An altar: a slab on a carved block, a linen runner over it.
        const q = hex('#d8ccb2'); g.box(0, -0.06, 0, w - 0.3, h - 0.12, d - 0.2, shade(q, 0.9)); g.box(0, -h / 2 + 0.07, 0, w - 0.12, 0.14, d - 0.06, q); g.box(0, h / 2 - 0.07, 0, w, 0.14, d, shade(q, 1.08)); for (const x of [-0.3, 0, 0.3]) for (const k of [-1, 1]) g.box(x * w, -0.06, k * (d / 2 - 0.1), w * 0.22, h * 0.52, 0.03, shade(q, 1.05));
        g.box(0, h / 2 + 0.004, 0, 0.5, 0.012, d + 0.02, hex('#efe8d6')); for (const k of [-1, 1]) g.box(0, h / 2 - 0.2, k * (d / 2 + 0.008), 0.5, 0.42, 0.012, hex('#e8dfc8')); break;
      } top(Math.min(0.07, h * 0.1)); legs(0.1, h / 2 - 0.07); g.box(0, h / 2 - 0.13, -d / 2 + 0.12, w - 0.25, 0.09, 0.04, T(0.9)); g.box(0, h / 2 - 0.13, d / 2 - 0.12, w - 0.25, 0.09, 0.04, T(0.9)); g.box(0, -h / 2 + 0.18, 0, w - 0.3, 0.07, 0.07, T(0.85)); break;
    case 'throne': {
      // A broad carved seat: the size is that of the seat, the back rises above it. It looks along -z.
      const y = -h / 2, back = 1.5, red = hex('#8c3036'), gold = hex('#c9a24a');
      g.box(0, y + h * 0.45, 0, w, h * 0.9, d, T(0.8)); g.box(0, h / 2 - 0.03, -0.02, w + 0.06, 0.07, d + 0.06, T(1)); g.box(0, h / 2 + 0.035, -0.02, w - 0.24, 0.07, d - 0.14, red);
      for (let i = 0; i < 5; i++) g.box(-w / 2 + (w * (i + 0.5)) / 5, h / 2 + back / 2, d / 2 - 0.05, w / 5 - 0.012, back - (i % 4 ? 0 : 0.18), 0.08, T(0.86 + (i % 2) * 0.1)); g.box(0, h / 2 + back * 0.48, d / 2 - 0.1, w - 0.26, back * 0.66, 0.05, red);
      for (const q of [-1, 1]) { const x = q * (w / 2 - 0.05); g.box(x, h / 2 + back / 2 - 0.1, d / 2 - 0.05, 0.11, back + 0.2, 0.12, T(0.9)); g.cylinder(x, h / 2 + back, d / 2 - 0.05, 0.07, 0.02, 0.22, 7, gold); g.blob(x, h / 2 + back + 0.25, d / 2 - 0.05, 0.055, 0.055, 0.055, 2, gold, shade(gold, 1.2), 0.02); g.box(x, h / 2 + 0.3, -0.06, 0.12, 0.08, d - 0.1, T(1.05)); g.box(x, h / 2 + 0.13, -d / 2 + 0.08, 0.1, 0.3, 0.1, T(0.85)); g.blob(x, h / 2 + 0.36, -d / 2 + 0.05, 0.075, 0.07, 0.09, 4, T(1.1), T(1.25), 0.05); }
      g.poly([[w / 2, h / 2 + back - 0.05, d / 2 - 0.12], [-w / 2, h / 2 + back - 0.05, d / 2 - 0.12], [0, h / 2 + back + 0.42, d / 2 - 0.12]], T(1.02)); g.poly([[-w / 2, h / 2 + back - 0.05, d / 2], [w / 2, h / 2 + back - 0.05, d / 2], [0, h / 2 + back + 0.42, d / 2]], T(0.85)); g.cylinder(0, h / 2 + back + 0.08, d / 2 - 0.15, 0.1, 0.1, 0.02, 8, gold);
      break;
    }
    case 'ashlar': {
      // Squared blocks in courses, the top one not always full.
      const rows = Math.max(1, Math.round(h / 0.24)), nx = Math.max(1, Math.round(w / 0.42)), nz = Math.max(1, Math.round(d / 0.32)), rr = rng(31); g.ex = 1;
      for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { if (j === rows - 1 && rows > 1 && rr() < 0.25) continue; const q = [hex('#cbbd9f'), hex('#bcae92'), hex('#d6c9ad'), hex('#b2a58c')][Math.floor(rr() * 4)]; g.push().move(-w / 2 + (w * (i + 0.5)) / nx, -h / 2 + (h * (j + 0.5)) / rows, -d / 2 + (d * (k + 0.5)) / nz).rotY((rr() - 0.5) * 0.12); g.box(0, 0, 0, w / nx - 0.03, h / rows - 0.008, d / nz - 0.03, shade(q, 0.94 + rr() * 0.1)); g.pop(); }
      break;
    }
    case 'sledge': {
      for (const q of [-1, 1]) { const z = q * (d / 2 - 0.08); g.box(-0.08, -h / 2 + 0.06, z, w - 0.35, 0.12, 0.1, T(0.85)); g.beam([w / 2 - 0.27, -h / 2 + 0.06, z], [w / 2, h / 2, z], 0.1, 0.11, T(0.9)); for (const x of [-w * 0.36, 0, w * 0.3]) g.box(x, -h / 2 + 0.19, z, 0.08, 0.16, 0.08, T(0.8)); }
      for (let i = 0; i < 6; i++) g.box(-w / 2 + 0.2 + i * ((w - 0.55) / 5), h / 2 - 0.05, 0, 0.17, 0.05, d, T(0.95 + (i % 2) * 0.1)); g.rod([w / 2 - 0.02, h / 2 - 0.04, -d / 2 + 0.05], [w / 2 - 0.02, h / 2 - 0.04, d / 2 - 0.05], 0.035, 0.035, 7, T(1)); g.rod([w / 2, h / 2 - 0.05, 0], [w / 2 + 0.6, 0, 0.1], 0.016, 0.016, 5, hex('#c9b27c'));
      break;
    }
    case 'ram': g.rod([-w / 2, 0, 0], [w / 2 - 0.35, 0, 0], h * 0.46, h * 0.5, 10, T(0.9), shade(wood, 1.2)); g.rod([w / 2 - 0.36, 0, 0], [w / 2, 0, 0], h * 0.54, h * 0.36, 10, IRON, shade(IRON, 1.3)); for (const x of [-0.36, -0.1, 0.16]) { g.rod([x * w - 0.03, 0, 0], [x * w + 0.03, 0, 0], h * 0.54, h * 0.54, 10, hex('#7c5235')); for (const q of [-1, 1]) g.rod([x * w, h * 0.3, q * h * 0.42], [x * w, h * 0.62, q * h * 0.75], 0.022, 0.022, 5, hex('#c9b27c')); } break;
    case 'bench': top(0.055); legs(0.075, h / 2 - 0.05, 0.03); g.box(0, -h / 2 + h * 0.35, 0, w - 0.2, 0.05, 0.05, T(0.85)); break;
    case 'stool':
      if (v.shape.type === 'cylinder') g.cylinder(0, h / 2 - 0.05, 0, w * 0.48, w / 2, 0.05, 12, T(1.05), shade(wood, 1.2)); else top(0.05);
      legs(0.05, h / 2 - 0.04, 0.04);
      for (const j of [-1, 1]) g.box(0, -h / 2 + h * 0.32, j * (d / 2 - 0.07), w - 0.12, 0.03, 0.03, T(0.85));
      break;
    case 'bed': {
      const long = d >= w, L = long ? d : w, W = long ? w : d;
      g.push();
      if (!long) g.rotY(Math.PI / 2);
      const y = -h / 2;
      const mat = y + h * 0.62;
      for (const i of [-1, 1]) for (const j of [-1, 1]) g.box(i * (W / 2 - 0.05), y + h * (j < 0 ? 0.5 : 0.4), j * (L / 2 - 0.05), 0.1, h * (j < 0 ? 1 : 0.8), 0.1, T(0.9));
      g.box(0, y + h * 0.66, -L / 2 + 0.05, W - 0.15, h * 0.5, 0.045, T());
      g.box(0, y + h * 0.5, L / 2 - 0.05, W - 0.15, h * 0.3, 0.045, T());
      for (const i of [-1, 1]) g.box(i * (W / 2 - 0.04), y + h * 0.36, 0, 0.05, h * 0.18, L - 0.15, T());
      g.box(0, mat - h * 0.13, 0, W - 0.12, h * 0.24, L - 0.14, hex('#dccfae'));
      const cover = hsl(0.05 + hue * 0.12, 0.34, 0.42);
      quilt(part, W, L, mat - h * 0.16, h * 0.2, cover, !long);
      g.box(0, mat + h * 0.05, -L / 2 + 0.27, W * 0.62, h * 0.14, 0.27, hex('#efe6d0'));
      g.pop();
      break;
    }
    case 'cradle': {
      if (v.material === 'bronze') {
        // Not a child's bed: a metal table with a shallow tray.
        const q = shade(c, 0.9), rr = rng(3);
        for (const i of [-1, 1]) for (const j of [-1, 1]) { g.rod([i * (w / 2 - 0.07), -h / 2, j * (d / 2 - 0.07)], [i * (w / 2 - 0.07), h * 0.34, j * (d / 2 - 0.07)], 0.035, 0.028, 8, q); g.cylinder(i * (w / 2 - 0.07), -h / 2, j * (d / 2 - 0.07), 0.05, 0.04, 0.03, 8, shade(q, 0.8)); }
        for (const j of [-1, 1]) g.box(0, -h * 0.22, j * (d / 2 - 0.07), w - 0.16, 0.03, 0.03, shade(q, 0.8));
        g.box(0, h * 0.36, 0, w, 0.04, d, q);
        for (const i of [-1, 1]) g.box(i * (w / 2 - 0.015), h * 0.43, 0, 0.03, h * 0.14, d, shade(q, 1.12)); for (const j of [-1, 1]) g.box(0, h * 0.43, j * (d / 2 - 0.015), w - 0.06, h * 0.14, 0.03, shade(q, 1.12));
        g.box(0, h * 0.42, 0, w - 0.06, h * 0.06, d - 0.06, MATERIAL.sand); for (let i = 0; i < 7; i++) g.box((rr() - 0.5) * w * 0.7, h * 0.452, (rr() - 0.5) * d * 0.7, w * (0.05 + rr() * 0.12), 0.003, 0.012, shade(MATERIAL.sand, 0.78));
        break;
      }
      crate(-h * 0.28, h * 0.3);
      for (const j of [-1, 1]) { g.beam([-w / 2, -h * 0.36, j * d * 0.34], [0, -h / 2 + 0.02, j * d * 0.34], 0.04, 0.05, T()); g.beam([0, -h / 2 + 0.02, j * d * 0.34], [w / 2, -h * 0.36, j * d * 0.34], 0.04, 0.05, T()); }
      g.box(0, -h * 0.05, 0, w - 0.08, h * 0.2, d - 0.08, hex('#e6dabd'));
      g.box(0, h * 0.4, -d / 2 + 0.03, w * 0.8, h * 0.2, 0.03, T());
      break;
    }
    case 'desk': {
      top(0.05);
      legs(0.08, h / 2 - 0.05);
      g.box(0, h / 2 - 0.12, d / 2 - 0.06, w - 0.2, 0.12, 0.03, T(0.88));
      g.box(w * 0.29, h / 2 - 0.13, 0.02, w * 0.3, 0.15, d - 0.16, T(0.92));
      g.box(w * 0.29, h / 2 - 0.13, -d / 2 + 0.07, 0.1, 0.02, 0.03, DARK);
      // Keyboard at the front edge (-z), where a seated person reaches it.
      const kx = -w * 0.02, kz = -d / 2 + 0.16, ky = h / 2;
      g.box(kx, ky + 0.013, kz, 0.46, 0.026, 0.17, hex('#d8cfb6'));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) g.box(kx - 0.195 + j * 0.039, ky + 0.031, kz - 0.056 + i * 0.036, 0.031, 0.012, 0.028, (i + j) % 7 === 0 ? hex('#b9ae95') : hex('#f0e8d4'), 'y');
      g.box(kx, ky + 0.031, kz - 0.079, 0.2, 0.011, 0.016, hex('#f0e8d4'), 'y');
      break;
    }
    case 'monitor': {
      // A deep glass tube in a warm plastic shell, facing -z.
      const s = hex('#ded4b8');
      const y0 = -h / 2, base = h * 0.12;
      g.box(0, y0 + base / 2, 0, w * 0.6, base, d * 0.6, shade(s, 0.82));
      g.box(0, y0 + base + (h - base) / 2, -d * 0.2, w, h - base, d * 0.55, s);
      g.box(0, y0 + base + (h - base) * 0.48, d * 0.2, w * 0.78, (h - base) * 0.72, d * 0.42, shade(s, 0.92));
      for (let i = 0; i < 5; i++) g.box(0, y0 + base + (h - base) * (0.25 + i * 0.1), d * 0.414, w * 0.6, 0.008, 0.004, shade(s, 0.55));
      const sw = w * 0.8, sh = (h - base) * 0.74, sy = y0 + base + (h - base) * 0.55, z = -d * 0.476;
      g.box(0, sy + sh / 2 + 0.012, z, sw + 0.05, 0.024, 0.02, shade(s, 0.7));
      g.box(0, sy - sh / 2 - 0.012, z, sw + 0.05, 0.024, 0.02, shade(s, 0.7));
      for (const i of [-1, 1]) g.box(i * (sw / 2 + 0.012), sy, z, 0.024, sh, 0.02, shade(s, 0.7));
      g.box(0, sy, z + 0.006, sw, sh, 0.004, hex('#1c2b2d'));
      g.box(w * 0.38, y0 + base + 0.03, -d * 0.48, 0.02, 0.012, 0.008, hex('#7fae5a'));
      const on = part('glow', (q, _t, o) => { fset(o); return q.state?.screen === true; });
      const zz = -d * 0.476 - 0.003;
      const lit = hex('#5fd2dd'), dim = hex('#3ba9ba');
      on.quad([sw / 2, sy - sh / 2, zz], [-sw / 2, sy - sh / 2, zz], [-sw / 2, sy + sh / 2, zz], [sw / 2, sy + sh / 2, zz], [dim, dim, lit, lit]);
      const rr = rng(4);
      for (let i = 0; i < 7; i++) {
        const lw = sw * (0.2 + rr() * 0.55), y = sy + sh * (0.36 - i * 0.115), x1 = sw * 0.42;
        on.quad([x1, y - 0.006, zz - 0.002], [x1 - lw, y - 0.006, zz - 0.002], [x1 - lw, y + 0.006, zz - 0.002], [x1, y + 0.006, zz - 0.002], hex('#c9f7f4'));
      }
      glow = { at: [0, sy, -d * 0.5 - 0.25], color: [0.45, 0.9, 0.95], power: 0.42 };
      break;
    }
    case 'workbench': top(0.09); legs(0.12, h / 2 - 0.09); g.box(0, -h / 2 + 0.22, 0, w - 0.2, 0.05, d - 0.2, T(0.85)); g.box(-w / 2 - 0.0, h / 2 - 0.15, -d * 0.2, 0.06, 0.2, 0.24, T(1.1)); g.rod([-w / 2 + 0.02, h / 2 - 0.17, -d * 0.2], [-w / 2 + 0.16, h / 2 - 0.17, -d * 0.2], 0.014, 0.014, 6, IRON); break;
    case 'saw': {
      // Bench saw: table, motor housing and a disc on a pivoting arm.
      const plate = h * 0.16;
      g.box(0, -h / 2 + plate / 2, 0, w, plate, d, shade(IRON, 1.25));
      g.box(0, -h / 2 + plate + 0.008, -d * 0.36, w * 0.94, 0.03, 0.03, shade(IRON, 0.8));
      g.beam([w * 0.36, -h / 2 + plate, d * 0.3], [w * 0.02, h * 0.28, 0], 0.06, 0.08, hex('#3f7f74'));
      g.rod([-0.02, h * 0.16, d * 0.06], [-0.02, h * 0.16, d * 0.34], h * 0.17, h * 0.15, 9, hex('#4a8f82'), hex('#2f5f57'));
      g.beam([0, h * 0.3, 0.03], [-w * 0.3, h * 0.46, 0.03], 0.035, 0.05, DARK);
      const R = Math.min(h * 0.42, w * 0.3);
      const disc = part('solid', (q, t, o) => { fset(o, -0.02, h * 0.10, 0); frotZ(o, -t * clamp(q.state?.spin ?? 0, -26, 26)); return true; });
      const N = 20;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, b = ((i + 0.55) / N) * Math.PI * 2, e = ((i + 1) / N) * Math.PI * 2;
        const p = (ang: number, q: number, z: number): P3 => [Math.cos(ang) * q, Math.sin(ang) * q, z];
        disc.leaf([p(0, 0, 0), p(a, R, 0), p(b, R * 0.9, 0), p(e, R, 0)], i % 5 === 0 ? hex('#8f989c') : hex('#c4cbcd'));
      }
      disc.box(0, 0, 0, R * 0.24, R * 0.24, 0.02, DARK);
      break;
    }
    case 'scale': {
      g.box(0, -h / 2 + 0.02, 0, w * 0.5, 0.04, d * 0.7, T());
      g.rod([0, -h / 2, 0], [0, h * 0.42, 0], 0.016, 0.012, 6, MATERIAL.bronze);
      const beam = part('solid', (q, _t, o) => { fset(o, 0, h * 0.4, 0); frotZ(o, (clamp(q.state?.open ?? 0.5, 0, 1) - 0.5) * 0.5); return true; });
      beam.box(0, 0, 0, w * 0.92, 0.018, 0.018, MATERIAL.bronze);
      for (const i of [-1, 1]) {
        for (const a of [-1, 1]) beam.rod([i * w * 0.45, 0, 0], [i * w * 0.45 + a * w * 0.12, -h * 0.5, 0], 0.003, 0.003, 3, DARK);
        beam.push().move(i * w * 0.45, -h * 0.54, 0).lathe([[0, 0], [w * 0.12, 0.012], [w * 0.15, 0.04]], 10, MATERIAL.bronze).lathe([[0, 0.006], [w * 0.12, 0.016], [w * 0.145, 0.04]], 10, shade(MATERIAL.bronze, 0.8), true).pop();
      }
      break;
    }
    case 'ruler': g.box(0, 0, 0, w, h, d, shade(wood, 1.3)); for (let i = 1; i < 20; i++) g.box(-w / 2 + (i * w) / 20, h * 0.2, d / 2 + 0.0006, 0.0025, h * (i % 5 === 0 ? 0.55 : 0.3), 0.001, DARK); break;
    case 'shelf': {
      const n = Math.max(2, Math.round(h / 0.38));
      for (const i of [-1, 1]) g.box(i * (w / 2 - 0.02), 0, 0, 0.04, h, d, T(0.9));
      for (let i = 0; i <= n; i++) g.box(0, -h / 2 + 0.015 + (i * (h - 0.03)) / n, 0, w - 0.08, 0.03, d - 0.01, T(1.05));
      g.box(0, 0, d / 2 - 0.008, w - 0.06, h, 0.016, T(0.76));
      break;
    }
    case 'cabinet': case 'drawer': {
      g.box(0, 0, 0.01, w, h, d - 0.02, T(0.92));
      g.box(0, h / 2 - 0.02, 0, w + 0.0, 0.04, d, T(1.1));
      const rows = m === 'drawer' ? Math.max(1, Math.round(h / 0.22)) : 1;
      const cols = m === 'drawer' ? 1 : 2;
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const pw = (w - 0.06) / cols, ph = (h - 0.08) / rows;
        const x = -w / 2 + 0.03 + (j + 0.5) * pw, y = -h / 2 + 0.03 + (i + 0.5) * ph;
        const slide = part('solid', (q, _t, o) => {
          const a = clamp(q.state?.open ?? 0, 0, 1);
          if (m === 'drawer') fset(o, x, y, -d / 2 + 0.012 - (i === rows - 1 ? a * d * 0.5 : 0));
          else { fset(o, x + (j ? pw / 2 : -pw / 2), y, -d / 2 + 0.012); frotY(o, (j ? -1 : 1) * a * 1.7); }
          return true;
        });
        const sx = m === 'drawer' ? 0 : j ? -pw / 2 : pw / 2;
        slide.box(sx, 0, 0, pw - 0.012, ph - 0.014, 0.022, T(1.06));
        slide.box(m === 'drawer' ? 0 : sx + (j ? -1 : 1) * pw * 0.36, 0, -0.022, m === 'drawer' ? 0.09 : 0.02, m === 'drawer' ? 0.018 : 0.08, 0.02, MATERIAL.bronze);
        if (m === 'drawer') slide.box(0, 0, d * 0.25, pw - 0.04, ph - 0.05, d * 0.48, T(0.8));
      }
      break;
    }
    case 'chest': case 'box': {
      const lid = Math.min(h * 0.3, 0.16), body = h - lid;
      const paint = m === 'box' && hue > 2 ? mix(wood, hsl(hue / 7, 0.3, 0.45), 0.6) : wood;
      const n = Math.max(1, Math.round(body / 0.14));
      for (let i = 0; i < n; i++) {
        const y = -h / 2 + (i + 0.5) * (body / n), s = body / n - 0.006, q = shade(paint, 0.94 + r() * 0.12);
        g.box(0, y, -d / 2 + 0.012, w, s, 0.024, q); g.box(0, y, d / 2 - 0.012, w, s, 0.024, q);
        g.box(-w / 2 + 0.012, y, 0, 0.024, s, d - 0.05, q); g.box(w / 2 - 0.012, y, 0, 0.024, s, d - 0.05, q);
      }
      g.box(0, -h / 2 + 0.012, 0, w - 0.03, 0.024, d - 0.03, shade(paint, 0.6));
      if (m === 'chest') for (const i of [-1, 1]) g.box(i * w * 0.34, -h / 2 + body / 2, -d / 2 - 0.002, 0.045, body, 0.008, IRON);
      const top2 = part('solid', (q, _t, o) => { fset(o, 0, h / 2 - lid, d / 2); frotX(o, clamp(q.state?.open ?? 0, 0, 1) * 1.75); return true; });
      top2.box(0, lid / 2, -d / 2, w + 0.01, lid - 0.004, d + 0.01, shade(paint, 1.06));
      if (m === 'chest') for (const i of [-1, 1]) top2.box(i * w * 0.34, lid / 2, -d / 2, 0.047, lid + 0.006, d + 0.022, IRON);
      top2.box(0, 0, -d - 0.006, 0.05, 0.06, 0.014, MATERIAL.bronze);
      break;
    }
    case 'crate': crate(-h / 2, h / 2); if (fill > 0) heap(g, r, w * 0.42, d * 0.42, -h / 2 + h * (0.2 + fill * 0.6), v.material); break;
    case 'barrel': {
      const R = Math.min(w, d) / 2;
      const n = 12;
      const at = (t: number): number => R * (0.82 + 0.18 * Math.sin(Math.PI * t));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 0.94) / n) * Math.PI * 2, q = T();
        for (let k = 0; k < 4; k++) {
          const t0 = k / 4, t1 = (k + 1) / 4, y0 = -h / 2 + t0 * h, y1 = -h / 2 + t1 * h, r0 = at(t0), r1 = at(t1);
          g.quad([Math.cos(a) * r0, y0, -Math.sin(a) * r0], [Math.cos(b) * r0, y0, -Math.sin(b) * r0], [Math.cos(b) * r1, y1, -Math.sin(b) * r1], [Math.cos(a) * r1, y1, -Math.sin(a) * r1], q);
        }
      }
      g.lathe([0, 0.25, 0.5, 0.75, 1].map((t): [number, number] => [at(t) * 0.955, -h / 2 + t * h * 0.995]), 12, shade(wood, 0.42));
      for (const t of [0.1, 0.32, 0.68, 0.9]) g.cylinder(0, -h / 2 + t * h - h * 0.025, 0, at(t - 0.025) + 0.006, at(t + 0.025) + 0.006, h * 0.05, 14, shade(IRON, 0.9), null);
      g.cylinder(0, -h / 2 + 0.01, 0, R * 0.8, R * 0.8, h * 0.02, 12, T(0.7));
      if (v.state?.fill !== undefined) { g.lathe([[R * 0.8, -h / 2 + h * 0.3], [R * 0.79, h / 2]], 12, T(0.55), true); if (fill > 0.02) g.cylinder(0, -h / 2 + h * (0.1 + fill * 0.8), 0, R * 0.84, R * 0.84, 0.01, 12, v.material === 'water' ? MATERIAL.water : hex('#5a9a98')); }
      else g.cylinder(0, h / 2 - h * 0.05, 0, R * 0.8, R * 0.8, h * 0.02, 12, T(1.12));
      break;
    }
    case 'basket': {
      const R = Math.min(w, d) / 2, q = mix(hex('#c39d5c'), hsl(0.09, 0.4, 0.4), hue / 14);
      const rows = Math.max(3, Math.round(h / 0.06));
      for (let j = 0; j < rows; j++) for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2;
        const e = (i + j) % 2 ? 0.012 : 0, r0 = R * (0.76 + (0.22 * j) / rows) + e, r1 = R * (0.76 + (0.22 * (j + 1)) / rows) + e;
        const y0 = -h / 2 + (j * h) / rows, y1 = -h / 2 + ((j + 1) * h) / rows;
        const pt = (ang: number, rad: number, y: number): P3 => [Math.cos(ang) * rad, y, -Math.sin(ang) * rad];
        g.leaf([pt(a, r0, y0), pt(b, r0, y0), pt(b, r1, y1), pt(a, r1, y1)], shade(q, (i + j) % 2 ? 1.08 : 0.82), shade(q, 0.6));
      }
      g.cylinder(0, -h / 2, 0, R * 0.76, R * 0.76, 0.012, 12, shade(q, 0.7));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832; g.rod([Math.cos(a) * R * 0.97, h / 2, Math.sin(a) * R * 0.97], [Math.cos(b) * R * 0.97, h / 2, Math.sin(b) * R * 0.97], 0.014, 0.014, 4, shade(q, 1.1)); }
      if (fill > 0) heap(g, r, R * 0.7, R * 0.7, -h / 2 + h * (0.35 + fill * 0.55), 'food');
      break;
    }
    case 'jar': {
      const R = Math.min(w, d) / 2, q = v.material === 'glass' ? c : mix(c, hsl(0.04 + hue * 0.02, 0.35, 0.5), 0.3), y = -h / 2;
      g.lathe([[R * 0.55, y], [R * 0.88, y + h * 0.2], [R, y + h * 0.45], [R * 0.86, y + h * 0.7], [R * 0.52, y + h * 0.86], [R * 0.6, y + h]], 14, [shade(q, 0.86), q, shade(q, 1.04), mix(q, hex('#ead9b8'), 0.5), shade(q, 1.05)]);
      g.lathe([[R * 0.4, y + h * 0.82], [R * 0.56, y + h]], 14, shade(q, 0.5), true);
      g.cylinder(0, y, 0, R * 0.55, R * 0.55, 0.005, 12, shade(q, 0.7));
      break;
    }
    case 'bowl': {
      const R = Math.min(w, d) / 2, y = -h / 2;
      g.lathe([[R * 0.4, y], [R * 0.45, y + h * 0.12], [R * 0.86, y + h * 0.5], [R, y + h]], 14, [shade(c, 0.8), shade(c, 0.95), c]);
      g.lathe([[0, y + h * 0.18], [R * 0.6, y + h * 0.3], [R * 0.94, y + h]], 14, shade(c, 0.78), true);
      if (fill > 0) g.cylinder(0, y + h * (0.3 + fill * 0.45), 0, R * 0.8, R * 0.84, 0.006, 14, v.material === 'water' ? MATERIAL.water : hex('#cf9a4e'));
      break;
    }
    case 'hearth': {
      const rr = rng(21), st = (): RGB => shade(MATERIAL.stone, 0.86 + rr() * 0.24);
      const y = -h / 2;
      if (h < 0.55) {
        for (let i = 0; i < 9; i++) { g.push().rotY((i / 9) * 6.2832).move(0, y + h * 0.4, -Math.min(w, d) * 0.42).rock(0, 0, 0, w * 0.15, h * 0.52, d * 0.12, i + 3, st()).pop(); }
        g.cylinder(0, y, 0, w * 0.36, w * 0.34, 0.03, 10, hex('#4b4540'));
      } else {
        // A walled fireplace with its mouth towards -z.
        for (const i of [-1, 1]) for (let k = 0; k < 4; k++) g.box(i * (w / 2 - w * 0.1), y + (k + 0.5) * (h * 0.6) / 4, 0, w * 0.2, (h * 0.6) / 4 - 0.01, d, st());
        for (let k = 0; k < 4; k++) g.box(0, y + (k + 0.5) * (h * 0.6) / 4, d / 2 - d * 0.1, w * 0.62, (h * 0.6) / 4 - 0.01, d * 0.2, shade(st(), 0.5));
        g.box(0, y + h * 0.64, 0, w, h * 0.09, d, st());
        for (let k = 0; k < 3; k++) g.box(0, y + h * (0.74 + k * 0.095), d * 0.08, w * (0.84 - k * 0.1), h * 0.09, d * 0.8, st());
        g.box(0, y + 0.02, -d * 0.02, w * 0.98, 0.04, d * 0.98, shade(st(), 0.8));
        // The flue stands behind the hob, which stays free for pots.
        for (let k = 0; k < 7; k++) { const u = k / 6, fw = w * (0.62 - 0.24 * Math.min(1, u * 2.2)), fd = d * 0.34; g.box((k % 2 ? 0.006 : -0.006), h / 2 + (k + 0.5) * 0.225, d / 2 - fd / 2, fw, 0.217, fd - (k % 2) * 0.012, st()); }
      }
      for (let i = 0; i < 4; i++) g.push().move(0, y + 0.08 + (i % 2) * 0.05, 0).rotY(i * 0.8).box(0, 0, 0, w * 0.4, 0.07, 0.07, hex('#54392a')).pop();
      const coal = part('glow', (q, _t, o) => { fset(o); return (q.state?.burning ?? 0) > 0.02; });
      for (let i = 0; i < 7; i++) coal.box((rr() - 0.5) * w * 0.3, y + 0.065, (rr() - 0.5) * d * 0.3, 0.07, 0.04, 0.07, i % 2 ? hex('#e8622a') : hex('#ffa24a'));
      break;
    }
    case 'lantern': case 'lamp': {
      const y = -h / 2, R = Math.min(w, d) / 2, q = m === 'lamp' ? MATERIAL.bronze : IRON;
      const bulb = part('glow', (s, _t, o) => { fset(o); return (s.state?.lit ?? 0) > 0.02; });
      if (m === 'lantern') {
        g.cylinder(0, y, 0, R, R * 0.92, h * 0.1, 8, q);
        g.cylinder(0, y + h * 0.66, 0, R, R * 0.3, h * 0.16, 8, q);
        g.cylinder(0, y + h * 0.82, 0, R * 0.2, R * 0.2, h * 0.06, 6, q);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832 + 0.785; g.rod([Math.cos(a) * R * 0.82, y + h * 0.1, Math.sin(a) * R * 0.82], [Math.cos(a) * R * 0.82, y + h * 0.67, Math.sin(a) * R * 0.82], R * 0.07, R * 0.07, 4, q); }
        for (const i of [-1, 1]) g.rod([i * R * 0.6, y + h * 0.78, 0], [0, y + h, 0], R * 0.05, R * 0.05, 4, q);
        // A lamp made for a wall hangs from an arm with a plate behind it.
        if (h > 0.4) { g.box(0, y + h * 0.75, R * 1.25, R * 0.5, h * 0.9, 0.03, q); g.rod([0, y + h * 1.12, R * 1.25], [0, y + h * 1.12, -R * 0.15], 0.018, 0.014, 5, q); g.rod([0, y + h * 0.62, R * 1.25], [0, y + h * 1.1, R * 0.3], 0.013, 0.013, 4, q); g.rod([0, y + h, 0], [0, y + h * 1.12, 0], 0.01, 0.01, 4, q); }
        g.cylinder(0, y + h * 0.1, 0, R * 0.2, R * 0.16, h * 0.2, 6, hex('#e9dcbc'));
        bulb.push().move(0, y + h * 0.3, 0).lathe([[0, 0], [R * 0.36, h * 0.09], [R * 0.3, h * 0.2], [0, h * 0.34]], 7, [hex('#fff0b8'), hex('#ffd778'), hex('#ffab46')]).pop();
      } else {
        g.cylinder(0, y, 0, R * 0.8, R * 0.7, h * 0.07, 10, q);
        g.cylinder(0, y + h * 0.07, 0, R * 0.12, R * 0.1, h * 0.5, 6, q);
        g.lathe([[R, y + h * 0.56], [R * 0.72, y + h * 0.82], [R * 0.3, y + h]], 10, hex('#e8d8b2'));
        g.lathe([[R * 0.98, y + h * 0.56], [R * 0.7, y + h * 0.82], [R * 0.2, y + h * 0.98]], 10, hex('#f4e8c8'), true);
        bulb.blob(0, y + h * 0.66, 0, R * 0.34, h * 0.1, R * 0.34, 2, hex('#ffd98a'), hex('#fff2c4'), 0.02, true);
      }
      glow = { at: [0, y + h * (m === 'lamp' ? 0.6 : 0.45), 0], color: [1, 0.74, 0.40], power: 1 };
      break;
    }
    case 'loom': {
      for (const i of [-1, 1]) { g.box(i * (w / 2 - 0.04), 0, d * 0.25, 0.08, h, 0.08, T(0.9)); g.box(i * (w / 2 - 0.04), -h * 0.2, -d * 0.3, 0.07, h * 0.6, 0.07, T(0.9)); g.box(i * (w / 2 - 0.04), -h / 2 + 0.05, 0, 0.09, 0.08, d, T(0.9)); }
      g.rod([-w / 2, h * 0.42, d * 0.25], [w / 2, h * 0.42, d * 0.25], 0.05, 0.05, 8, T());
      g.rod([-w / 2, -h * 0.02, -d * 0.3], [w / 2, -h * 0.02, -d * 0.3], 0.05, 0.05, 8, T());
      const n = 26;
      for (let i = 0; i < n; i++) { const x = -w * 0.4 + (i * w * 0.8) / (n - 1); g.rod([x, h * 0.42, d * 0.22], [x, 0, -d * 0.28], 0.004, 0.004, 3, hex('#e9dfc4')); }
      const q = fill || 0.35;
      for (let k = 0; k < 8 * q; k++) { const t = k / 8; g.push().basis([1, 0, 0], [0, 0.77, -0.64], [0, 0.64, 0.77], [0, 0.03 + t * h * 0.36, -d * 0.27 + t * d * 0.42]); g.box(0, 0, 0, w * 0.8, 0.012, h * 0.055, k % 3 === 0 ? hex('#8f4b3a') : hex('#d8c391')); g.pop(); }
      g.box(0, h * 0.2, 0, w - 0.1, 0.09, 0.03, T(1.1));
      break;
    }
    case 'clock': {
      const R = Math.min(w, h) / 2;
      g.box(0, 0, 0.01, w, h, d - 0.02, T(0.85));
      const dial = (rad: number, z: number, q: RGB): void => { g.poly(Array.from({ length: 24 }, (_, i): P3 => { const a = (-i / 24) * 6.2832; return [Math.cos(a) * rad, Math.sin(a) * rad, z]; }), q); };
      dial(R * 0.9, -d / 2 - 0.001, MATERIAL.bronze);
      dial(R * 0.82, -d / 2 - 0.004, hex('#f2e8d0'));
      for (let i = 0; i < 12; i++) g.push().rotZ((i / 12) * 6.2832).box(0, R * 0.7, -d / 2 - 0.007, 0.012, R * 0.13, 0.004, DARK).pop();
      // Hands are drawn only when the world reports where they stand (fill is the part of a day).
      for (const [k, len, wd] of [[2, 0.42, 0.028], [24, 0.64, 0.018]] as const) {
        const hand = part('solid', (s, _t, o) => { if (s.state?.fill === undefined) return hidden(o); fset(o, 0, 0, -d / 2 - 0.012); frotZ(o, s.state.fill * Math.PI * 2 * k); return true; });
        hand.box(0, R * len * 0.45, 0, wd * R * 2.2, R * len, 0.005, DARK);
      }
      break;
    }
    case 'bell': { const b = bellGeo(1); const k = Math.min(w / 0.98, h / 0.93); g.push().move(0, h / 2, 0).scale(k); for (let i = 0; i < b.idx.length; i += 3) { const p = (n: number): P3 => { const o = b.idx[n] * 3; return [b.pos[o], b.pos[o + 1], b.pos[o + 2]]; }; const o = b.idx[i] * 4; g.tri(p(i), p(i + 2), p(i + 1), [b.col[o], b.col[o + 1], b.col[o + 2]]); } g.pop(); break; }
    case 'axe': handle(-w / 2, w / 2 - 0.02, 0.017); g.box(w * 0.42, h * 0.02, 0, w * 0.14, h * 0.5, 0.045, shade(IRON, 0.9)); g.poly([[w * 0.36, h * 0.2, 0.02], [w * 0.48, h * 0.2, 0.02], [w * 0.5, h * 0.5, 0.002], [w * 0.31, h * 0.5, 0.002]], shade(IRON, 1.4)); g.poly([[w * 0.31, h * 0.5, -0.002], [w * 0.5, h * 0.5, -0.002], [w * 0.48, h * 0.2, -0.02], [w * 0.36, h * 0.2, -0.02]], shade(IRON, 1.4)); break;
    case 'sword': {
      const bare = v.material === 'pine' || v.material === 'driftwood', metal = bare ? shade(wood, 1.25) : v.material === 'iron' ? hex('#c3cacd') : shade(c, 1.2), fit = bare ? T(0.8) : hex('#a88a4c');
      const hilt = Math.min(0.19, w * 0.22), x0 = -w / 2 + hilt, half = clamp(h * 0.21, 0.017, 0.030), t = clamp(d * 0.3, 0.004, 0.009);
      blade(g, x0, w / 2, half, t, metal);
      g.box(x0 + 0.004, 0, 0, 0.022, Math.max(h, half * 5), 0.030, fit); for (const e of [-1, 1]) g.blob(x0 + 0.004, e * Math.max(h, half * 5) / 2, 0, 0.017, 0.015, 0.017, 2, fit, shade(fit, 1.15), 0.02, true);
      for (let i = 0; i < 6; i++) g.rod([-w / 2 + 0.022 + (i * (hilt - 0.03)) / 6, 0, 0], [-w / 2 + 0.022 + ((i + 1) * (hilt - 0.03)) / 6, 0, 0], 0.0145, 0.0135, 7, shade(hex('#6b4630'), i % 2 ? 0.84 : 1.12));
      g.blob(-w / 2 + 0.014, 0, 0, 0.021, 0.021, 0.021, 4, fit, shade(fit, 1.2), 0.03, true);
      // On a back it is sheathed.
      const sheath = part('solid', (q, _t, o) => { fset(o); return q.heldBy?.slot === 'back'; }), L = w / 2 - x0;
      for (const [a, b, k] of [[0.012, 0.09, 0.8], [0.09, 0.93, 1], [0.93, 1.015, 0.8]] as const) sheath.box(x0 + L * (a + b) / 2, 0, 0, L * (b - a), half * (k < 1 ? 3 : 2.7), t * 2 + (k < 1 ? 0.018 : 0.013), k < 1 ? fit : hex('#6e3f2c'));
      break;
    }
    case 'spear': {
      const metal = v.material === 'iron' ? hex('#c3cacd') : v.material === 'pine' || v.material === 'driftwood' ? hex('#5b4433') : shade(c, 1.15), hl = Math.min(0.30, w * 0.17), x0 = w / 2 - hl, rad = clamp(Math.min(h, d) * 0.3, 0.013, 0.018);
      g.rod([-w / 2, 0, 0], [x0 + hl * 0.2, 0, 0], rad, rad * 0.86, 7, T(0.98), shade(wood, 1.2));
      blade(g, x0 + hl * 0.12, w / 2, clamp(h * 0.5, 0.030, 0.042), 0.009, metal, 0.32, 0.36);
      g.rod([x0 - 0.02, 0, 0], [x0 + hl * 0.22, 0, 0], rad * 1.45, rad * 0.9, 7, shade(metal, 0.72));
      for (let i = 0; i < 4; i++) g.rod([x0 - 0.075 + i * 0.014, 0, 0], [x0 - 0.063 + i * 0.014, 0, 0], rad * 1.32, rad * 1.32, 7, i % 2 ? hex('#a5432f') : hex('#d9c79a'));
      g.rod([-w * 0.10, 0, 0], [w * 0.04, 0, 0], rad * 1.16, rad * 1.14, 7, hex('#6b4630')); g.rod([-w / 2, 0, 0], [-w / 2 + 0.045, 0, 0], rad * 1.2, rad * 1.2, 7, shade(metal, 0.7));
      break;
    }
    case 'club': {
      const R = clamp(Math.min(h, d) / 2, 0.034, 0.075), at = (u: number): number => 0.017 + (R - 0.017) * u * u * (3 - 2 * u), n = 7;
      for (let i = 0; i < n; i++) g.rod([-w / 2 + (i * w) / n, 0, 0], [-w / 2 + ((i + 1) * w) / n, 0, 0], at(Math.min(1, i / (n - 1.4))), at(Math.min(1, (i + 1) / (n - 1.4))) * (i === n - 1 ? 0.72 : 1), 8, T(0.72 + (i % 2) * 0.1), shade(wood, 1.15));
      for (let i = 0; i < 5; i++) { const a = i * 2.4, x = w * (0.16 + (i % 3) * 0.11); g.push().move(x, 0, 0).rotX(a); g.blob(0, R * 0.86, 0, 0.026, 0.018, 0.022, i, shade(wood, 0.55), shade(wood, 0.8), 0.1, true); g.pop(); }
      g.rod([w * 0.13, 0, 0], [w * 0.155, 0, 0], at(0.8) * 1.07, at(0.84) * 1.07, 9, v.material === 'iron' ? IRON : hex('#6b4630')); for (let i = 0; i < 5; i++) g.rod([-w * 0.45 + i * 0.022, 0, 0], [-w * 0.45 + 0.018 + i * 0.022, 0, 0], 0.0225, 0.0225, 7, shade(hex('#7c5235'), i % 2 ? 0.85 : 1.1));
      break;
    }
    case 'arrow': {
      const metal = v.material === 'pine' || v.material === 'driftwood' ? IRON : shade(v.material === 'iron' ? hex('#a9b0b3') : c, 1.05), red = hsl(0.02 + hue * 0.012, 0.55, 0.42), n = h > 0.035 ? 9 : 1, spread = n > 1 ? Math.min(h, 0.10) * 0.34 : 0;
      const worn = (q: ThingView): boolean => q.heldBy?.slot === 'back', lie = part('solid', (q, _t, o) => { fset(o); return !worn(q); });
      for (let i = 0; i < n; i++) { const a = i * 2.4, k = Math.sqrt(i / n) * spread; dart(lie, -w / 2 + (i % 3) * 0.012, w / 2 - (i % 4) * 0.01, Math.cos(a) * k, Math.sin(a) * k, 0.0055, metal, red); }
      if (n > 1) for (const x of [-0.16, 0.2]) lie.rod([w * x, 0, 0], [w * x + 0.02, 0, 0], spread + 0.011, spread + 0.011, 8, hex('#c9b27c'));
      // On a back they stand in a quiver.
      const case_ = part('solid', (q, _t, o) => { fset(o); return worn(q); }), x1 = w / 2, x0 = -w * 0.22, hide = hex('#7c5235');
      for (let i = 0; i < Math.max(3, n); i++) { const a = i * 2.4, k = Math.sqrt(i / 9) * 0.034; dart(case_, -w / 2 + ((i * 7) % 5) * 0.012, w * 0.2, Math.cos(a) * k, Math.sin(a) * k, 0.0055, metal, red); }
      case_.rod([x0, 0, 0], [x1, 0, 0], 0.052, 0.040, 9, hide, shade(hide, 0.5)); for (const x of [x0 - 0.004, x1 - 0.03]) case_.rod([x, 0, 0], [x + 0.034, 0, 0], 0.056, 0.053, 9, hex('#a88a4c'), shade(hide, 0.4)); case_.rod([w * 0.1, 0, 0], [w * 0.13, 0, 0], 0.0495, 0.049, 9, hex('#a5432f'));
      // Too fast for the eye: the air behind it is drawn instead.
      part('solid', (_q, _t, o, live) => { fset(o); return (live?.fly ?? 0) > 0; }).leaf([[-w * 0.1, 0.004, 0], [-w / 2 - 0.1, 0.016, 0], [-w / 2 - 2.2, 0, 0], [-w / 2 - 0.1, -0.016, 0], [-w * 0.1, -0.004, 0]], hex('#f4efe2')).leaf([[-w * 0.1, 0, 0.004], [-w / 2 - 0.1, 0, 0.016], [-w / 2 - 2.2, 0, 0], [-w / 2 - 0.1, 0, -0.016], [-w * 0.1, 0, -0.004]], hex('#f4efe2'));
      break;
    }
    case 'bow': {
      const D = bowDepth(size), g0 = w * 0.07, X = w / 2 - g0, n = 7, y = (u: number): number => -D * (1.34 * u ** 1.6 - 0.34 * u ** 7);
      g.rod([-g0 * 1.1, D / 2, 0], [g0 * 1.1, D / 2, 0], 0.018, 0.018, 8, hex('#6b4630')); for (const e of [-1, 1]) g.rod([e * g0, D / 2, 0], [e * g0 * 1.25, D / 2, 0], 0.0205, 0.0185, 8, hex('#a5432f'));
      const bend = (live?: { pull: number }): number => Math.min(0.62, Math.max(0, live?.pull ?? 0) * 0.95 * (0.65 / Math.max(0.3, X)));
      for (const e of [-1, 1]) {
        const limb = part('solid', (_q, _t, o, live) => { fset(o, e * g0, D / 2, 0); frotZ(o, -e * bend(live)); return true; });
        for (let i = 0; i < n; i++) { const u = i / n, q = (i + 1) / n; limb.beam([e * X * u, y(u), 0], [e * X * q, y(q), 0], 0.030 - u * 0.012, 0.022 - u * 0.010, shade(wood, i % 2 ? 0.80 : 0.92)); }
        for (const u of [0.3, 0.62]) limb.beam([e * X * (u - 0.02), y(u - 0.02), 0], [e * X * (u + 0.02), y(u + 0.02), 0], 0.031, 0.024, hex('#d9c79a'));
        limb.blob(e * X, y(1), 0, 0.012, 0.010, 0.010, 2, hex('#efe6d2'), hex('#efe6d2'), 0.02, true);
        // Each half of the string runs from its tip to the fingers.
        part('solid', (_q, _t, o, live) => { const a = -e * bend(live), tx = e * g0 + Math.cos(a) * e * X - Math.sin(a) * y(1), ty = D / 2 + Math.sin(a) * e * X + Math.cos(a) * y(1); fset(o, tx, ty, 0); o[0] = -tx; o[1] = -D / 2 - (live?.pull ?? 0) - ty; return true; }).rod([0, 0, 0], [1, 0, 0], 0.0028, 0.0028, 4, hex('#efe8d6'));
      }
      const ready = part('solid', (_q, _t, o, live) => { fset(o, 0, -D / 2 - (live?.pull ?? 0), 0.012); return live?.nock === true; }); ready.push().rotZ(Math.PI / 2); dart(ready, 0, 0.74, 0, 0, 0.0055, IRON, hex('#a5432f')); ready.pop();
      break;
    }
    case 'helmet': {
      // Off the head it stands on its rim.
      const iron = v.material === 'iron', k = iron ? hex('#a7b0b5') : hex('#7a5133'), rim = iron ? hex('#5d666c') : hex('#4b301e'), tall = iron && h >= 0.25, rx = w / 2, rz = d / 2;
      const line: [number, number][] = tall ? [[rx, 0], [rx * 1.02, 0.02], [rx * 0.97, 0.025], [rx * 1.0, h * 0.55], [rx * 0.96, h * 0.88], [rx * 0.80, h * 0.96], [0, h]] : [[rx, 0], [rx * 1.02, h * 0.14], [rx * 0.96, h * 0.16], [rx * 0.92, h * 0.45], [rx * 0.70, h * 0.78], [rx * 0.34, h * 0.95], [0, h]];
      g.push().move(0, -h / 2, 0).scale(1, 1, rz / rx).lathe(line, 18, [rim, rim, k, k, shade(k, 1.15), shade(k, 1.3), shade(k, 1.3)]).lathe(line.map(([x, y]): [number, number] => [x * 0.95, y * 0.96]), 18, shade(k, 0.5), true).pop();
      if (tall) { g.box(0, 0.02, -rz * 1.0, w * 0.72, h * 0.13, 0.012, hex('#b8964e')); g.box(0, 0.0, -rz * 1.01, 0.022, h * 0.9, 0.014, hex('#b8964e')); for (const e of [-1, 1]) g.box(e * w * 0.18, 0.02, -rz * 1.03, w * 0.26, 0.012, 0.008, hex('#14171a')); }
      else if (iron) { g.beam([0, -h * 0.36, -rz], [0, -h * 0.5 - 0.05, -rz - 0.012], 0.022, 0.012, k); for (let i = 0; i < 10; i++) { const a = i * 0.6283; g.blob(Math.cos(a) * rx * 1.02, -h * 0.42, Math.sin(a) * rz * 1.02, 0.005, 0.005, 0.005, i, hex('#b8964e'), hex('#d7b768'), 0.02, true); } }
      break;
    }
    case 'armour': {
      // Off the body it stands by itself, a trunk with two short sleeves.
      const iron = v.material === 'iron', plate = iron && d >= 0.32, k = plate ? hex('#a7b0b5') : iron ? hex('#8a949a') : v.material === 'cloth' ? hex('#c3b189') : hex('#7a5133'), n = 9, rx = w * 0.36, rz = d * 0.44, at = (i: number, a: number): P3 => { const t = i / n, r = 1.12 - 0.26 * Math.sin(t * Math.PI) - (t > 0.86 ? (t - 0.86) * 4.2 : 0) + (t > 0.5 && t <= 0.86 ? 0.2 * (t - 0.5) : 0); return [Math.cos(a) * rx * r, -h / 2 + h * t, Math.sin(a) * rz * r]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < 20; j++) { const a = (j / 20) * 6.2832, b = ((j + 1) / 20) * 6.2832; g.leaf([at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)], shade(i === 3 ? hex('#5a3c26') : k, plate ? (i % 3 ? 1.08 : 0.86) : iron ? ((i + j) % 2 ? 1.14 : 0.86) : v.material === 'cloth' ? (j % 3 ? 1.04 : 0.76) : 0.95 + (j % 2) * 0.08)); }
      for (const e of [-1, 1]) if (plate) { g.blob(e * w * 0.40, h * 0.30, 0, w * 0.12, h * 0.08, d * 0.30, e + 2, k, shade(k, 1.25), 0.01, true); } else g.rod([e * w * 0.30, h * 0.36, 0], [e * w * 0.48, h * 0.12, 0], d * 0.23, d * 0.19, 9, k, shade(k, 0.45));
      break;
    }
    case 'shield': {
      // Planks under paint, an iron rim and a boss. The front looks along -z.
      const arms = v.crest, rx = w / 2, ry = h / 2, field = arms ? hex(arms.field) : hsl([0.02, 0.56, 0.32, 0.10, 0.60, 0.95, 0.46][hue] ?? 0.1, 0.42, 0.36), mark = arms ? hex(arms.charge) : hue % 2 ? hex('#d9c08a') : hex('#e6dcc4'), n = 7, z0 = -d * 0.12;
      const p = (i: number, k: number): P3 => { const a = (i / 24) * 6.2832; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, z0 - (1 - k * k) * d * 0.20]; }, rings = [arms ? 0 : 0.18, 0.50, 0.70, 0.99];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 24; i++) g.leaf([p(i, rings[j]), p(i, rings[j + 1]), p(i + 1, rings[j + 1]), p(i + 1, rings[j])], shade(arms ? field : hue % 3 === 0 && j === 2 && Math.floor(i / 3) % 2 ? mark : j === 1 ? mark : field, 0.93 + ((i * 5) % 4) * 0.045));
      for (let i = 0; i < n; i++) { const a = -rx * 0.97 + (i * rx * 1.94) / n, b = a + (rx * 1.94) / n, y = (x: number): number => ry * 0.97 * Math.sqrt(Math.max(0, 1 - (x / (rx * 0.985)) ** 2)), z = z0 + d * 0.10; g.leaf([[a, y(a), z], [b, y(b), z], [b, -y(b), z], [a, -y(a), z]], shade(wood, 0.84 + ((i * 5) % 4) * 0.08)); }
      for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, b = ((i + 1) / 24) * 6.2832; g.rod([Math.cos(a) * rx * 0.985, Math.sin(a) * ry * 0.985, z0], [Math.cos(b) * rx * 0.985, Math.sin(b) * ry * 0.985, z0], Math.max(0.011, d * 0.17), Math.max(0.011, d * 0.17), 5, shade(IRON, i % 3 ? 1.02 : 1.2)); }
      // Painted arms take the place of the boss.
      if (arms) layCrest(arms.sign, 1, (u, q) => [-u * rx * 0.66, q * ry * 0.66, z0 - (1 - (u * u + q * q) * 0.4356) * d * 0.20 - 0.004], (a, b, c0) => { g.tri(a, b, c0, mark); });
      const R = Math.min(rx, ry) * 0.24; if (!arms) g.push().move(0, 0, z0 - d * 0.14).rotX(-Math.PI / 2).lathe([[R * 1.35, 0], [R * 1.3, 0.008], [R, 0.012], [R * 0.72, d * 0.36], [0, d * 0.5]], 12, [shade(IRON, 0.9), shade(IRON, 1.05), shade(IRON, 1.15), shade(IRON, 1.35), shade(IRON, 1.5)]).pop();
      g.box(0, 0, d * 0.16, w * 0.82, 0.045, 0.02, T(0.7)); g.rod([-0.07, 0, d * 0.34], [0.07, 0, d * 0.34], 0.012, 0.012, 6, hex('#6b4630'));
      break;
    }
    case 'knife': handle(-w / 2, -w * 0.12, Math.max(0.011, h * 0.32)); g.leaf([[-w * 0.12, -h * 0.3, 0], [w * 0.38, -h * 0.3, 0], [w / 2, h * 0.2, 0], [-w * 0.12, h * 0.4, 0]], hex('#c9ced0')); break;
    case 'handsaw': {
      g.box(-w * 0.4, 0, 0, w * 0.2, h * 0.85, 0.024, T());
      const n = 22;
      for (let i = 0; i < n; i++) { const x0 = -w * 0.32 + (i * w * 0.82) / n, x1 = -w * 0.32 + ((i + 1) * w * 0.82) / n, k0 = 0.42 - i / n * 0.28, k1 = 0.42 - (i + 1) / n * 0.28; g.leaf([[x0, -h * 0.4, 0], [(x0 + x1) / 2, -h * 0.5, 0], [x1, -h * 0.4, 0], [x1, h * k1, 0], [x0, h * k0, 0]], hex('#c3c9cc')); }
      break;
    }
    case 'hammer': if (w > 0.6) { const head = v.material === 'stone' ? hex('#8b8880') : IRON; handle(-w / 2, w * 0.44, 0.017); g.box(w * 0.42, 0, 0, w * 0.08, h * 0.34, 0.05, shade(head, 0.95)); for (const e of [-1, 1]) { g.box(w * 0.41, e * h * 0.26, 0, w * 0.06, h * 0.24, 0.036, shade(head, 1.05)); g.box(w * 0.385, e * h * 0.43, 0, w * 0.035, h * 0.16, 0.02, shade(head, 1.25)); } break; }
      handle(-w / 2, w * 0.44, 0.015); g.box(w * 0.42, 0, 0, w * 0.13, h * 0.95, Math.min(d, 0.05), shade(IRON, 0.95)); g.box(w * 0.42, h * 0.4, 0, w * 0.16, h * 0.2, Math.min(d, 0.06), shade(IRON, 1.2)); break;
    case 'spade': case 'hoe': {
      handle(-w / 2, w * 0.32, 0.017);
      if (m === 'spade') { g.rod([-w / 2, -h * 0.3, 0], [-w / 2, h * 0.3, 0], 0.014, 0.014, 5, T()); g.leaf([[w * 0.26, -h * 0.42, 0], [w * 0.44, -h * 0.45, 0.012], [w / 2, 0, 0.02], [w * 0.44, h * 0.45, 0.012], [w * 0.26, h * 0.42, 0]], hex('#9aa1a4')); }
      else { g.rod([w * 0.3, 0, 0], [w * 0.46, 0, 0], 0.012, 0.01, 5, IRON); g.push().move(w * 0.46, 0, 0).rotY(1.25).box(0.04, 0, 0, 0.11, h * 0.95, 0.008, hex('#969da0')).pop(); }
      break;
    }
    case 'needle': g.rod([-w / 2, 0, 0], [w / 2, 0, 0], Math.max(0.003, h / 2), 0.001, 5, hex('#d9d6c8')); break;
    case 'book': case 'register': {
      const cov = m === 'register' ? hex('#5c4030') : hsl([0.02, 0.58, 0.34, 0.08, 0.95, 0.48, 0.12][hue] ?? 0.1, 0.36, 0.32);
      const th = Math.min(0.006, h * 0.14);
      g.box(0, 0, 0, w - 0.012, h - th * 2, d - 0.014, shade(PAPER, 0.96));
      g.box(0, h / 2 - th / 2, 0, w, th, d, cov); g.box(0, -h / 2 + th / 2, 0, w, th, d, cov);
      g.box(-w / 2 + 0.004, 0, 0, 0.008, h, d, shade(cov, 0.85));
      for (const i of [-1, 1]) g.box(-w / 2 + 0.003, 0, i * d * 0.3, 0.012, h * 1.03, 0.012, MATERIAL.bronze);
      g.box(w * 0.04, h / 2 + 0.0006, -d * 0.2, w * 0.5, 0.0012, 0.02, MATERIAL.bronze);
      break;
    }
    case 'sheet': g.box(0, 0, 0, w, h, Math.max(0.002, d), PAPER); for (let i = 0; i < 7; i++) for (const z of [-1, 1]) g.box((r() - 0.5) * w * 0.12, h * (0.36 - i * 0.11), z * (Math.max(0.002, d) / 2 + 0.0006), w * (0.6 + r() * 0.16), h * 0.018, 0.0008, hex('#6b5d4c')); break;
    case 'plaque': case 'relief': case 'sign': {
      const flat = m === 'sign';
      const [W, H, D] = flat ? [w, h, d] : size;
      if (flat && H > 0.7) { g.box(0, -H * 0.2, 0, 0.07, H * 0.6, 0.06, T(0.85)); g.box(0, H * 0.25, 0, W, H * 0.45, Math.min(D, 0.05), T(1.1)); for (let i = 0; i < 2; i++) g.box(0, H * (0.33 - i * 0.14), -Math.min(D, 0.05) / 2 - 0.002, W * 0.66, 0.022, 0.004, DARK); break; }
      g.box(0, 0, 0, W, H, D, c);
      for (const y of [-1, 1]) g.box(0, y * (H / 2 - 0.012), -D / 2 - 0.004, W, 0.024, 0.01, shade(c, 0.85));
      for (const x of [-1, 1]) g.box(x * (W / 2 - 0.012), 0, -D / 2 - 0.004, 0.024, H, 0.01, shade(c, 0.85));
      if (m === 'relief' && v.material === 'stone') { // Signs cut in rows, in two hands: tall and thin above, low and broad below.
        const rr = rng(Math.round(W * 1000) + 7); for (let i = 0; i < 8; i++) { const low = i > 3, y = H * (0.37 - i * 0.1 - (low ? 0.05 : 0)); for (let x = -W * 0.4; x < W * 0.38;) { const a = W * (low ? 0.018 + rr() * 0.03 : 0.007), b = H * (low ? 0.022 : 0.03 + rr() * 0.035); if (rr() > 0.16) { g.box(x + a / 2, y, -D / 2 - 0.002, a, b, 0.006, shade(c, 0.5)); if (rr() < 0.4) g.box(x + a / 2, y + (rr() - 0.5) * b, -D / 2 - 0.002, a + W * 0.012, H * 0.007, 0.006, shade(c, 0.5)); } x += a + W * 0.012; } }
      } else if (m === 'relief') { const rr = rng(3); for (let i = 0; i < 9; i++) g.box((rr() - 0.5) * W * 0.7, (rr() - 0.5) * H * 0.7, -D / 2 - 0.006, W * (0.05 + rr() * 0.12), H * (0.06 + rr() * 0.12), 0.014, shade(c, 1.1)); }
      else for (let i = 0; i < 4; i++) g.box(0, H * (0.28 - i * 0.18), -D / 2 - 0.003, W * 0.7, H * 0.04, 0.005, shade(c, 0.55));
      break;
    }
    case 'key': g.rod([-w * 0.2, 0, 0], [w / 2, 0, 0], 0.006, 0.006, 5, c); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, b = ((i + 1) / 8) * 6.2832, R = Math.min(h / 2, w * 0.16); g.rod([-w * 0.32 + Math.cos(a) * R, Math.sin(a) * R, 0], [-w * 0.32 + Math.cos(b) * R, Math.sin(b) * R, 0], 0.005, 0.005, 4, c); } g.box(w * 0.42, -h * 0.2, 0, w * 0.05, h * 0.4, 0.007, c); g.box(w * 0.32, -h * 0.16, 0, w * 0.04, h * 0.3, 0.007, c); break;
    case 'seal': handle(-w / 2, w * 0.3, h * 0.24); g.rod([w * 0.28, 0, 0], [w / 2, 0, 0], h * 0.46, h * 0.5, 10, MATERIAL.bronze); break;
    case 'tally': g.box(0, 0, 0, w, h, d, shade(wood, 1.25)); for (let i = 0; i < 9; i++) g.box(-w * 0.4 + i * w * 0.09, h / 2, 0, w * 0.018, 0.004, d * 0.9, DARK); break;
    case 'food': if (v.food) { edible(g, r, v.food, w, h, d); break; } heap(g, r, w * 0.38, d * 0.38, -h * 0.1, 'food'); g.blob(0, -h * 0.12, 0, w * 0.46, h * 0.36, d * 0.46, 4, hex('#b87a3c'), hex('#dfa95c'), 0.06, true); for (let i = -1; i <= 1; i++) g.push().move(i * w * 0.2, h * 0.17, 0).rotY(0.5).box(0, 0, 0, w * 0.04, 0.012, d * 0.5, hex('#f0d6a0')).pop(); break;
    case 'seed': for (let i = 0; i < 16; i++) g.blob((r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.6, (r() - 0.5) * d * 0.8, w * 0.09, h * 0.18, w * 0.06, i, hex('#a8854a'), hex('#d8bd80'), 0.1); break;
    case 'herb': for (let i = 0; i < 12; i++) { const a = i * 2.4, k = 0.4 + r() * 0.5; g.push().move(0, -h / 2, 0).rotY(a).rotZ(0.25 + r() * 0.3); g.leaf([[0, 0, 0], [0.012, h * k * 0.6, 0.012], [0, h * k * 1.2, 0], [-0.012, h * k * 0.6, -0.012]], shade(LEAF, 0.8 + r() * 0.5)); g.pop(); } g.cylinder(0, -h * 0.3, 0, 0.014, 0.014, 0.02, 6, hex('#c9b27c')); break;
    case 'counterweight': g.cylinder(0, -h / 2, 0, Math.min(w, d) / 2, Math.min(w, d) * 0.44, h * 0.86, 10, c); for (let i = 0; i < 2; i++) g.cylinder(0, -h / 2 + h * (0.2 + i * 0.4), 0, Math.min(w, d) * 0.505, Math.min(w, d) * 0.5, h * 0.06, 10, shade(IRON, 0.8), null); g.rod([-0.05, h * 0.36, 0], [0, h / 2, 0], 0.012, 0.012, 5, IRON); g.rod([0.05, h * 0.36, 0], [0, h / 2, 0], 0.012, 0.012, 5, IRON); break;
    case 'lever': { const arm = part('solid', (s, _t, o) => { fset(o, -w * 0.4, 0, 0); frotZ(o, (clamp(s.state?.open ?? 0.5, 0, 1) - 0.5) * 0.9); return true; }); arm.rod([0, 0, 0], [w * 0.86, 0, 0], Math.max(0.014, h * 0.18), Math.max(0.012, h * 0.15), 6, T()); arm.blob(w * 0.88, 0, 0, h * 0.3, h * 0.3, h * 0.3, 2, hex('#8b3f2c'), hex('#b55a3e'), 0.03); g.rod([-w * 0.4, 0, -d / 2], [-w * 0.4, 0, d / 2], h * 0.34, h * 0.34, 8, IRON); break; }
    case 'resonator': g.box(0, 0, 0, w, h, d, T(1.05)); for (let i = 0; i < 6; i++) g.box(0, h * (0.36 - i * 0.14), -d / 2 - 0.004, w * 0.94, 0.003, 0.003, MATERIAL.bronze); g.poly(Array.from({ length: 14 }, (_, i): P3 => { const a = (-i / 14) * 6.2832; return [w * 0.18 + Math.cos(a) * h * 0.24, Math.sin(a) * h * 0.24, -d / 2 - 0.0015]; }), DARK); break;
    case 'drum': { const R = Math.min(w, d) / 2; g.cylinder(0, -h / 2, 0, R * 0.92, R * 0.96, h, 14, T(0.9), hex('#e9dcbd')); g.cylinder(0, h * 0.38, 0, R, R, h * 0.1, 14, hex('#8f3f2e'), null); g.cylinder(0, -h * 0.48, 0, R, R, h * 0.1, 14, hex('#8f3f2e'), null); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832, b = ((i + 0.5) / 10) * 6.2832; g.rod([Math.cos(a) * R * 0.98, h * 0.38, Math.sin(a) * R * 0.98], [Math.cos(b) * R * 0.98, -h * 0.38, Math.sin(b) * R * 0.98], 0.006, 0.006, 3, hex('#ddcda4')); } break; }
    case 'controller': {
      const q = hex('#3f6b52');
      g.box(0, -h * 0.3, 0, w, h * 0.4, d, q);
      const rr = rng(9);
      for (let i = 0; i < 6; i++) g.box((rr() - 0.5) * w * 0.7, 0, (rr() - 0.5) * d * 0.7, w * (0.1 + rr() * 0.12), h * 0.4, d * (0.1 + rr() * 0.12), i % 3 ? hex('#2a2d2e') : MATERIAL.bronze);
      for (let i = 0; i < 8; i++) g.box(-w * 0.4 + i * w * 0.114, -h * 0.02, -d * 0.44, w * 0.05, h * 0.3, d * 0.06, hex('#d6b25c'));
      part('glow', (s, _t, o) => { fset(o); return (s.state?.lit ?? 0) > 0.02; }).box(w * 0.38, h * 0.1, d * 0.38, 0.012, 0.012, 0.012, hex('#8cf08a'));
      break;
    }
    case 'battery': g.box(0, -h * 0.06, 0, w, h * 0.88, d, hex('#4a4f45')); g.box(0, -h * 0.02, 0, w * 1.004, h * 0.3, d * 1.004, hex('#c08a3c')); for (const i of [-1, 1]) g.cylinder(i * w * 0.27, h * 0.38, 0, Math.min(w, d) * 0.1, Math.min(w, d) * 0.09, h * 0.12, 7, i > 0 ? hex('#b8503a') : IRON); break;
    case 'generator': case 'motor': {
      const L = Math.max(w, d), alongX = w >= d, R = Math.min(h, Math.min(w, d)) * 0.46;
      g.push(); if (!alongX) g.rotY(Math.PI / 2);
      const y = -h / 2 + R + h * 0.06;
      g.rod([-L * 0.36, y, 0], [L * 0.3, y, 0], R, R, 14, m === 'motor' ? hex('#4a7f77') : hex('#6b5f4a'), shade(IRON, 0.9));
      for (let i = 0; i < 7; i++) g.rod([-L * 0.3 + i * L * 0.085, y, 0], [-L * 0.3 + i * L * 0.085 + 0.012, y, 0], R * 1.05, R * 1.05, 14, m === 'motor' ? hex('#3c6a63') : hex('#c0703c'));
      g.box(0, -h / 2 + h * 0.04, 0, L * 0.7, h * 0.08, R * 1.9, IRON);
      g.pop();
      const spin = part('solid', (s, t, o) => { fset(o, 0, y, 0); if (!alongX) frotY(o, Math.PI / 2); frotX(o, t * clamp(s.state?.spin ?? 0, -26, 26)); return true; });
      spin.rod([L * 0.28, 0, 0], [L * 0.5, 0, 0], R * 0.16, R * 0.16, 7, hex('#b9bec0'));
      spin.box(L * 0.43, 0, 0, L * 0.05, R * 0.9, R * 0.16, IRON);
      spin.box(L * 0.43, 0, 0, L * 0.05, R * 0.16, R * 0.9, IRON);
      break;
    }
    case 'actuator': { g.box(-w * 0.18, 0, 0, w * 0.6, h, d, hex('#4a7f77')); g.box(-w * 0.18, 0, 0, w * 0.1, h * 1.02, d * 1.02, IRON); const rod = part('solid', (s, _t, o) => { fset(o, clamp(s.state?.open ?? 0, 0, 1) * w * 0.3, 0, 0); return true; }); rod.rod([-w * 0.1, 0, 0], [w * 0.4, 0, 0], h * 0.18, h * 0.18, 7, hex('#c5cacb')); rod.box(w * 0.44, 0, 0, w * 0.1, h * 0.55, d * 0.55, IRON); break; }
    case 'switch': { g.box(0, -h * 0.1, 0, w, h * 0.8, d, hex('#e3dac2')); const t2 = part('solid', (s, _t, o) => { fset(o, 0, h * 0.28, 0); frotZ(o, (s.state?.open ?? 0) > 0.5 ? -0.5 : 0.5); return true; }); t2.box(0, h * 0.2, 0, w * 0.18, h * 0.5, d * 0.3, DARK); break; }
    case 'light_sensor': g.box(0, -h * 0.2, 0, w, h * 0.6, d, hex('#3f6b52')); g.blob(0, h * 0.2, 0, w * 0.32, h * 0.3, d * 0.32, 3, hex('#9ec7c9'), hex('#e6f5f2'), 0.02, true); break;
    case 'compass': { const R = Math.min(w, d) / 2; g.cylinder(0, -h / 2, 0, R, R, h * 0.7, 14, MATERIAL.bronze, hex('#f1e7cf')); const n = part('solid', (s, _t, o) => { fset(o, 0, h * 0.26, 0); if (s.state?.spin) frotY(o, s.state.spin); return true; }); n.leaf([[-R * 0.12, 0, 0], [0, 0, R * 0.75], [R * 0.12, 0, 0]], hex('#39454a')); n.leaf([[-R * 0.12, 0, 0], [R * 0.12, 0, 0], [0, 0, -R * 0.75]], hex('#b8452f')); break; }
    case 'fastener': g.rod([-w / 2, 0, 0], [w * 0.36, 0, 0], h * 0.26, h * 0.26, 6, c); g.rod([w * 0.34, 0, 0], [w / 2, 0, 0], h * 0.5, h * 0.5, 6, shade(c, 1.12)); break;
    case 'ball': {
      const q = [hex('#a8643a'), hex('#c98a4a'), hex('#8f4a36')], R = w / 2;
      // Sewn from six leathers.
      for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) {
        const p = (a: number, b: number): P3 => { const t2 = (b / 8) * Math.PI - Math.PI / 2, a2 = (a / 12) * Math.PI * 2; return [Math.cos(a2) * Math.cos(t2) * R, Math.sin(t2) * R, -Math.sin(a2) * Math.cos(t2) * R]; };
        const cc = shade(q[Math.floor(i / 2) % 3], j === 0 || j === 7 ? 0.7 : 1);
        if (j === 0) g.tri(p(i, 0), p(i + 1, 1), p(i, 1), cc); else if (j === 7) g.tri(p(i, 7), p(i + 1, 7), p(i, 8), cc); else g.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), cc);
      }
      break;
    }
    case 'doll': {
      const dress = hsl(hue / 7 + 0.02, 0.45, 0.45), skin = hex('#e6c9a0'), yarn = hsl(0.06 + hue * 0.01, 0.5, 0.3), t = Math.min(h, d);
      g.push().rotZ(-Math.PI / 2);
      g.blob(0, w * 0.32, 0, t * 0.9, w * 0.17, t * 0.62, 3, skin, skin, 0.03, true);
      g.blob(0, w * 0.37, t * 0.16, t * 1.02, w * 0.16, t * 0.62, 5, yarn, shade(yarn, 1.3), 0.12, true);
      for (const e of [-1, 1]) { g.box(e * t * 0.32, w * 0.32, -t * 0.62, t * 0.13, t * 0.17, t * 0.06, DARK); g.rod([e * t * 0.35, w * 0.12, 0], [e * h * 0.46, w * 0.0, 0], t * 0.22, t * 0.19, 6, skin); g.rod([e * t * 0.36, -w * 0.2, 0], [e * t * 0.42, -w * 0.48, 0], t * 0.24, t * 0.26, 6, hex('#efe4cc')); }
      g.lathe([[0, -w * 0.27], [t * 0.98, -w * 0.28], [t * 0.62, -w * 0.02], [t * 0.46, w * 0.17], [0, w * 0.19]], 9, [shade(dress, 0.6), shade(dress, 0.9), dress, dress]);
      g.cylinder(0, -w * 0.03, 0, t * 0.66, t * 0.64, w * 0.035, 9, hex('#e9dcb8'), null);
      g.pop();
      break;
    }
    case 'hoop': {
      const R = Math.min(w, d) / 2 - 0.012, n = 28, th = Math.max(0.012, h * 0.45);
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; g.rod([Math.cos(a) * R, 0, Math.sin(a) * R], [Math.cos(b) * R, 0, Math.sin(b) * R], th, th, 5, i % 7 === 0 ? hex('#a5432f') : T(1.1)); }
      break;
    }
    case 'swing': {
      const x = w / 2 - 0.09, top2 = h * 0.47;
      for (const e of [-1, 1]) { for (const j of [-1, 1]) g.rod([e * x, -h / 2, j * (d / 2 - 0.06)], [e * (x - 0.06), top2 + 0.05, -j * 0.03], 0.055, 0.045, 7, T(0.9), shade(wood, 1.2)); g.rod([e * (x - 0.02), -h * 0.12, -d * 0.24], [e * (x - 0.02), -h * 0.12, d * 0.24], 0.028, 0.028, 6, T(0.85)); }
      g.rod([-w / 2, top2, 0], [w / 2, top2, 0], 0.055, 0.055, 8, T(1.05), shade(wood, 1.25));
      const L = h * 0.72, seat = part('solid', (_q, _t, o, live) => { fset(o, 0, top2, 0); frotX(o, live?.angle ?? 0); return true; });
      for (const e of [-1, 1]) { seat.rod([e * 0.26, 0, 0], [e * 0.24, -L, 0], 0.012, 0.012, 4, hex('#c4ab74')); seat.rod([e * 0.26, -0.03, 0], [e * 0.26, 0.05, 0], 0.03, 0.03, 6, hex('#b39a63')); }
      seat.box(0, -L - 0.018, 0, 0.56, 0.036, 0.24, T(1.12));
      break;
    }
    case 'flute': g.rod([-w / 2, 0, 0], [w / 2, 0, 0], h * 0.5, h * 0.46, 8, shade(wood, 0.9), shade(wood, 0.5)); for (const x of [-0.47, -0.2, 0.42]) g.rod([w * x, 0, 0], [w * x + 0.012, 0, 0], h * 0.56, h * 0.56, 8, MATERIAL.bronze); for (let i = 0; i < 6; i++) g.box(w * (-0.04 + i * 0.07), h * 0.47, 0, 0.008, 0.003, 0.008, DARK); g.box(-w * 0.34, h * 0.48, 0, 0.014, 0.003, 0.009, DARK); break;
    // The neck points along the x axis, the strings lie on the upper side.
    case 'lute': case 'fiddle': {
      const L = m === 'lute', belly = L ? 0.26 : 0.24, bx = -w * 0.24, n = L ? 4 : 3, q = T(1.05), dark = shade(wood, 0.45);
      g.blob(bx, 0, 0, w * belly, h * 0.46, d * (L ? 0.5 : 0.42), 4, shade(wood, 0.7), q, 0.01, true); if (!L) { g.blob(bx + w * 0.2, 0, 0, w * 0.13, h * 0.42, d * 0.34, 4, shade(wood, 0.7), q, 0.01, true); g.box(bx, h * 0.47, 0, 0.012, 0.028, d * 0.24, dark); } else g.cylinder(bx + w * 0.07, h * 0.45, 0, d * 0.13, d * 0.13, 0.004, 12, DARK);
      g.box(w * 0.22, h * 0.32, 0, w * 0.5, h * 0.16, d * 0.13, dark); g.box(w * 0.47, h * 0.26, 0, w * 0.07, h * 0.2, d * 0.2, dark); g.box(bx - w * 0.12, h * 0.48, 0, 0.012, 0.012, d * 0.3, dark);
      for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * d * 0.034; g.rod([bx - w * 0.12, h * 0.55, z * 1.7], [w * 0.46, h * 0.42, z], 0.0012, 0.0012, 3, hex('#e9dfc2')); g.rod([w * (0.45 + 0.012 * i), h * 0.26, i % 2 ? d * 0.1 : -d * 0.1], [w * (0.45 + 0.012 * i), h * 0.26, i % 2 ? d * 0.17 : -d * 0.17], 0.005, 0.007, 5, T(0.7)); } break;
    }
    // The three bars stand in the plane of the two longer sides, whichever they are, with a string for every step between them.
    case 'harp': {
      const q = shade(wood, 0.85), flat = h > d, thin = Math.min(h, d), wide = Math.max(h, d), at = (x: number, y: number): P3 => (flat ? [x, y, 0] : [x, 0, y]), x0 = -w * 0.46, x1 = w * 0.45, low = -wide * 0.42, top = wide * 0.46, knee: P3 = at(w * 0.26, top);
      g.rod(at(x0, low), at(x1, low + wide * 0.1), thin * 0.46, thin * 0.3, 8, T(1.05), q); g.rod(at(x1, low + wide * 0.1), knee, thin * 0.2, thin * 0.17, 7, q); const bow = at(-w * 0.16, low + wide * 0.68); g.rod(knee, bow, thin * 0.17, thin * 0.19, 7, q); g.rod(bow, at(x0, low), thin * 0.19, thin * 0.22, 7, q);
      for (let i = 0; i < 12; i++) { const u = (i + 1.4) / 13.6, a = x0 + (x1 - x0) * u, b = a - w * 0.05 * u, y = b < -w * 0.16 ? low + wide * 0.68 * ((b - x0) / (-w * 0.16 - x0)) : b < w * 0.26 ? low + wide * (0.68 + 0.2 * ((b + w * 0.16) / (w * 0.42))) : top + (low + wide * 0.1 - top) * ((b - w * 0.26) / (x1 - w * 0.26)); g.rod(at(a, low + wide * 0.1 * u), at(b, y), 0.0013, 0.0013, 3, hex(i % 5 === 0 ? '#b2543c' : '#ece3c8')); } break;
    }
    case 'horn': { const n = 9; for (let i = 0; i < n; i++) { const at = (u: number): P3 => [w * (u - 0.5), h * (0.9 * u * u - 0.3), 0]; g.rod(at(i / n), at((i + 1) / n), h * (0.1 + 0.4 * (i / n) ** 1.6), h * (0.1 + 0.4 * ((i + 1) / n) ** 1.6), 10, i === 0 || i === n - 1 ? hex('#8a5f36') : T(0.95 + 0.02 * i), i === n - 1 ? DARK : undefined); } break; }
    case 'handdrum': { const R = h / 2; g.rod([-w * 0.42, 0, 0], [w * 0.42, 0, 0], R * 0.97, R * 0.97, 18, hex('#7c4a2c')); g.rod([w * 0.4, 0, 0], [w * 0.5, 0, 0], R, R, 18, hex('#9a6238'), hex('#ead9b4')); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.2832, b = ((i + 0.5) / 9) * 6.2832; g.rod([w * 0.42, Math.cos(a) * R, Math.sin(a) * R], [-w * 0.4, Math.cos(b) * R, Math.sin(b) * R], 0.0022, 0.0022, 3, hex('#d9c79c')); } break; }
    case 'handbell': { const R = Math.min(w, d) / 2; g.lathe([[R * 0.98, -h / 2], [R * 0.8, -h * 0.36], [R * 0.6, -h * 0.08], [R * 0.36, h * 0.06], [0, h * 0.08]], 14, c); g.lathe([[R * 0.9, -h / 2 + 0.002], [R * 0.5, -h * 0.1]], 14, DARK, true); g.rod([0, h * 0.06, 0], [0, h * 0.5, 0], R * 0.18, R * 0.24, 7, shade(wood, 0.7)); break; }
    case 'speaker': { g.box(0, 0, 0, w, h, d, T(0.95)); g.poly(Array.from({ length: 18 }, (_, i): P3 => { const a = (-i / 18) * 6.2832; return [Math.cos(a) * w * 0.36, Math.sin(a) * w * 0.36, -d / 2 - 0.0015]; }), DARK); g.poly(Array.from({ length: 12 }, (_, i): P3 => { const a = (-i / 12) * 6.2832; return [Math.cos(a) * w * 0.12, Math.sin(a) * w * 0.12, -d / 2 - 0.004]; }), hex('#8d8574')); for (const e of [-1, 1]) g.rod([e * w * 0.2, h * 0.5, d * 0.3], [e * w * 0.2, h * 0.58, d * 0.3], 0.006, 0.006, 6, hex('#c0703c')); break; }
    case 'broom': {
      handle(-w / 2, w * 0.26, 0.015);
      g.rod([w * 0.18, 0, 0], [w * 0.27, 0, 0], 0.024, 0.034, 7, hex('#8f4b3a'));
      for (let i = 0; i < 26; i++) { const u = (i % 13) / 6 - 1, z = (i < 13 ? -1 : 1) * d * 0.16, y = u * h * 0.44; g.beam([w * 0.24, y * 0.22, z * 0.5], [w * (0.5 - r() * 0.02), y, z], d * 0.30, h * 0.075, shade(hex('#c9a65a'), 0.82 + r() * 0.36)); }
      g.beam([w * 0.335, -h * 0.24, 0], [w * 0.335, h * 0.24, 0], d * 0.8, 0.014, hex('#8f4b3a'));
      break;
    }
    case 'bucket': {
      const R = Math.min(w, d) / 2, n = 12;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 0.95) / n) * 6.2832, q = T(); g.quad([Math.cos(a) * R * 0.8, -h / 2, -Math.sin(a) * R * 0.8], [Math.cos(b) * R * 0.8, -h / 2, -Math.sin(b) * R * 0.8], [Math.cos(b) * R * 0.97, h / 2, -Math.sin(b) * R * 0.97], [Math.cos(a) * R * 0.97, h / 2, -Math.sin(a) * R * 0.97], q); }
      g.lathe([[R * 0.77, -h / 2 + 0.02], [R * 0.93, h / 2]], 12, shade(wood, 0.6), true); g.lathe([[R * 0.765, -h / 2 + 0.01], [R * 0.925, h / 2 - 0.01]], 12, shade(wood, 0.42)); g.cylinder(0, -h / 2, 0, R * 0.78, R * 0.78, 0.022, 12, T(0.7));
      for (const y of [0.18, 0.78]) g.cylinder(0, -h / 2 + h * y, 0, R * (0.815 + y * 0.17), R * (0.83 + y * 0.17), h * 0.07, 14, shade(IRON, 0.95), null);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI, b = ((i + 1) / 7) * Math.PI; g.rod([Math.cos(a) * R * 0.96, h * 0.42 + Math.sin(a) * R * 0.55, 0], [Math.cos(b) * R * 0.96, h * 0.42 + Math.sin(b) * R * 0.55, 0], 0.006, 0.006, 4, IRON); }
      if (fill > 0.02) g.cylinder(0, -h / 2 + h * (0.12 + fill * 0.76), 0, R * 0.9, R * 0.9, 0.004, 12, hex('#5a9a98'));
      break;
    }
    case 'fishing_rod': {
      const t = Math.min(h, d) / 2;
      for (let i = 0; i < 6; i++) g.rod([-w / 2 + (i * w) / 6, 0, 0], [-w / 2 + ((i + 1) * w) / 6, 0, 0], t * (1 - i * 0.13), t * (1 - (i + 1) * 0.13), 6, i === 0 ? hex('#7a5a3a') : shade(hex('#c2a25e'), 0.94 + (i % 2) * 0.12));
      g.rod([-w * 0.32, 0, 0], [-w * 0.29, 0, 0], t * 1.7, t * 1.7, 7, hex('#a5432f'));
      // The line hangs straight down, whichever way the rod points.
      const line = part('solid', (q, time, o, live) => { if (!q.heldBy || !live) return hidden(o); const f = live.draw; o[0] = f[0]; o[1] = f[3]; o[2] = f[6]; o[3] = f[1]; o[4] = f[4]; o[5] = f[7]; o[6] = f[2]; o[7] = f[5]; o[8] = f[8]; o[9] = w / 2; o[10] = 0; o[11] = 0; frotZ(o, Math.sin(time * 1.1 + q.tint * 9) * 0.05); frotX(o, Math.sin(time * 0.8 + q.tint * 5) * 0.05); return true; });
      line.rod([0, 0, 0], [0, -1.25, 0], 0.0022, 0.0022, 3, hex('#efe8d6')); line.blob(0, -1.25, 0, 0.017, 0.026, 0.017, 2, hex('#e9e0c8'), hex('#c43c30'), 0.02);
      break;
    }
    case 'fish': {
      const back = shade(hsl(0.52 + hue * 0.015, 0.28, 0.42), 1), belly = hex('#e4e4d6'), n = 9, W = d * 0.5, prof = [0.10, 0.62, 0.92, 1, 0.94, 0.78, 0.56, 0.34, 0.20, 0.15];
      const p = (i: number, a: number): P3 => [w * (0.5 - (i / n) * 0.78), Math.sin(a) * h * 0.5 * prof[i], Math.cos(a) * W * prof[i] * 0.95];
      for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = (j / 8) * 6.2832, b = ((j + 1) / 8) * 6.2832; g.quad(p(i, b), p(i, a), p(i + 1, a), p(i + 1, b), mix(belly, back, clamp(Math.sin((a + b) / 2) * 0.8 + 0.45, 0, 1))); }
      g.leaf([[-w * 0.27, 0, 0], [-w * 0.5, h * 0.46, 0], [-w * 0.43, 0, 0], [-w * 0.5, -h * 0.46, 0]], shade(back, 0.8)); g.leaf([[w * 0.1, h * 0.44, 0], [-w * 0.05, h * 0.60, 0], [-w * 0.12, h * 0.34, 0]], shade(back, 0.8));
      for (const e of [-1, 1]) g.box(w * 0.40, h * 0.10, e * W * 0.60, 0.012, 0.012, 0.004, DARK);
      break;
    }
    case 'pot': {
      const R = Math.min(w, d) / 2, q = shade(c, 0.78), y = -h / 2;
      g.lathe([[R * 0.42, y + h * 0.06], [R * 0.82, y + h * 0.18], [R * 0.96, y + h * 0.46], [R * 0.86, y + h * 0.80], [R * 0.94, y + h * 0.88]], 14, [shade(q, 0.8), q, shade(q, 1.08), shade(q, 1.2)]);
      g.lathe([[R * 0.7, y + h * 0.24], [R * 0.84, y + h * 0.6], [R * 0.9, y + h * 0.88]], 14, shade(q, 0.55), true); g.cylinder(0, y + h * 0.05, 0, R * 0.42, R * 0.42, 0.01, 12, shade(q, 0.7));
      for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([Math.cos(a) * R * 0.5, y + h * 0.12, Math.sin(a) * R * 0.5], [Math.cos(a) * R * 0.56, y, Math.sin(a) * R * 0.56], 0.014, 0.012, 5, q); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI; g.rod([Math.cos(a) * R * 0.95, y + h * 0.84 + Math.sin(a) * R * 0.7, 0], [Math.cos(b) * R * 0.95, y + h * 0.84 + Math.sin(b) * R * 0.7, 0], 0.007, 0.007, 4, q); }
      if (fill > 0.02) { g.cylinder(0, y + h * (0.2 + fill * 0.55), 0, R * 0.82, R * 0.82, 0.006, 14, hex('#b9763a')); for (let i = 0; i < 6; i++) { const a = i * 2.4, k = R * (0.2 + 0.09 * i); g.blob(Math.cos(a) * k, y + h * (0.2 + fill * 0.55), Math.sin(a) * k, R * 0.12, 0.014, R * 0.12, i, i % 2 ? hex('#d99a4a') : hex('#8fa347'), hex('#e6b765'), 0.1); } }
      break;
    }
    case 'cot': {
      const y = -h / 2;
      for (const i of [-1, 1]) for (const j of [-1, 1]) { g.box(i * (w / 2 - 0.025), y + h * 0.48, j * (d / 2 - 0.025), 0.05, h * 0.92, 0.05, T(0.9)); g.blob(i * (w / 2 - 0.025), y + h * 0.965, j * (d / 2 - 0.025), 0.026, 0.026, 0.026, 2, T(1.1), T(1.2), 0.02); }
      for (const i of [-1, 1]) { g.box(i * (w / 2 - 0.025), y + h * 0.84, 0, 0.032, 0.036, d - 0.09, T(1.05)); g.box(i * (w / 2 - 0.025), y + h * 0.26, 0, 0.032, 0.045, d - 0.09, T()); for (let q = 0; q < 8; q++) g.rod([i * (w / 2 - 0.025), y + h * 0.28, -d / 2 + 0.12 + (q * (d - 0.24)) / 7], [i * (w / 2 - 0.025), y + h * 0.83, -d / 2 + 0.12 + (q * (d - 0.24)) / 7], 0.009, 0.009, 5, T(1.1)); }
      for (const j of [-1, 1]) g.box(0, y + h * 0.56, j * (d / 2 - 0.025), w - 0.09, h * (j < 0 ? 0.62 : 0.5), 0.028, T(1.02));
      const q = hsl(0.08 + hue * 0.11, 0.36, 0.52);
      g.box(0, y + h * 0.31, 0, w - 0.09, h * 0.16, d - 0.09, hex('#efe6d0')); quilt(part, w - 0.03, d, y + h * 0.28, h * 0.14, q, false); g.blob(0, y + h * 0.42, -d * 0.34, w * 0.28, h * 0.08, d * 0.09, 3, hex('#f3ecda'), hex('#fffaf0'), 0.03, true);
      break;
    }
    case 'anvil': {
      const y = -h / 2, q = shade(IRON, 0.92);
      g.cylinder(0, y, 0, Math.min(w * 0.36, d * 0.7), Math.min(w * 0.34, d * 0.66), h * 0.56, 11, hex('#6a4a31'), hex('#c79a5e'));
      g.box(0, y + h * 0.61, 0, w * 0.52, h * 0.10, d * 0.8, q); g.box(0, y + h * 0.73, 0, w * 0.26, h * 0.16, d * 0.42, shade(q, 0.85)); g.box(w * 0.05, y + h * 0.90, 0, w * 0.62, h * 0.2, d * 0.56, shade(q, 1.15), 'Y'); g.quad([-w * 0.26, h / 2, d * 0.28], [w * 0.36, h / 2, d * 0.28], [w * 0.36, h / 2, -d * 0.28], [-w * 0.26, h / 2, -d * 0.28], shade(q, 1.75));
      g.rod([-w * 0.25, y + h * 0.92, 0], [-w * 0.5, y + h * 0.95, 0], d * 0.22, 0.012, 9, shade(q, 1.2)); g.box(w * 0.43, y + h * 0.955, 0, w * 0.14, h * 0.09, d * 0.4, shade(q, 1.2));
      break;
    }
    case 'oven': {
      // A domed clay oven on a stone plinth, mouth towards -z.
      const y = -h / 2, rr = rng(17), base = h * 0.38, n = 14, R = [w * 0.47, d * 0.47];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) for (const e of [-1, 1]) g.box(-w / 2 + (i + 0.5) * (w / 7), y + (j + 0.5) * base / 2, e * (d / 2 - 0.09), w / 7 - 0.012, base / 2 - 0.012, 0.18, shade(MATERIAL.stone, 0.84 + rr() * 0.28));
      for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) for (const e of [-1, 1]) g.box(e * (w / 2 - 0.09), y + (j + 0.5) * base / 2, -d / 2 + (i + 0.5) * (d / 5), 0.18, base / 2 - 0.012, d / 5 - 0.012, shade(MATERIAL.stone, 0.84 + rr() * 0.28));
      g.box(0, y + base + 0.03, 0, w, 0.06, d, shade(MATERIAL.stone, 1.1));
      const dome = h - base - 0.06 - h * 0.05, mouth2 = (a: number, k: number): boolean => k < 2 && Math.abs(a - Math.PI / 2) < 0.52, clay = mix(c, hex('#d8a878'), 0.45);
      const p = (i: number, k: number): P3 => { const a = (i / n) * 6.2832, u = (k / 5) * Math.PI / 2; return [Math.cos(a) * R[0] * Math.cos(u) ** 0.7, y + base + 0.06 + Math.sin(u) * dome, -Math.sin(a) * R[1] * Math.cos(u) ** 0.7]; };
      for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) { if (mouth2(((i + 0.5) / n) * 6.2832, k)) continue; const cc = shade(clay, 0.90 + rr() * 0.16 - (k < 1 ? 0.08 : 0)); if (k === 4) g.tri(p(i, 4), p(i + 1, 4), p(0, 5), cc); else g.quad(p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1), cc); }
      const mw = w * 0.42, mh = dome * 0.62, mz = -d * 0.44, my = y + base + 0.06;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI; g.beam([Math.cos(a) * mw * 0.5, my + Math.sin(a) * mh, mz], [Math.cos(b) * mw * 0.5, my + Math.sin(b) * mh, mz], 0.14, 0.07, shade(hex('#a5583a'), 0.86 + rr() * 0.3)); }
      g.box(0, my + 0.012, mz + 0.3, mw * 1.1, 0.02, 0.66, shade(clay, 0.42)); g.box(0, my + mh * 0.42, d * 0.02, mw * 1.2, mh * 0.9, 0.02, hex('#241a15')); g.cylinder(w * 0.1, y + h * 0.93, d * 0.1, 0.075, 0.065, h * 0.07, 9, shade(clay, 0.8), hex('#241a15'));
      const coal = part('glow', (q, _t, o) => { fset(o); return (q.state?.burning ?? 0) > 0.02; });
      for (let i = 0; i < 9; i++) coal.box((rr() - 0.5) * mw * 0.8, my + 0.045, mz + 0.16 + rr() * 0.26, 0.08, 0.05, 0.07, i % 2 ? hex('#e8622a') : hex('#ffa24a'));
      coal.box(0, my + mh * 0.32, d * 0.005, mw * 0.9, mh * 0.55, 0.01, hex('#8a3416'));
      break;
    }
    case 'egg_basket': {
      const R = Math.min(w, d) / 2, q = hex('#c9a765'), y = -h / 2, bh = h * 0.62;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832, r0 = R * (0.72 + 0.065 * j), r1 = R * (0.72 + 0.065 * (j + 1)), y0 = y + (j * bh) / 4, y1 = y + ((j + 1) * bh) / 4; g.leaf([[Math.cos(a) * r0, y0, -Math.sin(a) * r0], [Math.cos(b) * r0, y0, -Math.sin(b) * r0], [Math.cos(b) * r1, y1, -Math.sin(b) * r1], [Math.cos(a) * r1, y1, -Math.sin(a) * r1]], shade(q, (i + j) % 2 ? 1.1 : 0.82), shade(q, 0.6)); }
      g.cylinder(0, y, 0, R * 0.72, R * 0.72, 0.012, 12, shade(q, 0.7)); g.cylinder(0, y + bh * 0.45, 0, R * 0.8, R * 0.8, 0.02, 12, shade(hex('#d9c07a'), 0.85));
      for (let i = 0; i < 9; i++) { const a = i * 2.4, k = Math.sqrt(i / 9) * R * 0.62; g.push().move(Math.cos(a) * k, y + bh * 0.62, Math.sin(a) * k); if (i < Math.round(fill * 9)) g.blob(0, 0, 0, R * 0.20, R * 0.17, R * 0.24, 2, hex('#e9cfa8'), hex('#fbf0da'), 0.02, true); else g.rod([-0.03, 0, 0], [0.03, 0.006, 0.01], 0.003, 0.003, 3, hex('#e6d08c')); g.pop(); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI; g.rod([Math.cos(a) * R * 0.95, y + bh * 0.95 + Math.sin(a) * h * 0.42, 0], [Math.cos(b) * R * 0.95, y + bh * 0.95 + Math.sin(b) * h * 0.42, 0], 0.009, 0.009, 5, shade(q, 0.9)); }
      break;
    }
    case 'slate_board': {
      const leg = h * 0.14, H2 = h - leg, cy = leg / 2, z = -d / 2;
      for (const e of [-1, 1]) g.box(e * (w / 2 - 0.05), 0, 0, 0.06, h, Math.max(0.04, d), T(0.9));
      for (const y of [cy + H2 / 2 - 0.03, cy - H2 / 2 + 0.03]) g.box(0, y, 0, w, 0.06, Math.max(0.044, d), T(1.05));
      g.box(0, cy, 0, w - 0.12, H2 - 0.1, d * 0.6, hex('#39464a'));
      const rr = rng(hue + 5), chalk = hex('#dfe2da');
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { let x = -w * 0.36; while (x < w * (0.1 + rr() * 0.26)) { const s2 = 0.02 + rr() * 0.05; g.box(e * x, cy + H2 * (0.27 - i * 0.16) + (rr() - 0.5) * 0.012, e * (d * 0.31 + 0.001), s2, 0.014, 0.002, chalk); x += s2 + 0.022; } }
      g.box(0, cy - H2 / 2 + 0.055, z - 0.02, w * 0.5, 0.014, 0.04, T(1.1)); g.box(-w * 0.08, cy - H2 / 2 + 0.068, z - 0.022, 0.05, 0.011, 0.011, chalk);
      break;
    }
    case 'blanket': {
      const q = hsl([0.03, 0.10, 0.36, 0.56, 0.92, 0.07, 0.48][hue] ?? 0.1, 0.36, 0.46), edge = hex('#ead9b4');
      const flat = part('solid', (s, _t, o) => { fset(o); return !s.heldBy; }), roll = part('solid', (s, _t, o) => { fset(o); return !!s.heldBy; });
      const nx = 9, nz = 7, at = (i: number, j: number): P3 => { const x = (i / nx - 0.5) * w, z = (j / nz - 0.5) * d; return [x * (0.985 + Math.sin(j * 1.9) * 0.015), h * (0.12 + 0.30 * Math.max(0, Math.sin(i * 1.5 + j * 0.7) * Math.cos(j * 1.2 - i * 0.4))), z * (0.98 + Math.sin(i * 1.4) * 0.02)]; };
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) flat.leaf([at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)], i === 0 || i === nx - 1 ? edge : i === 2 || i === nx - 3 ? shade(q, 1.35) : shade(q, 0.94 + ((i + j) % 2) * 0.1));
      for (let i = 0; i < 4; i++) roll.box(0, -0.06 + i * 0.035, 0, 0.46 - (i % 2) * 0.01, 0.033, 0.34, i === 2 ? shade(q, 1.3) : shade(q, 0.94 + i * 0.05));
      roll.box(0.12, 0.012, 0, 0.05, 0.146, 0.345, edge);
      break;
    }
    default: g.box(0, 0, 0, w, h, d, c);
  }
  return { geo: g.empty ? null : g, parts: parts.filter((p) => !p.geo.empty), canon, size, stretch: false, grip: HANDLED.has(m) ? 'handle' : ['book', 'sheet', 'register', 'tally', 'bowl'].includes(m) ? 'flat' : 'body', glow };
}

/** Keyboard centre in a desk's own frame. */
export const DESK_KEYS = (size: P3): P3 => [-size[0] * 0.02, size[1] / 2 + 0.04, -size[2] / 2 + 0.16];

/** Bedding: smooth while the bed is empty, a soft shape over whoever lies in it. */
function quilt(part: (mat: 'solid' | 'glow', pose: Part['pose']) => Geo, W: number, L: number, y: number, th: number, c: RGB, across: boolean): void {
  const turn = (o: Frame): Frame => { fset(o); if (across) frotY(o, Math.PI / 2); return o; };
  const flat = part('solid', (_v, t, o, live) => { turn(o); return !live || t - live.ridden > 1.3; });
  flat.box(0, y + th / 2, L * 0.12, W - 0.06, th, L * 0.68, c);
  flat.box(0, y + th / 2 + 0.004, -L * 0.19, W - 0.05, th, 0.1, shade(c, 1.35));
  for (let i = 0; i < 3; i++) flat.box(0, y + th / 2 + 0.002, L * i * 0.16, W - 0.055, th, 0.03, shade(c, 0.78));
  const over = part('solid', (_v, t, o, live) => { turn(o); const k = clamp((live?.guest ?? 1.7) / 1.7, 0.4, 1.05); o[3] *= k; o[4] *= k; o[5] *= k; o[10] = (y + th * 0.5) * (1 - k); return live !== undefined && t - live.ridden <= 1.3; });
  const nx = 12, nz = 14, up = [0.31, 0.37, 0.385, 0.375, 0.36, 0.34, 0.32, 0.30, 0.28, 0.26, 0.24, 0.22, 0.20, 0.16, 0.03];
  const p = (i: number, j: number): P3 => {
    const u = (i / nx) * 2 - 1, z = -L * 0.235 + (j / nz) * L * 0.705, body = Math.max(0, 1 - Math.abs(u) ** 3.2 * 1.1), fold = Math.sin(j * 1.7 + u * 3) * 0.012 * (1 - Math.abs(u));
    return [u * (W / 2 - 0.03), y + th * (Math.abs(u) > 0.99 ? 0.1 : 1) + (up[j] + fold) * body ** 0.8, z];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) over.leaf([p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j)], j === 0 ? shade(c, 1.35) : shade(c, (j % 4 === 3 ? 0.80 : 1) * (0.95 + ((i + j) % 2) * 0.05)));
}

/** Food that is no loaf, each kind so that it can be told from a few steps away. */
function edible(g: Geo, r: () => number, kind: FoodLook, w: number, h: number, d: number): void {
  const y = -h / 2, R = Math.min(w, d) / 2, spread = (n: number, k: number, f: (x: number, z: number, i: number) => void): void => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * k; f(Math.cos(a) * q * w * 0.5, Math.sin(a) * q * d * 0.5, i); } };
  const pile = (n: number, s: number, cols: readonly RGB[], tall = 1): void => spread(n, 0.8, (x, z, i) => { const c = cols[i % cols.length]!, up = 1 - Math.hypot(x / w, z / d) * 2; g.blob(x, y + s * tall + Math.max(0, up) * h * 0.4, z, s, s * tall, s, i, shade(c, 0.82), shade(c, 1.16), 0.05); });
  switch (kind) {
    case 'grain': { const sack = hex('#b79c6c'); g.blob(0, y + h * 0.36, 0, w * 0.46, h * 0.38, d * 0.46, 3, shade(sack, 0.8), sack, 0.06, true); g.cylinder(0, y + h * 0.6, 0, R * 0.74, R * 0.86, h * 0.16, 10, shade(sack, 1.12), null); g.blob(0, y + h * 0.75, 0, R * 0.82, h * 0.24, R * 0.82, 5, hex('#c89a3e'), hex('#ecc868'), 0.08); break; }
    case 'berries': pile(22, R * 0.2, [hex('#8e2238'), hex('#b3303c'), hex('#5b2a55')]); for (let i = 0; i < 4; i++) g.push().move(0, y + 0.012, 0).rotY(i * 1.57 + 0.4).leaf([[R * 0.5, 0, -0.03], [R * 1.05, 0.02, 0], [R * 0.5, 0, 0.03]], LEAF).pop(); break;
    case 'greens': for (const [i, [x, z, s]] of ([[-0.2, -0.1, 1], [0.24, -0.06, 0.86], [0.02, 0.24, 0.8]] as const).entries()) { const q = R * 0.44 * s, c = shade(LEAF, 0.95 + i * 0.12); g.blob(x * w, y + q * 0.82, z * d, q * 0.8, q * 0.82, q * 0.8, i, shade(c, 1.15), shade(c, 1.6), 0.08); for (let k = 0; k < 6; k++) { g.push().move(x * w, y + q * 0.1, z * d).rotY(k * 1.047 + i); g.leaf([[q * 0.35, 0, -q * 0.3], [q * 0.95, q * 0.4, -q * 0.52], [q * 1.12, q * 1.05, 0], [q * 0.95, q * 0.4, q * 0.52], [q * 0.35, 0, q * 0.3]], shade(c, 0.8 + (k % 2) * 0.16)); g.pop(); } } break;
    case 'roots': spread(8, 0.62, (x, z, i) => { const c = [hex('#cf7a35'), hex('#d9b98c'), hex('#a8506a')][i % 3]!; g.push().move(x, y + R * 0.24 + (i < 3 ? h * 0.26 : 0), z).rotY(i * 1.9); g.rod([-R * 0.42, 0, 0], [R * 0.5, 0, 0], R * 0.24, R * 0.05, 7, c, shade(c, 1.1)); for (const q of [-0.5, 0.1, 0.6]) g.leaf([[-R * 0.42, 0, 0], [-R * 0.72, R * 0.14, q * R * 0.4], [-R * 0.8, R * 0.05, q * R * 0.55]], LEAF); g.pop(); }); break;
    case 'meat': g.blob(-w * 0.06, y + h * 0.36, 0, w * 0.36, h * 0.36, d * 0.42, 6, hex('#8d3a33'), hex('#b9584a'), 0.08, true); g.rod([w * 0.2, y + h * 0.34, 0], [w * 0.48, y + h * 0.3, 0], R * 0.12, R * 0.1, 7, hex('#e8dfc8')); g.blob(w * 0.48, y + h * 0.3, 0, R * 0.17, R * 0.17, R * 0.2, 2, hex('#dcd2b8'), hex('#f2ead6'), 0.05); break;
    case 'fish': for (const [i, z] of [-0.24, 0.02, 0.26].entries()) { const c = shade(hex('#a98a58'), 0.9 + i * 0.1); g.push().move(0, y + h * 0.16 + (i === 1 ? h * 0.12 : 0), z * d).rotY((i - 1) * 0.2); g.blob(0, 0, 0, w * 0.4, h * 0.14, d * 0.12, i, shade(c, 0.8), shade(c, 1.15), 0.03, true); g.leaf([[-w * 0.36, 0, 0], [-w * 0.52, h * 0.14, 0], [-w * 0.47, 0, 0], [-w * 0.52, -h * 0.1, 0]], shade(c, 0.75)); g.pop(); } break;
    case 'eggs': spread(5, 0.6, (x, z, i) => { g.blob(x, y + h * 0.36, z, w * 0.13, h * 0.36, w * 0.11, i, hex('#d9c3a0'), hex('#f1e4cb'), 0.01, true); }); break;
    case 'honey': g.box(0, y + h * 0.3, 0, w * 0.8, h * 0.44, d * 0.7, hex('#d08a22')); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.cylinder(w * (-0.3 + i * 0.2), y + h * 0.52, d * (-0.22 + j * 0.22), R * 0.17, R * 0.17, 0.008, 6, hex('#f0b849'), hex('#a9660f')); break;
    case 'milk': g.cylinder(0, y, 0, R * 0.62, R * 0.8, h * 0.62, 12, hex('#b06f49'), null); g.cylinder(0, y + h * 0.62, 0, R * 0.8, R * 0.56, h * 0.24, 12, hex('#bd7c55'), hex('#f6f1e4')); break;
    case 'meal': g.cylinder(0, y, 0, R * 0.55, R * 0.98, h * 0.42, 12, hex('#9a6238'), hex('#7a4a28')); g.blob(0, y + h * 0.42, 0, R * 0.82, h * 0.16, R * 0.82, 4, hex('#a8622c'), hex('#cf8a40'), 0.08); spread(5, 0.5, (x, z, i) => { const c = [hex('#c9553a'), hex('#8fa347'), hex('#e0b35a')][i % 3]!; g.blob(x, y + h * 0.56, z, R * 0.16, R * 0.12, R * 0.16, i, shade(c, 0.85), shade(c, 1.1), 0.05); }); break;
  }
}

function heap(g: Geo, r: () => number, rx: number, rz: number, y: number, mat: Material): void {
  const c = MATERIAL[mat];
  for (let i = 0; i < 11; i++) {
    const a = r() * 6.2832, k = Math.sqrt(r()) * 0.8, s = Math.min(rx, rz) * (0.22 + r() * 0.14);
    const col = mat === 'food' ? [hex('#c9553a'), hex('#d99a4a'), hex('#8fa347'), hex('#b8743c')][Math.floor(r() * 4)] : shade(c, 0.9 + r() * 0.2);
    g.blob(Math.cos(a) * rx * k, y + s * 0.4 + (1 - k) * s, Math.sin(a) * rz * k, s, s * 0.9, s, i, shade(col, 0.85), shade(col, 1.12), 0.08);
  }
}
