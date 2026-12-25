// The one switch for everything about holding, owing, serving and ruling. It stands alone so that every file may read it, in whatever order they are loaded.
import { part } from './parts.ts';

/** Whether ground, houses and stores belong to anybody, people bind themselves to one another, and somebody may rule. Off, nothing of it is read, decided, shown or written, also not when a world is opened.
 *  A world is founded with it by "rank" among the parts in its config.json. */
export const RANK = part('rank', 'CENTORIA_RANK');
