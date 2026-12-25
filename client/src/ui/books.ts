// Every text of the world: who wrote it, who copied it from what, where the versions differ, who has read it, and the words themselves.
import type { WorkDetail, WorkRow } from '../../../shared/api.ts';
import type { Id } from '../../../shared/units.ts';
import { block, btn, cal, chips, empty, history, now, tag } from './bits.ts';
import { fill, h, portrait, type Child } from './dom.ts';
import { quoted } from './legacy.ts';
import type { Page } from './panel.ts';
import { drawing } from './plan.ts';
import { ageAt, editionName, inTongue, inYear, lifeYears, nameOf, nm, who, yearNo } from './said.ts';
import { agoText, capital, serverText, some, t, tell, type Pair } from './words.ts';

const KIND: Record<string, Pair> = { book: ['book', 'книга'], commandment: ['commandment', 'заповедь'], law: ['law', 'закон'], 'old book': ['old book', 'старая книга'], 'old writing': ['old writing', 'старая запись'], plan: ['plan', 'чертёж'], scripture: ['scripture', 'писание'], inscription: ['inscription', 'надпись'], letter: ['letter', 'письмо'], minutes: ['minutes', 'протокол'], recipes: ['recipes', 'рецепты'], register: ['register', 'книга записей'], roll: ['roll', 'свиток'], sheet: ['sheet', 'лист'], slip: ['slips', 'листки'], songs: ['songs', 'песни'], tale: ['tale', 'сказка'], tally: ['tally', 'счёт'], verse: ['verse', 'стихи'], writing: ['writing', 'записи'] };
const kindName = (k: string): string => capital(KIND[k] ? tell(KIND[k]) : serverText(k));

type Shelf = 'all' | 'new' | 'changed' | 'unread' | 'lost' | 'signs';
let shelf: Shelf = 'all';
export const titleOf = (x: { title: string; reading?: string }): string => (x.reading ? quoted(serverText(x.reading)) : serverText(x.title));
const author = (x: WorkRow): string => (x.author ? nameOf(x.author) : serverText(x.by));

export function books(p: Page): Child {
  let all: WorkRow[] = [], most = 60;
  const list = h('div'), bar = h('div'), find = h('input', { type: 'search', placeholder: tell(['Find by title or writer', 'Найти по названию или автору']), 'aria-label': tell(['Find by title or writer', 'Найти по названию или автору']), oninput: () => show() });
  const on: Record<Shelf, (x: WorkRow) => boolean> = { all: (x) => x.kind !== 'inscription', new: (x) => x.kind !== 'inscription' && x.madeT > 0, changed: (x) => x.changed > 0, unread: (x) => x.kind !== 'inscription' && !x.readers, lost: (x) => x.kind !== 'inscription' && x.copies > 0 && !x.existing, signs: (x) => x.kind === 'inscription' };
  const lands = (): string[] => [...new Set(all.map((x) => x.island))].sort();
  const row = (x: WorkRow): HTMLElement => {
    const name = titleOf(x), line = [kindName(x.kind), author(x), x.madeT > 0 ? inYear(p, x.madeT) : null].filter(Boolean).join(', '), life = [x.readers ? tell([`read by ${x.readers}`, `прочли ${x.readers}`]) : tell(['read by nobody', 'никто не прочёл']), x.copies !== 1 && tell([`${x.existing} of ${x.copies} copies left`, `цело копий ${x.existing} из ${x.copies}`]), x.editions > 1 && some(x.editions, 'edition')].filter(Boolean).join(', ');
    return h('button', { class: 'row', type: 'button', onclick: () => p.go('work', x.id) }, h('span', { class: `vol ${lands().indexOf(x.island) ? 'two' : 'one'} ${x.existing ? '' : 'lost'}`, title: serverText(x.label) }, name.replace(/[^\p{L}]/gu, '').charAt(0).toUpperCase()), h('span', { class: 'grow' }, h('b', null, name), h('small', null, line), h('br'), h('small', null, capital(life))), !x.existing && x.copies > 0 ? tag(tell(['lost', 'утрачена']), 'bad') : x.changed > 0 && tag(tell(['changed', 'изменена']), 'wait'));
  };
  const show = (): void => {
    const q = find.value.trim().toLowerCase(), hit = all.filter((x) => on[shelf](x) && (!q || [x.title, x.reading, x.by, author(x), titleOf(x)].some((s) => s?.toLowerCase().includes(q)))), young = hit.filter((x) => x.madeT > 0), old = hit.filter((x) => x.madeT <= 0).sort((a, b) => b.readers - a.readers), part = (title: string, l: WorkRow[]): Child => l.length > 0 && [h('p', { class: 'note isle' }, `${title}, ${l.length}`), h('div', { class: 'rows' }, l.slice(0, most).map(row)), l.length > most && h('div', { class: 'acts' }, btn(t('earlier'), () => { most += 100; show(); }))];
    fill(list, hit.length ? [part(tell(['Written since the first morning', 'Написано после первого утра']), young), part(tell(['Older than the first morning', 'Старше первого утра']), old)] : empty(tell(['No such text.', 'Таких текстов нет.'])));
  };
  return [h('label', { class: 'field tight' }, find), bar, p.live<WorkRow[]>('/api/keeper/works', (v) => {
    all = v; const n = (k: Shelf): number => v.filter(on[k]).length, kinds: [Shelf, string][] = [['all', tell(['All', 'Все'])], ['new', tell(['Written here', 'Написано при вас'])], ['changed', tell(['Changed', 'Изменённые'])], ['unread', tell(['Unread', 'Не читаны'])], ['lost', tell(['Lost', 'Утрачены'])], ['signs', tell(['Signs and graves', 'Надписи и могилы'])]];
    fill(bar, chips(t('filter'), kinds.filter(([k]) => k === 'all' || k === shelf || n(k) > 0).map(([k, s]) => [k, `${s} ${n(k)}`] as const), shelf, (k) => { shelf = k; most = 60; show(); })); show(); return list;
  }, 20_000)];
}

type Piece = { how: 'same' | 'new' | 'gone'; text: string };
/** What was added and what was taken away, word by word. */
export function differ(from: string, to: string): Piece[] {
  const cut = (s: string): string[] => s.match(/\s+|[^\s]+/g) ?? [], a = cut(from), b = cut(to), out: Piece[] = [], push = (how: Piece['how'], text: string): void => { const l = out.at(-1); if (l?.how === how) l.text += text; else if (text) out.push({ how, text }); };
  let head = 0, tail = 0; while (head < a.length && head < b.length && a[head] === b[head]) head++; while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const x = a.slice(head, a.length - tail), y = b.slice(head, b.length - tail); push('same', a.slice(0, head).join(''));
  if (x.length * y.length > 4e6) { push('gone', x.join('')); push('new', y.join('')); } else {
    const w = y.length + 1, len = new Uint32Array((x.length + 1) * w); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) len[i * w + j] = x[i] === y[j] ? len[(i + 1) * w + j + 1]! + 1 : Math.max(len[(i + 1) * w + j]!, len[i * w + j + 1]!);
    let i = 0, j = 0; while (i < x.length || j < y.length) if (i < x.length && j < y.length && x[i] === y[j]) { push('same', x[i]!); i++; j++; } else if (j >= y.length || (i < x.length && len[(i + 1) * w + j]! >= len[i * w + j + 1]!)) push('gone', x[i++]!); else push('new', y[j++]!);
  }
  push('same', a.slice(a.length - tail).join('')); return out;
}
const words = (l: Piece[], how: Piece['how']): number => l.filter((x) => x.how === how).reduce((n, x) => n + (x.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0), 0);

export function work(p: Page): Child {
  let shown: Id | null = null, as: 'plain' | 'diff' | 'signs' = 'plain', most = 24;
  return p.live<WorkDetail>(`/api/keeper/work/${encodeURIComponent(p.route.id as Id)}`, (v) => {
    const own = v.editions.some((e) => e.t > 0 && !e.basedOn) || v.title.endsWith('…'); p.title(own ? quoted(serverText(v.title)) : serverText(v.title));
    const c = cal(p), eds = [...v.editions].sort((a, b) => a.t - b.t), text = (e: (typeof eds)[number]): string => e.reading ?? e.surface, base = (e: (typeof eds)[number]): (typeof eds)[number] | undefined => eds.find((x) => x.id === e.basedOn), by = (e: (typeof eds)[number]): Child => { const a = v.authors[e.id]; return a ? who(p, a) : serverText(e.author); };
    const page = h('div'), left = v.copies.filter((x) => x.exists).length, count = (id: Id): number => v.copies.filter((x) => x.edition === id && x.exists).length;
    const draw = (): void => {
      const e = eds.find((x) => x.id === shown) ?? eds.at(-1); if (!e) { fill(page, empty(t('noEdition'))); return; }
      const from = base(e), looks: ['plain' | 'diff' | 'signs', string][] = [['plain', tell(['The words', 'Текст'])], ...(from ? [['diff', tell(['What was changed', 'Что изменено'])] as ['diff', string]] : []), ...(e.reading !== undefined && e.reading !== e.surface ? [['signs', tell(['As it stands there', 'Как написано'])] as ['signs', string]] : [])]; if (!looks.some(([k]) => k === as)) as = 'plain';
      fill(page, block(eds.length > 1 ? tell([`The words, ${e.label}`, `Текст, ${editionName(e.label)}`]) : t('theText'), looks.length > 1 && chips(t('filter'), looks, as, (k) => { as = k; draw(); }), h('p', { class: 'note' }, by(e), `, ${e.t < 0 ? inYear(p, e.t) : `${inYear(p, e.t)}, ${agoText(e.t, now(p), c)}`}, ${serverText(e.language)}`),
        as === 'diff' && from ? [h('div', { class: 'surface tall' }, differ(text(from), text(e)).map((x) => (x.how === 'same' ? x.text : h(x.how === 'new' ? 'ins' : 'del', null, x.text)))), h('p', { class: 'note' }, tell([`Compared with ${from.label}, from which it was made.`, `По сравнению с тем, с чего сделано: ${editionName(from.label)}.`]))] : h('div', { class: 'surface tall', ...(as === 'signs' ? { lang: 'zxx' } : {}) }, as === 'signs' ? e.surface : text(e)),
        as === 'plain' && e.house && h('div', { class: 'sheetdraw' }, drawing(e.house)), as !== 'signs' && inTongue(p, text(e), v.authors[e.id]?.id)),
      block(tell(['Who took it from whom', 'Кто от кого списывал']), eds.map((x) => { const f = base(x), d = f ? differ(text(f), text(x)) : []; let deep = 0; for (let q = f; q && deep < 6; q = base(q)) deep++;
        return h('div', { class: `line ${deep > 1 ? 'deep' : ''}` }, h('button', { class: 'link', type: 'button', 'aria-pressed': x.id === e.id ? 'true' : 'false', onclick: () => { shown = x.id; as = x.basedOn ? 'diff' : 'plain'; draw(); } }, capital(editionName(x.label))), ' ', x.official && tag(t('issued'), 'good'), x.id === e.id && tag(tell(['shown above', 'показана выше'])),
          h('p', { class: 'note' }, by(x), `, ${inYear(p, x.t)}`, f && [tell([`. From ${f.label}: `, `. Из «${editionName(f.label)}»: `]), ([[words(d, 'new'), ['words added', 'слов добавлено']], [words(d, 'gone'), ['words taken out', 'слов убрано']]] as [number, Pair][]).flatMap(([n, s]) => (n ? [`${tell(s)} ${n}`] : [])).join(', ') || tell(['only the marks differ', 'разница лишь в знаках'])], count(x.id) ? tell([`. Copies: ${count(x.id)}`, `. Копий: ${count(x.id)}`]) : tell(['. No copy is left', '. Копий не осталось']))); })));
    };
    draw();
    return [
      h('p', { class: 'note' }, `${kindName(v.kind)}. `, capital(t('surviving', { n: left, of: v.copies.length })), '. ', v.who.length ? tell([`Read by ${some(v.who.length, 'person')}, ${v.who.filter((x) => x.diedT === undefined).length} of them alive.`, `Прочли ${v.who.length}, из них живы ${v.who.filter((x) => x.diedT === undefined).length}.`]) : t('noReaders')), page,
      v.who.length > 0 && (() => { const box = h('div', { class: 'faces' }), more = h('div', { class: 'acts' }), put = (): void => { fill(box, v.who.slice(0, most).map((x) => h('button', { class: `kin ${x.diedT === undefined ? 'alive' : 'dead'}`, type: 'button', title: lifeYears(p, x), onclick: () => p.go('person', x.id) }, x.look && portrait(x.look, ageAt(p, x), 24, x.diedT !== undefined), h('span', null, nameOf(x), h('small', null, x.t < 0 ? '' : tell([`year ${yearNo(p, x.t)}`, `год ${yearNo(p, x.t)}`])))))); fill(more, v.who.length > most && btn(tell([`All ${v.who.length}`, `Все ${v.who.length}`]), () => { most = 1e6; put(); })); }; put(); return block(tell(['Who has read it', 'Кто читал']), box, more); })(),
      block(t('copies'), v.copies.length ? h('div', { class: 'rows' }, v.copies.map((x) => { const s = v.scribes[x.thing]; return h('button', { class: 'row', type: 'button', onclick: () => p.go('thing', x.thing) }, h('span', { class: 'grow' }, h('b', null, capital(editionName(eds.find((e) => e.id === x.edition)?.label ?? t('unknownEdition')))), h('small', null, [x.custodian ? t('withWhom', { name: nm(x.custodian) }) : serverText(x.where), s && tell([`copied by ${nameOf(s)}`, `переписано рукой: ${nameOf(s)}`])].filter(Boolean).join('. '))), !x.exists && tag(t('gone'), 'bad')); })) : empty(t('noCopy'))),
      history(p, t('history'), v.history, t('nothingRecorded')),
    ];
  }, 15_000);
}
