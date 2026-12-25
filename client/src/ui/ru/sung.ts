// The sentences about tunes, in the form of templates.ts. K is a tune as somebody names it in passing: what it is for, what it is called and who made it.
import { ask } from './free.ts';
import type { Case, Noun } from './noun.ts';
import { anybody } from './things.ts';

const CASES: readonly Case[] = ['n', 'g', 'd', 'a', 'i', 'p'];
const KINDS: Record<string, readonly [Noun['kind'], ...string[]]> = {
  lullaby: ['f', 'колыбельная', 'колыбельной', 'колыбельной', 'колыбельную', 'колыбельной', 'колыбельной'], 'work song': ['f', 'рабочая песня', 'рабочей песни', 'рабочей песне', 'рабочую песню', 'рабочей песней', 'рабочей песне'],
  dance: ['m', 'плясовой напев', 'плясового напева', 'плясовому напеву', 'плясовой напев', 'плясовым напевом', 'плясовом напеве'], march: ['m', 'походный напев', 'походного напева', 'походному напеву', 'походный напев', 'походным напевом', 'походном напеве'],
  lament: ['m', 'плач', 'плача', 'плачу', 'плач', 'плачем', 'плаче'], hymn: ['m', 'гимн', 'гимна', 'гимну', 'гимн', 'гимном', 'гимне'], song: ['f', 'песня', 'песни', 'песне', 'песню', 'песней', 'песне'], call: ['m', 'клич', 'клича', 'кличу', 'клич', 'кличем', 'кличе'],
};
export const TUNE = '(?:a (?:lullaby|work song|dance|march|lament|hymn|song|call)(?: called "[^"]{1,120}")?)';
export function tune(en: string): Noun | undefined {
  const m = /^a (lullaby|work song|dance|march|lament|hymn|song|call)(?: called "([^"]+)")?(?: by (.+))?$/.exec(en); if (!m) return undefined;
  const k = KINDS[m[1]!]!, name = m[2] ? ask(m[2], 'name') : '', by = m[3] ? anybody(m[3]) : undefined; if (name === undefined || m[3] && !by) return undefined;
  const out = { kind: k[0] } as Noun; CASES.forEach((c, i) => { out[c] = k[i + 1]! + (name ? ' «' + name.replace(/^«|»$/g, '') + '»' : '') + (by ? ' (автор: ' + by.n + ')' : ''); }); return out;
}
export const SUNG = `# Tunes
{p} made {K} | Новый напев: {K}. Кто сложил: {p}
{p} made {K}, for {q} | Новый напев: {K}. Кто сложил: {p}, для кого: {q}
{p} made another version of {K} | {p~переделал} {K.a} по-своему
{p} made another version of {K}, for {q} | {p~переделал} {K.a} по-своему. Для кого: {q}
{p} put words to {K} | {p~придумал} слова. Напев: {K}
{p} put words to {K}, for {q} | {p~придумал} слова. Напев: {K}. Для кого: {q}
{p} has {K} in their ear a little differently | {p~запомнил} {K.a} немного иначе
{p} learned {K} | {p~выучил} {K.a}
{p} learned {K} from {q} | {p~выучил} {K.a}. От кого: {q}
{p} learned {K} from a sheet | {p~выучил} {K.a} по записи
{p} wrote down {K} | {p~записал} {K.a}
{p} sang {K} | {p~спел} {K.a}
{p} sang {K}: {x} | {p~спел} {K.a}: «{x}»
{p} and {n} others sang {K} | {p~спел} {K.a}, подпевали: {n}
{p} joined in with {K} | {p~подхватил} {K.a}
{p} played {K} on {t} | {p~сыграл} {K.a}. Инструмент: {t}
Many can sing {K} | Многие теперь поют {K.a}
Nobody knows {K} any more | Больше никто не помнит {K.a}
A box played {K} | Ящик сыграл {K.a}
A box played {K}, by a program of {p} | Ящик сыграл {K.a}. Чья программа: {p}
{p} sings {K}. | {p} поёт {K.a}.
{p} sings {K}. The words: "{x}" | {p} поёт {K.a}. Слова: «{x}»
{p} plays {K}. | {p} играет {K.a}.
{p} joins in with {K}. | {p} подхватывает {K.a}.
Somebody sings {K}, {w}. | Кто-то поёт {K.a}, {w}.
Somebody sings {K}, {w}. The words: "{x}" | Кто-то поёт {K.a}, {w}. Слова: «{x}»
Somebody plays {K}, {w}. | Кто-то играет {K.a}, {w}.
The box with the round mouth plays {K}. Nobody is singing. | Ящик с круглым ртом играет {K.a}. Никто не поёт.
I can sing {K} now. | Я теперь умею петь: {K}.
I can sing {K} now. I have it from {p}. | Я теперь умею петь: {K}. От кого: {p}.
I made {K} and can sing it. | Я {M~сложил} {K.a} и умею петь.
I made {K}, for {p} and can sing it. | Я {M~сложил} {K.a} и умею петь. Для кого: {p}.
I made words to {K} and can sing it. | Я {M~придумал} слова и умею это петь. Напев: {K}.
I made words to a tune and can sing it. | Я {M~придумал} слова к напеву и умею это петь.
Others sing {K} of yours now. | Другие теперь поют твоё: {K}.
{p} sings you {K} line by line. You do not have it yet. | {p} поёт тебе строку за строкой: {K}. Пока не запомнилось.
You can sing it now: {K}. | Теперь ты умеешь это петь: {K}.
{p} can sing it now. | {p} теперь умеет это петь.
They do not have it yet. | Пока не запомнилось.
You call it {O} now. | Теперь это зовётся «{O}».
What comes is a tune you know already. | Получается напев, который тебе уже знаком.
It is a tune. You can sing it now. | Получился напев. Теперь ты умеешь его петь.
It is a tune. You call it {O}. You can sing it now. | Получился напев. Название: «{O}». Теперь ты умеешь его петь.
you heard {K} from {p} | {p} поёт рядом. Что слышно: {K}
you had to listen to {K} from {p} | {p} поёт рядом, и это не нравится. Что слышно: {K}
you sang for {p} | песня была для {p.g}
making music | поёт и играет
humming the same few notes over and over | напевает одно и то же
singing something line by line | поёт что-то строку за строкой
You know no tune that can be played on this. | Нет знакомого напева, который можно на этом сыграть.
It cannot be played on this. | На этом такого не сыграть.
It does not lie on this instrument. | Этот инструмент до таких нот не достаёт.
It lies too high and too low for your voice. | Для твоего голоса это и слишком высоко, и слишком низко.
Everything you hum turns into a tune that is sung here already. | Что ни напой, выходит то, что здесь уже поют.
You have so many new tunes in your head that they run into one another. Let them settle until tomorrow. | В голове уже столько новых напевов, что они путаются. Пусть улягутся до завтра.`;
