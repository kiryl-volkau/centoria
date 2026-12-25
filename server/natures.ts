// Bodies that are no longer as they were. What such a body gives, what it cannot bear, what it needs, how it passes on and what ends it
// is put together for each world anew, by chance, by a program or by a mind. The person in it stays who they are: they keep mind, memory,
// ties and speech, feel what their body does, and do with it what they decide. Others see signs, nobody is told a name for it.
// Whoever is under thirteen never gets it, and a visitor only by saying yes. How people act on it by habit is in nature-ways.ts.
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Both, Cure, Give, Need, Pass, Source, Take, Way } from '../shared/strange.ts';
import type { Look } from '../shared/scene.ts';
import type { Charm, EventRecord, Person } from './state.ts';
import type { World } from './world.ts';
import { BODY, STRANGE } from './strange-switch.ts';
import { conduct, die, harm, schedule, wake } from './life.ts';
import { blessed } from './divine-switch.ts';
import { stir } from './soul.ts';
import { feel, tieOf } from './ties.ts';
import { chance, clamp, dist2, list, newId } from './util.ts';

export interface Nature {
  id: Id; is: 'nature'; t: number; source: Source; name: Both; hue: number;
  gives: Give[]; /** How much, from 0.2 to 1. hurts takes strength, otherwise it only frightens. */ takes: { what: Take; v: number; hurts: boolean }[];
  /** days: how long the body goes without before it asks. */ needs?: { what: Need; days: number };
  passes: { by: Pass; /** Chance at each occasion. */ odds: number }; /** Hours until it has taken hold. */ hours: number;
  cure?: { by: Cure; times: number }; marks: Mark[]; /** The program that made it and what it asked for, so that the same call means the same body. */ key?: string;
  ever: number; cured: number; died: number;
}
/** Kept with the person. */
export interface OtherBody {
  id: Id; t: number; wholeT: number; whole?: true; way: Way; from?: Id; /** How many bodies it went through before. */ gen: number;
  fedT: number; cured: number; /** The last time something eased it. */ easedT?: number; /** How often an animal had to do since they last had a person's blood. */ thin?: number; was?: Partial<Look>; /** The day of birth before it stopped counting. */ bornT?: number;
  toldT?: Partial<Record<string, number>>; /** What others see on them. */ signs?: string[]; seen?: Id[]; passed: number; triedT?: number;
}
export type Mark = 'colourless' | 'veins' | 'silver' | 'amber' | 'white' | 'still' | 'bark' | 'salt' | 'moss' | 'shadow' | 'teeth' | 'earth' | 'cold_skin' | 'humming' | 'ink';

// ------------------------------------------------------------ words
const b = (en: string, ru: string): Both => ({ en, ru });
interface Trait { page: Both; /** What the bearer feels of it all the time, or when it comes. */ feels: string }
export const GIVES: Record<Give, Trait> = {
  ageless: { page: b('does not grow older', 'не стареет'), feels: 'Your face and your hands stay as they were on the day it took hold.' },
  keen: { page: b('sees in the dark', 'видит в темноте'), feels: 'You see in the dark almost as by day.' },
  strong: { page: b('has the strength of three', 'силён за троих'), feels: 'Your arms are much stronger than they were.' },
  quick: { page: b('walks twice as fast', 'ходит вдвое быстрее'), feels: 'Your legs carry you much faster than before.' },
  closes: { page: b('heals within hours', 'раны заживают за часы'), feels: 'Wounds close on you within hours.' },
  warm: { page: b('feels no cold', 'не чувствует холода'), feels: 'Cold does nothing to you any more.' },
  tireless: { page: b('hardly tires', 'почти не устаёт'), feels: 'You hardly tire.' },
  sated: { page: b('needs no bread and little water', 'не нуждается в хлебе и почти не пьёт'), feels: 'You do not hunger for bread any more, and you hardly thirst.' },
  light_foot: { page: b('walks on water', 'ходит по воде'), feels: 'Water carries you when you step on it.' },
  glow: { page: b('gives off light', 'светится'), feels: 'A weak light comes from your skin, and you cannot put it out.' },
};
export const TAKES: Record<Take, { hurts: Trait; frightens: Trait; cause: string }> = {
  light: { cause: 'daylight on the skin', hurts: { page: b('daylight burns the skin', 'дневной свет жжёт кожу'), feels: 'Daylight burns on your skin.' }, frightens: { page: b('afraid of daylight', 'боится дневного света'), feels: 'Daylight makes your heart race, and you want to be out of it.' } },
  water: { cause: 'water on the skin', hurts: { page: b('rain and water burn', 'дождь и вода обжигают'), feels: 'Water burns where it touches you.' }, frightens: { page: b('afraid of rain and water', 'боится дождя и воды'), feels: 'Water on your skin fills you with dread.' } },
  iron: { cause: 'the touch of iron', hurts: { page: b('iron in the hand hurts', 'железо в руках причиняет боль'), feels: 'Iron hurts where you touch it.' }, frightens: { page: b('cannot bear iron close by', 'не выносит железа рядом'), feels: 'The nearness of iron makes your hair stand up.' } },
  bells: { cause: 'the sound of a bell', hurts: { page: b('the sound of a bell hurts', 'звон колокола причиняет боль'), feels: 'The bell goes through your head like a nail.' }, frightens: { page: b('afraid of bells', 'боится колоколов'), feels: 'The bell fills you with dread.' } },
  fire: { cause: 'the nearness of fire', hurts: { page: b('the nearness of fire hurts', 'близость огня причиняет боль'), feels: 'The fire hurts you from three steps away.' }, frightens: { page: b('afraid of fire', 'боится огня'), feels: 'The fire close by makes your heart race.' } },
  cold: { cause: 'cold that others hardly felt', hurts: { page: b('cold does them harm at once', 'холод сразу вредит'), feels: 'The cold bites into you far deeper than into others.' }, frightens: { page: b('afraid of the cold', 'боится холода'), feels: 'The cold frightens you as it never did.' } },
  crowd: { cause: 'the nearness of many people', hurts: { page: b('many people close by drain them', 'толпа вытягивает силы'), feels: 'So many people close by take the strength out of you.' }, frightens: { page: b('cannot bear many people close by', 'не выносит, когда вокруг много людей'), feels: 'So many people close by make it hard to breathe.' } },
};
export const NEEDS: Record<Need, { page: Both; asks: string; way: string }> = {
  blood: { page: b('warm blood, of an animal or a person', 'тёплая кровь, животного или человека'), asks: 'warm blood', way: 'An animal has it, and so has a person.' },
  raw: { page: b('raw meat or fish', 'сырое мясо или рыба'), asks: 'raw meat or fish', way: 'It has to be uncooked.' },
  sea: { page: b('sea water', 'морская вода'), asks: 'salt water', way: 'It is there wherever the sea or a lake touches the land.' },
  earth: { page: b('earth from a grave', 'земля с могилы'), asks: 'the earth of a grave', way: 'It lies on every grave.' },
  ash: { page: b('ash', 'зола'), asks: 'ash', way: 'It lies in every hearth.' },
  moon: { page: b('an hour under the night sky', 'час под ночным небом'), asks: 'the open sky at night', way: 'You have to stand under it.' },
  iron: { page: b('the taste of iron', 'вкус железа'), asks: 'the taste of iron', way: 'Any tool of iron has it.' },
  breath: { page: b('the breath of a sleeper', 'дыхание спящего'), asks: 'the breath of somebody asleep', way: 'Whoever sleeps has it, and wakes more tired.' },
};
export const PASSES: Record<Pass, Both> = {
  bite: b('by a bite', 'через укус'), touch: b('by touch and closeness', 'через прикосновение и близость'), blood: b('by blood, in a fight or while tending a wound', 'через кровь, в драке или при перевязке'), cup: b('by a shared cup and table', 'через общую чашу и стол'),
  grave: b('from the grave of whoever had it, to those who stand there', 'от могилы того, кто это носил, к тем, кто у неё стоит'), word: b('by talking with whoever has it', 'через разговор с тем, кто это носит'), none: b('does not pass on', 'не передаётся'),
};
export const CURES: Record<Cure, Both> = {
  herbs: b('herbs from another’s hand', 'травы из чужих рук'), sea: b('a bath in open water', 'купание в открытой воде'), bells: b('the sound of a bell', 'звон колокола'), sun: b('an hour in full daylight', 'час на ярком свету'), smoke: b('the smoke of a fire, close by', 'дым огня совсем рядом'),
  iron: b('iron laid on the skin', 'железо, приложенное к коже'), fasting: b('going without what the body asks for', 'если не давать телу того, что оно просит'), name: b('their name, spoken by somebody who loves them', 'имя, произнесённое тем, кто любит'), giver: b('only the end of the one it came from', 'только конец того, от кого это пришло'),
};
/** sign goes after a name, as in "Bruno, with skin that has no colour in it". */
export const MARKS: Record<Mark, { sign: string; page: Both; look?: Partial<Look>; who: Both }> = {
  colourless: { sign: 'with skin that has no colour in it', page: b('skin without any colour', 'кожа без всякого цвета'), look: { skin: 0 }, who: b('The pale', 'Бледные') },
  veins: { sign: 'with dark lines under the skin', page: b('dark lines under the skin', 'тёмные линии под кожей'), who: b('The dark-veined', 'Темножилые') },
  silver: { sign: 'with eyes like dull silver', page: b('eyes like dull silver', 'глаза как тусклое серебро'), look: { eyeHue: 210 / 360 }, who: b('The silver-eyed', 'Среброглазые') },
  amber: { sign: 'with eyes that throw light back', page: b('eyes that throw light back', 'глаза отсвечивают в темноте'), look: { eyeHue: 45 / 360 }, who: b('The bright-eyed', 'Ясноглазые') },
  white: { sign: 'with hair gone white', page: b('white hair', 'белые волосы'), look: { hairHue: 1.6, hairDark: 0 }, who: b('The white-haired', 'Беловолосые') },
  still: { sign: 'hardly ever blinking', page: b('hardly ever blinks', 'почти не моргает'), who: b('The unblinking', 'Немигающие') },
  bark: { sign: 'with skin as rough as bark', page: b('skin as rough as bark', 'кожа шершавая, как кора'), who: b('The bark-skinned', 'Корокожие') },
  salt: { sign: 'with white salt at the temples', page: b('salt at the temples', 'соль на висках'), who: b('The salted', 'Солёные') },
  moss: { sign: 'with green under the nails', page: b('green under the nails', 'зелень под ногтями'), who: b('The green-handed', 'Зеленорукие') },
  shadow: { sign: 'with a shadow fainter than other people’s', page: b('a faint shadow', 'слабая тень'), who: b('The faint-shadowed', 'Слаботенные') },
  teeth: { sign: 'with eye teeth longer than other people’s', page: b('long eye teeth', 'длинные клыки'), who: b('The long-toothed', 'Длиннозубые') },
  earth: { sign: 'smelling of wet earth', page: b('a smell of wet earth', 'запах сырой земли'), who: b('The earthy', 'Землистые') },
  cold_skin: { sign: 'with frost on their sleeves', page: b('frost on the sleeves', 'иней на рукавах'), who: b('The frosted', 'Заиндевелые') },
  humming: { sign: 'with a low hum about them', page: b('a low hum about them', 'тихий гул вокруг'), who: b('The humming', 'Гудящие') },
  ink: { sign: 'with fingertips black as ink', page: b('black fingertips', 'чёрные кончики пальцев'), who: b('The black-fingered', 'Чернопалые') },
};
const SHUN: Record<Take, Both> = { light: b('who shun the light', 'что сторонятся света'), water: b('who shun water', 'что сторонятся воды'), iron: b('who shun iron', 'что сторонятся железа'), bells: b('who shun the bell', 'что бегут от колокола'), fire: b('who shun the fire', 'что сторонятся огня'), cold: b('who fear the frost', 'что боятся мороза'), crowd: b('who keep apart', 'что держатся в стороне') };
const HAVE: Record<Give, Both> = { ageless: b('who do not age', 'что не стареют'), keen: b('who see at night', 'что видят ночью'), strong: b('of the strong arms', 'с сильными руками'), quick: b('who outrun horses', 'что ходят быстрее всех'), closes: b('whom no wound keeps', 'на ком заживает всё'), warm: b('who feel no frost', 'что не мёрзнут'), tireless: b('who do not rest', 'что не устают'), sated: b('who do not eat', 'что не едят'), light_foot: b('who walk on water', 'что ходят по воде'), glow: b('who shine', 'что светятся') };

// ------------------------------------------------------------ made
/** null says that there is none of it, what is left out is drawn. */
export type Spec = Partial<Pick<Nature, 'gives' | 'takes' | 'hours' | 'marks'>> & { needs?: Nature['needs'] | null; cure?: Nature['cure'] | null; passes?: { by: Pass; odds?: number } };
const keys = <K extends string>(o: Record<K, unknown>): K[] => Object.keys(o) as K[];
/** How likely one occasion is to pass it on. A bite is rare and heavy, a touch happens every day. */
const ODDS: Record<Pass, [number, number]> = { bite: [0.35, 0.8], touch: [0.02, 0.07], blood: [0.12, 0.4], cup: [0.02, 0.06], grave: [0.05, 0.2], word: [0.01, 0.035], none: [0, 0] };
/** A body nobody has seen before. The same seed gives the same one. What a spec sets stays as it is, the rest is drawn. */
export function composeNature(seed: string, salt: string, spec: Spec = {}): Omit<Nature, 'id' | 't' | 'source'> {
  const roll = (k: string): number => chance(seed, 'nature', salt, k), pickSome = <T extends string>(all: T[], n: number, k: string): T[] => [...all].sort((x, y) => roll(k + x) - roll(k + y)).slice(0, n);
  const gives = spec.gives ?? pickSome(keys(GIVES), 1 + Math.floor(roll('gives') * 2.6), 'g');
  // Nothing is given that the same body cannot live with.
  const barred = (t: Take): boolean => t === 'cold' && gives.includes('warm') || t === 'water' && gives.includes('light_foot') || t === 'light' && gives.includes('glow');
  const takes = spec.takes ?? pickSome(keys(TAKES).filter((t) => !barred(t)), 1 + Math.floor(roll('takes') * 2.2), 't').map((what, i) => ({ what, v: 0.35 + 0.65 * roll('v' + what), hurts: i === 0 || roll('hurts' + what) < 0.4 }));
  const needs = spec.needs === null ? undefined : spec.needs ?? (roll('needs') < 0.62 ? { what: pickSome(keys(NEEDS).filter((n) => !(n === 'iron' && takes.some((t) => t.what === 'iron')) && !(n === 'sea' && takes.some((t) => t.what === 'water'))), 1, 'n')[0]!, days: 1.5 + 5 * roll('days') } : undefined);
  const by: Pass = spec.passes?.by ?? (roll('passes') < 0.4 ? 'none' : needs?.what === 'blood' && roll('bites') < 0.7 ? 'bite' : pickSome(['touch', 'blood', 'cup', 'grave', 'word', 'bite'] as Pass[], 1, 'p')[0]!), [lo, hi] = ODDS[by];
  const cures = keys(CURES).filter((c) => !(c === 'fasting' && !needs) && !(c === 'giver' && by === 'none') && !(c === 'sea' && needs?.what === 'sea') && !(c === 'iron' && needs?.what === 'iron'));
  // What does not pass on may have no end but death. What does pass on always has one that can be found.
  const cure = spec.cure === null ? undefined : spec.cure ?? (by === 'none' && roll('endless') < 0.4 ? undefined : { by: pickSome(/* What goes round by mere closeness has an end that people can find. */ by === 'touch' || by === 'cup' || by === 'word' ? cures.filter((c) => c !== 'giver') : cures, 1, 'c')[0]!, times: 1 + Math.floor(roll('times') * 3) });
  const marks = spec.marks?.length ? spec.marks : pickSome(keys(MARKS), 1 + Math.floor(roll('marks') * 2.4), 'm');
  const shun = takes.find((t) => t.hurts) ?? takes[0], tail = shun && roll('named') < 0.6 || !gives.length ? SHUN[shun?.what ?? 'crowd'] : HAVE[gives[0]!], who = MARKS[marks[0]!].who;
  return { is: 'nature', name: { en: who.en + ' ' + tail.en, ru: who.ru + ', ' + tail.ru }, hue: Math.floor(roll('hue') * 360), gives, takes, ...(needs ? { needs } : {}), passes: { by, odds: spec.passes?.odds !== undefined ? Math.min(spec.passes.odds, by === 'bite' || by === 'blood' ? 1 : 0.15) : lo + (hi - lo) * roll('odds') }, hours: spec.hours ?? 6 + 90 * roll('hours') ** 2, ...(cure ? { cure } : {}), marks, ever: 0, cured: 0, died: 0 };
}
/** All of it in one line, for whoever wished for it. */
export function summary(n: Nature): Both { const of = (k: 'en' | 'ru', say: readonly [string, string, string, string, string, string]): string => [n.gives.length ? say[0] + n.gives.map((g) => GIVES[g].page[k]).join(', ') : '', n.takes.length ? n.takes.map((t) => (t.hurts ? TAKES[t.what].hurts : TAKES[t.what].frightens).page[k]).join(', ') : '', n.needs ? say[1] + NEEDS[n.needs.what].page[k] : '', say[2] + PASSES[n.passes.by][k], say[3] + (n.cure ? CURES[n.cure.by][k] : say[4]), say[5] + n.marks.map((m) => MARKS[m].page[k]).join(', ')].filter(Boolean).map(cap).join('. ') + '.'; return { en: of('en', ['Gives: ', 'Needs: ', 'Passes on: ', 'Ends by: ', 'nothing', 'Others see: ']), ru: of('ru', ['Даёт: ', 'Нужно: ', 'Передаётся: ', 'Проходит: ', 'никогда', 'Другие видят: ']) }; }
export const natures = (w: World): Nature[] => [...w.store.t.strange.values()].filter((x): x is Nature => x.is === 'nature');
export const natureOf = (w: World, id: Id | undefined): Nature | undefined => { const x = id ? w.store.t.strange.get(id) : undefined; return x?.is === 'nature' ? x : undefined; };
export function keepNature(w: World, made: Omit<Nature, 'id' | 't' | 'source'>, source: Source): Nature { const n: Nature = { ...made, id: newId('nt'), t: w.now, source }; w.store.put('strange', n); return n; }

// ------------------------------------------------------------ getting it
/** What can only be had while others sleep or the sky is dark. */
export const NIGHTLY: ReadonlySet<Need> = new Set(['breath', 'moon', 'blood']);
/** Nobody gets a body that asks for something they could never find where they live. What chance made asks for something else then, as long as nobody has it yet. */
function unmet(w: World, p: Person, n: Nature): string | undefined {
  if (!n.needs || p.visitor || !BODY.reach || BODY.reach(w, p, n.needs.what)) return undefined; const no = 'It does not take hold in them. Such a body asks for ' + NEEDS[n.needs.what].asks + ', and there is nothing of that where they live.'; if (n.ever || n.source === 'wish') return no;
  const l = keys(NEEDS).filter((x) => !(x === 'iron' && n.takes.some((t) => t.what === 'iron')) && !(x === 'sea' && n.takes.some((t) => t.what === 'water')) && x !== n.cure?.by && BODY.reach!(w, p, x)).sort((a, b) => chance(n.id, a) - chance(n.id, b)); if (!l[0]) return no; n.needs = { ...n.needs, what: l[0] }; w.store.touch('strange', n.id); return undefined;
}
export const changed = (p: Person): boolean => !!p.other && !!p.other.whole;
/** Years in which it does not come back to somebody who got rid of it. */
const IMMUNE = 12;
/** Some people simply do not take it, whatever is done to them, and nobody can tell who. */
const proof = (w: World, p: Person, n: Nature): boolean => chance(w.seed, p.id, n.id, 'proof') < 0.25;
/** What somebody can try on themselves or on somebody else. */
export const REMEDIES: readonly Cure[] = ['herbs', 'sea', 'bells', 'sun', 'smoke', 'iron', 'name'];
export const ASKED = 'to become as they are now';
/** From now on it grows in them. Returns why not. sure is for what a program or an old thing does, which asks nobody's constitution. */
export function catches(w: World, p: Person, n: Nature, o: { way: Way; from?: Person; sure?: boolean; said?: boolean }): string | undefined {
  if (!STRANGE.on) return 'Nothing of that kind happens here.'; if (!p.alive || p.being) return 'Only a living person can become that.';
  if (p.visitor && !o.said) { ask(w, p, n, o.way, o.from); return undefined; }
  if (!p.visitor && w.age(p) < 13) return 'That is a child. It does not take hold.'; for (const b of w.store.t.birth.values()) if (b.bearer === p.id) return 'They are with child. It does not take hold.'; if (p.other) return 'Their body is not as it was already.'; if (blessed(w, p.id)) return 'It does not take hold in them.';
  if (!o.sure && !o.said && (proof(w, p, n) || (p.freed?.[n.id] ?? -1e15) + IMMUNE * w.year > w.now)) return 'It does not take hold in them.';
  const no = unmet(w, p, n); if (no) return no; const giver = o.from?.other?.id === n.id ? o.from.other : undefined; if (giver) giver.passed++;
  p.other = { id: n.id, t: w.now, wholeT: w.now + Math.round(n.hours * HOUR), way: o.way, ...(o.from ? { from: o.from.id } : {}), gen: giver ? giver.gen + 1 : 0, fedT: w.now, cured: 0, passed: 0 }; n.ever++; w.store.touch('strange', n.id); w.touch(p); if (o.from) w.touch(o.from);
  w.store.emit({ kind: 'nature.caught', filter: 'health', text: p.name + ' is no longer quite as they were' + (o.from ? ', and it came from ' + o.from.name : ''), people: [p.id, ...(o.from ? [o.from.id] : [])], pos: w.at(p) });
  if (n.hours < 0.2) whole(w, p, n); return undefined;
}
/** A visitor is asked, and nothing happens unless they agree. The same question is not put twice while it stands open. */
function ask(w: World, v: Person, n: Nature, way: Way, from?: Person): void {
  if (v.other || [...w.store.t.offer.values()].some((o) => o.to === v.id && o.state === 'open' && o.data.deal === 'nature')) return; const id = newId('of');
  w.store.put('offer', { id, kind: 'other', from: (from ?? v).id, to: v.id, t: w.now, text: ASKED + ', ' + list(n.marks.map((m) => MARKS[m].sign)), data: { deal: 'nature', nature: n.id, way, ...(from ? { giver: from.id } : {}) }, state: 'open' }); w.store.after(DAY, 'offer_lapses', { offer: id }); w.touch(v);
}
export function agreedTo(w: World, d: Record<string, unknown>, to: Id): string | undefined { const v = w.person(to), n = natureOf(w, d.nature as Id); if (!v || !n) return 'It is over.'; return catches(w, v, n, { way: d.way as Way, ...(w.person(d.giver as Id) ? { from: w.person(d.giver as Id)! } : {}), said: true }); }

function whole(w: World, p: Person, n: Nature): void {
  const o = p.other!; o.whole = true; o.fedT = w.now; const look: Partial<Look> = {}, was: Partial<Look> = {}; for (const m of n.marks) Object.assign(look, MARKS[m].look ?? {});
  for (const k of keys(look as Record<string, unknown>)) (was as Record<string, unknown>)[k] = (p.look as unknown as Record<string, unknown>)[k]; o.was = was; const old = new Map(w.humans().filter((q) => q.id !== p.id && w.canSee(q, w.at(p), 40)).map((q) => [q.id, w.nameFor(q, p)])); Object.assign(p.look, look); if (n.gives.includes('ageless')) o.bornT = p.bornT; BODY.renew?.(w, p); w.touch(p);
  const said = 'Your body is not as it was. ' + n.gives.map((g) => GIVES[g].feels).join(' ') + ' Your own face: ' + n.marks.map((m) => MARKS[m].page.en).join(', ') + '.'; w.tell(p, said); w.remember(p, said, { salience: 1, cues: ['body', 'changed'] }); stir(w, p, -0.2, 'your body is no longer as it was');
  w.happen({ kind: 'nature.whole', filter: 'health', text: p.name + ' is changed: ' + MARKS[n.marks[0]!].page.en, people: [p.id, ...(o.from ? [o.from] : [])], pos: w.at(p) }, { sight: 25, salience: 0.7, cues: ['changed', p.name], tell: (q, s) => (s && q.id !== p.id ? cap(old.get(q.id) ?? w.nameFor(q, p)) + ' looks different: ' + list(n.marks.map((m) => MARKS[m].sign)) + '.' : null) }); for (const id of old.keys()) notices(w, w.person(id)!, p); w.interrupt(p, 'always');
}
/** They have their own body back. */
export function freed(w: World, p: Person, how = ''): void {
  const o = p.other, n = natureOf(w, o?.id); if (!o) return; if (o.whole) { Object.assign(p.look, o.was ?? {}); (p.freed ??= {})[o.id] = w.now; } p.other = undefined; BODY.renew?.(w, p); if (n) { n.cured++; w.store.touch('strange', n.id); } w.touch(p); if (!p.alive) return; settleAge(w, p);
  const said = o.whole ? 'Your body is your own again, as it was before.' + (how ? ' It was ' + how + '.' : '') : 'What was growing in you is gone.'; w.tell(p, said); w.remember(p, said, { salience: 1, cues: ['body', 'cured'] }); stir(w, p, 0.3, 'your body is your own again');
  w.happen({ kind: 'nature.cured', filter: 'health', text: p.name + ' has their own body back' + (how ? ', by ' + how : ''), people: [p.id], pos: w.at(p) }, { sight: 25, salience: 0.7, cues: ['cured', p.name], tell: (q, s) => (s && q.id !== p.id ? cap(w.nameFor(q, p)) + ' looks as they used to.' : null) }); w.interrupt(p, 'always');
  // What came through them ends with them, where that is its only end.
  if (n?.cure?.by === 'giver') for (const q of w.humans()) if (q.other?.from === p.id && q.other.id === n.id) freed(w, q);
}
const settleAge = (w: World, p: Person): void => { for (const t of [...w.store.t.timer.values()]) if (t.data.person === p.id && ['age', 'old_age', 'body'].includes(t.kind)) w.store.cancel(t.id); schedule(w, p); };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Somebody has seen the signs on a person they know. */
export function notices(w: World, q: Person, p: Person): void { const o = p.other; if (!o?.whole || q.being || q.id === p.id || (o.seen ??= []).includes(q.id)) return; o.seen.push(q.id); if (o.seen.length > 60) o.seen.shift(); w.touch(p); }

// ------------------------------------------------------------ living with it
const rung = new WeakMap<World, { t: number; at: Vec3; far: number }[]>();
BODY.rang = (w, at, loud) => {
  if (!STRANGE.on) return; const l = (rung.get(w) ?? []).filter((x) => x.t > w.now - HOUR); l.push({ t: w.now, at: [...at], far: 60 + 240 * loud }); rung.set(w, l);
  for (const p of w.humans()) { const n = p.other && natureOf(w, p.other.id); if (n && dist2(w.at(p), at) < 60 + 240 * loud) { const x = n.takes.find((t) => t.what === 'bells'); if (x && p.other!.whole) bears(w, p, n, x, 1, 0.25); if (n.cure?.by === 'bells') eased(w, p, 'bells'); } }
};
/** How much of what this body cannot bear is on it now, 0 to 1. Bells strike by themselves. */
export function exposure(w: World, p: Person, what: Take): number {
  const at = w.at(p), inside = !!p.inside || w.space.sheltered(at[0], at[2]), air = w.weather.at(w.now, at[0], at[2]);
  switch (what) {
    case 'light': return inside ? 0 : w.weather.daylight(w.now) * (1 - 0.6 * air.cloud) * (1 - 0.6 * air.fog);
    case 'water': return w.swimming(p) ? 1 : inside ? 0 : clamp(air.rain * 0.7, 0, 0.7);
    case 'iron': return clamp(w.held(p).filter((t) => t.material === 'iron' || /^(axe|knife|sword|spade|hoe|handsaw|hammer|spear|key)$/.test(t.model)).filter((t) => t.held!.slot !== 'back').length * 0.6, 0, 1);
    case 'fire': for (const t of w.store.near.burning()) if (dist2(t.pos, at) < 3.2) return 0.7; return 0;
    case 'cold': return clamp((4 - air.temperature - (inside ? 8 : 0)) / 14, 0, 1);
    case 'crowd': return clamp((w.humans().filter((q) => q.id !== p.id && dist2(w.at(q), at) < 6).length - 4) / 8, 0, 1);
    default: return 0;
  }
}
/** What it does to a body that cannot bear it. */
function bears(w: World, p: Person, n: Nature, x: Nature['takes'][number], much: number, hours: number): void {
  const o = p.other!, body = p.body, t = TAKES[x.what], much_ = much * x.v; if (x.hurts && !(p.visitor && !p.player)) { body.vitality = clamp(body.vitality - 7.5 * much_ * hours, 0, 100); body.lastHarm = { cause: t.cause, t: w.now }; } body.stress = clamp(body.stress + (x.hurts ? 18 : 45) * much_ * hours, 0, 100);
  if ((o.toldT?.[x.what] ?? -1e12) < w.now - 5 * HOUR && much_ > 0.12) { (o.toldT ??= {})[x.what] = w.now; const s = (x.hurts ? t.hurts : t.frightens).feels; w.tell(p, s); if (p.asleep) return; w.remember(p, s, { salience: 0.7, cues: [x.what] }); w.interrupt(p, 'always'); }
  void n;
}
/** 0 when the body has what it asks for, 1 when it begins to ask, 3 when it gives way. */
export const want = (w: World, p: Person, n = natureOf(w, p.other?.id)): number => (n?.needs && p.other?.whole ? (w.now - p.other.fedT) / (n.needs.days * DAY) : 0);
BODY.live = (w, p, hours) => {
  const o = p.other, n = natureOf(w, o?.id); if (!o) return; if (!n || !STRANGE.on) { if (!n) p.other = undefined; return; } const body = p.body;
  if (!o.whole) { if (w.now >= o.wholeT) whole(w, p, n); else if (n.cure?.by === 'fasting' || (o.toldT?.coming ?? 0)) return; else if ((w.now - o.t) / Math.max(1, o.wholeT - o.t) > 0.3) { (o.toldT ??= {}).coming = w.now; w.tell(p, 'Something in your body is not as it was yesterday. You cannot say what.'); w.remember(p, 'Something in my body is not as it was, and I cannot say what.', { salience: 0.7, cues: ['body'] }); } return; }
  const gives = n.gives; if (gives.includes('closes')) { for (const i of [...body.impairments]) { i.severity -= 0.06 * hours; i.lasting = Math.min(i.lasting, i.severity); if (i.severity <= 0.02) body.impairments.splice(body.impairments.indexOf(i), 1); } body.vitality = clamp(body.vitality + 1.6 * hours, 0, 100); }
  if (gives.includes('sated')) { body.food = Math.max(body.food, 55); body.water = Math.max(body.water, 50); } if (gives.includes('tireless')) body.energy = clamp(body.energy + 3 * hours, 0, 100);
  for (const x of n.takes) if (x.what !== 'bells') { const much = exposure(w, p, x.what); if (much > 0.05) bears(w, p, n, x, much, hours); }
  if (n.cure && (o.easedT ?? -1e12) < w.now - 10 * HOUR) { const by = n.cure.by; if (by === 'sun' && exposure(w, p, 'light') > 0.75 && !n.takes.some((x) => x.what === 'light')) (o.toldT ??= {}).sun = (o.toldT.sun ?? 0) + hours; if (by === 'sea' && w.swimming(p)) eased(w, p, 'sea'); if (by === 'fasting' && want(w, p, n) > 2) { eased(w, p, 'fasting'); } }
  const lack = want(w, p, n);
  // What only the night can still does not let them sleep through it.
  if (lack > 1 && p.asleep && body.energy > 20 && NIGHTLY.has(n.needs!.what) && w.weather.daylight(w.now) < 0.2 && w.now - (o.toldT?.woke ?? -1e15) > 2.5 * HOUR) { (o.toldT ??= {}).woke = w.now; wake(w, p); }
  if (lack > 1) { const k = clamp(lack - 1, 0, 2.5); body.energy = clamp(body.energy - 1.5 * k * hours, 0, 100); /* What came by chance makes ill and does not kill. A wish does what it says. */ const least = n.source === 'wish' ? 0 : Math.min(20, body.vitality); if (lack > 2.2 && body.vitality > least && !(p.visitor && !p.player)) { body.vitality = clamp(body.vitality - 0.9 * (lack - 1.4) * hours, least, 100); body.lastHarm = { cause: 'a want that no bread stills', t: w.now }; } const s = Math.floor(lack * 2); if ((o.toldT?.want ?? 0) !== s) { (o.toldT ??= {}).want = s; const say = 'Your body asks for ' + NEEDS[n.needs!.what].asks + (lack > 2 ? ', and it asks for nothing else any more.' : '.') + ' ' + NEEDS[n.needs!.what].way; w.tell(p, say); w.remember(p, say, { salience: 0.75, cues: ['body', 'thirst'] }); w.interrupt(p, 'always'); } }
  if (body.vitality <= 0) die(w, p, body.lastHarm?.cause ?? 'weakness');
};
/** What gave out light, strength and the rest while it lasts, for program-calls.ts. */
BODY.gives = (w, p) => {
  const n = p.other?.whole && STRANGE.on ? natureOf(w, p.other.id) : undefined; if (!n) return undefined; const g = (x: Give): boolean => n.gives.includes(x), hungry = want(w, p, n) > 2;
  return { strength: (g('strong') ? 2.6 : 1) * (hungry ? 0.6 : 1), speed: g('quick') ? 1.9 : 1, ...(g('glow') ? { glow: true } : {}), ...(g('tireless') ? { untiring: true } : {}), ...(g('light_foot') ? { onWater: true } : {}), ...(g('keen') ? { keen: true } : {}), ...(g('warm') ? { warm: 26 } : {}) } as Charm;
};
BODY.signs = (p) => (p.other?.whole && STRANGE.on ? (p.other.signs ?? []) : []);
/** What they feel themselves, and what they could do about it. */
BODY.feel = (w, p) => {
  const o = p.other, n = STRANGE.on ? natureOf(w, o?.id) : undefined; if (!o || !n) return []; if (!o.whole) return o.toldT?.coming ? ['Something in your body is changing.'] : [];
  const out = n.takes.filter((x) => x.what !== 'bells' && exposure(w, p, x.what) * x.v > 0.1).map((x) => (x.hurts ? TAKES[x.what].hurts : TAKES[x.what].frightens).feels), lack = want(w, p, n); if (lack > 0.8) out.push('Your body asks for ' + NEEDS[n.needs!.what].asks + (lack > 2 ? ', and you grow weak without it.' : '.')); return out;
};
/** What they know about their own body, for who they are. */
export function natureLines(w: World, p: Person): string[] {
  const o = p.other, n = STRANGE.on ? natureOf(w, o?.id) : undefined, out: string[] = []; if (o?.whole && n) {
    out.push('Your body has not been like other people’s for ' + spell(w, w.now - o.wholeT) + '. ' + n.gives.map((g) => GIVES[g].feels).join(' ') + ' Others see it on you: ' + n.marks.map((m) => MARKS[m].page.en).join(', ') + '.'); const met = n.takes.filter((x) => o.toldT?.[x.what]); if (met.length) out.push(met.map((x) => (x.hurts ? TAKES[x.what].hurts : TAKES[x.what].frightens).feels).join(' '));
    if (n.needs && o.toldT?.want) out.push('Every few days your body asks for ' + NEEDS[n.needs.what].asks + '. ' + NEEDS[n.needs.what].way + ' You can take it (gift, manner need).'); if (n.passes.by !== 'none' && o.passed && o.toldT?.passed) out.push('Somebody you were close to has become like you.'); }
  const how = '(gift, manner remedy, text one of ' + REMEDIES.join(', ') + ')'; if (o?.whole && n) out.push('You could try whether something gives you your own body back ' + how + '.'); else for (const q of w.store.t.strange.size ? w.humans() : []) if (q.id !== p.id && q.other?.whole && q.other.seen?.includes(p.id) && dist2(w.at(q), w.at(p)) < 25) { out.push('You could try whether something helps ' + w.nameFor(p, q) + ', whose body is not as it was ' + how + '.'); break; }
  for (const [id, l] of Object.entries(p.remedies ?? {})) { const x = natureOf(w, id); if (!x) continue; const good = keys(l as Record<Cure, number>).find((c) => l[c]! > 0), bad = keys(l as Record<Cure, number>).filter((c) => l[c]! <= -2); const those = 'people ' + MARKS[x.marks[0]!].sign; if (good) out.push('For ' + those + ' you know something that helps: ' + CURES[good].en + '.'); else if (bad.length) out.push('For ' + those + ' these did nothing: ' + list(bad.map((c) => CURES[c].en)) + '.'); } return out;
}
const spell = (w: World, ms: number): string => { const y = ms / w.year; return y >= 2 ? Math.floor(y) + ' years' : y >= 1 ? 'more than a year' : ms >= 2 * DAY ? Math.floor(ms / DAY) + ' days' : 'a short while'; };

// ------------------------------------------------------------ what ends it
/** Something that is said to help was done. True when it did. */
export function eased(w: World, p: Person, by: Cure, helper?: Person): boolean {
  const o = p.other, n = natureOf(w, o?.id); if (!o || !n || n.cure?.by !== by || (o.easedT ?? -1e12) > w.now - 6 * HOUR) return false; o.easedT = w.now; o.cured++; w.touch(p);
  if (o.cured >= (o.whole ? n.cure.times : 1)) { for (const q of [p, helper]) if (q) knowsCure(q, n.id, by, 1); for (const q of w.humans()) if (q.id !== p.id && o.whole && dist2(w.at(q), w.at(p)) < 9 && w.canSee(q, w.at(p), 9)) { knowsCure(q, n.id, by, 1); w.touch(q); } freed(w, p, CURES[by].en); return true; }
  for (const q of [p, helper]) if (q) knowsCure(q, n.id, by, 1); const s = 'It eases for a while: what is strange about your body is less today.'; w.tell(p, s); w.remember(p, s, { salience: 0.8, cues: ['body', 'cure'] }); for (const q of w.humans()) if (q.id !== p.id && w.canSee(q, w.at(p), 9)) w.tell(q, 'The signs on ' + w.nameFor(q, p) + ' are fainter than before.'); return true;
}
/** 1 helped, below 0 how often it did nothing. */
export function knowsCure(p: Person, id: Id, by: Cure, n: number): void { const r = ((p.remedies ??= {})[id] ??= {}); if (n > 0) r[by] = 1; else if (!((r[by] ?? 0) > 0)) r[by] = (r[by] ?? 0) + n; }

// ------------------------------------------------------------ passing on
/** Something happened between two people by which it could go from one to the other. Closeness counts once a day, however often two people meet or talk: at a slow pace of time they do so far more often. */
/** A body like that goes over thinner with every hand it went through. What passes by mere closeness also settles: it does so most readily while it is new in somebody and later at a fifth of that, or a shared table would hand it to a whole house. A bite is rare and does not wear off. */
const fresh = (w: World, o: NonNullable<Person['other']>, by: Pass): number => 0.85 ** o.gen * (by === 'bite' || by === 'blood' ? 1 : 0.08 + 0.92 * 0.5 ** ((w.now - o.wholeT) / (3 * w.year)));
function passed(w: World, p: Person, q: Person, by: Pass, k = 1): void {
  for (const [a, z] of [[p, q], [q, p]] as const) { const n = a.other?.whole ? natureOf(w, a.other.id) : undefined; if (!n || n.passes.by !== by || z.other || z.being || !z.alive || !z.visitor && w.age(z) < 13) continue; if (chance(w.seed, a.id, z.id, by === 'bite' || by === 'blood' ? w.now : Math.floor(w.now / DAY), 'passes') < n.passes.odds * k * fresh(w, a.other!, by) * (a.id === p.id ? 1 : 0.6)) { const no = catches(w, z, n, { way: 'caught', from: a }); if (!no && !z.visitor && (a.other!.toldT ??= {})) a.other!.toldT!.passed = w.now; } }
}
const TOUCH: Record<string, Pass> = { 'contact.embraced': 'touch', 'contact.carried': 'touch', 'contact.held': 'touch', 'care.given': 'touch', 'care.fed': 'cup' };
/** Told of everything that enters the record. */
export function witnessed(w: World, e: EventRecord): void {
  if (!STRANGE.on || !w.store.t.strange.size) return; const by = TOUCH[e.kind], p = w.person(e.people[0]), q = w.person(e.people[1]);
  if (by && p && q && (p.other || q.other)) { passed(w, p, q, by); if (e.kind === 'care.given') { const hurt = p.other ? p : q; if (hurt.body.impairments.some((i) => i.severity > 0.1)) passed(w, p, q, 'blood', 0.7); if (q.other && (w.thing(e.things[0])?.model === 'herb' || / with .*herb/.test(e.text)) && !eased(w, q, 'herbs', p)) knowsCure(p, q.other.id, 'herbs', -0.5); } }
  // Whoever speaks is written down first, those who heard it are the witnesses.
  if (e.kind === 'speech.said' && p) for (const x of e.witnesses.slice(0, 6)) { const z = w.person(x); if (!z || z.id === p.id || !p.other && !z.other) continue; passed(w, p, z, 'word', 0.5); if (z.other && e.text.includes(z.name) && tieOf(p, z).warmth > 0.55) eased(w, z, 'name', p); }
  if (e.kind === 'fight.struck' && p && q && (p.other || q.other)) { passed(w, p, q, 'blood', 0.5); if (/with (?:bare hands|its (?:teeth|fangs))/.test(e.text) && p.other) passed(w, p, q, 'bite', 0.25); }
  if (e.kind === 'person.died' && p) { const n = natureOf(w, p.other?.id); if (n) { n.died++; w.store.touch('strange', n.id); } for (const x of w.humans()) if (x.other?.from === p.id && natureOf(w, x.other.id)?.cure?.by === 'giver') freed(w, x); }
}
/** Once a day: tables shared, nights under one roof, graves visited, faces that stay the same, and what goes round about it. */
export function dailyNatures(w: World): void {
  if (!STRANGE.on || !w.store.t.strange.size) return; const all = w.humans(), carriers = all.filter((p) => p.other);
  for (const p of [...carriers, ...w.guests().filter((g) => g.other && !carriers.includes(g))]) {
    // A visitor has no body of its own to beat for it.
    if (p.visitor) BODY.live?.(w, p, 0); const o = p.other, n = natureOf(w, o?.id); if (!o || !n) continue; if (o.whole) o.signs = n.marks.map((m) => MARKS[m].sign);
    if (o.whole && n.gives.includes('ageless') && !p.visitor && w.age(p) >= 18) { p.bornT += DAY; settleAge(w, p); } BODY.renew?.(w, p); if (!o.whole) continue;
    const at = w.at(p); for (const q of all) { if (q.id === p.id) continue; const d = dist2(w.at(q), at), home = !!p.home && q.home === p.home; if (home || d < 25 && w.canSee(q, at, 25)) notices(w, q, p); if (home) { passed(w, p, q, 'cup', 1.5); passed(w, p, q, 'word'); passed(w, p, q, 'touch', p.partners.includes(q.id) ? 2.5 : 1); } }
    if (o.toldT?.sun && o.toldT.sun >= 1) { o.toldT.sun = 0; eased(w, p, 'sun'); }
  }
  // Whoever lies in the ground with it.
  for (const n of natures(w)) if (n.passes.by === 'grave') for (const s of w.store.t.structure.values()) { const d = s.holds ? w.store.t.person.get(s.holds) : undefined; if (d?.other?.id !== n.id || w.now - (d.diedT ?? 0) > 6 * w.year) continue; for (const q of all) if (!q.other && w.age(q) >= 13 && dist2(w.at(q), s.pos) < 7 && chance(w.seed, q.id, s.id, w.now, 'grave') < n.passes.odds) catches(w, q, n, { way: 'caught', from: d }); }
  // What helps is told from one to another, slowly.
  for (const p of all) for (const id of Object.keys(p.remedies ?? {})) { const l = p.remedies![id]!, good = keys(l as Record<Cure, number>).find((c) => l[c]! > 0); if (!good || chance(p.id, w.now, id, 'tells') > 0.45) continue; const near = all.filter((q) => q.id !== p.id && q.island === p.island && w.age(q) > 12 && !q.asleep && !((q.remedies?.[id]?.[good] ?? 0) > 0) && tieOf(p, q).warmth > 0), q = near[Math.floor(chance(p.id, w.now, 'whom') * near.length)]; if (!q) continue; const n = natureOf(w, id); if (!n) continue; knowsCure(q, id, good, 1); w.remember(q, cap(w.nameFor(q, p)) + ' told me what helped somebody ' + MARKS[n.marks[0]!].sign + ': ' + CURES[good].en + '.', { source: 'told', certainty: 0.75, salience: 0.6, cues: ['cure', 'changed'] }); w.touch(q); }
}
/** Whether somebody would rather keep away from a person with such signs. Those close to them seldom do. */
BODY.shuns = (w, p, q) => STRANGE.on && !!q.other?.whole && !!q.other.seen?.includes(p.id) && p.home !== q.home && tieOf(p, q).warmth < 0.4 && chance(w.seed, p.id, q.id, Math.floor(w.now / DAY), 'shuns') < (alarmAt(w, p.island) > 0 ? 0.7 : 0.25);

// ------------------------------------------------------------ taking what the body asks for
/** How much is feared in a place just now: what was done to people there in the last days, 0 for nothing. */
export const alarmAt = (w: World, site: Id): number => { const a = w.store.meta.strange?.alarm[site]; return a ? Math.max(0, a.n - (w.now - a.t) / (3 * DAY)) : 0; };
export function alarmed(w: World, site: Id): void { const m = w.store.meta.strange; if (m) m.alarm[site] = { t: w.now, n: Math.min(8, alarmAt(w, site) + 1) }; }
/** Whoever sees what is done there. */
export const onlookers = (w: World, p: Person, at: Vec3, r = 22): Person[] => w.humans().filter((q) => q.id !== p.id && !q.asleep && w.age(q) > 5 && dist2(w.at(q), at) < r && w.canSee(q, at, r));
/** Teeth. A child is never harmed, a visitor is only asked. Returns what the one who did it can tell. */
export function bite(w: World, p: Person, q: Person): string {
  const n = natureOf(w, p.other?.id); if (!n) return 'You have no such thirst.'; if (!q.alive) return 'There is no warmth left in them.';
  if (q.being) { if (q.being.form) return 'It does not hold still for that.'; const o = p.other!, had = o.thin ?? 0; o.thin = had + 1; /* What an animal has stills less each time, until they had a person's. */ o.fedT = Math.max(o.fedT, w.now - Math.min(1, 0.3 + 0.25 * had) * (n.needs?.days ?? 0) * DAY); q.body.vitality = Math.max(30, q.body.vitality - 6); w.touch(q); w.touch(p); w.store.emit({ kind: 'nature.fed', filter: 'health', text: p.name + ' drank the blood of ' + w.looks(q), people: [p.id], pos: w.at(q) }); return had < 1 ? 'It is warm, and the asking grows quiet.' : had < 3 ? 'It is warm, and the asking grows quieter, for a shorter time than before.' : 'It is warm, and the asking goes on. An animal does not have what your body means.'; }
  if (q.visitor) { passed(w, p, q, 'bite'); return 'They step back before you touch them.'; } if (w.age(q) < 13) return 'That is a child. Your body will not do it.';
  const slept = q.asleep, able = slept || !w.conscious(q) || w.strength(p) > w.strength(q) * (0.8 + 0.6 * chance(p.id, q.id, w.now, 'grip')), at = w.at(q), saw = onlookers(w, p, at);
  if (able) { p.other!.fedT = w.now; p.other!.thin = undefined; } w.happen({ kind: 'nature.bit', filter: 'health', text: p.name + (able ? ' bit ' : ' tried to bite ') + q.name + (slept ? ' in their sleep' : '') + ' and drank' .repeat(able ? 1 : 0), people: [p.id, q.id], pos: at }, { sight: 25, sound: 8, salience: 0.9, cues: ['bite', 'blood', p.name], tell: (x, s) => (x.id === q.id || !s ? null : cap(w.nameFor(x, p)) + ' has their teeth in the arm of ' + w.nameFor(x, q) + '.') });
  if (saw.length || !slept) conduct.scathed?.(w, p, q, 0.25, 'bit %'); for (const x of saw) { notices(w, x, p); feel(w, x, p, -0.25, 0.03, 'I saw them drink somebody’s blood'); } if (saw.length || chance(p.id, w.now, 'found') < 0.7) alarmed(w, q.island); w.touch(p); if (!able) return 'They tear themselves loose.';
  harm(w, q, chance(q.id, w.now) < 0.5 ? 'left arm' : 'right arm', 0.08, 'a bite'); if (!q.alive) return 'They do not move any more.'; q.body.energy = clamp(q.body.energy - 25, 5, 100); const known = !slept || chance(q.id, w.now, 'woke') < 0.4; w.tell(q, known ? cap(w.nameFor(q, p)) + ' has bitten you and drunk your blood.' : 'You wake with the marks of teeth on your arm, and nobody is there.'); w.remember(q, known ? cap(w.nameFor(q, p)) + ' bit me and drank my blood.' : 'I woke with the marks of teeth on my arm. I did not see who it was.', { salience: 0.95, cues: ['bite', 'blood'] }); if (known) notices(w, q, p);
  passed(w, p, q, 'bite'); passed(w, p, q, 'blood', 0.7); return 'It is warm, and the asking stops.';
}
/** Called when a world is opened. */
export function settleNatures(w: World): void { if (!STRANGE.on) return; w.store.meta.strange ??= { sinceT: w.now, n: 0, alarm: {}, asked: [] }; for (const p of [...w.humans(), ...w.guests()]) if (p.other) { const n = natureOf(w, p.other.id); if (n && p.other.whole) p.other.signs = n.marks.map((m) => MARKS[m].sign); BODY.renew?.(w, p); } }
void MINUTE;
