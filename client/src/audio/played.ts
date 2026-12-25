import type { Id } from '../../../shared/units.ts';
import { get } from '../net/api.ts';
import type { Tongue } from '../settings.ts';

/** One sentence of somebody in the world that this page let sound, on the clock of performance.now(). */
interface Line { id: Id; as: 'own' | Tongue; from: number; to: number }

/** What this page itself sounds like, for the ears that must not mistake it for the visitor. */
export const played: { ctx: AudioContext | null; /** Everything that goes to the loudspeakers. */ out: AudioNode | null; lines: Line[] } = { ctx: null, out: null, lines: [] };

/** An iPhone keeps a page silent while its ring switch is off, unless the page says that it is there to be heard. */
export function session(type: 'playback' | 'play-and-record'): void { const a = (navigator as { audioSession?: { type: string } }).audioSession; if (a) try { a.type = type; } catch { /* Then it follows the switch. */ } }

export function sounding(id: Id, as: Line['as']): () => void {
  const line: Line = { id, as, from: performance.now(), to: Infinity };
  played.lines.push(line);
  if (played.lines.length > 30) played.lines.shift();
  return () => { line.to = Math.min(line.to, performance.now()); };
}

/** The voice of a resident is on its way through the room, or was until a moment ago. */
export const voicing = (): boolean => { const now = performance.now(); return played.lines.some((l) => l.to + 900 > now); };

/** A room and a recogniser are late by this much. */
const AFTER = 500;
const words = (s: string): string[] => s.normalize('NFKC').toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];

/** Recognition gets endings wrong, so a word may differ by a letter in three. */
function alike(a: string, b: string): boolean {
  if (a === b) return true;
  const most = Math.floor(Math.max(a.length, b.length) / 3);
  if (!most || Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let k = 1; k <= b.length; k++) next.push(Math.min(row[k] + 1, next[k - 1] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1))); row = next; }
  return row[b.length] <= most;
}
/** Which of the heard words follow one another as in the line. */
function shared(heard: string[], line: string[]): boolean[] {
  const n = heard.length, m = line.length, top = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) top[i][k] = alike(heard[i], line[k]) ? top[i + 1][k + 1] + 1 : Math.max(top[i + 1][k], top[i][k + 1]);
  const own = new Array<boolean>(n).fill(false);
  for (let i = 0, k = 0; i < n && k < m;) if (alike(heard[i], line[k]) && top[i][k] === top[i + 1][k + 1] + 1) { own[i] = true; i++; k++; } else if (top[i + 1][k] >= top[i][k + 1]) i++; else k++;
  return own;
}
/** The words that are the visitor's own. Whatever repeats a sentence that sounded meanwhile came out of the loudspeakers. */
export function without(said: string, lines: string[]): string {
  const spans = [...said.matchAll(/[\p{L}\p{N}]+/gu)], heard = spans.map((m) => words(m[0]).join(''));
  let from = 0, to = heard.length;
  for (const l of lines) {
    const line = words(l), hit = shared(heard.slice(from, to), line), n = hit.length, k = hit.filter(Boolean).length;
    // A word or two may well be the visitor's answer. Three in a row are a repetition.
    if (n && k >= n * 0.75 && (k >= 3 || k === n && k === line.length && line.join('').length > 5)) return '';
    const run = (at: (i: number) => boolean): number => { let good = 0, len = 0; for (let i = 0; i < n; i++) { if (at(i)) { good++; len = i + 1; } else if (i + 1 - good > 1 + good * 0.25) break; } return good >= 3 ? len : 0; };
    from += run((i) => hit[i]);
    if (from < to) to -= Math.min(to - from, run((i) => hit[n - 1 - i]));
  }
  if (from >= to) return '';
  if (from === 0 && to === heard.length) return said;
  return said.slice(spans[from].index, to < spans.length ? spans[to].index : said.length).trim();
}
/** The same for a sentence that was heard between two moments. */
export async function ownWords(said: string, from: number, to: number, signal: AbortSignal): Promise<string> {
  const near = played.lines.filter((l) => l.as !== 'own' && l.from < to && l.to + AFTER > from);
  if (!near.length || !said) return said;
  // The server has just made these words into sound, so they are at hand.
  const lines = await Promise.all(near.map((l) => get<{ text: string }>(`/api/caption/${encodeURIComponent(l.id)}?to=${l.as}`, signal).then((r) => r.text, () => '')));
  // The very first word of somebody who began just then, before the ears had made out whose it was.
  const few = words(said);
  if (few.length < 3 && near.some((l, i) => l.from > from - 300 && few.every((w, k) => alike(w, words(lines[i])[k] ?? '')))) return '';
  return without(said, lines.filter(Boolean));
}