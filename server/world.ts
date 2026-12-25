// Shared operations on the one world state: where things are, who could perceive what, and how news reaches a person.
import type { Id, Vec3 } from '../shared/units.ts';
import { DAY } from '../shared/units.ts';
import type { Anim, EffectView, Motion, SpeechView } from '../shared/scene.ts';
import type { Interrupt, MemoryItem, Ref } from '../shared/mind.ts';
import type { LanguageEngine } from '../shared/language.ts';
import type { Memory, NewEvent, Person, Store, Structure, Thing } from './state.ts';
import type { Physics } from './physics.ts';
import type { Space } from './space.ts';
import type { Terrain } from './terrain.ts';
import type { Weather } from './weather.ts';
import { PRESETS, extents } from './catalog.ts';
import { closes, givenName, keepLine, learnName, trim, worth } from './memory.ts';
import { MEMORY, clear } from './fading.ts';
import { mistaken, saw } from './kith.ts';
import { fullName, speaksOf } from './names.ts';
import { called as creature, described } from './form.ts';
import { tieOf } from './ties.ts';
import { beyond } from '../shared/beyond.ts';
import { deepLit, inDeeps } from '../shared/deeps.ts';
import { DEEPS } from './deeps-switch.ts';
import { BODY } from './strange-switch.ts';
import { MODS, hollow } from './modules-switch.ts';
import { isLight, saidBack } from './divine-switch.ts';
import { SHAPES, lacks } from './laid.ts';
import { dress } from './rank.ts';
import { sickness, symptoms } from './illness.ts';
import { ago, bearingOf, chance, clamp, dist2, lerp, metres, newId, pointOf } from './util.ts';
import { ripeness, scale, yearsAt } from './peoples.ts';
import { LOOKS, fresh, plain, seenAs } from './looks.ts';

/** Whether old short names are let go once a day. Off until it has been shown with minds that really think. */
const SHED = false;

export type Outgoing =
  | { kind: 'retire' | 'rejoin'; person: Id; island: Id }
  | { kind: 'close_desk'; lease: Id };

/** What a visitor has switched on. Kept in memory only: it ends with the visit. */
export interface Lasting { /** Powers that are on. */ on: Set<Id>; fly?: boolean; unseen?: boolean; unhurt?: boolean; untiring?: boolean; through?: boolean; onWater?: boolean; glow?: boolean; /** Sees in the dark, and feels the cold by so many degrees less. */ keen?: boolean; warm?: number; speed: number; strength: number; size: number; /** A thing or a person that hangs before them. */ lift?: Id; /** The room they were in when they stepped into a wall, empty for the open. */ wall?: Id | ''; wateredT?: number }
const UNITS: Record<string, string> = { rope: 'metres', cord_reel: 'metres', wire: 'metres', fastener: 'pieces', sheet: 'sheets', seed: 'handfuls', herb: 'sprigs', cloth: 'lengths', arrow: 'pieces' };

export class World {
  readonly store: Store; readonly terrain: Terrain; readonly space: Space; readonly weather: Weather; readonly language: LanguageEngine;
  physics!: Physics;
  /** Work for other processes. Sent only after the commit that caused it. */
  outgoing: Outgoing[] = [];
  onMotion: (m: Motion) => void = () => {};
  onSpeech: (s: SpeechView & { hearers: Id[] }) => void = () => {};
  onEffect: (e: EffectView) => void = () => {};
  /** Drop a waiting decision for a person whose situation changed or ended. */
  onCancelMind: (person: Id) => void = () => {};
  /** Somebody stands without anything to do. */
  onIdle: (person: Id) => void = () => {};
  /** Somebody from outside speaks to a person who gets the sense of it only in a moment. */
  onHail: (person: Person, by: Person) => void = () => {};
  /** World seconds per real second that the Keeper asked for. Long pastimes and waits stretch with it. */
  speed = 1;
  readonly lasting = new Map<Id, Lasting>();

  constructor(store: Store, terrain: Terrain, space: Space, weather: Weather, language: LanguageEngine) { weather.over = () => store.meta.sky ?? []; const { wide } = terrain; if (wide) { type Place = { x: number; z: number; wet: number; mist: number; warmth: number }; const asked: (Place | undefined)[] = new Array(8192).fill(undefined); weather.place = (x, z) => { const i = (Math.imul(Math.round(x * 64), 73856093) ^ Math.imul(Math.round(z * 64), 19349663)) >>> 9 & 8191, o = asked[i]; if (o && o.x === x && o.z === z) return o; const c = wide.climate(x, z), wet = c.wet, low = c.marsh * 0.8 + c.wood * 0.35 + c.pines * 0.3 + c.glow * 0.5; return (asked[i] = { x, z, wet, mist: low, warmth: wide.warmth(x, z) }); }; } this.store = store; this.terrain = terrain; this.space = space; this.weather = weather; this.language = language; }

  get now(): number { return this.store.meta.t; }
  get seed(): string { return this.store.meta.board.seed; }
  get year(): number { return this.store.meta.calendar.daysPerYear * DAY; }
  person(id: Id | undefined): Person | undefined { return id ? this.store.t.person.get(id) ?? (id.startsWith('sh_') ? this.store.t.shade.get(id) : undefined) : undefined; }
  /** The dead who are up and about while somebody looks, from beyond.ts. Hardly ever anybody. */
  stirring: Person[] = [];
  /** Everybody who could see or hear something. */
  about(): readonly Person[] { return this.stirring.length ? [...this.living(), ...this.stirring] : this.living(); }
  thing(id: Id | undefined): Thing | undefined { const t = id ? this.store.t.thing.get(id) : undefined; return t && !t.gone ? t : undefined; }
  private folk = { rev: -1, size: -1, from: undefined as unknown, living: [] as Person[], humans: [] as Person[], beings: [] as Person[], dead: [] as Person[] };
  /** Everybody alive. The same list is handed out until somebody comes or goes, so it must not be changed. */
  private listed(): typeof this.folk {
    const f = this.folk, all = this.store.t.person; if (f.rev === this.store.folk && f.size === all.size && f.from === all) return f;
    const everybody = [...all.values()], living = everybody.filter((p) => p.alive); return (this.folk = { rev: this.store.folk, size: all.size, from: all, living, humans: living.filter((p) => !p.being && !p.visitor), beings: living.filter((p) => p.being), dead: everybody.filter((p) => !p.alive && !p.being && !p.visitor) });
  }
  living(): readonly Person[] { return this.listed().living; }
  /** Those of the living who are here in person: the owner's visitor and every player. */
  guests(): Person[] { return this.listed().living.filter((p) => p.visitor); }
  /** Whether a player was given a right. Without players nobody was. */
  may: (who: Id, right: string) => boolean = () => false;
  humans(): readonly Person[] { return this.listed().humans; }
  /** Those of the living who are no people: animals and creatures. */
  beings(): readonly Person[] { return this.listed().beings; }
  /** Those who lived here once. */
  dead(): readonly Person[] { return this.listed().dead; }
  /** How ripe somebody is, in human measure: what a body and a child can do. The peoples ripen at their own pace, for a human it is the same as years. */
  age(p: Person, t = this.now): number { const y = (t - p.bornT) / this.year; return p.look.blood ? ripeness(p.look.blood, y) : y; }
  /** Years by the calendar. Everything that is said, written or shown. */
  years(p: Person, t = this.now): number { return (t - p.bornT) / this.year; }
  /** The moment at which somebody is as ripe as a human of that age. */
  ripeAt(p: Person, age: number): number { return p.bornT + (p.look.blood ? yearsAt(p.look.blood, age) : age) * this.year; }
  stage(p: Person): 'infant' | 'child' | 'youth' | 'adult' | 'elder' { const a = this.age(p); return p.being ? 'adult' : a < 3 ? 'infant' : a < 12 ? 'child' : a < 18 ? 'youth' : a < 60 ? 'adult' : 'elder'; }
  height(p: Person): number {
    const a = this.age(p), full = (p.being?.form?.tall ?? p.guise?.tall ?? p.guise?.form?.tall ?? p.look.height) * (this.lasting.get(p.id)?.size ?? 1);
    if (p.being || a >= 18) return a > 65 && !p.being ? full * (1 - Math.min(0.05, (a - 65) * 0.002)) : full;
    if (p.look.blood) { const f = full / 1.72; return a < 3 ? lerp(0.5 * Math.sqrt(f), 0.94 * f, a / 3) : a < 12 ? lerp(0.94 * f, 0.86 * full, (a - 3) / 9) : lerp(0.86 * full, full, (a - 12) / 6); }
    return a < 3 ? lerp(0.5, 0.94, a / 3) : a < 12 ? lerp(0.94, 0.86 * full, (a - 3) / 9) : lerp(0.86 * full, full, (a - 12) / 6);
  }
  conscious(p: Person): boolean { return p.alive && !p.asleep && p.body.vitality > 12 && p.posture !== 'collapsed'; }
  strength(p: Person): number {
    const a = this.age(p), age = a < 18 ? clamp((a - 2) / 16, 0.05, 1) : a > 55 ? clamp(1 - (a - 55) * 0.015, 0.4, 1) : 1;
    return p.visitor || p.being ? this.lasting.get(p.id)?.strength ?? p.being?.nature?.strength ?? 1 : (this.lasting.get(p.id)?.strength ?? 1) * scale(p, 'strength') * age * (0.75 + 0.5 * p.look.build) * clamp(p.body.energy / 35, 0.3, 1) * clamp(p.body.vitality / 60, 0.25, 1) * (1 - 0.5 * sickness(p));
  }

  at(p: Person, t = this.now): Vec3 {
    const m = p.motion;
    if (p.carriedBy) { const c = this.person(p.carriedBy); if (c && c.id !== p.id) { const a = this.at(c, t); return [a[0], a[1] + 0.1, a[2]]; } }
    if (p.riding && p.rideAt) { const a = this.thing(p.riding); if (a) return [a.pos[0] + p.rideAt[0], a.pos[1] + p.rideAt[1], a.pos[2] + p.rideAt[2]]; }
    if (!m || !m.points.length) return p.pos;
    const pts = m.points;
    if (t <= pts[0]!.t) return pts[0]!.pos;
    for (let i = 1; i < pts.length; i++) if (t < pts[i]!.t) { const a = pts[i - 1]!, b = pts[i]!, f = (t - a.t) / (b.t - a.t || 1); return [lerp(a.pos[0], b.pos[0], f), lerp(a.pos[1], b.pos[1], f), lerp(a.pos[2], b.pos[2], f)]; }
    return pts.at(-1)!.pos;
  }
  /** End any motion at the present point. */
  halt(p: Person, anim: Anim = 'idle'): void {
    if (p.motion) {
      p.pos = this.at(p); const pts = p.motion.points; const i = pts.findIndex((q) => q.t > this.now); p.yaw = (pts[i] ?? pts.at(-1))!.yaw;
      p.motion = undefined;
      this.onMotion({ actor: p.id, anim, points: [{ t: this.now, pos: p.pos, yaw: p.yaw }] });
    }
    const st = this.space.insideOf(p.pos[0], p.pos[2]);
    if (st) p.inside = st.id; else p.inside = undefined;
    p.anim = anim; this.touch(p);
  }
  touch(p: Person): void { this.store.touch(p.shade ? 'shade' : 'person', p.id); }
  touchThing(t: Thing): void { t.rev++; this.store.touch('thing', t.id); }
  swimming(p: Person): boolean { const q = this.at(p), l = this.lasting.get(p.id); return !p.riding && !p.being && this.space.depth(q[0], q[2]) > 0.55 - Math.min(0, this.space.surface(q[0], q[2])) && !(this.space.bridged(q[0], q[2]) && q[1] > this.space.surface(q[0], q[2]) + 0.1) && !l?.onWater && !(l?.fly && q[1] > this.space.surface(q[0], q[2]) + 0.05); }
  hidden(p: Person): boolean { return !!this.lasting.get(p.id)?.unseen; }
  /** How far somebody hangs above ground or water. 0 for everybody who stands on their feet. */
  aloft(p: Person): number { if (!this.lasting.get(p.carriedBy ?? p.id)?.fly) return 0; const a = this.at(p); return Math.max(0, a[1] - Math.max(this.space.ground(a[0], a[2], a[1]), this.space.depth(a[0], a[2]) > 0.55 ? this.space.surface(a[0], a[2]) : -99)); }

  sightFrom(p: Person): number {
    if (p.spell && lacks(this, p, 'blind')) return 1.2;
    if (DEEPS.on) { const a = this.at(p); if (inDeeps(a[0], a[2])) return this.lit(a) || this.held(p).some((t) => t.model === 'lantern' && (t.state?.lit ?? 0) > 0.05) || this.lasting.get(p.id)?.keen ? 14 : 2.5 * scale(p, 'sight'); }
    const pos = this.at(p), w = this.weather.at(this.now, pos[0], pos[2]); if (beyond(pos[0], pos[2])) return 90;
    return Math.max(9, this.weather.sight(w, Math.max(this.weather.daylight(this.now), this.lasting.get(p.id)?.keen ? 0.7 : 0.12)) * scale(p, 'sight'));
  }
  canSee(p: Person, pos: Vec3, limit = 120): boolean {
    if (!this.conscious(p)) return false;
    const from = this.at(p), up = Math.abs(pos[1] - from[1]), flat = dist2(from, pos), d = up > 12 ? Math.hypot(flat, up) : flat;
    if (d > limit || d > 120 || p.spell && d > 1.2 && lacks(this, p, 'blind')) return false;
    // Whoever goes unseen stands exactly here for anyone who looks.
    for (const [id, l] of this.lasting) if (l.unseen && id !== p.id) { const q = this.person(id), a = q && this.at(q); if (a && a[0] === pos[0] && a[1] === pos[1] && a[2] === pos[2]) return false; }
    return this.space.sees(from, pos, Math.min(limit, this.lit(pos) ? 90 : this.sightFrom(p)));
  }
  lit(pos: Vec3): boolean {
    if (DEEPS.on && inDeeps(pos[0], pos[2])) { if (deepLit(pos[0], pos[2])) return true; } else if (this.weather.daylight(this.now) > 0.35) return false;
    for (const id of this.store.near.glow) { const t = this.store.t.thing.get(id)!; if (dist2(t.pos, pos) < 7) return true; }
    for (const c of this.store.t.cell.values()) if (c.fire > 0 && Math.hypot(c.x - pos[0], c.z - pos[2]) < 25) return true;
    for (const [id, l] of this.lasting) if (l.glow) { const q = this.person(id); if (q?.alive && dist2(this.at(q), pos) < 9) return true; }
    return false;
  }

  ref(p: Person, of: Id): Ref {
    // An animal of which they do not know who it is has a short name of its own, or the two would be told together by it.
    const q = this.person(of), id = q?.guise && this.veiled(p, q) ? of + ':veiled' : of; let r = p.handleOf[id];
    if (!r) { const n = Number(Object.keys(p.handles).at(-1)?.slice(1) ?? 0) + 1; r = 'abcdefghjkmnpqrstuvwxyz'[(n * 7) % 23]! + n; p.handleOf[id] = r; p.handles[r] = of; }
    return r;
  }
  /** Short names of what somebody saw long ago are let go, or every record would grow for as long as its person lives. The newest stay, and so do the living and whatever they are about. */
  shed(p: Person): void {
    if (!SHED) return; const all = Object.entries(p.handles); if (all.length <= 300 || p.mind.request) return; const about = JSON.stringify([p.plan, p.act?.step, p.broke]);
    p.handles = Object.fromEntries(all.filter(([r, id], i) => { if (i >= all.length - 200 || this.person(id)?.alive || about.includes('"' + r + '"')) return true; delete p.handleOf[id]; return false; })); this.touch(p);
  }
  where(p: Person, pos: Vec3): string { const a = this.at(p), d = dist2(a, pos); return d < 1.2 ? 'within reach' : `${metres(d)} to the ${pointOf(bearingOf(pos[0] - a[0], pos[2] - a[2]))}`; }

  /** Somebody as they look, to a certain person from where that one stands, or to anybody right before them. */
  looks(p: Person, viewer?: Person): string {
    if (p.being?.form) return described(p.being.form); if (p.guise) return SHAPES.named?.(p.guise) ?? 'an animal'; if (isLight(p.id)) return 'a figure of light';
    if (p.being) return { monster: 'a creature', warden: 'a tall still figure of grey stone and cloth', creature: 'a small pale creature', hen: 'a hen', goat: 'a goat', cat: 'a cat', dog: 'a dog' }[p.being.kind];
    return LOOKS.on && viewer && viewer !== p ? seenAs(this, viewer, p) : plain(this, p);
  }
  /** What people add to a name that several of them bear. */
  byname(p: Person): string | undefined { return p.byname; }
  /** The name somebody goes by for this person, if they know it. */
  /** Whether they have a body before them of which they do not know whose it is. */
  veiled(viewer: Person, other: Person): boolean { return viewer.id !== other.id && (other.guise ? !other.guise.saw.includes(viewer.id) : !!other.being?.form && !other.being.was?.saw.includes(viewer.id)); }
  called(viewer: Person, other: Person): string | undefined {
    if (other.visitor && mistaken(this, viewer, other)) return undefined;
    const n = viewer.knows[other.id] ?? (other.shade && viewer.knows[other.shade.of]), b = other.being;
    // Nobody can tell from its looks who a creature once was. Only those who saw it happen know.
    if (other.guise) return n && other.guise.saw.includes(viewer.id) ? this.looks(other) + ' that is ' + (n === other.name ? fullName(other) : n) : undefined;
    if (b?.form) return creature(b.form) + (n && b.was?.saw.includes(viewer.id) ? ' that was ' + (n === other.name ? fullName(other) : n) : ''); return n && n === other.name ? fullName(other) : n;
  }
  nameFor(viewer: Person, other: Person): string { return viewer.id === other.id ? 'you' : this.hidden(other) ? 'somebody unseen' : this.called(viewer, other) ?? this.looks(other, viewer); }
  what(t: Thing): string {
    const e = extents(t.shape), long = Math.max(...e);
    let s = t.name;
    // Counted things have their number in their name and are not measured.
    const counted = t.special?.kind === 'goods';
    if (!counted && ['plank', 'log', 'part', 'offcut', 'cloth'].includes(t.model)) s += `, ${long.toFixed(1)} metres long and ${[...e].sort((a, b) => b - a)[1]!.toFixed(2)} wide`;
    if (!counted && t.portions !== undefined) s += t.portions > 0 ? `, ${Math.round(t.portions)} ${UNITS[t.model] ?? 'portions'} left` : ', empty';
    if (t.tale?.name) s += `, called ${t.tale.name}`;
    if (t.inscription) s += `, marked "${t.inscription}"`;
    if (t.restricted) s += ', tied with a ribbon that sets it aside';
    if (t.wet > 0.5) s += ', soaked'; else if (t.wet > 0.2) s += ', damp';
    if (t.wear > 0.7) s += ', badly worn';
    if ((t.state?.burning ?? 0) > 0) s += ', burning';
    if ((t.state?.lit ?? 0) > 0.05) s += ', lit'; else if (t.model === 'lantern') s += ', unlit';
    // Anybody who looks into a jar or a barrel sees how much water is in it.
    const f = t.state?.fill; if (f !== undefined && t.material !== 'clay' && ['jar', 'bucket', 'barrel'].includes(t.model) && !this.contents(t).length) s += f < 0.03 ? ', empty' : f < 0.35 ? ', a little water in it' : f < 0.85 ? ', half full of water' : ', full of water';
    return s;
  }
  signsOf(p: Person): string[] {
    const s: string[] = [], legs = p.body.impairments.filter((i) => i.region.includes('leg')).reduce((n, i) => n + i.severity, 0), hand = p.body.impairments.find((i) => /hand|arm/.test(i.region) && i.severity > 0.2);
    if (!p.alive) return ['lying still, not breathing']; if (p.shade) return beyond(p.pos[0], p.pos[2]) ? [] : ['pale, and what is behind them shows through']; if (p.being?.form) return p.body.vitality < 50 ? ['badly wounded'] : [];
    if (p.posture === 'collapsed') s.push('lying collapsed'); else if (p.asleep) s.push('asleep');
    // Another body shows nothing of the face, the clothes and the illnesses of whoever is in it.
    if (p.guise) { if (legs > 0.2) s.push('limping'); if (p.body.vitality < 50) s.push('wounded'); s.push(...(p.mods ? MODS.signs?.(this, p) ?? [] : []).filter((x) => !x.startsWith('the body of'))); return s; }
    if (p.bare) s.push('barefoot, with nothing on but a shirt');
    if (legs > 0.2) s.push('limping'); if (hand) s.push('guarding their ' + hand.region);
    if (p.body.warmth < 40) s.push('shivering'); if (p.body.vitality < 40 || p.body.food < 8) s.push('pale and unsteady'); else if (p.body.energy < 15) s.push('worn out'); if (LOOKS.on) s.push(...fresh(this, p)); s.push(...symptoms(p), ...dress(this, p)); if (p.other) s.push(...(BODY.signs?.(p) ?? [])); if (p.mods) s.push(...(MODS.signs?.(this, p) ?? []));
    const l = this.lasting.get(p.id); if (l?.glow) s.push('giving off light'); if (l && l.size !== 1) { const h = this.height(p); if (h > 2.3) s.push(h > 4 ? 'as tall as a house' : 'taller than a doorway'); else if (h < 1) s.push('no taller than a small child'); }
    return s;
  }

  // News
  tell(p: Person, text: string): void { if (p.being || !p.alive) return; p.since.push(text); if (p.since.length > 16) p.since.splice(0, p.since.length - 16); this.touch(p); }
  remember(p: Person, text: string, o: { source?: MemoryItem['source']; kind?: MemoryItem['kind']; salience?: number; certainty?: number; cues?: string[] } = {}): void {
    if (p.being || p.visitor || !p.alive || this.age(p) < 2.5) return; const wake = MEMORY.on ? clear(p) : 1; if (wake < 1 && (o.salience ?? 0.3) < 0.9) o = { ...o, salience: (o.salience ?? 0.3) * wake, certainty: (o.certainty ?? 0.95) * wake };
    this.store.put('memory', { id: newId('mm'), person: p.id, when: '', t: this.now, text, kind: o.kind ?? 'episode', source: o.source ?? 'lived', certainty: o.certainty ?? 0.95, salience: o.salience ?? 0.3, cues: (o.cues ?? []).map((c) => c.toLowerCase()) } satisfies Memory);
  }
  /** 'always' makes a person stop and attend. Anything else only brings the next decision nearer. */
  interrupt(p: Person, why: Interrupt | 'always'): void {
    if (!p.alive || p.being || p.visitor || this.age(p) < 3 && why !== 'always') return;
    if (why !== 'always') { if (!p.asleep && p.interruptOn.includes(why)) this.need(p); return; }
    if (this.age(p) >= 3) { p.mind.urgent = this.now; if (!p.routine?.auto && (p.act || p.plan.length)) p.broke = [...(p.act ? [p.act.step] : []), ...p.plan].slice(0, 6); }
    this.free(p); this.need(p);
  }
  /** Drop the present step and the ones after it. Whatever comes next is chosen afresh at once. */
  free(p: Person): void {
    if (p.act?.timer) this.store.cancel(p.act.timer);
    if (p.act || p.motion) this.halt(p);
    p.act = undefined; p.plan = []; this.touch(p); this.onIdle(p.id);
  }
  need(p: Person): void { if (this.conscious(p) && !p.visitor && !p.being && !(p.mods && hollow(p)) && this.age(p) >= 3) { p.mind.need = true; p.mind.rev++; this.touch(p); } }

  /** Commit one occurrence, tell exactly those who could perceive it, and return its sequence number. */
  happen(e: NewEvent & { pos: Vec3 }, o: { sight?: number; sound?: number; tell?: (p: Person, seen: boolean) => string | null; urgent?: Id[]; interrupt?: Interrupt; salience?: number; cues?: string[]; /** Whoever did it, where that is not the first of its people. */ by?: Id } = {}): number {
    const witnesses: Id[] = [], by = o.by ?? (e.kind === 'power.used' ? e.people?.[0] : undefined), those = [...new Set([...(by ? [by] : []), ...(e.people ?? [])])];
    for (const p of this.about()) {
      const actor = e.people?.includes(p.id) ?? false;
      const seen = actor || this.canSee(p, e.pos, o.sight ?? 60);
      const heard = !seen && !!o.sound && p.alive && !(p.spell && lacks(this, p, 'deaf')) && this.space.hears(e.pos, this.at(p), o.sound) > 0.08;
      if (!seen && !heard) continue;
      if (p.being) continue;
      if (heard && p.asleep && this.space.hears(e.pos, this.at(p), o.sound!) < 0.5) continue;
      witnesses.push(p.id);
      if (e.people?.[0] === p.id && !o.urgent?.includes(p.id)) continue;
      const text = o.tell?.(p, seen);
      if (!text) continue;
      if (p.asleep) { p.asleep = false; p.posture = 'stand'; this.free(p); }
      this.tell(p, text);
      // Whom they saw at it belongs to the memory, so that it comes back with that person.
      if ((o.salience ?? 0) > 0.25) { const there = seen ? those.filter((x) => { const q = x !== p.id && this.person(x); return q && !this.hidden(q) && !(q.guise && this.veiled(p, q)) && this.canSee(p, this.at(q)); }) : [], unknown = those.flatMap((x) => { const q = this.person(x); return q?.guise && this.veiled(p, q) ? [q.id, q.name] : []; }); this.remember(p, text, { salience: o.salience!, cues: [...there, ...(o.cues ?? []).filter((c) => !unknown.includes(c))] }); if (by && there.includes(by)) saw(this, p, by, text, e.people); }
      if (o.urgent?.includes(p.id)) this.interrupt(p, 'always'); else if (o.interrupt) this.interrupt(p, o.interrupt);
    }
    const site = this.space.islandOf(e.pos[0], e.pos[2]);
    return this.store.emit({ ...e, witnesses, ...(site && !e.site ? { site } : {}) });
  }

  /** How much of a tongue reaches somebody's ear. Their own comes to them as it is said, however small they are. What a child does not know yet is the meaning of a word and never its sound. */
  ear(p: Person, lang: string): number { return lang === p.tongue && this.language.natural(lang) ? 1 : p.fluency[lang] ?? 0; }
  /** Puts a line of the engine into the Russian of whoever says it, or null while the words are not there yet. */
  aloud?: (surface: string) => string | null;
  private unsaid: { t: number; say: () => void }[] = [];
  /** Lines that waited for their words. After a minute the moment for them has passed. */
  sayLate(): void { if (!this.unsaid.length) return; const l = this.unsaid; this.unsaid = []; for (const x of l) { const n = this.unsaid.length; if (this.now - x.t < 60_000) x.say(); if (this.unsaid.length > n) this.unsaid[n]!.t = x.t; } }
  speak(p: Person, surface: string, lang: string, loudness: 'whisper' | 'normal' | 'shout', to: Id | undefined, durationMs: number, parent?: number, /** Not somebody's own talk: a sound that comes back, or a song. */ echo?: string, /** The sense of it in the other tongue, or the promise of it. Whoever follows the words themselves hears them at once and waits for nobody. */ meant_?: string | Promise<string | undefined>, /** Everybody within so many metres hears it as if it were spoken beside them. */ beside?: number, /** The words as the speaker put them, for their own memory. */ own_?: string, /** The line belongs to a deed that is told of already. It is heard, and is no talk of its own in the record. */ ofDeed = false): void {
    // Somebody from outside may speak a tongue the people's minds handle poorly. They then hear the sense of it.
    // Among real languages only whoever does not follow what was said gets it in the other one, if there is somebody to put it so.
    if (p.guise && !echo && SHAPES.voiceless?.(this, p)) return;
    if (p.spell && !echo && lacks(this, p, 'mute')) { this.tell(p, 'You open your mouth, and no sound comes.'); return; }
    const natural = this.language.natural(lang);
    // A sound kept from before people spoke as they do now comes back as the words it was.
    if (natural && !p.visitor) { const was = this.language.read(lang, surface); if (was && was !== surface && was !== '…') { surface = was; durationMs = this.language.duration(was); } }
    if (natural === 'ru' && !p.visitor && this.aloud) { const own = this.aloud(surface); if (own === null && this.speed <= 60) { if (this.unsaid.length < 40) this.unsaid.push({ t: this.now, say: () => { if (p.alive && !p.asleep) this.speak(p, surface, lang, loudness, to, durationMs, parent, echo, meant_, beside, own_, ofDeed); } }); return; } if (own !== null && own !== surface) { surface = own; durationMs = this.language.duration(own); } }
    const promised = typeof meant_ === 'object' ? meant_ : undefined, late: Person[] = [], aside: Person[] = []; let meant = typeof meant_ === 'object' ? undefined : meant_;
    const other = natural && meant_ ? this.language.tongueOf(natural === 'ru' ? 'en' : 'ru') : undefined;
    const pos = this.at(p), reach = { whisper: 2.5, normal: 16, shout: 75 }[loudness], hearers: Id[] = [];
    const take = (q: Person): void => {
      // An echo, a song or the words of a gift are heard and not talked about with whoever they come from.
      if (echo || ofDeed) { if (this.speed <= 60) this.tell(q, (echo === 'song' ? this.nameFor(q, p).replace(/^./, (x) => x.toUpperCase()) + ' sings: "' : ofDeed ? this.nameFor(q, p).replace(/^./, (x) => x.toUpperCase()) + ' says the words of a gift: "' : 'Out of the air comes again what was once said here: "') + (this.language.understand(lang, surface, this.ear(q, lang)) ?? surface) + '"'); return; }
      const through = !!other && !!meant && this.ear(q, lang) < 0.7 && this.ear(q, other) > this.ear(q, lang), words = natural ? (through ? meant! : surface) : meant ?? surface, spoke = through ? other! : lang;
      const toMe = to === q.id, voice = !!beside && !this.canSee(q, pos, 30);
      // Whoever sees the speaker sees whom they speak to. Otherwise "you" in it could be anybody, also the listener.
      const whom = !to || toMe || voice ? undefined : this.canSee(q, pos) && this.canSee(q, this.at(this.person(to) ?? p)) ? to : '', meantFor = whom ? this.person(whom) : undefined;
      const again = q.heard.at(-1), twice = again?.from === p.id && again.surface === words && again.toMe === toMe && this.now - again.t < 20_000;
      if (twice) again.t = this.now; else { q.heard.push({ t: this.now, from: p.id, surface: words, lang: spoke, toMe, ...(voice ? { voice } : {}), ...(whom === undefined ? {} : { whom }) }); trim(q, this.now); }
      const meaning = this.language.understand(spoke, words, this.ear(q, spoke)), sure = !!meaning || !!p.visitor && !natural, caught = meaning ?? (natural ? this.language.sounds(spoke, words, this.ear(q, spoke)) : words);
      const own = p.visitor ? givenName(words) : speaksOf(this, p, meaning ?? '') ? p.name : undefined;
      if (own) learnName(this, q, p, own);
      // What was said to somebody else passes by. One's own name is heard through any noise.
      const mine = !toMe && !!meaning && speaksOf(this, q, meaning);
      if (toMe && !voice) keepLine(this, q, p, caught, false, { certainty: sure ? 0.9 : 0.4, ...(p.visitor ? { visitor: true } : {}) });
      else if (!twice && (toMe || p.visitor || meaning)) this.remember(q, `${(voice ? 'a voice beside me, with nobody there,' : this.nameFor(q, p)) + ' said'}${toMe ? ' to me' : meantFor ? ' to ' + this.nameFor(q, meantFor) : ''}: "${caught}"`, { source: 'told', salience: toMe ? 0.6 : p.visitor || mine ? Math.max(0.2, Math.min(0.4, worth(meaning ?? words))) : 0.15, certainty: sure ? 0.9 : 0.4, cues: [p.id, q.knows[p.id] ?? '', ...(meaning ?? '').toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4).slice(0, 8)].filter(Boolean) });
      if (this.age(q) < 14 && !p.being) { q.fluency[lang] = clamp((q.fluency[lang] ?? 0) + 0.0012 * surface.split(' ').length ** 0.5, 0, 1); }
      if (toMe) {
        // A question waits for its answer. Something merely said, after a word or two, may be left at that, and a long exchange loosens its hold by itself.
        const k = q.talk && this.now - q.talk.t < 4 * 60_000 ? q.talk.n + 1 : 1; q.talk = { with: p.id, n: k, t: this.now };
        // Whoever only hears a yes to what they said themselves goes on with what they meant to do. Otherwise two people agree with one another for ever, and neither gets to the deed.
        const talk = p.visitor || q.visitor ? [] : q.heard.slice(0, -1).filter((h) => this.now - h.t < 2 * 60_000 && (h.from === q.id ? h.to === p.id : h.from === p.id && h.toMe)), settled = talk.some((h) => h.from === q.id) && closes(meaning ?? words, talk.slice(-4).map((h) => this.language.read(h.lang, h.surface) || h.surface));
        /* The same words again do not start a thought over that they already began. */ if (twice && q.mind.need || settled && (q.act || q.plan.length)) this.touch(q); else if (settled) this.need(q); else if (p.visitor || k <= 2 || k <= 6 && /\?/.test(meaning ?? words)) this.interrupt(q, 'always'); else this.need(q);
        if (!q.visitor) { const t = tieOf(q, p); (q.ties ??= {})[p.id] = { ...t, closeness: clamp(t.closeness + 0.012 * (1 - t.closeness), 0, 1), t: this.now }; }
      } else if (mine || loudness === 'shout' && !p.visitor) this.interrupt(q, 'spoken_to'); else if (p.visitor) aside.push(q);
      this.touch(q);
    };
    for (const q of this.about()) {
      if (q.id === p.id || (q.asleep && loudness !== 'shout') || q.spell && lacks(this, q, 'deaf')) continue;
      if (beside ? dist2(pos, this.at(q)) > beside : this.space.hears(pos, this.at(q), reach) <= 0.05) continue;
      if (q.being) { if (q.being.role === 'echo' && surface) { q.being.echoes.push({ surface, lang }); if (q.being.echoes.length > 8) q.being.echoes.shift(); } q.seen[p.id] = this.now; continue; }
      hearers.push(q.id);
      if (promised && (natural ? !!other && this.ear(q, lang) < 0.7 && this.ear(q, other) > this.ear(q, lang) : true)) { late.push(q); if (to === q.id) this.onHail(q, p); continue; }
      take(q);
    }
    if (p.visitor) this.answering(p, aside, to);
    if (promised && late.length) void promised.catch(() => undefined).then((x) => { meant = x; aside.length = 0; for (const q of late) if (q.alive && !q.asleep) take(q); this.answering(p, aside, to); });
    if (!p.visitor && !p.being && !echo && !ofDeed) { // Words without an address, in the middle of a talk, are part of that talk.
      const last = p.heard.findLast((h) => h.toMe || h.to), whom = to ?? (last && this.now - last.t < 3 * 60_000 ? (last.toMe ? last.from : last.to) : undefined), q = this.person(whom);
      p.heard.push({ t: this.now, from: p.id, surface, lang, toMe: false, ...(whom && !echo ? { to: whom } : {}) }); trim(p, this.now); if (q && !echo && isLight(q.id)) saidBack(this, p.id, q.id, own_ ?? this.language.read(lang, surface)); if (q && !echo) keepLine(this, p, q, own_ ?? this.language.read(lang, surface), true, q.visitor ? { visitor: true } : {}); }
    const id = newId('sp');
    // An echo is heard by whoever stands there, and does not go into the record as talk. Only its voice needs a line, while somebody could hear it.
    if (!echo && !ofDeed || this.speed <= 1) this.store.db.prepare('INSERT INTO speech(id, t, v) VALUES(?, ?, ?)').run(id, this.now, JSON.stringify({ surface, lang, person: p.id, loudness, pos, ...(to ? { to } : {}), ...(echo || ofDeed ? { echo: true } : {}) }));
    if (!echo && !ofDeed) this.store.emit({ kind: 'speech.said', filter: 'people', text: `${p.name} ${loudness === 'whisper' ? 'whispered' : loudness === 'shout' ? 'called out' : 'said'}: ${lang === 'visitor' ? surface : this.language.read(lang, surface)}`, people: [p.id], pos, witnesses: hearers, ...(parent ? { parent } : {}), ...(this.space.islandOf(pos[0], pos[2]) ? { site: this.space.islandOf(pos[0], pos[2])! } : {}) });
    this.onSpeech({ id, speaker: p.id, t: this.now, durationMs, pos, loudness, ...(to ? { to } : {}), surface, ...(lang !== 'visitor' ? { reading: this.language.read(lang, surface) } : {}), ...(natural ? { tongue: natural } : {}), hearers });
  }
  /** Somebody from outside said something that others heard too. Not everybody answers everything: if it was for nobody, whoever stands closest takes it up, and beside that at most two of those who would look up for talk. */
  private answering(by: Person, heard: readonly Person[], to: Id | undefined): void {
    const at = this.at(by), l = heard.filter((q) => dist2(this.at(q), at) < 14 && !q.asleep).sort((a, b) => dist2(this.at(a), at) - dist2(this.at(b), at)); if (!to && l[0]) this.interrupt(l[0], 'always');
    let n = to ? 1 : 0; for (const q of to ? l : l.slice(1)) if (n < 2 && chance(q.id, this.now, 'takes up') < (n ? 0.25 : 0.5)) { n++; this.interrupt(q, 'spoken_to'); }
  }
  effect(e: Record<string, unknown> & { kind: string; pos: Vec3 }): void { if (e.sound === 'bell') BODY.rang?.(this, e.pos, Number(e.loudness ?? 0.5)); this.onEffect({ id: newId('fx'), t: this.now, ...e } as unknown as EffectView); }

  // Custody
  held(p: Person): Thing[] {
    const out: Thing[] = [];
    for (const t of this.store.near.held(p.id)) if (t.held?.person === p.id && !t.gone) out.push(t);
    return out;
  }
  /** Lies at rest, whether or not anything still marks the place. */
  buried(q: Person): boolean { return !q.alive && !!q.laid; }
  contents(box: Thing): Thing[] { const out: Thing[] = []; for (const t of this.store.near.inside(box.id)) if (t.inside === box.id && !t.gone) out.push(t); return out; }
  /** Loose things within r metres on the ground plane, and whatever lies in them. Things in hands are left out. */
  around(pos: Vec3, r: number): readonly Thing[] { return this.store.near.round(pos, r).things; }
  /** Carried in plain sight. What is worn is seen too, though no hand holds it. */
  shows(t: Thing): boolean { return !t.attached || t.held?.slot === 'head' || t.held?.slot === 'body'; }
  /** The helmet or armour somebody has on. */
  worn(p: Person, slot: 'head' | 'body'): Thing | undefined { for (const t of this.store.near.held(p.id)) if (t.held?.person === p.id && t.held.slot === slot && !t.gone) return t; return undefined; }
  /** Weight that lies on the shoulders tires half as much as weight in the hands. */
  load(p: Person): number { return this.held(p).reduce((n, t) => n + t.mass * (1 + t.wet * 0.3) * (t.held!.slot === 'head' || t.held!.slot === 'body' ? 0.5 : 1), 0); }
  freeSlot(p: Person, t: Thing): 'left' | 'right' | 'both' | 'back' | undefined {
    const e = extents(t.shape), small = Math.max(...e) < 0.35 && t.mass < 3, held = this.held(p).filter((x) => !x.attached);
    const bad = (side: string): boolean => p.body.impairments.some((i) => i.region.startsWith(side) && /hand|arm/.test(i.region) && i.severity > 0.6);
    const used = new Set(held.map((x) => x.held!.slot));
    if (used.has('both')) return small && held.filter((x) => x.held!.slot === 'back').length < 4 ? 'back' : undefined;
    if (t.mass > 9 || Math.max(...e) > 1.3) return used.has('left') || used.has('right') || bad('left') || bad('right') ? undefined : 'both';
    if (!used.has('right') && !bad('right')) return 'right';
    if (!used.has('left') && !bad('left')) return 'left';
    return small && held.filter((x) => x.held!.slot === 'back').length < 4 ? 'back' : undefined;
  }
  hold(p: Person, t: Thing, slot: 'left' | 'right' | 'both' | 'back' | 'head' | 'body'): void {
    const was = t.pos; t.inside = undefined; t.held = { person: p.id, slot }; t.attached = undefined; /* What is worn hinders no hand and stays on until it is taken off. */ if (slot === 'head' || slot === 'body') t.attached = true;
    this.physics.sync(t.id, false); this.physics.release(t, was); this.touchThing(t); this.touch(p);
  }
  /** Put down at a point. Matter then finds its own rest. */
  place(t: Thing, pos: Vec3, quat = t.quat): void {
    t.held = undefined; t.inside = undefined; t.attached = undefined; t.pos = pos; t.quat = quat;
    this.physics.sync(t.id, true); this.touchThing(t);
  }
  store_(t: Thing, box: Thing): void { t.held = undefined; t.attached = undefined; t.inside = box.id; t.pos = [...box.pos]; this.physics.sync(t.id, false); this.touchThing(t); }
  destroy(t: Thing, why: string): void {
    t.gone = why; t.held = undefined; t.inside = undefined;
    for (const l of [...this.store.linksOf(t.id)]) this.unlink(l.id);
    this.physics.sync(t.id, false); this.touchThing(t);
    for (const x of this.contents(t)) this.place(x, [t.pos[0], t.pos[1], t.pos[2]]);
  }
  unlink(id: Id): void { const l = this.store.t.link.get(id); this.physics.dropLink(id); this.store.drop('link', id); if (l) { this.physics.wake(l.a); if (l.b) this.physics.wake(l.b); } }
  posOfThing(t: Thing): Vec3 { if (t.held) { const p = this.person(t.held.person); if (p) return this.at(p); } if (t.inside) { const b = this.thing(t.inside); if (b) return this.posOfThing(b); } return t.pos; }
  /** Everything rigidly or loosely connected to one part. */
  assembly(id: Id): Thing[] {
    const seen = new Set<Id>([id]), queue = [id];
    while (queue.length) { const a = queue.pop()!; for (const l of this.store.linksOf(a)) if (l.kind !== 'wire' && l.b) { const o = l.a === a ? l.b : l.b === a ? l.a : undefined; if (o && !seen.has(o)) { seen.add(o); queue.push(o); } } }
    return [...seen].map((x) => this.thing(x)).filter((x): x is Thing => !!x);
  }
  structureName(st: Structure, p?: Person): string { return p && st.id === p.home ? 'your home' : st.name; }
  model(t: Thing): (typeof PRESETS)[keyof typeof PRESETS] { return PRESETS[t.model]; }
  when(t: number): string { return ago(this.now - t); }
}
