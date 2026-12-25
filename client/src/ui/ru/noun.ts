// Russian nouns with their cases, so that a sentence can put a thing or a person where the grammar wants them.

/** Nominative, genitive, dative, accusative, instrumental, prepositional. */
export type Case = 'n' | 'g' | 'd' | 'a' | 'i' | 'p';
export type Kind = 'm' | 'f' | 'n' | 'p';
export interface Noun { kind: Kind; n: string; g: string; d: string; a: string; i: string; p: string }

type Forms = [g: string, d: string, a: string, i: string, p: string];
const HISS = /[жшчщц]$/, BACK = /[гкхжшчщ]$/;
/** Masculine nouns that end in a soft sign. All others in it are feminine. */
const HE = new Set('вождь король правитель фонарь огонь уголь камень корень ремень гвоздь дождь день корабль рубль словарь букварь якорь стебель щавель гребень ясень медведь житель учитель целитель хранитель писатель смотритель служитель основатель строитель водитель предводитель календарь ячмень пень локоть ноготь путь зверь гость голубь лебедь пекарь лекарь парень стержень'.split(' '));
/** Vowels that vanish when an ending follows, where the common rule does not find them. */
const FLED: Record<string, string> = { огонь: 'огн', уголь: 'угл', камень: 'камн', корень: 'корн', ремень: 'ремн', день: 'дн', стебель: 'стебл', гребень: 'гребн', пень: 'пн', локоть: 'локт', ноготь: 'ногт', парень: 'парн', стержень: 'стержн', лёд: 'льд', лён: 'льн', лоб: 'лб', рот: 'рт', угол: 'угл', узел: 'узл', ветер: 'ветр', костёр: 'костр', шатёр: 'шатр', ковёр: 'ковр', котёл: 'котл', осёл: 'осл', козёл: 'козл', пёс: 'пс', мох: 'мх', заём: 'займ', боец: 'бойц', посох: 'посох', молот: 'молот' };
const FIRM = new Set('урок срок сок ток порок восток поток исток приток знаток игрок кузнец мудрец беглец жнец жрец чтец человек век чек бок сток виток'.split(' '));
/** Hard hissing stems that carry the stress on the ending. */
const STRESSED = new Set('нож ключ мяч меч плащ луч кирпич отец конец огурец ларец боец кузнец грач врач шалаш карандаш чертёж падеж борщ клещ хрящ свинец жрец этаж'.split(' '));
const ALIVE = new Set('король правитель регент человек мужчина юноша мальчик ребёнок малыш младенец подросток гость сосед друг незнакомец петух козёл козлёнок котёнок щенок цыплёнок пёс кот зверь голубь воин учитель целитель хранитель сын брат отец муж дед внук писарь переписчик вождь страж гонец странник рыбак лекарь ученик'.split(' '));
/** Nouns that exist, or stand here, in the plural only, with their genitive. */
const MANY: Record<string, string> = Object.fromEntries('часы часов|семена семян|травы трав|дрова дров|качели качелей|повязки повязок|бинты бинтов|тряпки тряпок|ветки веток|обрезки обрезков|весы весов|ножницы ножниц|волосы волос|болты болтов|штифты штифтов|стрелы стрел|ягоды ягод|корни корней|клубни клубней|корнеплоды корнеплодов|зёрна зёрен|овощи овощей|опилки опилок|ракушки ракушек|моллюски моллюсков|доски досок|брёвна брёвен|камни камней|слова слов|листья листьев|записи записей|счета счетов|правила правил|песни песен|заметки заметок|записки записок|сани саней|ворота ворот|перила перил|щепки щепок|стружки стружек|люди людей|дети детей|волокна волокон|водоросли водорослей|грабли граблей|вилы вил|нитки ниток|клещи клещей|деньги денег|похороны похорон|роды родов|развалины развалин|руины руин|животные животных|скалы скал|утёсы утёсов|бобы бобов|цветы цветов|танцы танцев|игры игр|измерения измерений|рифы рифов|леса лесов|сады садов|холмы холмов|прятки пряток|догонялки догонялок|моллюски моллюсков|сапоги сапог|печи печей|горшки горшков|фонари фонарей|шнуры шнуров|верёвки верёвок|узлы узлов|хлеба хлебов|петли петель|полки полок|тростники тростников|расходы расходов|молитвы молитв|соты сот|меха мехов|кости костей|остатки остатков|весла вёсел|пчёлы пчёл|воспоминания воспоминаний|письма писем|вещи вещей|книги книг|часики часиков|потёмки потёмок|сумерки сумерек|куклы кукол|рыбы рыб|инструменты инструментов|зелень зелени'.split('|').map((x) => x.split(' ') as [string, string]));
delete MANY['зелень'];
/** Whole words of their own kind: genitive, dative, accusative, instrumental, prepositional. */
const OWN: Record<string, [Kind, ...Forms]> = {
  время: ['n', 'времени', 'времени', 'время', 'временем', 'времени'], имя: ['n', 'имени', 'имени', 'имя', 'именем', 'имени'], пламя: ['n', 'пламени', 'пламени', 'пламя', 'пламенем', 'пламени'], семя: ['n', 'семени', 'семени', 'семя', 'семенем', 'семени'],
  дочь: ['f', 'дочери', 'дочери', 'дочь', 'дочерью', 'дочери'], мать: ['f', 'матери', 'матери', 'мать', 'матерью', 'матери'], путь: ['m', 'пути', 'пути', 'путь', 'путём', 'пути'], ложь: ['f', 'лжи', 'лжи', 'ложь', 'ложью', 'лжи'], рожь: ['f', 'ржи', 'ржи', 'рожь', 'рожью', 'ржи'],
  дети: ['p', 'детей', 'детям', 'детей', 'детьми', 'детях'], люди: ['p', 'людей', 'людям', 'людей', 'людьми', 'людях'], ребёнок: ['m', 'ребёнка', 'ребёнку', 'ребёнка', 'ребёнком', 'ребёнке'], огонь: ['m', 'огня', 'огню', 'огонь', 'огнём', 'огне'], день: ['m', 'дня', 'дню', 'день', 'днём', 'дне'], уголь: ['m', 'угля', 'углю', 'уголь', 'углём', 'угле'], дождь: ['m', 'дождя', 'дождю', 'дождь', 'дождём', 'дожде'], фонарь: ['m', 'фонаря', 'фонарю', 'фонарь', 'фонарём', 'фонаре'],
  вода: ['f', 'воды', 'воде', 'воду', 'водой', 'воде'], животные: ['p', 'животных', 'животным', 'животных', 'животными', 'животных'], ружьё: ['n', 'ружья', 'ружью', 'ружьё', 'ружьём', 'ружье'], козлёнок: ['m', 'козлёнка', 'козлёнку', 'козлёнка', 'козлёнком', 'козлёнке'], котёнок: ['m', 'котёнка', 'котёнку', 'котёнка', 'котёнком', 'котёнке'], щенок: ['m', 'щенка', 'щенку', 'щенка', 'щенком', 'щенке'], цыплёнок: ['m', 'цыплёнка', 'цыплёнку', 'цыплёнка', 'цыплёнком', 'цыплёнке'],
};

function base(w: string): Noun {
  const make = (kind: Kind, [g, d, a, i, p]: Forms): Noun => ({ kind, n: w, g, d, a, i, p }), own = OWN[w.toLowerCase()];
  if (own) { const same = w[0] === w[0].toLowerCase(), up = (s: string): string => (same ? s : s[0].toUpperCase() + s.slice(1)); return make(own[0], own.slice(1).map((x) => up(x)) as Forms); }
  const low = w.toLowerCase(), many = MANY[low];
  if (many !== undefined) { const s = w.slice(0, -1), soft = /[ияь]$/.test(w) && !BACK.test(s) || low.endsWith('я'), v = soft ? 'я' : 'а'; const g = w[0] + many.slice(1); return make('p', [g, s + v + 'м', /^(?:моллюски|люди|дети|куры|козы|козлята)$/.test(low) ? g : w, s + v + 'ми', s + v + 'х']); }
  // A room called by its work bends like an adjective: "в ткацкой".
  if (/^.{4,}[вжкнт]ая$/.test(low)) { const b = bend(w, 'f', false); return make('f', [b.g, b.d, b.a, b.i, b.p]); }
  if (/ия$/.test(w)) { const s = w.slice(0, -1); return make('f', [s + 'и', s + 'и', s + 'ю', s + 'ей', s + 'и']); }
  if (/а$/.test(w)) { const s = w.slice(0, -1), man = low === 'мужчина' || low === 'юноша'; return make(man ? 'm' : 'f', [s + (BACK.test(s) ? 'и' : 'ы'), s + 'е', s + 'у', s + (HISS.test(s) && !/(?:душ|свеч)$/.test(s) ? 'ей' : 'ой'), s + 'е']); }
  if (/я$/.test(w)) { const s = w.slice(0, -1); return make('f', [s + 'и', s + 'е', s + 'ю', s + (/(?:земл|сем[ьъ])$/.test(s) ? 'ёй' : 'ей'), s + 'е']); }
  if (/ие$/.test(w)) { const s = w.slice(0, -1); return make('n', [s + 'я', s + 'ю', w, s + 'ем', s + 'и']); }
  if (/[её]$/.test(w)) { const s = w.slice(0, -1), hard = HISS.test(s); return make('n', hard ? [s + 'а', s + 'у', w, w + 'м', s + 'е'] : [s + 'я', s + 'ю', w, w + 'м', s + 'е']); }
  if (/о$/.test(w)) { const s = w.slice(0, -1); return make('n', [s + 'а', s + 'у', w, s + 'ом', s + 'е']); }
  if (/ь$/.test(w) && !HE.has(low)) { const s = w.slice(0, -1); return make('f', [s + 'и', s + 'и', w, w + 'ю', s + 'и']); }
  const alive = ALIVE.has(low), him = (g: string): string => (alive ? g : w);
  if (/й$/.test(w)) { const s = w.slice(0, -1); return make('m', [s + 'я', s + 'ю', him(s + 'я'), s + 'ем', s + (s.endsWith('и') ? 'и' : 'е')]); }
  if (/ь$/.test(w)) { const s = FLED[low] ?? w.slice(0, -1); return make('m', [s + 'я', s + 'ю', him(s + 'я'), s + 'ем', s + 'е']); }
  if (/[иуэюёы]$/.test(low)) return make('n', [w, w, w, w, w]);
  let s = FLED[low] ?? w;
  if (s === w && !FIRM.has(low) && w.length > 3) { if (/[^аеёиоуыэюя][оеё]к$/.test(low)) s = w.slice(0, -2) + 'к'; else if (/[^аеёиоуыэюя]ец$/.test(low)) s = w.slice(0, -2) + 'ц'; else if (/[аеиоу]ец$/.test(low)) s = w.slice(0, -2) + 'йц'; }
  return make('m', [s + 'а', s + 'у', him(s + 'а'), s + (HISS.test(s) && !STRESSED.has(low) ? 'ем' : 'ом'), s + 'е']);
}

const ADJECTIVE = /^[а-яё-]+(?:ый|ий|ой|ая|яя|ое|ее|ые|ие)$/i;
/** Nouns that only look like adjectives. */
const NOT = /(?:(?:ен|ан|ств|ств|уж|ят|ер|ел|ил|в|ч)ие|(?:^|-)(?:край|чай|рай|бой|рой|слой|строй|покой|змей|гений|гербарий))$/i;
type Bend = Record<Case, string>;
function bend(w: string, kind: Kind, alive: boolean): Bend {
  const s = w.slice(0, -2), end = w.slice(-2), soft = end === 'яя' || end === 'ий' && !BACK.test(s) || end === 'ее' && !/[жшчщц]$/.test(s) || end === 'ие' && !BACK.test(s), hiss = /[жшчщц]$/.test(s) && !/(?:больш|чуж)$/i.test(s), back = BACK.test(s);
  if (kind === 'p') { const v = soft || back ? 'и' : 'ы'; return { n: s + v + 'е', g: s + v + 'х', d: s + v + 'м', a: s + v + (alive ? 'х' : 'е'), i: s + v + 'ми', p: s + v + 'х' }; }
  if (kind === 'f') { const v = soft || hiss ? 'ей' : 'ой'; return { n: s + (soft ? 'яя' : 'ая'), g: s + v, d: s + v, a: s + (soft ? 'юю' : 'ую'), i: s + v, p: s + v }; }
  const v = soft || hiss ? 'е' : 'о', i = s + (soft || back ? 'им' : 'ым'), nom = kind === 'n' ? s + (soft || hiss ? 'ее' : 'ое') : /[йы]$/.test(end) && end[1] === 'й' ? w : s + (soft || back ? 'ий' : 'ый');
  return { n: nom, g: s + v + 'го', d: s + v + 'му', a: kind === 'm' && alive ? s + v + 'го' : nom, i, p: s + v + 'м' };
}
const CASES: readonly Case[] = ['n', 'g', 'd', 'a', 'i', 'p'];
const kept = new Map<string, Noun>();
/** A phrase in the nominative: adjectives, the noun they belong to, and whatever stays as it is behind it. */
export function noun(phrase: string): Noun {
  const old = kept.get(phrase);
  if (old) return old;
  const words = phrase.split(' ');
  let at = 0;
  while (at < words.length - 1 && ADJECTIVE.test(words[at].replace(/,$/, '')) && !NOT.test(words[at]) && !(words[at].toLowerCase() in MANY) && /^[«а-яё]/i.test(words[at + 1])) at++;
  const head = /^(.*?)([,.:;»]*)$/.exec(words[at])!, x = base(head[1]), alive = ALIVE.has(head[1].toLowerCase()), tail = words.slice(at + 1).join(' ');
  const out = { kind: x.kind } as Noun;
  for (const c of CASES) out[c] = [...words.slice(0, at).map((w) => { const comma = w.endsWith(',') ? ',' : ''; return bend(comma ? w.slice(0, -1) : w, x.kind, alive)[c] + comma; }), x[c] + head[2], ...(tail ? [tail] : [])].join(' ');
  if (kept.size > 3000) kept.clear();
  kept.set(phrase, out);
  return out;
}
/** An adjective put to a noun, in every case. */
export function with_(adjective: string, x: Noun, alive = false): Noun {
  const b = bend(adjective, x.kind, alive), out = { kind: x.kind } as Noun;
  for (const c of CASES) out[c] = b[c] + ' ' + x[c];
  return out;
}
export const tail = (x: Noun, s: string): Noun => { const out = { kind: x.kind } as Noun; for (const c of CASES) out[c] = x[c] + s; return out; };

/** A foreign name. A woman's name that ends in a consonant never changes, a man's does. Of a double name only the last part does. */
export function named(name: string, woman: boolean): Noun {
  const cut = Math.max(name.lastIndexOf('-'), name.lastIndexOf(' ')) + 1, first = name.slice(0, cut), w = name.slice(cut), all = (g: string, d: string, a: string, i: string, p: string): Noun => ({ kind: woman ? 'f' : 'm', n: name, g: first + g, d: first + d, a: first + a, i: first + i, p: first + p });
  if (/[^аеёиоуыэюя][а]$/i.test(w)) { const s = w.slice(0, -1); return all(s + (BACK.test(s) ? 'и' : 'ы'), s + 'е', s + 'у', s + (HISS.test(s) ? 'ей' : 'ой'), s + 'е'); }
  if (/ия$/i.test(w)) { const s = w.slice(0, -1); return all(s + 'и', s + 'и', s + 'ю', s + 'ей', s + 'и'); }
  if (/я$/i.test(w)) { const s = w.slice(0, -1); return all(s + 'и', s + 'е', s + 'ю', s + 'ей', s + 'е'); }
  if (!woman && /й$/i.test(w)) { const s = w.slice(0, -1); return all(s + 'я', s + 'ю', s + 'я', s + 'ем', s + 'е'); }
  if (!woman && /[бвгджзклмнпрстфхцчшщ]$/i.test(w)) return all(w + 'а', w + 'у', w + 'а', w + (HISS.test(w) ? 'ем' : 'ом'), w + 'е');
  return all(w, w, w, w, w);
}

/** The past tense, given as a man would say it, for whoever did it. */
const BURNT: Record<string, string> = { зажёг: 'зажгл', поджёг: 'подожгл', сжёг: 'сожгл', разжёг: 'разожгл' };
export function past(he: string, kind: Kind): string {
  if (kind === 'm') return he;
  const self = he.endsWith('ся') || he.endsWith('сь'), w = self ? he.slice(0, -2) : he, end = kind === 'f' ? 'а' : kind === 'n' ? 'о' : 'и';
  let s = w;
  if (BURNT[w]) s = BURNT[w]; else if (/шёл$/.test(w)) s = w.slice(0, -2) + 'л'; else if (/ёл$/.test(w)) s = w.slice(0, -2) + 'ел'; else if (!/л$/.test(w)) s = w.replace(/ё(?=[^ё]*$)/, 'е') + 'л';
  return s + end + (self ? 'сь' : '');
}
/** Russian counts one, a few and many differently. */
export function many(n: number, one: string, few: string, lot: string): string {
  const a = Math.abs(n);
  if (!Number.isInteger(a)) return few;
  return a % 10 === 1 && a % 100 !== 11 ? one : a % 10 >= 2 && a % 10 <= 4 && (a % 100 < 12 || a % 100 > 14) ? few : lot;
}
