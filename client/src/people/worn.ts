import type { Scene } from '@babylonjs/core/scene.js';
import { checkSemblance, type Semblance } from '../../../shared/semblance.ts';
import type { EffectView, PersonView, PlantView, StructureView, ThingView } from '../../../shared/scene.ts';
import type { Id } from '../../../shared/units.ts';
import { Noises } from '../audio/made.ts';
import type { Synth } from '../audio/synth.ts';
import { Auras, type Source } from '../gfx/aura.ts';
import { Covers, houseSeat, plantSeat, type Seat } from '../gfx/covers.ts';
import type { Effects } from '../gfx/effects.ts';
import type { Materials } from '../gfx/materials.ts';
import type { Sky } from '../gfx/sky.ts';
import type { Things } from '../gfx/things.ts';
import type { People } from './people.ts';

/** Everything that abilities let people see and hear: it fetches the looks by their key, puts them on, and moves what belongs to them. */
export class Worn {
  readonly auras: Auras; readonly covers: Covers; readonly noises: Noises;
  /** Told by whoever has the network. Looks never change under their key. */ ask: ((key: string) => Promise<unknown>) | null = null;
  private known = new Map<string, Semblance | null>(); private waits = new Map<string, Map<string, () => void>>(); private wearers = new Map<Id, PersonView>(); private sources = new Map<Id, Source>(); private list: Source[] = [];
  private readonly people: People; private readonly things: Things;
  constructor(scene: Scene, mats: Materials, sky: Sky, fx: Effects, people: People, things: Things, sound: Pick<Synth, 'sound'>, reduced: () => boolean, ground: (x: number, z: number) => number | null) {
    this.people = people; this.things = things; this.auras = new Auras(scene, mats, fx, reduced); this.covers = new Covers(scene, mats, sky); this.noises = new Noises((n, p, o) => sound.sound(n, p, o)); this.auras.ground = ground;
    this.auras.noise = (s, n, p) => this.noises.call(s.sem, n, p); people.semblance = (k) => this.known.get(k) ?? null; things.covered = (id) => this.covers.replaces(id);
    people.onChange = (id, sem, back) => { const s = this.sources.get(id), at = people.place(id); if (!s && !at) return; const how = sem?.change?.how ?? 'light', p: [number, number, number] = [at?.x ?? s!.x, (at?.y ?? s!.y) + (at?.height ?? 1.7) * 0.5, at?.z ?? s!.z], name = { grows: 'dust', mist: 'mist', fire: 'fire', light: 'light', shadow: 'dark', tears: 'blood', swarm: 'swarm' }[how]; this.auras.burst(name, p, sem, back ? 0.6 : 1); if (how === 'tears') this.auras.burst('dust', p, sem, 0.6); };
    this.covers.onChange = (s, sem) => { const p: [number, number, number] = [s.x, s.y + s.height * 0.55, s.z]; this.auras.burst({ grows: 'dust', mist: 'mist', fire: 'fire', light: 'light', shadow: 'dark', tears: 'sparks', swarm: 'swarm' }[sem.change?.how ?? 'light'], p, sem, 0.7); };
  }
  /** A look by its key, or null while it is on its way. whom and then: what to do once it is here. */
  private get(key: string, whom: string, then: () => void): Semblance | null {
    const s = this.known.get(key); if (s !== undefined) return s; const w = this.waits.get(key); if (w) { w.set(whom, then); return null; } if (!this.ask) return null; this.waits.set(key, new Map([[whom, then]]));
    void this.ask(key).then((raw) => { const c = checkSemblance(raw); this.known.set(key, c.ok ? c.value : null); if (!c.ok) console.warn('A semblance is not usable.', key, c.faults); const l = this.waits.get(key); this.waits.delete(key); for (const f of l?.values() ?? []) f(); }).catch(() => { window.setTimeout(() => { const l = this.waits.get(key); this.waits.delete(key); for (const f of l?.values() ?? []) f(); }, 20_000); });
    return null;
  }
  /** For a small picture of somebody who is not here. */
  async look(key: string): Promise<Semblance | null> { const s = this.known.get(key); if (s !== undefined || !this.ask) return s ?? null; const c = checkSemblance(await this.ask(key)); this.known.set(key, c.ok ? c.value : null); return c.ok ? c.value : null; }
  learn(key: string, s: Semblance): void { this.known.set(key, s); }
  /** Call it before the body is given to People. again: does the same once more when a look has arrived. */
  person(v: PersonView, again: () => void): void { const old = this.wearers.get(v.id); if (!v.guise?.length && !v.act) { if (old) { this.wearers.delete(v.id); this.sources.delete(v.id); } return; } this.wearers.set(v.id, v); for (const k of v.guise ?? []) this.get(k, v.id, again); }
  thing(v: ThingView, again: () => void): void { this.on(v.id, v.guise, () => this.things.drawn(v.id), again); }
  /** True when the plain one is not to be drawn. */
  plant(v: PlantView, again: () => void): boolean { return this.on(v.id, v.guise, plantSeat(v), again); }
  structure(v: StructureView, again: () => void): boolean { return this.on(v.id, v.guise, houseSeat(v), again); }
  private on(id: Id, key: string | undefined, seat: () => Seat | null, again: () => void): boolean { if (!key) { this.covers.drop(id); return false; } const s = this.get(key, id, again); if (!s) return false; return this.covers.put(id, key, s, seat) && this.covers.replaces(id); }
  gone(id: Id): void { this.covers.drop(id); this.wearers.delete(id); this.sources.delete(id); }
  clear(): void { this.auras.clear(); this.covers.clear(); this.noises.clear(); this.wearers.clear(); this.sources.clear(); this.waits.clear(); }
  play(e: Extract<EffectView, { kind: 'made' }>, now: number): void { const age = now - e.t, yaw = e.person ? this.people.place(e.person)?.yaw ?? 0 : 0, s = this.get(e.of, 'effect ' + e.id, () => this.auras.play(e, this.known.get(e.of) ?? null, age, yaw)); if (s) this.auras.play(e, s, age, yaw); }
  /** After people and things have moved. */
  update(dt: number, now: number, rate: number, eye: { x: number; y: number; z: number }): void {
    const l = this.list; l.length = 0;
    for (const [id, v] of this.wearers) { const sem = this.people.wearing(id) ?? (v.act ? PLAIN : null), at = sem && this.people.place(id); if (!sem || !at) continue; let s = this.sources.get(id); if (!s) { s = { id, sem, x: at.x, y: at.y, z: at.z, yaw: 0, height: 1.7, speed: 0, joint: (n, out) => this.people.joint(id, n, out) }; this.sources.set(id, s); }
      const d = Math.hypot(at.x - s.x, at.z - s.z); if (dt > 0) s.speed += (Math.min(12, d / dt) - s.speed) * Math.min(1, dt * 6); s.sem = sem; s.x = at.x; s.y = at.y; s.z = at.z; s.yaw = at.yaw; s.height = at.height; if (v.act) s.act = v.act; else delete s.act; const dead = v.posture === 'dead'; if (!dead) delete s.fell; else if (s.dead === false) s.fell = 0; else if (s.fell !== undefined) s.fell += dt; s.dead = dead; l.push(s); }
    this.covers.update(dt, eye); for (const s of this.covers.sources) l.push(s); this.auras.update(dt, now, eye, l, rate); if (rate < 4) this.noises.update(dt, eye, l);
  }
}
/** For movements that every body can do: they bring their sounds and bursts with them. */
const PLAIN: Semblance = { v: 1 };
