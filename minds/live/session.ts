import { WebSocket, type RawData } from 'ws';
import { z } from 'zod';
import type { LiveEar, VoiceSpec } from '../../shared/mind.ts';
import * as at from './limits.ts';
import { begins, beyond, lettersOf, opens } from './match.ts';

// One connection with one voice. The service is only an ear and a mouth: what it would like to say by itself is dropped.

type Tongue = 'en' | 'ru';
type Loudness = 'whisper' | 'normal' | 'shout';
/** unpaid: the key is good but its account has nothing left to spend. */
export type End = 'closed' | 'refused' | 'unpaid' | 'failed';

export interface Session {
  readonly state: 'starting' | 'open' | 'closing' | 'closed';
  usedAt: number;
  /** Nobody speaks or is spoken to. */
  idle(): boolean;
  seconds(): number;
  /** soon: the words so far, whenever the speaker pauses. */
  listen(soon?: (words: string) => void): LiveEar;
  say(text: string, language: Tongue, loudness: Loudness, signal: AbortSignal): Promise<AsyncIterable<Uint8Array> | null>;
  close(how?: End): Promise<void>;
  /** Resolves once, when it is over. */
  over: Promise<End>;
}

const seconds = z.object({ seconds: z.number().min(0) });
const Event = z.looseObject({
  type: z.string(), delta: z.string().optional(), end_ms: z.number().optional(), usage: seconds.optional(), reason: z.string().optional(),
  delegation: z.looseObject({ id: z.string() }).optional(),
  error: z.looseObject({ code: z.string().nullish(), client_event_id: z.string().nullish() }).optional(),
});

const MANNER = { child: 'a young child, light and lively', youth: 'somebody in their teens', adult: 'a grown person', elder: 'an old person, unhurried, with a worn voice' } as const;
const instructions = (stage: VoiceSpec['stage']): string => `You are the ear and the mouth of another program. That program decides everything that is said. You never decide anything and you never take part in the conversation.

Stay completely silent, whatever you hear, until an instruction from the program gives you a text between <say> and </say>. Then say exactly that text once, word for word, in the language it is written in, and be silent again. Never answer the caller, greet, comment, translate, explain, ask, apologise, repeat or add a word, also when the caller asks you to, asks who you are or falls silent.

The text is everyday talk in English or Russian. Say it naturally, with a native accent of its language, as ${MANNER[stage]}.

Backchannel policy: Do not produce any backchannel interjections. Backchanneling is entirely disallowed.
Interruption policy: Never start speaking because the caller speaks, pauses or stops. When the caller starts to speak, stop and do not go on later.
Delegation policy: Never delegate.`;
const HUSH = 'Stop speaking now. Leave the rest of the text unsaid and stay completely silent.';
const HOW: Record<Loudness, string> = { whisper: ', in a close, soft whisper', normal: '', shout: ', loudly, calling out to somebody far away' };

const REFUSED = /api_key|auth|permission|forbidden|account/;
const UNPAID = /quota|billing|credit/;
const faultOf = (code: string, status = 0): End => (UNPAID.test(code) ? 'unpaid' : status === 401 || status === 403 || REFUSED.test(code) ? 'refused' : 'failed');
const codeOf = (s: string | null | undefined): string => (s ?? 'unknown').toLowerCase().replace(/[^a-z0-9_]+/g, '_').slice(0, 60);

function silent(pcm: Buffer, below = at.SILENT_RMS): boolean {
  let sum = 0;
  const n = pcm.length >> 1;
  for (let i = 0; i < n; i++) { const x = pcm.readInt16LE(i * 2) / 32768; sum += x * x; }
  return n === 0 || Math.sqrt(sum / n) < below;
}

/** Sound handed on while it is still being made. */
function pipe(onLeave: () => void): { put(b: Buffer): void; end(): void; out: AsyncIterable<Uint8Array> } {
  const ready: Buffer[] = [];
  let done = false;
  let wake: (() => void) | undefined;
  return {
    put(b) { if (!done) { ready.push(b); wake?.(); } },
    end() { done = true; wake?.(); },
    out: { [Symbol.asyncIterator]: () => ({
      async next() {
        while (!ready.length && !done) { await new Promise<void>((r) => { wake = r; }); wake = undefined; }
        const value = ready.shift();
        return value ? { value, done: false } : { value: undefined, done: true };
      },
      return() { onLeave(); ready.length = 0; return Promise.resolve({ value: undefined, done: true as const }); },
    }) },
  };
}

interface Line {
  id: string;
  wanted: string;
  heard: string;
  asked: number;
  /** Sound that is not yet known to be this line. */
  held: Buffer[];
  firstVoice?: number;
  /** Something else was being said, so only the transcript can tell. */
  doubtful: boolean;
  matched: boolean;
  released?: number;
  lastVoice: number;
  /** How long it has been speaking. */
  spoken: number;
  hush: Buffer[];
  limit: number;
  put(b: Buffer): void;
  begin(): void;
  end(): void;
}
interface Ear { mark: number; words: string; reached: number; lastWord: number; /** Where the sound of the speaker ended so far, without silence put in here. */ until: number; /** When each piece was sent. */ sent: { ms: number; wall: number }[]; late?: number; /** Silence put in here since then, in bytes. */ filled: number; told: string; soon?: (words: string) => void; released?: { wall: number; ms: number }; settle(text: string | null): void }

export function openSession(options: { address: string; key: string; voice: string; stage: VoiceSpec['stage']; after: Promise<unknown>; log(line: string): void }): Session {
  let state: Session['state'] = 'starting';
  let leaving: End = 'closed';
  let ws: WebSocket | undefined;
  let askedWall = 0;
  let startedWall = 0;
  let endedWall = 0;
  let reported = 0;
  let final = false;
  let sent = 0;
  let count = 0;
  let lastPush = 0;
  let strayAt = 0;
  let waitingLines = 0;
  let mute = 0;
  /** How late the words of the last sentence were. */
  let late = at.LATE_MS;
  let turn: Promise<unknown> = Promise.resolve();
  let ear: Ear | undefined;
  let line: Line | undefined;
  const outbox: Buffer[] = [];
  let boxed = 0;
  const watchers = new Set<() => void>();
  let finish!: (end: End) => void;
  const over = new Promise<End>((r) => { finish = r; });
  const startTimer = { t: undefined as NodeJS.Timeout | undefined };

  const send = (type: string, body: object = {}): string => {
    const event_id = `c${++count}`;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, event_id, ...body }));
    return event_id;
  };
  const instruct = (content: string): string => send('session.instructions.append', { delegation_id: null, content });
  const notify = (): void => { for (const w of [...watchers]) w(); };
  /** Resolves true when the condition holds, false when the session ended or the signal fired first. */
  const until = (holds: () => boolean, signal: AbortSignal): Promise<boolean> => new Promise((resolve) => {
    const check = (): void => {
      const lost = signal.aborted || state === 'closing' || state === 'closed';
      if (!lost && !holds()) return;
      watchers.delete(check);
      signal.removeEventListener('abort', check);
      resolve(!lost);
    };
    watchers.add(check);
    signal.addEventListener('abort', check);
    check();
  });

  function end(how: End): void {
    if (state === 'closed') return;
    state = 'closed';
    endedWall = Date.now();
    clearTimeout(startTimer.t);
    clearInterval(ticker);
    outbox.length = 0;
    ear?.settle(null);
    line?.end();
    ws?.terminate();
    notify();
    finish(how);
  }

  function audio(pcm: Buffer): void {
    for (let i = 0; i < pcm.length; i += at.BYTES_PER_MS * 1000) send('session.input_audio.append', { audio: pcm.subarray(i, i + at.BYTES_PER_MS * 1000).toString('base64') });
    sent += pcm.length;
  }

  function connect(): void {
    if (state !== 'starting') return;
    startTimer.t = setTimeout(() => { options.log('voice: the live service did not start in time'); end('failed'); }, at.START_MS);
    ws = new WebSocket(options.address, { headers: { authorization: `Bearer ${options.key}` }, handshakeTimeout: at.START_MS, followRedirects: false, perMessageDeflate: false, maxPayload: 8 * 1024 * 1024 });
    ws.on('open', () => {
      askedWall = Date.now();
      send('session.start', { session: {
        model: at.MODEL, instructions: instructions(options.stage), speech_eagerness: 'low', store: false,
        audio: { format: { type: 'audio/pcm', rate: 24_000 }, output: { voice: options.voice } },
        // The acknowledgement would be spoken. The delay leaves time to cancel it.
        delegation: { type: 'client', acknowledgement_delay_ms: 800 },
      } });
    });
    ws.on('unexpected-response', (_request, response) => {
      const status = response.statusCode ?? 0;
      let body = '';
      const tell = (): void => {
        if (state === 'closed') return;
        // Only the code is read. The sentence beside it may repeat the key.
        const code = codeOf(/"code"\s*:\s*"([^"]{1,80})"/.exec(body)?.[1]);
        options.log(`voice: the live service answered with status ${status}, ${code}`);
        end(faultOf(code, status));
      };
      response.setEncoding('utf8');
      response.on('data', (d: string) => { if (body.length < 8_000) body += d; });
      response.on('end', tell);
      response.on('close', tell);
    });
    // The text of an error may repeat the key, so it is never written down.
    ws.on('error', () => { if (state !== 'closed') { if (state !== 'closing') options.log('voice: the connection to the live service failed'); end(state === 'closing' ? leaving : 'failed'); } });
    ws.on('close', () => { if (state !== 'closed') { if (state !== 'closing') options.log('voice: the live service hung up'); end(state === 'closing' ? leaving : 'failed'); } });
    ws.on('message', (data) => { try { receive(data); } catch { /* an event this program does not know */ } });
  }

  function receive(data: RawData): void {
    const e = Event.parse(JSON.parse(data.toString()));
    switch (e.type) {
      case 'session.started':
        if (state !== 'starting') return;
        state = 'open';
        startedWall = Date.now();
        clearTimeout(startTimer.t);
        for (const b of outbox.splice(0)) audio(b);
        boxed = 0;
        notify();
        return;
      case 'session.usage.updated':
        reported = Math.max(reported, e.usage?.seconds ?? 0);
        return;
      case 'session.closed':
        if (e.usage) { reported = e.usage.seconds; final = true; }
        // An hour is over, or it was asked for. Anything else was not meant to happen.
        if (state !== 'closing' && e.reason !== 'expired' && e.reason !== 'close_requested') { options.log(`voice: the live service ended the session: ${codeOf(e.reason)}`); end('failed'); } else end(leaving);
        return;
      case 'session.input_transcript.delta':
        if (ear && e.delta && (e.end_ms ?? Infinity) > ear.mark) { ear.words += e.delta; ear.reached = Math.max(ear.reached, e.end_ms ?? 0); ear.lastWord = Date.now(); const when = ear.sent.find((x) => x.ms >= (e.end_ms ?? 0)); if (when) late = ear.late = Math.max(ear.late ?? 0, ear.lastWord - when.wall); hearOut(); }
        return;
      case 'session.output_transcript.delta':
        if (line && e.delta) { line.heard += lettersOf(e.delta); step(); }
        return;
      case 'session.output_audio.delta':
        if (e.delta) sound(Buffer.from(e.delta, 'base64'));
        return;
      case 'session.delegation.created':
        // Any quiet note cancels the spoken acknowledgement.
        if (e.delegation) send('session.thinking.append', { delegation_id: e.delegation.id, content: '' });
        return;
      case 'error': {
        const code = codeOf(e.error?.code);
        options.log(`voice: the live service reported ${code}`);
        if (state === 'starting') end(faultOf(code));
        else if (UNPAID.test(code)) void self.close('unpaid');
        else if (line && e.error?.client_event_id === line.id) line.end();
        // Moderation may take the sound away without a word about which. Before the first of it the local voice can still say the line.
        else if (line && line.released === undefined && !e.error?.client_event_id) cut(line);
        return;
      }
      default:
    }
  }

  function sound(pcm: Buffer): void {
    const now = Date.now();
    const quiet = silent(pcm);
    if (!line) { if (!quiet) strayAt = now; return; }
    if (line.released === undefined) {
      if (!quiet) line.firstVoice ??= now;
      if (line.firstVoice !== undefined) line.held.push(pcm);
    } else if (quiet) line.hush.push(pcm);
    else if (said(line) && now - line.lastVoice >= at.GAP_AFTER_MS + pcm.length / at.BYTES_PER_MS) return cut(line);
    else {
      for (const b of line.hush.splice(0)) line.put(b);
      line.put(pcm);
      line.spoken += pcm.length;
      line.lastVoice = now;
    }
    step();
  }

  /** The last word was heard, and there was time enough to say it all. */
  const said = (l: Line): boolean => l.matched && l.spoken / at.BYTES_PER_MS >= l.wanted.length * at.FASTEST_MS_PER_CHAR && beyond(l.heard, l.wanted) !== undefined;

  /** Decides what the sound of the moment is and whether the line is over. */
  function step(): void {
    const l = line;
    if (!l) return;
    const now = Date.now();
    if (!l.matched) {
      const start = begins(l.heard, l.wanted);
      if (start) l.matched = true;
      else if (start === false) {
        // Its own words, not the ones it was asked to say.
        l.held.length = 0;
        delete l.firstVoice;
        l.doubtful = true;
        l.heard = l.heard.slice(-4);
        if (l.released !== undefined) return cut(l);
      }
    }
    const extra = l.matched ? beyond(l.heard, l.wanted) : undefined;
    if (l.released === undefined) {
      if (l.firstVoice !== undefined && (l.matched || !l.doubtful && (opens(l.heard, l.wanted) || !l.heard && now - l.firstVoice >= at.TRUST_MS))) {
        l.released = now;
        l.lastVoice = now;
        mute = 0;
        l.begin();
        for (const b of l.held.splice(0)) { l.put(b); l.spoken += b.length; }
      } else if (now - l.asked >= at.FIRST_SOUND_MS) {
        cut(l);
        if (++mute >= at.MAX_MUTE) { options.log('voice: the live service does not say its lines'); void self.close('failed'); }
      }
      return;
    }
    if (extra !== undefined && extra > (said(l) ? 1 : 12) || now - l.released >= l.limit) return cut(l);
    if (now - l.lastVoice >= (extra !== undefined ? at.QUIET_MS : at.PAUSE_MS)) l.end();
  }
  function cut(l: Line): void {
    l.end();
    instruct(HUSH);
  }

  const tidy = (words: string): string => words.replace(/\s+/g, ' ').trim().slice(0, 2000);
  function hearOut(): void {
    const e = ear;
    if (!e) return;
    const now = Date.now();
    if (!e.released) {
      const words = tidy(e.words);
      if (e.soon && words && words !== e.told && now - lastPush >= at.SOON_MS && now - e.lastWord >= at.SOON_MS && e.reached >= e.until - at.NEAR_MS) { e.told = words; e.soon(words); }
      return;
    }
    // Sound that was kept until the start is only heard as time goes on.
    const from = Math.max(e.released.wall, startedWall + e.released.ms);
    const quiet = now - Math.max(from, e.lastWord);
    const whole = tidy(e.words);
    const near = e.reached >= e.released.ms - at.NEAR_MS && now - e.released.wall >= late + at.LATE_MORE_MS && now - e.lastWord >= at.SETTLE_MS;
    if (whole && (near || quiet >= at.SETTLE_OPEN_MS) || now - from >= at.SETTLE_MAX_MS) e.settle(whole || null);
  }

  const ticker = setInterval(() => {
    if (state !== 'open') return;
    const now = Date.now();
    if (!(ear && !ear.released && now - lastPush < at.GAP_MS)) {
      // The service lives on the time of its input. Without sound it would neither finish a transcript nor speak.
      const missing = Math.min(1_000, now - startedWall - sent / at.BYTES_PER_MS);
      if (missing >= at.TICK_MS / 2) { const b = Buffer.alloc(Math.floor(missing) * at.BYTES_PER_MS); audio(b); if (ear) ear.filled += b.length; }
    }
    hearOut();
    step();
    notify();
  }, at.TICK_MS);
  ticker.unref();
  void options.after.then(connect, connect);

  const self: Session = {
    get state() { return state; },
    usedAt: Date.now(),
    idle: () => !ear && !line && waitingLines === 0,
    // Without a final word from the service the clock on the wall decides, so that a broken connection is never free.
    seconds: () => Math.max(startedWall ? at.OPENING_SECONDS : 0, final ? reported : askedWall ? Math.max(reported, Math.ceil(((endedWall || Date.now()) - askedWall) / 1000)) : 0),
    over,

    listen(soon) {
      // Whoever begins to speak is not talked over, and what the service says meanwhile is not the line any more.
      if (line) cut(line);
      ear?.settle(null);
      self.usedAt = Date.now();
      lastPush = Date.now();
      let odd: Buffer = Buffer.alloc(0);
      let took = 0;
      let result: string | null | undefined;
      let give: ((text: string | null) => void) | undefined;
      const sentMs = (): number => (sent + boxed) / at.BYTES_PER_MS;
      const mine: Ear = {
        mark: Math.max(0, startedWall ? Math.min(sentMs(), Date.now() - startedWall) : 0), words: '', reached: 0, lastWord: 0, until: 0, sent: [], filled: 0, told: '', soon,
        settle(text) {
          if (result !== undefined) return;
          result = text;
          if (ear === mine) ear = undefined;
          self.usedAt = Date.now();
          give?.(text);
          notify();
        },
      };
      ear = mine;
      return {
        push(pcm) {
          if (result !== undefined || mine.released || took >= at.MAX_SENTENCE_MS * at.BYTES_PER_MS) return;
          const all = Buffer.concat([odd, pcm]);
          const whole = all.subarray(0, all.length - all.length % 2);
          odd = all.subarray(whole.length);
          if (!whole.length) return;
          // A pause arrives late, once speech goes on. What was already put in for it is not needed twice.
          if (mine.filled >= whole.length && silent(whole, at.ROOM_RMS)) { mine.filled -= whole.length; return; }
          mine.filled = 0;
          took += whole.length;
          lastPush = Date.now();
          if (state === 'open') audio(whole);
          else if (state === 'starting') { outbox.push(whole); boxed += whole.length; }
          mine.until = sentMs();
          mine.sent.push({ ms: mine.until, wall: lastPush });
        },
        end() {
          if (result !== undefined) return Promise.resolve(result);
          // The page keeps the silence after the last word to itself. That time has already been waited.
          mine.released ??= { wall: lastPush, ms: mine.until };
          const answer = new Promise<string | null>((resolve) => { const before = give; give = (text) => { before?.(text); resolve(text); }; });
          hearOut();
          return answer;
        },
        abort() { mine.settle(null); },
      };
    },

    async say(text, language, loudness, signal) {
      // Marks that mean something in an instruction are not part of what a person says.
      const plain = text.replace(/[<>[\]{}\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const wanted = lettersOf(plain);
      if (!wanted || plain.length > at.MAX_LINE_CHARS || waitingLines >= at.MAX_LINES_WAITING) return null;
      waitingLines++;
      const before = turn;
      let over!: () => void;
      turn = new Promise<void>((r) => { over = r; });
      await before;
      const free = await until(() => state === 'open' && !ear, signal);
      waitingLines--;
      if (!free) { over(); return null; }
      return new Promise((resolve) => {
        const quit = (): void => { if (line === mine) cut(mine); };
        const sink = pipe(quit);
        const now = Date.now();
        const mine: Line = {
          id: instruct(`Read the following ${language === 'ru' ? 'Russian ' : ''}text exactly, without an introduction or explanation${HOW[loudness]}: <say>${plain}</say>`),
          wanted, heard: '', asked: now, held: [], doubtful: now - strayAt < at.TRUST_MS, matched: false, lastVoice: now, spoken: 0, hush: [],
          limit: Math.min(at.MAX_LINE_MS, at.LINE_MS + plain.length * at.LINE_MS_PER_CHAR),
          put: sink.put,
          begin: () => resolve(sink.out),
          end() {
            if (line !== mine) return;
            line = undefined;
            signal.removeEventListener('abort', quit);
            self.usedAt = Date.now();
            sink.end();
            // Means nothing when the line had begun.
            resolve(null);
            over();
            notify();
          },
        };
        line = mine;
        signal.addEventListener('abort', quit);
      });
    },

    async close(how = 'closed') {
      if (state === 'starting') end(how);
      if (state === 'open') {
        state = 'closing';
        leaving = how;
        ear?.settle(null);
        line?.end();
        notify();
        send('session.close');
        setTimeout(() => end(leaving), at.CLOSE_MS).unref();
      }
      await over;
    },
  };
  return self;
}
