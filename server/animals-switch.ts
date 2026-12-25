// The switch of animals that are somebody, and the few places where the rest of the engine asks about it. In a file of its own, because animals.ts needs it and must not import the part itself.
import type { Deed } from '../shared/somebody.ts';
import type { Anim } from '../shared/scene.ts';
import type { Id, Vec3 } from '../shared/units.ts';
import { part } from './parts.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';

/** Every animal and creature has a nature, a memory and wants of its own. It founds nothing, so a world with a history can be given it by "later": ["animals"]. While it is off nothing is read, kept or changed. */
export const ANIMALS = part('animals', 'CENTORIA_ANIMALS');
/** What an animal has before it at a crossroads. */
export interface Crossroads { near?: Person | undefined; far: number; feeder?: Person | undefined; /** Nobody could follow single steps. */ calm: boolean; day: number; pause: number; pace: number; grown: boolean; years: number; go(x: number, z: number, speed: number, anim?: Anim, most?: number): number }
/** Filled in by somebody.ts and animal-ways.ts. */
export const KNOWN: {
  /** What it does next, and how long that takes. */ chooses?: (w: World, p: Person, c: Crossroads) => number | undefined;
  /** Something somebody did to it. */ felt?: (w: World, p: Person, q: Person, by: number, why?: string) => void; scared?: (w: World, p: Person, from: Vec3) => void;
  /** It is dead. True when whoever was fond of it has been told. */ fell?: (w: World, p: Person, by?: Person) => boolean; born?: (w: World, young: Person, mother: Person) => void;
  /** It is about to get another home. */ moves?: (w: World, p: Person) => void; /** Half a day went by. */ half?: (w: World, p: Person) => void; /** Where it lies down for the night. */ bed?: (w: World, p: Person) => [number, number] | undefined;
  /** It digs in its feet while somebody leads it. */ balks?: (w: World, p: Person, by: Person) => boolean;
  /** What one of the few that think goes by after a thought. */ mood?: (w: World, p: Person) => number | undefined;
  /** What anybody who lives with it knows of it. */ signs?: (w: World, p: Person, q: Person) => string[];
} = {};
/** For trials only: told of everything an animal is seen doing. */
export const WATCH: { deed?: (w: World, p: Person, k: Deed, who?: Id) => void } = {};
