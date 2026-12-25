// How long something stays in somebody's memory. Weight, age, recalling and the state they were in decide it, see docs/memory.md.
// This file is asked from everywhere and must not import more of the engine than parts, wits and small helpers.
import { DAY, MINUTE } from '../shared/units.ts';
import type { Memory, Person } from './state.ts';
import type { World } from './world.ts';
import { part } from './parts.ts';
import { chance, clamp } from './util.ts';
import { keepsOf } from './wits.ts';

export const MEMORY = part('memory', 'CENTORIA_MEMORY');

/** Some of the very old lose the thread. From what age on, or never. It lies in them from birth and is no penalty for years. */
export const strayingFrom = (w: World, p: Person): number => (chance(w.seed, p.id, 'straying') < 0.16 ? 70 + 14 * chance(w.seed, p.id, 'straying', 'from') : Infinity);
/** What the age at which something happened makes of it: next to nothing is kept from before four, most from ten to thirty, and what comes late in life takes hold less. */
export function ripe(w: World, p: Person, t: number): number {
  const a = w.age(p, t); return (a < 3.5 ? 0.12 : a >= 10 && a < 30 ? 1.5 : 1) * (a < 65 ? 1 : 1 - 0.55 * clamp((a - 65) / 20, 0, 1)) * (a >= strayingFrom(w, p) ? 0.25 : 1);
}
/** Days until half of it is gone. A trifle has some days, a shock a lifetime. held grows each time it comes back after a while. */
export const holdDays = (w: World, p: Person, m: Memory): number => 0.25 * 2 ** (11 * m.salience) * keepsOf(p) * ripe(w, p, m.t) * (1 + 1.5 * (m.held ?? 0));
/** What is left of it, from 1 to 0, since it happened or last came to mind. */
export const leftOf = (w: World, p: Person, m: Memory): number => 0.5 ** (Math.max(0, w.now - (m.lastT ?? m.t)) / (holdDays(w, p, m) * DAY));
/** It came to mind and was used. The more had gone already, the more it gains, so that ten times in one evening do less than twice a year apart. */
export function recalled(w: World, p: Person, m: Memory): void { m.held = Math.min(8, (m.held ?? 0) + 1 - leftOf(w, p, m)); m.lastT = w.now; w.store.touch('memory', m.id); }

/** How well somebody takes in what happens, from 0 to 1. High fever, a fresh blow on the head and the end of their strength leave gaps. */
export function clear(p: Person): number {
  const ill = Math.max(0, ...(p.body.ill ?? []).filter((i) => i.kind === 'fever' || i.kind === 'spots' || i.kind === 'lungs').map((i) => i.v)), head = p.body.impairments.find((i) => i.region === 'head')?.severity ?? 0;
  return (ill > 0.6 ? 0.6 : 1) * (head > 0.5 ? 0.55 : 1) * (p.body.energy < 6 ? 0.8 : 1);
}
/** A heavy blow on the head takes the last half hour with it, all but what weighs most. */
export function struckOnHead(w: World, p: Person, severity: number): void {
  if (!MEMORY.on || p.being || p.visitor) return; for (const m of [...(w.store.recall.get(p.id) ?? [])]) { if (w.now - m.t > 30 * MINUTE || m.kept || m.kind !== 'episode') continue; if (m.salience < 0.9 && chance(m.id, 'blow') < 0.5 + severity * 0.5) w.store.drop('memory', m.id); else { m.certainty *= 0.6; w.store.touch('memory', m.id); } }
}
