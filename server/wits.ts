// The mind somebody is born with, and what of it shows without any model. Nobody in the world knows of such a thing: they notice only that somebody
// is quick or slow, hasty or thorough. A head is one thing, and deft hands, a warm heart and sound sense are others, drawn apart from it.
import { HOUR, MINUTE, type Id } from '../shared/units.ts';
import { CARE_SHARES, SHARES, type Care, type Kind } from '../shared/wits.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, readConfig } from './config.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { part } from './parts.ts';
import { chance, clamp } from './util.ts';

export const WITS = part('wits', 'CENTORIA_WITS');
export interface Wit {
  kind: Kind; care: Care; /** As they were born, where the operator changed it. */ born?: { kind: Kind; care: Care };
  /** What stands behind the two, in standard deviations. Children take after this and never after what the operator changed. */
  x: number; y: number;
  /** 0 to 1 each. */
  hand: number; heart: number; sense: number;
}
/** Kept with the world. used: how many thoughts there were by kind and thoroughness, and what they really cost together. */
export interface WitsMeta { shares: number[]; care: number[]; used?: Record<string, { n: number; units: number }>; /** What such a thought cost of late, by which the next one is judged. */ lately?: Record<string, number> }
export const witOf = (p: Person | undefined): Wit | undefined => (WITS.on ? p?.wit : undefined);

// ------------------------------------------------------------ the draw
/** The share of people who lie below x. */
export function below(x: number): number { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804 * Math.exp((-x * x) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - d : d; }
const bell = (...key: (string | number)[]): number => Math.sqrt(-2 * Math.log(1 - chance(...key, 'a') * 0.999999)) * Math.cos(2 * Math.PI * chance(...key, 'b'));
/** Which part of the shares somebody falls into who stands above so many others. */
const among = (shares: readonly number[], at: number): number => { const sum = shares.reduce((a, b) => a + b, 0) || 1; let n = 0; for (let i = 0; i < shares.length; i++) { n += shares[i]! / sum; if (at < n) return i; } return Math.max(0, shares.findLastIndex((s) => s > 0)); };
/** How the peoples lean, in standard deviations. Small enough that every kind is born everywhere. */
const LEAN: Record<string, readonly [head: number, care: number]> = { elf: [0.25, 0.12], dwarf: [0, 0.2], orc: [-0.25, -0.2] };
const lean = (p: Person, i: 0 | 1): number => Object.entries(p.look.blood ?? {}).reduce((n, [k, v]) => n + (LEAN[k]?.[i] ?? 0) * v, 0);
/** How strongly a child takes after the middle of its parents. What is left is chance, just so much that the shares stay the same from one generation to the next. */
const KIN = 0.6;
function drawn(seed: string, id: Id, what: string, up: number[]): number {
  const z = bell(seed, id, what); if (!up.length) return z; const mean = up.reduce((a, b) => a + b, 0) / up.length;
  return KIN * mean + Math.sqrt(1 - (KIN * KIN) / up.length) * z;
}
/** The mind of somebody new, from the seed, their people and their parents. The same question always has the same answer. */
export function drawWit(seed: string, p: Pick<Person, 'id' | 'look'>, parents: readonly (Wit | undefined)[], m: Pick<WitsMeta, 'shares' | 'care'>): Wit {
  const up = parents.filter((q): q is Wit => !!q), x = drawn(seed, p.id, 'head', up.map((q) => q.x)), y = drawn(seed, p.id, 'care', up.map((q) => q.y));
  // The other sides lean a hair the other way, so a plain head is a little more often good for something else.
  const side = (k: string): number => below(0.98 * bell(seed, p.id, k) - 0.15 * x);
  return { kind: among(m.shares, below(x + lean(p as Person, 0))) as Kind, care: among(m.care, below(y + lean(p as Person, 1))) as Care, x, y, hand: side('hand'), heart: side('heart'), sense: side('sense') };
}
/** The shares the settings of a new world ask for. */
function chosen(): WitsMeta { const c = existsSync(join(dataDir(), 'config.json')) ? readConfig().wits : undefined, some = (l: readonly number[] | undefined, or: readonly number[]): number[] => (l?.some((n) => n > 0) ? [...l] : [...or]); return { shares: some(c?.shares, SHARES), care: some(c?.care, CARE_SHARES) }; }
const owns = (p: Person): boolean => !p.being && !p.visitor && !p.player && !p.shade;
/** Everybody who has none yet gets one, parents before their children. Whoever comes in person thinks for themselves. */
export function settleWits(w: World, anew = false): void {
  if (!WITS.on) return; const m = (w.store.meta.wits ??= chosen()), done = new Set<Id>();
  const give = (p: Person | undefined): Wit | undefined => { if (!p || !owns(p)) return undefined; if (p.wit && !anew || done.has(p.id)) return p.wit; done.add(p.id); p.wit = drawWit(w.seed, p, p.parents.map((id) => give(w.store.t.person.get(id))), m); w.touch(p); return p.wit; };
  for (const p of w.store.t.person.values()) give(p);
}
/** A child is born with one. */
export function bornWith(w: World, p: Person): void { const m = w.store.meta.wits; if (WITS.on && m && owns(p)) p.wit = drawWit(w.seed, p, p.parents.map((id) => w.store.t.person.get(id)?.wit), m); }
/** Whether anything has happened yet that somebody could have thought about. */
export const unlived = (w: World): boolean => w.now < MINUTE && !w.store.meta.usage.decisions;
/** The operator chooses how the shares are for whoever is born from now on, and for everybody in a world that has not begun. */
export function setShares(w: World, shares: number[], care: number[]): void { const m = w.store.meta.wits; if (!WITS.on || !m) return; m.shares = shares; m.care = care; if (unlived(w)) settleWits(w, true); }
export function changeWit(p: Person, kind: Kind, care: Care): void { const x = p.wit; if (!x) return; const born = x.born ?? { kind: x.kind, care: x.care }; x.kind = kind; x.care = care; if (born.kind === kind && born.care === care) delete x.born; else x.born = born; }

// ------------------------------------------------------------ what shows without a model
/** Work of the head. Everything else is work of the hands. */
const HEAD = /writing|computing|reckoning|measuring|wiring|care|teaching|moving the air|moving warmth|drawing things together|giving back sounds/;
/** How fast somebody learns it. 1 is what everybody had before there were kinds. */
export function quickOf(p: Person, skill: string): number { const x = witOf(p); if (!x) return 1; const head = [1, 1.25, 1.6, 2.1][x.kind]!; return (HEAD.test(skill) ? head : (1 + (head - 1) * 0.25) * (0.75 + 0.5 * x.hand)) * [0.92, 1, 1.1][x.care]!; }
/** How far it can go at all. Everybody can become a master of something. */
export function topOf(p: Person, skill: string): number { const x = witOf(p); return x ? clamp((HEAD.test(skill) ? [0.8, 0.88, 0.95, 1][x.kind]! : 0.8 + 0.2 * x.hand) + [-0.03, 0, 0.04][x.care]!, 0, 1) : 1; }
/** How much more often something new comes to them. */
export const findsOf = (p: Person): number => [1, 1.6, 2.6, 4][witOf(p)?.kind ?? 0]!;
/** How much stays in memory, and how long. */
export const keepsOf = (p: Person | undefined): number => [1, 1.15, 1.35, 1.6][witOf(p)?.kind ?? 0]!;
/** The part of what others miss that they still catch. */
export const noticesOf = (p: Person): number => [0, 0.2, 0.4, 0.6][witOf(p)?.kind ?? 0]!;
/** How far ahead they plan: how long an aim holds. */
export const aheadOf = (p: Person): number => { const x = witOf(p); return x ? [0.75, 1.15, 1.7][x.care]! * [1, 1.05, 1.1, 1.15][x.kind]! : 1; };
/** How long they stay with a bench or a book. */
export const patienceOf = (p: Person): number => { const x = witOf(p); return x ? [0.8, 1.05, 1.35][x.care]! : 1; };
/** How long a piece of work takes them, because they look twice or do not look at all. */
export const paceOfWork = (p: Person): number => { const x = witOf(p); return x ? [0.93, 1, 1.12][x.care]! : 1; };
/** What looking twice adds to a piece, or leaves out. */
export const finishOf = (p: Person): number => { const x = witOf(p); return x ? [-0.05, 0, 0.07][x.care]! : 0; };
/** Whether haste spoils a piece this time. */
export const hasty = (w: World, p: Person, key: string): boolean => { const x = witOf(p); return !!x && chance(p.id, w.now, key, 'haste') < [0.07, 0.02, 0.004][x.care]!; };
/** How readily others warm to them, and how much their word counts. 1 and 0 for the middle. */
export const warmthOf = (p: Person): number => { const x = witOf(p); return x ? 0.8 + 0.4 * x.heart : 1; };
export const weightOf = (p: Person): number => { const x = witOf(p); return x ? 0.5 * (x.sense - 0.5) : 0; };

/** How thoroughly they can think right now. Never more than was given to them: small children, a fright, sickness and exhaustion leave less. */
export function careNow(w: World, p: Person): Care {
  const x = witOf(p); if (!x) return 0; const age = w.age(p), hurt = p.body.lastHarm && w.now - p.body.lastHarm.t < 10 * MINUTE, ill = Math.max(0, ...(p.body.ill ?? []).map((i) => i.v));
  const most = age < 7 || hurt || p.body.stress > 80 || p.body.energy < 10 || ill > 0.65 ? 0 : age < 12 || p.body.stress > 60 || p.body.energy < 20 || ill > 0.4 ? 1 : 2;
  return Math.min(x.care, most) as Care;
}

// ------------------------------------------------------------ what people know of it
const here = new WeakMap<World, { t: number; of: Map<Id, number[]> }>();
/** Whether somebody learns faster than most grown people of their place. */
function ahead(w: World, p: Person, x: Wit): boolean {
  let c = here.get(w); if (!c || w.now - c.t > HOUR || w.now < c.t) { c = { t: w.now, of: new Map() }; for (const q of w.humans()) if (q.wit && w.age(q) >= 14) { const l = c.of.get(q.island) ?? [0, 0, 0, 0]; l[q.wit.kind]!++; c.of.set(q.island, l); } here.set(w, c); }
  const l = c.of.get(p.island) ?? [], all = l.reduce((a, b) => a + b, 0); return all > 4 && l.slice(0, x.kind).reduce((a, b) => a + b, 0) / all > 0.6;
}
/** What somebody has found out about themselves by living, at most two lines. */
export function witLines(w: World, p: Person): string[] {
  const x = witOf(p); if (!x || w.age(p) < 10) return []; const out: string[] = [];
  if (x.kind >= 2) out.push(ahead(w, p, x) ? 'You grasp new things faster than most people here.' : 'You grasp new things quickly.'); else if (x.kind === 0 && x.care === 0) out.push('New things do not come to you at once.');
  if (x.care === 2) out.push('You look at a thing from all sides before you begin.'); else if (x.care === 0 && x.kind > 0) out.push('You have often begun before you had thought it through.');
  if (x.hand > 0.88) out.push('Your hands are deft.'); return out.slice(0, 2);
}
/** What shows on somebody to those who have known them for long. */
export function witSigns(w: World, by: Person, q: Person): string[] {
  const x = witOf(q); if (!x || w.age(q) < 10 || !by.knows[q.id] || (by.ties?.[q.id]?.closeness ?? 0) < 0.45) return [];
  return [x.kind >= 2 ? 'quick to understand' : x.care === 2 ? 'thorough in everything' : x.kind === 0 && x.care === 0 ? 'slow to understand' : x.hand > 0.88 ? 'deft with their hands' : ''].filter(Boolean);
}
