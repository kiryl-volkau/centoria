// Several of the living may bear one name. What a village adds so that everybody knows who is meant.
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { cut } from '../minds/language/natural.ts';
import { sound } from '../client/src/ui/ru/sound.ts';

const COUNT = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The name with what others add to it. */
export const fullName = (p: Person): string => (p.byname ? p.name + ' ' + p.byname : p.name);
/** The name in what a parent says over a child: "Little one, I'll call you Rowan" gives Rowan. undefined: words, but no name among them. */
export function givenIn(said: string): string | undefined {
  const s = said.replace(/[‘’]/g, "'").trim(), word = "\\p{Lu}[\\p{L}'-]*", quoted = /["«“„]([^"»”“]{1,24})["»”“]/u.exec(s)?.[1]; if (quoted) return quoted.trim();
  const words = s.match(/[\p{L}\p{N}'-]+/gu) ?? []; if (words.length <= 2) return words.length ? words.join(' ') : undefined;
  const told = new RegExp(`(?:call(?:ed)? (?:you|her|him|them|this one)|named? (?:you|her|him|them)|name (?:is|will be|shall be)|be called|(?:назову|зову|нарекаю|нареку|назовём|назовем) (?:тебя|его|её|ее)|(?:тебя|его|её|ее) (?:зовут|будут звать)|звать (?:тебя|его|её|ее)|имя(?: тебе| ему| ей)?|будешь)[ ,:—-]+(${word})`, 'u').exec(s)?.[1]; if (told) return /[оеё]м$|[оеё]й$|ью$/.test(told) ? undefined : told;
  return [...s.matchAll(new RegExp(`(?<=[\\p{L},;:—-]\\s+)${word}`, 'gu'))].map((m) => m[0]).filter((x) => !/^I(?:'|$)/.test(x)).at(-1);
}
/** What somebody calls another in their own mind, whether or not they ever learned the name. */
export const nameTo = (p: Person, q: Person): string => { const n = p.knows[q.id]; return n && n !== q.name ? n : q.named ? fullName(q) : n ?? ''; };
/** What tells this one from the others, the plainest first: a trade, an age, where they come from, how they look. */
function marks(w: World, q: Person, all: Person[]): string[] {
  const others = all.filter((x) => x !== q), grown = (x: Person): boolean => w.age(x) >= 18, first = all[0] === q, last = all.at(-1) === q, out: string[] = [], tall = others.filter(grown).map((x) => x.look.height);
  const only = (is: (x: Person) => boolean): boolean => is(q) && !others.some(is), site = w.store.meta.sites.find((s) => s.id === q.island);
  if (grown(q) && q.trade && only((x) => x.trade === q.trade)) out.push('the ' + q.trade);
  if (last && !grown(q)) out.push('the younger');
  if (site?.settled && only((x) => x.island === q.island)) out.push('of ' + site.label);
  if (first) out.push('the elder'); if (last) out.push('the younger');
  if (grown(q) && tall.length) { if (q.look.height > Math.max(...tall) + 0.04) out.push('the tall'); if (q.look.height < Math.min(...tall) - 0.04) out.push('the small'); }
  if (grown(q) && !q.bears && only((x) => grown(x) && !x.bears && x.look.beard > 0.3)) out.push('the bearded');
  if (only((x) => x.look.hairDark > 0.7)) out.push('the dark-haired'); if (only((x) => x.look.hairDark < 0.28)) out.push('the fair-haired');
  if (q.trade) out.push('the ' + q.trade); if (site?.settled) out.push('of ' + site.label);
  out.push(...['second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'].map((x) => 'the ' + x)); return out;
}
/** A byname is given once, when somebody else alive bears the same name, and stays for life and after it, whatever becomes of the trade or the other. */
export function tellApart(w: World): void {
  // A child without a name yet is called after its mother, and she may have got her byname since.
  for (const q of w.humans()) { if (q.named) continue; const up = q.parents.map((x) => w.person(x)).find((x) => !!x && q.name === 'child of ' + x.name); if (up?.byname) { q.name = 'child of ' + fullName(up); w.touch(q); } }
  const same = new Map<string, Person[]>(); for (const q of w.humans()) if (q.named) { const k = q.name.toLowerCase(), l = same.get(k); if (l) l.push(q); else same.set(k, [q]); }
  for (const l of same.values()) {
    const bare = l.filter((q) => !q.byname); if (l.length < 2 || !bare.length) continue; l.sort((a, b) => a.bornT - b.bornT || (a.id < b.id ? -1 : 1));
    // Those who are easy to tell from the rest get theirs first.
    const taken = new Set([...w.store.t.person.values()].filter((q) => q.byname && q.name.toLowerCase() === l[0]!.name.toLowerCase()).map((q) => q.byname!)), rank = new Map(bare.map((q) => [q.id, marks(w, q, l)]));
    for (const q of [...bare].sort((a, b) => Number(!!b.trade && rank.get(b.id)![0] === 'the ' + b.trade) - Number(!!a.trade && rank.get(a.id)![0] === 'the ' + a.trade) || rank.get(a.id)!.length - rank.get(b.id)!.length || a.bornT - b.bornT)) {
      const by = rank.get(q.id)!.find((x) => !taken.has(x)); if (!by) continue; taken.add(by); q.byname = by; w.touch(q);
    }
    for (const q of bare) if (q.byname) w.remember(q, `Others here bear my name too. People call me ${fullName(q)}, so that everybody knows who is meant.`, { salience: 0.5, cues: ['name'] });
    w.store.emit({ kind: 'person.called', filter: 'people', text: `${COUNT[l.length] ?? 'Many'} people bear one name. The others tell them apart: ${l.map(fullName).join(', ')}`, people: l.map((q) => q.id), ...(l[0]!.island ? { site: l[0]!.island } : {}) });
  }
}
/** Whether words speak of this very person. "Jugark the cook" is not Jugark the guard, the bare name may be either. */
export function speaksOf(w: World, q: Person, words: string): boolean {
  if (!q.named) return false; const others = q.byname ? w.humans().filter((x) => x.id !== q.id && x.name === q.name && x.byname).map((x) => x.byname!) : [];
  // In Russian a name has cases, and whoever says it may leave out half of a double one.
  if (/\p{Script=Cyrillic}/u.test(words) && new RegExp(`(?<![\\p{L}-])(?:${[...new Set([sound(q.name), ...(q.name.includes('-') ? [] : [sound(q.name)])])].map((x) => esc(cut(x))).join('|')})\\p{Ll}{0,2}(?![\\p{L}-])`, 'iu').test(words.replaceAll('ё', 'е'))) return true;
  for (const m of words.matchAll(new RegExp(`(?<![\\p{L}'-])${esc(q.name)}(?![\\p{L}-])`, 'giu'))) { const after = words.slice(m.index + m[0].length).toLowerCase(); if (!others.some((x) => after.startsWith(' ' + x.toLowerCase()))) return true; } return false;
}
/** The names in a line of the record, with the byname of whoever shares theirs. Words after a colon or in quotes are somebody's own and stay as they came. */
export function apart(text: string, people: readonly Person[]): string {
  if (!people.some((q) => q.byname)) return text; const end = text.search(/: |"/), cut = end < 0 ? text.length : end; let head = text.slice(0, cut); const done = new Set<string>();
  for (const { name } of people) {
    if (done.has(name)) continue; done.add(name); const l = people.filter((q) => q.name === name); if (!l.some((q) => q.byname)) continue; let i = 0;
    head = head.replace(new RegExp(`(?<![\\p{L}-])${esc(name)}(?![\\p{L}-])`, 'gu'), (m, at: number, all: string) => { const after = all.slice(at + m.length); return l.some((q) => q.byname && after.startsWith(' ' + q.byname)) ? m : fullName(l[Math.min(i++, l.length - 1)]!); });
  }
  return head + text.slice(cut);
}
