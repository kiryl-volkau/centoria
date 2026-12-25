import type { Vec3, Id } from '../../../shared/units.ts';
import type { DeskFrame } from '../../../shared/scene.ts';
import { get, messageOf } from '../net/api.ts';
import type { Prefs } from '../settings.ts';
import type { World } from '../state/world.ts';
import { fill, h, icon, type Child } from './dom.ts';
import type { Listen } from './music.ts';
import type { Abilities } from './options.ts';
import { sections } from './sections.ts';
import { t, tell, type Pair, type Word } from './words.ts';
import './record.css';

export type SectionName = 'chronicle' | 'people' | 'family' | 'books' | 'projects' | 'things' | 'groups' | 'places' | 'desks' | 'system' | 'players' | 'beyond' | 'rite' | 'strange' | 'oldage' | 'animals' | 'person' | 'thing' | 'work' | 'project' | 'desk';
export interface Route { name: SectionName; id?: Id; arg?: string }

export interface PanelHost {
  world: World;
  prefs: Prefs;
  travel(p: Vec3, dist?: number): void;
  follow(id: Id | null): void;
  following(): Id | null;
  /** The spot the camera looks at. */
  here(): Vec3;
  watchDesk(id: Id | null): void;
  /** What the server said it can hear and speak. */
  can(): Abilities;
  signOut(): void;
  toast(text: string): void;
  /** Plays a piece of music right at the ears. */
  listen?: Listen;
}

/** What a section gets to work with. A section returns its content and may be asked again later. */
export interface Page extends PanelHost {
  route: Route;
  go(name: SectionName, id?: Id, arg?: string): void;
  title(text: string): void;
  /** Fetches, draws, and quietly fetches again while the page stays open. */
  live<T>(path: string, draw: (v: T) => Child, every?: number): HTMLElement;
  /** Called with every frame of the subscribed screen while this page is open. */
  onDesk(f: (frame: DeskFrame) => void): void;
  onNews(f: (seq: number) => void): void;
  /** Runs again and again while this page is open and the window is seen. */
  every(ms: number, f: () => void): void;
}

const TABS: [SectionName, Word | Pair][] = [['chronicle', 'tabChronicle'], ['people', 'tabPeople'], ['animals', ['Animals', 'Животные']], ['family', 'tabFamily'], ['books', ['Books', 'Книги']], ['projects', 'tabProjects'], ['groups', 'tabGroups'], ['rite', ['The giving', 'Дары']], ['strange', ['Unheard of', 'Небывалое']], ['beyond', ['The dead', 'Умершие']], ['oldage', ['The old age', 'Старый век']], ['places', 'tabPlaces'], ['desks', 'tabDesks'], ['players', ['Players', 'Игроки']], ['system', 'tabSystem']];

const named = (w: Word | Pair): string => (typeof w === 'string' ? t(w) : tell(w));

export class Panel {
  root: HTMLElement;
  open = false;
  onToggle: (open: boolean) => void = () => {};
  readonly host: PanelHost;
  private stack: { route: Route; scroll: number }[] = [];
  private bar: HTMLElement;
  private head: HTMLElement;
  private heading: HTMLHeadingElement;
  private body: HTMLElement;
  private timers: number[] = [];
  private abort = new AbortController();
  private deskFn: ((f: DeskFrame) => void) | null = null;
  private newsFn: ((seq: number) => void) | null = null;

  constructor(host: PanelHost) {
    this.host = host;
    this.bar = h('nav');
    this.heading = h('h2', { tabindex: '-1' });
    this.head = h('header');
    this.body = h('div', { class: 'scroll' });
    this.root = h('aside', { class: 'panel glass', hidden: true }, this.bar, this.head, this.body);
  }

  get route(): Route | null { return this.stack[this.stack.length - 1]?.route ?? null; }

  toggle(on = !this.open): void {
    if (on === this.open) return;
    this.open = on;
    this.root.hidden = !on;
    if (on) { if (!this.stack.length) this.stack.push({ route: { name: 'chronicle' }, scroll: 0 }); this.draw(); } else this.quiet();
    this.onToggle(on);
  }
  /** Top level replaces the trail; a detail adds to it, and so does the family of one person. */
  go(name: SectionName, id?: Id, arg?: string): void {
    const top = this.stack[this.stack.length - 1], route: Route = { name, ...(id !== undefined ? { id } : {}), ...(arg !== undefined ? { arg } : {}) };
    if (top) top.scroll = this.body.scrollTop;
    if (top && top.route.name === name && top.route.id === id && top.route.arg === arg && this.open) return;
    if (id === undefined && arg === undefined && TABS.some((q) => q[0] === name)) this.stack = [];
    this.stack.push({ route, scroll: 0 });
    if (this.stack.length > 30) this.stack.shift();
    if (this.open) { this.draw(); this.heading.focus({ preventScroll: true }); } else this.toggle(true);
  }
  back(): void {
    if (this.stack.length < 2) return;
    this.stack.pop();
    this.draw();
  }
  /** Forgets every page, for example when the Keeper becomes a visitor. */
  clear(): void {
    this.stack = [];
    this.quiet();
    fill(this.body);
    fill(this.head);
    if (this.open) { this.open = false; this.root.hidden = true; this.onToggle(false); }
  }
  desk(f: DeskFrame): void { this.deskFn?.(f); }
  news(seq: number): void { this.newsFn?.(seq); }
  redraw(): void { if (this.open) this.draw(); }

  private quiet(): void {
    this.abort.abort();
    this.abort = new AbortController();
    for (const q of this.timers) window.clearInterval(q);
    this.timers = [];
    if (this.deskFn) this.host.watchDesk(null);
    this.deskFn = null;
    this.newsFn = null;
  }

  private draw(): void {
    this.quiet();
    const top = this.stack[this.stack.length - 1];
    if (!top) return;
    const base = this.stack[0].route.name;
    this.bar.setAttribute('aria-label', t('records'));
    this.root.setAttribute('aria-label', t('records'));
    fill(this.bar, TABS.filter(([name]) => (name !== 'beyond' || this.host.can().beyond) && (name !== 'players' || this.host.can().players) && (name !== 'rite' || this.host.can().rite) && (name !== 'strange' || this.host.can().strange) && (name !== 'oldage' || this.host.can().oldAge) && (name !== 'animals' || this.host.can().animals)).map(([name, label]) => h('button', { type: 'button', 'aria-current': base === name ? 'page' : undefined, onclick: () => this.go(name) }, named(label))));
    fill(this.head,
      this.stack.length > 1 && h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': t('back'), onclick: () => this.back() }, icon('back')),
      this.heading,
      h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': t('closePanel'), onclick: () => this.toggle(false) }, icon('close')));
    const tab = TABS.find((q) => q[0] === top.route.name)?.[1];
    this.heading.textContent = tab ? named(tab) : '';
    const signal = this.abort.signal, body = this.body;
    let restore = top.scroll;
    const page: Page = {
      ...this.host,
      route: top.route,
      go: (name, id, arg) => this.go(name, id, arg),
      title: (text) => { if (!signal.aborted) this.heading.textContent = text; },
      onDesk: (f) => { this.deskFn = f; },
      onNews: (f) => { this.newsFn = f; },
      every: (ms, f) => { this.timers.push(window.setInterval(() => { if (!document.hidden) f(); }, ms)); },
      live: <T,>(path: string, drawIt: (v: T) => Child, every = 7000): HTMLElement => {
        const box = h('div', { 'aria-busy': 'true' }, h('p', { class: 'empty' }, t('readingRecord')));
        let last = '', busy = false;
        const read = async (first: boolean): Promise<void> => {
          if (busy) return;
          busy = true;
          try {
            const v = await get<T>(path, signal), text = JSON.stringify(v);
            if (signal.aborted || text === last) return;
            // Never take a form or a focused control away from under the reader.
            const held = document.activeElement;
            if (!first && (box.querySelector('[data-edited]') || (held && box.contains(held) && held.matches(':focus-visible')))) return;
            last = text;
            const y = first ? restore : body.scrollTop;
            fill(box, drawIt(v));
            box.removeAttribute('aria-busy');
            body.scrollTop = y;
            restore = 0;
          } catch (e) {
            if (signal.aborted || !first) return;
            box.removeAttribute('aria-busy');
            fill(box, h('p', { class: 'empty', role: 'alert' }, messageOf(e)), h('button', { class: 'btn', type: 'button', onclick: () => { fill(box, h('p', { class: 'empty' }, t('readingRecord'))); void read(true); } }, t('tryAgain')));
          } finally { busy = false; }
        };
        void read(true);
        if (every > 0) this.timers.push(window.setInterval(() => { if (!document.hidden && last) void read(false); }, every));
        return box;
      },
    };
    fill(body, sections[top.route.name](page));
    body.scrollTop = top.scroll;
  }
}
