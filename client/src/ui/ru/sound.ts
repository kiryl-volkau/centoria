// How a name of the islands sounds in Russian letters. Their own words are never translated, only written down.

const VOWEL = /[aeiouyаеёиоуыэюя]/;
const TWO: Record<string, string> = { sh: 'ш', ch: 'ч', zh: 'ж', kh: 'х', th: 'т', ph: 'ф', ck: 'к', ee: 'и', oo: 'у' };
const ONE: Record<string, string> = { a: 'а', b: 'б', c: 'к', d: 'д', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'дж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', z: 'з' };
const SOFT: Record<string, string> = { a: 'я', e: 'е', o: 'ё', u: 'ю' };

function part(w: string): string {
  const s = w.toLowerCase();
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], next = s[i + 1] ?? '', before = s[i - 1] ?? '', two = TWO[c + next];
    if (two) { out += two; i++; continue; }
    if (c === 'y') {
      if (SOFT[next]) { out += (before && !VOWEL.test(before) && before !== 'l' ? 'ь' : '') + SOFT[next]; i++; } else out += VOWEL.test(before) ? 'й' : 'и';
    } else if (c === 'e') out += !before || VOWEL.test(before) ? 'э' : 'е';
    else if (c === 'i') out += before && VOWEL.test(before) && !(next && VOWEL.test(next)) ? 'й' : 'и';
    else out += ONE[c] ?? c;
  }
  return /^[A-Z]/.test(w) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
/** Names that somebody gave in Russian, by their Latin letters: Lebed is Лебедь. */
const given = new Map<string, string>();
export function spell(all: Record<string, string>): void { for (const [k, v] of Object.entries(all)) if (given.get(k.toLowerCase()) !== v) { given.set(k.toLowerCase(), v); kept.clear(); } }
const kept = new Map<string, string>();
/** Every run of Latin letters by its sound. Anything else stays as it is. */
export const sound = (s: string): string => {
  if (!/[a-z]/i.test(s)) return s;
  let r = kept.get(s);
  if (r === undefined) { if (kept.size > 4000) kept.clear(); kept.set(s, r = (given.size ? s.replace(/[a-z]+(?:-[a-z]+)*/gi, (w) => (/^[A-Z]/.test(w) && given.get(w.toLowerCase())) || w) : s).replace(/[a-z]+/gi, part)); }
  return r;
};
