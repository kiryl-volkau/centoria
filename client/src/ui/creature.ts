// Who an animal or a creature is, on the Keeper's page: what it is like, whom it loves, what it fears, what it did and what it remembers.
import type { PersonDetail } from '../../../shared/api.ts';
import type { AnimalPerson, AnimalRow, AnimalView } from '../../../shared/somebody.ts';
import { block, btn, cal, empty, history, link, now, tag } from './bits.ts';
import { fold, hold, item } from './carries.ts';
import { DOING, DREADED, ENDS, often, PLAYED, TRACED, WANTED } from './creature-words.ts';
import { fill, h, icon, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { nm } from './said.ts';
import { anybody } from './ru/things.ts';
import { ageText, agoText, capital, inRussian, percent, serverText, tell } from './words.ts';

/** What it is. The words for creatures stand with those for whoever a sentence speaks of. */
const kindText = (s: string): string => (inRussian() ? anybody(s)?.n : undefined) ?? serverText(s);
const WILD = ['lives in the wild', 'живёт на воле'] as const, called = (x: AnimalPerson): string => (x.name ? (x.kind ? kindText(x.kind).replace(/^an? /, '') + ' ' : '') + nm(x.name) : kindText(x.kind ?? 'an animal'));
const who = (p: Page, x: AnimalPerson): Child => [x.name || x.kind !== 'an animal' ? link(capital(called(x)), () => p.go('person', x.id)) : capital(called(x)), !x.alive && [' ', h('span', { class: 'note' }, tell(['no longer alive', 'нет в живых']))]];
const strip = (v: number, cls: string): HTMLElement => { const u = h('u', { class: cls }); u.style.width = percent(v); return u; };
/** What stands out in it, in a few words. */
const brief = (l: AnimalView['nature'], n: number): string => [...l].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).filter((x, i) => i === 0 || Math.abs(x.v) >= 0.22).slice(0, n).map((x) => tell(ENDS[x.k][x.v > 0 ? 1 : 0])).join(', ');

/** The whole page of one animal. */
export function creaturePage(p: Page, v: PersonDetail, a: AnimalView): Child {
  const at = now(p), c = cal(p), on = p.following() === v.id; p.title(a.named ? nm(v.name) : capital(kindText(a.kind)));
  const share = Math.max(0.01, ...a.did.map((x) => x.share)), did = a.now && tell(DOING[a.now]);
  return [
    block(null, h('div', { class: 'row head' }, h('div', { class: 'grow' }, h('b', null, v.alive ? capital(did ?? serverText(v.doing)) : tell(['No longer alive', 'Нет в живых'])), h('small', null, [a.named && kindText(a.kind), ageText(v.age), a.wild && tell(WILD), v.island && serverText(v.island)].filter(Boolean).join(', ')), h('br'), h('small', null, capital(brief(a.nature, 3))))),
      h('div', { class: 'acts' }, v.alive && btn([icon('eye'), on ? tell(['Let go', 'Отпустить']) : tell(['Follow', 'Следить'])], () => { p.follow(on ? null : v.id); p.go('person', v.id, on ? 'free' : 'followed'); }), btn([icon('pin'), tell(['Go there', 'Туда'])], () => p.travel(v.pos, 9)), btn(tell(['All animals', 'Все животные']), () => p.go('animals')))),
    block(tell(['What it is like', 'Характер']), a.nature.map(({ k, v: n }) => { const u = h('u', null); u.style.left = percent(0.5 + Math.min(0, n) / 2); u.style.width = percent(Math.abs(n) / 2); return h('div', { class: 'lean' }, h('span', null, tell(ENDS[k][0])), h('i', { role: 'img', 'aria-label': tell(ENDS[k][n > 0 ? 1 : 0]) + ', ' + percent(Math.abs(n)) }, u), h('span', null, tell(ENDS[k][1]))); }),
      h('p', { class: 'note gap' }, tell(['Favourite game: ', 'Любимая игра: ']), tell(PLAYED[a.game]), '.')),
    a.want && block(tell(['What it wants now', 'Чего хочет сейчас']), h('p', null, tell(a.want.who ? WANTED[a.want.k][1](called(a.want.who)) : WANTED[a.want.k][0])), h('p', { class: 'note' }, tell(['since ', 'началось ']), agoText(a.want.t, at, c))),
    block(tell(['Whom it loves', 'Кого любит']), a.loves.length ? a.loves.map((x) => h('div', { class: 'tierow' }, h('span', null, who(p, x.who)), h('i', { class: 'closeness', role: 'img', 'aria-label': percent(x.v) }, strip(x.v, 'warm')), h('span', { class: 'note' }, tell(x.how === 'dear' ? ['its person', 'хозяин'] : x.how === 'pal' ? ['friend', 'друг'] : ['likes', 'симпатия'])))) : empty(tell(['Nobody yet.', 'Пока никого.']))),
    a.foe && block(tell(['Its rival', 'Соперник']), h('p', null, who(p, a.foe))),
    block(tell(['What it fears', 'Чего боится']), a.fears.length ? h('p', null, a.fears.map((x) => ['dread' in x ? tag(tell(DREADED[x.dread]), 'bad') : h('button', { class: 'tag bad', type: 'button', onclick: () => p.go('person', x.who.id) }, capital(called(x.who))), ' '])) : empty(tell(['Nothing in particular.', 'Ничего особенного.']))),
    a.did.length > 0 && block(tell(['What it did these last days', 'Чем занималось последние дни']), a.did.map((x) => h('div', { class: 'meter lately' }, h('span', null, tell(DOING[x.k])), h('i', null, strip(x.share / share, '')), h('span', null, percent(x.share))))),
    fold('shaped', ['What it remembers', 'Что помнит'], a.remembers.length, a.remembers.map((x) => { const n = often(x); return item([capital(tell(TRACED[x.k])), x.who && [': ', who(p, x.who)]], hold(x.left), h('span', null, n && tell(n) + tell([', last ', ', в последний раз ']), agoText(x.t, at, c)), x.life && tag(tell(['for life', 'на всю жизнь']), 'good')); })),
    history(p, tell(['On record', 'В летописи']), v.recent, tell(['Nothing on record.', 'Записей нет.'])),
  ];
}

/** Every animal there is, the named ones first in each place. */
export function animals(p: Page): Child {
  let all: AnimalRow[] = []; const list = h('div', { class: 'rows' }), find = h('input', { type: 'search', placeholder: tell(['Find by name or kind', 'Найти по имени или виду']), 'aria-label': tell(['Find by name or kind', 'Найти по имени или виду']), oninput: () => show() });
  const show = (): void => {
    const q = find.value.trim().toLowerCase(), hit = all.filter((x) => !q || (x.name + ' ' + nm(x.name) + ' ' + x.kind + ' ' + kindText(x.kind) + ' ' + x.nature.map((n) => ENDS[n.k][n.v > 0 ? 1 : 0].join(' ')).join(' ')).toLowerCase().includes(q)), groups = new Map<string, AnimalRow[]>(); for (const x of hit) groups.set(x.island, [...(groups.get(x.island) ?? []), x]);
    fill(list, hit.length ? [...groups].map(([k, l]) => [h('p', { class: 'note isle' }, (k ? serverText(k) : tell(['Out at sea', 'В море'])) + ', ' + l.length), l.map((x) => h('div', { class: 'row pair' }, h('button', { class: 'row', type: 'button', onclick: () => p.go('person', x.id) }, h('span', { class: 'grow' }, h('b', null, capital(called({ ...x, alive: true }))), h('small', null, [ageText(x.age), x.wild && tell(WILD), brief(x.nature, 2)].filter(Boolean).join(', ')))),
      h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': tell(['Follow', 'Следить']), title: tell(['Follow', 'Следить']), onclick: () => p.follow(x.id) }, icon('eye'))))]) : empty(all.length ? tell(['Nothing fits.', 'Ничего не нашлось.']) : tell(['There are no animals.', 'Животных нет.'])));
  };
  return [h('label', { class: 'field tight' }, find), p.live<AnimalRow[]>('/api/keeper/animals', (v) => { all = v; show(); return list; }, 15_000)];
}
