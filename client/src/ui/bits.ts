import type { ChronicleItem, ChroniclePage } from '../../../shared/api.ts';
import type { Id } from '../../../shared/units.ts';
import { get, messageOf } from '../net/api.ts';
import { fill, h, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import type { Page } from './panel.ts';
import { agoText, capital, serverText, some, t, whenText, type Word } from './words.ts';

export const empty = (text: string): HTMLElement => h('p', { class: 'empty' }, text);
export const block = (title: string | null, ...c: Child[]): HTMLElement => h('section', { class: 'block' }, title && h('h3', null, title), c);
export const link = (text: string, go: () => void): HTMLElement => h('button', { class: 'link', type: 'button', onclick: go }, text);
export const btn = (text: Child, go: () => void, cls = ''): HTMLButtonElement => h('button', { class: `btn small ${cls}`, type: 'button', onclick: go }, text);
export const tag = (text: string, cls = ''): HTMLElement => h('span', { class: `tag ${cls}` }, text);
export const facts = (rows: (readonly [string, Child] | false | null | undefined)[]): HTMLElement => h('dl', { class: 'facts' }, rows.filter((r): r is readonly [string, Child] => !!r).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
export const listed = (items: Child[]): Child[] => items.flatMap((x, i) => (i ? [', ', x] : [x]));
export const names = (p: Page, list: { id: Id; name: string }[]): Child[] => listed(list.map((x) => link(x.name, () => p.go('person', x.id))));
export const now = (p: Page): number => p.world.clock.now;
export const cal = (p: Page): Page['world']['calendar'] => p.world.calendar;
export const image = (s: string | undefined): string | null => (s && /^data:image\/(png|jpeg|webp|gif);base64,/.test(s) ? s : null);
export const chips = <T extends string>(label: string, all: readonly (readonly [T, string])[], on: T, pick: (v: T) => void): HTMLElement => {
  const box = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const show = (v: T): void => fill(box, all.map(([k, text]) => h('button', { class: 'btn small', type: 'button', 'aria-pressed': k === v ? 'true' : 'false', onclick: () => { show(k); pick(k); } }, text)));
  show(on);
  return box;
};

const CERTAIN: Record<ChronicleItem['certainty'], [Word | null, string]> = { recorded: [null, ''], claimed: ['claimed', 'wait'], uncertain: ['uncertain', 'bad'] };

/** One committed entry with the ways to its evidence: who, what, where, who saw it and what led to it. */
export function entryOf(p: Page, i: ChronicleItem, child = false): HTMLElement {
  const [word, cls] = CERTAIN[i.certainty], chain = h('div'), parent = i.parent;
  const why = parent !== undefined && h('button', {
    class: 'link', type: 'button', 'aria-expanded': 'false', onclick: (e: Event) => {
      const b = e.currentTarget as HTMLButtonElement;
      if (chain.childNodes.length) { fill(chain); b.setAttribute('aria-expanded', 'false'); return; }
      b.setAttribute('aria-expanded', 'true');
      fill(chain, h('p', { class: 'note' }, t('readingRecord')));
      get<ChroniclePage>(`/api/keeper/chronicle?after=${parent - 1}&before=${parent + 1}&limit=1`).then((r) => { const q = r.items.find((x) => x.seq === parent); fill(chain, q ? entryOf(p, q, true) : h('p', { class: 'note' }, t('entryNotKept'))); }, (x: unknown) => fill(chain, h('p', { class: 'fault' }, messageOf(x))));
    },
  }, t('whatLed'));
  const pos = i.pos, work = i.work, project = i.project;
  return h('article', { class: child ? 'item child' : 'item', 'data-seq': i.seq },
    h('p', null, capital(i.text)),
    h('div', { class: 'meta' },
      h('time', { title: whenText(i.t, cal(p)) }, agoText(i.t, now(p), cal(p))),
      word && tag(t(word), cls),
      pos ? link(i.place?.label ?? t('showPlace'), () => p.travel(pos, 18)) : i.place && h('span', null, i.place.label),
      i.people.slice(0, 6).map((x) => link(x.name, () => p.go('person', x.id))),
      i.things.slice(0, 4).map((x) => link(serverText(x.what), () => p.go('thing', x.id))),
      work && link(t('theText'), () => p.go('work', work)), project && link(t('theProject'), () => p.go('project', project)),
      why),
    i.witnesses.length > 0 && h('details', { class: 'note' }, h('summary', null, some(i.witnesses.length, 'witness')), names(p, i.witnesses)),
    chain);
}
export const history = (p: Page, title: string, list: ChronicleItem[], none: string): HTMLElement => block(title, list.length ? list.map((i) => entryOf(p, i)) : empty(none));

export function enlarge(src: string, label: string): void {
  openLayer('big', label, (close) => [h('img', { src, alt: label, onclick: close }), h('button', { class: 'btn', type: 'button', onclick: close }, t('close'))]);
}
