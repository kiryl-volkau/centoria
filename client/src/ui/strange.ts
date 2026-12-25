// What nobody thought of beforehand: bodies that are no longer as they were, abilities that chance or a mind made, what lies about unfound,
// and what a wish can and cannot do with it. For the Keeper alone, for it names every hidden price.
import type { Both, LeadView, MadeView, NatureView, StrangeView, Way } from '../../../shared/strange.ts';
import { tone } from '../gfx/rite.ts';
import { block, btn, chips, empty, facts, tag } from './bits.ts';
import { h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { TIER, said, spark, told } from './rite.ts';
import { nameOf, who } from './said.ts';
import { ageText, capital, tell, type Pair } from './words.ts';

const both = (x: Both): string => tell([x.en, x.ru]);
const WAY: Record<Way, Pair> = { given: ['at the altar', 'у алтаря'], page: ['found on an old page', 'из старого листа'], touch: ['touched something old', 'от старой вещи'], dream: ['in a dream', 'во сне'], accident: ['by accident', 'случайно'], taught: ['taught', 'научил другой'], taken: ['taken', 'забрано у другого'], dying: ['from a dying person', 'от умирающего'], machine: ['from a machine', 'от машины'], caught: ['caught', 'передалось'], program: ['price of an ability', 'из-за способности'], wish: ['your wish', 'ваше желание'] };
const SOURCE: Record<MadeView['source'], Pair> = { stock: ['from the stock', 'из запаса'], chance: ['made by chance', 'сложил случай'], mind: ['written by a mind', 'написал разум'], wish: ['your wish', 'ваше желание'] };
const PLACE: Record<string, Pair> = { dungeon: ['in a dungeon', 'в подземелье'], archive: ['in an archive', 'в архиве'], ruin: ['in a ruin', 'в развалинах'], house: ['in a chest in a house', 'в сундуке, в доме'] };
const came = (x: { way: Way; from?: NatureView['now'][number]['from'] }): string => tell(WAY[x.way]) + (x.from ? ': ' + nameOf(x.from) : '');

function nature(p: Page, n: NatureView): Child {
  const dot = h('i', { class: 'spark t2', 'aria-hidden': 'true' }), [r, g, b] = tone(n.hue, 0.6); dot.style.setProperty('--of', `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(' ')})`);
  return h('div', { class: 'nature' }, h('h4', null, dot, both(n.name)),
    facts([[tell(['Gives', 'Даёт']), n.gives.map(both).join(', ')], n.takes.length > 0 && [tell(['Cannot bear', 'Не выносит']), n.takes.map(both).join(', ')], n.needs && [tell(['Needs', 'Нужно']), both(n.needs)], [tell(['Passes on', 'Передаётся']), both(n.passes)],
      [tell(['Ends by', 'Проходит']), [both(n.cure), n.known > 0 && [' ', tag(tell([`known to ${n.known}`, `знают: ${n.known}`]), 'wait')]]], [tell(['Seen on them', 'Видно']), n.signs.map(both).join(', ')]]),
    n.now.length > 0 && h('div', { class: 'who' }, n.now.slice(0, 12).map((x) => h('p', null, who(p, x.person), ' ', tag(came(x)), !x.whole && [' ', tag(tell(['does not show yet', 'ещё не проявилось']), 'wait')]))), n.now.length > 12 && h('p', { class: 'note' }, tell([`and ${n.now.length - 12} more`, `и ещё ${n.now.length - 12}`])),
    h('p', { class: 'note' }, tell([`Ever: ${n.ever}. Cured: ${n.cured}. Died with it: ${n.died}.`, `Всего было: ${n.ever}. Вылечились: ${n.cured}. Умерли с этим: ${n.died}.`]), ' ', capital(tell(SOURCE[n.source])), '.'));
}
const lying = (x: LeadView): Child => h('p', null, capital(tell([x.thing, x.thingRu ?? x.thing])), ', ', tell(PLACE[x.where] ?? ['somewhere', 'где-то']), '. ', h('span', { class: 'note' }, x.body ? tell(['Carries another body: ', 'Несёт иное тело: ']) : tell(['Holds: ', 'Внутри: ']), tell([x.about, x.ru ?? x.about]), x.wrong && tell(['. What it says is wrong', '. Написано с ошибкой']), x.tried > 0 && tell([`. Tried in vain: ${x.tried}`, `. Напрасно пробовали: ${x.tried}`]), '.'));

type Show = 'all' | 'chance' | 'mind' | 'found' | 'stock'; let shown: Show = 'all', most = 30, past = false; const wide = new Set<string>();
export function strange(p: Page): Child {
  return p.live<StrangeView>('/api/keeper/strange', (v) => {
    if (!v.on) return empty(tell(['This world has only what was thought of beforehand.', 'В этом мире есть только придуманное заранее.']));
    const fits = (x: MadeView, k: Show): boolean => x.alive && !x.gone && (k === 'all' || (k === 'found' ? x.way !== 'given' : x.source === k)), rows = h('div', { class: 'rows' }), live = v.natures.filter((n) => n.now.length), over = v.natures.filter((n) => !n.now.length && n.ever);
    const show = (): void => {
      const l = v.abilities.filter((x) => fits(x, shown)); rows.replaceChildren(...l.slice(0, most).map((x) => { const b = x.boon, k = b.person.id + b.t, full = wide.has(k); return h('div', { class: 'boon' }, spark(b), h('div', { class: 'grow' }, h('p', null, h('b', null, who(p, b.person)), h('small', { class: 'note' }, `, ${ageText(b.age)}`)),
        h('button', { class: 'link', type: 'button', 'aria-expanded': String(full), onclick: () => { if (full) wide.delete(k); else wide.add(k); show(); } }, capital(said(b.name, b.ru))), ' ', x.source !== 'stock' && tag(tell(SOURCE[x.source])), tag(came(x)), full && [tag(tell(TIER[b.tier]!)), told(p, b), x.believes && h('p', { class: 'note' }, tell(['They take it for something else: ', 'Человек принимает это за другое: ']), tell([x.believes, x.believesRu ?? said(x.believes)]), '.')])); }));
      if (!l.length) rows.append(empty(tell(['None.', 'Нет.']))); if (l.length > most) rows.append(btn(tell([`Show ${l.length - most} more`, `Показать ещё ${l.length - most}`]), () => { most += 60; show(); }));
    };
    show(); const count = (k: Show): number => v.abilities.filter((x) => fits(x, k)).length;
    return [h('p', { class: 'note' }, tell(['Abilities and bodies that nobody thought of beforehand. Chance put them together, a mind wrote them, or you wished for them. People know only what they have lived through. Only you see the price.', 'Способности и тела, которых никто не придумывал заранее. Их сложил случай, написал разум или пожелали вы. Человек знает только то, что испытал сам. Цену видите лишь вы.'])),
      block(tell(['Other bodies', 'Иные тела']), live.length ? live.map((n) => nature(p, n)) : empty(tell(['Everybody has the body they were born with.', 'У всех то тело, с которым родились.'])), over.length > 0 && h('details', { open: past, ontoggle: (e: Event) => { past = (e.target as HTMLDetailsElement).open; } }, h('summary', { class: 'note' }, tell([`Gone from the world: ${over.length}`, `Ушли из мира: ${over.length}`])), over.map((n) => nature(p, n)))),
      block(tell(['Abilities', 'Способности']), chips<Show>(tell(['Which', 'Какие']), [['all', `${tell(['All', 'Все'])} ${count('all')}`], ['chance', `${tell(['Chance', 'Случай'])} ${count('chance')}`], ['mind', `${tell(['Written', 'Написаны'])} ${count('mind')}`], ['found', `${tell(['Found', 'Найдены'])} ${count('found')}`], ['stock', `${tell(['From the stock', 'Из запаса'])} ${count('stock')}`]], shown, (k) => { shown = k; show(); }), rows),
      v.leads.length > 0 && block(tell(['Lying about, unfound', 'Лежит и ждёт']), v.leads.map(lying)),
      block(tell(['Ready beforehand', 'Готово заранее']), h('p', { class: 'note' }, tell([`Made by chance and tried out: ${v.ready.chance}. Written by a mind: ${v.ready.mind}. Questions to it in five hours: ${v.asked} of ${v.most}.`, `Сложено случаем и проверено: ${v.ready.chance}. Написано разумом: ${v.ready.mind}. Вопросов к нему за пять часов: ${v.asked} из ${v.most}.`]))),
      block(tell(['What your wish can do with it', 'Что может ваше желание']), h('ul', { class: 'why' }, v.wish.can.map((x) => h('li', null, both(x)))), h('p', null, h('b', null, tell(['What no ability can do', 'Чего не может никакая способность']))), h('ul', { class: 'why' }, v.wish.cannot.map((x) => h('li', null, both(x)))))] as Child;
  }, 5000);
}
