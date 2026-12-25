import type { Anim, PersonView, SpeechView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { beastOf } from '../../../shared/beasts.ts';
import type { Size } from './materials.ts';
import type { Synth } from './synth.ts';

/** What the ears need to know about a body: how it moves and where, nothing else. */
export interface Being { id: Id; pos: Vec3; anim: Anim; stage: PersonView['stage']; kind?: PersonView['nonhuman']; /** Which kind of creature of the wild or the deep, and how high it stands. */ beast?: string; tall?: number; lower: boolean; /** How badly they cough, 0 to 1, and the seconds until the next one. */ cough?: { bad: number; soon: number } }

const REACH = 30;
/** Workers whose strokes are followed one by one. Of the rest nobody hears more than that there are people. */
const HANDS = 3;
/** Closer than this somebody's work is heard as it is seen. Further off it comes and goes. */
const BESIDE = 7;
/** A cough does not carry as far as work does. It is told to the ears this long before it comes, and begins a little before the body is bent the furthest. */
const COUGH_REACH = 18, AHEAD = 0.25, FIRST = 0.05;
const r = (a: number, b: number): number => a + Math.random() * (b - a);
const seed = (id: string): number => { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h; };
const small = (b: Being): boolean => b.stage === 'child' || b.stage === 'infant';
const size = (b: Being): Size => (small(b) ? 'child' : b.lower ? 'low' : 'high');
/** The same body always sounds a little higher or lower than others of its size. */
const own = (b: Being): number => (b.stage === 'infant' ? 1.18 : b.stage === 'youth' ? 1.07 : b.stage === 'elder' ? 0.95 : 1) * (0.93 + (seed(b.id) % 15) / 100);
/** Speaking pitch of a body, for the tunes of those who sing. */
const pitch = (b: Being): number => (b.stage === 'infant' ? 430 : b.stage === 'child' ? 320 : b.stage === 'youth' ? 235 : b.lower ? 125 : 205) * (0.92 + (seed(b.id) % 17) / 100);
const FIVE = [0, 2, 4, 7, 9, 12, 14];
const VOWELS = [[640, 1150], [420, 1900], [380, 820], [520, 1400]] as const;

/** Each person keeps a few tunes of their own. The same person hums the same thing again tomorrow. */
function tune(id: Id, verse: number): { step: number; beats: number }[] {
  let k = (seed(id) ^ (verse % 3) * 2654435761) >>> 0;
  const next = (): number => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; };
  let at = 2;
  return Array.from({ length: 8 }, (_, i) => { at = Math.max(0, Math.min(6, at + Math.round((next() - 0.5) * 4))); return { step: i === 7 ? 0 : FIVE[at], beats: i === 7 ? 3 : next() < 0.3 ? 2 : 1 }; });
}

/** What a body does, as a sound: which material, how long until the next one, how loud. hand: a steady stroke of work. */
interface Doing { of: string | ((b: Being) => string); wait: [number, number]; gain?: number; hand?: boolean; /** Metres from which it is not heard any more. */ reach?: number; /** One single movement, and the seconds from its beginning to its sound. */ once?: number }
const DOING: Partial<Record<Anim, Doing>> = {
  saw: { of: 'saw', wait: [0.92, 0.92], hand: true }, chop: { of: 'chop', wait: [1.3, 1.6], hand: true }, hammer: { of: 'hammer', wait: [0.62, 0.72], hand: true },
  weave: { of: 'weave', wait: [1.25, 1.25], hand: true }, sweep: { of: 'sweep', wait: [0.9, 1.1], hand: true }, dig: { of: 'dig', wait: [1.7, 2.1], hand: true }, hoe: { of: 'earth', wait: [1.1, 1.4], hand: true },
  plant: { of: 'earth', wait: [2.2, 4], gain: 0.6 }, harvest: { of: 'stalks', wait: [1.2, 2.2], hand: true }, knead: { of: 'dough', wait: [1, 1.3], hand: true, reach: 9 }, wash: { of: 'slosh', wait: [1.2, 2.2], gain: 0.7, reach: 14 },
  pour: { of: 'pour', wait: [1.6, 2.6], reach: 10 }, cook: { of: 'cook', wait: [2, 4.5], reach: 9 }, bind: { of: 'cloth', wait: [1.5, 3], reach: 7 }, write: { of: 'pen', wait: [1.2, 3], reach: 5 }, read: { of: 'page', wait: [20, 45], reach: 7 },
  type: { of: 'keys', wait: [1.1, 2.8], reach: 9 }, eat: { of: 'bowl', wait: [4, 10], gain: 0.7, reach: 9 }, row: { of: 'slosh', wait: [2, 2.5] }, fish: { of: 'drip', wait: [8, 22] }, swim: { of: 'slosh', wait: [1.2, 1.7] },
  dance: { of: 'step.soft', wait: [0.5, 0.5], hand: true, reach: 14 }, skip: { of: 'step.soft', wait: [0.46, 0.46], hand: true, reach: 12 },
  play: { of: (b) => (small(b) && Math.random() < 0.6 ? 'babble' : 'laugh.' + size(b)), wait: [5, 14], gain: 0.8 }, toss: { of: 'handle', wait: [1.5, 2.2], gain: 0.5 }, sit_play: { of: (b) => (Math.random() < 0.6 ? 'bowl' : small(b) ? 'babble' : 'handle'), wait: [3, 9], gain: 0.5, reach: 14 },
  crawl: { of: 'babble', wait: [6, 15], gain: 0.8 }, laugh: { of: (b) => 'laugh.' + size(b), wait: [2.5, 6] },
  // One stroke, one rush of air. What it meets is the server's to tell.
  swing: { of: 'whoosh', wait: [0, 0], once: 0.1 }, thrust: { of: 'whoosh', wait: [0, 0], once: 0.12, gain: 0.7 }, shoot: { of: 'creak', wait: [0, 0], once: 0.05, gain: 0.4 },
  cut_high: { of: 'whoosh', wait: [0, 0], once: 0.12 }, cut_low: { of: 'whoosh', wait: [0, 0], once: 0.12 }, cut_side: { of: 'whoosh', wait: [0, 0], once: 0.12 }, cut_rise: { of: 'whoosh', wait: [0, 0], once: 0.12 }, turn_cut: { of: 'whoosh', wait: [0, 0], once: 0.16 }, lunge: { of: 'whoosh', wait: [0, 0], once: 0.12, gain: 0.7 },
  brandish: { of: (b) => 'shout.' + size(b), wait: [3.5, 7], gain: 0.8 },
  // Kept soft: grief is a cue, not a spectacle.
  cry: { of: (b) => 'weep.' + size(b), wait: [3, 7] }, mourn: { of: (b) => 'weep.' + size(b), wait: [9, 20], gain: 0.4, reach: 12 }, sleep: { of: 'breath', wait: [3.5, 4.3], reach: 3 },
};
/** How long a whole herd of one kind is quiet after one of them called. */
const HERD: Partial<Record<NonNullable<PersonView['nonhuman']>, [number, number]>> = { hen: [9, 26], goat: [25, 70], cat: [70, 200], dog: [28, 95], warden: [10, 22], monster: [8, 18], creature: [10, 24] };
/** Work the server already sounds at its true moments. */
const TOLD: Partial<Record<Anim, string>> = { saw: 'saw', chop: 'chop', hammer: 'hammer', swim: 'splash' };

/** Everyday sounds of whoever is near, made from what their bodies are seen doing. */
export class Life {
  private s: Synth;
  private due = new Map<Id, { at: number; anim: string; n: number; /** Strokes until a rest. */ left: number }>();
  private herds = new Map<string, number>();
  private told: { name: string; pos: Vec3; until: number }[] = [];
  /** The moment of the last cough of each that is on its way to the ears or was heard. */
  private coughed = new Map<Id, number>();
  private fires = new Map<Id, NonNullable<ReturnType<Synth['bed']>>>();
  /** Before this moment nothing else small begins. */
  private next = 0;
  /** Laughter, babble and weeping of a whole crowd take turns. */
  private wordless = 0;
  /** Somebody whose music comes from elsewhere. For them nothing is sung here. */
  tuned: (b: Being) => boolean = () => false;
  constructor(s: Synth) { this.s = s; }

  clear(): void { this.due.clear(); this.coughed.clear(); this.herds.clear(); this.told = []; for (const f of this.fires.values()) f.stop(); this.fires.clear(); }
  /** A sound of the server's own arrived. The everyday version of the same work keeps quiet for a while. */
  hush(name: string, pos: Vec3): void { this.told.push({ name, pos, until: this.s.now + 6 }); if (this.told.length > 24) this.told.shift(); }

  update(eye: { x: number; y: number; z: number }, beings: Iterable<Being>, quiet: ReadonlySet<Id>): void {
    const s = this.s, t = s.now;
    if (!s.ready) return;
    this.told = this.told.filter((x) => x.until > t);
    const near: { b: Being; d: number }[] = [], herd = new Map<string, Being[]>(), calm = s.calm ? 1.8 : 1;
    for (const b of beings) {
      const d = Math.hypot(b.pos[0] - eye.x, b.pos[1] - eye.y, b.pos[2] - eye.z);
      if (d < COUGH_REACH && b.cough && !quiet.has(b.id)) this.cough(b, t);
      if (d > REACH) continue;
      if (b.kind) { const call = beastOf({ kind: b.beast })?.call, k = call ? 'call.' + call : HERD[b.kind] ? b.kind : null; if (k) { const l = herd.get(k); if (l) l.push(b); else herd.set(k, [b]); } } else if ((DOING[b.anim] && d < (DOING[b.anim]!.reach ?? REACH)) || ((b.anim === 'sing' || b.anim === 'flute') && !this.tuned(b))) near.push({ b, d });
    }
    for (const [id, at] of this.coughed) if (t - at > 20) this.coughed.delete(id);
    this.call(herd, t, calm);
    near.sort((a, b) => a.d - b.d);
    const seen = new Set<Id>(); let hands = 0;
    for (const { b, d } of near) {
      const q = DOING[b.anim]; if (q?.hand && ++hands > HANDS) continue;
      seen.add(b.id);
      const was = this.due.get(b.id);
      // A newcomer begins at a moment of their own, or a whole workshop would hammer in step.
      if (!was || was.anim !== b.anim) { this.due.set(b.id, { at: t + (q?.once ?? r(0.05, q ? q.wait[1] : 1)), anim: b.anim, n: seed(b.id) % 5, left: 4 + Math.floor(r(0, 9)) }); continue; }
      if (t < was.at || quiet.has(b.id)) continue;
      if (!q) { was.at = t + this.music(b, was.n++); continue; }
      const told = TOLD[b.anim];
      if (told && this.told.some((x) => x.name === told && Math.hypot(x.pos[0] - b.pos[0], x.pos[2] - b.pos[2]) < 5)) { was.at = t + 1; continue; }
      if (t < this.next && q.once === undefined) { was.at = this.next + r(0, 0.1); continue; }
      const of = typeof q.of === 'string' ? q.of : q.of(b);
      if (/^(laugh|weep|babble)/.test(of)) { if (t < this.wordless) { was.at = this.wordless + r(0, 4); continue; } this.wordless = t + r(6, 14) * calm; }
      this.next = t + (q.hand ? 0.12 : 0.3);
      s.sound(of, [b.pos[0], b.pos[1] + (small(b) ? 0.7 : 1.1), b.pos[2]], { gain: (q.gain ?? 1) * r(0.75, 1), rate: (typeof q.of === 'string' ? 1 : own(b)) * r(0.96, 1.04), sure: q.once !== undefined });
      was.at = q.once !== undefined ? 1e12 : t + r(q.wait[0], q.wait[1]) * (q.hand ? 1 : calm);
      // From further off work comes and goes, as hands rest and the wind turns.
      if (q.hand && d > BESIDE && --was.left <= 0) { was.left = 5 + Math.floor(r(0, 9)); was.at = t + r(6, 18) * calm; }
    }
    for (const id of this.due.keys()) if (!seen.has(id)) this.due.delete(id);
  }
  /** A yard full of animals is mostly quiet. One of them calls, and then for a while none does. */
  private call(herd: Map<string, Being[]>, t: number, calm: number): void {
    for (const [k, list] of herd) {
      const wait = k.startsWith('call.') ? ([9, 24] as const) : HERD[k as keyof typeof HERD]!, due = this.herds.get(k);
      if (due === undefined) { this.herds.set(k, t + r(1, wait[1])); continue; }
      if (t < due || t < this.next) continue;
      const b = list[Math.floor(Math.random() * list.length)]!, tall = Math.max(0.5, Math.min(3, b.tall ?? 1));
      this.next = t + 0.8; this.herds.set(k, t + r(wait[0], wait[1]) * calm);
      this.s.sound(k, [b.pos[0], b.pos[1] + 0.4, b.pos[2]], { gain: r(0.6, 1), rate: k.startsWith('call.') ? Math.max(0.75, Math.min(1.2, tall ** -0.12)) * r(0.96, 1.04) : own(b) * r(0.96, 1.05), ...(b.beast ? { near: 3 + 2 * tall } : {}) });
    }
  }
  private cough(b: Being, t: number): void {
    const at = t + b.cough!.soon - FIRST;
    if (b.cough!.soon > AHEAD || at < (this.coughed.get(b.id) ?? 0) + 0.3) return;
    this.coughed.set(b.id, at);
    this.s.sound('cough.' + size(b), [b.pos[0], b.pos[1] + (small(b) ? 0.8 : 1.4), b.pos[2]], { wait: Math.max(0, at - t - 0.01), gain: (0.4 + 0.5 * Math.min(1, b.cough!.bad)) * (b.stage === 'infant' ? 0.5 : 1), rate: own(b) * r(0.96, 1.04), near: 2 });
  }
  /** A tune hummed or piped for as long as nothing better plays it. Gives the seconds until the next one. */
  private music(b: Being, n: number): number {
    const s = this.s, o = s.at([b.pos[0], b.pos[1] + 1.2, b.pos[2]], 4, 'music'), t = s.now + 0.02, pipe = b.anim === 'flute'; if (!o) return 2;
    const beat = pipe ? 0.4 : 0.46, base = pitch(b) * (b.lower ? 1.3 : 1.15); let at = t;
    for (const [i, q] of tune(pipe ? b.id + 'f' : b.id, n).entries()) {
      const l = q.beats * beat;
      if (pipe) { const f = 392 * 2 ** (q.step / 12); s.tone(o, 'sine', f, f * 1.001, at, 0.06, l * 0.4, 0.035, l * 0.5); s.tone(o, 'sine', f * 2, f * 2, at, 0.07, l * 0.35, 0.004, l * 0.45); } else s.hum(o, base * 2 ** (q.step / 12), at, l * 0.94, 0.05, VOWELS[(i + seed(b.id)) % 4]);
      at += l;
    }
    return at - t + r(2, 6);
  }

  /** The two nearest fires breathe and crackle where they burn. */
  burn(eye: { x: number; y: number; z: number }, fires: Iterable<{ id: Id; pos: Vec3; power: number }>): void {
    const s = this.s; if (!s.ready) return;
    const near = [...fires].map((f) => ({ f, d: Math.hypot(f.pos[0] - eye.x, f.pos[1] - eye.y, f.pos[2] - eye.z) })).filter((x) => x.d < 16).sort((a, b) => a.d - b.d).slice(0, 2), seen = new Set(near.map((x) => x.f.id));
    for (const { f } of near) {
      let had = this.fires.get(f.id);
      if (!had) { const at = s.at([f.pos[0], f.pos[1] + 0.3, f.pos[2]], 2, 'nature', 60), bed = at && s.bed('fire', at); if (!bed) { at?.disconnect(); continue; } this.fires.set(f.id, bed); had = bed; }
      had.gain.setTargetAtTime(0.35 + 0.65 * Math.min(1, f.power), s.now, 0.6);
    }
    for (const [id, f] of this.fires) if (!seen.has(id)) { f.stop(); this.fires.delete(id); }
  }
}
export type Loud = SpeechView['loudness'];
