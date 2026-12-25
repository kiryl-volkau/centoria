// The few creatures that think: one that can bargain, a hill hulk, a deep wyrm, a warden. At a rare crossroads, with somebody grown before them, a light mind is asked what they would do.
// At most a few times a world day each, one at a time, never while the allowance is short, and never in fast time. Until the answer comes, and without one, they live by their own engine like everybody else.
import { z } from 'zod';
import type { Minds } from '../shared/mind.ts';
import { DAY, MINUTE } from '../shared/units.ts';
import { beastOf } from '../shared/beasts.ts';
import { marked, type Leaning } from '../shared/somebody.ts';
import { ANIMALS } from './animals-switch.ts';
import { did, left, mark, selfOf } from './somebody.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { ago, dist2 } from './util.ts';
import { cap } from './verbs.ts';

const MOST = 3, BETWEEN = 60_000, LEAN: Record<Leaning, [string, string]> = { nerve: ['shy', 'bold'], wonder: ['set in its ways', 'curious'], herd: ['a loner', 'fond of company'], greed: ['easily content', 'greedy'], will: ['yielding', 'stubborn'], play: ['earnest', 'playful'], gentle: ['quick to anger', 'gentle'], wit: ['slow', 'clever'] };
const DOES = { comes: 'come nearer and stand there', watches: 'stay where it is and watch', withdraws: 'turn away and go back to its own place', offers: 'lay something down before them' } as const;
export const thinks = (p: Person): boolean => !!p.alive && !!p.being && !p.being.was && (p.being.kind === 'warden' || beastOf(p.being.form)?.mind === 'clever');
/** Something small of its own that it could part with. */
const token = (w: World, p: Person): Thing | undefined => w.store.near.closest(p.being!.home, 5, (t) => !t.held && !t.fixed && !t.inside && !t.special && !t.text && t.mass < 1.5);
const TOLD: Partial<Record<string, string>> = { hit: 'They struck it', fed: 'They gave it something to eat', strange: 'They smelt wrong to it', scared: 'They frightened it', again: 'It found them again' };
let busy = false, last = 0;
/** Called every few seconds of real time. Returns whether somebody was asked. */
export function ponder(w: World, read: Minds['read'] | undefined): boolean {
  if (!ANIMALS.on || !read || busy || w.speed > 4 || Date.now() - last < BETWEEN) return false; const day = Math.floor(w.now / DAY);
  for (const p of w.beings()) {
    if (!thinks(p)) continue; const at = w.at(p), q = w.humans().filter((x) => w.age(x) >= 13 && w.conscious(x) && !w.hidden(x) && dist2(w.at(x), at) < 14 && w.space.sees(at, w.at(x), 14)).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; if (!q) continue;
    const s = selfOf(w, p); if (s.asked?.day !== day) s.asked = { day, n: 0 }; if (s.asked.n >= MOST || s.mood || w.now - (s.last?.thinks ?? -1e12) < 40 * MINUTE) continue; s.asked.n++; (s.last ??= {}).thinks = w.now; w.touch(p); busy = true; last = Date.now(); void ask(w, p, q, read).catch(() => { /* It goes on by itself. */ }).finally(() => { busy = false; }); return true;
  }
  return false;
}
async function ask(w: World, p: Person, q: Person, read: Minds['read']): Promise<void> {
  const s = selfOf(w, p), k = beastOf(p.being!.form), gift = token(w, p), can = (Object.keys(DOES) as (keyof typeof DOES)[]).filter((x) => x !== 'offers' || gift && p.being!.kind !== 'warden'), Answer = z.object({ does: z.enum(can as [keyof typeof DOES]) }), known = s.m.filter((m) => m.who === q.id && TOLD[m.k] && left(w, s, m) > 0.1).map((m) => TOLD[m.k] + ' ' + ago(w.now - m.t) + '.');
  const user = ['It is ' + (k?.name ?? w.looks(p)) + '.', 'By nature it is ' + marked(s.n, 4).map((x) => LEAN[x.k][x.v > 0 ? 1 : 0]).join(', ') + '.', 'Before it stands ' + w.looks(q) + ', ' + Math.round(dist2(w.at(p), w.at(q))) + ' metres off' + (w.held(q).length ? ', holding ' + w.held(q).map((t) => t.name).slice(0, 3).join(', ') : '') + '.', known.length ? known.slice(-4).join(' ') : 'It has never met them before.', p.body.vitality < 60 ? 'It is wounded.' : '', 'It could:', ...can.map((x) => '- ' + x + ': ' + DOES[x] + (x === 'offers' ? ' (' + gift!.name + ')' : ''))].filter(Boolean).join('\n');
  const reply = await read({ system: 'You decide for a creature that thinks, in a world without magic words or rules of a game. It has its own nature and its own memory, and wants nothing in particular of people. Choose which of the listed things it does now.', user, schema: z.toJSONSchema(Answer) as Record<string, unknown>, weight: 'light', ms: 30_000 }, AbortSignal.timeout(35_000)); if (!reply || !p.alive || !w.person(p.id)) return;
  const { does } = Answer.parse(JSON.parse(reply)), near = dist2(w.at(p), w.at(q)) < 20; if (!near) return; s.mood = { k: does === 'offers' ? 'watches' : does, untilT: w.now + 6 * MINUTE }; did(w, p, s.mood.k, 1, q.id); w.touch(p);
  if (does === 'offers' && gift && !gift.held && !gift.gone) { const a = w.at(p), b = w.at(q), l = dist2(a, b) || 1, x = a[0] + ((b[0] - a[0]) / l) * Math.min(1.6, l / 2), z_ = a[2] + ((b[2] - a[2]) / l) * Math.min(1.6, l / 2); w.place(gift, [x, w.space.ground(x, z_) + 0.1, z_]); w.touchThing(gift); mark(w, p, 'beside', 0.3, { who: q }); w.happen({ kind: 'monster.offered', filter: 'people', text: (k?.name ?? p.name) + ' laid ' + gift.name + ' before ' + q.name, people: [p.id, q.id], things: [gift.id], pos: a }, { sight: 25, salience: 0.8, cues: ['creature', k?.many ?? 'creature'], tell: (y) => cap(w.nameFor(y, p)) + ' lays ' + gift.name + ' on the ground before ' + w.nameFor(y, q) + ' and steps back.' }); if (!q.visitor) w.interrupt(q, 'always'); }
}
