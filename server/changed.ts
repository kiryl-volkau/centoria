// Those who come back from the dead, and creatures that were somebody or were called out of nothing.
// People meet only what can be seen, heard and felt of it. Nobody is told what to make of it.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { CreatureForm } from '../shared/scene.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { WILD, called as creature, type Nature } from './form.ts';
import { called } from './beyond.ts';
import { lookOf, newPerson } from './found.ts';
import { blow, enter, lastBlow, small, spent, startled } from './fight.ts';
import { conduct, die, drop, schedule, stop } from './life.ts';
import { cap, leaveDesk, letGo, travel, arrive } from './verbs.ts';
import { saw as noted } from './kith.ts';
import { chance, clamp, dist2, newId } from './util.ts';

const near = (w: World, p: Person, r: number): Id[] => w.living().filter((q) => q.id !== p.id && dist2(w.at(q), w.at(p)) < r && w.canSee(q, w.at(p), r)).map((q) => q.id);
/** Nothing that was arranged for somebody before happens to what they are now. */
function unwind(w: World, p: Person): void { for (const t of [...w.store.t.timer.values()]) if (t.data.person === p.id && ['act', 'body', 'age', 'old_age', 'being', 'echo'].includes(t.kind)) w.store.cancel(t.id); }
const standBy = (w: World, at: Vec3, r = 6): Vec3 | undefined => { for (const k of [r, 25, 80]) { const s = w.space.stand(at[0], at[2], k); if (s && w.space.depth(s[0], s[1]) < -0.1) return [s[0], w.space.ground(s[0], s[1]), s[1]]; } return undefined; };

// ---------------------------------------------------------------- back from the dead
/** What somebody saw of whoever did it, as the beginning of what they are told. Empty for those who saw nobody. */
export type Seen = ((q: Person) => string) & { /** Whoever did it. */ by?: Id };
/** The same person again, with everything they remember. The record keeps the death and gets the return. Says why nothing came of it. */
export function revive(w: World, p: Person, by?: Person, seen: Seen = () => ''): string | undefined {
  if (p.alive) return 'They are alive.'; if (p.being || p.visitor || p.player) return 'That was never a person of this world.';
  const grave = [...w.store.t.structure.values()].find((s) => s.holds === p.id), from = grave?.pos ?? w.at(p), at = standBy(w, from) ?? (by && standBy(w, w.at(by))) ; if (!at) return 'There is no ground for them to stand on.';
  const bearer = w.person(p.carriedBy); if (bearer?.grip?.target === p.id) letGo(w, bearer); unwind(w, p);
  const died = p.diedT ?? w.now, cause = p.causeOfDeath ?? 'unknown', lay = w.now - died, rested = !!p.laid; (p.returned ??= []).push({ diedT: died, t: w.now, cause, bornT: p.bornT });
  // Nobody grows older in the grave, and whoever died of their years has some more of them.
  p.bornT += lay; const age = w.age(p); p.lifespan = Math.max(p.lifespan, age + 10 + 8 * chance(w.seed, p.id, w.now, 'again'));
  for (const k of ['diedT', 'laid', 'deathSeq', 'causeOfDeath', 'carriedBy', 'inside', 'riding', 'rideAt', 'seat', 'motion', 'act', 'grip', 'talk', 'reading', 'charm'] as const) p[k] = undefined; w.lasting.delete(p.id);
  Object.assign(p.body, { vitality: 70, energy: 70, food: 45, water: 45, warmth: 90, stress: 20, impairments: [], at: w.now }); p.body.ill = undefined; p.body.lastHarm = undefined;
  p.alive = true; p.asleep = false; p.posture = 'stand'; p.anim = 'idle'; p.expression = 'surprise'; p.pos = at; p.plan = []; p.since = []; p.outcome = []; p.heard = []; const land = w.space.islandOf(at[0], at[2]); if (land) p.island = land; const room = w.space.insideOf(at[0], at[2]); if (room) p.inside = room.id;
  if (p.home && !w.store.t.structure.has(p.home)) p.home = undefined; if (p.bed && w.living().some((q) => q.id !== p.id && q.bed === p.bed)) p.bed = undefined;
  // Whoever has made a new household since then goes on living in it.
  for (const id of [...p.partners]) { const q = w.person(id); if (!q?.alive || !q.partners.some((x) => x !== p.id && w.person(x)?.alive)) continue; p.partners = p.partners.filter((x) => x !== id); q.partners = q.partners.filter((x) => x !== p.id); w.touch(q); }
  if (grave) { delete grave.holds; grave.name = 'an open, empty grave'; w.store.touch('structure', grave.id); }
  p.mind.need = false; p.mind.request = undefined; p.mind.urgent = undefined; w.touch(p); w.store.meta.population++; schedule(w, p);
  w.happen({ kind: 'person.returned', filter: 'people', text: p.name + ', dead for ' + span(w, lay) + ', is alive again', people: [p.id], pos: at }, { sight: 60, urgent: near(w, p, 40), salience: 1, cues: ['death', 'alive again', p.name],
    tell: (q) => (q.id === p.id ? null : seen(q) + cap(w.nameFor(q, p)) + (p.knows[q.id] || q.knows[p.id] ? ', who was dead,' : ', who lay dead,') + (grave ? ' stands beside the open grave' : ' gets up') + ' and breathes.') });
  const who = seen(p); w.tell(p, 'You were dead, and you breathe again. ' + (grave ? 'You stand beside an open grave.' : rested ? 'You stand on open ground.' : 'You get up from where you lay.') + (who && ' ' + who.trim())); w.remember(p, ('I died of ' + cause + ', and then I breathed again. ' + (grave ? 'I stood beside an open grave. ' : '')).trim() + (who && ' ' + who.trim()), { salience: 1, cues: ['death', 'alive again'] });
  w.outgoing.push({ kind: 'rejoin', person: p.id, island: p.island }); called(w, p.id); w.interrupt(p, 'always'); w.need(p); return undefined;
}
const some = (n: number, what: string): string => (n === 1 ? 'one ' + what : n + ' ' + what + 's');
/** A length of time as people would say it. */
export const span = (w: World, ms: number): string => (ms < 2 * MINUTE ? 'some moments' : ms < 1.5 * HOUR ? some(Math.round(ms / MINUTE), 'minute') : ms < 1.5 * DAY ? some(Math.round(ms / HOUR), 'hour') : ms < w.year ? some(Math.round(ms / DAY), 'day') : some(Math.floor(ms / w.year), 'year'));
/** What anybody can tell of somebody whom they knew to be dead. */
export const wasDead = (w: World, p: Person, q: Person): string | undefined => { const r = q.returned?.at(-1); return !r || q.being || !p.knows[q.id] || p.bornT > r.diedT || w.now - r.t > w.year ? undefined : 'was dead for ' + span(w, r.t - r.diedT) + ' and is alive'; };

// ---------------------------------------------------------------- into a creature and back
/** Somebody becomes a creature on the spot. Whoever has a child on the way or is one is not touched, see programs.ts. */
export function turn(w: World, p: Person, form: CreatureForm, nature: Nature, seen: Seen = () => ''): string | undefined {
  if (!p.alive || p.visitor || p.being && !p.being.was) return 'There is nobody there who could change.'; if (small(w, p)) return 'That is a child.';
  const at = w.at(p), first = !p.being, old = new Map(w.living().filter((q) => q.id !== p.id && !q.being && w.canSee(q, at, 60)).map((q) => [q.id, w.nameFor(q, p)]));
  if (first) {
    const who = seen(p), text = who + 'Then my body changed.'; if (who) { w.remember(p, text, { salience: 1, cues: [...(seen.by ? [seen.by] : []), 'creature'] }); if (seen.by) noted(w, p, seen.by, text); }
    if (p.asleep) p.asleep = false; stop(w, p); leaveDesk(w, p); drop(w, p, 'all'); const bearer = w.person(p.carriedBy); if (bearer?.grip?.target === p.id) letGo(w, bearer); p.carriedBy = undefined; p.seat = undefined; p.riding = undefined; p.rideAt = undefined; p.charm = undefined; w.lasting.delete(p.id);
    for (const o of w.store.t.offer.values()) if (o.state === 'open' && (o.from === p.id || o.to === p.id)) { o.state = 'lapsed'; w.store.touch('offer', o.id); }
    for (const g of w.store.t.group.values()) for (const m of g.members) if (m.person === p.id && !m.untilT) { m.untilT = w.now; w.store.touch('group', g.id); }
    // A small child is not left waiting for somebody who has no hands for it any more.
    for (const q of w.humans()) if (q.caregivers.includes(p.id)) { q.caregivers = q.caregivers.filter((x) => x !== p.id); w.store.emit({ kind: 'care.interrupted', filter: 'people', text: q.name + ' lost a caregiver', people: [q.id, p.id] }); w.touch(q); }
    unwind(w, p); w.store.meta.population--; p.pos = at; p.posture = 'stand'; p.anim = 'idle'; p.expression = 'neutral'; p.body.impairments = []; p.body.ill = undefined;
  }
  const seq = w.now, saw = [...new Set([...(p.being?.was?.saw ?? []), ...old.keys()])]; p.being = { kind: 'monster', role: nature.way, home: [...at], range: 30, energy: 100, nextT: w.now + 2 * MINUTE, echoes: [], form, nature, was: { t: p.being?.was?.t ?? seq, saw, caregivers: [] } }; p.body.vitality = 100; w.store.folk++; w.touch(p);
  w.happen({ kind: 'monster.turned', filter: 'people', text: p.name + ' turned into ' + w.looks(p), people: [p.id], pos: at }, { sight: 60, sound: 40, urgent: near(w, p, 40), salience: 1, cues: ['creature', p.name], by: seen.by, tell: (q, sees) => (q.id === p.id ? null : sees ? seen(q) + cap(old.get(q.id) ?? 'somebody') + ' changes before your eyes and is now ' + w.looks(p) + '.' : 'Something howls, ' + w.where(q, at) + '.') });
  w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 1 }); if (first) w.store.after(2 * SECOND, 'being', { person: p.id }, 6); return undefined;
}
/** The creature is gone and the person it was stands there. */
export function restore(w: World, p: Person, seen: Seen = () => ''): string | undefined {
  if (!p.alive || !p.being?.was) return 'That was never anybody else.'; const at = w.at(p), saw = w.living().filter((q) => q.id !== p.id && !q.being && w.canSee(q, at, 60)).map((q) => [q.id, w.nameFor(q, p)] as const), old = new Map(saw);
  if (p.motion) w.halt(p); unwind(w, p); drop(w, p, 'all'); p.being = undefined; w.store.folk++; w.store.meta.population++; p.body.at = w.now; p.body.vitality = Math.max(30, p.body.vitality); Object.assign(p.body, { energy: 40, food: 40, water: 40, warmth: 80 }); p.lifespan = Math.max(p.lifespan, w.age(p) + 2); if (p.home && !w.store.t.structure.has(p.home)) p.home = undefined; w.touch(p); schedule(w, p);
  w.happen({ kind: 'monster.restored', filter: 'people', text: p.name + ' has their own body again', people: [p.id], pos: at }, { sight: 60, urgent: near(w, p, 40), salience: 1, cues: ['creature', p.name], by: seen.by, tell: (q) => (q.id === p.id ? null : seen(q) + cap(old.get(q.id) ?? 'the creature') + ' changes and is now ' + w.nameFor(q, p) + '.') });
  w.tell(p, seen(p) + 'You have your own body again. You do not know what you did while you had another.'); w.remember(p, 'I had another body for a while. I do not know what I did in it.', { salience: 1, cues: ['creature'] }); w.interrupt(p, 'always'); w.need(p); return undefined;
}
/** A creature that nobody ever was. */
export function summon(w: World, at: Vec3, form: CreatureForm, nature: Nature, hours?: number, seen: Seen = () => ''): Person | string {
  const s = standBy(w, at); if (!s) return 'There is no ground for it to stand on.'; const id = newId('an'), site = w.space.islandOf(s[0], s[2]); if (!site) return 'There is no ground for it to stand on.';
  const p = newPerson(w.seed, { id, name: creature(form), named: false, island: site, bornT: w.now - 5 * w.year, bears: false, look: lookOf(w.seed, id, false), tongue: '', pos: s, calendar: w.store.meta.calendar });
  p.fluency = {}; p.mind.need = false; p.body.at = w.now; p.being = { kind: 'monster', role: nature.way, home: [...s], range: 30, energy: 100, nextT: w.now + 2 * MINUTE, echoes: [], form, nature, ...(hours ? { endsT: w.now + hours * HOUR } : {}) };
  w.store.put('person', p); w.happen({ kind: 'monster.came', filter: 'people', text: 'Out of nothing came ' + w.looks(p), people: [p.id], pos: s }, { sight: 60, urgent: near(w, p, 40), salience: 0.95, cues: ['creature'], by: seen.by, tell: (q) => (q.id === p.id ? null : seen(q) + cap(w.looks(p)) + ' stands ' + w.where(q, s) + ', where nothing was before.') });
  w.effect({ kind: 'sound', sound: 'cry', pos: s, loudness: 0.7 }); w.store.after(2 * SECOND, 'being', { person: id }, 6); return p;
}
/** What comes of a creature that was brought down. Whoever it was has their own body again, and is dead. */
conduct.fallen = (w, by, q, seq) => {
  const at = w.at(q), was = q.being!.was, old = new Map(w.living().filter((x) => x.id !== q.id && !x.being).map((x) => [x.id, w.nameFor(x, q)])); if (q.motion) w.halt(q); for (const t of w.held(q)) w.place(t, [at[0], at[1] + 0.3, at[2]]);
  if (!was) { q.alive = false; q.diedT = w.now; q.posture = 'dead'; q.anim = 'idle'; q.causeOfDeath = 'a blow'; w.touch(q); unwind(w, q); w.store.after(2 * DAY, 'being', { person: q.id }, 6); w.happen({ kind: 'monster.fell', filter: 'people', text: by.name + ' brought down ' + w.looks(q), people: [by.id, q.id], pos: at, parent: seq }, { sight: 60, salience: 1, cues: ['creature'], tell: (x) => cap(w.looks(q)) + ' falls and does not move.' }); return; }
  unwind(w, q); q.being = undefined; w.store.folk++; w.store.meta.population++; q.pos = at; w.touch(q);
  w.happen({ kind: 'monster.fell', filter: 'people', text: by.name + ' brought down the creature that ' + q.name + ' had become', people: [by.id, q.id], pos: at, parent: seq }, { sight: 60, urgent: [by.id], salience: 1, cues: ['creature', q.name], tell: (x) => (x.id === q.id ? null : cap(old.get(x.id) ?? 'the creature') + ' falls. Its body changes, and it is ' + w.nameFor(x, q) + ' who lies there.') });
  die(w, q, 'a blow with a weapon', seq);
};

// ---------------------------------------------------------------- its own life
interface Hunt { prey: Id; since: number; came: boolean }
const hunts = new WeakMap<Person, Hunt>(), warned = new WeakMap<Person, Map<Id, Warned>>();
/** When a guard warned somebody, and how far from its place they were. */
interface Warned { t: number; far: number }
/** Metres round its place within which a guard warns, and within which it lets nobody stay, how long they have to go again, and how far it goes after them. */
const GUARDED = 10, KEPT = 5, HEED = 20 * SECOND, FOLLOWED = 15;
/** One moment in the life of a monster. Returns the time until the next. */
export function monsterTick(w: World, p: Person): number | undefined {
  if (p.being!.form!.kind && WILD.tick) return WILD.tick(w, p);
  const b = p.being!, n = b.nature!, f = b.form!; if (!p.alive) { if (!b.was) w.store.drop('person', p.id); return undefined; }
  if (b.endsT && w.now >= b.endsT) { const at = w.at(p); w.happen({ kind: 'monster.left', filter: 'people', text: w.looks(p) + ' is gone', people: [p.id], pos: at }, { sight: 60, salience: 0.8, cues: ['creature'], tell: (q) => (q.id === p.id ? null : cap(w.nameFor(q, p)) + ' is there, and then it is not.') }); for (const t of w.held(p)) w.place(t, at); w.store.drop('person', p.id); return undefined; }
  // Pursuit cuts a way short, so it stands where it has really got to.
  if (p.motion) { if (p.motion.points.at(-1)!.t > w.now) w.halt(p); else arrive(w, p); }
  const at = w.at(p), day = w.weather.daylight(w.now) > 0.3, quiet = w.speed > 60 ? 15 * MINUTE : 20 * SECOND; p.body.vitality = clamp(p.body.vitality + ((w.now - (p.body.at || w.now)) / HOUR) * 1.2, 0, 100); p.body.at = w.now;
  const goto = (to: Vec3, r = 1.2, run = false): number => { const pts = w.space.route(at, { x: to[0], z: to[2] }, r, 'close'); return pts?.length ? travel(w, p, pts, run ? 'run' : undefined) : 0; }, roam = (c: Vec3, r: number): number => { const a = chance(p.id, w.now, 'a') * 6.283, d = r * (0.3 + 0.7 * chance(p.id, w.now, 'r')), s = w.space.stand(c[0] + Math.cos(a) * d, c[2] + Math.sin(a) * d, 5); return s ? goto([s[0], 0, s[1]]) : 0; };
  // Never a child, and never the one it keeps to.
  const may = (q: Person | undefined): q is Person => !!q?.alive && !q.being && q.id !== n.master && !small(w, q) && !w.hidden(q) && q.posture !== 'collapsed' && !w.swimming(q) && w.space.islandOf(...flat(w.at(q))) === w.space.islandOf(at[0], at[2]);
  const foe = lastBlow(p), hit = foe && w.now - foe.t < 90 * SECOND ? w.person(foe.by) : undefined;
  if (hit && p.body.vitality < 25 && !hunts.get(p)?.came) { hunts.delete(p); return away(w.at(hit)) + 2 * SECOND; }
  function away(c: Vec3): number { const l = dist2(c, at) || 1, s = w.space.stand(at[0] + ((at[0] - c[0]) / l) * 22, at[2] + ((at[2] - c[2]) / l) * 22, 8); return s ? goto([s[0], 0, s[1]], 1.2, true) : 0; }
  let h = hunts.get(p); if (h && (!may(w.person(h.prey)) || w.now - h.since > 3 * MINUTE)) { const q = w.person(h.prey); if (!q?.alive || q.posture === 'collapsed') b.nextT = w.now + Math.round((1 + chance(p.id, w.now, 'fed')) * DAY); else b.nextT = Math.max(b.nextT, w.now + HOUR); hunts.delete(p); h = undefined; }
  if (!h && may(hit) && dist2(w.at(hit), at) < 30) hunts.set(p, (h = { prey: hit.id, since: w.now, came: true }));
  if (!h && (n.way === 'hunts' || n.way === 'guards') && w.now >= b.nextT && !(n.night && day)) {
    const guards = n.way === 'guards', c = guards ? b.home : at, map = warned.get(p) ?? new Map<Id, Warned>(); warned.set(p, map); const far = (x: Person): number => dist2(w.at(x), c), since = (x: Person): number => w.now - (map.get(x.id)?.t ?? -Infinity);
    // Whoever keeps further off, or draws back, is only shown that the place is kept.
    const inside = (x: Person): boolean => far(x) < KEPT || since(x) <= 20 * MINUTE && far(x) < map.get(x.id)!.far - 0.8, fresh = (x: Person): boolean => since(x) > (inside(x) ? 2 : 20) * MINUTE, defied = (x: Person): boolean => inside(x) && since(x) >= HEED;
    const q = w.humans().filter((x) => may(x) && !x.inside && far(x) < (guards ? GUARDED : 35) && w.space.sees(at, w.at(x), 40) && !(guards && (x.asleep || spent(w, x) || !fresh(x) && !defied(x)))).sort((x, y) => (guards ? Number(fresh(y)) - Number(fresh(x)) : 0) || dist2(w.at(x), at) - dist2(w.at(y), at))[0];
    // A guard shows first that the place is kept, and leaves time to go.
    if (q && guards && fresh(q)) {
      map.set(q.id, { t: w.now, far: far(q) }); p.yaw = w.space.facing(at, w.at(q)); p.anim = 'brandish'; w.touch(p); w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 0.6 });
      w.happen({ kind: 'monster.warned', filter: 'people', text: w.looks(p) + ' barred the way of ' + q.name, people: [p.id, q.id], pos: at }, { sight: 30, sound: 35, urgent: [q.id], salience: 0.8, cues: ['creature', q.name], tell: (x, s) => (x.id === p.id ? null : s ? cap(w.nameFor(x, p)) + (x.id === q.id ? ' turns to you and raises an arm. It does not come closer yet.' : ' bars the way of ' + w.nameFor(x, q) + '.') : 'Something growls, ' + w.where(x, at) + '.') });
      // It counts as a threat, and everybody answers that by what they are like.
      enter(w, p, q, false); startled(w, q); return HEED + SECOND;
    }
    if (q) hunts.set(p, (h = { prey: q.id, since: w.now, came: false }));
  }
  if (h) {
    const q = w.person(h.prey)!, a = w.at(q), d = dist2(a, at), reach = 1.3 + f.tall * 0.25; p.yaw = w.space.facing(at, a);
    if (!h.came) { h.came = true; p.anim = 'brandish'; w.touch(p); enter(w, p, q, false); w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 0.9 }); w.happen({ kind: 'monster.hunted', filter: 'people', text: p.name + ' went for ' + q.name, people: [p.id, q.id], pos: at }, { sight: 50, sound: 40, urgent: near(w, p, 22), salience: 0.9, cues: ['creature', q.name], tell: (x, s) => (x.id === p.id ? null : s ? cap(w.nameFor(x, p)) + ' comes at ' + w.nameFor(x, q) + ', growling.' : 'Something growls, ' + w.where(x, at) + '.') }); startled(w, q); return 1200; }
    // A guard wants the place left alone. Whoever gives in, turns to go or has gone is let go.
    if (n.way === 'guards' && (spent(w, q) || q !== hit && dist2(a, b.home) > FOLLOWED)) { hunts.delete(p); b.nextT = Math.max(b.nextT, w.now + 10 * MINUTE); return 6 * SECOND; }
    if (d > reach) { const ms = goto(a, 1.2, true); return ms ? Math.min(ms, 1500 + d * 60) : 3 * SECOND; }
    w.onMotion({ actor: p.id, anim: 'swing', points: [{ t: w.now, pos: at, yaw: p.yaw }, { t: w.now + 700, pos: at, yaw: p.yaw }] }); blow(w, p, q, undefined, 'full'); return p.alive ? 2200 + Math.round(1600 * chance(p.id, w.now)) : undefined;
  }
  if (p.anim === 'brandish' || p.anim === 'guard') p.anim = 'idle'; const close = w.humans().filter((q) => !w.hidden(q) && dist2(w.at(q), at) < 40).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at)); w.touch(p);
  if (n.way === 'follows') { const m = w.person(n.master); if (m?.alive && dist2(w.at(m), at) > 4) { const ms = goto(w.at(m), 2.5, dist2(w.at(m), at) > 12); /* No way there: it does not look for one again at every breath. */ return ms ? Math.min(ms, 6 * SECOND) : quiet; } return m?.alive ? 3 * SECOND : roam(b.home, b.range) + quiet; }
  if (n.way === 'flees') { const q = close[0]; if (q && dist2(w.at(q), at) < 14) return away(w.at(q)) + 2 * SECOND; return roam(b.home, b.range) + (close.length ? quiet : 40 * MINUTE); }
  if (n.night && day) return (dist2(at, b.home) > 4 ? goto(b.home) : 0) + 30 * MINUTE;
  // Hungry, it goes where people are. Fed, it keeps to its own place.
  if (n.way === 'hunts' && w.now >= b.nextT) { const all = w.humans().filter((x) => may(x) && !x.inside && !x.asleep && dist2(w.at(x), at) < 260).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; if (all) { const a = w.at(all), d = dist2(a, at), k = Math.min(1, Math.max(0, d - 18) / d), s = w.space.stand(at[0] + (a[0] - at[0]) * k, at[2] + (a[2] - at[2]) * k, 8), ms = s ? goto([s[0], 0, s[1]]) : 0; if (ms) return ms; } return roam(at, 25) + quiet; }
  return (n.way === 'guards' && dist2(at, b.home) > 6 ? goto(b.home) : chance(p.id, w.now) < 0.5 ? roam(b.home, b.range) : 0) + (close.length ? quiet : 40 * MINUTE);
}
const flat = (a: Vec3): [number, number] => [a[0], a[2]];
/** The time that somebody had as a creature is over, and they are dead again, of what they died of before. */
export function expire(w: World, p: Person): void { if (!p.alive || !p.being?.was || restore(w, p)) return; die(w, p, p.returned?.at(-1)?.cause ?? 'exhaustion'); }
