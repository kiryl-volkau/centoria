import type { SessionInfo } from '../../../shared/api.ts';
import { messageOf, post } from '../net/api.ts';
import { h, svg } from './dom.ts';
import { t } from './words.ts';

export function hills(): SVGElement {
  const p = (d: string, fill: string): SVGElement => svg('path', { d, fill });
  return svg('svg', { viewBox: '0 0 1200 800', preserveAspectRatio: 'xMidYMax slice', class: 'hills', 'aria-hidden': 'true' },
    svg('circle', { cx: 860, cy: 330, r: 46, fill: '#f8dfa4' }),
    p('M0 455l150-55 120 34 140-62 170 66 130-26 150 44 340-20v380H0z', '#4c7f7c'), p('M0 520l220-74 160 52 190-38 150 58 480 0v300H0z', '#2f5f58'),
    p('M0 800V600l130-70 210 62 180-32 240 84 440 34v122z', '#29463b'),
    p('M196 566v-150h50v150zM186 418l35-56 35 56z', '#1f3330'), p('M210 440h22v26h-22z', '#e9b765'), p('M270 572v-50l46-26 46 26v50z', '#22382f'), p('M308 540h16v14h-16z', '#e9b765'),
    ...[[60, 1.1], [104, 0.8], [430, 1], [486, 1.3], [540, 0.9], [980, 1.4], [1050, 1], [1120, 1.5]].map(([x, k]) => p(`M${x} ${680 - 150 * k}l${34 * k} ${70 * k}h${-14 * k}l${26 * k} ${60 * k}H${x - 46 * k}l${26 * k} ${-60 * k}h${-14 * k}z`, '#1b2f2b')));
}

/** The whole window before the world: sign in, or claim a new installation once. */
export function entry(host: HTMLElement, info: SessionInfo, done: (s: SessionInfo) => void): () => void {
  const setup = info.needsSetup;
  const fault = h('p', { class: 'fault', role: 'alert' });
  const field = (label: string, name: string, attrs: Record<string, unknown>, hint?: string): HTMLLabelElement =>
    h('label', { class: 'field' }, h('span', null, label), h('input', { name, required: true, ...attrs }), hint && h('div', { class: 'hint' }, hint));
  const go = h('button', { class: 'btn primary', type: 'submit' }, t(setup ? 'createKeeper' : 'signInGo'));
  const form = h('form', {
    class: 'glass', 'aria-labelledby': 'entry-title', onsubmit: (e: Event) => {
      e.preventDefault();
      const d = new FormData(form), v = (k: string): string => String(d.get(k) ?? '');
      if (setup && v('password') !== v('again')) { fault.textContent = t('passwordsDiffer'); return; }
      go.disabled = true;
      fault.textContent = '';
      post<SessionInfo>(setup ? '/api/setup' : '/api/login', setup ? { code: v('code').trim(), username: v('username').trim(), password: v('password') } : { username: v('username').trim(), password: v('password') })
        .then((s) => done(s), (x: unknown) => { fault.textContent = messageOf(x); })
        .finally(() => { go.disabled = false; });
    },
  },
  h('h1', { id: 'entry-title' }, 'Centoria'),
  h('p', null, t(setup ? 'setupIntro' : 'signInIntro')),
  setup && field(t('setupCode'), 'code', { autocomplete: 'one-time-code', spellcheck: 'false', autocapitalize: 'none' }),
  field(t('username'), 'username', { autocomplete: 'username', spellcheck: 'false', autocapitalize: 'none' }),
  field(t('password'), 'password', { type: 'password', autocomplete: setup ? 'new-password' : 'current-password' }),
  setup && field(t('passwordAgain'), 'again', { type: 'password', autocomplete: 'new-password' }),
  fault, go);
  const root = h('main', { class: 'entry' }, hills(), form);
  host.appendChild(root);
  form.querySelector('input')?.focus();
  return () => root.remove();
}
