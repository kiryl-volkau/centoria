// node ops/door.ts [status | here | house | internet | off] [world]. Who can reach the door of the players of a world, from this computer alone up to friends elsewhere.
// It writes the entry "players" of that world's config.json and, for the house, a certificate beside it. It opens no port itself and asks nobody on a network. house --own takes a certificate you already have. The world has to be opened anew afterwards.
import { execFileSync } from 'node:child_process';
import { X509Certificate, createPrivateKey, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { NAME, currentWorld, worldDir } from '../server/config.ts';

type Door = { on?: boolean; port?: number; address?: string; bind?: string; cert?: string; key?: string };
const brought = process.argv.includes('--own'), [what = 'status', named] = process.argv.slice(2).filter((x) => !x.startsWith('--')), end = (s: string): never => { console.error(s); process.exit(1); };
if (!['status', 'here', 'house', 'internet', 'off'].includes(what)) end('Say one of: status, here, house, internet, off.'); if (named && !NAME.test(named)) end('That is not a name of a world.');
const dir = process.env.CENTORIA_DATA ? resolve(process.env.CENTORIA_DATA) : worldDir(named ?? currentWorld()), path = join(dir, 'config.json'); if (!existsSync(path)) end('There is no world in ' + dir);
const config = JSON.parse(readFileSync(path, 'utf8')) as { port?: number; parts?: string[]; players?: Door }, now: Door = config.players ?? {}, port = now.port ?? (config.port ?? 8300) + 1;
const input = createInterface({ input: process.stdin, output: process.stdout }), lines = input[Symbol.asyncIterator]();
const ask = async (q: string): Promise<string> => { process.stdout.write(q + ' '); const r = await lines.next(); return r.done ? end('\nNothing was changed.') : r.value.trim(); };
const keep = (d: Door): void => { const next = path + '.new'; writeFileSync(next, JSON.stringify({ ...config, players: d }, null, 2) + '\n', { mode: 0o600 }); renameSync(next, path); console.log('Written to ' + path + '. It holds from the next opening of this world: pnpm stop, then pnpm start' + (process.env.CENTORIA_DATA ? '' : ' ' + (named ?? currentWorld())) + '.'); };
const sure = async (words: string): Promise<void> => { if ((await ask('Type "' + words + '" to go on, anything else to leave it.')) !== words) end('Nothing was changed.'); };
const bare = (s: string): string => s.replace(/\/+$/, ''), proper = (s: string): boolean => { try { const u = new URL(s); return u.protocol === 'https:' && u.pathname === '/' && !u.search && !u.hash && !u.username; } catch { return false; } };

const COMMON = `
What is the same whoever can reach the door:
- Strangers can knock. They see the name of the world and the page to sign in, no more. By invitation is the setting to stay with.
- Whoever is inside hears and speaks with real voices. Nobody records them here, but a player could on their side.
- What players say to residents becomes text and goes to the provider of your model account, on your allowance. The page Players limits it for each of them.
- Your own page, your sign-in, keys, files and the stopping of the world are never served by this door, whatever rights you give.
- The door is only as safe as this computer. Keep its system up to date, and shut the door with node ops/door.ts off when nobody comes.`;

if (what === 'status') {
  const at = !existsSync(join(dir, 'world.sqlite')) ? undefined : join(dir, 'world.sqlite'); let part = config.parts?.includes('players') ?? false;
  if (at) { const { DatabaseSync } = await import('node:sqlite'); const db = new DatabaseSync(at, { readOnly: true }); try { const r = db.prepare("select json_extract(v, '$.parts') as p from meta where k = 'world'").get() as { p: string | null } | undefined; if (r) part = (JSON.parse(r.p ?? '[]') as string[]).includes('players'); } finally { db.close(); } }
  const on = now.on ?? part;
  console.log(!on ? 'This world has no door for players.' : now.bind && now.bind !== '127.0.0.1' ? `Players come to ${now.address}. The door listens on ${now.bind}, port ${port}.` : now.address ? `Players come to ${now.address}. Something else on this computer has to pass that on to http://localhost:${port}.` : `Players come to http://localhost:${port}. Only this computer reaches it.`);
  if (now.cert) try { const c = new X509Certificate(readFileSync(now.cert)); console.log('The certificate holds until ' + c.validTo + '.'); } catch { console.log('The certificate cannot be read: ' + now.cert); }
  if (now.bind && now.bind !== '127.0.0.1' && !Object.values(networkInterfaces()).flat().some((x) => x?.address === now.bind)) console.log('This computer does not have that number now, so the door cannot open. Run node ops/door.ts house again.');
  console.log(on ? 'Whether they are let in, you decide on the page Players of the world.' : 'node ops/door.ts here makes one for this computer alone.');
} else if (what === 'off') keep({ ...now, on: false });
else if (what === 'here') { const { address: _a, bind: _b, cert: _c, key: _k, ...rest } = now; keep({ ...rest, on: true }); }
else if (what === 'house') {
  // Only addresses that exist inside a house. One of the internet would put the door there.
  const inner = (a: string): boolean => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a), own = Object.entries(networkInterfaces()).flatMap(([n, l]) => (l ?? []).filter((x) => x.family === 'IPv4' && !x.internal && inner(x.address) && !/^(utun|bridge|vmnet|docker)/.test(n)).map((x) => x.address));
  if (!own.length) end('This computer is in no network of a house now. Nothing was changed.');
  console.log(`Friends in the same house reach this computer directly, over the Wi-Fi of the house.

What this opens:
- Everybody in that Wi-Fi can knock: guests, televisions, whatever else is there. Never do it in a cafe, a hotel or an office.
- macOS may ask whether to let node accept connections. Without a yes nobody gets through. That yes holds until you take it back in the system settings.
- Do not forward this port in the router. That would put it on the internet.` + COMMON + '\n');
  let bind = own[0]!; if (own.length > 1) { bind = (await ask('This computer has several addresses: ' + own.join(', ') + '. Which one is in the Wi-Fi of the house? Enter takes the first.')) || bind; if (!own.includes(bind)) end('This computer does not have that address. Nothing was changed.'); }
  if (brought) await bring(bind); else await make(bind);
} else {
  console.log(`Friends elsewhere reach this computer over the internet. Something has to carry them here. The door itself goes on listening to this computer only.

  1. A private network between your devices and theirs, with addresses and certificates of its own. Friends install its program and you let each one in. Nobody else can even knock. This is the way to take.
  2. A public tunnel: a company gives you an https address and passes on whoever comes. Friends need nothing, but the whole internet can knock, and the company ends the encryption, so it could read and hear everything. All who come share one address, so somebody who hammers at the door can keep the others from signing in.
  3. An open port in the router. Do not do this. Everybody sees the address of your home, and nothing stands between them and this computer.

Whichever carries them must pass on http://localhost:${port}, and must never pass on port ${config.port ?? 8300}, which is your own page.
It keeps running when Centoria is closed. End it when nobody comes.` + COMMON + '\n');
  const address = bare(await ask('Set that up yourself first. Which https address did it give you?')); if (!proper(address)) end('That has to begin with https:// and name nothing but the address. Nothing was changed.');
  await sure('open it to the internet'); const { bind: _b, cert: _c, key: _k, ...rest } = now; keep({ ...rest, on: true, port, address });
}
process.exit(0);

/** With a certificate the owner already has. */
async function bring(bind: string): Promise<void> {
  const cert = resolve(await ask('Where is the certificate (a .pem file)?')), key = resolve(await ask('Where is its key?')); let c: X509Certificate | undefined;
  try { c = new X509Certificate(readFileSync(cert)); if (!c.checkPrivateKey(createPrivateKey(readFileSync(key)))) end('That key does not belong to that certificate. Nothing was changed.'); } catch (e) { end('They cannot be read: ' + (e instanceof Error ? e.message : String(e)) + ' Nothing was changed.'); }
  if (new Date(c!.validTo).getTime() < Date.now()) end('That certificate ran out on ' + c!.validTo + '. Nothing was changed.'); if (statSync(key).mode & 0o077) console.log('Others on this computer can read that key. chmod 600 ' + key);
  const address = bare(await ask(`What will friends type? For example https://name:${port}`)); if (!proper(address)) end('That has to begin with https:// and name nothing but the address. Nothing was changed.');
  const host = new URL(address).hostname; if (!(isIP(host) ? c!.checkIP(host) : c!.checkHost(host))) end('The certificate is not made for ' + host + '. Nothing was changed.'); if (Number(new URL(address).port || 443) !== port) end(`The door listens on port ${port}. The address has to end with :${port}. Nothing was changed.`);
  await sure('open it to this house'); keep({ on: true, port, bind, cert, key, address });
}

/** With one made here. Whoever signed it is thrown away at once, so the file friends may install vouches for this door and can never vouch for anything else. */
async function make(bind: string): Promise<void> {
  let name = ''; try { name = execFileSync('/usr/sbin/scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim().toLowerCase(); } catch { /* Then by its number only. */ }
  const host = /^[a-z0-9-]{1,63}$/.test(name) ? name + '.local' : undefined, at = join(dir, 'door'), cert = join(at, 'door.pem'), key = join(at, 'door.key'), friends = join(at, 'centoria-door.crt'), address = `https://${host ?? bind}:${port}`;
  const good = (): boolean => { try { const c = new X509Certificate(readFileSync(cert)); const by = new X509Certificate(readFileSync(friends)); return c.subject !== c.issuer && c.checkIssued(by) && c.verify(by.publicKey) && c.checkPrivateKey(createPrivateKey(readFileSync(key))) && !!c.checkIP(bind) && (!host || !!c.checkHost(host)) && new Date(c.validTo).getTime() > Date.now() + 7 * 86_400_000; } catch { return false; } };
  await sure('open it to this house');
  if (!good()) {
    mkdirSync(at, { recursive: true, mode: 0o700 }); chmodSync(at, 0o700); const tmp = mkdtempSync(join(at, 'new-')), f = (n: string): string => join(tmp, n), conf = (n: string): string => `[req]\ndistinguished_name = dn\nprompt = no\n[dn]\nCN = ${n}\n`, run = (...a: string[]): void => { execFileSync('/usr/bin/openssl', a, { stdio: ['ignore', 'ignore', 'pipe'] }); };
    try {
      // Each has its own name: this openssl does not take -subj beside a file, and a certificate that bears its signer's name counts as signed by itself.
      writeFileSync(f('own'), conf('Centoria world'), { mode: 0o600 }); writeFileSync(f('conf'), conf('Centoria door') + `[ca]\nbasicConstraints = critical, CA:TRUE, pathlen:0\nkeyUsage = critical, keyCertSign\nsubjectKeyIdentifier = hash\n[door]\nbasicConstraints = critical, CA:FALSE\nkeyUsage = critical, digitalSignature, keyEncipherment\nextendedKeyUsage = serverAuth\nsubjectAltName = IP:${bind}${host ? ', DNS:' + host : ''}\n`, { mode: 0o600 });
      run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '90', '-config', f('conf'), '-extensions', 'ca', '-keyout', f('ca.key'), '-out', f('ca.pem'));
      run('req', '-new', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-config', f('own'), '-keyout', f('door.key'), '-out', f('door.csr'));
      run('x509', '-req', '-sha256', '-days', '90', '-in', f('door.csr'), '-CA', f('ca.pem'), '-CAkey', f('ca.key'), '-set_serial', '0x' + randomBytes(12).toString('hex').replace(/^./, '1'), '-extfile', f('conf'), '-extensions', 'door', '-out', f('door.pem'));
      writeFileSync(cert, readFileSync(f('door.pem'), 'utf8') + readFileSync(f('ca.pem'), 'utf8'), { mode: 0o600 }); writeFileSync(key, readFileSync(f('door.key')), { mode: 0o600 }); writeFileSync(friends, readFileSync(f('ca.pem')), { mode: 0o600 }); for (const x of [cert, key, friends]) chmodSync(x, 0o600);
    } catch (e) { end('The certificate could not be made: ' + (e instanceof Error ? e.message : String(e)) + ' Nothing was changed.'); } finally { rmSync(tmp, { recursive: true, force: true }); }
    if (!good()) end('The certificate that was made does not fit. Nothing was changed.');
  }
  const c = new X509Certificate(readFileSync(cert)); keep({ on: true, port, bind, cert, key, address });
  console.log(`
Players will come to   ${address}${host ? `
or, if that is not found, to   https://${bind}:${port}` : ''}

What to do now:
  1. pnpm stop, then pnpm start${process.env.CENTORIA_DATA ? '' : ' ' + (named ?? currentWorld())}. If macOS asks about incoming connections for node, allow them.
  2. In your own page: Records, Players, tick "Let players in whenever time runs as in life". Press Resume and stay at 1x.
  3. Invite somebody, copy the link and send it to them. They open it in the same Wi-Fi.

What the other person sees once: a warning that the connection is not private. That is because no company vouches for this computer. The connection is encrypted all the same.
  Chrome, Windows, Android or Mac:  Advanced, then "Proceed to ...".
  Firefox:                          "Advanced...", then "Accept the Risk and Continue".
  Safari on a Mac, iPhone, iPad:    "Show Details", then "visit this website" at the end of the text, then "Visit Website" once more.
They should open the link in the browser itself and not inside a messenger, which may give the page no microphone. On an iPhone the microphone is asked for at the first tap on it, and holding the phone either way works.
Tried this way: Chrome with the microphone, Safari of a simulated iPhone, and the engines of Safari and Firefox. No real phone yet. If the page opens on an iPhone or iPad but the world does not, it needs this file, sent by AirDrop:
    ${friends}
    On the phone: Settings, Profile Downloaded, Install. Then Settings, General, About, Certificate Trust Settings, and switch on "Centoria door".
What that risks: whoever passes the warning cannot tell this computer from another one in the same Wi-Fi that pretends to be it. At home with people you know that is small. Nowhere else should they click such a warning away, and they should use a password here that they use nowhere else.
To be sure, compare the SHA-256 fingerprint the browser shows for the certificate with this one:
  ${c.fingerprint256}
The file can vouch for this door alone, for its signing key was deleted when it was made. It ends on ${c.validTo}. They can delete it afterwards.
If the router gives this computer another number, run this command again. To shut the door: node ops/door.ts off${named ? ' ' + named : ''}`);
}
