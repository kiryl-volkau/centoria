// Every sound of nature, work and animals as a short piece of true material. Nothing here is a row of beeps or a bare hiss:
// air is stirred, wood and iron are struck, water closes over bubbles, throats have cords and a mouth.
import { among, Clay, dice, drift, finish, held, one, path, swell, type Rng } from './clay.ts';

export interface Material {
  /** How many of it are made, so that none is heard twice in a row. */
  n: number;
  /** The loudest 400 ms at the source, in LUFS. A voice at the source is -19.5. */
  loud: number;
  /** Highest peak in dBFS. */
  peak?: number;
  /** What is left of depth and height, in hertz. */
  low?: number; high?: number;
  /** Seconds over which the end runs into the beginning. */
  loop?: number;
  /** Metres up to which it keeps its full loudness. */
  near?: number;
  make(r: Rng, v: number): Clay | [Clay, Clay];
}

/** Two ears that hear the same wind, each a little of its own. */
function wide(seconds: number, r: Rng, fill: (c: Clay, own: Rng) => void, shared = 0.45): [Clay, Clay] {
  const both = new Clay(seconds, r); fill(both, r);
  const ear = (): Clay => { const c = new Clay(seconds, r); fill(c, r); return c.shape(() => 1 - shared).blend(both, shared); };
  return [ear(), ear()];
}
const AH = [[720, 110, 1], [1180, 130, 0.5], [2500, 200, 0.13]] as const, OH = [[430, 90, 1], [820, 110, 0.4], [2400, 220, 0.06]] as const, EH = [[520, 90, 1], [1750, 150, 0.35], [2500, 220, 0.12]] as const, OO = [[340, 80, 1], [760, 110, 0.25], [2200, 250, 0.04]] as const;
type Mouth = readonly (readonly [number, number, number])[];
const sized = (m: Mouth, k: number): Mouth => m.map(([f, w, g]) => [f * k, w * k, g] as const);
/** Bodies come in three sizes of throat. */
export const SIZES = ['child', 'high', 'low'] as const;
export type Size = (typeof SIZES)[number];
const CORDS: Record<Size, number> = { child: 310, high: 205, low: 118 }, THROAT: Record<Size, number> = { child: 1.24, high: 1.1, low: 0.95 };

const wood = (f: number, gone: number): [number, number, number][] => [[f, 1, gone], [f * 1.83, 0.5, gone * 0.7], [f * 2.71, 0.28, gone * 0.45], [f * 4.1, 0.1, gone * 0.25]];
const iron = (f: number, gone: number): [number, number, number][] => [[f, 0.7, gone], [f * 1.51, 0.4, gone * 0.8], [f * 2.32, 0.22, gone * 0.5], [f * 3.1, 0.08, gone * 0.3]];
const bronze = (f: number, gone: number): [number, number, number][] => [[f * 0.5, 0.75, gone], [f * 0.5015, 0.35, gone * 0.9], [f, 1, gone * 0.75], [f * 1.003, 0.5, gone * 0.7], [f * 1.19, 0.5, gone * 0.55], [f * 1.5, 0.28, gone * 0.45], [f * 2, 0.34, gone * 0.35], [f * 2.66, 0.1, gone * 0.2]];
/** Something heavy meets the ground. */
const thump = (c: Clay, t: number, g: number, f = 95): Clay => c.struck(t, [[f, 1, 0.16], [f * 1.7, 0.5, 0.1]], g, 0.004).air(t, 0.09, g * 0.6, swell(0.06, 3), path(520, 180), 0.7, 'low');
const flutter = (r: Rng, seconds: number, slow: number, quick: number, depth: number): ((t: number) => number) => { const a = drift(r, seconds, slow), b = drift(r, seconds, quick); return (t) => 1 - depth + depth * (0.65 * a(t) + 0.35 * b(t)) * 1.6; };

const STEP: Record<string, (c: Clay, r: Rng) => void> = {
  soft: (c, r) => { thump(c, 0, 0.5, among(r, 80, 100)); c.air(0.01, 0.14, 0.35, swell(0.15, 2), path(600, 260), 0.6); },
  grass: (c, r) => { thump(c, 0, 0.3, among(r, 80, 95)); c.air(0, 0.2, 0.4, swell(0.3, 1.6), path(1100, 520), 0.5).grains(0.02, 0.15, 60, 0.12, 700, 1900, 0.01, swell(0.3, 1.5)); },
  sand: (c) => { c.air(0, 0.2, 0.5, swell(0.25, 1.7), path(900, 420), 0.5).grains(0.01, 0.16, 110, 0.07, 600, 1700, 0.007); },
  path: (c, r) => { thump(c, 0, 0.45, among(r, 95, 115)); c.grains(0, 0.13, 170, 0.16, 500, 2100, 0.008, swell(0.1, 1.5)).air(0, 0.1, 0.2, swell(0.1, 2), 700, 0.6); },
  stone: (c, r) => { const f = among(r, 300, 390); c.struck(0, [[f, 1, 0.05], [f * 2.3, 0.5, 0.03], [f * 4.4, 0.2, 0.016]], 0.5, 0.002).air(0.004, 0.07, 0.2, swell(0.1, 2.5), path(1300, 600), 0.7).struck(0.07, [[f * 1.2, 0.4, 0.03]], 0.4); },
  wood: (c, r) => { c.struck(0, wood(among(r, 125, 160), 0.12), 0.8, 0.003).struck(0.075, wood(among(r, 160, 200), 0.07), 0.3, 0.003); },
  snow: (c) => { c.grains(0, 0.24, 420, 0.13, 380, 1500, 0.009, held(0.25, 0.5)).air(0, 0.24, 0.22, held(0.3, 0.6), path(500, 800, 600), 0.8); },
  mud: (c, r) => { c.air(0, 0.14, 0.5, swell(0.2, 2), path(420, 200), 0.8, 'low').bubble(0.1, among(r, 260, 420), 0.35, 0.07, 0.9).bubble(0.16, among(r, 380, 560), 0.16, 0.05, 0.9); },
  water: (c, r) => { c.air(0, 0.3, 0.3, swell(0.25, 1.8), path(420, 1100, 600), 0.6); for (let i = 0; i < 9; i++) c.bubble(0.03 + r() * 0.3, among(r, 380, 1200), among(r, 0.08, 0.3), among(r, 0.03, 0.08)); },
};
export type Ground = 'soft' | 'grass' | 'sand' | 'path' | 'stone' | 'wood' | 'snow' | 'mud' | 'water';

const of = (loud: number, n: number, make: Material['make'], o: Partial<Material> = {}): Material => ({ n, loud, make, ...o });
const c1 = (seconds: number, r: Rng, f: (c: Clay) => void): Clay => { const c = new Clay(seconds, r); f(c); return c; };
const each = <K extends string>(keys: readonly K[], name: string, f: (k: K) => Material): Record<string, Material> => Object.fromEntries(keys.map((k) => [name + '.' + k, f(k)]));
/** A phrase heard over some distance: the wood gives a little of it back, and the edges are gone. */
const far = (c: Clay, wet = 0.5, dull = 1900): Clay => c.room(0.9, wet, dull, 0.03);
const DAYBIRD = { low: 300, high: 4200, near: 28 } as const;

export const MATERIALS: Record<string, Material> = {
  // Air. Wind has no sound of its own, only what it moves.
  'wind.open': of(-30, 1, (r) => wide(24, r, (c) => { const g = flutter(r, 24, 0.5, 2.4, 0.55); c.air(0, 24, 1, () => 1, path(210, 330, 240, 390, 260, 210), 0.45).shape(g); }), { low: 95, high: 1100, loop: 2 }),
  'wind.pines': of(-30, 1, (r) => wide(21, r, (c) => { const g = flutter(r, 21, 0.7, 3, 0.6); c.air(0, 21, 1, () => 1, path(560, 760, 520, 820, 640, 560), 0.6).shape(g); }), { low: 160, high: 1900, loop: 2 }),
  'wind.leaves': of(-30, 1, (r) => wide(19, r, (c) => { const g = flutter(r, 19, 0.9, 7, 0.75); c.air(0, 19, 0.8, () => 1, path(900, 1400, 1000, 1500, 900), 0.5).grains(0, 19, 90, 0.35, 700, 2600, 0.012).shape(g); }), { low: 260, high: 2900, loop: 2 }),
  'wind.hall': of(-30, 1, (r) => wide(23, r, (c) => { const g = flutter(r, 23, 0.3, 1.1, 0.7); c.air(0, 23, 1, () => 1, path(150, 210, 170, 230, 150), 0.8).shape(g); }), { low: 85, high: 520, loop: 2 }),

  // Rain is many drops, each with a place to fall on.
  'rain.leaves': of(-30, 1, (r) => wide(18, r, (c) => { c.grains(0, 18, 420, 0.3, 500, 2600, 0.009).grains(0, 18, 26, 0.7, 260, 700, 0.03).air(0, 18, 0.05, () => 1, 700, 0.4); }, 0.2), { low: 140, high: 3000, loop: 1.5 }),
  'rain.soft': of(-30, 1, (r) => wide(20, r, (c) => { c.grains(0, 20, 70, 0.3, 450, 2000, 0.01).grains(0, 20, 7, 0.6, 240, 600, 0.03); }, 0.2), { low: 140, high: 2600, loop: 1.5 }),
  'rain.roof': of(-30, 1, (r) => wide(19, r, (c) => { c.grains(0, 19, 150, 0.4, 170, 620, 0.035).grains(0, 19, 5, 0.9, 120, 260, 0.07); }, 0.25), { low: 100, high: 1300, loop: 1.5 }),
  'drip': of(-46, 5, (r) => c1(0.5, r, (c) => { c.bubble(0, among(r, 500, 900), 0.6, 0.06, 0.7).struck(0, [[among(r, 260, 420), 0.4, 0.04]]); }), { high: 2600 }),

  'thunder.near': of(-20, 2, (r) => c1(10, r, (c) => { for (let i = 0; i < 7; i++) c.air(i * among(r, 0.05, 0.12), among(r, 0.25, 0.6), among(r, 0.4, 0.9), swell(0.03, 3), path(1700, 420, 200), 0.5, 'low'); for (let i = 0; i < 12; i++) c.air(0.2 + r() * 5, among(r, 1.2, 3), 1.6 * among(r, 0.3, 1) * (1 - i / 16), swell(0.16, 2), path(170, 90), 0.8, 'low'); }), { peak: -7, low: 42, high: 2400, near: 400 }),
  'thunder.mid': of(-27, 3, (r) => c1(11, r, (c) => { for (let i = 0; i < 13; i++) c.air(r() * 6.5, among(r, 1.4, 3.4), among(r, 0.3, 1), swell(among(r, 0.12, 0.35), 2), path(210, 110), 0.8, 'low'); }), { peak: -12, low: 48, high: 700, near: 700 }),
  'thunder.far': of(-34, 3, (r) => c1(13, r, (c) => { for (let i = 0; i < 9; i++) c.air(r() * 7, among(r, 2.5, 5), among(r, 0.3, 1), swell(0.4, 1.6), path(140, 100), 0.7, 'low'); }), { peak: -18, low: 55, high: 320, near: 2500 }),

  // Water. A wave comes, falls over and draws back, and then there is a pause.
  'sea.wave': of(-34, 5, (r) => { const long = among(r, 7.5, 10), fall = among(r, 0.34, 0.44), start = r() * 1e6, side = among(r, -0.25, 0.25); const ear = (k: number): Clay => c1(long, dice(start + k), (c) => { c.air(0, long, 1, (u) => swell(fall + side * 0.06 * k, 1.9)(u), path(190, 300, 760, 560, 380, 260), 0.45).air(long * fall, long * 0.5, 0.3, swell(0.2, 1.5), path(1300, 900), 0.4).grains(long * (fall + 0.12), long * 0.4, 70, 0.1, 500, 1700, 0.012, swell(0.2, 1.4)); }); return [ear(0), ear(1)]; }, { low: 85, high: 2100, near: 30 }),
  'sea.far': of(-34, 4, (r) => { const long = among(r, 9, 12), s = r() * 1e6; const ear = (k: number): Clay => c1(long, dice(s + k), (c) => { c.air(0, long, 1, swell(0.45, 1.7), path(150, 260, 330, 220, 160), 0.5); }); return [ear(0), ear(1)]; }, { low: 75, high: 520 }),
  'lake.lap': of(-42, 7, (r) => c1(1.8, r, (c) => { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const t = i * among(r, 0.25, 0.45); c.air(t, 0.5, 0.3, swell(0.35, 1.8), path(260, 560, 320), 0.8); for (let k = 0; k < 3; k++) c.bubble(t + r() * 0.35, among(r, 300, 760), among(r, 0.06, 0.2), among(r, 0.05, 0.1), 0.4); } }), { low: 120, high: 1600, near: 5 }),
  'splash': of(-31, 4, (r) => c1(1.2, r, (c) => { c.air(0, 0.7, 0.8, swell(0.06, 2.4), path(400, 1200, 500), 0.5); for (let i = 0; i < 26; i++) c.bubble(0.04 + r() ** 1.6 * 0.9, among(r, 260, 1500), among(r, 0.08, 0.4) * (1 - i / 40), among(r, 0.03, 0.11)); }), { low: 110, high: 2700, near: 5 }),
  'slosh': of(-39, 5, (r) => c1(0.9, r, (c) => { c.air(0, 0.7, 0.5, swell(0.35, 1.8), path(320, 850, 420), 0.7); for (let i = 0; i < 7; i++) c.bubble(0.1 + r() * 0.6, among(r, 320, 1100), among(r, 0.06, 0.2), among(r, 0.04, 0.09)); }), { low: 120, high: 2200 }),
  'pour': of(-41, 3, (r) => c1(1.3, r, (c) => { for (let i = 0; i < 46; i++) { const t = r() * 1.1; c.bubble(t, among(r, 380, 620) * (1 + t * 0.7), among(r, 0.05, 0.22), among(r, 0.03, 0.08)); } c.air(0, 1.2, 0.1, held(0.15, 0.3), 900, 0.6); }), { low: 160, high: 2200 }),

  // Fire: a low breathing and now and then an ember that gives way.
  'fire': of(-40, 3, (r) => c1(15, r, (c) => { const g = flutter(r, 15, 0.8, 5, 0.6); c.air(0, 15, 0.5, () => 1, path(170, 230, 160, 210, 170), 0.5).shape(g); for (let q = r(); q < 14.5; q += -Math.log(1 - r()) * 1.1) { const n = r() < 0.25 ? 5 : 1 + Math.floor(r() * 2); for (let i = 0; i < n; i++) c.air(q + i * among(r, 0.02, 0.09), among(r, 0.006, 0.025), among(r, 0.15, 0.7), swell(0.08, 2), among(r, 700, 1900), 0.9); } }), { peak: -22, low: 85, high: 2600, loop: 1, near: 2 }),

  ...each(['soft', 'grass', 'sand', 'path', 'stone', 'wood', 'snow', 'mud', 'water'] as const, 'step', (k) => of(-42, 6, (r) => c1(0.42, r, (c) => STEP[k]!(c, r)), { peak: -22, low: 75, high: 2800, near: 2 })),

  // Tools.
  'saw': of(-36, 6, (r, v) => c1(0.55, r, (c) => { const back = v % 2, teeth = among(r, 95, 125); c.air(0, back ? 0.36 : 0.44, 0.7, held(0.2, 0.3), back ? path(620, 860, 700) : path(760, 1050, 820), 0.9).struck(0, wood(among(r, 170, 200), 0.3), 0.05, 0.02); let p = 0; c.shape((t) => { p = t * teeth; return 1 - 0.35 * (0.5 + 0.5 * Math.sin(2 * Math.PI * p)); }); }), { low: 150, high: 2300 }),
  'chop': of(-33, 5, (r) => c1(0.55, r, (c) => { const f = among(r, 145, 185); c.struck(0, wood(f, 0.17), 0.8, 0.002).air(0, 0.07, 0.6, swell(0.05, 3), path(1500, 500), 0.7).grains(0.03, 0.16, 60, 0.1, 500, 1700, 0.01, swell(0.1, 2)); c.room(0.4, 0.25, 1100); }), { peak: -16, low: 85, high: 2800, near: 4 }),
  'hammer': of(-35, 6, (r) => c1(0.5, r, (c) => { const f = among(r, 230, 330); c.struck(0, wood(f, 0.11), 0.8, 0.0018).struck(0.001, [[f * 5.2, 0.12, 0.03]]).air(0, 0.03, 0.35, swell(0.08, 3), path(1500, 700), 0.7); c.room(0.35, 0.22, 1200); }), { peak: -17, low: 110, high: 2900, near: 4 }),
  // Small things counted into a hand: metal rings a little, shells and beads only click.
  'pieces.metal': of(-40, 5, (r) => c1(0.5, r, (c) => { for (let i = 0, q = 0; i < 4; i++, q += 0.05 + r() * 0.05) { const f = among(r, 1500, 2300); c.struck(q, [[f, 0.5, 0.07], [f * 1.52, 0.25, 0.04]], 0.35, 0.0015); } c.room(0.2, 0.15, 1400); }), { peak: -21, low: 300, high: 4200, near: 2 }),
  'pieces.soft': of(-42, 5, (r) => c1(0.4, r, (c) => { for (let i = 0, q = 0; i < 4; i++, q += 0.05 + r() * 0.05) c.struck(q, wood(among(r, 620, 900), 0.05), 0.4, 0.0015); }), { peak: -22, low: 200, high: 2800, near: 2 }),
  'clash': of(-29, 5, (r) => c1(0.9, r, (c) => { const f = among(r, 820, 1150); c.struck(0, iron(f, 0.42), 0.5, 0.0015).struck(0.018, iron(f * 1.13, 0.3), 0.22, 0.002).air(0, 0.04, 0.5, swell(0.06, 3), path(1900, 1000), 0.8).struck(0, [[230, 0.6, 0.06]]); c.room(0.45, 0.2, 1500); }), { peak: -13, low: 120, high: 3300, near: 5 }),
  'thud': of(-31, 5, (r) => c1(0.45, r, (c) => { thump(c, 0, 1, among(r, 92, 118)); c.air(0, 0.05, 0.4, swell(0.08, 3), path(900, 420), 0.7); }), { peak: -14, low: 75, high: 1900, near: 5 }),
  'crash': of(-27, 4, (r) => c1(2, r, (c) => { for (let i = 0; i < 9; i++) c.struck(r() ** 1.5 * 0.8, wood(among(r, 110, 340), among(r, 0.09, 0.22)), among(r, 0.25, 0.8), 0.003); thump(c, 0, 0.8); c.grains(0.05, 1.3, 90, 0.12, 300, 1700, 0.014, swell(0.08, 1.8)).air(0, 0.8, 0.35, swell(0.04, 2.2), path(1000, 260), 0.5, 'low'); c.room(0.7, 0.3, 1100); }), { peak: -11, low: 70, high: 2600, near: 7 }),
  'door': of(-37, 4, (r) => c1(1.1, r, (c) => { const f = path(among(r, 44, 60), among(r, 70, 95), among(r, 50, 66)); c.throat(0, 0.42, f, held(0.3, 0.4), [[430, 90, 1], [880, 140, 0.45]], 0.16, { shake: 0.2, open: 0.3, breath: 0.02 }); thump(c, 0.5, 0.7, among(r, 100, 125)); c.struck(0.5, wood(among(r, 190, 240), 0.12), 0.4, 0.003).struck(0.56, [[among(r, 900, 1200), 0.08, 0.05]]); }), { peak: -17, low: 75, high: 2100, near: 4 }),
  'creak': of(-40, 5, (r) => c1(1, r, (c) => { const a = among(r, 38, 60); c.throat(0, among(r, 0.55, 0.9), path(a, a * 1.9, a * 1.3), held(0.35, 0.45), [[380, 70, 1], [760, 110, 0.5], [1300, 160, 0.15]], 0.3, { shake: 0.25, open: 0.28, breath: 0.02 }); }), { low: 110, high: 2000, near: 4 }),
  'drum': of(-31, 4, (r) => c1(0.8, r, (c) => { const f = among(r, 96, 110); c.struck(0, [[f, 1, 0.4], [f * 1.59, 0.45, 0.24], [f * 2.14, 0.25, 0.16]], 0.9, 0.003).air(0, 0.03, 0.2, swell(0.1, 3), 700, 0.7, 'low'); }), { peak: -14, low: 70, high: 1700, near: 6 }),
  'twang': of(-35, 4, (r) => c1(0.7, r, (c) => { const f = among(r, 148, 175); c.struck(0, [[f, 1, 0.2], [f * 2.01, 0.4, 0.14], [f * 3.03, 0.2, 0.09]], 0.6, 0.002).air(0.02, 0.35, 0.3, swell(0.2, 2), path(900, 500), 0.8); }), { peak: -17, low: 110, high: 2300, near: 5 }),
  'echo': of(-37, 2, (r) => c1(3.6, r, (c) => { const f = among(r, 300, 340); for (let i = 0; i < 4; i++) c.pipe(i * 0.62, 1.2, () => f, swell(0.3, 1.8), 0.4 * 0.55 ** i, 0.04, 0.2).pipe(i * 0.62, 1.2, () => f * 1.5, swell(0.35, 2), 0.16 * 0.55 ** i, 0); }), { low: 160, high: 1500, near: 7 }),
  'bell': of(-31, 2, (r) => c1(9, r, (c) => { c.struck(0, bronze(294, 8), 0.5, 0.006).struck(0, [[1180, 0.05, 0.4]], 1, 0.004); c.room(1.2, 0.2, 900); }), { peak: -14, low: 100, high: 2300, near: 26 }),
  'weave': of(-41, 4, (r) => c1(1.1, r, (c) => { c.air(0, 0.32, 0.18, held(0.3, 0.4), path(700, 1000, 800), 0.8).struck(0.42, wood(among(r, 230, 280), 0.07), 0.5, 0.003).struck(0.78, wood(among(r, 190, 230), 0.08), 0.35, 0.003); }), { low: 130, high: 2100 }),
  'sweep': of(-44, 5, (r) => c1(0.6, r, (c) => { c.air(0, 0.5, 0.5, held(0.35, 0.5), path(650, 1000, 780), 0.6).grains(0, 0.5, 110, 0.06, 600, 1900, 0.008, held(0.3, 0.5)); }), { low: 220, high: 2200 }),
  'dig': of(-39, 5, (r) => c1(1.3, r, (c) => { c.grains(0, 0.26, 260, 0.16, 350, 1500, 0.011, swell(0.2, 1.4)).air(0, 0.26, 0.35, swell(0.25, 1.8), path(520, 300), 0.7); thump(c, 0.82, 0.3, 90); c.grains(0.84, 0.25, 120, 0.08, 300, 1100, 0.01, swell(0.1, 1.6)); }), { low: 80, high: 1900 }),
  'earth': of(-42, 6, (r) => c1(0.45, r, (c) => { c.grains(0, 0.22, 170, 0.14, 350, 1300, 0.011, swell(0.2, 1.5)).air(0, 0.24, 0.3, swell(0.3, 1.8), path(520, 280), 0.7); }), { low: 100, high: 1700 }),
  'stalks': of(-45, 6, (r) => c1(0.5, r, (c) => { c.grains(0, 0.32, 130, 0.12, 600, 2100, 0.009, held(0.25, 0.5)).air(0, 0.35, 0.16, held(0.3, 0.5), path(800, 1200, 900), 0.6); }), { low: 250, high: 2400 }),
  'dough': of(-44, 4, (r) => c1(0.6, r, (c) => { c.air(0, 0.4, 0.5, swell(0.4, 1.8), path(200, 340, 180), 0.8, 'low').struck(0.05, [[among(r, 110, 140), 0.4, 0.1]], 0.5, 0.01); }), { low: 80, high: 900 }),
  'cook': of(-47, 5, (r) => c1(1.6, r, (c) => { for (let i = 0; i < 9; i++) c.bubble(r() * 1.4, among(r, 210, 460), among(r, 0.1, 0.35), among(r, 0.06, 0.12), 0.8); c.grains(0, 1.5, 34, 0.05, 700, 2000, 0.008); }), { low: 130, high: 2100 }),
  'cloth': of(-48, 5, (r) => c1(0.5, r, (c) => { c.air(0, 0.4, 0.4, held(0.4, 0.5), path(500, 800, 560), 0.7); }), { low: 180, high: 1700 }),
  'pen': of(-52, 5, (r) => c1(1, r, (c) => { for (let i = 0; i < 5; i++) c.air(i * 0.18 + r() * 0.05, among(r, 0.07, 0.14), among(r, 0.2, 0.5), held(0.4, 0.5), path(900, 1300, 1000), 0.9); }), { low: 350, high: 2300 }),
  'page': of(-47, 4, (r) => c1(0.7, r, (c) => { c.air(0, 0.5, 0.35, swell(0.55, 1.4), path(700, 1300, 1000), 0.6).grains(0.2, 0.3, 90, 0.08, 700, 2100, 0.007, swell(0.4, 1.5)); }), { low: 250, high: 2400 }),
  'keys': of(-48, 5, (r) => c1(0.9, r, (c) => { for (let i = 0; i < 5; i++) if (r() < 0.85) { const t = i * among(r, 0.13, 0.17), f = among(r, 330, 460); c.struck(t, [[f, 0.5, 0.03], [f * 2.4, 0.25, 0.018]], among(r, 0.3, 0.6), 0.002); } }), { low: 170, high: 1900 }),
  'bowl': of(-47, 5, (r) => c1(0.35, r, (c) => { const f = among(r, 520, 760); c.struck(0, [[f, 0.6, 0.12], [f * 2.3, 0.2, 0.07]], 0.5, 0.003); }), { low: 220, high: 2300 }),
  'whoosh': of(-40, 5, (r) => c1(0.45, r, (c) => { c.air(0, 0.34, 0.6, swell(0.55, 2), path(330, 800, 420), 1); }), { low: 150, high: 1800 }),
  'handle': of(-41, 5, (r) => c1(0.3, r, (c) => { c.struck(0.005, wood(among(r, 260, 380), 0.05), 0.4, 0.004).air(0, 0.12, 0.25, swell(0.2, 2), path(600, 380), 0.7); }), { low: 130, high: 1900, near: 2 }),

  // People without words.
  ...each(SIZES, 'laugh', (k) => of(-36, 5, (r) => c1(1.5, r, (c) => { const f = CORDS[k] * among(r, 1.1, 1.35), n = 3 + Math.floor(r() * 4), gap = k === 'low' ? 0.2 : 0.165, m = sized(r() < 0.6 ? AH : EH, THROAT[k]); for (let i = 0; i < n; i++) c.throat(i * gap * among(r, 0.93, 1.07), 0.13, path(f * (1.06 - i * 0.05), f * (0.92 - i * 0.05)), swell(0.25, 1.6), m, 0.5 * (1 - i * 0.11), { breath: 0.35, shake: 0.03 }).air(i * gap + 0.11, 0.06, 0.05, swell(0.3, 1.5), 1100 * THROAT[k], 0.8); }), { peak: -17, low: 110, high: 3000 })),
  ...each(SIZES, 'cough', (k) => of(-37, 4, (r, v) => c1(0.75, r, (c) => { const f = CORDS[k] * 1.1, z = THROAT[k], ill = v % 2; c.air(0, 0.14, 0.7, swell(0.06, 2), path(800 * z, 480 * z), 0.7).throat(0.01, 0.15, path(f, f * 0.7), swell(0.12, 1.8), sized(AH, z), 0.4, { breath: 0.6, shake: 0.12 }); if (ill) c.throat(0.15, 0.25, path(46, 38), swell(0.2, 1.6), sized(OH, z), 0.12, { shake: 0.3, breath: 0.4, open: 0.35 }); c.air(0.3 + r() * 0.1, 0.1, 0.35, swell(0.1, 2), path(700 * z, 440 * z), 0.7); }), { peak: -18, low: 110, high: 2400 })),
  ...each(SIZES, 'weep', (k) => of(-40, 4, (r) => c1(2.1, r, (c) => { const f = CORDS[k] * 1.2, m = sized(k === 'child' ? AH : OH, THROAT[k]), n = k === 'child' ? 2 : 3; for (let i = 0; i < n; i++) c.throat(i * 0.6, 0.45, path(f * 0.95, f * 1.1, f * 0.78), swell(0.3, 1.5), m, 0.4 * (1 - i * 0.15), { breath: 0.45, shake: 0.035 }); }), { peak: -20, low: 110, high: 2500 })),
  ...each(SIZES, 'shout', (k) => of(-32, 3, (r) => c1(0.95, r, (c) => { const f = CORDS[k] * among(r, 1.35, 1.6); c.throat(0, among(r, 0.4, 0.6), path(f * 0.85, f * 1.05, f * 0.8), swell(0.2, 1.4), sized(r() < 0.5 ? AH : OH, THROAT[k]), 0.5, { breath: 0.2, shake: 0.03 }); c.room(0.5, 0.22, 1300); }), { peak: -14, low: 120, high: 3000, near: 5 })),
  'babble': of(-41, 7, (r) => c1(0.9, r, (c) => { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const f = 340 * among(r, 0.9, 1.2); c.throat(i * 0.24, among(r, 0.14, 0.22), path(f, f * among(r, 0.85, 1.25)), swell(0.35, 1.5), sized(one(r, [AH, EH, OO]), 1.35), 0.4, { breath: 0.2, shake: 0.03 }); } }), { peak: -20, low: 160, high: 2900 }),
  'breath': of(-56, 4, (r) => c1(2, r, (c) => { c.air(0, 0.9, 0.3, held(0.5, 0.4), 380, 1).air(1, 0.9, 0.2, held(0.3, 0.6), 280, 1); }), { low: 110, high: 900, near: 1.2 }),

  // Animals.
  'hen': of(-44, 8, (r, v) => c1(1.4, r, (c) => { const n = 1 + (v % 4); for (let i = 0; i < n; i++) { const f = among(r, 300, 380); c.throat(i * among(r, 0.2, 0.3), among(r, 0.05, 0.09), path(f, f * 1.25, f * 0.85), swell(0.25, 1.7), [[820, 160, 1], [1500, 220, 0.35]], 0.5, { shake: 0.06, breath: 0.25 }); } if (v === 7) c.throat(n * 0.25, 0.4, path(360, 520, 420), swell(0.6, 1.3), [[950, 180, 1], [1600, 240, 0.35]], 0.5, { shake: 0.05, breath: 0.25 }); }), { peak: -24, low: 230, high: 2300 }),
  'goat': of(-41, 5, (r) => c1(1.2, r, (c) => { const f = among(r, 205, 270), l = among(r, 0.5, 0.85), w = among(r, 7, 9); c.throat(0, l, (u) => path(f, f * 1.06, f * 0.9)(u) * (1 + 0.05 * Math.sin(2 * Math.PI * w * u * l)), (u) => swell(0.15, 1.2)(u) * (0.72 + 0.28 * Math.sin(2 * Math.PI * w * u * l)), [[640, 120, 1], [1500, 180, 0.4], [2300, 250, 0.1]], 0.4, { shake: 0.05, breath: 0.18 }); }), { peak: -20, low: 150, high: 2600 }),
  'cat': of(-45, 4, (r) => c1(0.9, r, (c) => { const f = among(r, 400, 500); c.throat(0, among(r, 0.45, 0.7), path(f, f * 1.35, f * 1.2, f * 0.85), swell(0.35, 1.4), [[path(620, 1000, 700), 170, 1], [path(1700, 1500, 1200), 220, 0.35]], 0.4, { shake: 0.012, breath: 0.12 }); }), { peak: -24, low: 260, high: 2600 }),
  'dog': of(-37, 6, (r, v) => c1(1.2, r, (c) => { const f = among(r, 170, 230), n = 1 + (v % 2); for (let i = 0; i < n; i++) c.throat(i * among(r, 0.34, 0.45), 0.13, path(f * 1.25, f * 1.4, f * 0.75), swell(0.14, 2), [[560, 130, 1], [1050, 180, 0.4]], 0.5, { shake: 0.1, breath: 0.4 }); c.room(0.6, 0.3, 1000); }), { peak: -18, low: 130, high: 2000, near: 4 }),
  'warden': of(-40, 3, (r) => c1(3.4, r, (c) => { c.pipe(0, 3.2, path(128, 122), held(0.35, 0.5), 0.4, 0.2, 0.2).pipe(0.2, 2.9, path(193, 186), held(0.35, 0.5), 0.16, 0.1, 0.2); }), { low: 90, high: 900, near: 5 }),
  'monster': of(-35, 4, (r) => c1(2.2, r, (c) => { const f = among(r, 62, 80); c.throat(0, among(r, 1.1, 1.8), path(f, f * 1.15, f * 0.7), swell(0.25, 1.4), [[290, 80, 1], [640, 130, 0.45], [1300, 260, 0.08]], 0.5, { shake: 0.09, breath: 0.35 }); c.room(0.6, 0.25, 700); }), { peak: -17, low: 70, high: 1500, near: 5 }),
  'creature': of(-40, 3, (r) => c1(1.4, r, (c) => { const f = among(r, 88, 118); c.throat(0, among(r, 0.6, 1.1), path(f, f * 1.1, f * 0.8), swell(0.3, 1.5), [[330, 90, 1], [720, 140, 0.35]], 0.5, { shake: 0.07, breath: 0.35 }); }), { low: 80, high: 1400, near: 4 }),

  // Birds: phrases of different kinds, always from some way off.
  'bird.blackbird': of(-44, 6, (r) => far(c1(3.6, r, (c) => { let t = 0; const n = 4 + Math.floor(r() * 4), home = among(r, 1500, 1900); for (let i = 0; i < n; i++) { const f = home * 2 ** (one(r, [-3, 0, 2, 4, 5, 7]) / 12), l = among(r, 0.13, 0.38), b = f * among(r, 0.88, 1.14); c.pipe(t, l, path(f, (f + b) / 2 * among(r, 0.98, 1.03), b), swell(0.3, 1.3), among(r, 0.25, 0.5), 0.05, 0.1); t += l * among(r, 0.95, 1.5); } })), DAYBIRD),
  'bird.thrush': of(-46, 5, (r) => far(c1(3, r, (c) => { const f = among(r, 1700, 2200), k = 2 + Math.floor(r() * 2), a = among(r, 0.8, 1.25), l = among(r, 0.16, 0.24); for (let i = 0; i < k; i++) c.pipe(i * l * 2.1, l, path(f, f * a), swell(0.35, 1.5), 0.4, 0.04, 0.1).pipe(i * l * 2.1 + l * 0.9, l * 0.7, path(f * a * 0.9, f * 0.85), swell(0.35, 1.5), 0.25, 0.03, 0.1); })), DAYBIRD),
  'bird.tit': of(-49, 4, (r) => far(c1(2.4, r, (c) => { const f = among(r, 2500, 2800), k = 2 + Math.floor(r() * 2); for (let i = 0; i < k; i++) c.pipe(i * 0.42, 0.14, path(f, f * 0.98), swell(0.4, 1.4), 0.35, 0.02, 0.06).pipe(i * 0.42 + 0.19, 0.17, path(f * 0.78, f * 0.76), swell(0.4, 1.4), 0.4, 0.02, 0.06); }), 0.6, 1700), { ...DAYBIRD, high: 3600 }),
  'bird.dove': of(-44, 4, (r) => far(c1(3.4, r, (c) => { const f = among(r, 420, 480); for (const [t, l, k, g] of [[0, 0.24, 1, 0.5], [0.36, 0.55, 1.07, 1], [1.02, 0.42, 1.0, 0.75], [1.62, 0.2, 1.03, 0.5], [1.9, 0.32, 0.98, 0.5]] as const) c.pipe(t, l, path(f * k * 0.96, f * k, f * k * 0.95), swell(0.35, 1.3), g * 0.5, 0.05, 0.5); }), 0.4, 900), { low: 220, high: 1400, near: 28 }),
  'bird.cuckoo': of(-46, 3, (r) => far(c1(6.4, r, (c) => { const f = among(r, 620, 660), n = 3 + Math.floor(r() * 2); for (let i = 0; i < n; i++) c.pipe(i * 1.25, 0.2, path(f, f * 0.99), swell(0.3, 1.4), 0.5, 0.05, 0.2).pipe(i * 1.25 + 0.34, 0.3, path(f * 0.82, f * 0.81), swell(0.3, 1.5), 0.5, 0.05, 0.2); }), 0.6, 1000), { low: 250, high: 1700, near: 30 }),
  'bird.crow': of(-46, 4, (r, v) => far(c1(2.6, r, (c) => { const f = among(r, 260, 320), n = 1 + (v % 3); for (let i = 0; i < n; i++) c.throat(i * 0.55, among(r, 0.24, 0.34), path(f, f * 1.08, f * 0.9), swell(0.25, 1.4), [[900, 200, 1], [1500, 260, 0.6]], 0.4, { shake: 0.16, breath: 0.35 }); }), 0.6, 1200), { low: 250, high: 2100, near: 28 }),
  'bird.gull': of(-46, 5, (r) => far(c1(3, r, (c) => { const f = among(r, 520, 640), n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) c.throat(i * among(r, 0.5, 0.65), among(r, 0.3, 0.45), path(f, f * 1.4, f * 1.25, f * 0.95), swell(0.3, 1.3), [[1000, 230, 1], [1900, 320, 0.4]], 0.4, { shake: 0.03, breath: 0.12 }); }), 0.6, 1400), { low: 300, high: 2300, near: 28 }),
  'bird.owl': of(-45, 4, (r) => far(c1(6, r, (c) => { const f = among(r, 520, 620); c.pipe(0, 0.6, path(f * 0.97, f, f * 0.94), swell(0.4, 1.3), 0.5, 0.05, 0.35).pipe(2.6, 0.16, () => f * 0.98, swell(0.4, 1.4), 0.25, 0.04, 0.35).pipe(3.0, 1.5, (u) => path(f, f * 1.03, f * 0.93)(u) * (1 + 0.012 * Math.sin(2 * Math.PI * 11 * u)), (u) => swell(0.25, 1.2)(u) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 11 * u)), 0.5, 0.05, 0.35); }), 0.6, 900), { low: 250, high: 1600, near: 30 }),
  // One cricket far away in warm grass, for a while.
  'cricket': of(-55, 4, (r) => far(c1(13, r, (c) => { const f = among(r, 2900, 3300), rate = among(r, 1.5, 2.1), gone = drift(r, 13, 0.5); for (let t = 0.3; t < 12; t += (1 / rate) * among(r, 0.94, 1.08)) { if (gone(t) < 0.22) continue; for (let i = 0; i < 3; i++) c.pipe(t + i * 0.048, 0.04, () => f, held(0.45, 0.5), 0.3 * gone(t), 0); } c.shape((t) => held(0.25, 0.3)(t / 13)); }), 0.8, 1500), { low: 900, high: 3400, near: 12 }),

  // Below the ground.
  'cave.air': of(-30, 1, (r) => wide(26, r, (c) => { const g = flutter(r, 26, 0.18, 0.7, 0.8); c.air(0, 26, 1, () => 1, path(120, 165, 130, 180, 120), 0.8).shape(g); }, 0.3), { low: 80, high: 420, loop: 3 }),
  'cave.drop': of(-43, 7, (r) => c1(2.4, r, (c) => { const f = among(r, 520, 1150); c.bubble(0, f, 0.6, among(r, 0.05, 0.09), 0.6).struck(0, [[f * 0.55, 0.25, 0.05]]); if (r() < 0.35) c.bubble(among(r, 0.2, 0.4), f * 1.12, 0.25, 0.06, 0.6); c.room(2.1, 0.8, 1300, 0.03); }), { low: 200, high: 2300, near: 7 }),
  'cave.stones': of(-41, 4, (r) => c1(3.6, r, (c) => { let t = 0; for (let i = 0; i < 5; i++) { c.struck(t, [[among(r, 170, 380), 1, 0.06], [among(r, 500, 800), 0.3, 0.03]], among(r, 0.2, 0.7) * (1 - i * 0.14), 0.003); t += among(r, 0.12, 0.42); } c.room(2.2, 0.9, 700, 0.04); }), { low: 90, high: 1300, near: 14 }),
  'cave.moan': of(-46, 3, (r) => c1(5, r, (c) => { const f = among(r, 92, 124); c.air(0, 3.6, 0.5, held(0.45, 0.5), path(f * 2, f * 2.5, f * 1.9), 5).room(2.2, 0.8, 600, 0.05); }), { low: 90, high: 900, near: 16 }),

  // Beyond life. Warm and slow above, a deep breath and distant rock below.
  'heaven.chord': of(-37, 4, (r, v) => { const root = [196, 174.6, 220, 164.8][v]!, side = (k: number): Clay => c1(17, r, (c) => { [1, 1.5, 2, 2.52, 3].forEach((q, i) => { const f = root * q * (1 + (r() - 0.5) * 0.004), t = i * 0.9 + r() * 0.5, sway = among(r, 0.12, 0.22), at0 = r() * 6; c.pipe(t, 17 - t - r(), () => f, (u) => held(0.42, 0.5)(u) * (0.8 + 0.2 * Math.sin(at0 + 2 * Math.PI * sway * u * 14 + k)), 0.3 / (1 + i * 0.7), 0.05, 0.25); }); }); return [side(0), side(1.6)]; }, { low: 120, high: 1500 }),
  'heaven.bell': of(-43, 6, (r) => far(c1(5, r, (c) => { const f = one(r, [392, 440, 523.2, 587.3, 659.2]); c.struck(0, [[f, 1, 3.8], [f * 1.002, 0.5, 3.4], [f * 2.01, 0.14, 1.8], [f * 3, 0.03, 0.8]], 0.4, 0.02); }), 0.7, 900), { low: 250, high: 1800, near: 16 }),
  'hell.breath': of(-38, 4, (r) => { const s = r() * 1e6, long = among(r, 12, 15), f = among(r, 125, 155), ear = (k: number): Clay => c1(long, dice(s + k), (c) => { c.air(0, long, 0.9, held(0.42, 0.5), path(f, f * 1.7, f * 1.3, f * 0.9), 1.1).air(long * 0.2, long * 0.7, 0.3, held(0.5, 0.45), path(f * 3, f * 3.6, f * 2.6), 4); }); return [ear(0), ear(1)]; }, { low: 82, high: 900 }),
  'hell.rock': of(-38, 4, (r) => c1(5, r, (c) => { let t = 0; for (let i = 0; i < 6; i++) { thump(c, t, among(r, 0.3, 0.9) * (1 - i * 0.12), among(r, 82, 130)); t += among(r, 0.16, 0.55); } c.grains(0.2, 2, 40, 0.1, 200, 700, 0.03, swell(0.2, 1.6)); c.room(2.4, 0.8, 600, 0.05); }), { peak: -20, low: 72, high: 1100, near: 22 }),

  // Gifts and what belongs to the rite.
  'gift.air': of(-33, 3, (r) => c1(3.2, r, (c) => { c.air(0, 3, 0.7, swell(0.4, 1.5), path(260, 620, 480, 280), 0.8).air(0.2, 2.4, 0.25, swell(0.45, 1.6), path(700, 1300, 800), 0.8); }), { low: 90, high: 2000, near: 8 }),
  'gift.heat': of(-34, 3, (r) => c1(3, r, (c) => { c.air(0, 2.8, 0.8, swell(0.3, 1.6), path(170, 320, 200), 0.6, 'low').grains(0.1, 2.4, 16, 0.18, 500, 1700, 0.012, swell(0.3, 1.3)); }), { low: 80, high: 2300, near: 8 }),
  'gift.cold': of(-37, 3, (r) => c1(3.2, r, (c) => { c.air(0, 2.4, 0.2, swell(0.4, 1.6), path(900, 1500, 1000), 0.9); for (let i = 0; i < 9; i++) { const f = among(r, 900, 1900); c.struck(0.1 + r() * 2, [[f, 0.4, among(r, 0.25, 0.6)], [f * 2.4, 0.05, 0.15]], among(r, 0.15, 0.4), 0.004); } }), { low: 250, high: 2800, near: 8 }),
  'gift.bond': of(-36, 3, (r) => c1(3.4, r, (c) => { c.throat(0, 0.6, path(52, 86), held(0.4, 0.4), [[330, 80, 1], [700, 120, 0.4]], 0.14, { shake: 0.2, open: 0.3 }); for (const [q, t] of [[1, 0.4], [1.5, 0.75], [2, 1.1]] as const) c.struck(t, [[196 * q, 1, 2], [196 * q * 2.003, 0.25, 1.2], [196 * q * 3.01, 0.07, 0.6]], 0.35, 0.02); }), { low: 110, high: 1700, near: 8 }),
  'gift.slip': of(-31, 3, (r) => c1(0.7, r, (c) => { thump(c, 0, 0.8, 100); c.air(0, 0.4, 0.7, swell(0.05, 2.4), path(1100, 260), 0.6, 'low'); }), { peak: -14, low: 75, high: 1900, near: 6 }),
  'light': of(-32, 2, (r) => { const side = (k: number): Clay => c1(10, r, (c) => { [146.8, 220, 293.7, 370, 440, 587.3].forEach((f, i) => { c.pipe(i * 0.22, 9.6 - i * 0.3, () => f * (1 + (k - 0.5) * 0.003), swell(0.27, 1.7), 0.32 / (1 + i * 0.55), 0.06, 0.2); }); }); return [side(0), side(1)]; }, { peak: -16, low: 110, high: 1900 }),

  // What abilities bring: a heart, great wings, a song without words.
  'made.heart': of(-42, 3, (r) => c1(2.2, r, (c) => { for (const t of [0, 1.05]) { thump(c, t, 0.7, among(r, 62, 70)); thump(c, t + 0.26, 0.45, among(r, 74, 84)); } }), { peak: -22, low: 45, high: 420, near: 2 }),
  'made.wings': of(-40, 4, (r) => c1(1.0, r, (c) => { c.air(0, 0.5, 0.7, swell(0.35, 1.8), path(210, 420, 180), 0.7, 'low').air(0.36, 0.5, 0.35, swell(0.5, 1.6), path(260, 340, 200), 0.8, 'low'); }), { peak: -21, low: 70, high: 900, near: 4 }),
  'made.song': of(-39, 4, (r) => c1(8, r, (c) => { const f = among(r, 330, 392), n = [0, 3, 5, 7, 5, 3, 2, 0]; let t = 0; for (let i = 0; i < 6; i++) { const a = f * 2 ** (n[(i + Math.floor(r() * 2)) % 8]! / 12), b = f * 2 ** (n[(i + 1) % 8]! / 12), l = among(r, 0.9, 1.35); c.throat(t, l, path(a, a * 1.01, b), swell(0.45, 1.2), [[620, 130, 1], [1080, 180, 0.4]], 0.32, { shake: 0.006, breath: 0.22, open: 0.7 }); t += l * 0.9; } c.room(2.0, 0.6, 1200, 0.03); }), { peak: -20, low: 200, high: 1900, near: 6 }),

  // The voices of what lives below and in the wild. Names are those of shared/beasts.ts.
  'call.squeal': of(-39, 4, (r) => c1(0.9, r, (c) => { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const f = among(r, 520, 680); c.throat(i * 0.2, 0.14, path(f, f * 1.3, f * 1.05), swell(0.3, 1.5), [[1200, 260, 1], [2100, 320, 0.35]], 0.4, { shake: 0.05, breath: 0.25 }); } }), { peak: -20, low: 300, high: 2600 }),
  'call.hum': of(-43, 3, (r) => c1(1.8, r, (c) => { const f = among(r, 130, 165), w = among(r, 12, 15); c.throat(0, 1.7, (u) => f * (1 + 0.01 * Math.sin(40 * u)), (u) => held(0.3, 0.4)(u) * (0.75 + 0.25 * Math.sin(2 * Math.PI * w * u)), [[320, 120, 1], [720, 200, 0.25]], 0.3, { shake: 0.02, open: 0.8 }); }), { low: 110, high: 1200 }),
  'call.howl': of(-35, 4, (r) => far(c1(4.2, r, (c) => { const f = among(r, 270, 330); c.throat(0, among(r, 2.2, 3), path(f * 0.75, f * 1.25, f * 1.3, f * 1.22, f * 0.85), swell(0.25, 1.1), [[430, 110, 1], [880, 150, 0.35]], 0.4, { shake: 0.012, breath: 0.15, open: 0.75 }); }), 0.6, 900), { peak: -18, low: 180, high: 1700, near: 9 }),
  'call.grind': of(-38, 3, (r) => c1(1.4, r, (c) => { for (let i = 0; i < 4; i++) c.grains(i * 0.26, 0.22, 240, 0.2, 180, 620, 0.02, held(0.3, 0.4)); c.air(0, 1.2, 0.3, held(0.3, 0.4), 170, 0.9); }), { low: 80, high: 1100 }),
  'call.click': of(-43, 5, (r) => c1(1.3, r, (c) => { const n = 4 + Math.floor(r() * 6), g = among(r, 0.07, 0.13); for (let i = 0; i < n; i++) c.struck(i * g * among(r, 0.9, 1.1), [[among(r, 900, 1300), 0.6, 0.018], [among(r, 1900, 2400), 0.15, 0.01]], among(r, 0.3, 0.6), 0.001); }), { low: 350, high: 2600 }),
  'call.hiss': of(-41, 4, (r) => c1(1.5, r, (c) => { c.air(0, among(r, 0.8, 1.3), 0.5, swell(0.3, 1.6), path(1100, 1700, 1200), 0.7).air(0, 0.7, 0.2, swell(0.4, 1.6), 600, 0.9); }), { low: 300, high: 2500 }),
  'call.snort': of(-37, 4, (r) => c1(0.9, r, (c) => { for (const t of [0, 0.36]) c.air(t, 0.24, 0.7, swell(0.12, 1.8), path(480, 240), 0.8, 'low').throat(t, 0.2, path(84, 62), swell(0.2, 1.5), [[320, 100, 1], [650, 160, 0.3]], 0.3, { shake: 0.2, breath: 0.6 }); }), { peak: -18, low: 80, high: 1400 }),
  'call.bell': of(-42, 4, (r) => far(c1(4.4, r, (c) => { [0, 1, 2].forEach((i) => c.struck(i * among(r, 0.3, 0.5), [[[392, 494, 587][i]!, 1, 2.6], [[392, 494, 587][i]! * 2.02, 0.12, 1.2]], 0.35, 0.02)); }), 0.6, 1000), { low: 250, high: 1700, near: 8 }),
  'call.whisper': of(-45, 5, (r) => c1(1.4, r, (c) => { for (let i = 0; i < 5; i++) c.air(i * among(r, 0.2, 0.25), among(r, 0.12, 0.22), among(r, 0.25, 0.5), swell(0.4, 1.4), path(among(r, 700, 1500), among(r, 700, 1700)), 2.2); }), { low: 350, high: 2300 }),
  'call.cough': of(-38, 4, (r) => c1(0.9, r, (c) => { for (const t of [0, 0.38]) c.throat(t, 0.18, path(128, 82), swell(0.12, 1.8), [[460, 120, 1], [980, 200, 0.4]], 0.5, { shake: 0.14, breath: 0.6 }); c.room(0.5, 0.25, 900); }), { peak: -18, low: 95, high: 1900, near: 6 }),
  'call.shriek': of(-36, 4, (r) => far(c1(2, r, (c) => { const f = among(r, 640, 780); c.throat(0, 0.75, path(f, f * 1.35, f * 1.1, f * 0.75), swell(0.18, 1.3), [[1150, 260, 1], [2000, 340, 0.4]], 0.4, { shake: 0.09, breath: 0.4 }); }), 0.6, 1300), { peak: -18, low: 300, high: 2400, near: 14 }),
  'call.chatter': of(-41, 6, (r) => c1(1.6, r, (c) => { let t = 0; for (let i = 0; i < 4 + r() * 5; i++) { const l = among(r, 0.07, 0.13), f = among(r, 210, 330); c.throat(t, l, path(f, f * among(r, 0.85, 1.2)), swell(0.3, 1.4), sized(one(r, [AH, EH, OO, OH]), 1.15), 0.4, { shake: 0.04, breath: 0.25 }); t += l + among(r, 0.03, 0.1); } }), { low: 180, high: 2400 }),
  'call.clank': of(-37, 4, (r) => c1(1.6, r, (c) => { for (let i = 0; i < 2; i++) { const f = among(r, 210, 260); c.struck(i * 0.72, [[f, 1, 0.4], [f * 2.41, 0.35, 0.22], [f * 3.87, 0.1, 0.12]], 0.5, 0.003); } c.room(0.7, 0.3, 900); }), { peak: -17, low: 100, high: 2000, near: 6 }),
  'call.scrape': of(-45, 5, (r) => c1(0.8, r, (c) => { c.grains(0, 0.45, 200, 0.12, 700, 1800, 0.008, held(0.3, 0.4)); for (let i = 0; i < 4; i++) c.struck(0.48 + i * 0.06, [[among(r, 700, 1100), 0.3, 0.02]], 0.3, 0.002); }), { low: 350, high: 2400 }),
  'call.moan': of(-39, 4, (r) => c1(3.2, r, (c) => { const f = among(r, 88, 108); c.throat(0, among(r, 1.6, 2.4), path(f, f * 1.12, f * 0.8), swell(0.35, 1.3), [[400, 100, 1], [720, 130, 0.35]], 0.4, { shake: 0.05, breath: 0.45 }); c.room(0.9, 0.35, 700); }), { low: 90, high: 1400, near: 6 }),
  'call.roar': of(-29, 4, (r) => far(c1(3.6, r, (c) => { const f = among(r, 66, 82), l = among(r, 1.6, 2.3); c.throat(0, l, path(f, f * 1.3, f * 1.1, f * 0.7), swell(0.22, 1.2), [[330, 100, 1], [760, 180, 0.5], [1500, 300, 0.1]], 0.6, { shake: 0.12, breath: 0.5 }).air(0, l, 0.3, swell(0.25, 1.5), path(260, 420, 220), 0.7); }), 0.6, 700), { peak: -12, low: 72, high: 1700, near: 11 }),
  'call.creak': of(-41, 4, (r) => c1(1.4, r, (c) => { const a = among(r, 26, 40); c.throat(0, 1.2, path(a, a * 2, a * 1.2), held(0.3, 0.4), [[340, 70, 1], [690, 110, 0.5]], 0.3, { shake: 0.3, open: 0.26, breath: 0.02 }); }), { low: 100, high: 1500 }),
  'call.silence': of(-48, 2, (r) => c1(3.6, r, (c) => { c.air(0, 3.4, 0.5, held(0.45, 0.5), path(130, 95), 1.4); }), { low: 80, high: 500 }),
  'call.rumble': of(-36, 3, (r) => c1(3, r, (c) => { c.air(0, 2.8, 1, held(0.35, 0.5), path(110, 150, 100), 0.8, 'low').grains(0.3, 2, 30, 0.25, 160, 520, 0.03, held(0.3, 0.4)); }), { low: 70, high: 900, near: 8 }),
};

const seedOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** One piece of a material, the same every time it is asked for: one channel, or two for what is all around. */
export function mould(name: string, v: number): Float32Array<ArrayBuffer>[] | null {
  const m = MATERIALS[name]; if (!m) return null;
  const c = m.make(dice(seedOf(name) + v * 7919), v), ears = (Array.isArray(c) ? c : [c]).map((x) => x.d);
  return finish(ears, { loud: m.loud, peak: m.peak ?? -16, low: m.low ?? 90, high: m.high ?? 2800, ...(m.loop ? { loop: m.loop } : {}) });
}
