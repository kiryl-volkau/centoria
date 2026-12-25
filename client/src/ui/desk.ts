import type { DeskInput } from '../../../shared/devices.ts';
import type { DeskFrame } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import type { Prefs } from '../settings.ts';
import { messageOf } from '../net/api.ts';
import { fill, h } from './dom.ts';
import { openLayer } from './layer.ts';
import { serverText, t } from './words.ts';

export interface DeskHost {
  prefs: Prefs;
  /** Starts or ends the stream of pictures. */
  watch(desk: Id | null): void;
  input(i: DeskInput): Promise<unknown>;
  read(to: 'en' | 'ru'): Promise<{ lines: string[]; more: boolean }>;
  stand(): void;
  release(): void;
  capture(): void;
}
const KEYS = new Set(['Enter', 'Tab', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

/** The screen of a real computer of the island, with the visitor's own mouse and keyboard. Beside somebody else it only shows. */
export class DeskPage {
  id: Id | null = null;
  private host: DeskHost;
  private mine = false;
  private end: (() => void) | null = null;
  private picture = h('img', { class: 'deskshot', alt: '', hidden: true, draggable: 'false' });
  private wait = h('p', { class: 'deskwait' });
  private fault = h('p', { class: 'deskfault', role: 'status', 'aria-live': 'polite' });
  private lines = h('div', { class: 'desklines' });
  private side = h('aside', { class: 'deskside glass' });
  private readTimer = 0;
  private reading = 0;
  private faultTimer = 0;
  private wheel = { by: 0, x: 0, y: 0, timer: 0 };
  /** One message at a time, so that quick typing keeps its order and is sent together. */
  private queue: DeskInput[] = [];
  private busy = false;

  constructor(host: DeskHost) { this.host = host; }
  get open(): boolean { return this.end !== null; }

  /** Follows what the body says: seated, standing beside it, or away. */
  follow(d: { id: Id; mine: boolean; by?: string } | undefined): void { if (this.end && (d?.id !== this.id || d?.mine !== this.mine)) this.close(false); }

  show(d: { id: Id; mine: boolean; by?: string }): void {
    if (this.end) return;
    this.id = d.id;
    this.mine = d.mine;
    this.queue = [];
    this.picture.hidden = true;
    this.fault.textContent = '';
    this.wait.hidden = false;
    this.wait.textContent = t('deskWaking');
    this.host.release();
    let stand = d.mine;
    const button = (label: string, go: () => void, cls = '', pressed?: boolean): HTMLButtonElement => h('button', { class: `btn ${cls}`, type: 'button', ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick: go }, label);
    const keys = h('textarea', { class: 'deskkeys', 'aria-label': t('deskScreen'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', rows: 1, 'data-first': true });
    const glossOn = this.host.prefs.value.deskWords, gloss = button(t('deskWords'), () => { const on = this.side.hidden === true; this.host.prefs.set({ deskWords: on }); this.side.hidden = !on; gloss.setAttribute('aria-pressed', String(on)); if (on) this.read(0); keys.focus(); }, '', glossOn);
    const go = (what: 'start' | 'terminal'): void => { this.send({ kind: 'open', what }); keys.focus(); };
    this.side.hidden = !glossOn;
    fill(this.side, h('h2', null, t('deskSays')), h('p', { class: 'note' }, t('deskSaysNote')), this.lines);
    fill(this.lines);
    const glass = h('div', { class: d.mine ? 'deskglass mine' : 'deskglass' }, this.picture, this.wait, d.mine && keys);
    if (d.mine) this.wire(glass, keys);
    this.host.watch(d.id);
    this.end = openLayer('deskpage', t('deskScreen'), (close) => h('div', { class: 'deskall' },
      h('div', { class: 'deskmain' }, h('div', { class: 'deskcase' }, glass), this.side),
      h('div', { class: 'deskbar glass' }, d.mine && [button(t('deskPages'), () => go('start')), button(t('deskShell'), () => go('terminal'))], gloss,
        h('span', { class: 'deskhint' }, d.mine ? t('deskGuest') : t('deskOver', { who: serverText(d.by ?? '') })), this.fault,
        button(d.mine ? t('standUp') : t('stepBack'), close, 'primary'))), () => {
      this.end = null;
      window.clearTimeout(this.readTimer);
      this.reading++;
      this.host.watch(null);
      this.id = null;
      if (stand) this.host.stand();
      this.host.capture();
    });
    this.leaveSeat = () => { stand = false; };
    if (glossOn) this.read(1500);
  }
  private leaveSeat: () => void = () => {};
  /** stand: whether the body should get up as well. */
  close(stand: boolean): void { if (!stand) this.leaveSeat(); this.end?.(); }

  frame(f: DeskFrame): void {
    if (!this.end || f.desk !== this.id) return;
    if (!f.image) { this.picture.hidden = true; this.wait.hidden = false; this.wait.textContent = t(this.mine ? 'deskWaking' : 'displayAsleep'); return; }
    this.picture.src = f.image;
    this.picture.hidden = false;
    this.wait.hidden = true;
    if (!this.side.hidden) this.read(1200);
  }

  private say(e: unknown): void {
    this.fault.textContent = messageOf(e);
    window.clearTimeout(this.faultTimer);
    this.faultTimer = window.setTimeout(() => { this.fault.textContent = ''; }, 6000);
  }
  private send(i: DeskInput): void {
    const last = this.queue.at(-1);
    if (i.kind === 'text' && last?.kind === 'text' && last.text.length + i.text.length < 4000) last.text += i.text; else if (this.queue.length < 200) this.queue.push(i);
    void this.pump();
  }
  private async pump(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try { while (this.queue.length && this.end) { const i = this.queue.shift()!; try { await this.host.input(i); } catch (e) { this.say(e); } } } finally { this.busy = false; }
  }

  private wire(glass: HTMLElement, keys: HTMLTextAreaElement): void {
    const at = (e: MouseEvent): { x: number; y: number } | null => { const r = this.picture.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; return this.picture.hidden || x < 0 || y < 0 || x > 1 || y > 1 ? null : { x, y }; };
    glass.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.focus({ preventScroll: true }); });
    glass.addEventListener('click', (e) => { const p = at(e); if (p) this.send({ kind: 'click', ...p, ...(e.detail === 2 ? { double: true } : {}) }); });
    glass.addEventListener('contextmenu', (e) => e.preventDefault());
    glass.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = at(e), w = this.wheel;
      if (!p) return;
      Object.assign(w, p);
      w.by += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      w.timer ||= window.setTimeout(() => { w.timer = 0; const by = w.by; w.by = 0; if (by) this.send({ kind: 'wheel', x: w.x, y: w.y, by }); }, 90);
    }, { passive: false });
    // Letters arrive as input, whatever the keyboard layout or the way they are composed.
    keys.addEventListener('input', (e) => { if ((e as InputEvent).isComposing) return; const text = keys.value; keys.value = ''; if (text) this.send({ kind: 'text', text }); });
    keys.addEventListener('compositionend', () => { const text = keys.value; keys.value = ''; if (text) this.send({ kind: 'text', text }); });
    keys.addEventListener('paste', (e) => { e.preventDefault(); const text = e.clipboardData?.getData('text/plain').slice(0, 20_000) ?? ''; for (let i = 0; i < text.length; i += 3900) this.send({ kind: 'text', text: text.slice(i, i + 3900) }); });
    keys.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.isComposing) return;
      // Everything else belongs to the machine on the table.
      e.stopPropagation();
      const letter = /^Key([A-Z])$/.exec(e.code)?.[1]?.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey) { if (letter && letter !== 'v' && (e.ctrlKey || 'acsxz'.includes(letter))) { e.preventDefault(); this.send({ kind: 'key', key: `Control+${letter}` }); } return; }
      if (KEYS.has(e.key)) { e.preventDefault(); this.send({ kind: 'key', key: e.shiftKey && e.key !== 'Enter' ? `Shift+${e.key}` : e.key }); }
    });
  }

  /** The words on the screen in the visitor's language. */
  private read(after: number): void {
    window.clearTimeout(this.readTimer);
    this.readTimer = window.setTimeout(() => void this.gloss(), after);
  }
  private async gloss(): Promise<void> {
    const n = ++this.reading, put = (l: string[]): void => { if (n === this.reading && this.end) fill(this.lines, l.length ? l.map((x) => h('p', null, x)) : h('p', { class: 'note' }, t('deskNoWords'))); };
    try {
      const to = this.host.prefs.value.captionLang;
      // Untranslated lines stay English until their turn comes.
      for (let i = 0; i < 40 && n === this.reading && this.end && !this.side.hidden; i++) { const r = await this.host.read(to); put(r.lines); if (!r.more) break; await new Promise((ok) => window.setTimeout(ok, 1500)); }
    } catch { /* The next picture asks again. */ }
  }
}
