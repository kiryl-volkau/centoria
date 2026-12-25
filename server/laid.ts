// What an ability has laid on somebody's senses, mind and luck. It is kept with the person, and everything here is a plain question about it,
// so that the world, bodies and speech can ask without importing the part that lays it.
import type { Id } from '../shared/units.ts';
import type { Person, Program } from './state.ts';
import type { World } from './world.ts';
import type { Guise } from './air.ts';
import type { ProgramFact } from '../shared/visitor.ts';

export const SENSES = ['blind', 'deaf', 'mute', 'tasteless', 'painless', 'sleepless'] as const;
export type Sense = (typeof SENSES)[number];
interface Held { /** The program that laid it. */ by: Id; untilT?: number }
export interface Laid {
  /** What they feel, in the words of somebody who feels it. toward: a person it draws them to or drives them from. */ feels?: (Held & { text: string; toward?: Id })[];
  senses?: Partial<Record<Sense, Held>>; /** Above 0 harm misses them more often, below it finds them. */ luck?: Held & { v: number };
  /** Their will, memory or heart was moved. While it lasts nobody can take their yes for a home or a child. */ swayedT?: number;
}
const lasts = (w: World, x: Held | undefined): boolean => !!x && (x.untilT === undefined || x.untilT > w.now);
export const lacks = (w: World, p: Person, s: Sense): boolean => lasts(w, p.spell?.senses?.[s]);
export const swayed = (w: World, p: Person): boolean => !!p.spell && ((p.spell.swayedT ?? 0) > w.now || !!p.spell.feels?.some((f) => f.toward && lasts(w, f)));
const SAYS: Record<Sense, string> = { blind: 'You see nothing. It is dark before your eyes, by day as by night.', deaf: 'You hear nothing at all, not even your own steps.', mute: 'No sound comes when you open your mouth.', tasteless: 'Nothing you eat or drink has any taste.', painless: 'You feel no pain, whatever happens to your body.', sleepless: 'You do not get sleepy, however late it is.' };
export const COMES: Record<Sense, [string, string]> = { blind: ['It grows dark before your eyes, and it does not grow light again.', 'You can see again.'], deaf: ['All sounds are gone at once.', 'You can hear again.'], mute: ['Your voice is gone.', 'Your voice is back.'], tasteless: ['Nothing has any taste any more.', 'Food tastes again.'], painless: ['Your body no longer hurts anywhere, and a pinch does not hurt either.', 'You feel pain again as you used to.'], sleepless: ['You are no longer sleepy.', 'You grow sleepy again as you used to.'] };
/** What they feel of it now, beside hunger and cold. */
export const laidOn = (w: World, p: Person): string[] => (p.spell ? [...SENSES.filter((s) => lacks(w, p, s)).map((s) => SAYS[s]), ...(p.spell.feels ?? []).filter((f) => lasts(w, f)).map((f) => f.text)] : []);
/** Once in a while what is over is cleared away, with a word about it where they would notice. */
export function settleLaid(w: World, p: Person, /** What this program laid goes at once. */ by?: Id): void {
  const l = p.spell; if (!l) return; const over = (x: Held | undefined): boolean => !!x && (x.by === by || !lasts(w, x));
  for (const s of SENSES) if (over(l.senses?.[s])) { l.senses![s] = undefined; w.tell(p, COMES[s][1]); w.interrupt(p, 'always'); }
  if (l.feels?.some(over)) l.feels = l.feels.filter((f) => !over(f)); if (over(l.luck)) l.luck = undefined;
  if (!l.feels?.length && !SENSES.some((s) => l.senses?.[s]) && !l.luck && !((l.swayedT ?? 0) > w.now)) p.spell = undefined; w.touch(p);
}
/** Filled in by air.ts: flying, and wearing the body of an animal. */
export const SHAPES: { /** The manners of a step that only this person has. */ ways?: (w: World, p: Person, verb: string) => string[]; voiceless?: (w: World, p: Person) => boolean; named?: (g: Guise) => string; now?: (w: World, p: Person) => string[]; wear?: (w: World, p: Person, o: Pick<Guise, 'kind' | 'form' | 'as' | 'name' | 'cries' | 'tall' | 'keeps'> & { saw?: readonly Id[]; sheds?: boolean }, by: Id) => string | undefined; unwear?: (w: World, p: Person, quiet?: boolean) => boolean; grounded?: (w: World, p: Person, gently?: boolean) => void } = {};
/** Filled in by grant.ts, for programs that pass on what they were given with. */
export const GRANTS: {
  /** Lays the same on somebody else. Returns why not. */ spread?: (w: World, prog: Program, q: Person) => string | undefined; leave?: (w: World, prog: Program, q: Person) => boolean; bearers?: (w: World, prog: Program) => Id[];
  /** What came of one run. */ did?: (w: World, prog: Program, r: { facts: readonly ProgramFact[]; why: readonly string[]; log: readonly string[] }) => void;
} = {};
