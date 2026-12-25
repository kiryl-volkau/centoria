import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { writePrivate } from '../store.ts';

// What the operator allowed, and how much of it was used. The count lies beside the key in a private file.

const Allowed = z.object({ key: z.string().regex(/^[\x21-\x7e]{8,500}$/), minutes: z.number().min(0).max(1_000_000), setWall: z.number() });
const Used = z.object({ setWall: z.number(), seconds: z.number().min(0) });
const LOOK_MS = 500;

export type Allowed = z.infer<typeof Allowed>;
/** Something that costs while it is open. seconds never counts less than what is known to be billed. */
export interface Running { seconds(): number }

export interface Meter {
  /** undefined without a readable file. Looks at the file again when it changed. */
  allowed(): Allowed | undefined;
  present(): boolean;
  /** Changes with every new version of the file. */
  version(): string;
  /** The count is there but cannot be read. */
  lost(): boolean;
  used(): number;
  left(): number;
  add(r: Running): void;
  /** Final count of one that ended. */
  settle(r: Running): void;
  save(): Promise<void>;
}

export function createMeter(path: string | undefined, log: (line: string) => void): Meter {
  const usedPath = path && join(dirname(path), 'voice-used.json');
  const running = new Map<Running, number>();
  let version = '';
  let looked = 0;
  let allowed: Allowed | undefined;
  let base = 0;
  /** A count that cannot be read is no reason to start from zero. */
  let unknown = false;
  let saved = '';
  let writing: Promise<void> = Promise.resolve();

  function look(): void {
    if (!path || Date.now() - looked < LOOK_MS) return;
    looked = Date.now();
    let now = '';
    try { const s = statSync(path); now = [s.ino, s.size, s.mtimeMs].join(); } catch { /* no file, no live voice */ }
    if (now === version) return;
    version = now;
    const before = allowed?.setWall;
    allowed = undefined;
    if (!now) return;
    try { allowed = Allowed.parse(JSON.parse(readFileSync(path, 'utf8'))); } catch { log('voice: the file with the key is unreadable'); return; }
    if (allowed.setWall !== before) begin(allowed.setWall);
  }

  /** What was counted for another permission does not count for this one. */
  function begin(setWall: number): void {
    base = 0;
    unknown = false;
    for (const r of running.keys()) running.set(r, r.seconds());
    let text: string;
    let written: number;
    try { text = readFileSync(usedPath!, 'utf8'); written = statSync(usedPath!).mtimeMs; } catch { return; }
    try {
      const u = Used.parse(JSON.parse(text));
      if (u.setWall === setWall) base = u.seconds;
    } catch {
      // Older than the permission, so it was about another one.
      if (written < setWall) return;
      unknown = true;
      log('voice: the count of used minutes is unreadable, the live voice stays off');
    }
  }

  const used = (): number => { look(); let sum = base; for (const [r, from] of running) sum += Math.max(0, r.seconds() - from); return sum; };
  return {
    allowed: () => { look(); return allowed; },
    present: () => { look(); return version !== ''; },
    version: () => { look(); return version; },
    lost: () => { look(); return unknown; },
    used,
    left: () => { const u = used(); return !allowed || unknown ? 0 : allowed.minutes * 60 - u; },
    add(r) { running.set(r, r.seconds()); },
    settle(r) {
      const from = running.get(r);
      if (from === undefined) return;
      base += Math.max(0, r.seconds() - from);
      running.delete(r);
    },
    save() {
      const seconds = Math.ceil(used());
      if (!allowed || unknown || !usedPath) return writing;
      const text = JSON.stringify({ setWall: allowed.setWall, seconds });
      if (text === saved) return writing;
      saved = text;
      return (writing = writing.then(() => writePrivate(usedPath, text)).catch(() => { saved = ''; log('voice: the count of used minutes could not be saved'); }));
    },
  };
}
