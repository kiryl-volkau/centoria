// The giving at sixteen: the next evening at each church, everybody's ability, and what of its price is known and what is not.
import type { BoonView, RitePlace, RiteStage, RiteView } from '../../../shared/rite.ts';
import { tone } from '../gfx/rite.ts';
import { block, btn, chips, empty, facts, listed, now, cal, tag } from './bits.ts';
import { h, icon, type Child } from './dom.ts';
import { given } from './ru/given.ts';
import type { Page } from './panel.ts';
import { inYear, who } from './said.ts';
import { ageText, agoText, capital, serverText, span, tell, whenText, type Pair } from './words.ts';

export const TIER: readonly Pair[] = [['small', 'малый дар'], ['useful', 'полезный дар'], ['strong', 'сильный дар'], ['great', 'великий дар']];
const STAGE: Record<RiteStage, Pair> = { called: ['The light stands over it. It begins at dusk.', 'Над ней стоит свет. Начало в сумерках.'], gather: ['The village is gathering now.', 'Деревня собирается прямо сейчас.'], step: ['Somebody is stepping up to the altar.', 'К алтарю подходит следующий.'], light: ['The light is falling on somebody at the altar.', 'На человека у алтаря падает свет.'], given: ['Something is being given at this moment.', 'Дар вручается в эту минуту.'], door: ['Somebody stands before the whole village.', 'Человек стоит перед всей деревней.'], end: ['It is just over.', 'Только что закончилось.'] };
/** Names and sentences of an ability have words of their own. Whatever else comes here is said as everywhere. */
export const said = (s: string, ru?: BoonView['ru']): string => tell([s, ru?.[s] ?? given(s) ?? serverText(s)]);
/** What the Keeper is told when the light appears in the morning, and when the village begins to gather. */
export const riteNews = (stage: 'light' | 'gather', church: string): string => (stage === 'light' ? tell([`Somebody will receive an ability tonight. The light stands over ${church}.`, `Сегодня вечером кто-то получит дар. Свет стоит здесь: ${serverText(church)}.`]) : tell([`The village is gathering at ${church}.`, `Деревня собирается: ${serverText(church)}.`]));
export const riteHour = (p: Page, t: number): string => whenText(t, cal(p));
/** The colour under which it was given, as a small light. */
export const spark = (b: BoonView): HTMLElement => { const [r, g, a] = tone(b.hue, 0.6), i = h('i', { class: 'spark t' + b.tier, 'aria-hidden': 'true' }); i.style.setProperty('--of', `rgb(${[r, g, a].map((v) => Math.round(v * 255)).join(' ')})`); return i; };
/** What it can do and what it costs. The second half is for the Keeper alone. */
export function told(p: Page, b: BoonView, short = false): Child {
  const free = /^It costs nothing/.test(b.hides), times = b.uses, last = b.due[0];
  return [
    h('p', null, h('span', { class: 'note' }, tell(['Can ', 'Умеет ']),), said(b.can, b.ru), '. ', b.bound && said(b.bound, b.ru)),
    h('p', { class: 'note' }, times ? tell([`Used ${times === 1 ? 'once' : times + ' times'}`, `Сколько раз использован: ${times}`]) : tell(['Never used yet', 'Ещё ни разу не использован']), b.usedT !== undefined && [', ', tell(['last ', 'в последний раз ']), agoText(b.usedT, now(p), cal(p))], b.goneT !== undefined ? tell(['. It is gone.', '. Дар пропал.']) : b.readyT > now(p) && b.alive ? [tell(['. It comes back in ', '. Вернётся через ']), span(b.readyT - now(p), cal(p).daysPerYear)] : '.'),
    !!b.hides && h('div', { class: 'price' }, h('p', null, h('b', null, free ? tell(['No price', 'Без расплаты']) : tell(['Its price', 'Расплата'])), !free && tag(b.found.length ? tell(['the bearer has noticed', 'человек уже заметил']) : b.due.length ? tell(['came due unnoticed', 'пришла незаметно']) : tell(['nobody knows', 'никто не знает']), b.found.length ? '' : 'wait')), h('p', { class: 'note' }, said(b.hides, b.ru)),
      b.found.length > 0 && h('p', { class: 'note' }, tell(['What the bearer has seen of it: ', 'Что человек сам увидел: ']), listed(b.found.map((x) => [said(x.text, b.ru), x.n > 1 && ` (${x.n})`]))),
      last && !short && h('ul', { class: 'why' }, b.due.slice(0, 6).map((x) => h('li', null, said(x.text, b.ru), h('small', null, `, ${agoText(x.t, now(p), cal(p))}`))))),
  ];
}
export function boonBlock(p: Page, b: BoonView | undefined): Child {
  if (!b) return null;
  return block(tell(['Given at the altar', 'Дар у алтаря']), h('div', { class: 'boon' }, spark(b), h('div', { class: 'grow' }, h('p', null, h('b', null, said(b.name, b.ru)), ' ', tag(tell(TIER[b.tier]!)), h('small', { class: 'note' }, ' ', inYear(p, b.t), b.how === 'alone' && tell([', did not come to the church', ', в церковь не пришёл'])) ), told(p, b))));
}
function evening(p: Page, x: RitePlace): Child {
  const house = x.church.kind === 'house', on = x.stage !== undefined && x.stage !== 'called', left = x.t !== undefined ? x.t - now(p) : 0, at = (): void => { p.travel(x.church.altar, house ? 21 : 15); }, next = x.next[0];
  return h('section', { class: 'block evening' + (x.stage ? ' lit' : '') },
    h('h3', null, serverText(x.label), ': ', serverText(x.name)),
    h('p', { class: 'note' }, house ? tell(['This is the church of this place. The altar stands inside, and whoever has received shows themselves in the open door.', 'Это церковь этого места. Алтарь внутри, а потом человек выходит к деревне в открытые двери.']) : tell(['This is a church of their own kind, under the open sky: an altar of low stone, fire, and somebody who holds the rite.', 'Это церковь на свой лад, под открытым небом: низкий каменный алтарь, огонь и тот, кто ведёт обряд.'])),
    x.t !== undefined ? [
      h('p', { class: 'want' }, on ? tell(STAGE[x.stage!]) : tell(['Tonight', 'Сегодня вечером'])), !on && h('p', { class: 'note' }, riteHour(p, x.t), left > 0 && [', ', tell(['in ', 'через ']), span(left)]),
      facts([[tell(['Called', 'Кого зовут']), listed(x.called.filter((q) => !q.own).map((q) => [who(p, q.person), q.given && ' ✓'])) .length ? listed(x.called.filter((q) => !q.own).map((q) => [who(p, q.person), q.given && ' ✓'])) : tell(['nobody turned sixteen', 'шестнадцать никому не исполнилось'])], x.called.some((q) => q.own) && [tell(['Of their own will', 'По своей воле']), listed(x.called.filter((q) => q.own).map((q) => [who(p, q.person), q.given && ' ✓']))], x.lead && [tell(['Beside the altar', 'У алтаря']), who(p, x.lead)], x.now && [tell(['Before it now', 'Сейчас перед ним']), who(p, x.now)]]),
    ] : h('p', null, tell(['Nobody is called today.', 'Сегодня никого не зовут.'])),
    next && h('p', null, tell(['Next to turn sixteen: ', 'Следующим шестнадцать исполнится: ']), who(p, next.person), ', ', riteHour(p, next.t), h('span', { class: 'note' }, ' (', tell(['in ', 'через ']), span(Math.max(0, next.t - now(p)), cal(p).daysPerYear), ')')),
    x.next.length > 1 && h('p', { class: 'note' }, tell(['Then ', 'Потом ']), listed(x.next.slice(1).map((q) => [who(p, q.person), [' (', tell(['in ', 'через ']), span(Math.max(0, q.t - now(p)), cal(p).daysPerYear), ')']]))),
    h('div', { class: 'acts' }, btn([icon('eye'), on ? tell(['Watch it now', 'Смотреть сейчас']) : tell(['Go to the church', 'К церкви'])], at)),
    h('p', { class: 'note' }, tell([`Held here ${x.held} ${x.held === 1 ? 'time' : 'times'}. ${x.without === 1 ? '1 grown person has' : `${x.without} grown people have`} not received anything.`, `Проведено здесь: ${x.held}. Взрослых без дара: ${x.without}.`])));
}
type Show = 'all' | 'price' | 'due' | 'great' | 'gone'; let shown: Show = 'all', most = 30; const wide = new Set<string>();
export function rite(p: Page): Child {
  return p.live<RiteView>('/api/keeper/rite', (v) => {
    if (!v.on) return empty(tell(['This world does not have the giving.', 'В этом мире нет обряда.']));
    const fits = (b: BoonView, k: Show): boolean => (k === 'all' ? b.alive : k === 'price' ? b.alive && !!b.hides && !b.found.length && !/^It costs nothing/.test(b.hides) : k === 'due' ? b.due.length > 0 : k === 'great' ? b.tier === 3 : !b.alive || b.goneT !== undefined), rows = h('div', { class: 'rows' });
    const show = (): void => {
      const l = v.boons.filter((b) => fits(b, shown)); rows.replaceChildren(...l.slice(0, most).map((b) => { const full = wide.has(b.person.id); return h('div', { class: 'boon' }, spark(b), h('div', { class: 'grow' }, h('p', null, h('b', null, who(p, b.person)), h('small', { class: 'note' }, `, ${b.alive ? ageText(b.age) : tell(['dead', 'умер'])}`)), h('button', { class: 'link', type: 'button', 'aria-expanded': String(full), onclick: () => { if (full) wide.delete(b.person.id); else wide.add(b.person.id); show(); } }, capital(said(b.name, b.ru))), ' ', tag(tell(TIER[b.tier]!)), b.due.length > 0 && tag(tell(['price paid', 'расплата была']), 'wait'), full && told(p, b))); }));
      if (!l.length) rows.append(empty(tell(['Nobody.', 'Никого.']))); if (l.length > most) rows.append(btn(tell([`Show ${l.length - most} more`, `Показать ещё ${l.length - most}`]), () => { most += 60; show(); }));
    };
    show(); const count = (k: Show): number => v.boons.filter((b) => fits(b, k)).length;
    return [h('p', { class: 'note' }, tell(['On the evening somebody turns sixteen, the village gathers at its church and they receive an ability of their own. Grown people of before may step up too, and so may you: enter the world and stand at the altar when the last one has gone. Only you see here what it costs.', 'В вечер, когда кому-то исполняется шестнадцать, деревня собирается в своей церкви, и человек получает собственную способность. Взрослые, которые выросли раньше, тоже могут выйти. Вы тоже: войдите в мир и встаньте у алтаря, когда уйдёт последний. Цену видите здесь только вы.'])),
      v.places.map((x) => evening(p, x)),
      v.boons.length > 0 && block(tell(['What people can do', 'Кто что умеет']), chips<Show>(tell(['Which', 'Какие']), [['all', `${tell(['Living', 'Живые'])} ${count('all')}`], ['price', `${tell(['Unknown price', 'Цена неизвестна'])} ${count('price')}`], ['due', `${tell(['Price came due', 'Расплата пришла'])} ${count('due')}`], ['great', `${tell(['Great', 'Великие'])} ${count('great')}`], ['gone', `${tell(['Gone', 'Ушедшие'])} ${count('gone')}`]], shown, (k) => { shown = k; show(); }), rows)];
  }, 4000);
}
