// Who may come into this world beside its owner: accounts, invitations, rights and what was made of them. Kept beside the world, read by nobody but this server.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFileSync, chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Fault, Id } from '../shared/units.ts';
import type { VisitorSelf } from '../shared/visitor.ts';
import type { Right, UsedRow } from '../shared/players.ts';
import type { Config } from './config.ts';
import { part } from './parts.ts';
import { digest, scrypt } from './auth.ts';
import { newId } from './util.ts';

export const PLAYERS = part('players', 'CENTORIA_PLAYERS');
export type DoorSettings = Omit<NonNullable<Config['players']>, 'port'> & { port: number };
/** Where the door of the players is, or nothing if this world has none. What config.json says goes before what the world was founded with, so that it can always be shut. */
export const doorOf = (c: Config): DoorSettings | undefined => { const d = c.players ?? { bind: '127.0.0.1' }; return d.on ?? PLAYERS.on ? { ...d, port: d.port ?? c.port + 1 } : undefined; };

const HOUR = 3_600_000, DAYS = 14 * 24 * HOUR, OTHERS = 40;
export interface Account {
  id: Id; name: string; salt: string; hash: string; sessions: Record<string, number>; madeWall: number; lastWall?: number; rights: Right[]; agreedWall: number;
  banned?: true; silent?: true; /** Who they are in the world. */ person?: Id; /** The body they chose before their first visit. */ self?: VisitorSelf; /** Where they left. */ at?: [number, number]; leftT?: number; site?: Id; againWall?: number;
  /** Other accounts, or 'owner'. */ mutes: string[]; blocks: string[]; total: { answers: number; listenMs: number; voiceMs: number };
}
export interface Invite { id: Id; digest: string; label: string; left: number; untilWall: number; site?: Id; by?: string }
export interface Report { id: Id; wall: number; by: string; about: Id; name: string; place: string; why?: string }
interface Saved { door: { on: boolean; join: 'invite' | 'open'; voice: boolean; most: number; answers: number; listen: number; fromWall?: number; toWall?: number }; accounts: Account[]; invites: Invite[]; reports: Report[] }

/** So many at once and so many a second. */
export class Bucket {
  private n: number; private at = Date.now(); private readonly rate: number; private readonly most: number;
  constructor(rate: number, most: number) { this.rate = rate; this.most = this.n = most; }
  take(k = 1): boolean { const now = Date.now(); this.n = Math.min(this.most, this.n + ((now - this.at) / 1000) * this.rate); this.at = now; if (this.n < k) return false; this.n -= k; return true; }
}
/** Letters, spaces, hyphens and apostrophes. Whatever could be read as markup or as a sign of the page is no name. */
export const NAME = /^\p{L}[\p{L}\p{M}' -]{0,38}[\p{L}\p{M}]$/u;
const LOGIN = /^[\p{L}\p{N}][\p{L}\p{N}._ -]{0,28}[\p{L}\p{N}]$/u, plain = (s: string): string => s.normalize('NFKC').trim().replace(/\s+/g, ' '), key = (s: string): string => plain(s).toLowerCase();
const no = (code: Fault['code'], message: string, retryable?: true): Fault => ({ code, message, ...(retryable ? { retryable } : {}) });

export class Players {
  readonly saved: Saved; private readonly path: string; private readonly usedPath: string; private readonly byToken = new Map<string, Account>(); private readonly late = new Map<string, { fails: number; until: number }>(); private hashing = 0; private readonly fresh = new Bucket(20 / 3600, 20); private last: UsedRow[] = [];
  constructor(dir: string) {
    this.path = join(dir, 'players.json'); this.usedPath = join(dir, 'players-used.jsonl');
    this.saved = existsSync(this.path) ? (JSON.parse(readFileSync(this.path, 'utf8')) as Saved) : { door: { on: false, join: 'invite', voice: true, most: 8, answers: 30, listen: 20 }, accounts: [], invites: [], reports: [] };
    for (const a of this.saved.accounts) for (const d of Object.keys(a.sessions)) this.byToken.set(d, a);
    try { this.last = readFileSync(this.usedPath, 'utf8').trim().split('\n').slice(-80).flatMap((l) => { try { return [JSON.parse(l) as UsedRow]; } catch { return []; } }); } catch { /* Nothing was used yet. */ }
  }
  /** Whole or not at all, so that a crash never leaves half a file. */
  save(): void { const t = this.path + '.new'; writeFileSync(t, JSON.stringify(this.saved), { mode: 0o600 }); chmodSync(t, 0o600); renameSync(t, this.path); }
  account(id: Id | undefined): Account | undefined { return id ? this.saved.accounts.find((a) => a.id === id) : undefined; }
  owning(person: Id | undefined): Account | undefined { return person ? this.saved.accounts.find((a) => a.person === person) : undefined; }

  /** What somebody did with a right, for the owner. The same thing again within a minute is one line. */
  used(who: string, right: string, what: string): void {
    const l = this.last.findLast((x) => x.who === who && x.right === right && x.what === what); if (l && Date.now() - l.wall < 60_000) return;
    const row: UsedRow = { wall: Date.now(), who, right, what }; this.last.push(row); if (this.last.length > 200) this.last.splice(0, 100); try { appendFileSync(this.usedPath, JSON.stringify(row) + '\n', { mode: 0o600 }); } catch { /* The page still shows it. */ }
  }
  private readonly guests = new Map<Id, Guest>();
  /** The one record of a signed-in account while this server runs, however many windows it has open. */
  guest(a: Account): Guest { let g = this.guests.get(a.id); if (!g || g.account !== a) this.guests.set(a.id, (g = new Guest(a, this))); return g; }
  recent(): UsedRow[] { return this.last.slice(-60).reverse(); }

  // Coming in

  /** A hash takes 64 MB for a moment. Two at a time, or a crowd at the door would weigh down the world. */
  private async hash(password: string, salt: Buffer): Promise<Buffer | null> { if (this.hashing >= 2) return null; this.hashing++; try { return await scrypt(password.slice(0, 200), salt); } finally { this.hashing--; } }
  async register(name: string, password: string, code: string | undefined): Promise<{ token: string; expires: number } | Fault> {
    const s = this.saved, shown = plain(name), open = s.door.join === 'open'; if (!LOGIN.test(shown)) return no('invalid', 'A name has 2 to 30 letters or numbers.'); if (password.length < 10 || password.length > 200) return no('invalid', 'Choose a password of at least 10 characters.');
    const invite = (): Invite | undefined => { const d = digest((code ?? '').trim()); return s.invites.find((x) => x.digest === d && x.left > 0 && x.untilWall > Date.now()); };
    if (code && !invite() || !code && !open) return no('forbidden', code ? 'This invitation is used up or has ended.' : 'You need an invitation to register here.');
    if (s.accounts.length >= OTHERS * 5) return no('exhausted', 'Nobody new can register now.'); if (!code && !this.fresh.take()) return no('exhausted', 'Too many people are registering. Try again later.', true);
    // Whoever holds an invitation may learn that a name is taken. Nobody else gets this far.
    if (s.accounts.some((a) => key(a.name) === key(shown))) return no('conflict', 'That name is taken. Choose another one.');
    const salt = randomBytes(16), hash = await this.hash(password, salt); if (!hash) return no('exhausted', 'Too many people at the door. Try again in a moment.', true);
    const i = code ? invite() : undefined; if (code && !i) return no('forbidden', 'This invitation is used up or has ended.'); if (s.accounts.some((a) => key(a.name) === key(shown))) return no('conflict', 'That name is taken. Choose another one.');
    if (i) i.left--; const now = Date.now(), a: Account = { id: newId('ac'), name: shown, salt: salt.toString('base64'), hash: hash.toString('base64'), sessions: {}, madeWall: now, rights: [], agreedWall: now, mutes: [], blocks: [], total: { answers: 0, listenMs: 0, voiceMs: 0 }, ...(i?.site ? { site: i.site } : {}) };
    s.accounts.push(a); return this.issue(a);
  }
  async login(name: string, password: string): Promise<{ token: string; expires: number } | Fault> {
    const k = key(name).slice(0, 60), l = this.late.get(k); if (l && Date.now() < l.until) return no('exhausted', 'Too many attempts. Wait a moment and try again.', true);
    const a = this.saved.accounts.find((x) => key(x.name) === k), salt = a ? Buffer.from(a.salt, 'base64') : Buffer.alloc(16), hash = await this.hash(password, salt); if (!hash) return no('exhausted', 'Too many people at the door. Try again in a moment.', true);
    // An unknown name takes as long as a wrong password and says the same.
    if (!a || !timingSafeEqual(hash, Buffer.from(a.hash, 'base64'))) { const f = (this.late.get(k)?.fails ?? 0) + 1; this.late.set(k, { fails: f, until: f >= 5 ? Date.now() + Math.min(60_000, 2000 * 2 ** (f - 5)) : 0 }); if (this.late.size > 500) this.late.delete(this.late.keys().next().value!); return no('unauthorized', 'That name and password do not match.'); }
    this.late.delete(k); if (a.banned) return no('forbidden', 'The owner of this world does not let you in any more.'); return this.issue(a);
  }
  private issue(a: Account): { token: string; expires: number } {
    const token = randomBytes(32).toString('base64url'), d = digest(token), expires = Date.now() + DAYS, all = Object.entries(a.sessions).filter(([, e]) => e > Date.now()).sort((x, y) => y[1] - x[1]);
    for (const x of Object.keys(a.sessions)) this.byToken.delete(x); a.sessions = Object.fromEntries([[d, expires], ...all.slice(0, 4)]); for (const x of Object.keys(a.sessions)) this.byToken.set(x, a); a.lastWall = Date.now(); this.save(); return { token, expires };
  }
  check(token: string | undefined): Account | undefined { if (!token || token.length > 100) return undefined; const d = digest(token), a = this.byToken.get(d); return a && !a.banned && (a.sessions[d] ?? 0) > Date.now() ? a : undefined; }
  logout(token: string | undefined): void { const d = token && digest(token), a = d && this.byToken.get(d); if (!a) return; delete a.sessions[d]; this.byToken.delete(d); this.save(); }
  private forget(a: Account): void { for (const d of Object.keys(a.sessions)) this.byToken.delete(d); a.sessions = {}; }

  // What the owner decides

  invite(label: string, uses: number, days: number, site?: Id, by?: string): string { const code = randomBytes(18).toString('base64url'); this.saved.invites = [...this.saved.invites.filter((x) => x.left > 0 && x.untilWall > Date.now()), { id: newId('in'), digest: digest(code), label, left: uses, untilWall: Date.now() + days * 24 * HOUR, ...(site ? { site } : {}), ...(by ? { by } : {}) }].slice(-60); this.save(); return code; }
  uninvite(id: Id): void { this.saved.invites = this.saved.invites.filter((x) => x.id !== id); this.save(); }
  rights(a: Account, r: readonly Right[]): void { a.rights = [...new Set(r)]; this.save(); }
  ban(a: Account, on: boolean): void { if (on) { a.banned = true; a.rights = []; this.forget(a); } else delete a.banned; this.save(); }
  remove(a: Account): void { this.forget(a); this.saved.accounts = this.saved.accounts.filter((x) => x !== a); for (const x of this.saved.accounts) { x.mutes = x.mutes.filter((y) => y !== a.id); x.blocks = x.blocks.filter((y) => y !== a.id); } this.saved.reports = this.saved.reports.filter((x) => x.about !== a.id); this.save(); }
  report(r: Omit<Report, 'id' | 'wall'>): void { this.saved.reports = [...this.saved.reports.filter((x) => x.by !== r.by || x.about !== r.about), { id: newId('rp'), wall: Date.now(), ...r }].slice(-100); this.save(); }
}

/** One signed-in player for as long as this server runs: how much they may do in a moment, and what of the shared computer they used in the last hour. */
export class Guest {
  readonly account: Account; readonly players: Players;
  readonly requests = new Bucket(40, 300); readonly messages = new Bucket(25, 80); readonly words = new Bucket(0.5, 6); readonly frames = new Bucket(27, 60);
  /** Sentences that reached them. Only these are spoken or translated for them. */ readonly said = new Set<Id>();
  listening = false; strikes = 0; insideWall?: number; answers: number[] = []; private heard: { wall: number; ms: number }[] = [];
  constructor(account: Account, players: Players) { this.account = account; this.players = players; }
  may(r: Right): boolean { return this.account.rights.includes(r) || this.account.rights.includes('all'); }
  used(r: Right, what: string): void { this.players.used(this.account.name, r, what); }
  private readWall = 0;
  /** They read what only the Keeper sees. Noted once in ten minutes, for a page asks again and again. */
  reads(): void { if (Date.now() - this.readWall > 600_000) { this.readWall = Date.now(); this.used('see', 'read the records of the Keeper'); } }
  catch(id: Id): void { this.said.add(id); if (this.said.size > 300) this.said.delete(this.said.values().next().value!); }
  answersHour(): number { const from = Date.now() - HOUR; while (this.answers.length && this.answers[0]! < from) this.answers.shift(); return this.answers.length; }
  listenedHour(): number { const from = Date.now() - HOUR; this.heard = this.heard.filter((x) => x.wall > from); return this.heard.reduce((n, x) => n + x.ms, 0); }
  answered(): void { this.answers.push(Date.now()); this.account.total.answers++; }
  listened(ms: number): void { this.heard.push({ wall: Date.now(), ms }); this.account.total.listenMs += ms; }
}
