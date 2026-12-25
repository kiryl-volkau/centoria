import type { PowerDraft, PowerProgram, ProgramFact } from '../../../shared/visitor.ts';
import { DAY } from '../../../shared/units.ts';
import { get, messageOf, post } from '../net/api.ts';
import { btn } from './bits.ts';
import { h, type Child } from './dom.ts';
import { anybody, thing } from './ru/things.ts';
import { accusative, inRussian, serverText, span, tell, type Pair } from './words.ts';

// What a small program behind a power does, in plain words. The engine names each deed, the page only puts it into a sentence.

const DEEDS: Record<ProgramFact['deed'], Pair> = {
  revive: ['lives again', 'оживает'], turn: ['somebody becomes', 'кто-то становится другим'], restore: ['has their own body back', 'получает своё тело обратно'], call: ['comes out of nothing', 'появляется из ничего'],
  look: ['looks different', 'меняет облик'], age: ['has another age', 'меняет возраст'], charm: ['is under a spell', 'получает чары'], voice: ['has another voice', 'меняет голос'], heal: ['is healed', 'исцеляется'], hurt: ['is hurt', 'получает рану'], health: ['has more or less strength', 'чувствует себя иначе'], sleep: ['falls asleep', 'засыпает'], wake: ['wakes', 'просыпается'],
  gift: ['has a gift changed', 'меняется дар'], skill: ['has a skill changed', 'меняется умение'], move: ['is somewhere else at once', 'сразу оказывается в другом месте'], push: ['is flung away', 'отлетает в сторону'], make: ['appears', 'появляется'], remove: ['vanishes', 'исчезает'], change: ['becomes something else', 'превращается в другое'], light: ['is lit or put out', 'загорается или гаснет'],
  fire: ['a fire starts', 'вспыхивает огонь'], douse: ['fires go out', 'огонь гаснет'], grow: ['plants grow', 'растения вырастают'], plant: ['is planted', 'вырастает из земли'], raise: ['rises out of the ground', 'вырастает из земли'], weather: ['the weather changes', 'меняется погода'], sound: ['a sound is heard', 'раздаётся звук'], say: ['words are heard', 'звучат слова'], after: ['something is still to come', 'что-то ещё впереди'], every: ['comes back again and again', 'повторяется'], when: ['waits for something to happen', 'ждёт случая'],
  alter: ['has another body from now on', 'получает иное тело'], cure: ['has their own body back', 'получает своё тело обратно'], hand: ['has what somebody else could do', 'получает то, что умел другой'], ability: ['can do something nobody thought of', 'получает способность, которой ещё не было'],
  perceive: ['perceives something', 'что-то чувствует или слышит'], feel: ['feels what they did not feel before', 'чувствует то, чего не чувствовал'], senses: ['a sense changes', 'меняются чувства: зрение, слух, голос или вкус'], compel: ['their body obeys', 'тело повинуется чужой воле'], forget: ['forgets', 'забывает'], remember: ['remembers what never was', 'помнит то, чего не было'], forgotten: ['is forgotten by everybody', 'все об этом человеке забывают'],
  dream: ['dreams', 'видит сон'], luck: ['their luck changes', 'меняется удача'], tongue: ['their tongues change', 'меняется знание языков'], kill: ['dies', 'умирает'], lifespan: ['their years are counted anew', 'меняется срок жизни'], spread: ['receives the same', 'получает то же самое'], leave: ['loses it', 'избавляется от этого'], guise: ['takes another shape or their own again', 'меняет облик на звериный или возвращает свой'],
};
const BUILDINGS: Record<string, Pair> = { castle: ['a castle', 'замок'], hold: ['a hold', 'крепость'], tower: ['a tower', 'башня'], wall: ['a wall', 'стена'], hall: ['a hall', 'большой зал'], chapel: ['a chapel', 'часовня'], stable: ['a stable', 'конюшня'], smithy: ['a smithy', 'кузница'], cells: ['cells', 'темница'], well: ['a well', 'колодец'], mill: ['a mill', 'мельница'], bridge: ['a bridge', 'мост'], road: ['a road', 'дорога'] };
const EVENTS: Record<string, Pair> = { touched: ['somebody is embraced or tended', 'кого-то обнимут или выходят'], died: ['somebody dies', 'кто-то умрёт'], born: ['a child is born', 'родится ребёнок'], hurt: ['somebody is hurt', 'кого-то ранят'], struck: ['somebody is struck', 'кого-то ударят'], killed: ['somebody is killed', 'кого-то убьют'], said: ['somebody says something', 'кто-то заговорит'], returned: ['somebody comes back to life', 'кто-то оживёт'], turned: ['somebody becomes a creature', 'кто-то превратится'], built: ['something is built', 'что-то построят'], altered: ['somebody’s body becomes another one', 'чьё-то тело станет иным'], bitten: ['somebody is bitten', 'кого-то укусят'], cured: ['somebody is cured', 'кого-то излечат'], took: ['somebody takes a thing', 'кто-то возьмёт вещь'], got: ['somebody is given a thing', 'кому-то дадут вещь'], ate: ['somebody eats', 'кто-то поест'], read: ['somebody reads', 'кто-то станет читать'], rang: ['a bell rings', 'зазвонит колокол'], arrived: ['somebody comes to another land', 'кто-то приплывёт в другую землю'], aged: ['a year of life is over', 'кому-то исполнится ещё год'], broke: ['a promise is broken', 'кто-то нарушит слово'], entered: ['somebody enters a building', 'кто-то войдёт в дом'], slept: ['somebody falls asleep', 'кто-то уснёт'], woke: ['somebody wakes', 'кто-то проснётся'] };
const WEATHERS: Record<string, Pair> = { clear: ['clear sky', 'ясное небо'], rain: ['rain', 'дождь'], snow: ['snow', 'снег'], storm: ['storm', 'гроза'], fog: ['fog', 'туман'], still: ['no wind', 'безветрие'] };
/** A name as the page would say it. Programs give the names of people in the language of the wish. */
const named = (s: string): string => (!inRussian() || /[а-яё]/i.test(s) ? s : anybody(s)?.n ?? thing(s)?.n ?? s);
const times = (n: number | undefined): string => (n && n > 1 ? ` × ${n}` : '');
export const factLine = (f: ProgramFact, yearDays: number): string => sentence(f, yearDays);
function sentence(f: ProgramFact, yearDays: number): string {
  if (f.deed === 'turn') return f.what ? tell(['becomes ', 'становится: ']) + named(f.what) + times(f.n) : tell(DEEDS.turn);
  if (f.deed === 'when') return tell(['waits until ', 'ждёт, пока ']) + tell(EVENTS[f.what ?? ''] ?? ['something happens', 'что-то случится']);
  if (f.deed === 'every') { const long = accusative(span(f.ms ?? 0, yearDays)), one = /^(?:1|one|один|одну) (\S+)$/.exec(long)?.[1]; return one ? tell([`then again every ${one}`, `потом снова ${/у$/.test(one) ? 'каждую' : 'каждый'} ${one}`]) : tell(['then again every ', 'потом снова каждые ']) + long; }
  if (f.deed === 'raise') return tell(['out of the ground rises ', 'из земли вырастает: ']) + tell(BUILDINGS[f.what ?? ''] ?? [f.what ?? '', f.what ?? '']) + times(f.n);
  if (f.deed === 'weather') return tell(['the weather changes: ', 'погода меняется: ']) + tell(WEATHERS[f.what ?? ''] ?? [f.what ?? '', f.what ?? '']);
  if (f.deed === 'alter') return (f.what ? `${named(f.what)} ${tell(['', '— '])}` : tell(['you are asked first: ', 'сначала спросят тебя: '])) + tell(DEEDS.alter) + times(f.n) + (f.body ? '. ' + tell([f.body.en, f.body.ru]) : '');
  return f.what && f.deed !== 'sound' ? `${named(f.what)} ${tell(['', '— '])}${tell(DEEDS[f.deed])}${times(f.n)}` : tell(DEEDS[f.deed]) + times(f.n);
}
/** Days of the world pass as days at the pace of real life. */
function pace(ms: number, yearMs: number): string { const y = Math.round(ms / yearMs * 10) / 10, d = Math.round(ms / DAY * 10) / 10; return y < 1 ? '' : tell([`${span(ms, yearMs / DAY)} of the world ${y === 1 ? 'is' : 'are'} ${d} days at 1x. A faster pace brings it sooner.`, `${span(ms, yearMs / DAY)} мира — это ${String(d).replace('.', ',')} дн. при скорости 1x. На большей скорости срок придёт раньше.`]); }
const ahead = (g: PowerProgram): string => { const { count, nextMs, hooks } = g.waiting, l = [count ? tell([`${count} still to come, the next in ${span(nextMs ?? 0, (g.yearMs ?? 4 * DAY) / DAY)}`, `впереди: ${count}, ближайшее через ${accusative(span(nextMs ?? 0, (g.yearMs ?? 4 * DAY) / DAY))}`]) : '', hooks ? tell(['it is watching for its moment', 'ждёт своего случая']) : ''].filter(Boolean); return l.join(', '); };

/** One line for the list. */
export const inShort = (g: PowerProgram): string => [g.says.slice(0, 2).join(' '), ahead(g), g.fault ? tell(['The last time it failed.', 'В последний раз произошёл сбой.']) : ''].filter(Boolean).join(' · ');
/** What becomes of what it began, for whoever is about to remove it. */
export const afterwards = (g: PowerProgram): string => tell(['What it has done stays.', 'Что уже случилось, останется.']) + (g.waiting.count || g.waiting.hooks ? tell([' What is still to come will not happen.', ' То, что ещё впереди, не произойдёт.']) : '');

export interface Watched { end(): void }
/** Tells how far the writing has come while somebody waits. */
export function watchWriting(tell_: (text: string) => void): Watched {
  let over = false; const look = (): void => { get<{ stage: string; attempt: number }>('/api/visitor/power').then((p) => { if (over) return; const s = p.stage === 'writing' ? tell(['No ready effect does this. A program is being written for the wish', 'Готового действия для этого нет. Пишу для желания программу']) : p.stage === 'trying' ? tell(['The program is being tried out on a copy of the world', 'Пробую программу на копии мира']) : p.stage === 'mending' ? tell([`Something went wrong in the trial, mending it, attempt ${p.attempt}`, `В пробе нашлась ошибка, исправляю, попытка ${p.attempt}`]) : ''; if (s) tell_(s); }, () => { /* The wish itself says what is wrong. */ }); };
  const every = window.setInterval(look, 2000); return { end: () => { over = true; window.clearInterval(every); } };
}

/** All that can be known of a program before and after it is kept, with a way to write it anew for a changed wish. */
export function programPanel(g: PowerProgram, anew: (d: PowerDraft) => void): HTMLElement {
  const yearMs = g.yearMs ?? 4 * DAY, yearDays = yearMs / DAY, row = (label: Pair, ...c: Child[]): HTMLElement => h('div', { class: 'prog-row' }, h('span', null, tell(label)), h('div', null, c));
  const shownFacts = g.trial.filter((f) => f.deed !== 'after'), farthest = Math.max(0, ...g.trial.map((f) => f.afterMs ?? 0), ...g.trial.filter((f) => f.deed === 'after').map((f) => f.ms ?? 0));
  let busy = false, watched: Watched | undefined;
  const wish = h('input', { type: 'text', maxlength: 600, autocomplete: 'off', value: g.wish, 'aria-label': tell(['The wish', 'Желание']) }), came = h('p', { class: 'came', role: 'status', 'aria-live': 'polite' });
  const again = btn(tell(['Write anew', 'Переписать']), () => {
    const text = wish.value.trim(); if (busy || text.length < 2) return; busy = true; again.disabled = true; came.textContent = tell(['Writing the program anew', 'Переписываю программу']); watched = watchWriting((s) => { came.textContent = s; });
    post<PowerDraft>('/api/visitor/power', { text, of: g.id }).then((d) => { if (d.power.program) anew(d); else came.textContent = tell(['Nothing could be made of that wish: ', 'Из этого желания ничего не вышло: ']) + d.missing.join(', '); }, (e: unknown) => { came.textContent = messageOf(e); }).finally(() => { busy = false; again.disabled = false; watched?.end(); });
  });
  return h('div', { class: 'prog' },
    row(['What it does', 'Что она делает'], g.says.map((s) => h('p', null, s)), g.asks && h('p', { class: 'note' }, tell(['Asks each time: ', 'Каждый раз спрашивает: ']) + g.asks)),
    g.cannot.length > 0 && row(['Not possible', 'Не получится'], g.cannot.map((s) => h('p', { class: 'came' }, s))),
    g.secret ? row(['Seen by others', 'Видят другие'], h('p', null, tell(['Nobody learns that it was you.', 'Никто не узнает, что это были вы.']))) : false,
    g.hides?.length ? row(['Only you know', 'Знаете только вы'], g.hides.map((s) => h('p', null, s))) : false,
    row(['Tried on a copy of the world', 'Проба на копии мира'], shownFacts.length ? h('ul', { class: 'facts-list' }, shownFacts.slice(0, 12).map((f) => h('li', null, h('small', null, f.afterMs ? tell(['after ', 'через ']) + accusative(span(f.afterMs, yearDays)) : tell(['at once', 'сразу'])), h('span', null, sentence(f, yearDays))))) : h('p', { class: 'note' }, tell(['The occasion it waits for did not come in the trial.', 'Случая, которого она ждёт, в пробе не было.'])), pace(farthest, yearMs) && h('p', { class: 'note' }, pace(farthest, yearMs))),
    (ahead(g) || g.uses > 0) && row(['Now', 'Сейчас'], h('p', null, ahead(g) || tell(['Nothing is waiting.', 'Ничего не ждёт.'])), g.uses > 0 && h('p', { class: 'note' }, tell([`Used ${g.uses} ${g.uses === 1 ? 'time' : 'times'}`, `Применяли: ${g.uses}`]))),
    g.waiting.earlier ? row(['From the wish before', 'От прежнего желания'], h('p', null, tell([`${g.waiting.earlier} of what is ahead was begun by the wish before this one. It still comes to pass, unless the power is removed.`, `Начато и ещё впереди: ${g.waiting.earlier}. Это произойдёт, если не убрать способность.`]))) : false,
    g.fault ? row(['Went wrong', 'Сбой'], h('p', { class: 'came' }, serverText(g.fault))) : false,
    row(['The wish', 'Желание'], wish, h('div', { class: 'acts' }, again), came),
    h('details', { class: 'code' }, h('summary', null, tell(['The program itself', 'Код программы'])), h('pre', { tabindex: 0, lang: 'en' }, g.code)));
}
