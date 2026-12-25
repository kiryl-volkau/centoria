// Stands between the server and the page of a Russian reader: every view for the panels is put into Russian here, once,
// before anything is drawn.
import { connect, english, ready, remember, type Answer, type Wanted } from './free.ts';
import { circles } from './lines.ts';
import { forget } from './shown.ts';
import { spell } from './sound.ts';
import { chart, meet } from './things.ts';
import { inRussianView, strangers } from './views.ts';

interface Folk { people: [id: string, name: string, woman: boolean][]; places: string[]; groups: string[]; words: Record<string, string>; spelt?: Record<string, string> }
let load: (() => Promise<Folk>) | null = null, folk: Promise<void> | null = null, at = 0;
export function connectWords(names: () => Promise<Folk>, ask: (items: Wanted[]) => Promise<Answer>): void { load = names; connect(ask, () => document.body); }
/** Who lives there, what the islands are called and every name that was translated before. */
export function learnFolk(again = false): Promise<void> {
  if (!folk || again) {
    at = Date.now();
    folk = (load?.() ?? Promise.reject(new Error('not connected'))).then((r) => { spell(r.spelt ?? {}); meet(r.people); chart(r.places); circles(r.groups); remember(r.words); forget(); }, () => { folk = null; });
  }
  return folk;
}
/** What brings its own Russian along in a map called ru needs no other, and nobody is asked for it. */
const brought = (v: unknown, russian: boolean): unknown => { if (Array.isArray(v)) return v.map((x) => brought(x, russian)); if (!v || typeof v !== 'object') return v; const { ru, ...rest } = v as Record<string, unknown>; if (!ru || typeof ru !== 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, brought(x, russian)])); const map = ru as Record<string, string>, put = (x: unknown): unknown => (typeof x === 'string' ? map[x] ?? x : Array.isArray(x) ? x.map(put) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, put(y)])) : x); return russian ? put(rest) : rest; };
const across = (v: unknown, key = ''): unknown => (typeof v === 'string' ? key === 'surface' ? v : english(v) : Array.isArray(v) ? v.map((x) => across(x, key)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, across(x, k)])) : v);
/** The other way round: what people of a Russian village wrote and said, for whoever reads the page in English. */
export const localizeEnglish = <T>(view: T): Promise<T> => (/[а-яё]/i.test(JSON.stringify(view) ?? '') ? ready(() => across(brought(view, false)) as T) : Promise.resolve(view));
export async function localize<T>(all: T): Promise<T> {
  const view = brought(all, true) as T; await learnFolk();
  const out = await ready(() => inRussianView(view));
  // Somebody was born or came ashore since the names were read.
  if (!strangers() || Date.now() - at < 30_000) return out;
  await learnFolk(true);
  return ready(() => inRussianView(view));
}
