import type { VoiceNear } from '../../../shared/players.ts';
import type { Id } from '../../../shared/units.ts';
import { messageOf, post } from '../net/api.ts';
import { btn } from './bits.ts';
import { fill, h, icon, type Child } from './dom.ts';
import { nm } from './said.ts';
import { serverText, tell, type Pair } from './words.ts';
import './door.css';

export interface NearbyHost {
  /** The owner needs nobody to report to. */
  owner(): boolean;
  /** May lead people out and ban them. */
  guests(): boolean;
  out(id: Id, ban: boolean): Promise<unknown>;
  toast(text: string): void;
}

/** The other people in person whose voices are or were near, each with a way to silence, block or report them. */
export class Nearby {
  root = h('aside', { class: 'nearby glass', hidden: true });
  private host: NearbyHost;
  private list: VoiceNear[] = [];
  private on = true;
  private open: Id | null = null;
  private key = '';
  private bars = new Map<Id, HTMLElement>();
  constructor(host: NearbyHost) { this.host = host; }

  set(list: VoiceNear[], on: boolean): void { this.list = list; this.on = on; this.draw(); }
  relabel(): void { this.key = ''; this.draw(); }
  private act(path: string, body: unknown, said?: Pair): void { post(path, body).then(() => { if (said) this.host.toast(tell(said)); }, (e: unknown) => this.host.toast(messageOf(e))); }

  private draw(): void {
    const { list, on } = this, key = JSON.stringify([list.map((v) => [v.id, v.what, v.wall && v.level > 0, v.mute, v.block]), on, this.open, this.host.guests()]);
    if (key !== this.key) {
      this.key = key;
      this.bars.clear();
      this.root.hidden = !list.length && on;
      const name = tell(['Voices near you', 'Голоса рядом']);
      this.root.setAttribute('aria-label', name);
      fill(this.root, h('b', { class: 'title' }, name), !on && h('p', { class: 'note' }, tell(['Voices are switched off by the owner. You can still write.', 'Владелец выключил голоса. Писать можно по-прежнему.'])), list.map((v) => this.row(v)));
    }
    for (const v of list) this.bars.get(v.id)?.style.setProperty('--l', `${v.mute || v.block ? 0 : Math.round(v.level * 100)}%`);
  }
  private row(v: VoiceNear): Child {
    const who = nm(serverText(v.what)), bar = h('i', { class: 'level', 'aria-hidden': 'true' }), more = this.open === v.id;
    this.bars.set(v.id, bar);
    return h('div', { class: v.block ? 'voice off' : 'voice' }, bar, h('span', { class: 'who' }, who, v.block ? h('small', null, tell(['blocked', 'заблокирован'])) : v.wall && v.level > 0 && h('small', null, tell(['behind a wall', 'за стеной']))),
      !v.block && h('button', { class: 'btn icon small', type: 'button', 'aria-pressed': v.mute ? 'true' : 'false', 'aria-label': `${tell(v.mute ? ['Hear again', 'Снова слышать'] : ['Mute', 'Заглушить'])}: ${who}`, title: tell(v.mute ? ['Hear again', 'Снова слышать'] : ['Mute', 'Заглушить']), onclick: () => this.act('/api/voices/mute', { id: v.id, on: !v.mute }) }, icon(v.mute ? 'mute' : 'sound')),
      h('button', { class: 'btn icon small', type: 'button', 'aria-expanded': more ? 'true' : 'false', 'aria-label': `${tell(['More', 'Ещё'])}: ${who}`, onclick: () => { this.open = more ? null : v.id; this.draw(); } }, '⋯'),
      more && h('div', { class: 'acts' },
        btn(tell(v.block ? ['Unblock', 'Разблокировать'] : ['Block', 'Заблокировать']), () => { this.open = null; this.act('/api/voices/block', { id: v.id, on: !v.block }, v.block ? undefined : ['Neither of you hears or reads the other any more.', 'Теперь вы не слышите и не читаете друг друга.']); }),
        !this.host.owner() && btn(tell(['Report and block', 'Пожаловаться и заблокировать']), () => { this.open = null; this.act('/api/voices/report', { id: v.id }, ['The owner of the world will see it. You no longer hear each other.', 'Владелец мира это увидит. Вы больше не слышите друг друга.']); }, 'warn'),
        this.host.guests() && [btn(tell(['Lead out', 'Вывести']), () => { this.open = null; this.host.out(v.id, false).catch((e: unknown) => this.host.toast(messageOf(e))); }, 'warn'), btn(tell(['Ban', 'Не пускать больше']), () => { this.open = null; this.host.out(v.id, true).catch((e: unknown) => this.host.toast(messageOf(e))); }, 'warn')]));
  }
}
