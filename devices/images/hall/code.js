// Follows public repositories of the code host. Private ones are never listed.
import { request } from 'node:http';

const STEWARD = 'steward';

export function createCode({ config, store, idOf }) {
  function api(method, path, body) {
    return new Promise((resolve, reject) => {
      const c = config();
      if (!c.codeHeader) { reject(new Error('not ready')); return; }
      const text = body ? JSON.stringify(body) : undefined;
      const r = request({ host: 'code', port: 80, method, path: '/api/v1' + path, timeout: 10_000, headers: { host: 'code.local', [c.codeHeader]: STEWARD, accept: 'application/json', ...(text ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) } : {}) } }, (res) => {
        const parts = [];
        res.on('data', (d) => parts.push(d));
        res.on('end', () => { let v; try { v = JSON.parse(Buffer.concat(parts).toString('utf8') || 'null'); } catch { v = null; } resolve({ status: res.statusCode, value: v }); });
        res.on('error', reject);
      });
      r.on('timeout', () => r.destroy(new Error('late')));
      r.on('error', reject);
      r.end(text);
    });
  }

  const known = store.q('SELECT 1 FROM commits WHERE sha = ? LIMIT 1');
  const here = store.q('SELECT 1 FROM commits WHERE sha = ? AND repository = ?');
  const add = store.q('INSERT INTO commits VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING');
  const path = (name) => name.split('/').map(encodeURIComponent).join('/');

  /** Who pushed each commit. The author field of a commit is only what its writer typed. */
  async function pushers(name) {
    const who = new Map();
    const r = await api('GET', `/repos/${path(name)}/activities/feeds?limit=50`).catch(() => null);
    for (const a of Array.isArray(r?.value) ? r.value : []) {
      if (a.op_type !== 'commit_repo' || !a.content) continue;
      try { for (const c of JSON.parse(a.content).Commits ?? []) if (!who.has(c.Sha1)) who.set(c.Sha1, a.act_user?.login); } catch { /* not a list of commits */ }
    }
    return who;
  }

  async function follow(repo, op) {
    const name = repo.full_name;
    const owner = idOf(repo.owner?.login);
    if (!owner || repo.private || repo.owner.login === STEWARD) return;
    const stamp = repo.updated_at + '|' + (repo.description ?? '');
    const had = store.q('SELECT stamp FROM repositories WHERE name = ?').get(name);
    if (had?.stamp === stamp) return;
    if (!had) store.change(() => { store.q('INSERT INTO repositories VALUES (?, ?)').run(name, ''); store.receipt('repository', owner, op?.by === owner ? op.op : undefined, { repository: name, owner, ...(repo.description ? { description: repo.description } : {}) }, 'repository:' + name); });
    if (!repo.empty) {
      const branches = await api('GET', `/repos/${path(name)}/branches?limit=50`);
      if (branches.status !== 200 || !Array.isArray(branches.value)) throw new Error('branches');
      const fresh = new Map();
      for (const b of branches.value) {
        if (here.get(b.commit?.id ?? '', name) || fresh.has(b.commit?.id)) continue;
        for (let page = 1; page <= 20; page++) {
          const list = await api('GET', `/repos/${path(name)}/commits?sha=${encodeURIComponent(b.name)}&limit=50&page=${page}&stat=false&verification=false&files=false`);
          if (list.status !== 200 || !Array.isArray(list.value)) throw new Error('commits');
          const news = list.value.filter((c) => !here.get(c.sha, name) && !fresh.has(c.sha));
          for (const c of news) fresh.set(c.sha, c);
          if (news.length < 50) break;
        }
      }
      const who = fresh.size ? await pushers(name) : new Map();
      store.change(() => {
        for (const c of [...fresh.values()].reverse()) {
          const by = idOf(who.get(c.sha)) ?? idOf(c.author?.login) ?? null;
          const elsewhere = known.get(c.sha); // a copy of a repository brings old commits along
          const message = String(c.commit?.message ?? '').slice(0, 4000);
          add.run(c.sha, name, by, message, Date.now());
          if (!elsewhere) store.receipt('commit', by, op && op.by === by ? op.op : undefined, { repository: name, ref: c.sha, ...(c.parents?.[0]?.sha ? { parent: c.parents[0].sha } : {}), message, owner }, `commit:${name}:${c.sha}`);
        }
      });
    }
    store.q('UPDATE repositories SET stamp = ? WHERE name = ?').run(stamp, name);
  }

  let scanning = null;
  function scan(op) {
    if (scanning) return op ? scanning.then(() => scan(op)) : scanning;
    scanning = (async () => {
      try {
        for (let page = 1; page <= 20; page++) {
          const r = await api('GET', `/repos/search?sort=updated&order=desc&private=false&limit=50&page=${page}`);
          const list = r.value?.data;
          if (!Array.isArray(list)) return;
          for (const repo of list) await follow(repo, op).catch(() => {}); // tried again on the next pass
          if (list.length < 50) return;
        }
      } catch { /* the code host is away */ } finally { scanning = null; }
    })();
    return scanning;
  }

  async function accounts() {
    const c = config();
    const me = await api('GET', '/user');
    if (me.status !== 200) throw new Error('steward');
    await api('PATCH', '/user/settings', { hide_email: true, hide_activity: true }).catch(() => {});
    await api('PATCH', '/admin/users/' + STEWARD, { source_id: 0, login_name: STEWARD, visibility: 'private' }).catch(() => {});
    for (const p of c.principals ?? []) {
      const had = await api('GET', '/users/' + p.login);
      if (had.status === 404) {
        if (!p.active) continue;
        // Nobody ever uses this password: the desk signs people in. It is not kept anywhere.
        const password = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('') + 'aA1!';
        const made = await api('POST', '/admin/users', { username: p.login, email: p.login + '@code.local', full_name: p.display, password, must_change_password: false, send_notify: false, visibility: 'public' });
        if (made.status !== 201) throw new Error('account ' + made.status);
      } else if (had.status === 200) {
        if (had.value?.full_name !== p.display || !p.active) await api('PATCH', '/admin/users/' + p.login, { source_id: 0, login_name: p.login, full_name: p.display, prohibit_login: !p.active });
      }
    }
  }

  const readable = (repo, login) => repo?.owner?.login !== STEWARD && (!repo?.private || repo.owner?.login === login);
  async function repositories(login) {
    const r = await api('GET', '/repos/search?sort=updated&order=desc&limit=50');
    return (r.value?.data ?? []).filter((x) => readable(x, login)).map((x) => ({ name: x.full_name, owner: x.owner.login, description: x.description ?? '' }));
  }
  /** One repository as this person may see it: a folder with the latest commits, or the text of one file. */
  async function repository(name, login, at) {
    if ([...name.split('/'), ...at.split('/')].some((x) => x === '.' || x === '..')) return null;
    const repo = await api('GET', '/repos/' + path(name));
    if (repo.status !== 200 || !readable(repo.value, login)) return null;
    const base = { owner: repo.value.owner.login, description: repo.value.description ?? '', files: [], commits: [] };
    if (repo.value.empty) return base;
    const found = await api('GET', `/repos/${path(name)}/contents${at ? '/' + path(at) : ''}`);
    if (found.status !== 200) return null;
    if (!Array.isArray(found.value)) {
      const bytes = Buffer.from(found.value.content ?? '', 'base64');
      return { ...base, path: at, text: bytes.length > 200_000 || bytes.includes(0) ? '' : bytes.toString('utf8') };
    }
    const list = await api('GET', `/repos/${path(name)}/commits?limit=10&stat=false&verification=false&files=false`);
    return { ...base, files: found.value.map((f) => ({ name: f.name, path: f.path, folder: f.type === 'dir' })), commits: (list.value ?? []).map((c) => ({ ref: c.sha, author: c.author?.login ?? c.commit?.author?.name ?? '?', message: c.commit?.message ?? '' })) };
  }

  return {
    scan, accounts, repositories, repository,
    healthy: () => api('GET', '/user').then((r) => r.status === 200, () => false),
    commits: (name) => store.q('SELECT sha AS ref, by AS author, message, at AS atWall FROM commits WHERE repository = ? ORDER BY rowid DESC LIMIT 500').all(name),
  };
}
