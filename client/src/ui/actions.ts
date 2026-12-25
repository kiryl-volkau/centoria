import type { VisitorBody, VisitorUse } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import { either, serverText, t, useWord } from './words.ts';
import { deepUse } from './below.ts';

export type Near = VisitorBody['reachable'][number];
export type Held = VisitorBody['held'][number];
/** Speaking is no step of the body. It opens the line to type in. */
export interface Choice { use: VisitorUse | 'say'; target: Id; on?: Id; label: string }

/** What a held thing can be turned to. The server checks the rest and answers in words. */
const SECOND: Partial<Record<VisitorUse, readonly Near['kind'][]>> = {
  give: ['person'], feed: ['person'], chop: ['plant', 'thing'], cut: ['plant', 'thing'], join: ['thing'], cook: ['thing'], harvest: ['plant'], gather: ['plant'],
  plant: ['ground'], dig: ['ground'], fill: ['water', 'thing'], pour: ['thing', 'plant', 'person', 'ground'], fish: ['water'], tend: ['plant', 'person'], use: ['thing', 'plant', 'person', 'door'], lock: ['door', 'thing'], unlock: ['door', 'thing'], put: ['thing', 'ground'],
  read: ['person'], play: ['person'], strike: ['person', 'thing', 'plant'], shoot: ['person', 'thing', 'plant', 'ground'],
};
const TOOL = new Set<VisitorUse>(['chop', 'cut', 'join', 'harvest', 'dig', 'fish', 'tend', 'use', 'lock', 'unlock', 'strike', 'shoot']);
/** Uses of a held thing that make no sense without a second one. */
const NEEDS = new Set<VisitorUse>(['give', 'feed', 'chop', 'join', 'cook', 'plant', 'dig', 'fish', 'lock', 'unlock', 'strike', 'shoot']);

const using = (use: VisitorUse, what: string): string => t(use === 'feed' ? 'feedWhat' : TOOL.has(use) ? 'useWith' : 'useWhat', { use: useWord(use), what: serverText(what) });

/** Everything that can be done with what is faced, the most fitting first. */
export function choices(body: VisitorBody, seen: Near | null, hand: number): Choice[] {
  const out: Choice[] = [], had = new Set<string>();
  const add = (c: Choice): void => { const k = `${c.use}|${c.target}|${c.on ?? ''}`; if (!had.has(k)) { had.add(k); out.push(c); } };
  if (!seen) return out;
  // A wild creature is neither greeted nor handed anything but food.
  const wild = seen.kind === 'person' && !seen.uses.includes('wave') && !seen.uses.includes('support');
  if (seen.kind === 'person' && body.canSpeak && !wild) add({ use: 'say', target: seen.ref, label: t('talkTo') });
  // Whoever sits at a computer hides its screen.
  if (seen.kind === 'person' && body.desk?.who === seen.ref) add({ use: 'watch', target: seen.ref, label: useWord('watch') });
  const held = body.held.length ? [...body.held.slice(hand), ...body.held.slice(0, hand)] : [], paired = new Set<VisitorUse>();
  if (!/^dv[:_]/.test(seen.ref)) for (const [i, h] of held.entries()) for (const use of h.uses) {
    if (wild && (use === 'give' || use === 'read' || use === 'play' || use === 'tend' || use === 'pour' || use === 'feed' && !seen.uses.includes('feed'))) continue;
    const ask = use !== 'put' && use !== 'read' && use !== 'play' && use !== 'use' || seen.uses.includes(use) || (use === 'put' && seen.kind === 'thing' && i === 0);
    if (ask && SECOND[use]?.includes(seen.kind)) { paired.add(use); add({ use, target: h.ref, on: seen.ref, label: using(use, h.what) }); }
  }
  for (const use of seen.uses) {
    if (paired.has(use)) continue;
    const deep = use === 'use' || seen.ref.startsWith('dv:') ? deepUse(seen.ref, seen.what) : undefined; if (deep === null) continue; if (deep) { add({ use, target: seen.ref, label: either(deep) }); continue; }
    // Handing something over needs something in the hands.
    if (use === 'give' || use === 'feed') { for (const h of held) add({ use, target: h.ref, on: seen.ref, label: using(use, h.what) }); continue; }
    add({ use, target: seen.ref, label: seen.ref === 'border' ? t('goOver') : use === 'sit' && seen.what === 'the computer' ? t('deskSit') : useWord(use) });
  }
  // Nobody gives away or puts down by accident: the first key does it only when that is the plain meaning.
  const loose = (c: Choice): boolean => c.on !== undefined && (c.use === 'put' || (c.use === 'give' && !held.find((h) => h.ref === c.target)?.uses.includes('eat')));
  // Nor does anybody strike by accident: that is always the last of the choices.
  const harms = (c: Choice): boolean => c.use === 'strike' || c.use === 'shoot';
  const calm = out.filter((c) => !harms(c)), first = calm.filter((c) => !loose(c)), rest = calm.filter(loose);
  return [...first.slice(0, 1), ...rest, ...first.slice(1), ...out.filter(harms)];
}
/** What a held thing allows by itself. */
export function alone(h: Held): Choice[] {
  const out = h.uses.filter((u) => !NEEDS.has(u) && u !== 'put').map((use) => ({ use, target: h.ref, label: useWord(use) }));
  out.push({ use: 'put', target: h.ref, label: useWord('put') });
  return out;
}
/** What needs nothing but the body and the ground under it. */
export function self(body: VisitorBody): Choice[] {
  return body.reachable.filter((r) => r.kind === 'self' || r.kind === 'ground').flatMap((r) => r.uses.map((use) => { const deep = r.ref.startsWith('dv:') ? deepUse(r.ref, r.what) : undefined; return { use, target: r.ref, label: deep ? either(deep) : useWord(use) }; }));
}
