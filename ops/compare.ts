// pnpm compare [world] [years]. Counts what the people of each village did, side by side, the same way as the Keeper's page does. Opens the record read-only, so the world may be running.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { NAME, currentWorld, worldDir } from '../server/config.ts';
import { Annals, ROWS } from '../server/annals.ts';
import type { Person, Site } from '../server/state.ts';
import { DAY } from '../shared/units.ts';

const [name = currentWorld(), last] = process.argv.slice(2).filter((x) => x !== '--'), path = NAME.test(name) || name === 'first' ? join(worldDir(name), 'world.sqlite') : '';
if (!existsSync(path)) { console.error(`There is no world called ${name}.`); process.exit(1); }
const db = new DatabaseSync(path, { readOnly: true }), meta = JSON.parse((db.prepare("SELECT v FROM meta WHERE k = 'world'").get() as { v: string }).v) as { t: number; sites: Site[]; calendar: { daysPerYear?: number } }, daysPerYear = meta.calendar.daysPerYear || 4;
const people = new Map((db.prepare("SELECT v FROM entity WHERE kind = 'person'").all() as { v: string }[]).map((r) => { const p = JSON.parse(r.v) as Person; return [p.id, p] as const; })), now = Math.max(meta.t, (db.prepare('SELECT max(t) AS t FROM event').get() as { t: number | null }).t ?? 0);
const years = Number(last) > 0 ? Math.ceil(Number(last)) : undefined, v = new Annals({ db, person: (id) => people.get(id), people: () => people.values(), sites: () => meta.sites, now: () => now, daysPerYear }).compare(years);

const line = (row: string, cells: (string | number)[]): void => console.log(row.padEnd(36) + cells.map((c) => String(c).padStart(12)).join('')), label = new Map(ROWS.map((r) => [r[0], r[2]]));
console.log(`${name}, ${years ? `the last ${years} years of ` : ''}${(now / DAY / daysPerYear).toFixed(1)} years. Everybody counts where they live.\n`);
line('', v.places.map((p) => p.label)); line('People alive', v.places.map((p) => p.living)); line('of them under sixteen', v.places.map((p) => p.under16)); line('Years lived by all together', v.places.map((p) => Math.round(p.lived))); line('Mean age at death', v.places.map((p) => (p.diedAt === undefined ? '-' : Math.round(p.diedAt))));
for (const r of v.rows) if (r.n.some(Boolean)) line(label.get(r.key) ?? r.key, r.n);
const none = v.rows.filter((r) => !r.n.some(Boolean)).map((r) => label.get(r.key) ?? r.key); if (none.length) console.log(`\nNot once: ${none.join(', ').toLowerCase()}.`);
