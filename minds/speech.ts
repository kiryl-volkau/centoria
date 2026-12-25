import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import type { LanguageSpec } from '../shared/language.ts';
import type { Minds, VoiceSpec } from '../shared/mind.ts';
import { createListener, isWav, type ListenLack } from './listen/listener.ts';
import { createLiveVoice, type LiveLack } from './live/live.ts';
import { compiled, run, talker, type Talker } from './native.ts';
import { writePrivate } from './store.ts';
import { coloured, dice, inhaled, pitchOf, revoiced, trimmed, type Way } from './voice/throat.ts';

const SAY = '/usr/bin/say';
const CACHE_BYTES = 64 * 1024 * 1024;
/** A sentence takes a few tenths of a second. */
const AT_ONCE = 2;
const MAX_WAITING = 6;
const MAX_CHARS = 600;
/** Local voices whose spelling is close to one letter, one sound. */
const OPEN_LOCALES = ['it_IT', 'es_ES', 'fi_FI', 'id_ID', 'es_MX'];
const CLOSED_LOCALES = ['pl_PL', 'cs_CZ', 'sk_SK', 'de_DE', 'hr_HR', 'nl_NL'];
const LOWER = /^(?:Eddy|Reed|Rocko|Grandpa|Ralph|Fred|Daniel|Rishi|Aman|Yuri|Oliver|Alex|Tom|Lee|Jorge|Juan|Luca|Markus|Yannick|Krzysztof|Xander|Onni)\b/;
const NOVELTY = /^(?:Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/;

/** Ordinary speech needs a voice of the language itself, whatever its country. */
const PLAIN = { en: /^en_/, ru: /^ru_/ };
/** Recorded voices sound like people. The small synthetic ones only fill up the choice, the oldest are left out. */
const SYNTHETIC = /^(?:Eddy|Flo|Reed|Rocko|Sandy|Shelley|Grandma|Grandpa)\b/;
const ROBOTIC = /^(?:Fred|Ralph|Junior|Kathy)\b/;

interface Voice { name: string; locale: string; id?: string; /** As the system says: 1 a man, 2 a woman, 0 unsaid. */ gender?: number; /** 1 small, 2 enhanced, 3 premium. */ quality?: number }
const isLow = (v: Voice): boolean => (v.gender ? v.gender === 1 : LOWER.test(v.name));
interface Waiting { start: () => void; drop: () => void }
type Loudness = 'whisper' | 'normal' | 'shout';

function hash(...parts: (string | number)[]): number {
  return createHash('sha256').update(JSON.stringify(parts)).digest().readUInt32BE(0);
}


/** Mono 16-bit samples. The system command writes extra padding chunks before the sound. */
function samplesOf(wav: Buffer): { rate: number; samples: Int16Array } {
  if (!isWav(wav)) throw new Error('Not a WAV file');
  let rate = 0;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString('latin1', at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === 'fmt ') rate = wav.readUInt32LE(at + 12);
    if (id === 'data') {
      const bytes = wav.subarray(at + 8, Math.min(wav.length, at + 8 + size));
      const samples = new Int16Array(bytes.length >> 1);
      for (let i = 0; i < samples.length; i++) samples[i] = bytes.readInt16LE(i * 2);
      return { rate, samples };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error('No sound in the file');
}

function wavOf(samples: Int16Array, rate: number): Buffer {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write('RIFF', 0, 'latin1');
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write('WAVEfmt ', 8, 'latin1');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36, 'latin1');
  out.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) out.writeInt16LE(samples[i]!, 44 + i * 2);
  return out;
}

const LEVEL: Record<Loudness, number> = { whisper: 0.035, normal: 0.11, shout: 0.25 };
/** Installed voices differ a lot in loudness. Distance is the page's business, so everybody starts equal. */
function level(samples: Int16Array, loudness: Loudness, db: number): void {
  let sum = 0;
  let peak = 1;
  for (const x of samples) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
  const rms = Math.sqrt(sum / Math.max(1, samples.length)) / 32768;
  if (rms < 1e-5) return;
  const want = LEVEL[loudness] * 10 ** (db / 20) * 32768, soft = (x: number): number => (Math.abs(x) < 16_000 ? x : Math.sign(x) * (16_000 + 15_500 * Math.tanh((Math.abs(x) - 16_000) / 15_500)));
  let gain = want / (rms * 32768);
  // Loud speech is dense. Its highest peaks give way a little, so that it does not end up quieter than calm words.
  for (let k = 0; k < 4 && gain * peak > 16_000; k++) { let s = 0; for (const x of samples) s += soft(x * gain) ** 2; gain *= Math.min(1.4, want / Math.sqrt(s / samples.length)); }
  for (let i = 0; i < samples.length; i++) samples[i] = Math.round(soft(samples[i]! * gain));
}

/** Square brackets would be read as commands by the synthesizer. */
const speakable = (surface: string, plain = false): string => {
  const text = surface.replace(/[^\p{L}\p{M}\p{N}\s.,;:!?'’-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  // An island word in capitals would be spelled out letter by letter.
  return plain ? text : text.toLowerCase();
};

const bounded = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.min(1.5, Math.max(0.65, n)) : 1);

/** What stands in the way of being heard or understood, for the page to say in words. */
export type Lack = ListenLack | LiveLack | 'voices_none' | 'voice_failed' | 'voice_en' | 'voice_ru';
export interface SpeechApi { lacks(): Lack[] }
export interface Speech { api: Minds['speech'] & SpeechApi; close(): Promise<void> }

/** How somebody feels, as far as it can be heard. */
export type Mood = 'neutral' | 'glad' | 'sad' | 'angry' | 'afraid' | 'pain' | 'tired';
/** effort: how much further than across a table the words have to carry, 0 to 1. */
export interface Manner { mood?: Mood; effort?: number }
/** What a feeling adds: semitones, how lively the melody is, pace, decibels, air, unevenness, a tremble and the length of pauses. */
interface Tint { up: number; range: number; pace: number; db: number; air: number; rough: number; shake: number; rest: number }
const TINT: Record<Mood, Tint> = {
  neutral: { up: 0, range: 1, pace: 1, db: 0, air: 0, rough: 0, shake: 0, rest: 1 },
  glad: { up: 1.2, range: 1.3, pace: 1.04, db: 1, air: 0, rough: 0, shake: 0, rest: 0.85 },
  sad: { up: -1.2, range: 0.65, pace: 0.87, db: -3, air: 0.1, rough: 0.15, shake: 0.08, rest: 1.5 },
  angry: { up: 1.6, range: 1.35, pace: 1.08, db: 3.5, air: 0, rough: 0.35, shake: 0, rest: 0.7 },
  afraid: { up: 3, range: 0.9, pace: 1.14, db: 0, air: 0.14, rough: 0.35, shake: 0.35, rest: 0.6 },
  pain: { up: 1.8, range: 1.15, pace: 0.86, db: -1, air: 0.16, rough: 0.7, shake: 0.28, rest: 1.7 },
  tired: { up: -1, range: 0.7, pace: 0.89, db: -2.5, air: 0.1, rough: 0.25, shake: 0, rest: 1.4 },
};
/** How a person sounds: the beat of the cords in hertz, the length of the throat against that of the voice used, and the pace. */
interface Body { pitch: number; throat: number; pace: number }
/** Where a person lies within their kind stays the same from the cradle to old age, so that a voice can be recognised. */
function bodyOf(v: VoiceSpec, loudness: Loudness, deep: boolean, how: Manner): Body {
  const low = v.lower && v.stage !== 'child', from = v.lower ? 0.78 : 1.02, place = Math.min(1, Math.max(0, (bounded(v.pitch) - from) / 0.24)), own = 0.95 + (hash('throat', v.seed) % 1000) / 10_000, tint = TINT[how.mood ?? 'neutral'], effort = how.effort ?? 0;
  const pitch = v.stage === 'child' ? 262 * 2 ** (place * 0.25) : (low ? 100 : 180) * 2 ** (place * 0.5) * (v.stage === 'youth' ? (low ? 1.14 : 1.08) : v.stage === 'elder' ? (low ? 1.08 : 0.9) : 1);
  // Measured with the recognition of the system: a woman's voice made longer than this, or shorter than a child's, loses words.
  const size = (v.stage === 'child' ? 1.12 : (low ? (deep ? 0.85 : 0.91) : 1) * (v.stage === 'youth' ? 1.04 : 1)) * (low ? 1 : 0.5 + 0.5 * bounded(v.throat ?? 1)) * (low ? bounded(v.throat ?? 1) : 1);
  return { pitch: bounded(v.tone ?? 1) * pitch * 2 ** ((tint.up + effort * 2.5 + (loudness === 'shout' ? 4.5 : 0)) / 12), throat: size * own / (deep ? 0.85 : 1), pace: bounded(v.pace) * tint.pace * (1 - effort * 0.06) * (v.stage === 'elder' ? 0.9 : 1) * (loudness === 'normal' ? 1 : 0.9) };
}
/** Habits of speaking that belong to one person for life: a flat or a singing way, short or long pauses, a clear or a husky sound, a mouth of their own. */
function habitsOf(v: VoiceSpec, loudness: Loudness, how: Manner): { way: Omit<Way, 'pitch' | 'seed'>; rest: number; db: number; hills: { hz: number; db: number; wide: number }[] } {
  const own = (k: string): number => (hash('habit', k, v.seed) % 10_000) / 10_000, tint = TINT[how.mood ?? 'neutral'], effort = how.effort ?? 0, old = v.stage === 'elder', small = v.stage === 'child', shout = loudness === 'shout';
  return {
    way: {
      range: (0.75 + 0.6 * own('range')) * tint.range * (small ? 1.2 : 1), sway: (0.5 + 0.9 * own('sway')) * (0.5 + 0.5 * tint.range) * (small ? 1.3 : 1), rubato: 0.05 + 0.07 * own('rubato'),
      rough: Math.min(0.7, 0.1 + 0.2 * own('rough') ** 2 + tint.rough + (old ? 0.12 : 0)), breath: loudness === 'whisper' ? 1 : Math.min(0.5, 0.02 + 0.12 * own('air') ** 2 + tint.air + (old ? 0.05 : 0)),
      tremble: { hz: how.mood === 'afraid' ? 7.5 : 4.6 + own('tremble'), semitones: tint.shake + (old ? 0.12 + 0.25 * own('shake') : 0) },
    },
    rest: (0.75 + 0.75 * own('rest')) * tint.rest * (old ? 1.15 : 1), db: tint.db + effort * 4,
    hills: [
      { hz: 450 + 450 * own('chest'), db: 6 * own('chest db') - 3, wide: 1.1 }, { hz: 1100 + 1100 * own('mouth'), db: 8 * own('mouth db') - 4, wide: 1.3 }, { hz: 2500 + 1300 * own('teeth'), db: 9 * own('teeth db') - 4.5 + effort * 3 + (shout ? 5 : 0), wide: 1 },
      ...(shout ? [{ hz: 1500, db: 4, wide: 0.8 }] : []), ...(loudness === 'whisper' ? [{ hz: 220, db: -12, wide: 0.6 }] : []),
    ],
  };
}
/** Sentences are said one by one, so that nobody runs through a full stop. */
const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?…])\s+/u).filter((x) => /[\p{L}\p{N}]/u.test(x));
/** Everybody draws among the voices by themselves, so a voice that is added or removed changes few people. */
function draw(from: Voice[], seed: number, weight: (v: Voice) => number = () => 1): Voice | undefined {
  const score = (v: Voice): number => ((hash('voice', seed, v.name) + 1) / 4_294_967_297) ** (1 / weight(v));
  return from.reduce<Voice | undefined>((a, b) => (a && score(a) >= score(b) ? a : b), undefined);
}

export function createSpeech(options: { stateDir: string; voicePath?: string; languages(): LanguageSpec[]; log(line: string): void }): Speech {
  const cacheDir = join(options.stateDir, 'speech');
  const canSay = process.platform === 'darwin' && existsSync(SAY);
  const listener = createListener(options);
  const live = createLiveVoice({ log: options.log, ...(options.voicePath ? { path: options.voicePath } : {}) });
  let voices: Promise<Voice[]> | undefined;
  /** Newest last. It is spoken first: what was just said matters more than what somebody said a while ago far away. */
  const waiting: Waiting[] = [];
  const making = new Map<string, Promise<Buffer | null>>();
  let speaker: Talker | undefined;
  /** Known a moment after the start. */
  let installed: Voice[] | undefined;
  let active = 0;
  let closed = false;
  let broken = '';

  function next(): void {
    while (active < AT_ONCE && waiting.length) waiting.pop()!.start();
  }
  function lane<T>(work: () => Promise<T | null>): Promise<T | null> {
    return new Promise((resolve) => {
      waiting.push({
        drop: () => resolve(null),
        start: () => {
          active++;
          (closed ? Promise.resolve(null) : work()).then(resolve, () => resolve(null)).finally(() => { active--; next(); });
        },
      });
      while (waiting.length > MAX_WAITING) waiting.shift()!.drop();
      next();
    });
  }

  async function listVoices(): Promise<Voice[]> {
    // A program that stays open speaks within a few tenths of a second. The system command needs one or two seconds each time.
    try {
      const program = await compiled(new URL('./voice/speak.swift', import.meta.url), options.stateDir, 'speak');
      const all = JSON.parse(await run(program, ['--voices'], 15_000)) as Voice[];
      if (all.length) {
        speaker ??= talker(program);
        // Of a voice that is there in several sizes only the best one speaks.
        const best = (v: Voice): number => Math.max(...all.filter((x) => x.locale === v.locale && x.name.replace(/ \(.*/, '') === v.name.replace(/ \(.*/, '')).map((x) => x.quality ?? 1));
        return all.filter((v) => !NOVELTY.test(v.name) && (v.quality ?? 1) === best(v));
      }
    } catch { /* The system command still works. */ }
    const text = await run(SAY, ['-v', '?'], 10_000);
    return text.split('\n').flatMap((line) => {
      const m = /^(.+?)\s+([a-z]{2,3}_[A-Z0-9]{2,3})\s+#/.exec(line);
      return m && !NOVELTY.test(m[1]!) ? [{ name: m[1]!, locale: m[2]! }] : [];
    });
  }

  /** The age plays no part in the choice. It changes the sound of a voice, not whose it is. Only a boy's voice breaks. */
  const deepOf = (v: VoiceSpec): boolean => v.lower && v.stage !== 'child';
  function plainVoice(from: Voice[], tongue: 'en' | 'ru', voice: VoiceSpec): Voice | undefined {
    const local = from.filter((v) => PLAIN[tongue].test(v.locale));
    // A recorded voice sounds like somebody. One made up from formulas only speaks where there is no other.
    const human = local.filter((v) => !SYNTHETIC.test(v.name) && !ROBOTIC.test(v.name)), able = human.length ? human : local, register = able.filter((v) => isLow(v) === deepOf(voice));
    return draw(register.length ? register : able, voice.seed, (v) => (v.quality ?? 1) ** 2);
  }

  function choose(from: Voice[], language: string, voice: VoiceSpec): Voice | undefined {
    const spec = options.languages().find((l) => l.id === language);
    const open = !spec || spec.codas.every((c) => c.length < 2);
    const present = (open ? OPEN_LOCALES : CLOSED_LOCALES).filter((l) => from.some((v) => v.locale === l));
    const locale = present.length ? present[hash('locale', spec?.seed ?? 0, language) % present.length] : undefined;
    const local = locale ? from.filter((v) => v.locale === locale) : from;
    const register = local.filter((v) => isLow(v) === deepOf(voice));
    return draw(register.length ? register : local, voice.seed);
  }

  async function trim(): Promise<void> {
    const files = await Promise.all((await readdir(cacheDir)).map(async (f) => {
      const path = join(cacheDir, f);
      const s = await stat(path);
      return { path, size: s.size, used: s.mtimeMs };
    }));
    let total = files.reduce((n, f) => n + f.size, 0);
    for (const f of files.sort((a, b) => a.used - b.used)) {
      if (total <= CACHE_BYTES) break;
      await rm(f.path, { force: true });
      total -= f.size;
    }
  }

  async function withScratch<T>(work: (base: string) => Promise<T>): Promise<T> {
    await mkdir(cacheDir, { recursive: true, mode: 0o700 });
    const base = join(cacheDir, `tmp-${randomBytes(8).toString('hex')}`);
    try {
      return await work(base);
    } finally {
      await Promise.all(['txt', 'wav'].map((e) => rm(`${base}.${e}`, { force: true })));
    }
  }

  /** One sentence as the system says it. */
  async function raw(text: string, chosen: Voice, speed: number): Promise<{ rate: number; samples: Int16Array }> {
    return withScratch(async (base) => {
      if (chosen.id && speaker) {
        // Measured on the installed voices: below the middle the scale is shallow, above it steep.
        const rate = Math.min(0.7, Math.max(0.2, speed < 1 ? speed - 0.5 : 0.5 + (speed - 1) * 0.17));
        if (!(await speaker.ask({ voice: chosen.id, rate, text, path: `${base}.wav` }, 25_000))) throw new Error('The voice did not answer');
      } else {
        await writePrivate(`${base}.txt`, text);
        await run(SAY, ['-v', chosen.name, '-r', String(Math.round(Math.min(320, Math.max(90, 165 * speed)))), '-f', `${base}.txt`, '-o', `${base}.wav`, '--file-format=WAVE', '--data-format=LEI16@22050'], 30_000);
      }
      const made = samplesOf(await readFile(`${base}.wav`));
      if (!made.samples.length) throw new Error('No sound was produced');
      return made;
    });
  }

  async function speak(text: string, chosen: Voice, voice: VoiceSpec, loudness: Loudness, how: Manner): Promise<Buffer> {
    const body = bodyOf(voice, loudness, isLow(chosen), how), habit = habitsOf(voice, loudness, how), next = dice(hash('said', voice.seed, text));
    // A shorter throat is a higher sample rate, so the voice speaks slower to match.
    const speed = body.pace / body.throat, said: Int16Array[] = [], lines = sentencesOf(text), parts: { rate: number; samples: Int16Array }[] = [];
    for (const l of lines.length ? lines : [text]) parts.push(await raw(l, chosen, speed * (0.95 + 0.1 * next())));
    const rate = parts[0]!.rate, all = parts.map((p) => pitchOf(p.samples, p.rate)).filter(Boolean).sort((a, b) => a - b), usual = all[all.length >> 1] ?? 0;
    for (const [i, p] of parts.entries()) {
      const loud = /!\s*$/.test(lines[i] ?? ''), way: Way = { ...habit.way, pitch: (body.pitch / body.throat) * (loud ? 1.07 : 1), range: habit.way.range * (loud ? 1.2 : 1), seed: hash('melody', voice.seed, lines[i] ?? text) };
      if (i) {
        const rest = Math.round(rate * body.throat * (0.24 + 0.2 * next()) * habit.rest), air = lines[i]!.length > 24 || how.mood === 'pain' || how.mood === 'afraid' || how.mood === 'tired';
        const gap = new Int16Array(rest);
        // Whoever has a longer sentence before them draws breath, and one can hear it from close by.
        if (air) { const b = inhaled(Math.round(rest * 0.7), rate, how.mood === 'pain' || how.mood === 'afraid' ? 0.05 : 0.018, hash('air', voice.seed, i)); gap.set(b, Math.round(rest * 0.2)); }
        said.push(gap);
      }
      said.push(revoiced(trimmed(p.samples, p.rate), p.rate, usual, way));
    }
    const samples = new Int16Array(said.reduce((n, x) => n + x.length, 0)); let at = 0;
    for (const x of said) { samples.set(x, at); at += x.length; }
    coloured(samples, rate, habit.hills);
    level(samples, loudness, habit.db);
    return wavOf(samples, Math.round(rate * body.throat));
  }

  async function cached(path: string): Promise<Buffer | undefined> {
    try {
      const data = await readFile(path);
      const now = new Date();
      await utimes(path, now, now);
      return data;
    } catch { return undefined; }
  }

  /** Starting the program and its first voice takes over a second. That is over before anybody speaks. */
  async function warm(all: Voice[]): Promise<void> {
    for (const [l, text] of [['ru', 'Да.'], ['en', 'Yes.']] as const) {
      const v = all.find((x) => x.id && PLAIN[l].test(x.locale));
      if (v && speaker && !closed) await withScratch(async (base) => { await speaker!.ask({ voice: v.id, rate: 0.5, text, path: `${base}.wav` }, 25_000); });
    }
  }
  // Loading the voices ahead saves the first speaker's words from coming late.
  if (canSay) voices = listVoices().then((all) => { installed = all; void warm(all).catch(() => undefined); return all; }).catch(() => { voices = undefined; return []; });

  return {
    api: {
      status() {
        const speaking = !canSay ? 'No local voice is available on this system. Subtitles still work.' : broken || 'Voices use the speech built into this computer.';
        const listening = listener.status();
        return { synthesis: canSay && !broken, transcription: listening.ready, detail: `${speaking} ${listening.detail}` };
      },
      /** how: the feeling and the effort in it. The words stay the same. */
      async synthesize({ surface, language, plain: asked, voice, loudness, how = {} }: Parameters<Minds['speech']['synthesize']>[0] & { how?: Manner }) {
        // A resident may answer a visitor in Russian. No island voice can say that.
        const plain = asked ?? ((surface.match(/\p{Script=Cyrillic}/gu)?.length ?? 0) > surface.length * 0.3 ? 'ru' : undefined);
        const text = plain ? speakable(surface, true) : speakable(surface);
        if (!canSay || closed || !/[\p{L}\p{N}]/u.test(text)) return null;
        const key = createHash('sha256').update(JSON.stringify([6, text, plain ?? '', plain ? '' : language, voice.seed, voice.pitch, voice.pace, voice.stage, voice.lower, loudness, how.mood ?? 'neutral', how.effort ?? 0, ...(voice.tone ? [voice.tone, voice.throat] : [])])).digest('hex');
        const path = join(cacheDir, `${key}.wav`);
        let work = making.get(key);
        if (!work) {
          work = (async () => (await cached(path)) ?? lane(async () => {
            try {
              voices ??= listVoices();
              const chosen = plain ? plainVoice(await voices, plain, voice) : choose(await voices, language, voice);
              if (!chosen) {
                if (plain) return null;
                throw new Error('No voice is installed');
              }
              const made = await speak(text, chosen, voice, loudness, how);
              broken = '';
              await writePrivate(path, made);
              void trim().catch(() => undefined);
              return made;
            } catch {
              voices = undefined;
              if (!broken) options.log('speech: local synthesis failed');
              broken = 'The local voice failed the last time it was used. It will be tried again.';
              return null;
            }
          }))().finally(() => making.delete(key));
          making.set(key, work);
        }
        const data = await work;
        return data ? { mime: 'audio/wav', data } : null;
      },
      transcribe: (input) => listener.transcribe(input),
      hears: () => listener.hears(),
      lacks() {
        const heard = listener.lack(), paid = live.lack(), out: Lack[] = [];
        if (heard) out.push(heard);
        if (!canSay) out.push('voices_none'); else if (broken) out.push('voice_failed');
        if (canSay && installed) for (const l of ['en', 'ru'] as const) if (!installed.some((v) => PLAIN[l].test(v.locale))) out.push(`voice_${l}`);
        if (paid) out.push(paid);
        return out;
      },
      install: (language) => listener.install(language),
      live: live.api,
    },
    async close() {
      closed = true;
      for (const w of waiting.splice(0)) w.drop();
      speaker?.close();
      await Promise.all([...making.values(), listener.close(), live.close()]);
    },
  };
}