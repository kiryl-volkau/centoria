// One socket per open window. The Keeper sees the record, a visitor gets only what their body could perceive.
import type { WebSocket } from 'ws';
import { z } from 'zod';
import { CHUNK_SIZE, PROTOCOL, type Fault, type Id, type Vec3 } from '../shared/units.ts';
import type { Deed, VisitorSelf } from '../shared/visitor.ts';
import type { ClientMessage, EffectView, LinkView, Motion, PersonView, ServerMessage, SpeechView, VisitorUse, WeatherView } from '../shared/scene.ts';
import type { Kind, Link, Person, Thing } from './state.ts';
import type { Sim } from './sim.ts';
import type { LiveEar, LivePartner, VoiceSpec } from '../shared/mind.ts';
import { Keeper, plantView, structureView, thingView } from './keeper.ts';
import { guisedAs } from './module-view.ts';
import { closed, leaveDesk } from './verbs.ts';
import { noted, overheard, readsOld } from './oldtimes.ts';
import { deskEnglish, deskRussian } from './deskwords.ts';
import { ownTunes } from './music.ts';
import { ripen } from './russian.ts';
import { planOf } from './rooms.ts';
import type { House } from '../shared/house.ts';
import { scriptOf } from '../minds/language/natural.ts';
import { deskBy, senses, stepOf } from './visitor.ts';
import { languageOf } from './perception.ts';
import { newPerson } from './found.ts';
import { fullName } from './names.ts';
import { NAME, type Guest, type Players } from './players.ts';
import { Comings, LINGER, barred, lot, unfit } from './comings.ts';
import { Voices } from './voices.ts';
import { BODY, active, deeds, dress, end, selfOf, shownSelf, stepFrom, use as wield } from './powers.ts';
import { sensations } from './life.ts';
import { dist2, forward, yawTowards } from './util.ts';
import { BEYOND, cross, shades } from './beyond.ts';
import { beyond } from '../shared/beyond.ts';
import { godSelf, leap, reveal, standing, vanish, veil, whole, type Present } from './divine.ts';
import { isLight } from './divine-switch.ts';
import type { DoorMessage } from '../shared/players.ts';
import { yearsAt } from './peoples.ts';
import { LOOKS } from './looks-switch.ts';

const num = z.number().finite(), ref = z.string().max(60), loud = z.enum(['whisper', 'normal', 'shout']);
const Incoming = z.discriminatedUnion('type', [
  z.object({ type: z.literal('view'), ref, mode: z.enum(['keeper', 'visitor']), near: z.object({ x: num, z: num }).optional(), understand: z.boolean().optional(), take: z.boolean().optional() }), z.object({ type: z.literal('interpret'), on: z.boolean() }), z.object({ type: z.literal('focus'), x: num, z: num }),
  z.object({ type: z.literal('pace'), ref, pace: z.enum(['human', 'day', 'week', 'max']) }), z.object({ type: z.literal('pause'), ref }), z.object({ type: z.literal('resume'), ref }),
  z.object({ type: z.literal('move'), dir: z.tuple([num, num]), yaw: num, run: z.boolean(), rise: num.optional() }), z.object({ type: z.literal('say'), ref, to: z.string().max(80).optional(), text: z.string().max(600), loudness: loud }),
  z.object({ type: z.literal('use'), ref, use: z.enum(['take', 'put', 'read', 'open', 'close', 'lock', 'unlock', 'sit', 'lie', 'stand', 'give', 'eat', 'drink', 'feed', 'support', 'embrace', 'hold', 'release', 'carry', 'push', 'pull', 'use', 'write', 'ring', 'light', 'douse', 'cook', 'gather', 'harvest', 'plant', 'tend', 'fill', 'pour', 'chop', 'cut', 'dig', 'join', 'fish', 'play', 'sing', 'wave', 'watch', 'strike', 'shoot', 'guard', 'agree', 'decline']), target: z.string().max(120), on: z.string().max(120).optional(), text: z.string().max(2000).optional() }), z.object({ type: z.literal('desk'), desk: z.string().max(120).nullable() }),
  z.object({ type: z.literal('power'), ref, id: z.string().max(60), on: z.boolean().optional(), target: z.string().max(120).optional(), at: z.tuple([num, num, num]).optional(), text: z.string().max(600).optional() }),
  z.object({ type: z.literal('deed'), ref, verb: z.string().max(40), target: z.string().max(120).optional(), other: z.string().max(120).optional(), text: z.string().max(2000).optional(), manner: z.string().max(60).optional(), amount: num.optional(), minutes: num.optional(), bearing: num.optional(), label: z.string().max(1600).optional() }),
  z.object({ type: z.literal('desk_read'), ref, to: z.enum(['en', 'ru']) }), z.object({ type: z.literal('desk_input'), ref, input: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('click'), x: num, y: num, double: z.boolean().optional() }), z.object({ kind: z.literal('wheel'), x: num, y: num, by: num }), z.object({ kind: z.literal('text'), text: z.string().min(1).max(4000) }), z.object({ kind: z.literal('key'), key: z.string().min(1).max(40) }), z.object({ kind: z.literal('open'), what: z.enum(['start', 'terminal']) })]) }),
]);
const Hearing = z.discriminatedUnion('type', [z.object({ type: z.literal('start'), language: z.enum(['en', 'ru']) }), z.object({ type: z.literal('end') }), z.object({ type: z.literal('drop') })]);
/** Signs that only steer a page or turn writing round have no place in what a player says or writes. */
const clean = (s: string): string => s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => (c === '\n' || c === '\t' ? c : ''));
interface Session { ws: WebSocket; /** Which open page of the owner this is, so that a page that comes back is known again. */ pane?: string; /** The player behind it. Missing for the owner. */ guest?: Guest; mode: 'keeper' | 'visitor'; focus: [number, number]; desk: Id | null; body?: Id; known: Set<Id>; queue: ServerMessage[]; /** People who came into sight since the last message. */ came?: Set<Id>; /** How each person was last told, so that nobody is described twice in the same words. */ told?: Map<Id, { look: string; at: string }>; /** What waits until a slow line is free again. */ owed?: { ids: Map<Id, Kind>; motions: Map<Id, Motion>; moved: Set<Id> }; /** They are in the land of the dead, or look into it. */ there?: boolean; lines: { text: string; until: number }[]; understand: boolean; /** The visitor's words are put into the other language for those who need it. */ interpret: boolean }
const linkView = ({ id, kind, a, b, pa, pb, strain }: Link): LinkView => ({ id, kind, a, b, pa, pb, strain });
const NEAR = 130;
/** How often the owner's page is asked whether it is still there, in milliseconds. */
const BEAT = 20_000;
/** The way of somebody who carries, as the one in their arms goes it. */
const borne = (id: Id, m: Motion): Motion => ({ actor: id, anim: 'carry', points: m.points.map((x) => ({ ...x, pos: [x.pos[0], x.pos[1] + 0.1, x.pos[2]] as Vec3 })) });

/** Bytes on their way to a page above which old places wait. Words never do. */
const SLOW = 48_000;
const short = (v: number): number => Math.round(v * 1000) / 1000;
const trim = (m: Motion): Motion => ({ ...m, points: m.points.map((p) => ({ t: Math.round(p.t), pos: p.pos.map(short) as Vec3, yaw: short(p.yaw) })) });
/** Whoever is steered by hand goes in many short pieces. Those between two messages are one way, and none of it is left out. */
const joined = (had: Motion | undefined, m: Motion): Motion => {
  const end = had?.points.at(-1), from = m.points[0]; if (!had || !end || !from || had.moves || m.moves || end.t > from.t + 1 || from.t - end.t > 300 || (m.points.length === 1 ? Math.hypot(end.pos[0] - from.pos[0], end.pos[2] - from.pos[2]) > 0.05 : had.anim !== m.anim)) return m;
  return { ...had, points: [...had.points, ...(m.points.length > 1 ? m.points.slice(1) : m.points)].slice(-40) };
};

/** One sentence of the visitor on its way or just said. wall stays 0 until it has been heard. */
interface Utterance { by: Id; text: string; loudness: string; ref: string; wall: number; more: [Session, string][] }
export class Stream {
  private sim: Sim; private keeper: Keeper; private all = new Set<Session>(); private motions = new Map<Id, Motion>(); private speech: (SpeechView & { hearers: Id[] })[] = []; private effects: EffectView[] = []; private chunks = new Set<string>(); private seq = 0; private slow = 0; private frames = new Map<Id, ServerMessage>();
  constructor(sim: Sim, keeper: Keeper) {
    this.sim = sim; this.keeper = keeper; const { w } = sim;
    w.onMotion = (piece) => { const m = sim.walks.has(piece.actor) ? joined(this.motions.get(piece.actor), trim(piece)) : piece; this.motions.set(m.actor, m); const p = w.person(m.actor), q = w.person(p?.grip?.target); if (q?.carriedBy === m.actor) this.motions.set(q.id, borne(q.id, m)); };
    w.onSpeech = (s) => { this.speech.push(s); if (s.to && [...this.all].some((x) => !x.guest && x.body === s.to)) { this.lately.set(s.id, Date.now()); if (this.lately.size > 60) this.lately.delete(this.lately.keys().next().value!); } };
    w.onEffect = (e) => { if (e.id === 'terrain') { const at = (e as { pos: Vec3 }).pos; for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) this.chunks.add(`${Math.floor((at[0] + a) / CHUNK_SIZE)},${Math.floor((at[2] + b) / CHUNK_SIZE)}`); } else this.effects.push(e); };
    sim.onClock = () => { const clock = sim.clock(); for (const s of this.all) this.send(s, { type: 'clock', clock: this.clockFor(s, clock) }); };
    sim.devices.onImage((i) => { const l = w.store.t.lease.get(i.lease), m: ServerMessage = { type: 'desk', frame: { desk: i.desk, occupant: l && !l.endedT ? l.person : null, ...(l && !l.endedT ? { occupantName: w.person(l.person) ? fullName(w.person(l.person)!) : '' } : {}), image: i.image, foreground: i.foreground, ...(i.title ? { title: i.title } : {}), ...(i.terminal ? { terminal: i.terminal } : {}), atWall: i.atWall } }; this.frames.set(i.desk, m); for (const s of this.all) if (s.desk === i.desk) this.frame(s, m); });
    setInterval(() => { try { this.flush(); } catch (e) { console.error('stream', e); } }, 100).unref();
  }
  private send(s: Session, m: ServerMessage): void { if (s.ws.readyState === 1 && (s.ws.bufferedAmount < 8e6 || m.type === 'scene' || m.type === 'hello')) s.ws.send(JSON.stringify(m)); }

  /** How many live here, and what holds time up, is for whoever sees the record. */
  private clockFor(s: Session, c: ReturnType<Sim['clock']>): ReturnType<Sim['clock']> { return s.guest && s.mode !== 'keeper' ? { ...c, living: 0, decisionsWaiting: 0, limiter: 'none', detail: '' } : c; }
  /** Other people in person. Missing unless the owner switched players on. */
  comings?: Comings; voices?: Voices;
  open(players: Players): void {
    this.comings = new Comings(this.sim, players, (g, m) => { for (const s of this.of(g)) this.door(s, m); }, (g) => { for (const s of this.of(g)) if (s.mode === 'visitor') { this.unturn(s); delete s.body; this.door(s, { type: 'door', state: 'shut' }); s.ws.close(4003, 'the door is shut'); } this.voices?.close(g.account.id); });
    this.voices = new Voices(this.sim.w, players);
  }
  /** Called before a session lets go of its body. A player walks away as themselves, the light of the owner goes out where it stands. */
  private unturn(s: Session): void { const { w } = this.sim, l = w.person(s.body); if (!l?.alive || !isLight(l.id)) return; if (s.guest) { const p = veil(w, l); if (p) s.body = p.id; } else vanish(w, l); }
  /** What whoever is God here can only do in person. */
  present(g?: Guest): Present {
    const { sim } = this, { w } = sim, s = [...this.all].find((x) => x.body && (g ? x.guest === g : !x.guest)), body = (): Person | undefined => { const p = w.person(s?.body); return p?.alive ? p : undefined; }, away = 'You are not in the world.';
    return { body,
      turn: (on) => { const p = body(); if (!s || !p) return away; if (on === isLight(p.id)) return undefined; const q = on ? reveal(w, p) : veil(w, p); if (!q) return away; sim.walks.delete(p.id); if (s.desk) { s.desk = null; this.watch(); } s.body = q.id; this.scene(s); return undefined; },
      go: (at) => { const p = body(); if (!p) return away; sim.walks.delete(p.id); leaveDesk(w, p); return leap(w, p, at); } };
  }
  god(g?: Guest): Pick<VisitorSelf, 'god'> { const id = g ? g.account.person : BODY, god = id ? godSelf(this.sim.w, id, this.inside(g)) : undefined; return god ? { god } : {}; }
  /** The sense of words that go to people of both tongues, wherever they are. */
  async sense(said: string): Promise<string | undefined> { const text = said.trim(); let m = this.meant.get(text); if (!m) { m = this.sim.minds.translate({ text, to: /[а-яё]/i.test(text) ? 'en' : 'ru' }, AbortSignal.timeout(20_000)).catch(() => null); this.meant.set(text, m); void m.then((x) => { if (x === null) this.meant.delete(text); }); } return await m ?? undefined; }
  private of(g: Guest): Session[] { return [...this.all].filter((s) => s.guest === g); }
  private door(s: Session, m: DoorMessage): void { if (s.ws.readyState === 1) s.ws.send(JSON.stringify(m)); }
  /** A player's window. They stand in the world from the first moment, or look at it from above if they may and want to. */
  welcome(ws: WebSocket, guest: Guest, above: boolean): void {
    for (const o of this.of(guest)) { this.all.delete(o); o.ws.close(4001, 'taken over'); }
    const s: Session = { ws, guest, mode: 'visitor', focus: [0, 0], desk: null, known: new Set(), queue: [], lines: [], understand: true, interpret: true };
    let keeper = above && guest.may('see'); if (!keeper) { const e = this.comings!.come(guest); if (typeof e === 'string') s.body = e; else if (guest.may('see')) keeper = true; else { this.door(s, { type: 'door', state: 'shut' }); ws.close(4003, 'the door is shut'); return; } }
    if (keeper) { s.mode = 'keeper'; const o = this.sim.w.store.meta.opening; if (o) s.focus = [o.target[0], o.target[2]]; guest.used('see', 'saw the world as Keeper'); }
    this.listen(s);
  }
  /** Out at once, from wherever they look. */
  expel(guest: Guest): void { this.comings?.go(guest, true); this.voices?.close(guest.account.id); for (const s of this.of(guest)) s.ws.close(4003, 'the door is shut'); }
  /** Rights were given or taken. What rested on one that is gone ends at once. */
  changed(guest: Guest): void {
    if (!guest.may('all')) for (const s of this.of(guest)) { const was = s.body; this.unturn(s); if (s.body !== was) { s.desk = null; this.scene(s); } }
    const { w } = this.sim, p = this.comings?.person(guest); if (p && selfOf(w, p.id).powers.some((x) => unfit(guest, x.does, !!x.program))) end(w, p); if (p && !guest.may('computers')) leaveDesk(w, p);
    for (const s of this.of(guest)) if (s.mode === 'keeper' && !guest.may('see')) s.ws.close(4003, 'no longer allowed'); else if (s.mode === 'visitor' && !guest.may('computers')) s.desk = null; for (const s of this.of(guest)) this.door(s, { type: 'door', state: 'rights', rights: guest.account.rights }); this.watch();
  }
  attach(ws: WebSocket, pane?: string): void {
    const o = this.sim.w.store.meta.opening, s: Session = { ws, ...(pane ? { pane } : {}), mode: 'keeper', focus: o ? [o.target[0], o.target[2]] : [0, 0], desk: null, known: new Set(), queue: [], lines: [], understand: true, interpret: true };
    const k = this.kept; if (k && this.sim.w.person(k.s.body)?.alive) { clearTimeout(k.timer); delete this.kept; s.body = k.s.body; s.mode = 'visitor'; }
    // The same page again: its earlier connection fell silent, whatever it still looks like from here.
    const before = pane ? this.elsewhere(s, pane) : undefined; if (before) this.hand(before, s);
    this.listen(s); let missed = 0; const beat = setInterval(() => { if (missed > 1) ws.terminate(); else { missed++; ws.ping(); } }, BEAT); beat.unref(); ws.on('pong', () => { missed = 0; }); ws.on('close', () => clearInterval(beat));
  }
  /** Another window in which the owner stands in the world. */
  private elsewhere(s: Session, pane?: string): Session | undefined { return [...this.all].find((x) => x !== s && x.body && !x.guest && (!pane || x.pane === pane)); }
  /** The owner goes on from another window where they stood, with what they hold. The one they left hears of it if anybody is still there. */
  private hand(from: Session, to: Session, there = false): void {
    to.body = from.body!; to.mode = 'visitor'; delete from.body; from.mode = 'keeper'; this.sim.walks.delete(to.body); this.all.delete(from); if (from.desk) { from.desk = null; this.watch(); } if (there) from.ws.close(4001, 'taken over'); else from.ws.terminate();
  }
  /** Whether somebody still answers at the other end. A page answers by itself, also behind other windows. */
  private answers(ws: WebSocket): Promise<boolean> {
    if (ws.readyState !== 1) return Promise.resolve(false);
    // After a long step of the world the answer may lie unread, so what has come in is read once more before it counts as silence.
    return new Promise((done) => { const end = (v: boolean): void => { clearTimeout(late); ws.off('pong', yes); done(v); }, yes = (): void => end(true), late = setTimeout(() => setImmediate(() => end(false)), 3000); ws.on('pong', yes); ws.ping(); });
  }
  /** The owner wants in while another window of theirs is inside. A dead one gives way at once, a living one only when they say so. */
  private async takeOver(s: Session, other: Session, m: Extract<ClientMessage, { type: 'view' }>): Promise<void> {
    const there = await this.answers(other.ws); if (s.ws.readyState !== 1 || s.body) return; if (!other.body) return this.receive(s, m);
    if (there && !m.take) return this.reply(s, m.ref, { code: 'conflict', message: 'Somebody is already visiting from another window.' }, { elsewhere: true });
    this.hand(other, s, there); if (!this.sim.running) this.sim.resume(); this.reply(s, m.ref); this.scene(s);
  }
  /** The body of an owner whose connection broke. It stands where it was until they are back or a while has passed. */
  private kept?: { s: Session; timer: NodeJS.Timeout };
  private keep(s: Session): void { const { sim } = this; sim.walks.delete(s.body!); sim.minds.speech.live.hangUp(); if (s.desk) { s.desk = null; this.watch(); } this.kept = { s, timer: setTimeout(() => this.release(), LINGER) }; }
  private release(): void { const k = this.kept; if (!k) return; clearTimeout(k.timer); delete this.kept; this.leave(k.s); }
  private listen(s: Session): void {
    const { ws, guest } = s; this.all.add(s); this.sim.viewers = this.all.size; this.scene(s);
    ws.on('message', (raw, binary) => { if (guest && (binary || !guest.messages.take())) { ws.close(1008, 'too much'); return; } let m; try { m = Incoming.safeParse(JSON.parse(String(raw))); } catch { return; } if (m.success) try { this.receive(s, m.data as ClientMessage); } catch (e) { console.error('socket', e); } });
    ws.on('close', (code) => { if (!guest) { if (s.body && this.sim.running && code !== 1000 && code !== 1001) this.keep(s); else this.leave(s); } else if (this.all.has(s) && s.body) { this.unturn(s); this.comings!.lost(guest); } this.all.delete(s); this.sim.viewers = this.all.size; this.sim.lastViewerWall = Date.now(); this.watch(); });
    ws.on('error', () => ws.close());
  }
  private reply(s: Session, r: string, fault?: Fault, data?: unknown): void { this.send(s, { type: 'reply', ref: r, ok: !fault, ...(fault ? { fault } : {}), ...(data !== undefined ? { data } : {}) }); }
  private watch(): void { this.sim.devices.watch(([...this.all].find((x) => x.desk && x.body && !x.guest) ?? [...this.all].find((x) => x.desk && x.body) ?? [...this.all].find((x) => x.desk))?.desk ?? null); }
  private frame(s: Session, m: ServerMessage): void { if (m.type !== 'desk') return; if (s.mode === 'keeper') return this.send(s, m); const p = this.sim.w.person(s.body), d = p && deskBy(this.sim.w, p); if (d?.id !== m.frame.desk || s.guest && !s.guest.may('computers')) return; const { occupantName: _n, terminal: _t, ...f } = m.frame; this.send(s, { type: 'desk', frame: { ...f, ...(d.mine ? { mine: true } : {}), ...(d.by ? { occupantName: d.by } : {}) } }); }
  /** The words on a screen for somebody who does not read the island's tongue. */
  private readonly glossed = new Map<string, string>(); private glossWant: string[] = []; private glossing = false;
  private async words(p: Person, desk: Id, to: 'en' | 'ru'): Promise<{ lines: string[]; more?: boolean }> {
    const { w, computers, minds } = this.sim, d = deskBy(w, p); if (d?.id !== desk) return { lines: [] }; const q = d.mine ? p : [...w.living()].find((x) => x.seat === desk.replace(/\.desk$/, '.seat')); if (!q) return { lines: [] };
    const lang = languageOf(w, desk.replace(/\.desk$/, '')), lines = [...new Set((await computers.words(q)).map((l) => l.trim()).filter((l) => /\p{L}{2}/u.test(l)))].filter((l, i, all) => l.length > 24 || !all.some((o, k) => k !== i && o.length > l.length && o.startsWith(l))).slice(0, 60).map((l) => w.language.read(lang, l.slice(0, 400)) ?? l); if (to === 'en' && !lines.some((l) => /[а-яё]/i.test(l))) return { lines };
    const ru = (l: string): string | undefined => (to === 'en' ? deskEnglish(l) : deskRussian(l)) ?? this.glossed.get(l), todo = lines.filter((l) => !ru(l) && /[а-яё]/i.test(l) === (to === 'en') && !/[{}<>;=$]|\/\w/.test(l)).slice(0, 30);
    // What is known goes out at once. The rest follows as the model gets to it, and only for the page that is open now.
    this.glossWant = todo; if (todo.length && !this.glossing) { this.glossing = true; void (async () => { const tried = new Set<string>(); for (let l: string | undefined; (l = this.glossWant.find((x) => !this.glossed.has(x) && !tried.has(x))) && [...this.all].some((s) => s.body && s.desk);) { tried.add(l); const r = await minds.translate({ text: l, to: /[а-яё]/i.test(l) ? 'en' : 'ru' }, AbortSignal.timeout(20_000)).catch(() => null); if (r) this.glossed.set(l, r); } })().finally(() => { this.glossing = false; }); }
    while (this.glossed.size > 3000) this.glossed.delete(this.glossed.keys().next().value!); return { lines: lines.map((l) => ru(l) ?? l), ...(todo.length ? { more: true } : {}) };
  }

  private receive(s: Session, m: ClientMessage): void {
    const { sim } = this, { w } = sim, g = s.guest;
    if (g) { const no = this.refused(s, g, m); if (no) { if ('ref' in m) this.reply(s, m.ref, no); return; } }
    switch (m.type) {
      case 'view': if (g) return this.turnTo(s, g, m); s.understand = m.understand !== false; if (m.mode === 'visitor') { const o = s.body ? undefined : this.elsewhere(s); if (o) { void this.takeOver(s, o, m); return; } const e = this.enter(s, m.near ?? { x: s.focus[0], z: s.focus[1] }); if (e) return this.reply(s, m.ref, e); } else this.leave(s); s.mode = m.mode; this.reply(s, m.ref); this.scene(s); return;
      case 'interpret': s.interpret = m.on; return;
      case 'focus': s.focus = [m.x, m.z]; return;
      case 'pace': if (m.pace !== 'human' && this.occupied(s, m.ref)) return; if ([...this.all].some((x) => x.mode === 'visitor' && !x.guest) && m.pace !== 'human') return this.reply(s, m.ref, { code: 'conflict', message: 'Time runs at human pace while somebody is visiting.' }); sim.pace = m.pace; g?.used('pace', m.pace); this.comings?.reopen(); this.reply(s, m.ref); sim.onClock(); return;
      case 'pause': if (this.occupied(s, m.ref)) return; g?.used('pace', 'pause'); sim.pause(); this.reply(s, m.ref); return;
      case 'resume': g?.used('pace', 'resume'); this.comings?.reopen(); sim.resume(); this.reply(s, m.ref); sim.onClock(); return;
      case 'move': if (s.body) sim.walks.set(s.body, { dir: [Math.max(-1, Math.min(1, m.dir[0])), Math.max(-1, Math.min(1, m.dir[1]))], yaw: m.yaw, run: m.run, ...(m.rise ? { rise: Math.max(-1, Math.min(1, m.rise)) } : {}) }); return;
      case 'desk_input': { const p = w.person(s.body), d = p && deskBy(w, p); if (!p || !d?.mine) return this.reply(s, m.ref, { code: 'forbidden', message: 'You are not sitting at the computer.' }); void sim.computers.hand(p, m.input).then((f) => this.reply(s, m.ref, f ?? undefined)); return; }
      case 'desk_read': { const p = w.person(s.body); if (!p || !s.desk) return this.reply(s, m.ref, { code: 'forbidden', message: 'You cannot see the screen from here.' }); void this.words(p, s.desk, m.to).then((r) => this.reply(s, m.ref, undefined, r), () => this.reply(s, m.ref, { code: 'unavailable', message: 'The page could not be read.' })); return; }
      case 'desk': { const p = w.person(s.body), d = p && deskBy(w, p); s.desk = s.mode === 'keeper' || m.desk && d?.id === m.desk ? m.desk : null; this.watch(); if (p && s.desk && d?.mine) void sim.computers.attend(p).then((why) => { if (why) s.lines.push({ text: why, until: Date.now() + 7000 }); else this.watch(); }); if (s.desk) this.frame(s, this.frames.get(s.desk) ?? { type: 'desk', frame: { desk: s.desk, occupant: null, foreground: 'none', atWall: Date.now() } }); return; }
      case 'say': return this.say(s, m.ref, m.text, m.loudness, m.to);
      case 'power': {
        const p = w.person(s.body), no = this.idle(p); if (!p || no) return this.reply(s, m.ref, no); if (m.target?.startsWith('sh_')) return this.reply(s, m.ref, { code: 'invalid', message: 'It has no hold on the dead.' }); const own = g && selfOf(w, p.id).powers.find((x) => x.id === m.id), bar = own && unfit(g, own.does, !!own.program); if (bar) return this.reply(s, m.ref, { code: 'forbidden', message: bar }); if (own) g.used('powers', own.name); const act = (meant?: string): void => { if (!p.alive || s.body !== p.id) return this.reply(s, m.ref, { code: 'conflict', message: 'You are no longer there.' }); const why = wield(w, p, m, meant); this.reply(s, m.ref, why ? { code: 'invalid', message: why } : undefined); };
        if (m.text && selfOf(w, p.id).powers.some((x) => x.id === m.id && x.does.some((e) => e.kind === 'voice'))) this.meaning(m.text, p, act); else act(); return;
      }
      case 'deed': {
        const p = w.person(s.body), no = this.idle(p); if (!p || no) return this.reply(s, m.ref, no); if (m.verb === 'guess_word') { const why = noted(w, p, m.label ?? '', m.text ?? ''); return this.reply(s, m.ref, why ? { code: 'invalid', message: why } : undefined); } if ((m.target?.startsWith('sh_') || m.other?.startsWith('sh_')) && !['say', 'gesture', 'embrace', 'go', 'follow', 'look', 'turn', 'sing'].includes(m.verb)) return this.reply(s, m.ref, { code: 'invalid', message: 'Your hand passes through.' }); const step = stepFrom(w, p, m); if (step === '') return this.reply(s, m.ref); if (typeof step === 'string') return this.reply(s, m.ref, { code: 'invalid', message: step }); const bar = g && barred(w, g, p, step, m.target); if (bar) return this.reply(s, m.ref, { code: 'forbidden', message: bar });
        if (step.verb === 'say') return this.say(s, m.ref, step.text ?? '', step.manner === 'whisper' || step.manner === 'shout' ? step.manner : 'normal', m.target); if (step.verb === 'read' && m.target) return this.use(s, m.ref, 'read', m.target);
        const why = sim.command(p, step); this.reply(s, m.ref, why ? { code: 'invalid', message: why } : undefined); return;
      }
      case 'use': return this.use(s, m.ref, m.use, m.target, m.on, m.text);
    }
  }
  /** The first look at whatever a player sends. How far they may go with it is asked again where it is done. */
  private refused(s: Session, g: Guest, m: ClientMessage): Fault | undefined {
    const no: Fault = { code: 'forbidden', message: 'The owner of this world has not given you that right.' }; if ('text' in m && typeof m.text === 'string') m.text = clean(m.text); if ('label' in m && typeof m.label === 'string') m.label = clean(m.label);
    if ((m.type === 'say' || 'text' in m && m.text) && !g.words.take()) return { code: 'exhausted', message: 'That was a lot at once. Take a breath.' };
    if (s.mode === 'visitor' && this.comings!.here.get(g.account.id)?.way) return { code: 'conflict', message: 'You are on your way out.' };
    switch (m.type) {
      case 'pace': case 'pause': case 'resume': return g.may('pace') ? undefined : no; case 'focus': return s.mode === 'keeper' ? undefined : no;
      case 'desk': case 'desk_input': case 'desk_read': if (m.type === 'desk' && (!m.desk || s.mode === 'keeper')) return undefined; if (!g.may('computers')) return no; g.used('computers', m.type === 'desk_input' ? 'worked at a computer' : 'looked at a computer'); return undefined;
      default: return undefined;
    }
  }
  /** Up to the view of the Keeper, or down into a body. */
  private turnTo(s: Session, g: Guest, m: Extract<ClientMessage, { type: 'view' }>): void {
    s.understand = m.understand !== false;
    if (m.mode === 'keeper' && s.mode !== 'keeper') { if (!g.may('see')) return this.reply(s, m.ref, { code: 'forbidden', message: 'The owner of this world has not given you that right.' }); const p = this.sim.w.person(s.body); if (p) s.focus = [p.pos[0], p.pos[2]]; this.unturn(s); s.mode = 'keeper'; delete s.body; s.desk = null; this.comings!.go(g); g.used('see', 'saw the world as Keeper'); }
    else if (m.mode === 'visitor' && s.mode !== 'visitor') { const e = this.comings!.come(g); if (typeof e !== 'string') return this.reply(s, m.ref, e); s.body = e; s.mode = 'visitor'; s.desk = null; }
    this.reply(s, m.ref); this.scene(s);
  }
  /** Nobody takes time away from under the feet of players. Whoever wants another pace is asked to have them led out first. */
  private occupied(s: Session, ref: string): boolean { const n = this.comings?.here.size ?? 0; if (n) this.reply(s, ref, { code: 'conflict', message: 'Players are in the world.' }, { players: n }); return n > 0; }
  private idle(p: Person | undefined): Fault | undefined { return !p ? { code: 'forbidden', message: 'Only somebody who is there can do that.' } : !this.sim.running ? { code: 'conflict', message: 'Time is standing still.' } : undefined; }
  /** What the visitor says is in the language its words are in. Somebody in reach who does not know that one gets it in the other, unless the visitor would rather be a stranger. */
  private foreign(text: string, p: Person | undefined): boolean {
    const { w } = this.sim, l = this.tongue(text); if (l === 'visitor') return /[а-яё]/i.test(text); if (!p || [...this.all].some((s) => s.body === p.id && !s.interpret)) return false;
    return [...w.humans(), ...w.stirring].some((q) => q.id !== p.id && !q.visitor && (q.fluency[l] ?? 0) < 0.7 && dist2(w.at(q), p.pos) < 80);
  }
  private tongue(text: string): string { const n = scriptOf(text); return n && this.sim.w.language.tongueOf(n) || 'visitor'; }
  private meaning(text: string, by: Person, then: (meant?: string) => void): void { const m = this.ahead(text, by); if (m) void m.then((x) => then(x ?? undefined)); else then(); }
  private meant = new Map<string, Promise<string | null>>();
  /** The sense of what the visitor said, begun as soon as the words are known. */
  ahead(said: string, by: Person | undefined = this.inside()): Promise<string | null> | undefined {
    const text = said.trim().slice(0, 600); if (!text || !this.foreign(text, by)) return undefined; let m = this.meant.get(text);
    if (!m) { m = this.sim.minds.translate({ text, to: /[а-яё]/i.test(text) ? 'en' : 'ru' }, AbortSignal.timeout(6000)).catch(() => null); this.meant.set(text, m); if (this.meant.size > 60) this.meant.delete(this.meant.keys().next().value!); void m.then((x) => { if (x === null) this.meant.delete(text); }); } return m;
  }
  private say(s: Session, r: string, said: string, loudness: 'whisper' | 'normal' | 'shout', to?: Id): void {
    const { w } = this.sim, p = w.person(s.body); if (!p) return this.reply(s, r, { code: 'forbidden', message: 'Only somebody who is there can speak.' }); const no = this.idle(p); if (no) return this.reply(s, r, no); const text = said.trim().slice(0, 600); if (!text) return this.reply(s, r, { code: 'invalid', message: 'There is nothing to say.' });
    // One sentence is said once: a second press while the first is on its way, or the same message sent again because its answer got lost, is still that sentence.
    const old = this.uttered.find((x) => x.by === p.id && x.text === text && (x.ref === r || x.loudness === loudness && (!x.wall || Date.now() - x.wall < 2500))); if (old) { if (old.wall) this.reply(s, r); else old.more.push([s, r]); return; }
    const u: Utterance = { by: p.id, text, loudness, ref: r, wall: 0, more: [] }; this.uttered = [...this.uttered.filter((x) => !x.wall || Date.now() - x.wall < 120_000), u].slice(-60);
    // Nobody waits for a translation but those who need it.
    w.speak(p, text, this.tongue(text), loudness, this.facing(p, loudness, to)?.id, w.language.duration(text), undefined, undefined, this.ahead(text, p)?.then((x) => x ?? undefined)); overheard(w, p, text); u.wall = Date.now(); this.reply(s, r);
  }
  private uttered: Utterance[] = [];
  /** The visitor's body while somebody is in it. */
  inside(g?: Guest): Person | undefined { if (g) return this.comings?.person(g); const s = [...this.all].find((x) => x.body && !x.guest), p = this.sim.w.person(s?.body); return p?.alive ? p : undefined; }
  self(g?: Guest): VisitorSelf { if (!g) return shownSelf(this.sim.w); const a = g.account; return a.person ? shownSelf(this.sim.w, a.person) : { ...(a.self ?? lot(this.sim.w, a)), powers: [] }; }
  /** Before their first visit players choose who they will be. After that they are somebody, and only abilities change, or looks for whoever may do everything. Returns why not. */
  dress(self: VisitorSelf, g?: Guest): VisitorSelf | string {
    if (!g) return dress(this.sim.w, self, this.inside()); const a = g.account, { w } = this.sim, old = a.person ? selfOf(w, a.person) : undefined; if (!NAME.test(self.name)) return 'A name has letters, spaces, hyphens and apostrophes.'; if (!old) { a.self = { ...self, powers: [] }; g.players.save(); return a.self; }
    if (!g.may('all')) self = { ...old, powers: self.powers }; if (self.powers.length && !g.may('powers')) return 'The owner of this world has not given you that right.';
    for (const x of self.powers) { const no = unfit(g, x.does, !!x.program); if (no && JSON.stringify(old.powers.find((y) => y.id === x.id)?.does) !== JSON.stringify(x.does)) return no; } g.used('powers', 'changed their abilities'); return dress(w, self, this.comings!.person(g), a.person);
  }
  tunes(g?: Guest): ReturnType<typeof ownTunes> | undefined { const p = this.inside(g); return p && ownTunes(this.sim.w, p); }
  plan(id: Id, g?: Guest): House | undefined { const p = this.inside(g); return p && planOf(this.sim.w, p, id); }
  deeds(g?: Guest): Deed[] | undefined { const p = this.inside(g); return p && deeds(this.sim.w, p); }
  /** Whom the visitor speaks to: the one meant while they are still near, otherwise somebody close or in front. Else it is said to nobody in particular. */
  private facing(p: Person, loudness: 'whisper' | 'normal' | 'shout', to?: Id): Person | undefined {
    if (loudness === 'shout') return undefined; const { w } = this.sim, at = w.at(p), f = forward(p.yaw), ahead = (q: Person): number => { const b = w.at(q), d = dist2(b, at) || 1; return ((b[0] - at[0]) * f[0] + (b[2] - at[2]) * f[1]) / d; }, side = (q: Person): number => dist2(w.at(q), at) - 3 * ahead(q);
    const able = [...w.humans(), ...w.stirring, ...w.guests()].filter((q) => q.id !== p.id && w.age(q) >= 3 && !q.asleep && w.canSee(p, w.at(q), loudness === 'whisper' ? 3 : 9)); return able.find((q) => q.id === to) ?? able.filter((q) => { const d = dist2(w.at(q), at); return d < 2 || d < 6 && ahead(q) > 0.4; }).sort((a, b) => side(a) - side(b))[0];
  }
  /** Sentences said to the visitor within the last minute. Each may be spoken aloud once by the paid voice. */
  private lately = new Map<Id, number>();
  fresh(id: Id): boolean { const at = this.lately.get(id); this.lately.delete(id); return at !== undefined && Date.now() - at < 60_000; }
  partner(q: Person): LivePartner { const g = this.sim.w.stage(q); return { id: q.id, voice: { ...q.voice, stage: (g === 'infant' ? 'child' : g) as VoiceSpec['stage'] } }; }
  /** The visitor's microphone while they hold to talk. It only becomes words. What is said with them is still the page's message. */
  hear(ws: WebSocket): void {
    const { speech } = this.sim.minds; let ear: LiveEar | null = null; const answer = (m: { type: 'heard'; text: string } | { type: 'unavailable' }): void => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, drop = (): void => { ear?.abort(); ear = null; };
    ws.on('message', (raw, binary) => {
      if (binary) { ear?.push(raw as Buffer); return; }
      let m; try { m = Hearing.safeParse(JSON.parse(String(raw))); } catch { return; } if (!m.success) return;
      if (m.data.type === 'drop') return drop();
      if (m.data.type === 'end') { const mine = ear; ear = null; if (!mine) return answer({ type: 'unavailable' }); void mine.end().then((t) => { if (t) void this.ahead(t); answer({ type: 'heard', text: t ?? '' }); }, () => answer({ type: 'unavailable' })); return; }
      drop(); const p = this.inside(), q = p && this.facing(p, 'normal'); const ask = { language: m.data.language, ...(q ? { partner: this.partner(q) } : {}), soon: (t: string) => void this.ahead(t) }; ear = p ? speech.live.listen(ask) : null; if (!ear) answer({ type: 'unavailable' });
    });
    ws.on('close', drop); ws.on('error', () => ws.close());
  }
  private use(s: Session, r: string, use: VisitorUse, target: Id, on?: Id, text?: string): void {
    const { sim } = this, { w } = sim, p = w.person(s.body); if (!p) return this.reply(s, r, { code: 'forbidden', message: 'Only somebody who is there can do that.' });
    if (!sim.running) return this.reply(s, r, { code: 'conflict', message: 'Time is standing still.' }); const t = w.thing(target); if (target === 'border') return this.over(s, r, p);
    if (target.startsWith('sh_') && !['wave', 'embrace', 'watch'].includes(use) || on?.startsWith('sh_')) return this.reply(s, r, { code: 'invalid', message: 'Your hand passes through.' });
    if (use === 'read') { const e = t?.text ? w.store.t.edition.get(t.text.edition) : undefined; if (!t || !e || dist2(w.posOfThing(t), p.pos) > 2.6 || t.inside && closed(w.thing(t.inside)!)) return this.reply(s, r, { code: 'not_found', message: 'There is nothing to read within reach.' }); ripen(w, e); w.store.emit({ kind: 'text.read', filter: 'knowledge', text: `A visitor looked at ${t.name}`, people: [p.id], things: [t.id], work: e.work, pos: p.pos }); const older = readsOld(w, p, t, e, !!s.understand), reading = older !== undefined ? older || undefined : s.understand ? w.language.read(e.lang, e.surface) : undefined; return this.reply(s, r, undefined, { what: t.name, surface: e.surface, ...(planOf(w, p, t.id) ? { house: planOf(w, p, t.id) } : {}), ...(reading ? { reading } : {}), ...(older !== undefined ? { old: t.id } : {}) }); }
    const step = stepOf(w, p, use, target, on, text); if (typeof step === 'string') return this.reply(s, r, { code: 'invalid', message: step }); const bar = s.guest && barred(w, s.guest, p, step, target); if (bar) return this.reply(s, r, { code: 'forbidden', message: bar }); const why = sim.command(p, step); this.reply(s, r, why ? { code: 'invalid', message: why } : undefined);
  }

  private enter(s: Session, near: { x: number; z: number }): Fault | undefined {
    const { sim } = this, { w } = sim; if (s.body) return undefined; this.release();
    if ([...this.all].some((x) => x !== s && x.body && !x.guest)) return { code: 'conflict', message: 'Somebody is already visiting from another window.' };
    const at = this.arrival(this.company(near)) ?? w.space.stand(near.x, near.z, 25); if (!at) return { code: 'invalid', message: 'There is no ground to stand on there.' };
    const id = BODY, self = selfOf(w), pos: Vec3 = [at[0], w.space.ground(...at), at[1]], old = w.person(id);
    const p: Person = old ?? newPerson(w.seed, { id, name: self.name, named: false, island: w.space.islandOf(...at) ?? '', bornT: w.now - yearsAt(self.look.blood, self.years) * w.year, bears: true, look: { ...self.look }, tongue: 'visitor', pos, calendar: w.store.meta.calendar });
    w.lasting.delete(id); Object.assign(p, { visitor: true, alive: true, name: self.name, look: { ...self.look }, pos, posture: 'stand', anim: 'idle', plan: [], outcome: [], since: [], seen: {}, bornT: w.now - yearsAt(self.look.blood, self.years) * w.year, body: { ...p.body, vitality: 100, energy: 100, warmth: 100, food: 80, water: 80, impairments: [], at: w.now } }); p.mind.need = false; const look = [...w.humans(), ...w.stirring].filter((q) => !q.visitor && !q.asleep && w.space.sees(pos, w.at(q), 24)).sort((a, b) => dist2(w.at(a), pos) - dist2(w.at(b), pos))[0], aim = look ? w.at(look) : [near.x, 0, near.z] as Vec3; if (dist2(aim, pos) > 0.5) p.yaw = yawTowards(aim[0] - pos[0], aim[2] - pos[2]); p.motion = undefined; p.act = undefined; p.riding = undefined; p.rideAt = undefined; p.seat = undefined;
    whole(w, p); w.store.put('person', p); s.body = id; sim.pace = 'human'; if (!sim.running) sim.resume(); w.store.emit({ kind: 'visitor.arrived', filter: 'operator', text: 'The visitor stepped into the world', people: [id], pos }); w.store.commit(); sim.onClock(); return undefined;
  }
  /** Nobody comes to stand on an empty green. If nobody is about there, the closest people out of doors are visited instead. */
  private company(near: { x: number; z: number }): { x: number; z: number } {
    const { w } = this.sim, out = [...w.humans(), ...w.stirring].filter((q) => !q.visitor && !q.asleep && !q.inside && w.age(q) >= 3 && !w.swimming(q)).map((q) => { const a = w.at(q); return { x: a[0], z: a[2], d: Math.hypot(a[0] - near.x, a[2] - near.z) }; }).sort((a, b) => a.d - b.d)[0];
    if (!out || out.d < 13 || out.d > 110) return near; const k = 5 / out.d; return { x: out.x + (near.x - out.x) * k, z: out.z + (near.z - out.z) * k };
  }
  /** Open ground under the sky with room to turn round, a few steps from anybody. */
  private arrival(near: { x: number; z: number }): [number, number] | undefined {
    const { w } = this.sim, people = [...w.humans(), ...w.stirring].filter((q) => !q.visitor).map((q) => w.at(q));
    for (let r = 0; r <= 24; r += 1) for (let i = 0, n = Math.max(1, Math.round(r * 4)); i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = near.x + Math.cos(a) * r, z = near.z + Math.sin(a) * r;
      if (w.space.footing(x, z) % 2 !== 1 || w.space.insideOf(x, z) || people.some((q) => Math.hypot(q[0] - x, q[2] - z) < 2.4)) continue;
      if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => w.space.footing(x + Math.cos((k * Math.PI) / 4) * 1.2, z + Math.sin((k * Math.PI) / 4) * 1.2) % 2 === 1)) return [x, z];
    }
    return undefined;
  }
  private leave(s: Session): void {
    this.unturn(s); const { sim } = this, { w } = sim, p = w.person(s.body); if (!p) return; delete s.body; sim.walks.delete(p.id); sim.minds.speech.live.hangUp(); end(w, p);
    if (p.act?.timer) w.store.cancel(p.act.timer); p.act = undefined; p.grip = undefined; p.pos = w.at(p); p.motion = undefined; leaveDesk(w, p); p.seat = undefined; if (s.desk) { s.desk = null; this.watch(); }
    for (const t of w.held(p)) w.place(t, [p.pos[0], p.pos[1] + 0.3, p.pos[2]]);
    p.alive = false; w.touch(p); w.store.emit({ kind: 'visitor.left', filter: 'operator', text: 'The visitor left', people: [p.id], pos: p.pos }); w.store.commit();
  }

  private hidden(t: Thing): boolean { const b = this.sim.w.thing(t.inside); return !!b && (closed(b) || this.hidden(b)); }
  private allowed(s: Session, kind: Kind, id: Id): boolean {
    const { w } = this.sim, me = w.person(s.body);
    if (kind === 'person') { const q = w.person(id); if (!q || (q.visitor && !q.alive) || w.buried(q) && (s.mode !== 'keeper' || q.laid!.how !== 'grave')) return false; if (s.mode === 'keeper' || q.id === s.body) return true; return !!me && (q.alive || w.now - (q.diedT ?? 0) < 6e8) && w.canSee(me, w.at(q)); }
    if (kind === 'shade') { const q = w.store.t.shade.get(id); if (!BEYOND.on || !q || q.shade!.gone !== undefined) return false; return s.mode === 'keeper' ? !!s.there || !!q.shade!.abroad : !!me && w.canSee(me, w.at(q)); }
    if (kind === 'thing') { const t = w.thing(id); if (!t) return false; if (s.mode === 'keeper') return true; return !!me && !this.hidden(t) && dist2(w.posOfThing(t), me.pos) < NEAR && (!t.held || t.held.person === me.id || (w.shows(t) && t.held.slot !== 'back' && s.known.has(t.held.person))); }
    if (kind === 'structure') { const x = w.store.t.structure.get(id); return !!x && (s.mode === 'keeper' || !!me && dist2(x.pos, me.pos) < NEAR * 2); }
    if (kind === 'plant') { const x = w.store.t.plant.get(id); return !!x && !w.store.isLent(id) && (s.mode === 'keeper' || !!me && Math.hypot(x.x - me.pos[0], x.z - me.pos[2]) < NEAR * 1.6); }
    if (kind === 'link') { const l = w.store.t.link.get(id); return !!l && (s.mode === 'keeper' || s.known.has(l.a)); }
    if (kind === 'cell') { const c = w.store.t.cell.get(id); return !!c && c.fire > 0 && (s.mode === 'keeper' || !!me && Math.hypot(c.x - me.pos[0], c.z - me.pos[2]) < NEAR * 2); }
    return false;
  }
  /** Whether a page already knows somebody just like this. A way that is told along with it says where they are. */
  private same(s: Session, v: PersonView, goes: boolean): boolean {
    const { pos, yaw, ...rest } = v, look = JSON.stringify(rest), at = pos.map(short).join() + ',' + short(yaw), had = (s.told ??= new Map()).get(v.id); if (had && had.look === look && (goes || had.at === at)) return true;
    s.told.set(v.id, { look, at }); return false;
  }
  private delta(s: Session, ids: Iterable<[Id, Kind]>, ways?: Map<Id, Motion>): Extract<ServerMessage, { type: 'delta' }> | undefined {
    const { w } = this.sim, d: Extract<ServerMessage, { type: 'delta' }> = { type: 'delta', t: w.now }, gone: Id[] = []; let some = false;
    for (const [id, kind] of ids) {
      if (!['person', 'thing', 'structure', 'plant', 'link', 'cell', 'shade'].includes(kind)) continue;
      if (!this.allowed(s, kind, id)) { s.told?.delete(id); if (s.known.delete(id)) { gone.push(id); some = true; } continue; }
      if ((kind === 'person' || kind === 'shade') && s.known.has(id)) { const v = this.keeper.person(w.person(id)!, s.mode === 'keeper', w.person(s.body), !!s.guest); if (!this.same(s, v, !!ways?.has(id) && this.sim.walks.has(id))) { (d.people ??= []).push(v); some = true; } continue; }
      if ((kind === 'person' || kind === 'shade') && !s.known.has(id)) (s.came ??= new Set()).add(id);
      s.known.add(id); some = true;
      if (kind === 'person' || kind === 'shade') (d.people ??= []).push(this.keeper.person(w.person(id)!, s.mode === 'keeper', w.person(s.body), !!s.guest)); else if (kind === 'thing') (d.things ??= []).push(guisedAs(w, thingView(w.thing(id)!))); else if (kind === 'structure') (d.structures ??= []).push(guisedAs(w, structureView(w.store.t.structure.get(id)!))); else if (kind === 'plant') (d.plants ??= []).push(guisedAs(w, plantView(w.store.t.plant.get(id)!))); else if (kind === 'link') (d.links ??= []).push(linkView(w.store.t.link.get(id)!)); else { const c = w.store.t.cell.get(id)!; (d.fires ??= []).push({ id, pos: [c.x, w.terrain.height(c.x, c.z), c.z], intensity: c.fire }); }
    }
    if (gone.length) d.gone = gone; return some ? d : undefined;
  }
  private *everything(): Generator<[Id, Kind]> { if (BEYOND.on) for (const q of shades(this.sim.w)) yield [q.id, 'shade']; for (const k of ['structure', 'person', 'thing', 'plant', 'link', 'cell'] as const) for (const id of this.sim.w.store.t[k].keys()) if (k !== 'plant' || !this.sim.w.store.isLent(id)) yield [id, k]; }
  /** What the page needs to make endless land by itself: the seed, and the squares that are no longer as the seed has them. */
  private land(): { seed: string; changed: [number, number][] } | undefined { const { terrain, store } = this.sim.w; return terrain.wide && { seed: terrain.wide.key, changed: [...new Set([...terrain.changed(), ...Object.keys(store.meta.bare ?? {})])].map((k) => k.split(',').map(Number) as [number, number]) }; }
  private weather(s: Session): WeatherView { const { w } = this.sim, me = w.person(s.body), [x, z] = me ? [me.pos[0], me.pos[2]] : s.focus, a = w.weather.at(w.now, x, z), site = w.store.meta.sites.reduce((b, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b)); return { ...a, snowDepth: site.snow, wetness: site.wetness }; }
  /** The way somebody is on right now, their own or that of whoever carries them. */
  private way(id: Id): Motion | undefined { const { w } = this.sim, p = w.person(id), by = w.person(p?.carriedBy), m = (by ?? p)?.motion; return m && (m.points.at(-1)?.t ?? 0) > w.now ? (by ? borne(id, m) : m) : undefined; }
  private scene(s: Session): void {
    const { w } = this.sim, m = w.store.meta, keeper = s.mode === 'keeper'; s.known.clear(); s.told?.clear(); delete s.owed; const d = this.delta(s, this.everything());
    this.send(s, { type: 'hello', protocol: PROTOCOL, view: s.mode, ...(s.body ? { self: s.body } : {}), calendar: m.calendar, clock: this.clockFor(s, this.sim.clock()), ...(LOOKS.on ? { looks: true as const } : {}), ...(keeper && m.opening ? { opening: m.opening } : {}) });
    this.send(s, { type: 'scene', sites: keeper ? m.sites.map(({ id, label, x, z, radius, style }) => ({ id, label, x, z, radius, style })) : [], structures: d?.structures ?? [], things: d?.things ?? [], links: d?.links ?? [], plants: d?.plants ?? [], people: d?.people ?? [], motions: [...(s.came ?? [])].flatMap((id) => this.way(id) ?? []), weather: this.weather(s), fires: d?.fires ?? [], ...(this.land() ? { land: this.land()! } : {}) }); s.came?.clear();
    for (const effect of standing(w)) this.send(s, { type: 'effect', effect });
    if (s.body) this.body(s);
  }
  private body(s: Session): void {
    const { w } = this.sim, p = w.person(s.body); if (!p) return; const at = w.at(p), now = Date.now(); void at;
    for (const o of p.outcome.splice(0)) s.lines.push({ text: o.replace(/^[a-z ]+: /, ''), until: now + 7000 }); for (const o of p.since.splice(0)) s.lines.push({ text: o, until: now + 7000 }); s.lines = s.lines.filter((l) => l.until > now).slice(-5);
    const desk = deskBy(w, p); if (s.desk && desk?.id !== s.desk) { s.desk = null; this.watch(); }
    this.send(s, { type: 'body', body: { id: p.id, sensations: [...s.lines.map((l) => l.text), ...sensations(w, p)], ...senses(w, p), ...(desk ? { desk } : {}), powers: active(w, p), canSpeak: this.sim.running && w.conscious(p) } });
  }

  /** Who looks into the land of the dead just now. Its people are sent when that begins and taken back when it ends. */
  private look(dirty: Map<Id, Kind>): void {
    const { w } = this.sim; let any = false, turned = false; for (const s of this.all) { const me = w.person(s.body), at = me ? w.at(me) : undefined, now = at ? beyond(at[0], at[2]) : beyond(...s.focus); any ||= now; if (now !== !!s.there) { s.there = now; turned = true; } }
    this.sim.gaze = any; if (turned) for (const q of shades(w)) dirty.set(q.id, 'shade');
  }
  /** Over to the other side of the border, and back. */
  private over(s: Session, r: string, p: Person): void {
    const { w } = this.sim, to = cross(w, p); if (!to) return this.reply(s, r, { code: 'invalid', message: 'There is no way over from here.' }); if (p.act?.timer) w.store.cancel(p.act.timer); p.act = undefined; p.motion = undefined; p.riding = undefined; p.rideAt = undefined; p.seat = undefined; p.inside = undefined; p.grip = undefined; this.sim.walks.delete(p.id);
    for (const t of w.held(p)) if (!t.attached) w.place(t, [p.pos[0], p.pos[1] + 0.3, p.pos[2]]); p.pos = to; p.posture = 'stand'; p.anim = 'idle'; p.island = w.space.islandOf(to[0], to[2]) ?? p.island; w.touch(p); s.lines.push({ text: beyond(to[0], to[2]) ? 'The air closes behind you. You stand on a grey shore, and it is quite still.' : 'The boat touches ground, and there is wind again.', until: Date.now() + 9000 }); this.reply(s, r);
  }
  /** Coalesced every 100 ms. Nothing here waits for a slow window. */
  private flush(): void {
    this.comings?.step(); this.voices?.step(); const { sim } = this, { w } = sim, dirty = w.store.viewDirty; w.store.viewDirty = new Map(); const moved = [...sim.moved]; sim.moved.clear();
    const ways = this.motions; this.motions = new Map(); const motions = [...ways.values()], speech = this.speech, effects = this.effects, chunks = [...this.chunks].map((c) => c.split(',').map(Number) as [number, number]); this.speech = []; this.effects = []; this.chunks.clear();
    const tick = ++this.slow, seq = w.store.meta.seq; if (BEYOND.on) this.look(dirty);
    for (const s of this.all) {
      const me = w.person(s.body), full = s.ws.bufferedAmount > SLOW, o = full ? (s.owed ??= { ids: new Map(), motions: new Map(), moved: new Set() }) : s.owed;
      // Behind a slow line old places are put together until it is free again, so that words do not wait behind them.
      if (o) { for (const [id, k] of dirty) o.ids.set(id, k); for (const m of motions) o.motions.set(m.actor, sim.walks.has(m.actor) ? joined(o.motions.get(m.actor), m) : m); for (const id of moved) o.moved.add(id); if (!full) delete s.owed; }
      const fresh = o?.ids ?? dirty, going = o?.motions ?? ways, ids = s.mode === 'visitor' && tick % 4 === 0 ? this.around(s, fresh) : fresh.entries(), d = full ? undefined : this.delta(s, ids, going);
      const extra = { ...(tick % 10 === 0 && !full ? { weather: this.weather(s) } : {}), ...(chunks.length ? { chunks } : {}) }; if (d || Object.keys(extra).length) this.send(s, { type: 'delta', t: w.now, ...d, ...extra });
      // Whoever comes into sight on their way brings it along. Else they would stand where they were first seen until they set out again.
      const mv = full ? [] : [...going.values()].filter((m) => s.known.has(m.actor)); if (!full && s.came?.size) { for (const id of s.came) { const m = s.known.has(id) && !mv.some((x) => x.actor === id) && this.way(id); if (m) mv.push(m); } s.came.clear(); } if (mv.length) this.send(s, { type: 'motion', t: w.now, motions: mv });
      const ts = full ? [] : (o ? [...o.moved] : moved).filter((id) => s.known.has(id) && w.store.t.thing.has(id)); if (ts.length) { const data: number[] = []; for (const id of ts) { const t = w.store.t.thing.get(id)!; for (const v of [...t.pos, ...t.quat]) data.push(Math.round(v * 1e4) / 1e4); } this.send(s, { type: 'transforms', t: w.now, ids: ts, data }); }
      for (const { hearers, ...x } of speech) { if (s.mode === 'visitor') { if (x.speaker !== s.body && !hearers.includes(s.body!)) continue; if (this.voices && s.body && x.speaker !== s.body) { if (this.voices.blocked(x.speaker, s.body)) continue; this.voices.met(x.speaker, s.guest); } s.guest?.catch(x.id); const { reading, ...plain } = x; this.send(s, { type: 'speech', speech: { ...plain, ...(s.understand && reading ? { reading } : {}), voice: this.voiced() && !(this.voices && w.person(x.speaker)?.visitor), ...(!s.guest && x.to === s.body && sim.minds.speech.live.status().ready ? { live: true } : {}) } }); } else { s.guest?.catch(x.id); this.send(s, { type: 'speech', speech: { ...x, voice: this.voiced() && !(this.voices && w.person(x.speaker)?.visitor) && Math.hypot(x.pos[0] - s.focus[0], x.pos[2] - s.focus[1]) < 60 && sim.pace === 'human' } }); } }
      for (const e of effects) { if (me) { if (e.kind === 'sound' ? w.space.hears(e.pos, me.pos, 20 + 220 * e.loudness) <= 0.03 : e.kind === 'sign' ? dist2(e.pos, me.pos) > 1500 : e.kind !== 'lightning' && !w.space.sees(me.pos, e.pos, 120)) continue; } this.send(s, { type: 'effect', effect: e }); }
      if (seq > this.seq && s.mode === 'keeper' && tick % 5 === 0) this.send(s, { type: 'chronicle', seq });
      if (s.body && tick % 5 === 0) this.body(s);
    }
    if (tick % 5 === 0) this.seq = seq;
  }
  private voiced(): boolean { return this.sim.minds.speech.status().synthesis; }
  /** People who came into or went out of sight although nothing about them changed. */
  private *around(s: Session, dirty: Map<Id, Kind>): Generator<[Id, Kind]> { yield* dirty; for (const [id, k] of this.everything()) if (!dirty.has(id) && k !== 'cell' && s.known.has(id) !== this.allowed(s, k, id)) yield [id, k]; }
  closeAll(): void { this.release(); this.comings?.all(); for (const s of this.all) { if (!s.guest) this.leave(s); s.ws.close(1001, 'closing'); } }
}
