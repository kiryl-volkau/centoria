import { h, icon, type Child } from './dom.ts';
import { t } from './words.ts';

const FOCUS = 'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex="0"]';

/** One page over the world. Escape and close end it the same way, and the keyboard goes back to where it was. A firm one is not ended by a click beside it. */
export function openLayer(cls: string, label: string, build: (close: () => void) => Child, done?: () => void, firm = false): () => void {
  const before = document.activeElement as HTMLElement | null;
  let open = true;
  const close = (): void => {
    if (!open) return;
    open = false;
    root.remove();
    if (before?.isConnected) before.focus({ preventScroll: true }); else document.getElementById('world')?.focus({ preventScroll: true });
    done?.();
  };
  const root = h('div', { class: cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': label, 'data-layer': true, onclick: (e: Event) => { if (!firm && e.target === root && !root.querySelector('textarea')?.value) close(); } });
  root.addEventListener('dismiss', close);
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const all = [...root.querySelectorAll<HTMLElement>(FOCUS)].filter((x) => x.offsetParent !== null), first = all[0], last = all[all.length - 1];
    if (!first) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  const add = (c: Child): void => { if (Array.isArray(c)) { for (const x of c as readonly Child[]) add(x); } else if (c instanceof Node) root.appendChild(c); };
  add(build(close));
  // A finger has no Escape, and on a phone nothing is left beside a page to touch.
  const touched = document.querySelector('#ui.touching') !== null;
  if (touched && cls !== 'deskpage' && !root.querySelector('[aria-label^="Close"], [aria-label^="Закрыть"]')) add(h('button', { class: 'btn icon shut', type: 'button', 'aria-label': t('close'), onclick: () => root.dispatchEvent(new Event('dismiss')) }, icon('close')));
  document.getElementById('ui')?.appendChild(root);
  // The list of deeds is read first. Its search would bring up the keyboard over it.
  (root.querySelector<HTMLElement>(touched && cls === 'deedpage' ? '.shut' : '[data-first]') ?? root.querySelector<HTMLElement>(FOCUS))?.focus({ preventScroll: true });
  return close;
}
export const layerOpen = (): boolean => document.querySelector('#ui > [data-layer]') !== null;
/** Ends the topmost page. False when there is none. */
export function dismiss(): boolean {
  const all = document.querySelectorAll('#ui > [data-layer]'), top = all[all.length - 1];
  top?.dispatchEvent(new Event('dismiss'));
  return top !== undefined;
}
export function dismissAll(): void { for (let i = 0; i < 20 && dismiss(); i++); }
