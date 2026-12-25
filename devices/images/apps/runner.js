// Published releases: immutable copies, one build at a time, two active slots, limits per application.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, chownSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join, relative } from 'node:path';
import { Refusal } from '../common/control.js';
import { createSite, scriptsOf } from './site.js';
import { LIMIT_ARGS, killAll, processes, runAs, signalAll, usage } from '../common/procs.js';

export const SLOTS = 2;
const MEMORY = 256 * 1024 * 1024;
const STORE = 256 * 1024 * 1024;
const RELEASES = 1536 * 1024 * 1024;
const OWN_RELEASES = 192 * 1024 * 1024;
const CPU = 0.25;
const BURST_S = 5;
const BUILD_MS = 90_000;
const FILES = 2000;
const TICKS = 100;
const RESTARTS = [1000, 5000, 20_000, 60_000];
const DATA = '/data';
const BUILDER = 998;

export function createRunner({ db, config, event }) {
  db.exec(`CREATE TABLE IF NOT EXISTS apps (name TEXT PRIMARY KEY, n INTEGER UNIQUE NOT NULL, owner TEXT NOT NULL, login TEXT NOT NULL, maintainers TEXT NOT NULL, release TEXT, want TEXT NOT NULL, note TEXT);
    CREATE TABLE IF NOT EXISTS releases (app TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL, by TEXT NOT NULL, login TEXT NOT NULL, start TEXT NOT NULL, description TEXT, source TEXT, PRIMARY KEY (app, id));`);
  const appOf = db.prepare('SELECT * FROM apps WHERE name = ?');
  const all = db.prepare('SELECT * FROM apps ORDER BY name');
  const releaseOf = db.prepare('SELECT * FROM releases WHERE app = ? AND id = ?');
  const releasesOf = db.prepare('SELECT id, n, login, description, source FROM releases WHERE app = ? ORDER BY n DESC');
  const setApp = db.prepare('UPDATE apps SET release = ?, want = ?, note = ? WHERE name = ?');

  const site = createSite(db);
  const running = new Map(); // app name to its live process, or to its folder if it is only pages
  const logs = new Map();
  let building = null;
  let nextPort = 20_000;

  const uidOf = (app) => config().uidBase + 1000 + app.n;
  const folder = (app, id) => join(DATA, 'releases', app, id);
  const stateDir = (app) => join(DATA, 'state', app);

  /** The author and every other maintainer are gone for good. */
  function orphaned(app) {
    const people = config().people ?? [];
    const gone = (test) => { const p = people.find(test); return p ? !p.active : false; };
    return gone((p) => p.p === app.owner) && JSON.parse(app.maintainers).every((l) => l === app.login || !people.some((p) => p.l === l && p.active));
  }
  /** shared: what anybody may do for a program that nobody looks after any more, so that its place is not lost for ever. */
  function allowed(app, me, shared = false) {
    if (app.owner !== me.p && !JSON.parse(app.maintainers).includes(me.l) && !(shared && orphaned(app))) throw new Refusal('forbidden', 'Only its author can change this program. A copy under another name can be changed.');
  }

  function walk(root, dir = root, found = []) {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const s = lstatSync(path);
      if (s.isDirectory()) walk(root, path, found);
      else if (s.isFile()) found.push({ path, name: relative(root, path), size: s.size });
      else throw new Refusal('invalid', 'The folder contains a link or a special file. Only plain files can be published.');
      if (found.length > FILES) throw new Refusal('exhausted', 'The folder has too many files. A release has at most ' + FILES + '.');
    }
    return found;
  }

  function seal(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) seal(p); chownSync(p, 0, 0); chmodSync(p, e.isDirectory() ? 0o555 : 0o444); }
    chownSync(dir, 0, 0); chmodSync(dir, 0o555);
  }

  const folderBytes = (dir) => { let n = 0; try { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) n += folderBytes(p); else n += lstatSync(p).blocks * 512; } } catch { /* it moved */ } return n; };

  function launch(app, release) {
    if (release.start === 'index.html') return { app: app.name, release: release.id, owner: app.owner, dir: folder(app.name, release.id), pages: true, ended: false };
    const port = nextPort = nextPort >= 29_000 ? 20_000 : nextPort + 1;
    const dir = folder(app.name, release.id);
    const uid = uidOf(app);
    const data = stateDir(app.name);
    if (!existsSync(data)) { mkdirSync(data, { recursive: true, mode: 0o700 }); chownSync(data, uid, uid); }
    const key = randomBytes(16).toString('hex');
    const command = { 'main.js': ['node', '--max-old-space-size=160', 'main.js'], 'main.py': ['python3', 'main.py'] }[release.start];
    const child = spawn('prlimit', [...LIMIT_ARGS(64, 64, 512), ...command], {
      cwd: dir, uid, gid: uid, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', TZ: 'UTC', HOME: data, TMPDIR: data, PORT: String(port), DATA: data, NAME: app.name, GATE_KEY: key,
        http_proxy: 'http://127.0.0.1:80', no_proxy: 'localhost,127.0.0.1,hall.local,code.local', NODE_USE_ENV_PROXY: '1', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1',
      },
    });
    const live = { app: app.name, release: release.id, owner: app.owner, uid, port, key, child, budget: BURST_S, ticks: new Map(), paused: false, started: Date.now(), ended: false };
    const keep = (d) => { logs.set(app.name, ((logs.get(app.name) ?? '') + d.toString('utf8')).slice(-8000)); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    child.on('error', () => { live.ended = true; live.onEnd?.(); });
    child.on('exit', () => { live.ended = true; live.onEnd?.(); });
    return live;
  }

  function answers(port) {
    return new Promise((resolve) => {
      const r = request({ host: '127.0.0.1', port, path: '/', method: 'GET', headers: { host: 'localhost' } }, (res) => { res.destroy(); resolve(res.statusCode < 500); });
      r.setTimeout(2000, () => r.destroy());
      r.on('error', () => resolve(false));
      r.end();
    });
  }

  async function healthy(live, until) {
    if (live.pages) return true;
    while (Date.now() < until && !live.ended) { if (await answers(live.port)) return true; await new Promise((r) => setTimeout(r, 250)); }
    return false;
  }

  const endGroup = (live) => { if (live.pages) return; live.onEnd = undefined; try { process.kill(-live.child.pid, 'SIGCONT'); process.kill(-live.child.pid, 'SIGKILL'); } catch { /* it ended */ } };

  function state(app, release, what, detail, op) { event({ kind: 'app_state', by: null, op, app, release, state: what, ...(detail ? { detail } : {}) }); }

  function watch(live, tries = 0) {
    running.set(live.app, live);
    live.onEnd = () => {
      if (running.get(live.app) !== live) return;
      running.delete(live.app);
      killAll(live.uid);
      const app = appOf.get(live.app);
      if (!app || app.want !== 'running' || app.release !== live.release) return;
      const detail = live.why ?? 'the program ended';
      const again = Date.now() - live.started > 10 * 60_000 ? 0 : tries;
      setApp.run(app.release, live.why || again >= RESTARTS.length ? 'failed' : 'running', detail, app.name);
      state(app.name, live.release, 'failed', detail);
      if (live.why || again >= RESTARTS.length) return;
      setTimeout(() => {
        const now = appOf.get(app.name);
        if (now?.want === 'running' && now.release === live.release && !running.has(app.name)) resume(now, again + 1);
      }, RESTARTS[again]);
    };
  }

  async function resume(app, tries = 0) {
    const live = launch(app, releaseOf.get(app.name, app.release));
    watch(live, tries);
    if ((await healthy(live, Date.now() + 20_000)) && running.get(app.name) === live) { setApp.run(app.release, 'running', null, app.name); state(app.name, app.release, 'running'); }
    else if (running.get(app.name) === live) { live.why = tries >= RESTARTS.length ? 'the program does not answer' : undefined; try { process.kill(-live.child.pid, 'SIGKILL'); } catch { /* it ended */ } }
  }

  const slotFree = (name) => {
    const held = all.all().filter((a) => a.want === 'running' && a.name !== name && releaseOf.get(a.name, a.release)?.start !== 'index.html');
    if (held.length >= SLOTS) throw new Refusal('exhausted', 'Only ' + SLOTS + ' programs can run at once, and ' + held.map((a) => a.name).join(' and ') + ' are running. A folder with only `index.html` needs no place and can always be published.');
  };

  /** Starts a release beside the current one and switches only when it answers. */
  async function replace(app, release, op, until) {
    if (release.start !== 'index.html') slotFree(app.name);
    const next = launch(app, release);
    if (!(await healthy(next, Math.min(until, Date.now() + 25_000)))) {
      const early = next.ended;
      endGroup(next);
      const lines = (logs.get(app.name) ?? '').trim().split('\n');
      const line = lines.map((l) => /(?:^|[/ "])(main\.(?:js|py)(?::\d+|", line \d+))/.exec(l)?.[1].replace('", line ', ':')).find(Boolean);
      const said = (line ? line + ' ' : '') + (lines.findLast((l) => /^\s*(?:Uncaught )?\w*(?:Error|Exception|Interrupt)\b/.test(l)) ?? lines.at(-1) ?? '').trim();
      state(app.name, release.id, 'failed', early ? 'the program ended at start' : 'the program does not answer', op);
      throw new Refusal('invalid', ((early ? 'The program ended right after it started. A program has to keep running and answer HTTP requests. A page needs no program, only `index.html`. ' : 'The program does not answer. It must take HTTP requests on the port in the variable `PORT`. ') + said).slice(0, 400));
    }
    const old = running.get(app.name);
    watch(next);
    setApp.run(release.id, 'running', null, app.name);
    if (old) endGroup(old);
    if (old && !old.pages && next.pages) await killAll(old.uid);
    // Anything else the old release had started keeps the same user, so end everything outside the new group.
    if (!next.pages) for (const p of processes()) if (p.uid === next.uid && old && groupOf(p.pid) !== next.child.pid) { try { process.kill(p.pid, 'SIGKILL'); } catch { /* it ended */ } }
    state(app.name, release.id, 'running', undefined, op);
  }
  const groupOf = (pid) => { try { const s = readFileSync(`/proc/${pid}/stat`, 'latin1'); return Number(s.slice(s.lastIndexOf(')') + 2).split(' ')[2]); } catch { return 0; } };

  /** A page often keeps its own script in a file called main.js. That is not a program to be started. */
  function startOf(files) {
    const has = (name) => files.find((x) => x.name === name);
    const page = has('index.html');
    if (page && has('main.js') && scriptsOf(readFileSync(page.path, 'utf8')).some((s) => /^(\.?\/)?main\.js$/.test(s.src ?? ''))) return 'index.html';
    return ['main.js', 'main.py', 'index.html'].find(has);
  }

  /** Looks at the scripts of the pages before anybody else sees them. */
  async function pagesReadable(dir, files, uid, until) {
    for (const f of files.filter((x) => /\.html?$/i.test(x.name)).slice(0, 20)) {
      const text = readFileSync(f.path, 'utf8');
      if (f.name === 'index.html' && !text.replace(/<!--[\s\S]*?-->|<[^>]*>/g, '').trim() && !/<(script[^>]*src|img|canvas|svg|input|button|iframe)/i.test(text)) throw new Refusal('invalid', 'The page `index.html` is still empty. Write something in it first.');
      for (const s of scriptsOf(text)) {
        if (s.src) {
          if (/^(https?:)?\/\//.test(s.src) && !/\.local(\/|$)/.test(s.src)) throw new Refusal('invalid', `The page asks for ${s.src.slice(0, 100)}, which cannot be reached from here. Write the script into the page itself.`);
          const want = s.src.replace(/^\.?\//, '').split('?')[0];
          if (!/^(https?:)?\/\//.test(s.src) && want !== 'shared.js' && !files.some((x) => x.name === join(f.name, '..', want) || x.name === want)) throw new Refusal('invalid', `The page uses ${want.slice(0, 100)}, which is not in the folder. Save that file too, or write the script into the page itself.`);
          continue;
        }
        const file = join(dir, '.check.' + (s.module ? 'mjs' : 'cjs'));
        writeFileSync(file, '\n'.repeat(s.line - 1) + s.code, { mode: 0o644 });
        const r = await runAs(uid, 'node', ['--check', file], { cwd: '/', timeout: Math.max(1000, Math.min(10_000, until - Date.now())) });
        rmSync(file, { force: true });
        if (r.code === 0) continue;
        const [where, code] = r.err.split('\n');
        const what = /^\w*Error: .*/m.exec(r.err)?.[0] ?? '';
        throw new Refusal('invalid', `The script in ${f.name} has a mistake in line ${/:(\d+)$/.exec(where)?.[1] ?? '?'} and was not published. ${what}\n${(code ?? '').trim().slice(0, 200)}`.slice(0, 500));
      }
    }
  }

  async function build(me, name, source, bytes) {
    if (building) throw new Refusal('exhausted', 'Somebody else is publishing right now. Try again in a moment.', { retryable: true });
    building = name;
    const until = Date.now() + BUILD_MS;
    const uid = config().uidBase + BUILDER;
    const dir = mkdtempSync(join(DATA, 'build', 'b-'));
    try {
      let app = appOf.get(name);
      if (app) allowed(app, me);
      if (folderBytes(join(DATA, 'releases')) > RELEASES || folderBytes(join(DATA, 'releases', name)) > OWN_RELEASES) throw new Refusal('exhausted', 'There is no room for another release of this size.');
      chownSync(dir, uid, uid);
      // Unpacked by a user that owns nothing else, so a crafted archive cannot reach other files.
      const tar = await runAs(uid, 'tar', ['-C', dir, '--no-same-owner', '--no-same-permissions', '-xf', '-'], { cwd: dir, input: bytes, timeout: 30_000 });
      if (tar.code !== 0) throw new Refusal('invalid', 'The folder could not be read. Look at its files on the page `files`.');
      const files = walk(dir);
      const start = startOf(files);
      if (!start) throw new Refusal('invalid', files.length ? 'The folder needs a file named `index.html`. It has only ' + files.slice(0, 4).map((f) => f.name).join(', ') + '.' : 'The folder is empty. It needs a file named `index.html`.');
      if (start === 'index.html') await pagesReadable(dir, files, uid, until); else slotFree(name);
      const check = start === 'main.js' ? ['node', ['--check', 'main.js']] : start === 'main.py' ? ['python3', ['-I', '-c', 'import ast,sys; ast.parse(open(sys.argv[1], "rb").read(), sys.argv[1])', 'main.py']] : null;
      if (check) {
        const r = await runAs(uid, check[0], check[1], { cwd: dir, timeout: Math.min(20_000, until - Date.now()) });
        const code = readFileSync(join(dir, start), 'utf8');
        if (r.code !== 0 && !/[;{}()=]/.test(code)) throw new Refusal('invalid', `The file \`${start}\` has only words and no program. Save words as \`index.html\` and publish that.`);
        if (r.code !== 0) throw new Refusal('invalid', ('The program has a mistake and was not published. ' + r.err.replaceAll(dir + '/', '').trim().split('\n').filter((l) => l.trim() && !/^\s+at |^Node\.js v|^Traceback|File "<string>"|\/usr\/lib/.test(l)).slice(0, 6).join('\n')).slice(0, 500));
      }
      const sum = createHash('sha256');
      for (const f of files) sum.update(f.name + '\0' + f.size + '\0').update(readFileSync(f.path));
      const id = sum.digest('hex').slice(0, 12);
      const text = (file, max) => { const f = files.find((x) => x.name === file); return f && f.size < 20_000 ? readFileSync(f.path, 'utf8').slice(0, max).trim() : ''; };
      const description = text('about.txt', 1000);
      const maintainers = JSON.stringify([...new Set(text('maintainers.txt', 2000).split(/\s+/).filter((x) => /^[a-z0-9_-]{1,40}$/.test(x)))]);
      if (!app) {
        db.prepare("INSERT INTO apps VALUES (?, (SELECT COALESCE(MAX(n), 0) + 1 FROM apps), ?, ?, ?, NULL, 'stopped', NULL)").run(name, me.p, me.l, maintainers);
        app = appOf.get(name);
        if (app.n > 900) throw new Refusal('exhausted', 'There are too many applications.');
      }
      let release = releaseOf.get(name, id);
      if (!release) {
        const to = folder(name, id);
        mkdirSync(join(DATA, 'releases', name), { recursive: true, mode: 0o755 });
        rmSync(to, { recursive: true, force: true });
        renameSync(dir, to);
        seal(to);
        db.prepare('INSERT INTO releases VALUES (?, ?, (SELECT COALESCE(MAX(n), 0) + 1 FROM releases WHERE app = ?), ?, ?, ?, ?, ?)').run(name, id, name, me.p, me.l, start, description || null, source ?? null);
        release = releaseOf.get(name, id);
        event({ kind: 'release', by: me.p, op: me.op, app: name, release: id, owner: app.owner, ...(source ? { source } : {}), ...(description ? { description } : {}) });
      }
      logs.set(name, '');
      await replace(app, release, me.op, until);
      db.prepare('UPDATE apps SET maintainers = ? WHERE name = ?').run(maintainers, name);
      return { app: name, release: id };
    } finally {
      rmSync(dir, { recursive: true, force: true });
      await killAll(uid);
      building = null;
    }
  }

  async function stop(me, name) {
    const app = appOf.get(name);
    if (!app) throw new Refusal('not_found', 'There is no program with that name. The page `apps` lists them.');
    allowed(app, me, true);
    const live = running.get(name);
    running.delete(name);
    const was = app.want;
    setApp.run(app.release, 'stopped', null, name);
    if (live && !live.pages) { endGroup(live); await killAll(live.uid); }
    if (was !== 'stopped' && app.release) state(name, app.release, 'stopped', undefined, me.op);
    return { app: name };
  }

  async function start(me, name, id) {
    const app = appOf.get(name);
    const release = app && releaseOf.get(name, id ?? app.release);
    if (!release) throw new Refusal('not_found', 'There is no such release.');
    allowed(app, me, true);
    if (building) throw new Refusal('exhausted', 'Another program is being started. Try again in a moment.', { retryable: true });
    building = name;
    try { await replace(app, release, me.op, Date.now() + BUILD_MS); } finally { building = null; }
    return { app: name, release: release.id };
  }

  /** Removes what a stopped program has saved. Only on the wish of somebody who looks after it. */
  function clear(me, name) {
    const app = appOf.get(name);
    if (!app) throw new Refusal('not_found', 'There is no program with that name. The page `apps` lists them.');
    allowed(app, me);
    if (app.want === 'running') throw new Refusal('conflict', 'Stop the program first.');
    rmSync(stateDir(name), { recursive: true, force: true });
    site.clear(name);
    setApp.run(app.release, app.want, null, name);
    return { app: name };
  }

  const published = (name, id) => { const app = appOf.get(name); const r = app && releaseOf.get(name, id ?? app.release); if (!r) throw new Refusal('not_found', 'There is no program with that name. The page `apps` lists them.'); return r; };
  function tree(name) { return { files: walk(folder(name, published(name).id)).slice(0, 200).map((f) => ({ name: f.name, size: f.size })) }; }
  function file(name, path) {
    const f = walk(folder(name, published(name).id)).find((x) => x.name === path);
    if (!f) throw new Refusal('not_found', 'There is no such file in this program.');
    const bytes = readFileSync(f.path);
    if (bytes.length > 200_000 || bytes.includes(0)) throw new Refusal('invalid', 'That file is not a short text.');
    return { text: bytes.toString('utf8') };
  }
  /** One whole release as an archive, for somebody who wants to change a copy. */
  async function pack(name) {
    const r = published(name);
    const tar = await runAs(config().uidBase + BUILDER, 'tar', ['-C', folder(name, r.id), '-cf', '-', '.'], { limit: 40 * 1024 * 1024, timeout: 20_000 });
    if (tar.code !== 0 || tar.over) throw new Refusal('unavailable', 'It could not be copied.');
    return { release: r.id, bytes: tar.out };
  }

  // Limits per application. The container bounds all of them together.
  let before = performance.now();
  setInterval(() => {
    if (![...running.values()].some((l) => !l.pages)) { before = performance.now(); return; }
    const now = performance.now();
    const seconds = Math.min(5, (now - before) / 1000);
    before = now;
    const list = processes();
    for (const live of running.values()) {
      if (live.pages) continue;
      let bytes = 0;
      let used = 0;
      const ticks = new Map();
      for (const p of list) if (p.uid === live.uid) { const u = usage(p.pid); bytes += u.bytes; ticks.set(p.pid, u.ticks); used += u.ticks - (live.ticks.get(p.pid) ?? 0); }
      live.ticks = ticks;
      live.budget = Math.min(BURST_S, live.budget + seconds * CPU - Math.max(0, used) / TICKS);
      if (bytes > MEMORY) { live.why = 'it used more than 256 MB of memory'; signalAll(live.uid, 'SIGKILL'); continue; }
      if (!live.paused && live.budget < 0) { live.paused = true; signalAll(live.uid, 'SIGSTOP'); } else if (live.paused && live.budget > 0.1) { live.paused = false; signalAll(live.uid, 'SIGCONT'); }
    }
  }, 500);
  // The volume has no quota of its own. Look every half minute, and at once when its free space drops.
  const free = () => { try { const s = statfsSync(DATA); return s.bavail * s.bsize; } catch { return 0; } };
  let freeThen = free();
  let looked = 0;
  setInterval(() => {
    const programs = [...running.values()].filter((l) => !l.pages);
    if (!programs.length || (Date.now() - looked < 30_000 && freeThen - free() < 16 * 1024 * 1024)) return;
    looked = Date.now();
    freeThen = free();
    for (const live of programs) if (folderBytes(stateDir(live.app)) > STORE) { live.why = 'its data is larger than 256 MB'; signalAll(live.uid, 'SIGKILL'); }
  }, 500);

  for (const d of ['releases', 'state', 'build']) mkdirSync(join(DATA, d), { recursive: true });
  for (const d of ['releases', 'state']) chmodSync(join(DATA, d), 0o711);
  chmodSync(join(DATA, 'build'), 0o711);
  for (const d of readdirSync(join(DATA, 'build'))) rmSync(join(DATA, 'build', d), { recursive: true, force: true });

  let resumed = false;
  return {
    build, stop, start, clear, tree, file, pack, serve: site.serve,
    used: () => ({ used: folderBytes(join(DATA, 'releases')) + folderBytes(join(DATA, 'state')), limit: RELEASES + SLOTS * STORE }),
    /** After a restart of the container. Needs the settings from the host once. */
    resume() { if (resumed || !config().uidBase) return; resumed = true; for (const app of all.all()) if (app.want === 'running' && app.release) resume(app); },
    live: (name) => running.get(name),
    byUid: (uid) => [...running.values()].find((l) => !l.pages && l.uid === uid),
    dataMark(name) { let latest = 0; const look = (dir) => { try { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) look(p); else { const s = lstatSync(p); latest = Math.max(latest, s.mtimeMs) + s.size / 1e12; } } } catch { /* it moved */ } }; look(stateDir(name)); return latest; },
    list: () => all.all().map((a) => ({ name: a.name, n: a.n, owner: a.owner, login: a.login, orphan: orphaned(a), pages: releaseOf.get(a.name, a.release)?.start === 'index.html', maintainers: JSON.parse(a.maintainers), release: a.release, state: a.want === 'running' ? (running.has(a.name) ? 'running' : 'failed') : a.want, note: a.note, log: logs.get(a.name) ?? '', releases: releasesOf.all(a.name) })),
  };
}
