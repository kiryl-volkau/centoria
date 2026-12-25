// The minds people are born with: how many of each there are, what they cost, who has to do with less just now, and how they are shared out.
import type { PersonDetail } from '../../../shared/api.ts';
import type { MindProfile } from '../../../shared/mind.ts';
import { CARE_SHARES, CARES, KINDS, SHARES, type Lesser, type WitsView, type WitView } from '../../../shared/wits.ts';
import { messageOf, post } from '../net/api.ts';
import { block, btn, facts, link, listed } from './bits.ts';
import { fill, h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { count, t, tell, wallText, type Pair } from './words.ts';

const KIND: readonly Pair[] = [['the common head', 'обычная голова'], ['a good head', 'хорошая голова'], ['a keen head', 'сильный ум'], ['a rare genius', 'редкий гений']];
const CARE: readonly Pair[] = [['hasty, acts before thinking it through', 'торопится, сначала делает, потом думает'], ['considered', 'думает в меру'], ['thorough, thinks long before acting', 'думает долго и основательно']];
const SHORT: readonly Pair[] = [['low', 'low, наспех'], ['medium', 'medium, в меру'], ['high', 'high, основательно']];
const WHY: Record<Lesser, Pair> = {
  missing: ['no model is approved for it', 'для этого ума не одобрена ни одна модель'], refused: ['the account does not take this model now', 'аккаунт сейчас не даёт эту модель'],
  limit: ['the limit of this model is used up', 'лимит этой модели исчерпан'], allowance: ['the allowance for five hours is too small for it now', 'на неё сейчас не хватает лимита на пять часов'],
};
const num = (n: number): string => (n >= 10 ? count(Math.round(n)) : n.toFixed(1).replace('.', tell(['.', ','])));
const percentOf = (n: number, all: number): string => (all ? num((100 * n) / all).replace(/[.,]0$/, '') + '%' : '0%');
const half = (x: number, l: readonly [Pair, Pair]): Child => (x > 0.75 ? tell(l[0]) : x < 0.25 ? tell(l[1]) : null);

/** On the page of one person, for the Keeper alone. */
export function witBlock(p: Page, v: PersonDetail, drawn: (v: PersonDetail) => void): Child {
  const x: WitView | undefined = v.wit; if (!x) return null; const kind = h('select', { 'aria-label': tell(['Kind of mind', 'Вид ума']) }, KINDS.map((k, i) => h('option', { value: i }, k))), care = h('select', { 'aria-label': tell(['How thoroughly', 'Насколько основательно']) }, SHORT.map((k, i) => h('option', { value: i }, tell(k)))); kind.value = String(x.kind); care.value = String(x.care);
  const sides = [half(x.hand, [['deft hands', 'ловкие руки'], ['clumsy hands', 'неловкие руки']]), half(x.heart, [['others warm to them easily', 'к себе располагает легко'], ['others warm to them slowly', 'к себе располагает с трудом']]), half(x.sense, [['sound sense, people listen', 'житейская мудрость, к словам прислушиваются'], ['little sense for people and things', 'житейской мудрости мало']])].filter(Boolean), n = x.now;
  return h('div', { class: 'gap' }, h('p', null, h('b', null, `${KINDS[x.kind]}, ${tell(SHORT[x.care]!)}`), `. ${x.born ? tell(['Now', 'Теперь']) : tell(['Born with it', 'Дано от рождения'])}: ${tell(KIND[x.kind]!)}, ${tell(CARE[x.care]!)}.`, sides.length > 0 && [' ', tell(['Besides', 'Кроме того']), ': ', listed(sides), '.']),
    x.born && h('p', { class: 'note' }, tell(['You changed it. At birth it was', 'Вы это изменили. От рождения было']), ` ${KINDS[x.born.kind]}, ${tell(SHORT[x.born.care]!)}.`),
    n && (n.lesser ? h('p', { class: 'note' }, tell([`Thinks with ${n.model} for now, because ${tell(WHY[n.lesser])}. ${n.lesser === 'missing' ? 'Their own mind comes back once you approve one' : 'Their own mind comes back by itself'}`, `Сейчас думает с ${n.model}: ${tell(WHY[n.lesser])}. ${n.lesser === 'missing' ? 'Свой ум вернётся, когда вы её одобрите' : 'Свой ум вернётся сам'}`]), n.untilWall ? `, ${tell(['probably', 'ориентировочно'])} ${wallText(n.untilWall)}` : '', '.') : h('p', { class: 'note' }, tell([`Thinks with ${n.model}`, `Думает с ${n.model}`]), n.local ? tell([' on this computer.', ' на этом компьютере.']) : `, ${n.effort}.`)),
    v.alive && h('details', { class: 'note' }, h('summary', null, tell(['Change this mind', 'Изменить этот ум'])), h('div', { class: 'inline' }, h('label', { class: 'field' }, h('span', null, tell(['Kind', 'Вид'])), kind), h('label', { class: 'field' }, h('span', null, tell(['Thinks', 'Думает'])), care)),
      h('p', null, tell(['Nobody in the world learns of it. Children still take after what was given at birth.', 'В мире об этом никто не узнает. Дети по-прежнему похожи на то, что было дано от рождения.'])),
      h('div', { class: 'acts' }, btn(t('save'), () => { post<PersonDetail>('/api/keeper/wit', { person: v.id, kind: Number(kind.value), care: Number(care.value) }).then((r) => { drawn(r); p.toast(t('saved')); }, (e: unknown) => p.toast(messageOf(e))); }))));
}

/** On the page of the system. Empty in worlds whose people have no minds of their own. */
export function mindsBlock(p: Page): Child {
  const root = h('div', { oninput: () => root.setAttribute('data-edited', '') }), draw = (v: WitsView): void => { root.removeAttribute('data-edited'); fill(root, view(p, v, draw)); };
  return p.live<WitsView>('/api/keeper/wits', (v) => { if (!root.hasAttribute('data-edited')) draw(v); return root; }, 6000);
}
function view(p: Page, v: WitsView, drawn: (v: WitsView) => void): Child {
  if (!v.on) return null; const all = v.people.flat().reduce((a, b) => a + b, 0), cells = (l: Child[], head = false): Child => l.map((c) => h(head ? 'th' : 'td', null, c));
  const field = (label: string, n: number): { el: HTMLElement; read(): number } => { const i = h('input', { type: 'number', min: 0, max: 100, step: 'any', inputmode: 'decimal', value: n }); return { el: h('label', { class: 'field' }, h('span', null, label), i), read: () => Math.min(100, Math.max(0, Number(i.value) || 0)) }; };
  const shares = KINDS.map((k, i) => field(k, v.shares[i] ?? SHARES[i]!)), care = SHORT.map((k, i) => field(tell(k), v.care[i] ?? CARE_SHARES[i]!));
  const costly = v.kinds.filter((k) => k.models.length || !v.kinds.some((x) => x.models.length));
  return block(tell(['Minds from birth', 'Ум от рождения']),
    h('p', { class: 'note' }, tell(['Everybody is born with a kind of mind and a way of using it, and keeps both for life. People only notice that somebody is quick or slow. Low acts hastily, medium thinks things over, high thinks long.', 'Каждый рождается со своим видом ума и своей манерой думать, и то и другое на всю жизнь. Люди замечают только, что кто-то сообразителен, а кто-то нет. Low делает наспех, medium думает в меру, high думает долго.'])),
    h('table', { class: 'minds' }, h('thead', null, h('tr', null, cells(['', ...CARES, tell(['together', 'всего'])], true))), h('tbody', null, KINDS.map((k, i) => { const l = v.people[i] ?? [], n = l.reduce((a, b) => a + b, 0); return h('tr', null, h('th', null, k), cells([...l.map((x) => x || '–'), `${n}, ${percentOf(n, all)}`])); }))),
    v.rare.length > 0 && h('p', { class: 'gap' }, tell(['The rarest', 'Самые редкие']), ': ', listed(v.rare.slice(0, 10).map((x) => [link(x.name, () => p.go('person', x.id)), ` (${KINDS[x.kind]}, ${CARES[x.care]})`])), '.'),
    v.lesser.length > 0 && h('p', { class: 'gap' }, h('b', null, tell([`${v.lesser.length} people think with a smaller mind for now`, `Сейчас думают умом поменьше: ${v.lesser.length}`])), ' (', tell(WHY[v.lesser[0]!.why]), '): ', listed(v.lesser.slice(0, 8).map((x) => link(x.name, () => p.go('person', x.id)))), v.lesser.length > 8 ? '…' : '.'),
    h('h4', null, tell(['What a thought costs', 'Сколько стоит одна мысль'])),
    h('p', { class: 'note' }, tell(['Counted in plain thoughts: one of the common kind, thought hastily. The numbers come from the public price table and are put right by what is really used.', 'Счёт идёт в простых мыслях: одна мысль Luna наспех. Числа взяты из открытой таблицы цен и поправляются по настоящему расходу.'])),
    h('table', { class: 'minds' }, h('thead', null, h('tr', null, cells(['', ...CARES, tell(['used so far', 'истрачено'])], true))), h('tbody', null, costly.map((k) => h('tr', null, h('th', null, KINDS[k.kind]), cells([...k.cost.map((c, i) => [num(c), !k.measured[i] && h('small', null, ' ≈')]), k.thoughts ? tell([`${num(k.units)} for ${count(k.thoughts)}`, `${num(k.units)} за ${count(k.thoughts)}`]) : '–']))))),
    facts([[tell(['In the last five hours', 'За последние пять часов']), tell([`${count(v.used)} of ${count(v.allowed)} plain thoughts`, `${count(v.used)} из ${count(v.allowed)} простых мыслей`])], ...v.kinds.filter((k) => k.models.length).map((k) => [KINDS[k.kind], listed(k.models.map((m, i) => [m.model, m.closed ? ` (${tell(WHY[m.closed])}${m.untilWall ? `, ${wallText(m.untilWall)}` : ''})` : i ? tell([' in reserve', ' в запасе']) : '']))] as const)]),
    h('details', { class: 'gap' }, h('summary', null, h('h4', null, tell(['How many are born with what', 'Кого сколько рождается']))), h('p', { class: 'note' }, tell(['In a hundred births.', 'На сто рождений.']), ' ', v.fresh ? tell(['This world has not begun, so a change draws everybody anew.', 'Мир ещё не начался, поэтому после изменения ум заново получат все.']) : tell(['A change counts for whoever is born from now on.', 'Изменение касается только тех, кто родится потом.'])),
      h('form', { onsubmit: (e: Event) => { e.preventDefault(); post<WitsView>('/api/keeper/wits', { shares: shares.map((x) => x.read()), care: care.map((x) => x.read()) }).then((r) => { drawn(r); p.toast(t('saved')); }, (x: unknown) => p.toast(messageOf(x))); } }, h('div', { class: 'four' }, shares.map((x) => x.el)), h('div', { class: 'four' }, care.map((x) => x.el)), h('div', { class: 'acts' }, h('button', { class: 'btn small', type: 'submit' }, t('save'))))));
}
/** What the set-up of the cloud in one step approves in such a world. */
export const allMinds = (catalog: readonly { model: string; efforts: MindProfile['effort'][] }[], chosen: ReadonlySet<string>): MindProfile[] => catalog.filter((m) => chosen.has(m.model)).flatMap((m) => (['low', 'medium', 'high'] as const).filter((e) => m.efforts.includes(e)).map((effort) => ({ model: m.model, effort })));
