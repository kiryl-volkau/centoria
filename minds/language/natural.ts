// Languages that people outside speak too. Whoever knows one gets the words as they are. Whoever half knows it gets the words
// they know, and of all others only a sound that stays the same for the same word. A mind would understand the real word at
// once, whoever it thinks for, so the real word never reaches somebody who does not know it.
import { sound } from '../../client/src/ui/ru/sound.ts';
import { analyse, COMMON_RANK, looksEnglish } from './words.ts';

export type Natural = 'ru' | 'en';
/** The words a newcomer picks up first, the most common in front. */
const FIRST = 'и в не на я что он с это как но да ты мы вы она они так нет все всё его её их у к по за из от о же бы был была было были быть есть меня мне тебя тебе нас нам вас вам мой моя моё твой твоя наш ваш свой кто где когда почему куда здесь там сюда туда тут то тот та эта этот эти если или уже ещё только очень можно нельзя надо нужно хочу хочешь хочет могу можешь может знаю знаешь знает вижу видишь видел думаю говорить говоришь говорит сказал сказала скажи идти идёт иди идём пойдём пришёл пришла прийти дай дать дал дала возьми взять сделать сделал делать делаешь есть ешь пить пей спать хорошо плохо хороший плохой большой маленький новый старый один два три много мало сегодня завтра вчера сейчас потом утро день вечер ночь год человек люди мужчина женщина ребёнок дети мать отец мама папа сын дочь брат сестра друг имя дом дверь огонь вода море рыба хлеб еда зерно лодка плот берег остров дерево камень земля небо солнце дождь снег ветер книга слово рука глаз голова сердце жизнь смерть бог работа помощь помоги спасибо пожалуйста здравствуй привет прощай'.split(' ');
const ENDING = /(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|ешь|ишь|ете|ите|ают|яют|уют|ала|яла|ила|ела|али|яли|или|ели|ать|ять|ить|еть|ает|яет|ует|ией|иям|иях|ах|ях|ов|ев|ей|ам|ям|ом|ем|ём|ой|ый|ий|ая|яя|ое|ее|ые|ие|ую|юю|ых|их|ым|им|ит|ет|ёт|ут|ют|ат|ят|ал|ял|ил|ел|ия|ию|ии|[аяыиуюоеьй])$/;
/** Enough to find a word again in another case or person. */
export function stemRu(word: string): string {
  let w = word.toLowerCase().replaceAll('ё', 'е').replace(/(?<=.{4})с[яь]$/, '');
  for (let i = 0; i < 2; i++) { const s = w.replace(ENDING, ''); if (s.length < 3 || s === w) break; w = s; if (i === 0 && !/(?:[аяиеуюо]л|нн?)$/.test(w)) break; }
  return w;
}
const RANK = new Map<string, number>();
FIRST.forEach((w, i) => { const s = stemRu(w); if (!RANK.has(s)) RANK.set(s, i); });

const CYRILLIC = /\p{Script=Cyrillic}/u;
const share = (s: string): number => (s.match(/\p{Script=Cyrillic}/gu)?.length ?? 0) / Math.max(1, s.match(/\p{L}/gu)?.length ?? 0);
/** What a text is written in, by its letters. undefined without any. */
export const scriptOf = (s: string): Natural | undefined => (/\p{L}/u.test(s) ? (share(s) > 0.4 ? 'ru' : 'en') : undefined);

function hash(seed: number, text: string): number { let h = (2166136261 ^ seed) >>> 0; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; return (h ^ (h >>> 13)) >>> 0; }
/** How each language sounds to somebody who does not know it, in the letters of their own. */
const EAR: Record<Natural, { on: string[]; vo: string[]; co: string[] }> = {
  ru: { on: 't d k g b p v z zh sh ch l r n m h pr st sk vl kr dn'.split(' '), vo: 'a e i o u ya yu y'.split(' '), co: ['', 't', 'k', 'n', 'sh', 's', 'm', 'l', 'zh', 'v'] },
  en: { on: 'т д к г б п ф в с з ш ч л р н м х тр ст сп бл пл кр гр'.split(' '), vo: 'а э и о у ай эй оу'.split(' '), co: ['', 'т', 'к', 'н', 'нг', 'с', 'м', 'л', 'рд', 'нт'] },
};
function unknown(lang: Natural, seed: number, stem: string, length: number): string {
  const e = EAR[lang];
  for (let turn = 0; ; turn++) {
    let h = hash(seed + turn * 7919, stem), out = ''; const pick = (from: string[]): string => { const x = from[h % from.length]!; h = hash(seed, h + stem); return x; };
    // Two syllables are hardly ever a word by chance.
    for (let i = 0, n = length > 8 ? 3 : length > 2 || turn > 10 ? 2 : 1; i < n; i++) out += pick(e.on) + pick(e.vo) + (i === n - 1 ? pick(e.co) : '');
    if (turn > 20 || !(lang === 'ru' ? looksEnglish(out) : RANK.has(stemRu(out)))) return out;
  }
}

/** 0 for the words everybody picks up first, near 1 for rare ones. The same for one word at any time. */
function rarity(lang: Natural, seed: number, stem: string): number {
  const h = hash(seed ^ 0x5bd1e995, stem) / 4294967296, rank = lang === 'ru' ? RANK.get(stem) : COMMON_RANK.get(stem), of = lang === 'ru' ? RANK.size : COMMON_RANK.size;
  return rank === undefined ? 0.4 + 0.58 * h : 0.03 + 0.45 * (rank / of) + 0.25 * h;
}
const LATIN: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
/** A Russian name in the letters the record is kept in. */
export const latin = (s: string): string => s.replace(/\p{Script=Cyrillic}+/gu, (w) => { const up = w[0] !== w[0]!.toLowerCase(), out = [...w.toLowerCase()].map((c) => LATIN[c] ?? c).join(''); return up ? out.charAt(0).toUpperCase() + out.slice(1) : out; });

/** Names as they are heard, by the beginning that no case changes. */
export class Called {
  private of: ReadonlySet<string> | undefined; private size = -1; private by = new Map<string, string>(); private readonly names: () => ReadonlySet<string>;
  constructor(names: () => ReadonlySet<string>) { this.names = names; }
  /** The name in the record's spelling, or undefined when this is no name. */
  find(word: string): string | undefined {
    const now = this.names();
    if (now !== this.of || now.size !== this.size) { this.of = now; this.size = now.size; this.by = new Map(); for (const n of now) for (const part of new Set([n, n.split(' ')[0]!])) if (/^[A-Z]/.test(part)) { this.by.set(part.toLowerCase(), part); this.by.set(cut(sound(part)), part); } }
    return this.by.get(word.toLowerCase()) ?? (CYRILLIC.test(word) ? this.by.get(cut(word)) : undefined);
  }
}
export const cut = (s: string): string => { const w = s.toLowerCase().replaceAll('ё', 'е'), t = w.replace(/(?:ами|ями|ом|ем|ой|ей|ою|ею|[аяыиуюоеьй])$/, ''); return t.length > 2 ? t : w; };

const TOKEN = /(```[\s\S]*?```|`[^`\n]*`|[a-z][a-z0-9+.-]{0,15}:\/\/[^\s<>"']+)|([\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*)/gu;
/** What reaches somebody who knows this much of it. */
export function heardAs(lang: Natural, seed: number, text: string, fluency: number, called: Called): { text: string; understood: number } {
  let understood = 0;
  const out = text.replace(TOKEN, (all: string, code: string | undefined, word: string | undefined, at: number) => {
    if (code !== undefined || !word) return all;
    const name = /^\p{Lu}/u.test(word) ? called.find(word) ?? (at > 0 && !/[.!?…:\n"«“]\s*$/.test(text.slice(0, at)) && !/^I(?:['’]|$)/.test(word) && lang === 'ru' ? latin(word) : undefined) : undefined;
    if (name) return lang === 'ru' ? name : sound(name);
    // What stands in English until somebody has put it into Russian is as common as its English words are.
    const low = word.toLowerCase().replaceAll('’', "'"), of: Natural = CYRILLIC.test(low) ? 'ru' : 'en', stem = of === 'ru' ? stemRu(low) : analyse(low.replace(/'s$/, '')).stem;
    if (rarity(of, seed, stem) <= fluency) { understood++; return word; }
    const s = unknown(lang, seed, stem, low.length); return /^\p{Lu}/u.test(word) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  });
  return { text: out, understood };
}
