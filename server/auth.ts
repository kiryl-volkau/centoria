// One local operator. Passwords are salted and hashed, sessions expire, and first setup needs a code from this machine.
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Fault } from '../shared/units.ts';

const DAYS = 14 * 86_400_000, N = 1 << 16;
export const scrypt = (p: string, salt: Buffer): Promise<Buffer> => new Promise((ok, no) => scryptCb(p.normalize('NFKC'), salt, 32, { N, r: 8, p: 1, maxmem: 256 * N * 8 } satisfies ScryptOptions, (e, k) => (e ? no(e) : ok(k))));
export const digest = (s: string): string => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string): boolean => timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
interface Saved { username: string; salt: string; hash: string; sessions: Record<string, number> }

export class Auth {
  private path: string; readonly codePath: string; private saved?: Saved; private code?: string; private fails = 0; private lockedUntil = 0;
  constructor(dir: string) {
    this.path = join(dir, 'operator.json'); this.codePath = join(dir, 'setup-code.txt');
    if (existsSync(this.path)) this.saved = JSON.parse(readFileSync(this.path, 'utf8')) as Saved;
    else { this.code = Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('').replace(/(.{4})(?=.)/g, '$1-'); writeFileSync(this.codePath, this.code + '\n', { mode: 0o600 }); chmodSync(this.codePath, 0o600); }
  }
  get needsSetup(): boolean { return !this.saved; }
  get username(): string | undefined { return this.saved?.username; }
  private save(): void { writeFileSync(this.path, JSON.stringify(this.saved), { mode: 0o600 }); chmodSync(this.path, 0o600); }
  private throttle(): Fault | null { return Date.now() < this.lockedUntil ? { code: 'exhausted', message: 'Too many attempts. Wait a moment and try again.', retryable: true } : null; }
  private miss(message: string): Fault { this.fails++; if (this.fails >= 5) this.lockedUntil = Date.now() + Math.min(300_000, 5000 * 2 ** (this.fails - 5)); return { code: 'unauthorized', message }; }
  async setup(code: string, username: string, password: string): Promise<{ token: string; expires: number } | Fault> {
    if (this.saved || !this.code) return { code: 'conflict', message: 'A Keeper already exists here.' };
    const t = this.throttle(); if (t) return t;
    if (!same(code.trim().toLowerCase().replaceAll('-', ''), this.code.replaceAll('-', ''))) return this.miss('That setup code is not right.');
    if (username.trim().length < 2 || username.length > 60) return { code: 'invalid', message: 'Choose a username of 2 to 60 characters.' };
    if (password.length < 10 || password.length > 200) return { code: 'invalid', message: 'Choose a password of at least 10 characters.' };
    const salt = randomBytes(16), hash = await scrypt(password, salt);
    if (this.saved) return { code: 'conflict', message: 'A Keeper already exists here.' };
    this.saved = { username: username.trim(), salt: salt.toString('base64'), hash: hash.toString('base64'), sessions: {} }; delete this.code; rmSync(this.codePath, { force: true });
    return this.issue();
  }
  async login(username: string, password: string): Promise<{ token: string; expires: number } | Fault> {
    if (!this.saved) return { code: 'conflict', message: 'Set up the Keeper first.' };
    const t = this.throttle(); if (t) return t;
    const hash = await scrypt(password.slice(0, 200), Buffer.from(this.saved.salt, 'base64'));
    if (!same(username.trim(), this.saved.username) || !timingSafeEqual(hash, Buffer.from(this.saved.hash, 'base64'))) return this.miss('That username and password do not match.');
    return this.issue();
  }
  private issue(): { token: string; expires: number } {
    this.fails = 0; const token = randomBytes(32).toString('base64url'), expires = Date.now() + DAYS, s = this.saved!.sessions;
    for (const [k, e] of Object.entries(s)) if (e < Date.now()) delete s[k]; s[digest(token)] = expires; this.save(); return { token, expires };
  }
  check(token: string | undefined): number | undefined { const e = token ? this.saved?.sessions[digest(token)] : undefined; return e && e > Date.now() ? e : undefined; }
  logout(token: string | undefined): void { if (token && this.saved) { delete this.saved.sessions[digest(token)]; this.save(); } }
}
