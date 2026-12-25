import type { ClientMessage, ServerMessage } from '../../../shared/scene.ts';
import type { SessionInfo } from '../../../shared/api.ts';
import type { Fault } from '../../../shared/units.ts';
import { ApiError, get } from './api.ts';
import { t } from '../ui/words.ts';

export type LinkState = 'connecting' | 'open' | 'lost';
type Reply = Extract<ServerMessage, { type: 'reply' }>;
type WithRef = Extract<ClientMessage, { ref: string }>;
type Unref<T> = T extends unknown ? Omit<T, 'ref'> : never;

const REPLY_TIMEOUT = 20_000;
/** The weather alone arrives every second. Longer silence means that nobody is at the other end. */
const SILENCE = 20_000;

export class Socket {
  state: LinkState = 'connecting';
  /** Seconds until the next attempt, for the plain "connection lost" line. */
  retryAt = 0;
  private ws: WebSocket | null = null;
  private attempts = 0;
  private timer = 0;
  private stopped = false;
  private refs = 0;
  private heard = 0;
  private pulse = 0;
  /** Which attempt is the last one. An older one that comes back late opens nothing. */
  private turn = 0;
  /** Every look at the session route, for the name of the world and what it can do. */
  onSession: (s: SessionInfo) => void = () => {};
  /** What a player asks for with the address, and what happens when the door shuts behind them or another window takes over. */
  query: () => string = () => '';
  onShut: (code: number) => void = () => {};
  private waiting = new Map<string, { resolve: (r: Reply) => void; reject: (e: ApiError) => void; timer: number }>();
  private onMessage: (m: ServerMessage) => void;
  private onState: (s: LinkState) => void;
  private onSignedOut: () => void;

  constructor(onMessage: (m: ServerMessage) => void, onState: (s: LinkState) => void, onSignedOut: () => void) {
    this.onMessage = onMessage;
    this.onState = onState;
    this.onSignedOut = onSignedOut;
    // A phone cuts the line while it sleeps and seldom says so. Whoever looks again should not have to wait for that to be noticed.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    window.addEventListener('pageshow', () => this.wake());
    window.addEventListener('online', () => this.wake());
  }

  start(): void {
    this.stopped = false;
    window.clearInterval(this.pulse);
    this.pulse = window.setInterval(() => this.check(), 5000);
    void get<SessionInfo>('/api/session').then((s) => this.onSession(s), () => { /* The socket says what is wrong. */ });
    this.open();
  }

  stop(): void {
    this.stopped = true;
    window.clearTimeout(this.timer);
    window.clearInterval(this.pulse);
    this.ws?.close(1000);
    this.ws = null;
    this.failAll(t('closed'));
  }

  private wake(): void {
    if (this.stopped || this.state === 'connecting') return;
    this.attempts = 0;
    if (this.state === 'lost') { this.retryNow(); return; }
    const ws = this.ws, since = this.heard;
    // Time may stand still in the world, so silence alone proves nothing. A question that nobody answers does.
    if (Date.now() - since > 3000) void this.request({ type: 'power', id: 'here' }).catch(() => { /* No power has that name, and any answer will do. */ });
    window.setTimeout(() => { if (this.ws === ws && ws && this.heard === since) { this.cut(ws); } }, 4000);
  }
  private cut(ws: WebSocket): void {
    this.ws = null;
    try { ws.close(); } catch { /* Already gone. */ }
    this.failAll(t('lostBeforeAnswer'));
    this.later();
  }

  retryNow(): void {
    if (this.stopped || this.state === 'open') return;
    window.clearTimeout(this.timer);
    void this.attempt();
  }

  /** A sleeping laptop or a killed server can leave a socket that looks open for minutes. */
  private check(): void {
    const ws = this.ws;
    if (!ws || this.stopped || Date.now() - this.heard < SILENCE) return;
    this.cut(ws);
  }

  private set(state: LinkState): void {
    this.state = state;
    this.onState(state);
  }

  private open(): void {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws${this.query()}`);
    this.ws = ws;
    this.heard = Date.now();
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.attempts = 0;
      this.set('open');
    };
    ws.onmessage = (ev: MessageEvent<unknown>) => {
      if (this.ws !== ws || typeof ev.data !== 'string') return;
      this.heard = Date.now();
      let msg: ServerMessage;
      try { msg = JSON.parse(ev.data) as ServerMessage; } catch { return; }
      if (msg.type === 'reply') this.settle(msg);
      else this.onMessage(msg);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.stopped && (e.code === 4001 || e.code === 4003)) { this.stop(); this.onShut(e.code); return; }
      this.failAll(t('lostBeforeAnswer'));
      if (!this.stopped) this.later();
    };
  }

  private later(): void {
    const wait = Math.min(15_000, 600 * 1.8 ** this.attempts) * (0.8 + Math.random() * 0.4);
    this.attempts++;
    this.retryAt = Date.now() + wait;
    this.set('lost');
    this.timer = window.setTimeout(() => void this.attempt(), wait);
  }

  /** A closed socket does not say why. The session route does. */
  private async attempt(): Promise<void> {
    const mine = ++this.turn;
    try {
      const s = await get<SessionInfo>('/api/session');
      if (this.stopped || mine !== this.turn) return;
      this.onSession(s);
      if (!s.signedIn) { this.stop(); this.onSignedOut(); return; }
      this.open();
    } catch {
      if (!this.stopped && mine === this.turn) this.later();
    }
  }

  send(m: ClientMessage): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  /** A ref of one's own makes a second try recognisable as the same message. */
  request(m: Unref<WithRef>, ref = `c${++this.refs}`): Promise<Reply> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.waiting.delete(ref);
        reject(new ApiError({ code: 'timeout', message: t('noAnswer'), retryable: true }, 0));
      }, REPLY_TIMEOUT);
      this.waiting.set(ref, { resolve, reject, timer });
      if (!this.send({ ...m, ref } as WithRef)) {
        window.clearTimeout(timer);
        this.waiting.delete(ref);
        reject(new ApiError({ code: 'unavailable', message: t('linkLost'), retryable: true }, 0));
      }
    });
  }

  private settle(r: Reply): void {
    const w = this.waiting.get(r.ref);
    if (!w) return;
    this.waiting.delete(r.ref);
    window.clearTimeout(w.timer);
    if (r.ok) w.resolve(r);
    else w.reject(new ApiError(r.fault ?? { code: 'internal', message: t('refused') }, 0, r.data));
  }

  private failAll(message: string): void {
    const fault: Fault = { code: 'unavailable', message, retryable: true };
    for (const w of this.waiting.values()) { window.clearTimeout(w.timer); w.reject(new ApiError(fault, 0)); }
    this.waiting.clear();
  }
}
