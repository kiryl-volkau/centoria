import type { ChronicleFilter, ChronicleItem, ChroniclePage } from '../../../shared/api.ts';
import { dateOf, DAY } from '../../../shared/units.ts';
import { get, messageOf } from '../net/api.ts';
import { comeback } from './away.ts';
import { block, btn, cal, chips, empty, entryOf, now } from './bits.ts';
import { fill, h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { dateText, t, type Word } from './words.ts';

export { wasAway } from './away.ts';

const FILTERS: [ChronicleFilter, Word][] = [['all', 'all'], ['people', 'fPeople'], ['health', 'fHealth'], ['work', 'fWork'], ['knowledge', 'fKnowledge'], ['places', 'fPlaces'], ['operator', 'keeper']];
/** Entries kept in the page. Older ones can be fetched again. */
const KEEP = 400;

export function chronicle(p: Page): Child {
  let filter = (p.route.arg ?? 'all') as ChronicleFilter, token = 0, newest = 0, busy = false, again = false, live = true;
  const list = h('div', { class: 'log', role: 'feed', 'aria-label': t('tabChronicle') }), more = h('div', { class: 'acts' }), fresh = h('div', { class: 'fresh' });
  const query = (extra: string): string => `/api/keeper/chronicle?limit=40${filter === 'all' ? '' : `&filter=${filter}`}${extra}`;
  const day = (i: ChronicleItem): string => { const d = dateOf(i.t, cal(p)); return `${d.year}.${d.day}`; };
  const heading = (i: ChronicleItem): HTMLElement => {
    const c = cal(p), k = Math.floor((now(p) + c.dawnOffset) / DAY) - Math.floor((i.t + c.dawnOffset) / DAY), near = k === 0 ? t('today') : k === 1 ? t('yesterday') : '';
    return h('h4', { class: 'day', 'data-day': day(i) }, dateText(i.t, c), near && h('span', null, near));
  };
  const older = (items: ChronicleItem[], rest: boolean): void => {
    for (const i of items) {
      const heads = list.querySelectorAll<HTMLElement>('.day'), last = heads[heads.length - 1];
      if (last?.dataset.day !== day(i)) list.appendChild(heading(i));
      list.appendChild(entryOf(p, i));
    }
    const last = items[items.length - 1];
    fill(more, rest && last && btn(t('earlier'), () => { const mine = token; get<ChroniclePage>(query(`&before=${last.seq}`)).then((r) => { if (mine === token) older(r.items, r.more); }, (e: unknown) => p.toast(messageOf(e))); }));
  };
  const newer = (items: ChronicleItem[]): void => {
    const scroll = list.closest<HTMLElement>('.scroll'), before = scroll?.scrollHeight ?? 0, down = (scroll?.scrollTop ?? 0) > 60;
    for (const i of [...items].sort((a, b) => a.seq - b.seq)) {
      const head = list.querySelector<HTMLElement>('.day'), e = entryOf(p, i);
      e.classList.add('new');
      if (head?.dataset.day === day(i)) head.after(e); else list.prepend(heading(i), e);
    }
    const all = list.querySelectorAll('.item:not(.child)');
    if (all.length > KEEP && !down) for (const x of [...all].slice(KEEP)) x.remove();
    // The line being read stays where it is.
    if (scroll && down) scroll.scrollTop += scroll.scrollHeight - before;
  };
  const load = (): void => {
    const mine = ++token;
    fill(fresh);
    get<ChroniclePage>(query('')).then((r) => {
      if (mine !== token) return;
      fill(list);
      newest = r.lastSeq;
      if (r.items.length) older(r.items, r.more); else { fill(list, empty(t('nothingOfKind'))); fill(more); }
    }, (e: unknown) => { if (mine === token) fill(list, h('p', { class: 'empty', role: 'alert' }, messageOf(e)), btn(t('tryAgain'), load)); });
  };
  const tail = (): void => {
    if (busy) { again = true; return; }
    busy = true;
    const mine = token;
    get<ChroniclePage>(query(`&after=${newest}`)).then((r) => {
      if (mine !== token) return;
      const got = r.items.filter((i) => i.seq > newest);
      // A whole page of news means that some of it was skipped. Then the list starts over.
      if (r.more) { load(); return; }
      newest = Math.max(newest, r.lastSeq);
      if (got.length) { if (!list.querySelector('.item')) fill(list); newer(got); }
    }, () => { /* The next news tries again. */ }).finally(() => { window.setTimeout(() => { busy = false; if (again) { again = false; tail(); } }, 900); });
  };
  p.onNews((seq) => {
    if (!newest || seq <= newest) return;
    if (live) tail(); else if (!fresh.childNodes.length) fill(fresh, btn(t('showNew'), load));
  });
  const follow = h('label', { class: 'check live' }, h('input', { type: 'checkbox', checked: true, onchange: (e: Event) => { live = (e.currentTarget as HTMLInputElement).checked; if (live) { fill(fresh); tail(); } } }), h('span', null, t('liveTail')));
  load();
  return [comeback(p), chips(t('filter'), FILTERS.map(([f, w]) => [f, t(w)] as const), filter, (f) => { filter = f; p.route.arg = f; load(); }), follow, fresh, list, more];
}
export const note = (text: string): HTMLElement => block(null, h('p', { class: 'note' }, text));
