import type { Prefs } from '../settings.ts';
import { ChromeEar, ChromeError, type ChromeFault } from '../audio/chrome.ts';
import { Ear } from '../audio/ear.ts';
import { ownWords, voicing } from '../audio/played.ts';
import { LONGEST, Mic, MicError, whole, type MicFault, type Take } from '../audio/mic.ts';
import { ApiError, messageOf, postSound } from '../net/api.ts';
import { Live } from '../net/live.ts';
import { fill, h, icon, type Child } from './dom.ts';
import { deaf, fetching, googled, googleRow, here, hears, isDeaf, look, modelRow, said, unsaid } from './hearing.ts';
import { t, type Word } from './words.ts';

/** Something to know about the open microphone, and that it was read. */
interface Note { text: string; done(): void }

export interface TalkHost {
  prefs: Prefs;
  /** false when the server said that it cannot recognise speech. */
  listening(): boolean;
  /** The server can hear words while they are said. */
  live(): boolean;
  /** This page is a player's, who cannot have anything set up on this computer. */
  guest(): boolean;
  canSpeak(): boolean;
  /** Words are being typed or a page is open over the world. */
  occupied(): boolean;
  /** 1: the visitor may be about to speak and voices sink. 2: they speak, and whoever was talking to them stops. 0: they are done. */
  attend(n: 0 | 1 | 2): void;
  say(text: string): Promise<void>;
  /** Opens the box of words with a sentence in it. */
  correct(text: string): void;
  type(): void;
  cue(on: boolean): void;
  /** Takes the voice itself while somebody speaks, where other people in person can hear it. */
  voice?(): ((p: Int16Array) => void) | null;
  /** Gives the mouse back, so that something can be clicked. */
  release(): void;
}
const FAULT: Record<MicFault, Word> = { refused: 'micRefused', missing: 'micMissing', unsupported: 'micUnsupported', busy: 'micBusy', blocked: 'micBlocked' };
const GOOGLE: Record<ChromeFault, Word> = { refused: 'googleRefused', network: 'googleNetwork', language: 'googleLanguage', service: 'googleService', sound: 'googleSound' };
/** Where the sound goes stays readable this long, whatever else is said meanwhile. */
const NOTICE = 8000;
/** How long each of the other notes stands. */
const READ = 6000;
/** What this browser has already explained once. */
const knows = (what: string): boolean => { try { return localStorage.getItem(`centoria.seen.${what}`) === '1'; } catch { return false; } };
const learnt = (what: string): void => { try { localStorage.setItem(`centoria.seen.${what}`, '1'); } catch { /* Told again next time. */ } };
/** A microphone that gives not even a rustle for so many pieces of 40 ms is turned off somewhere. */
const DEAD = 150;
/** Shorter than this is a tap and no sentence. */
const TAP = 350;

/** Hold to say one sentence, or tap to leave the microphone open and simply talk. */
export class Talk {
  mic = new Mic();
  /** The line on which a sentence is understood while it is said: the server's, or the one that the visitor chose in Google Chrome. */
  private speech: Live | ChromeEar = new Live();
  private lines = { live: this.speech as Live, google: new ChromeEar() };
  private notice = 0;
  private page = 0;
  /** The line shows words that are still being said. */
  private parted = false;
  private ear: Ear;
  button: HTMLButtonElement;
  line = h('div', { class: 'talkline glass', role: 'status', hidden: true });
  private host: TalkHost;
  private held = false;
  private tapped = false;
  private pressed = 0;
  private busy = false;
  /** The microphone stays open and sentences are cut out of it. */
  private open = false;
  /** The sentence now being said goes through the live line as it is said. */
  private streaming = false;
  /** Silence of a sentence that may be over. The line gets it only if the sentence goes on. */
  private silence: Int16Array[] = [];
  /** The words up to the last pause, already on their way. */
  private early: Promise<string | null> | null = null;
  private asked = 0;
  /** Sentences are understood and said one after the other. */
  private turn: Promise<void> = Promise.resolve();
  private hide = 0;
  private limit = 0;
  private cut = 0;
  private frame = 0;
  private abort = new AbortController();

  constructor(host: TalkHost) {
    this.host = host;
    this.button = h('button', { class: 'talk glass', type: 'button', 'aria-pressed': 'false' });
    this.ear = new Ear({ begin: (lead) => this.begin(lead), piece: (p, quiet) => this.piece(p, quiet), pause: (all) => this.pause(all), end: (all, on) => this.end(all, on) }, () => !host.canSpeak() || host.occupied() || !document.hasFocus());
    this.lines.google.onPart = (text) => { this.parted = true; this.tell(text); };
    this.mic.onLost = () => { this.close(); this.tell(t('micMissing'), 6000, true); };
    const b = this.button;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* Gone already. */ } void this.down(e.timeStamp); });
    b.addEventListener('pointerup', (e) => void this.up(false, true, e.timeStamp));
    b.addEventListener('pointercancel', () => void this.up(false, false));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); void this.down(e.timeStamp); } });
    b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); void this.up(false, true, e.timeStamp); } });
    window.addEventListener('blur', () => { void this.up(false, false); if (this.open) { this.ear.stop(); this.mark(); this.tell(t('micAway')); } });
    // Whoever speaks to another program is not speaking to anybody here.
    window.addEventListener('focus', () => { if (this.open) { this.mark(); this.tell(t('micOpenNote'), 2500); } });
    // Nobody is listened to behind their back.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.close(); });
    this.relabel();
  }
  relabel(): void {
    const name = t(this.open ? 'micClose' : 'holdToTalk');
    this.button.setAttribute('aria-label', name);
    this.button.title = name;
    fill(this.button, icon('mic'), this.open && h('span', null, t(document.hasFocus() ? 'micOpen' : 'micRests')));
    this.line.hidden = true;
  }

  private show(ms: number, ...c: Child[]): void {
    window.clearTimeout(this.hide);
    this.line.hidden = false;
    fill(this.line, performance.now() < this.notice ? h('div', { class: 'model' }, h('b', null, t('googleNow')), c) : c);
    if (ms) this.hide = window.setTimeout(() => { if (fetching() && this.line.querySelector('.model')) this.hide = window.setTimeout(() => { this.line.hidden = true; }, 60_000); else this.line.hidden = true; }, ms);
  }
  /** One note after the other, each alone. Words that are being said take the line and the rest waits for another time. */
  private read(notes: Note[], after = ''): void {
    const [n, ...rest] = notes;
    if (!n || !this.open || this.parted || after && (this.line.hidden || this.line.textContent !== after)) return;
    // It stays until the next one takes its place, however slow the page is.
    this.tell(n.text, READ + (rest.length ? 3000 : 0));
    n.done();
    if (rest.length) this.page = window.setTimeout(() => this.read(rest, n.text), READ - 50);
  }
  /** Nothing more to say, unless where the sound goes has not stood there long enough. */
  private quiet(): void { this.parted = false; const left = this.notice - performance.now(); if (left > 0) this.show(left); else this.line.hidden = true; }
  private typed(): HTMLElement { return h('button', { class: 'btn small', type: 'button', onclick: () => { this.line.hidden = true; this.host.type(); } }, t('typeInstead')); }
  private tell(text: string, ms = 0, offer = false): void { this.show(ms, h('span', null, text), offer && this.typed()); }
  /** Words are understood while they are said. Settles which line does it, unless a sentence is still on one. */
  private streams(): boolean {
    const google = googled(this.host.prefs.value);
    if (!this.speech.busy && !this.speech.waiting) this.speech = google ? this.lines.google : this.lines.live;
    return google || this.host.live();
  }
  /** Says once more where the sound goes, the first time the microphone opens after the choice. */
  private warn(): void {
    const { prefs } = this.host;
    if (!googled(prefs.value) || prefs.value.earTold) return;
    this.notice = performance.now() + NOTICE;
    prefs.set({ earTold: true });
  }
  /** Whether words in the visitor's language can be made out at all. If not, says so and offers what helps. */
  private able(): boolean {
    const lang = this.host.prefs.value.captionLang;
    if (this.streams() || !isDeaf() && (hears(lang) === 'ready' || (hears(lang) === undefined && this.host.listening()))) return true;
    this.offer();
    return false;
  }
  private offer(): void {
    const lang = this.host.prefs.value.captionLang;
    // Something may have been installed or lost since the page last asked.
    void look().then(() => {
      if (this.streams() || !isDeaf() && hears(lang) === 'ready') { this.tell(t('micReady'), 4000); return; }
      const guest = this.host.guest(), chrome = googleRow(this.host.prefs, () => this.tell(t('micReady'), 6000));
      if (isDeaf() || hears(lang) !== 'missing') { if (chrome) this.host.release(); this.show(chrome ? 30_000 : 12_000, h('span', null, deaf()), chrome, this.typed()); return; }
      this.host.release();
      this.show(30_000, h('div', { class: 'model' }, modelRow(() => lang, undefined, guest).root, chrome, !guest && h('small', null, t('liveOther'))), this.typed());
    });
  }
  private wave(): void {
    const tick = (): void => {
      if (!this.mic.recording && !this.open) { this.button.style.removeProperty('--loud'); return; }
      this.button.style.setProperty('--loud', this.mic.level().toFixed(2));
      this.frame = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.frame);
    tick();
  }

  /** at: when the key went down. A slow picture must not turn a tap into a long press. */
  async down(at = performance.now()): Promise<void> {
    if (this.held || (this.busy && !this.open)) return;
    if (!this.open && !this.host.canSpeak()) { this.tell(t('cannotSpeak'), 3000); return; }
    if (!this.open && !this.able()) return;
    this.held = true;
    this.tapped = false;
    this.pressed = at;
    this.host.attend(1);
    this.cut = window.setTimeout(() => { if (this.held) this.host.attend(2); }, TAP);
    if (this.open) { this.ear.hold(true); return; }
    const mine = this.abort;
    this.button.classList.add('on');
    this.tell(t('micOpening'));
    try { await this.mic.start(); } catch (e) {
      this.held = false;
      this.host.attend(0);
      this.button.classList.remove('on');
      this.tell(t(FAULT[e instanceof MicError ? e.kind : 'refused']), 8000, true);
      return;
    }
    if (mine.signal.aborted) { this.mic.release(); return; }
    // The question of the browser took the key press. The next one records.
    if (!this.held) { this.host.attend(0); this.mic.drop(); this.button.classList.remove('on'); if (this.tapped) void this.openUp(); else this.tell(t('micReady'), 4000); return; }
    const live = this.streams(), voice = this.host.voice?.() ?? null;
    if (live) this.speech.begin(this.host.prefs.value.captionLang);
    if (live || voice) void this.mic.feed((pcm) => { if (this.held) voice?.(new Int16Array(pcm)); if (live) this.speech.push(pcm); });
    this.host.cue(true);
    this.warn();
    this.tell(t('listeningNow'));
    this.wave();
    this.limit = window.setTimeout(() => void this.up(true), LONGEST);
  }

  /** tap: letting go this soon may mean that the microphone is to stay open. */
  async up(late = false, tap = true, at = performance.now()): Promise<void> {
    if (!this.held) return;
    this.held = false;
    this.tapped = tap && at - this.pressed < TAP;
    window.clearTimeout(this.limit);
    window.clearTimeout(this.cut);
    if (this.open) { if (this.tapped) this.close(true); else { this.ear.hold(false); this.host.attend(0); } return; }
    this.button.classList.remove('on');
    if (!this.mic.recording) { this.host.attend(0); this.speech.drop(); return; }
    if (this.tapped) { this.host.attend(0); this.speech.drop(); this.mic.drop(); void this.openUp(); return; }
    this.busy = true;
    this.host.attend(0);
    this.host.cue(false);
    if (this.mic.elapsed < TAP) this.speech.drop();
    if (this.speech.busy) this.tell(t(late ? 'tooLong' : 'recognising'));
    const heard = this.speech.busy ? this.mic.unfeed().then(() => this.speech.end()) : null, take = this.mic.stop();
    await this.understand(heard, () => take, this.pressed, late);
    this.busy = false;
  }

  // An open microphone

  private async openUp(): Promise<void> {
    const mine = this.abort;
    let still = 0;
    const hear = (pcm: ArrayBuffer, played: ArrayBuffer | null): void => {
      if (still < DEAD) { still = new Int16Array(pcm).some((v) => Math.abs(v) > 3) ? Infinity : still + 1; if (still === DEAD) this.tell(t('micSilent'), 12_000, true); }
      this.ear.feed(pcm, played, voicing());
    };
    const news = look();
    try { await this.mic.keep(hear); await news; } catch (e) { this.tell(t(FAULT[e instanceof MicError ? e.kind : 'refused']), 8000, true); return; }
    if (mine.signal.aborted || document.hidden || !this.able()) { this.mic.release(); return; }
    this.open = true;
    this.mark();
    this.host.cue(true);
    this.warn();
    // One thing at a time, the newest first. Whoever speaks should know beforehand what will not work, but not what they know already.
    const s = this.host.prefs.value, short = unsaid(s), stays = googled(s) ? undefined : here(s, this.host.guest()), notes: Note[] = [];
    if (!knows('mic')) notes.push({ text: t('micOpenNote'), done: () => learnt('mic') });
    if (short) notes.push({ text: short, done: () => said(short) });
    if (stays && !knows('here')) notes.push({ text: stays, done: () => learnt('here') });
    const left = this.notice - performance.now();
    if (left > 0) { this.show(left + (notes.length ? 3000 : 0)); this.page = window.setTimeout(() => this.read(notes, t('googleNow')), left + 50); } else if (notes.length) this.read(notes); else this.tell(t('micOpen'), 1800);
    this.wave();
  }
  private close(told = false): void {
    window.clearTimeout(this.page);
    if (!this.open) return;
    this.open = false;
    this.held = false;
    this.ear.stop();
    this.mic.release();
    this.host.attend(0);
    this.mark();
    if (told) { this.host.cue(false); this.tell(t('micClosed'), 1800); }
  }
  private mark(): void {
    this.button.classList.toggle('open', this.open);
    this.button.classList.remove('on');
    this.button.setAttribute('aria-pressed', this.open ? 'true' : 'false');
    this.relabel();
  }
  private begin(lead: Int16Array[]): void {
    this.button.classList.add('on');
    this.host.attend(this.held ? 1 : 2);
    this.early = null;
    this.silence = [];
    this.voice = this.host.voice?.() ?? null;
    for (const p of lead) this.voice?.(p);
    this.streaming = this.streams() && !this.speech.busy && !this.speech.waiting && !this.busy;
    if (!this.streaming) return;
    this.speech.begin(this.host.prefs.value.captionLang);
    for (const p of lead) this.speech.push(copy(p));
  }
  /** Where the sentence goes as a voice, while it is said. */
  private voice: ((p: Int16Array) => void) | null = null;
  private piece(p: Int16Array, quiet: boolean): void {
    this.voice?.(p);
    if (!this.streaming) return;
    this.silence.push(p);
    if (!quiet) for (const q of this.silence.splice(0)) this.speech.push(copy(q));
  }
  /** Understanding begins in the pause, so that nothing is left to wait for when it turns out to be the end. */
  private pause(all: Int16Array[]): void {
    const lang = this.host.prefs.value.captionLang;
    if (this.streaming || googled(this.host.prefs.value) || this.asked > 1 || hears(lang) === 'missing') return;
    this.asked++;
    this.early = whole(all).then((q) => (q && q.ms >= TAP ? this.ask(q, lang) : null)).catch(() => null).finally(() => { this.asked--; });
  }
  private async ask(q: Take, lang: string): Promise<string> { return (await postSound<{ text: string }>(`/api/listen?as=${lang}`, q.wav, this.abort.signal)).text; }
  private end(all: Int16Array[] | null, on: boolean): void {
    this.button.classList.remove('on');
    this.host.attend(0);
    const streamed = this.streaming, early = on ? null : this.early, now = performance.now();
    this.streaming = false;
    this.early = null;
    this.silence = [];
    if (!all) { if (streamed) { this.speech.drop(); if (this.parted) this.quiet(); } return; }
    const heard = streamed && this.speech.busy ? this.speech.end() : early, mine = this.abort;
    this.busy = true;
    const turn = this.turn = this.turn.then(async () => {
      if (mine.signal.aborted) return;
      let said = heard;
      // The line was taken by the sentence before. Now it is free.
      if (!streamed && this.streams() && !this.speech.busy) { this.speech.begin(this.host.prefs.value.captionLang); for (const p of all) this.speech.push(copy(p)); said = this.speech.end(); }
      await this.understand(said, () => whole(all), now - all.length * 40);
    }).finally(() => { if (this.turn === turn) this.busy = false; });
  }

  // From sound to words

  private async understand(heard: Promise<string | null> | null, take: () => Promise<Take | null>, from: number, late = false): Promise<void> {
    const { signal } = this.abort, lang = this.host.prefs.value.captionLang, to = performance.now();
    try {
      const google = this.speech === this.lines.google;
      let why: ChromeFault | undefined, said = await heard?.catch((e: unknown) => { if (!(e instanceof ChromeError)) throw e; why = e.fault; return null; }) ?? null;
      if (signal.aborted) return;
      // A sentence is never lost to a fault out there if this computer can make it out itself.
      if (why) { const here = !isDeaf() && hears(lang) === 'ready'; this.tell([t(GOOGLE[why]), here && t('googleHere')].filter(Boolean).join(' '), 9000, !here); if (!here) return; }
      const t0 = said === null ? await take() : null;
      if (signal.aborted) return;
      // Without the live line, or without an answer from it, the whole recording is asked on this computer.
      if (said === null) {
        if (!t0 || t0.ms < TAP) { this.tell(t('tooShort'), 2500); return; }
        if (t0.peak < 0.008) { this.tell(t('silence'), 5000); return; }
        if (google && !why) { this.tell(t('notUnderstood'), this.open ? 2000 : 4000, !this.open); return; }
        if (hears(lang) === 'missing') { this.offer(); return; }
        if (!why) this.tell(t(late ? 'tooLong' : 'recognising'));
        said = await this.ask(t0, lang);
      }
      const all = said.trim(), words = await ownWords(all, from, to, signal);
      if (signal.aborted) return;
      // Only a resident was heard, through the loudspeakers.
      if (all && !words && this.open) { this.quiet(); return; }
      if (!words) { this.tell(t('notUnderstood'), this.open ? 2000 : 4000, !this.open); return; }
      if (this.host.prefs.value.send === 'check') { this.line.hidden = true; this.host.correct(words); return; }
      this.tell(t('youSaid', { text: words }), 1800 + words.length * 45);
      // The caption shows the same words once they are said.
      await this.host.say(words).then(() => { if (this.host.prefs.value.captions) this.quiet(); }, () => { this.line.hidden = true; this.host.correct(words); });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if (e instanceof ApiError && (e.fault.code === 'unavailable' && e.status > 0 || e.fault.code === 'not_found')) this.offer(); else this.tell(messageOf(e), 6000, true);
    }
  }
  /** Leaving the world lets go of the microphone at once. */
  stop(): void {
    this.held = false;
    window.clearTimeout(this.limit);
    window.clearTimeout(this.cut);
    window.clearTimeout(this.hide);
    this.abort.abort();
    this.abort = new AbortController();
    this.close();
    this.host.attend(0);
    this.lines.live.close();
    this.lines.google.close();
    this.mic.release();
    this.button.classList.remove('on');
    this.line.hidden = true;
  }
}
const copy = (p: Int16Array): ArrayBuffer => p.slice().buffer as ArrayBuffer;