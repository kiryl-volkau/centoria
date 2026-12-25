// The age before this one, for the Keeper alone and only after a warning: whoever reads it here can no longer find it out together with the people.
import type { OldView } from '../../../shared/oldage.ts';
import { block, btn, chips, empty, facts, tag } from './bits.ts';
import { h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { sound } from './ru/sound.ts';
import { percent, serverText, tell, type Pair } from './words.ts';

const HOW: Record<string, Pair> = { read: ['read it', 'из письмён'], taught: ['was taught', 'от учителя'], watched: ['watched', 'подсмотрено'], touch: ['from an old thing', 'от старой вещи'], dream: ['in a dream', 'во сне'], dying: ['from a dying creature', 'от умирающего существа'], chance: ['by mistake', 'по ошибке'] };
const WAS: Record<string, Pair> = { city: ['city', 'город'], school: ['school', 'школа'], works: ['workshop', 'мастерские'], temple: ['temple', 'храм'], tomb: ['tomb', 'гробница'], watch: ['watchtower', 'сторожевая башня'], store: ['storehouse', 'хранилище'], camp: ['camp', 'лагерь'], harbour: ['harbour', 'гавань'] };
const two = (x: { en: string; ru: string }): string => tell([x.en, x.ru]), called = (x: string): string => tell([x, sound(x)]);
type Show = 'facts' | 'arts' | 'places' | 'people'; let opened = false, shown: Show = 'facts';
export function oldage(p: Page): Child {
  const all = h('div'), show = (): void => { all.replaceChildren(...[opened ? whole(p) : warned(p, () => { opened = true; show(); })].flat().filter((x): x is Node => x instanceof Node)); };
  show(); return all;
}

const count = (v: OldView, all: number): Child => facts([[tell(['Things lying about', 'Вещей старого века лежит']), String(v.laid)], [tell(['Come upon so far', 'Найдено']), String(v.found)], [tell(['True things to know', 'Истин, которые можно узнать']), String(all)], [tell(['Known to somebody alive', 'Известно кому-то из живых']), String(v.known)]]);
function warned(p: Page, open: () => void): Child {
  return p.live<OldView | null>('/api/keeper/oldage', (v) => (!v ? empty(tell(['This world has no age before it.', 'У этого мира нет старого века.'])) : [
    count(v, v.facts as number),
    block(tell(['What happened back then', 'Что было тогда']), h('p', null, tell(['Nobody in this world knows the whole of it. It lies in ruins, stones, books, songs and dreams, and people put it together piece by piece, sometimes wrongly. If you open it here, you will know the end before they do, and there is no way to forget it again.', 'Целиком этого не знает никто в этом мире. Оно лежит в руинах, камнях, книгах, песнях и снах, и люди складывают его по кусочкам, иногда неверно. Если открыть это здесь, вы узнаете конец раньше них, и забыть его уже не получится.'])),
      h('div', { class: 'acts' }, btn(tell(['Open it all the same', 'Всё равно открыть']), open))),
  ]), 20_000);
}
function whole(p: Page): Child {
  const body = h('div');
  return p.live<OldView | null>('/api/keeper/oldage?open=1', (v) => {
    if (!v || typeof v.facts === 'number') return empty(tell(['This world has no age before it.', 'У этого мира нет старого века.'])); const list = v.facts, draw = (): void => { body.replaceChildren(...[part()].flat().filter((x): x is Node => x instanceof Node)); };
    const part = (): Child[] => (shown === 'facts' ? [h('p', { class: 'note' }, tell([`It ended ${v.ago} years ago. The years are counted as they counted them.`, `Всё кончилось ${v.ago} лет назад. Годы названы по их счёту.`])), h('ul', { class: 'why' }, list.map((f) => h('li', null, h('b', null, f.year), ' ', two(f.said), h('small', null, ' ', f.knownBy.length ? tell(['known to ', 'знают: ']) + f.knownBy.map(called).join(', ') : tell(['known to nobody', 'не знает никто'])))))]
      : shown === 'arts' ? (v.arts ?? []).map((a) => block(called(a.name), h('p', null, two(a.to)), h('p', { class: 'note' }, two(a.how)), h('p', { class: 'note' }, two(a.price)), a.by.length ? h('ul', { class: 'why' }, a.by.map((x) => h('li', null, called(x.name), h('small', null, ', ', tell(HOW[x.how] ?? [x.how, x.how]), x.from ? ` (${called(x.from)})` : '', ', ', tell(['right by ', 'верно на ']), percent(x.right))))) : h('p', { class: 'note' }, tell(['Nobody alive knows it.', 'Никто из живых этого не умеет.']))))
      : shown === 'places' ? [h('ul', { class: 'why' }, (v.places ?? []).slice(0, 80).map((x) => h('li', null, h('b', null, called(x.name)), ' ', tag(tell(WAS[x.was] ?? [x.was, x.was])), h('small', null, ` ${x.x}, ${x.z}`))))]
      : [block(tell(['Who reads the old tongue', 'Кто читает старый язык']), v.readers?.length ? h('ul', { class: 'why' }, v.readers.map((r) => h('li', null, called(r.name), h('small', null, ', ', tell([`${r.words} words, ${r.right} of them right`, `слов: ${r.words}, верно: ${r.right}`]))))) : h('p', { class: 'note' }, tell(['Nobody yet.', 'Пока никто.']))), ...(v.churches ?? []).map((c) => block(two(c.name), h('p', { class: 'note' }, serverText(c.site)), h('p', null, two(c.rule)), h('ul', { class: 'why' }, c.members.map((m) => h('li', null, called(m.name), h('small', null, ', ', tell(['doubts ', 'сомневается на ']), percent(m.doubt)))))))]);
    draw(); return [count(v, list.length), chips(tell(['What to show', 'Что показать']), [['facts', tell(['History', 'История'])], ['arts', tell(['Old arts', 'Старые искусства'])], ['places', tell(['Places', 'Места'])], ['people', tell(['People', 'Люди'])]] as const, shown, (k) => { shown = k as Show; draw(); }), body];
  }, 20_000);
}
