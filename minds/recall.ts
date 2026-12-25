import type { MemoryItem } from '../shared/mind.ts';
import { DAY } from '../shared/units.ts';
import { DESCRIBED } from '../shared/looks.ts';
import { sound } from '../client/src/ui/ru/sound.ts';

const HALF_LIFE = 2 * DAY;
/** A memory with one of these cues, or worded like this, is something the person owes or is owed. */
export const COMMITMENT_CUES: ReadonlySet<string> = new Set(['commitment', 'promise', 'agreement', 'debt', 'loan']);
const COMMITMENT_TEXT = /\b(?:promis\w*|agreed|owes?|owed|lent|borrow\w*|debts?|loan\w*|in return)\b|(?<!\p{L})(?:обеща\p{L}*|договорил\p{L}*|одолжил\p{L}*|в долг|взамен)(?!\p{L})/iu;
/** Put on what comes back because of the person one is talking with. */
export const WITH_THEM = '@@';
/** Put on what the words of the moment bring back. */
export const CALLED_UP = '!';

const outside = (text: string): string => text.replace(/"[^"]*(?:"|$)/g, '""').replace(/«[^»]*(?:»|$)/g, '«»');
/** A promise is one's own. What stands in a book is nobody's debt. */
const isCommitment = (m: MemoryItem): boolean => m.cues.some((c) => COMMITMENT_CUES.has(c)) || m.source !== 'read' && COMMITMENT_TEXT.test(m.text);

/** Years of play and burials leave the same line over and over. One of a kind stands for them all. */
const SOMEBODY = new RegExp(DESCRIBED, 'gi');
const NAMELESS = new RegExp(SOMEBODY.source, 'i');
/** Words that passed between people. Only the same words are the same memory, however alike the beginnings are. */
const SPOKEN = /\b(?:said|asked)\b[^"]*"|(?<!\p{L})(?:сказал|спросил)\p{L}{0,2}(?!\p{L})[^"«]*["«]/u;
const gist = (m: MemoryItem): string => (SPOKEN.test(m.text) ? m.text.slice(m.text.search(/["«]/)).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') : m.text.replace(SOMEBODY, '_').toLowerCase().slice(0, 34));
/** The same moment does not bring back the same thing every time. Changes with the hour, never within one. */
function drift(id: string, hour: number): number { let h = 2166136261 ^ hour; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); h ^= h >>> 15; return (Math.imul(h, 2246822507) >>> 0) / 4294967296; }
/** Enough of a word to know it again in another form, in either language. */
const stem = (w: string): string => (/\p{Script=Cyrillic}/u.test(w) ? w.replaceAll('ё', 'е').replace(/(?:с[яь])$/, '').replace(/(?<=.{3})[аеиоуыэюяьй]+$/, '') : w.replace(/(?<=.{3})(?:ies|es|s|ed|ing|e|y)$/, '')).slice(0, 6);

/** Cues are words. One that begins with ! was said just now, one that begins with @ is the name or mark of somebody who is here, one with @@ of somebody they are talking with. */
export function selectRecall(all: MemoryItem[], cues: string[], nowT: number, maxItems: number): MemoryItem[] {
  const max = Math.max(0, Math.floor(maxItems));
  if (!max) return [];
  const clean = cues.map((c) => c.toLowerCase().trim()).filter(Boolean), hour = Math.floor(nowT / 3_600_000);
  const wanted = new Set(clean.filter((c) => !/^[@!]/.test(c)).map(stem)), spoken = new Set(clean.filter((c) => c.startsWith('!') && c.length > 3).map((c) => stem(c.slice(1))));
  const partner = clean.filter((c) => c.startsWith('@@')).map((c) => c.slice(2)).filter(Boolean), here = clean.filter((c) => /^@[^@]/.test(c)).map((c) => c.slice(1));
  // "Hela" is not "Hela-yerur", and "Hela the cook" not "Hela the guard". The bare name may be either.
  const plain = (n: string): string => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const form = (n: string): string => { const by = /^(\S+)( (?:the|of) .+)$/.exec(n); return by ? `${plain(by[1]!)}(?:${plain(by[2]!)}|(?! (?:the|of) ))` : plain(n); };
  // Whoever thinks in Russian remembers a name in Russian letters and with an ending.
  const inRussian = (n: string): string => plain(sound(n.replace(/ (?:the|of) .+$/, '')).replace(/[аеиоуыэюяьй]$/i, ''));
  const names = (from: string[]): RegExp | undefined => (from.length ? new RegExp(`(?<![\\p{L}-])(?:${from.map(form).join('|')}|(?:${from.map(inRussian).join('|')})\\p{Ll}{0,3})(?![\\p{L}-])`, 'iu') : undefined);
  const withThem = names(partner), nearby = names(here), marks = (from: string[]) => { const s = new Set(from); return (m: MemoryItem): boolean => s.size > 0 && m.cues.some((c) => s.has(c)); }, isPartner = marks(partner), isHere = marks(here);
  // A word that nearly every memory has brings back none of them.
  const stems = all.map((m) => new Set(m.cues.map(stem))), often = new Map<string, number>();
  for (const s of stems) for (const c of s) if (wanted.has(c) || spoken.has(c)) often.set(c, (often.get(c) ?? 0) + 1);
  const rare = (c: string): number => 1 - Math.log(often.get(c) ?? 1) / Math.log(all.length + 2);
  const scored = all.map((m, i) => {
    const own = stems[i]!, known = outside(m.text);
    let hits = 0, answers = 0;
    for (const c of own) if (spoken.has(c)) answers += rare(c); else if (wanted.has(c)) hits += 0.6 * rare(c);
    const theirs = isPartner(m) || !!withThem?.test(known), near = isHere(m) || !!nearby?.test(known);
    if (theirs) hits += 1.5; else if (near) hits++;
    const recency = 0.5 ** (Math.max(0, nowT - m.t) / HALF_LIFE);
    const overlap = 1 - 0.5 ** (hits + 2 * answers);
    // An unfamiliar word matters only when it comes up again. Somebody without a name or a face is soon forgotten.
    const weight = m.kind === 'word' && !hits && !answers ? 0.3 : NAMELESS.test(known) && !theirs && !near && nowT - m.t > DAY / 4 ? 0.4 : 1;
    return { m, theirs, near, answers, score: weight * (0.25 * recency + 0.3 * m.salience + 0.35 * overlap + 0.1 * drift(m.id, hour)) };
  }).sort((a, b) => b.score - a.score || b.m.t - a.m.t || (a.m.id < b.m.id ? -1 : 1));

  const chosen = new Map<string, MemoryItem>();
  const gists = new Set<string>();
  let read = 0;
  const take = (from: typeof scored, limit: number): void => {
    let taken = 0;
    for (const { m, theirs, answers } of from) {
      if (taken >= limit || chosen.size >= max) return;
      if (chosen.has(m.id) || gists.has(gist(m)) || m.source === 'read' && read >= Math.ceil(max * 0.2)) continue;
      chosen.set(m.id, theirs || answers > 0.5 ? { ...m, cues: [...m.cues, ...(theirs ? [WITH_THEM] : []), ...(answers > 0.5 ? [CALLED_UP] : [])] } : m);
      gists.add(gist(m));
      if (m.source === 'read') read++;
      taken++;
    }
  };
  // Without a place of their own, old promises, practised work and what one has been through with somebody would fade behind today's chatter.
  const share = Math.ceil(max * 0.15), weighty = [...scored].sort((a, b) => b.m.salience - a.m.salience || b.score - a.score);
  take(scored.filter((s) => s.theirs && isCommitment(s.m)), share);
  take(scored.filter((s) => s.answers > 0.5).sort((a, b) => Number(b.theirs) - Number(a.theirs) || b.answers - a.answers || b.score - a.score), share);
  take(weighty.filter((s) => s.theirs), share);
  take(scored.filter((s) => s.theirs), share + 1);
  take(scored.filter((s) => s.near && !s.theirs), Math.ceil(share / 2));
  take(scored.filter((s) => isCommitment(s.m)), Math.ceil(share / 2));
  take(scored.filter((s) => s.m.kind === 'skill'), Math.ceil(share / 2));
  take(scored.filter((s) => s.m.kind === 'belief'), Math.ceil(share / 2));
  take(scored.filter((s) => s.m.salience >= 0.6 && s.m.source !== 'read'), share);
  take(scored, max);
  return [...chosen.values()].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
}
