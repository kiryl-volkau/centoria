// What the page asks the server to put into Russian, and how both of them find the same words again.
import type { Sex } from './things.ts';

/** say: a sentence somebody wrote or thought. name: a thing, a text, a group, an office. place: a house or an island. en: Russian words for an English page. */
export type Sort = 'say' | 'name' | 'place' | 'en';
export interface Wanted { text: string; sort: Sort; by?: Sex | undefined }
/** Only somebody who speaks of themselves sounds different as a woman and as a man. */
export const keyOf = (w: Wanted): string => w.sort === 'en' ? 'e|' + w.text : `${w.sort === 'say' ? '' : 'n'}${w.by && (w.sort !== 'say' || /\b(?:I|me|my|mine|myself)\b|\bI['’]/.test(w.text)) ? w.by : ''}|${w.text}`;
/** A long text in pieces that can be translated one by one. Put together again they are the text. */
export function passages(text: string): string[] {
  const out: string[] = [];
  for (const s of text.match(/[^.!?\n]+[.!?]*["”’»]?|\n+|[.!?]+/g) ?? []) {
    const last = out[out.length - 1];
    if (last !== undefined && !/\n/.test(last + s) && last.length + s.length < 420) out[out.length - 1] = last + s; else out.push(s);
  }
  return out;
}
/** The words of a piece without the space around them. */
export const bare = (piece: string): [before: string, words: string, after: string] => { const m = /^(\s*)([^]*?)(\s*)$/.exec(piece)!; return [m[1]!, m[2]!, m[3]!]; };
