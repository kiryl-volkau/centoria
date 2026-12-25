// Puts a mended module in the place of the one somebody carries already, without giving it anew: same wish, same bearers, same hunger and
// memories, only what was not true of it becomes so. The operator asks for it with a file in the directory of this world, see ops/mend.ts.
// What comes in passes the same check as everything a mind writes, and what the engine never does to a child it does not do for this either.
import { existsSync, lstatSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { inventionOf } from './grant.ts';
import { settleLaid } from './laid.ts';
import { checkModule, dangling } from './module-form.ts';
import { turnOver } from './modules.ts';
import { MODULES } from './modules-switch.ts';
import { rest } from './programs.ts';
import type { Sim } from './sim.ts';
import type { World } from './world.ts';
import { BODY } from './strange-switch.ts';

export const REQUEST = 'mend-module.json';
const lines = z.array(z.string().trim().min(2).max(300)).max(40);
export const Mend = z.strictObject({ id: z.string().regex(/^gv_\w{4,40}$/), askedWall: z.number(), module: z.unknown(), says: lines.optional(), learns: lines.optional() });
export type Mend = z.infer<typeof Mend>;

/** Returns what came of it, in words for the log. Nothing changes when anything is wrong with it. */
export function mendModule(w: World, m: Mend): string {
  if (!MODULES.on) return 'refused: this world has no modules.'; const v = inventionOf(w, m.id); if (!v?.mod) return 'refused: there is no such module.'; const { value, faults } = checkModule(m.module); if (!value) return 'refused: ' + faults.join(' '); const loose = dangling(value); if (loose.length) return 'refused: ' + loose.join(' ');
  const kinds = new Set((value.kinds ?? []).map((k) => k.id)), lost = w.humans().find((p) => p.mods?.some((k) => k.id === v.id && k.kind && !kinds.has(k.kind))); if (lost) return 'refused: ' + lost.name + ' is of a kind that would be gone.';
  v.mod = value; v.code = value.code; if (m.says) v.says = m.says; if (m.learns) v.learns = m.learns; const all = [...w.humans(), ...w.guests()]; let n = 0;
  // Its code runs on with what it remembers. What the old one had begun and laid on others ends.
  for (const x of Object.values(v.worn)) { const g = x.prog ? w.store.t.program.get(x.prog) : undefined; if (!g) continue; rest(w, g); for (const q of all) settleLaid(w, q, g.id); g.code = value.code; g.says = v.says; g.faults = []; w.store.touch('program', g.id); }
  for (const p of all) if (p.mods?.some((k) => k.id === v.id)) { n++; turnOver(w, p); BODY.renew?.(w, p); w.touch(p); }
  w.store.touch('strange', v.id); w.store.emit({ kind: 'module.mended', filter: 'operator', text: v.name + ' was mended' }); w.store.commit(); return v.name + ' is mended for ' + n + (n === 1 ? ' person' : ' people') + ' who had it.';
}
/** The file goes away before anything else happens, so that a fall or a new start never asks twice. */
export function mendsAt(sim: Sim, dir: string, log: (line: string) => void): { close(): void } {
  const path = join(dir, REQUEST); const timer = setInterval(() => {
    try {
      if (!existsSync(path)) return; const s = lstatSync(path), sound = s.isFile() && s.size < 300_000 && s.uid === process.getuid?.() && !(s.mode & 0o022), text = sound ? readFileSync(path, 'utf8') : ''; rmSync(path, { force: true }); if (!sound) { log('a request to mend a module was left out. It has to be a small file of the operator that nobody else can write.'); return; }
      const r = Mend.safeParse(JSON.parse(text)); if (!r.success) { log('a request to mend a module was left out. It is not a request.'); return; } if (Math.abs(Date.now() - r.data.askedWall) > 10 * 60_000) { log('a request to mend a module was left out. It is too old.'); return; } log('the module ' + r.data.id + ': ' + mendModule(sim.w, r.data));
    } catch (e) { log('a request to mend a module broke off: ' + (e instanceof Error ? e.message : 'unknown').slice(0, 200)); }
  }, 3000); timer.unref(); return { close: () => clearInterval(timer) };
}
