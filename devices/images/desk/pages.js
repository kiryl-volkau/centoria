// Pages of the desk itself: the person's files, the editor and the terminal view. Everything here runs only for the
// seated person, and every file is touched by a process of that person.
import { Refusal, faultOf } from '../common/control.js';
import { escape, say } from './gate.js';

const NAV = [['http://hall.local/', 'nav.start'], ['http://hall.local/mail', 'nav.mail'], ['http://hall.local/square', 'nav.square'], ['http://hall.local/library', 'nav.library'], ['http://hall.local/apps', 'nav.apps'], ['http://desk.local/files', 'nav.files'], ['http://hall.local/code', 'nav.code'], ['http://hall.local/manual', 'nav.manual']];
const STYLE = 'body{margin:0;font:16px/23px sans-serif;background:#f4f2ec;color:#222}nav{background:#dcd7ca;padding:8px 20px;display:flex;gap:16px;flex-wrap:wrap}main{max-width:860px;padding:6px 20px 30px}h1{font-size:23px;line-height:28px;margin:12px 0}h2{font-size:18px;margin:16px 0 6px}a{color:#1c4f7c}ul{margin:0;padding:0}li{border-top:1px solid #cfc9ba;padding:5px 0;list-style:none}form{margin:8px 0}label{margin-right:8px}input{font:inherit;padding:4px}button{font:inherit;padding:4px 12px}small{color:#666}.note{background:#f0dfae;padding:6px 10px}body.wide header{padding:8px 20px;display:flex;gap:14px;align-items:center}body.wide header span{order:1}body.wide textarea,body.wide pre{display:block;box-sizing:border-box;width:100%;height:calc(100vh - 84px);margin:0;padding:8px 20px;border:0;font:14px/18px monospace;resize:none;white-space:pre;overflow:auto;background:#fffdf7;color:#222}body.wide pre{height:100vh;background:#1d1f21;color:#dedede;font:14px/21px monospace}';
/** Text that somebody types by hand is kept without a button, a moment after the last key and when the page is left. */
const KEEP = "{const f=document.forms[0],a=f.content;let t,was=a.value;const keep=(send)=>{clearTimeout(t);if(a.value===was)return;was=a.value;send(new URLSearchParams(new FormData(f)))};a.oninput=()=>{clearTimeout(t);t=setTimeout(()=>keep((body)=>fetch('/edit',{method:'POST',body,redirect:'manual'}).catch(()=>{was=null})),1000)};f.onsubmit=()=>{clearTimeout(t);was=a.value};onpagehide=()=>keep((body)=>navigator.sendBeacon('/edit',body))}";
const TEXT_LIMIT = 1024 * 1024;
const SHOWN = 60;

export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => { size += d.length; if (size > limit) { req.destroy(); reject(new Refusal('exhausted', 'That is too much at once.')); } else parts.push(d); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

/** desk: the seated session and what may be done for it. See main.js. */
export function createPages(desk) {
  const { w, said, clean, shown, asText } = desk;
  const t = (key) => escape(w(key));
  const plain = (key) => w(key).replaceAll('`', '');
  const link = (href, text) => `<a href="${escape(href)}">${escape(text)}</a>`;
  const filesAt = (path) => '/files?path=' + encodeURIComponent(path);
  const editAt = (path) => '/edit?path=' + encodeURIComponent(path);
  const page = (title, body, wide = false) => `<!doctype html><meta charset="utf-8"><title>${escape(title)}</title><style>${STYLE}</style><body${wide ? ' class="wide"' : ''}><nav title="${t('nav.open')}">${NAV.map(([h, k]) => link(h, w(k))).join('')}</nav>${body}`;
  const full = (title, body, note) => page(title, `<main>${note ? `<p class="note">${escape(note)}</p>` : ''}<h1>${escape(title)}</h1>${body}</main>`);
  const html = (res, status, s) => say(res, status, s, 'text/html; charset=utf-8');
  const go = (res, to) => { res.sendDate = false; res.writeHead(303, { location: to }); res.end(); };
  const DONE = { saved: 'desk.saved', kept: 'desk.kept', copied: 'desk.copied', same: 'desk.nothing_new', nameless: 'files.nameless' };

  /** A script that lies in the home folder itself is most often meant for a board. */
  const loose = (path) => /\.js$/.test(path) && path.slice(desk.home().length + 1).split('/').length === 1;
  const program = (path) => /\.(js|py|c|cpp|h|ino|ts|lua|rs|go|rb|bas|asm)$/.test(path) && path.slice(desk.home().length + 1).split('/').length === 1;
  /** An empty but valid beginning for a file that does not exist yet. */
  function beginning(path) {
    if (/\.html?$/.test(path)) return `<!-- ${plain('skeleton.page').replaceAll('--', '-')} -->\n<h1></h1>\n<p></p>\n<script>\n</script>\n`;
    if (loose(path)) return `// ${plain('skeleton.controller')}\nout1 = 0;\n`;
    return '';
  }

  async function files(res, url) {
    const path = clean(url.searchParams.get('path') || '~');
    const home = path === desk.home();
    // A folder that nobody has put anything into does not exist yet. That is no mistake.
    const all = await desk.list(path).catch((e) => { if (e.code === 'not_found' && path.startsWith(desk.home())) return []; throw e; });
    const name = home ? w('nav.files') : shown(path);
    const row = (f) => `<li>${f.folder ? link(filesAt(path + '/' + f.name), f.name + '/') : link(editAt(path + '/' + f.name), f.name)}</li>`;
    let body = `<ul>${all.slice(0, SHOWN).map(row).join('')}${home ? `<li>${link(filesAt('/home/shared'), '/home/shared/')} <small>${t('files.shared')}</small></li>` : ''}</ul>`;
    if (!all.length) body = `<p>${t('common.nothing')}</p>` + body;
    if (all.length > SHOWN) body += `<p>${t('files.more')} ${all.length - SHOWN}</p>`;
    const field = (action, method, hidden, label, value, button) => `<form method="${method}" action="${action}">${Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${k}" value="${escape(v)}">`).join('')}<label>${t(label)} <input type="text" name="name" value="${escape(value)}"></label><button>${t(button)}</button></form>`;
    if (home) body += field('/new', 'get', { kind: 'page' }, 'files.new_page', '', 'files.begin') + field('/new', 'get', { kind: 'controller' }, 'files.new_controller', '', 'files.begin');
    else if (path !== '/home/shared') {
      const kept = await desk.history(path);
      if (all.length) body += field('/publish', 'post', { path }, 'files.publish_as', await desk.nameFor(path), 'files.publish') + field('/keep', 'post', { path }, 'files.keep_message', '', 'files.keep');
      if (kept.length) body += `<h2>${t('files.history')}</h2><ul>${kept.map((k) => `<li>${escape(k)}</li>`).join('')}</ul>`;
    }
    html(res, 200, full(name, body, DONE[url.searchParams.get('done')] ? w(DONE[url.searchParams.get('done')]) : ''));
  }

  async function edit(res, url) {
    const path = clean(url.searchParams.get('path') ?? '');
    let text = '';
    const done = url.searchParams.get('done');
    let note = done === 'copied' ? w('desk.copied') : done === 'saved' ? w(path.startsWith('/home/shared/') ? 'desk.saved_shared' : program(path) ? 'desk.saved_program' : 'desk.saved') : '';
    try { text = asText(await desk.read(path, TEXT_LIMIT)); } catch (e) { if (e.code !== 'not_found') throw e; text = beginning(path); note = w('desk.new_file') + (program(path) ? ' ' + w('desk.boards') : ''); }
    if (done === 'saved' && program(path)) note += ' ' + w('desk.boards');
    const name = shown(path);
    // The page that is being written can be published from here, alone or with the folder it begins.
    const parts = path.startsWith(desk.home() + '/') && /\.(html?|txt|md)$/.test(path) ? path.slice(desk.home().length + 1).split('/') : [];
    const folder = /^index\.html?$/.test(parts.at(-1) ?? '') && parts.length > 1;
    const own = parts.length ? await desk.nameFor(folder ? path.replace(/\/[^/]*$/, '') : path) : '';
    const writing = own && /\.(txt|md)$/.test(path);
    if (done === 'saved' && own) note = w(writing ? 'desk.saved_text' : 'desk.saved_page');
    html(res, 200, page(name, `<form method="post" action="/edit"><header><span>${escape(note)}</span><button>${t('desk.save')}</button>${writing ? `<button formaction="/library">${t('files.to_library')}</button>` : ''}${own ? `<button formaction="/publish">${t('files.publish_page')} ${escape(own)}</button>` : ''}${link(filesAt(path.replace(/\/[^/]*$/, '') || '/'), w('files.folder'))}</header><input type="hidden" name="token" value="${desk.token()}"><input type="hidden" name="path" value="${escape(path)}">${own ? `<input type="hidden" name="name" value="${escape(own)}">` : ''}<textarea name="content" wrap="off" spellcheck="false" data-kept aria-label="${t('desk.text')}">\n${escape(text)}</textarea></form><script>${KEEP}</script>`, true));
  }

  async function handle(req, res, url) {
    const at = url.pathname;
    if (req.method !== 'POST') {
      if (at === '/terminal') { html(res, 200, page(w('desk.terminal'), '<pre></pre>', true)); return; }
      if (at === '/' || at === '/files') { await files(res, url); return; }
      if (at === '/edit') { await edit(res, url); return; }
      if (at === '/new') {
        const name = (url.searchParams.get('name') ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/\.(html?|js|txt|md)$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
        if (!name) { go(res, '/files?done=nameless'); return; }
        go(res, editAt(desk.home() + '/' + (url.searchParams.get('kind') === 'controller' ? name + '.js' : name + '/index.html')));
        return;
      }
      throw new Refusal('not_found', 'This page does not exist.');
    }
    const form = new URLSearchParams((await readBody(req, TEXT_LIMIT * 4)).toString('utf8'));
    const copied = /^\/(apps|code)\/([\w./-]+)\/copy$/.exec(at); // asked for on a page of the hall, see gate.js
    if (copied) { go(res, copied[1] === 'apps' ? await desk.copyPage(copied[2]) : 'http://desk.local' + filesAt(await desk.copyRepository(copied[2])) + '&done=copied'); return; }
    const path = clean(form.get('path') ?? '');
    const content = form.get('content')?.replace(/\r\n/g, '\n');
    if (content !== undefined) {
      if (form.get('token') !== desk.token()) throw new Refusal('forbidden', 'This page is out of date. Open the file again.');
      // Whatever a button of the editor does, it does with the text on the screen. An untouched beginning is not a file yet.
      if (at === '/edit' || content !== beginning(path)) await desk.save(path, Buffer.from(content));
    }
    if (at === '/edit') go(res, editAt(path) + '&done=saved');
    else if (at === '/library') go(res, await desk.toLibrary(path));
    else if (at === '/publish') go(res, 'http://' + (await desk.publish(form.get('name') ?? '', content !== undefined && /^index\.html?$/.test(path.split('/').at(-1)) && path.split('/').length > desk.home().split('/').length + 1 ? path.replace(/\/[^/]*$/, '') : path)) + '.apps.local/');
    else if (at === '/keep') go(res, filesAt(path) + '&done=' + ((await desk.keep(path, form.get('name') ?? '')) ? 'kept' : 'same'));
    else throw new Refusal('not_found', 'This page does not exist.');
  }

  /** A sentence instead of a page, with the usual places around it. */
  const problem = (res, status, text) => html(res, status, full(w('common.problem'), '', said(text)));
  return {
    problem,
    async handle(req, res, url) {
      try { await handle(req, res, url); } catch (e) {
        if (!(e instanceof Refusal)) console.error('page', e);
        const f = faultOf(e);
        problem(res, f.code === 'forbidden' ? 403 : f.code === 'not_found' ? 404 : 400, f.message);
      }
    },
  };
}
