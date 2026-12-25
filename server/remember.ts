// The memory of everybody who lives here: how the lines of a day become events in sleep, how alike days become one, what fades and in which order, what stays for life and what comes back unasked.
// Nothing is added that somebody did not hear, see or say. The facts behind it are in docs/memory.md, the strength of a single memory in fading.ts, whom somebody has met in kith.ts.
import { DAY, HOUR, MINUTE, type Id } from '../shared/units.ts';
import type { MemoryItem, Observation } from '../shared/mind.ts';
import type { Memory, Person } from './state.ts';
import type { World } from './world.ts';
import { MEMORY, leftOf, recalled } from './fading.ts';
import { deedIn } from './kith.ts';
import { learn } from './lore.ts';
import { fullName } from './names.ts';
import { inRussian } from './russian.ts';
import { cap } from './verbs.ts';
import { ago, chance, clamp, newId } from './util.ts';

export { MEMORY };
const GAP = 30 * MINUTE, FRESH = 3 * HOUR, MOST_LINES = 160;
const TALK = /^(?:I (?:said to|asked) |.{1,90}? (?:said to|asked) me)/;
export const TOLD = 'As I last told it: "';
/** Having once said that one does not know somebody is a slip, not what one keeps of a meeting. */
const SLIP = /^I (?:said to|asked) [^"]{1,90}"[^"]*(?:(?:do not|don.t|can.t|cannot) (?:remember|know|recall)(?: you|[.?!,…"])|never (?:met|seen) you|не (?:помню|узнаю|припомню)|не знаю (?:тебя|вас|кто ты|кто вы)|впервые (?:тебя|вас)? ?вижу)/i;

// ------------------------------------------------------------ from lines to events
/** With whom a line has to do: whoever they talked with, or whoever did what they saw. */
const about = (w: World, p: Person, m: Memory): Id | undefined => { const q = m.cues.find((c) => c !== p.id && !!w.person(c)); return q && (m.kind === 'note' || TALK.test(m.text) || deedIn(m.text)) ? q : undefined; };
/** One line with long speech cut short. The sentence around it stays whole, so that it can still be read in either language. */
const brief = (s: string): string => s.replaceAll('\n', ' ').replace(/"([^"]{71,})"/g, (_m, x: string) => '"' + x.slice(0, 66).replace(/\s+\S*$/, '') + '…"');
/** One happening, made of what is left of its lines: who, where, how long, and in their own words the few things that struck. */
function event(w: World, p: Person, q: Person, l: Memory[]): void {
  const a = l[0]!.t, b = l.at(-1)!.t, talked = l.some((m) => TALK.test(m.text)), minutes = Math.round((b - a) / MINUTE), place = w.now - b < DAY ? w.store.meta.sites.find((s) => s.id === p.island)?.label : undefined;
  // Their own thought about it says more than any single line of the talk.
  const best = l.filter((x) => !SLIP.test(x.text)).sort((x, y) => y.salience + (y.kind === 'note' ? 0.12 : 0) - x.salience - (x.kind === 'note' ? 0.12 : 0) || x.t - y.t).slice(0, 3).sort((x, y) => x.t - y.t);
  const head = (talked ? 'I talked with ' : 'I was near ') + w.nameFor(p, q) + (place ? ' at ' + place : '') + (talked ? (minutes < 3 ? ' for a few minutes' : ' for about ' + minutes + ' minutes') : '') + '.';
  const mood = p.soul?.mood, felt = mood && mood.t > a - MINUTE && mood.t < b + 10 * MINUTE && Math.abs(mood.v) > 0.3 ? 0.5 + 0.45 * Math.abs(mood.v) : 0;
  const m: Memory = { id: newId('mm'), person: p.id, when: '', t: b, text: [head, ...best.map((x) => brief(x.text))].join('\n'), kind: 'summary', source: 'lived', certainty: 0.95, salience: clamp(Math.max(felt, ...l.map((x) => x.salience)) + Math.min(0.08, l.length * 0.004), 0, 1),
    cues: [...new Set([q.id, (p.knows[q.id] ?? '').toLowerCase(), (place ?? '').toLowerCase(), ...best.flatMap((x) => x.cues), ...l.flatMap((x) => x.cues)])].filter((c) => c && c !== 'promise').slice(0, 26), ev: { a, b, who: [q.id], n: l.length } };
  w.store.put('memory', m); for (const x of l) { if (SLIP.test(x.text)) x.salience = Math.min(x.salience, 0.1); x.bound = m.id; w.store.touch('memory', x.id); }
}
function bind(w: World, p: Person, all: Memory[], since: number): void {
  const open = new Map<Id, Memory[]>(), done = (q: Id): void => { const l = open.get(q)!; open.delete(q); if (l.length >= 3 || l.some((m) => deedIn(m.text))) event(w, p, w.person(q)!, l); };
  let n = 0; for (const m of all.filter((x) => (x.kind === 'episode' || x.kind === 'note') && !x.ev && !x.bound && !x.kept && x.source !== 'read' && x.t > since && w.now - x.t > FRESH)) { const q = about(w, p, m); if (!q) continue; if (++n > MOST_LINES) break; const l = open.get(q); if (l && m.t - l.at(-1)!.t > GAP) done(q); const now = open.get(q); if (now) now.push(m); else open.set(q, [m]); }
  for (const q of [...open.keys()]) done(q);
}

// ------------------------------------------------------------ alike days
const kindOf = (text: string): string => text.replace(/(?<=\s)\p{Lu}[\p{L}'’-]+/gu, '_').replace(/_(?:(?:, | and )_)*/g, '_').replace(/\d+/g, '#').toLowerCase();
/** Days that were like one another become one, and only how often it was so is kept. */
function melt(w: World, all: Memory[]): void {
  const by = new Map<string, Memory[]>(); for (const m of all) { if (m.kind !== 'episode' || m.ev || m.bound || m.kept || m.salience >= 0.7 || w.now - m.t < 18 * HOUR || m.text.includes('"') || m.cues.includes('promise') || deedIn(m.text)) continue; const k = kindOf(m.text), l = by.get(k); if (l) l.push(m); else by.set(k, [m]); }
  for (const l of by.values()) { if (l.length < 2) continue; const last = l.at(-1)!; last.like = l.reduce((n, m) => n + (m.like ?? 1), 0); last.salience = Math.min(0.7, Math.max(...l.map((m) => m.salience)) + 0.03 * Math.log2(l.length)); last.cues = [...new Set(l.flatMap((m) => m.cues))].slice(0, 24); w.store.touch('memory', last.id); for (const m of l) if (m !== last) w.store.drop('memory', m.id); }
}

const READ = /^I read (?:in|on) (.+?)(, part \d+ of \d+)?: "/;
/** What was read again and again is one memory that holds far better, and more so when the readings lay apart. */
function reread(w: World, all: Memory[]): void {
  const by = new Map<string, Memory[]>(); for (const m of all) { if (m.source !== 'read' || m.kept || m.kind !== 'episode') continue; const k = m.text.slice(0, 200); if (!READ.test(k)) continue; const l = by.get(k); if (l) l.push(m); else by.set(k, [m]); }
  for (const l of by.values()) { if (l.length < 2) continue; const last = l.at(-1)!, days = new Set(l.map((m) => Math.floor(m.t / DAY))).size; last.like = l.reduce((n, m) => n + (m.like ?? 1), 0); last.held = Math.min(8, Math.max(...l.map((m) => m.held ?? 0)) + (days - 1) * 0.8 + 0.1 * (l.length - days)); last.lastT = last.t; w.store.touch('memory', last.id); for (const m of l) if (m !== last) w.store.drop('memory', m.id); }
}
/** Of a book the words go first, then what it was about, and the title last. */
function dim(w: World, m: Memory, left: number): void {
  const x = READ.exec(m.text); if (!x || left > 0.5) return; const words = m.text.slice(x[0].length).replace(/"$/, ''), first = /^.{12,}?[.!?…](?=\s|$)/s.exec(words)?.[0] ?? words.slice(0, 120), text = left > 0.2 ? x[0] + first + '" The rest I have forgotten.' : 'I once read ' + x[1] + ' and have forgotten what it says.'; if (text.length >= m.text.length) return; m.text = text; m.certainty = Math.min(m.certainty, 0.6); w.store.touch('memory', m.id);
}

// ------------------------------------------------------------ fading
/** An event loses its words first and itself last. */
function thin(w: World, p: Person, m: Memory, left: number): void {
  const [head, ...rest] = m.text.split('\n'); if (!rest.length) return; const strong = rest.filter((x) => deedIn(x)), stay = left < 0.2 ? strong.slice(0, 1) : left < 0.5 ? (strong.length ? strong : rest.filter((x) => x.startsWith(TOLD)).concat(rest)).slice(0, 1) : rest; if (stay.length === rest.length) return;
  m.text = [head, ...stay].join('\n'); m.certainty = Math.min(m.certainty, left < 0.2 ? 0.55 : 0.75); w.store.touch('memory', m.id);
}
function fade(w: World, p: Person): void {
  const all = w.store.recall.get(p.id) ?? [], events = new Map(all.filter((m) => m.ev).map((m) => [m.id, m]));
  for (const m of [...all]) {
    if (m.kept) { source(w, p, m); continue; } if (m.kind !== 'episode' && m.kind !== 'note' && m.kind !== 'summary') continue; const left = leftOf(w, p, m), promise = m.cues.includes('promise') && w.now - m.t < 60 * DAY;
    // The lines of a talk go once the event has taken over from them.
    if (m.bound && !promise && w.now - m.t > 2.5 * DAY && (m.salience < 0.8 || events.get(m.bound)?.text.includes(m.text.slice(0, 80)) || !events.has(m.bound) && left < 0.5)) { w.store.drop('memory', m.id); continue; }
    if (m.ev) thin(w, p, m, left); else if (m.source === 'read') dim(w, m, left); if (!promise && m.salience * left < 0.02) w.store.drop('memory', m.id);
  }
}
/** Whom one has something from is forgotten long before the thing itself. */
function source(w: World, p: Person, m: Memory): void {
  if (m.source !== 'told' || leftOf(w, p, m) > 0.35) return; const text = m.text.replace(/(["”]) (?!Somebody )\p{Lu}[^"”]{1,40}? (told|said) it/u, '$1 Somebody $2 it'); if (text !== m.text) { m.text = text; w.store.touch('memory', m.id); }
}
/** People met once in passing lose their name, then the place where one met them, and at last their face. Whoever did something that struck, or belongs to one's days, stays. */
function strangers(w: World, p: Person): void {
  const k = w.store.t.kith.get(p.id); if (!k) return; let changed = false; const of = { ...k.of };
  for (const [id, m] of Object.entries(of)) {
    const q = w.person(id), seen = Math.max(p.seen[id] ?? 0, m.last ?? 0, m.first ?? 0); if (m.deeds?.length || q && (p.parents.includes(id) || q.parents.includes(p.id) || p.partners.includes(id) || q.island === p.island && !q.visitor) || Math.abs(p.ties?.[id]?.warmth ?? 0) > 0.3) continue;
    const gone = (w.now - seen) / DAY, hold = 14 * (1 + m.n) * (p.soul?.marks.some((x) => x.who === id) ? 10 : 1); if (gone < hold) continue;
    if (gone > 12 * hold) { delete of[id]; delete p.knows[id]; delete p.seen[id]; } else if (gone > 4 * hold && !m.vague) { m.vague = true; m.first = m.since = m.last = undefined; m.new = undefined; delete p.knows[id]; m.nameless = true; } else if (!m.nameless && p.knows[id]) { delete p.knows[id]; m.nameless = true; } else continue; changed = true;
  }
  if (changed) { k.of = of; w.store.touch('kith', p.id); w.touch(p); }
}

// ------------------------------------------------------------ what is told on
/** What struck somebody most becomes a tale they can tell. From there it goes from mouth to mouth in lore.ts, with the name of whoever told it and a little changed each time. */
function tales(w: World, p: Person): void {
  const k = w.store.t.kith.get(p.id); if (!k) return;
  for (const [id, m] of Object.entries(k.of)) for (const d of m.deeds ?? []) {
    if (d.told || d.w < 0.9 || d.k !== 'turned' && d.k !== 'restored' || w.now - d.t < 2 * HOUR) continue; d.told = true; w.store.touch('kith', p.id); const q = w.person(id); if (!q) continue;
    const who = cap(p.knows[id] ?? w.looks(q)), of = d.to === p.id ? fullName(p) : (d.to && p.knows[d.to]) || d.of; if (!of) continue; const year = Math.floor(d.t / w.year), core = 'In the year ' + year + ' ' + who + (d.k === 'turned' ? ' turned ' + of + ' into ' + (d.x ?? 'a creature') + '.' : ' gave ' + of + ' their own body back.');
    // It is told in the language they think in.
    const own = (s: string): string => (w.language.natural(p.tongue) === 'ru' ? inRussian(w, p, s, 'memory') ?? s : s);
    learn(w, p, { of: 'tale', key: 'deed:' + d.k + ':' + (d.to ?? of) + ':' + Math.round(d.t / MINUTE), core: own(core), hops: 0 }, own(core + (d.to === p.id ? ' It was done to me.' : ' I saw it myself.')), { source: 'lived', certainty: 0.97, salience: 0.9, cues: [id, ...(d.to ? [d.to] : [])], t: d.t });
  }
}

/** What one night does with a memory. */
export function night(w: World, p: Person): void {
  if (!MEMORY.on || p.being || p.visitor || !p.alive || w.age(p) < 2.5) return; const s = w.store, k = s.t.kith.get(p.id) ?? s.put('kith', { id: p.id, of: {} }); if (k.nightT !== undefined && w.now - k.nightT < 10 * HOUR) return; const before = k.nightT; k.nightT = w.now; s.touch('kith', p.id);
  const all = (): Memory[] => s.recall.get(p.id) ?? []; bind(w, p, all(), before === undefined ? -Infinity : before - DAY); melt(w, all()); reread(w, all()); fade(w, p); strangers(w, p); tales(w, p);
}
/** Whoever has not slept through a night for long is seen to by and by, two at a time. */
const waiting = new WeakMap<World, { day: number; ids: Id[] }>();
export function nights(w: World): void {
  if (!MEMORY.on) return; let q = waiting.get(w); const day = Math.floor(w.now / DAY); if (!q || q.day !== day) waiting.set(w, (q = { day, ids: w.humans().filter((p) => !p.visitor && w.now - (w.store.t.kith.get(p.id)?.nightT ?? -Infinity) > 1.6 * DAY).map((p) => p.id) }));
  for (const id of q.ids.splice(0, 2)) { const p = w.person(id); if (p) night(w, p); }
}

// ------------------------------------------------------------ bringing it back
/** The age of a memory, with how often it was like this. */
export const whenOf = (w: World, m: Memory): string => (m.like ? 'many times, last ' : '') + ago(w.now - (m.t));
/** A line whose event says the same is not brought to mind beside it. */
export function single(w: World): (m: Memory) => boolean { return (m) => !m.bound || !w.store.t.memory.get(m.bound)?.text.includes(m.text.slice(0, 80)); }
const stems = (s: string): Set<string> => new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4).map((x) => x.slice(0, 5)));
/** They spoke of something they had in mind. That keeps it, and the wording of this telling is what they will have next time. */
export function spokeOf(w: World, p: Person, words: string, had: readonly Id[]): void {
  if (!MEMORY.on) return; const said = stems(words); if (said.size < 2) return;
  for (const id of had) { const m = w.store.t.memory.get(id); if (!m || m.person !== p.id || w.now - m.t < HOUR) continue; const own = stems(m.text), n = [...said].filter((x) => own.has(x)).length; if (n < 3 && !(n >= 2 && n >= own.size * 0.5)) continue; recalled(w, p, m); if (m.ev && words.length >= 40) { m.text = [...m.text.split('\n').filter((x) => !x.startsWith(TOLD)), TOLD + words.slice(0, 200).replaceAll('\n', ' ') + '"'].join('\n'); m.certainty = Math.max(0.5, m.certainty * 0.97); } }
}
/** What makes something come back, and how it is named. */
type Spark = 'the place' | 'a song' | 'a smell' | 'the day' | 'the mood';
/** Now and then something from long ago comes back unasked, because of the place, a song, a smell, the day of the year or the mood. The same all through one hour. */
export function surfaces(w: World, p: Person, o: Observation, chosen: readonly MemoryItem[]): MemoryItem | undefined {
  if (!MEMORY.on) return undefined; const hour = Math.floor(w.now / HOUR), r = (k: string): number => chance(p.id, hour, k); const luck = r('surface'); if (luck > 0.5) return undefined;
  const have = new Set(chosen.map((m) => m.id)), place = (w.store.meta.sites.find((s) => s.id === p.island)?.label ?? '').toLowerCase(), since = o.since.concat(o.heard.map((h) => h.meaning ?? h.surface ?? '')).join(' ').toLowerCase(), song = /\b(?:sings?|song|tune|plays the|hums?)\b|(?<!\p{L})(?:по[её]т|песн\p{L}*|напев\p{L}*)/u.test(since), smells = new Set(o.things.filter((t) => t.where === 'within reach' || /^[1-3] steps?/.test(t.where)).flatMap((t) => t.what.toLowerCase().split(/[^\p{L}]+/u)).filter((x) => /^(?:bread|soup|stew|smoke|apple|apples|herb|herbs|fish|pine|flowers?|milk|honey|berries|hay|tar)$/.test(x))), mood = p.soul?.mood && w.now - p.soul.mood.t < p.soul.mood.half ? p.soul.mood.v : 0;
  let best: { m: Memory; why: Spark; score: number } | undefined;
  for (const m of w.store.recall.get(p.id) ?? []) {
    if (have.has(m.id) || m.bound || m.kind !== 'summary' && m.kind !== 'episode' || m.source !== 'lived' || m.salience < 0.5 || w.now - m.t < 6 * DAY) continue; const text = m.text.toLowerCase(), years = (w.now - m.t) / w.year;
    const why: Spark | undefined = song && (m.cues.includes('song') || /\b(?:sang|song|tune)\b/.test(text)) ? 'a song' : [...smells].some((x) => m.cues.includes(x) || text.includes(x)) ? 'a smell' : m.salience >= 0.85 && years > 0.9 && Math.abs(years - Math.round(years)) * w.year < HOUR ? 'the day' : place && (m.cues.includes(place) || text.includes(place)) ? 'the place' : mood < -0.35 && /\b(?:died|dead|hurt|lost|killed|buried)\b/.test(text) ? 'the mood' : undefined; if (!why || luck > (why === 'a song' ? 0.5 : why === 'a smell' ? 0.15 : 0.1)) continue;
    const score = m.salience + 0.35 * chance(m.id, hour) + (why === 'a song' || why === 'a smell' ? 0.2 : why === 'the day' ? 0.1 : 0) + (w.age(p, m.t) >= 8 && w.age(p, m.t) < 25 ? 0.1 : 0); if (!best || score > best.score) best = { m, why, score };
  }
  return best && { ...best.m, when: whenOf(w, best.m) + ', back unasked at ' + best.why };
}
