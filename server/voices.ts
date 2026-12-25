// The real voices of people who are in the world, passed on to those who stand in earshot. Sound goes in and out. It is never kept, written down or listened to here.
import type { WebSocket } from 'ws';
import type { Id } from '../shared/units.ts';
import { VOICE_FRAME, VOICE_HEAD, type VoiceDown, type VoiceNear } from '../shared/players.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { Bucket, type Guest, type Players } from './players.ts';
import { dist2 } from './util.ts';

const REACH = { whisper: 2.5, normal: 16, shout: 75 }, LATELY = 10 * 60_000, OWNER = 'owner';
interface Line { ws: WebSocket; who: string; guest?: Guest; person: () => Person | undefined; loud: keyof typeof REACH; frames: Bucket; heard: Map<string, { wall: number; level: number; wall_: boolean; what: string; id: Id }>; shown: string }
export class Voices {
  private readonly lines = new Map<string, Line>(); private readonly numbers = new Map<string, number>(); private readonly pairs = new Map<string, { wall: number; gain: number; muffled: boolean }>(); private readonly w: World; private readonly players: Players; private ticked = 0;
  constructor(w: World, players: Players) { this.w = w; this.players = players; }
  /** One line for each person. A new window takes over from the old one. */
  attach(ws: WebSocket, person: () => Person | undefined, guest?: Guest): void {
    const who = guest?.account.id ?? OWNER, line: Line = { ws, who, ...(guest ? { guest } : {}), person, loud: 'normal', frames: guest?.frames ?? new Bucket(27, 60), heard: new Map(), shown: '' }; this.lines.get(who)?.ws.close(4001, 'taken over'); this.lines.set(who, line); if (!this.numbers.has(who)) this.numbers.set(who, 1 + this.numbers.size);
    ws.on('message', (raw, binary) => {
      if (binary) { const b = raw as Buffer; if (b.length !== VOICE_FRAME) { ws.close(1008, 'not a sound'); return; } if (line.frames.take()) this.pass(line, b); return; }
      if (guest && !guest.messages.take()) { ws.close(1008, 'too much'); return; } let m; try { m = JSON.parse(String(raw)) as { type?: unknown; loudness?: unknown }; } catch { return; } if (m?.type === 'loud' && typeof m.loudness === 'string' && Object.hasOwn(REACH, m.loudness)) line.loud = m.loudness as Line['loud'];
    });
    ws.on('close', () => { if (this.lines.get(who) === line) this.lines.delete(who); }); ws.on('error', () => ws.close());
  }
  close(who: string): void { this.lines.get(who)?.ws.close(1000, 'left'); }
  /** What of a voice arrives. Walls and doors take their part, as they do for the voices of residents. */
  private between(a: Person, b: Person, loud: Line['loud']): { gain: number; muffled: boolean } {
    const k = a.id + b.id + loud, had = this.pairs.get(k), now = Date.now(); if (had && now - had.wall < 200) return had; const { w } = this, x = w.at(a), y = w.at(b), gain = w.space.hears(x, y, REACH[loud]), clear = Math.max(0, 1 - dist2(x, y) / REACH[loud]), got = { wall: now, gain, muffled: gain < clear * 0.8 && !w.space.sees(x, y, 80) }; if (this.pairs.size > 400) this.pairs.clear(); this.pairs.set(k, got); return got;
  }
  private barred(a: Line, b: Line): boolean { const of = (l: Line, o: Line): boolean => (l.guest ? l.guest.account.blocks : this.owner.blocks).includes(o.who); return of(a, b) || of(b, a); }
  /** The owner's own list lasts as long as the server runs. */
  readonly owner = { mutes: [] as string[], blocks: [] as string[] };
  private lists(l: Line): { mutes: string[]; blocks: string[] } { return l.guest?.account ?? this.owner; }
  private allowed(l: Line): boolean { return this.players.saved.door.voice && !l.guest?.account.silent; }
  /** Words of another person in person reached somebody. Whoever only writes can be muted, blocked and reported like everybody else. */
  met(speaker: Id, guest?: Guest): void { const who = this.whoIs(speaker), l = this.lines.get(guest?.account.id ?? OWNER), a = who ? this.w.person(speaker) : undefined, b = l?.person(), had = who ? l?.heard.get(who) : undefined; if (!who || !l || !a || !b || who === l.who || had && Date.now() - had.wall < 700) return; l.heard.set(who, { wall: Date.now(), level: 0, wall_: false, what: this.w.nameFor(b, a), id: speaker }); if (!this.numbers.has(who)) this.numbers.set(who, 1 + this.numbers.size); }
  private pass(from: Line, sound: Buffer): void {
    const a = from.person(); if (!a || !this.allowed(from) || !this.w.conscious(a)) return; if (from.guest) from.guest.account.total.voiceMs += 40; const at = this.w.at(a), n = this.numbers.get(from.who)!;
    for (const to of this.lines.values()) {
      if (to === from || to.ws.readyState !== 1) continue; const b = to.person(); if (!b || !this.w.conscious(b) || this.barred(from, to)) continue; const { gain, muffled } = this.between(a, b, from.loud); if (gain <= 0.02) continue;
      to.heard.set(from.who, { wall: Date.now(), level: gain, wall_: muffled, what: this.w.nameFor(b, a), id: a.id }); if (this.lists(to).mutes.includes(from.who) || to.ws.bufferedAmount > 64_000) continue;
      const me = this.w.at(b), out = Buffer.allocUnsafe(VOICE_HEAD + sound.length); out[0] = 1; out.writeUInt16LE(n, 1); out[3] = Math.round(255 * Math.min(1, gain)); out[4] = muffled ? 1 : 0; for (let i = 0; i < 3; i++) out.writeInt16LE(Math.max(-3000, Math.min(3000, Math.round((at[i]! - me[i]!) * 10))), 5 + 2 * i); sound.copy(out, VOICE_HEAD); to.ws.send(out, { binary: true });
    }
  }
  /** Twice a second everybody learns whom they hear, if that has changed. */
  step(): void {
    const now = Date.now(); if (now - this.ticked < 500) return; this.ticked = now;
    for (const l of this.lines.values()) { const mine = this.lists(l), list: VoiceNear[] = []; for (const [who, h] of l.heard) { if (now - h.wall > LATELY) { l.heard.delete(who); continue; } list.push({ n: this.numbers.get(who)!, id: h.id, what: h.what, level: now - h.wall < 700 ? Math.round(h.level * 10) / 10 : 0, wall: h.wall_, mute: mine.mutes.includes(who), block: mine.blocks.includes(who) }); } const m: VoiceDown = { type: 'voices', list, on: this.allowed(l) }, s = JSON.stringify(m); if (s !== l.shown && l.ws.readyState === 1) { l.shown = s; l.ws.send(s); } }
  }
  /** Mute, block or report somebody by the person they are in the world. Only whoever was heard or met can be meant. */
  whoIs(id: Id): string | undefined { return this.players.owning(id)?.id ?? (this.w.person(id)?.visitor && !this.w.person(id)?.player ? OWNER : undefined); }
  set(guest: Guest | undefined, id: Id, what: 'mutes' | 'blocks', on: boolean): boolean { const who = this.whoIs(id), l = guest?.account ?? this.owner; if (!who || who === (guest?.account.id ?? OWNER)) return false; l[what] = [...l[what].filter((x) => x !== who), ...(on ? [who] : [])].slice(-200); if (guest) this.players.save(); return true; }
  /** Whether words from one person are kept from another as well. */
  blocked(a: Id, b: Id): boolean { const x = this.whoIs(a), y = this.whoIs(b); if (!x || !y) return false; const of = (k: string): string[] => (k === OWNER ? this.owner.blocks : this.players.account(k)?.blocks ?? []); return of(x).includes(y) || of(y).includes(x); }
}
