import type { EffectView, SpeechView, WeatherView } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { getBytes, getStream } from '../net/api.ts';
import type { Settings, Tongue } from '../settings.ts';
import { Life, type Being } from './life.ts';
import { sounding } from './played.ts';
import { Reel } from './reel.ts';
import { NOWHERE, Scape, type Around, type Season } from './scape.ts';
import { OPEN_AIR, Synth, WALL } from './synth.ts';

type Name = Extract<EffectView, { kind: 'sound' }>['sound'];
export type Footing = 'soft' | 'grass' | 'sand' | 'path' | 'stone' | 'wood' | 'snow' | 'mud' | 'water';
const SPEED = 343;
/** Voices heard at the same time. The newest always gets a place. */
const CHOIR = 3;
/** Seconds kept in hand while a voice is still being made. */
const AHEAD = 0.12;
/** Share of its loudness that a voice keeps while the visitor speaks. */
const LOWERED = 0.2;
/** Share kept by everybody but the one who is to be understood: whoever speaks to the visitor, otherwise the clearest voice. */
const BESIDE = 0.3;
/** Why a voice was given up: the visitor began to speak. */
const CUT = 'cut';
/** A sentence that could not be heard this long after it was said belongs to a moment that has passed. */
const LATE = 15_000;
/** People this close to each other take turns. */
const TOGETHER = 9;
interface Speaking { id: string; who: Id; mine: boolean; meter: AnalyserNode; data: Float32Array<ArrayBuffer>; /** How much of it reaches the ears, by distance and walls. */ reaches: number; share(k: number): void; stop(): void }
interface Asking { abort: AbortController; mine: boolean }
/** One sentence in its company, from the moment it was said until it has been heard. */
interface Turn { who: Id; to?: Id; mine: boolean; pos: Vec3; done: Promise<void>; end(): void }

function loudness(m: AnalyserNode, d: Float32Array<ArrayBuffer>): number {
  m.getFloatTimeDomainData(d);
  let sum = 0;
  for (const v of d) sum += v * v;
  return Math.min(1, Math.sqrt(sum / d.length) * 5);
}

/** How much daily work stands above the measure its pieces were made to. */
const LIFE = 1.4;
/** Everything but speech is synthesised here. Nothing sounds before the first gesture. */
export class Sound extends Synth {
  life = new Life(this);
  private scape = new Scape(this);
  private struck = -1e9;
  /** When each kind of sound was last heard, and how many came close upon each other. */
  private often = new Map<string, { at: number; n: number }>();
  private spoken = new Set<string>();
  private speaking: Speaking[] = [];
  private asking = new Map<string, Asking>();
  private attending: 0 | 1 | 2 = 0;
  private turns: Turn[] = [];
  /** A sentence that should have sounded stayed silent. */
  unheard: () => void = () => {};
  /** How far the ears reach. The Keeper listens in from above as if standing closer. */
  spread = 1;
  private generation = 0;
  private lifeIn = 0;
  private natureIn = 0;
  private wish = false;

  constructor() {
    super();
    const go = (): void => {
      this.wish = true;
      if (!this.ctx) this.build();
      if (this.ctx?.state !== 'running' && !document.hidden) void this.ctx?.resume().catch(() => {});
    };
    window.addEventListener('pointerdown', go);
    window.addEventListener('keydown', go);
    // Safari lets a finger begin a sound only when it is lifted.
    window.addEventListener('pointerup', go);
    window.addEventListener('click', go);
    // Whoever came in by a button has pressed already, and should not have to press again to hear anybody.
    if (navigator.userActivation?.hasBeenActive) go();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.silence(); void this.ctx?.suspend().catch(() => {}); } else if (this.wish) void this.ctx?.resume().catch(() => {});
    });
  }

  set(s: Settings): void {
    // At the default of the sliders every sound has the loudness it was made for, about 20 LU under a voice.
    this.levels = { master: s.muted ? 0 : s.volume, voices: s.voices, nature: s.nature / 0.8, life: s.life / 0.8 * LIFE, music: s.life / 0.8 };
    this.calm = s.calm;
    this.settle();
  }

  private build(): void {
    if (!this.raise()) return;
    // What is heard first is made first. The rest follows when it is needed.
    this.bank?.warm(['wind.open', 'wind.leaves', 'wind.pines', 'step.grass', 'step.path', 'step.soft', 'step.stone', 'step.wood', 'handle', 'door', 'hammer', 'chop', 'saw', 'thud', 'hen', 'dog', 'laugh.child', 'shout.high', 'shout.low', 'cough.low', 'cough.high']);
  }

  /** indoors is 0 under the sky to 1 behind walls. */
  update(dt: number, eye: { x: number; y: number; z: number }, forward: { x: number; y: number; z: number }, w: WeatherView, night: number, around: Around = NOWHERE, indoors = 0, running = true, season?: Season): void {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const l = c.listener, t = c.currentTime;
    if (!Number.isFinite(eye.x + eye.y + eye.z + forward.x + forward.y + forward.z)) return;
    if (l.positionX) {
      l.positionX.setTargetAtTime(eye.x, t, 0.02); l.positionY.setTargetAtTime(eye.y, t, 0.02); l.positionZ.setTargetAtTime(eye.z, t, 0.02);
      l.forwardX.setTargetAtTime(forward.x, t, 0.02); l.forwardY.setTargetAtTime(forward.y, t, 0.02); l.forwardZ.setTargetAtTime(forward.z, t, 0.02);
    } else {
      l.setPosition(eye.x, eye.y, eye.z);
      l.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0);
    }
    this.yield(this.speaking.some((s) => s.reaches > 0.12));
    this.natureIn -= dt;
    if (this.natureIn > 0) return;
    // Nature takes its time. Ten looks a second are plenty.
    const passed = 0.1 - this.natureIn; this.natureIn = 0.1;
    this.apart(() => this.scape.update(passed, eye, forward, w, { night, indoors, running }, around, season));
  }
  private failed = false;
  /** A fault in the sound must not stop the picture. It is told once. */
  private apart(f: () => void): void { try { f(); } catch (e) { if (!this.failed) { this.failed = true; console.error('sound', e); } } }
  /** Sounds of the people, animals and fires around. Ten times a second is plenty. */
  around(dt: number, eye: { x: number; y: number; z: number }, beings: () => Iterable<Being>, fires: () => Iterable<{ id: Id; pos: Vec3; power: number }>): void {
    this.lifeIn -= dt;
    if (this.lifeIn > 0 || !this.ready) return;
    this.lifeIn = 0.1;
    this.apart(() => { this.life.update(eye, beings(), new Set(this.speaking.map((s) => s.who))); this.life.burn(eye, fires()); });
  }

  step(x: number, y: number, z: number, run: boolean, on: Footing, own = false): void {
    this.sound('step.' + on, [x, y, z], { gain: (own ? 0.85 : 0.9) * (on === 'stone' || on === 'path' ? 1.5 : 1) * (run ? 1.5 : 1) * (0.75 + Math.random() * 0.25), rate: 0.93 + Math.random() * 0.14, far: 40, sure: own });
  }
  stroke(p: Vec3): void { this.sound('slosh', p, { near: 2.4, sure: true }); }
  /** The smallest answer to something done with the hands. */
  touch(p: Vec3): void { this.sound('handle', p, { gain: 0.7, sure: true }); }
  /** Marks the start and the end of listening. */
  cue(on: boolean): void { if (this.ctx && this.master && this.ready) this.tone(this.master, 'sine', on ? 440 : 523, on ? 523 : 420, this.now, 0.015, 0.11, 0.022); }

  /** Thunder after its flash, as late as the distance makes it. */
  thunder(p: Vec3, ear: { x: number; y: number; z: number }): void {
    this.struck = performance.now();
    this.play('thunder', p, 1, ear, true);
  }
  /** What a gift sounds like where it works: a breath, embers, ringing frost, a rope drawn tight, voices far off. The strong ones carry a long way. */
  gift(e: { family: 'air' | 'heat' | 'bond' | 'echo'; tier: 'bronze' | 'silver' | 'gold' | 'legendary'; pos: Vec3; target?: Vec3; durationMs: number; cold?: boolean; slip?: boolean }): void {
    const k = { bronze: 0, silver: 1, gold: 2, legendary: 3 }[e.tier], how = { near: [5, 8, 14, 32][k]!, far: [60, 120, 400, 1500][k]!, gain: 0.55 + k * 0.2, rate: [1.12, 1.04, 0.95, 0.85][k]!, sure: true }, p = e.target ?? e.pos;
    if (e.slip) this.sound('gift.slip', p, how);
    this.sound(e.family === 'heat' ? (e.cold ? 'gift.cold' : 'gift.heat') : e.family === 'echo' ? 'echo' : 'gift.' + e.family, p, how);
  }
  /** Light that comes or goes by a will: a wide open chord that swells out of nothing and hangs in the air. */
  light(p: Vec3, brief: boolean): void {
    const l = this.ctx?.listener; if (!l) return;
    const d = l.positionX ? Math.hypot(p[0] - l.positionX.value, p[2] - l.positionZ.value) : 0; if (d > 2500) return;
    this.sound('light', null, { gain: 90 / (90 + d) * (brief ? 0.75 : 1), rate: brief ? 1.12 : 1, sure: true });
  }
  /** Small things counted from one hand into another. */
  counted(p: Vec3, metal: boolean): void { this.sound(metal ? 'pieces.metal' : 'pieces.soft', p, { gain: 0.8, rate: 0.95 + Math.random() * 0.1, far: 40, sure: true }); }
  play(name: Name, p: Vec3, loudness: number, ear: { x: number; y: number; z: number }, flash = false): void {
    // The flash already carries its own thunder.
    if (name === 'thunder' && !flash && performance.now() - this.struck < 4000) return;
    this.life.hush(name, p);
    const d = Math.hypot(p[0] - ear.x, p[1] - ear.y, p[2] - ear.z), bell = name === 'bell' || name === 'bell_double', thunder = name === 'thunder';
    const how = { wait: Math.min(12, d / SPEED), gain: Math.max(0.35, Math.min(1.25, loudness)), rate: bell ? 1 : 0.95 + Math.random() * 0.1, far: thunder ? 9000 : bell ? 4000 : 500, sure: true };
    if (thunder) { this.sound(d < 700 ? 'thunder.near' : d < 2500 ? 'thunder.mid' : 'thunder.far', p, { ...how, bus: 'nature' }); return; }
    // The same call or blow over and over is heard less and less, as it is by anybody who stands beside it.
    const now = this.now, old = this.often.get(name), n = old && now - old.at < 8 ? Math.min(5, old.n + 1) : 0;
    if (old && now - old.at < 0.12) return;
    this.often.set(name, { at: now, n }); how.gain *= 0.86 ** n;
    if (bell) { for (let i = 0; i < (name === 'bell' ? 1 : 2); i++) this.sound('bell', p, { ...how, wait: how.wait + i * 1.15 }); return; }
    this.sound(name === 'cry' ? (Math.random() < 0.5 ? 'shout.high' : 'shout.low') : name, p, how);
  }

  /** How loud somebody is speaking this moment, 0 to 1. Silent people give 0. */
  level(who: Id): number {
    let top = 0;
    for (const s of this.speaking) if (s.who === who) top = Math.max(top, loudness(s.meter, s.data));
    return top;
  }
  get talkers(): Id[] { return this.speaking.map((s) => s.who); }

  /** Everybody can be heard, one can be understood. */
  private mix(): void {
    const first = this.speaking.reduce<Speaking | undefined>((a, b) => (!a || (a.mine === b.mine ? b.reaches > a.reaches * 1.3 : b.mine) ? b : a), undefined);
    for (const s of this.speaking) s.share((s === first ? 1 : BESIDE) * (this.attending ? LOWERED : 1));
  }

  /** Who has to finish before this sentence can be heard: the same speaker, whoever they talk with, and people right beside them.
   * Nobody lets the visitor wait for an answer because others are chatting. They only sink meanwhile. */
  private before(s: SpeechView, mine: boolean, me: Turn): Turn[] {
    if (mine) return this.turns.filter((q) => q !== me && (q.mine || q.who === s.speaker));
    return this.turns.filter((q) => q !== me && (q.mine || q.who === s.speaker || q.who === s.to || q.to === s.speaker || Math.hypot(q.pos[0] - s.pos[0], q.pos[2] - s.pos[2]) < TOGETHER * this.spread));
  }
  private take(s: SpeechView, isMine: boolean): Turn {
    let end = (): void => {};
    const done = new Promise<void>((ok) => { end = ok; });
    const mine: Turn = { who: s.speaker, to: s.to, mine: isMine, pos: s.pos, done, end: () => { this.turns = this.turns.filter((q) => q !== mine); end(); } };
    this.turns.push(mine);
    return mine;
  }

  /** Plays the utterance once at the speaker. lips is told how long the mouth has to move from that moment on, and again whenever that turns out different. mine: it is said to the visitor. */
  async voice(s: SpeechView, chosen: Settings['speak'], where: () => Vec3 | null, lips: (ms: number) => void, mine = false): Promise<void> {
    const as = chosen === 'own' && s.tongue ? s.tongue : chosen, plain = as === 'ru' || as === 'en', c = this.ctx, abort = new AbortController(), asked = performance.now(), age = (): number => performance.now() - asked, era = this.generation;
    if (!(s.voice || (s.live && plain)) || as === 'off' || this.spoken.has(s.id)) { lips(s.durationMs); return; }
    this.spoken.add(s.id);
    if (this.spoken.size > 400) this.spoken = new Set([...this.spoken].slice(-200));
    if (!c || c.state !== 'running') { lips(s.durationMs); return; }
    // Of the utterances still being fetched, the oldest gives way. An answer to the visitor does so last.
    if (this.asking.size >= CHOIR) { const [id, a] = [...this.asking].find(([, q]) => !q.mine) ?? [...this.asking][0]; a.abort.abort(); this.asking.delete(id); }
    const me: Asking = { abort, mine }, turn = this.take(s, mine), others = this.before(s, mine, turn);
    abort.signal.addEventListener('abort', () => turn.end());
    // Without sound the lips still move for as long as the words last, unless the visitor cut in.
    const mute = (): void => { turn.end(); lips(abort.signal.reason === CUT ? 0 : Math.max(0, s.durationMs - age())); };
    this.asking.set(s.id, me);
    const stale = (): boolean => era !== this.generation || abort.signal.aborted || document.hidden || age() > LATE;
    /** People let each other finish. */
    const free = async (): Promise<boolean> => {
      // Somebody may have begun to answer the visitor meanwhile. That goes first.
      for (let wait = others; wait.length && !stale(); wait = mine ? [] : this.turns.filter((q) => q.mine && q !== turn)) await Promise.race([Promise.all(wait.map((q) => q.done)), new Promise((ok) => { window.setTimeout(ok, Math.max(0, LATE + 50 - age())); abort.signal.addEventListener('abort', ok); })]);
      return !stale();
    };
    const tongue = plain ? as : 'own', path = `/api/voice/${encodeURIComponent(s.id)}`;
    try {
      if (s.live && plain && await this.stream(`${path}?as=${as}&stream=1`, s, as, mine, where, lips, c, abort, free, turn)) return;
      if (!s.voice || stale()) { mute(); return; }
      const ask = async (): Promise<AudioBuffer> => { const b = await c.decodeAudioData(await getBytes(path + (plain ? `?as=${as}` : ''), abort.signal)); if (b.duration < 0.15) throw new Error('empty'); return b; };
      // The translation may have been late once. The island's own words never stand in for a language somebody chose: the caption has the meaning.
      const sound = await ask().catch(async (e: unknown) => { if (!plain || stale()) throw e; await new Promise((ok) => window.setTimeout(ok, 1200)); if (stale()) throw e; return ask(); });
      if (this.asking.get(s.id) === me && !mine) this.asking.delete(s.id);
      if (!(await free())) { mute(); return; }
      const b = c.createBufferSource(), stage = this.stage(s, tongue, mine, where, c, turn, (t) => { try { b.stop(t); } catch { /* Already over. */ } lips(0); });
      if (!stage) { mute(); return; }
      b.buffer = sound;
      b.connect(stage.into);
      b.addEventListener('ended', stage.over, { once: true });
      b.start();
      this.count(b);
      lips(sound.duration * 1000);
    } catch { if (!abort.signal.aborted && era === this.generation) this.unheard(); mute(); } finally { if (this.asking.get(s.id) === me) this.asking.delete(s.id); }
  }

  /** Plays a voice while it is still being made. false when there is no such sound and the finished one has to be asked for. */
  private async stream(path: string, s: SpeechView, as: Tongue, mine: boolean, where: () => Vec3 | null, lips: (ms: number) => void, c: AudioContext, abort: AbortController, free: () => Promise<boolean>, turn: Turn): Promise<boolean> {
    const reel = new Reel(c.sampleRate);
    let read: ReadableStreamDefaultReader<Uint8Array>, first: Float32Array<ArrayBuffer>;
    try {
      const res = await getStream(path, abort.signal);
      if (!res.body || !/^audio\/pcm\b/i.test(res.headers.get('content-type') ?? '')) { void res.body?.cancel().catch(() => {}); return false; }
      read = res.body.getReader();
      do { const r = await read.read(); if (r.done) return false; first = reel.feed(r.value); } while (!first.length);
    } catch { return false; }
    if (!(await free())) { abort.abort(); return false; }
    const parts = new Set<AudioBufferSourceNode>();
    const stage = this.stage(s, as, mine, where, c, turn, (t) => { abort.abort(); for (const b of parts) b.stop(t); lips(0); });
    if (!stage) { abort.abort(); return false; }
    this.asking.delete(s.id);
    this.live++;
    // Counted in whole samples, so that the pieces meet exactly.
    let frame = 0, whole = false, lipsEnd = c.currentTime + s.durationMs / 1000;
    const left = (): number => frame / c.sampleRate - c.currentTime;
    const finish = (): void => { if (whole && !parts.size) { this.live--; stage.over(); } };
    const add = (d: Float32Array<ArrayBuffer>): void => {
      if (!d.length || abort.signal.aborted) return;
      if (left() < 0.005) frame = Math.ceil((c.currentTime + AHEAD) * c.sampleRate);
      const b = c.createBufferSource(), sound = c.createBuffer(1, d.length, c.sampleRate);
      sound.copyToChannel(d, 0);
      b.buffer = sound;
      b.connect(stage.into);
      parts.add(b);
      b.addEventListener('ended', () => { b.disconnect(); parts.delete(b); finish(); }, { once: true });
      b.start(frame / c.sampleRate);
      frame += d.length;
      if (c.currentTime + left() > lipsEnd) { lipsEnd = c.currentTime + left() + 0.3; lips((left() + 0.3) * 1000); }
    };
    lips(s.durationMs);
    add(first);
    void (async () => {
      try { for (let r = await read.read(); !r.done; r = await read.read()) add(reel.feed(r.value)); add(reel.end()); } catch { /* The rest is lost. The caption has all of it. */ }
      whole = true;
      // Only now is the true length known.
      if (!abort.signal.aborted) lips(Math.max(0, left()) * 1000);
      finish();
    })();
    return true;
  }

  /** The place of a voice in the world. cut ends its sound at a moment on the clock of the ears. */
  private stage(s: SpeechView, as: 'own' | Tongue, mine: boolean, where: () => Vec3 | null, c: AudioContext, turn: Turn, cut: (t: number) => void): { into: AudioNode; over: () => void } | null {
    for (const old of this.speaking.filter((x) => x.who === s.speaker)) old.stop();
    // The voice that matters least gives way.
    while (this.speaking.length >= CHOIR) this.speaking.reduce((a, b) => (a.mine === b.mine ? a.reaches <= b.reaches : b.mine) ? a : b).stop();
    const reach = s.loudness === 'whisper' ? 1.1 : s.loudness === 'shout' ? 9 : 3.2, n = this.spot(where() ?? s.pos, reach * this.spread, 400, true);
    if (!n || !this.buses) return null;
    const into = c.createGain(), g = c.createGain(), meter = c.createAnalyser(), wall = c.createBiquadFilter(), through = c.createGain(), full = s.loudness === 'whisper' ? 0.5 : 1;
    // The first syllable is not faded in.
    g.gain.value = full * (this.attending ? LOWERED : 1);
    meter.fftSize = 512;
    wall.type = 'lowpass';
    into.connect(g).connect(n).connect(wall).connect(through).connect(this.buses.voices);
    into.connect(meter);
    // Either of them may walk, also through a door.
    const place = (over: number): void => {
      const q = where() ?? s.pos, shut = this.behind(q), t = c.currentTime, l = c.listener, near = n.refDistance = reach * this.spread;
      n.positionX.value = q[0]; n.positionY.value = q[1]; n.positionZ.value = q[2];
      if (over) { wall.frequency.setTargetAtTime(shut ? WALL.pitch : OPEN_AIR, t, over); through.gain.setTargetAtTime(shut ? WALL.loud : 1, t, over); } else { wall.frequency.value = shut ? WALL.pitch : OPEN_AIR; through.gain.value = shut ? WALL.loud : 1; }
      const far = l.positionX ? Math.hypot(q[0] - l.positionX.value, q[1] - l.positionY.value, q[2] - l.positionZ.value) : near;
      me.reaches = full * (shut ? WALL.loud * 0.6 : 1) * near / (near + 1.1 * Math.max(0, far - near));
    };
    const silent = sounding(s.id, as);
    const over = (): void => { if (!this.speaking.includes(me)) return; silent(); turn.end(); window.clearInterval(timer); this.speaking = this.speaking.filter((x) => x !== me); this.mix(); window.setTimeout(() => { for (const x of [into, g, n, wall, through, meter]) x.disconnect(); }, 200); };
    const me: Speaking = {
      id: s.id, who: s.speaker, mine, meter, data: new Float32Array(meter.fftSize), reaches: 1,
      share: (k) => g.gain.setTargetAtTime(full * k, c.currentTime, k < 1 ? 0.05 : 0.12),
      stop: () => { over(); g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.03); cut(c.currentTime + 0.15); },
    };
    place(0);
    const timer = window.setInterval(() => { place(0.06); this.mix(); }, 100);
    this.speaking.push(me);
    this.mix();
    return { into, over };
  }

  /** 1: the visitor may be about to speak, so voices sink. 2: they speak, so whoever was talking to them stops. 0: they are done. */
  attend(n: 0 | 1 | 2): void {
    if (this.attending === n) return;
    this.attending = n;
    if (n === 2) {
      for (const x of this.speaking.filter((q) => q.mine)) x.stop();
      for (const [id, a] of this.asking) if (a.mine) { a.abort.abort(CUT); this.asking.delete(id); }
    }
    this.mix();
  }

  /** Ends every sentence that is still being said or fetched. */
  silence(): void {
    this.generation++;
    for (const a of this.asking.values()) a.abort.abort();
    this.asking.clear();
    for (const q of [...this.turns]) q.end();
    for (const s of [...this.speaking]) s.stop();
  }
  /** A new view must not finish sentences from the old one. */
  forget(): void { this.silence(); this.spoken.clear(); this.life.clear(); this.scape.clear(); }
}