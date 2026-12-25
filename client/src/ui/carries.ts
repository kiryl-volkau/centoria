// What somebody carries in their memory, on the Keeper's page: whom they met, what shaped them, what is still open, books, and what is slipping away.
import type { Carried, PersonDetail } from '../../../shared/api.ts';
import { block, cal, link, now, tag } from './bits.ts';
import { h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { quoted } from './legacy.ts';
import { agoText, inRussian, percent, serverText, tell, type Pair } from './words.ts';

const DEED: Record<string, Pair> = { turned: ['a change of body', 'превращение'], restored: ['a body given back', 'возвращение облика'], changed: ['another look', 'смена облика'], rose: ['flight', 'полёт'], shone: ['light', 'свечение'], water: ['walking on water', 'хождение по воде'], wall: ['through a wall', 'проход сквозь стену'], gone: ['vanishing', 'исчезновение'], said: ['a threat', 'угроза'] };
const STAGE: Record<string, Pair> = { nameless: ['the name is gone', 'имя забыто'], face: ['only the face', 'только лицо'], other: ['not known again', 'в новом облике не узнан'] };
const STAYS: Record<string, Pair> = { words: ['word for word', 'дословно'], part: ['the beginning', 'начало'], title: ['only the title', 'только название'] };
/** The page is drawn anew every few seconds. What was unfolded stays so. */
const open = new Set<string>(['people', 'shaped']);
export const fold = (key: string, title: Pair, n: number, rows: Child[]): Child => {
  if (!n) return false; const d = h('details', { class: 'block carry' }, h('summary', null, h('h3', null, tell(title)), h('span', { class: 'note' }, String(n))), rows) as HTMLDetailsElement; d.open = open.has(key);
  d.addEventListener('toggle', () => { if (d.open) open.add(key); else open.delete(key); }); return d;
};
export const item = (text: Child, ...meta: Child[]): Child => h('div', { class: 'item' }, h('p', null, text), h('div', { class: 'meta' }, meta));
const own = (x: { text: string; ru?: string }): string => (inRussian() ? x.ru ?? x.text : x.text);
export const hold = (left: number): Child => { const u = h('u', null); u.style.width = percent(left); return h('span', { class: 'hold', role: 'img', 'aria-label': tell(['how much of it is left', 'сколько от этого осталось']) + ': ' + percent(left) }, u); };
const times = (n: number): string => (n === 1 ? tell(['read once', 'прочитано один раз']) : tell([`read ${n} times`, `прочитано ${n} ${n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'раза' : 'раз'}`]));

export function carriesBlock(p: Page, v: PersonDetail): Child {
  const m: Carried | undefined = v.carries; if (!m) return false; const at = now(p), c = cal(p), ago = (t: number): Child => h('span', null, agoText(t, at, c));
  return [
    block(tell(['Memory', 'Память']), h('p', { class: 'note' }, tell([`Memories: ${m.total}, events: ${m.events}. Only you see this.`, `Воспоминаний: ${m.total}, событий: ${m.events}. Это видно только вам.`]))),
    fold('people', ['People met', 'Кто встречался'], m.met, m.people.map((x) => item(x.stage === 'face' ? tell(['somebody whose face is still there', 'кто-то, чьё лицо ещё помнится']) : link(serverText(x.ref.name), () => p.go('person', x.ref.id)),
      x.firstT !== undefined && h('span', null, tell(['first ', 'впервые ']), agoText(x.firstT, at, c)), x.lastT !== undefined && h('span', null, tell(['last talked ', 'последний разговор ']), agoText(x.lastT, at, c)), x.nearT !== undefined && h('span', null, tell(['last together ', 'последний раз вместе ']), agoText(x.nearT, at, c)),
      x.deeds.map((d) => tag(tell(DEED[d.kind] ?? [d.kind, d.kind]) + (d.said ? ': ' + quoted(d.said) : d.of && (d.kind === 'turned' || d.kind === 'restored') ? ': ' + serverText(d.of) : ''), d.kind === 'turned' || d.kind === 'said' ? 'bad' : '')), x.stage && tag(tell(STAGE[x.stage]!), 'wait'), x.sure && tag(tell(['for life', 'на всю жизнь']), 'good')))),
    fold('shaped', ['What shaped them', 'Что оставило след'], m.shaped.length, m.shaped.map((x) => item(own(x), hold(x.left), ago(x.t)))),
    fold('open', ['Still open', 'Что не закрыто'], m.open.length, m.open.map((x) => item(own(x), ago(x.t), x.who && link(serverText(x.who.name), () => p.go('person', x.who!.id))))),
    fold('books', ['Books', 'Книги'], m.books.length, m.books.map((x) => item(inRussian() ? x.ru ?? serverText(x.title) : x.title, h('span', null, times(x.times)), ago(x.t), tag(tell(STAYS[x.stays]!), x.stays === 'words' ? 'good' : 'wait')))),
    fold('fading', ['Slipping away', 'Что забывается'], m.fading.length, m.fading.map((x) => item(own(x), hold(x.left), ago(x.t)))),
  ];
}
