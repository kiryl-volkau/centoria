// What this window looks through and is held in: a phone, a tablet or a computer, what its browser can do, and how the page stays in it.
import type { Quality } from '../settings.ts';
import type { Pair } from './words.ts';

export type Kind = 'phone' | 'pad' | 'desk';
const fingers = window.matchMedia('(pointer: coarse)').matches;
export const KIND: Kind = !fingers ? 'desk' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'pad';
/** Every browser of an iPhone or iPad is Safari inside, and a tablet says that it is a Mac. */
export const APPLE = fingers && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
/** The picture somebody begins with. A phone has the smallest memory and loses the whole page when that runs out. */
export const BEGINS: Record<Kind, Quality> = { phone: 'low', pad: 'medium', desk: 'high' };

/** What this browser cannot do for the world. Asked before anybody registers. */
export function lacks(): { stop?: Pair; notes: Pair[] } {
  const c = document.createElement('canvas').getContext('webgl2'), notes: Pair[] = [];
  if (!c) return { stop: ['This browser cannot draw the world: it has no 3D graphics (WebGL 2). Open the link in another browser or on another device before you register. Safari, Chrome and Firefox of the last three years can do it.', 'Этот браузер не сможет нарисовать мир: в нём нет трёхмерной графики (WebGL 2). Прежде чем регистрироваться, откройте ссылку в другом браузере или на другом устройстве. Подойдут Safari, Chrome и Firefox последних трёх лет.'], notes };
  c.getExtension('WEBGL_lose_context')?.loseContext();
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined' || typeof AudioWorkletNode === 'undefined') notes.push(['This browser gives the page no microphone. You will hear everybody and can type what you say. To speak, open the link in Safari, Chrome or Firefox itself and not inside another app.', 'Этот браузер не даёт странице микрофон. Вы будете всех слышать, а говорить сможете только текстом. Чтобы говорить голосом, откройте ссылку в самом Safari, Chrome или Firefox, а не внутри другого приложения.']);
  return { notes };
}

const writes = (e: Element | null): boolean => e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement || (e instanceof HTMLInputElement && !['checkbox', 'range', 'button', 'submit'].includes(e.type));
/** The keyboard of a phone lies over the page, and the browser pushes the page up under it. --kb is how much is covered. */
export function fit(ui: HTMLElement): void {
  const v = window.visualViewport;
  if (!v || !fingers) return;
  const settle = (): void => {
    // Reckoned on the page: Safari counts one and the same push in the scrolling and in the offset of the window.
    const up = v.scale < 1.02 && document.documentElement.clientHeight - v.height > 80 && writes(document.activeElement);
    const under = ui.getBoundingClientRect().bottom + window.scrollY - v.pageTop - v.height;
    ui.style.setProperty('--kb', (up ? Math.max(0, Math.round(under)) : 0) + 'px');
    ui.classList.toggle('keyboard', up);
    // Safari leaves the page where it pushed it, and the buttons at the top are gone.
    if (!writes(document.activeElement) && (window.scrollY || window.scrollX)) window.scrollTo(0, 0);
  };
  v.addEventListener('resize', settle);
  v.addEventListener('scroll', settle);
  document.addEventListener('focusout', () => window.setTimeout(settle, 60));
  document.addEventListener('focusin', () => window.setTimeout(settle, 60));
  // Two thumbs on the glass are walking and looking. They do not enlarge the page.
  document.addEventListener('gesturestart', (e) => { if (!document.querySelector('.entry')) e.preventDefault(); });
}

let lock: { release(): Promise<void> } | null = null, wanted = false;
const hold = (): void => { const w = (navigator as { wakeLock?: { request(kind: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock; if (wanted && !document.hidden) void w?.request('screen').then((l) => { lock = l; if (!wanted) void l.release(); }, () => { /* Refused when the battery is low. */ }); };
/** Whoever only listens touches nothing. The screen of a phone must not go dark meanwhile. */
export function awake(on: boolean): void { wanted = on && fingers; if (wanted) hold(); else { void lock?.release().catch(() => {}); lock = null; } }
document.addEventListener('visibilitychange', hold);
