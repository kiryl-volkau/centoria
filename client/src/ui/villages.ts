// Two villages side by side: how many live there, what they do, and how they are.
import type { CompareRow, CompareView } from '../../../shared/api.ts';
import { chips, empty } from './bits.ts';
import { fill, h, svg, type Child } from './dom.ts';
import { poleNames } from './inner.ts';
import type { Page } from './panel.ts';
import { yearNo } from './said.ts';
import { inRussian, serverText, tell, type Pair } from './words.ts';

const COLOURS = ['var(--one)', 'var(--two)', '#9d8bd0', '#7fa65a'];
const GROUPS: Record<CompareRow['group'], Pair> = { life: ['Lives', 'Жизнь'], quarrel: ['Quarrels', 'Ссоры'], kindness: ['Kindness', 'Добро друг другу'], work: ['Work', 'Труд'], mind: ['Words and thoughts', 'Слова и мысли'] };
const ROWS: Record<string, Pair> = {
  births: ['Births', 'Рождения'], deaths: ['Deaths', 'Смерти'], homes: ['Homes made', 'Новые дома'], parted: ['Households ended', 'Расставания'], hurt: ['Injuries', 'Раны и ушибы'], crossings: ['Journeys over the water', 'Поездки через воду'],
  killed: ['Killed by somebody', 'Убийства'], blows: ['Blows and shots', 'Удары и выстрелы'], missed: ['Blows turned aside or missed', 'Отбитые удары и промахи'], yielded: ['Gave in', 'Сдались'], sparred: ['Bouts for practice', 'Учебные бои'], duels: ['Duels by agreed rules', 'Поединки по правилам'], forms: ['Techniques and spoken words found', 'Придумано приёмов и заклинаний'], masters: ['Called a master', 'Признаны мастерами'], knights: ['Made a knight', 'Посвящены в рыцари'], called: ['Calls for a guard', 'Звали стражу'], wardens: ['Stopped by a guardian', 'Остановлены хранителем'], seized: ['Pushed or seized', 'Толкнули или схватили'], hunts: ['Hunting', 'Охота'], wrongs: ['Wrongs that were minded', 'Обиды'], words: ['Had words with somebody', 'Выясняли отношения'], brawls: ['Went for somebody', 'Бросились на другого'], rings: ['Settled in the ring', 'Решили в круге'], amends: ['Made good or asked for pardon', 'Загладили вину'], judged: ['Judgements', 'Суды'], feuds: ['Quarrels taken over from the dead', 'Унаследованные ссоры'],
  care: ['Embraces and care', 'Объятия и забота'], gifts: ['Gifts', 'Подарки'], offers: ['Offers made', 'Предложения'], agreed: ['Offers accepted', 'Согласились'], declined: ['Offers declined', 'Отказались'], taught: ['Lessons in a craft', 'Уроки ремесла'],
  made: ['Things made', 'Сделанные вещи'], raised: ['Buildings and hearths', 'Постройки и очаги'], repairs: ['Repairs', 'Починки'], food: ['Food gathered, caught, harvested', 'Добытая еда: сбор, рыба, урожай'],
  speech: ['Spoken sentences', 'Сказанные фразы'], songs: ['Songs', 'Песни'], reading: ['Texts read', 'Чтение'], writing: ['Texts written, changed or copied', 'Написано, изменено, переписано'], aims: ['Own resolutions', 'Свои решения'], groups: ['Groups founded', 'Новые общины'], desks: ['Sat down at a computer', 'Сели за компьютер'], posts: ['Posts', 'Записи на площади'], letters: ['Letters', 'Письма'], programs: ['Programs published', 'Готовые программы'], powers: ['Use of gifts', 'Применение даров'],
};
const round = (n: number): string => { const s = n >= 100 ? String(Math.round(n)) : n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1) : n > 0 ? n.toFixed(2) : '0'; return inRussian() ? s.replace('.', ',') : s; };
let measure: 'fair' | 'total' = 'fair', years: 'all' | '25' | '5' = 'all';

function curve(p: Page, v: CompareView): Child {
  const W = 334, H = 118, L = 26, T = 8, B = 18, top = Math.max(10, ...v.places.flatMap((x) => x.curve)), step = [5, 10, 20, 25, 50, 100, 200, 500].find((s) => top / s <= 4) ?? 1000, max = Math.ceil(top / step) * step, last = v.marks.length - 1;
  const x = (i: number): number => L + ((W - L - 4) * (v.marks[i]! - v.fromT)) / Math.max(1, v.toT - v.fromT), y = (n: number): number => H - B - ((H - B - T) * n) / max, text = (s: string, px: number, py: number, anchor = 'start'): SVGElement => { const e = svg('text', { x: px, y: py, 'text-anchor': anchor }); e.textContent = s; return e; };
  const levels = Array.from({ length: max / step + 1 }, (_, i) => i * step), cross = svg('line', { class: 'cross', y1: T, y2: H - B, x1: 0, x2: 0, visibility: 'hidden' }), keys = h('div', { class: 'keys', 'aria-live': 'polite' }), dots = v.places.map((_, k) => { const d = svg('circle', { r: 4, cx: x(last), cy: y(v.places[k]!.curve[last]!), stroke: '#101c1f', 'stroke-width': 2 }); d.style.fill = COLOURS[k]!; return d; });
  const show = (i: number): void => { fill(keys, h('span', null, tell([`Year ${yearNo(p, v.marks[i]!)}`, `Год ${yearNo(p, v.marks[i]!)}`])), v.places.map((q, k) => { const e = h('span', { class: 'key' }, `${serverText(q.label)} `, h('b', null, q.curve[i]!)); e.style.setProperty('--c', COLOURS[k]!); return e; })); v.places.forEach((q, k) => { dots[k]!.setAttribute('cx', String(x(i))); dots[k]!.setAttribute('cy', String(y(q.curve[i]!))); }); };
  const s = svg('svg', { class: 'curve', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': v.places.map((q) => `${serverText(q.label)}: ${q.curve[0]} – ${q.curve[last]}`).join(', ') },
    ...levels.flatMap((n) => [svg('path', { class: 'grid', d: `M${L} ${y(n)}H${W}` }), text(String(n), L - 6, y(n) + 4, 'end')]), ...v.places.map((q, k) => { const e = svg('path', { class: 'run', d: q.curve.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join('') }); e.style.stroke = COLOURS[k]!; return e; }), cross, ...dots,
    text(String(yearNo(p, v.fromT)), L, H - 3), text(String(yearNo(p, v.toT)), W - 2, H - 3, 'end'));
  s.addEventListener('pointermove', (e) => { const r = s.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; let near = 0; for (let i = 1; i <= last; i++) if (Math.abs(x(i) - px) < Math.abs(x(near) - px)) near = i; cross.setAttribute('x1', String(x(near))); cross.setAttribute('x2', String(x(near))); cross.setAttribute('visibility', 'visible'); show(near); });
  s.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); show(last); });
  show(last);
  return h('section', { class: 'block' }, h('h3', null, tell(['How many live there', 'Сколько людей живёт'])), s as unknown as Child, keys);
}
function drawn(p: Page, v: CompareView, again: () => void): Child {
  if (v.places.length < 2) return empty(tell(['There is only one village so far.', 'Пока есть только одно село.']));
  const two = v.places.slice(0, 2), per = (r: CompareRow, i: number): number => (measure === 'total' ? r.n[i]! : (100 * r.n[i]!) / Math.max(1, v.places[i]!.lived)), never = v.rows.filter((r) => !r.n[0] && !r.n[1]);
  const line = (r: CompareRow): Child => { const a = per(r, 0), b = per(r, 1), m = Math.max(a, b), wide = (n: number): HTMLElement => { const e = h('i'); e.style.width = `${(100 * n) / m}%`; return e; }; return h('div', { class: 'versus' }, h('span', null, tell(ROWS[r.key] ?? [r.key, r.key])), h('em', null, round(a)), h('div', { 'aria-hidden': 'true' }, wide(a), wide(b)), h('em', null, round(b))); };
  return [
    h('div', { class: 'sides' }, two.map((x, i) => { const e = h('div', { class: 'side' }, h('b', null, serverText(x.label)), h('strong', null, x.living), h('p', null, tell([`${x.under16} under 16, ${x.over60} over 60`, `${x.under16} младше 16, ${x.over60} старше 60`])), x.diedAt !== undefined && h('p', null, tell([`they die at ${Math.round(x.diedAt)} on average`, `умирают в среднем в ${Math.round(x.diedAt)}`]))); e.style.setProperty('--c', COLOURS[i]!); return e; })),
    curve(p, v),
    chips(tell(['Period', 'Срок']), [['all', tell(['All years', 'Все годы'])], ['25', tell(['Last 25 years', '25 лет'])], ['5', tell(['Last 5 years', '5 лет'])]] as const, years, (k) => { years = k; again(); }),
    chips(tell(['Measure', 'Мера']), [['fair', tell(['Per 100 years lived', 'На 100 прожитых лет'])], ['total', tell(['Total', 'Всего'])]] as const, measure, (k) => { measure = k; again(); }),
    h('p', { class: 'note' }, tell(['Everybody counts where they live, not where they happen to be. Small doings of long ago are counted by whole years.', 'Каждый считается там, где живёт, а не там, где сейчас находится. Мелкие дела давних лет считаются целыми годами.'])),
    (Object.keys(GROUPS) as CompareRow['group'][]).map((g) => { const l = v.rows.filter((r) => r.group === g && (r.n[0] || r.n[1])); return l.length > 0 && h('section', { class: 'block' }, h('h3', null, tell(GROUPS[g])), l.map(line)); }),
    never.length > 0 && h('p', { class: 'note' }, tell(['Not once in this time: ', 'Ни разу за это время: ']), never.map((r) => tell(ROWS[r.key] ?? [r.key, r.key]).toLowerCase()).join(', '), '.'),
    v.temper.length > 0 && h('section', { class: 'block' }, h('h3', null, tell(['Temper of the living', 'Нрав живущих'])), h('p', { class: 'note' }, tell(['The mean of everybody there. The middle is the middle of all people.', 'Среднее по всем жителям. Середина шкалы: ни туда, ни сюда.'])), v.temper.map((x) => { const [low, high] = poleNames(x.axis), spot = (n: number, cls: string): HTMLElement => { const u = h('u', { class: cls }); u.style.left = `${50 + n * 50}%`; return u; }; return h('div', { class: 'pole' }, h('span', null, low), h('i', { role: 'img', 'aria-label': `${low}, ${high}: ${two.map((q, i) => `${serverText(q.label)} ${Math.round(x.mean[i]! * 100)}`).join(', ')}` }, spot(x.mean[0]!, 'one'), spot(x.mean[1]!, 'two')), h('span', null, high)); })),
    h('section', { class: 'block' }, h('h3', null, tell(['Trades', 'Чем занимаются'])), h('div', { class: 'sides' }, two.map((x, i) => { const e = h('div', { class: 'side' }, h('b', null, serverText(x.label)), x.trades.slice(0, 9).map((q) => h('p', null, `${serverText(q.trade)} ${q.n}`))); e.style.setProperty('--c', COLOURS[i]!); return e; }))),
  ];
}
export function villages(p: Page): Child {
  const root = h('div'), load = (): void => fill(root, p.live<CompareView>(`/api/keeper/compare${years === 'all' ? '' : `?years=${years}`}`, (v) => { const box = h('div'), again = (): void => { if (years === asked) fill(box, drawn(p, v, again)); else load(); }, asked = years; fill(box, drawn(p, v, again)); return box; }, 60_000));
  load(); return root;
}
