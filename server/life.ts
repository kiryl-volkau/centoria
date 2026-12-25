// Bodies, exposure, growth, birth and one shared death transition.
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Person, Region, Impairment, Thing } from './state.ts';
import type { World } from './world.ts';
import { drawGift, lookOf, newPerson } from './found.ts';
import { giftFor, kinLife, raceOf, scale, warmth } from './peoples.ts';
import { fullName } from './names.ts';
import { soulOf } from './soul.ts';
import { ail, complaints } from './illness.ts';
import { bornWith } from './wits.ts';
import { struckOnHead } from './fading.ts';
import { SHAPES, lacks, laidOn } from './laid.ts';
import { BODY } from './strange-switch.ts';
import { MODS } from './modules-switch.ts';
import { chance, clamp, dist2, hash, newId } from './util.ts';
import { marked } from './looks.ts';
import { ROOMS } from './rooms-switch.ts';

const TICK = 15 * MINUTE;
/** Bodies and beings know nothing of quarrels. fight.ts fills in what follows from one. */
export const conduct: { /** Somebody was hurt by what another did without touching them: what "They ... you" is told with. */ scathed?: (w: World, p: Person, q: Person, weight: number, what: string) => void; warden?: (w: World, p: Person) => number | undefined; killed?: (w: World, p: Person, killer: Person | undefined, seq: number) => void; /** Whose a thing is that somebody picks up, and what follows when it was not theirs to take. */ whose?: (w: World, p: Person, t: Thing) => Person[]; took?: (w: World, p: Person, t: Thing, of: Person[], seq: number) => void; reaped?: (w: World, p: Person, sown: (Id | undefined)[], seq: number) => void; /** Whether somebody means to bring in this crop, when it grows on ground that is not theirs. */ /** Who rules where somebody is, unless they refuse them, and what somebody is called for a seat they hold. */ rulerFor?: (w: World, p: Person) => Person | undefined; seated?: (w: World, p: Person) => string | undefined; mayReap?: (w: World, p: Person, plant: { x: number; z: number }) => boolean; /** Whose a crop is that somebody brings in: how much for each owner, or nothing where all of it is common. */ shares?: (w: World, p: Person, crop: string, plants: readonly { x: number; z: number; yields: number }[]) => { owner?: Id; n: number }[] | undefined; read?: (w: World, p: Person, work: Id) => void; /** A creature with a form of its own was brought down, see changed.ts. */ fallen?: (w: World, by: Person, q: Person, seq: number) => void } = {};

/** Integrate one body up to now. Only actual elapsed simulation time counts. */
export function live(w: World, p: Person): void {
  const b = p.body, hours = (w.now - b.at) / HOUR;
  b.at = w.now;
  if (hours <= 0 || p.being || p.visitor && !p.player || !p.alive) return;
  const pos = w.at(p), air = w.weather.at(w.now, pos[0], pos[2]), indoors = w.space.sheltered(pos[0], pos[2]), wetNow = w.swimming(p);
  const working = !!p.act && !['wait', 'rest', 'sit', 'sleep', 'lie_down', 'read', 'say', 'visit', 'type', 'look'].includes(p.act.step.verb);
  const infant = w.age(p) < 3, small = infant ? 0.55 : w.age(p) < 12 ? 0.75 : 1;
  b.food = clamp(b.food - 1.38 * hours * small * scale(p, 'need') * (working ? 1.15 : 1), 0, 100);
  b.water = clamp(b.water - (p.asleep ? 1.5 : 2.6) * hours * scale(p, 'thirst') * (infant ? 0.6 : 1), 0, 100);
  b.energy = clamp(b.energy + hours * (p.asleep ? 12.5 : p.act?.step.verb === 'rest' || p.posture === 'lie' || p.posture === 'collapsed' ? 3 : (working ? -6.5 : -4) * scale(p, 'tire')), 0, 100);
  let felt = air.temperature + 13 + (indoors ? ROOMS.warmth?.(w, pos) ?? 6 : -0.35 * air.windSpeed) - (air.rain + air.snow) * (indoors ? 0 : 5) + warmth(p) + (p.purse?.fur ? 3 : 0) + (w.lasting.get(p.id)?.warm ?? 0);
  for (const t of w.store.near.burning()) if (dist2(t.pos, pos) < 5) felt += 9;
  for (const id of p.caregivers) { const c = w.person(id); if (infant && c?.alive && dist2(w.at(c), pos) < 2) felt += 8; }
  const cell = w.store.t.cell.get(cellId(pos[0], pos[2]));
  if (cell) felt += cell.heat * 0.5;
  // Immersion is uncomfortable, never dangerous in itself.
  const target = Math.max(wetNow ? 48 : 0, clamp((felt - 2) * 6, 0, 100));
  b.warmth += clamp(target - b.warmth, -14 * hours, 30 * hours);
  b.stress = clamp(b.stress - 1.2 * hours, 0, 100);
  let d = 0; let why = '';
  if (b.food <= 0) { d -= 1.05; why = 'hunger'; } if (b.water <= 0) { d -= 2.1; why = 'thirst'; } if (b.warmth < 14) { d -= 2.4; why = 'cold'; } if (cell && cell.heat > 45) { d -= (cell.heat - 45) * 0.3; why = 'heat'; }
  const open = b.impairments.filter((i) => i.severity > 0.7 && i.region !== 'left hand' && i.region !== 'right hand');
  if (open.length) { d -= 0.7 * open.length; why ||= open[0]!.cause ?? 'an untreated injury'; }
  const sick = ail(w, p, hours); sick.d *= scale(p, 'ail'); if (sick.d > 0.12) { d -= sick.d; if (!why || sick.d > 0.6) why = sick.why; }
  if (!d && b.food > 22 && b.water > 18 && b.warmth > 35) d = p.asleep || p.posture !== 'stand' ? 1.1 : 0.45;
  const aged = (w.age(p) > 60 ? 0.7 : 1) * scale(p, 'heal');
  b.vitality = clamp(b.vitality + d * hours * (d > 0 ? aged : 1), 0, 100);
  if (d < 0) b.lastHarm = { cause: why, ...(b.lastHarm?.event && b.lastHarm.cause === why ? { event: b.lastHarm.event } : {}), t: w.now };
  const care = b.food > 30 && b.warmth > 40 ? (p.asleep || p.act?.step.verb === 'rest' ? 1.6 : 1) : 0.3;
  for (const i of [...b.impairments]) { i.severity = Math.max(i.lasting, i.severity - 0.006 * care * aged * hours); if (i.severity <= 0.02) b.impairments.splice(b.impairments.indexOf(i), 1); }
  if (b.vitality <= 0) return die(w, p, b.lastHarm?.cause ?? 'weakness', b.lastHarm?.event);
  if ((b.vitality < 12 || b.energy <= 0) && p.posture !== 'collapsed' && !p.asleep) return collapse(w, p);
  if (p.posture === 'collapsed' && b.vitality > 20 && b.energy > 6) { p.posture = 'lie'; w.tell(p, 'You come round slowly, lying where you fell.'); w.need(p); w.onIdle(p.id); }
  w.touch(p);
}

export function sensations(w: World, p: Person): string[] {
  const b = p.body, s: string[] = [];
  if (b.food < 6) s.push('You are weak with hunger.'); else if (b.food < 22) s.push('Hunger gnaws at you.'); else if (b.food < 42) s.push('You could eat.'); else if (b.food > 85) s.push('You are well fed.');
  if (b.water < 6) s.push('Your mouth is dry and your head pounds.'); else if (b.water < 25) s.push('You are very thirsty.'); else if (b.water < 45) s.push('You are a little thirsty.');
  if (b.energy < 10) s.push('You can hardly keep your eyes open.'); else if (b.energy < 28) s.push('You are tired.'); else if (b.energy > 85) s.push('You feel rested.');
  if (b.warmth < 16) s.push('You are numb with cold.'); else if (b.warmth < 40) s.push('You are cold.');
  if (b.vitality < 25) s.push('You feel faint and very unwell.'); else if (b.vitality < 55) s.push('You do not feel well.');
  if (p.spell) s.push(...laidOn(w, p)); if (SHAPES.now) s.push(...SHAPES.now(w, p)); const numb = !!p.spell && lacks(w, p, 'painless'); if (!numb) s.push(...complaints(p)); if (p.other) s.push(...(BODY.feel?.(w, p) ?? [])); if (p.mods) s.push(...(MODS.feel?.(w, p) ?? [])); if (b.stress > 85) s.push('Your hands are shaking and you can hardly get your breath.'); else if (b.stress > 60) s.push('Your heart is racing.');
  for (const i of b.impairments) if (i.severity > 0.12) s.push(numb ? `Your ${i.region} is wounded, and you do not feel it.` : i.cause === 'burns' && i.severity > 0.35 ? `The skin of your ${i.region} is burnt raw, and every movement tears at it.` : i.severity > 0.65 ? `Your ${i.region} hurts badly and will hardly obey you.` : i.severity > 0.35 ? `Your ${i.region} hurts when you use it.` : `Your ${i.region} aches.`);
  if (w.swimming(p)) s.push('You are in the water, afloat. Your hands are busy keeping you moving.');
  if (w.age(p) > 66) s.push('Your joints are stiff with age.');
  return s;
}

export function tick(w: World, p: Person): void {
  const before = { food: p.body.food, water: p.body.water, energy: p.body.energy, warmth: p.body.warmth };
  const hours = (w.now - p.body.at) / HOUR; live(w, p); if (p.other && p.alive) BODY.live?.(w, p, hours); if (p.mods && p.alive) MODS.live?.(w, p, hours);
  if (!p.alive) return;
  const b = p.body, crossed = (k: keyof typeof before, v: number): boolean => before[k] >= v && b[k] < v;
  if (w.age(p) < 3) {
    if (b.food < 45 || b.water < 40 || b.warmth < 38) {
      const pos = w.at(p); if (p.asleep) { p.asleep = false; w.free(p); }
      w.effect({ kind: 'sound', sound: 'cry', pos, loudness: 0.8 });
      const near = p.caregivers.filter((c) => { const q = w.person(c); return q?.alive && w.space.hears(pos, w.at(q), 40) > 0.1; });
      if (chance(w.seed, p.id, w.now) < 0.5) w.happen({ kind: 'infant.cried', filter: 'health', text: `${p.name} cried`, people: [p.id], pos }, { sound: 40, sight: 20, tell: (q) => `${cap(w.nameFor(q, p))} is crying.` });
      // Whoever is about nothing of their own goes to see at once.
      for (const id of near) { const q = w.person(id)!; if (q.asleep) wake(w, q); else if (q.routine?.auto && !q.routine.chosen) w.free(q); }
    }
    const slept = p.asleep, dark = w.weather.daylight(w.now) < 0.2; p.asleep = !(b.food < 45 || b.water < 40) && (b.energy < 40 || dark && b.energy < 88 || slept && (b.energy < 92 || dark)); if (p.asleep !== slept) w.free(p);
  } else if (!p.asleep) {
    if (crossed('food', 22) || crossed('water', 25) || crossed('energy', 14)) w.interrupt(p, 'hunger');
    if (crossed('food', 6) || crossed('water', 8) || crossed('warmth', 18) || crossed('energy', 5)) { w.tell(p, 'Your body will not let you ignore it any longer.'); w.interrupt(p, 'always'); }
  } else if (b.energy >= 97 && w.weather.daylight(w.now) > 0.2 || b.water < 5 || b.food < 3) wake(w, p);
  w.store.after(TICK, 'body', { person: p.id }, 4);
}
export function wake(w: World, p: Person): void { if (!p.asleep) return; p.asleep = false; p.posture = 'stand'; p.anim = 'idle'; p.seat = undefined; if (p.act?.timer) w.store.cancel(p.act.timer); p.act = undefined; w.tell(p, 'You wake.'); w.onIdle(p.id); w.touch(p); }

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export function drop(w: World, p: Person, what?: 'all'): void {
  const pos = w.at(p);
  for (const t of w.held(p)) if (what === 'all' || !t.attached) w.place(t, [pos[0] + 0.3 * (chance(t.id, w.now) - 0.5), pos[1] + 0.4, pos[2] + 0.3 * (chance(t.id, w.now, 1) - 0.5)]);
}
export function stop(w: World, p: Person): void {
  if (p.act?.timer) w.store.cancel(p.act.timer);
  w.halt(p); p.act = undefined; p.plan = []; p.grip = undefined; w.onCancelMind(p.id); p.mind.need = false; p.mind.request = undefined;
  if (p.lease) { w.outgoing.push({ kind: 'close_desk', lease: p.lease }); const l = w.store.t.lease.get(p.lease); if (l) { l.endedT = w.now; w.store.touch('lease', l.id); } p.lease = undefined; p.screen = undefined; }
}
export function collapse(w: World, p: Person): void {
  stop(w, p); drop(w, p); p.posture = 'collapsed'; p.anim = 'fall'; p.seat = undefined; w.touch(p);
  w.happen({ kind: 'person.collapsed', filter: 'health', text: `${p.name} collapsed`, people: [p.id], pos: w.at(p), ...(p.body.lastHarm?.event ? { parent: p.body.lastHarm.event } : {}) }, { sight: 60, sound: 12, tell: (q) => `${cap(w.nameFor(q, p))} collapses.`, interrupt: 'something_unfamiliar', salience: 0.8, cues: ['collapse'], urgent: near(w, p, 15) });
}
const near = (w: World, p: Person, r: number): Id[] => [...w.living()].filter((q) => q.id !== p.id && dist2(w.at(q), w.at(p)) < r && w.canSee(q, w.at(p), r)).map((q) => q.id);

const WEIGHT: Record<string, number> = { head: 1.7, torso: 1.25 };
/** The only way any body is hurt: collisions, tools, loads, heat, falls and gifts all arrive here. */
export function harm(w: World, p: Person, region: Region, severity: number, cause: string, parent?: number): void {
  if (!p.alive || p.being || severity < 0.02 || w.lasting.get(p.id)?.unhurt) return;
  // Luck turns some blows aside and makes others worse.
  const luck = p.spell?.luck; if (luck && (luck.untilT ?? Infinity) > w.now) { if (luck.v > 0 && chance(w.seed, p.id, w.now, 'luck') < 0.75 * luck.v) { w.tell(p, 'It misses you by a hair.'); return; } if (luck.v < 0) severity *= 1 - 0.7 * luck.v; }
  if (p.mods && MODS.struck) { severity = MODS.struck(w, p, severity, cause); if (severity < 0.02) { if (p.body.vitality <= 0) die(w, p, cause, parent); return; } }
  const b = p.body, old = b.impairments.find((i) => i.region === region);
  if (old) { old.severity = clamp(old.severity + severity * 0.8, 0, 1); if (old.severity > 0.75) old.lasting = Math.max(old.lasting, 0.12); }
  else b.impairments.push({ id: newId('im'), region, severity: clamp(severity, 0, 1), lasting: severity > 0.7 ? 0.1 : 0, cause } satisfies Impairment);
  if (region === 'head' && severity > 0.25) struckOnHead(w, p, severity);
  marked(w, p, region, severity, cause);
  b.vitality = clamp(b.vitality - severity * 48 * (WEIGHT[region] ?? 0.5), 0, 100); b.stress = clamp(b.stress + severity * 60, 0, 100);
  const pos = w.at(p);
  p.expression = 'pain';
  const seq = w.happen({ kind: 'person.hurt', filter: 'health', text: `${p.name} was hurt: ${region}, from ${cause}`, people: [p.id], pos, ...(parent ? { parent } : {}) }, { sight: 45, sound: severity > 0.4 ? 45 : severity > 0.3 ? 20 : 5, tell: (q, sees) => (q.id === p.id ? null : severity > 0.4 && !sees ? `Somebody screams in pain, ${w.where(q, pos)}.` : `${cap(w.nameFor(q, p))} is ${severity > 0.4 ? 'badly hurt and screams' : 'hurt'}.`), urgent: near(w, p, 8), salience: 0.6 });
  b.lastHarm = { cause, event: seq, t: w.now };
  // Nobody bears such pain in silence, and nobody close by sleeps through it.
  if (severity > 0.4) { w.effect({ kind: 'sound', sound: 'cry', pos, loudness: 1 }); for (const q of w.humans()) if (q.asleep && q.id !== p.id && !q.visitor && w.age(q) >= 3 && w.space.hears(pos, w.at(q), 45) > 0.15) { wake(w, q); w.tell(q, `Somebody screams in pain, ${w.where(q, pos)}.`); w.interrupt(q, 'always'); } }
  w.tell(p, `${severity > 0.4 ? 'Terrible pain' : 'Pain'} in your ${region}.`); w.remember(p, `I was hurt in the ${region} by ${cause}.`, { salience: 0.7, cues: [region, cause] });
  if (/hand|arm/.test(region) && severity > 0.4) drop(w, p);
  if (b.vitality <= 0) return die(w, p, cause, seq);
  if (b.vitality < 12) return collapse(w, p);
  if (p.asleep) wake(w, p); else w.interrupt(p, 'always');
}
/** Kinetic energy delivered to a body. Everyday contact stays below the threshold. */
export function impact(w: World, p: Person, joules: number, region: Region, cause: string, parent?: number): void { if (joules > 55) harm(w, p, region, clamp((joules - 40) / 850, 0.04, 1), cause, parent); }

export function die(w: World, p: Person, cause: string, parent?: number): void {
  if (!p.alive || p.being) return; if (p.mods && MODS.dying?.(w, p, cause)) return;
  stop(w, p);
  p.alive = false; p.diedT = w.now; p.causeOfDeath = cause; p.posture = 'dead'; p.anim = 'idle'; p.asleep = false; p.body.vitality = 0; p.riding = undefined; p.rideAt = undefined;
  drop(w, p, 'all');
  for (const o of w.store.t.offer.values()) if (o.state === 'open' && (o.from === p.id || o.to === p.id)) { o.state = 'lapsed'; w.store.touch('offer', o.id); }
  for (const b of [...w.store.t.birth.values()]) if (b.bearer === p.id) { w.store.drop('birth', b.id); w.store.emit({ kind: 'birth.lost', filter: 'people', text: `An expected child was lost with ${p.name}`, people: [p.id] }); }
  for (const g of w.store.t.group.values()) for (const m of g.members) if (m.person === p.id && !m.untilT) { m.untilT = w.now; w.store.touch('group', g.id); }
  // A player was somebody here, and dies like anybody else.
  if (p.player && p.visitor) { p.visitor = undefined; w.store.meta.population++; }
  if (!p.visitor) {
    p.deathSeq = w.happen({ kind: 'person.died', filter: 'people', text: `${p.name} died at ${Math.floor(w.years(p))}. Cause: ${cause}`, people: [p.id], pos: w.at(p), ...(parent ? { parent } : {}) }, { sight: 40, tell: (q) => `${cap(w.nameFor(q, p))} is no longer breathing.`, urgent: near(w, p, 25), salience: 1, cues: ['death', p.name] });
    if (/^(?:a blow with|an arrow)/.test(cause)) { const e = w.store.events({ ref: p.id, limit: 80 }).find((x) => (x.kind === 'fight.struck' || x.kind === 'fight.shot') && x.people[1] === p.id); conduct.killed?.(w, p, w.person(e?.people[0]), p.deathSeq); }
    // A fire or a frost that somebody sent is that person's deed as much as a blow is.
    else if (/^(?:burns|cold|a fall in a gust)$/.test(cause) && p.body.lastHarm && w.now - p.body.lastHarm.t < 60_000) conduct.killed?.(w, p, undefined, p.deathSeq);
    w.store.meta.population--;
    w.outgoing.push({ kind: 'retire', person: p.id, island: p.island });
    for (const q of w.humans()) if (q.caregivers.includes(p.id)) { w.store.emit({ kind: 'care.interrupted', filter: 'people', text: `${q.name} lost a caregiver`, people: [q.id, p.id], parent: p.deathSeq }); }
  }
  w.touch(p);
}

export function schedule(w: World, p: Person): void {
  w.store.after(chance(w.seed, p.id, 'tick') * TICK, 'body', { person: p.id }, 4);
  for (const a of [3, 12, 18, 60]) { const t = w.ripeAt(p, a); if (t > w.now) w.store.at(t, 'age', { person: p.id, age: a }, 2); }
  w.store.at(Math.max(w.now + DAY, w.ripeAt(p, p.lifespan)), 'old_age', { person: p.id }, 2);
}
export function comeOfAge(w: World, p: Person, age: number): void {
  if (!p.alive) return;
  p.voice.stage = w.stage(p) as never;
  if (age === 18 && !p.gifts.some((g) => g.stage === 'adult')) {
    const g = giftFor(p.look.blood, w.seed, p.id, 'adult', drawGift(w.seed, p.id, 'adult'));
    const came = p.look.blood ? 'came of age' : 'turned eighteen';
    if (!g) { w.store.emit({ kind: 'person.aged', filter: 'people', text: `${p.name} is grown now`, people: [p.id], pos: w.at(p) }); w.touch(p); return; }
    p.gifts.push({ ...g, stage: 'adult', drawnT: w.now, readyT: w.now });
    // Only a strong one makes itself plain on the day. The others have to be found out.
    if (g.tier === 'gold' || g.tier === 'legendary') { p.gifts.at(-1)!.knownT = w.now; w.tell(p, `Something new settles in you today. ${giftFeeling(g.family)}`); w.remember(p, `On the day I ${came} a second gift came to me. ${giftFeeling(g.family)}`, { salience: 0.95, cues: ['gift', g.family] }); }
    else { w.tell(p, 'Something in you is different today, and you cannot say what.'); w.remember(p, 'On the day I ' + came + ' something in me was different, and I could not say what.', { salience: 0.6, cues: ['gift'] }); }
    w.store.emit({ kind: 'gift.drawn', filter: 'people', text: `${p.name} ${p.look.blood ? 'came of age' : 'turned 18'} and drew a ${g.tier} gift of ${g.family}`, people: [p.id], pos: w.at(p), certainty: 'recorded' });
    w.interrupt(p, 'always');
  } else w.store.emit({ kind: 'person.aged', filter: 'people', text: `${p.name} reached the age of ${Math.round(w.years(p))}`, people: [p.id], pos: w.at(p) });
  if (age === 3) { p.caregivers = [...new Set(p.caregivers)]; w.need(p); }
  w.touch(p);
}
export const giftFeeling = (f: string): string => ({ air: 'You can feel the air lean when you mean it to.', heat: 'You can feel warmth gather or leave where you attend.', bond: 'You can feel how things hold to one another, and hold them tighter.', echo: 'Sounds stay with you, and can be given back.' })[f]!;

/** Close family link: ancestry, a shared parent or grandparent, or a board-declared kin group. */
export function related(w: World, a: Person, b: Person): boolean {
  if (a.kin && a.kin === b.kin) return true;
  const up = (p: Person, depth: number): Set<Id> => { const s = new Set([p.id]); if (depth) for (const id of p.parents) { const q = w.person(id); if (q) for (const x of up(q, depth - 1)) s.add(x); } return s; };
  const x = up(a, 2);
  for (const id of up(b, 2)) if (x.has(id)) return true;
  return a.caregivers.includes(b.id) || b.caregivers.includes(a.id);
}
/** Near the ceiling a people that has become few finds places held for it, or those who live short would vanish from a full world. */
function kept(w: World, mine: string): number {
  const n: Record<string, number> = {}; for (const p of w.humans()) if (!p.visitor) n[raceOf(p)] = (n[raceOf(p)] ?? 0) + 1; for (const x of w.store.t.birth.values()) { const p = w.person(x.bearer); if (p) n[raceOf(p)] = (n[raceOf(p)] ?? 0) + 1; }
  const all = Object.keys(n), least = all.length > 1 ? Math.floor((0.6 * w.store.meta.limits.maxPopulation) / all.length) : 0; return all.reduce((s, k) => (k === mine ? s : s + Math.max(0, least - n[k]!)), 0);
}
/** Both current, adult and unrelated, with a reserved place. Returns a perceptible reason when it cannot begin. */
export function conceive(w: World, a: Person, b: Person): string | null {
  const bearer = a.bears ? a : b, other = bearer === a ? b : a;
  if (w.age(a) < 18 || w.age(b) < 18 || !a.alive || !b.alive || related(w, a, b) || a.bears === b.bears) return 'It is not to be, for the two of you.';
  if ([...w.store.t.birth.values()].some((x) => x.bearer === bearer.id)) return 'A child is already on the way.';
  if (w.store.meta.population + w.store.t.birth.size >= w.store.meta.limits.maxPopulation - kept(w, raceOf(bearer))) { w.store.emit({ kind: 'limit.population', filter: 'operator', text: 'The population ceiling stopped a birth from being scheduled', people: [a.id, b.id] }); return 'It does not happen this time.'; }
  if (a.look.blood || b.look.blood) { const f = (scale(a, 'fertile') + scale(b, 'fertile')) / 2; if (chance(a.id, b.id, Math.floor(w.now / DAY), 'child') >= f) return 'It does not happen this time.'; }
  const seq = w.store.emit({ kind: 'birth.expected', filter: 'people', text: `${a.name} and ${b.name} are expecting a child`, people: [bearer.id, other.id], pos: w.at(bearer) });
  const id = newId('bt');
  w.store.put('birth', { id, bearer: bearer.id, other: other.id, dueT: w.now + 3 * DAY, seq }); w.store.after(3 * DAY, 'birth', { birth: id }, 1);
  return null;
}
export function birth(w: World, id: Id): void {
  const due = w.store.t.birth.get(id), bearer = w.person(due?.bearer);
  if (!due || !bearer?.alive) return;
  w.store.drop('birth', id);
  const other = w.person(due.other), pid = newId('pp'), at: Vec3 = [...w.at(bearer)];
  // Among a few dozen people plain luck can leave a whole generation of one kind. Births lean a little towards what is rarer.
  const young = w.humans().filter((q) => q.island === bearer.island && w.age(q) < 40), girl = chance(w.seed, pid, 'b') < clamp(0.5 + 0.7 * (0.5 - young.filter((q) => q.bears).length / Math.max(1, young.length)), 0.3, 0.7);
  const p = newPerson(w.seed, { id: pid, name: 'child of ' + fullName(bearer), named: false, island: w.space.islandOf(at[0], at[2]) ?? bearer.island, bornT: w.now, bears: girl, look: lookOf(w.seed, pid, girl, other ? [bearer.look, other.look] : [bearer.look]), tongue: bearer.tongue, pos: at, calendar: w.store.meta.calendar });
  p.fluency = {}; p.parents = [bearer.id, ...(other ? [other.id] : [])]; p.caregivers = [bearer.id, ...(other?.alive ? [other.id] : [])]; p.home = bearer.home!; p.posture = 'lie'; p.voice.stage = 'child'; p.mind.need = false; p.body.at = w.now;
  // Children take after the people they come from, so a village keeps its temper over the generations. Upbringing does the rest.
  p.dispositions = natureOf(pid, [bearer, ...(other ? [other] : [])]);
  p.life = kinLife(p.look.blood, raceOf(bearer) !== 'human');
  const g = giftFor(p.look.blood, w.seed, pid, 'birth', drawGift(w.seed, pid, 'birth')); if (g) p.gifts.push({ ...g, stage: 'birth', drawnT: w.now, readyT: 0 }); soulOf(w, p); bornWith(w, p);
  w.store.put('person', p); w.store.meta.population++; schedule(w, p);
  w.happen({ kind: 'person.born', filter: 'people', text: `${bearer.name} gave birth to a child`, people: [bearer.id, pid, ...(other ? [other.id] : [])], pos: at, parent: due.seq }, { sight: 25, sound: 20, tell: (q) => (q.id === bearer.id ? 'You have given birth to a child.' : `${cap(w.nameFor(q, bearer))} has a newborn child.`), salience: 0.95, cues: ['birth', 'child'], urgent: [bearer.id, ...(other ? [other.id] : [])] });
  w.tell(bearer, 'Your child is born. The child has no name yet.'); bearer.body.energy = Math.min(bearer.body.energy, 30); w.need(bearer);
}
const CLASH = [['peaceable', 'quick to anger'], ['peaceable', 'fierce'], ['patient', 'quick to anger'], ['fearless', 'timid'], ['fierce', 'timid'], ['merciful', 'fierce'], ['talkative', 'private'], ['patient', 'restless'], ['careful with tools', 'forgetful'], ['fond of routine', 'easily bored']];
export const clash = (a: string, b: string): boolean => a === b || CLASH.some((c) => c.includes(a) && c.includes(b));
/** Three things somebody is known for from the cradle: most of them from mother and father, the rest their own. */
function natureOf(id: Id, parents: readonly Person[]): string[] {
  const given = [...new Set(parents.flatMap((q) => q.dispositions))], out: string[] = [], take = (from: readonly string[], k: string): void => { const d = [...from].filter((x) => !out.some((y) => clash(x, y))).sort((a, b) => chance(id, a, k) - chance(id, b, k))[0]; if (d) out.push(d); };
  for (let i = 0; i < 3; i++) take(given.length && chance(id, 'after', i) < 0.62 ? given : [...DISPOSITIONS, ...INBORN], 'nature' + i); while (out.length < 3) { const n = out.length; take(DISPOSITIONS, 'more' + n); if (out.length === n) break; } return out;
}
/** Beside the everyday ones. Being devout is not among them, that is learned. */
const INBORN = ['fierce', 'proud', 'merciful', 'loyal', 'stern', 'ambitious'];
export const DISPOSITIONS = ['patient', 'restless', 'curious about small things', 'slow to trust', 'quick to laugh', 'careful with tools', 'fond of routine', 'blunt', 'easily moved', 'stubborn', 'generous', 'private', 'talkative', 'watchful', 'easily bored', 'gentle with animals and children', 'proud of good work', 'forgetful', 'quick to anger', 'peaceable', 'fearless', 'timid'];
export const cellId = (x: number, z: number): Id => 'c' + Math.floor(x / 4) + '_' + Math.floor(z / 4);
