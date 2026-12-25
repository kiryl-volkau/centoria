// The one clock. Pops due events in order and steps matter while it moves. Minds answer in their own time: until then people live by habit.
import { statfsSync } from 'node:fs';
import { DAY, HOUR, MINUTE, SECOND, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import { PACES, type ClockView, type Limiter, type Pace } from '../shared/scene.ts';
import type { Book, MemoryItem, MindMoment, MindProfile, MindRequest, MindResult, Minds, Observation, Step } from '../shared/mind.ts';
import type { DeskOp, DeskScreen, Devices } from '../shared/devices.ts';
import type { Activity, Memory, Person, Timer } from './state.ts';import type { World } from './world.ts';
import { Physics, SUBSTEP, type Rider } from './physics.ts';
import { leaveDesk, AFLOAT, VERBS, arrive, doorBy, paceOf, placeOf, resolve, shun, thingOf } from './verbs.ts';
import { birth, comeOfAge, die, impact, schedule, tick, wake } from './life.ts';
import { beingTick, coolCell, current, fireTick, growTick, lightning, ripen, weatherTick } from './nature.ts';
import { floating } from './matter.ts';
import { extents } from './catalog.ts';
import { Computers, type Host } from './computers.ts';
import { identity, observe } from './perception.ts';
import { errand, getsUp, habit, LISTED, patience, routineOf, stumble, takeUp } from './routine.ts';
import { ROOMS } from './rooms-switch.ts';
import { again, did, pause } from './lately.ts';
import { mistaken } from './whereabouts.ts';
import { heed, sortOut } from './gifted.ts';
import { keep, stepped } from './powers.ts';
import { awaited, overhear, settleCharms } from './programs.ts';
import { notice, riteTick, settleRite } from './rite.ts';
import { invent, prepared } from './invent.ts';
import { FIND_WAYS, dailyFinds, occurred, teachable } from './finds.ts';
import { NATURE_WAYS, teachNatures } from './nature-ways.ts';
import { dailyNatures, settleNatures, witnessed } from './natures.ts';
import { clearShelf, readyFor, restock } from './shelf.ts';
import { clearRows, stockParts } from './generator.ts';
import { STRANGE } from './strange-switch.ts';
import { OLD, dailyOld, settleOld } from './oldtimes.ts';
import { wasDead } from './changed.ts';
import { paddle, paddled } from './craft.ts';
import { acquaint, fade, feel, longing } from './ties.ts';
import { cool, wrongs } from './quarrel.ts';
import { customs, settleWays } from './ways.ts';
import { cuesOf, due, grow, holds, live, own, soulOf, stir } from './soul.ts';
import { catchUp, lettered, listen, settleTongues } from './tongues.ts';
import { aloud, bookFor, shown, shownNight } from './russian.ts';
import { carryKith, facing, metOf, mistaken as taken } from './kith.ts';
import { MEMORY, night, nights, single, spokeOf, surfaces, whenOf } from './remember.ts';
import { inherit, letGo, partnerOf, passedOver, settles, stillHeard, threadWith, threatens } from './memory.ts';
import { chore, recollect } from './recollect.ts';
import { awaken } from './lore.ts';
import { settleArts } from './arts.ts';
import { arrangeWorks, freeWalled, weathered } from './works.ts';
import { arrangeRooms, dailyRooms } from './rooms.ts';
import { settleGraves } from './graves.ts';
import { settleWilds } from './animals.ts';
import { ANIMALS } from './animals-switch.ts';
import './animal-tell.ts';
import './creature-ways.ts';
import { ponder } from './animal-thought.ts';
import { DEEPS } from './deeps-switch.ts';
import { DEEP_WAYS, dailyDeeps, feel as passBy, settleDeeps, step as tread } from './deeps.ts';
import { DELVE } from './delve-switch.ts';
import { DELVE_WAYS, dailyDelve, feelDelve, settleDelve, treadDelve } from './delve.ts';
import { UNDER } from './under.ts';
import { tellApart } from './names.ts';
import { arrange, mark, reckon } from './rank.ts';
import { arrangeMoney, byHabit, dailyMoney, dealt, moneyOf, settleMoney } from './barter.ts';
import { ago, chance, clamp, dist2, dist3, hash, newId, rotate, yawTowards } from './util.ts';
import { settleMastery } from './mastery.ts';
import './guise.ts';
import { LOOKS, changed, madeOut, takenFor, watchLooks } from './looks.ts';
import { MUSIC, musicDay, musicLife, musicTick, settleMusic } from './music.ts';
import { knightly } from './knights.ts';
import { BEYOND, atTheBorder, dailyBeyond, openBeyond, pastime, seldom, selfThere, there, waken } from './beyond.ts';
import { beyond } from '../shared/beyond.ts';
import { settleWits, witOf } from './wits.ts';
import { anxious, BESIDE, beside, closeTurn, face, overtaken, ponderSign, weighty } from './beside.ts';
import { byHand, deskCues, underWay } from './begun.ts';
import { KEPT, Thinking, race, type Choice, type Occasion, type Spent } from './thinking.ts';
import { kindOf } from '../shared/wits.ts';
import { dailyDivine, watchful } from './divine.ts';
import { grantedBy, watchGrants } from './grant.ts';
import { MODULES } from './modules-switch.ts';
import { dailyModules, moduleTimer, modulesHear, settleModules, watchBodies } from './modules.ts';
import { actTimer, teachActs, watchModules } from './module-acts.ts';
import { airborne } from './air.ts';
import { DIVINE, isLight } from './divine-switch.ts';

const BEAT = 25, SENSE = 5 * SECOND, H5 = 5 * 3600_000, MIN_FREE = 2e9;
interface Hold { until: number; kind: 'service' | 'firmware'; wall: number }
/** How much a memory has to weigh for the next thought to be about more than what is near. */
const WEIGHTY = 0.7;
/** Deeds that need the open page, and how many thoughts a day of the whole world go to such work while the days fly by. */
const DESK = new Set(['visit', 'click', 'type', 'press', 'scroll', 'terminal', 'open_file', 'save_file', 'publish', 'withdraw', 'install']), MAKERS = 4;
interface Asked { reflect?: 'longing' | 'story'; person: Id; abort: AbortController; rev: number; since: number; outcome: number; t: number; wall: number; local: boolean; moment: MindMoment; profile: MindProfile; visitor: boolean; /** Out of sight while somebody is here in person. */ away?: boolean; /** The page that lay open before them. */ desk?: { seat: Id; screen: DeskScreen }; /** The full page, with their whole life on it. */ whole?: true; /** What was said while the rest of the answer was still being written. */ said?: string; /** Which mind thinks, where people are born with one, and what was booked for it and for whoever was asked beside it. */ choice?: Choice; books?: Map<Choice, Spent> }

export class Sim implements Host {
  readonly w: World; readonly minds: Minds; readonly devices: Devices; readonly computers: Computers;
  running = false; pace: Pace = 'human';
  /** Set by the stream: connected people watching, and walking intents of visitors. */
  viewers = 0; lastViewerWall = Date.now();
  /** Set by the stream: somebody is in the land of the dead or looks into it. */
  gaze = false;
  /** How those who are steered by hand were last told: which way they looked, and whether they were on their way. */
  private strode = new Map<Id, { yaw: number; on: boolean }>();
  walks = new Map<Id, { dir: [number, number]; yaw: number; run: boolean; rise?: number }>();
  /** Things moved by physics since the stream last looked. */
  moved = new Set<Id>();
  onClock: () => void = () => {};
  private idle = new Set<Id>();
  private log: (line: string) => void;
  /** What somebody has begun in this instant, and the lines that were already written about it. */
  private spins = new Map<Id, { t: number; n: Map<string, number>; all: number }>(); private spun = new Set<string>();
  private limiter: Limiter = 'paused_by_keeper'; private detail = 'Paused by the Keeper.';
  private holds = new Map<Id, Hold>(); private asked = new Map<Id, Asked>(); private condensing = new Set<Id>();
  private desk: { person: Id; op: DeskOp; step: Step }[] = [];
  private fine = 0; private carry = 0; private last = Date.now(); private committed = 0; private checked = Date.now(); private guarded = 0;
  private rate = 0; private published = ''; private publishedWall = 0; private timer?: ReturnType<typeof setTimeout>; private stopped = false;
  private struck = new Map<string, number>(); private quiet = new Map<Id, number>(); private rocking = new Map<Id, number>(); private waitSince = 0; private recent: number[] = [];

  constructor(w: World, minds: Minds, devices: Devices, log: (line: string) => void) {
    this.w = w; this.minds = minds; this.devices = devices; this.log = log;
    this.computers = new Computers(w, devices, this);
    w.onCancelMind = (id) => this.cancelMind(id); w.onIdle = (id) => this.idle.add(id); w.onHail = (p, q) => { const ms = face(w, p, q); if (ms !== undefined) this.stay(p, ms); };
    AFLOAT.paddle = paddle; AFLOAT.paddled = paddled; w.physics.current = (x, z) => current(w, x, z);
    w.physics.wind = (x, z) => { const a = w.weather.at(w.now, x, z); return [Math.sin(a.windBearing) * a.windSpeed, 0, -Math.cos(a.windBearing) * a.windSpeed]; };
    minds.provider.onChange(() => { this.thinking?.forget(); for (const p of w.humans()) if (p.mind.retryWall) { p.mind.retryWall = undefined; w.touch(p); } });
    minds.provider.guard({
      may: (waits) => this.thinking ? !this.spent() && this.thinking.plain({ visitor: waits }) : !this.spent() && (waits || this.even(1)), standIn: () => !!w.store.meta.limits.standIn,
      begin: () => { const m = w.store.meta; m.usage.decisions++; m.runUsage.decisions++; if (this.thinking) this.loose.push(this.thinking.book(1, 0)); else this.recent.push(Date.now()); },
      end: (u, model) => { const m = w.store.meta, x = this.loose.shift(); if (x && this.thinking) m.runUsage.decisions += this.thinking.settle(x, model ? kindOf({ model }) : 0, undefined, u); m.usage.tokensIn += u.inputTokens; m.usage.tokensOut += u.outputTokens; m.runUsage.tokens += u.inputTokens + u.outputTokens; },
    });
    this.recent = (w.store.db.prepare("SELECT wall FROM decision WHERE wall > ? AND outcome != 'waiting' AND (json_extract(v, '$.profile.route') = 'cloud' OR json_extract(v, '$.cloud') = 1) ORDER BY wall").all(Date.now() - H5) as { wall: number }[]).map((r) => r.wall);
  }

  /** Bring a loaded world to a consistent resting point. Never advances time. */
  open(): void {
    // Asked first of all, for some parts set a timer of their own on the way.
    const { w } = this, s = w.store, first = !s.t.timer.size; takeUp(arrangeWorks()); settleTongues(w); w.aloud = (x) => aloud(w, x); s.onLife = (e) => { if (BEYOND.on && e.people.some((x) => x.startsWith('sh_'))) return; live(w, e); heed(w, e); wrongs(w, e); overhear(w, e); mark(w, e); knightly(w, e); musicLife(w, e); dealt(w, e); if (STRANGE.on) { witnessed(w, e); occurred(w, e); } grantedBy(w, e); modulesHear(w, e); }; takeUp(arrange()); takeUp(arrangeMoney()); settleMoney(w); takeUp(arrangeRooms()); settleCharms(w); for (const p of w.humans()) if (!p.visitor) { soulOf(w, p); catchUp(w, p); acquaint(w, p); for (const t of Object.values(p.ties ?? {})) if (t.note === 'came over the water, a stranger') delete t.note; }
    if (MUSIC.on) takeUp(settleMusic(w)); settleGraves(w); tellApart(w); recollect(w); carryKith(w, threatens); sortOut(w); settleWays(w);
    w.space.tide = w.physics.tide = w.weather.tide(w.now); w.space.rebuild(); awaken(w); settleWits(w); this.settleThinking(); settleArts(w); settleMastery(w); settleWilds(w); openBeyond(w); settleRite(w); if (settleOld(w)) takeUp(OLD); if (DEEPS.on) { settleDeeps(w); takeUp(DEEP_WAYS); if (DELVE.on) { settleDelve(w); takeUp(DELVE_WAYS); } } if (STRANGE.on) { settleNatures(w); teachNatures(); teachable(); takeUp(NATURE_WAYS); takeUp(FIND_WAYS); } if (MODULES.on) { teachActs(); settleModules(w); } freeWalled(w);
    if (first) {
      for (const p of w.living()) if (p.being) s.after(MINUTE, 'being', { person: p.id }, 6); else schedule(w, p);
      s.after(1, 'weather', {}, 3); s.after(3 * 3600_000, 'grow', {}, 7); s.after(SENSE, 'sense', {}, 6);
      for (const l of s.t.plant.values()) if (l.ripeT > w.now && !l.ripe) s.at(l.ripeT, 'ripe', { plant: l.id }, 6);
    }
    for (const l of s.t.lease.values()) if (!l.endedT) { l.endedT = w.now; s.touch('lease', l.id); }
    for (const p of w.living()) {
      p.mind.request = undefined; p.lease = undefined; p.screen = undefined;
      if (p.act?.data?.op) { p.act = undefined; p.outcome.push('The screen went dark before you could tell whether it had worked.'); }
      if (!p.being && !p.visitor && !p.act) this.idle.add(p.id);
      w.touch(p);
    }
    for (const o of s.unsettled()) { s.outbox(o.id, o.kind, 'failed', { ...o.v, unknown: true }); s.emit({ kind: 'service.unknown', filter: 'operator', text: 'A computer operation was interrupted by a stop. Its result is unknown', people: typeof o.v.person === 'string' ? [o.v.person] : [] }); }
    s.commit();
  }
  /** Facts that services recorded while the world was not listening. */
  async reconcile(): Promise<void> { for (const s of this.w.store.meta.sites) if (s.service) { try { for (const r of await this.devices.receiptsAfter(s.id, this.w.store.meta.serviceCursor[s.id] ?? 0)) this.computers.receipt(r); } catch { /* reported by service status */ } } this.w.store.commit(); }

  start(): void { for (const t of this.w.store.t.thing.values()) if (!t.gone) this.w.space.sheltered(t.pos[0], t.pos[2]); this.lookAhead(2500); const loop = (): void => { if (this.stopped) return; this.beat(); this.timer = setTimeout(loop, this.behind ? 1 : BEAT); }; loop(); }
  /** The clock asks for more than was done. Then only the page and the computers get a breath between two strides. */
  private behind = false;
  /** Stop advancing and leave a clean copy behind. */
  close(): void { this.stopped = true; clearTimeout(this.timer); this.running = false; for (const a of this.asked.values()) a.abort.abort(); this.commit(); this.w.store.checkpoint(true); }

  resume(): void { this.running = true; this.last = Date.now(); this.carry = 0; this.limiter = 'none'; this.lastViewerWall = Date.now(); this.note('run.resumed', 'The Keeper let time run'); }
  pause(limiter: Limiter = 'paused_by_keeper', detail = 'Paused by the Keeper.'): void {
    if (!this.running && limiter === 'paused_by_keeper') return;
    this.running = false; this.limiter = limiter; this.detail = detail; this.rate = 0; this.endWait();
    if (limiter !== 'fault') { this.note('run.paused', detail); this.commit(); }
    this.publish(true);
  }
  private note(kind: string, text: string): void { this.w.store.emit({ kind, filter: 'operator', text }); }

  clock(): ClockView {
    const waiting = [...this.w.humans()].filter((p) => p.mind.need).length;
    return { t: this.w.now, atWall: Date.now(), rate: this.running ? this.rate : 0, pace: this.pace, state: !this.running ? 'paused' : this.holding() ? 'holding' : 'running', limiter: this.limiter, detail: this.detail, decisionsWaiting: waiting, thinking: this.asked.size, living: this.w.store.meta.population };
  }
  private holding(): boolean { return this.waitSince > 0 && Date.now() - this.waitSince > 150; }
  private publish(force = false): void {
    this.w.speed = Math.min(20_000, PACES[this.pace]); const c = this.clock(), key = c.state + c.pace + c.limiter + c.detail + c.living;
    if (force || key !== this.published || (this.running && Date.now() - this.publishedWall > 500)) { this.published = key; this.publishedWall = Date.now(); this.onClock(); }
  }

  // ------------------------------------------------------------ the loop
  private stockedWall = 0; private wildWall = 0;
  private beat(): void {
    const wall = Date.now(), dt = Math.min(250, wall - this.last); this.last = wall;
    if (!this.running) { if (wall - this.publishedWall > 5000) this.publish(true); this.lookAhead(8); return; }
    try {
      if (!this.guard(wall)) return; if (STRANGE.on && wall - this.stockedWall > 5000) { this.stockedWall = wall; const c = this.cloud(); stockParts(this.w); restock(this.w, c.on && !c.held ? this.minds.read : undefined); }
      if (ANIMALS.on && this.w.speed <= 4 && wall - this.wildWall > 5000) { this.wildWall = wall; const c = this.cloud(); if (c.on && !c.held && this.last5h() < 0.7 * this.w.store.meta.limits.decisionsPer5h && (this.thinking ? this.thinking.plain({ visitor: false }) : this.even(1))) ponder(this.w, this.minds.read); }
      const speed = Math.min(20_000, PACES[this.pace]); this.w.space.hurry = speed > 1; if (speed < this.w.speed || !this.eased && speed <= 1) { this.w.speed = speed; this.eased = true; this.ease(); } this.w.speed = speed;
      this.pump();
      const from = this.w.now, limit = this.horizon();
      this.carry += dt * PACES[this.pace];
      const want = this.pace === 'max' ? DAY : Math.floor(this.carry), target = Math.min(from + want, limit), done = this.advance(target, performance.now() + (this.pace === 'human' ? 20 : this.pace === 'max' && !this.viewers ? 60 : 30));
      this.carry = this.pace === 'max' ? 0 : Math.min(this.carry - (this.w.now - from), 250 * PACES[this.pace]);
      this.rate += ((this.w.now - from) / Math.max(1, dt) - this.rate) * 0.2;
      this.behind = !done && this.pace !== 'human';
      this.why(from + want > limit && this.w.now >= limit, done);
      this.carried(); this.w.sayLate();
      if (this.desk.length || this.w.outgoing.length || wall - this.committed > (speed < 60 ? 250 : speed < 3000 ? 1000 : 2000)) this.commit();
      if (wall - this.checked > 600_000) { this.checked = wall; this.commit(); this.w.store.checkpoint(); }
      this.publish(); if (done && this.pace !== 'max' && Date.now() - wall < 12) this.lookAhead(8);
    } catch (error) { this.fault(error); }
  }
  /** The land round everybody is looked at while there is time, so that nobody's first step into it holds up the rest. */
  private lookAhead(ms: number): void { this.w.space.prepare(() => this.w.living().map((p) => this.w.at(p)), performance.now() + ms); }
  private eased = false;
  /** Years go by in long strides. When time slows down again, eyes open at once and long idle stretches end soon, each at its own moment. */
  private ease(): void {
    const { w } = this, s = w.store;
    for (const t of [...s.t.timer.values()]) if (t.kind === 'sense' && t.t > w.now + SENSE) { s.cancel(t.id); s.after(SENSE / 5, 'sense', {}, 6); }
    if (w.speed <= 1) for (const p of w.humans()) { const a = p.act; if (!a?.timer || a.step.verb !== 'wait' || !p.routine?.auto || p.asleep || a.endT < w.now + 5 * MINUTE) continue; s.cancel(a.timer); a.endT = w.now + 5 * SECOND + Math.round(4 * MINUTE * chance(p.id, w.now, 'ease')); a.timer = s.after(a.endT - w.now, 'act', { person: p.id }, 3); s.touch('person', p.id); }
  }
  /** Drop the half-finished step, return to the last commit and wait for the Keeper. */
  private fault(error: unknown): void {
    this.log('fault: ' + (error instanceof Error ? error.stack ?? error.message : String(error)));
    const { w } = this; this.running = false;
    for (const a of this.asked.values()) a.abort.abort();
    this.asked.clear(); this.holds.clear(); this.desk = []; w.outgoing = []; this.walks.clear();
    try {
      w.store.load(); w.terrain.dug.clear(); for (const [k, v] of Object.entries(w.store.meta.dug)) w.terrain.dug.set(k, v);
      w.space.rebuild();
      void Physics.create(w.store, w.terrain).then((p) => { p.wind = w.physics.wind; p.tide = w.space.tide; w.physics = p; this.open(); this.note('run.fault', 'An internal fault stopped the world. It returned to the last recorded moment'); w.store.commit(); for (const k of ['person', 'thing', 'structure', 'plant', 'link'] as const) for (const id of w.store.t[k].keys()) w.store.viewDirty.set(id, k); this.publish(true); });
    } catch (again) { this.log('fault while restoring: ' + String(again)); this.stopped = true; }
    this.pause('fault', 'An internal fault stopped the world. The last recorded moment is kept. See the log.');
  }
  private guard(wall: number): boolean {
    const m = this.w.store.meta;
    if (m.population <= 0) { this.pause('nobody_left', 'Nobody is left alive.'); return false; }
    if (m.limits.stopAtT !== null && this.w.now >= m.limits.stopAtT) { this.pause('stop_date', 'The stop date was reached.'); return false; }
    if (m.limits.stopAtWall !== null && wall >= m.limits.stopAtWall) { this.pause('wall_deadline', 'The real-time deadline was reached.'); return false; }
    if (this.viewers) this.lastViewerWall = wall; else if (!m.away && wall - this.lastViewerWall > 60_000) { this.pause('paused_by_keeper', 'Paused because nobody was watching and away mode is off.'); return false; }
    if (wall - this.guarded > 15_000) { this.guarded = wall; const f = statfsSync(this.w.store.dir); if (f.bavail * f.bsize < MIN_FREE) { this.pause('storage', 'Less than 2 GB of disk space is free.'); return false; } }
    return true;
  }
  /** Latest moment the clock may reach before a computer on an island has to answer. Minds never hold it. */
  private horizon(): number {
    let h = this.w.store.meta.limits.stopAtT ?? Infinity;
    for (const x of this.holds.values()) h = Math.min(h, x.until);
    return Math.max(h, this.w.now);
  }
  private why(held: boolean, done: boolean): void {
    const set = (l: Limiter, d: string): void => { this.limiter = l; this.detail = d; };
    if (!held) { this.endWait(); if (!done) set('compute', 'Running as fast as this computer allows.'); else set('none', this.minded() ? 'Running.' : 'Running. No model is ready, so people live by habit alone.'); return; }
    if (!this.waitSince) this.waitSince = Date.now();
    const service = [...this.holds.values()].find((x) => x.until <= this.w.now);
    if (service) set('waiting_for_service', service.kind === 'firmware' ? 'Waiting for a controller program.' : 'Waiting for a village computer.');
  }
  private endWait(): void { if (!this.waitSince) return; const from = this.waitSince; this.waitSince = 0; if (Date.now() - from > 60_000) { const h = this.w.store.meta.holds; h.push({ reason: this.detail, fromWall: from, toWall: Date.now() }); if (h.length > 200) h.shift(); } }

  private advance(target: number, cpu: number): boolean {
    const { w } = this, s = w.store;
    let n = 0; if (w.lasting.size) keep(w);
    while (w.now < target || (s.timers.peek()?.t ?? Infinity) <= w.now) {
      if ((++n & 7) === 0 && performance.now() > cpu) return false;
      const head = this.head(), next = Math.min(head?.t ?? Infinity, target);
      if (w.physics.awake.size) {
        if (this.fine < w.now - SUBSTEP || this.fine > w.now + SUBSTEP) this.fine = w.now;
        if (this.fine + SUBSTEP <= next) { this.fine += SUBSTEP; s.meta.t = Math.max(w.now, Math.floor(this.fine)); this.matter(); if (this.limit() < target) target = Math.max(w.now, this.limit()); continue; }
      }
      s.meta.t = Math.max(w.now, next);
      if (head && head.t <= w.now) { s.timers.pop(); s.drop('timer', head.id); this.fire(head); if (this.idle.size) this.settleIdle(); target = Math.min(target, Math.max(w.now, this.limit())); }
      else if (w.now >= target) break;
    }
    if (this.idle.size) this.settleIdle();
    if (this.walks.size) this.stroll();
    musicTick(w);
    return true;
  }
  /** Everybody whose hands have just become free takes up the next thing at this very moment. */
  private settleIdle(): void { for (let i = 0; i < 4 && this.idle.size; i++) { const l = [...this.idle]; this.idle.clear(); for (const id of l) { const p = this.w.person(id); if (p?.alive && !p.act && !p.being && !p.visitor) this.next(p); } } }
  private limit(): number { let h = Infinity; for (const x of this.holds.values()) h = Math.min(h, x.until); if (this.desk.length) h = Math.min(h, this.w.now); return h; }
  private head(): Timer | undefined { const { timers, t } = this.w.store; let x = timers.peek(); while (x && !t.timer.has(x.id)) { timers.pop(); x = timers.peek(); } return x; }

  private fire(x: Timer): void {
    const { w } = this, d = x.data, p = w.person(d.person as Id | undefined);
    switch (x.kind) {
      case 'act': if (p?.alive && p.act?.timer === x.id) this.finish(p); return;
      case 'body': if (p?.alive) { tick(w, p); if (p.alive && !p.act && !p.being && !p.visitor) this.idle.add(p.id); } return;
      case 'age': if (p) comeOfAge(w, p, d.age as number); return;
      case 'old_age': if (p?.alive) die(w, p, 'old age'); return;
      case 'birth': return birth(w, d.birth as Id);
      case 'being': if (p?.being && (p.alive || p.being.form)) beingTick(w, p); return;
      case 'module': moduleTimer(w, d); actTimer(w, d); return;
      case 'program': awaited(w, d); return notice(w, d.program as Id | undefined);
      case 'rite': { riteTick(w, d); if (STRANGE.on && d.step === 'morning') prepared(w, w.store.meta.rite, d.site as Id, readyFor); const c = d.step === 'morning' ? this.cloud() : undefined; if (c?.on && !c.held) void invent(w, w.store.meta.rite, d.site as Id, this.minds.read); return; }
      case 'weather': return weatherTick(w);
      case 'grow': growTick(w); return this.daily();
      case 'ripe': return ripen(w, d.plant as Id);
      case 'fire': return fireTick(w);
      case 'cool': return coolCell(w, d.cell as Id);
      case 'lightning': return lightning(w, d.x as number, d.z as number);
      case 'bond_ends': { const t = w.thing(d.thing as Id); if (t) w.physics.wake(t.id); return; }
      case 'echo': if (p?.alive) w.speak(p, d.surface as string, d.lang as string, d.loud as 'normal', undefined, w.language.duration(d.surface as string), d.parent as number, 'an echo'); return;
      case 'offer_habit': return byHabit(w, d.offer as Id);
      case 'money_part': return moneyOf(w, Number(d.i));
      case 'offer_lapses': { const o = w.store.t.offer.get(d.offer as Id); if (o?.state === 'open') { o.state = 'lapsed'; w.store.touch('offer', o.id); } return; }
      case 'bench': this.computers.work(d.bench as Id, d.job as Id); return;
      case 'circuit': if (d.use) this.computers.spend(d.thing as Id, d.use as number); if (w.thing(d.thing as Id)) this.computers.circuit(d.thing as Id, d.reason as 'install' | undefined); return;
      case 'generate': return this.computers.generate(d.thing as Id, d.joules as number);
      case 'sense': this.sense(); w.store.after(w.speed <= 1 ? SENSE : w.speed < 3000 ? 2 * MINUTE : 10 * MINUTE, 'sense', {}, 6); return;
      default: this.log('unknown timer ' + x.kind);
    }
  }

  // ------------------------------------------------------------ matter
  private matter(): void {
    if (this.w.lasting.size) keep(this.w); const { w } = this, riders: Rider[] = [], alive = [...w.living()];
    for (const p of alive) if (p.riding) riders.push({ person: p.id, assembly: p.riding, mass: 8 + 62 * (w.height(p) / 1.75) ** 2.6 + w.load(p), pos: w.at(p) });
    for (const id of w.physics.stirred) this.rocking.delete(id); w.physics.stirred.clear();
    const before = new Set(w.physics.awake), r = w.physics.step(this.fine, riders);
    for (const id of r.moved) { this.moved.add(id); w.store.touch('thing', id); }
    for (const id of before) if (!w.physics.awake.has(id)) { const t = w.thing(id); if (t) { w.touchThing(t); } this.quiet.delete(id); }
    for (const b of r.broken) {
      const l = w.store.t.link.get(b.link); if (!l) continue; const a = w.thing(l.a), c = w.thing(l.b ?? undefined); w.unlink(l.id);
      w.effect({ kind: 'sound', sound: 'crash', pos: b.at, loudness: 0.7 });
      w.happen({ kind: 'thing.broke', filter: 'work', text: `A ${l.kind === 'lashing' ? 'lashing' : 'joint'} gave way${a && c ? ` between ${a.name} and ${c.name}` : ''}`, things: [l.a, ...(l.b ? [l.b] : [])], pos: b.at }, { sight: 30, sound: 25, tell: (_q, seen) => (seen ? 'A fastening gives way.' : 'Something cracks.'), urgent: riders.filter((x) => dist3(x.pos, b.at) < 4).map((x) => x.person) });
    }
    for (const f of r.fast) {
      if (['ball', 'hoop', 'doll'].includes(w.thing(f.thing)!.model)) continue;
      const piece = w.thing(f.thing)!, e = extents(piece.shape), k = e.indexOf(Math.max(...e)), thick = Math.min(0.6, [...e].sort((a, b) => a - b)[1]! / 2), along = rotate(piece.quat, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0]);
      for (const p of alive) {
        if (p.riding === f.thing || p.being || w.lasting.get(p.id)?.lift === f.thing) continue; const at = w.at(p), mid: Vec3 = [at[0], at[1] + w.height(p) / 2, at[2]];
        const flat = along[0] ** 2 + along[2] ** 2, s = Math.max(-e[k]! / 2, Math.min(e[k]! / 2, flat < 0.01 ? 0 : ((mid[0] - f.pos[0]) * along[0] + (mid[2] - f.pos[2]) * along[2]) / flat)), hit: Vec3 = [f.pos[0] + along[0] * s, f.pos[1] + along[1] * s, f.pos[2] + along[2] * s];
        if (Math.hypot(hit[0] - mid[0], hit[2] - mid[2]) > thick + 0.25 || Math.abs(hit[1] - mid[1]) > w.height(p) / 2 + thick) continue;
        const key = f.thing + p.id; if ((this.struck.get(key) ?? -1e9) > w.now - SECOND) continue; this.struck.set(key, w.now);
        const v = Math.hypot(...f.vel), m = (f.mass * 40) / (f.mass + 40); impact(w, p, 0.5 * m * v * v, hit[1] > at[1] + w.height(p) * 0.8 ? 'head' : hit[1] < at[1] + 0.5 ? (p.id.charCodeAt(p.id.length - 1) + Math.floor(w.now / 1000)) % 2 ? 'left leg' : 'right leg' : 'torso', piece.name);
      }
    }
    // While hours fly by, a thing that was only set down need not be watched until it has stopped rocking. The speed of the world decides, for a draft runs without a pace of its own.
    if (w.speed > 1) {
      const moving = [...w.physics.awake].filter((id) => Math.hypot(...w.physics.velocity(id)) > 0.1).map((id) => w.thing(id)!.pos), ridden = new Set(riders.map((x) => x.assembly));
      for (const id of [...w.physics.awake]) {
        const t = w.thing(id); if (!t) continue; const all = w.assembly(id), one = all.length < 2; if (all.some((x) => ridden.has(x.id))) continue; const n = (this.rocking.get(id) ?? 0) + 1; this.rocking.set(id, n);
        // What is lashed together comes to rest as one. Left out, a raft aground and a ball leaning on it wake each other for days.
        // Not while something close by still moves, or it would hang in the air once that has gone from under it.
        if (n > (one ? 14 : 60) && !all.some((x) => moving.some((p) => dist3(p, x.pos) < 2.5)) || n > 300) for (const x of one ? [t] : all) { w.physics.rest(x.id); w.touchThing(x); }
      }
      // Pieces of a heap nudge one another awake again and again. Their count goes on until all of them lie still.
      if (!w.physics.awake.size) this.rocking.clear();
    }
    if (this.struck.size > 500) this.struck.clear();
    if (Math.floor(this.fine / 250) === Math.floor((this.fine - SUBSTEP) / 250)) return;
    for (const p of alive) if (p.riding) {
      const t = w.thing(p.riding), up = t ? rotate(t.quat, [0, 1, 0]) : [0, 0, 0], flat = t ? Math.max(...[0, 1, 2].map((k) => Math.abs(rotate(t.quat, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0])[1]))) : 0; void up;
      if (!t || flat < 0.72 || t.pos[1] < w.space.surface(t.pos[0], t.pos[2]) - 0.45 && floating(w, t)) { const at = w.at(p); p.riding = undefined; p.rideAt = undefined; p.pos = [at[0], Math.max(w.space.surface(at[0], at[2]), w.space.ground(at[0], at[2])), at[2]]; p.posture = w.swimming(p) ? 'swim' : 'stand'; p.anim = p.posture === 'swim' ? 'float' : 'idle'; w.touch(p); w.effect({ kind: 'splash', pos: p.pos }); w.tell(p, 'It goes from under you and you fall.'); w.interrupt(p, 'always'); }
      else if (Math.hypot(p.pos[0] - t.pos[0], p.pos[2] - t.pos[2]) > 12) { p.pos = w.at(p); w.touch(p); }
    }
    // Loose floats nobody is near settle, so an empty sea does not hold back a fast clock.
    if (w.speed > 1) for (const id of [...w.physics.awake]) {
      const t = w.thing(id); if (!t || !floating(w, t) || alive.some((p) => dist2(w.at(p), t.pos) < 30)) { this.quiet.delete(id); continue; }
      const n = (this.quiet.get(id) ?? 0) + 1; this.quiet.set(id, n); if (n > 80) { w.physics.rest(id); w.touchThing(t); this.quiet.delete(id); }
    }
  }

  // ------------------------------------------------------------ people
  private sense(): void {
    watchLooks(this.w); passBy(this.w); feelDelve(this.w); nights(this.w);
    const { w } = this; atTheBorder(w); watchful(w); watchGrants(w); watchModules(w); watchBodies(w); airborne(w);
    // What has stood alone for centuries stirs when somebody comes near.
    const here = [...w.humans(), ...w.guests()]; for (const q of w.living()) if (q.being && (q.being.kind === 'warden' || q.being.kind === 'creature' || q.being.form) && here.some((p) => dist2(w.at(p), w.at(q)) < 22)) {
      const t = [...w.store.t.timer.values()].find((x) => x.kind === 'being' && x.data.person === q.id); if (t && t.t > w.now + (w.speed > 60 ? 6 * MINUTE : 15 * SECOND)) { w.store.cancel(t.id); w.store.after(1500, 'being', { person: q.id }, 6); }
    }
    for (const p of w.humans()) {
      if (!w.conscious(p) || w.age(p) < 3) continue;
      for (const q of w.living()) {
        if (q.id === p.id || q.being && q.being.kind !== 'warden' && q.being.kind !== 'creature' && !q.being.form || !(q.motion || p.motion || q.visitor || q.riding || p.riding)) continue; const other = q.guise && !q.guise.saw.includes(p.id), key = q.being?.form || other ? q.id + ':creature' : q.id, last = p.seen[key];
        if (!w.canSee(p, w.at(q))) continue; if (q.visitor) facing(w, p, q); p.seen[key] = w.now; if (last !== undefined && w.now - last < 10 * MINUTE) continue;
        // Somebody known to be dead, or a creature such as nobody ever met, is noticed for what can be seen of it.
        const back = q.returned && wasDead(w, p, q); if (back && !((p.seen[q.id + ':back'] ?? 0) >= q.returned!.at(-1)!.t)) { p.seen[q.id + ':back'] = w.now; const s = `${w.nameFor(p, q)} ${back}.`; w.tell(p, s.charAt(0).toUpperCase() + s.slice(1)); w.remember(p, s.charAt(0).toUpperCase() + s.slice(1), { salience: 1, cues: ['death', 'alive again', q.name] }); w.interrupt(p, 'always'); continue; }
        if (other) { if (last === undefined || w.now - last > 6 * 60 * MINUTE) { const s = w.looks(q); w.tell(p, `You see ${s}, ${w.where(p, w.at(q))}.`); w.remember(p, `I saw ${s}.`, { salience: 0.85, cues: ['creature', s.split(' ').at(-1)!] }); w.interrupt(p, 'always'); } continue; }
        if (q.being?.form && last === undefined) { w.tell(p, `You see something you have never seen before: ${w.looks(q)}, ${w.where(p, w.at(q))}.`); w.remember(p, `I saw ${w.looks(q)}.`, { salience: 0.9, cues: ['creature'] }); w.interrupt(p, 'always'); continue; }
        const stranger = !p.knows[q.id]; if (last === undefined && stranger) { (p.met ??= {})[q.id] = w.now; w.tell(p, `You see someone you have never seen before: ${w.looks(q, p)}, ${w.where(p, w.at(q))}.`); w.remember(p, `I saw ${w.looks(q, p)} for the first time.`, { salience: 0.35, cues: ['stranger'] }); w.interrupt(p, 'always'); }
        else if (q.visitor || last === undefined || w.now - last > 6 * 60 * MINUTE || !p.knows[q.id]) { const dim = LOOKS.on && !!p.knows[q.id] && !madeOut(w, p, q), guess = dim ? takenFor(w, p, q) : undefined, other = dim || !LOOKS.on || !p.knows[q.id] || last === undefined ? [] : changed(w, p, q, last); w.tell(p, `${dim ? w.looks(q, p) : w.nameFor(p, q)} comes into view, ${w.where(p, w.at(q))}.${guess ? ` From here it could be ${w.called(p, guess)}.` : ''}${other.map((x) => ' ' + x.charAt(0).toUpperCase() + x.slice(1) + '.').join('')}`); w.interrupt(p, 'person_arrives'); }
      }
      if (p.grip && !w.person(p.grip.target)?.carriedBy) { const g = w.person(p.grip.target) ? w.at(w.person(p.grip.target)!) : w.thing(p.grip.target)?.pos; if (!g || dist2(g, w.at(p)) > 2.4) { p.grip = undefined; w.touch(p); } }
    }
  }
  /** Whoever is carried or led moves with the person who holds them. */
  private carried(): void { for (const p of this.w.living()) if (p.carriedBy) { const c = this.w.person(p.carriedBy); if (!c?.alive || c.grip?.target !== p.id) { p.pos = this.w.at(p); p.carriedBy = undefined; p.posture = this.w.conscious(p) && this.w.age(p) >= 1 ? 'stand' : 'lie'; this.w.touch(p); } } }
  private stroll(): void {
    const { w } = this;
    for (const [id, m] of this.walks) {
      const p = w.person(id); if (!p?.alive || !w.conscious(p) || DELVE.on && UNDER.held?.(w, p)) { this.walks.delete(id); continue; }
      const last = (p.seen['walk'] ??= w.now), late = Math.min(1000, w.now - last); if (late < 40) continue; p.seen['walk'] = w.now;
      p.yaw = m.yaw; const has = w.lasting.get(id), up = has?.fly ? m.rise ?? 0 : 0, l = Math.hypot(...m.dir); if (!l && !up) { if (p.anim !== 'idle' && p.anim !== 'float' && (!p.act || ['walk', 'run', 'swim'].includes(p.anim))) { p.anim = p.posture === 'swim' ? 'float' : 'idle'; w.touch(p); }
        // That they stopped, and where they look while they stand, is seen by others too.
        const was = this.strode.get(id); if (was?.on && !p.motion) w.onMotion({ actor: id, anim: p.anim, points: [{ t: w.now, pos: p.pos, yaw: p.yaw }] }); if (!was || was.on || p.posture === 'stand' && Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw))) > 0.15) { if (was && !was.on) w.touch(p); this.strode.set(id, { yaw: p.yaw, on: false }); } continue; }
      this.strode.set(id, { yaw: m.yaw, on: true });
      if (p.posture === 'sit' || p.posture === 'lie' || p.riding) { p.pos = w.at(p); leaveDesk(w, p); p.seat = undefined; p.riding = undefined; p.rideAt = undefined; }
      // When the world was busy for a moment, the way is caught up with in short steps: nobody falls behind their own wish, and nothing is walked through.
      for (let left = late, dt = 0; left > 0; left -= dt) { dt = left > 200 ? 120 : left; const at = w.now - left + dt;
      const wet = w.swimming(p), high = w.aloft(p) > 0.3, v = ((wet ? 0.95 * (has?.speed ?? 1) : paceOf(w, p, m.run ? 'run' : 'walk') * (m.run ? 1 : 1.35) * (high ? 2.5 : 1)) * dt) / 1000, from = p.pos, over = (x: number, z: number): boolean => !!has?.fly && from[1] >= w.space.top(x, z) - 0.05, floor = (x: number, z: number): number | undefined | null => (w.space.levels.any && !has?.through && !over(x, z) && /* The bottom far below a swimmer is no edge to fall from. */ (!wet || w.space.levels.on(from)) ? w.space.levels.step(from, x, z) : null), stuck = !w.space.levels.on(from) && w.space.footing(from[0], from[2]) % 4 === 0, ok = (x: number, z: number): boolean => { const f = floor(x, z); return f === null ? stuck || !!has?.through || over(x, z) || w.space.footing(x, z) % 4 !== 0 : f !== undefined || high; };
      let x = from[0] + (l && m.dir[0] / l) * v, z = from[2] + (l && m.dir[1] / l) * v; if (!ok(x, z)) { if (ok(x, from[2])) z = from[2]; else if (ok(from[0], z)) x = from[0]; else { x = from[0]; z = from[2]; } }
      if (beyond(x, z) !== beyond(from[0], from[2])) { x = from[0]; z = from[2]; }
      let y = Math.max(w.space.ground(x, z, from[1]), w.space.surface(x, z) - (w.space.depth(x, z) > 0.55 && !w.space.bridged(x, z) || has?.onWater ? 0 : 99));
      if (has?.fly) { const room = has.through || over(x, z) ? undefined : w.space.insideOf(x, z), floor = !has.through && over(x, z) ? Math.max(y, w.space.top(x, z)) : y; y = Math.min(Math.max(floor, from[1] + (up * dt * 3 * Math.min(8, Math.max(1, has.speed))) / 1000), room && room.roof !== 'none' ? Math.max(floor, room.pos[1] + room.h - w.height(p)) : floor + 160); }
      p.pos = [x, y, z]; p.posture = w.swimming(p) ? 'swim' : 'stand'; p.anim = p.posture === 'swim' ? 'swim' : w.aloft(p) > 0.3 ? 'idle' : m.run ? 'run' : 'walk'; const st = w.space.insideOf(x, z); if (st && !over(x, z)) { p.inside = st.id; const d = st.kind === 'building' ? [doorBy(st, p.pos)].find((q) => q && !q.locked && !q.open && !q.bare) : st.doors.find((q) => !q.locked && !q.open); if (d && !has?.through) { d.open = true; w.store.touch('structure', st.id); } } else p.inside = undefined;
      p.island = w.space.islandOf(x, z) ?? p.island; w.onMotion({ actor: p.id, anim: p.anim, points: [{ t: at - dt, pos: from, yaw: p.yaw }, { t: at, pos: p.pos, yaw: p.yaw }] }); w.touch(p); if (has) stepped(w, p, has); if (DEEPS.on && !tread(w, p) && DELVE.on) treadDelve(w, p);
      if (p.pos[0] !== x || p.pos[2] !== z || !p.alive) break; }
    }
  }

  /** A visitor acts through the same steps as anybody else. Returns why it could not begin. */
  command(p: Person, step: Step): string | undefined { if (p.act?.timer) this.w.store.cancel(p.act.timer); p.act = undefined; if (p.motion) this.w.halt(p); const had = p.outcome.length; p.plan = [step]; this.next(p); return !p.act && p.outcome.length > had ? p.outcome.pop()!.replace(/^[a-z ]+: /, '') : undefined; }
  /** Begin the next step. When a plan has run out, habit lays out what an ordinary day brings next. */
  private next(p: Person): void {
    const { w } = this; let guard = 0;
    while (p.alive && !p.act && guard++ < 14) {
      if (!p.plan.length) { if (p.visitor || p.being || !this.ordinary(p)) return; }
      const auto = !!p.routine?.auto && !p.visitor;
      let step = p.plan.shift()! as Step & { near?: number }; let def = VERBS[step.verb];
      // On the way back from the shelf with the knife the wood is not in reach yet.
      if (!def || !auto && !(step as { tries?: number }).tries && !def.offered(w, p)) { this.fail(p, step, 'That is not possible now.'); if (auto) continue; return; }
      // What is in the hands already goes to where the other thing or person is.
      const lies = thingOf(w, p, step.target)?.held?.person !== p.id, goal = lies ? step.target : ['put', 'give', 'use', 'join'].includes(step.verb) ? step.other : undefined, reach = lies ? def.reach : 1.9;
      if (reach && goal && !ROOMS.leads?.(w, step.verb, resolve(p, goal))) {
        const at = placeOf(w, p, goal);
        if (at && (dist2(at, w.at(p)) > reach || w.space.apart(at, w.at(p)))) {
          if ((step.near ?? 0) >= 3) { this.fail(p, step, 'You could not get close enough.'); if (p.visitor) return; const x = auto && resolve(p, goal); if (x) shun(w, x, w.at(p)); continue; }
          p.plan.unshift({ ...step, near: (step.near ?? 0) + 1 } as Step); step = { verb: 'go', target: goal }; def = VERBS.go;
        }
      }
      // Words carry a little way. Whoever is spoken to from further off is walked up to first.
      if (step.verb === 'say' && step.target && step.manner !== 'shout' && !step.near && !p.riding && !p.visitor) { const at = placeOf(w, p, step.target); if (at && dist2(at, w.at(p)) > (p.lease ? 8 : 5) && w.space.route(w.at(p), { x: at[0], z: at[2] }, 2)) { p.plan.unshift({ ...step, near: 1 } as Step); step = { verb: 'go', target: step.target }; def = VERBS.go; } }
      if (this.spinning(p, step)) return;
      const b = (DELVE.on && !['say', 'wait', 'gesture', 'pray', 'rest', 'remember'].includes(step.verb) ? UNDER.held?.(w, p) : undefined) ?? def.begin(w, p, step);
      if (typeof b === 'string') {
        // The knife in the shelf of the same room does not undo a decision. It is fetched, as habit would.
        const tries = (step as { tries?: number }).tries ?? 0, first = !auto && !p.visitor && !p.being && tries < 3 ? errand(w, p, step) : undefined;
        if (first?.length) { p.plan.unshift(...(first as Step[]), { ...step, near: 0, tries: tries + 1 } as Step); continue; }
        this.fail(p, step, b); if (p.visitor) return; continue;
      }
      if (!p.alive) return;
      if (b.anim && !p.motion) p.anim = b.anim;
      if (step.verb === 'sleep') { night(w, p); this.condense(p); }
      // Somebody who came in person keeps their own hours. Long labour is felt, not sat through.
      if (p.visitor && b.ms > 6000 && !b.waits && !p.motion) b.ms = Math.round(1000 * (4 + 6 * Math.log10(1 + b.ms / 1000)));
      const act: Activity = { step, startT: w.now, endT: w.now + b.ms, ...(b.data ? { data: b.data } : {}), attempt: step.near ?? 0 }; p.act = act;
      if (b.waits) this.desk.push({ person: p.id, op: b.data!.op as DeskOp, step }); else act.timer = w.store.after(b.ms, 'act', { person: p.id }, 3);
      w.touch(p);
    }
    if (p.alive && !p.act && !p.visitor && !p.being && !p.carriedBy && p.posture !== 'collapsed') { p.plan = []; p.act = { step: { verb: 'wait' }, startT: w.now, endT: w.now + 2 * MINUTE }; p.act.timer = w.store.after(2 * MINUTE, 'act', { person: p.id }, 3); }
  }
  /** Nobody may hold up the world. Whoever begins the same thing again and again in one instant lets go of it and stands still for a while. */
  private spinning(p: Person, step: Step): boolean {
    const { w } = this, x = step as { verb: string; target?: Id; manner?: string; label?: string; other?: Id }; let s = this.spins.get(p.id); if (!s || w.now - s.t > 100 || w.now < s.t) this.spins.set(p.id, s = { t: w.now, n: new Map(), all: 0 });
    const k = [x.verb, x.target, x.other, x.manner, x.label].filter(Boolean).join(' '), n = (s.n.get(k) ?? 0) + 1; s.n.set(k, n); if (n <= 8 && ++s.all <= 60) return false;
    const at = w.at(p).map(Math.round).join(', '), line = p.id + ' ' + k; if (!this.spun.has(line)) { if (this.spun.size > 500) this.spun.clear(); this.spun.add(line); this.log('one instant, too many beginnings: ' + p.id + ' (' + [p.routine?.auto ? p.routine.name ?? p.routine.data?.need ?? 'habit' : 'own choice', p.posture, Math.floor(w.age(p)) + ' years', p.inside].filter(Boolean).join(', ') + '), ' + k + ', at ' + at + (p.outcome.length ? ', ' + p.outcome.at(-1) : '')); }
    this.spins.delete(p.id); p.plan = []; if (p.visitor) { p.outcome.push(step.verb.replaceAll('_', ' ') + ': It does not work, however often you try.'); return true; }
    if (p.routine?.auto) stumble(w, p); else p.outcome.push(step.verb.replaceAll('_', ' ') + ': It does not work, however often you try.'); if (p.outcome.length > 10) p.outcome.shift(); p.plan = [];
    if (p.motion) w.halt(p); p.act = { step: { verb: 'wait' }, startT: w.now, endT: w.now + 5 * MINUTE }; p.act.timer = w.store.after(5 * MINUTE, 'act', { person: p.id }, 3); w.touch(p); return true;
  }
  /** Fill an empty plan from habit. False when there is nothing the body could do. */
  private ordinary(p: Person): boolean {
    const { w } = this, r = routineOf(w, p);
    if (p.shade) { if (!w.stirring.includes(p)) return false; r.auto = true; r.chosen = false; p.plan = pastime(w, p); return p.plan.length > 0; }
    if (!r.auto) { r.auto = true; if (!r.chosen && r.startT < w.now) { (r.data ??= {}).linger = w.now; w.need(p); } }
    try { p.plan = habit(w, p); } catch (e) { this.log('habit: ' + (e instanceof Error ? e.stack ?? e.message : String(e))); p.plan = [{ verb: 'wait', minutes: 5 }]; }
    return p.plan.length > 0;
  }
  private fail(p: Person, step: Step, why: string): void { p.plan = []; if (p.routine?.auto && !p.visitor) { stumble(this.w, p); return; } p.outcome.push(`${step.verb.replaceAll('_', ' ')}: ${why}`); if (p.outcome.length > 10) p.outcome.shift(); }
  private finish(p: Person): void {
    const a = p.act!; p.act = undefined; if (a.step.verb !== 'go' && a.step.verb !== 'follow') { if (p.anim !== 'float' && p.posture !== 'swim') p.anim = 'idle'; }
    const own = !p.routine?.auto; const r = VERBS[a.step.verb].finish?.(this.w, p, a.step, a); if (!p.alive) return;
    // A walk in several stretches is one walk.
    if (own && !(p.plan[0]?.verb === a.step.verb && p.plan[0].target === a.step.target && a.step.verb !== 'say')) { did(this.w, p, a.step, r || undefined); byHand(this.w, p, a.step, r || undefined); }
    if (a.step.verb === 'sleep') p.seat = undefined;
    if (p.routine?.auto && a.step.verb !== 'go' && a.step.verb !== 'wait' && a.step.verb !== 'sit') p.routine.fails = 0;
    if (r && (!p.routine?.auto || p.routine.chosen && p.outcome.length < 4 || p.visitor)) { p.outcome.push(`${a.step.verb.replaceAll('_', ' ')}: ${r}`); if (p.outcome.length > 10) p.outcome.shift(); }
    this.w.touch(p); if (!p.act) this.next(p);
  }
  finishAct(p: Person, outcome: string | undefined): void { if (!p.act) return; p.act = undefined; if (outcome) p.outcome.push(outcome); this.w.touch(p); this.next(p); }
  hold(id: Id, kind: Hold['kind'], windowMs: number): void { this.holds.set(id, { until: this.w.now + windowMs, kind, wall: Date.now() }); }
  settle(id: Id): void { this.holds.delete(id); }

  /** One transaction, then the outside work it caused. */
  commit(): void {
    const { w } = this; w.store.commit(); this.committed = Date.now();
    const out = w.outgoing; w.outgoing = [];
    for (const o of out) if (o.kind === 'close_desk') void this.devices.closeDesk(o.lease).catch(() => {}); else if (o.kind === 'rejoin') this.computers.renew(o.person); else void this.devices.retirePrincipal(o.island, o.person).catch(() => {});
    const desk = this.desk; this.desk = [];
    for (const d of desk) { const p = w.person(d.person); if (p?.alive && (p.act?.data?.op as DeskOp | undefined)?.id === d.op.id) void this.computers.run(p, d.op, d.step); }
  }

  // ------------------------------------------------------------ minds
  /** Minds of their own, in worlds whose people are born with them. */
  thinking?: Thinking; private loose: Spent[] = [];
  private settleThinking(): void {
    const { w } = this; if (!w.store.meta.wits || ![...w.humans()].some((p) => witOf(p))) { delete this.thinking; return; }
    this.thinking = new Thinking(w, this.minds, w.store.db.prepare("SELECT wall, person, json_extract(v, '$.cost') AS cost, json_extract(v, '$.profile.model') AS model FROM decision WHERE wall > ? AND outcome != 'waiting' AND (json_extract(v, '$.profile.route') = 'cloud' OR json_extract(v, '$.cloud') = 1) ORDER BY wall").all(Date.now() - H5) as { wall: number; person: string; cost: number | null; model: string | null }[]);
  }
  /** Whose mind answers, where everybody has their own. It is the same at every moment, only how much is left for it changes. */
  private ownMind(p: Person, o: Occasion & { balked?: boolean }): { profile: MindProfile; choice?: Choice } | undefined {
    const here = (): { profile: MindProfile } | undefined => { const l = this.localFor(p, true); return l && { profile: l }; }, standIn = !!this.w.store.meta.limits.standIn;
    if (!this.minds.provider.status().roles) return here();
    if (this.spent() || o.balked && here()) return o.visitor || standIn ? here() : undefined; if (!o.visitor && this.shutWall > Date.now()) return standIn ? here() : undefined;
    // Nobody at all can answer, which is something else than a moment that waits for its turn.
    const any = this.thinking!.least(); if (!any || !this.minds.ready(any.profile).ok) return o.visitor || standIn ? here() : undefined;
    // Small talk with somebody who stands there and waits is found quickly. A weighty question is thought about as thoroughly as this person was born to, and they are seen thinking.
    const c = o.visitor && !weighty(p.heard.findLast((h) => h.toMe)) ? this.thinking!.choose(p, o, 0) : this.thinking!.choose(p, o); return c ? { profile: c.profile, choice: c } : o.visitor ? here() : undefined;
  }
  /** Who on this computer would think for somebody, for the page. */
  standIn(p: Person): MindProfile | undefined { return this.localFor(p, false); }
  last5h(): number { if (this.thinking) return Math.round(this.thinking.used()); const from = Date.now() - H5; while (this.recent.length && this.recent[0]! < from) this.recent.shift(); return this.recent.length; }
  /** Why no cloud request may leave now, or null. Local models have no allowance. */
  private spent(): string | null {
    const { limits: l, runUsage: u } = this.w.store.meta;
    if (u.decisions >= l.decisionsPerRun) return 'The decision allowance for this run is used up.';
    if (u.tokens >= l.tokensPerRun) return 'The token allowance for this run is used up.';
    if (this.last5h() >= l.decisionsPer5h) return 'The five-hour decision allowance is used up.';
    return null;
  }
  /** Whether everything goes to the cloud, and why nothing leaves just now. */
  cloud(): { on: boolean; held?: { why: 'plan' | 'plan_unknown' | 'pace' | 'five' | 'run' | 'away'; untilWall?: number } } {
    const s = this.minds.provider.status(), { limits: l, runUsage: u } = this.w.store.meta; if (!s.roles) return { on: false };
    if (s.state !== 'connected' && !((s.retryAtWall ?? Infinity) <= Date.now())) return { on: true, held: { why: s.state === 'limited' ? s.limit ?? 'plan_unknown' : 'away', ...(s.retryAtWall ? { untilWall: s.retryAtWall } : {}) } };
    if (this.shutWall > Date.now()) return { on: true, held: { why: 'away', untilWall: this.shutWall } };
    if (u.decisions >= l.decisionsPerRun || u.tokens >= l.tokensPerRun) return { on: true, held: { why: 'run' } };
    const most = this.ordinaryMost(); if (this.last5h() >= most) { const from = this.recent[this.recent.length - most], until = this.thinking ? this.thinking.frees(most) : from && from + H5; return { on: true, held: { why: 'five', ...(until ? { untilWall: until } : {}) } }; }
    return { on: true };
  }
  /** The last part of the five hours is kept for whoever the visitor talks to. */
  private ordinaryMost(): number { return Math.max(1, Math.floor(this.w.store.meta.limits.decisionsPer5h * KEPT)); }
  /** In any minute ordinary moments may use what the allowance gives for a minute, times share. Over a longer time a rush would use it all up at once, and then nobody would think for minutes. So the allowance lasts for all five hours, and what is left over is there for the visitor. */
  private even(share: number): boolean {
    if (this.thinking) return this.thinking.plain({}, 1, share);
    if (this.last5h() >= this.ordinaryMost()) return false;
    const per5h = Math.max(1, this.w.store.meta.limits.decisionsPer5h), span = Math.max(60_000, H5 / per5h), from = Date.now() - span, most = Math.max(1, (per5h * span / H5) * share); let n = 0; for (let i = this.recent.length - 1; i >= 0 && this.recent[i]! > from; i--) n++; return n < most;
  }
  /** Who thinks for a person now. Once the cloud is set up it is asked for everything: the strong model for what a life may turn on, the quick one for the rest. While it cannot answer people live by habit, and a model on this computer answers only whoever the visitor talks to, or everybody if the operator wishes. */
  private profileFor(p: Person, matters: boolean, o: { visitor?: boolean; balked?: boolean; near?: boolean; strong?: boolean; asked?: boolean } = {}): MindProfile | undefined {
    const { roles } = this.minds.provider.status(), here = (): MindProfile | undefined => this.localFor(p, matters);
    if (!roles) return here();
    const c = o.strong ? roles.strong : roles.quick, able = this.minds.ready(c).ok && !this.spent();
    if (able && !o.visitor && this.shutWall > Date.now()) return this.w.store.meta.limits.standIn ? here() : undefined;
    if (able && !(o.balked && here())) return o.visitor || this.even(o.near ? 2 : o.strong || o.asked ? 1.5 : 1) ? c : undefined;
    return o.visitor || this.w.store.meta.limits.standIn ? here() : undefined;
  }
  private localFor(p: Person, matters: boolean): MindProfile | undefined {
    // Two models here stand for the four kinds, in the same order. How thoroughly somebody thinks makes no difference to them.
    const own = this.thinking && (witOf(p) ?? (p.shade ? witOf(this.w.store.t.person.get(p.shade.of)) : undefined)); if (own) { const l = this.minds.local.status(), n = (m: string): number => Number(/(\d+(?:\.\d+)?)b\b/.exec(m)?.[1] ?? 0), by = [...l.enabled].sort((a, b) => n(a) - n(b)), model = own.kind < 2 ? by[0] : by.at(-1); return l.state === 'ready' && model ? { route: 'local', model, effort: 'none' } : undefined; }
    if (!p.profile) { const c = this.minds.provider.pickProfile(hash(this.w.seed, p.id, 'mind')); if (!c) return undefined; p.profile = c; }
    const l = this.minds.local.status(), here: MindProfile | undefined = p.profile.route === 'local' && this.minds.ready(p.profile).ok ? p.profile : l.state === 'ready' && l.enabled.length ? { route: 'local', model: l.enabled[hash(p.id, 'stand-in') % l.enabled.length]!, effort: 'none' } : undefined;
    // At the desk, and at normal pace for whatever matters, the largest model here thinks. The record names it.
    const size = (m: string): number => Number(/(\d+(?:\.\d+)?)b\b/.exec(m)?.[1] ?? 0), able = here && (p.seat?.endsWith('.seat') || matters && this.w.speed <= 1) ? { ...here, model: [...l.enabled].sort((a, b) => size(b) - size(a))[0] ?? here.model } : here;
    return able;
  }
  /** Close to the visitor or in talk with them. */
  private guested(p: Person, visitor: boolean): boolean { const { w } = this; return visitor || w.guests().some((q) => dist2(w.at(q), w.at(p)) < 8 && w.canSee(p, w.at(q))); }
  /** Whether somebody here in person still has answers that come before all others, and what is told when they got one. Players share them out by the hour. */
  fair: (who: Id) => boolean = () => true; gave: (who: Id) => void = () => {};
  /** Whoever fits pieces or wires together, or has a part of a device in hand, puts something together that nobody has shown them. */
  /** Stands at loose parts right now, and has turned to them within the last minutes. */
  private atParts(p: Person): boolean { return this.w.now - (p.routine?.fitT ?? -1e12) < 20 * MINUTE; }
  private fitting(p: Person): boolean { return this.w.held(p).some((t) => t.device || this.w.contents(t).some((x) => x.device)) || this.w.now - (p.routine?.fitT ?? -1e12) < 2 * HOUR; }
  /** Moments a life may turn on: the days ahead, an offer, work at a computer or with pieces and wires, writing, a fight, a child without a name. */
  private turning(p: Person, moment: MindMoment): boolean {
    const { w } = this; if (moment === 'ponder' || p.lease || p.seat?.endsWith('.seat') || this.fitting(p) || p.routine?.name === 'putting something on paper' || p.body.lastHarm && w.now - p.body.lastHarm.t < HOUR) return true;
    return [...w.store.t.offer.values()].some((o) => o.to === p.id && o.state === 'open') || [...w.humans()].some((q) => !q.named && !q.visitor && q.caregivers.includes(p.id) && w.canSee(p, w.at(q), 12));
  }
  private minded(): boolean { const l = this.minds.local.status(), c = this.cloud(); return c.on && !c.held || (!c.on || !!this.w.store.meta.limits.standIn) && l.state === 'ready' && l.enabled.length > 0; }
  /** When the last thought that came to nothing was begun. */
  private readonly balked = new Map<Id, number>();
  /** Answers of the cloud lost one after another, and until when only the visitor is still sent there. Even a lost answer is paid for. */
  private lost = 0; private shutWall = 0;
  /** The operator set the cloud up anew, so it is tried at once. */
  reopen(): void { this.lost = 0; this.shutWall = 0; }
  /** When each person was last given a place in the cloud. */
  private readonly given = new Map<Id, number[]>();
  /** Nobody takes the places of all the others: in ten minutes twice what an equal part of the allowance would be, at least two, and more for whoever is spoken to or sits at a computer. */
  private share(p: Person, moment: MindMoment, close: boolean): boolean {
    const l = (this.given.get(p.id) ?? []).filter((t) => t > Date.now() - 600_000); this.given.set(p.id, l); const equal = this.w.store.meta.limits.decisionsPer5h / 30 / Math.max(1, [...this.w.humans()].filter((q) => !q.visitor && this.w.age(q) >= 3).length), most = Math.max(2, Math.round(2 * equal)) * (close ? 5 : 1); return l.length < (moment === 'reply' || p.lease || p.screen || this.fitting(p) ? 3 * most : most);
  }
  /** While the days fly by, a few thoughts a day in the whole world are for whoever sits before an open page, has parts in hand or heard a voice where nobody stood and has not thought about it yet. Where the allowance has no room the work waits for another day. */
  private readonly making = { day: -1, n: 0, wall: 0 };
  private maker(p: Person): boolean {
    const { w, making: m } = this, day = Math.floor(w.now / DAY); if (m.day !== day) { m.day = day; m.n = 0; }
    return m.n < MAKERS && Date.now() - m.wall > 8000 && w.age(p) >= 12 && (w.now - (p.struck ?? -1e12) < 12 * DAY || !!p.lease && !!p.screen && (!!p.letters?.length || underWay(w, p).some((b) => b.path) || Object.keys(p.toil ?? {}).length > 0 || soulOf(w, p).temper.wonder > 0.3) || p.routine?.name === 'handling parts' && w.now - (p.routine.fitT ?? -1e12) < 2 * HOUR);
  }
  private cancelMind(id: Id): void { const a = this.asked.get(id); if (a) { a.abort.abort(); this.asked.delete(id); } }
  /** Offer free places fairly: whoever is being spoken to first, then those whose own plan has ended, then whoever has waited longest. */
  private pump(): void {
    if (BEYOND.on) { waken(this.w, this.gaze && this.w.speed <= 60); for (const p of this.w.stirring) if (!p.act) this.idle.add(p.id); }
    const { w } = this, wall = Date.now(), wanting: { p: Person; rank: number; moment: MindMoment; visitor: boolean; balked: boolean; from?: Id }[] = [], fast = w.speed > 1;
    for (const p of w.living()) if (!p.act && !p.being && !p.visitor && !p.carriedBy) this.idle.add(p.id);
    const eyes = w.guests().map((q) => { const at = w.at(q); this.notice(q, at); return at; }), off = (p: Person): number => { const at = w.at(p); let d = Infinity; for (const e of eyes) d = Math.min(d, dist2(e, at)); return d; }, crowd = beside(w);
    for (const p of w.stirring.length ? [...w.humans(), ...w.stirring] : w.humans()) {
      // Whoever has left the chair, however it came about, has left the computer too.
      if (p.lease && !p.seat?.endsWith('.seat')) leaveDesk(w, p);
      if (w.age(p) < 3) { p.mind.need = false; continue; } if (!w.conscious(p)) { if (p.mind.need) { p.mind.need = false; p.mind.askedT = undefined; } continue; }
      // Whoever can be watched comes back to their own thoughts sooner than people do whom nobody sees.
      const r = routineOf(w, p), close = !fast && crowd.ids.has(p.id); if (!p.mind.need && (r.thinkT <= w.now || close && w.now - (r.answered ?? -1e12) > closeTurn(p, crowd.n) * pause(r)) && (r.auto || !p.act)) w.need(p);
      if (!p.mind.need || p.act?.data?.op) continue; p.mind.askedT ??= w.now;
      const a = this.asked.get(p.id); // At a fast pace something new always happens while somebody thinks. A thought begun there is finished, or none ever would be.
      if (a) { if (!fast && a.said === undefined && p.mind.urgent !== undefined && p.mind.urgent > a.t && p.mind.rev !== a.rev && overtaken(w, p, a)) this.cancelMind(p.id); else continue; }
      const fresh = p.mind.urgent !== undefined && w.now - p.mind.urgent < 4 * patience(w, 'attend'), // The end of a plan calls for a thought at once only if something came of it, and not when the same was chosen before.
        linger = !r.again && (!!p.since.length || !!p.outcome.length || !!p.screen) && (r.data?.linger as number | undefined) !== undefined && w.now - (r.data!.linger as number) < (p.screen ? 15 : 3) * patience(w, 'linger'), last = p.heard.findLast((h) => h.toMe), spoken = fresh && !!last && last.t > (r.replied ?? -1e15) && w.now - last.t < 3 * MINUTE + 4 * patience(w, 'attend');
      // A hold after a failure ends for a new sentence of the visitor. If the failure came after that sentence, a model on this computer takes it.
      const guest = spoken && !!w.person(last!.from)?.visitor && this.fair(last!.from), balked = guest && (this.balked.get(p.id) ?? -1) >= last!.t; if ((p.mind.retryWall ?? 0) > wall && !(guest && !balked)) continue;
      if (!fresh && !linger && r.answered !== undefined && w.now - r.answered < (fast ? 20 : close ? 0.4 : 1.2) * MINUTE * pause(r)) continue;
      const age = w.age(p), h = dateOf(w.now, w.store.meta.calendar).hour, ponder = !fresh && !linger && age >= 9 && !p.shade && (r.pondered === undefined || w.now - r.pondered > 15 * 60 * MINUTE) && (h >= 17 || h < 9 || r.pondered === undefined);
      // The same holds for whoever has parts in hand.
      // Somebody in the middle of something at the machine sees what came of it and goes on, or the page is cold before their next turn comes. In between there is time for one of the others.
      const typing = !!p.screen && !fresh && !fast ? (r.data?.own && w.now - (r.answered ?? 0) > 20 * SECOND ? 1.1e6 : 3e5) : !fresh && !fast && this.atParts(p) ? 3e5 : 0;
      const d = eyes.length ? off(p) : Infinity;
      wanting.push({ p, visitor: guest, ...(guest ? { from: last!.from } : {}), balked, moment: spoken ? 'reply' : (ponder || fast && p.struck !== undefined && age >= 9 && !p.shade) && !p.screen ? 'ponder' : 'choose', rank: typing + (guest ? 4e6 : 0) + (spoken ? 2e6 : fresh ? 1e6 : linger ? 4e5 : fast && this.weighty(p) ? 5e5 : fast && this.maker(p) ? 2.6e5 : 0) + (close ? (fresh && d < 16 ? 2.5e6 : 2.1e6) : 0) + Math.min(2e5, (w.now - p.mind.askedT) / SECOND) });
    }
    wanting.sort((a, b) => b.rank - a.rank || (a.p.id < b.p.id ? -1 : 1)); const l = w.store.meta.limits, begun = performance.now(); let asked = 0;
    for (const x of wanting) {
      // Laying out what somebody sees and remembers takes a while. At normal pace one follows the other over several beats, so that nobody stands still meanwhile.
      if (!fast && asked && performance.now() - begun > 12) break;
      const busy = (here: boolean): number => [...this.asked.values()].filter((a) => a.local === here).length; const turns = this.turning(x.p, x.moment);
      // Whoever was asked something answers quickly. What it means for their life is thought over afterwards.
      const near = eyes.length > 0 && off(x.p) < BESIDE, away = eyes.length > 0 && !near && !fast && !x.p.lease && !this.atParts(x.p), mine = this.thinking ? this.ownMind(x.p, { visitor: x.visitor, balked: x.balked, near, talk: x.moment === 'reply', away, desk: !!x.p.lease && !!x.p.screen && x.moment !== 'reply' }) : undefined;
      const f = this.thinking ? mine?.profile : this.profileFor(x.p, turns || this.guested(x.p, x.visitor), { visitor: x.visitor, balked: x.balked, near, strong: turns && x.moment !== 'reply', asked: x.moment === 'reply' }); if (!f) continue;
      const local = f.route === 'local', flying = busy(local); if (!local && !x.visitor && !(mine?.choice && mine.choice.kind > 0) && !this.share(x.p, x.moment, near)) continue;
      // Some places always stay free for the people around whoever is here.
      if (away && !local && [...this.asked.values()].filter((a) => a.away).length >= Math.max(1, Math.floor(l.concurrentDecisions / 3))) continue;
      // The models here share the graphics chip with the page, so while somebody watches, one thought at a time is enough. Whoever was asked something need not wait for it.
      if (flying >= (local ? (this.viewers ? 1 : l.localConcurrency ?? 3) + (x.rank >= 2e6 ? 1 : 0) : l.concurrentDecisions + (x.visitor ? 2 : 0))) continue; if (fast && x.rank >= 5e5 && x.rank < 1e6) routineOf(w, x.p).last.weighed = w.now; if (fast && x.rank >= 2.6e5 && x.rank < 5e5 && this.maker(x.p)) { this.making.n++; this.making.wall = wall; } if (x.from) this.gave(x.from); asked++; this.ask(x.p, f, x.moment, x.visitor, mine?.choice, away);
    }
  }
  /** Somebody from outside coming close is something to look up for. What follows is up to whoever looks. */
  private readonly noticed = new Map<Id, number>(); private readonly noticeT = new Map<Id, number>();
  private notice(me: Person, eye: Vec3): void {
    const { w } = this, next = this.noticeT.get(me.id) ?? 0; if (w.now < next && next - w.now < MINUTE) return; this.noticeT.set(me.id, w.now + 2 * SECOND);
    const q = [...w.humans(), ...w.stirring].filter((x) => !x.visitor && w.age(x) >= 4 && !x.asleep && w.conscious(x) && !(isLight(me.id) && w.now - (x.seen[me.id] ?? -1e12) < MINUTE) && dist2(w.at(x), eye) < 7 && w.now - (this.noticed.get(x.id + me.id) ?? -1e12) > 40 * MINUTE && w.canSee(x, eye)).sort((a, b) => dist2(w.at(a), eye) - dist2(w.at(b), eye))[0]; if (!q) return;
    this.noticed.set(q.id + me.id, w.now); this.noticeT.set(me.id, w.now + 12 * SECOND); const known = q.knows[me.id], met = q.seen[me.id] !== undefined; if (!met && !known) (q.met ??= {})[me.id] = w.now;
    w.tell(q, known ? `${known} is here again, coming towards you.` : met ? `${w.looks(me, q).replace(/^an? /, 'The ')}, whom you have seen before and whose name you do not know, comes towards you.` : `${w.looks(me, q).replace(/^an? /, (x) => x[0]!.toUpperCase() + x.slice(1))} whom you have never seen before comes towards you.`); w.interrupt(q, q.routine?.auto !== false && !w.held(q).some((t) => t.held?.slot === 'both') ? 'always' : 'something_unfamiliar'); q.seen[me.id] = w.now; w.touch(q);
  }
  /** When time runs fast there are few thoughts to go round. The ones a whole life may turn on come before the others, once a day. */
  private weighty(p: Person): boolean {
    const { w } = this;
    if ([...w.store.t.offer.values()].some((o) => o.to === p.id && o.state === 'open')) return true;
    const t = routineOf(w, p).last.weighed; if (t !== undefined && Math.floor(t / DAY) === Math.floor(w.now / DAY)) return false;
    if ([...w.humans()].some((q) => !q.named && !q.visitor && q.caregivers.includes(p.id) && w.canSee(p, w.at(q), 12))) return true;
    const mate = longing(w, p); return !!mate && !mate.asleep && w.canSee(p, w.at(mate), 12);
  }
  /** What somebody still has in their ear needs no remembering. */
  /** What the dead remember of their time since then comes to mind whoever is near: how they came, whom they met, what the water showed. */
  private since(p: Person): MemoryItem[] { return [...(this.w.store.recall.get(p.id) ?? [])].filter((m) => m.kind === 'episode' && !/^I (?:said|asked)\b|\b(?:said|asked)(?: [^:"]{1,60})?:? "/.test(m.text)).sort((a, b) => b.salience - a.salience || b.t - a.t).slice(0, 7).sort((a, b) => a.t - b.t).map((m) => ({ ...m, when: ago(this.w.now - m.t) })); }
  private memories(p: Person): MemoryItem[] { const heard = stillHeard(this.w, p), wrong = mistaken(this.w, p), one = single(this.w); return [...(p.shade ? this.w.store.recall.get(p.shade.of) ?? [] : []), ...(this.w.store.recall.get(p.id) ?? [])].filter((m) => !heard(m) && !wrong(m.text) && (!MEMORY.on || one(m))).map((m) => ({ ...m, when: MEMORY.on ? whenOf(this.w, m) : ago(this.w.now - m.t) })); }
  /** What came to mind when somebody was last asked, so that what they then speak of is kept better. */
  private readonly brought = new Map<Id, Id[]>();
  /** The real language somebody thinks in, and how they speak of themselves in it. */
  /** What anybody could ever do, worded once for each tongue and sex, so that it is the same to the letter on every page. */
  private readonly books = new Map<string, Book>();
  private book(p: Person, ru: boolean): Book {
    const k = ru ? 'ru' + (p.bears ? 'f' : 'm') : 'en', had = this.books.get(k); if (had) return had;
    const plain: Book = { allowed: (Object.entries(VERBS) as [keyof typeof VERBS, (typeof VERBS)['go']][]).map(([verb, v]) => ({ verb, means: v.means, fields: v.fields, ...(v.manners ? { manners: v.manners } : {}) })), pursuits: LISTED }, b = ru ? bookFor(this.w, p, plain) : plain;
    this.books.set(k, b); return b;
  }
  /** An ordinary moment gets a short page. Now and then it gets the full one all the same, to see whether the short one would have left out what somebody goes for. */
  private brief(p: Person, moment: MindMoment, id: Id): boolean { return moment !== 'ponder' && !p.screen && (moment === 'reply' || !this.turning(p, moment) && hash(id, 'page') % 12 !== 0); }
  /** Nothing hangs on this moment. After whatever weighs on somebody, a birth, a find, a promise, a loss, their whole life is before them once more, and so it is in danger, while somebody dear is ill, with an offer in hand and at any work that nobody has shown them. */
  private calm(p: Person, moment: MindMoment, o: Observation): boolean {
    if (moment !== 'choose' || p.shade || p.screen || o.offers.length || this.turning(p, moment) || anxious(this.w, p)) return false; const y = routineOf(this.w, p), from = Math.max(y.whole ?? 0, y.pondered ?? 0, this.w.now - DAY / 4);
    return ![...(this.w.store.recall.get(p.id) ?? [])].some((m) => m.t > from && m.salience >= WEIGHTY && m.source !== 'read' && m.source !== 'upbringing');
  }
  private inTheirs(p: Person): { tongue?: 'ru' | 'en'; by?: 'f' | 'm' } { const n = this.w.language.natural(p.tongue); return n ? { tongue: n, by: p.bears ? 'f' : 'm' } : {}; }
  private ask(p: Person, profile: MindProfile, moment: MindMoment, visitor = false, choice?: Choice, away = false): void {
    const { w } = this, m = w.store.meta, local = profile.route === 'local', slow = choice?.care ?? 0;
    const o = p.shade ? there(w, p, observe(w, p)) : observe(w, p), id = newId('dc'), with_ = partnerOf(p, w.now), talk = with_ ? threadWith(p, with_, w.now).slice(-4).filter((h) => w.now - h.t < 5 * MINUTE) : [],
      names = [...(with_ && talk.length ? ['@@' + with_, ...(p.knows[with_] ? ['@@' + w.called(p, w.person(with_)!)] : [])] : []), ...o.people.flatMap((q) => [...(p.handles[q.ref] ? ['@' + p.handles[q.ref], ...(p.handles[q.ref]!.startsWith('sh_') ? ['@' + p.handles[q.ref]!.slice(3)] : [])] : []), ...(q.knownAs ? ['@' + q.knownAs] : [])]), ...(DIVINE.on && p.heard.some((h) => isLight(h.from) && w.now - h.t < 5 * MINUTE) ? ['!prayer', '!voice', '!light'] : p.struck !== undefined ? ['!voice'] : []), ...talk.flatMap((h) => (h.lang === 'visitor' ? h.surface : w.language.understand(h.lang, h.surface, p.fluency[h.lang] ?? 0) ?? '').toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3).map((x) => '!' + x))], cues = [...o.people.flatMap((q) => [q.knownAs ?? '', q.what]), ...o.things.slice(0, 8).map((t) => t.what), ...o.heard.map((h) => h.meaning ?? ''), ...o.since, o.now.place, ...(moment === 'ponder' ? cuesOf(p) : []), ...(p.screen ? deskCues(this.memories(p)) : [])].join(' ').toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3);
    const after = p.shade ? this.since(p) : [], reflect = moment === 'ponder' ? due(w, p) : undefined, brief = !local && this.brief(p, moment, id), request: MindRequest = { id, person: p.id, moment, ...(reflect ? { reflect } : {}), profile, ...this.inTheirs(p), identity: p.shade ? selfThere(w, p) : identity(w, p), observation: o, recall: [...after, ...this.minds.selectRecall(after.length ? this.memories(p).filter((m) => !after.some((x) => x.id === m.id)) : this.memories(p), [...new Set([...names.filter((x) => !(x.startsWith('@') && ((q) => q && taken(w, p, q))(w.person(x.replace(/^@+/, ''))))), ...cues])], w.now, MEMORY.on ? (local || brief ? 12 : 22) : local ? 22 : brief ? 24 : 40)], glossary: p.glossary.slice(-40), timeoutMs: local ? 90_000 : moment === 'reply' ? 25_000 + 20_000 * slow : 60_000 + 30_000 * slow, maxOutputTokens: p.lease ? 4000 : 1400 };
    if (MEMORY.on && !p.shade) { const back = moment === 'reply' ? undefined : surfaces(w, p, o, request.recall); if (back) request.recall = [...request.recall, back]; this.brought.set(p.id, request.recall.map((m) => m.id)); }
    if (this.thinking) request.own = true; if (!local) { request.book = this.book(p, false); if (brief) request.brief = true; if ((choice?.kind ?? 0) > 1 && this.calm(p, moment, o)) request.quiet = true; }
    if (request.tongue === 'ru' && !local) request.shown = { ...shown(w, p, request.identity, o, request.recall), book: this.book(p, true) };
    const a: Asked = { person: p.id, abort: new AbortController(), rev: p.mind.rev, since: p.since.length, outcome: p.outcome.length, t: w.now, wall: Date.now(), local, moment, profile, visitor, ...(moment !== 'reply' && !(request.brief && request.quiet) ? { whole: true as const } : {}), ...(away ? { away } : {}), ...(p.lease && p.seat && p.screen ? { desk: { seat: p.seat, screen: p.screen as DeskScreen } } : {}), ...(reflect ? { reflect } : {}), ...(choice ? { choice, books: new Map([[choice, this.thinking!.book(choice.cost, choice.kind, p.id, away, visitor)]]) } : {}) };
    // The call is counted before it leaves, so a crash can never hide it.
    m.usage.decisions++; if (!local) { m.runUsage.decisions += choice?.cost ?? 1; if (!this.thinking) this.recent.push(a.wall); const g = this.given.get(p.id); if (g) g.push(a.wall); else this.given.set(p.id, [a.wall]); } p.mind.request = id; p.mind.askedWall = a.wall; this.asked.set(p.id, a);
    w.store.db.prepare("INSERT INTO decision(id, person, t, wall, outcome, tokens_in, tokens_out, v) VALUES(?, ?, ?, ?, 'sent', 0, 0, ?)").run(id, p.id, w.now, a.wall, JSON.stringify({ profile, ...(choice ? { cost: choice.cost } : {}) }));
    w.touch(p); w.store.commit();
    // Whoever is talking with the visitor begins to speak at the first whole sentence. Between two residents that would only make the other one answer half of it.
    const begun = visitor && !local ? (first: Step): void => { try { this.begin(p.id, a, first); } catch (e) { this.fault(e); } } : undefined;
    if (choice && begun) {
      const also = (c: Choice): void => { m.usage.decisions++; m.runUsage.decisions += c.cost; a.books!.set(c, this.thinking!.book(c.cost, c.kind, p.id, false, true)); };
      void race(this.minds, request, choice, this.thinking!.spares(choice), a.abort.signal, begun, { hesitates: { ms: 800, do: () => { try { this.hesitate(p.id, a); } catch (e) { this.fault(e); } } }, asked: also, again: () => { this.thinking!.forget(); return this.thinking!.choose(p, { visitor: true }, choice.care); } }).then(({ result, by }) => { const quick = by.kind < choice.kind; a.choice = by; a.profile = by.profile; try { this.answered(p.id, id, a, result); if (quick) { const r = routineOf(w, p); /* The quick words are out. Their own mind comes back to it in a moment, and knows what was said. */ r.thinkT = Math.min(r.thinkT, w.now + 15 * SECOND); } } catch (e) { this.fault(e); } }); return;
    }
    this.minds.decide(request, a.abort.signal, begun).catch((e: unknown): MindResult => ({ id, outcome: 'failed', fault: { code: 'internal', message: String(e).slice(0, 200) } })).then((r) => { try { this.answered(p.id, id, a, r); } catch (e) { this.fault(e); } });
  }
  /** Whoever was spoken to and has to think first is seen to: they stop, look aside and make a sound. It is no word, so nobody remembers it. */
  private hesitate(person: Id, a: Asked): void {
    const { w } = this, p = w.person(person); if (!p?.alive || this.asked.get(person) !== a || a.said !== undefined || !w.conscious(p) || p.asleep || p.carriedBy || w.speed > 1) return; const q = w.guests().find((x) => x.id === p.heard.findLast((h) => h.toMe)?.from); if (!q) return;
    if (p.motion) this.stay(p, 20 * SECOND);
    const { sound } = ponderSign(w, p, q, (a.choice?.care ?? 0) > 0); if (!sound) return; const natural = w.language.natural(p.tongue), id = newId('sp'); w.store.db.prepare('INSERT INTO speech(id, t, v) VALUES(?, ?, ?)').run(id, w.now, JSON.stringify({ surface: sound, lang: p.tongue, person: p.id, loudness: 'normal', pos: w.at(p), to: q.id, echo: true })); w.onSpeech({ id, speaker: p.id, t: w.now, durationMs: 600, pos: w.at(p), loudness: 'normal', to: q.id, surface: sound, reading: sound, ...(natural ? { tongue: natural } : {}), hearers: [q.id] });
  }
  /** They stop whatever they are doing and stay for so long, or until something else comes of it. */
  private stay(p: Person, ms: number): void { const { w } = this, { anim } = p; w.free(p); this.idle.delete(p.id); p.anim = anim; p.act = { step: { verb: 'wait' }, startT: w.now, endT: w.now + ms }; p.act.timer = w.store.after(ms, 'act', { person: p.id }, 3); }
  private begin(person: Id, a: Asked, first: Step): void {
    const p = this.w.person(person); if (!p?.alive || this.asked.get(person) !== a || !this.w.conscious(p) || p.carriedBy || !VERBS.say.offered(this.w, p)) return;
    if (p.act || p.motion) this.w.free(p); const y = routineOf(this.w, p); y.auto = false; y.chosen = false; y.startT = this.w.now; a.said = first.text!; p.plan = [first]; this.next(p); this.w.touch(p);
  }
  private account(id: Id, r: { outcome: string; usage?: { inputTokens: number; outputTokens: number; cachedTokens?: number; storedTokens?: number } }, extra: unknown, local: boolean): void {
    const m = this.w.store.meta, i = r.usage?.inputTokens ?? 0, o = r.usage?.outputTokens ?? 0; m.usage.tokensIn += i; m.usage.tokensOut += o; if (!local) m.runUsage.tokens += i + o;
    this.w.store.db.prepare('UPDATE decision SET outcome = ?, tokens_in = ?, tokens_out = ?, v = ? WHERE id = ?').run(r.outcome, i, o, JSON.stringify({ ...(extra as object), ...(r.usage?.cachedTokens === undefined ? {} : { cached: r.usage.cachedTokens }), ...(r.usage?.storedTokens ? { stored: r.usage.storedTokens } : {}) }), id);
  }
  /** What was booked for a thought is put right by what it used. Whoever was stopped on the way stays booked at what they usually cost. */
  private settleBooks(a: Asked, r: MindResult): { cost?: number; beside?: number } {
    if (!a.choice || !a.books || !this.thinking) return {}; const mine = a.books.get(a.choice), all = (): number => [...a.books!.values()].reduce((n, x) => n + x.cost, 0), before = all(); let off = 0;
    if (mine && r.outcome === 'waiting') { off = this.thinking.settle(mine, a.choice.kind, a.choice.care, undefined); this.w.store.meta.runUsage.decisions += off; return { cost: before + off }; }
    if (mine && 'usage' in r && r.usage && r.usage.inputTokens) off = this.thinking.settle(mine, a.choice.kind, a.choice.care, r.usage); this.w.store.meta.runUsage.decisions += off; return { cost: all(), ...(a.books.size > 1 ? { beside: a.books.size - 1 } : {}) };
  }
  private answered(person: Id, id: Id, a: Asked, r: MindResult): void {
    const { w } = this, p = w.person(person), live = this.asked.get(person) === a; if (live) this.asked.delete(person);
    const paid = this.settleBooks(a, r); this.account(id, r, r.outcome === 'completed' ? { ...paid, profile: a.profile, moment: a.moment, ms: Date.now() - a.wall, ...(r.missed === undefined ? {} : { missed: r.missed }), decision: r.decision } : { ...paid, profile: a.profile, moment: a.moment, why: r.outcome === 'failed' ? r.fault : r.reason }, a.local);
    if (!p) return; if ('usage' in r && r.usage) p.mind.tokens += r.usage.inputTokens + r.usage.outputTokens;
    if (r.outcome === 'waiting') { const m = w.store.meta; m.usage.decisions--; if (!a.local && !a.choice) m.runUsage.decisions--; const k = this.recent.indexOf(a.wall); if (k >= 0) this.recent.splice(k, 1); }
    if (!a.local && r.outcome === 'completed') { this.lost = 0; this.shutWall = 0; } else if (!a.local && r.outcome === 'failed' && r.fault.code !== 'stale' && r.fault.code !== 'invalid' && ++this.lost >= 4) { this.shutWall = Date.now() + Math.min(600_000, 15_000 * 2 ** Math.min(8, this.lost - 4)); }
    if (!live || p.mind.request !== id || !p.alive) return; p.mind.request = undefined;
    // The model itself was refused or is at its limit. The next smaller one is asked at once.
    if (a.choice && a.said === undefined && r.outcome === 'waiting' && r.reason === 'not_approved') { this.thinking?.forget(); p.mind.retryWall = undefined; w.touch(p); return; }
    // Half an answer that was heard is an answer. Nobody says it a second time.
    if (a.said !== undefined && r.outcome !== 'completed') r = { id, outcome: 'completed', decision: { steps: [], interruptOn: p.interruptOn }, usage: { inputTokens: 0, outputTokens: 0 } };
    if (r.outcome !== 'completed' && !a.local && a.visitor && this.localFor(p, true)) { this.balked.set(p.id, a.t); p.mind.retryWall = undefined; this.log(`the cloud did not answer the visitor, a local model does: ${r.outcome === 'failed' ? r.fault.code : r.reason}`); w.touch(p); return; }
    // While the whole cloud is closed nobody needs a hold of their own, which would also keep a local model from them.
    if (r.outcome === 'waiting' && !a.local && !this.minds.ready(a.profile).ok) { p.mind.retryWall = undefined; w.touch(p); return; }
    if (r.outcome !== 'completed') { this.balked.set(p.id, a.t); p.mind.fails = r.outcome === 'failed' ? (p.mind.fails ?? 0) + 1 : 0; p.mind.retryWall = r.outcome === 'waiting' ? r.retryAtWall ?? Date.now() + 15 * 60_000 : Date.now() + Math.min(a.visitor ? 8000 : 300_000, 4000 * 2 ** p.mind.fails); if (r.outcome === 'failed') this.log(`decision failed: ${r.fault.code} ${r.fault.message}`); w.touch(p); return; }
    const d = r.decision, y = routineOf(w, p); p.struck = undefined; p.mind.fails = 0; p.mind.retryWall = undefined; p.mind.decisions++; if (!a.local) p.mind.cloud = (p.mind.cloud ?? 0) + 1; /* What happened while they thought still waits for them. */ p.mind.need = w.speed <= 1 && (p.mind.urgent ?? -1) > a.t; p.mind.askedT = undefined; if ((p.mind.urgent ?? -1) <= a.t) p.mind.urgent = undefined;
    p.since.splice(0, a.since); p.outcome.splice(0, a.outcome); const broke = p.broke; p.broke = undefined; p.interruptOn = d.interruptOn; if (d.note) { if (a.reflect) own(w, p, a.reflect, d.note); else w.remember(p, d.note.slice(0, 400), { kind: 'note', source: 'inferred', salience: 0.5, certainty: 0.7, cues: [...(partnerOf(p, w.now) ? [partnerOf(p, w.now)!] : []), ...d.note.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4).slice(0, 12)] }); }
    if (d.steps.some((s) => ['cut', 'shape', 'join', 'loosen', 'connect', 'disconnect', 'load', 'install'].includes(s.verb) || s.verb !== 'look' && [s.target, s.other].some((x) => x && w.thing(p.handles[x])?.device))) y.fitT = w.now;
    again(p, d.steps, y.answered); y.answered = w.now; y.thinkT = w.now + (pause(y) > 1 ? 1.2 * MINUTE * pause(y) : 0) + (w.speed > 1 ? 80 : this.interval(a.local, p) * (a.away ? 2 : 1) * (0.7 + 0.6 * (hash(id) % 100) / 100)) * MINUTE * (d.steps.length > 3 ? 1.3 : 1); if (p.shade) y.thinkT = seldom(w, p); if (a.whole) y.whole = w.now; if (a.moment === 'reply') y.replied = a.t; if (a.moment === 'ponder') { y.pondered = w.now; if (p.aim) p.aimT = w.now; }
    if (d.aim !== undefined && !chore(d.aim)) { const aim = d.aim.trim().slice(0, 220); if (aim !== (p.aim ?? '')) { if (aim) { p.aim = lettered(w, aim); p.aimT = w.now; w.store.emit({ kind: 'person.resolved', filter: 'people', text: `${p.name} made up their mind: ${aim}`, people: [p.id], pos: w.at(p), certainty: 'recorded' }); } else { p.aim = undefined; p.aimT = undefined; } } }
    { const said = d.steps.filter((s) => s.verb === 'say' && s.text).map((s) => s.text!).join(' ') || a.said; if (said) spokeOf(w, p, said, this.brought.get(p.id) ?? []); }
    if (d.regard) { const q = w.person(p.handles[d.regard.ref]); if (q) feel(w, p, q, clamp(d.regard.change, -2, 2) * 0.12, 0.03); if (q) stir(w, p, clamp(d.regard.change, -2, 2) * 0.15, (d.regard.change < 0 ? 'you had words with ' : 'you had a good talk with ') + w.nameFor(p, q)); }
    if (!w.conscious(p) || p.carriedBy) return; delete y.data?.linger;
    let steps = d.steps.slice(0, 8).filter((s) => VERBS[s.verb] && ![s.target, s.other].some((x) => x?.startsWith('#') || x?.startsWith('@'))); w.touch(p);
    // When the days fly by they have long got up before the thought is there. They sit down again, open the same page and go on.
    this.computers.answered.delete(p.id); if (a.desk) this.computers.answered.set(p.id, a.desk.screen); if (a.desk && w.speed > 1 && (!p.lease || (p.screen as DeskScreen | undefined)?.address !== a.desk.screen.address) && steps.some((s) => DESK.has(s.verb))) { const { seat, screen } = a.desk; this.computers.answered.set(p.id, screen); p.handles.seat = seat; steps = [...(p.lease ? [] : [{ verb: 'sit', target: 'seat' } as Step]), ...(steps[0]!.verb === 'visit' || !screen.address ? [] : [screen.foreground === 'editor' ? { verb: 'open_file', label: screen.address } : { verb: 'visit', text: screen.address }] as Step[]), ...steps]; }
    // Whoever is still walking up to say the first sentence says all of it once they are there.
    const ahead = a.said === undefined ? -1 : p.plan.findIndex((s) => s.verb === 'say' && s.text === a.said); if (ahead >= 0 && steps[0]?.verb === 'say') { p.plan = [...p.plan.slice(0, ahead), { ...p.plan[ahead]!, text: steps[0].text! }, ...steps.slice(1)]; return; }
    if (a.said !== undefined) { const rest = steps[0]?.verb === 'say' && steps[0].text?.startsWith(a.said) ? steps[0].text.slice(a.said.length).trim() : undefined; if (rest !== undefined) steps = [...(rest ? [{ ...steps[0]!, text: rest }] : []), ...steps.slice(1)]; }
    // An empty answer means going on as before, so what was broken off to listen is taken up again. Words are not said twice.
    if (!steps.length) { const on = !d.steps.length && a.said === undefined && !p.act && !p.plan.length ? broke?.filter((s) => s.verb !== 'say') : undefined; if (on?.length) { y.auto = false; y.chosen = false; y.startT = w.now; p.plan = on; this.next(p); } else if (!p.act) this.idle.add(p.id); return; }
    // The first sentence is finished before the next one begins.
    if (a.said !== undefined && p.act?.step.verb === 'say') { p.plan = steps; return; }
    if (p.act || p.motion) w.free(p); y.auto = false; getsUp(w, p, steps); if (steps[0]!.verb !== 'work') y.chosen = false; y.startT = w.now; p.plan = steps; this.next(p);
  }
  /** Minutes from one thought to the next when nothing calls for one sooner. The more the owner allows, the more often people think, and a part is left for talk and for whatever happens. */
  private interval(local: boolean, p: Person): number { if (local) return 7.5; if (this.thinking) return this.thinking.interval(p); let awake = 0; for (const q of this.w.humans()) if (!q.visitor && !q.asleep && this.w.age(q) >= 3) awake++; return clamp(awake / Math.max(0.1, this.w.store.meta.limits.decisionsPer5h / 300 * 0.6), 3, 7.5); }
  private lastDay = -1;
  /** Once a day: closeness thins without contact, spent things leave the books, and an overfull memory lets go of its faintest lines. */
  private daily(): void {
    const { w } = this, day = Math.floor(w.now / DAY); if (day === this.lastDay) return; this.lastDay = day;
    for (const p of w.humans()) { fade(w, p); acquaint(w, p); listen(w, p); grow(w, p); cool(w, p); w.shed(p); if (p.aim && w.now - (p.aimT ?? 0) > holds(p) * DAY) { p.aim = undefined; p.aimT = undefined; w.touch(p); } letGo(w, p); for (const [k, t] of Object.entries(p.seen)) if (w.now - t > 20 * DAY && !p.knows[k] && !metOf(w, p, k)) delete p.seen[k]; for (const [k, t] of Object.entries(p.met ?? {})) if (p.knows[k] || w.now - t > 20 * DAY) delete p.met![k]; for (const [k, t] of Object.entries(p.routine?.last ?? {})) if (t < w.now - (/^\?(?:denied|risen)$|^holding a feast$/.test(k) ? 20 : 6) * DAY) delete p.routine!.last[k]; }
    dailyBeyond(w); dailyDivine(w); dailyOld(w); dailyDeeps(w); dailyDelve(w); musicDay(w); if (STRANGE.on) { dailyNatures(w); dailyFinds(w); clearShelf(w); clearRows(w); } dailyModules(w); customs(w); reckon(w); dailyMoney(w); weathered(w); dailyRooms(w);
    for (const s of w.store.meta.sites) if (!s.settled && s.settledT === undefined) { const first = [...w.humans()].find((p) => p.home && w.store.t.structure.get(p.home)?.island === s.id); if (first) { s.settledT = w.now; w.store.emit({ kind: 'place.settled', filter: 'places', text: `${first.name} made a home on ${s.label}`, people: [first.id], pos: first.pos, site: s.id }); } }
    // Small things lost at sea wash up again somewhere along the shore.
    for (const t of [...w.store.t.thing.values()]) if (!t.gone && !t.held && !t.inside && !t.fixed && t.mass < 12 && !w.space.islandOf(t.pos[0], t.pos[2]) && w.terrain.height(t.pos[0], t.pos[2]) < -0.4 && w.assembly(t.id).length < 2) {
      const s = w.store.meta.sites.slice().sort((a, b) => Math.hypot(a.x - t.pos[0], a.z - t.pos[2]) - Math.hypot(b.x - t.pos[0], b.z - t.pos[2]))[0]!, a = Math.atan2(t.pos[2] - s.z, t.pos[0] - s.x) + (hash(t.id, day) % 100) / 100 - 0.5; for (let d = s.radius * 1.6; d > 10; d -= 1) { const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = w.terrain.height(x, z); if (y > 0.15) { t.pos = [x, y + 0.2, z]; w.physics.sync(t.id, false); w.touchThing(t); break; } }
    }
    for (let i = 0; i < 4 && w.store.thin(w.now - 8 * DAY); i++);
    // What nobody ate or cleared away rots into the ground.
    for (const t of [...w.store.t.thing.values()]) if (!t.gone && !t.held && t.model === 'food' && t.spoilT && w.now - t.spoilT > 5 * DAY) w.destroy(t, 'rotted away');
    for (const t of [...w.store.t.thing.values()]) if (t.gone && !t.text && !t.device && w.now - (t.madeT ?? 0) > 3 * DAY) w.store.drop('thing', t.id);
  }
  /** During sleep a crowded memory settles into fewer lines. */
  private condense(p: Person): void {
    const { w } = this, m = w.store.meta, all = w.store.recall.get(p.id) ?? [], old = settles(w, all);
    if (old.length < 70 || this.condensing.has(p.id)) return; const c = this.thinking && this.minds.provider.status().roles ? (!this.spent() && this.shutWall <= Date.now() && this.thinking.plain({}) ? this.thinking.least() : undefined) : undefined, profile = this.thinking && this.minds.provider.status().roles ? c && this.minds.ready(c.profile).ok ? c.profile : undefined : this.profileFor(p, true), local = profile?.route === 'local'; if (!profile || this.condensing.size > (local ? 1 : 3)) return;
    const id = newId('cd'), batch = old.slice(0, 160); this.condensing.add(p.id); m.usage.decisions++; if (!local) { m.runUsage.decisions++; if (!this.thinking) this.recent.push(Date.now()); } const booked = c && this.thinking?.book(c.cost, c.kind);
    w.store.db.prepare("INSERT INTO decision(id, person, t, wall, outcome, tokens_in, tokens_out, v) VALUES(?, ?, ?, ?, 'sent', 0, 0, ?)").run(id, p.id, w.now, Date.now(), JSON.stringify({ condense: true, cloud: !local }));
    const own = this.inTheirs(p), me = identity(w, p), memories = batch.map((x) => ({ ...x, when: ago(w.now - x.t) }));
    void this.minds.condense({ id, person: p.id, profile, ...own, identity: me, memories, ...(own.tongue === 'ru' && !local ? { shown: shownNight(w, p, me, memories) } : {}), keep: Math.max(14, Math.ceil(batch.length / 6)), timeoutMs: 120_000 }, AbortSignal.timeout(125_000)).catch(() => undefined).then((r) => {
      this.condensing.delete(p.id); if (booked && r?.outcome === 'completed' && this.thinking) m.runUsage.decisions += this.thinking.settle(booked, c!.kind, undefined, r.usage); this.account(id, r ?? { outcome: 'failed' }, { condense: true, cloud: !local, ...(booked ? { cost: booked.cost } : {}) }, local); if (r?.outcome !== 'completed' || !p.alive) return;
      const used = new Set(r.summaries.flatMap((s) => s.from)); for (const s of r.summaries) w.store.put('memory', { id: newId('mm'), person: p.id, when: '', t: batch.find((x) => x.id === s.from.at(-1))?.t ?? w.now, text: s.text, kind: 'summary', certainty: s.certainty, ...inherit(w, batch.filter((x) => s.from.includes(x.id)), s.cues, s.salience) } satisfies Memory);
      for (const x of batch) if (used.has(x.id)) w.store.drop('memory', x.id); else passedOver(w, x);
    });
  }
}
void arrive; void wake;
