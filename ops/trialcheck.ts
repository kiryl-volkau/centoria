// Whether a trial of a wish knows every part that a world can name. One it does not know once stopped every wish.
// Run it after a new part: node --disable-warning=ExperimentalWarning ops/trialcheck.ts. Ends with 1 when something is missing.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = join(dirname(fileURLToPath(import.meta.url)), '..', 'server');
const named = new Map<string, string>(); for (const f of readdirSync(server)) if (f.endsWith('.ts')) for (const m of readFileSync(join(server, f), 'utf8').matchAll(/= (?:engineP|p)art\('([\w-]+)', *'CENTORIA/g)) named.set(m[1]!, f);
const known = JSON.parse(execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', join(server, 'rehearsal.ts'), '--parts'], { encoding: 'utf8' }).trim().split('\n').at(-1)!) as string[];
const missing = [...named].filter(([k]) => !known.includes(k));
for (const [k, f] of missing) console.log('A trial does not know the part ' + k + ' from server/' + f + '. Import that file in server/rehearsal.ts.');
console.log(missing.length ? missing.length + ' missing' : 'A trial knows all ' + named.size + ' parts: ' + [...named.keys()].sort().join(', ')); process.exit(missing.length ? 1 : 0);
