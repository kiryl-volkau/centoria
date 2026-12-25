// Every sentence the world writes by itself, in English as it stands in the record and in Russian.
// In braces stand the parts. On the English side the letter says what a part is, on the Russian side comes what happens to it:
// {p.a} puts it into a case, {p~взял} makes a verb fit whoever did it, {p:сам|сама|сами} picks a word by gender, {n:час|часа|часов} by number.
import { ask, either, missed } from './free.ts';
import { many, past, type Case, type Kind, type Noun } from './noun.ts';
import { sound } from './sound.ts';
import { anybody, at, cause, from, inside, ME, office, OWN, person, place, region, sexOf, skill, thing, to, trade, YOU, type Sex } from './things.ts';
import { LINES } from './templates.ts';
import { LOOSE } from '../../../../shared/looks.ts';
import { FOLLOWS, sighted } from './looks.ts';
import { THOU, thou } from './thou.ts';
import { QUARRELS } from './quarrels.ts';
import { RANKS } from './ranks.ts';
import { MONIES, accusativeOf, bartered, dealt, signRu } from './money.ts';
import { BUILT } from './built.ts';
import { SKILLED } from './skilled.ts';
import { DEAD } from './dead.ts';
import { PEOPLED } from './peoples.ts';
import { GIVEN } from './given.ts';
import { DIVINE } from './divine.ts';
import { TURNED } from './turned.ts';
import { BEASTLY, BELOW } from './below.ts';
import { DUG } from './delve.ts';
import { ANIMALS_RU, ways } from './animals.ts';
import { HOUSED } from './rooms.ts';
import { STRANGELY } from './strange.ts';
import { SUNG, TUNE, tune } from './sung.ts';
import { russian } from '../phrases.ts';

export interface About { /** Whose memory this is. */ me?: Sex | undefined; /** The people of the entry, for names that several bear. */ people?: readonly { id: string; name: string }[] | undefined; /** Who wrote or thought it. */ by?: Sex; /** Somebody of the village is told this, not the reader of the page. */ thou?: Sex }

type Part = { noun: Noun } | { text: string } | { n: number; text: string };
/** What each letter may stand for in English. */
const NAME = "(?!(?:The|An|It|You|Your|My|We|One|There|This|That|What|Where|When|Something|Nothing|Nobody|Somebody|Everybody|Everything|Children|Lightning)(?![\\p{L}’'-]))\\p{Lu}[\\p{L}’'-]+(?: the [a-z]+(?:-haired)?(?: keeper| of records)?| of \\p{Lu}\\p{L}+(?: \\p{Lu}\\p{L}+)?)?";
/** With a body of its own, as server/form.ts words it. */
const CREATURE = `(?:[Aa]n?|[Tt]he) (?:small |huge )?(?:gaunt|hulking|four-legged) [a-z]+ creature(?: with [a-z ,]+? eyes)?(?:, (?:taller than any man|as tall as a house))?(?: that was ${NAME})?`;
const WHO = `(?:${BEASTLY}|${CREATURE}|[Cc]hild of ${NAME}(?: and ${NAME})?|${NAME}|${LOOSE}|(?:[Aa]n?|[Tt]he) (?:tall still figure of grey stone and cloth|small pale creature|grey figure|figure of light|baby|child without a name|child who has no name yet|(?:young |old |broad-shouldered )?(?:long-eared |stocky |tusked )?(?:person|woman|man|girl|boy|child|baby)|(?:wild )?(?:hen|goat|cat|dog)(?: ${NAME})?|goat kid|kid goat|chick|kitten|puppy|visitor)|[Ss]ome(?:body|one)(?: unseen)?|[Yy]ou|[Nn]obody)`;
/** A name is no sentence. */
const NAMED = '(?:"[^"]*"|(?![.!?:] ).)+?';
const NUMBER = '\\d+(?:[.,]\\d+)?';
const FORMS: Record<string, string> = { p: WHO, q: WHO, r: WHO, P: `${WHO}(?:(?:,? and |, )${WHO})*`, n: NUMBER, m: NUMBER, k: NUMBER, w: '(?:within reach|(?:about )?\\d+ steps? away(?: to the [a-z-]+)?)', a: 'out in the open|in .+?', G: '(?:north|south)(?:-(?:east|west))?|east|west', j: '[a-z ]+?', i: '[a-z ]+?', h: '\\d+ portions? of .+?', b: NAME, K: `${TUNE}(?: by ${WHO})?` };

const DEGREE: Record<string, string> = { bronze: 'бронзовый', silver: 'серебряный', gold: 'золотой', legendary: 'легендарный' };
const TOWARDS: Record<string, string> = { north: 'северу', south: 'югу', east: 'востоку', west: 'западу', 'north-east': 'северо-востоку', 'north-west': 'северо-западу', 'south-east': 'юго-востоку', 'south-west': 'юго-западу' };
const OFFERS: Record<string, string> = { household: 'жить одним домом', child: 'завести ребёнка', care: 'вместе заботиться о ребёнке', trade: 'обмен', membership: 'вступить в общину', member: 'вступить в общину', group: 'вступить в общину', join: 'вступить в общину', words: 'уговор', other: 'уговор', agreement: 'уговор', 'to share a household': 'жить одним домом', 'to have a child together': 'завести вместе ребёнка', 'to share the care of a child': 'вместе заботиться о ребёнке', 'a trade': 'обмен',
  service: 'служба или земля в работу', plea: 'просьба о послаблении', loan: 'еда в долг', 'to work for your house for food and a roof': 'работать в чужом доме за еду и кров', 'food and a roof if you work for their house': 'еда и кров за работу в доме', 'to work your ground for a share of the crop': 'обрабатывать чужую землю за часть урожая', 'their ground to work, for a share of the crop': 'своя земля в работу за часть урожая', 'to swear to stand by you with arms': 'поклясться стоять за другого с оружием', 'food, honour and protection if you swear to stand by them with arms': 'еда, почёт и защита за клятву стоять рядом с оружием', 'to pay back later what you lend them in food now': 'взять еду в долг и вернуть позже', 'food now, to be paid back later': 'дать еду в долг', 'a plea to be let off a part of what they owe you': 'просьба простить часть долга' };
const LABELS: Record<string, string> = { inscription: 'надпись', 'only copy': 'единственный список', 'first writing': 'первая запись', 'as it was made': 'как это было сделано', 'altered copy': 'изменённый список', original: 'подлинник', 'sealed edition': 'издание с печатью', 'current edition': 'нынешнее издание', carving: 'резьба', 'first half': 'первая половина', 'second half': 'вторая половина', 'first volume': 'первый том', 'second volume': 'второй том', 'working copy': 'рабочий список', 'older copy': 'старый список', 'school copy': 'школьный список', 'house copy': 'список общины', 'open volume': 'открытый том', copy: 'список' };
/** How far away and which way something is. */
export function where(en: string): string {
  if (en === 'within reach') return 'совсем рядом';
  const m = /^(about )?(\d+) steps? away(?: to the ([a-z-]+))?$/.exec(en);
  return m ? `${m[1] ? 'примерно ' : ''}в ${m[2]} ${many(Number(m[2]), 'шаге', 'шагах', 'шагах')}${m[3] ? ` к ${TOWARDS[m[3]] ?? sound(m[3])}` : ''}` : en;
}
/** The name of an edition, with the part that was read. */
export function label(en: string): string | undefined {
  const m = /^(.+?), part (\d+) of (\d+)$/.exec(en), l = m ? m[1] : en, c = /^copy (?:by|of) (.+)$/.exec(l), by = c && anybody(c[1]), ru = LABELS[l] ?? (by ? 'список ' + by.g : ask(l, 'name'));
  return ru === undefined ? undefined : m ? `${ru}, часть ${m[2]} из ${m[3]}` : ru;
}
const CASES: readonly Case[] = ['n', 'g', 'd', 'a', 'i', 'p'];
/** Not in the middle of a word, or the last letter of Volna would be the article in "Volna and an old woman". */
const WHOLE_LOOKS = new RegExp('(?<![\\p{L}’\'-])' + LOOSE, 'gu');
/** The items of a list. What belongs to one person's looks and the "and" of hide and seek do not part them. */
const listed = (en: string): string[] => en.replace(WHOLE_LOOKS, (x) => x.replace(/ and /g, ' & ').replace(/, /g, ' ;; ')).replace(/ and (a beard|seek)/g, ' & $1').split(/,? and |, /).map((x) => x.replaceAll(' & ', ' and ').replaceAll(' ;; ', ', '));
/** Several things or people in one breath. */
function joined(each: (Noun | undefined)[]): Noun | undefined {
  if (!each.length || each.some((x) => !x)) return undefined;
  if (each.length === 1) return each[0];
  const out = { kind: 'p' } as Noun;
  for (const c of CASES) { const l = each.map((x) => x![c]); out[c] = l.slice(0, -1).join(', ') + ' и ' + l[l.length - 1]; }
  return out;
}

/** A page that is made of sentences the world itself has words for, such as a letter with what happened to its writer. */
function page(en: string, about: About): string | undefined {
  const l = en.split(/(?<=[.!?]) (?=[\p{Lu}\d])/u); if (l.length < 2 || !/[a-z]/i.test(en)) return undefined;
  const named = (x: string): boolean => /^\p{Lu}[\p{L}’-]+\.$/u.test(x), writer = l[l.length - 1]!.slice(0, -1), mine: About = named(l[l.length - 1]!) && sexOf(writer) ? { ...about, me: sexOf(writer) } : about;
  const out: string[] = [];
  // Some lines of the world are several sentences long.
  for (let i = 0; i < l.length; ) {
    if (named(l[i]!) && (i === 0 || i === l.length - 1)) { out.push(person(l[i]!.slice(0, -1)).n + '.'); i++; continue; }
    let n = 1, ru: string | undefined; for (; n <= 4 && i + n <= l.length; n++) { const x = l.slice(i, i + n).join(' '), before = missed(); ru = line(x, mine) ?? russian(x); if (ru !== undefined) break; if (missed() !== before) return undefined; }
    if (ru === undefined) return undefined; out.push(ru); i += n;
  }
  return out.join(' ');
}
function part(type: string, en: string, about: About, all: Record<string, string>): Part | undefined {
  const id = (name: string | undefined): string | undefined => about.people?.find((x) => x.name === name || name !== undefined && x.name.startsWith(name + ' '))?.id, me = about.thou ? THOU(about.thou) : about.me && ME(about.me), who = (s: string): Noun | undefined => anybody(s, id(s), me);
  const n = (x: Noun | undefined): Part | undefined => x && { noun: x }, s = (x: string | undefined): Part | undefined => (x === undefined ? undefined : { text: x }), first = sexOf(id(all.p) ?? all.p);
  switch (type) {
    case 'p': case 'q': case 'r': return n(who(en));
    case 'P': return n(joined(listed(en).map(who)));
    case 't': case 'u': return n(thing(en.replace(/^(?:An?|The) /, (a) => a.toLowerCase())));
    case 'T': return n(joined(en.replace(/ and cloth\b/g, ' & cloth').split(/, and | and |, /).map((x) => thing(x.replace(' & ', ' and ')))));
    case 'n': case 'm': case 'k': return { n: Number(en.replace(',', '.')), text: en.replace('.', ',') };
    case 'l': return n(place(en));
    case 'N': return n(joined(en.split(', ').map(place)));
    // Several sentences of the world one after another.
    case 'W': { const l = en.split(/(?<=[.!?]) (?=\p{Lu})/u).map((x) => line(x, about)); return l.some((x) => x === undefined) ? undefined : s(l.join(' ')); }
    case 'g': return /^(?:the |\p{Lu})/u.test(en) && !/[.!?]/.test(en) && en.length < 80 ? s(ask(en, 'name')) : undefined;
    case 'o': return n(office(en, first ?? about.me));
    case 'j': case 'i': return n(trade(en, first ?? about.me));
    case 's': return n(skill(en));
    case 'c': return s(cause(en));
    case 'w': return s(where(en));
    case 'h': { const l = en.split(/, | and /).map((x) => { const m = /^(\d+) portions? of (.+)$/.exec(x), what = m && thing(m[2]); return m && what ? `${m[1]} ${many(Number(m[1]), 'порция', 'порции', 'порций')} ${what.g}` : undefined; }); return l.some((x) => x === undefined) ? undefined : s(l.join(', ')); }
    case 'b': return s(sound(en));
    case 'a': { if (en === 'out in the open') return s('под открытым небом'); const x = place(en.slice(3)); return s(x && inside(x)); }
    case 'G': return s('к ' + (TOWARDS[en] ?? sound(en)));
    case 'z': return s(en === 'God' ? 'Бог' : en);
    // A mark on a thing, in whatever words somebody put there.
    // A name or a phrase the engine put together, whatever stands in it.
    case 'O': return s(ask(en, 'name'));
    case 'S': return /[.!?]/.test(en) ? undefined : s(ask(en, 'name'));
    case 'e': return s(label(en));
    // What changes hands, counted sorts, and the sign on a piece.
    case 'V': case 'H': return s(bartered(en));
    case 'M': return s(accusativeOf(en));
    case 'C': return s(signRu(en));
    case 'd': return s(DEGREE[en]);
    case 'f': { const fixed = OFFERS[en]; if (fixed) return s(fixed); const m = /^(to share a household|to have a child together|to share the care of a child|a trade): (.+)$/s.exec(en), swap = m?.[1] === 'a trade' ? dealt(m[2]!) : undefined; if (swap) return s('обмен, ' + swap); const said = ask(m ? m[2] : en, 'say')?.replace(/\.$/, ''); return s(said === undefined ? undefined : (m ? OFFERS[m[1]] + ', ' : '') + `«${said}»`); }
    case 'v': return n(region(en));
    case 'F': return s(shaped(en));
    case 'A': return s(ways(en));
    case 'K': return n(tune(en));
    case 'x': return s(either(() => page(en, about), () => ask(en, 'say', first ?? about.by ?? about.me)));
    case 'y': return s(ask(en, 'say', about.by ?? about.me));
    // A tale is often a sentence of the world itself that somebody passes on.
    case 'X': return s(either(() => line(en), () => page(en, about), () => ask(en, 'say')));
    case 'L': return s(either(() => line(en, about), () => russian(en), () => ask(en, 'say', about.by ?? about.me)));
    case 'D': return s(games(en, 'мы ', 'p'));
    case 'E': return s(games(en, 'я ', about.me ?? 'm'));
    case 'B': return s(BEGUN[en]);
    default: return undefined;
  }
}

/** What can be seen of a piece that was worked at a bench, as server/shaping.ts words it. */
const SHAPED: [RegExp, string][] = [[/^its edge is a circle$/, 'край вырезан по кругу'], [/^its edge is cut to an outline with (\d+) corners$/, 'край вырезан по контуру, углов: $1'], [/^it is round, ([\d.]+) centimetres thick$/, 'форма круглая, толщина $1 см'], [/^it is turned round, from ([\d.]+) to ([\d.]+) centimetres thick$/, 'обточено вкруговую, толщина от $1 до $2 см'], [/^a round hole goes through it, ([\d.]+) centimetres wide$/, 'насквозь идёт круглое отверстие, ширина $1 см'], [/^(\d+) round holes go through it, ([\d. and]+) centimetres wide$/, 'насквозь идут круглые отверстия ($1), ширина $2 см'], [/^an opening with corners goes through it$/, 'насквозь идёт вырез с углами'], [/^(\d+) openings with corners go through it$/, 'насквозь идут вырезы с углами ($1)'], [/^a hollow is cut into it$/, 'сделана выемка'], [/^(\d+) hollows are cut into it$/, 'сделаны выемки ($1)'], [/^it is hollowed out round$/, 'внутри круглая полость'], [/^lines are cut into its surface$/, 'на поверхности вырезаны линии']];
function shaped(en: string): string | undefined { const l = en.split('; ').map((x) => { const f = SHAPED.find(([r]) => r.test(x)); return f && x.replace(f[0], f[1]).replace(/ and /g, ' и ').replace(/(\d)\.(\d)/g, '$1,$2'); }); return l.some((x) => x === undefined) ? undefined : l.join('; '); }

/** The games, as something done and as something begun. */
const GAMES: Record<string, [he: string, rest: string, begun: string]> = { 'chased one another': ['играл', ' в догонялки', 'chase one another'], 'played hide and seek': ['играл', ' в прятки', 'play hide and seek'], 'played with the ball': ['играл', ' в мяч', 'play with a ball'], 'rolled a hoop': ['катал', ' обруч', 'roll a hoop'], danced: ['танцевал', '', 'dance'], 'played make-believe': ['играл', ' понарошку', 'play make-believe'], 'splashed about at the shore': ['плескался', ' у берега', 'splash about at the shore'] };
const BEGUN: Record<string, string> = Object.fromEntries(Object.values(GAMES).map(([he, rest, en]) => [en, (he.endsWith('ся') ? he.slice(0, -3) + 'ться' : he.slice(0, -1) + 'ть') + rest]));
function games(en: string, who: string, kind: Kind): string | undefined {
  const l = listed(en).map((x) => GAMES[x]);
  if (l.some((x) => !x)) return undefined;
  const all = l.map(([he, rest]) => past(he, kind) + rest);
  return who + (all.length > 1 ? all.slice(0, -1).join(', ') + ' и ' : '') + all[all.length - 1];
}
interface Line { test: RegExp; /** The pieces that no fitting sentence lacks, in their order, and whether the first and the last of them stand at its ends. */ own: string[]; head: boolean; tail: boolean; /** The patterns in their short form, see slim. */ short?: RegExp | null; knownShort?: RegExp | null; slots: string[]; ru: string; /** A piece every fitting sentence has, looked for first because that costs next to nothing. */ word: string; /** How much of it is not a part. */ fixed: number; /** The same with the names of the groups there are, for lines that speak of one. */ near?: (groups: string) => RegExp; known?: RegExp }
/** All letters of the world make a pattern long, and it takes many milliseconds to get ready. For a sentence in ordinary Latin and Cyrillic a short form with the letters of these two says the same. */
const USUAL = /^[\x00-\xffЀ-џ\u{2000}-\u{206f}]*$/u, UPPER = 'A-ZÀ-ÖØ-ÞЀ-Я', LETTER = 'A-Za-zªµºÀ-ÖØ-öø-ÿЀ-џ';
function slim(r: RegExp): RegExp | null {
  const put = (s: string, open: string, close: string): string => s.replace(/\\p\{Lu\}/g, open + UPPER + close).replace(/\\p\{L\}/g, open + LETTER + close), s = put(r.source.replace(/\[(?:\\.|[^\]\\])*\]/g, (x) => put(x, '', '')), '[', ']');
  return s.includes('\\p{') ? null : new RegExp(s, 's');
}
/** Whether all of its pieces are there, one after the other. It costs next to nothing beside the pattern itself. */
function pieced(l: Line, en: string): boolean {
  const { own } = l;
  if (l.head && !en.startsWith(own[0]) || l.tail && !en.endsWith(own[own.length - 1])) return false;
  let at = 0;
  for (const s of own) { const i = en.indexOf(s, at); if (i < 0) return false; at = i + s.length; }
  return true;
}
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), SLOT = /^\{([a-zA-Z])(\d?)\}$/;
/** On the English side a piece in square brackets may be missing. On the Russian side [there//not there] answers to it. */
function compile(en: string, ru: string): Line {
  const slots: string[] = [], pieces = en.split(/(\{[a-zA-Z]\d?\}|\[[^\]]+\])/);
  for (const s of pieces) { const m = SLOT.exec(s), k = m ? m[1] + m[2] : s.startsWith('[') ? '?' : ''; if (m && slots.includes(k)) throw new Error('Twice the same part: ' + en); if (k) slots.push(k); }
  const test = (groups?: string): RegExp => new RegExp('^' + pieces.map((s) => {
    const m = SLOT.exec(s);
    if (m) return `(${(m[1] === 'g' ? groups : undefined) ?? FORMS[m[1]] ?? ('tuTlsoN'.includes(m[1]) ? NAMED : '.+?')})`;
    return s.startsWith('[') ? `(${escape(s.slice(1, -1))})?` : escape(s);
  }).join('') + '$', 'su');
  const plain = (s: string): boolean => s !== '' && !SLOT.test(s) && !s.startsWith('['), own = pieces.filter(plain);
  // Whoever did it stands first, unless the line says otherwise.
  if (/^\{[pP]~/.test(ru)) ru = `{${ru[1]}} ${ru}`;
  return { test: test(), own, head: plain(pieces[0]), tail: plain(pieces[pieces.length - 1]), ...(slots.includes('g') ? { near: test } : {}), slots, ru, word: [...own].sort((a, b) => b.length - a.length)[0] ?? '', fixed: own.join('').length };
}
const all: Line[] = (LINES + '\n' + QUARRELS + '\n' + RANKS + '\n' + MONIES + '\n' + BUILT + '\n' + SKILLED + '\n' + DEAD + '\n' + PEOPLED + '\n' + DIVINE + '\n' + TURNED + '\n' + GIVEN + '\n' + BELOW + '\n' + DUG + '\n' + HOUSED + '\n' + STRANGELY + '\n' + SUNG + '\n' + ANIMALS_RU).split('\n').filter((l) => l && !l.startsWith('#')).map((l) => { const i = l.indexOf(' | '); if (i < 0) throw new Error('No Russian: ' + l); return compile(l.slice(0, i), l.slice(i + 3)); });
/** Whole sentences without parts need no search. */
const whole = new Map(all.filter((l) => !l.slots.length).map((l) => [l.word, l.ru])), loose = (l: Line): number => (l.slots.some((k) => k[0] === 'K') ? 1500 : l.slots.some((k) => 'xyX'.includes(k[0])) ? 1000 : l.slots.every((k) => 'pqrPnmkwb'.includes(k[0])) ? 2000 : l.slots.every((k) => k[0] === 'z') ? -100 : 0);
/** Nothing strange fits where only people and numbers stand. Then come words of people, for anything may stand in them, then whatever has the most of its own. */
const parted = all.filter((l) => l.slots.length).sort((a, b) => loose(b) + b.fixed - loose(a) - a.fixed);
/** A whole word that every fitting sentence has, the one that the fewest lines share, leads to the lines worth a look. A word at the edge of a piece may go on in the part beside it and does not count. */
const byWord = new Map<string, number[]>(), wordless: number[] = [];
{
  const words = parted.map((l) => l.own.flatMap((s, i) => [...s.matchAll(/[A-Za-z]+/g)].filter((m) => (m.index > 0 || l.head && i === 0) && (m.index + m[0].length < s.length || l.tail && i === l.own.length - 1)).map((m) => m[0]))), often = new Map<string, number>();
  for (const x of words) for (const s of new Set(x)) often.set(s, (often.get(s) ?? 0) + 1);
  words.forEach((x, i) => { const s = x.length ? x.reduce((a, b) => (often.get(b)! < often.get(a)! ? b : a)) : undefined, l = s === undefined ? wordless : byWord.get(s); if (l) l.push(i); else byWord.set(s!, [i]); });
}
/** In the order of parted, so that the same line wins as ever. */
const near = (en: string): number[] => [...wordless, ...[...new Set(en.match(/[A-Za-z]+/g) ?? [])].flatMap((s) => byWord.get(s) ?? [])].sort((a, b) => a - b);
/** The groups there are. An office may have as many words as a group, so only these tell where one ends and the other begins. */
export function circles(names: readonly string[]): void {
  const groups = [...names].sort((a, b) => b.length - a.length).map(escape).join('|');
  if (groups) for (const l of parted) if (l.near) { l.known = l.near(groups); delete l.knownShort; }
}
const upper = (s: string): string => s.replace(/^[«"(]*[а-яёa-z]/i, (c) => c.toUpperCase());

function write(ru: string, parts: Record<string, Part>, there: boolean): string {
  const out = ru.replace(/\[([^\]]*)\]/g, (_a, s: string) => { const [yes, no = ''] = s.split('//'); return there ? yes : no; });
  return out.replace(/\{([a-zA-Z]\d?)(?:([.~:])([^}]*))?\}/g, (raw, k: string, how: string | undefined, what: string, from_: number) => {
    const p = parts[k];
    if (!p) return raw;
    const start = from_ === 0 || /[.!?] $/.test(out.slice(0, from_)), big = (s: string): string => (start ? upper(s) : s);
    if ('n' in p) return how === ':' ? many(p.n, ...(what.split('|') as [string, string, string])) : p.text;
    if ('text' in p) return how === '.' && what === 'bare' ? p.text.replace(/\.$/, '') : big(p.text);
    const x = p.noun;
    if (!how) return big(x.n);
    if (how === '~') return start ? upper(past(what, x.kind)) : past(what, x.kind);
    if (how === ':') { const [m, f, pl] = what.split('|'); return big(x.kind === 'f' ? f : x.kind === 'p' ? pl ?? m : m); }
    return big(what === 'at' ? at(x) : what === 'to' ? to(x) : what === 'from' ? from(x) : what === 'in' ? inside(x) : x[what as Case]);
  });
}
OWN.title = (en) => line(en) ?? russian(en);
/** One sentence, or undefined when no line fits or a part of it is not known yet. */
export function line(en: string, about: About = {}): string | undefined {
  const fixed = whole.get(en), M: Part = { noun: ME(about.me) }, Y: Part = about.thou ? { noun: THOU(about.thou) } : about.me ? M : { noun: YOU }, told = (s: string): string => (about.thou ? thou(s, about.thou) : s);
  if (fixed !== undefined) return told(fixed.includes('{') ? write(fixed, { M, Y }, false) : fixed);
  const own = sighted(en, (x) => anybody(x), () => undefined, about.thou ?? about.me ?? 'm'); if (own !== undefined) return own;
  const after = FOLLOWS.exec(en); if (after) { const a = line(after[1]!, about), b = after[2]!.split(/(?<=\.) /).map((x) => sighted(x, (y) => anybody(y), () => undefined, about.thou ?? about.me ?? 'm')); if (a !== undefined && b.every((x) => x !== undefined)) return a + ' ' + b.join(' '); }
  const usual = USUAL.test(en);
  for (const i of near(en)) {
    const l = parted[i];
    if (!pieced(l, en)) continue;
    if (usual) { if (l.short === undefined) l.short = slim(l.test); if (l.known && l.knownShort === undefined) l.knownShort = slim(l.known); }
    const m = (usual && l.knownShort || l.known)?.exec(en) ?? (usual && l.short || l.test).exec(en);
    if (!m) continue;
    const texts: Record<string, string> = {}, parts: Record<string, Part> = { M, Y };
    l.slots.forEach((k, i) => { if (k !== '?' && m[i + 1] !== undefined) texts[k] = m[i + 1]; });
    const before = missed();
    let fits = true;
    for (const k in texts) { const p = part(k[0], texts[k], about, texts); if (p) parts[k] = p; else { fits = false; if (missed() === before) break; } }
    if (fits) return write(told(l.ru), parts, l.slots.some((k, i) => k === '?' && m[i + 1] !== undefined));
    // It fits and only waits for a word.
    if (missed() !== before) return undefined;
  }
  return undefined;
}
