// Looking on while somebody makes something. Children do it all day, and whoever stands beside a piece of work learns a little of how it goes and may lend a hand.
import { MINUTE, SECOND, type Id } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { cap } from './verbs.ts';
import { underWay, type Begun } from './begun.ts';
import { soulOf } from './soul.ts';
import { chance, dist2 } from './util.ts';

/** What somebody has under their hands at this moment, if it is work of their own. */
const inHand = (w: World, q: Person): Begun | undefined => { if (q.visitor || !w.conscious(q)) return undefined; const l = underWay(w, q); return q.lease ? l.find((b) => b.path && w.now - b.lastT < 30 * MINUTE) : l.find((b) => { const t = b.thing ? w.thing(b.thing) : undefined; return !!t && w.now - b.lastT < 30 * MINUTE && dist2(w.posOfThing(t), w.at(q)) < 3; }); };
const NAME = 'looking on';
/** Two are enough to look over anybody's shoulder. */
const room = (w: World, p: Person, q: Person): boolean => w.humans().filter((x) => x.id !== p.id && x.routine?.name === NAME && x.routine.data?.whom === q.id).length < 2;
const maker = (w: World, p: Person): Person | undefined => w.humans().filter((q) => q.id !== p.id && q.island === p.island && !!p.knows[q.id] && dist2(w.at(q), w.at(p)) < 60 && !!inHand(w, q) && room(w, p, q)).sort((a, b) => dist2(w.at(a), w.at(p)) - dist2(w.at(b), w.at(p)))[0];
export const ONLOOKING: Occupation[] = [
  { name: NAME, means: 'stand by and watch somebody who is making something', as: 'looking on', minutes: 15, listed: true,
    pull(w, p, c) { if (c.age < 5 || c.h < 7 || c.h > 21) return 0; const q = maker(w, p); if (!q) return 0; const wonder = Math.max(0, soulOf(w, p).temper.wonder); return (c.age < 15 ? 0.9 : 0.15) + 0.6 * wonder; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), q = w.person(d.whom as Id | undefined) ?? maker(w, p), work = q?.alive ? inHand(w, q) : undefined; if (!q || !work) return null; d.whom = q.id;
      if (dist2(w.at(q), w.at(p)) > 2.6) return ((d.walks = ((d.walks as number | undefined) ?? 0) + 1) as number) > 4 ? null : [{ verb: 'go', target: id(q.id) }];
      // What lies open before somebody can be seen by whoever stands beside them. Both know it, and what comes of that is theirs.
      if (d.told !== work.key) { d.told = work.key; w.tell(p, `You stand beside ${w.nameFor(p, q)} and see ${w.age(p) < 9 && q.lease ? 'letters on the screen' : 'what is under way there: ' + work.what.replace(/^to /, '')}.`); w.tell(q, `${cap(w.nameFor(q, p))} has come to stand beside you and looks on.`); if (w.age(p) >= 7) r.thinkT = Math.min(r.thinkT ?? Infinity, w.now + 10 * SECOND); }
      return [{ verb: 'wait', minutes: (1 + 2 * chance(p.id, w.now, 'on')) * (w.speed <= 1 ? 1 : 4), anim: 'look_around', as: 'looking on', with: q.id, face: w.at(q), gain: { skill: q.lease ? 'computing' : 'joining', amount: 0.15 } } satisfies Habit];
    } },
];
