// How a creature with a body of its own is put into words, and what it is like to meet.
import type { CreatureForm } from '../shared/scene.ts';
import type { Id } from '../shared/units.ts';
import { beastOf } from '../shared/beasts.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';

/** The creatures of shared/beasts.ts live by monsters.ts, which fills this in. */
export const WILD: { tick?: (w: World, p: Person) => number | undefined; weight?: (q: Person, blunt: boolean) => number } = {};

export const BODIES = ['gaunt', 'hulking', 'four-legged'] as const, COLOURS = ['pale', 'grey', 'black', 'brown', 'green', 'red', 'blue', 'white', 'golden'] as const, EYES = ['dark', 'red', 'yellow', 'green', 'blue', 'white'] as const, PARTS = ['horns', 'wings', 'tail', 'claws', 'spines', 'fur', 'fangs'] as const;
export const WAYS = ['hunts', 'guards', 'wanders', 'follows', 'flees'] as const;
/** What it does by itself. strength, tough and speed are factors of what a grown person has. */
export interface Nature { way: (typeof WAYS)[number]; strength: number; tough: number; speed: number; /** Stirs only in the dark. */ night?: boolean; /** Whom it keeps to and never harms. */ master?: Id }
/** What somebody was before they became this. */
export interface Was { t: number; /** Who saw it happen and so knows who it was. */ saw: Id[]; caregivers: Id[] }

const size = (m: number): string => (m < 0.8 ? 'a small ' : m > 4 ? 'a huge ' : 'a ');
/** For use in the middle of a sentence. */
export const called = (f: CreatureForm): string => beastOf(f)?.name ?? size(f.tall) + f.body + ' ' + f.colour + ' creature';
const tall = (m: number): string => (m > 4 ? ', as tall as a house' : m > 2.05 ? ', taller than any man' : '');
const joined = (l: string[]): string => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
/** All that can be seen of it at a look. */
export const described = (f: CreatureForm): string => beastOf(f)?.name ?? called(f) + ' with ' + joined([...PARTS.filter((x) => f.parts.includes(x)).map((x) => (x === 'tail' ? 'a tail' : x)), (f.glow ? 'glowing ' : '') + f.eyes + ' eyes']) + tall(f.tall);
