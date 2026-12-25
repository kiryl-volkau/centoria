// What somebody has begun with their own hands or at the computer and not finished. It stays with them for days, together with how it last went, so that they can go on where they stopped.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { Step } from '../shared/mind.ts';
import type { Person, Project, Thing } from './state.ts';
import type { World } from './world.ts';
import { ago, dist2 } from './util.ts';

/** One piece of work under way. */
export interface Begun { key: string; /** What it is, to go on after "You began". */ what: string; /** How it last went, as whole sentences. */ last: string; t: number; lastT: number; /** How often they came back to it. */ n: number; /** The file it lies in. */ path?: string; /** The piece it hangs on. */ thing?: Id }

const HELD = 12 * DAY, MOST = 4;
export const underWay = (w: World, p: Person): Begun[] => (p.begun ?? []).filter((b) => w.now - b.lastT < HELD && !(b.thing && (w.thing(b.thing)?.gone ?? true)));

/** Notes that something was begun, or how it went this time. */
export function goesOn(w: World, p: Person, key: string, what: string, last: string, more: { path?: string; thing?: Id } = {}): void {
  if (p.visitor || p.being) return; const l = underWay(w, p), old = l.find((b) => b.key === key);
  if (old) { if (w.now - old.lastT > HOUR) old.n++; Object.assign(old, { what, last, lastT: w.now }, more); } else l.push({ key, what, last, t: w.now, lastT: w.now, n: 1, ...more });
  p.begun = l.sort((a, b) => b.lastT - a.lastT).slice(0, MOST); w.touch(p);
}
/** It is finished, or there is nothing left of it. */
export function done(w: World, p: Person, of: (b: Begun) => boolean): void { if (!p.begun?.some(of)) return; p.begun = p.begun.filter((b) => !of(b)); if (!p.begun.length) p.begun = undefined; w.touch(p); }

/** What they have published out of the folder this file lies in, if it is still there for others to open. */
export const publishedFrom = (w: World, p: Person, path: string): Project | undefined => { const l = path.replace(/^~\//, '').split('/'); return l.length < 2 ? undefined : [...w.store.t.project.values()].find((x) => x.kind === 'app' && x.island === p.island && x.author === p.id && x.name === l[0] && x.status === 'running'); };
export const SINCE = 'Everybody here can open it as you last published it. What you wrote since lies only in your own files.';
const standing = (w: World, p: Person, b: Begun): string => (b.path && /^It is not published/.test(b.last) && publishedFrom(w, p, b.path) ? SINCE : b.last);

/** What they know of it themselves. Nothing here says that it has to be finished. */
export const begunLines = (w: World, p: Person): string[] => underWay(w, p).slice(0, 3).map((b) => `You began ${b.what} ${ago(w.now - b.t)}${b.n > 1 ? `, and went back to it ${b.n - 1 === 1 ? 'once' : b.n - 1 + ' times'}, last ${ago(w.now - b.lastT)}` : ''}. It is not finished. ${standing(w, p, b)}`);

/** A step with pieces that somebody chose of their own accord. What habit does by the rules of a craft is no work of their own. */
export function byHand(w: World, p: Person, s: Step, got: string | undefined): void {
  const id = (x: string | undefined): Id | undefined => (x ? p.handles[x] : undefined), a = w.thing(id(s.target)), b = w.thing(id(s.other)); if (!a) return;
  if (s.verb === 'name') return done(w, p, (x) => !!x.thing && (x.thing === a.id || w.assembly(a.id).some((t: Thing) => t.id === x.thing)));
  if (!['join', 'connect', 'shape', 'cut', 'loosen'].includes(s.verb)) return;
  const whole = w.assembly(a.id), root = p.begun?.find((x) => x.thing && whole.some((t: Thing) => t.id === x.thing))?.thing ?? a.id, names = [...new Set(whole.map((t: Thing) => t.name))].slice(0, 5);
  const what = names.length > 1 ? 'to put something together out of ' + names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : s.verb === 'connect' && b ? `to wire ${a.name} to ${b.name}` : 'to make something out of ' + a.name;
  goesOn(w, p, 'hand:' + root, what, got ? 'Last: ' + got.replace(/\s+/g, ' ').slice(0, 200) : 'It lies where you left it.', { thing: root });
}
/** Work of their own that lies somewhere within a walk. */
export const pieceOfTheirs = (w: World, p: Person, most: number): Thing | undefined => underWay(w, p).flatMap((b) => { const t = b.thing ? w.thing(b.thing) : undefined; return t && !t.gone && !t.held && !t.inside && dist2(w.posOfThing(t), w.at(p)) < most ? [t] : []; })[0];

/** Whether two long words are the same but for one letter. */
const alike = (a: string, b: string): boolean => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 6) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++; return Math.max(a.length, b.length) - i - j <= 1; };
const MACHINE = ['computer', 'computers', 'компьютер', 'компьютера', 'компьютеру', 'компьютером', 'компьютере', 'компьютеры'];
/** Whoever sits at the computer thinks of what they have heard about computers, in either language and also when the word came a little wrong. */
export const deskCues = (all: readonly { cues: string[] }[]): string[] => ['computer', 'компьютер', ...new Set(all.flatMap((m) => m.cues.filter((c) => c.length > 6 && MACHINE.some((x) => alike(c, x)))))].slice(0, 8);
