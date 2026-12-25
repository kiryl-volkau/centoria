import { hairTone, skinTone } from '../people/body.ts';
import { hex, mix, type RGB } from '../gfx/geo.ts';
import type { Look } from '../../../shared/scene.ts';
import { shapeOf } from '../../../shared/races.ts';
import { ripeness } from '../../../shared/races.ts';

export type Child = Node | string | number | null | undefined | false | readonly Child[];
type Attrs = Record<string, unknown>;

function add(parent: Node, c: Child): void {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) { for (const x of c as readonly Child[]) add(parent, x); return; }
  parent.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
}

/** Builds an element. Strings become text nodes, never markup, because much of the text comes from the world. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else if (k === 'value' && 'value' in e) (e as unknown as HTMLInputElement).value = String(v);
    else if (k === 'checked') (e as unknown as HTMLInputElement).checked = v === true;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, children);
  return e;
}
export function fill(e: Element, ...children: Child[]): void { e.replaceChildren(); add(e, children); }

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, attrs: Record<string, string | number>, ...children: Node[]): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const c of children) e.appendChild(c);
  return e;
}

const ICONS = {
  play: 'M7 4.5v15l12-7.5z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', close: 'M6 6l12 12M18 6L6 18', back: 'M14.5 5.5L8 12l6.5 6.5',
  panel: 'M4 5h16v14H4zM14.5 5v14', sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11', mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  pin: 'M12 21s6.5-6 6.5-11a6.5 6.5 0 10-13 0c0 5 6.5 11 6.5 11zM12 12.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z', eye: 'M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 100-5.6 2.8 2.8 0 000 5.6z',
  words: 'M4 5.500h16v10.500H10.500L6.500 19.500V16H4zM8 9.200h8M8 12.400h5', person: 'M12 11.200a3.600 3.600 0 100-7.200 3.600 3.600 0 000 7.200zM5 20c.6-4 3.200-6 7-6s6.400 2 7 6', thing: 'M12 3.500l7.500 4.200v8.600L12 20.500l-7.500-4.200V7.700zM4.500 7.700L12 12l7.500-4.300M12 12v8.500', door: 'M6.500 20.500v-17h11v17M4 20.500h16M14 12v1.200',
  plant: 'M12 20.500V11M12 13c-4.500 0-6.500-2.500-6.500-6.500 4.500 0 6.500 2.500 6.500 6.500zM12 11c0-4 2-6.500 6.500-6.500 0 4-2 6.500-6.500 6.500z', water: 'M12 3.500c3.500 4.500 5.500 7.300 5.500 10.200a5.500 5.500 0 11-11 0C6.500 10.800 8.500 8 12 3.500z', ground: 'M3 16.500c3-3 6-3 9 0s6 3 9 0M3 11c3-3 6-3 9 0s6 3 9 0', self: 'M12 11.200a3.600 3.600 0 100-7.200 3.600 3.600 0 000 7.200zM5 20c.6-4 3.200-6 7-6s6.400 2 7 6',
  home: 'M4 11l8-7 8 7M6.500 9.500V20h11V9.500', heart: 'M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0112 7.300 4.200 4.200 0 0119.500 10c0 5.400-7.500 10-7.500 10z', expand: 'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6', gear: 'M5 7h9M18 7h1M5 17h1M10 17h9M14 4.500v5M6.500 14.500v5',
  walk: 'M13 5.2a1.6 1.6 0 100-3.2 1.6 1.6 0 000 3.2zM12.4 7.5L10 13l3 2.6L14 22M10 13l-2.4 9M12.4 7.5L8 9.6 7.2 13M12.4 7.5l2 3.6 3.2 1', mic: 'M12 14.5a3 3 0 003-3V6a3 3 0 10-6 0v5.5a3 3 0 003 3zM6 11.5a6 6 0 0012 0M12 17.5V21',
} as const;
export function icon(name: keyof typeof ICONS): SVGElement {
  const solid = name === 'play' || name === 'pause';
  return svg('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: ICONS[name], fill: solid ? 'currentColor' : 'none', stroke: solid ? 'none' : 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}

const css = (c: RGB): string => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const safe = (c: string): RGB => (/^#[0-9a-f]{6}$/i.test(c) ? hex(c) : hex('#8f9193'));

/** What a semblance makes of a face: other colours, another head in its place, and what stands behind and before it. */
export interface Mien { skin: RGB; hair: RGB; cloth?: RGB; eyes?: { tone: string; white: string; slit: boolean; none: boolean; glow: boolean }; bald?: boolean; /** Colour of a brow and fringe under hair of its own. */ lock?: string; head?: SVGElement[]; marks?: SVGElement[]; behind?: SVGElement[]; front?: SVGElement[]; /** Horns or a crown need room above. */ high?: boolean }
/** Set by the page once it can ask for semblances. */
export const miens: { /** What others see of them, in words. */ words?: (guise: readonly string[]) => Promise<string>; of?: (guise: readonly string[], born: { skin: RGB; hair: RGB; cloth: RGB; trim: RGB }) => Promise<Mien | null> } = {};

/** Small drawn likeness from the same traits as the figure in the world. */
export function portrait(look: Look, years: number, size = 56, faded = false, guise?: readonly string[]): SVGElement {
  const e = svg('svg', { viewBox: '0 0 64 64', width: size, height: size, 'aria-hidden': 'true', focusable: 'false', class: faded ? 'portrait faded' : 'portrait' }, ...face(look, years));
  if (guise?.length) void miens.of?.(guise, { skin: skinTone(look), hair: hairTone(look, ripeness(look.blood, years) >= 58 ? 'elder' : 'adult'), cloth: safe(look.garment[0]), trim: safe(look.garment[1]) }).then((m) => { if (m) e.replaceChildren(...face(look, years, m)); }).catch(() => { /* The plain face stays. */ });
  return e;
}
function face(look: Look, years: number, m?: Mien): SVGElement[] {
  const age = ripeness(look.blood, years);
  const skin = m?.skin ?? skinTone(look), hair = m?.hair ?? hairTone(look, age >= 58 ? 'elder' : 'adult'), dark = css(mix(hair, hex('#1c1512'), 0.35)), hc = css(hair), sc = css(skin);
  const s = ((Math.floor(look.hairStyle) % 8) + 8) % 8, p = (d: string, fill: string): SVGElement => svg('path', { d, fill });
  const kin = shapeOf(look.blood), adult = age >= 16;
  const back = [
    '', 'M13 26c-3 16 0 22 3 24h32c3-2 6-8 3-24z', 'M25 10a7 7 0 1114 0z', 'M13 26c-4 22-3 34-1 38h40c2-4 3-16-1-38z', 'M44 22c14 4 12 26 6 36-1-12-3-20-8-26z',
    'M14 28c-4 14-5 24-3 32l6-1c-1-10 0-20 1-28zM50 28c4 14 5 24 3 32l-6-1c1-10 0-20-1-28z', '', 'M9 26a23 19 0 1146 0c1 8-3 14-7 15H16c-4-1-8-7-7-15z',
  ][s];
  const front = [
    'M14 30c-1-14 6-22 18-22s19 8 18 22l-4-9-4 4-5-7-5 6-5-5-5 6-4-3z', 'M14 32c-2-16 6-23 18-23s20 7 18 23l-3-8c-8 1-22 1-30 0z', 'M14 29c0-14 7-20 18-20s18 6 18 20c-4-8-9-10-15-10-8 0-15 2-21 10z', 'M14 33c-1-16 6-24 18-24s19 8 18 24c-2-9-7-13-15-15-6 6-15 8-21 15z',
    'M14 29c0-14 7-20 18-20s18 6 18 20c-3-8-7-11-12-11-9 1-17 3-24 11z', 'M14 31c0-15 7-22 18-22s18 7 18 22c-2-7-7-12-18-14-11 2-16 7-18 14z', 'M18 22c1-13 8-17 16-16 8 0 13 6 12 16-5-5-9-6-14-5-6 0-10 2-14 5z', 'M13 28c0-14 8-20 19-20s19 6 19 20c-3-3-4-6-7-6-3 1-5-3-8-2-3 0-5 2-8 0-3-1-4 3-7 3-4 0-5 3-8 5z',
  ][s];
  const eye = css(mix(hex('#2a1e18'), hex('#4c7a80'), look.eyeHue * 0.6));
  const ground = svg('rect', { width: 64, height: 64, rx: 12, fill: css(mix(safe(look.garment[1]), hex('#172629'), m ? 0.72 : 0.55)) }), chest = p('M10 66c1-12 9-16 22-16s21 4 22 16z', css(m?.cloth ?? safe(look.garment[0])));
  const framed = (l: SVGElement[]): SVGElement[] => [ground, ...(m?.high ? [svg('g', { transform: 'translate(5.500 11) scale(0.83)' }, ...l)] : l)];
  if (m?.head) return framed([...(m.behind ?? []), chest, ...m.head, ...(m.front ?? [])]);
  const kids: SVGElement[] = [
    ...(m?.behind ?? []), ...(back && !m?.bald ? [p(back, dark)] : []),
    chest, p('M27 44h10v8c-2 4-8 4-10 0z', css(mix(skin, hex('#5a2f22'), 0.22))),
    ...(kin.ear > 0.03 ? [-1, 1].map((e) => { const x = 32 + e * 15, l = 26 * kin.ear, up = l * Math.sin(kin.earUp * 1.25), out = l * Math.cos(kin.earUp * 1.25); return p(`M${x} 27L${x + e * out} ${31 - up}L${x} 37z`, sc); }) : []),
    p(kin.jaw === 1 ? 'M16 28c0-12 6-17 16-17s16 5 16 17c0 11-7 20-16 20s-16-9-16-20z' : `M16 28c0-12 6-17 16-17s16 5 16 17c0 ${6 + 5 * kin.jaw} ${-7 / kin.jaw ** 3} 20-16 20s-16-${29 - (6 + 5 * kin.jaw) - 9}-16-20z`, sc),
    ...(kin.brow > 0.05 && adult ? [svg('path', { d: 'M19 27.500q6-3.400 11-0.400M34 27.100q5-3 11 0.400', stroke: css(mix(skin, hex('#2a1c14'), 0.28)), 'stroke-width': 3 * kin.brow, fill: 'none', 'stroke-linecap': 'round' })] : []),
    ...(look.beard > 0.2 && adult && kin.beard > 1.4 ? [p('M17 33c2 4 6 4 9 4h12c3 0 7 0 9-4 2 14-4 24-9 30h-12c-5-6-11-16-9-30z', hc)] : []),
    ...(look.beard * Math.min(1, kin.beard) > 0.2 && adult ? [p('M17 33c2 4 6 4 9 4h12c3 0 7 0 9-4 0 11-6 18-15 18s-15-7-15-18z', hc), svg('path', { d: 'M29 42q3 2 6 0', stroke: css(mix(skin, hex('#5a1f22'), 0.7)), 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' })] : [svg('path', { d: 'M28.500 41.500q3.500 2.600 7 0', stroke: css(mix(skin, hex('#6a2320'), 0.65)), 'stroke-width': 1.5, fill: 'none', 'stroke-linecap': 'round' })]),
    ...(m?.marks ?? []),
    ...[24.5, 39.5].flatMap((x) => [...(m?.eyes?.glow ? [svg('ellipse', { cx: x, cy: 31.5, rx: 6.4, ry: 6.8, fill: m.eyes.tone, opacity: 0.3 })] : []), svg('ellipse', { cx: x, cy: 31.5, rx: 3.6, ry: 4.4, fill: m?.eyes?.white ?? '#fbf7ee' }), svg('ellipse', { cx: x, cy: 32, rx: 2.5, ry: 3.6, fill: m?.eyes?.tone ?? eye }), m?.eyes?.slit ? svg('ellipse', { cx: x, cy: 32, rx: 0.7, ry: 3, fill: '#120a0c' }) : svg('circle', { cx: x + 0.9, cy: 30.4, r: 0.95, fill: '#fff', opacity: m?.eyes?.none ? 0 : 1 }), svg('path', { d: `M${x - 4} 29.200q4-4.200 8 0`, stroke: dark, 'stroke-width': 1.6, fill: 'none', 'stroke-linecap': 'round' })]),
    ...(kin.tusk > 0.02 && adult ? [p(`M26.500 43l${1.4} ${-60 * kin.tusk} ${1.8} ${60 * kin.tusk}zM34.300 43l1.800 ${-60 * kin.tusk} 1.400 ${60 * kin.tusk}z`, '#efe6cd')] : []),
    ...(m?.bald && !m.lock ? [] : [p(front, m?.lock ?? hc)]), ...(m?.front ?? []),
  ];
  return framed(kids);
}
