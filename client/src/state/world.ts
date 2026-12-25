import type {
  DeskFrame, EffectView, FireView, LinkView, Motion, PersonView, PlantView, ServerMessage, SiteView, SpeechView,
  StructureView, ThingView, ViewMode, VisitorBody, WeatherView,
} from '../../../shared/scene.ts';
import type { Calendar, Id, Vec3 } from '../../../shared/units.ts';
import { Line, Steered } from '../people/steered.ts';
import { SimClock } from './clock.ts';

export interface PersonState { view: PersonView; viewT: number; motion: Motion | null; /** Only for a body that is steered by hand. */ steered?: Steered }

export interface WorldEvents {
  /** Everything known before this moment is void. */
  hello(view: ViewMode, opening?: { target: Vec3; eye: Vec3 }): void;
  scene(land?: { seed: string; changed: [number, number][] }): void;
  structure(s: StructureView): void;
  thing(t: ThingView): void;
  link(l: LinkView): void;
  plants(p: PlantView[]): void;
  person(p: PersonState): void;
  gone(id: Id): void;
  fires(): void;
  weather(w: WeatherView): void;
  chunks(list: [number, number][]): void;
  transforms(ids: Id[], data: number[]): void;
  speech(s: SpeechView): void;
  effect(e: EffectView): void;
  clock(): void;
  desk(f: DeskFrame): void;
  chronicle(seq: number): void;
  body(b: VisitorBody): void;
}

const CALM: WeatherView = {
  t: 0, windBearing: 0, windSpeed: 2, rain: 0, snow: 0, cloud: 0.2, fog: 0, temperature: 12, snowDepth: 0, wetness: 0, tide: 0,
};

export class World {
  mode: ViewMode = 'keeper';
  self: Id | null = null;
  /** Whether residents here describe each other by the whole body, see hello. */
  looks = false;
  calendar: Calendar = { daysPerYear: 1, firstYear: 0, dawnOffset: 0 };
  clock = new SimClock();
  /** How late news arrives, for all who are steered by hand. */
  line = new Line();
  sites = new Map<Id, SiteView>();
  structures = new Map<Id, StructureView>();
  things = new Map<Id, ThingView>();
  links = new Map<Id, LinkView>();
  plants = new Map<Id, PlantView>();
  people = new Map<Id, PersonState>();
  fires = new Map<Id, FireView>();
  weather: WeatherView = CALM;
  ready = false;
  private ev: WorldEvents;

  constructor(ev: WorldEvents) { this.ev = ev; }

  clear(): void {
    this.sites.clear();
    this.structures.clear();
    this.things.clear();
    this.links.clear();
    this.plants.clear();
    this.people.clear();
    this.fires.clear();
    this.weather = CALM;
    this.ready = false;
  }

  receive(m: ServerMessage): void {
    switch (m.type) {
      case 'hello':
        this.looks = !!m.looks;
        this.clear();
        this.clock.reset();
        this.line.reset();
        this.mode = m.view;
        this.self = m.self ?? null;
        this.calendar = m.calendar;
        this.clock.set(m.clock);
        this.ev.hello(m.view, m.opening);
        this.ev.clock();
        break;
      case 'scene': {
        this.clear();
        const t = this.clock.view?.t ?? 0;
        for (const s of m.sites) this.sites.set(s.id, s);
        for (const s of m.structures) this.structures.set(s.id, s);
        for (const s of m.things) this.things.set(s.id, s);
        for (const s of m.links) this.links.set(s.id, s);
        for (const s of m.plants) this.plants.set(s.id, s);
        for (const s of m.people) this.people.set(s.id, { view: s, viewT: t, motion: null });
        for (const s of m.fires) this.fires.set(s.id, s);
        for (const q of m.motions) this.takeMotion(q);
        this.weather = m.weather;
        this.ready = true;
        this.ev.scene(m.land);
        break;
      }
      case 'delta': {
        if (!this.ready) break;
        this.line.heard(m.t, performance.now());
        // Removals first: an id can leave and return within one batch only as a new arrival.
        for (const id of m.gone ?? []) {
          this.structures.delete(id);
          this.things.delete(id);
          this.links.delete(id);
          this.plants.delete(id);
          this.people.delete(id);
          if (this.fires.delete(id)) this.ev.fires();
          this.ev.gone(id);
        }
        if (m.weather) { this.weather = m.weather; this.ev.weather(m.weather); }
        for (const s of m.structures ?? []) { this.structures.set(s.id, s); this.ev.structure(s); }
        for (const s of m.people ?? []) {
          const old = this.people.get(s.id);
          const p: PersonState = old ?? { view: s, viewT: m.t, motion: null };
          p.view = s;
          p.viewT = m.t;
          p.steered?.view(s, m.t);
          this.people.set(s.id, p);
          this.ev.person(p);
        }
        for (const s of m.things ?? []) { this.things.set(s.id, s); this.ev.thing(s); }
        for (const s of m.links ?? []) { this.links.set(s.id, s); this.ev.link(s); }
        if (m.plants?.length) { for (const s of m.plants) this.plants.set(s.id, s); this.ev.plants(m.plants); }
        if (m.fires?.length) { for (const s of m.fires) this.fires.set(s.id, s); this.ev.fires(); }
        if (m.chunks?.length) this.ev.chunks(m.chunks);
        break;
      }
      case 'motion':
        if (m.t !== undefined) this.line.heard(m.t, performance.now());
        for (const q of m.motions) this.takeMotion(q);
        break;
      case 'transforms': {
        for (let i = 0; i < m.ids.length; i++) {
          const th = this.things.get(m.ids[i]);
          if (!th) continue;
          const o = i * 7;
          th.pos = [m.data[o], m.data[o + 1], m.data[o + 2]];
          th.quat = [m.data[o + 3], m.data[o + 4], m.data[o + 5], m.data[o + 6]];
        }
        this.ev.transforms(m.ids, m.data);
        break;
      }
      case 'speech': this.ev.speech(m.speech); break;
      case 'effect': this.ev.effect(m.effect); break;
      case 'clock': this.clock.set(m.clock); this.ev.clock(); break;
      case 'desk': this.ev.desk(m.frame); break;
      case 'chronicle': this.ev.chronicle(m.seq); break;
      case 'body': this.ev.body(m.body); break;
      case 'reply': break;
    }
  }

  private takeMotion(q: Motion): void {
    const p = this.people.get(q.actor);
    if (!p || q.points.length === 0) return;
    p.motion = q;
    if (!p.steered && Steered.piece(q, this.line.known)) p.steered = new Steered(this.line, p.view, q.points[0]);
    p.steered?.add(q);
  }
  /** Goes on by one picture. Whoever has stood still for a while is somebody like everybody else again. */
  steady(ms: number): void {
    this.line.step(ms / 1000, this.clock.now, this.clock.rate, performance.now());
    for (const [id, p] of this.people) if (p.steered?.over && id !== this.self) p.steered = undefined;
  }
}

export interface Sample { x: number; y: number; z: number; yaw: number; moving: boolean }

/** Where a person is at simulation time t, from committed points only. */
export function samplePerson(p: PersonState, t: number, out: Sample): Sample {
  const m = p.motion;
  if (m) {
    const pts = m.points;
    const last = pts[pts.length - 1];
    if (t <= last.t || p.viewT <= last.t) {
      let i = 1;
      while (i < pts.length && pts[i].t < t) i++;
      const b = pts[Math.min(i, pts.length - 1)];
      const a = pts[Math.min(i, pts.length - 1) - 1] ?? b;
      const span = b.t - a.t;
      const k = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 1;
      out.x = a.pos[0] + (b.pos[0] - a.pos[0]) * k;
      out.y = a.pos[1] + (b.pos[1] - a.pos[1]) * k;
      out.z = a.pos[2] + (b.pos[2] - a.pos[2]) * k;
      out.yaw = a.yaw + wrap(b.yaw - a.yaw) * k;
      out.moving = t >= pts[0].t && t < last.t;
      return out;
    }
  }
  const v = p.view;
  out.x = v.pos[0];
  out.y = v.pos[1];
  out.z = v.pos[2];
  out.yaw = v.yaw;
  out.moving = false;
  return out;
}

export function wrap(a: number): number {
  const r = (a + Math.PI) % (Math.PI * 2);
  return (r < 0 ? r + Math.PI * 2 : r) - Math.PI;
}
