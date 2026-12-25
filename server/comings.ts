// How players come into the world and leave it. They arrive on foot where nobody is looking, live in a body with needs, and walk off again.
// Nobody lives on in their name while they are away: a habit would speak and promise for them, and a body that sleeps for weeks is neither believable nor safe.
import { MINUTE, type Fault, type Id, type Vec3 } from '../shared/units.ts';
import type { DoorMessage, DoorView } from '../shared/players.ts';
import type { PowerEffect, VisitorSelf } from '../shared/visitor.ts';
import type { Step } from '../shared/mind.ts';
import type { Person, Site } from './state.ts';
import type { Sim } from './sim.ts';
import type { World } from './world.ts';
import type { Account, Guest, Players } from './players.ts';
import { live, wake } from './life.ts';
import { inFray } from './fight.ts';
import { leaveDesk, resolve } from './verbs.ts';
import { lookOf, newPerson } from './found.ts';
import { end, selfOf } from './powers.ts';
import { veil, whole } from './divine.ts';
import { lightOf } from './divine-switch.ts';
import { chance, dist2, hash, newId, yawTowards } from './util.ts';
import { yearsAt } from './peoples.ts';
import { lookFor, PEOPLES, RACED } from './peoples.ts';
import { raceIn } from '../shared/races.ts';

/** How long a body waits for somebody whose connection broke. */
export const LINGER = 45_000;
const FAREWELL = 20_000, WALK = 75_000, DEAD = 10 * 60_000, DOWN = 120_000;
interface Stay { g: Guest; person: Id; sinceWall: number; livedWall: number; /** Their window is gone since then. */ lostWall?: number; downWall?: number; /** They are on their way out. */ way?: { fromWall: number; untilWall: number; pts: [number, number][] } }

/** Put down what is held, let go of everything and be gone. */
export function depart(sim: Sim, p: Person, kind: string, text: string): void {
  const { w } = sim; sim.walks.delete(p.id); end(w, p); if (p.asleep) p.asleep = false;
  if (p.act?.timer) w.store.cancel(p.act.timer); p.act = undefined; p.grip = undefined; p.pos = w.at(p); p.motion = undefined; leaveDesk(w, p); p.seat = undefined; p.riding = undefined; p.rideAt = undefined; p.carriedBy = undefined;
  for (const t of w.held(p)) w.place(t, [p.pos[0], p.pos[1] + 0.3, p.pos[2]]);
  p.alive = false; w.touch(p); w.store.emit({ kind, filter: 'operator', text, people: [p.id], pos: p.pos }); w.store.commit();
}
/** The body of somebody who has not been here yet, drawn by lot. */
export function lot(w: World, a: Account): VisitorSelf { const k = a.id + a.madeWall, bears = chance(k, 'bears') < 0.5; const called = a.name.replace(/[^\p{L}\p{M}' -]/gu, '').trim(); const l = lookOf(w.seed, k, bears), all = ['human', ...Object.keys(PEOPLES)], of = RACED.on ? all[Math.floor(chance(k, 'people') * all.length)]! : 'human'; return { name: called ? called[0]!.toUpperCase() + called.slice(1) : 'Somebody', years: 20 + Math.floor(30 * chance(k, 'years')), look: of === 'human' ? l : lookFor(l, { [of]: 1 }, w.seed, k, bears, []), seen: bears ? 'woman' : 'man', powers: [] }; }

const MAKES = new Set<PowerEffect['kind']>(['make', 'unmake', 'mend', 'grow', 'bestow', 'raise']), HARMS = new Set<PowerEffect['kind']>(['gift', 'push', 'light', 'weather', 'sleep']), HEARTHS = ['hearth', 'oven', 'lantern'], NOT = 'The owner of this world has not given you that right.';
/** Why a player may not use this ability, or nothing. What it does decides, not what it is called. */
export function unfit(g: Guest, does: readonly { kind: PowerEffect['kind'] }[], program: boolean): string | undefined { return !g.may('powers') || program && !g.may('all') || does.some((e) => MAKES.has(e.kind)) && !g.may('make') || does.some((e) => HARMS.has(e.kind)) && !g.may('arms') ? NOT : undefined; }
/** Why a player may not take this step. Whoever was struck first may always strike back. */
export function barred(w: World, g: Guest, p: Person, s: Step, target?: Id): string | undefined {
  const ids = [target, resolve(p, s.target), resolve(p, s.other)]; if (ids.some((x) => /\.(seat|desk|screen)$/.test(x ?? ''))) { if (!g.may('computers')) return NOT; g.used('computers', s.verb); }
  if (s.verb === 'strike' || s.verb === 'shoot') { const q = w.person(resolve(p, s.target)), first = q && w.store.events({ ref: p.id, limit: 60 }).some((e) => (e.kind === 'fight.struck' || e.kind === 'fight.shot') && e.people[0] === q.id && e.people[1] === p.id && w.now - e.t < 5 * MINUTE); if (!first) { if (!g.may('arms')) return NOT; g.used('arms', s.verb); } }
  if (s.verb === 'kindle') { const t = w.thing(resolve(p, s.target)); if (!t || !HEARTHS.includes(t.model)) { if (!g.may('arms')) return 'You can light hearths, ovens and lanterns. ' + NOT; g.used('arms', s.verb); } }
  return undefined;
}

export class Comings {
  /** Who is in the world, by account. */
  readonly here = new Map<Id, Stay>(); private closing?: { why: 'pace' | 'owner' | 'paused'; byWall: number; done: (() => void)[] }; private stoppedWall = 0; private stepped = 0; private savedWall = 0;
  private readonly sim: Sim; readonly players: Players; private readonly tell: (g: Guest, m: DoorMessage) => void; private readonly shut: (g: Guest) => void;
  constructor(sim: Sim, players: Players, tell: (g: Guest, m: DoorMessage) => void, shut: (g: Guest) => void) {
    this.sim = sim; this.players = players; this.tell = tell; this.shut = shut; const { w } = sim;
    w.may = (who, right) => { const a = players.owning(who); return !!a && !a.banned && players.guest(a).may(right as Parameters<Guest['may']>[0]); };
    sim.fair = (who) => { const a = players.owning(who); return !a || players.guest(a).answersHour() < players.saved.door.answers; };
    sim.gave = (who) => { const a = players.owning(who); if (a) players.guest(a).answered(); };
    // After a crash their bodies still stand where they were.
    for (const p of w.guests()) if (p.player) { const a = players.owning(p.id); if (a) { a.at = [w.at(p)[0], w.at(p)[2]]; a.leftT = w.now; } depart(sim, p, 'player.left', p.name + ' was gone when the world opened again'); } players.save();
  }

  // The door

  private why(): DoorView['why'] { const { sim } = this, d = this.players.saved.door; return !d.on ? 'off' : this.closing ? 'closing' : !sim.running ? 'paused' : sim.pace !== 'human' ? 'pace' : this.here.size >= d.most ? 'full' : undefined; }
  door(): DoorView { const d = this.players.saved.door, why = this.why(); return { open: !why, ...(why ? { why } : {}), ...(d.fromWall ? { fromWall: d.fromWall } : {}), ...(d.toWall ? { toWall: d.toWall } : {}), join: d.join }; }
  /** Somebody who is God here may stand there as a figure of light. The one they walk as waits until they turn back. */
  private lit(s: Stay | undefined): Person | undefined { const l = s && this.sim.w.person(lightOf(s.person)); return l?.alive ? l : undefined; }
  private back(s: Stay): void { const l = this.lit(s); if (l) { this.sim.walks.delete(l.id); veil(this.sim.w, l); } }
  person(g: Guest): Person | undefined { const s = this.here.get(g.account.id), p = this.lit(s) ?? this.sim.w.person(s?.person); return p?.alive && p.visitor ? p : undefined; }

  /** In by the edge of a village, or close to where they left. */
  come(g: Guest): Id | Fault {
    const { w } = this.sim, a = g.account, now = Date.now(), had = this.here.get(a.id), why = this.why();
    if (had && !this.closing && this.person(g)) { delete had.lostWall; if (had.way) { delete had.way; this.sim.walks.delete(had.person); } return this.person(g)!.id; }
    if (why) return { code: 'conflict', message: { off: 'The owner keeps the door shut now.', closing: 'Everybody is being led out just now.', paused: 'Time is standing still in the world.', pace: 'Time is running too fast in the world to walk in it.', full: 'As many people as may come in are inside already.' }[why], retryable: true };
    if ((a.againWall ?? 0) > now) return { code: 'conflict', message: 'The one you were has died. You can begin another life in a while.', retryable: true };
    let p = a.person ? w.person(a.person) : undefined; if (p && !p.visitor) p = undefined;
    const id = p?.id ?? newId('pp'), self = p ? selfOf(w, id) : { ...(a.self ?? lot(w, a)), powers: [] }, at = this.spot(a, !!p); if (!at) return { code: 'unavailable', message: 'There is no place to arrive at now. Try again in a moment.', retryable: true };
    const pos: Vec3 = [at[0], w.space.ground(...at), at[1]], away = p ? Math.max(0, w.now - (a.leftT ?? w.now)) : 0, island = w.space.islandOf(...at) ?? p?.island ?? '';
    if (!p) { w.store.meta.selves = { ...w.store.meta.selves, [id]: self }; p = newPerson(w.seed, { id, name: self.name, named: false, island, bornT: w.now - yearsAt(self.look.blood, self.years) * w.year, bears: self.seen ? self.seen === 'woman' : chance(id, 'bears') < 0.5, look: { ...self.look }, tongue: 'visitor', pos, calendar: w.store.meta.calendar }); p.player = a.id; }
    // They were somewhere else in the meantime: fed, rested and a little healed, and no day older than the days they lived here.
    else { p.bornT += away; const b = p.body, days = away / (24 * 60 * MINUTE); Object.assign(b, { food: Math.max(70, b.food), water: Math.max(75, b.water), energy: Math.max(85, b.energy), warmth: 100, stress: 8, vitality: Math.min(100, Math.max(40, b.vitality) + 20 * days) }); for (const i of b.impairments) i.severity = Math.max(i.lasting, i.severity - 0.15 * days); }
    Object.assign(p, { visitor: true, alive: true, pos, island, posture: 'stand', anim: 'idle', asleep: false, plan: [], outcome: [], since: [] }); p.body.at = w.now; p.mind.need = false; p.motion = undefined; p.act = undefined; p.riding = undefined; p.rideAt = undefined; p.seat = undefined; p.inside = undefined; delete p.seen.walk;
    const c = this.centre(p); p.yaw = yawTowards(c[0] - pos[0], c[1] - pos[2]); w.lasting.delete(id); whole(w, p); w.store.put('person', p); a.person = id; delete a.againWall; a.lastWall = now; this.players.save();
    this.here.set(a.id, { g, person: id, sinceWall: now, livedWall: now }); g.insideWall = now; w.store.emit({ kind: 'player.came', filter: 'operator', text: p.name + ' came into the world', people: [id], pos }); w.store.commit(); return id;
  }
  private centre(p: Person): [number, number] { const at = this.sim.w.at(p), s = this.sim.w.store.meta.sites.reduce((b, q) => (Math.hypot(q.x - at[0], q.z - at[2]) < Math.hypot(b.x - at[0], b.z - at[2]) ? q : b)); return [s.x, s.z]; }
  /** Whoever is awake and could see that place, players among them. */
  private watched(at: Vec3, but?: Id): boolean { const { w } = this.sim; return [...w.humans(), ...w.guests()].some((q) => q.id !== but && !q.asleep && dist2(w.at(q), at) < 60 && w.space.sees(w.at(q), at, 60)); }
  private spot(a: Account, back: boolean): [number, number] | undefined {
    const { w } = this.sim, settled = w.store.meta.sites.filter((s: Site) => s.settled), kin = settled.filter((x) => (x.people ?? 'human') === raceIn((a.self ?? lot(w, a)).look.blood)), /* A newcomer arrives where they were invited to, or else among their own people, if it lives somewhere. */ towns = kin.length ? kin : settled, home = back && a.at ? a.at : undefined, s = settled.find((x) => x.id === a.site) ?? towns[hash(a.id, Date.now()) % Math.max(1, towns.length)]; if (!home && !s) return undefined;
    const c: [number, number] = home ?? [s!.x, s!.z], near = home ? 4 : Math.min(45, s!.radius * 0.6), far = home ? 45 : Math.min(100, s!.radius * 1.25 + 15); let open: [number, number] | undefined, seen: [number, number] | undefined;
    for (let i = 0; i < 260; i++) {
      const k = chance(a.id, Date.now(), i), t = chance(a.id, Date.now(), i, 'turn') * Math.PI * 2, r = near + (far - near) * k, x = c[0] + Math.cos(t) * r, z = c[1] + Math.sin(t) * r; if (w.space.ground(x, z) < 0.7 || w.space.insideOf(x, z) || ![0, 1, 2, 3, 4, 5, 6, 7].every((j) => w.space.footing(x + Math.cos((j * Math.PI) / 4) * 1.2, z + Math.sin((j * Math.PI) / 4) * 1.2) % 2 === 1)) continue;
      const at: Vec3 = [x, w.space.ground(x, z), z]; seen ??= [x, z]; if (this.watched(at)) continue; if (home || w.space.route(at, { x: s!.x, z: s!.z }, 14)) return [x, z]; open ??= [x, z];
    }
    const last = open ?? seen ?? w.space.stand(c[0], c[1], 25); return last ? [last[0], last[1]] : undefined;
  }

  // Leaving

  /** Their window closed. It may only have been the line, so the body waits a moment. */
  lost(g: Guest): void { const s = this.here.get(g.account.id); if (s) { s.lostWall ??= Date.now(); this.sim.walks.delete(s.person); } }
  /** They want to go, or have to. */
  go(g: Guest, now = false): void { const s = this.here.get(g.account.id); if (!s) return; this.back(s); const p = this.person(g); if (now || !p) return this.gone(s); this.sim.walks.delete(p.id); s.way ??= { fromWall: Date.now(), untilWall: Date.now() + WALK, pts: this.path(p) }; }
  private path(p: Person): [number, number][] {
    const { w } = this.sim, at = w.at(p), people = [...w.humans(), ...w.guests()].filter((q) => q.id !== p.id && !q.asleep).map((q) => w.at(q)); let best: [number, number][] = [], score = -Infinity;
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2, end = w.space.stand(at[0] + Math.cos(t) * 55, at[2] + Math.sin(t) * 55, 12), pts = end && w.space.route(at, { x: end[0], z: end[1] }, 2); if (!end || !pts?.length) continue; const s = Math.min(80, ...people.map((q) => Math.hypot(q[0] - end[0], q[2] - end[1]))) - pts.length * 0.2; if (s > score) { score = s; best = pts.map((q) => [q[0], q[1]] as [number, number]); } } return best;
  }
  private gone(s: Stay): void {
    this.back(s); const { w } = this.sim, p = w.person(s.person), a = s.g.account; this.here.delete(a.id); delete s.g.insideWall; if (p?.alive && p.visitor) { const at = w.at(p); a.at = [at[0], at[2]]; a.leftT = w.now; depart(this.sim, p, 'player.left', p.name + ' left the world'); } this.players.save(); this.shut(s.g);
    if (!this.here.size && this.closing) { this.sim.commit(); w.store.checkpoint(); for (const f of this.closing.done.splice(0)) f(); }
  }
  /** Everybody says goodbye and walks off, and then the world is saved. Resolves when nobody is left. */
  clear(why: 'pace' | 'owner'): Promise<void> { const now = Date.now(); this.closing ??= { why, byWall: now + FAREWELL, done: [] }; this.closing.byWall = Math.min(this.closing.byWall, now + FAREWELL); for (const s of this.here.values()) this.tell(s.g, { type: 'door', state: 'closing', inMs: Math.max(0, this.closing.byWall - now), why }); return this.here.size ? new Promise((ok) => this.closing!.done.push(ok)) : Promise.resolve(); }
  /** The door may open again. */
  reopen(): void { if (!this.here.size) delete this.closing; }
  all(): void { for (const s of [...this.here.values()]) this.gone(s); }

  /** Called ten times a second by the stream. */
  step(): void {
    const { sim } = this, { w } = sim, now = Date.now(), d = this.players.saved.door; for (const s of this.here.values()) if (s.way) this.lead(s, now); if (now - this.stepped < 1000) return; this.stepped = now;
    if (this.closing && !this.here.size && now > this.closing.byWall + 120_000) delete this.closing;
    if (!this.why() || this.why() === 'full') { if (!d.toWall || now - d.toWall > 15_000) { d.fromWall = now; this.savedWall = 0; } d.toWall = now; if (now - this.savedWall > 300_000) { this.savedWall = now; this.players.save(); } }
    for (const s of [...this.here.values()]) {
      const p = w.person(s.person), a = s.g.account; if (this.lit(s)) { if (a.banned) this.gone(s); continue; } if (!p?.alive || !p.visitor) { this.died(s, a, now); continue; }
      if (sim.running && now - s.livedWall > 60_000) { s.livedWall = now; live(w, p); if (p.asleep && p.body.energy >= 97) wake(w, p); if (!w.person(s.person)?.alive) { this.died(s, a, now); continue; } }
      // Whoever has gone down comes round by and by. Nobody has to look at the dark for hours.
      if (p.posture === 'collapsed' || p.body.vitality <= 12) { s.downWall ??= now; if (now - s.downWall > DOWN) { p.body.vitality = Math.max(22, p.body.vitality); p.body.energy = Math.max(12, p.body.energy); p.posture = 'lie'; w.tell(p, 'You come round slowly, lying where you fell.'); w.touch(p); delete s.downWall; } } else delete s.downWall;
      if (s.lostWall && now - s.lostWall > LINGER) this.go(s.g); if (a.banned) this.gone(s);
    }
    // Nobody can walk in a world that stands still or races. Should that come about by itself, they are told and taken out.
    const still = this.here.size > 0 && (!sim.running || sim.pace !== 'human'); if (!still) this.stoppedWall = 0; else if (!this.stoppedWall) { this.stoppedWall = now; for (const s of this.here.values()) this.tell(s.g, { type: 'door', state: 'closing', inMs: FAREWELL, why: 'paused' }); } else if (now - this.stoppedWall > FAREWELL) { this.all(); sim.commit(); w.store.checkpoint(); }
    if (this.closing && this.here.size && now > this.closing.byWall) for (const s of [...this.here.values()]) if (!s.way) { this.go(s.g); if (s.way) (s.way as { untilWall: number }).untilWall = now + 25_000; }
  }
  private died(s: Stay, a: Account, now: number): void { this.here.delete(a.id); delete s.g.insideWall; delete a.person; delete a.at; a.againWall = now + DEAD; const { powers: _p, ...self } = selfOf(this.sim.w, s.person); a.self = { ...self, powers: [] }; this.players.save(); this.tell(s.g, { type: 'door', state: 'died', againWall: a.againWall }); this.shut(s.g); }
  /** One step on the way out. Out of sight they are simply no longer there. In the middle of a fight nobody slips away. */
  private lead(s: Stay, now: number): void {
    const { sim } = this, { w } = sim, p = w.person(s.person), y = s.way!; if (!p?.alive || !p.visitor || !sim.running) return this.gone(s); if (p.asleep) wake(w, p);
    if (inFray(w, p) && now < y.fromWall + 60_000) { sim.walks.delete(p.id); return; } const at = w.at(p); if (now > y.untilWall || now - y.fromWall > 3000 && !this.watched(at, p.id)) return this.gone(s); if (!w.conscious(p)) return;
    while (y.pts.length && Math.hypot(y.pts[0]![0] - at[0], y.pts[0]![1] - at[2]) < 0.8) y.pts.shift(); const to = y.pts[0]; if (!to) { sim.walks.delete(p.id); return; } const dx = to[0] - at[0], dz = to[1] - at[2], l = Math.hypot(dx, dz); sim.walks.set(p.id, { dir: [dx / l, dz / l], yaw: yawTowards(dx, dz), run: false });
  }
}
