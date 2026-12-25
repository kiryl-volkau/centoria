// The switch of what nobody thought of beforehand, and the few places where the rest of the engine asks about bodies that are not as they were.
// Kept apart, because bodies, senses and nursing need these and must not import the part itself.
import type { Vec3 } from '../shared/units.ts';
import { part } from './parts.ts';
import type { Charm, Person } from './state.ts';
import type { World } from './world.ts';
import type { Need, Way } from '../shared/strange.ts';
import type { Habit } from './habit.ts';

/** Off in a world that does not name it. While it is off nothing of it is read, changed or shown, also when a world is opened. */
export const STRANGE = part('strange', 'CENTORIA_STRANGE');
/** Filled in by finds.ts, for programs that let an ability come to somebody or go from one to another. */
export const FINDS: { arrives?: (w: World, p: Person, way: Way) => boolean; handed?: (w: World, p: Person, q: Person, which: 'found' | 'given') => boolean } = {};
/** Filled in by natures.ts. */
export const BODY: {
  /** A quarter of an hour in a body that is not as it was. */ live?: (w: World, p: Person, hours: number) => void; feel?: (w: World, p: Person) => string[]; signs?: (p: Person) => string[];
  gives?: (w: World, p: Person) => Charm | undefined; /** Bring it into effect, from program-calls.ts. */ renew?: (w: World, p: Person) => void; rang?: (w: World, at: Vec3, loud: number) => void; shuns?: (w: World, p: Person, q: Person) => boolean;
  /** Filled in by nature-ways.ts: what gets them out of bed at night, and whether what a body would ask for is there at all where they live. */ asks?: (w: World, p: Person) => Habit[] | undefined; reach?: (w: World, p: Person, need: Need) => boolean;
} = {};
