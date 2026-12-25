// What the host remembers about each island: names, numbers and generated secrets. No resident content.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DeskLease, IslandKey, IslandSpec, Principal } from '../../shared/devices.ts';
import type { Id } from '../../shared/units.ts';

export interface Account { id: Id; handle: string; login: string; display: string; n: number; active: boolean }
/** uidBase is absent in records from before it was chosen at random. */
export interface IslandRecord { key: IslandKey; index: number; prefix: string; project: string; uidBase?: number; desk: Id; words: Record<string, string>; principals: Account[] }
export interface Secrets { key: string; codeHeader: string; codeSecret: string; codeToken: string; codeJwt: string }
interface Saved { islands: IslandRecord[]; leases: DeskLease[] }

// Account names that the system, the code host or the local addresses already use.
const TAKEN = new Set(('root daemon bin sys sync games man lp mail news uucp proxy backup list irc nobody ubuntu messagebus viewer shared steward ' +
  'admin api assets attachments avatar avatars captcha commits debug devtest error explore favicon.ico ghost issues login manifest.json metrics milestones new notifications org pulls raw repo repo-avatars robots.txt search serviceworker.js ssh_info swagger.v1.json user v2 gitea-actions gitea ' +
  'nogroup adm tty disk dialout fax voice cdrom floppy tape sudo audio dip operator src shadow utmp video sasl plugdev staff users git desk hall code apps').split(' '));

const UID_FIRST = 20_000;
export const UID_STEP = 2000;
export const uidBaseOf = (i: IslandRecord): number => i.uidBase ?? UID_FIRST + i.index * UID_STEP;

export function createRegistry(stateDir: string, project: string) {
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  chmodSync(stateDir, 0o700);
  const file = join(stateDir, 'islands.json');
  const saved: Saved = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Saved) : { islands: [], leases: [] };
  const put = (path: string, text: string): void => { writeFileSync(path + '.new', text, { mode: 0o600 }); renameSync(path + '.new', path); };
  const save = (): void => put(file, JSON.stringify(saved));

  function account(island: IslandRecord, p: Principal): Account {
    const known = island.principals.find((x) => x.id === p.id);
    if (known) { known.display = p.display; return known; }
    let base = p.handle.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[^a-z]+/, '').replace(/[-_]+$/, '').slice(0, 24) || 'person';
    if (TAKEN.has(base)) base = 'p-' + base;
    let login = base;
    for (let i = 2; island.principals.some((x) => x.login === login); i++) login = `${base}-${i}`;
    const made: Account = { id: p.id, handle: p.handle, login, display: p.display, n: island.principals.reduce((m, x) => Math.max(m, x.n), 0) + 1, active: true };
    if (made.n > 990) throw new Error('too many accounts on one island');
    island.principals.push(made);
    return made;
  }

  return {
    islands: (): IslandRecord[] => saved.islands,
    get: (key: IslandKey): IslandRecord | undefined => saved.islands.find((i) => i.key === key),
    put(spec: IslandSpec): IslandRecord {
      let island = saved.islands.find((i) => i.key === spec.key);
      if (!island) {
        const index = saved.islands.reduce((m, i) => Math.max(m, i.index), -1) + 1;
        // Visible from inside through name lookups and mount tables, so it must not say anything.
        const prefix = 'n' + createHash('sha256').update(randomBytes(16)).digest('hex').slice(0, 10);
        const part = spec.key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        let name = `${project}-${part || 'island'}`;
        if (saved.islands.some((i) => i.project === name)) name += '-' + index;
        // The kernel counts processes per user number across all containers, so two islands must not use the same numbers.
        const taken = new Set(saved.islands.map((i) => uidBaseOf(i)));
        let uidBase: number;
        do uidBase = UID_FIRST + randomInt(50, 5000) * UID_STEP; while (taken.has(uidBase));
        island = { key: spec.key, index, prefix, project: name, uidBase, desk: spec.desk, words: spec.words, principals: [] };
        saved.islands.push(island);
      }
      island.desk = spec.desk;
      island.words = spec.words;
      for (const p of spec.principals) account(island, p);
      save();
      return island;
    },
    /** Another world on this machine uses the same group name. Containers and volumes keep their own names. */
    rename(island: IslandRecord): void { island.project = `${island.project.replace(/-[0-9a-f]{6}$/, '')}-${island.prefix.slice(1, 7)}`; save(); },
    add(key: IslandKey, p: Principal): void { const i = saved.islands.find((x) => x.key === key); if (!i) throw new Error('unknown island'); account(i, p).active = true; save(); },
    retire(key: IslandKey, id: Id): void { const a = saved.islands.find((x) => x.key === key)?.principals.find((x) => x.id === id); if (a) { a.active = false; save(); } },
    lease: (id: Id): DeskLease | undefined => saved.leases.find((l) => l.id === id),
    keepLease(lease: DeskLease): void { saved.leases = [...saved.leases.filter((l) => l.id !== lease.id && l.expiresWall > Date.now() - 86_400_000), lease]; save(); },
    dropLease(id: Id): void { saved.leases = saved.leases.filter((l) => l.id !== id); save(); },
    secrets(island: IslandRecord): Secrets {
      const path = join(stateDir, `${island.prefix}.secret.json`);
      if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8')) as Secrets;
      const s: Secrets = {
        key: randomBytes(32).toString('hex'),
        // The code host trusts whoever knows this header name. Only the gate and the hall do.
        codeHeader: 'x-' + randomBytes(20).toString('hex'),
        codeSecret: randomBytes(48).toString('hex'), codeToken: randomBytes(48).toString('hex'), codeJwt: randomBytes(32).toString('base64url'),
      };
      put(path, JSON.stringify(s));
      return s;
    },
  };
}
export type Registry = ReturnType<typeof createRegistry>;
