// What the peoples differ by beyond their shape: strength, needs, gifts, what comes easily to their hands, what they call things. Tendencies only.
// Everybody has a soul of their own, and somebody of two peoples has the mean of both. How the peoples think of each other stands nowhere here.
import type { Id } from '../shared/units.ts';
import type { Look } from '../shared/scene.ts';
import { otherIn, raceIn, RACES, ripeness, yearsAt, type Blood, type Race } from '../shared/races.ts';
import { part } from './parts.ts';
import type { Person } from './state.ts';
import { chance, clamp, lerp } from './util.ts';

type Family = 'air' | 'heat' | 'bond' | 'echo';
type Tier = 'bronze' | 'silver' | 'gold' | 'legendary';
export interface People {
  /** What strangers see at once, one word before "woman" or "man". */
  mark: string;
  /** Against a human: 1.3 is a third more. need: food. thirst: water. tire: how fast they tire. heal: how fast they mend. ail: how hard illness takes them. */
  strength: number; need: number; thirst: number; tire: number; heal: number; ail: number; sight: number;
  /** Degrees by which cold is felt less. */
  warm: number;
  /** How often love gives a child. */
  fertile: number;
  /** How readily a gift is strong, 1 as with humans, and how many have none at all. */
  gift: number; without: number;
  /** Which gifts are commoner. */
  lean: Record<Family, number>;
  /** How fast practice deepens. The first entry that fits counts. */
  learn: readonly (readonly [RegExp, number])[];
  /** What the cradle leans to, on the axes of the soul. */
  temper: Partial<Record<'fire' | 'light' | 'nerve' | 'heart' | 'hands' | 'wonder' | 'give', number>>;
  /** Their own name for themselves, and what somebody grows up knowing about their own kind. */
  self: string; knows: readonly string[];
  /** Whoever stands at the head of them. */
  titles: { she: string; he: string; ruler: string };
}
const EVEN: Record<Family, number> = { air: 1, heat: 1, bond: 1, echo: 1 };
export const PEOPLES: Record<string, People> = {
  elf: {
    mark: 'long-eared', strength: 0.88, need: 0.8, thirst: 0.9, tire: 0.85, heal: 0.95, ail: 0.55, sight: 1.35, warm: 1, fertile: 0.012, gift: 2, without: 0.05, lean: { air: 1.5, heat: 0.6, bond: 0.8, echo: 1.6 },
    learn: [[/writing|reckoning|teaching|music|growing|care|weaving/, 1.3], [/smithing|timber|shaping/, 0.85], [/./, 1.05]],
    temper: { fire: -0.12, wonder: 0.18, hands: 0.05 }, self: 'Сэйли', titles: { she: 'lady of the wood', he: 'lord of the wood', ruler: 'warden of the wood' },
    knows: ['You are one of the Сэйли, whom others call elves. Your ears are long, you hear and see far, and you need little sleep.', 'Your people grow up slowly and grow old late. A child is grown at thirty-six, and many see four hundred years. Children are rare among you.', 'Among your own you say "миэ" for thank you, "ай-лин" when you meet and "тихой воды" when you part.', 'The way of your people is to let the other finish, to speak calmly and to put a thing in a picture of water, leaves or light.'],
  },
  dwarf: {
    mark: 'stocky', strength: 1.2, need: 1.08, thirst: 1, tire: 0.72, heal: 1.2, ail: 0.7, sight: 0.9, warm: 5, fertile: 0.16, gift: 0.75, without: 0.2, lean: { air: 0.4, heat: 1.4, bond: 1.8, echo: 0.7 },
    learn: [[/smithing|shaping|measuring|wiring|building|masonry|stone/, 1.4], [/joining|reckoning/, 1.15], [/growing|fishing|herding|music/, 0.8], [/./, 1]],
    temper: { hands: 0.2, nerve: 0.1, fire: 0.04 }, self: 'Бруннар', titles: { she: 'mother of the hall', he: 'father of the hall', ruler: 'keeper of the hall' },
    knows: ['You are one of the Бруннар, whom others call dwarves. You are short, broad and heavy, cold troubles you little, and you tire late.', 'Your people are grown at twenty-six, and many see a hundred and eighty years.', 'Among your own you say "хорм" for work well done, "держи кровлю" when you part and "трещина" for a word that was broken.', 'The way of your people is to speak dry and exact, to count things, to name the year, and never to take a word back.'],
  },
  orc: {
    mark: 'tusked', strength: 1.45, need: 1.22, thirst: 1.1, tire: 0.85, heal: 1.45, ail: 0.75, sight: 1, warm: 3, fertile: 1, gift: 0.55, without: 0.35, lean: { air: 0.7, heat: 1.8, bond: 1, echo: 0.7 },
    learn: [[/writing|reckoning|teaching|measuring|wiring/, 0.65], [/fighting|herding|timber|fishing|hunting|cooking/, 1.25], [/./, 0.95]],
    temper: { fire: 0.16, nerve: 0.16, give: 0.08, wonder: -0.06 }, self: 'Рагды', titles: { she: 'first at the fire', he: 'first at the fire', ruler: 'first at the fire' },
    knows: ['You are one of the Рагды, whom others call orcs. You are big and strong, wounds close quickly on you, and you are hungry often.', 'Your people are grown at eighteen and old at forty-five. Few see sixty years.', 'Among your own you say "тугар" for a word that is kept, "хо!" when you meet and "ешь с нами" to whoever comes in peace.', 'The way of your people is to say first what one wants, short and straight to the face, and to laugh loudly.'],
  },
};

export const raceOf = (p: { look: Look }): string => raceIn(p.look.blood);
export const mixed = (p: { look: Look }): boolean => !!otherIn(p.look.blood);
/** What the head of their people is called, nothing for a human. */
export const titleOf = (p: { look: Look }): People['titles'] | undefined => PEOPLES[raceOf(p)]?.titles;
/** The word for how they look among others, nothing for a human. */
export const markOf = (p: { look: Look }): string | undefined => { const b = p.look.blood; return b && (PEOPLES[raceIn(b)] ?? PEOPLES[otherIn(b) ?? ''])?.mark; };

type Scale = 'strength' | 'need' | 'thirst' | 'tire' | 'heal' | 'ail' | 'sight' | 'fertile';
const mean = (b: Blood, human: number, f: (x: People) => number): number => { let n = 0, sum = 0; for (const k in b) { const x = PEOPLES[k]; n += (x ? f(x) : human) * b[k]!; sum += b[k]!; } return sum ? n / sum : human; };
export const scale = (p: { look: Look }, k: Scale): number => (p.look.blood ? mean(p.look.blood, 1, (x) => x[k]) : 1);
export const warmth = (p: { look: Look }): number => (p.look.blood ? mean(p.look.blood, 0, (x) => x.warm) : 0);
export const learning = (p: { look: Look }, skill: string): number => (p.look.blood ? mean(p.look.blood, 1, (x) => x.learn.find(([re]) => re.test(skill))?.[1] ?? 1) : 1);
export const temperOf = (p: { look: Look }, axis: keyof People['temper']): number => (p.look.blood ? mean(p.look.blood, 0, (x) => x.temper[axis] ?? 0) : 0);

/** The gift somebody of this descent draws, or none. For humans nothing is changed. */
export function giftFor(b: Blood | undefined, seed: string, id: Id, stage: 'birth' | 'adult', drawn: { family: Family; tier: Tier }): { family: Family; tier: Tier } | undefined {
  if (!b) return drawn; if (chance(seed, id, 'without') < mean(b, 0, (x) => x.without)) return undefined;
  const r = chance(seed, id, stage, 'tier') ** (1 / mean(b, 1, (x) => x.gift)), all = Object.keys(EVEN) as Family[], w = all.map((f) => mean(b, 1, (x) => x.lean[f])); let at = chance(seed, id, stage, 'family') * w.reduce((a, v) => a + v, 0);
  return { family: all.find((_, i) => (at -= w[i]!) < 0) ?? 'echo', tier: r < 0.6 ? 'bronze' : r < 0.88 ? 'silver' : r < 0.98 ? 'gold' : 'legendary' };
}

/** Shares of a child: half of each parent, in eighths. Whatever falls below one eighth is forgotten. */
export function bloodFrom(parents: readonly Look[]): Blood | undefined {
  if (!parents.some((l) => l.blood)) return undefined; const n: Blood = {};
  for (const l of parents) for (const [k, v] of Object.entries(l.blood ?? { human: 1 })) n[k] = (n[k] ?? 0) + v / parents.length;
  const kept = Object.entries(n).map(([k, v]): [string, number] => [k, Math.round(v * 8) / 8]).filter(([, v]) => v >= 0.125), sum = kept.reduce((s, [, v]) => s + v, 0); if (!sum || kept.every(([k]) => k === 'human')) return undefined;
  return Object.fromEntries(kept.sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v / sum]));
}
/** What a look takes from its people: height, colours, hair, garments. seed, id and parents as for everybody. */
export function lookFor(look: Look, blood: Blood, seed: string, id: Id, bears: boolean, parents: readonly Look[]): Look {
  const c = (k: string): number => chance(seed, id, k), main = RACES[raceIn(blood)]!, all = Object.entries(blood).filter(([k]) => RACES[k]), sum = all.reduce((s, [, v]) => s + v, 0), of = (f: (r: Race) => number): number => all.reduce((s, [k, v]) => s + f(RACES[k]!) * v, 0) / sum;
  const between = (k: 'she' | 'he', i: 0 | 1): number => of((r) => r.shape[k][i]), own = bears ? 'she' : 'he', from = parents.length ? parents[Math.floor(c('heightp') * parents.length)]! : undefined;
  // Tall parents have tall children, measured against their own people and sex.
  const part = (l: Look): number => { const r = RACES[raceIn(l.blood)]!, s = l.height < (r.shape.she[1] + r.shape.he[0]) / 2 ? r.shape.she : r.shape.he; return clamp((l.height - s[0]) / (s[1] - s[0]), 0, 1); }, h = from ? lerp(part(from), c('h'), 0.5) : c('h');
  const free = main.tint, one = <T>(l: readonly T[], k: string): T => l[Math.floor(c(k) * l.length)]!, had = parents.length > 0;
  return { ...look, blood, height: lerp(between(own, 0), between(own, 1), h), ...(had ? {} : { hairHue: c('pale') < free.silver ? 1.6 : lerp(free.hue[0], free.hue[1], c('hue')), hairDark: lerp(free.dark[0], free.dark[1], c('dark')), eyeHue: lerp(free.eye[0], free.eye[1], c('eye')), skin: c('skin') }),
    hairStyle: one(bears ? free.styles.she : free.styles.he, 'style'), garment: one(free.garments, 'g'), beard: bears || c('beard') > free.beard ? 0 : 0.35 + 0.65 * c('beard2') };
}
/** What somebody of this people grows up knowing about their own kind. words: raised among them, and not only born of them. */
export const kinLife = (b: Blood | undefined, words: boolean): string[] => { const k = raceIn(b), o = otherIn(b), one = PEOPLES[k] ?? PEOPLES[o ?? '']; if (!one) return []; if (o) return [`You come of two peoples, ${[k, o].map((x) => PLURAL[x] ?? x).join(' and ')}, and have something of both.`, ...(words ? one.knows.slice(2) : [])]; return words ? [...one.knows] : one.knows.slice(0, 2); };
export const PLURAL: Record<string, string> = { human: 'humans', elf: 'elves', dwarf: 'dwarves', orc: 'orcs' };
/** The one switch: new worlds are founded with all peoples, and somebody who comes in person may belong to one. A world that has them keeps them either way. */
export const RACED = part('peoples', 'CENTORIA_RACES');
export { ripeness, yearsAt };

/** Syllables of their names, daughters and sons. Humans are called as in their language. */
const NAMES: Record<string, { a: string[]; m?: string[]; she: string[]; he: string[] }> = {
  elf: { a: ['Ли', 'Сэ', 'Миэ', 'Аэ', 'Ило', 'Нэ', 'Вэ', 'Тиа', 'Эо', 'Сю', 'Ари', 'Юэ'], m: ['рэ', 'ли', 'ва', 'нэ', 'лио', 'ми', ''], she: ['ль', 'на', 'ссэ', 'ния', 'лия', 'йя'], he: ['н', 'рэн', 'лис', 'тар', 'вир', 'йон'] },
  dwarf: { a: ['Бор', 'Друм', 'Грум', 'Хальт', 'Брам', 'Стур', 'Молд', 'Гунд', 'Керд', 'Вольм', 'Штоб', 'Ханк'], she: ['а', 'ика', 'ра', 'уна', 'ель', 'ита'], he: ['ак', 'ун', 'рик', 'ольд', 'гар', 'ус'] },
  orc: { a: ['Гра', 'Урт', 'Мог', 'Рук', 'Шаг', 'Хру', 'Зар', 'Тог', 'Бург', 'Нарг', 'Кхор', 'Вруг'], she: ['ша', 'га', 'ра', 'да', 'ма', 'ая'], he: ['ук', 'аш', 'рок', 'мур', 'зуг', 'аг'] },
  common: { a: [], she: ['Марфа', 'Аксинья', 'Дарёна', 'Злата', 'Лада', 'Милица', 'Устинья', 'Фрося', 'Варвара', 'Олёна', 'Стеша', 'Глафира', 'Пелагея', 'Настасья', 'Груня', 'Забава', 'Матрёна', 'Полина', 'Ульяна', 'Ждана', 'Агафья', 'Любава', 'Дуня', 'Вера'], he: ['Остап', 'Тихон', 'Прохор', 'Лукьян', 'Савва', 'Гордей', 'Макар', 'Ерёма', 'Фома', 'Степан', 'Архип', 'Наум', 'Игнат', 'Демьян', 'Назар', 'Кузьма', 'Влас', 'Потап', 'Егор', 'Захар', 'Трофим', 'Елисей', 'Матвей', 'Богдан'] },
  shore: { a: [], she: ['Edda', 'Marian', 'Wenna', 'Tilly', 'Agnes', 'Isobel', 'Maud', 'Rosie', 'Hester', 'Joan', 'Winnie', 'Sybil', 'Cecily', 'Nell', 'Ada', 'Bess', 'Flora', 'Greta', 'Ivy', 'Martha', 'Peg', 'Ruth', 'Tess', 'Una'], he: ['Will', 'Harry', 'Ned', 'Tom', 'Gilbert', 'Osmund', 'Rafe', 'Walter', 'Hugh', 'Jack', 'Alfie', 'Barnaby', 'Colin', 'Dunstan', 'Edgar', 'Giles', 'Jasper', 'Leo', 'Miles', 'Oswin', 'Piers', 'Robin', 'Simon', 'Wat'] },
};
/** A name nobody bears yet. draw gives numbers from 0 to 1 by a key, taken says what is used. */
export function callName(race: string, tongue: string, bears: boolean, draw: (k: string) => number, taken: (s: string) => boolean): string {
  const n = NAMES[race] ?? NAMES[tongue] ?? NAMES.common!, end = bears ? n.she : n.he, at = <T>(l: readonly T[], k: string): T => l[Math.floor(draw(k) * l.length)]!; let s = '';
  for (let i = 0; i < 60; i++) { s = n.a.length ? at(n.a, 'a' + i) + (n.m ? at(n.m, 'm' + i) : '') + at(end, 'e' + i) : at(end, 'e' + i) + (i > 24 ? ' ' + at(end, 'f' + i) : ''); if (race === 'orc') s = spoken(s); if (!taken(s) && !KNOWN.test(s)) return s; } return s + ' ' + at(end, 'last');
}
/** Two vowels or three hard consonants in a row want something between them, Hru and ash make Hruzash. */
const spoken = (s: string): string => s.replace(/([аеиоуыэ])(?=[аеиоуыэ])/g, '$1з').replace(/([бвгджзклмнпрстфхцчшщ]{2})(?=[бвгджзклмнпрстфхцчшщ])/g, '$1у');
/** English names as Russian speakers write them, where the letters alone would mislead. */
export const AS_HEARD: Record<string, string> = { edda: 'Эдда', wenna: 'Уэнна', agnes: 'Агнес', isobel: 'Изабел', maud: 'Мод', rosie: 'Рози', hester: 'Эстер', winnie: 'Винни', cecily: 'Сесили', ivy: 'Айви', martha: 'Марта', ruth: 'Рут', joan: 'Джоан', will: 'Уилл', harry: 'Гарри', rafe: 'Рейф', walter: 'Уолтер', hugh: 'Хью', jack: 'Джек', alfie: 'Алфи', barnaby: 'Барнаби', dunstan: 'Данстан', edgar: 'Эдгар', giles: 'Джайлс', miles: 'Майлс', piers: 'Пирс', simon: 'Саймон', wat: 'Уот', nell: 'Нелл', tess: 'Тесс', bess: 'Бесс', marian: 'Мэриан',
  // Children that the villages name after what grows, flies and shines.
  dawn: 'Дон', rain: 'Рейн', reed: 'Рид', ember: 'Эмбер', wren: 'Рен', pebble: 'Пеббл', clover: 'Кловер', snow: 'Сноу', hazel: 'Хейзел', tide: 'Тайд', birch: 'Бёрч', dew: 'Дью', acorn: 'Эйкорн', barley: 'Барли', honey: 'Хани', thistle: 'Тисл', swallow: 'Суоллоу', willow: 'Уиллоу', sparrow: 'Спарроу', harbour: 'Харбор', shell: 'Шелл', bramble: 'Брэмбл', meadow: 'Медоу', rowan: 'Роуэн', nettle: 'Неттл', breeze: 'Бриз', sage: 'Сейдж', alder: 'Олдер', plum: 'Плам', copper: 'Коппер', thunder: 'Тандер', feather: 'Фезер', autumn: 'Отем', hollow: 'Холлоу', oak: 'Оук', seal: 'Сил', clay: 'Клей', ash: 'Эш', poppy: 'Поппи', badger: 'Баджер', silver: 'Силвер', evening: 'Ивнинг', cloud: 'Клауд' };
/** Combinations that would be somebody else's figure, or a plain word. */
const KNOWN = /^(?:Лиэль|Арина|Аэлия|Сэлена|Ария|Лина|Миэль|Лилия|Боррик|Тогда|Рукая|Града)$/;
