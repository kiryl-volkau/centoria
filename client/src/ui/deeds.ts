import type { VisitorBody } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import type { Deed, VisitorMessage } from '../../../shared/visitor.ts';
import { get, messageOf } from '../net/api.ts';
import { btn, chips } from './bits.ts';
import { fill, h, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import { deedAsk, deedGroup, deedName, deedOrder, deedWords, GROUPS, mannerName, type Field, type Group, type Source } from './names.ts';
import { sketching } from './plan.ts';
import { capital, serverText, t, tell, type Word } from './words.ts';
import { bartered } from './ru/money.ts';
import type { House } from '../../../shared/house.ts';

export type Step = Omit<Extract<VisitorMessage, { type: 'deed' }>, 'type' | 'ref'>;
/** Somebody or something a step can be about. aimed: it is under the cross. */
export interface Subject { ref: Id; what: string; kind: 'person' | 'thing' | 'held' | 'place' | 'other'; aimed?: boolean }
export interface DeedHost {
  subjects(): Subject[];
  offers(): VisitorBody['offers'];
  /** The counted things they have by them. */
  purse?(): readonly string[];
  /** Degrees from north, clockwise, of where the eyes look. */
  bearing(): number;
  go(s: Step): Promise<unknown>;
  closed(): void;
  /** Where people have tunes: a page of its own for singing and making them. */
  music?: () => void;
}
type Word2 = [string, string];
const TITLES: Record<Group, Word> = { person: 'withPerson', make: 'toMake', thing: 'withThings', body: 'forBody', further: 'goFurther' };
const FITS: Record<Source, readonly Subject['kind'][]> = { person: ['person'], thing: ['thing', 'held'], held: ['held'], any: ['person', 'thing', 'held', 'place', 'other'], place: ['place'], offer: [] };

let open = false;
/** Everything a resident could do here and now, for the visitor's own hands. */
export async function whatICan(host: DeedHost): Promise<void> {
  if (open) return;
  open = true;
  let deeds: Deed[];
  try { deeds = await get<Deed[]>('/api/visitor/deeds'); } catch (e) { open = false; throw e; }
  const around = host.subjects(), offers = host.offers();
  openLayer('deedpage', t('whatICan'), (close) => {
    let on: string | null = null;
    const list = h('div', { class: 'deeds' }), find = h('input', { type: 'text', class: 'find', autocomplete: 'off', placeholder: t('findDeed'), 'aria-label': t('findDeed'), 'data-first': true, oninput: () => draw(), onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); const d = found()[0]; if (d && on === d.verb) list.querySelector<HTMLElement>('.ask-for .primary')?.click(); else if (d) choose(d); } else if (e.code === 'KeyQ' && !find.value && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); close(); } } });
    const found = (): Deed[] => { const q = find.value.trim().toLowerCase(); return deeds.filter((d) => !q || deedWords(d).includes(q)).sort((a, b) => (q ? Number(deedName(b.verb).toLowerCase().startsWith(q)) - Number(deedName(a.verb).toLowerCase().startsWith(q)) : 0) || GROUPS.indexOf(deedGroup(a.verb)) - GROUPS.indexOf(deedGroup(b.verb)) || deedOrder(a.verb) - deedOrder(b.verb)); };
    const send = (s: Step, fault: HTMLElement, b?: HTMLButtonElement): void => {
      if (b) b.disabled = true;
      fault.textContent = '';
      host.go(s).then(close, (e: unknown) => { fault.textContent = messageOf(e); if (b) b.disabled = false; });
    };
    const loose = h('p', { class: 'fault', role: 'alert' });
    const choose = (d: Deed): void => {
      if (host.music && deeds.some((x) => x.verb === 'compose') && (d.verb === 'sing' || d.verb === 'compose')) { close(); host.music(); return; }
      const asks = d.fields.filter((f) => f !== 'bearing' || deedAsk(d.verb, f)), only = asks.length === 1 && asks[0] === 'target' ? subjects(d, 'target').find((x) => x.aimed) : undefined;
      // What needs nothing more is done at once, and so is what is meant for whoever stands under the cross.
      if (!asks.length || only) { send({ verb: d.verb, ...(only ? { target: only.ref } : {}) }, loose); return; }
      on = on === d.verb ? null : d.verb;
      draw();
      const f = list.querySelector<HTMLElement>('.ask-for');
      f?.scrollIntoView({ block: 'nearest' });
      f?.querySelector<HTMLElement>('input[type=text], textarea')?.focus({ preventScroll: true });
    };
    const subjects = (d: Deed, f: 'target' | 'other'): Subject[] => { const from = deedAsk(d.verb, f).from ?? 'any'; return from === 'offer' ? offers.map((o) => ({ ref: o.ref, what: `${serverText(o.from)}: ${serverText(o.what)}`, kind: 'other' })) : around.filter((x) => FITS[from].includes(x.kind)); };

    const form = (d: Deed): HTMLElement => {
      const s: Step = { verb: d.verb }, fault = h('p', { class: 'fault', role: 'alert' }), go = h('button', { class: 'btn small primary', type: 'submit' }, t('doIt')), rec = s as unknown as Record<string, unknown>;
      const check = (): void => { go.disabled = d.fields.some((f) => deedAsk(d.verb, f).need && !s[f]); };
      // A building in words is drawn while one types, on top of the plan one points at.
      const plan = d.fields.includes('text') && (d.verb === 'draw_plan' || d.verb === 'build') ? sketching((v) => { if (v) s.text = v; else s.text = undefined; check(); }) : undefined, base = (id: unknown): void => { if (!plan) return; if (typeof id !== 'string' || !id) { plan.from(); return; } void get<House | null>('/api/visitor/plan?of=' + encodeURIComponent(id)).then((x) => { if ((s.target ?? '') === id) plan.from(x ?? undefined); }, () => plan.from()); };
      let turned: () => void = () => undefined;
      const field = (f: Field): Child => {
        const a = deedAsk(d.verb, f), label = tell(a.label), set = (v: unknown): void => { if (v === '' || v === undefined) delete rec[f]; else rec[f] = v; check(); };
        if (f === 'target' || f === 'other') {
          const all = subjects(d, f).filter((x) => f === 'target' || x.ref !== s.target), first = plan ? undefined : all.find((x) => x.aimed) ?? (a.need ? all[0] : undefined);
          if (!all.length) return a.need ? h('p', { class: 'note' }, `${label}: ${t(a.from === 'held' ? 'handsEmptyHere' : a.from === 'person' ? 'nobodyHere' : 'nothingHere')}`) : null;
          const q = h('select', { onchange: () => { set(q.value); if (f === 'target') base(q.value); } }, !a.need && h('option', { value: '' }, t('noMatter')), all.map((x) => h('option', { value: x.ref }, x.what)));
          q.value = first?.ref ?? '';
          set(q.value);
          if (f === 'target') base(q.value);
          return h('label', { class: 'field' }, h('span', null, label), q);
        }
        if (f === 'manner') {
          const all = d.manners ?? [];
          if (!all.length) return null;
          // Nobody means harm by default: the mildest way comes first where there are degrees.
          const usual = plan ? '' : all.includes('normal') ? 'normal' : all[0];
          set(usual);
          const pairs = [...(plan ? [['', t('noMatter')] as const] : []), ...all.map((m) => [m, mannerName(d.verb, m)] as const)];
          if (all.length <= 8) return h('div', { class: 'field' }, h('span', null, label), chips(label, pairs, usual, (v) => { set(v); turned(); }));
          const q = h('select', { onchange: () => { set(q.value); turned(); } }, pairs.map(([v, text]) => h('option', { value: v }, text)));
          return h('label', { class: 'field' }, h('span', null, label), q);
        }
        if (f === 'bearing') {
          // Whoever has somebody or something in mind needs no direction.
          const usual = (d.verb === 'go' || d.verb === 'turn') && !s.target;
          if (usual) set(host.bearing());
          return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: usual, onchange: (e: Event) => set((e.currentTarget as HTMLInputElement).checked ? host.bearing() : undefined) }), h('span', null, label));
        }
        if (f === 'amount' || f === 'minutes') {
          const q = h('input', { type: 'number', min: a.least, max: a.most, step: 'any', value: a.start ?? '', placeholder: t('asUsual'), oninput: () => set(q.value === '' || !Number.isFinite(Number(q.value)) ? undefined : Number(q.value)) });
          if (a.start !== undefined) set(a.start);
          return h('label', { class: 'field short' }, h('span', null, label), q);
        }
        if (f === 'text' && plan) return h('div', { class: 'field' }, h('span', null, label), plan.box);
        // What is given and what is wanted for it are two things, and the words are put together from both.
        if (f === 'text' && d.verb === 'propose') {
          const purse = host.purse?.() ?? [], one = h('input', { type: 'text', maxlength: 600, autocomplete: 'off', oninput: () => set(one.value.trim()) }), side = (hint: Word2): HTMLInputElement => h('input', { type: 'text', maxlength: 200, autocomplete: 'off', placeholder: tell(hint), oninput: () => join() }), give = side(['8 shells', '8 ракушек']), want = side(['a bowl', 'миска']), bare = (x: string): string => x.replace(/^(?:[\d.,]+|an?)\s+/, ''), exact = (v: string): string => { for (const x of purse) { const y = bare(bartered(x) ?? x); if (v.includes(y)) return v.replace(y, () => bare(x)); } return v; }, join = (): void => set(give.value.trim() || want.value.trim() ? `${exact(give.value.trim()) || 'nothing'} for ${want.value.trim() || 'nothing'}` : '');
          const two = h('div', null, h('label', { class: 'field' }, h('span', null, tell(['I give', 'Отдаю'])), give), purse.length > 0 && h('div', { class: 'chips' }, purse.map((x) => btn(tell([x, bartered(x) ?? x]), () => { give.value = tell([x, bartered(x) ?? x]); join(); give.focus(); }))), h('label', { class: 'field' }, h('span', null, tell(['I want', 'Хочу'])), want)), plain = h('label', { class: 'field' }, h('span', null, label), one), swap = (): void => { const trade = s.manner === 'trade'; two.hidden = !trade; plain.hidden = trade; two.closest('form')?.classList.toggle('trading', trade); if (trade) join(); else set(one.value.trim()); };
          turned = swap; swap(); queueMicrotask(swap); return h('div', null, two, plain);
        }
        const long = f === 'text' && (d.verb === 'write' || d.verb === 'say'), q = long && d.verb === 'write' ? h('textarea', { rows: 4, maxlength: 2000, oninput: () => set(q.value.trim()) }) : h('input', { type: 'text', maxlength: f === 'text' ? 600 : 200, autocomplete: 'off', oninput: () => set(q.value.trim()) });
        return h('label', { class: 'field' }, h('span', null, label), q);
      };
      // The order in which one would say it: whom, what, how, how much.
      const order: Field[] = plan ? ['text', 'target', 'other', 'manner', 'minutes'] : ['target', 'other', 'manner', 'text', 'label', 'bearing', 'amount', 'minutes'], rows = order.filter((f) => d.fields.includes(f)).map(field);
      check();
      return h('form', { class: 'ask-for', onsubmit: (e: Event) => { e.preventDefault(); if (!go.disabled) send(plan && s.text ? { ...s, manner: undefined } : s, fault, go); } }, h('h3', null, deedName(d.verb)), rows, fault, h('div', { class: 'acts' }, go, btn(t('back'), () => { on = null; draw(); find.focus(); })));
    };
    const draw = (): void => {
      const all = found(), q = find.value.trim();
      fill(list, !all.length && h('p', { class: 'empty' }, t(q ? 'nothingFound' : 'nothingToDo')), GROUPS.map((g) => {
        const own = all.filter((d) => deedGroup(d.verb) === g), chosen = own.find((d) => d.verb === on);
        return own.length > 0 && h('section', null, h('h3', { class: 'g' }, t(TITLES[g])), h('div', { class: 'chips' }, own.map((d) => h('button', { class: 'btn small', type: 'button', 'aria-pressed': d.verb === on ? 'true' : 'false', onclick: () => choose(d) }, capital(deedName(d.verb)), d.fields.length > 1 && ['build', 'make', 'draw_plan'].includes(d.verb) ? '…' : ''))), chosen && form(chosen));
      }));
    };
    draw();
    return h('article', { class: 'can glass' }, h('h2', null, t('whatICan')), h('p', { class: 'note' }, t('whatICanNote'), h('span', { class: 'bykey' }, ' ', t('byKeyNote'), ' ', h('kbd', null, 'Q'))), list, loose, find);
  }, () => { open = false; host.closed(); });
}
