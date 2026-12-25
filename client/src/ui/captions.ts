import type { SpeechView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { get } from '../net/api.ts';
import type { Prefs } from '../settings.ts';
import { fill, h, svg } from './dom.ts';
import { t } from './words.ts';

export interface CaptionView {
  /** Head of a person as drawn, or null when unseen. */
  head(id: Id): Vec3 | null;
  project(p: Vec3): { x: number; y: number } | null;
  /** Bearing from the eyes to a point, 0 ahead, positive to the right, and how far. */
  toward(p: Vec3): { turn: number; far: number };
  inside(): boolean;
  /** Where a name stands above somebody, with y at its lower edge. */
  plate(): { x: number; y: number; w: number; h: number } | null;
}
interface Line { id: string; who: Id; el: HTMLElement; where: HTMLElement; arrow: SVGElement; pos: Vec3; own: boolean; until: number; near: boolean; key: string; abort: AbortController }

const HOUR = 45, MOST = 4;

/** Words said nearby, at the speaker while they are in sight and at the foot of the window otherwise. */
export class Captions {
  root = h('div', { class: 'captions', role: 'log', 'aria-live': 'polite', 'aria-label': t('speech') });
  private free = h('div', { class: 'afloat', 'aria-hidden': 'false' });
  private foot = h('div', { class: 'foot' });
  private lines: Line[] = [];
  private dots: { who: Id; el: HTMLElement } | null = null;
  private view: CaptionView;
  private prefs: Prefs;

  constructor(view: CaptionView, prefs: Prefs) { this.view = view; this.prefs = prefs; this.root.append(this.free, this.foot); }

  clear(): void { for (const l of this.lines) this.drop(l); this.lines = []; this.think(null); }
  private drop(l: Line): void { l.abort.abort(); l.el.remove(); }

  say(who: string, s: SpeechView, own: boolean): void {
    const p = this.prefs.value;
    if (!p.captions) return;
    if (this.dots?.who === s.speaker) this.think(null);
    const arrow = svg('svg', { viewBox: '0 0 12 12', width: 11, height: 11, 'aria-hidden': 'true' }, svg('path', { d: 'M6 1l4 9-4-2.4L2 10z', fill: 'currentColor' }));
    const where = h('span', { class: 'dir' }), meaning = h('span', { class: 'meaning' }), own_ = s.tongue ?? 'zxx', first = h('small', { class: 'first', lang: own_ }, s.surface);
    const el = h('p', { class: `line ${s.loudness}` }, first, meaning, h('b', null, who, own ? '' : s.loudness === 'whisper' ? ` ${t('whispers')}` : s.loudness === 'shout' ? ` ${t('shouts')}` : '', where));
    const abort = new AbortController(), stay = Math.max(3600, s.durationMs + 2400, 1700 + (s.reading ?? s.surface).length * 60);
    const line: Line = { id: s.id, who: s.speaker, el, where, arrow, pos: s.pos, own, until: performance.now() + stay, near: false, key: '', abort };
    const show = (text: string | undefined): void => {
      const same = text === undefined || text === s.surface;
      fill(meaning, same ? s.surface : text);
      if (same) meaning.setAttribute('lang', own_); else meaning.removeAttribute('lang');
      first.hidden = same || !this.prefs.value.original;
    };
    // A translation is on its way. Until then the words stand as they were spoken, and the reading in the other language
    // only when there will be none.
    const late = !own && s.reading !== undefined && /[а-яё]/i.test(s.reading) !== (p.captionLang === 'ru');
    show(late ? undefined : s.reading);
    // One's own words need no translation, and somebody who chose not to understand gets none.
    if (late) get<{ text: string }>(`/api/caption/${encodeURIComponent(s.id)}?to=${p.captionLang}`, abort.signal).then((r) => {
      if (!line.el.isConnected || !r.text) return;
      show(r.text);
      line.until = Math.max(line.until, performance.now() + 1700 + r.text.length * 60);
    }, () => show(s.reading));
    // The newest sentence of a person replaces the one before it once that has had its time.
    this.lines.push(line);
    this.foot.appendChild(el);
    while (this.lines.length > MOST) this.drop(this.lines.shift() as Line);
  }

  /** Three quiet dots at somebody who has been spoken to and has not answered yet. */
  think(who: Id | null): void {
    if ((this.dots?.who ?? null) === who) return;
    this.dots?.el.remove();
    this.dots = null;
    if (!who) return;
    const el = h('p', { class: 'line dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
    this.dots = { who, el };
    this.free.appendChild(el);
  }

  update(): void {
    const now = performance.now(), v = this.view, w = window.innerWidth, tall = window.innerHeight, inside = v.inside();
    this.lines = this.lines.filter((l) => { if (now > l.until + 600) { this.drop(l); return false; } l.el.classList.toggle('old', now > l.until); return true; });
    const plate = v.plate(), placed: { x: number; y: number; w: number; h: number }[] = plate ? [plate] : [];
    if (this.dots) {
      const p = v.head(this.dots.who), q = p && v.project([p[0], p[1] + 0.34, p[2]]), on = !!q && q.x > 0 && q.x < w && q.y > 0 && q.y < tall;
      this.dots.el.hidden = !on;
      if (on) { const bh = this.dots.el.offsetHeight, y = plate && Math.abs(plate.x - q.x) < plate.w / 2 + 24 && q.y > plate.y - plate.h - 5 && q.y - bh < plate.y + 5 ? plate.y - plate.h - 6 : q.y; this.dots.el.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(y)}px) translate(-50%, -100%)`; }
    }
    for (const l of [...this.lines].reverse()) {
      const at = v.head(l.who) ?? l.pos, { turn, far } = v.toward(at);
      let q = inside && !l.own && far < 16 ? v.project([at[0], at[1] + 0.3, at[2]]) : null;
      if (q && (q.x < 60 || q.x > w - 60 || q.y < 90 || q.y > tall - 150)) q = null;
      if (!!q !== l.near) { l.near = !!q; (q ? this.free : this.foot).appendChild(l.el); l.el.style.transform = ''; }
      if (q) {
        const bw = l.el.offsetWidth, bh = l.el.offsetHeight;
        const x = Math.min(w - bw / 2 - 10, Math.max(bw / 2 + 10, q.x));
        let y = Math.max(bh + 64, q.y);
        for (const o of placed) if (Math.abs(o.x - x) < (o.w + bw) / 2 + 6 && y > o.y - o.h - 5 && y - bh < o.y + 5) y = o.y - o.h - 6;
        placed.push({ x, y, w: bw, h: bh });
        l.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
      }
      const metres = Math.max(1, Math.round(far)), a = Math.round((turn * 180) / Math.PI), side = Math.abs(a) < HOUR ? 'ahead' : Math.abs(a) > 180 - HOUR ? 'behind' : a > 0 ? 'right' : 'left';
      const key = l.own || !inside || (q && far < 5) ? '' : `${Math.round(a / 10)}|${side}|${metres}`;
      if (key !== l.key) {
        l.key = key;
        l.arrow.style.transform = `rotate(${a}deg)`;
        fill(l.where, key ? [l.arrow, t('whereFrom', { side: t(side), metres })] : null);
      }
    }
  }
}
