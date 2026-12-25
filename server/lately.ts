// What somebody last did by their own choice, in plain words, so that nobody takes the same step again as if it were the first time.
import { HOUR } from '../shared/units.ts';
import type { Step } from '../shared/mind.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { ago } from './util.ts';

const SPAN = 3 * HOUR, KEPT = 8;
/** Steps with a plain past form. What is done at a computer is told beside the screen, and small movements are not worth a word. */
const PAST: Partial<Record<Step['verb'], string>> = { read: 'read', write: 'wrote on', copy: 'copied', give: 'gave away', feed: 'fed', embrace: 'embraced', support: 'tended', play: 'played with', sing: 'sang', eat: 'ate', cook: 'cooked', tend: 'tended', clean: 'cleaned', repair: 'mended', kindle: 'lit', douse: 'put out', look: 'looked at', rest: 'rested', wait: 'waited', gather: 'gathered', harvest: 'harvested', plant: 'sowed', bury: 'buried', carry: 'carried', strike: 'struck at', propose: 'made an offer to', show_how: 'taught', open: 'opened', close: 'closed', follow: 'kept near', go: 'went to', gesture: 'made a sign to' };

/** Notes a finished step and what came of it. The same thing done again raises its count. */
export function did(w: World, p: Person, s: Step, got?: string): void {
  if (p.visitor || p.being) return; const id = s.target ? p.handles[s.target] : undefined, q = w.person(id), t = w.thing(id), what = q ? w.nameFor(p, q) : t ? t.name : id ? (w.store.t.structure.has(id) ? w.structureName(w.store.t.structure.get(id)!, p) : p.places.find((x) => x.id === id)?.name ?? '') : ''; let text: string | undefined;
  if (s.verb === 'say') text = 'you ' + (s.manner === 'whisper' ? 'whispered' : s.manner === 'shout' ? 'shouted' : 'spoke') + (q ? ' to ' + what : '') + (q?.asleep ? ', who was asleep and heard nothing' : '');
  else if (s.verb === 'work') { if (s.manner) text = 'you took up ' + s.manner; }
  else { const past = PAST[s.verb]; if (past) text = 'you ' + (what || !/ (?:on|at|to|with|away|near)$/.test(past) ? past + (what ? ' ' + what : '') : past.replace(/ \S+$/, '')); if (s.verb === 'go') { const by = s.manner === 'lead' ? w.person(p.handles[s.other ?? '']) : undefined; text = !what || got && !got.startsWith('You are') ? undefined : by ? 'you walked with ' + w.nameFor(p, by) + ' to ' + what : text; } }
  if (!text) return; const l = (p.did ?? []).filter((x) => w.now - x.t < SPAN), old = l.find((x) => x.what === text); if (old) { old.n++; old.t = w.now; } else l.push({ t: w.now, what: text, n: 1 });
  p.did = l.sort((a, b) => a.t - b.t).slice(-KEPT); w.touch(p);
}
/** The last few of them in one line, the newest first. */
export function lately(w: World, p: Person): string[] {
  const l = (p.did ?? []).filter((x) => w.now - x.t < SPAN).slice(-4).reverse(); return l.length ? ['What you did last: ' + l.map((x) => `${x.what} (${x.n > 1 ? x.n + ' times, last ' : ''}${ago(w.now - x.t)})`).join('; ') + '.'] : [];
}

/** What a plan consists of, without the words, which change where nothing else does. */
const keys = (p: Person, steps: Step[]): string[] => steps.map((s) => [s.verb, (s.target && p.handles[s.target]) ?? '', (s.other && p.handles[s.other]) ?? '', s.verb === 'say' ? '' : s.manner ?? '', s.label ?? ''].join(' '));
/** Counts how often in a row somebody chose nothing but what they had just chosen, although nobody spoke to them in between. The next thought then waits longer each time, and meanwhile the day goes on. */
export function again(p: Person, steps: Step[], since: number | undefined): number {
  const r = p.routine!, now = keys(p, steps), had = new Set((r.chose ?? []).flatMap((x) => x.split('|'))), told = since === undefined || p.heard.some((h) => h.toMe && h.from !== p.id && h.t > since);
  r.again = !told && !p.screen && now.length > 0 && now.every((k) => had.has(k)) ? (r.again ?? 0) + 1 : 0; if (now.length) r.chose = [...(r.chose ?? []), now.join('|')].slice(-3); return r.again;
}
/** Times over the ordinary pause between two thoughts. */
export const pause = (r: { again?: number }): number => 2 ** Math.min(5, r.again ?? 0);
