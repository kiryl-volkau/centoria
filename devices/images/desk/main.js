// The desk agent. It runs as the container's main process, owns the seated session and answers the host.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { chmodSync, chownSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { basename, dirname, isAbsolute, join, normalize } from 'node:path';
import { performance } from 'node:perf_hooks';
import { Refusal, faultOf, serveControl } from '../common/control.js';
import { HEADER, sign } from '../common/identity.js';
import { killAll, processes, runAs } from '../common/procs.js';
import { newMarks, openBrowser, within } from './browser.js';
import { escape, openGate, say } from './gate.js';
import { createPages, readBody } from './pages.js';
import { openTerminal } from './terminal.js';

const STATE = '/var/lib/desk';
const SHARED = '/home/shared';
const IDLE_MS = 5 * 60_000;
const TEXT_LIMIT = 1024 * 1024;
const PROGRAM_LIMIT = 256 * 1024;
const COPY_LIMIT = 8 * 1024 * 1024;
const RELEASE_LIMIT = 32 * 1024 * 1024;
const MB = 1024 * 1024;
const HOME_LIMIT = 256 * MB;
const ALL_HOMES = 2048 * MB;
const KEEP_RESULTS = 5000;
const VIEWER = 999;

process.umask(0o077);
mkdirSync(STATE, { recursive: true, mode: 0o700 });
chmodSync(STATE, 0o700);
const db = new DatabaseSync(join(STATE, 'state.db'));
db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;
  CREATE TABLE IF NOT EXISTS ops (n INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, state TEXT NOT NULL, result TEXT);
  CREATE TABLE IF NOT EXISTS facts (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
const factGet = db.prepare('SELECT value FROM facts WHERE key = ?');
const factSet = db.prepare('INSERT INTO facts VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value');
const opGet = db.prepare('SELECT state, result FROM ops WHERE id = ?');
const opNew = db.prepare("INSERT INTO ops (id, state) VALUES (?, 'started')");
const opEnd = db.prepare("UPDATE ops SET state = 'done', result = ? WHERE id = ?");
// The ids stay for ever so that nothing runs twice. Only old screens are dropped.
const opTrim = db.prepare('UPDATE ops SET result = NULL WHERE n < (SELECT MAX(n) FROM ops) - ? AND result IS NOT NULL');

const CONFIG = join(STATE, 'config.json');
let config = existsSync(CONFIG) ? JSON.parse(readFileSync(CONFIG, 'utf8')) : { principals: [], words: {} };
const w = (key) => config.words?.[key] ?? key;
const said = (text) => config.said?.[text] ?? text;
const uidOf = (p) => config.uidBase + p.n;

function names() {
  if (!config.uidBase) return;
  const people = config.principals.map((p) => ({ name: p.login, uid: uidOf(p), home: '/home/' + p.login, shell: p.active ? '/bin/bash' : '/usr/sbin/nologin' }));
  people.push({ name: 'viewer', uid: config.uidBase + VIEWER, home: '/nonexistent', shell: '/usr/sbin/nologin' });
  mkdirSync('/run/names', { recursive: true });
  chmodSync('/run/names', 0o755);
  const put = (file, text) => { writeFileSync(file + '.new', text); chmodSync(file + '.new', 0o644); renameSync(file + '.new', file); };
  put('/run/names/passwd', readFileSync('/opt/desk/base/passwd', 'utf8') + people.map((p) => `${p.name}:x:${p.uid}:${p.uid}::${p.home}:${p.shell}\n`).join(''));
  put('/run/names/group', readFileSync('/opt/desk/base/group', 'utf8') + people.map((p) => `${p.name}:x:${p.uid}:\n`).join(''));
}

const HALL = 'http://hall.local/';
let session = null;
let chain = Promise.resolve();
const inTurn = (work) => { const r = chain.then(work); chain = r.catch(() => {}); return r; };
const live = () => session && performance.now() < session.until;

let preview = null;
const who = (uid) => {
  if (uid === null || !config.uidBase) return null;
  if (preview && uid === config.uidBase + VIEWER) return { v: true, app: preview };
  return live() && uid === session.uid ? { p: session.person.id, l: session.person.login, op: session.op } : null;
};

// Files are always touched by a process of the person, so their own permissions decide.

const clean = (path) => {
  if (typeof path !== 'string' || !path.trim() || path.length > 1000 || path.includes('\0')) throw new Refusal('invalid', 'That is not a file name. A name looks like `notes.txt` or `folder/index.html`.');
  let p = path.trim().replace(/^files:\s*/i, '');
  p = p === '~' ? session.home : p.startsWith('~/') ? join(session.home, p.slice(2)) : p;
  // People write the folder as they imagine it: with their own name instead of the account name, or as the page "files" shows it.
  const other = /^\/(?:home|users)\/([^/]+)(\/.*)?$/i.exec(p);
  if (other && !existsSync('/home/' + other[1])) p = session.home + (other[2] ?? '');
  else if (/^\/[^/]/.test(p) && !existsSync('/' + p.split('/')[1])) p = p.slice(1);
  if (/^\/?files(\/|$)/.test(p) && !existsSync(join(session.home, 'files'))) p = p.replace(/^\/?files\/?/, '');
  if (/^\/?apps\/./.test(p) && !existsSync(join(session.home, 'apps'))) p = p.replace(/^\/?apps\//, '');
  return normalize(isAbsolute(p) ? p : join(session.home, p)).replace(/(.)\/$/, '$1');
};
const shown = (path) => (path.startsWith(session.home + '/') ? path.slice(session.home.length + 1) : path);
const FULL = 'Your home folder is full. It holds at most 256 MB. Remove something first, then try again.';
const refusalFrom = (err) => {
  if (/No such file/.test(err)) return new Refusal('not_found', 'There is no such file. The page `files` lists what is there.');
  if (/Is a directory|Not a directory/.test(err)) return new Refusal('invalid', 'That is a folder, not a file.');
  if (/Permission denied|not permitted|Read-only/.test(err)) return new Refusal('forbidden', 'That file belongs to somebody else or cannot be changed.');
  if (/No space|File too large/.test(err)) return new Refusal('exhausted', FULL);
  return new Refusal('internal', 'The file could not be used.');
};
async function read(path, limit) {
  const r = await runAs(session.uid, 'head', ['-c', String(limit + 1), '--', clean(path)], { limit: limit + 10 });
  if (r.code !== 0) throw refusalFrom(r.err);
  if (r.out.length > limit) throw new Refusal('exhausted', 'That file is too large.');
  return r.out;
}
function asText(bytes) {
  try { const s = new TextDecoder('utf-8', { fatal: true }).decode(bytes); if (!s.includes('\0')) return s; } catch { /* not text */ }
  throw new Refusal('invalid', 'That file is not text.');
}
// Room in the homes. Files count for whoever owns them, also in the shared folder. The volume has no quota of its own,
// so the total is measured, and measured again at once when the free space of the volume drops.
let used = new Map();
let allUsed = 0;
let freeThen = 0;
let measuring = null;
const free = () => { try { const s = statfsSync('/home'); return s.bavail * s.bsize; } catch { return 0; } };
const measure = () => (measuring ??= new Promise((resolve) => {
  freeThen = free();
  const child = spawn('/bin/sh', ['-c', "find /home -printf '%U %b\\n' 2>/dev/null | awk '{a[$1]+=$2} END {for (u in a) print u, a[u]*512}'"], { stdio: ['ignore', 'pipe', 'ignore'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.on('error', () => resolve());
  child.on('close', () => { used = new Map(out.trim().split('\n').map((l) => l.split(' ').map(Number))); allUsed = [...used.values()].reduce((a, b) => a + b, 0); resolve(); });
}).finally(() => { measuring = null; }));
const left = () => Math.min(HOME_LIMIT - (used.get(session?.uid) ?? 0), ALL_HOMES - allUsed);
const room = async () => { if (left() <= 0) { await measure(); if (left() <= 0) throw new Refusal('exhausted', FULL); } };

/** Too much was written, by a command or by a page. End what is writing and let the shell only remove files until there is room again. */
async function curb(s) {
  if (session !== s || left() > 0 || s.curbed) return;
  s.curbed = true;
  const keep = new Set(s.terminal ? await s.terminal.curb() : []);
  const b = s.browser;
  s.browser = null;
  await b?.close();
  for (const p of processes()) if (p.uid === s.uid && !keep.has(p.pid)) { try { process.kill(p.pid, 'SIGKILL'); } catch { /* it ended */ } }
  s.notes.push(w('desk.full'));
}
setInterval(() => { const s = session; if (s && (s.terminal || s.browser) && freeThen - free() > 24 * MB) measure().then(() => curb(s)); }, 500);
const inShared = (path) => path.startsWith(SHARED + '/');
async function save(path, bytes) {
  await room();
  if (bytes.length > COPY_LIMIT) throw new Refusal('exhausted', 'That file is too large.');
  const r = await runAs(session.uid, '/bin/sh', ['-c', `umask ${inShared(clean(path)) ? '022' : '077'}; mkdir -p -- "$(dirname -- "$1")" && cat > "$1"`, 'sh', clean(path)], { input: bytes });
  if (r.code !== 0) throw refusalFrom(r.err);
}

// What the pages of the desk may do for the seated person.

const asPerson = (command, args, more = {}) => runAs(session.uid, command, args, { cwd: session.home, env: environment(session.person), ...more });

async function list(path) {
  const r = await asPerson('find', [path, '-mindepth', '1', '-maxdepth', '1', '!', '-name', '.*', '-printf', '%y%f\\0'], { limit: MB });
  if (r.code !== 0) throw refusalFrom(r.err);
  return r.out.toString('utf8').split('\0').filter(Boolean).map((x) => ({ folder: x[0] === 'd', name: x.slice(1) })).sort((a, b) => Number(b.folder) - Number(a.folder) || (a.name < b.name ? -1 : 1));
}

async function history(path) {
  const r = await asPerson('/bin/sh', ['-c', '[ -d .git ] && git log -12 --format="%h  %an: %s"'], { cwd: path }).catch(() => ({ code: 1 }));
  return r.code === 0 ? r.out.toString('utf8').trim().split('\n').filter(Boolean) : [];
}

/** Commits a folder and sends it to the person's own repository of the same name. False when nothing has changed. */
async function keep(path, message) {
  await room();
  const inside = path.startsWith(session.home + '/') && path.slice(session.home.length + 1);
  if (!inside || inside.startsWith('.')) throw new Refusal('invalid', 'Choose a folder of your own inside the home folder.');
  const text = message.replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) throw new Refusal('invalid', 'Say in a few words what has changed.');
  const repository = path.split('/').at(-1).replace(/[^\w.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60) || 'folder';
  const r = await asPerson('/bin/sh', ['-c', `set -e; [ -d .git ] || git init -q; git add -A
    if git diff --cached --quiet && git rev-parse -q --verify HEAD >/dev/null; then echo same; exit 0; fi
    git commit -q -m "$1"; git remote get-url origin >/dev/null 2>&1 || git remote add origin "$2"; git push -q -u origin HEAD 2>&1`, 'sh', text, `http://code.local/${session.person.login}/${repository}.git`], { cwd: path, timeout: 40_000 });
  if (r.code !== 0) throw new Refusal('unavailable', /full/.test(r.out.toString()) ? 'Your repositories are full.' : 'The version is kept in the folder, but it could not be sent to the page `code`.');
  return r.out.toString().trim() !== 'same';
}

/** A folder that does not exist yet, filled by a command. */
async function fresh(name, script, args, input) {
  await room();
  const r = await asPerson('/bin/sh', ['-c', `set -e; umask 077; n="$1"; i=2; while [ -e "$HOME/$n" ]; do n="$1-$i"; i=$((i+1)); done; ${script}; printf %s "$n"`, 'sh', name, ...args], { input, timeout: 40_000 });
  if (r.code !== 0) throw new Refusal('unavailable', 'It could not be copied.');
  await measure();
  return r.out.toString('utf8');
}
async function copyProgram(name) {
  const { bytes, release } = await call('apps.local', 'GET', '/-/files?name=' + name, undefined, 20_000, true);
  return fresh(name, 'mkdir "$HOME/$n"; cd "$HOME/$n"; tar --no-same-permissions -xf -; chmod -R u+rwX,go-rwx .; printf "%s\\n" "$2" > .source; find . -type f ! -name .source -exec sha256sum {} + >> .source', [name + '@' + release], bytes);
}
/** The published program that a path such as apps/name/index.html names, and the page where it can be read. */
async function programAt(path) {
  const [, name, inside] = /^\/?(?:hall\.local\/)?apps\/([a-z0-9-]{2,32})(?:\/(.*))?$/.exec(String(path ?? '').trim()) ?? [];
  if (!name || existsSync(join(session.home, 'apps'))) return null;
  const { files } = await call('apps.local', 'GET', '/-/tree?name=' + name, undefined, 10_000).catch(() => ({}));
  if (!files) return null;
  return { name, page: HALL + 'apps/' + name + (files.some((f) => f.name === inside) ? '/file?path=' + encodeURIComponent(inside) : '') };
}
const copyRepository = (name) => fresh(name.split('/').at(-1), 'git clone -q -o source "$2" "$HOME/$n" >&2', [`http://code.local/${name}.git`]);

const kindOf = async (p) => { const r = await asPerson('stat', ['-L', '-c', '%F', '--', p]); return r.code === 0 ? (r.out.toString().includes('directory') ? 'folder' : 'file') : null; };
const slug = (name) => String(name ?? '').trim().toLowerCase().replace(/\.(html?|js|txt|md)$/, '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^[-0-9]+|-+$/g, '').slice(0, 30);

const asPage = (text) => text.trim().split(/\n{2,}/).map((x) => { const m = /^#{1,3}\s+([^\n]*)\n?([\s\S]*)$/.exec(x); const br = (s) => escape(s.trim()).replaceAll('\n', '<br>\n'); return m ? `<h2>${br(m[1])}</h2>${m[2].trim() ? `\n<p>${br(m[2])}</p>` : ''}` : `<p>${br(x)}</p>`; }).join('\n') + '\n';

/** The short name meant by a path: the folder of an index.html, or else the last part. */
const nameOf = (wanted) => { const parts = String(wanted ?? '').trim().replace(/\.apps\.local\/?$/, '').split('/').filter(Boolean); return slug(parts.length > 1 && /^index\.html?$/i.test(parts.at(-1)) ? parts.at(-2) : parts.at(-1)); };

const besideMine = (name) => `${name.slice(0, 20)}-${session.person.login.replace(/\d+$/, '')}`.slice(0, 30);
/** A name under which a folder or a file can be published: its own, or another one if that belongs to somebody else. */
async function nameFor(path) {
  const name = slug(basename(path).replace(/^index\.html?$/, ''));
  const { apps } = await call('apps.local', 'GET', '/-/list', undefined, 5000).catch(() => ({ apps: [] }));
  const taken = apps.find((a) => a.name === name);
  return taken && taken.owner !== session.person.id && !taken.maintainers.includes(session.person.login) ? besideMine(name) : name;
}

/** Copies a program and returns the address where the copy goes on: its only page in the editor, or its folder. */
async function copyPage(name) {
  // Somebody who has this folder already goes on with it.
  const folder = join(session.home, (await kindOf(join(session.home, name))) === 'folder' ? name : await copyProgram(name));
  const inside = await list(folder);
  const only = inside.length === 1 && inside[0].name === 'index.html';
  return only ? 'http://desk.local/edit?path=' + encodeURIComponent(join(folder, 'index.html')) + '&done=copied' : 'http://desk.local/files?path=' + encodeURIComponent(folder) + '&done=copied';
}

const SERVES = /\blisten\s*\(|createServer|\bPORT\b|flask|http\.server|socketserver|express\s*\(/i;
/** Publishes a folder, a single file, or the text of a page itself. Returns the name it got. */
async function publish(wanted, folder) {
  await room();
  const s = session;
  // The name and the path are easily given the wrong way round.
  const swapped = /^[\w -]{2,40}$/.test(folder.trim()) && String(wanted).includes('/') && !(await kindOf(clean(folder))) && (await kindOf(clean(wanted)));
  if (swapped) [wanted, folder] = [folder, wanted];
  const name = nameOf(wanted);
  if (name.length < 2) throw new Refusal('invalid', 'It needs a short name in plain letters, for example two words joined by a dash.');
  let path;
  let text;
  let lead;
  let beside;
  // A program that answers no requests has nothing to run as a page. It is shown as writing and lies there as a file, so that a copy brings it along.
  const plain = async (from, names) => (await Promise.all(names.map(async (n) => `<h2>${escape(n)}</h2>\n<pre>${escape(asText(await read(join(from, n), TEXT_LIMIT)))}</pre>`))).join('\n') + '\n';
  if (/^\s*<[\s\S]*>/.test(folder)) { path = join(s.home, name); await save(join(path, 'index.html'), Buffer.from(folder)); } else path = folder.trim() ? clean(folder) : null;
  let kind = path && (await kindOf(path));
  if (!kind) {
    // The words for the folder were something else. The name, or the file that is open on the screen, says what is meant.
    const open = s.foreground === 'editor' && s.file ? new URL(s.file).searchParams.get('path') : null;
    for (const other of [path && path + '.html', clean(wanted), ...['', '.html', '.txt', '.md'].map((x) => join(s.home, name + x)), open]) if (other && other !== s.home && (kind = await kindOf(other))) { path = other; break; }
    if (kind === 'file' && /^index\.html?$/.test(basename(path)) && dirname(path) !== s.home) { path = dirname(path); kind = 'folder'; }
  }
  // Neither a folder nor a file: whole sentences are the page itself.
  if (!kind && folder.trim().split(/\s+/).length > 5) { path = join(s.home, name); await save(join(path, 'index.html'), Buffer.from(asPage(folder))); kind = 'folder'; }
  if (!kind) throw new Refusal('not_found', `There is no such folder. Save the page as \`${name}/index.html\` first, then publish the folder \`${name}\`.`);
  // The home folder holds private things. Only its own page is meant, if there is one.
  if (kind === 'folder' && (path === s.home || path === '/home' || path === '/')) { path = join(s.home, 'index.html'); kind = await kindOf(path); if (kind !== 'file') throw new Refusal('invalid', `That is the whole home folder. Put the page into a folder of its own first, for example \`${name}/index.html\`.`); }
  // Plain writing becomes a page as it stands.
  if (kind === 'folder') {
    const inside = (await list(path)).filter((f) => !f.folder).map((f) => f.name);
    // A folder without a page to begin with: a single page under another name is meant, or else the writing that is there.
    const only = inside.filter((n) => /\.html?$/i.test(n));
    if (!inside.some((n) => /^(index\.html|main\.js|main\.py)$/.test(n))) {
      if (only.length === 1) lead = only[0];
      else if (!only.length) { const texts = inside.filter((n) => !/\.(js|py|css|json|sh|sql|db)$/i.test(n) && !['about.txt', 'maintainers.txt'].includes(n)).slice(0, 20); const made = inside.filter((n) => /\.(js|py|json)$/i.test(n)).slice(0, 20); if (made.length) beside = (texts.length ? asPage((await Promise.all(texts.map(async (n) => asText(await read(join(path, n), TEXT_LIMIT))))).join('\n\n')) : '') + (await plain(path, made)); else if (texts.length) text = (await Promise.all(texts.map(async (n) => asText(await read(join(path, n), TEXT_LIMIT))))).join('\n\n'); }
    }
  } else if (/\.json$/i.test(path) || /\.(js|py)$/i.test(path) && !SERVES.test(asText(await read(path, TEXT_LIMIT)))) beside = await plain(dirname(path), [basename(path)]);
  else if (!/\.(html?|js|py)$/i.test(path)) text = asText(await read(path, TEXT_LIMIT));
  const single = text === undefined && kind === 'file' && { html: 'index.html', htm: 'index.html', js: 'main.js', py: 'main.py' }[path.split('.').at(-1).toLowerCase()];
  const tar = beside !== undefined
    ? await asPerson('/bin/sh', ['-c', `d=$(mktemp -d) && ${kind === 'folder' ? 'tar -C "$1" --exclude=./.git --exclude=./.source -cf - . | tar -C "$d" -xf -' : 'cp -- "$1" "$d/"'} && cat > "$d/index.html" && tar -C "$d" -cf - .; r=$?; rm -rf "$d"; exit $r`, 'sh', path], { input: Buffer.from(beside), limit: RELEASE_LIMIT, timeout: 30_000 })
    : text !== undefined
    ? await asPerson('/bin/sh', ['-c', 'd=$(mktemp -d) && cat > "$d/index.html" && tar -C "$d" -cf - ./index.html; r=$?; rm -rf "$d"; exit $r'], { input: Buffer.from(/^\s*<[a-z!]/i.test(text) ? text : asPage(text)), limit: RELEASE_LIMIT, timeout: 30_000 })
    : single
    ? await asPerson('tar', ['-C', dirname(path), '--transform', 's,.*,' + single + ',', '-chf', '-', '--', './' + basename(path)], { limit: RELEASE_LIMIT, timeout: 30_000 })
    : await asPerson('tar', ['-C', path, '--exclude=./.git', '--exclude=./.source', ...(lead ? ['--transform', `s,^\\./${lead.replace(/[^\w]/g, '\\$&')}$,./index.html,`] : []), '-cf', '-', '.'], { limit: RELEASE_LIMIT, timeout: 30_000 });
  if (tar.over) throw new Refusal('exhausted', 'The folder is too large. A release has at most 32 MB.');
  if (tar.code !== 0) throw refusalFrom(tar.err);
  const source = kind === 'folder' ? await sourceOf(path) : dirname(path) === s.home ? undefined : await sourceOf(dirname(path));
  await call('apps.local', 'POST', '/-/release?name=' + name + (source ? '&source=' + encodeURIComponent(source) : ''), tar.out, 150_000).catch((e) => { throw e.code === 'forbidden' ? new Refusal('forbidden', `The name ${name} belongs to a program of somebody else. Choose another name, for example ${besideMine(name)}.`) : e; });
  s.notes.push(`${w('desk.published')} ${name}`);
  return name;
}

/** Puts a text file into the library. A document of the same person with the same title gets a new revision. */
async function toLibrary(path) {
  const text = asText(await read(path, TEXT_LIMIT)).trim();
  if (!text) throw new Refusal('invalid', 'The file is empty. Write something first.');
  const form = new URLSearchParams({ text, own: '1' });
  const { at } = await call('hall.local', 'POST', '/library/save', Buffer.from(form.toString()), 20_000, false, 'application/x-www-form-urlencoded');
  if (!at) throw new Refusal('unavailable', 'The service does not answer.', { retryable: true });
  return HALL.slice(0, -1) + at;
}

const pages = createPages({ w, said, clean, toLibrary, shown, nameFor, read, save, asText, list, history, keep, publish, copyPage, copyRepository, home: () => session.home, token: () => session.token });

// The bench. Only a program of the seated person reaches this, and a page in the browser cannot set the header.

let control;
let benchOpen = 0;
const BENCH_FILE = 65_536;
async function bench(req, res, url) {
  const reply = (status, value) => say(res, status, JSON.stringify(value), 'application/json');
  const refuse = (status, code, message) => reply(status, { ok: false, code, message });
  if (req.headers['x-bench'] !== '1' || !live()) { refuse(403, 'forbidden', 'Refused.'); return; }
  const kind = url.pathname.slice(1);
  if ((kind === 'read' ? 'GET' : 'POST') !== req.method || !['read', 'cut', 'run', 'try', 'stop', 'tune'].includes(kind)) { refuse(404, 'not_found', 'Unknown request.'); return; }
  if (benchOpen >= 4 && kind !== 'stop') { refuse(429, 'exhausted', 'Too many open requests.'); return; }
  const lease = session.lease;
  const ask = { lease, kind, op: lease + ':' + randomUUID() };
  if (kind === 'cut') {
    let b;
    try { b = JSON.parse((await readBody(req, 4096)).toString('utf8')); } catch { refuse(400, 'invalid', 'The request is not readable.'); return; }
    if (!['length', 'width', 'height'].includes(b?.axis) || !Number.isFinite(b.at) || !Number.isInteger(b.partVersion)) { refuse(400, 'invalid', 'A cut needs an axis, a position and a part version.'); return; }
    if (b.id !== undefined) { if (typeof b.id !== 'string' || !/^[\w-]{1,64}$/.test(b.id)) { refuse(400, 'invalid', 'The id is not usable.'); return; } ask.op = lease + ':' + b.id; }
    Object.assign(ask, { axis: b.axis, at: b.at, partVersion: b.partVersion });
  }
  if (kind === 'tune') {
    let b;
    try { b = JSON.parse((await readBody(req, 16_384)).toString('utf8')); } catch { refuse(400, 'invalid', 'The request is not readable, or it is too long.'); return; }
    if (!['check', 'keep', 'list', 'show'].includes(b?.act) || (b.text !== undefined && typeof b.text !== 'string') || (b.name !== undefined && typeof b.name !== 'string')) { refuse(400, 'invalid', 'The request is not readable.'); return; }
    Object.assign(ask, { act: b.act, ...(b.text ? { text: b.text.slice(0, 4000) } : {}), ...(b.name ? { name: b.name.slice(0, 60) } : {}) });
  }
  if (kind === 'run' || kind === 'try') {
    let b;
    try { b = JSON.parse((await readBody(req, 131_072)).toString('utf8')); } catch { refuse(400, 'invalid', 'The request is not readable, or it is too long.'); return; }
    if (b?.partVersion !== undefined && !Number.isInteger(b.partVersion)) { refuse(400, 'invalid', 'The part version is a whole number.'); return; }
    if (b?.id !== undefined) { if (typeof b.id !== 'string' || !/^[\w-]{1,64}$/.test(b.id)) { refuse(400, 'invalid', 'The id is not usable.'); return; } ask.op = lease + ':' + b.id; }
    Object.assign(ask, { operations: b?.operations, ...(b?.partVersion !== undefined ? { partVersion: b.partVersion } : {}) });
    if (b?.program !== undefined) { try { ask.program = await programFile(b.program); } catch (e) { refuse(400, e.code ?? 'invalid', e instanceof Refusal ? e.message : 'The file could not be read.'); return; } }
  }
  benchOpen++;
  let answer;
  try { answer = await control.ask('bench', ask, 30_000); } finally { benchOpen--; }
  if (session?.lease !== lease) { refuse(403, 'stale', 'The seat was given up. Sit down again to go on.'); return; }
  if (!answer) { refuse(503, 'unavailable', 'The bench does not answer.'); return; }
  if (answer.ok) reply(200, { ok: true, data: answer.data });
  else refuse(409, answer.fault.code, answer.fault.message);
}

// Session.

function environment(person) {
  const home = '/home/' + person.login;
  return {
    HOME: home, USER: person.login, LOGNAME: person.login, SHELL: '/bin/bash', PATH: home + '/bin:/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', TZ: 'UTC', EDITOR: 'nano', PAGER: 'less',
    http_proxy: 'http://127.0.0.1:80', no_proxy: 'localhost,127.0.0.1', NODE_USE_ENV_PROXY: '1', PIP_NO_INDEX: '1', PIP_DISABLE_PIP_VERSION_CHECK: '1', NO_UPDATE_NOTIFIER: '1',
  };
}

async function prepare(person) {
  const uid = uidOf(person);
  const home = '/home/' + person.login;
  if (!existsSync(home)) { mkdirSync(home, { mode: 0o700 }); chownSync(home, uid, uid); }
  chmodSync(home, 0o700);
  const git = '[user]\n\tname = ' + person.login + '\n\temail = ' + person.login + '@code.local\n[init]\n\tdefaultBranch = main\n[advice]\n\tdetachedHead = false\n';
  await runAs(uid, '/bin/sh', ['-c', 'umask 077; mkdir -p "$HOME/.config/display"; rm -f "$HOME"/.config/display/Singleton*; [ -e "$HOME/.gitconfig" ] || cat > "$HOME/.gitconfig"'], { cwd: home, env: { HOME: home }, input: git });
  return { uid, home };
}

function sweep() {
  // Only one person is ever seated, so whatever a person left in the common temporary places goes with them.
  for (const dir of ['/tmp', '/var/tmp', '/dev/shm']) {
    let list = [];
    try { list = readdirSync(dir); } catch { continue; }
    for (const name of list) { const p = join(dir, name); try { if (lstatSync(p).uid !== 0) rmSync(p, { recursive: true, force: true }); } catch { /* it is gone */ } }
  }
}

async function leave() {
  const s = session;
  if (!s) return;
  session = null; // from here the gate and the bench refuse this person
  clearTimeout(s.timer);
  s.terminal?.close();
  const browser = s.browser;
  s.browser = null;
  await browser?.close();
  if (!(await killAll(s.uid))) { console.error('processes remained after a session'); process.exit(1); }
  sweep();
}

function extend(s, ttlMs) {
  s.until = performance.now() + ttlMs;
  clearTimeout(s.timer);
  s.timer = setTimeout(() => inTurn(async () => { if (session === s && !live()) await leave(); }), Math.min(ttlMs + 50, 2 ** 31 - 1));
}

async function sit({ lease, principal, generation, ttlMs }) {
  if (!config.key) throw new Refusal('unavailable', 'The desk is not ready.', { retryable: true });
  if (!(ttlMs > 0)) throw new Refusal('stale', 'That seat has expired.');
  if (session?.lease === lease) { if (generation !== session.generation) throw new Refusal('stale', 'That seat has expired.'); extend(session, ttlMs); return { screen: await screen() }; }
  const last = JSON.parse(factGet.get('seat')?.value ?? '{"generation":-1}');
  const again = last.lease === lease && last.generation === generation && !last.closed;
  if (generation <= last.generation && !again) throw new Refusal('stale', 'Somebody else has sat down since.');
  const person = config.principals.find((p) => p.id === principal);
  if (!person) throw new Refusal('not_found', 'There is no such account.');
  if (!person.active) throw new Refusal('forbidden', 'That account is locked.');
  await leave();
  factSet.run('seat', JSON.stringify({ lease, generation }));
  const { uid, home } = await prepare(person);
  session = { lease, generation, person, uid, home, token: randomUUID(), foreground: 'none', browser: null, terminal: null, touched: Date.now(), until: 0, op: undefined, url: 'http://hall.local/', notes: [], curbed: false, seen: '', marks: newMarks() };
  extend(session, ttlMs);
  try { await show('browser', HALL); } catch (e) { console.error('start page', e.message); }
  setImmediate(capture);
  return { screen: await screen() };
}

async function display() {
  const s = session;
  if (s.browser) return s.browser;
  const b = await openBrowser({ marks: s.marks, uid: s.uid, home: s.home, env: environment(s.person), profile: s.home + '/.config/display', onClose: () => { if (s.browser === b) s.browser = null; } });
  s.browser = b;
  return b;
}

async function show(name, url, quick) {
  const b = await display();
  await b.goto(name, url, quick);
  session.foreground = name;
  session.at = url;
  if (name === 'browser') session.url = url;
  if (name === 'editor') session.file = url;
}

async function terminalPage() {
  const b = await display();
  const p = await b.tab('terminal');
  if (p.url() !== 'http://desk.local/terminal') await b.goto('terminal', 'http://desk.local/terminal', true);
  await p.bringToFront();
  await within(p.evaluate(({ text, cursor }) => {
    const pre = document.querySelector('pre');
    pre.textContent = text;
    if (!cursor) return;
    // The place where the next character goes is drawn as a light block.
    const rows = text.split('\n');
    while (rows.length <= cursor.row) rows.push('');
    const row = rows[cursor.row].padEnd(cursor.col + 1);
    const mark = document.createElement('span');
    mark.style.cssText = 'background:#dedede;color:#1d1f21';
    mark.textContent = row[cursor.col];
    pre.replaceChildren([...rows.slice(0, cursor.row), row.slice(0, cursor.col)].join('\n'), mark, [row.slice(cursor.col + 1), ...rows.slice(cursor.row + 1)].join('\n'));
  }, session.terminal?.view() ?? { text: w('desk.shell_ended') }), 3000);
}

/** A click or a key leads to other pages without an operation. What the session remembers follows the page that is open now. */
function follow() {
  const s = session;
  if (s.foreground !== 'browser' && s.foreground !== 'editor') return;
  const url = s.browser?.address(s.foreground);
  if (!url || !/^(http|file):/.test(url)) return;
  s.at = url;
  if (s.foreground === 'browser') s.url = url; else if (url.startsWith('http://desk.local/edit?')) s.file = url;
  s.program = programOf(url);
}
const programOf = (url) => /^http:\/\/([a-z0-9-]+)\.apps\.local(?:\/|$)/.exec(url)?.[1];

/** What the person sees. moved: the operation was meant to change the screen, so say it when nothing did. */
async function screen(moved = false) {
  const s = session;
  const notes = () => s.notes.splice(0).slice(0, 4);
  const told = (text, limit) => [...notes(), text].filter(Boolean).join('\n').slice(0, limit);
  if (s.foreground === 'none') return { foreground: 'none', text: told(w('desk.no_display'), 6000), elements: [] };
  if (s.foreground === 'terminal') {
    const v = s.terminal?.view() ?? { text: w('desk.shell_ended'), scroll: { at: 1, of: 1 } };
    if (s.terminal?.busy) s.notes.push(w('desk.still_running'));
    const head = notes().join('\n');
    return { foreground: 'terminal', title: w('desk.terminal'), text: (head && head + '\n') + v.text.slice(-(5990 - head.length)), elements: [], scroll: v.scroll };
  }
  const slept = !s.browser;
  const b = await display();
  if (slept) await b.goto(s.foreground, s.at);
  const v = await b.screen(s.foreground);
  follow();
  for (const n of v.notices) s.notes.push(n.key === 'desk.page_says' ? n.more : `${w(n.key)} ${n.more}`);
  const seen = JSON.stringify([v.url, v.text, v.elements, v.scroll]);
  if (moved && seen === s.seen && !s.notes.length && !/[?&]done=/.test(v.url)) s.notes.push(w(moved === 'desk.whole' ? moved : 'desk.same'));
  s.seen = seen;
  const at = new URL(v.url);
  // A published page has no way back of its own.
  const program = programOf(v.url);
  const more = program ? `\n\n${w('desk.program')} \`apps/${program}\`\n${w('nav.open')} ${['start', 'mail', 'square', 'library', 'apps', 'files', 'code', 'manual'].map((k) => w('nav.' + k)).join(', ')}` : '';
  s.program = program;
  const elements = program ? [...v.elements, { ref: COPY, role: 'button', label: w('apps.copy') }] : v.elements;
  const editing = at.host === 'desk.local' && at.pathname === '/edit';
  const address = editing ? shown(clean(at.searchParams.get('path') || '?')) : at.host === 'desk.local' && at.pathname === '/files' ? shown(clean(at.searchParams.get('path') || '~')).replace(s.home, 'files') : v.url.replace(/^http:\/\//, '').replace(/[?&]done=\w+$/, '').replace(/\/$/, '');
  return { foreground: editing ? 'editor' : 'browser', address, title: v.title, text: told(v.text, 6000 - more.length) + more, elements, scroll: v.scroll };
}

/** The mark of the one button that the desk itself adds beside a published page. */
const COPY = 'e0';
const PLACES = { start: HALL, home: HALL, mail: HALL + 'mail', square: HALL + 'square', library: HALL + 'library', apps: HALL + 'apps', manual: HALL + 'manual', code: HALL + 'code', files: 'http://desk.local/files', docs: 'http://docs.local/' };
/** The places are named in the words of the island on every page. Those names work like the plain ones. */
function plainPlace(text) {
  const t = String(text ?? '').trim();
  for (const k of ['start', 'mail', 'square', 'library', 'apps', 'files', 'code', 'manual']) {
    const word = w('nav.' + k).toLowerCase();
    if (word && t.toLowerCase().startsWith(word) && (t.length === word.length || /[/: ]/.test(t[word.length]))) return k + t.slice(word.length);
  }
  return t;
}
/** What a person may write instead of a full address: a place, a place and a word, a program or a person. */
function addressOf(text) {
  const t = String(text ?? '').trim().replace(/^["'`<]+|["'`>/]+$/g, '').replace(/^(open|visit|go to)\s+/i, '');
  const low = t.toLowerCase();
  if (PLACES[low]) return PLACES[low];
  const [, place, rest] = /^(?:http:\/\/)?(?:hall\.local\/)?(mail|square|library|apps|manual|code|files)(?:\.local)?\s*[/: ]\s*(\S.*)$/i.exec(t) ?? [];
  if (place) {
    const q = encodeURIComponent(rest.trim());
    const base = PLACES[place.toLowerCase()];
    if (place === 'files') return base + '?path=' + q;
    if (/^(new|sent|[mpd]\d+)\b/.test(rest) || !['mail', 'library'].includes(place.toLowerCase())) return base + '/' + (place.toLowerCase() === 'apps' ? slug(rest) : encodeURI(rest.trim()));
    return base + (place.toLowerCase() === 'mail' ? '/new?to=' : '?find=') + q;
  }
  const word = !/^http:\/\/(code|docs|bench|desk)\.local$/i.test(t) && /^(?:http:\/\/)?([\p{L}\p{M}\p{N}_' -]+)(?:\.local)?$/u.exec(t)?.[1];
  if (word && word !== 'localhost') return PLACES[word.toLowerCase()] ?? HALL + 'go?name=' + encodeURIComponent(word);
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(t) ? t : 'http://' + t); } catch { throw new Refusal('invalid', 'That is not an address. The page `start` lists every place.'); }
  if (u.protocol === 'file:' && !u.host) return u.href;
  if (u.protocol !== 'http:' || !(/\.local$/.test(u.hostname) || u.hostname === 'localhost' || u.hostname === '127.0.0.1')) throw new Refusal('not_found', 'There is nothing at that address. The page `start` lists every place.');
  return u.href;
}

/** A request to the applications in the person's name. raw returns the bytes of a release. */
function call(host, method, path, bytes, ms, raw = false, type = 'application/octet-stream') {
  return new Promise((resolve, reject) => {
    const me = who(session.uid);
    if (!me) { reject(new Refusal('stale', 'The seat was given up. Sit down again to go on.')); return; }
    const req = request({ host: host.split('.')[0], port: 80, method, path, headers: { host, [HEADER]: sign(config.key, me, method, host, path), 'content-type': type, 'content-length': bytes?.length ?? 0 } }, (res) => {
      const parts = [];
      res.on('data', (d) => parts.push(d));
      res.on('end', () => {
        if (res.statusCode === 303) { resolve({ at: res.headers.location }); return; }
        if (raw && res.headers['x-release']) { resolve({ bytes: Buffer.concat(parts), release: res.headers['x-release'] }); return; }
        try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (v.fault) reject(new Refusal(v.fault.code, v.fault.message)); else resolve(v); }
        catch { reject(new Refusal('unavailable', 'The service does not answer.', { retryable: true })); }
      });
    });
    req.setTimeout(ms, () => req.destroy());
    req.on('error', () => reject(new Refusal('unavailable', 'The service does not answer.', { retryable: true })));
    req.end(bytes);
  });
}

/** Repository and revision of a folder that has no uncommitted change. Runs as the person. */
async function sourceOf(folder) {
  const git = async (...a) => { const r = await runAs(session.uid, 'git', ['-C', folder, ...a], { env: { HOME: session.home }, cwd: session.home, timeout: 5000 }); return r.code === 0 ? r.out.toString('utf8').trim() : null; };
  const head = await git('rev-parse', 'HEAD');
  if (!head) {
    const copy = await runAs(session.uid, 'head', ['-c', '60', '--', join(folder, '.source')]);
    const from = copy.code === 0 && /^[a-z0-9-]{2,32}@[0-9a-f]{12}/.exec(copy.out.toString('utf8'));
    return from ? 'apps/' + from[0] : undefined;
  }
  if ((await git('status', '--porcelain', '--', '.')) !== '') return undefined;
  const remote = /^http:\/\/code\.local\/([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec((await git('remote', 'get-url', 'origin')) ?? '');
  return remote ? remote[1] + '@' + head : undefined;
}

/** What the desk itself can tell about the file a list of operations came from: its text, where it was taken from and who last changed it there. */
async function programFile(wanted) {
  const s = session, path = clean(wanted), bytes = await read(path, BENCH_FILE), fingerprint = createHash('sha256').update(bytes).digest('hex'), folder = dirname(path);
  const out = { name: basename(path), path: shown(path), fingerprint, source: asText(bytes) };
  const git = async (...a) => { const r = await runAs(s.uid, 'git', ['-C', folder, ...a], { env: { HOME: s.home }, cwd: s.home, timeout: 5000 }); return r.code === 0 ? r.out.toString('utf8').trim() : null; };
  const head = await git('rev-parse', 'HEAD');
  if (head) {
    // A copy keeps the address it came from under the name source.
    const remote = /^http:\/\/code\.local\/([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec((await git('remote', 'get-url', 'source')) ?? (await git('remote', 'get-url', 'origin')) ?? '');
    if (remote) out.origin = remote[1] + '@' + head.slice(0, 12);
    if ((await git('status', '--porcelain', '--', basename(path))) === '') { const by = await git('log', '-1', '--format=%an', '--', basename(path)); if (by) out.author = by; }
    return out;
  }
  for (let at = folder; at.startsWith(s.home + '/'); at = dirname(at)) {
    const copy = await runAs(s.uid, 'head', ['-c', '200000', '--', join(at, '.source')], { limit: 200_010 }); if (copy.code !== 0) continue;
    const text = copy.out.toString('utf8'), from = /^[a-z0-9-]{2,32}@[0-9a-f]{12}/.exec(text); if (from) { out.origin = 'apps/' + from[0]; out.whole = text.split('\n').includes(fingerprint + '  .' + path.slice(at.length)); } break;
  }
  return out;
}

const words = (v, max) => { if (typeof v !== 'string' || v.length > max) throw new Refusal('invalid', 'That text cannot be used here.'); return v; };

const marked = (b, wanted) => (/^e\d+$/.test(wanted ?? '') ? wanted : b?.named(wanted) ?? wanted);

/** Brings the shell to the front and begins one if there is none. */
async function shell() {
  const s = session;
  if (s.curbed && s.terminal && left() > 0) { s.terminal.close(); s.terminal = null; s.curbed = false; }
  if (!s.terminal || s.terminal.ended) { const t = openTerminal({ fileMb: Math.max(0, Math.min(200, Math.floor(left() / MB))), uid: s.uid, home: s.home, env: environment(s.person), onExit: () => { if (s.terminal === t) s.terminal = null; } }); s.terminal = t; await t.ready(); }
  s.foreground = 'terminal';
}

async function act(op) {
  const s = session;
  const onPage = async () => { if (s.foreground !== 'browser' && s.foreground !== 'editor') throw new Refusal('invalid', 'There is no page on the screen. Open one first.'); if (!s.browser) throw new Refusal('stale', 'The screen was asleep. Look at it again first.'); return s.browser; };
  switch (op.kind) {
    case 'look': return {};
    case 'visit': {
      op = { ...op, address: plainPlace(op.address) };
      const own = /^[\p{L}\p{N}_~][\p{L}\p{M}\p{N}_ ./~-]*$/u.test(op.address) && !(await programAt('apps/' + slug(op.address))) && !PLACES[op.address.toLowerCase()] && !/\.local\b/.test(op.address) ? await kindOf(clean(op.address.replace(/\/$/, ''))) : null;
      if (own) return act({ kind: 'open_file', path: op.address.replace(/\/$/, '') });
      await show('browser', addressOf(op.address));
      return {};
    }
    case 'click': {
      const b = await onPage();
      if (s.program && [COPY, w('apps.copy')].includes(op.element)) { await show('browser', await copyPage(s.program)); return {}; }
      // The words on a button and the name of a place lead there as well as the mark.
      const ref = marked(b, op.element);
      if (!/^e\d+$/.test(ref ?? '') && PLACES[plainPlace(ref).toLowerCase()]) { await show('browser', PLACES[plainPlace(ref).toLowerCase()]); return {}; }
      return { moved: await b.click(ref) };
    }
    case 'type': if (await (await onPage()).type(marked(s.browser, op.element), words(op.text, TEXT_LIMIT), op.submit === true)) s.notes.push(w('desk.typed')); return {};
    case 'press': {
      const key = words(op.key, 40);
      if (s.foreground === 'terminal') { if (!s.terminal || !(await s.terminal.press(key))) throw new Refusal('invalid', 'There is no such key. Some keys are `Enter`, `Tab`, `Escape`, `ArrowUp` and `Control+c`.'); } else await (await onPage()).press(s.foreground, key);
      return { moved: true };
    }
    case 'scroll': {
      if (!Number.isFinite(op.amount)) throw new Refusal('invalid', 'That is not an amount.');
      const by = Math.max(-50, Math.min(50, op.amount));
      if (s.foreground === 'terminal') s.terminal?.scroll(by); else await (await onPage()).scroll(s.foreground, by);
      return { moved: 'desk.whole' };
    }
    case 'terminal': {
      words(op.line, 16_000);
      await shell();
      await s.terminal?.line(op.line);
      if (s.curbed) { await measure(); if (left() > 0) s.notes.push(w('desk.room')); }
      return {};
    }
    case 'open_file': case 'save_file': {
      const theirs = await programAt(op.path);
      if (theirs && op.kind === 'open_file') { await show('browser', theirs.page); return {}; }
      // Writing over a file of a published program changes a copy of it.
      if (theirs && !existsSync(join(s.home, theirs.name))) { await copyProgram(theirs.name); s.notes.push(w('desk.copied')); }
      const path = clean(op.path);
      if (op.kind === 'open_file' && !(await kindOf(path))) {
        // The label of a button, or a guessed file name for the program on the screen.
        const ref = s.browser?.named(String(op.path ?? '').replace(/^⟦|⟧$/g, ''));
        if (ref && s.foreground === 'browser') return act({ ...op, kind: 'click', element: ref });
        if (s.program && s.foreground === 'browser' && slug(basename(path).replace(/\.\w+$/, '')) === s.program) { await show('browser', await copyPage(s.program)); return {}; }
      }
      if (op.kind === 'save_file') await save(path, Buffer.from(words(op.content, TEXT_LIMIT)));
      else try { asText(await read(path, TEXT_LIMIT)); } catch (e) {
        if (path !== '/' && (await list(path).catch(() => null))) { await show('browser', 'http://desk.local/files?path=' + encodeURIComponent(path)); return {}; }
        if (e.code !== 'not_found') throw e;
      }
      await show('editor', 'http://desk.local/edit?path=' + encodeURIComponent(path) + (op.kind === 'save_file' ? '&done=saved' : ''));
      return {};
    }
    case 'publish': await show('browser', `http://${await publish(op.name, String(op.folder ?? ''))}.apps.local/`); return {};
    case 'withdraw': {
      const name = slug(op.name);
      if (!name) throw new Refusal('invalid', 'Give the name of the program as the page `apps` shows it.');
      await call('apps.local', 'POST', '/-/stop?name=' + name, undefined, 20_000);
      s.notes.push(`${w('desk.withdrawn')} ${name}`);
      await show('browser', HALL + 'apps/' + name).catch(() => {});
      return {};
    }
    case 'read_program': {
      // Somebody who gives the program itself instead of a file name gets a file made of it.
      const itself = /[=;{\n]/.test(op.path ?? '') && !(await kindOf(clean(op.path)));
      if (itself) await save('board.js', Buffer.from(op.path.trim() + '\n'));
      let path = clean(itself ? 'board.js' : op.path);
      if (!itself) for (const other of [path, path + '.js', join(s.home, nameOf(op.path) + '.js')]) if ((await kindOf(other)) === 'file') { path = other; break; }
      const source = asText(await read(path, PROGRAM_LIMIT).catch((e) => { throw e.code === 'not_found' ? new Refusal('not_found', 'There is no such file. Save the program to a file first, for example to `board.js`, then give that name.') : e; }));
      return { program: { path: shown(path), source, fingerprint: createHash('sha256').update(source, 'utf8').digest('hex') } };
    }
    default: throw new Refusal('invalid', 'The desk cannot do that.');
  }
}

const recorded = (id) => {
  const r = opGet.get(id);
  if (!r) return undefined;
  if (r.state !== 'done') return { op: id, ok: false, fault: { code: 'conflict', message: 'That was interrupted. Look whether it has happened before you try again.' } };
  return r.result ? JSON.parse(r.result) : { op: id, ok: false, fault: { code: 'conflict', message: 'That has already been done.' } };
};
const running = new Map();

function operate({ lease, op }) {
  if (typeof op?.id !== 'string' || !op.id || op.id.length > 200) throw new Refusal('invalid', 'The operation has no id.');
  if (running.has(op.id)) return running.get(op.id);
  const before = recorded(op.id);
  if (before) return before;
  const work = inTurn(async () => {
    if (!session || session.lease !== lease || !live()) { if (session?.lease === lease) await leave(); return { op: op.id, ok: false, fault: { code: 'stale', message: 'The seat was given up. Sit down again to go on.' } }; }
    opNew.run(op.id);
    const s = session;
    s.op = op.id;
    s.touched = Date.now();
    follow();
    let result;
    try {
      const { moved, ...extra } = await within(act(op), op.kind === 'publish' ? 170_000 : 45_000, 'That took too long and was stopped. Try once more.');
      result = { op: op.id, ok: true, screen: await screen(moved), ...extra };
    } catch (e) {
      if (!(e instanceof Refusal)) console.error(op.kind, e);
      result = { op: op.id, ok: false, fault: faultOf(e) };
      if (result.fault.code === 'timeout') { const b = s.browser; s.browser = null; await b?.close(); } // a stuck page must not hold the desk
      else { const now = await screen().catch(() => undefined); if (now) result.screen = now; }
    }
    s.touched = Date.now();
    s.op = undefined;
    opEnd.run(JSON.stringify(result), op.id);
    opTrim.run(KEEP_RESULTS);
    if (watching) capture();
    return result;
  });
  running.set(op.id, work);
  work.finally(() => running.delete(op.id)).catch(() => {});
  return work;
}

// Somebody who sits here in person, with a mouse and a keyboard.

const RAW_TEXT = 4000;
const RAW_WAIT = 8000;
const LINE = 21; // the height of one line on the terminal page
function checked(input) {
  const refuse = (message) => { throw new Refusal('invalid', message); };
  const inside = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
  switch (input?.kind) {
    case 'click': case 'wheel':
      if (!inside(input.x) || !inside(input.y)) refuse('That is outside the screen.');
      if (input.kind === 'wheel' && !Number.isFinite(input.by)) refuse('That is not an amount.');
      return input.kind === 'wheel' ? { ...input, by: Math.max(-5000, Math.min(5000, input.by)) } : input;
    case 'text': if (typeof input.text !== 'string' || input.text.length > RAW_TEXT) refuse('That is too much text at once.'); return input;
    case 'key': if (typeof input.key !== 'string' || !input.key || input.key.length > 40) refuse('There is no such key.'); return input;
    case 'open': if (input.what !== 'start' && input.what !== 'terminal') refuse('There is no such place.'); return input;
    default: return refuse('The desk cannot do that.');
  }
}

function raw({ lease, input }) {
  checked(input);
  const came = performance.now();
  return inTurn(async () => {
    seated(lease);
    // The person has seen other pictures since then.
    if (performance.now() - came > RAW_WAIT) throw new Refusal('unavailable', 'The computer was busy, so nothing happened. Try once more.', { retryable: true });
    const s = session;
    s.touched = Date.now();
    try { await within(handle(s, checked(input)), 20_000); } finally { s.touched = Date.now(); hurry(); }
  });
}
async function handle(s, input) {
  if (input.kind === 'open') { if (input.what === 'terminal') await shell(); else await show('browser', HALL, true); return; }
  if (s.foreground === 'terminal') {
    // Only the names of the places above the shell can be clicked.
    if (input.kind === 'click') { const to = await s.browser?.linkAt('terminal', input); if (to) await show('browser', to, true); return; }
    if (input.kind === 'wheel') { s.rows = (s.rows ?? 0) + input.by / LINE; s.terminal?.lines(Math.trunc(s.rows)); s.rows -= Math.trunc(s.rows); return; }
    if (!s.terminal) { await shell(); return; } // the page says that the next line begins a new one
    if (!s.terminal.raw(input)) throw new Refusal('invalid', 'There is no such key. Some keys are `Enter`, `Tab`, `Escape`, `ArrowUp` and `Control+c`.');
    return;
  }
  if (s.foreground === 'none') { await show('browser', HALL, true); return; }
  if (!s.browser) {
    await (await display()).goto(s.foreground, s.at, true);
    throw new Refusal('stale', 'The screen was asleep. It is awake now, so try once more.', { retryable: true });
  }
  await within(s.browser.raw(s.foreground, input), 5000);
}

// Images for the operator.

let watching = false;
let capturing = false;
let lastShot = 0;
let soon = null;
let quick = null;
let quickUntil = 0;
/** After raw input: a picture almost at once, then about four a second for a few seconds. */
function hurry() {
  if (!watching) return;
  quickUntil = Date.now() + 3000;
  soon ??= setTimeout(() => { soon = null; capture(); }, Math.max(80, lastShot + 200 - Date.now()));
  quick ??= setInterval(() => { if (Date.now() > quickUntil) { clearInterval(quick); quick = null; } else if (Date.now() - lastShot >= 200) capture(); }, 250);
}
let lastImage = '';
async function capture() {
  const s = session;
  if (!watching || capturing || !live() || s.op || s.foreground === 'none' || Date.now() - s.touched > IDLE_MS) return;
  capturing = true;
  try {
    await inTurn(async () => {
      if (session !== s || !live()) return;
      lastShot = Date.now();
      if (s.foreground === 'terminal') await terminalPage(); else if (!s.browser) return; else follow();
      const shot = await s.browser.picture(s.foreground);
      const sum = createHash('sha1').update(shot).digest('hex');
      if (sum === lastImage) return;
      lastImage = sum;
      const data = { lease: s.lease, image: 'data:image/jpeg;base64,' + shot.toString('base64'), foreground: s.foreground === 'terminal' ? 'terminal' : s.at?.startsWith('http://desk.local/edit?') ? 'editor' : 'browser', atWall: Date.now() };
      if (s.foreground === 'terminal') { data.title = w('desk.terminal'); data.terminal = s.terminal?.view().text ?? ''; } else data.title = await within((await s.browser.tab(s.foreground)).title(), 2000);
      control.emit('image', data);
    });
  } catch { /* the page is changing; the next second shows it */ } finally { capturing = false; }
}
setInterval(capture, 1000);

setInterval(() => {
  const s = session;
  // The display sleeps. The shell and the programs in it stay until the person leaves.
  if (s?.browser && !s.op && Date.now() - s.touched > IDLE_MS) inTurn(async () => { if (session === s && s.browser && Date.now() - s.touched > IDLE_MS) { follow(); const b = s.browser; s.browser = null; await b.close(); } });
}, 15_000);
setInterval(() => { const s = session; if (s) measure().then(() => curb(s)); }, 60_000);

let previews = Promise.resolve();
function previewOf({ app }) {
  if (typeof app !== 'string' || !/^[a-z0-9-]{1,32}$/.test(app)) throw new Refusal('invalid', 'That is not a name.');
  const work = previews.then(async () => {
    const uid = config.uidBase + VIEWER;
    const dir = mkdtempSync('/tmp/view-');
    mkdirSync(dir + '/p');
    chownSync(dir, uid, uid);
    chownSync(dir + '/p', uid, uid);
    preview = app;
    let b;
    try {
      b = await openBrowser({ uid, home: dir, env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8', TZ: 'UTC' }, profile: dir + '/p', viewport: { width: 1000, height: 700 }, onClose() {} });
      await b.goto('browser', 'http://' + app + '.apps.local/');
      return 'data:image/jpeg;base64,' + (await b.picture('browser')).toString('base64');
    } catch (e) { if (e instanceof Refusal) return null; throw e; } finally {
      await b?.close();
      preview = null;
      await killAll(uid);
      rmSync(dir, { recursive: true, force: true });
    }
  });
  previews = work.catch(() => {});
  return work;
}

const seated = (lease) => { if (!session || session.lease !== lease || !live()) throw new Refusal('stale', 'The seat was given up. Sit down again to go on.'); };

if (config.uidBase) names();
if (!existsSync(SHARED)) { mkdirSync(SHARED); }
chmodSync(SHARED, 0o1777);
chmodSync('/home', 0o755);
rmSync('/run/ctl', { recursive: true, force: true });
await measure();

openGate({ secrets: () => ({ key: config.key, code: config.codeHeader }), who, pages, bench });
control = serveControl({
  configure(next) {
    const retired = next.principals.filter((p) => !p.active).map((p) => p.id);
    config = next;
    writeFileSync(CONFIG + '.new', JSON.stringify(config), { mode: 0o600 });
    renameSync(CONFIG + '.new', CONFIG);
    names();
    if (session && retired.includes(session.person.id)) return inTurn(leave);
  },
  open: (a) => inTurn(() => sit(a)),
  operate,
  input: raw,
  close: ({ lease }) => inTurn(async () => {
    if (session?.lease !== lease) return;
    factSet.run('seat', JSON.stringify({ lease, generation: session.generation, closed: true }));
    await leave();
  }),
  result: ({ op }) => (running.has(op) ? running.get(op) : recorded(op)),
  watch({ on }) {
    watching = on === true;
    lastImage = '';
    if (watching && live() && session.foreground === 'none') inTurn(() => live() && session.foreground === 'none' && show('browser', HALL)).catch(() => {}).then(capture);
    else if (watching) capture();
  },
  export: ({ lease, path }) => inTurn(async () => { seated(lease); return { name: basename(clean(path)), data: (await read(path, COPY_LIMIT)).toString('base64') }; }),
  import: ({ lease, name, data }) => inTurn(async () => {
    seated(lease);
    const plain = basename(String(name)).replace(/[\x00-\x1f]/g, '').slice(0, 120);
    if (!plain || plain.startsWith('.')) throw new Refusal('invalid', 'That is not a file name.');
    await room();
    // A copy never replaces a file that is already there.
    const r = await runAs(session.uid, '/bin/sh', ['-c', 'umask 077; n="$1"; i=2; while [ -e "$HOME/$n" ]; do n="$i-$1"; i=$((i+1)); done; cat > "$HOME/$n"', 'sh', plain], { env: { HOME: session.home }, input: Buffer.from(data, 'base64') });
    if (r.code !== 0) throw refusalFrom(r.err);
    await measure();
  }),
  preview: previewOf,
  health: () => ({ ready: !!config.key, seated: !!live(), display: !!session?.browser, storage: { used: allUsed, limit: ALL_HOMES } }),
});
process.on('unhandledRejection', (e) => console.error('unhandled', e));
process.on('SIGTERM', () => process.exit(0));
