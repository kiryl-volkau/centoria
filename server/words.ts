// Russian for whatever people wrote, said, thought or named themselves. A local model translates each piece once, and the
// file words-ru.jsonl beside the world keeps it for good. Nothing of it reaches anybody who lives there.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { looksEnglish } from '../minds/language/words.ts';
import { sound } from '../client/src/ui/ru/sound.ts';
import type { Sex } from '../client/src/ui/ru/things.ts';
import { bare, keyOf, passages, type Wanted } from '../client/src/ui/ru/wanted.ts';
import type { Sim } from './sim.ts';
import type { Person } from './state.ts';
import { fullName } from './names.ts';
import { oldEnglish, oldRussian } from './oldtimes.ts';
import { AS_HEARD } from './peoples.ts';

const MOST = 1500, TRIES = 3;
/** Whatever the model failed at is left alone for a while. Spelled out in Cyrillic, English would be worse than a note. */
const REST = 900_000;
const voiceOf = (w: Wanted): { by?: string } => (w.by ? { by: w.by === 'f' ? 'a woman' : 'a man' } : {});
/** Words of an island stay as they sound. Whatever is still English is no translation. */
function clean(s: string, of: string): string | null {
  const bare = /^["“«]/.test(of) ? s : s.replace(/^["“«]([^"“”«»]*)["”»]$/, '$1'), rest = bare.match(WORD) ?? []; if (!/[а-яё]/i.test(bare) || rest.some((x) => looksEnglish(x.toLowerCase()) && (!/^[A-Z]/.test(x) || LITTLE.test(x)))) return null;
  return bare.replace(WORD, (x) => sound(x));
}
/** English of what was said in Russian. Whatever is still Russian is no translation. */
const plainly = (s: string): string | null => (s.trim() && !/[а-яё]/i.test(s) ? s.trim() : null);
/** Speech and writing of an island that nobody has read. No model can translate it, so it goes by its sound. */
export const native = (s: string): boolean => { const l = (s.match(WORD) ?? []).filter((x) => !/^[A-Z][a-z]+-/.test(x)); return l.length > 0 && l.filter((x) => looksEnglish(x.toLowerCase().replace(/['’].*/, ''))).length <= l.length * 0.25; };
/** Written large, a word may be a name, but never one of these. */
const LITTLE = /^(?:The|An?|And|But|For|It|This|That|There|He|She|They|We|You|I|In|On|At|To|Of|When|If|Then|What|Who|My|Your|His|Her|Not|No)$/;
const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

export class Words {
  private readonly s: Sim; private readonly path: string; private readonly known = new Map<string, string>();
  private readonly queue = new Map<string, Wanted>(); private readonly failed = new Map<string, { n: number; until: number }>(); private readonly now = new Map<string, Promise<string | null>>(); private working = false;
  constructor(sim: Sim, dir: string) {
    this.s = sim; this.path = join(dir, 'words-ru.jsonl');
    if (existsSync(this.path)) for (const l of readFileSync(this.path, 'utf8').split('\n')) { if (!l) continue; try { const [k, v] = JSON.parse(l) as [string, string]; this.known.set(k, v); } catch { /* A line cut off by a crash is asked for again. */ } }
  }
  get off(): boolean { return !this.s.minds.translates(); }
  /** What is known already. The rest is worked on, whatever was asked for last coming first. */
  want(items: readonly Wanted[], /** Nothing new is worked on for a player, or anybody could keep the model busy. */ known = false): { words: (string | null)[]; off?: boolean } {
    const words = items.map((w) => this.known.get(keyOf(w)) ?? (w.sort !== 'en' ? oldRussian(this.s.w, w.text) : oldEnglish(this.s.w, w.text)) ?? (w.sort !== 'en' && native(w.text) ? sound(w.text) : null));
    if (known) return { words }; for (let i = items.length - 1; i >= 0; i--) if (words[i] === null) { const k = keyOf(items[i]!); const no = this.failed.get(k); if (no && no.n >= TRIES && Date.now() < no.until) continue; this.queue.delete(k); this.queue.set(k, items[i]!); }
    while (this.queue.size > MOST) this.queue.delete(this.queue.keys().next().value!);
    const { off } = this; if (this.queue.size && !off) void this.work(); return { words, ...(off ? { off } : {}) };
  }
  /** One sentence somebody waits for, such as a caption. It does not stand in the queue. */
  say(text: string, by?: Sex): Promise<string | null> { const w: Wanted = { text, sort: 'say', by }, k = keyOf(w), had = this.known.get(k); return had !== undefined ? Promise.resolve(had) : this.make(k, w, 20_000, true); }
  /** The other way round, for somebody who hands on in English what they heard in Russian. undefined until it is there. */
  english(text: string): string | undefined {
    const k = 'e|' + text, had = this.known.get(k), no = this.failed.get(k); if (had !== undefined || this.off || this.now.has(k) || no && Date.now() < no.until) return had;
    this.now.set(k, this.s.minds.translate({ text, to: 'en' }, AbortSignal.timeout(60_000)).catch(() => null).then((got) => { this.now.delete(k); if (got && !/[а-яё]/i.test(got)) this.keep(k, got); else this.failed.set(k, { n: TRIES, until: Date.now() + REST }); return got; })); return undefined;
  }
  /** A whole text at once, piece by piece and one after the other, so that nobody in the world waits long for the same model. What is done stays, so asking again goes on from there. */
  async text(text: string, by?: Sex): Promise<string | null> {
    const out: string[] = []; for (const p of passages(text)) { const [a, s, z] = bare(p); if (!/[a-z]/i.test(s) || /[а-яё]/i.test(s)) { out.push(p); continue; } if (native(s)) { out.push(a + sound(s) + z); continue; } const w: Wanted = { text: s, sort: 'say', by }, k = keyOf(w), ru = this.known.get(k) ?? await this.make(k, w, 90_000); if (ru === null) return null; out.push(a + ru + z); }
    return out.join('');
  }
  /** Every name put into Russian so far, who is a woman and who a man, and what the islands and groups are called. */
  names(/** Only what this person has learned. */ as?: Person): { people: [id: string, name: string, woman: boolean][]; places: string[]; groups: string[]; words: Record<string, string>; spelt: Record<string, string> } {
    const { w } = this.s, words: Record<string, string> = {}; if (as) { const mine = new Set(Object.values(as.knows).flatMap((n) => [n, ...n.split(' ')])), all = this.names(), some = (r: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(r).filter(([k]) => mine.has(k) || mine.has(k.slice(k.indexOf('|') + 1)))); return { people: all.people.filter(([id]) => as.knows[id]).map(([id, , woman]) => [id, as.knows[id]!, woman]), places: [], groups: [], words: some(all.words), spelt: some(all.spelt) }; } for (const [k, v] of this.known) if (k.startsWith('n')) words[k] = v;
    return { people: [...w.store.t.person.values()].filter((p) => !p.visitor).map((p) => [p.id, fullName(p), !!p.bears]), places: w.store.meta.sites.map((x) => x.label), groups: [...w.store.t.group.values()].map((x) => x.name), words, spelt: ((had = w.store.meta.tongues?.spelt ?? {}) => (had.harry === AS_HEARD.harry ? /* Names that were given a spelling after the founding. */ { ...AS_HEARD, ...had } : had))() };
  }
  private async work(): Promise<void> {
    if (this.working) return; this.working = true;
    try { for (let all = this.next(); all.length && !this.off; all = this.next()) { for (const [k] of all) this.queue.delete(k); const got = all.length > 1 ? await this.several(all.map(([, w]) => w)) : [await this.make(...all[0]!, 90_000)]; all.forEach(([k], i) => { const v = got[i]; if (v) { if (all.length > 1) this.keep(k, v); } else this.failed.set(k, { n: (this.failed.get(k)?.n ?? 0) + 1, until: Date.now() + REST }); }); } } finally { this.working = false; }
  }
  /** What goes into one request: the newest, and others like it. Whatever failed before, or is long, goes alone. */
  private next(): [string, Wanted][] {
    const l = [...this.queue].reverse(), first = l[0]; if (!first) return []; const alone = (k: string, w: Wanted): boolean => this.failed.has(k) || w.text.length > 500 || w.text.includes('\n'), voice = (k: string): string => k.slice(0, k.indexOf('|')); if (alone(...first)) return [first];
    const out: [string, Wanted][] = []; let n = 0; for (const [k, w] of l) { if (voice(k) !== voice(first[0]) || alone(k, w)) continue; if (out.length >= 14 || (n += w.text.length) > 1500) break; out.push([k, w]); } return out;
  }
  private async several(l: Wanted[]): Promise<(string | null)[]> {
    const en = l[0]!.sort === 'en', got = await this.s.minds.translate((en ? { text: l.map((w, i) => `${i + 1}. ${w.text}`).join('\n'), to: 'en', list: true } : { text: l.map((w, i) => `${i + 1}. ${this.cyrillic(w.text)}`).join('\n'), to: 'ru', as: l[0]!.sort, list: true, ...voiceOf(l[0]!) }) as object as { text: string; to: 'ru' }, AbortSignal.timeout(150_000)).catch(() => null), lines = new Map((got ?? '').split('\n').map((x) => /^\s*(\d+)[.)]\s*(.+?)\s*$/.exec(x)).filter((m) => !!m).map((m) => [Number(m[1]), m[2]!]));
    // A list that lost or gained a line may have moved the others too.
    return l.map((w, i) => (lines.size !== l.length ? null : en ? plainly(lines.get(i + 1) ?? '') : clean(lines.get(i + 1) ?? '', w.text)));
  }
  private keep(k: string, v: string): void { this.known.set(k, v); this.queue.delete(k); try { appendFileSync(this.path, JSON.stringify([k, v]) + '\n', { mode: 0o600 }); } catch { /* It is translated again after the next start. */ } }
  private make(k: string, w: Wanted, ms: number, live = false): Promise<string | null> {
    const id = live ? 'live ' + k : k; let had = this.now.get(id); if (had) return had;
    const en = w.sort === 'en';
    had = this.s.minds.translate((en ? { text: w.text, to: 'en', live } : { text: this.cyrillic(w.text), to: 'ru', as: w.sort, live, ...voiceOf(w) }) as object as { text: string; to: 'ru' }, AbortSignal.timeout(ms)).catch(() => null).then((got) => { this.now.delete(id); const out = got && (en ? plainly(got) : clean(got, w.text)); if (out) this.keep(k, out); return out || null; });
    this.now.set(id, had); return had;
  }
  /** Names go in as they sound, so that the model does not spell one person in three ways. */
  private folk: { size: number; test: RegExp } | undefined;
  private cyrillic(text: string): string {
    const { t, meta } = this.s.w.store; if (this.folk?.size !== t.person.size) { const all = new Set([...[...t.person.values()].flatMap((p) => [p.name, p.name.split(' ')[0]!]), ...meta.sites.map((x) => x.label)]); this.folk = { size: t.person.size, test: new RegExp('(?<![A-Za-z-])(?:' + [...all].filter((x) => /^[A-Z][a-z]+(?:-[a-z]+)?$/.test(x)).sort((a, b) => b.length - a.length).join('|') + ')(?![A-Za-z-])', 'g') }; }
    return text.replace(this.folk.test, (x) => sound(x));
  }
}
