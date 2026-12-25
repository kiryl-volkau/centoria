import { PACES, type ClockView, type Pace } from '../../../shared/scene.ts';
import type { Calendar } from '../../../shared/units.ts';
import type { LinkState } from '../net/socket.ts';
import { fill, h, icon } from './dom.ts';
import { dateText, paceText, serverText, some, standText, t, timeText, type Word } from './words.ts';

export interface HudActions {
  pause(): void;
  resume(): void;
  pace(p: Pace): void;
  enter(): void;
  leave(): void;
  walk(on: boolean): void;
  panel(): void;
  mute(): void;
  retry(): void;
  /** The visitor's page with the way out, keys and comfort. */
  menu(): void;
}
export type Stance = 'keeper' | 'walk' | 'visitor';

const PACE: [Pace, Word, Word][] = [['human', 'pace1', 'pace1Long'], ['day', 'paceDay', 'paceDayLong'], ['week', 'paceWeek', 'paceWeekLong'], ['max', 'paceMax', 'paceMaxLong']];
/** Reasons that are news. Everything else is ordinary life and needs no words. */
const NEWS = new Set(['waiting_for_account', 'allowance_exhausted', 'stop_date', 'wall_deadline', 'storage', 'fault', 'nobody_left', 'paused_by_keeper']);

export class Hud {
  /** First so that the panel can follow it and precede the time control in the document. */
  top = h('header', { class: 'top glass' });
  corner = h('div', { class: 'corner glass' });
  time = h('section', { class: 'time glass' });
  layer = h('div', { class: 'over' });
  stance: Stance = 'keeper';
  private act: HudActions;
  private place = h('b');
  private date = h('span');
  private role = h('span', { class: 'role' });
  private enter!: HTMLButtonElement;
  private stroll!: HTMLButtonElement;
  private mainBtn!: HTMLButtonElement;
  private menuBtn!: HTMLButtonElement;
  private paceBtns = new Map<Pace, HTMLButtonElement>();
  private paceLine = h('b');
  private detail = h('span', { role: 'status' });
  private muteBtn!: HTMLButtonElement;
  private panelBtn!: HTMLButtonElement;
  private toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  private lost = h('div', { class: 'lost glass', role: 'alert', hidden: true });
  private plate = h('div', { class: 'nameplate', hidden: true });
  private hint = h('div', { class: 'hint', hidden: true });
  private loading = h('div', { class: 'loading glass', role: 'status', hidden: true });
  private veil = h('div', { class: 'veil', 'aria-hidden': 'true' });
  private last: ClockView | null = null;
  private running = false;
  private quiet = false;
  private opened = false;
  private lostTimer = 0;
  private lostState: [LinkState, number] = ['open', 0];
  private keys = { date: '', time: '' };

  constructor(act: HudActions) {
    this.act = act;
    this.layer.append(this.plate, this.toasts, this.loading, this.hint, this.lost);
    this.relabel();
  }
  get cover(): HTMLElement { return this.veil; }

  /** Draws every fixed word again, for the start and for a change of language. */
  relabel(): void {
    const { act } = this, b = (label: string, go: () => void, cls = '', attrs: Record<string, unknown> = {}): HTMLButtonElement => h('button', { class: `btn ${cls}`, type: 'button', onclick: go, ...attrs }, label);
    this.keys = { date: '', time: '' };
    this.enter = b(t('enterWorld'), () => (this.stance === 'visitor' ? act.leave() : act.enter()));
    this.stroll = b(t('walkUnseen'), () => act.walk(this.stance !== 'walk'));
    this.menuBtn = h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': t('pauseTitle'), title: t('pauseTitle'), onclick: () => act.menu() }, icon('gear'));
    fill(this.top, h('span', { class: 'mark' }, 'Centoria'), this.role, h('div', { class: 'where' }, this.place, this.date), h('div', { class: 'acts' }, this.stroll, this.enter));
    this.muteBtn = h('button', { class: 'btn quiet icon', type: 'button', onclick: () => act.mute() });
    this.panelBtn = h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': t('records'), title: t('records'), onclick: () => act.panel() }, icon('panel'));
    fill(this.corner, this.muteBtn, this.menuBtn, this.panelBtn);
    this.mainBtn = b(t('resume'), () => (this.running ? act.pause() : act.resume()), 'primary');
    this.paceBtns.clear();
    const paces = h('div', { class: 'paces', role: 'group', 'aria-label': t('paceOfTime') }, PACE.map(([p, label, title]) => { const q = b(t(label), () => act.pace(p), 'small', { title: t(title), 'aria-label': t(title), 'aria-pressed': 'false' }); this.paceBtns.set(p, q); return q; }));
    this.time.setAttribute('aria-label', t('time'));
    fill(this.time, this.mainBtn, paces, h('div', { class: 'state' }, this.paceLine, this.detail));
    this.loading.textContent = t('landComing');
    this.muted(this.quiet);
    this.panelOpen(this.opened);
    this.setStance(this.stance);
    if (this.last) this.clock(this.last);
    this.link(...this.lostState);
  }

  setStance(s: Stance): void {
    this.stance = s;
    this.role.textContent = t(s === 'keeper' ? 'keeper' : s === 'walk' ? 'unseen' : 'visitor');
    this.enter.textContent = t(s === 'visitor' ? 'leaveWorld' : 'enterWorld');
    this.enter.hidden = s === 'walk';
    this.stroll.textContent = t(s === 'walk' ? 'returnAbove' : 'walkUnseen');
    this.stroll.hidden = s === 'visitor';
    this.time.hidden = s === 'visitor';
    this.panelBtn.hidden = s === 'visitor';
    this.menuBtn.hidden = s !== 'visitor';
    this.hint.hidden = s !== 'walk';
    this.top.dataset.stance = s;
    if (s === 'walk') fill(this.hint, t('walkHint'));
  }
  /** Nothing seen or heard in one view may linger in the next. */
  clear(): void {
    fill(this.toasts);
    this.plate.hidden = true;
    this.keys = { date: '', time: '' };
    this.place.textContent = '';
  }
  visible(on: boolean): void { for (const e of [this.top, this.corner, this.time, this.layer]) e.hidden = !on; if (on) this.setStance(this.stance); }

  where(label: string, now: number, c: Calendar, known: boolean): void {
    const text = known ? `${dateText(now, c)}, ${timeText(now, c)}` : '';
    if (this.place.textContent !== label) this.place.textContent = label;
    this.place.hidden = !label;
    if (text !== this.keys.date) { this.keys.date = text; this.date.textContent = text; }
  }

  clock(c: ClockView): void {
    this.last = c;
    this.running = c.state !== 'paused';
    const slow = c.state === 'running' && c.pace !== 'max' && c.rate > 0 && c.rate < PACES[c.pace] * 0.6;
    const key = `${this.running}|${c.pace}|${c.state}|${c.limiter}|${c.detail}|${paceText(c.rate)}|${slow}`;
    if (key === this.keys.time) return;
    this.keys.time = key;
    fill(this.mainBtn, icon(this.running ? 'pause' : 'play'), t(this.running ? 'pause' : 'resume'));
    for (const [p, b] of this.paceBtns) b.setAttribute('aria-pressed', p === c.pace ? 'true' : 'false');
    this.paceLine.textContent = c.state === 'paused' ? t('paused') : c.rate > 0 ? paceText(c.rate) : t('startingUp');
    // Above two days a minute the sky rests in one light, which needs saying.
    const rest = c.state === 'running' && c.pace !== 'human' && c.rate > PACES.day * 2 ? t('lightRests') : '';
    const why = NEWS.has(c.limiter) && !(c.state !== 'paused' && c.limiter === 'waiting_for_account') ? standText(c.limiter, c.detail) : slow ? t('asFastAsItGoes') : '';
    this.detail.textContent = [why || (c.limiter === 'fault' ? serverText(c.detail) : ''), rest].filter(Boolean).join(' ');
  }

  panelOpen(on: boolean): void { this.opened = on; this.panelBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  muted(on: boolean): void { this.quiet = on; const label = t(on ? 'soundOn' : 'soundOff'); fill(this.muteBtn, icon(on ? 'mute' : 'sound')); this.muteBtn.setAttribute('aria-label', label); this.muteBtn.title = label; }
  loadingLand(on: boolean): void { this.loading.hidden = !on; }
  /** Closes and opens the eyes between the view from above and the view from inside. */
  blink(on: boolean): void { this.veil.classList.toggle('on', on); }

  link(state: LinkState, retryAt: number): void {
    this.lostState = [state, retryAt];
    window.clearInterval(this.lostTimer);
    this.lost.hidden = state !== 'lost';
    if (state !== 'lost') return;
    const line = h('p');
    const tick = (): void => { const s = Math.ceil((retryAt - Date.now()) / 1000); line.textContent = s > 0 ? t('tryingIn', { time: some(s, 'second') }) : t('tryingNow'); };
    tick();
    this.lostTimer = window.setInterval(tick, 500);
    fill(this.lost, h('h2', null, t('connectionLost')), h('p', { class: 'note' }, t('lastMoment')), line, h('button', { class: 'btn', type: 'button', onclick: () => this.act.retry() }, t('tryNow')));
  }

  toast(text: string): void {
    const said = serverText(text), old = [...this.toasts.children].find((x) => x.textContent === said);
    old?.remove();
    const e = h('div', { class: 'toast glass' }, said);
    this.toasts.appendChild(e);
    while (this.toasts.childNodes.length > 3) this.toasts.firstChild?.remove();
    window.setTimeout(() => e.remove(), 3500 + said.length * 45);
  }

  /** Where the nameplate stands, with y at its lower edge. What is said and thought keeps clear of it. */
  plateAt: { x: number; y: number; w: number; h: number } | null = null;
  nameplate(at: { x: number; y: number } | null, name = '', doing = ''): void {
    this.plate.hidden = !at || !name && !doing;
    if (!at || this.plate.hidden) this.plateAt = null;
    if (!at) return;
    const key = `${name}|${doing}`;
    if (this.plate.dataset.key !== key) { this.plate.dataset.key = key; fill(this.plate, name, doing && h('small', null, serverText(doing))); }
    this.plate.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -130%)`;
    if (!this.plate.hidden) { const h = this.plate.offsetHeight; this.plateAt = { x: at.x, y: at.y - 0.3 * h, w: this.plate.offsetWidth, h }; }
  }
}
