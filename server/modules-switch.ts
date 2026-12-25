// The switch of abilities that are modules of their own, and the few places where the rest of the engine asks about whoever carries one.
// Kept apart, because bodies, senses and habit need these and must not import the part itself.
import type { Errand, Module } from '../shared/module.ts';
import type { Id, Vec3 } from '../shared/units.ts';
import type { Habit } from './habit.ts';
import { part } from './parts.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';

/** Off in a world that does not name it. While it is off nothing of it is read, changed or shown, also when a world is opened. */
export const MODULES = part('modules', 'CENTORIA_MODULES');
/** One module on one person. Somebody can carry several, and what they are is all of them together. */
export interface Kin {
  /** Whom habit turned on out of enmity, how often in a row and when last. */ on?: Record<Id, { n: number; t: number }>;
  /** The invention it belongs to, from grant.ts. */ id: Id; /** One of its kinds, missing for what the module itself is. */ kind?: string; t: number;
  /** Until then it only grows in them. */ wholeT?: number; way: 'given' | 'act' | 'raised' | 'chose' | 'holds'; /** Whoever made them this. */ from?: Id; /** How many hands it has gone through. */ gen: number;
  /** When each need was last stilled. */ fed: Record<string, number>; /** When each act was last done, and how often. */ used: Record<string, number>; n: Record<string, number>;
  /** Who has seen their body change, and so knows the other one too. */ saw?: Id[]; /** Hungers that sleep now, because their hour is not there. */ rests?: Record<string, true>; /** Since when such a hunger has been awake, and which were never stilled in one whole stretch. */ began?: Record<string, number>; missed?: Record<string, true>; /** Where their other body left tracks. */ trod?: { t: number; x: number; z: number; first?: true }[];
  form?: { id: string; untilT: number }; errand?: { to: Errand; who?: Id; at?: Vec3; t: number }; /** They lie as if dead and get up then. */ riseT?: number; /** How far each need had gone when they were last told. */ told?: Record<string, number>; /** No will of their own. */ hollow?: true;
}
/** Filled in by modules.ts and module-acts.ts. */
export const MODS: {
  live?: (w: World, p: Person, hours: number) => void; /** True when they do not die of it after all. */ dying?: (w: World, p: Person, cause: string) => boolean; /** What is left of a wound. */ struck?: (w: World, p: Person, severity: number, cause: string) => number;
  signs?: (w: World, p: Person) => string[]; feel?: (w: World, p: Person) => string[]; lines?: (w: World, p: Person) => string[]; steps?: (w: World, p: Person) => Habit[] | undefined; /** Whether it is time for their bed. undefined: as for anybody. */ abed?: (w: World, p: Person) => boolean | undefined; /** Why a thing does not let itself be lifted by them. */ fast?: (w: World, p: Person, t: Thing) => string | undefined; /** What comes before listening, talking and staring: out of what wounds them. */ flees?: (w: World, p: Person) => Habit[] | undefined; /** What somebody does who has heard what keeps such a one away. */ wards?: (w: World, p: Person) => Habit[] | undefined; /** An ability that is a module comes to somebody and goes from them again. */ hold?: (w: World, p: Person, name: string, mod: Module) => Id | undefined; drop?: (w: World, p: Person, id: Id) => void; /** Occupations that are not for them any more. */ shuns?: (w: World, p: Person) => ReadonlySet<string>;
} = {};
export const hollow = (p: Person): boolean => !!p.mods?.some((k) => k.hollow);
