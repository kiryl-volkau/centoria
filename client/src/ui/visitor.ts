import type { ClockView, Posture, SpeechView, VisitorBody } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import type { Prefs } from '../settings.ts';
import { alone, choices, self, type Choice, type Near } from './actions.ts';
import { Bar, type BarHost } from './bar.ts';
import { fill, h, icon, type Child } from './dom.ts';
import { layerOpen, openLayer } from './layer.ts';
import { options, type Abilities } from './options.ts';
import { Talk } from './talk.ts';
import './touch.css';
import { inRussian, serverText, t, tell } from './words.ts';
import { bartered, dealt } from './ru/money.ts';
import { drawing, summary } from './plan.ts';
import type { House } from '../../../shared/house.ts';

export interface VisitHost {
  prefs: Prefs;
  can(): Abilities;
  act(c: Choice): void;
  say(text: string, loudness: SpeechView['loudness']): Promise<void>;
  leave(): void;
  leaveToWalk(): void;
  resume(): void;
  capture(): void;
  release(): void;
  pad(x: number, y: number, run: boolean): void;
  cue(on: boolean): void;
  /** Where the voice itself goes, and how far it carries. Only where other people come in person. */
  voice?(): ((p: Int16Array) => void) | null;
  loud?(l: SpeechView['loudness']): void;
  attend(n: 0 | 1 | 2): void;
  bar: Omit<BarHost, 'answer' | 'release' | 'capture' | 'self' | 'deeds'>;
  /** Other words about the keys, for whoever has fewer of them. */
  hint?(): string | undefined;
  /** Opens the page about the visitor's own body and powers. */
  self(): void;
  /** Opens the list of everything possible. */
  deeds(): void;
}
type Loud = SpeechView['loudness'];
const LOUD: readonly Loud[] = ['whisper', 'normal', 'shout'];
const SHOWN = 4;

/** What a visitor sees besides the world: a mark at the centre, what can be done there, their hands and their voice. */
export class Visit {
  root = h('div', { class: 'visit', hidden: true });
  talk: Talk;
  bar: Bar;
  private host: VisitHost;
  private body_: VisitorBody | null = null;
  private seen: Near | null = null;
  private hand = 0;
  /** Which of the offered things the first key does. */
  private pick = 0;
  private list: Choice[] = [];
  private keys = { near: '', felt: '', offers: '', still: '' };
  private aim = h('div', { class: 'aim', 'aria-hidden': 'true' });
  private near = h('div', { class: 'near glass', hidden: true });
  private felt = h('div', { class: 'felt glass', hidden: true });
  private offers = h('div', { class: 'offers', role: 'status', 'aria-live': 'polite' });
  private said = h('div', { class: 'answer', role: 'status', 'aria-live': 'polite' });
  private still = h('div', { class: 'standstill glass', role: 'status', hidden: true });
  private hint = h('div', { class: 'hint' });
  private fingers = h('div', { class: 'fingers glass', role: 'note' });
  private tools = h('div', { class: 'tools' });
  private touch = h('div', { class: 'touch' });
  private box = h('form', { class: 'say glass', hidden: true });
  private text = h('input', { type: 'text', maxlength: 600, autocomplete: 'off' });
  /** For the right thumb: what the first key does, and what Q opens. */
  private deed = h('button', { class: 'btn round act', type: 'button', disabled: true, onclick: () => { const c = this.list[this.pick]; if (c) this.do(c); } });
  /** Lets go of the stick, whatever the finger on it does. */
  private halt: () => void = () => {};
  private loud: Loud = 'normal';
  private loudBtns: HTMLButtonElement[] = [];
  private saidTimer = 0;
  private hintTimer = 0;
  private running = false;

  constructor(host: VisitHost) {
    this.host = host;
    this.talk = new Talk({
      prefs: host.prefs, listening: () => host.can().listening !== false, live: () => host.can().live === true, guest: () => host.can().guest === true, attend: (n) => host.attend(n), canSpeak: () => this.canSpeak, occupied: () => this.busy, cue: (on) => host.cue(on), voice: () => host.voice?.() ?? null, release: () => host.release(),
      say: (text) => host.say(text, this.loud), correct: (text) => { this.saying(true, text); }, type: () => this.saying(true),
    });
    this.bar = new Bar({ ...host.bar, answer: (s) => this.answer(s), release: () => host.release(), capture: () => host.capture(), self: () => host.self(), deeds: () => host.deeds() });
    this.relabel();
  }
  get canSpeak(): boolean { return this.running && this.body_?.canSpeak === true; }
  get busy(): boolean { return !this.box.hidden || layerOpen(); }

  /** Draws every fixed word again, for the start and for a change of language. */
  relabel(): void {
    const b = (label: Child, name: string, go: () => void, cls = ''): HTMLButtonElement => h('button', { class: `btn ${cls}`, type: 'button', 'aria-label': name, title: name, onclick: go }, label);
    this.keys = { near: '', felt: '', offers: '', still: '' };
    this.talk.relabel();
    this.bar.relabel();
    this.text.placeholder = t('saySomething');
    this.text.setAttribute('aria-label', t('whatToSay'));
    this.loudBtns = LOUD.map((l) => h('button', { class: 'btn small', type: 'button', onclick: () => { this.setLoud(l); this.text.focus(); } }, t(l)));
    this.box.onsubmit = (e) => { e.preventDefault(); this.send(); };
    fill(this.box, this.text, h('div', { class: 'loud', role: 'group', 'aria-label': t('howLoud') }, this.loudBtns), h('button', { class: 'btn primary', type: 'submit' }, t('speak')));
    fill(this.tools, h('button', { class: 'btn small loudness', type: 'button', title: t('howLoud'), onclick: () => this.louder() }), h('button', { class: 'btn round can-do', type: 'button', onclick: () => this.host.deeds() }, t('whatICan')), this.deed, b(icon('words'), t('typeWords'), () => this.saying(true), 'icon'), this.talk.button);
    this.setLoud(this.loud);
    this.pads();
    fill(this.hint, this.host.hint?.() ?? t('visitHint'));
    fill(this.root, this.touch, this.aim, this.near, this.felt, this.offers, this.said, this.still, this.hint, this.fingers, this.tools, this.bar.root, this.talk.line, this.box);
    fill(this.fingers, tell(['Left thumb: walk. Right thumb: look around. The buttons on the right act and talk.', 'Левый палец: идти. Правый: осматриваться. Кнопки справа: действовать и говорить.']));
    if (this.body_) this.body(this.body_);
    this.face(this.seen);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) { this.clear(); return; }
    // Whoever has been here before knows the keys.
    window.clearTimeout(this.hintTimer);
    for (const e of [this.hint, this.fingers]) e.classList.remove('old');
    this.hintTimer = window.setTimeout(() => { for (const e of [this.hint, this.fingers]) e.classList.add('old'); }, 14_000);
  }
  clear(): void {
    this.halt();
    this.talk.stop();
    this.body_ = null;
    this.seen = null;
    this.list = [];
    this.hand = this.pick = 0;
    this.bar.clear();
    this.box.hidden = true;
    for (const e of [this.near, this.felt, this.still]) e.hidden = true;
    fill(this.offers);
    fill(this.said);
    this.keys = { near: '', felt: '', offers: '', still: '' };
  }

  // Voice and words

  private setLoud(l: Loud): void {
    this.loud = l;
    this.loudBtns.forEach((b, i) => b.setAttribute('aria-pressed', LOUD[i] === l ? 'true' : 'false'));
    const small = this.tools.querySelector('.loudness');
    // Three strokes, as many lit as the voice is loud: a choice of three and not only a word.
    if (small) { fill(small as HTMLElement, h('span', { class: 'strokes', 'aria-hidden': 'true' }, LOUD.map((_, i) => h('i', { class: i <= LOUD.indexOf(l) ? 'lit' : '' }))), h('span', null, t(l))); small.setAttribute('aria-label', `${t('howLoud')}: ${t(l)}`); }
    this.root.dataset.loud = l;
    this.host.loud?.(l);
  }
  louder(): void { this.setLoud(LOUD[(LOUD.indexOf(this.loud) + 1) % 3]); }
  saying(on: boolean, words?: string): void {
    if (on && !this.canSpeak) { this.answer(t('cannotSpeak')); return; }
    if (on) { this.host.release(); this.halt(); }
    if (words !== undefined) this.text.value = words;
    if (on !== this.box.hidden) return;
    this.box.hidden = !on;
    if (on) { this.text.focus(); this.text.select(); } else { this.text.blur(); document.getElementById('world')?.focus({ preventScroll: true }); this.host.capture(); }
  }
  get isSaying(): boolean { return !this.box.hidden; }
  private send(): void {
    const text = this.text.value.trim();
    if (!text) { this.saying(false); return; }
    // Hands and keys are free again at once. The words come back when they could not be said, so that they can be said again.
    this.text.value = '';
    this.saying(false);
    this.host.say(text, this.loud).catch(() => { if (this.box.hidden && !layerOpen()) this.saying(true, text); });
  }

  // Hands and what is faced

  private posture: Posture = 'stand';

  body(b: VisitorBody): void {
    this.body_ = b;
    this.hand = Math.min(this.hand, Math.max(0, b.held.length - 1));
    const key = JSON.stringify([b.sensations, b.held, b.purse, this.hand]);
    if (key !== this.keys.felt) {
      this.keys.felt = key;
      this.felt.hidden = !b.sensations.length && !b.held.length && !b.purse?.length;
      // Feeling well is noticed once and then left alone.
      const well = !b.held.length && !b.purse?.length && b.sensations.every((x) => /rested|well fed/.test(x));
      this.felt.classList.remove('well');
      if (well) { void this.felt.offsetWidth; this.felt.classList.add('well'); }
      fill(this.felt, b.sensations.length > 0 && h('ul', { 'aria-label': t('whatYouFeel'), 'aria-live': 'polite' }, b.sensations.map((x) => h('li', null, serverText(x)))),
        !!b.purse?.length && h('p', { class: 'purse' }, tell(['With you: ', 'При себе: ']), b.purse.map((x) => tell([x, bartered(x) ?? x])).join(', ')),
        b.held.length > 0 && h('div', { class: 'held', role: 'group', 'aria-label': t('inYourHands') }, b.held.map((x, i) => h('div', { class: i === this.hand ? 'on' : '' },
          h('button', { class: 'what', type: 'button', 'aria-pressed': i === this.hand ? 'true' : 'false', onclick: () => { this.hand = i; this.body(b); } }, b.held.length > 1 && i === (this.hand + 1) % b.held.length && h('kbd', null, 'G'), serverText(x.what)),
          i === this.hand && h('div', { class: 'acts' }, alone(x).map((c, n) => this.button(c, c.use === 'put' ? 'X' : n === 0 ? 'R' : '')))))));
    }
    const offers = JSON.stringify(b.offers);
    if (offers !== this.keys.offers) {
      this.keys.offers = offers;
      fill(this.offers, b.offers.slice(0, 3).map((o, i) => h('div', { class: 'offer glass' }, h('span', null, h('b', null, serverText(o.from)), ' ', t('offersYou', { what: tell([o.what, dealt(o.what.replace(/^a trade: /, '')) ?? serverText(o.what)]) })), this.button({ use: 'agree', target: o.ref, label: t('agree') }, i ? '' : 'Y'), this.button({ use: 'decline', target: o.ref, label: t('decline') }, i ? '' : 'N'))));
    }
    this.face(this.seen ? b.reachable.find((r) => r.ref === this.seen?.ref) ?? null : null);
  }
  private button(c: Choice, key: string): HTMLElement { return h('button', { class: 'btn small', type: 'button', onclick: () => this.do(c) }, key && h('kbd', null, key), c.label); }
  private do(c: Choice): void {
    if (c.use === 'say') { this.saying(true); return; }
    this.near.classList.add('did');
    window.setTimeout(() => this.near.classList.remove('did'), 260);
    this.host.act(c);
  }

  /** Something within reach is at the centre of the view, or nothing is. */
  face(r: Near | null, posture = this.posture): void {
    this.posture = posture;
    const was = this.seen, before = this.list[this.pick];
    this.seen = r;
    const b = this.body_, down = b?.reachable.find((x) => x.kind === 'self' && x.uses.includes('stand'));
    this.list = b ? choices(b, r, this.hand) : [];
    if (down) {
      // Whoever sits there already is not asked to sit down. Getting up comes first, except before a person.
      this.list = this.list.filter((c) => c.use !== posture);
      this.list.splice(r?.kind === 'person' && this.list.length ? 1 : 0, 0, { use: 'stand', target: down.ref, label: t('standUp') });
    }
    this.aim.classList.toggle('on', r !== null);
    // The choice stays on the same words while the list around them changes, and begins anew with something else.
    const want = this.pick > 0 && r?.ref === was?.ref && before ? this.list.findIndex((c) => c.use === before.use && c.target === before.target && c.on === before.on) : 0;
    this.pick = Math.max(0, want);
    const more = (b ? self(b).length : 0) + this.list.length > SHOWN || (b?.held.length ?? 0) > 0;
    const key = this.list.length || r ? JSON.stringify([r?.ref, r?.what, this.list, more, this.pick]) : '';
    if (key === this.keys.near && this.deed.textContent) return;
    this.keys.near = key;
    const first = this.list[this.pick];
    this.deed.disabled = !first;
    fill(this.deed, h('span', null, first?.label ?? tell(['Act', 'Действие'])));
    this.near.hidden = !key;
    if (!key) return;
    this.near.classList.toggle('single', this.list.length < 2 && !more);
    const from = Math.max(0, Math.min(this.pick - 1, this.list.length - SHOWN));
    fill(this.near, r && h('b', { class: 'name' }, icon(r.kind), serverText(r.what)),
      h('div', { class: 'choices' }, this.list.slice(from, from + SHOWN).map((c, i) => h('button', { type: 'button', class: i + from === this.pick ? 'main' : '', onclick: () => this.do(c) }, h('kbd', { class: i + from === this.pick ? '' : 'none' }, i + from === this.pick ? 'E' : ''), c.label)),
        more && h('button', { type: 'button', class: 'dim', onclick: () => this.wheel() }, h('kbd', null, 'F'), t('more'))));
  }
  /** The wheel of the mouse goes through what is offered. */
  turn(by: number): void {
    if (this.list.length < 2) return;
    this.pick = (this.pick + by + this.list.length) % this.list.length;
    this.face(this.seen);
  }
  get facing(): Near | null { return this.seen; }

  /** Everything possible at this moment, around the centre. */
  wheel(): void {
    const b = this.body_;
    if (!b || layerOpen()) return;
    const held = b.held[this.hand], all = [...this.list, ...(held ? alone(held).map((c) => ({ ...c, label: `${c.label}: ${serverText(held.what)}` })) : []), ...self(b)].filter((c, i, l) => l.findIndex((x) => x.use === c.use && x.target === c.target && x.on === c.on) === i).slice(0, 24);
    if (!all.length) { this.answer(t('nothingToDo')); return; }
    this.host.release();
    const close = openLayer('wheel', t('whatToDo'), (end) => {
      const inner = Math.min(10, all.length), narrow = window.innerWidth < 640;
      return h('div', { class: narrow ? 'ring flat' : 'ring' }, all.map((c, i) => {
        const outer = i >= inner, k = outer ? i - inner : i, of = outer ? all.length - inner : inner, a = (k / of) * Math.PI * 2 - Math.PI / 2, rx = outer ? 330 : 190, ry = outer ? 250 : 150;
        return h('button', { class: 'btn', type: 'button', ...(narrow ? {} : { style: `transform:translate(-50%,-50%) translate(${Math.round(Math.cos(a) * rx)}px,${Math.round(Math.sin(a) * ry)}px)` }), onclick: () => { end(); this.do(c); } }, i < 9 && h('kbd', null, String(i + 1)), c.label);
      }));
    }, () => { window.removeEventListener('keydown', digits, true); this.host.capture(); });
    const digits = (e: KeyboardEvent): void => {
      const n = /^Digit[1-9]$/.test(e.code) ? Number(e.code.slice(5)) - 1 : -1;
      if (n >= 0 && all[n]) { e.preventDefault(); e.stopPropagation(); close(); this.do(all[n]); } else if (e.code === 'KeyF') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    window.addEventListener('keydown', digits, true);
  }

  /** One short sentence about what just happened, under the centre. */
  answer(text: string): void {
    window.clearTimeout(this.saidTimer);
    fill(this.said, h('span', null, serverText(text)));
    this.said.classList.remove('old');
    this.saidTimer = window.setTimeout(() => this.said.classList.add('old'), 2200 + text.length * 45);
  }

  clock(c: ClockView): void {
    this.running = c.state === 'running' || (c.state === 'holding' && c.rate > 0);
    const on = c.state === 'paused', key = on ? c.detail : '';
    this.still.hidden = !on;
    if (!on || key === this.keys.still) { this.keys.still = key; return; }
    this.keys.still = key;
    fill(this.still, h('p', null, h('b', null, t('timeStands')), ' ', t('timeStandsNote')), h('div', { class: 'acts' }, h('button', { class: 'btn primary', type: 'button', onclick: () => this.host.resume() }, t('letTimeRun')), h('button', { class: 'btn', type: 'button', onclick: () => this.host.leaveToWalk() }, t('leaveAndWalk'))));
  }

  /** Returns true when the key meant something here. */
  key(e: KeyboardEvent): boolean {
    const b = this.body_, held = b?.held[this.hand];
    switch (e.code) {
      case 'KeyT': case 'Enter': case 'NumpadEnter': this.saying(true); return true;
      case 'KeyV': void this.talk.down(e.timeStamp); return true;
      case 'KeyB': this.louder(); this.answer(t(this.loud)); return true;
      case 'KeyF': this.wheel(); return true;
      case 'KeyH': this.pause(true); return true;
      case 'KeyG': if (b && b.held.length > 1) { this.hand = (this.hand + 1) % b.held.length; this.body(b); } return true;
      case 'KeyQ': this.host.deeds(); return true;
      case 'KeyP': this.host.self(); return true;
      case 'KeyJ': if (!this.bar.self?.god) break; this.bar.self.god && this.host.bar.god?.(); return true;
      case 'KeyK': if (!this.bar.self?.god) break; this.host.bar.bestow?.(); return true;
      case 'KeyU': if (!this.bar.self?.god) break; this.host.bar.turn?.(); return true;
      case 'KeyX': if (held) this.do({ use: 'put', target: held.ref, label: '' }); return true;
      // Up and down are held, so the camera reads them. They only must not press or scroll anything here.
      case 'Space': return this.bar.lasting.fly;
      case 'KeyE': if (this.list[this.pick]) this.do(this.list[this.pick]); return true;
      case 'KeyR': { const c = held && alone(held)[0]; if (c && c.use !== 'put') this.do(c); return true; }
      case 'KeyY': case 'KeyN': { const o = b?.offers[0]; if (o) this.do({ use: e.code === 'KeyY' ? 'agree' : 'decline', target: o.ref, label: '' }); return true; }
    }
    return this.bar.press(e);
  }

  /** The way out, the keys and the comfort of this window on one page. The world goes on meanwhile. */
  pause(keys = false): void {
    if (layerOpen()) return;
    this.host.release();
    openLayer('pausepage', t('pauseTitle'), (close) => h('article', { class: 'glass', onkeydown: (e: KeyboardEvent) => { if (e.code === 'KeyH' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); close(); this.host.capture(); } } },
      h('h2', null, t('pauseTitle')), h('p', { class: 'note' }, t('pauseNote')),
      h('div', { class: 'acts' }, h('button', { class: 'btn primary', type: 'button', 'data-first': true, onclick: () => { close(); this.host.capture(); } }, t('stay')), h('button', { class: 'btn', type: 'button', onclick: () => { close(); this.host.leave(); } }, t('leaveWorld'))),
      h('ul', { class: 'thumbs' }, ([['Left thumb, anywhere at the lower left: walk. Pushed to the edge: run.', 'Левый палец в любом месте внизу слева: идти. До края: бежать.'], ['Right thumb on the picture: look around.', 'Правый палец по картинке: осматриваться.'], ['Gold button: do what it says with what is in the middle of the picture.', 'Золотая кнопка: сделать то, что на ней написано, с тем, что в середине картинки.'], ['What I can do: everything else that is possible.', 'Что я могу: всё остальное, что возможно.'], ['Microphone: hold it for one sentence, or tap it and talk freely. The bubble beside it is for typing.', 'Микрофон: держите для одной фразы или нажмите и говорите свободно. Рядом кнопка, чтобы написать.'], ['Strokes with a word: whisper, say or shout.', 'Полоски со словом: шёпотом, голосом или криком.']] as const).map((p) => h('li', null, tell(p)))),
      h('details', { open: keys }, h('summary', null, t('keysTitle')), h('dl', { class: 'keys' }, ([['W A S D', 'keyWalk'], ['Shift', 'keyRun'], ['E', 'keyAct'], ['', 'keyPick'], ['Q', 'keyDeeds'], ['1 - 9', 'keyPowers'], ['P', 'whoAmI'], [t('spaceKey') + ', C', 'keyRise'], ['F', 'keyWheel'], ['G', 'keyHand'], ['R', 'keyHeld'], ['X', 'keyPut'], ['V', 'keyTalk'], ['T, Enter', 'keyType'], ['B', 'keyLoud'], ['Y, N', 'keyOffer'], ['H', 'keyHelp'], ['Esc', 'keyEsc']] as const).map(([k, w]) => [h('dt', null, h('kbd', null, k || t('keyScroll'))), h('dd', null, t(w))]))),
      options(this.host.prefs, this.host.can(), true)));
  }

  // Touch

  private pads(): void {
    const knob = h('i'), pad = h('div', { class: 'pad', 'aria-hidden': 'true' }, knob), zone = h('div', { class: 'stick', 'aria-label': t('walkPad') }, pad);
    let id = -1, run = false, x = 0, y = 0, cx = 0, cy = 0, half = 1;
    const tell = (): void => { knob.style.transform = `translate(${x * 34}px, ${-y * 34}px)`; this.host.pad(x, y, run || Math.hypot(x, y) > 0.97); };
    const move = (e: PointerEvent): void => {
      const dx = (e.clientX - cx) / half, dy = (cy - e.clientY) / half, l = Math.max(1, Math.hypot(dx, dy));
      x = dx / l; y = dy / l;
      tell();
    };
    // Nobody looks at their thumb while walking. The stick comes to where the finger lands.
    const down = (e: PointerEvent): void => {
      e.preventDefault();
      if (id !== -1) return;
      const r = pad.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2; half = r.width / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      if (Math.hypot(dx, dy) > half) { pad.style.transform = `translate(${dx}px, ${dy}px)`; cx = e.clientX; cy = e.clientY; }
      id = e.pointerId;
      try { zone.setPointerCapture(id); } catch { /* Gone already. */ }
      move(e);
    };
    this.halt = () => { if (id === -1) return; id = -1; x = y = 0; pad.style.transform = ''; tell(); };
    const end = (e: PointerEvent): void => { if (e.pointerId === id) this.halt(); };
    zone.addEventListener('pointerdown', down);
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(k, end);
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
    const hurry = h('button', { class: 'btn round hurry', type: 'button', 'aria-pressed': 'false', onclick: () => { run = !run; hurry.setAttribute('aria-pressed', run ? 'true' : 'false'); tell(); } }, t('run'));
    fill(this.touch, zone, hurry);
  }
}

/** A page held in the visitor's hands, or a sign in front of them. In a tongue nobody speaks any more, note is how they put down what they take a word of it to mean. */
export function reading(what: string, surface: string, meaning: string | undefined, original: boolean, note?: (word: string, means: string) => Promise<void>, house?: House): void {
  const both = meaning !== undefined && meaning !== surface;
  openLayer('page', what, (close) => {
    const first = h('div', { class: both ? 'text first' : 'text', lang: 'zxx' }, surface);
    const flip = both && h('button', { class: 'btn', type: 'button', 'aria-pressed': original ? 'true' : 'false', onclick: () => { first.hidden = !first.hidden; (flip as HTMLElement).setAttribute('aria-pressed', first.hidden ? 'false' : 'true'); } }, t('asWritten'));
    first.hidden = both && !original && !note || !!house && inRussian() && !both;
    const word = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', 'aria-label': tell(['Word as it stands', 'Слово, как оно написано']), placeholder: tell(['Word as it stands', 'Слово, как оно написано']) }), means = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', 'aria-label': tell(['What it means', 'Что оно значит']), placeholder: tell(['What it means', 'Что оно значит']) });
    const notes = note && h('form', { class: 'gloss', onsubmit: (e: Event) => { e.preventDefault(); const a = word.value.trim(), b = means.value.trim(); if (a && b) void note(a, b).then(close); } }, h('p', { class: 'note' }, tell(['Nobody speaks this tongue. Compare the texts and note what you think a word means. From then on you read it that way.', 'На этом языке никто не говорит. Сравнивайте тексты и записывайте, что, по-вашему, значит слово. С этих пор вы будете читать его так.'])), word, means, h('button', { class: 'btn', type: 'submit' }, tell(['Note it', 'Записать'])));
    return h('article', house ? { class: 'planned' } : null, h('h2', null, what), house && drawing(house), house && inRussian() && !both && h('div', { class: 'text' }, summary(house).map((x) => h('p', null, x))), both && h('div', { class: 'text' }, meaning), first, notes, h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', 'data-first': true, onclick: close }, t('lowerIt')), flip));
  });
}
/** Resolves to nothing when the visitor thinks better of it. */
export function writing(): Promise<string | undefined> {
  return new Promise((done) => {
    let text: string | undefined;
    openLayer('page', t('write'), (close) => {
      const area = h('textarea', { rows: 7, maxlength: 2000, 'aria-label': t('whatYouWrite'), 'data-first': true });
      return h('article', null, h('h2', null, t('whatDoYouWrite')), area, h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', onclick: () => { text = area.value.trim() || undefined; close(); } }, t('writeIt')), h('button', { class: 'btn', type: 'button', onclick: close }, t('leaveIt'))));
    }, () => done(text));
  });
}
export type { Choice, Near, Id };
