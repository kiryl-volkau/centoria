// The peoples of the world as data. A further people is one more entry here and one in server/peoples.ts, nothing else.
// Living worlds read these numbers all the time: a change alters people who already live, their age, size, strength and voice. A further people may be added freely.
// Every number is relative to a human, so that somebody of two peoples is simply the average of both.

/** What a grown body differs by. 1 is a human, and 0 where a feature is missing on humans. */
export interface Shape {
  /** Metres from the shortest to the tallest, for women and for men. */
  she: [number, number]; he: [number, number];
  head: number; leg: number; arm: number; hand: number; foot: number; shoulder: number; hip: number; neck: number;
  /** Added to the breadth somebody has of their own, 0 slight to 1 broad. */
  build: number;
  /** Length of a pointed ear beyond a round one, in heads, and how steeply it rises. */
  ear: number; earUp: number;
  /** Teeth of the lower jaw that show, in heads. */
  tusk: number;
  jaw: number; brow: number; nose: number; eye: number;
  /** Outer corner of the eye raised, in radians. */
  slant: number;
  /** Length of a grown beard. */
  beard: number;
  /** How the body is carried: bent forward, rolling from side to side, springing. */
  lean: number; sway: number; spring: number; stride: number;
  /** How much of hair and face the years show, 1 as with a human. */
  grey: number; wrinkle: number;
  /** Height of the voice, size of the throat it comes from, and pace. */
  pitch: number; throat: number; pace: number;
  /** Skin from pale to dark, in red, green and blue from 0 to 255. */
  pale: [number, number, number]; mid: [number, number, number]; dark: [number, number, number];
}
/** What hair, eyes and clothes are drawn from. */
export interface Tint { hue: [number, number]; dark: [number, number]; eye: [number, number]; /** Share of silver hair. */ silver: number; /** Share of the men who wear a beard. */ beard: number; styles: { she: readonly number[]; he: readonly number[] }; garments: readonly [string, string][] }
export interface Race {
  shape: Shape;
  tint: Tint;
  /** Years by the calendar against ripeness, the age in human measure. Up to eighteen ripeness is never ahead. */
  ripe: readonly (readonly [years: number, ripeness: number])[];
}

const HUMAN: Shape = {
  she: [1.56, 1.74], he: [1.66, 1.86], head: 1, leg: 1, arm: 1, hand: 1, foot: 1, shoulder: 1, hip: 1, neck: 1, build: 0, ear: 0, earUp: 0.5, tusk: 0, jaw: 1, brow: 0, nose: 1, eye: 1, slant: 0,
  beard: 1, lean: 0, sway: 1, spring: 1, stride: 1, grey: 1, wrinkle: 1, pitch: 1, throat: 1, pace: 1, pale: [248, 216, 191], mid: [215, 159, 116], dark: [109, 69, 48],
};
export const RACES: Record<string, Race> = {
  human: { shape: HUMAN, tint: { hue: [0.03, 0.13], dark: [0.25, 0.95], eye: [0, 1], silver: 0, beard: 0.55, styles: { she: [0, 1, 2, 3, 4, 5, 6, 7], he: [0, 1, 2, 3, 4, 5, 6, 7] }, garments: [['#4F6A52', '#D5AE65'], ['#7A4A35', '#F0E2C4'], ['#3E5A66', '#C98B4E'], ['#8A6A3E', '#2F4A44'], ['#5B4A66', '#D9C9A0']] }, ripe: [[0, 0], [1000, 1000]] },
  elf: {
    shape: { ...HUMAN, she: [1.74, 1.88], he: [1.80, 1.97], head: 0.90, leg: 1.045, arm: 1.05, hand: 1.02, foot: 0.94, shoulder: 0.96, hip: 0.92, neck: 1.15, build: -0.55, ear: 0.52, earUp: 0.62, jaw: 0.88, nose: 0.86, eye: 1.10, slant: 0.17,
      beard: 0, lean: -0.02, sway: 0.55, spring: 0.7, stride: 1.12, grey: 0.75, wrinkle: 0.25, pitch: 1.09, throat: 1.02, pace: 0.93, pale: [244, 226, 208], mid: [206, 170, 134], dark: [122, 92, 74] },
    tint: { hue: [0.06, 0.13], dark: [0.05, 0.75], eye: [0.25, 0.75], silver: 0.3, beard: 0, styles: { she: [3, 5, 4, 3], he: [3, 4, 3, 1] }, garments: [['#5E7F78', '#E4DCC0'], ['#6E7FA0', '#DAD6C4'], ['#7C8B5A', '#EFE6CC'], ['#4F6F73', '#C9D2B4'], ['#8C86A8', '#EAE3D0'], ['#A3A06A', '#F2EBD3']] },
    ripe: [[0, 0], [4, 3], [18, 12], [36, 18], [90, 30], [220, 50], [300, 60], [420, 80], [560, 100]],
  },
  dwarf: {
    shape: { ...HUMAN, she: [1.20, 1.33], he: [1.26, 1.41], head: 1.34, leg: 0.74, arm: 1.0, hand: 1.42, foot: 1.34, shoulder: 1.30, hip: 1.55, neck: -0.9, build: 2.3, ear: 0.05, earUp: 0.2, jaw: 1.13, brow: 0.55, nose: 1.55, eye: 0.88, slant: -0.05,
      beard: 2.3, lean: 0.02, sway: 1.75, spring: 0.8, stride: 0.95, wrinkle: 0.8, pitch: 0.90, throat: 0.95, pace: 0.95, pale: [240, 198, 172], mid: [202, 142, 106], dark: [120, 80, 60] },
    tint: { hue: [0.01, 0.09], dark: [0.3, 0.95], eye: [0, 0.6], silver: 0, beard: 0.95, styles: { she: [5, 2, 5, 7], he: [0, 7, 6, 4] }, garments: [['#7A3B2E', '#C99A3F'], ['#4A5560', '#B7793A'], ['#5E4A2E', '#D0B36A'], ['#3F4A44', '#C58A3C'], ['#6A3F4A', '#C7A561']] },
    ripe: [[0, 0], [3.5, 3], [15, 12], [26, 18], [60, 34], [120, 60], [165, 80], [220, 104]],
  },
  orc: {
    shape: { ...HUMAN, she: [1.72, 1.88], he: [1.84, 2.02], head: 0.97, leg: 0.96, arm: 1.10, hand: 1.28, foot: 1.16, shoulder: 1.25, hip: 1.12, neck: 0.2, build: 1.15, ear: 0.20, earUp: 0.1, tusk: 0.115, jaw: 1.20, brow: 0.85, nose: 1.25, eye: 0.84, slant: 0.04,
      beard: 0.7, lean: 0.11, sway: 1.35, spring: 1.15, stride: 1.04, wrinkle: 1.1, pitch: 0.80, throat: 0.87, pace: 1.04, pale: [168, 168, 128], mid: [116, 126, 92], dark: [74, 80, 66] },
    tint: { hue: [0.03, 0.07], dark: [0.75, 1], eye: [0, 0.25], silver: 0, beard: 0.4, styles: { she: [5, 4, 2, 6], he: [6, 4, 6, 7] }, garments: [['#6B4A33', '#B4552F'], ['#4B4238', '#C9A15A'], ['#7D6A48', '#8A3B2C'], ['#5A3A30', '#D0A878'], ['#53503A', '#A8472F']] },
    ripe: [[0, 0], [18, 18], [30, 34], [45, 60], [56, 80], [70, 104]],
  },
};
/** Shares of the peoples somebody descends from. */
export type Blood = Record<string, number>;

/** The people somebody counts as: the largest share. */
export function raceIn(b: Blood | undefined): string { if (!b) return 'human'; let best = 'human', top = 0; for (const k in b) if (RACES[k] && b[k]! > top) { top = b[k]!; best = k; } return best; }
/** The second people of somebody in whom two are mixed, if it is a quarter or more. */
export function otherIn(b: Blood | undefined): string | undefined { if (!b) return undefined; const first = raceIn(b); let best: string | undefined, top = 0.24; for (const k in b) if (k !== first && RACES[k] && b[k]! > top) { top = b[k]!; best = k; } return best; }

const shapes = new Map<string, Shape>();
/** The body that belongs to a descent. */
export function shapeOf(b: Blood | undefined): Shape {
  if (!b) return HUMAN; const key = JSON.stringify(b), was = shapes.get(key); if (was) return was;
  const parts = Object.entries(b).filter(([k]) => RACES[k]), sum = parts.reduce((n, [, v]) => n + v, 0); if (!sum) return HUMAN;
  const out = {} as Record<string, number | number[]>;
  for (const k of Object.keys(HUMAN) as (keyof Shape)[]) { const mean = (f: (s: Shape) => number): number => parts.reduce((n, [r, v]) => n + f(RACES[r]!.shape) * v, 0) / sum, one = HUMAN[k]; out[k] = Array.isArray(one) ? one.map((_, i) => mean((s) => (s[k] as number[])[i]!)) : mean((s) => s[k] as number); }
  shapes.set(key, out as unknown as Shape); return out as unknown as Shape;
}

const along = (l: Race['ripe'], x: number, from: 0 | 1): number => { const to = from ? 0 : 1; let i = 1; while (i < l.length - 1 && l[i]![from] < x) i++; const a = l[i - 1]!, b = l[i]!; return a[to] + ((x - a[from]) / (b[from] - a[from])) * (b[to] - a[to]); };
/** The age in human measure that somebody of this descent has after so many years. */
export function ripeness(b: Blood | undefined, years: number): number { if (!b || years <= 0) return years; let n = 0, sum = 0; for (const k in b) { const r = RACES[k]; if (r) { n += along(r.ripe, years, 0) * b[k]!; sum += b[k]!; } } return sum ? n / sum : years; }
/** How many years by the calendar it takes to get there. */
export function yearsAt(b: Blood | undefined, age: number): number { if (!b || age <= 0) return age; let lo = 0, hi = 1200; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (ripeness(b, m) < age) lo = m; else hi = m; } return hi; }
