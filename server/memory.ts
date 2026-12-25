// What stays of words. A talk is held in the ear for as long as it lasts, both sides of it, and every line becomes a memory
// with whom it was exchanged and what it weighs. Weight decides how long it stays, never the order in which things came.
import { DAY, HOUR, MINUTE, SECOND, type Id } from '../shared/units.ts';
import type { MemoryItem } from '../shared/mind.ts';
import type { Memory, Person } from './state.ts';
import type { World } from './world.ts';
import { MEMORY, leftOf } from './fading.ts';
import { known, meet, metOf, spoke } from './kith.ts';
import { keepsOf } from './wits.ts';
import { newId } from './util.ts';

type Line = Person['heard'][number];
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** After so long without a word a talk is over. What was said is then memory. */
const REST = 3 * HOUR;
/** Lines of one talk that the ear still holds. */
const HELD = 60;
/** How long talk that was meant for others stays in the ear. */
const PASSING = 25 * MINUTE;

/** The person at the other end of a line, or undefined for what was only overheard. */
const other = (p: Person, h: Line): Id | undefined => (h.from === p.id ? h.to : h.toMe ? h.from : undefined);
/** What went to and fro with somebody since the talk began, oldest first. Empty once it is over. */
export function threadWith(p: Person, who: Id, now: number): Line[] {
  const out: Line[] = []; let next = now;
  for (let i = p.heard.length - 1; i >= 0 && out.length < HELD; i--) { const h = p.heard[i]!; if (other(p, h) !== who) continue; if (next - h.t > REST) break; out.push(h); next = h.t; }
  return out.reverse();
}
/** Whoever a word was last exchanged with, in a talk that is not over. */
export function partnerOf(p: Person, now: number): Id | undefined { const h = p.heard.findLast((x) => other(p, x)); return h && now - h.t <= REST ? other(p, h) : undefined; }
/** What is still in the ear: the whole talk with one person while they are there, and the newest of what else was said around. */
export function audible(w: World, p: Person): Line[] {
  const { now } = w, who = p.heard.findLast((h) => h.toMe && now - h.t < 2 * MINUTE)?.from ?? partnerOf(p, now), q = w.person(who), talk = q ? threadWith(p, q.id, now) : [];
  // Of a talk with somebody who has gone the end is enough. The rest has become memory.
  const own = new Set(q && (now - (talk.at(-1)?.t ?? 0) < 10 * MINUTE || q.alive && w.canSee(p, w.at(q), 30)) ? talk : talk.slice(-6)), rest = new Set(p.heard.filter((h) => !own.has(h) && now - h.t < PASSING).slice(own.size > 2 ? -4 : -6));
  return p.heard.filter((h) => own.has(h) || rest.has(h));
}
/** What was said to others goes first, then talks that are over. */
export function trim(p: Person, now: number): void {
  if (p.heard.length <= 14) return; const live = new Map<Id, Set<Line>>();
  const keeps = (h: Line): boolean => { const who = other(p, h); if (!who) return false; let l = live.get(who); if (!l) live.set(who, (l = new Set(threadWith(p, who, now)))); return l.has(h); };
  const stays = p.heard.map(keeps); let passing = 10; for (let i = stays.length - 1; i >= 0; i--) if (!stays[i] && now - p.heard[i]!.t < PASSING && passing-- > 0) stays[i] = true;
  p.heard = p.heard.filter((_h, i) => stays[i]).slice(-2 * HELD);
}

/** Somebody only agrees, thanks or says once more what one of the two has said already. */
const NODS = /^(?:yes|yeah|aye|ok(?:ay)?|all right|sure|good|fine|thanks?|thank you|i will|let['’]?s)(?!\p{L})|^(?:да|ага|угу|хорошо|ладно|понял\p{L}*|конечно|спасибо|давай\p{L}*|пойд[её]м|пошли|ид[её]м)(?!\p{L})/iu;
const stems = (s: string): string[] => [...new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3).map((x) => x.slice(0, 5)))];
/** Whether words that came as an answer leave nothing to answer. before: what the two said to each other just now. */
export function closes(words: string, before: readonly string[]): boolean { if (/\?/.test(words)) return false; const now = stems(words), was = new Set(before.flatMap(stems)); return NODS.test(words.trim()) || now.length > 0 && now.filter((x) => !was.has(x)).length <= now.length * 0.35; }

// ------------------------------------------------------------ what a line weighs
/** Somebody binds themselves, in either language. */
const OATH = /\b(?:promis\w*|i swear|my word|we agreed|agreed|it['’]?s a deal|i owe|you owe|owes?|in return)\b|(?<!\p{L})(?:обеща\p{L}*|клянусь|клялс\p{L}*|даю слово|договорил\p{L}*|по рукам|(?:я|ты|вы) (?:\p{L}+ )?долж(?:ен|на|ны)|верну тебе|взамен)(?!\p{L})/iu;
const WILL = /\b(?:i|we)(?:['’]ll| will| shall)(?! (?:not|never|be|see|think)\b) .*\b(?:you|your)\b|(?<!\p{L})(?:я )?(?:(?:тебе|вам) (?:\p{L}+ )?(?:при|по|с|за|от|до|вы|на)\p{L}{2,}[ую]|(?:при|по|с|за|от|до|вы|на)\p{L}{2,}[ую] (?:тебе|вам))(?!\p{L})/iu;
/** Somebody tells of themselves or of those who belong to them. */
const SELF = /\bmy (?!back\b)\p{L}+|\b(?:i['’]?m|i am|i was|i have|i had|i['’]ve|i came|i come|i love|i hate|i fear|i never|i always|i used to|i want|i lost|i built|i live)\b|(?<!\p{L})(?:меня зовут|мо(?:й|я|ё|е|и|его|ей|их|ю)|у меня|я (?:\p{L}+ )?(?:был\p{L}*|родил\p{L}*|люблю|ненавижу|боюсь|живу|умею|хочу|потерял\p{L}*|приш[её]л|пришла|приплыл\p{L}*|приехал\p{L}*|никогда|всегда))(?!\p{L})/iu;
/** Birth, death and what else turns a life. */
const FATE = /\b(?:died|dead|drown\w*|killed|buried|was born|married|widow\w*|pregnant|my child|poison\w*)\b|(?<!\p{L})(?:умер\p{L}*|погиб\p{L}*|утонул\p{L}*|уби[лт]\p{L}*|похорон\p{L}*|родил(?:ся|ась|ись|а)|женил\p{L}*|замуж\p{L}*|беременн\p{L}*)(?!\p{L})/iu;
const ASKS = /\b(?:give me|bring me|show me|teach me|help me|tell me|could you|can you|will you|would you)\b|(?<!\p{L})(?:дай\p{L}*|принеси\p{L}*|покажи\p{L}*|научи\p{L}*|помоги\p{L}*|расскажи\p{L}*|можешь|можете|хочешь|хотите)(?!\p{L})/iu;
const NAMING = /\b(?:my name is|call me)\b|(?<!\p{L})(?:меня зовут|зови меня|зовите меня)(?!\p{L})/iu;
/** Somebody announces that they will do great harm. */
const THREAT = /\b(?:i|we)(?:['’]ll| will| can| am going to| are going to|['’]m going to|['’]re going to) (?:\w+ )?(?:(?:kill|burn|destroy|punish|curse|crush|drown|slaughter|wipe out|smite)\b|(?:turn|change) (?:you|your|them|him|her|every\w+|all)\b.* into\b)|(?<!\p{L})(?<!не )(?:превра(?:щу|тим)|убью|убь[её]м|перебью|прикончу|зарежу|сожгу|сожж[её]м|уничтож(?:у|им)|истреблю|сотру|разруш(?:у|им)|накажу|покараю|прокляну)(?!\p{L})/iu;
export const threatens = (words: string): boolean => THREAT.test(words);
/** A question about the other person. The answer tells of them. */
const YOU = /\b(?:you|your|yours)\b|(?<!\p{L})(?:ты|теб[еяю]|тобой|тво\p{L}+|вы|вас|вам|ваш\p{L}*)(?!\p{L})/iu;
const letters = (s: string): number => s.match(/\p{L}+/gu)?.length ?? 0;
export const binds = (words: string): boolean => OATH.test(words) || WILL.test(words);
/** How much there is to keep in a line that passed between two people, from 0 to 1. A greeting leaves little, a promise much. */
export function worth(words: string): number {
  if (THREAT.test(words)) return 0.8; if (NAMING.test(words)) return 0.7; if (OATH.test(words)) return 0.8; if (WILL.test(words)) return 0.68;
  if (FATE.test(words)) return 0.66; return SELF.test(words) && letters(words) > 2 ? 0.55 : letters(words) < 3 ? 0.15 : ASKS.test(words) || /\?/.test(words) ? 0.42 : 0.32;
}

const clip = (s: string, max: number): string => (s.length > max ? s.slice(0, max).replace(/\s+\S*$/, '') + '…' : s);
const topics = (words: string): string[] => [...new Set(words.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3))].slice(0, 14);
/** The memory of one line, made for either side. A question and its answer are kept as one, since neither says much without the other. */
export function keepLine(w: World, p: Person, q: Person, words: string, mine: boolean, o: { certainty?: number; visitor?: boolean } = {}): void {
  spoke(w, p, q, words, mine, THREAT.test(words)); const { now } = w, /* Whoever has only heard somebody beside them has seen nobody. */ name = !p.knows[q.id] && p.heard.findLast((h) => h.from === q.id)?.voice ? 'the voice beside me' : w.nameFor(p, q), asked = lastOf(w, p, q.id), open = asked && asked.mine !== mine && now - asked.m.t < 5 * MINUTE && /\?/.test(asked.words) ? asked : undefined, said = clip(words, 420);
  // The same words twice within a breath are one thing said, not two.
  if (asked && asked.mine === mine && now - asked.m.t < 20 * SECOND && asked.words === said) { asked.m.t = now; w.store.touch('memory', asked.m.id); return; }
  const text = open ? (mine ? cap(name) + ' asked me "' + clip(open.words, 170) + '" and I said: "' + said + '"' : 'I asked ' + name + ' "' + clip(open.words, 170) + '" and they said: "' + said + '"')
    : mine ? 'I ' + (/\?/.test(words) ? 'asked ' + name : 'said to ' + name) + ': "' + said + '"' : cap(name) + (/\?/.test(words) ? ' asked me' : ' said to me') + ': "' + said + '"';
  const salience = Math.min(0.85, Math.max(worth(words) + (mine && SELF.test(words) && letters(words) > 2 ? 0.08 : 0), open ? (YOU.test(open.words) ? 0.52 : 0.42) : 0) + (o.visitor ? 0.05 : 0));
  if (open) w.store.drop('memory', open.m.id);
  w.remember(p, text, { source: mine ? 'lived' : 'told', salience, certainty: o.certainty ?? 0.95, cues: [q.id, p.knows[q.id] ?? '', ...(binds(words) ? ['promise'] : []), ...topics((open?.words ?? '') + ' ' + words)].filter(Boolean) });
}
const FORM = /^(?:(I) (?:said to|asked)|.{1,90}? (?:said to|asked) me)(?: [^:"]{1,90})?: "([^]*)"$/;
/** The last single line that passed between the two, if nothing has been made of it yet. */
function lastOf(w: World, p: Person, who: Id): { m: Memory; mine: boolean; words: string } | undefined {
  const all = w.store.recall.get(p.id) ?? [];
  for (let i = all.length - 1; i >= 0 && i > all.length - 12; i--) { const m = all[i]!; if (!m.cues.includes(who)) continue; const f = FORM.exec(m.text); /* What they did in between is no line of the talk. */ if (!f && m.kind === 'episode') continue; return f ? { m, mine: !!f[1], words: f[2]! } : undefined; }
  return undefined;
}
/** Memories of lines that are still in the ear and need not come to mind as well. */
export function stillHeard(w: World, p: Person): (m: MemoryItem) => boolean { const by = new Map<number, Set<Id>>(); for (const h of audible(w, p)) { const s = by.get(h.t) ?? new Set(); s.add(other(p, h) ?? h.from); by.set(h.t, s); } return (m) => { const s = by.get(m.t); return !!s && m.cues.some((c) => s.has(c)); }; }

/** Somebody got a name. What they said before was said by the same person. */
export function learnName(w: World, p: Person, q: Person, name: string): void {
  known(w, p, q); if (p.knows[q.id] === name) return; { const m = metOf(w, p, q.id); if (m?.nameless) m.nameless = undefined; } if (p.met?.[q.id] !== undefined) meet(w, p, q.id); const before = w.nameFor(p, q), old = p.knows[q.id]; p.knows[q.id] = name; w.touch(p); if (old) return; const now = w.nameFor(p, q), looks = new RegExp(before.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  for (const m of w.store.recall.get(p.id) ?? []) if (m.cues.includes(q.id)) { const at = m.text.indexOf('"'), head = at < 0 ? m.text : m.text.slice(0, at); if (!looks.test(head)) continue; m.text = cap(head.replace(looks, () => now)) + (at < 0 ? '' : m.text.slice(at)); m.cues.push(name.toLowerCase()); w.store.touch('memory', m.id); }
  const mood = p.soul?.mood; if (mood && looks.test(mood.why)) mood.why = mood.why.replace(looks, () => now); for (const x of p.soul?.marks ?? []) if (x.who === q.id && looks.test(x.text)) x.text = x.text.replace(looks, () => now);
}
/** Words somebody spoke before their own words were remembered. */
export function putBack(w: World, p: Person, q: Person, words: string, t: number): void {
  const text = 'I ' + (/\?/.test(words) ? 'asked ' : 'said to ') + w.nameFor(p, q) + ': "' + clip(words, 420) + '"';
  w.store.put('memory', { id: newId('mm'), person: p.id, when: '', t, text, kind: 'episode', source: 'lived', certainty: 0.9, salience: worth(words), cues: [q.id, (p.knows[q.id] ?? '').toLowerCase(), ...(binds(words) ? ['promise'] : []), ...topics(words)].filter(Boolean) } satisfies Memory);
}
/** Words with a capital that follow "I am" and are no name. */
const NO_NAME = /^(?:I|Not|Sorry|Here|From|The|Вас|Вам|Вами|Тебя|Тебе|Не|Из|Там|Тут|Здесь|Уже|Просто|Тоже)$/;
/** The name somebody gives for themselves. */
export function givenName(words: string): string | undefined {
  const plain = /(?:my name is|call me|меня зовут|зови(?:те)? меня)\s+(\p{L}[\p{L}'-]{1,20})/iu.exec(words)?.[1]; if (plain) return plain[0]!.toUpperCase() + plain.slice(1);
  for (const m of words.matchAll(/(?:\b[Ii] am|\b[Ii]['’]m|(?<!\p{L})[Яя])(?: —| -)? (\p{Lu}[\p{L}'-]{2,20})/gu)) if (!NO_NAME.test(m[1]!)) return m[1]; return undefined;
}

// ------------------------------------------------------------ fading
/** How present a memory still is. A trifle halves within a day, what weighs most only over many years. */
const present = (m: MemoryItem, now: number, keeps = 1): number => m.salience * 0.5 ** (Math.max(0, now - m.t) / (keeps * 0.25 * 2 ** (11 * m.salience) * DAY));
const FULL = 420, LEAN = 360;
/** An overfull memory lets go of what is least present by now. What one can do, holds with or was given to keep stays. */
export function letGo(w: World, p: Person): void {
  const all = w.store.recall.get(p.id) ?? [], keeps = keepsOf(p); if (all.length <= FULL * keeps) return; const now = w.now;
  for (const m of all.filter((x) => (x.kind === 'episode' || x.kind === 'note' || x.kind === 'summary') && !x.kept).map((m) => ({ m, n: MEMORY.on ? m.salience * leftOf(w, p, m) : present(m, now, keeps) })).sort((a, b) => a.n - b.n).slice(0, all.length - Math.round(LEAN * keeps))) w.store.drop('memory', m.m.id);
}
/** What one night settles: whatever is older than the day, but for what weighs too much to be put into other words. */
export const settles = (w: World, all: Memory[]): Memory[] => all.filter((x) => (x.kind === 'episode' || x.kind === 'note') && x.salience < 0.8 && !x.kept && !x.bound && w.now - x.t > 14 * HOUR);
/** What sleep passed over grows fainter and goes when it is faint already. Whatever binds somebody or weighs much stays as it is. */
export function passedOver(w: World, m: Memory): void {
  if (m.cues.includes('promise') || m.source !== 'read' && m.salience >= 0.55) return; if (m.salience < 0.36) { w.store.drop('memory', m.id); return; }
  m.salience *= 0.75; w.store.touch('memory', m.id);
}
/** What a summary takes over from the memories it was made of: with whom, whether somebody bound themselves, and whether it was only told. */
export function inherit(w: World, from: Memory[], cues: string[], salience: number): Pick<Memory, 'source' | 'cues' | 'salience'> {
  const kept = [...new Set(from.flatMap((m) => m.cues.filter((c) => c === 'promise' || !!w.person(c))))];
  return { source: from.length && from.every((m) => m.source === 'told') ? 'told' : 'lived', cues: [...new Set([...kept, ...cues])], salience: Math.max(salience, ...from.filter((m) => m.cues.includes('promise')).map((m) => m.salience)) };
}
