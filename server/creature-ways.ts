// The creatures of shared/beasts.ts as somebody: they know who struck and who fed them, keep to one another or apart, and some come nearer where others turn away.
// How they hunt, guard and what they shun stays in monsters.ts, with its bounds: nobody under thirteen is ever gone for. Nothing in this file harms anybody.
import { DAY, HOUR, MINUTE, SECOND, type Vec3 } from '../shared/units.ts';
import { beastOf, type BeastKind } from '../shared/beasts.ts';
import type { Deed } from '../shared/somebody.ts';
import { ANIMALS, KNOWN } from './animals-switch.ts';
import { lastBlow } from './fight.ts';
import { WILD } from './form.ts';
import { GIVEN, huntedBy } from './monsters.ts';
import { alive, bond, did, left, mark, selfOf, strange } from './somebody.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { chance, clamp, dist2 } from './util.ts';
import { travel } from './verbs.ts';

/** Its way to a place, or 0. */
function goto(w: World, p: Person, to: Vec3, near = 1.5): number { const pts = w.space.route(w.at(p), { x: to[0], z: to[2] }, near, 'close'); return pts?.length ? travel(w, p, pts) : 0; }
const stay = (w: World, p: Person, k: BeastKind, to: Vec3, near?: number): number => (k.bound === 'root' || k.bound === 'water' ? 0 : goto(w, p, to, near));
function away(w: World, p: Person, k: BeastKind, from: Vec3, l: number): number { const at = w.at(p), d = dist2(from, at) || 1, s = w.space.stand(at[0] + ((at[0] - from[0]) / d) * l, at[2] + ((at[2] - from[2]) / d) * l, 8); return s ? stay(w, p, k, [s[0], 0, s[1]]) : 0; }
/** Once a day it settles whom it keeps to, and what it lets go of. */
function daily(w: World, p: Person): void {
  const s = selfOf(w, p), last = (s.last ??= {}); if (w.now - (last.tale ?? -1e12) < DAY) return; last.tale = w.now; s.m = s.m.filter((m) => left(w, s, m) > 0.06).slice(-24); for (const k of Object.keys(s.did) as Deed[]) if ((s.did[k] = Math.round(s.did[k]! * 86) / 100) < 0.05) delete s.did[k];
  const at = w.at(p), mates = w.beings().filter((q) => q !== p && q.being!.form?.kind === p.being!.form?.kind && dist2(w.at(q), at) < 60), take = (q: Person): number => chance(w.seed, [p.id, q.id].sort().join(), 'pair') + bond(w, p, q); mates.sort((a, b) => take(b) - take(a)); s.pal = s.n.herd > -0.3 && mates[0] && take(mates[0]) > 0.4 ? mates[0].id : undefined; s.foe = mates.length > 2 && s.n.gentle < 0 && take(mates.at(-1)!) < 0.25 ? mates.at(-1)!.id : undefined;
}
/** What it makes of a thought, for the few that have them. */
function goesBy(w: World, p: Person): number | undefined {
  const s = selfOf(w, p), k = beastOf(p.being!.form), at = w.at(p); if (!s.mood) return undefined; if (s.mood.untilT < w.now) { s.mood = undefined; return undefined; } const q = w.humans().filter((x) => !w.hidden(x) && dist2(w.at(x), at) < 24).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; if (!q) return undefined; const a = w.at(q), d = dist2(a, at), go = (to: Vec3, near?: number): number => (k ? stay(w, p, k, to, near) : goto(w, p, to, near));
  p.yaw = w.space.facing(at, a); if (s.mood.k === 'comes') return (d > 4 ? Math.min(go(a, 3.2), 6 * SECOND) : 0) + 5 * SECOND; if (s.mood.k === 'withdraws') return (dist2(at, p.being!.home) > 3 ? go(p.being!.home) : k ? away(w, p, k, a, 12) : 0) + 8 * SECOND; return 8 * SECOND;
}
function creature(w: World, p: Person): number | undefined {
  const b = p.being!, k = beastOf(b.form); if (!k || b.was || !p.alive || b.endsT && w.now >= b.endsT) return undefined; const s = selfOf(w, p), { n } = s, at = w.at(p), blow = lastBlow(p);
  if (blow && blow.t > (s.last?.blow ?? -1)) { (s.last ??= {}).blow = blow.t; mark(w, p, 'hit', 0.95, { who: w.person(blow.by), at }); }
  daily(w, p); const folk = w.humans().filter((q) => { const a = w.at(q); return Math.abs(a[0] - at[0]) < 30 && Math.abs(a[2] - at[2]) < 30 && Math.abs(a[1] - at[1]) < 6 && !w.hidden(q); }).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at)); if (folk.some((q) => huntedBy(w, q) === p)) return undefined;
  const fast = w.speed > 60, quiet = fast ? 15 * MINUTE : 10 * SECOND, q = folk[0], halt = (): void => { if (p.motion) w.halt(p); }; const mood = goesBy(w, p); if (mood !== undefined) return mood;
  if (q) {
    const a = w.at(q), d = dist2(a, at), v = bond(w, p, q); if (d > k.alert || !w.space.sees(at, a, k.alert) || chance(p.id, w.now, 'heed') > 0.6) return undefined;
    if (v < -0.25 && (n.nerve < 0.35 || p.body.vitality < 60) && !(k.way === 'guards')) { halt(); did(w, p, 'withdraws', 0.5, q.id); return away(w, p, k, a, 20) + 3 * SECOND; }
    if (v > 0.3 && !strange(q) && k.way !== 'guards' && n.nerve + n.wonder + n.herd > -0.4) { halt(); did(w, p, 'comes', 0.5, q.id); p.yaw = w.space.facing(at, a); return (d > 4.5 ? stay(w, p, k, a, 3.5) : 0) + quiet; }
    if (k.way === 'keeps' && n.wonder > 0.15 && d > 7 - 3 * n.nerve) { halt(); did(w, p, 'watches', 0.3, q.id); p.yaw = w.space.facing(at, a); return quiet; }
    return undefined;
  }
  // Nobody is about. It lives its own life, as far as its ground goes.
  if (k.bound === 'root' || k.bound === 'water' || k.way === 'guards' || k.way === 'lurks' || chance(p.id, w.now, 'own') > 0.4 || w.now >= b.nextT) return undefined; halt(); const pal = alive(w, s.pal), rest = (0.7 + 0.6 * chance(p.id, w.now, 'long')) * HOUR; let ms = 0, deed: Deed = 'rests', best = 0.25 - 0.2 * n.play + 0.4 * chance(p.id, w.now, 'rests');
  const try_ = (d: Deed, pull: number): void => { const x = pull + 0.4 * chance(p.id, w.now, d); if (x > best) { best = x; deed = d; } }; if (pal && dist2(w.at(pal), at) < 60) try_('joins', 0.2 + 0.5 * n.herd); if (n.herd < 0) try_('parts', 0.1 - 0.5 * n.herd); try_('roams', 0.15 + 0.5 * n.wonder + 0.15 * n.nerve); try_('keeps', 0.12 - 0.45 * n.wonder);
  const around = (r: number): Vec3 | undefined => { const a = chance(p.id, w.now, 'a') * 6.283, s = w.space.stand(b.home[0] + Math.cos(a) * r, b.home[2] + Math.sin(a) * r, 5); return s && [s[0], 0, s[1]]; }, t = (deed as Deed) === 'joins' ? w.at(pal!) : (deed as Deed) === 'parts' ? around(Math.min(45, b.range * 0.9)) : (deed as Deed) === 'roams' ? around(Math.min(45, b.range * clamp(0.6 + 0.5 * n.wonder, 0.3, 1))) : (deed as Deed) === 'keeps' ? b.home : undefined; if (t && dist2(t, at) > 2) ms = stay(w, p, k, t); if ((deed as Deed) === 'joins') mark(w, p, 'beside', 0.3, { who: pal!, n: 1 }); did(w, p, deed, 1, (deed as Deed) === 'joins' ? pal!.id : undefined); return ms + rest;
}
if (ANIMALS.on) {
  const own = WILD.tick!; WILD.tick = (w, p) => { const ms = creature(w, p); if (ms === undefined) return own(w, p); w.touch(p); return ms; };
  GIVEN.push((w, p, q) => { mark(w, q, 'fed', 0.75, { who: p, at: w.at(q) }); return undefined; }); KNOWN.mood = goesBy;
}
