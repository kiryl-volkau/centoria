// What somebody of the Russian village perceives, knows and remembers, in Russian. The record and everything the world decides by
// stay in English. Only here, on the way to a mind, a sentence changes its language: first by the exact lines that the page has too,
// then by what was translated once and kept. Whatever is still missing goes to the translator and stays as it is until it comes.
import type { ActionSpec, Book, Identity, MemoryItem, Observation, Seen } from '../shared/mind.ts';
import { circles, line } from '../client/src/ui/ru/lines.ts';
import { keyOf, missed, remember, take, type Sort, ask } from '../client/src/ui/ru/free.ts';
import { agoRu, inner, meansOf } from '../client/src/ui/ru/inner.ts';
import { russian } from '../client/src/ui/phrases.ts';
import { sound } from '../client/src/ui/ru/sound.ts';
import { sighted } from '../client/src/ui/ru/looks.ts';
import { many } from '../client/src/ui/ru/noun.ts';
import { anybody, chart, looks, meet, met, thing, trade, type Sex } from '../client/src/ui/ru/things.ts';
import { dimIn, eventIn, past, taleIn, whenIn } from '../client/src/ui/ru/past.ts';
import { thou } from '../client/src/ui/ru/thou.ts';
import { deskRussian, deskStep } from './deskwords.ts';
import { fullName } from './names.ts';
import { bare, passages } from '../client/src/ui/ru/wanted.ts';
import type { Edition, Person } from './state.ts';
import type { Words } from './words.ts';
import type { World } from './world.ts';

let words: Words | undefined;
/** The one store of translations of this world. */
export const translator = (x: Words): void => { words = x; };
const CYRILLIC = /\p{Script=Cyrillic}/u, LATIN = /[a-z]/i;
/** What somebody longs for, told by their own Russian words. The kinds are those of soul.ts. */
export const LONGING: [string, RegExp][] = [
  ['bridge', /обе(?:их|ими)? (?:берег|деревн|остров)|между .{2,24} и .{2,24}(?:мир|дружб)/i], ['raise', /вырастить|вырастет|выраст(?:ит|ут)|мо(?:его|ему|ей) (?:реб[её]н|сын|доч)/i], ['family', /семь[яеию]|под одной крышей|все вместе|мо(?:и|их|им) (?:родны|дет|близк)/i],
  ['settle', /простить|прощени|помирить|примир/i], ['song', /песн|петь|музык|смея|смех/i], ['holy', /молитв|молить|бог|свят|Книг[аеиу](?!\p{L})/u], ['beast', /собак|коз[аыу]|кошк|куриц|животн|звер/i], ['grow', /посадить|вырастить дерев|сад(?!\p{L}{3})|огород/iu],
  ['keep', /записать|запис(?:ь|ыва)|пока (?:они|он|она) (?:жив|помн)|не (?:пропал|забыл)|истории (?:стар|наш)/i], ['known', /помнили|запомнили|мо[её] имя|обо мне/i], ['beyond', /за мор|за вод|уплыть|доплыть|другой берег|другом берегу|далеко|горизонт|путешеств/i],
  ['lasting', /простоит|останется|пережив[её]т|после меня|на века|надолго/i], ['best', /лучш|мастер|научиться|умение/i], ['plenty', /голод|хватало|вдоволь|запас/i], ['respect', /уваж|слушали|считались|всерь[её]з/i], ['quiet', /поко[йея]|тишин|в одиночестве|один на один|никто не (?:трога|меша)/i],
  ['loved', /люби|любов|друг(?!\p{L})|друга|подруг/iu], ['why', /понять|узнать|почему|зачем|правд/i], ['needed', /нуж(?:ен|на|ны)|полез|помога|помочь/i], ['own', /сво(?:й|ей|его) (?:дом|дорог|путь|хозя)|сам(?:а)? реш|свобод|никого не спрашива/i],
];
const known = new WeakMap<World, { people: number; groups: number; named: string }>();
/** Who is a man and who a woman, what the places and groups are called. Asked for before every use, done only when somebody new has a name. */
function acquaint(w: World): void {
  const { person, group } = w.store.t, had = known.get(w); let last = ''; for (const p of person.values()) if (!p.visitor) last = p.id + fullName(p);
  if (had && had.people === person.size && had.groups === group.size && had.named === last) return; known.set(w, { people: person.size, groups: group.size, named: last });
  meet([...person.values()].filter((p) => !p.visitor).map((p) => [p.id, fullName(p), !!p.bears] as const)); chart(w.store.meta.sites.map((s) => s.label)); circles([...group.values()].map((g) => g.name)); if (words) remember(words.names().words); kept.clear();
}
const kept = new Map<string, string>();
/** Finds the words, and asks once more when the store had what was missing. */
function settle(way: () => string | undefined): string | undefined {
  let out = way(); for (let i = 0; out === undefined && i < 3; i++) { const l = take(); if (!l.length) return undefined; const got = words?.want(l).words ?? [], have: Record<string, string> = {}; l.forEach((x, k) => { const s = got[k]; if (s) have[keyOf(x)] = s; }); if (!Object.keys(have).length) return undefined; remember(have); out = way(); }
  take(); return out;
}
/** The first way that knows it. One that only waits for a word ends the search, for the others would say it worse. */
const first = (...ways: (() => string | undefined)[]): string | undefined => { for (const f of ways) { const before = missed(), got = f(); if (got !== undefined) return got; if (missed() !== before) return undefined; } return undefined; };
export type Said = 'line' | 'name' | 'memory' | 'words';
/** One English phrase of the world as this person would have it. undefined while a part of it is not known. */
export function inRussian(w: World, p: Pick<Person, 'bears'>, en: string, as: Said = 'line'): string | undefined {
  const s = en.trim(); if (!s || !LATIN.test(s)) return en; acquaint(w); const me: Sex = p.bears ? 'f' : 'm', key = as + me + s, had = kept.get(key); if (had !== undefined) return had;
  if (as === 'memory') { const own = eventIn(s, me, (x) => inRussian(w, p, x, 'memory')) ?? taleIn(s, me) ?? dimIn(s, me, (x) => inRussian(w, p, x, 'memory')); if (own !== undefined) return own; }
  // What people said or wrote in Russian stands in it as it is. A sentence that is Russian altogether needs nothing.
  if (CYRILLIC.test(s) && !/[a-z]{2,} [a-z]{2,}/i.test(s.replace(/"[^"]*"|‘[^’]*’|«[^»]*»/g, ''))) { const out = s.replace(/[A-Z][a-z]+(?:-[a-z]+)*/g, (x) => sound(x)); return out; }
  // Nobody gets to know from their own memory what they could not read.
  const shut = /^(?:I looked at (.+?)\. )?I could not understand the writing: "/s.exec(s); if (shut) { const x = shut[1] ? settle(() => thing(shut[1]!)?.a) : undefined; return (shut[1] ? (me === 'f' ? 'Я посмотрела на ' : 'Я посмотрел на ') + (x ?? shut[1]) + '. ' : '') + (me === 'f' ? 'Понять написанное я не смогла.' : 'Понять написанное я не смог.'); }
  const sight = as === 'name' ? undefined : sighted(s, (x) => anybody(x), agoRu, me); if (sight !== undefined) { kept.set(key, sight); return sight; }
  const step = as === 'name' ? undefined : deskStep(s, me === 'f', (n) => anybody(n)?.d ?? sound(n)); if (step) return step;
  const rest = (x: string): string | undefined => ask(x, 'say', me), sort: Sort = as === 'name' ? 'name' : 'say';
  const out = settle(() => as === 'memory' ? first(() => line(s, { me }), () => ask(s, 'say', me)) : as === 'words' ? ask(s, 'say', me) : first(() => inner(s, me, rest, (x) => line(x, { thou: me })), () => as === 'name' ? (looks(s) ?? anybody(s) ?? thing(s))?.n : undefined, () => line(s, { thou: me }), () => { const x = russian(s); return x ? thou(x, me) : undefined; }, () => anybody(s)?.n, () => thing(s)?.n, () => ask(s, sort, me)));
  if (out !== undefined) { if (kept.size > 20_000) kept.clear(); kept.set(key, out); } return out;
}

const LINES_SAID: Record<string, string> = { guest: 'гость', someone: 'кто-то', member: 'участник', founder: 'основатель', 'For whoever comes after me': 'Тому, кто придёт после меня' };
/** What somebody has in the other language, as they would put it in this one. It stays as it is until somebody has found the words. */
export function putInto(w: World, lang: string, text: string): string { const n = w.language.natural(lang); return !n ? w.language.render(lang, text) : n === 'en' ? (CYRILLIC.test(text) ? words?.english(text) ?? text : text) : w.language.render(lang, text); }
/** Somebody by name alone, as at the end of a letter. "Before the first morning there was no land" is built the same way, so it has to be a person who has lived here. */
const whoIs = (s: string): ReturnType<typeof anybody> => { const m = /^(\p{Lu}[\p{L}-]+)(?: the [a-z ]+| of \p{Lu}\p{L}+)?$/u.exec(s); return m && (met(s) || met(m[1]!)) ? anybody(s) : undefined; };
/** What the engine itself puts on paper: annals, manuals, letters made of memories. Every sentence of it has its exact Russian. */
function composed(text: string, by?: Sex): string | undefined {
  const l = text.match(/[^.!?]+[.!?]+["”’]?\s*|[^.!?]+$/g); if (!l) return undefined; const signed = whoIs(l.at(-1)!.trim().replace(/\.$/, '')), me: Sex = by ?? (signed?.kind === 'f' ? 'f' : 'm'); let out = '';
  for (const x of l) { const s = x.trim(), gap = x.slice(x.trimEnd().length), ru = CYRILLIC.test(s) || !LATIN.test(s) ? s : sentence(s, me); if (ru === undefined) return undefined; out += ru + (/[.!?]["”’]?$/.test(s) && !/[.!?…»]$/.test(ru) ? '.' : '') + gap; }
  return out;
}
const PLAINLY: Record<string, string> = { 'No child was born.': 'Детей не родилось.', 'Nobody died.': 'Никто не умер.', 'One person lives here.': 'Здесь живёт один человек.', 'Nobody else here can do it now.': 'Больше здесь этого никто не умеет.' };
function sentence(s: string, me: Sex): string | undefined {
  const hit = PLAINLY[s] ?? LINES_SAID[s]; if (hit) return hit; let m: RegExpExecArray | null;
  if ((m = /^Year (\d+) in (.+?)\.?$/.exec(s))) return 'Год ' + m[1] + ', ' + sound(m[2]!) + (s.endsWith('.') ? '.' : '');
  if ((m = /^Born: (.+)\.$/.exec(s))) return 'Родились: ' + m[1]!.split(', ').map((x) => anybody(x)?.n ?? sound(x)).join(', ') + '.';
  if ((m = /^(\d+) people live here\.$/.exec(s))) { const n = Number(m[1]); return 'Здесь ' + (n % 10 === 1 && n % 100 !== 11 ? 'живёт' : 'живут') + ' ' + many(n, 'человек', 'человека', 'человек').replace(/^/, n + ' ') + '.'; }
  if ((m = /^How to (.+?)(\.?)$/.exec(s))) { const x = inner('You know how to ' + m[1] + '.', me)?.replace(/^Ты умеешь /, '').replace(/\.$/, ''); return x && 'Как ' + x + m[2]; }
  const by = s.endsWith('.') ? whoIs(s.slice(0, -1)) : undefined; if (by) return by.n + '.';
  return settle(() => first(() => line(s, { me }), () => line(s.replace(/\.$/, ''), { me })));
}
/** The Russian a mind of the Russian village has before it for a text of the record, as far as it is known already. */
export const versionOf = (en: string): string | undefined => { if (CYRILLIC.test(en)) return en; const got = words?.want([{ text: en, sort: 'say' }]).words[0]; return got ?? undefined; };
/** A text of the Russian village from the time before stands in English until somebody opens it. Each passage changes as soon as it is known, and once all of them are, the page itself does. */
export function ripen(w: World, e: Edition): string {
  const base = w.store.t.edition.get(e.basedOn ?? ''), on = !!base && e.surface.startsWith(base.surface); if (on) ripen(w, base);
  if (w.language.natural(e.lang) !== 'ru' || !/[a-z]{2}/i.test(e.surface)) return e.surface; acquaint(w);
  // What somebody added below a page of the other village is theirs, the page is not.
  const start = on && w.language.natural(base.lang) !== 'ru' ? base.surface.length : 0, pieces = passages(e.surface.slice(start)).map((x) => ({ x, b: bare(x) })), todo = pieces.filter(({ b }) => /[a-z]/i.test(b[1]) && !CYRILLIC.test(b[1])), sex: Sex | undefined = e.authorId ? (w.person(e.authorId)?.bears ? 'f' : 'm') : undefined, exact = todo.map(({ b }) => composed(b[1], sex)), open = todo.filter((_x, i) => exact[i] === undefined), asked = words?.want(open.map(({ b }) => ({ text: b[1], sort: 'say' }))).words ?? [], got = todo.map((x, i) => exact[i] ?? asked[open.indexOf(x)]); let left = 0;
  const text = pieces.map((p) => { const k = todo.indexOf(p); if (k < 0) return p.x; const ru = got[k]; if (!ru) { left++; return p.x; } return p.b[0] + ru + p.b[2]; }).join('');
  const old = e.surface, next = old.slice(0, start) + text; if (left || next === old) return next;
  const put = (x: Edition, s: string): void => { const was = x.surface; x.surface = s; w.store.touch('edition', x.id); for (const y of w.store.t.edition.values()) if (y.basedOn === x.id && y !== x && y.surface.startsWith(was)) put(y, s + y.surface.slice(was.length)); };
  put(e, next); return next;
}
/** The same line for the ear. null while somebody is still looking for the words: nobody in the Russian village says it in English meanwhile. */
export function aloud(w: World, surface: string): string | null { if (CYRILLIC.test(surface) || !/[a-z]{2}/i.test(surface)) return surface; acquaint(w); return spoken(surface) ?? (words && !words.off ? null : surface); }
/** A line of the engine that somebody says or writes in Russian. undefined for whatever people have yet to put into words themselves. */
export function spoken(en: string): string | undefined {
  const s = en.trim(), hit = LINES_SAID[s] ?? deskRussian(s); if (hit) return hit; const by = whoIs(s); if (by) return by.n;
  const made = composed(s); if (made !== undefined) return made;
  const m = /^(?:Here lies )?(.+?)\. Born in the year (\d+), died in the year (\d+)\.(?: (.+))?$/s.exec(s), q = m && anybody(m[1]!); if (q) return `${s.startsWith('Here lies') ? 'Здесь лежит ' : ''}${q.n}. ${q.kind === 'f' ? 'Родилась' : 'Родился'} в ${m![2]} году, ${q.kind === 'f' ? 'умерла' : 'умер'} в ${m![3]} году.` + (m![4] ? ' ' + (settle(() => ask(m![4]!, 'say')) ?? m![4]) : '');
  return settle(() => ask(s, s.length < 40 && !/[.!?]$/.test(s) ? 'name' : 'say'));
}

const WAYS: Record<string, string> = { walk: 'шагом', run: 'бегом', swim: 'вплавь', onto: 'встать на это', launch: 'сперва на воду', lead: 'вести за собой', whisper: 'шёпотом', normal: 'обычным голосом', shout: 'криком', on: 'на', in: 'внутрь', beside: 'рядом', across: 'поперёк', gentle: 'мягко', firm: 'твёрдо', hard: 'сильно', along: 'вдоль', thin: 'тонко', round: 'круглой', flat: 'плоской', hollow: 'полой', pointed: 'острой', lash: 'связать', pin: 'штифтами', pivot: 'на оси', household: 'жить одним домом', child: 'ребёнок', care: 'забота о ребёнке', trade: 'обмен', other: 'другое', agree: 'согласиться', decline: 'отказаться', open: 'открытая', private: 'закрытая', air: 'воздух', heat: 'тепло', cold: 'холод', bond: 'связь', echo: 'эхо', warn: 'только пригрозить', 'hold back': 'вполсилы', full: 'всерьёз', chase: 'догонялки', hide: 'прятки', dance: 'танцы', pretend: 'понарошку', splash: 'плескаться', softly: 'тихо', aloud: 'вслух, в полный голос', silent: 'про себя', firing: 'обжиг', rope: 'верёвка', marker: 'метка', 'dried food': 'сушёные припасы', hands: 'голые руки', pupil: 'в ученики', proof: 'на звание мастера', duel: 'поединок', squire: 'в оруженосцы', accolade: 'посвятить в рыцари', order: 'рыцарский орден', blow: 'с оружием', 'ring coat': 'кольчуга', 'plate armour': 'железные латы' };
/** Everything a mind of the Russian village is shown. The marks, the verbs and the manners stay what they are, with their meaning beside them. */
const told = (allowed: ActionSpec[], me: Sex, say: (s: string) => string): ActionSpec[] => allowed.map((a) => ({ ...a, means: meansOf(a.verb, me, a.means) ?? say(a.means), ...(a.manners ? { manners: a.manners.map((m) => { const x = WAYS[m] ?? thing(m)?.n; take(); return x ? `${m} (${x})` : m; }) } : {}) }));
/** What anybody could ever do, in Russian. */
export const bookFor = (w: World, p: Person, b: Book): Book => { const say = (s: string): string => inRussian(w, p, s) ?? s; return { allowed: told(b.allowed, p.bears ? 'f' : 'm', say), pursuits: b.pursuits.map((x) => ({ name: x.name, means: say(x.means) })) }; };
const selfIn = (p: Person, i: Identity, say: (s: string) => string): Identity => ({ ...i, name: p.named ? sound(p.name) : 'ребёнок, у которого ещё нет имени', age: say(i.age), dispositions: i.dispositions.map((x) => say(x)), ...(i.self ? { self: i.self.map((x) => say(x)) } : {}), life: [...i.life.filter((x) => !HANDY.test(x)).map((x) => say(x)), ...handy(i.life, say)] });
const keptIn = (w: World, p: Person, l: MemoryItem[]): MemoryItem[] => l.map((m) => ({ ...m, when: agoRu(m.when) ?? whenIn(m.when) ?? inRussian(w, p, m.when) ?? m.when, text: inRussian(w, p, m.text, 'memory') ?? m.text }));
/** What settles during sleep, for a mind of the Russian village. */
export const shownNight = (w: World, p: Person, i: Identity, memories: MemoryItem[]): { identity: Identity; memories: MemoryItem[] } => ({ identity: selfIn(p, i, (s) => inRussian(w, p, s) ?? s), memories: keptIn(w, p, memories) });
export function shown(w: World, p: Person, i: Identity, o: Observation, recall: MemoryItem[]): { identity: Identity; observation: Observation; recall: MemoryItem[] } {
  const say = (s: string, as?: Said): string => inRussian(w, p, s, as) ?? s, seen = <T extends Seen>(x: T): T => ({ ...x, what: say(x.what, 'name'), where: say(x.where), ...(x.signs ? { signs: x.signs.map((s) => say(s)) } : {}) }), ago = (s: string): string => agoRu(s) ?? say(s);
  // Letters and posts from the time before are still English on the screen. Addresses and programs stay as they are.
  const page = (s: string): string => s.split('\n').map((l) => (CYRILLIC.test(l) || !LATIN.test(l) || /[{}<>;=$]|\/\w|\.\w/.test(l) ? l : deskRussian(l) ?? (l.trim().split(' ').length > 2 ? say(l, 'words') : l))).join('\n');
  // Whoever has no Russian line for a detail names it in English at worst, never in a sound without sense.
  const name = (s: string): string => inRussian(w, p, s, 'name') ?? s, me: Sex = p.bears ? 'f' : 'm';
  return {
    identity: selfIn(p, i, say),
    observation: {
      ...o, now: { time: say(o.now.time), weather: o.now.weather.map((x) => say(x)), place: say(o.now.place) },
      body: { sensations: o.body.sensations.map((x) => say(x)), posture: POSTURES[o.body.posture]?.[p.bears ? 1 : 0] ?? say(o.body.posture), holding: o.body.holding.map(seen), carryingRoom: say(o.body.carryingRoom) },
      people: o.people.map((q) => ({ ...seen(q), doing: say(q.doing), ...(q.knownAs ? { knownAs: name(q.knownAs) } : {}), ...(q.relation ? { relation: q.relation.split(/, (?=shares a household|child of)/).map((x) => trade(x, /\b(?:woman|girl)\b/.test(q.what) ? 'f' : 'm')?.n ?? say(x)).join(', ') } : {}), ...(q.tie ? { tie: say(q.tie) } : {}), ...(q.past ? { past: q.past.map((x) => past(x, me) ?? say(x)) } : {}) })), things: o.things.map(seen), surroundings: o.surroundings.map(seen), knownPlaces: o.knownPlaces.map((x) => ({ ...x, name: name(x.name), where: facts(x.where, say) })),
      heard: o.heard.map((h) => ({ ...h, from: h.from === 'you' ? 'ты' : h.from.startsWith('a voice beside you') ? 'голос рядом с тобой, а там никого' : name(h.from), ...(h.to ? { to: settle(() => (looks(h.to!) ?? anybody(h.to!))?.d) ?? name(h.to) } : {}), ago: ago(h.ago) })), since: o.since.map((x) => say(x)), outcome: o.outcome.map((x) => outcome(x, say)), offers: o.offers.map((x) => ({ ...x, from: name(x.from), what: say(x.what) })),
      ...(o.aim ? { aim: say(o.aim, 'words') } : {}), ...(o.busyWith ? { busyWith: say(o.busyWith) } : {}), pursuits: o.pursuits.map((x) => ({ name: x.name, means: say(x.means) })), ...(o.reading ? { reading: { ...o.reading, what: say(o.reading.what, 'name') } } : {}),
      ...(o.screen ? { screen: { ...o.screen, text: page(o.screen.text), elements: o.screen.elements.map((e) => ({ ...e, label: page(e.label) })), ...(o.screen.title ? { title: page(o.screen.title) } : {}), ...(o.screen.tried ? { tried: o.screen.tried.map((x) => say(x)) } : {}) } } : {}),
      allowed: told(o.allowed, me, say),
    },
    recall: keptIn(w, p, recall),
  };
}
const HANDY = /^You are practised at (.+)\.$/;
/** What the hands can do, in one line. */
const handy = (life: string[], say: (s: string) => string): string[] => { const l = life.filter((x) => HANDY.test(x)).map((x) => say(x).replace(/^Рука у тебя набита: /, '').replace(/\.$/, '')); return l.length ? ['Рука у тебя набита: ' + l.join(', ') + '.'] : []; };
const POSTURES: Record<string, [string, string]> = { standing: ['ты стоишь', 'ты стоишь'], sitting: ['ты сидишь', 'ты сидишь'], crouching: ['ты сидишь на корточках', 'ты сидишь на корточках'], 'lying down': ['ты лежишь', 'ты лежишь'], 'afloat in the water': ['ты держишься на воде', 'ты держишься на воде'], collapsed: ['ты лежишь без сил', 'ты лежишь без сил'], 'being carried': ['тебя несут', 'тебя несут'] };
const LAST = 'What you did last: ';
/** What is known of a place, fact by fact, so that a changed distance does not make the whole line new. */
const facts = (s: string, say: (s: string) => string): string => s.split(/(?<=[:;]) /).map((x) => { const end = /[:;]$/.exec(x)?.[0] ?? ''; return say(end ? x.slice(0, -1) : x) + end; }).join(' ');
/** "take: Someone is holding it." The verb is a mark, what came of it is a sentence. */
const outcome = (s: string, say: (s: string) => string): string => { if (s.startsWith(LAST)) return 'Твои последние дела: ' + s.slice(LAST.length).replace(/\.$/, '').split('; ').map((x) => { const d = /^(.+) \((?:(\d+) times, last )?([^()]+)\)$/s.exec(x); return d ? say(d[1]!).replace(/^Ты /, 'ты ') + ' (' + (d[2] ? d[2] + ' ' + many(Number(d[2]), 'раз', 'раза', 'раз') + ', в последний раз ' : '') + (agoRu(d[3]!) ?? say(d[3]!)) + ')' : say(x); }).join('; ') + '.'; const m = /^([a-z][a-z ]*): (.+)$/s.exec(s); return m ? m[1]!.replaceAll(' ', '_') + ': ' + say(m[2]!) : say(s); };
