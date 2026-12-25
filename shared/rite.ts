// The giving: what the Keeper sees of the rite at sixteen and of what everybody received there.
import type { PersonRef } from './api.ts';
import type { Id, Vec3 } from './units.ts';

/** Where the rite of a place is held. A house has its altar under a roof, a ground has it under the open sky. */
export interface ChurchView { id: Id; site: Id; /** What people call it. */ name: string; kind: 'house' | 'ground'; /** Whose it is, by the key in races.ts. Missing for humans. */ people?: string; altar: Vec3; yaw: number; /** Where somebody stands before the village afterwards, and the way they face. */ door: Vec3; out: number }
export type RiteStage = 'called' | 'gather' | 'step' | 'light' | 'given' | 'door' | 'end';
export interface RitePlace {
  site: Id; label: string; church: ChurchView; name: string;
  /** Begins or began then. Nothing is set when nobody is called. */
  t?: number; stage?: RiteStage; now?: PersonRef; lead?: PersonRef;
  called: { person: PersonRef; own: boolean; given?: boolean }[];
  /** Who turns sixteen next, soonest first. */
  next: { person: PersonRef; t: number }[];
  /** Grown people who have not received anything. */
  without: number; held: number;
}
export interface BoonView {
  person: PersonRef; site: Id; alive: boolean; age: number; name: string; can: string; bound: string; tier: 0 | 1 | 2 | 3; hue: number;
  t: number; how: 'church' | 'alone' | 'other'; uses: number; usedT?: number; readyT: number; goneT?: number; /** An invented one, written by a mind. */ own?: boolean; /** The words above in Russian, for what is in no table. */ ru?: Record<string, string>;
  /** For the Keeper alone. */
  hides: string; /** What the bearer has found out about it. */ found: { text: string; n: number }[]; /** What came due, latest first. */ due: { t: number; text: string; seen: number }[];
}
export interface RiteView { on: boolean; places: RitePlace[]; boons: BoonView[] }
