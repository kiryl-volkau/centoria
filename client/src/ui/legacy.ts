// The people somebody comes from and leaves behind, and what of their hands, words and skills goes on.
import type { PersonDetail } from '../../../shared/api.ts';
import { btn, listed, link, tag } from './bits.ts';
import { h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { inYear, who, whoYears, yearNo } from './said.ts';
import { count, craftText, serverText, tell, type Pair } from './words.ts';

export const quoted = (s: string): string => tell([`“${s}”`, `«${s}»`]);
export function kinRows(p: Page, v: PersonDetail): (readonly [string, Child] | false)[] {
  const g = v.legacy, all = (l: typeof g.children): Child => l.map((x) => h('div', null, whoYears(p, x)));
  return [
    g.parents.length > 0 && [tell(['Parents', 'Родители']), all(g.parents)], g.siblings.length > 0 && [tell(['Brothers and sisters', 'Братья и сёстры']), all(g.siblings)],
    g.partners.length > 0 && [tell(['Households', 'Пара']), g.partners.map((x) => h('div', null, whoYears(p, x), x.fromT !== undefined && h('small', { class: 'note' }, tell([` together ${yearNo(p, x.fromT)}–${x.untilT !== undefined ? yearNo(p, x.untilT) : 'now'}`, ` вместе ${yearNo(p, x.fromT)}–${x.untilT !== undefined ? yearNo(p, x.untilT) : 'сейчас'}`]))))],
    g.children.length > 0 && [tell(['Children', 'Дети']), all(g.children)],
    g.descendants > g.children.length && [tell(['Descendants', 'Потомки']), [tell([`${g.descendants}, of them ${g.livingDescendants} alive`, `${g.descendants}, из них живы ${g.livingDescendants}`]), ', ', link(tell(['see the family', 'вся семья']), () => p.go('family', undefined, v.id))]],
  ];
}
const HOW: Record<'written' | 'changed' | 'copied', Pair> = { written: ['written', 'своё'], changed: ['changed', 'изменённый список'], copied: ['copied', 'список'] };
export function legacyBlock(p: Page, v: PersonDetail): Child {
  const g = v.legacy, rows: [string, Child][] = [], kept = g.remains.reduce((n, x) => n + x.n, 0);
  if (g.built.length) rows.push([tell(['Built', 'Построено']), listed(g.built.slice(0, 12).map((x) => [link(serverText(x.what), () => p.travel(x.pos, 14)), x.t !== undefined && h('small', { class: 'note' }, ' ', inYear(p, x.t))]))]);
  if (g.wrote.length) rows.push([tell(['Wrote', 'Написано']), [g.wrote.slice(-8).reverse().map((x) => h('div', null, link(quoted(serverText(x.title)), () => p.go('work', x.work)), h('small', { class: 'note' }, ` ${tell(HOW[x.how])}, ${inYear(p, x.t)}`))), g.wrote.length > 8 && h('small', { class: 'note' }, tell([`and ${g.wrote.length - 8} earlier`, `и ещё ${g.wrote.length - 8} раньше`]))]]);
  if (g.taught.length) rows.push([tell(['Taught', 'Учились']), listed(g.taught.slice(-12).map((x) => [whoYears(p, x.who), ` (${craftText(x.what)})`]))]);
  if (g.learned.length) rows.push([tell(['Learned from', 'Учителя']), listed(g.learned.slice(-12).map((x) => [whoYears(p, x.who), ` (${craftText(x.what)})`]))]);
  if (g.sameTrade.length && v.trade) rows.push([tell(['Same trade after them', 'То же дело дальше']), listed(g.sameTrade.map((x) => whoYears(p, x)))]);
  if (g.gave.length) rows.push([tell(['Gave away', 'Подарено']), g.gave.slice(0, 8).map((x) => h('div', null, link(serverText(x.what), () => p.go('thing', x.thing)), ' → ', who(p, x.to), h('small', { class: 'note' }, ' ', inYear(p, x.t))))]);
  if (!rows.length && !g.madeTotal && !kept) return null;
  return h('section', { class: 'block' }, h('h3', null, v.alive ? tell(['What they have made of their life', 'Что сделано за жизнь']) : tell(['What remains of them', 'Что осталось после человека'])),
    rows.length > 0 && h('dl', { class: 'facts' }, rows.map(([k, x]) => [h('dt', null, k), h('dd', null, x)])),
    g.madeTotal > 0 && [h('p', { class: 'note gap' }, tell([`Things made: ${count(g.madeTotal)}`, `Вещей сделано: ${count(g.madeTotal)}`]), ': ', g.made.slice(0, 6).map((x) => `${serverText(x.what)} ${x.n}`).join(', '), g.made.length > 6 && '…')],
    kept > 0 && [h('p', { class: 'note' }, tell([`Still there today: ${count(kept)}`, `Из сделанного цело до сих пор: ${count(kept)}`])), h('div', { class: 'left' }, g.remains.slice(0, 10).map((x) => h('button', { class: 'tag good', type: 'button', onclick: () => p.go('thing', x.thing) }, serverText(x.what), x.n > 1 && ` ${x.n}`)), g.remains.length > 10 && tag(tell([`${g.remains.length - 10} more kinds`, `ещё видов: ${g.remains.length - 10}`])))],
    v.legacy.descendants > 0 && h('div', { class: 'acts' }, btn(tell(['Follow the family', 'Проследить семью']), () => p.go('family', undefined, v.id))));
}
