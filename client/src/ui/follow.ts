import type { PersonDetail } from '../../../shared/api.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { get } from '../net/api.ts';
import type { World } from '../state/world.ts';
import { fill, h, icon } from './dom.ts';
import { inner } from './inner.ts';
import { nm } from './said.ts';
import { ageText, capital, serverText, t, tell } from './words.ts';

export interface FollowHost {
  world: World;
  follow(id: Id | null): void;
  travel(p: Vec3, dist?: number): void;
  record(id: Id): void;
  place(p: Vec3): string;
}

/** Whoever the camera follows, what they are doing, and the short ways to their people and home. */
export class FollowCard {
  root = h('section', { class: 'follow glass', hidden: true });
  private host: FollowHost;
  private id: Id | null = null;
  private detail: PersonDetail | null = null;
  private line = h('small');
  private timer = 0;
  private abort = new AbortController();
  private drawn = '';

  constructor(host: FollowHost) { this.host = host; }

  set(id: Id | null): void {
    if (id === this.id) return;
    this.id = id;
    this.detail = null;
    this.drawn = '';
    this.abort.abort();
    this.abort = new AbortController();
    window.clearInterval(this.timer);
    this.root.hidden = id === null;
    fill(this.root);
    if (!id) return;
    this.draw();
    const read = (): void => { const mine = this.abort.signal; get<PersonDetail>(`/api/keeper/person/${encodeURIComponent(id)}`, mine).then((d) => { if (!mine.aborted) { this.detail = d; this.draw(); } }, () => { /* Animals and strangers have no record. */ }); };
    read();
    this.timer = window.setInterval(() => { if (!document.hidden) read(); }, 12_000);
  }
  relabel(): void { this.drawn = ''; if (this.id) this.draw(); }

  private draw(): void {
    const { host, id, detail: d } = this, v = id ? host.world.people.get(id)?.view : undefined;
    if (!id) return;
    const kin = d ? [...d.partners.map((x) => ({ ...x, tie: t('partner') })), ...d.children.map((x) => ({ ...x, tie: t('child') })), ...d.parents.map((x) => ({ ...x, tie: t('parent') }))].filter((x) => host.world.people.has(x.id)) : [];
    const home = (d as (PersonDetail & { homeAt?: Vec3 }) | null)?.homeAt, key = JSON.stringify([v?.name, d?.age, d?.trade, d?.aim, d?.inner?.longing?.text, kin.map((k) => k.id), home]);
    if (key !== this.drawn) {
      this.drawn = key;
      const b = (label: string, go: () => void, i?: 'heart' | 'home' | 'panel' | 'close', name = label): HTMLElement => h('button', { class: 'btn small', type: 'button', title: name, 'aria-label': name, onclick: go }, i && icon(i), label);
      this.root.setAttribute('aria-label', t('following'));
      fill(this.root,
        h('div', { class: 'who' }, h('b', null, v?.name ? nm(v.name) : capital(t((v?.nonhuman ?? 'somebody')))), d && h('span', null, [ageText(d.age), d.trade && serverText(d.trade)].filter(Boolean).join(', ')), this.line),
        d?.aim && h('p', { class: 'note' }, t('aimLine', { aim: d.aim })),
        d?.inner?.longing && h('p', { class: 'note' }, tell(['Longs: ', 'Мечта: ']), inner(d.inner.longing.text)),
        h('div', { class: 'acts' }, kin.slice(0, 4).map((k) => b(nm(k.name), () => host.follow(k.id), k.tie === t('partner') ? 'heart' : undefined, `${k.tie}: ${nm(k.name)}`)),
          home && b(t('home'), () => host.travel(home, 16), 'home'), d && b(t('record'), () => host.record(id), 'panel'), b(t('letGo'), () => host.follow(null), 'close')));
    }
    this.update();
  }
  /** Called a few times a second. The words follow the person, not the record. */
  update(): void {
    const v = this.id ? this.host.world.people.get(this.id)?.view : undefined;
    if (!v) return;
    const text = [v.doing && serverText(v.doing), this.host.place(v.pos)].filter(Boolean).join(', ');
    if (this.line.textContent !== text) this.line.textContent = text;
  }
}
