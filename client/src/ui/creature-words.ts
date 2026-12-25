// The words of the owner's page for who an animal is: what it is like, what it does, what it fears and what it remembers.
import type { AnimalTrace, Deed, Dread, Game, Leaning, TraceKind, Want } from '../../../shared/somebody.ts';
import type { Pair } from './words.ts';

/** The two ends of each leaning. */
export const ENDS: Record<Leaning, [low: Pair, high: Pair]> = {
  nerve: [['shy', 'робость'], ['bold', 'смелость']], wonder: [['set in its ways', 'любовь к привычному'], ['curious', 'любопытство']], herd: [['a loner', 'одиночество'], ['fond of company', 'любовь к компании']], greed: [['easily content', 'умеренность'], ['greedy', 'жадность']],
  will: [['yielding', 'уступчивость'], ['stubborn', 'упрямство']], play: [['earnest', 'серьёзность'], ['playful', 'игривость']], gentle: [['quick to bite', 'кусачесть'], ['gentle', 'кротость']], wit: [['slow', 'недогадливость'], ['clever', 'смышлёность']],
};
export const DOING: Record<Deed, Pair> = {
  grazes: ['looks for food', 'ищет еду'], rests: ['rests', 'отдыхает'], keeps: ['stands in its own spot', 'стоит на своём месте'], joins: ['goes to its friend', 'идёт к другу'], parts: ['keeps apart', 'держится в стороне'], follows: ['follows its person', 'ходит за своим человеком'], roams: ['wanders about', 'бродит'], plays: ['plays', 'играет'], spars: ['fights with its rival', 'дерётся с соперником'], steals: ['steals food', 'таскает еду'],
  watches: ['watches people', 'смотрит на людей'], begs: ['comes for food', 'подходит за едой'], waits: ['waits at a distance', 'ждёт поодаль'], shies: ['shies away', 'шарахается'], bites: ['bites or butts', 'кусается или бодается'], barks: ['barks', 'лает'], balks: ['will not be led', 'упирается на поводу'], sniffs: ['sniffs at a strange smell', 'принюхивается к чужому запаху'], mourns: ['mourns', 'горюет'], seeks: ['looks for somebody', 'кого-то ищет'], treks: ['is on its way home', 'идёт домой издалека'], comes: ['comes nearer', 'подходит ближе'], withdraws: ['turns away', 'уходит прочь'],
};
export const DREADED: Record<Dread, Pair> = { strangers: ['strangers', 'чужих'], dogs: ['dogs', 'собак'], fire: ['fire', 'огня'], rain: ['rain', 'дождя'], children: ['children', 'детей'], crowds: ['crowds', 'толпы'] };
export const PLAYED: Record<Game, Pair> = { chase: ['chasing', 'догонялки'], circles: ['running in circles', 'бег по кругу'], leaps: ['leaping', 'прыжки'], ambush: ['lying in wait and pouncing', 'засада и бросок'] };
export const WANTED: Record<Want['k'], [alone: Pair, of: (who: string) => Pair]> = {
  mourn: [['It mourns.', 'Горюет.'], (x) => [`It mourns: ${x}.`, `Горюет. По кому: ${x}.`]], seek: [['It is looking for somebody.', 'Кого-то ищет.'], (x) => [`It is looking for somebody: ${x}.`, `Ищет. Кого: ${x}.`]], home: [['It wants to go back to where it lived before.', 'Хочет туда, где был прежний дом.'], () => ['It wants to go back to where it lived before.', 'Хочет туда, где был прежний дом.']],
};
/** What is left of something in its memory. Whoever it was stands beside it as a link. */
export const TRACED: Record<TraceKind, Pair> = {
  grew: ['grew up together', 'росли вместе'], young: ['its young', 'детёныш'], fed: ['gave it food', 'еда из рук'], stroked: ['stroked it', 'ласка'], milked: ['milked it', 'дойка'], shorn: ['sheared it', 'стрижка'], caught: ['caught it in the wild', 'поимка на воле'], given: ['was good to it', 'доброе обращение'], freed: ['saved it', 'спасение'],
  hit: ['hit it', 'удар'], scared: ['frightened it', 'испуг'], hurt: ['was hurt here', 'боль в этом месте'], food: ['found food here', 'еда в этом месте'], played: ['played together', 'общие игры'], fought: ['fought', 'драка'], beside: ['spent time side by side', 'время бок о бок'], lost: ['died', 'смерть'], again: ['found again', 'встреча после разлуки'], strange: ['smelt wrong', 'чужой запах'], came: ['found the way back', 'дорога домой найдена'],
};
export const often = (x: AnimalTrace): Pair | undefined => (x.n < 2 ? undefined : [`${x.n} times`, `${x.n} ${x.n % 10 > 1 && x.n % 10 < 5 && (x.n % 100 < 10 || x.n % 100 > 20) ? 'раза' : 'раз'}`]);
