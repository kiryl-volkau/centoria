import { BEGINS, KIND } from './ui/device.ts';

export type Quality = 'low' | 'medium' | 'high';
export type Tongue = 'en' | 'ru';
export interface Settings {
  quality: Quality; text: number;
  /** The quality was chosen by hand. Until then it follows the device. */
  picked: boolean;
  /** Language of the interface. The people keep their own. */
  lang: Tongue;
  muted: boolean; volume: number; voices: number; nature: number; life: number;
  /** Softer, deeper and less often. */
  calm: boolean;
  /** Which making of the sounds the sliders belong to. */
  sounds: number;
  /** The sliders were moved to their new middle, and nobody has touched them since. */
  soundsMoved: boolean;
  captions: boolean; captionLang: Tongue; original: boolean;
  /** What a voice speaks: the island's own words, or their reading. */
  speak: 'own' | 'en' | 'ru' | 'off';
  /** The language of the voices was chosen by hand. Until then they speak the language of the captions. */
  spoken: boolean;
  /** The visitor's words are put into the other language for whoever does not know theirs. */
  interpret: boolean;
  /** Recognised words go out at once, or wait to be corrected. */
  send: 'now' | 'check';
  /** Who makes out spoken words. 'google' sends the sound to Google and is only ever set by a click. */
  ear: 'here' | 'google';
  /** Whoever chose it was told once more when the microphone opened. */
  earTold: boolean;
  look: number; bob: boolean;
  /** The translation beside a computer's screen. */
  deskWords: boolean;
}

const KEY = 'centoria.view';
/** Raised when the sounds are made anew and old loudness no longer fits them. */
const SOUNDS = 2;
const home: Tongue = /^ru\b/i.test(navigator.language) ? 'ru' : 'en';
const DEFAULT: Settings = { quality: BEGINS[KIND], picked: false, text: 1, lang: home, muted: false, volume: 0.7, voices: 1, nature: 0.8, life: 0.8, calm: false, sounds: SOUNDS, soundsMoved: false, captions: true, captionLang: home, original: true, speak: home, spoken: false, interpret: true, send: 'now', ear: 'here', earTold: false, look: 1, bob: true, deskWords: true };

/** Preferences of this window only. Nothing about the world is ever stored here. */
export class Prefs {
  value: Settings;
  private listeners: ((s: Settings) => void)[] = [];
  constructor() {
    let saved: Partial<Settings> = {};
    try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (v && typeof v === 'object') saved = v as Partial<Settings>; } catch { /* Storage may be disabled. */ }
    const pick = <K extends keyof Settings>(k: K, among: readonly Settings[K][]): Settings[K] => (among.includes(saved[k] as Settings[K]) ? (saved[k] as Settings[K]) : DEFAULT[k]);
    const level = (k: 'volume' | 'voices' | 'nature' | 'life' | 'text' | 'look', lo = 0, hi = 1): number => { const v = saved[k]; return typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULT[k]; };
    // Whoever turned nature down because it hurt should hear once what it is like now.
    const fits = saved.sounds === SOUNDS, moved = !fits && (level('nature') !== DEFAULT.nature || level('life') !== DEFAULT.life);
    this.value = {
      quality: saved.picked === true || saved.quality !== 'high' ? pick('quality', ['low', 'medium', 'high']) : DEFAULT.quality, picked: saved.picked === true, text: level('text', 0.85, 1.5), lang: pick('lang', ['en', 'ru']),
      muted: saved.muted === true, volume: level('volume'), voices: level('voices'), nature: fits ? level('nature') : DEFAULT.nature, life: fits ? level('life') : DEFAULT.life, calm: saved.calm === true, sounds: SOUNDS, soundsMoved: fits ? saved.soundsMoved === true : moved,
      captions: saved.captions !== false, captionLang: pick('captionLang', ['en', 'ru']), original: saved.original !== false,
      speak: saved.spoken === true ? pick('speak', ['own', 'en', 'ru', 'off']) : pick('captionLang', ['en', 'ru']), spoken: saved.spoken === true, interpret: saved.interpret !== false, send: pick('send', ['now', 'check']), ear: pick('ear', ['here', 'google']), earTold: saved.earTold === true, look: level('look', 0.3, 2.5), bob: saved.bob !== false, deskWords: saved.deskWords !== false,
    };
    if (!fits) this.save();
  }
  set(part: Partial<Settings>): void {
    this.value = { ...this.value, ...(part.quality ? { picked: true } : {}), ...part, ...(part.speak ? { spoken: true } : {}), ...(part.ear ? { earTold: false } : {}), ...('nature' in part || 'life' in part || 'calm' in part ? { soundsMoved: false } : {}) };
    if (part.captionLang && !this.value.spoken && !this.real) this.value.speak = part.captionLang;
    this.save();
    for (const f of this.listeners) f(this.value);
  }
  private save(): void { try { localStorage.setItem(KEY, JSON.stringify(this.value)); } catch { /* Kept for this visit only. */ } }
  private real = false;
  /** Where people speak languages of ours, a voice speaks as they do, until somebody chooses otherwise. */
  spokenHere(real: boolean): void { this.real = real; const speak = real ? 'own' : this.value.captionLang; if (this.value.spoken || this.value.speak === speak) return; this.value = { ...this.value, speak }; for (const f of this.listeners) f(this.value); }
  watch(f: (s: Settings) => void): void { this.listeners.push(f); f(this.value); }
}

const still = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = (): boolean => still.matches;
