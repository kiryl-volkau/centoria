// Masters and their pupils, techniques and spoken words, orders of knights, and things with a maker, a name and a history.
import type { ArtDepth, ArtsBlade, ArtsForm, ArtsMaster, ArtsOrder, ArtsView, PersonDetail, PersonRef, Renown } from '../../../shared/api.ts';
import type { Crest } from '../../../shared/scene.ts';
import { SIGNS } from '../gfx/crest.ts';
import { block, chips, empty, entryOf, facts, link, listed } from './bits.ts';
import { h, svg, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { inRussian } from './ru/hands.ts';
import { who, yearNo } from './said.ts';
import { percent, serverText, tell, type Pair } from './words.ts';

const own = (en: string): string => tell([en, inRussian(en)]);
const MOVES: Record<string, Pair> = { cut_high: ['cut from above', 'удар сверху'], cut_low: ['low cut', 'удар понизу'], cut_side: ['cut from the side', 'удар сбоку'], cut_rise: ['rising cut', 'удар снизу вверх'], turn_cut: ['cut out of a full turn', 'удар с разворота'], lunge: ['long thrust', 'выпад'], parry: ['parry', 'парирование'], shield_push: ['push with the shield', 'толчок щитом'], step_back: ['step back', 'отскок'], feint: ['feint', 'обманное движение'], high_guard: ['high guard', 'верхняя стойка'], low_guard: ['low guard', 'нижняя стойка'], swing: ['swing', 'удар'], thrust: ['thrust', 'укол'], guard: ['guard', 'защита'] };
const ARM: Record<string, Pair> = { blade: ['with a blade', 'с мечом'], shaft: ['with a spear', 'с копьём'], staff: ['with a staff', 'с палкой'], shield: ['with a shield', 'со щитом'], hands: ['with bare hands', 'голыми руками'] };
const SHAPE: Record<string, Pair> = { thread: ['a thread', 'нить'], wall: ['a wall', 'стена'], ring: ['a ring', 'кольцо'], point: ['one point', 'одна точка'], veil: ['a veil', 'покров'] };
const HOW: Record<string, Pair> = { made: ['found it', 'придумано'], taught: ['was taught', 'научили'], watched: ['picked it up by watching', 'подсмотрено'] };
/** How far somebody has come, in words. */
const far = (v: number): string => tell(v >= 0.85 ? ['one of the greatest', 'из величайших'] : v >= 0.68 ? ['fully grown in it', 'полная зрелость'] : v >= 0.5 ? ['far along', 'далеко зашло'] : v >= 0.3 ? ['able', 'умело'] : ['still learning', 'ещё учится']);

/** A small painted shield. */
export function shield(c: Crest, size = 34): Child {
  const e = svg('svg', { viewBox: '-1.3 -1.35 2.6 2.9', width: size, height: size * 1.1, 'aria-hidden': 'true', style: 'flex:none;overflow:visible' }), field = svg('path', { d: 'M-1.2 -1.2H1.2V0.1C1.2 0.9 0.5 1.25 0 1.45C-0.5 1.25 -1.2 0.9 -1.2 0.1Z' });
  field.style.fill = c.field; field.style.stroke = c.charge; field.style.strokeWidth = '0.08'; e.append(field);
  for (const p of SIGNS[c.sign % 8]!) { const q = svg('path', { d: p.map(([u, v], i) => (i ? 'L' : 'M') + (u * 0.8).toFixed(2) + ' ' + (-v * 0.8).toFixed(2)).join('') + 'Z' }); q.style.fill = c.charge; q.style.stroke = c.charge; q.style.strokeWidth = '0.02'; e.append(q); }
  return e as unknown as Child;
}
const one = (p: Page, x: PersonRef | undefined): Child => x && who(p, x), names = (p: Page, l: PersonRef[]): Child[] => listed(l.map((x) => who(p, x)));
const CRAFT: Record<string, Pair> = { fighting: ['Fighting', 'Бой'], archery: ['Archery', 'Стрельба из лука'], smithing: ['Smithing', 'Кузнечное дело'], joining: ['Joinery', 'Столярное дело'], weaving: ['Weaving', 'Ткачество'], shaping: ['Pottery', 'Гончарное дело'], writing: ['Writing', 'Письмо'], music: ['Music', 'Музыка'], dancing: ['Dancing', 'Танцы'], cooking: ['Cooking', 'Готовка'], care: ['Healing', 'Лечение'], growing: ['Gardening', 'Работа на грядках'], herding: ['Herding', 'Уход за животными'], fishing: ['Fishing', 'Рыбалка'], timber: ['Woodcutting', 'Рубка леса'], masonry: ['Building in stone', 'Каменное дело'], paddling: ['Paddling', 'Гребля'], 'moving the air': ['Moving the air', 'Дар воздуха'], 'moving warmth': ['Moving warmth', 'Дар тепла'], 'drawing things together': ['Drawing things together', 'Дар связи'], 'giving back sounds': ['Giving back sounds', 'Дар отзвука'] };
const craft = (k: string): string => { const s = CRAFT[k] ? tell(CRAFT[k]) : serverText(k); return s.charAt(0).toUpperCase() + s.slice(1); };
const year = (p: Page, t: number): string => tell([`year ${yearNo(p, t)}`, `год ${yearNo(p, t)}`]);
const bar = (v: number): HTMLElement => { const u = h('u'); u.style.width = `${Math.round(v * 100)}%`; return h('div', { class: 'meter' }, h('span', null, far(v)), h('i', { role: 'img', 'aria-label': percent(v) }, u), h('span', null, Math.round(v * 100))); };

const depth = (p: Page, d: ArtDepth, whose?: PersonRef, pupils: PersonRef[] = []): Child => h('div', { class: 'item' },
  h('p', null, whose ? h('b', null, one(p, whose)) : h('b', null, craft(d.skill)), d.master && [', ', tell(['called a master in ', 'мастер, ']), year(p, d.master.t), d.master.by.length > 0 && [tell([' by ', ', признали: ']), names(p, d.master.by)], d.master.piece && [tell([' for ', ', за вещь: ']), link(serverText(d.master.piece.what), () => p.go('thing', d.master!.piece!.id))]]),
  bar(d.depth), d.style && h('p', { class: 'note' }, tell(['Own manner: ', 'Своя манера: ']), own(d.style), d.of && [tell([', after ', ', от учителя: ']), one(p, d.of)]), d.stuck && h('p', { class: 'note' }, tell([`No further for ${d.stuck} days.`, `Без продвижения дней: ${d.stuck}.`])), pupils.length > 0 && h('p', { class: 'note' }, tell(['Pupils: ', 'Ученики: ']), names(p, pupils)));

/** So many names are read. The rest is a number. */
const MOST = 8;
const form = (p: Page, f: ArtsForm): Child => h('div', { class: 'item' },
  h('p', null, h('b', null, own(f.name)), ', ', f.kind === 'blow' ? tell(ARM[f.arm ?? 'blade'] ?? ARM.blade!) : [serverText(f.family ?? ''), tell([' in the shape of ', ', форма: ']), tell(SHAPE[f.shape ?? 'point']!)], f.secret && [', ', tell(['kept secret', 'в тайне'])]),
  f.moves && h('p', { class: 'note' }, f.moves.map((m) => tell(MOVES[m] ?? [m, m])).join(' → ')), f.words && h('p', { class: 'note' }, tell(['Spoken: ', 'Слова: ']), '«', own(f.words), '»'),
  h('p', { class: 'note' }, tell(['Found by ', 'Кто придумал: ']), one(p, f.by), ', ', year(p, f.t), '. ', f.lostT !== undefined ? tell([`Lost since year ${yearNo(p, f.lostT)}.`, `Утрачено в году ${yearNo(p, f.lostT)}.`]) : [tell(['Known to: ', 'Владеют: ']), listed(f.holders.slice(0, MOST).map((x) => [who(p, x), x.how !== 'made' && f.holders.length <= MOST && ` (${tell(HOW[x.how]!)})`])), f.holders.length > MOST && tell([` and ${f.holders.length - MOST} more`, ` и ещё ${f.holders.length - MOST}`])]));

const order = (p: Page, o: ArtsOrder): Child => h('section', { class: 'block' }, h('div', { class: 'row head' }, shield(o.crest, 44), h('div', { class: 'grow' }, h('b', null, own(o.name)), h('small', null, tell(['Vow: ', 'Обет: ']), own(o.vow)))),
  h('p', { class: 'note' }, tell(['Founded by ', 'Кто основал: ']), one(p, o.founder), ', ', year(p, o.foundedT), '.', o.dead > 0 && tell([` ${o.dead} of its knights are dead.`, ` Рыцарей умерло: ${o.dead}.`])),
  o.knights.length ? o.knights.map((k) => h('p', null, one(p, k.person), ' ', h('small', { class: 'note' }, tell([`Since year ${yearNo(p, k.t)}`, `С года ${yearNo(p, k.t)}`]), k.by && [tell([', accolade from ', ', посвящение от: ']), one(p, k.by)], k.serves ? [tell([', serves ', ', служит: ']), one(p, k.serves)] : null))) : h('p', { class: 'note' }, tell(['No knight of it is alive.', 'Живых рыцарей не осталось.'])),
  o.squires.length > 0 && h('p', null, tell(['Squires: ', 'Оруженосцы: ']), listed(o.squires.map((s) => [names(p, [s.person]), s.under && [tell([' with ', ' при: ']), one(p, s.under)]]))),
  o.fallen.map((x) => h('p', { class: 'note' }, tell(['Struck from the roll: ', 'Исключение: ']), one(p, x.person), ', ', year(p, x.t), ': ', serverText(x.why))));

/** Duels are counted by whoever won them. Everything else is told one by one. */
const deeds = (p: Page, r: Renown): Child => [(r.won ?? []).map((x) => { const a = yearNo(p, x.fromT), b = yearNo(p, x.toT), when = a === b ? `${a}` : `${a}–${b}`; return h('p', { class: 'note' }, tell([`Duels won: ${x.n}, year ${when}, `, `Побед в поединках: ${x.n}, год ${when}, `]), who(p, x.who)); }), r.deeds.map((d) => h('p', { class: 'note' }, year(p, d.t), ': ', one(p, d.who), ', ', serverText(d.text)))];
const blade = (p: Page, b: ArtsBlade): Child => h('div', { class: 'item' }, h('p', null, link(b.name ? own(b.name) : serverText(b.what), () => p.go('thing', b.id))), h('p', { class: 'note' }, b.maker && [tell(['Made by ', 'Чья работа: ']), one(p, b.maker), ', ', year(p, b.t), '. '], b.holder && [tell(['Now with ', 'Сейчас у: ']), one(p, b.holder), '.']), deeds(p, b));

/** For the page of one thing. */
export const renownBlock = (p: Page, r: Renown | undefined): Child => r && block(tell(['Maker and history', 'Мастер и история']), facts([!!r.name && [tell(['Name', 'Имя']), [own(r.name), r.namedBy && [tell([', given by ', ', дано: ']), one(p, r.namedBy)]]], !!r.maker && [tell(['Made by', 'Чья работа']), [one(p, r.maker), ', ', year(p, r.t)]], [tell(['Workmanship', 'Качество работы']), percent(r.quality)], !!r.mark && [tell(['Known by', 'Приметы']), own(r.mark)], r.hands.length > 0 && [tell(['In the hands of', 'Через чьи руки']), names(p, r.hands)]]), deeds(p, r));
/** For the page of one person. */
export function artsBlock(p: Page, v: PersonDetail): Child {
  const a = v.arts; if (!a) return null; const o = a.order;
  return [
    o && block(tell(o.fallen ? ['Struck from an order', 'Исключение из ордена'] : o.rank === 'knight' ? ['Knight', 'Рыцарство'] : ['Squire', 'Служба оруженосцем']), h('div', { class: 'row head' }, shield(o.crest), h('div', { class: 'grow' }, h('b', null, own(o.name)), h('small', null, own(o.vow)))), h('p', { class: 'note' }, tell([`Since year ${yearNo(p, o.t)}`, `С года ${yearNo(p, o.t)}`]), o.by && [tell([', accolade from ', ', посвящение от: ']), one(p, o.by)], o.under && o.rank === 'squire' && [tell([', under ', ', при рыцаре: ']), one(p, o.under)], o.rank === 'knight' && !o.fallen && (o.serves ? [tell([', serves ', ', служит: ']), one(p, o.serves)] : tell([', serves nobody', ', никому не служит'])), o.fallen && [', ', year(p, o.fallen.t), ': ', serverText(o.fallen.why)], '.')),
    (a.depths.length > 0 || a.learner || a.pupils.length > 0) && block(tell(['Mastery', 'Мастерство']), a.learner && h('p', null, tell(['Learns ', 'Учёба: ']), craft(a.learner.skill), tell([' from ', ', учит: ']), one(p, a.learner.of), '.'), a.pupils.length > 0 && h('p', null, tell(['Teaches ', 'Ученики: ']), names(p, a.pupils), '.'), a.depths.slice(0, 8).map((d) => depth(p, d))),
    (a.forms.length > 0 || a.duels) && block(tell(['Techniques and spoken words', 'Приёмы и заклинания']), a.duels && h('p', { class: 'note' }, tell([`Duels won ${a.duels.won}, lost ${a.duels.lost}.`, `Поединки: побед ${a.duels.won}, поражений ${a.duels.lost}.`])), a.forms.map((f) => form(p, f))),
  ];
}

type Tab = 'masters' | 'forms' | 'orders' | 'blades' | 'duels';
let at: Tab = 'masters', kind: 'blow' | 'gift' | 'lost' = 'blow';
function drawn(p: Page, v: ArtsView, again: () => void): Child {
  if (at === 'orders') return v.orders.length ? v.orders.map((o) => order(p, o)) : empty(tell(['Nobody has founded an order yet.', 'Орденов пока никто не основал.']));
  if (at === 'blades') return v.blades.length ? v.blades.map((b) => blade(p, b)) : empty(tell(['No thing has made a name for itself yet.', 'Вещей с именем и историей пока нет.']));
  if (at === 'duels') return v.duels.length ? v.duels.map((i) => entryOf(p, i)) : empty(tell(['No duel has been fought yet.', 'Поединков пока не было.']));
  if (at === 'forms') { const l = v.forms.filter((f) => (kind === 'lost' ? f.lostT !== undefined : f.lostT === undefined && f.kind === kind)); return [chips(tell(['Which', 'Какие']), [['blow', tell(['Of arms', 'Боевые'])], ['gift', tell(['Spoken with gifts', 'Слова для дара'])], ['lost', tell(['Lost', 'Утраченные'])]] as const, kind, (k) => { kind = k; again(); }), l.length ? l.slice(0, 80).map((f) => form(p, f)) : empty(tell(['None.', 'Таких нет.']))]; }
  if (!v.masters.length) return empty(tell(['Nobody is called a master yet.', 'Мастером пока никого не признали.']));
  const by = new Map<string, ArtsMaster[]>(); for (const m of v.masters) by.set(m.skill, [...(by.get(m.skill) ?? []), m]);
  return [h('p', { class: 'note' }, tell([`${v.masters.length} masters, ${v.pupils} pupils`, `Мастеров: ${v.masters.length}, учеников: ${v.pupils}`])), [...by].map(([k, l]) => h('section', { class: 'block' }, h('h3', null, craft(k)), l.map((m) => depth(p, m, m.person, m.pupils))))];
}
/** Beside the list of groups. */
export function arts(p: Page): Child {
  return p.live<ArtsView>('/api/keeper/arts', (v) => { const box = h('div'), again = (): void => { box.replaceChildren(h('div', null, chips(tell(['Show', 'Показать']), [['masters', tell(['Masters', 'Мастера'])], ['forms', tell(['Techniques', 'Приёмы'])], ['orders', tell(['Knights', 'Рыцари'])], ['blades', tell(['Named things', 'Вещи с именем'])], ['duels', tell(['Duels', 'Поединки'])]] as const, at, (k) => { at = k; again(); }), drawn(p, v, again))); }; again(); return box; }, 20_000);
}
