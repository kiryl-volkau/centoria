// Who is where after death, and what in the record of their life put them there.
import type { BeyondRow, BeyondView } from '../../../shared/api.ts';
import type { Realm } from '../../../shared/beyond.ts';
import type { Vec3 } from '../../../shared/units.ts';
import { block, btn, chips, empty, facts, link, names } from './bits.ts';
import { h, icon, portrait, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { inYear, nm } from './said.ts';
import { ageText, serverText, tell, type Pair } from './words.ts';

export const REALM: Record<Realm, Pair> = { high: ['The bright country', 'Светлая страна'], shore: ['The grey shore', 'Серый берег'], low: ['The sunken country', 'Низкая страна'] };
const NOTE: Record<Realm, Pair> = {
  high: ['For those whose life did more good than harm.', 'Для тех, кто за жизнь сделал больше добра, чем зла.'],
  shore: ['For those of whom little speaks either way, and for harm that was mended. From here people go on.', 'Для тех, о ком мало что говорит в ту или другую сторону, и для искупленного зла. Отсюда уходят дальше.'],
  low: ['For grave harm that nobody forgave and nothing made good. Nobody under thirteen comes here, and nobody has to stay for ever.', 'Для тяжкого зла, которое никто не простил и ничто не загладило. Никто младше тринадцати сюда не попадает, и никто не обязан оставаться навсегда.'],
};
const WHY: Record<BeyondRow['way'][number]['why'], Pair> = { came: ['came here', 'попадает сюда'], years: ['the years passed', 'прошли годы'], forgiven: ['was forgiven', 'получает прощение'], record: ['the record says more now', 'запись дополнилась'], decreed: ['a voice decided it', 'так решил голос'] };
type R = BeyondRow['reasons'][number];
const n = (r: R): string => (r.n ?? 1) > 1 ? ` (${r.n})` : '';
const SAID: Record<R['kind'], Pair> = {
  killed: ['Killed somebody', 'Убийство'], struck: ['Struck somebody', 'Удары по людям'], shot: ['Hurt somebody from afar', 'Ранения издали'], took: ['Took what belonged to others', 'Брал чужое'], slighted: ['Insulted others', 'Оскорбления'], denied: ['Refused what was due', 'Отказ в должном'], broke: ['Broke a promise', 'Нарушенные обещания'], pressed: ['Forced others', 'Принуждение'], threatened: ['Threatened others', 'Угрозы'], resented: ['Somebody still bears a grudge', 'Кто-то до сих пор держит обиду'],
  cared: ['Cared for others', 'Забота о других'], fed: ['Gave food', 'Делился едой'], buried: ['Buried the dead', 'Хоронил умерших'], taught: ['Taught others', 'Учил других'], gave: ['Gave things away', 'Дарил вещи'], kept: ['Kept a promise', 'Сдержанные обещания'], forgave: ['Forgave', 'Прощал обиды'], spared: ['Spared an enemy', 'Пощадил противника'], built: ['Built', 'Строил'], wrote: ['Wrote', 'Писал'], served: ['Served a community', 'Служил общине'], guarded: ['Stood up for others', 'Защищал других'], worked: ['Worked', 'Трудился'], raised: ['Raised children', 'Растил детей'], loved: ['Was dear to others', 'Был дорог другим'],
  child: ['Died a child', 'Умер ребёнком'], forgiven: ['Was forgiven', 'Прощение'], years: ['Years here', 'Годы здесь'],
};
const BAD = new Set<R['kind']>(['killed', 'struck', 'shot', 'took', 'slighted', 'denied', 'broke', 'pressed', 'threatened', 'resented']);
const why = (p: Page, r: R): Child => h('li', { class: BAD.has(r.kind) ? 'fault' : '' }, tell(SAID[r.kind]), n(r), r.who && [': ', link(nm(r.who.name), () => p.go('person', r.who!.id))], r.t !== undefined && h('small', null, `, ${inYear(p, r.t)}`));

/** Where somebody dead is now, for the page about them. */
export function afterBlock(p: Page, v: BeyondRow | undefined): Child {
  if (!v) return null;
  return block(tell(['After death', 'После смерти']), h('p', null, tell(REALM[v.realm])), h('p', { class: 'note' }, tell(NOTE[v.realm])),
    h('div', { class: 'acts' }, btn([icon('eye'), tell(['Look in', 'Заглянуть'])], () => { p.travel(v.pos, 9); })),
    v.reasons.length > 0 && h('ul', { class: 'why' }, v.reasons.slice(0, 9).map((r) => why(p, r))),
    facts([v.way.length > 1 && [tell(['The way', 'Путь']), v.way.map((x) => `${tell(REALM[x.realm])}: ${tell(WHY[x.why])}, ${inYear(p, x.t)}`).join('; ')], v.with.length > 0 && [tell(['Beside them now', 'Сейчас рядом']), names(p, v.with)], v.forgiven.length > 0 && [tell(['Forgiven by', 'Прощение от']), names(p, v.forgiven)]]));
}

let shown: Realm | 'all' = 'all';
export function beyond(p: Page): Child {
  return p.live<BeyondView>('/api/keeper/beyond', (v) => {
    if (!v.on) return empty(tell(['This world has no such place.', 'В этом мире такого места нет.']));
    const many = (r: Realm): number => v.rows.filter((x) => x.realm === r).length, go = (at: Vec3) => () => p.travel(at, 34), rows = h('div', { class: 'rows' });
    const show = (): void => { rows.replaceChildren(...v.rows.filter((x) => shown === 'all' || x.realm === shown).map((x) => h('div', { class: 'row pair' },
      h('button', { class: 'row', type: 'button', onclick: () => p.go('person', x.of) }, portrait(x.look, x.age, 40, true), h('span', { class: 'grow' }, h('b', null, nm(x.name)), h('small', null, [ageText(x.age), shown === 'all' && tell(REALM[x.realm]), x.reasons[0] && tell(SAID[x.reasons.find((r) => (x.realm === 'low') === BAD.has(r.kind))?.kind ?? x.reasons[0].kind]).toLowerCase()].filter(Boolean).join(', ')))),
      h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': tell(['Look in', 'Заглянуть']), title: tell(['Look in', 'Заглянуть']), onclick: () => p.travel(x.pos, 9) }, icon('eye'))))); if (!rows.childNodes.length) rows.append(empty(tell(['Nobody is here.', 'Здесь никого нет.']))); };
    show();
    return [h('p', { class: 'note' }, tell(['The living do not know this. They only believe, and may believe wrongly.', 'Живые этого не знают. Они только верят и могут ошибаться.'])),
      h('div', { class: 'acts' }, btn([icon('pin'), tell(REALM.high)], go(v.crown)), btn([icon('pin'), tell(REALM.shore)], go(v.shore)), btn([icon('pin'), tell(REALM.low)], go(v.pit))),
      v.thin.length > 0 && block(tell(['Where the border is thin', 'Где граница тонка']), h('p', { class: 'note' }, tell(['Beside the oldest grave of each land. Whoever visits can cross here.', 'У старейшей могилы каждой земли. Гость может здесь перейти.'])), h('div', { class: 'acts' }, v.thin.map((q) => btn([icon('pin'), serverText(q.label)], () => p.travel(q.pos, 12))))),
      chips<Realm | 'all'>(tell(['Where', 'Где']), [['all', `${tell(['All', 'Все'])} ${v.rows.length}`], ...(['high', 'shore', 'low'] as const).map((r) => [r, `${tell(REALM[r])} ${many(r)}`] as const)], shown, (k) => { shown = k; show(); }), rows];
  }, 6000);
}
