// Plans of large buildings: what parts there are, where they go, what they cost and in which order they can rise. Pure arithmetic, no world in it.
import type { Structure } from './state.ts';
import { STOREY, WALK } from '../shared/works.ts';
import type { Id, Vec3 } from '../shared/units.ts';
import type { Person, Routine } from './state.ts';
import type { World } from './world.ts';
import type { Habit } from './habit.ts';
import { clamp } from './util.ts';

/** Off, nobody plans or raises anything larger than before, no new craft exists and an old world is left as it is. */
import { part as enginePart } from './parts.ts';
export const GREAT_WORKS = enginePart('great_works', 'CENTORIA_GREAT_WORKS');

type Kind = Structure['kind'];
type Door = Omit<Structure['doors'][number], 'id'>;
/** One part in metres from the middle of the ground plan. The gate side is -z. */
export interface PlanPart { kind: Kind; name: string; x: number; z: number; yaw: number; w: number; d: number; h: number; roof: Structure['roof']; wall: Structure['wall']; doors: Door[]; windows: Structure['windows']; joins?: number; way?: number; /** Places in the list of parts that have to stand first. */ after?: number[] }
export interface GreatPlan { kind: Design; name: string; w: number; d: number; parts: PlanPart[]; /** A ditch across the gate side. */ ditch?: boolean; /** Where material is brought, clear of every part. */ yard: [number, number] }
export const DESIGNS = ['castle', 'hold', 'tower', 'wall', 'hall', 'chapel', 'stable', 'smithy', 'cells', 'well', 'mill', 'bridge', 'road'] as const;
export type Design = (typeof DESIGNS)[number];
export const CALLED: Record<Design, string> = { castle: 'a castle', hold: 'a small castle', tower: 'a tower', wall: 'a wall', hall: 'a great hall', chapel: 'a chapel', stable: 'a stable', smithy: 'a smithy', cells: 'a cell', well: 'a well', mill: 'a mill', bridge: 'a bridge', road: 'a road' };
const WORDS: [RegExp, Design][] = [[/\b(?:small castle|hold|keep|fort(?:ress)?)\b/, 'hold'], [/castle|замок|замк|крепост/, 'castle'], [/tower|башн/, 'tower'], [/chapel|часовн|храм/, 'chapel'], [/stable|конюшн/, 'stable'], [/smith|forge|кузн/, 'smithy'], [/cell|dungeon|prison|темниц|тюрьм/, 'cells'], [/\bwell\b|колод/, 'well'], [/mill|мельниц/, 'mill'], [/bridge|мост/, 'bridge'], [/road|дорог/, 'road'], [/hall|зал|палат/, 'hall'], [/wall|rampart|стен/, 'wall']];
export const designOf = (words: string): Design | undefined => { const t = words.toLowerCase(); return WORDS.find(([re]) => re.test(t))?.[1]; };

/** What a part swallows: dressed stone and timber in kilograms, and hours of hands. */
export function cost(p: Pick<PlanPart, 'kind' | 'w' | 'd' | 'h'>): { stone: number; timber: number; hours: number } {
  switch (p.kind) {
    case 'rampart': return { stone: 78 * p.w, timber: 5 * p.w, hours: 2.6 * p.w };
    case 'tower': return { stone: 235 * p.h, timber: 14 * p.h, hours: 9 * p.h };
    case 'gatehouse': return { stone: 330 * p.h, timber: 26 * p.h, hours: 14 * p.h };
    case 'keep': return { stone: 20 * p.w * p.d, timber: 2.2 * p.w * p.d, hours: 0.95 * p.w * p.d };
    case 'chapel': return { stone: 17 * p.w * p.d, timber: 1.6 * p.w * p.d, hours: 0.85 * p.w * p.d };
    case 'stable': return { stone: 200, timber: 260, hours: 34 };
    case 'smithy': return { stone: 260, timber: 180, hours: 26 };
    case 'cells': return { stone: 420, timber: 30, hours: 20 };
    case 'well': return { stone: 260, timber: 24, hours: 18 };
    case 'mill': return { stone: 700, timber: 320, hours: 70 };
    case 'bridge': return { stone: 0, timber: 26 * p.d, hours: 2.6 * p.d };
    case 'road': return { stone: 0, timber: 0, hours: Math.max(4, (p.w * p.d) / 40) };
    default: return { stone: 0, timber: 100, hours: 10 };
  }
}
export const total = (p: GreatPlan): { stone: number; timber: number; hours: number } => p.parts.reduce((n, x) => { const c = cost(x); return { stone: n.stone + c.stone, timber: n.timber + c.timber, hours: n.hours + c.hours }; }, { stone: 0, timber: 0, hours: 0 });

const Q = Math.PI / 2;
const door = (side: Door['side'], offset: number, width: number): Door => ({ side, offset, width, open: true });
const lights = (...l: [0 | 1 | 2 | 3, number][]): Structure['windows'] => l.map(([side, offset]) => ({ side, offset, lit: false }));
const part = (kind: Kind, name: string, x: number, z: number, yaw: number, w: number, d: number, h: number, o: Partial<PlanPart> = {}): PlanPart => ({ kind, name, x, z, yaw, w, d, h, roof: 'none', wall: 'stone', doors: [], windows: [], ...o });
/** Heights a tower can have, so that its top is a floor. */
export const storeys = (n: number): number => WALK + STOREY * n;

const gatehouse = (z: number, h = storeys(1), w = 11): PlanPart => part('gatehouse', 'the gatehouse', 0, z, 0, w, 7, h, { joins: 10, way: 1, doors: [door(0, 0, 3.2), door(2, 0, 3.2), door(2, 4.05, 1.1), door(2, -3.4, 1.1)], windows: lights([0, 3.6], [0, -3.6]) });
/** A corner tower whose doorways on the walk look along both walls. yaw turns it into its corner. */
const cornerTower = (name: string, sx: number, sz: number, hw: number, hd: number, h: number, roof: Structure['roof']): PlanPart => part('tower', name, sx * hw, sz * hd, sx < 0 ? (sz < 0 ? 0 : Q) : sz < 0 ? -Q : Math.PI, 7, 7, h, { roof, joins: 6, doors: [door(1, 2.1, 1.05)], windows: lights([0, 0], [3, 0]) });
const stretch = (name: string, x: number, z: number, yaw: number, w: number, after: number[]): PlanPart => part('rampart', name, x, z, yaw, w, 2.4, WALK, { after });
const hall = (x: number, z: number, w: number, d: number): PlanPart => part('keep', 'the great hall', x, z, 0, w, d, 10, { roof: 'slate', doors: [door(0, -1.4, 2)], windows: lights([0, -w / 2 + 3], [0, 2.2], [0, w / 2 - 2.6], [2, -w / 2 + 3], [2, -1], [2, w / 2 - 3.4], [1, 0], [3, -d / 4], [3, d / 4]) });
const chapel = (x: number, z: number, yaw = 0, w = 7.5, d = 12): PlanPart => part('chapel', 'the chapel', x, z, yaw, w, d, 6, { roof: 'slate', doors: [door(0, 0, 1.6)], windows: lights([1, -3], [1, 0], [1, 3], [3, -3], [3, 0], [3, 3], [2, 0]) });
const stable = (x: number, z: number, yaw = 0): PlanPart => part('stable', 'the stable', x, z, yaw, 12, 6, 3, { roof: 'thatch', wall: 'timber', doors: [door(0, 0, 2.6)], windows: lights([0, -4], [0, 4]) });
const smithy = (x: number, z: number, yaw = 0): PlanPart => part('smithy', 'the smithy', x, z, yaw, 6, 5, 2.8, { roof: 'clay', doors: [door(0, 0, 2)], windows: lights([1, 0]) });
const cell = (name: string, x: number, z: number, yaw = 0): PlanPart => part('cells', name, x, z, yaw, 3.4, 3.4, 2.6, { doors: [door(0, 0, 1)] });
const well = (x: number, z: number): PlanPart => part('well', 'the well', x, z, 0, 1.8, 1.8, 0.9);

/** A ring of wall with a tower in each corner, a gatehouse, a hall and whatever finds room in the court. W and D run between the middles of the walls. */
function ring(kind: 'castle' | 'hold', W: number, D: number, ditch: boolean): GreatPlan {
  const big = kind === 'castle', hw = W / 2, hd = D / 2, gate = big ? 5.5 : 5, parts: PlanPart[] = [], add = (p: PlanPart): number => parts.push(p) - 1;
  const kw = big ? 18 : 14.5, kd = big ? 12 : 10, kx = big ? 4 : 1.5, kz = hd - 3 - kd / 2;
  add(well(big ? -4.6 : -5.4, big ? -3 : -4)); const inner = add(hall(kx, kz, kw, kd)); const g = add(gatehouse(-hd, storeys(1), gate * 2));
  const high = storeys(2), low = storeys(1), a = add(cornerTower('the left front tower', -1, -1, hw, hd, big ? high : low, big ? 'slate' : 'none')), b = add(cornerTower('the right front tower', 1, -1, hw, hd, low, 'none')), c = add(cornerTower('the left back tower', -1, 1, hw, hd, low, 'none')), e = add(cornerTower('the right back tower', 1, 1, hw, hd, big ? high : low, 'slate'));
  /* The ditch is dug on the first day, so the bridge lies before the ring closes. Otherwise nobody gets to the well inside. */
  const over = ditch ? [add(part('bridge', 'the drawbridge', 0, -hd - 7, 0, 3.4, 7, 0.4, { wall: 'timber', way: 1, after: [g] }))] : [];
  const front = hw - 3.5 - gate; add(stretch('the front wall left of the gate', -(gate + front / 2), -hd, 0, front, [a, g, ...over])); add(stretch('the front wall right of the gate', gate + front / 2, -hd, 0, front, [b, g, ...over]));
  const run = (label: string, len: number, at: (o: number) => [number, number], yaw: number, after: number[]): void => { const n = len > 22 ? 2 : 1; for (let i = 0; i < n; i++) { const [x, z] = at((i - (n - 1) / 2) * (len / n)); add(stretch(label + (n > 1 ? i ? ', far half' : ', near half' : ''), x, z, yaw, len / n, after)); } };
  run('the left wall', D - 7, (o) => [-hw, o], Q, [a, c]); run('the right wall', D - 7, (o) => [hw, o], -Q, [b, e]); run('the back wall', W - 7, (o) => [o, hd], Math.PI, [c, e]);
  if (big) {
    add(part('tower', 'the high tower', kx - kw / 2 - 3.9, hd - 7, Math.PI, 7.8, 7.8, storeys(3), { roof: 'slate', doors: [door(2, 0, 1.1)], windows: lights([0, 0], [1, 0], [3, 0]), after: [inner] }));
    add(chapel(-hw + 6.8, -1.2)); add(stable(hw - 5, -5, Q)); add(smithy(-10.4, -hd + 4.2, Math.PI)); add(cell('the left cell', 9, -hd + 3.2, Math.PI)); add(cell('the right cell', 13, -hd + 3.2, Math.PI));
  } else add(cell('the cell', hw - 3.4, -hd + 6.2, Q));
  add(part('road', 'the road to the gate', 0, -hd - (ditch ? 14 : 8), 0, 3, 7, 0.1, { wall: 'open', after: [g] }));
  return { kind, name: CALLED[kind], w: W + 7, d: D + 7, parts, yard: [big ? 2 : 1, big ? -9 : -4.6], ...(ditch ? { ditch: true } : {}) };
}
export function planFor(kind: Design, o: { wide?: number; deep?: number; ditch?: boolean; high?: number } = {}): GreatPlan {
  const one = (p: PlanPart): GreatPlan => ({ kind, name: CALLED[kind], w: p.w, d: p.d, parts: [p], yard: [0, -p.d / 2 - 3.5] });
  switch (kind) {
    case 'castle': return ring('castle', clamp(o.wide ?? 46, 42, 58), clamp(o.deep ?? 42, 38, 54), o.ditch ?? true);
    case 'hold': return ring('hold', clamp(o.wide ?? 27, 25, 36), clamp(o.deep ?? 26, 24, 34), o.ditch ?? false);
    case 'tower': return one(part('tower', 'the tower', 0, 0, Math.PI, 7, 7, storeys(clamp(o.high ?? 2, 1, 3)), { roof: 'slate', doors: [door(2, 0, 1.1)], windows: lights([0, 0], [1, 0], [3, 0]) }));
    case 'wall': return one(part('rampart', 'the wall', 0, 0, 0, clamp(o.wide ?? 14, 5, 22), 2.4, WALK));
    case 'hall': return one(hall(0, 0, clamp(o.wide ?? 16, 14.5, 20), clamp(o.deep ?? 11, 10, 14)));
    case 'chapel': return one(chapel(0, 0)); case 'stable': return one(stable(0, 0)); case 'smithy': return one(smithy(0, 0)); case 'cells': return one(cell('the cell', 0, 0)); case 'well': return one(well(0, 0));
    case 'mill': return one(part('mill', 'the mill', 0, 0, 0, 5.4, 5.4, 6.4, { roof: 'thatch', doors: [door(0, 0, 1.2)], windows: lights([1, 0], [3, 0]) }));
    case 'bridge': return one(part('bridge', 'the bridge', 0, 0, 0, clamp(o.wide ?? 2.6, 1.8, 4), clamp(o.deep ?? 10, 4, 26), 0.4, { wall: 'timber' }));
    case 'road': return one(part('road', 'the road', 0, 0, 0, 2.6, clamp(o.deep ?? 40, 8, 200), 0.1, { wall: 'open' }));
  }
}
/** What somebody wants different in a plan, read from their own words. Undefined when nothing in them can be drawn. */
export function altered(p: GreatPlan, words: string): GreatPlan | undefined {
  const t = words.toLowerCase(), size = Math.max(...p.parts.map((x) => x.h)), wide = p.w - 7, deep = p.d - 7; let q: GreatPlan | undefined;
  if (p.kind === 'castle' || p.kind === 'hold') { const k = /larger|bigger|wider|больше|шире/.test(t) ? 1.14 : /smaller|narrower|меньше|уже/.test(t) ? 0.88 : 1, ditch = /(?:no|without)[^.]*(?:ditch|bridge)|без[^.]*(?:рва|моста)/.test(t) ? false : /ditch|drawbridge|(?:^|\s)ров|подъ[её]мн/.test(t) ? true : !!p.ditch; if (k !== 1 || ditch !== !!p.ditch) q = planFor(p.kind, { wide: wide * k, deep: deep * k, ditch }); }
  else if (/higher|taller|выше/.test(t) || /lower|ниже/.test(t)) q = p.kind === 'tower' ? planFor('tower', { high: Math.round((size - WALK) / STOREY) + (/lower|ниже/.test(t) ? -1 : 1) }) : undefined;
  else if (/longer|wider|larger|длинн|шире|больше/.test(t)) q = planFor(p.kind, { wide: p.w * 1.2, deep: p.d * 1.2 }); else if (/shorter|smaller|короче|меньше/.test(t)) q = planFor(p.kind, { wide: p.w * 0.8, deep: p.d * 0.8 });
  const base = q ?? p, drop = base.parts.map((x, i) => ({ x, i })).filter(({ x }) => ['chapel', 'stable', 'smithy', 'cells', 'well', 'keep'].includes(x.kind) && new RegExp('(?:no|without|leave out|без)[^.]*' + ({ chapel: '(?:chapel|часовн)', stable: '(?:stable|конюшн)', smithy: '(?:smith|кузн)', cells: '(?:cell|темниц)', well: '(?:well|колод)', keep: '(?:hall|зал)' } as Record<string, string>)[x.kind]).test(t)).map(({ i }) => i);
  if (!drop.length) return q; const to = new Map<number, number>(); let n = 0; for (const i of base.parts.keys()) if (!drop.includes(i)) to.set(i, n++);
  return { ...base, parts: base.parts.filter((_, i) => !drop.includes(i)).map((x) => ({ ...x, ...(x.after ? { after: x.after.flatMap((i) => to.get(i) ?? []) } : {}) })) };
}
/** What stands on the sheet, for anybody who can read. */
export function written(p: GreatPlan): string {
  const n = total(p), kinds = new Map<string, number>(); for (const x of p.parts) kinds.set(x.kind, (kinds.get(x.kind) ?? 0) + 1);
  const count = (k: Kind, one: string, more: string): string[] => { const c = kinds.get(k) ?? 0; return c ? [c > 1 ? c + ' ' + more : one] : []; };
  const has = [...count('gatehouse', 'a gatehouse with a room above the way through', 'gatehouses'), ...count('tower', 'a tower with a stair inside', 'towers with stairs inside'), ...count('rampart', 'a wall with a walk on top', 'lengths of wall with a walk on top'), ...count('keep', 'a great hall', 'halls'), ...count('chapel', 'a chapel', 'chapels'), ...count('stable', 'a stable', 'stables'), ...count('smithy', 'a smithy', 'smithies'), ...count('cells', 'a cell with a lock', 'cells with locks'), ...count('well', 'a well', 'wells'), ...count('mill', 'a mill', 'mills'), ...count('bridge', 'a bridge', 'bridges'), ...count('road', 'a road', 'roads')];
  return 'Plan of ' + p.name + '. It is ' + Math.round(p.w) + ' paces wide and ' + Math.round(p.d) + ' deep. It has ' + (has.length > 1 ? has.slice(0, -1).join(', ') + ' and ' + has.at(-1) : has[0] ?? 'nothing yet') + '. It takes about ' + Math.round(n.stone / 100) / 10 + ' tons of dressed stone, ' + Math.round(n.timber / 100) / 10 + ' tons of timber and ' + Math.round(n.hours / 10) * 10 + ' hours of building. The hall comes first, then the gate and the towers, then the walls between them.';
}

/** What neighbouring parts of the engine fill in: who holds a place, who is a lord, how deep somebody's skill goes, how timber is brought. */
export const LINK: {
  holderOf?: (w: World, place: Id) => Person | undefined; entrust?: (w: World, place: Id, to: Id | undefined, how: 'built' | 'granted' | 'inherited' | 'taken' | 'given up') => void; isLord?: (w: World, p: Person) => boolean;
  depth?: (p: Person, skill: string) => number; timber?: (w: World, p: Person, r: Routine, s: { id: Id; pos: Vec3; yard: number }) => Habit[] | null; cover?: (w: World, p: Person, r: Routine, s: { id: Id; pos: Vec3; yard: number }) => Habit[] | null;
  /** The hall of a great work, once it stands and as long as its roof holds. */ hall?: (w: World, work: Id) => Structure | undefined;
  /** A free place for a bed in a great building, up in its chamber. Nothing for an ordinary house. */ room?: (w: World, st: Structure) => string | undefined;
} = {};
