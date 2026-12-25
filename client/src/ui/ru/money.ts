// The sentences about bargains, counted pieces and struck ones, in the form of templates.ts, and what changes hands put into Russian.
import { many, noun, tail, type Noun } from './noun.ts';
import { thing } from './things.ts';
import { GOODS } from '../../../../shared/money.ts';

const SIGNS: Record<string, string> = { 'a star': 'звезда', 'a fish': 'рыба', 'an ear of grain': 'колос', 'a tree': 'дерево', 'a hammer': 'молот', 'a sun': 'солнце', 'a bird': 'птица', 'a wheel': 'колесо', 'a ship': 'корабль', 'a hand': 'рука', 'a tower': 'башня', 'an eye': 'глаз', 'a horn': 'рог', 'a leaf': 'лист', 'three hills': 'три холма', 'a knot': 'узел' };
export const signRu = (en: string): string => SIGNS[en] ?? en;
const HOURS = (n: string): string => (n === 'half an hour' ? 'полчаса' : n === 'an hour' ? 'один час' : n.replace('.', ',').replace(' hours', '') + ' ч');
const DONE: Record<string, string> = { 'tending to them': 'уход за больным', 'teaching them': 'обучение', 'a bed for the night': 'ночлег', 'letting them pass': 'проход', nothing: 'ничего' };
/** A number of counted things, or a single one. */
function pieces(en: string): string | undefined {
  const m = /^(an?|[\d.]+) (?:(silver|copper) pieces? with (.+)|(.+))$/.exec(en); if (m) { const n = /^an?$/.test(m[1]!) ? 1 : Number(m[1]), put = (l: readonly [string, string, string]): string => `${n === 1 ? '' : String(n).replace('.', ',') + ' '}${n % 1 ? l[1] : many(n, ...l)}`; if (m[2]) return put(m[2] === 'silver' ? ['серебряная монета', 'серебряные монеты', 'серебряных монет'] : ['медная монета', 'медные монеты', 'медных монет']) + `, знак: ${signRu(m[3]!)}`; const g = Object.values(GOODS).find((x) => x.one === m![4] || x.many === m![4]); if (g) return put(g.ru); } return undefined;
}
function one(en: string): string | undefined {
  if (DONE[en]) return DONE[en]; let m = /^(half an hour|an hour|[\d.]+ hours) of help$/.exec(en); if (m) return 'помощь в работе, ' + HOURS(m[1]!); m = /^(?:a promise of )?(\d+) portions?(?: of food)?$/.exec(en); if (m) { const n = Number(m[1]), s = `${n} ${many(n, 'порция', 'порции', 'порций')} еды`; return en.startsWith('a promise') ? `обещание отдать позже: ${s}` : s; }
  m = /^(.+) that .+ keeps$/.exec(en); if (m) { const x = one(m[1]!); return x && x + ' (лежит на хранении)'; } m = /^what (.+) owes them, (\d+) portions$/.exec(en); if (m) return `чужой долг, порций: ${m[2]}`;
  const p = pieces(en); if (p) return p;
  return thing(en)?.n;
}
/** A list of things that change hands. */
export function bartered(en: string): string | undefined { const l = en.split(/ and (?=(?:an?|half|what|[\d.]+) )/).map(one); return l.some((x) => x === undefined) ? undefined : l.join(' и '); }
/** Counted things that lie in one place: "60 copper rings", "a heap of shells". The number keeps them from changing with the case. */
export function lying(en: string): Noun | undefined {
  const of = /^(?:a )?heap of (.+)$/.exec(en), x = of ? pieces('5 ' + of[1])?.slice(2) : pieces(en); if (!x) return undefined;
  return of ? tail(noun('куча'), ' ' + x) : { kind: 'p', n: x, g: x, d: x, a: x, i: x, p: x };
}
/** What is given for what, in one breath. */
export function dealt(en: string): string | undefined { const [a, b, more] = en.split(' for '), x = a && bartered(a), y = b && bartered(b); return x && y && more === undefined ? `${x} за: ${y}` : undefined; }
export const MONIES = `
{p} gave {q} {V} for {H} | Обмен. {p} {q.d}: {V}. Взамен: {H}
{p} gives {q} {V} for {H}. | Обмен. {p} {q.d}: {V}. Взамен: {H}.
{p} and {q} came to no bargain over {V} | {p} и {q} не сторговались. О чём шла речь: {V}
{p} came home with {V} | {p~принёс} домой: {V}
{p} gave {q} {V} for {n} portions that were owed | {p~отдал} {q.d} долг. Вместо порций еды ({n}): {V}
{p} gave {q} {V} as their part of the year | {p~отдал} {q.d} годовую подать: {V}
{p} gave {q} {V} when they moved in together | {p~подарил} {q.d} при начале общей жизни: {V}
{p} asks every house for {V} a year instead of a part of the harvest | {p} берёт теперь с каждого дома в год вместо доли урожая: {V}
{p} says that every house is to give {V} a year, and no part of the harvest any more. | {p} объявляет подать с каждого дома на год: {V}. Доли урожая больше не нужно.
{p} gave {q} {V} for a song | {p~отдал} {q.d} за песню: {V}
{p} gave {q} {V} because they had nothing | {p~отдал} {q.d}, потому что там ничего не было: {V}
{p} gave {q} {V} for the prayers | {p~отдал} {q.d} за молитвы: {V}
{p} left {V} with {q} to keep | {p~оставил} {q.d} на хранение: {V}
{p} could not give back what {q} had left with them | {p} не {p~смог} вернуть то, что {q~оставил} на хранение {q}
{p} cannot give back what others left there. | {p} не может вернуть то, что оставили на хранение.
{p} cut a little off {n} pieces with {C} | {p~обрезал} края у монет: {n}. Знак: {C}
{p} wants nothing taken in payment but pieces with {C} | {p} хочет, чтобы в уплату брали только монеты с одним знаком: {C}
{p} wants nothing taken in payment but pieces with {C}. | {p} хочет, чтобы в уплату брали только монеты с одним знаком: {C}.
{p} did for {q} the work they had promised | {p~сделал} для {q.g} обещанную работу
{p} struck {n} pieces of silver with {C} on them | {p~отчеканил} серебряных монет: {n}. Знак: {C}
{p} struck {n} pieces of copper with {C} on them | {p~отчеканил} медных монет: {n}. Знак: {C}
{p} struck {n} pieces of silver with {C} on them for {q} | {p~отчеканил} для {q.g} серебряных монет: {n}. Знак: {C}
{p} struck {n} pieces of copper with {C} on them for {q} | {p~отчеканил} для {q.g} медных монет: {n}. Знак: {C}
{p} strikes {C} into small pieces of metal, one after another. | {p} выбивает на кусочках металла один и тот же знак: {C}.
{p} struck {n} pieces that pass for those with {C} | {p~сделал} поддельные монеты: {n}. Знак: {C}
{p} asked for pieces of silver with {C} on them | {p~заказал} серебряные монеты. Знак: {C}
{p} asked for pieces of copper with {C} on them | {p~заказал} медные монеты. Знак: {C}
{p} asked for pieces of silver with {C} on them in the name of {g} | {p~заказал} серебряные монеты от имени общины «{g}». Знак: {C}
{p} asked for pieces of copper with {C} on them in the name of {g} | {p~заказал} медные монеты от имени общины «{g}». Знак: {C}
{q} woke and {V} were gone | Пока {q~спал} {q}, кто-то забрал: {V}
I woke and {V} of mine were gone. Nobody saw who took them. | Пока я {M~спал}, у меня забрали: {V}. Кто это был, никто не видел.
{p} found that a piece with {C} from {q} was not good metal | {p~обнаружил}, что монета от {q.g} из плохого металла. Знак: {C}
{p} found that a piece with {C} from {q} was too light | {p~обнаружил}, что монета от {q.g} слишком лёгкая. Знак: {C}
{p} shows a piece with {C} that is not good metal. | {p} показывает монету из плохого металла. Знак: {C}.
{p} shows a piece with {C} that is too light. | {p} показывает слишком лёгкую монету. Знак: {C}.
They saw that the piece you gave was a bad one. | Было видно, что ваша монета плохая.
You have seen {M} given for other things here about {n} times. One went for about {k} minutes of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}. За одну штуку отдавали работу. Минут: {k}.
You have seen {M} given for other things here about {n} times. One went for about an hour of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}. За одну штуку отдавали около часа работы.
You have seen {M} given for other things here about {n} times. One went for about {k} hours of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}. За одну штуку отдавали работу. Часов: {k}.
You have seen {M} given for other things here about {n} times, and refused {m} times. One went for about {k} minutes of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}, не взяли: {m}. За одну штуку отдавали работу. Минут: {k}.
You have seen {M} given for other things here about {n} times, and refused {m} times. One went for about an hour of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}, не взяли: {m}. За одну штуку отдавали около часа работы.
You have seen {M} given for other things here about {n} times, and refused {m} times. One went for about {k} hours of work. | Вы видели, как здесь отдают {M} за другие вещи. Раз: {n}, не взяли: {m}. За одну штуку отдавали работу. Часов: {k}.
You have by you: {V}. | У вас с собой: {V}.
What you owed {p} you owe {q} now. | То, что вы были должны {p.d}, вы теперь должны {q.d}.
{P} got what {q} had put by in small things | {P} получили то, что {q~скопил} {q}
Most people at {l} now take {M} for nearly anything | В этом месте почти всё теперь отдают за {M}. Место: {l}
People at {l} no longer take {M} for whatever they give | Здесь больше не считают на {M}. Место: {l}
It has changed hands. | Обмен состоялся.
It was not to be had any more. | Этого уже не было.
You are too far from each other. | Вы слишком далеко друг от друга.
You have no {z}. | У вас этого нет: {z}.
They have no {z}. | Здесь этого не предложат: {z}.
They are too young for that. | Для этого ещё слишком мало лет.
`;
/** Several of a sort, as one names them without a number. */
export const OVER: Record<string, string> = { shell: 'ракушки', salt: 'бруски соли', bead: 'бусины', ring: 'медные кольца', fur: 'шкурки', silver: 'кусочки серебра', old: 'старые монеты' };
export const accusativeOf = (en: string): string | undefined => { const k = Object.keys(GOODS).find((x) => GOODS[x]!.many === en), m = /^(silver|copper) pieces with (.+)$/.exec(en); return k ? OVER[k] : m ? `${m[1] === 'silver' ? 'серебряные' : 'медные'} монеты (знак: ${signRu(m[2]!)})` : undefined; };