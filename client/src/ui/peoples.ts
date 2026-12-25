// What the page calls the peoples of a world. A further people is one more line.
import { otherIn, raceIn, type Blood } from '../../../shared/races.ts';
import { tell } from './words.ts';

/** One of them, and "of the" with all of them. */
const PEOPLE: Record<string, { one: [string, string]; of: [string, string] }> = {
  human: { one: ['Human', 'Человек'], of: ['the humans', 'людей'] },
  elf: { one: ['Elf', 'Эльф'], of: ['the elves', 'эльфов'] },
  dwarf: { one: ['Dwarf', 'Гном'], of: ['the dwarves', 'гномов'] },
  orc: { one: ['Orc', 'Орк'], of: ['the orcs', 'орков'] },
};
export const peopleName = (k: string): string => tell(PEOPLE[k]?.one ?? [k, k]);
/** "one of the elves", or of two peoples. Nothing for a human of a world with only humans. */
export function peopleText(b: Blood | undefined): string { if (!b) return ''; const o = otherIn(b), of = [raceIn(b), ...(o ? [o] : [])].map((k) => tell(PEOPLE[k]?.of ?? [k, k])); return tell(['one of ', 'из ']) + of.join(tell([' and ', ' и '])); }
