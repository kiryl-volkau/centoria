// Words that people wrote, said or thought, and names that somebody made up. No list can hold them, so the server's
// local model puts them into Russian once and keeps them for good. Words of an island, which nobody can translate, come
// back by their sound: only the server has the words to tell them from English. Until a sentence is there, a quiet note stands in
// its place. English is never shown first and exchanged later.
import type { Sex } from './things.ts';
import { ownRussian } from './hands.ts';
import { bare, keyOf, passages, type Sort, type Wanted } from './wanted.ts';
export { keyOf, type Sort, type Wanted };

export interface Answer { words: (string | null)[]; /** No model can translate just now. */ off?: boolean }

const words = new Map<string, string>(), wanted = new Map<string, Wanted>();
/** What there is no translator for, and until when nobody asks again. */
const none = new Map<string, number>();
let lacks = 0, fetcher: ((items: Wanted[]) => Promise<Answer>) | null = null;

const MOST = 2000;
export function ask(text: string, sort: Sort = 'say', by?: Sex): string | undefined {
  const s = text.trim();
  if (!s || (sort === 'en' ? !/[а-яё]/i.test(s) : !/[a-z]/i.test(s) || /[а-яё]/i.test(s))) return s;
  const w: Wanted = { text: s.slice(0, 3900), sort, ...(by ? { by } : {}) }, key = keyOf(w), have = words.get(key);
  if (have !== undefined) return have;
  const own = sort === 'en' ? undefined : ownRussian(s); if (own !== undefined) return own;
  lacks++;
  // Nobody can translate it just now, so the original stands there.
  if ((none.get(key) ?? 0) > Date.now()) return s;
  wanted.delete(key);
  wanted.set(key, w);
  while (wanted.size > MOST) wanted.delete(wanted.keys().next().value!);
  soon();
  return undefined;
}
/** What nobody has translated yet. */
export const pending = (): Wanted[] => [...wanted.values()];
/** The same, and it is not asked for again until somebody needs it again. For whoever has the words at hand and no page to draw. */
export function take(): Wanted[] { const l = [...wanted.values()]; wanted.clear(); return l; }
/** How often something was asked for that is not there yet. A sentence put together meanwhile is not whole when this grows. */
export const missed = (): number => lacks;
/** The first of several ways to say it that works. A way that only waits for a word ends the search. */
export function either<T>(...ways: (() => T | undefined)[]): T | undefined {
  for (const way of ways) { const before = lacks, got = way(); if (got !== undefined) return got; if (lacks !== before) return undefined; }
  return undefined;
}
/** Names that were translated before, so that nothing has to wait for them. */
export function remember(known: Record<string, string>): void { for (const [k, v] of Object.entries(known)) words.set(k, v); }

// Places kept for sentences that are on their way

/** Characters without width carry the number of a note, so that nobody sees it. */
const EDGE = String.fromCodePoint(0x2060), DIGIT = [0x200b, 0x200c, 0x200d].map((c) => String.fromCodePoint(c));
const NOTE = 'переводится…', NOTE_EN = 'being translated…';
const HELD = new RegExp(`(?:(п)ереводится…|being translated…)${EDGE}([${DIGIT.join('')}]+)${EDGE}`, 'gi');
const held = new Map<number, () => string | undefined>();
let next = 1;
const code = (n: number): string => n.toString(3).replace(/./g, (d) => DIGIT[Number(d)]);
const uncode = (s: string): number => parseInt([...s].map((c) => DIGIT.indexOf(c)).join(''), 3);
const numbers = new Map<string, number>();
/** A note that gives way to the sentence as soon as it can be said. The same sentence always gets the same note, so that a page which asks again sees no change. */
export function hold(of: string, say: () => string | undefined, note = NOTE): string {
  let id = numbers.get(of);
  if (id === undefined) { id = next++; numbers.set(of, id); if (numbers.size > 6000) { const [old, n] = numbers.entries().next().value!; numbers.delete(old); held.delete(n); } }
  held.set(id, say);
  return note + EDGE + code(id) + EDGE;
}
/** What people of the Russian village wrote or said, on an English page. The English around it stays as it is. */
export const english = (text: string): string => (/[а-яё]/i.test(text) ? text.replace(/[а-яё](?:[^a-z]*[а-яё])?[.!?…]*/gi, (run) => passages(run).map((p) => { const [a, s, z] = bare(p); return !/[а-яё]/i.test(s) ? p : a + (ask(s, 'en') ?? hold('e|' + s, () => ask(s, 'en'), NOTE_EN)) + z; }).join('')) : text);
export const waiting = (s: string): boolean => s.includes(EDGE);
const fillIn = (s: string): string => s.replace(HELD, (all, p: string | undefined, c: string) => { const r = held.get(uncode(c))?.(); return r === undefined ? all : p === 'П' ? r.charAt(0).toUpperCase() + r.slice(1) : r; });
let root: (() => ParentNode | null) | null = null;
const listeners = new Set<() => void>();
export function onWords(f: () => void): void { listeners.add(f); }
/** Puts what has come into every note that is on the page. */
function settle(): void {
  const top = root?.();
  if (top) {
    const texts = document.createTreeWalker(top as Node, NodeFilter.SHOW_TEXT), now: Text[] = [];
    for (let n = texts.nextNode(); n; n = texts.nextNode()) if (waiting((n as Text).data)) now.push(n as Text);
    for (const n of now) { const s = fillIn(n.data); if (s !== n.data) n.data = s; }
    for (const a of ['aria-label', 'title', 'alt']) for (const e of top.querySelectorAll(`[${a}*="${EDGE}"]`)) e.setAttribute(a, fillIn(e.getAttribute(a) ?? ''));
  }
  for (const f of listeners) f();
}

let timer: ReturnType<typeof setTimeout> | undefined, running: Promise<void> | null = null, tries = 0;
const AT_ONCE = 120;
/** Asks the server. What it knows comes at once, the rest is worked on while the page goes on asking. */
async function fetchWords(): Promise<void> {
  if (!fetcher || !wanted.size) return;
  const items: Wanted[] = [];
  let size = 0;
  for (const w of [...wanted.values()].reverse()) { if (items.length >= AT_ONCE || (size += w.text.length + 60) > 50_000) break; items.push(w); }
  let got: Answer;
  try { got = await fetcher(items); } catch { tries++; return; }
  let some = false;
  items.forEach((w, i) => { const s = got.words[i]; if (s) { const k = keyOf(w); words.set(k, s); wanted.delete(k); some = true; } });
  if (words.size > 30_000) for (const k of [...words.keys()].slice(0, 10_000)) words.delete(k);
  // Without a translator the original is still better than nothing. Some words the server knows by itself, so each is asked for once.
  if (got.off) { if (none.size > 6000) none.clear(); items.forEach((w, i) => { if (!got.words[i]) { none.set(keyOf(w), Date.now() + 60_000); wanted.delete(keyOf(w)); } }); }
  tries = some ? 0 : tries + 1;
  if (some || got.off) settle();
}
function soon(ms = 25): void {
  if (timer !== undefined || !fetcher) return;
  timer = setTimeout(() => {
    timer = undefined;
    running = fetchWords().finally(() => { running = null; if (wanted.size) soon(typeof document !== 'undefined' && document.hidden ? 15_000 : Math.min(8000, 900 + tries * 300)); });
  }, ms);
}
/** Draws once everything the server already knows is here. Only what nobody ever translated is left as a note. */
export async function ready<T>(draw: () => T): Promise<T> {
  const before = lacks, first = draw();
  if (lacks === before || !fetcher) return first;
  if (running) await running;
  clearTimeout(timer);
  timer = undefined;
  await fetchWords();
  if (wanted.size) soon(700);
  return draw();
}
export function connect(by: (items: Wanted[]) => Promise<Answer>, page: () => ParentNode | null): void { fetcher = by; root = page; if (wanted.size) soon(); }
