// What deeps.ts does for files that are read long before it. Empty where there is nothing under the ground.
import type { DeepPlan } from '../shared/deeps.ts';
import type { Id } from '../shared/units.ts';
import type { Dug } from '../shared/delve.ts';
import type { Habit } from './habit.ts';
import type { Person, Structure } from './state.ts';
import type { World } from './world.ts';

export const UNDER: { below?: (w: World, p: Person) => boolean; /** The next steps of somebody who is below, or who has something from there before them. */ steps?: (w: World, p: Person) => Habit[] | undefined; /** Whether somebody lies below and this one would go and look for them now. */ missed?: (w: World, p: Person) => boolean; /** A way down there opened or shut, for the page. */ changed?: (w: World, x: number, z: number) => void; /** Levels that lie open, for the page. */ levels?: (w: World) => { slot: number; plan: DeepPlan; n: number; open: number[]; dug?: Dug }[]; /** Why somebody cannot move at all, for instance under fallen earth. */ held?: (w: World, p: Person) => string | undefined; /** Patches of the ground that belong to what people dug, see delve.ts. */ taken?: (slot: number) => boolean; /** What a dug place feels like, and what it is called. */ felt?: (w: World, p: Person) => string[]; place?: (w: World, p: Person) => string | undefined; /** A house has become part of another one, or is no more. Called while it still stands. */ moved?: (w: World, from: Id, to: Id | undefined) => void; /** Where a stair down fits into a house: x, z and the way its mouth looks. */ cellar?: (w: World, st: Structure) => [number, number, number] | undefined } = {};
