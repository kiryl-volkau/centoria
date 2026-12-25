import { createHash } from 'node:crypto';
import type { LivePartner, LiveVoice } from '../../shared/mind.ts';
import * as at from './limits.ts';
import { createMeter } from './meter.ts';
import { openSession, type Session } from './session.ts';

// The visitor's own conversation through a paid voice service. It carries sound and nothing else: a resident's mind has
// already decided every word before it comes here. No name, no place and nothing about the world is sent along.

/** Built-in voices of the service made for English, the working language. Where a voice is from plays no part in the choice. */
const HIGH = ['pearl', 'quartz', 'halo', 'aabha', 'willow', 'gleam', 'delta'];
const LOW = ['ripple', 'vesper', 'stone', 'meridian', 'beacon', 'cinder'];
const NEUTRAL = 'marin';
const NOBODY = '';

function voiceOf(p: LivePartner): string {
  // A child has no low voice yet, whoever it grows up to be.
  const from = p.voice.lower && p.voice.stage !== 'child' ? LOW : HIGH;
  return from[createHash('sha256').update(`live ${p.voice.seed}`).digest().readUInt32BE(0) % from.length]!;
}

/** Only told to somebody who set the live voice up. */
export type LiveLack = 'live_file' | 'live_refused' | 'live_unpaid' | 'live_spent' | 'live_away';

/** address is for a stand-in service. It comes from code only. */
export function createLiveVoice(options: { path?: string; address?: string; log(line: string): void }): { api: LiveVoice; lack(): LiveLack | undefined; close(): Promise<void> } {
  const meter = createMeter(options.path, options.log);
  const sessions = new Map<string, Session>();
  const closing = new Set<Session>();
  /** The version of the file whose key was refused. */
  let refused = '';
  /** The version of the file whose account had nothing left to spend. It is tried again after a while. */
  let unpaid = '';
  let failures = 0;
  let restUntil = 0;
  /** Whoever just ran "pnpm voice" does not wait for the rest of an older failure. */
  let restFor = '';
  const resting = (): boolean => Date.now() < restUntil && restFor === meter.version();
  let key = '';
  let ended = false;
  let watch: NodeJS.Timeout | undefined;
  let savedAt = 0;

  const open = (): [string, Session][] => [...sessions].filter(([, s]) => s.state === 'starting' || s.state === 'open');
  function drop(id: string, s: Session): Promise<void> {
    if (sessions.get(id) === s) sessions.delete(id);
    closing.add(s);
    return s.close();
  }
  function dropAll(): Promise<unknown> { return Promise.all(open().map(([id, s]) => drop(id, s))); }

  function why(): string {
    const a = meter.allowed();
    if (ended || !meter.present()) return 'The live voice has no key. Local voices are used. "pnpm voice" sets it up.';
    if (!a) return 'The file with the key of the live voice is unreadable. Run "pnpm voice" again.';
    if (refused && refused === meter.version()) return 'The voice service refused the key. Run "pnpm voice" with another one.';
    if (meter.lost()) return 'The count of used minutes is unreadable. Run "pnpm voice" to allow minutes again.';
    if (meter.left() <= 0) return 'The minutes of the live voice are used up. "pnpm voice" allows more.';
    if (resting() && unpaid === restFor) return 'The OpenAI account of the key has no credit left. Add some there. Local voices are used meanwhile.';
    if (resting()) return 'The live voice cannot be reached just now. Local voices are used meanwhile.';
    return '';
  }

  function lack(): LiveLack | undefined {
    if (ended || !meter.present() || !why()) return undefined;
    if (!meter.allowed() || meter.lost()) return 'live_file';
    return refused && refused === meter.version() ? 'live_refused' : meter.left() <= 0 ? 'live_spent' : unpaid === meter.version() ? 'live_unpaid' : 'live_away';
  }

  /** Runs only while something is open. Money and idleness are looked at here. */
  function guard(): void {
    const reason = why();
    if (reason || meter.allowed()?.key !== key) void dropAll();
    for (const [id, s] of open()) if (s.idle() && Date.now() - s.usedAt >= at.IDLE_MS) void drop(id, s);
    if (Date.now() - savedAt >= 5_000) { savedAt = Date.now(); void meter.save(); }
    if (!sessions.size && !closing.size) { clearInterval(watch); watch = undefined; }
  }

  function need(partner: LivePartner | undefined): Session | undefined {
    if (why()) return undefined;
    const now = open();
    const known = partner ? now.find(([id]) => id === partner.id) : now.sort(([, a], [, b]) => b.usedAt - a.usedAt)[0];
    if (known) return known[1];
    if (now.length >= at.MAX_SESSIONS) {
      const oldest = now.filter(([, s]) => s.idle()).sort(([, a], [, b]) => a.usedAt - b.usedAt)[0];
      if (!oldest) return undefined;
      void drop(...oldest);
    }
    key = meter.allowed()!.key;
    const id = partner?.id ?? NOBODY;
    // One that is still hanging up counts as open. The sound of the new one is kept until then.
    const after = open().length + closing.size >= at.MAX_SESSIONS ? Promise.all([...closing].map((s) => s.over)) : Promise.resolve();
    const s = openSession({ address: options.address ?? at.ADDRESS, key, voice: partner ? voiceOf(partner) : NEUTRAL, stage: partner?.voice.stage ?? 'adult', after, log: options.log });
    const version = meter.version();
    sessions.set(id, s);
    meter.add(s);
    void s.over.then((how) => {
      if (sessions.get(id) === s) sessions.delete(id);
      closing.delete(s);
      meter.settle(s);
      void meter.save();
      if (how === 'refused') refused = version;
      if (how === 'failed') restUntil = Date.now() + Math.min(at.MAX_REST_MS, at.REST_MS * 2 ** Math.min(failures++, 5));
      if (how === 'unpaid') restUntil = Date.now() + at.MAX_REST_MS;
      if (how !== 'closed') restFor = version;
      unpaid = how === 'unpaid' ? version : '';
      if (how === 'closed') failures = 0;
    });
    watch ??= setInterval(guard, 500).unref();
    return s;
  }

  return {
    api: {
      status() {
        const a = meter.allowed();
        const reason = why();
        return { ready: !reason, configured: !!a, detail: reason || 'The live voice is ready.', usedMinutes: Math.round(meter.used() / 6) / 10, minutes: a?.minutes ?? 0 };
      },
      /** soon: told the words so far in a pause, so that their translation is ready by the end. */
      listen: ({ partner, soon }: { partner?: LivePartner; soon?: (words: string) => void }) => need(partner)?.listen(soon) ?? null,
      async speak({ text, language, partner, loudness }, signal) {
        if (signal.aborted || !text.trim() || text.length > at.MAX_LINE_CHARS) return null;
        return (await need(partner)?.say(text, language, loudness, signal)) ?? null;
      },
      hangUp: () => { void dropAll(); },
    },
    lack,
    async close() {
      ended = true;
      const last = [...sessions.values(), ...closing];
      void dropAll();
      await Promise.all(last.map((s) => s.over));
      clearInterval(watch);
      await meter.save();
    },
  };
}