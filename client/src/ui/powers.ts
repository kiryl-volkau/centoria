import type { ThingModel } from '../../../shared/scene.ts';
import type { Power, PowerEffect, VisitorSelf } from '../../../shared/visitor.ts';
import { MODEL_LIST, modelName } from './names.ts';
import { inShort } from './program.ts';
import { inRussian, tell, type Pair } from './words.ts';

// What a visitor can be able to do, in plain words, with the bounds the server keeps.

export type Kind = PowerEffect['kind'];
type Sky = Extract<PowerEffect, { kind: 'weather' }>['sky'];
type Family = Extract<PowerEffect, { kind: 'gift' }>['family'];
type Tier = Extract<PowerEffect, { kind: 'gift' }>['tier'];

/** A power that asks each time which thing to make. The server knows the last one chosen, the page knows that it asks. */
const ANY = 'any-';
export const asksWhat = (p: Power): boolean => p.id.startsWith(ANY) && p.does.filter((e) => e.kind === 'make').length === 1;
export const setAsks = (p: Power, on: boolean): void => { p.id = on === p.id.startsWith(ANY) ? p.id : on ? ANY + p.id.slice(0, 50) : p.id.slice(ANY.length); };
let made = 0;
export const newId = (): string => `p${Date.now().toString(36)}${(++made).toString(36)}`;

const LASTING = new Set<Kind>(['fly', 'unseen', 'unhurt', 'untiring', 'through_walls', 'on_water', 'glow', 'speed', 'strength', 'size', 'lift']);
/** Such a power is a switch. Everything else happens once each time. */
export const lasts = (p: Power): boolean => p.program?.toggles === true || p.does.some((e) => LASTING.has(e.kind));
export const speaks = (p: Power): boolean => p.does.some((e) => e.kind === 'voice');

/** The names under which an effect is offered when a power is built by hand, in the order of a person's wishes. */
export const EFFECTS: readonly (readonly [Kind, Pair])[] = [
  ['fly', ['Fly', 'Летать']], ['glow', ['Glow', 'Светиться']], ['unseen', ['Be unseen', 'Быть невидимым']], ['through_walls', ['Walk through walls', 'Проходить сквозь стены']], ['on_water', ['Walk on water', 'Ходить по воде']], ['speed', ['Move faster or slower', 'Двигаться быстрее или медленнее']], ['strength', ['Be stronger', 'Быть сильнее']], ['size', ['Change your size', 'Менять свой размер']], ['unhurt', ['Never be hurt', 'Не получать ран']], ['untiring', ['Never tire', 'Не уставать']],
  ['leap', ['Be where you look', 'Оказаться там, куда смотрю']], ['heal', ['Heal people', 'Исцелять людей']], ['wake', ['Wake people', 'Будить']], ['sleep', ['Put people to sleep', 'Усыплять']], ['bestow', ['Give a gift to a person', 'Наделить человека даром']], ['voice', ['Be heard far away', 'Говорить так, чтобы слышали далеко']],
  ['make', ['Make a thing', 'Создать вещь']], ['unmake', ['Make a thing vanish', 'Убрать вещь совсем']], ['lift', ['Lift without touching', 'Поднимать, не касаясь']], ['push', ['Push or pull from afar', 'Толкнуть или притянуть издалека']], ['mend', ['Mend things', 'Чинить вещи']], ['light', ['Light fires', 'Зажигать огонь']], ['douse', ['Put out fires', 'Гасить огонь']], ['raise', ['Raise a building', 'Возводить здание']], ['grow', ['Make plants grow', 'Растить растения']], ['weather', ['Change the weather', 'Менять погоду']], ['gift', ['Use a gift of the residents', 'Применять дар жителей']],
];
export const effectName = (k: Kind): string => tell(EFFECTS.find(([x]) => x === k)?.[1] ?? [k, k]);

type Raised = Extract<PowerEffect, { kind: 'raise' }>['what'];
const RAISED: readonly (readonly [Raised, Pair])[] = [['castle', ['a castle', 'замок']], ['hold', ['a small castle', 'малый замок']], ['tower', ['a tower', 'башня']], ['wall', ['a wall', 'стена']], ['hall', ['a great hall', 'большой зал']], ['chapel', ['a chapel', 'часовня']], ['stable', ['a stable', 'конюшня']], ['smithy', ['a smithy', 'кузница']], ['cells', ['a cell', 'темница']], ['well', ['a well', 'колодец']], ['mill', ['a mill', 'мельница']], ['bridge', ['a bridge', 'мост']], ['road', ['a road', 'дорога']]];
const SKIES: readonly (readonly [Sky, Pair])[] = [['clear', ['clear sky', 'ясное небо']], ['rain', ['rain', 'дождь']], ['storm', ['storm', 'гроза']], ['snow', ['snow', 'снег']], ['fog', ['fog', 'туман']], ['still', ['no wind', 'безветрие']]];
const FAMILIES: readonly (readonly [Family, Pair])[] = [['air', ['air', 'воздух']], ['heat', ['heat', 'тепло']], ['cold', ['cold', 'холод']], ['bond', ['bond', 'связь']], ['echo', ['echo', 'отзвук']]];
const TIERS: readonly (readonly [Tier, Pair])[] = [['bronze', ['faint', 'слабый']], ['silver', ['clear', 'заметный']], ['gold', ['strong', 'сильный']], ['legendary', ['legendary', 'легендарный']]];
const of = <T extends string>(l: readonly (readonly [T, Pair])[], k: T): string => tell(l.find(([x]) => x === k)?.[1] ?? [k, k]);

export interface Dial { key: string; label: Pair; unit?: Pair; least: number; most: number; step: number; /** Far apart values are nearer to each other on such a slider. */ steep?: boolean }
export interface Pick { key: string; label: Pair; among: readonly (readonly [string, string])[] }
const M: Pair = ['m', 'м'], AROUND: Pair = ['How far around', 'На сколько вокруг'], TIMES: Pair = ['times', 'раз'];
/** What can be set about an effect. Bounds are those of the server. */
export function settings(e: PowerEffect): { dials: Dial[]; picks: Pick[] } {
  const dial = (key: string, label: Pair, least: number, most: number, step: number, unit?: Pair, steep = true): Dial => ({ key, label, least, most, step, steep, ...(unit ? { unit } : {}) });
  const tier: Pick = { key: 'tier', label: ['How strong', 'Насколько сильный'], among: TIERS.map(([k, p]) => [k, tell(p)] as const) }, family = (all: boolean): Pick => ({ key: 'family', label: ['Which gift', 'Какой дар'], among: FAMILIES.filter(([k]) => all || k !== 'cold').map(([k, p]) => [k, tell(p)] as const) });
  switch (e.kind) {
    case 'speed': return { dials: [dial('by', ['How much faster', 'Во сколько раз'], 0.2, 20, 0.1, TIMES)], picks: [] };
    case 'strength': return { dials: [dial('by', ['How much stronger', 'Во сколько раз'], 0.2, 50, 0.1, TIMES)], picks: [] };
    case 'size': return { dials: [dial('by', ['How much larger', 'Во сколько раз'], 0.2, 6, 0.1, TIMES)], picks: [] };
    case 'leap': return { dials: [dial('far', ['How far', 'Как далеко'], 1, 500, 1, M)], picks: [] };
    case 'push': return { dials: [dial('force', ['How hard', 'Как сильно'], 50, 20000, 50)], picks: [{ key: 'way', label: ['Which way', 'Куда'], among: [['+', tell(['away from me', 'от себя'])], ['-', tell(['towards me', 'к себе'])]] }] };
    case 'heal': case 'mend': case 'wake': case 'sleep': case 'grow': case 'light': case 'douse': return { dials: [dial('radius', AROUND, 0.5, 200, 0.5, M)], picks: [] };
    case 'voice': return { dials: [dial('radius', AROUND, 1, 3000, 1, M)], picks: [] };
    case 'weather': return { dials: [dial('hours', ['For how many hours', 'На сколько часов'], 0.1, 72, 0.1)], picks: [{ key: 'sky', label: ['Which', 'Какая'], among: SKIES.map(([k, p]) => [k, tell(p)] as const) }] };
    case 'gift': return { dials: [], picks: [family(true), tier] };
    case 'bestow': return { dials: [], picks: [family(false), tier] };
    case 'raise': return { dials: [], picks: [{ key: 'what', label: ['What', 'Что'], among: RAISED.map(([k, p]) => [k, tell(p)] as const) }] };
    case 'make': return { dials: [dial('count', ['How many', 'Сколько штук'], 1, 20, 1, undefined, false)], picks: [{ key: 'model', label: ['What', 'Что'], among: [['', tell(['I choose each time', 'Выберу на месте'])] as const, ...MODEL_LIST.map((m) => [m, modelName(m)] as const)] }] };
    default: return { dials: [], picks: [] };
  }
}
export function fresh(k: Kind): PowerEffect {
  switch (k) {
    case 'speed': return { kind: k, by: 3 }; case 'strength': return { kind: k, by: 10 }; case 'size': return { kind: k, by: 2 }; case 'leap': return { kind: k, far: 200 }; case 'push': return { kind: k, force: 300 };
    case 'heal': case 'mend': case 'wake': case 'sleep': return { kind: k, radius: 6 }; case 'grow': return { kind: k, radius: 10 }; case 'light': case 'douse': return { kind: k, radius: 3 };
    case 'voice': return { kind: k, radius: 300 }; case 'weather': return { kind: k, sky: 'storm', hours: 2 }; case 'gift': return { kind: k, family: 'air', tier: 'legendary' }; case 'bestow': return { kind: k, family: 'air', tier: 'gold' }; case 'make': return { kind: k, model: 'food', count: 1 }; case 'raise': return { kind: k, what: 'castle' };
    default: return { kind: k };
  }
}

export const number = (n: number): string => { const s = String(Math.round(n * 100) / 100); return inRussian() ? s.replace('.', ',') : s; };
const RU = new Intl.PluralRules('ru');
const hours = (n: number): string => (inRussian() ? `${number(n)} ${{ one: 'час', few: 'часа', many: 'часов', other: 'часа' }[RU.select(n) as 'one' | 'few' | 'many' | 'other'] ?? 'часа'}` : `${number(n)} ${n === 1 ? 'hour' : 'hours'}`);
const times = (n: number): string => `${number(n)} ${Number.isInteger(n) && RU.select(n) !== 'few' ? 'раз' : 'раза'}`;
const around = (n: number): string => tell([`all within ${number(n)} m`, `все рядом, ${number(n)} м`]), space = (n: number): string => tell([`within ${number(n)} m`, `вокруг на ${number(n)} м`]);

function phrase(e: PowerEffect, asks: boolean): string {
  switch (e.kind) {
    case 'fly': return tell(['fly', 'летать']); case 'glow': return tell(['glow', 'светиться']); case 'unseen': return tell(['nobody sees me, but my voice is heard', 'меня не видят, но слышат голос']); case 'unhurt': return tell(['nothing hurts me', 'меня нельзя ранить']); case 'untiring': return tell(['never tire', 'не уставать']);
    case 'through_walls': return tell(['walk through walls', 'проходить сквозь стены']); case 'on_water': return tell(['walk on water', 'ходить по воде']);
    case 'speed': return e.by >= 1 ? tell([`${number(e.by)} times faster`, `в ${times(e.by)} быстрее`]) : tell([`slower, ${number(e.by)} of usual`, `медленнее, ${number(e.by)} от обычного`]);
    case 'strength': return tell([`${number(e.by)} times as strong`, `в ${times(e.by)} сильнее`]); case 'size': return e.by >= 1 ? tell([`${number(e.by)} times my height`, `в ${times(e.by)} выше обычного`]) : tell([`${number(1 / e.by)} times smaller`, `в ${times(1 / e.by)} меньше обычного`]);
    case 'leap': return tell([`be where I look, up to ${number(e.far)} m`, `оказаться там, куда смотрю, до ${number(e.far)} м`]);
    case 'heal': return `${tell(['heal', 'исцелить'])}: ${around(e.radius)}`; case 'wake': return `${tell(['wake', 'разбудить'])}: ${around(e.radius)}`; case 'sleep': return `${tell(['send to sleep', 'усыпить'])}: ${around(e.radius)}`;
    case 'mend': return `${tell(['mend things', 'починить вещи'])} ${space(e.radius)}`; case 'grow': return `${tell(['plants ripen', 'растения вырастут'])} ${space(e.radius)}`; case 'light': return `${tell(['light fires', 'зажечь огонь'])} ${space(e.radius)}`; case 'douse': return `${tell(['put out fires', 'погасить огонь'])} ${space(e.radius)}`;
    case 'weather': return tell([`${of(SKIES, e.sky)} over the island for ${hours(e.hours)}`, `${of(SKIES, e.sky)} над островом на ${hours(e.hours)}`]);
    case 'voice': return tell([`my words are heard within ${number(e.radius)} m`, `мои слова слышат за ${number(e.radius)} м`]);
    case 'gift': return tell([`gift of ${of(FAMILIES, e.family)}, ${of(TIERS, e.tier)}, without rest`, `дар: ${of(FAMILIES, e.family)}, ${of(TIERS, e.tier)}, без отдыха`]);
    case 'bestow': return tell([`a person gets a ${of(TIERS, e.tier)} gift of ${of(FAMILIES, e.family)} for good`, `человек навсегда получит дар: ${of(FAMILIES, e.family)}, ${of(TIERS, e.tier)}`]);
    case 'make': return asks ? tell(['any thing: food, a table, logs for a boat', 'любой предмет: еда, стол, лодочные брёвна']) : `${tell(['make', 'создать'])}: ${e.name ?? modelName(e.model)}${e.count > 1 ? ` × ${e.count}` : ''}`;
    case 'raise': return `${tell(['raise where I look', 'возвести там, куда смотрю'])}: ${of(RAISED, e.what)}`;
    case 'unmake': return tell(['the thing I look at vanishes', 'вещь, на которую смотрю, исчезнет']); case 'lift': return tell(['what I look at hangs before me', 'то, на что смотрю, висит передо мной']);
    case 'push': return e.force >= 0 ? tell(['throw back what I look at', 'отбросить то, на что смотрю']) : tell(['pull towards me what I look at', 'притянуть то, на что смотрю']);
  }
}
export const describe = (p: Power): string => [p.does.map((e) => phrase(e, asksWhat(p))).join(', '), p.program ? inShort(p.program) : ''].filter(Boolean).join(' · ');

interface Ready { name: Pair; does: PowerEffect[]; any?: boolean }
/** Offered, never added by themselves. */
export const READY: readonly Ready[] = [
  { name: ['Flight', 'Полёт'], does: [{ kind: 'fly' }] }, { name: ['Unseen', 'Невидимость'], does: [{ kind: 'unseen' }] }, { name: ['Through walls', 'Сквозь стены'], does: [{ kind: 'through_walls' }] }, { name: ['Speed', 'Скорость'], does: [{ kind: 'speed', by: 4 }] },
  { name: ['Healing', 'Исцеление'], does: [{ kind: 'heal', radius: 6 }] }, { name: ['Create', 'Создать'], does: [{ kind: 'make', model: 'food', count: 1 }], any: true }, { name: ['Storm', 'Гроза'], does: [{ kind: 'weather', sky: 'storm', hours: 2 }] }, { name: ['Clear sky', 'Ясное небо'], does: [{ kind: 'weather', sky: 'clear', hours: 12 }] }, { name: ['Glow', 'Сияние'], does: [{ kind: 'glow' }] },
  { name: ['Give a gift', 'Наделить даром'], does: [{ kind: 'bestow', family: 'air', tier: 'gold' }] }, { name: ['Leap', 'Прыжок'], does: [{ kind: 'leap', far: 200 }] }, { name: ['Gift of air', 'Дар воздуха'], does: [{ kind: 'gift', family: 'air', tier: 'legendary' }] }, { name: ['Gift of heat', 'Дар тепла'], does: [{ kind: 'gift', family: 'heat', tier: 'legendary' }] },
  { name: ['Strength', 'Сила'], does: [{ kind: 'strength', by: 10 }] }, { name: ['Unhurt', 'Неуязвимость'], does: [{ kind: 'unhurt' }, { kind: 'untiring' }] }, { name: ['Giant', 'Великан'], does: [{ kind: 'size', by: 2.5 }] }, { name: ['Tiny', 'Кроха'], does: [{ kind: 'size', by: 0.3 }] }, { name: ['On water', 'По воде'], does: [{ kind: 'on_water' }] },
  { name: ['Lift', 'Поднять'], does: [{ kind: 'lift' }] }, { name: ['Push', 'Толчок'], does: [{ kind: 'push', force: 300 }] }, { name: ['Vanish a thing', 'Убрать вещь'], does: [{ kind: 'unmake' }] }, { name: ['Mend', 'Починка'], does: [{ kind: 'mend', radius: 6 }] }, { name: ['Growth', 'Рост растений'], does: [{ kind: 'grow', radius: 10 }] }, { name: ['Kindle', 'Зажечь'], does: [{ kind: 'light', radius: 3 }] }, { name: ['Put out', 'Погасить'], does: [{ kind: 'douse', radius: 15 }] },
  { name: ['Castle', 'Замок'], does: [{ kind: 'raise', what: 'castle' }] }, { name: ['Snow', 'Снегопад'], does: [{ kind: 'weather', sky: 'snow', hours: 6 }] }, { name: ['Fog', 'Туман'], does: [{ kind: 'weather', sky: 'fog', hours: 4 }] }, { name: ['Wake', 'Разбудить'], does: [{ kind: 'wake', radius: 6 }] }, { name: ['Sleep', 'Усыпить'], does: [{ kind: 'sleep', radius: 4 }] }, { name: ['Far voice', 'Голос над островом'], does: [{ kind: 'voice', radius: 500 }] },
];
/** A ready power keeps its plain name in either language until somebody gives it one of their own. */
export const called = (p: Power): string => { const r = READY.find((x) => x.name.includes(p.name)); return r ? tell(r.name) : p.name; };
export function ready(r: Ready): Power { const p: Power = { id: newId(), name: tell(r.name), does: structuredClone(r.does) }; setAsks(p, r.any === true); return p; }

/** The lowest number no other power uses. */
export function freeKey(list: readonly Power[]): number | undefined { for (let k = 1; k <= 9; k++) if (!list.some((p) => p.key === k)) return k; return undefined; }
export const byKey = (list: readonly Power[]): Power[] => [...list].sort((a, b) => (a.key ?? 10) - (b.key ?? 10));

export interface Aim { at?: [number, number, number]; id?: string; kind?: 'person' | 'thing' | 'plant' | 'structure' }
const WANTS: Partial<Record<Kind, readonly Aim['kind'][]>> = { gift: ['person', 'thing'], unmake: ['thing', 'plant'], lift: ['person', 'thing'], push: ['person', 'thing'], leap: ['person'], heal: ['person'], wake: ['person'], sleep: ['person'], bestow: ['person'], mend: ['thing'], light: ['thing'], douse: ['thing'], grow: ['plant'] };
/** Whom or what a power is meant for, out of what is under the cross. Healing aimed at a wall still heals whoever is near. */
export const meant = (p: Power, a: Aim): string | undefined => (a.id && (p.program || p.does.some((e) => WANTS[e.kind]?.includes(a.kind))) ? a.id : undefined);

/** What the powers that are on do to the body, for the page's own prediction. The server reckons the same way. */
export interface Lasting { fly: boolean; through: boolean; water: boolean; glow: boolean; unseen: boolean; speed: number; size: number }
export const PLAIN_BODY: Lasting = { fly: false, through: false, water: false, glow: false, unseen: false, speed: 1, size: 1 };
export function lastingOf(self: VisitorSelf | null, on: readonly string[]): Lasting {
  const e = (self?.powers ?? []).filter((p) => on.includes(p.id)).flatMap((p) => p.does), has = (k: Kind): boolean => e.some((x) => x.kind === k), by = (k: 'speed' | 'size', lo: number, hi: number): number => Math.min(hi, Math.max(lo, e.reduce((n, x) => (x.kind === k ? n * x.by : n), 1)));
  return { fly: has('fly'), through: has('through_walls'), water: has('on_water'), glow: has('glow'), unseen: has('unseen'), speed: by('speed', 0.2, 20), size: by('size', 0.2, 6) };
}
