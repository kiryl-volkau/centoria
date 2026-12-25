// The one way from words of the world to the Russian on the page: known phrases first, then sentences with parts, then
// whatever the server has translated. Until that is there a quiet note stands in for it, never the English.
import { russian } from '../phrases.ts';
import { ask, either, hold, missed, type Sort } from './free.ts';
import { given } from './given.ts';
import { looks, met, person, stated, thing, type Sex } from './things.ts';

const LATIN = /[a-z]/i, CYRILLIC = /[а-яё]/i;
const memo = new Map<string, string>();
const keep = (k: string, v: string): string => { if (memo.size > 4000) memo.clear(); memo.set(k, v); return v; };
/** Somebody new may change how old sentences sound. */
export const forget = (): void => memo.clear();

/** Whether these are words of the world that still wait for their Russian. Numbers, codes and Russian itself do not. */
export const foreign = (s: string): boolean => LATIN.test(s) && (!CYRILLIC.test(s) || AROUND.test(s) || BEFORE.test(s) || FRAME.test(s) || LED.test(s));
/** One that ends in the Russian name of a group or a thing: "Ada joined Десятое слово". */
const BEFORE = /^[A-Z][a-z’'-]* [^а-яё]*\b[a-z]{2,} [«"]?[а-яё]/i;
/** An English sentence around the Russian words of somebody. */
const AROUND = /(?<![\p{L}./@-])[a-z]{2,}(?![\p{L}./@-])[^а-яё]*(?:: |["“‘(])[^a-z]*[а-яё]|[а-яё][^a-z]*["”’)][,.]? [a-z]{2,}(?![\p{L}./@-])/iu;
/** An English sentence that begins with a Russian name: "Анна comes down to the ground." */
const LED = /^[А-ЯЁ][а-яё-]+(?: [А-ЯЁ][а-яё-]+)* [a-z’']{2,} [a-z’' ,-]*[a-z]/;
/** English words before a quotation of any language, also one in the old tongue of which the reader knows some words. */
const FRAME = /^[A-Z][a-z’'-]* [a-z][a-z ,’'-]*: ["“]/;
/** make says it in Russian as soon as everything for that is known. */
export function told(of: string, make: () => string | undefined): string {
  const had = memo.get(of);
  if (had !== undefined) return had;
  const before = missed(), now = make();
  // An original that stands in for its Russian is not kept, somebody may translate it later.
  return now === undefined ? hold(of, make) : missed() === before ? keep(of, now) : now;
}
export function shown(s: string, sort?: Sort, by?: Sex): string {
  if (!foreign(s)) return s;
  const what = sort ?? (stated(s) ? 'name' : /[.!?…"”]$/.test(s) || s.split(' ').length > 7 ? 'say' : 'name');
  return told(`${what}${by ?? ''}|${s}`, () => {
    const small = s.charAt(0).toLowerCase() + s.slice(1), ru = either(() => russian(s), () => russian(small), () => given(s), () => (met(s) ? person(s).n : looks(s)?.n), () => (what === 'say' ? undefined : thing(s)?.n), () => ask(s, what, by));
    return ru === undefined || /^[A-Z]/.test(s) && what !== 'say' || !/^[A-Z]/.test(s) ? ru : ru.charAt(0).toUpperCase() + ru.slice(1);
  });
}
