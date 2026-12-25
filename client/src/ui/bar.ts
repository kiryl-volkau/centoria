import type { ThingModel, VisitorBody } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import type { Power, VisitorMessage, VisitorSelf } from '../../../shared/visitor.ts';
import { messageOf, put } from '../net/api.ts';
import { btn } from './bits.ts';
import { fill, h } from './dom.ts';
import { layerOpen, openLayer } from './layer.ts';
import { MODEL_LIST, modelName } from './names.ts';
import { asksWhat, byKey, called, describe, lastingOf, lasts, meant, number, PLAIN_BODY, speaks, type Aim, type Lasting } from './powers.ts';
import { t, tell, type Pair } from './words.ts';

export interface BarHost {
  /** What is under the cross at this moment. */
  aim(): Aim;
  power(m: Omit<Extract<VisitorMessage, { type: 'power' }>, 'type' | 'ref'>): Promise<unknown>;
  answer(text: string): void;
  release(): void;
  capture(): void;
  self(): void;
  deeds(): void;
  /** Hold to rise or sink, for a finger or the mouse. */
  lift(way: -1 | 0 | 1): void;
  changed(l: Lasting): void;
  /** The screen of God, and stepping into the light or out of it. Only for whoever has that role. */
  god?(): void; turn?(): void;
  /** Think up an ability and give it, to whoever is under the cross if somebody is. */
  bestow?(): void;
}
const GOD: Record<string, Pair> = { 'god-fly': ['Rise', 'Подняться в воздух'], 'god-unseen': ['Unseen', 'Незримо'], 'god-through': ['Through walls', 'Сквозь стены'], 'god-water': ['On water', 'По воде'], 'god-lift': ['Lift', 'Поднять'] };

/** The powers of the visitor at the foot of the window, one key each. */
export class Bar {
  root = h('div', { class: 'powers' });
  self: VisitorSelf | null = null;
  lasting: Lasting = PLAIN_BODY;
  private host: BarHost;
  private on: readonly Id[] = [];
  private row = h('div', { class: 'bar glass', role: 'toolbar' });
  private signs = h('div', { class: 'signs', role: 'status' });
  private slots = new Map<Id, HTMLElement>();
  private busy = new Set<Id>();
  private key = '';
  private height = 0;

  constructor(host: BarHost) {
    this.host = host;
    this.root.append(this.signs, this.row);
    // Whatever else stands at the foot of the window stands above the bar, however high its names and the chosen size of text make it.
    new ResizeObserver(() => { const ui = this.root.closest<HTMLElement>('#ui') ?? document.getElementById('ui'), high = this.row.offsetHeight; if (high) ui?.style.setProperty('--foot', `${high + 28}px`); else ui?.style.removeProperty('--foot'); }).observe(this.row);
  }

  /** The body as it was last kept. */
  set(self: VisitorSelf | null): void { this.self = self; this.key = ''; this.draw(); }
  body(b: VisitorBody, height: number): void {
    this.on = b.powers ?? [];
    this.height = height;
    this.draw();
  }
  clear(): void { this.on = []; this.busy.clear(); this.key = ''; this.draw(); }
  relabel(): void { this.key = ''; this.draw(); }

  private draw(): void {
    const l = lastingOf(this.self && { ...this.self, powers: [...this.self.powers, ...(this.self.god?.powers ?? [])] }, this.on), key = JSON.stringify([this.self?.powers, this.self?.god, this.on, l.size === 1 ? 0 : Math.round(this.height * 10)]);
    if (key === this.key) return;
    this.key = key;
    this.lasting = l;
    this.slots.clear();
    this.row.setAttribute('aria-label', t('abilities'));
    fill(this.row, byKey(this.self?.powers ?? []).filter((p) => p.key).map((p) => {
      const on = this.on.includes(p.id), b = h('button', { class: on ? 'slot on' : 'slot', type: 'button', title: describe(p), ...(lasts(p) ? { 'aria-pressed': on ? 'true' : 'false' } : {}), onclick: (e: MouseEvent) => { if (e.detail) document.getElementById('world')?.focus({ preventScroll: true }); void this.use(p); } }, h('kbd', null, p.key ?? ''), h('span', { lang: /[а-яё]/i.test(called(p)) ? 'ru' : 'en' }, called(p)));
      this.slots.set(p.id, b);
      return b;
    }), this.self?.god && this.divine(this.self.god), h('button', { class: 'slot', type: 'button', onclick: () => this.host.self() }, h('kbd', null, 'P'), h('span', null, t('whoAmI'))));
    this.row.style.setProperty('--slots', String(this.row.childElementCount));
    const hold = (way: -1 | 1, name: string, k: string): HTMLElement => {
      const stop = (): void => this.host.lift(0), b = h('button', { class: 'btn small', type: 'button', onpointerdown: (e: PointerEvent) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* Gone already. */ } this.host.lift(way); }, onpointerup: stop, onpointercancel: stop, onlostpointercapture: stop }, h('kbd', null, k), name);
      return b;
    };
    fill(this.signs, l.fly && [hold(1, t('higher'), t('spaceKey')), hold(-1, t('lower'), 'C')], l.unseen && h('span', { class: 'sign' }, t('signUnseen')), l.glow && h('span', { class: 'sign glow' }, t('signGlow')), l.size !== 1 && this.height > 0 && h('span', { class: 'sign' }, t('selfHeight', { n: number(Math.round(this.height * 10) / 10) })));
    this.host.changed(l);
  }

  /** What is open to God besides, by hand or by the number keys that are left over. */
  private spare: Power[] = [];
  private divine(g: NonNullable<VisitorSelf['god']>): HTMLElement[] {
    this.root.classList.toggle('lord', g.form === 'revealed'); const free = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !this.self?.powers.some((p) => p.key === n)); this.spare = g.powers.filter((p) => !['god-whole', 'god-light', 'god-shape'].includes(p.id)).map((p, i) => ({ ...p, ...(free[i] ? { key: free[i] } : {}) }));
    const slot = (k: string | number, name: string, on: boolean | undefined, go: () => void): HTMLElement => h('button', { class: on ? 'slot divine on' : 'slot divine', type: 'button', ...(on === undefined ? {} : { 'aria-pressed': on ? 'true' : 'false' }), onclick: (e: MouseEvent) => { if (e.detail) document.getElementById('world')?.focus({ preventScroll: true }); go(); } }, h('kbd', null, k), h('span', null, name));
    return [slot('J', tell(['Prayers', 'Молитвы']), undefined, () => this.host.god?.()), slot('K', tell(['Give an ability', 'Дать способность']), undefined, () => this.host.bestow?.()), slot('U', g.form === 'revealed' ? tell(['Go unrecognised', 'Скрыть свет']) : tell(['Reveal', 'Явиться']), g.form === 'revealed', () => this.host.turn?.()), ...this.spare.map((p) => slot(p.key ?? '·', tell(GOD[p.id] ?? [p.name, p.name]), this.on.includes(p.id), () => void this.use(p)))];
  }

  /** The number keys. Returns true when the key meant something here. */
  press(e: KeyboardEvent): boolean {
    if (!/^(Digit|Numpad)[1-9]$/.test(e.code)) return false;
    const n = Number(e.code.slice(-1)), p = this.self?.powers.find((x) => x.key === n) ?? (this.self?.god ? this.spare.find((x) => x.key === n) : undefined);
    if (p) void this.use(p); else this.host.answer(t('noSuchKey', { n }));
    return true;
  }

  async use(p: Power): Promise<void> {
    if (this.busy.has(p.id) || layerOpen()) return;
    // The aim is taken before anything opens over the picture.
    const a = this.host.aim(), on = lasts(p) ? !this.on.includes(p.id) : undefined, target = meant(p, a);
    let text: string | undefined;
    if (on !== false && speaks(p)) { text = await this.words(p); if (!text) return; }
    // A program may be told a name, or be shown somebody. Nothing has to be typed.
    if (on !== false && p.program?.asks) { const said = await this.words(p, p.program.asks); if (said === undefined) return; text = said; }
    if (on !== false && asksWhat(p)) { if (!await this.which(p)) return; }
    this.busy.add(p.id);
    this.slots.get(p.id)?.classList.add('doing');
    try {
      await this.host.power({ id: p.id, ...(on !== undefined ? { on } : {}), ...(target ? { target } : {}), ...(a.at ? { at: a.at } : {}), ...(text ? { text } : {}) });
      const b = this.slots.get(p.id);
      b?.classList.add('did');
      window.setTimeout(() => b?.classList.remove('did'), 500);
    } catch (e) { this.host.answer(messageOf(e)); }
    this.busy.delete(p.id);
    this.slots.get(p.id)?.classList.remove('doing');
  }

  /** The words for a voice that carries far, or what a program asks for. Those may stay empty. */
  private words(p: Power, asks?: string): Promise<string | undefined> {
    this.host.release();
    return new Promise((done) => {
      let text: string | undefined;
      openLayer('ask', called(p), (close) => {
        const q = h('input', { type: 'text', maxlength: 600, autocomplete: 'off', placeholder: asks ? '' : t('saySomething'), 'aria-label': asks ?? t('whatToSay'), 'data-first': true });
        return h('form', { class: 'glass', onsubmit: (e: Event) => { e.preventDefault(); text = q.value.trim() || (asks ? '' : undefined); close(); } }, h('h2', null, called(p)), h('p', { class: 'note' }, asks ?? describe(p)), q, h('div', { class: 'foot' }, btn(t('cancel'), close), h('button', { class: 'btn small primary', type: 'submit' }, asks ? tell(['Use it', 'Применить']) : t('speak'))));
      }, () => { this.host.capture(); done(text); });
    });
  }

  /** Which thing to make this time. The choice is kept with the body, because that is where the server looks for it. */
  private which(p: Power): Promise<boolean> {
    this.host.release();
    return new Promise((done) => {
      const make = p.does.find((e) => e.kind === 'make'), self = this.self;
      if (!make || !self) { done(false); return; }
      let chosen = false;
      openLayer('ask', called(p), (close) => {
        let model = make.model, count = make.count;
        const fault = h('p', { class: 'fault', role: 'alert' }), list = h('div', { class: 'chips tall' }), find = h('input', { type: 'text', autocomplete: 'off', placeholder: t('findThing'), 'aria-label': t('findThing'), 'data-first': true, oninput: () => draw() });
        const found = (): ThingModel[] => { const q = find.value.trim().toLowerCase(); return MODEL_LIST.filter((m) => !q || modelName(m).toLowerCase().includes(q)); };
        const draw = (): void => { const l = found(); if (find.value.trim() && l.length && !l.includes(model)) model = l[0]; fill(list, l.length ? l.map((m) => h('button', { class: 'btn small', type: 'button', 'aria-pressed': m === model ? 'true' : 'false', onclick: () => { model = m; draw(); }, ondblclick: () => go() }, modelName(m))) : h('p', { class: 'note' }, t('nothingFound'))); };
        const many = h('input', { type: 'number', min: 1, max: 20, value: count, oninput: () => { count = Math.min(20, Math.max(1, Math.round(Number(many.value)) || 1)); } });
        const go = (): void => {
          const same = model === make.model && count === make.count, next = { ...self, powers: self.powers.map((x) => (x.id === p.id ? { ...x, does: x.does.map((e) => (e.kind === 'make' ? { kind: 'make' as const, model, count } : e)) } : x)) };
          (same ? Promise.resolve(self) : put<VisitorSelf>('/api/visitor', next)).then((s) => { this.set(s); chosen = true; close(); }, (e: unknown) => { fault.textContent = messageOf(e); });
        };
        draw();
        return h('form', { class: 'glass', onsubmit: (e: Event) => { e.preventDefault(); go(); } }, h('h2', null, t('makeWhat')), h('p', { class: 'note' }, t('makeWhere')), find, list, h('label', { class: 'rg' }, h('span', null, t('howMany')), many), fault, h('div', { class: 'foot' }, btn(t('cancel'), close), h('button', { class: 'btn small primary', type: 'submit' }, t('makeIt'))));
      }, () => { this.host.capture(); done(chosen); });
    });
  }
}
