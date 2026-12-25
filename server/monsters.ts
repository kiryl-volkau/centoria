// How the creatures of shared/beasts.ts live: what they notice, what they are after, what they give way to, where they go home to.
// People meet only what can be seen, heard and smelt of them. Nobody under thirteen is ever gone for.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import { dateOf } from '../shared/units.ts';
import { BEASTS, KINDS_OF_BEAST, beastOf, formOf, type BeastId, type BeastKind, type Haunt } from '../shared/beasts.ts';
import { inDeeps } from '../shared/deeps.ts';
import { isBeast, perish } from './animals.ts';
import { DEEPS } from './deeps-switch.ts';
import { blow, enter, lastBlow, small, spent, startled } from './fight.ts';
import { WILD, type Nature } from './form.ts';
import { lookOf, newPerson } from './found.ts';
import type { Habit } from './habit.ts';
import { id as raw, spot } from './habit.ts';
import { conduct } from './life.ts';
import { consume, spawn } from './matter.ts';
import type { Person, Thing } from './state.ts';
import { chance, clamp, dist2, newId } from './util.ts';
import { VERBS, arrive, cap, personOf, thingOf, travel } from './verbs.ts';
import type { World } from './world.ts';

/** What other parts are told of: the old age, when one of its creatures falls near somebody, and the lair it belonged to. */
export const FELL: { told: ((w: World, q: Person, by: Person | undefined) => void)[] } = { told: [] };
export const kindOf = (p: Person | undefined): BeastKind | undefined => beastOf(p?.being?.form);
const flat = (a: Vec3): [number, number] => [a[0], a[2]];
const lamp = (w: World, q: Person): Thing | undefined => w.held(q).find((t) => t.model === 'lantern' && (t.state?.lit ?? 0) > 0.05);
const fireBy = (w: World, a: Vec3, r: number): Vec3 | undefined => { for (const i of w.store.near.glow) { const t = w.thing(i); if (t && (t.state?.burning ?? 0) > 0.1) { const p = w.posOfThing(t); if (dist2(p, a) < r) return p; } } for (const c of w.store.t.cell.values()) if (c.fire > 0.1 && Math.hypot(c.x - a[0], c.z - a[2]) < r) return [c.x, a[1], c.z]; return undefined; };
/** The settlement a place belongs to, or the nearest one out in the wild. */
export const siteBy = (w: World, a: Vec3): Id => w.space.islandOf(...flat(a)) ?? [...w.store.meta.sites].sort((x, y) => Math.hypot(x.x - a[0], x.z - a[2]) - Math.hypot(y.x - a[0], y.z - a[2]))[0]!.id;

/** One of a kind, at a place that is its home from now on. */
export function bring(w: World, kind: BeastId, at: Vec3, o: { home?: Vec3; range?: number; lair?: string; hours?: number; master?: Id } = {}): Person | undefined {
  const k: BeastKind = BEASTS[kind], wet = k.bound === 'water', s = wet ? flat(at) : w.space.stand(at[0], at[2], 8) as [number, number] | undefined; if (!s) return undefined;
  const pos: Vec3 = [s[0], wet ? w.space.surface(...s) - 0.5 : w.space.ground(s[0], s[1]), s[1]], id = newId('an'), nature: Nature = { way: k.way === 'guards' ? 'guards' : k.way === 'hunts' ? 'hunts' : 'wanders', strength: k.strength, tough: k.tough, speed: k.speed, ...(k.night ? { night: true } : {}), ...(o.master ? { master: o.master } : {}) };
  const p = newPerson(w.seed, { id, name: k.name, named: false, island: siteBy(w, o.home ?? pos), bornT: w.now - 5 * w.year, bears: false, look: lookOf(w.seed, id, false), tongue: '', pos, calendar: w.store.meta.calendar });
  p.fluency = {}; p.mind.need = false; p.body.at = w.now; p.yaw = chance(id, 'yaw') * 6.283; p.being = { kind: 'monster', role: o.lair ?? 'wild', home: [...(o.home ?? pos)], range: o.range ?? (k.bound === 'root' ? 0 : k.way === 'lurks' ? 6 : 16), energy: 100, nextT: w.now + Math.round((o.hours ? 0.02 + chance(id, 'fed') * 0.3 : 0.1 + chance(id, 'fed') * 1.2) * DAY), echoes: [], form: formOf(kind), nature, ...(o.hours ? { endsT: w.now + o.hours * HOUR } : {}) };
  w.store.put('person', p); w.store.after(1000 + Math.round(chance(id, 'first') * 4000), 'being', { person: id }, 6); return p;
}

// ---------------------------------------------------------------- noticing
/** Whether a creature is aware of somebody, by the sense it has. Whoever understands that sense can pass. */
/** Those who steer themselves have no path, only the gait they are in. */
const moves = (q: Person): boolean => !!q.motion || !!q.visitor && ['walk', 'run', 'swim', 'climb'].includes(q.anim);
const loud = (q: Person): boolean => moves(q) || !!q.act && ['strike', 'dig', 'push', 'pull', 'cut', 'say', 'sing', 'use', 'play'].includes(q.act.step.verb);
export function notices(w: World, p: Person, q: Person, k: BeastKind): boolean {
  if (w.hidden(q)) return false; const at = w.at(p), a = w.at(q), d = dist2(a, at); if (d > k.alert || Math.abs(a[1] - at[1]) > 6) return false; if (inDeeps(...flat(at)) !== inDeeps(...flat(a))) return false;
  if (k.sense === 'hearing') return d < 1.6 || loud(q) && d < k.alert * (moves(q) ? 1 : 0.7); if (k.sense === 'smell') return d < k.alert * 0.4 || w.space.sees(at, a, k.alert); if (k.sense === 'warmth') return w.space.sees(at, a, k.alert);
  const dark = inDeeps(...flat(at)) || w.weather.daylight(w.now) < 0.3; return (d < 6 || !dark || !!lamp(w, q) || w.lit(a)) && w.space.sees(at, a, k.alert);
}
/** Great noises of the last moments: bells, drums, iron on iron, something that crashes down. What a creature cries itself does not count. */
const dins = new WeakMap<World, { at: Vec3; t: number; far: number }[]>(), LOUD = new Set(['bell', 'drum', 'hammer', 'crash', 'thunder', 'clash']);
export function resounds(w: World, e: { kind: string; pos: Vec3; sound?: unknown; loudness?: unknown }): void { const l = Number(e.loudness ?? 0.5); if (e.kind !== 'sound' || !LOUD.has(String(e.sound)) || l < 0.3) return; const a = (dins.get(w) ?? []).filter((x) => w.now - x.t < 15 * SECOND); a.push({ at: [...e.pos], t: w.now, far: 12 + 30 * Math.min(1, l) }); dins.set(w, a.slice(-12)); }
const boom = (w: World, a: Vec3): Vec3 | undefined => dins.get(w)?.find((x) => w.now - x.t < 15 * SECOND && dist2(x.at, a) < x.far && inDeeps(...flat(x.at)) === inDeeps(...flat(a)))?.at;
/** What keeps this creature off somebody just now. */
function warded(w: World, q: Person, k: BeastKind): Vec3 | undefined { const a = w.at(q); if (k.shuns?.includes('light') && lamp(w, q)) return a; if (k.shuns?.includes('fire')) return fireBy(w, a, 6); return undefined; }
const din = (w: World, at: Vec3): Vec3 | undefined => { const b = boom(w, at); if (b) return b; for (const q of w.humans()) if (q.act && ['sing', 'play'].includes(q.act.step.verb) === false && q.act.step.verb === 'say' && q.act.step.manner === 'shout' && dist2(w.at(q), at) < 22) return w.at(q); return undefined; };

// ---------------------------------------------------------------- its own life
interface Hunt { prey: Id; since: number; came: boolean; last: number; hush?: number }
const hunts = new WeakMap<Person, Hunt>(), warned = new WeakMap<Person, Map<Id, number>>(), lost = new WeakMap<Person, number>();
export const huntedBy = (w: World, q: Person, r = 30): Person | undefined => w.beings().find((p) => p.being?.form?.kind && hunts.get(p)?.prey === q.id && dist2(w.at(p), w.at(q)) < r);
/** Where somebody was warned off within the last days, and how far round each keeper they stay away. */
export const barring = (w: World, q: Person): { at: Vec3; r: number }[] => w.beings().filter((p) => p.alive && p.being?.form?.kind && (p.skills.trust ?? 0) < 1 && w.now - (warned.get(p)?.get(q.id) ?? -Infinity) < 10 * DAY && kindOf(p)?.way === 'guards').map((p) => { const b = (p.being as { home?: Vec3; range?: number }); return { at: b.home ?? w.at(p), r: (b.range ?? 6) + 1 }; });
const see = (w: World, p: Person, kind: string, text: string, tell: (q: Person) => string, o: { sight?: number; sound?: number; heard?: string; people?: Id[]; things?: Id[]; salience?: number; urgent?: Id[] } = {}): number => { const at = w.at(p); return w.happen({ kind, filter: 'people', text, people: [p.id, ...(o.people ?? [])], pos: at, ...(o.things ? { things: o.things } : {}) }, { sight: o.sight ?? 30, ...(o.sound ? { sound: o.sound } : {}), ...(o.urgent ? { urgent: o.urgent } : {}), salience: o.salience ?? 0.5, cues: ['creature', kindOf(p)?.many ?? 'creature'], tell: (q, s) => (q.id === p.id ? null : s ? tell(q) : o.heard ? cap(o.heard) + ', ' + w.where(q, at) + '.' : null) }); };
const HEARD: Record<BeastKind['call'], string> = { squeal: 'something squeals', hum: 'something hums', howl: 'something howls', grind: 'stone grinds on stone', click: 'something clicks, many times', hiss: 'something hisses', snort: 'something snorts', bell: 'a sound like a small bell', whisper: 'something whispers', cough: 'something coughs, very low', shriek: 'something shrieks overhead', chatter: 'small voices chatter', clank: 'metal strikes on stone, evenly', scrape: 'something scrapes along the floor', moan: 'somebody moans', roar: 'something roars', creak: 'wood creaks', silence: 'every sound goes dull', rumble: 'the ground rumbles' };

/** Whoever found no way to somebody does not start at them again at once. */
const foiled = new WeakMap<Person, number>();
WILD.tick = (w, p) => {
  const b = p.being!, n = b.nature!, f = b.form!, k = beastOf(f)!; if (!p.alive) { if (!b.was) w.store.drop('person', p.id); return undefined; }
  const at0 = w.at(p); if (b.endsT && !b.was && w.now >= b.endsT) { if (w.speed > 60 || !w.living().some((q) => !q.being && dist2(w.at(q), at0) < 70)) { for (const t of w.held(p)) w.place(t, at0); w.store.drop('person', p.id); return undefined; } }
  if (p.motion) { if (p.motion.points.at(-1)!.t > w.now) w.halt(p); else arrive(w, p); }
  const at = w.at(p), below = inDeeps(...flat(at)), day = !below && w.weather.daylight(w.now) > 0.3, fast = w.speed > 60, quiet = fast ? 15 * MINUTE : 14 * SECOND; p.body.vitality = clamp(p.body.vitality + ((w.now - (p.body.at || w.now)) / HOUR) * 1.2, 0, 100); p.body.at = w.now; w.touch(p);
  const still = k.bound === 'root' || k.bound === 'water', goto = (to: Vec3, r = 1.2, run = false): number => { if (still) return 0; const pts = w.space.route(at, { x: to[0], z: to[2] }, r, 'close'); return pts?.length ? travel(w, p, pts as [number, number][], run ? 'run' : undefined) : 0; };
  const roam = (c: Vec3, r: number): number => { const a = chance(p.id, w.now, 'a') * 6.283, d = r * (0.3 + 0.7 * chance(p.id, w.now, 'r')), s = w.space.stand(c[0] + Math.cos(a) * d, c[2] + Math.sin(a) * d, 5); return s ? goto([s[0], 0, s[1]]) : 0; };
  const away = (c: Vec3, far = 20): number => { const l = dist2(c, at) || 1; for (const t of [0, 0.7, -0.7, 1.5, -1.5]) { const x = (at[0] - c[0]) / l, z = (at[2] - c[2]) / l, s = w.space.stand(at[0] + (x * Math.cos(t) - z * Math.sin(t)) * far, at[2] + (x * Math.sin(t) + z * Math.cos(t)) * far, 6); if (s) { const ms = goto([s[0], 0, s[1]], 1.2, true); if (ms) return ms; } } return goto(b.home, 1.2, true); };
  const folk = w.living().filter((q) => !q.being && q.alive && dist2(w.at(q), at) < 60), near = folk.filter((q) => notices(w, p, q, k)).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at)), calm = close(p);
  function close(x: Person): number { return x.skills.trust ?? 0; }
  // Never a child, never somebody who lies helpless, never the one it keeps to.
  const may = (q: Person | undefined): q is Person => !!q?.alive && !q.being && q.id !== n.master && !small(w, q) && !w.hidden(q) && q.posture !== 'collapsed' && (k.bound === 'water' || !w.swimming(q));
  const foe = lastBlow(p), hit = foe && w.now - foe.t < 90 * SECOND ? w.person(foe.by) : undefined; if (hit) n.master = undefined;
  // Whatever lives wants to go on living.
  if (hit && (k.mind === 'beast' || k.mind === 'clever') && p.body.vitality < 32) { hunts.delete(p); b.nextT = Math.max(b.nextT, w.now + 2 * DAY); return away(w.at(hit), 26) + 2 * SECOND; }
  if (k.shuns?.includes('noise')) { const d = hit ? boom(w, at) : din(w, at); if (d) { hunts.delete(p); b.nextT = Math.max(b.nextT, w.now + 6 * HOUR); see(w, p, 'monster.fled', k.name + ' gave way to the noise', (q) => cap(w.nameFor(q, p)) + ' shrinks from the noise and makes off.'); return away(d, 30) + 2 * SECOND; } }
  if (n.master) { const m = w.person(n.master); if (m?.alive) { const a = w.at(m), d = dist2(a, at); if (inDeeps(...flat(a)) !== below || d > 120) { if (d > 120 && w.now - (lost.get(p) ?? w.now) > 3 * DAY) n.master = undefined; lost.set(p, lost.get(p) ?? w.now); return quiet; } lost.delete(p); return d > 4 ? Math.min(goto(a, 2.5, d > 12) || quiet, 6 * SECOND) : quiet; } n.master = undefined; }

  // ---------------- somebody it goes for
  let h = hunts.get(p); const range = k.way === 'guards' ? b.range + 5 : k.way === 'lurks' ? 9 : 60;
  if (h) { const q = w.person(h.prey); if (!may(q) || w.now - h.since > 4 * MINUTE || dist2(w.at(q), b.home) > range && k.way !== 'hunts' || q && !notices(w, p, q, k) && w.now - h.last > 9 * SECOND) { b.nextT = Math.max(b.nextT, w.now + (q && (q.posture === 'collapsed' || !q.alive) ? Math.round((1 + chance(p.id, w.now, 'fed')) * DAY) : 40 * MINUTE)); hunts.delete(p); h = undefined; } else if (notices(w, p, q!, k)) h.last = w.now; }
  // One that hunts by ear loses whoever keeps quite still.
  if (h?.came && k.sense === 'hearing') { const q = w.person(h.prey)!; if (loud(q) || q.act?.step.verb === 'guard' || hit?.id === q.id && w.now - foe!.t < 8 * SECOND) h.hush = undefined; else if (w.now - (h.hush ??= w.now) >= 4 * SECOND) { hunts.delete(p); b.nextT = Math.max(b.nextT, w.now + 40 * MINUTE); return (away(w.at(q), 18) || quiet) + SECOND; } }
  if (!h && may(hit) && dist2(w.at(hit), at) < 30) hunts.set(p, (h = { prey: hit.id, since: w.now, came: true, last: w.now }));
  if (!h) { const ward = near.map((q) => warded(w, q, k)).find(Boolean); if (ward && dist2(ward, at) < 11 && !still) { const ms = away(ward, 16); if (ms > 300) return ms + 2 * SECOND; /* Nowhere to go: it makes itself large and waits for the light to leave. */ p.yaw = w.space.facing(at, ward); if (p.anim !== 'guard') w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 0.35 }); p.anim = 'guard'; w.touch(p); return 3 * SECOND; } }
  if (!h && calm < 1 && !(n.night && day) && w.now >= (foiled.get(p) ?? 0)) {
    const q = near.find((x) => may(x) && !x.inside && !warded(w, x, k)), d = q ? dist2(w.at(q), at) : 99;
    if (q && (k.way === 'hunts' && w.now >= b.nextT && (k.food === 'flesh' || folk.length < 3 && d < 12) || k.way === 'lurks' && w.now >= b.nextT && d < k.alert && dist2(w.at(q), b.home) < 9 || k.way === 'keeps' && k.strength > 1 && k.mind === 'beast' && d < 4.5 && chance(p.id, w.now, 'charge') < 0.4)) hunts.set(p, (h = { prey: q.id, since: w.now, came: false, last: w.now }));
    if (!h && q && k.way === 'guards' && dist2(w.at(q), b.home) < b.range) {
      const pass = w.held(q).some((t) => t.special?.data.pass === true || t.model === 'seal' && t.special?.kind === 'old'), map = warned.get(p) ?? new Map<Id, number>(); warned.set(p, map); const first = map.get(q.id);
      if (pass) { if (!first) { map.set(q.id, w.now); w.tell(q, cap(w.nameFor(q, p)) + ' looks at what you carry, and steps aside.'); } return quiet; }
      if (first === undefined || w.now - first > 2 * MINUTE) { map.set(q.id, w.now); p.yaw = w.space.facing(at, w.at(q)); p.anim = 'brandish'; w.effect({ kind: 'sound', sound: k.mind === 'machine' ? 'clash' : 'cry', pos: at, loudness: 0.7 }); see(w, p, 'monster.warned', k.name + ' barred the way of ' + q.name, (x) => cap(w.nameFor(x, p)) + (x.id === q.id ? ' turns to you and raises an arm. It does not come closer yet.' : ' bars the way of ' + w.nameFor(x, q) + '.'), { people: [q.id], sound: 35, heard: HEARD[k.call], urgent: near.map((x) => x.id), salience: 0.8 }); if (!q.visitor) w.interrupt(q, 'always'); return 21 * SECOND; }
      if (w.now - first >= 20 * SECOND && dist2(w.at(q), b.home) < Math.min(b.range, 6) && !spent(w, q)) hunts.set(p, (h = { prey: q.id, since: w.now, came: false, last: w.now }));
    }
  }
  if (h) {
    const q = w.person(h.prey)!, a = w.at(q), d = dist2(a, at), reach = 1.3 + f.tall * 0.25 + (k.bound === 'water' ? 1.6 : k.bound === 'root' ? 1.2 : 0); p.yaw = w.space.facing(at, a);
    if (!h.came) { h.came = true; p.anim = 'brandish'; enter(w, p, q, false); w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 0.5 + 0.5 * k.terror }); see(w, p, 'monster.hunted', k.name + ' went for ' + q.name, (x) => cap(w.nameFor(x, p)) + ' comes at ' + w.nameFor(x, q) + '.', { people: [q.id], sight: 50, sound: 40, heard: HEARD[k.call], urgent: folk.filter((x) => w.canSee(x, at, 25)).map((x) => x.id), salience: 0.9 }); if (!q.visitor) startled(w, q); return 1300; }
    // A keeper wants the place left alone. Whoever gives in or turns to go is let go.
    if (k.way === 'guards' && spent(w, q)) { hunts.delete(p); foiled.set(p, w.now + 2 * MINUTE); p.anim = 'guard'; w.touch(p); return 6 * SECOND; }
    // One that only wanted room has it once the other lies low.
    if (k.way === 'keeps' && spent(w, q)) { hunts.delete(p); foiled.set(p, w.now + 20 * MINUTE); return (away(a, 18) || quiet) + SECOND; }
    if (d > reach) { if (still) { hunts.delete(p); return 4 * SECOND; } const ms = goto(a, 1.2, true); if (!ms) { hunts.delete(p); foiled.set(p, w.now + (fast ? 30 : 3) * MINUTE); return 5 * SECOND; } return Math.min(ms, 1200 + d * 60); }
    w.onMotion({ actor: p.id, anim: 'swing', points: [{ t: w.now, pos: at, yaw: p.yaw }, { t: w.now + 700, pos: at, yaw: p.yaw }] }); blow(w, p, q, undefined, 'full'); return p.alive ? 2400 + Math.round(1700 * chance(p.id, w.now)) : undefined;
  }
  if (p.anim === 'brandish' || p.anim === 'guard') p.anim = 'idle';
  if (still) return near.length ? 2 * SECOND : folk.length ? 5 * SECOND : 40 * MINUTE;
  if (n.night && day) return (dist2(at, b.home) > 4 ? goto(b.home) : 0) + 30 * MINUTE;

  // ---------------- what it is after besides people
  if (w.now >= b.nextT) {
    if (k.food === 'light') { const t = [...w.store.near.glow].map((i) => w.thing(i)).filter((x): x is Thing => !!x && x.model === 'lantern' && dist2(w.posOfThing(x), at) < k.alert && inDeeps(...flat(w.posOfThing(x))) === below).sort((x, y) => dist2(w.posOfThing(x), at) - dist2(w.posOfThing(y), at))[0];
      if (t) { const a = w.posOfThing(t); if (dist2(a, at) > 1.8) return Math.min(goto(a, 1.2) || quiet, 3 * SECOND); t.state = { ...t.state, lit: 0 }; w.touchThing(t); b.nextT = w.now + (k.mind === 'dead' ? 2 : 20) * MINUTE; const by = t.held && w.person(t.held.person); see(w, p, 'light.taken', k.name + ' put out ' + t.name, (q) => cap(w.nameFor(q, p)) + (k.mind === 'dead' ? ' bends over ' : ' settles on ') + (by ? (by.id === q.id ? 'your lantern' : 'the lantern of ' + w.nameFor(q, by)) : t.name) + ', and it goes out.', { things: [t.id], salience: 0.7 }); return quiet; } }
    if (k.food === 'stores' || k.food === 'metal' || k.food === 'plants' && !below) {
      const metal = k.food === 'metal', bold = folk.filter((q) => !small(w, q) && w.conscious(q) && dist2(w.at(q), at) < 5).length, mates = w.living().filter((q) => q.being?.form?.kind === f.kind && dist2(w.at(q), at) < 8).length; if (bold && mates < 3 * bold && k.food !== 'plants') { b.nextT = w.now + 20 * MINUTE; return away(w.at(folk[0]!)) + SECOND; }
      const t = w.store.near.closest(at, 26, (x) => !x.held && !x.fixed && !x.text && !x.special?.data.key && (metal ? ['iron', 'bronze', 'copper'].includes(x.material) && x.mass < 1.2 && dist2(x.pos, b.home) > 3 : x.model === 'food' && (x.portions ?? 0) > 0) && !(x.inside && w.thing(x.inside)?.open === false) && w.space.insideOf(x.pos[0], x.pos[2])?.kind !== 'hall', metal ? undefined : ['food']);
      if (t) { const a = w.posOfThing(t); if (dist2(a, at) > 1.7) { const ms = goto(a, 1.2); if (ms) return ms; } else if (metal) { w.place(t, [b.home[0] + chance(t.id, 'h') - 0.5, b.home[1] + 0.1, b.home[2] + chance(t.id, 'v') - 0.5]); w.touchThing(t); b.nextT = w.now + Math.round((0.5 + chance(p.id, w.now)) * DAY); see(w, p, 'metal.taken', k.name + ' carried off ' + t.name, (q) => cap(w.nameFor(q, p)) + ' picks up ' + t.name + ' and hurries off with it.', { things: [t.id] }); return goto(b.home, 1.2, true) + quiet; } else { const had = consume(w, t, 1 + Math.round(k.strength * 3 * chance(p.id, w.now, 'ate'))); b.nextT = w.now + Math.round((0.7 + chance(p.id, w.now, 'fed')) * DAY); see(w, p, 'stores.raided', k.name + ' ate ' + had + ' portions of the stores', (q) => cap(w.nameFor(q, p)) + ' is eating from ' + t.name + '.', { sound: 14, heard: 'something gnaws and rustles', salience: 0.6 }); return quiet; } }
    }
    if (k.food === 'goats' && !below) { const g = w.living().filter((q) => q.being?.kind === 'goat' && q.alive && dist2(w.at(q), at) < 320).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; if (g) { const d = dist2(w.at(g), at); if (d > 2.2) { const ms = goto(w.at(g), 1.4, d < 25); if (ms) return Math.min(ms, 1500 + d * 90); } else { perish(w, g, k.name, p, see(w, p, 'goat.taken', k.name + ' took a goat', (q) => cap(w.nameFor(q, p)) + ' has killed a goat and drags it off.', { sound: 45, heard: 'a goat screams', salience: 0.8 })); b.nextT = w.now + 4 * DAY; if (b.endsT) b.endsT = Math.min(b.endsT, w.now + 6 * HOUR); return away(at, 30) + quiet; } } }
    if (k.way === 'hunts' && k.food === 'flesh' && !below) { const q = w.humans().filter((x) => may(x) && !x.inside && !x.asleep && dist2(w.at(x), at) < 320).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; if (q) { const a = w.at(q), d = dist2(a, at), m = Math.max(0, d - 16) / d, s = w.space.stand(at[0] + (a[0] - at[0]) * m, at[2] + (a[2] - at[2]) * m, 8), ms = s ? goto([s[0], 0, s[1]]) : 0; if (ms) return ms; } }
  }
  // ---------------- those that keep to themselves, and how they meet people
  const q = near[0]; if (q && k.way === 'keeps' && calm < 1) {
    const d = dist2(w.at(q), at), singing = q.act?.step.verb === 'sing' || q.act?.step.verb === 'play';
    if (k.tame === 'song' && singing) { p.skills.trust = calm + 0.12; if (d > 3) return Math.min(goto(w.at(q), 3) || quiet, 5 * SECOND); return 5 * SECOND; }
    if (f.kind === 'marsh_light') return (d < 9 ? away(w.at(q), 9) : 0) + 3 * SECOND; if (k.mind === 'clever' && f.kind === 'delver') { p.yaw = w.space.facing(at, w.at(q)); if (!(b.saidT! > w.now - 12 * MINUTE) && d < 9) { b.saidT = w.now; see(w, p, 'monster.spoke', k.name + ' spoke to ' + q.name, (x) => cap(w.nameFor(x, p)) + ' holds out an open hand and says, in a dry voice, a word that might be "eat", and then one that might be "give".', { people: [q.id], sound: 10, heard: HEARD.chatter, salience: 0.8 }); if (!q.visitor) w.interrupt(q, 'always'); } return (d < 3 && !w.held(q).some((t) => t.model === 'food') ? away(w.at(q), 6) : 0) + 6 * SECOND; }
    if (d < 9) return away(w.at(q), 18) + 2 * SECOND;
  }
  const home = dist2(at, b.home) > b.range + 4 ? goto(b.home) : 0; if (home) return home; if (k.way === 'guards') { const ring = Math.floor(w.now / (40 * SECOND)) % 4, s = w.space.stand(b.home[0] + [0, 1, 0, -1][ring]! * b.range * 0.5, b.home[2] + [1, 0, -1, 0][ring]! * b.range * 0.5, 4); return folk.length ? (s && f.kind === 'sentinel' ? goto([s[0], 0, s[1]]) : 0) + 6 * SECOND : 2 * HOUR; }
  return (folk.length && chance(p.id, w.now) < 0.6 ? roam(b.home, b.range) : 0) + (folk.length ? quiet : below ? 2 * HOUR : 50 * MINUTE);
};
/** A blunt blow and an edge do not count the same on every body. */
WILD.weight = (q, blunt) => { const k = kindOf(q); return k ? (blunt ? k.blunt : k.edge) ?? 1 : 1; };

// ---------------------------------------------------------------- when one falls
const fallen = conduct.fallen;
conduct.fallen = (w, by, q, seq) => {
  const k = kindOf(q), at = w.at(q); fallen?.(w, by, q, seq); if (!k || q.being?.was) return;
  if (k.leaves) { const { name, model, material } = k.leaves, t = spawn(w, model, [at[0] + 0.4, w.space.ground(at[0], at[2]) + 0.1, at[2]], { name, material: material === 'bone' || !material ? 'fired_clay' : material, mass: Math.min(6, 0.3 + k.form.tall) }); w.physics.rest(t.id); }
  for (const f of FELL.told) f(w, q, by);
  for (const x of w.humans()) if (w.age(x) >= 6 && w.canSee(x, at, 40)) w.remember(x, cap(w.nameFor(x, by)) + ' brought down ' + k.name + '. ' + k.known, { salience: 0.95, cues: ['creature', k.many, w.nameFor(x, by)] });
};

// ---------------------------------------------------------------- food, metal and songs
const feed = VERBS.feed.finish!;
VERBS.feed.finish = (w, p, s, a) => {
  const q = personOf(w, p, s.target), k = kindOf(q); if (!q || !k) return feed(w, p, s, a); if (dist2(w.at(q), w.at(p)) > 3) return 'It is no longer here.';
  const t = thingOf(w, p, s.other) ?? w.held(p).find((x) => x.model === 'food'); if (t && k.food === 'metal') { w.destroy(t, 'given away'); } else if (t?.model === 'food') consume(w, t, 1); else return 'You have nothing it would take.'; if (!k.tame || k.tame === 'song') return cap(w.nameFor(p, q)) + ' does not touch it.';
  const trust = (q.skills.trust = Math.min(1.2, (q.skills.trust ?? 0) + (k.terror > 0.6 ? 0.25 : 0.34))); hunts.delete(q); q.being!.nextT = w.now + 2 * DAY; w.touch(q); for (const f of GIVEN) { const said = f(w, p, q, k); if (said) return said; }
  if (trust < 1) return cap(w.nameFor(p, q)) + ' takes it, and stays where it is a little longer than before.'; const big = k.terror > 0.6; if (!big) { q.being!.nature!.master = p.id; q.being!.endsT = undefined; }
  see(w, q, 'monster.tamed', p.name + ' won the trust of ' + k.name, (x) => cap(w.nameFor(x, q)) + (x.id === p.id ? ' has lost its fear of you.' : ' eats out of the hand of ' + w.nameFor(x, p) + '.'), { people: [p.id], salience: 0.9 }); if (big) { q.being!.endsT = w.now + 2 * HOUR; q.being!.nextT = w.now + 2 * w.year; return 'It eats, looks at you for a long time, and turns to go.'; } return 'It has lost its fear of you and comes along.';
};
/** What else comes of giving something to a creature. The first that answers is told. */
export const GIVEN: ((w: World, p: Person, q: Person, k: BeastKind) => string | undefined)[] = [];

// ---------------------------------------------------------------- people who see one
/** Children run to their own, or to the nearest grown person. The timid leave when something large is near. */
export function frightened(w: World, p: Person): Habit[] | undefined {
  if (!DEEPS.on || p.riding || p.carriedBy) return undefined; const child = w.age(p) < 13, at = w.at(p), q = w.beings().find((x) => { const k = kindOf(x); return !!k && x.alive && (x.skills.trust ?? 0) < 1 && k.terror > (child ? 0.09 : 0.3) && dist2(w.at(x), at) < (child ? 15 : 11) && !(k.bound === 'root' || k.bound === 'water' || k.mind === 'machine' && !hunts.has(x) && !warned.get(x)?.has(p.id)) && w.canSee(p, w.at(x), 16); }); if (!q || p.inside) return undefined;
  if ((p.routine?.last['!beast'] ?? 0) > w.now) return undefined; if (!child && (w.held(p).some((t) => ['sword', 'spear', 'axe', 'bow', 'club'].includes(t.model)) || p.trade === 'guard')) return undefined; (p.routine!.last ??= {})['!beast'] = w.now + (child ? 20 : 60) * SECOND;
  const b = w.at(q), grown = child ? w.humans().filter((x) => x.id !== p.id && w.age(x) >= 16 && w.conscious(x) && dist2(w.at(x), at) < 45 && dist2(w.at(x), b) > dist2(at, b)).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0] : undefined; if (grown) return [{ verb: 'go', target: raw(grown.id), manner: 'run', as: 'running to somebody grown' }];
  const home = p.home && w.store.t.structure.get(p.home); if (home && dist2(home.pos, at) < 90 && dist2(home.pos, b) > 6) return [{ verb: 'go', target: raw(home.id), manner: 'run', as: 'running home' }];
  const l = dist2(b, at) || 1, s = w.space.stand(at[0] + ((at[0] - b[0]) / l) * 24, at[2] + ((at[2] - b[2]) / l) * 24, 8); return s ? [{ verb: 'go', target: spot(s[0], s[1]), manner: 'run', as: 'getting away' }] : undefined;
}

// ---------------------------------------------------------------- out on the land
/** What sort of country a place is, in the words of the haunts. */
export function hauntsAt(w: World, x: number, z: number): Haunt[] { const b = w.terrain.wide?.biome(x, z) as string | undefined, map: Record<string, Haunt[]> = { wood: ['wood'], pines: ['pines', 'wood'], snow: ['snow', 'mountain'], mountain: ['mountain'], marsh: ['marsh'], desert: ['desert'], ash: ['desert'], broken: ['mountain', 'desert'], glow: ['wood', 'marsh'], shore: ['shore'], meadow: ['open'], heath: ['open'] }; return b ? map[b] ?? ['open'] : ['wood', 'open']; }
export const seasonOf = (w: World): 'spring' | 'summer' | 'autumn' | 'winter' => { const c = w.store.meta.calendar, d = dateOf(w.now, c); return (['spring', 'summer', 'autumn', 'winter'] as const)[clamp(Math.floor(((d.day - 1) / c.daysPerYear) * 4), 0, 3)]!; };
/** Once a day: whether something comes near a settlement. Hunger, season and disturbance bring them, and they go again by themselves. extra: how stirred up the ground there is, 0 to 1. */
export function stray(w: World, extra: (site: Id) => number = () => 0): void {
  const now = seasonOf(w), day = Math.floor(w.now / DAY), about = w.living().filter((p) => p.being?.form?.kind && p.being.role === 'wild').length; if (about > 30) return;
  for (const s of w.store.meta.sites) {
    if (!w.humans().some((p) => p.island === s.id)) continue; if (w.living().filter((p) => p.being?.role === 'wild' && kindOf(p) && Math.hypot(w.at(p)[0] - s.x, w.at(p)[2] - s.z) < 420).length > 8) continue;
    const r = (k: string): number => chance(w.seed, s.id, day, 'stray', k), a = r('a') * 6.283, d = 130 + r('d') * 170, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, here = hauntsAt(w, x, z); let at: [number, number] | undefined;
    for (const id of KINDS_OF_BEAST) {
      const k: BeastKind = BEASTS[id]; if (!k.haunts.some((h) => here.includes(h) || h === 'cave' && k.roams && here.includes('mountain'))) continue; const roams = k.roams ? k.roams.yearly * (k.roams.season === undefined ? 1 : k.roams.season === now ? 2.6 : 0.45) : k.way === 'keeps' ? 1.1 : k.bound ? 0 : 0.25, odds = (roams * (1 + 2 * extra(s.id))) / w.store.meta.calendar.daysPerYear;
      if (r(id) >= odds) continue; at ??= w.space.stand(x, z, 12) as [number, number] | undefined; if (!at || w.space.depth(...at) > 0) break; const many = k.pack[0] + Math.floor(r(id + 'n') * (Math.min(k.pack[1], 4) - k.pack[0] + 1)), days = 1 + r(id + 't') * 3;
      let some = 0; for (let i = 0; i < many; i++) if (bring(w, id, [at[0] + (i % 3) * 2, 0, at[1] + Math.floor(i / 3) * 2], { hours: days * 24, range: 60 })) some++; if (some) w.store.emit({ kind: 'monster.strayed', filter: 'places', text: (some > 1 ? some + ' ' + k.many.replace(/^the /, 'of the ') : k.name) + ' came near ' + s.label, people: [], pos: [at[0], 0, at[1]] }); break;
    }
  }
}
export { isBeast };
