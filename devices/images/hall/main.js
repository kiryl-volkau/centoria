// The hall: start page, mail, square, library, applications and manual. Plain pages without scripts.
import { createServer, request } from 'node:http';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { Refusal, faultOf, serveControl } from '../common/control.js';
import { HEADER, foreignOrigin, sign, verify } from '../common/identity.js';
import { createCode } from './code.js';
import { SECTIONS } from './manual.js';
import { openStore } from './store.js';

const LIMIT = { post: 500, subject: 200, mail: 20_000, title: 200, document: 200_000, to: 50 };
const PAGE = 8;
const BRIEF = 900;
const QUOTA = 512 * 1024 * 1024;
process.umask(0o077);
const CONFIG = '/data/config.json';
let config = existsSync(CONFIG) ? JSON.parse(readFileSync(CONFIG, 'utf8')) : { principals: [], words: {} };
const store = openStore('/data/hall.db');
const { q } = store;
const person = (id) => config.principals.find((p) => p.id === id);
const idOf = (login) => config.principals.find((p) => p.login === login)?.id;
const code = createCode({ config: () => config, store, idOf });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const raw = (key) => config.words[key] ?? key;
const w = (key) => esc(raw(key));
const said = (text) => config.said?.[text] ?? text;
const clip = (s, max) => (s.length > max ? s.slice(0, max).trimEnd() + ' ...' : s);
const wc = (key) => w(key).replace(/`([^`]*)`/g, '<code>$1</code>');
const name = (id) => { const p = person(id); return p ? `<b>${esc(p.display)}</b> <small>${esc(p.login)}</small>` : '?'; };
const link = (href, text) => `<a href="${esc(href)}">${text}</a>`;
const say = (key, ...rest) => { throw Object.assign(new Refusal(rest[0] ?? 'invalid', raw(key)), { status: rest[1] ?? 400 }); };

const STYLE = `body{margin:0;font:16px/23px sans-serif;background:#f4f2ec;color:#222}nav{background:#dcd7ca;padding:8px 20px;display:flex;gap:16px;flex-wrap:wrap}main{max-width:860px;padding:6px 20px 30px}h1{font-size:23px;line-height:28px;margin:12px 0}h2{font-size:18px;margin:16px 0 6px}a{color:#1c4f7c}article,li.row{border-top:1px solid #cfc9ba;padding:8px 0;list-style:none}ul.rows{margin:0;padding:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/21px monospace;margin:6px 0;background:#fffdf7;padding:8px}p.text{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0}label{display:block;margin:8px 0}input[type=text],textarea{box-sizing:border-box;width:100%;font:inherit;padding:5px}textarea{height:70px}form.reply{margin:4px 0}textarea.middle{height:180px}textarea.long{height:440px}button{font:inherit;padding:4px 12px}form.line{display:inline}dt{font-family:monospace;font-weight:bold;margin-top:6px}dd{margin:0 0 0 20px}code{background:#fffdf7}small{color:#666}.note{background:#f0dfae;padding:6px 10px}`;
const NAV = [['/', 'nav.start'], ['/mail', 'nav.mail'], ['/square', 'nav.square'], ['/library', 'nav.library'], ['/apps', 'nav.apps'], ['http://desk.local/files', 'nav.files'], ['/code', 'nav.code'], ['/manual', 'nav.manual']];
const DONE = { posted: 'done.posted', replied: 'done.replied', sent: 'done.sent', saved: 'done.saved', added: 'done.added', stopped: 'done.stopped', started: 'done.started', cleared: 'done.cleared' };

/** Shown once at the top after something was sent. */
const done = (url) => { const k = DONE[url.searchParams.get('done')]; return k ? `<p class="note">${wc(k)}</p>` : ''; };
function html(res, status, title, content) {
  const note = /^<p class="note">.*?<\/p>/.exec(content)?.[0] ?? '';
  res.sendDate = false;
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' http://desk.local; frame-ancestors 'none'; base-uri 'none'" });
  res.end(`<!doctype html><meta charset="utf-8"><title>${title}</title><style>${STYLE}</style><nav title="${w('nav.open')}">${NAV.map(([h, k]) => link(h, w(k))).join('')}</nav><main>${note}<h1>${title}</h1>${content.slice(note.length)}</main>`);
}
const go = (res, to) => { res.sendDate = false; res.writeHead(303, { location: to }); res.end(); };

function body(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => { size += d.length; if (size > limit) { reject(new Refusal('exhausted', raw('common.too_long'))); req.destroy(); } else parts.push(d); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}
function field(form, key, max, need = true) {
  const v = (form.get(key) ?? '').replace(/\r\n/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trim();
  if (need && !v) say('common.empty');
  if (v.length > max) say('common.too_long', 'exhausted');
  return v;
}
const number = (v) => (/^\d{1,9}$/.test(v ?? '') ? Number(v) : undefined);

function toApps(method, path, me) {
  return new Promise((resolve, reject) => {
    const r = request({ host: 'apps', port: 80, method, path, timeout: method === 'GET' ? 5000 : 100_000, headers: { host: 'apps.local', 'content-length': 0, [HEADER]: sign(config.key, me, method, 'apps.local', path) } }, (res) => {
      const parts = [];
      res.on('data', (d) => parts.push(d));
      res.on('end', () => { try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (v.fault) reject(new Refusal(v.fault.code, v.fault.message)); else resolve(v); } catch { reject(new Refusal('unavailable', raw('common.unavailable'))); } });
    });
    r.on('timeout', () => r.destroy());
    r.on('error', () => reject(new Refusal('unavailable', raw('common.unavailable'))));
    r.end();
  });
}
const actor = (me) => ({ p: me.p, l: me.l, op: me.op });

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const find = (text) => { const t = text.trim().toLowerCase(); return config.principals.filter((p) => p.login === t || p.handle === t || p.display.toLowerCase() === t); };

// Pages. me is null for a request without a seated person: such a request can read public pages only.

const line = (s, max) => esc(clip(s.replace(/\s+/g, ' '), max));
/** A post with the field for an answer right below it. */
const postView = (r, me) => {
  const old = r.reply && !r.under ? q('SELECT by, text FROM posts WHERE n = ?').get(r.reply) : undefined;
  const writer = person(r.by)?.display ?? '?';
  return `<article>${name(r.by)}${old ? ` <small>${w('square.answers_to')} ${esc(person(old.by)?.display ?? '?')}: ${line(old.text, 70)}</small>` : ''}<p class="text">${esc(r.text)}</p>${r.answers ? `<small>${link('/square/p' + r.n, `${w('square.replies')}: ${r.answers}`)}</small>` : ''}${me ? `<form class="reply" method="post" action="/square/post"><input type="hidden" name="reply" value="${r.n}"><input type="text" name="text" maxlength="${LIMIT.post}" aria-label="${w('square.reply_to')} ${esc(writer)}: ${line(r.text, 40)}" placeholder="${w('square.reply_to')} ${esc(writer)}"></form>` : ''}</article>`;
};
const POSTS = 'SELECT p.n, p.by, p.text, p.reply, (SELECT COUNT(*) FROM posts a WHERE a.reply = p.n) AS answers FROM posts p';
const people = (me) => config.principals.filter((p) => p.id !== me.p && p.active).map((p) => link('/mail/new?to=' + p.login, esc(p.display))).join(', ');
const answerForm = (m) => `<form method="post" action="/mail/send"><input type="hidden" name="answers" value="${m.n}"><input type="hidden" name="to" value="${esc(person(m.by)?.login)}"><input type="hidden" name="subject" value="${esc(m.subject)}"><label>${w('mail.answer_to')} ${esc(person(m.by)?.display ?? '?')}<textarea name="text"></textarea></label><button>${w('mail.send')}</button></form>`;
const letterForm = (to) => `<form method="post" action="/mail/send">${to ? `<input type="hidden" name="to" value="${esc(to)}">` : `<label>${w('mail.to')}<input type="text" name="to"></label>`}<label>${w('mail.text')}<textarea name="text" class="middle"></textarea></label><label>${w('mail.subject')}<input type="text" name="subject" maxlength="${LIMIT.subject}"></label><button>${w('mail.send')}</button></form>`;
const pager = (path, at, more) => `<p>${at > 1 ? link(`${path}page=${at - 1}`, w('common.newer')) : ''} ${more ? link(`${path}page=${at + 1}`, w('common.older')) : ''}</p>`;
const postForm = () => `<form method="post" action="/square/post"><label>${w('square.your_post')}<textarea name="text" maxlength="${LIMIT.post}"></textarea></label><button>${w('square.send')}</button></form>`;

/** A chapter that tells how something is made ends with the field where it begins. */
const BEGINS = { pages: 'page', controller: 'controller' };

const routes = [
  ['GET', /^\/$/, async ({ res, me }) => {
    const unread = me ? q('SELECT COUNT(*) AS n FROM mail_to WHERE person = ? AND seen = 0').get(me.p).n : 0;
    const posts = me ? q("SELECT COUNT(*) AS n FROM posts p WHERE p.by <> ? AND NOT EXISTS (SELECT 1 FROM seen s WHERE s.person = ? AND s.item = 'p' || p.n)").get(me.p, me.p).n : 0;
    const news = { 'nav.mail': unread && `${w('mail.unread')}: ${unread}`, 'nav.square': posts && `${w('square.unread')}: ${posts}` };
    // The latest of what lies there by name, so that whoever sits down sees at once what others have written and made.
    const papers = q('SELECT d.n, r.title, r.by FROM documents d JOIN revisions r ON r.document = d.n AND r.rev = (SELECT MAX(rev) FROM revisions WHERE document = d.n) ORDER BY d.n DESC LIMIT 3').all().map((r) => `${link('/library/d' + r.n, esc(clip(r.title, 80)))} ${name(r.by)}`);
    const made = (await toApps('GET', '/-/list', { s: 'hall' }).catch(() => ({ apps: [] }))).apps.filter((a) => a.state === 'running').sort((a, b) => b.n - a.n).slice(0, 3).map((a) => `${link(`http://${a.name}.apps.local/`, esc(a.name))} ${a.owner === me?.p ? `<b>${w('apps.mine')}</b>` : name(a.owner)}`);
    const latest = { 'nav.library': papers, 'nav.apps': made };
    html(res, 200, w('start.title'), `<p>${me ? w('start.signed_in') + ' ' + name(me.p) : ''}</p><ul class="rows">` + NAV.slice(1).map(([h, k]) => `<li class="row">${link(h, w(k))}: ${w(k.replace('nav.', 'start.'))}${news[k] ? ` <b>${news[k]}</b>` : ''}${latest[k]?.length ? '. ' + latest[k].join(', ') : ''}</li>`).join('') + '</ul>' + (me ? postForm() : ''));
  }],
  ['GET', /^\/go$/, async ({ res, url }) => {
    // One written word: a running program, a person, or a title in the library.
    const text = (url.searchParams.get('name') ?? '').slice(0, 100);
    const apps = (await toApps('GET', '/-/list', { s: 'hall' }).catch(() => ({ apps: [] }))).apps;
    const app = apps.find((a) => a.name === slug(text));
    if (app) { go(res, app.state === 'running' ? `http://${app.name}.apps.local/` : '/apps/' + app.name); return; }
    const people = find(text);
    if (people.length === 1) { go(res, '/mail/new?to=' + people[0].login); return; }
    const documents = q('SELECT document AS n FROM revisions WHERE lower(title) = lower(?) GROUP BY document').all(text);
    if (documents.length === 1) { go(res, '/library/d' + documents[0].n); return; }
    const section = SECTIONS.find((s) => slug(w(`manual.${s.id}.title`)) === slug(text));
    if (section) { go(res, '/manual/' + section.id); return; }
    say('common.no_name', 'not_found', 404);
  }],
  ['GET', /^\/square$/, async ({ res, me, url }) => {
    const at = number(url.searchParams.get('page')) || 1;
    const rows = q(POSTS + ' ORDER BY p.n DESC LIMIT ? OFFSET ?').all(PAGE + 1, (at - 1) * PAGE);
    const shown = rows.slice(0, PAGE);
    if (me?.reads) store.postsShown(me, shown);
    html(res, 200, w('nav.square'), done(url) + (me && at === 1 ? postForm() : '') + (shown.map((r) => postView(r, me)).join('') || `<p>${w('common.nothing')}</p>`) + pager('/square?', at, rows.length > PAGE));
  }],
  ['GET', /^\/square\/p(\d{1,9})$/, async ({ res, me, m, url }) => {
    const post = q(POSTS + ' WHERE p.n = ?').get(Number(m[1])) ?? say('common.missing', 'not_found', 404);
    const at = number(url.searchParams.get('page')) || 1;
    const before = post.reply ? q(POSTS + ' WHERE p.n = ?').get(post.reply) : undefined;
    const answers = q(POSTS + ' WHERE p.reply = ? ORDER BY p.n LIMIT ? OFFSET ?').all(post.n, PAGE + 1, (at - 1) * PAGE);
    const shown = [before, post, ...answers.slice(0, PAGE)].filter(Boolean);
    if (me?.reads) store.postsShown(me, shown);
    html(res, 200, w('square.post'), done(url) + shown.map((r) => postView({ ...r, under: r !== before }, me)).join('') + pager(`/square/p${post.n}?`, at, answers.length > PAGE));
  }],
  ['POST', /^\/square\/post$/, async ({ res, me, form }) => {
    const reply = number(form.get('reply'));
    store.post(me, field(form, 'text', LIMIT.post), reply) ?? say('common.missing', 'not_found', 404);
    go(res, reply ? `/square/p${reply}?done=replied` : '/square?done=posted');  }],

  ['GET', /^\/mail(\/sent)?$/, async ({ res, me, m, url }) => {
    const sent = !!m[1];
    const at = number(url.searchParams.get('page')) || 1;
    const rows = (sent ? q('SELECT n, by, subject, text, 1 AS seen FROM mail WHERE by = ? ORDER BY n DESC LIMIT 21 OFFSET ?') : q('SELECT m.n, m.by, m.subject, m.text, t.seen FROM mail_to t JOIN mail m ON m.n = t.mail WHERE t.person = ? ORDER BY m.n DESC LIMIT 21 OFFSET ?')).all(me.p, (at - 1) * 20);
    // The newest short unread letters are open on the page, with a field for the answer.
    const open = sent || at > 1 ? [] : rows.filter((r) => !r.seen && r.text.length <= BRIEF).slice(0, 2);
    if (me.reads) for (const r of open) store.mailShown(me, r);
    const others = rows.slice(0, 20).filter((r) => !open.includes(r));
    html(res, 200, w(sent ? 'mail.sent' : 'nav.mail'), done(url) + open.map((r) => `<article><b>${w('mail.new')}</b> ${name(r.by)}${r.subject ? ': ' + link('/mail/m' + r.n, esc(r.subject)) : ''}<p class="text">${esc(r.text)}</p>${answerForm(r)}</article>`).join('') + '<ul class="rows">' + others.map((r) => `<li class="row">${r.seen ? '' : `<b>${w('mail.new')}</b> `}${sent ? '' : name(r.by) + ': '}${link('/mail/m' + r.n, esc(r.subject) || line(r.text, 60))}</li>`).join('') + '</ul>' + (rows.length ? '' : `<p>${w('common.nothing')}</p>`) + pager(sent ? '/mail/sent?' : '/mail?', at, rows.length > 20) + (sent ? `<p>${link('/mail', w('mail.inbox'))}</p>` : `<p>${link('/mail/sent', w('mail.sent'))}</p><h2>${w('mail.write_to')}</h2><p>${people(me)}</p>`));
  }],
  ['GET', /^\/mail\/new$/, async ({ res, me, url }) => {
    const wanted = (url.searchParams.get('to') ?? '').slice(0, 200);
    const found = find(wanted);
    const one = found.length === 1 ? found[0] : undefined;
    html(res, 200, w('mail.write') + (one ? ': ' + esc(one.display) : ''), (wanted && !one ? `<p class="note">${w('mail.unknown_person')}</p>` : '') + (one || !wanted ? letterForm(one?.login ?? '') : '') + `<h2>${w('mail.write_to')}</h2><p>${people(me)}</p>`);
  }],
  ['POST', /^\/mail\/send$/, async ({ res, me, form }) => {
    const to = new Set();
    for (const part of field(form, 'to', 2000).split(/[,;\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      const found = find(part);
      if (found.length !== 1) say('mail.unknown_person', 'not_found');
      to.add(found[0].id);
    }
    if (to.size > LIMIT.to) say('common.too_long', 'exhausted');
    const n = store.send(me, [...to], field(form, 'subject', LIMIT.subject, false), field(form, 'text', LIMIT.mail), number(form.get('answers')));
    go(res, `/mail/m${n}?done=sent`);
  }],
  ['GET', /^\/mail\/m(\d{1,9})$/, async ({ res, me, m, url }) => {
    const mail = q('SELECT * FROM mail WHERE n = ?').get(Number(m[1]));
    const to = mail ? q('SELECT person FROM mail_to WHERE mail = ?').all(mail.n).map((r) => r.person) : [];
    if (!mail || (mail.by !== me.p && !to.includes(me.p))) say('common.missing', 'not_found', 404);
    if (me.reads) store.mailShown(me, mail);
    html(res, 200, esc(mail.subject) || w('mail.no_subject'), done(url) + `<p>${w('mail.from')}: ${name(mail.by)}<br>${w('mail.to')}: ${to.map(name).join(', ')}${mail.answers ? `<br>${w('mail.answers')}: ${link('/mail/m' + mail.answers, 'm' + mail.answers)}` : ''}</p><p class="text">${esc(mail.text)}</p>`+ (mail.by === me.p ? '' : answerForm(mail)));
  }],

  ['GET', /^\/library$/, async ({ res, me, url }) => {
    const at = number(url.searchParams.get('page')) || 1;
    const wanted = (url.searchParams.get('find') ?? '').slice(0, 100);
    const rows = q("SELECT d.n, d.by, r.title, r.rev, r.by AS last FROM documents d JOIN revisions r ON r.document = d.n AND r.rev = (SELECT MAX(rev) FROM revisions WHERE document = d.n) WHERE ? = '' OR instr(lower(r.title), lower(?)) > 0 OR instr(lower(r.text), lower(?)) > 0 ORDER BY d.n DESC LIMIT 21 OFFSET ?").all(wanted, wanted, wanted, (at - 1) * 20);
    const list = '<ul class="rows">' + rows.slice(0, 20).map((r) => `<li class="row">${link('/library/d' + r.n, esc(r.title))} ${name(r.by)}</li>`).join('') + '</ul>' + (rows.length ? '' : `<p>${w(wanted ? 'library.none' : 'common.nothing')}</p>`) + pager('/library?find=' + encodeURIComponent(wanted) + '&', at, rows.length > 20);
    html(res, 200, w('nav.library'), done(url) + list + `<form action="/library"><label>${w('library.find')}<input type="text" name="find" value="${esc(wanted)}"></label></form>${me && at === 1 && !wanted ? `<h2>${w('library.new')}</h2>` + documentForm(null, 'middle') : ''}`);
  }],
  ['GET', /^\/library\/new$/, async ({ res }) => html(res, 200, w('library.new'), documentForm(null))],
  ['GET', /^\/library\/d(\d{1,9})(\/edit|\/history)?$/, async ({ res, me, m, url }) => {
    const n = Number(m[1]);
    const rev = number(url.searchParams.get('revision'));
    const r = (rev ? q('SELECT * FROM revisions WHERE document = ? AND rev = ?').get(n, rev) : q('SELECT * FROM revisions WHERE document = ? ORDER BY rev DESC LIMIT 1').get(n)) ?? say('common.missing', 'not_found', 404);
    if (m[2] === '/history') {
      const all = q('SELECT rev, by, title, based FROM revisions WHERE document = ? ORDER BY rev DESC').all(n);
      html(res, 200, esc(r.title), `<h2>${w('library.history')}</h2><ul class="rows">` + all.map((x) => `<li class="row">${link(`/library/d${n}?revision=${x.rev}`, w('library.revision') + ' ' + x.rev)} ${name(x.by)} ${esc(x.title)}${x.based && x.based !== x.rev - 1 ? ` <small>${w('library.based_on')} ${x.based}</small>` : ''}</li>`).join('') + '</ul>');
      return;
    }
    if (m[2] === '/edit') { if (!me) say('common.sign_in', 'forbidden', 403); html(res, 200, w('library.edit'), documentForm(r)); return; }
    if (me?.reads) store.documentShown(me, r);
    const last = q('SELECT MAX(rev) AS n FROM revisions WHERE document = ?').get(n).n;
    html(res, 200, esc(r.title), done(url) + `<p>${name(r.by)} <small>d${n}, ${w('library.revision')} ${r.rev}</small>${r.rev < last ? ' ' + link('/library/d' + n, w('library.latest')) : ''} | ${link(`/library/d${n}/history`, w('library.history'))}${me ? ' | ' + link(`/library/d${n}/edit?revision=${r.rev}`, w('library.edit')) : ''}</p><pre>${esc(r.text)}</pre>${me && r.rev === last ? `<form method="post" action="/library/add"><input type="hidden" name="document" value="${n}"><input type="hidden" name="based" value="${r.rev}"><label>${w('library.add')}<textarea name="text"></textarea></label><button>${w('library.save')}</button></form>` : ''}`);
  }],
  ['POST', /^\/library\/save$/, async ({ res, me, form }) => {
    const text = field(form, 'text', LIMIT.document);
    // Without a title the first line serves as one.
    const title = field(form, 'title', LIMIT.title, false) || clip(text.split('\n')[0].replace(/^#+\s*/, '').trim(), 80);
    // A file that is put here again is a revision of the document it made before.
    const before = form.get('own') ? q('SELECT d.n, MAX(r.rev) AS rev FROM documents d JOIN revisions r ON r.document = d.n WHERE d.by = ? AND r.title = ? GROUP BY d.n ORDER BY d.n DESC LIMIT 1').get(me.p, title) : undefined;
    const saved = store.saveDocument(me, before?.n ?? number(form.get('document')), before?.rev ?? number(form.get('based')), title, text) ?? say('common.missing', 'not_found', 404);
    go(res, `/library/d${saved.n}?done=saved`);
  }],
  ['POST', /^\/library\/add$/, async ({ res, me, form }) => {
    const more = field(form, 'text', LIMIT.document);
    const n = number(form.get('document')) ?? 0;
    const r = q('SELECT * FROM revisions WHERE document = ? ORDER BY rev DESC LIMIT 1').get(n) ?? say('common.missing', 'not_found', 404);
    if (r.text.length + more.length > LIMIT.document) say('common.too_long', 'exhausted');
    store.saveDocument(me, n, r.rev, r.title, r.text.trimEnd() + '\n\n' + more);
    go(res, `/library/d${n}?done=added`);
  }],

  ['GET', /^\/apps$/, async ({ res, me, url }) => {
    const at = number(url.searchParams.get('page')) || 1;
    const { apps } = await toApps('GET', '/-/list', { s: 'hall' });
    const about = (a) => esc(clip((a.releases.find((r) => r.id === a.release)?.description ?? '').split('\n')[0], 120));
    // What others have made comes first, the newest at the top.
    const rank = (a) => Number(a.state !== 'running') * 2 + Number(a.owner === me?.p);
    const rows = apps.sort((a, b) => rank(a) - rank(b) || b.n - a.n).slice((at - 1) * 12, at * 12 + 1);
    html(res, 200, w('nav.apps'), done(url) + `<ul class="rows">` + rows.slice(0, 12).map((a) => `<li class="row">${a.state === 'running' ? link(`http://${a.name}.apps.local/`, `${w('apps.open')} ${esc(a.name)}`) : link('/apps/' + a.name, `${esc(a.name)} ${w('apps.' + a.state)}`)} ${a.owner === me?.p ? `<b>${w('apps.mine')}</b>` : name(a.owner)} ${about(a)}</li>`).join('') + '</ul>' + (apps.length ? '' : `<p>${w('common.nothing')}</p>`) + pager('/apps?', at, rows.length > 12) + (me && at === 1 ? `<form action="http://desk.local/new"><input type="hidden" name="kind" value="page"><label>${w('files.new_page')}<input type="text" name="name"></label><button>${w('files.begin')}</button></form>` : ''));
  }],
  ['GET', /^\/apps\/([a-z0-9-]{1,32})$/, async ({ res, me, m, url }) => {
    const a = (await toApps('GET', '/-/list', { s: 'hall' })).apps.find((x) => x.name === m[1]) ?? say('common.no_program', 'not_found', 404);
    const mine = me && (a.owner === me.p || a.maintainers.includes(me.l));
    const button = (action, label, release) => `<form class="line" method="post" action="/apps/${a.name}/${action}">${release ? `<input type="hidden" name="release" value="${release}">` : ''}<button>${label}</button></form>`;
    const now = a.releases.find((r) => r.id === a.release);
    const files = a.release ? (await toApps('GET', '/-/tree?name=' + a.name, { s: 'hall' })).files : [];
    const older = a.releases.filter((r) => mine || a.orphan || r.id === a.release).slice(0, 8);
    html(res, 200, esc(a.name), done(url) + `<p>${name(a.owner)} | ${w('apps.' + a.state)} ${a.state === 'running' ? link(`http://${a.name}.apps.local/`, w('apps.open')) + (mine || (me && a.orphan) ? ' ' + button('stop', w('apps.stop')) : '') : ''}</p>${a.note && a.state !== 'running' ? `<p class="note">${esc(said(a.note))}</p>` : ''}${now?.description ? `<p class="text">${esc(now.description)}</p>` : ''}${now?.source ? `<p>${w('apps.made_from')} ${esc(now.source.split('@')[0])}</p>` : ''}${a.maintainers.length ? `<p>${w('apps.maintainers')}: ${a.maintainers.map(esc).join(', ')}</p>` : ''}${files.length ? `<h2>${w('apps.files')}</h2><p>${files.slice(0, 30).map((f) => link(`/apps/${a.name}/file?path=${encodeURIComponent(f.name)}`, esc(f.name))).join(' ')}</p>${me ? button('copy', w('apps.copy')) : ''}` : ''}` + (a.releases.length > 1 || a.state !== 'running' ? `<h2>${w('apps.releases')}</h2><ul class="rows">` + older.map((r) => `<li class="row"><code>${r.id}</code> ${esc(r.login)}${r.id === a.release ? ` <b>${w('apps.current')}</b>` : ''}${(mine || (me && a.orphan)) && (r.id !== a.release || a.state !== 'running') ? ' ' + button('start', `${w('apps.start')} ${r.id}`, r.id) : ''}</li>`).join('') + '</ul>' : '') + `${mine && a.state !== 'running' ? button('clear', w('apps.clear')) : ''}${mine && a.log ? `<h2>${w('apps.output')}</h2><pre>${esc(a.log.slice(-2000))}</pre>` : ''}`);
  }],
  ['GET', /^\/apps\/([a-z0-9-]{1,32})\/file$/, async ({ res, me, m, url }) => {
    const path = (url.searchParams.get('path') ?? '').slice(0, 300);
    const f = await toApps('GET', `/-/file?name=${m[1]}&path=${encodeURIComponent(path)}`, { s: 'hall' });
    html(res, 200, esc(path), `<p>${link('/apps/' + m[1], esc(m[1]))}</p>${me ? `<form method="post" action="/apps/${m[1]}/copy"><button>${w('apps.copy')}</button></form>` : ''}<pre>${esc(f.text)}</pre>`);
  }],
  ['POST', /^\/apps\/([a-z0-9-]{1,32})\/(start|stop|clear)$/, async ({ res, me, m, form }) => {
    const release = form.get('release') ?? '';
    if (release && !/^[0-9a-f]{12}$/.test(release)) say('common.missing', 'not_found', 404);
    await toApps('POST', `/-/${m[2]}?name=${m[1]}${m[2] === 'start' && release ? '&release=' + release : ''}`, actor(me));
    go(res, `/apps/${m[1]}?done=${{ start: 'started', stop: 'stopped', clear: 'cleared' }[m[2]]}`);
  }],

  ['GET', /^\/code$/, async ({ res, me }) => {
    const all = await code.repositories(me?.l);
    html(res, 200, w('nav.code'), '<ul class="rows">' + all.slice(0, 40).map((r) => `<li class="row">${link('/code/' + r.name, esc(r.name))} ${name(idOf(r.owner))} ${esc(clip(r.description, 120))}</li>`).join('') + '</ul>' + (all.length ? '' : `<p>${w('common.nothing')}</p>`) + `<p>${wc('code.how')}</p><p>${link('http://code.local/', w('code.full'))}</p>`);
  }],
  ['GET', /^\/code\/([\w.-]+\/[\w.-]+)$/, async ({ res, me, m, url }) => {
    const r = (await code.repository(m[1], me?.l, (url.searchParams.get('path') ?? '').slice(0, 300))) ?? say('common.missing', 'not_found', 404);
    const at = (path) => `/code/${m[1]}${path ? '?path=' + encodeURIComponent(path) : ''}`;
    const copy = me ? `<form class="line" method="post" action="/code/${m[1]}/copy"><button>${w('apps.copy')}</button></form>` : '';
    if (r.text !== undefined) { html(res, 200, esc(r.path), `<p>${link(at(''), esc(m[1]))}</p><pre>${esc(r.text)}</pre>`); return; }
    html(res, 200, esc(m[1]), `<p>${name(idOf(r.owner))} ${esc(r.description)}</p>${copy}<h2>${w('apps.files')}</h2><p>${r.files.slice(0, 60).map((f) => link(at(f.path), esc(f.name + (f.folder ? '/' : '')))).join(' ')}</p><h2>${w('files.history')}</h2><ul class="rows">${r.commits.map((c) => `<li class="row"><code>${c.ref.slice(0, 7)}</code> ${esc(c.author)}: ${esc(clip(c.message.split('\n')[0], 120))}</li>`).join('')}</ul>`);
  }],

  ['GET', /^\/manual$/, async ({ res }) => html(res, 200, w('nav.manual'), '<ul class="rows">' + SECTIONS.map((s) => `<li class="row">${link('/manual/' + s.id, w(`manual.${s.id}.title`))}</li>`).join('') + `<li class="row">${link('http://docs.local/', w('manual.docs'))}</li></ul>`)],
  ['GET', /^\/manual\/([a-z]+)$/, async ({ res, me, m }) => {
    const s = SECTIONS.find((x) => x.id === m[1]) ?? say('common.missing', 'not_found', 404);
    html(res, 200, w(`manual.${s.id}.title`), s.parts.map((x) => (x.p ? `<p>${wc(x.p)}</p>` : x.code ? `<pre>${esc(x.code)}</pre>` : `<dl>${x.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${wc(v)}</dd>`).join('')}</dl>`)).join('') + (me && BEGINS[s.id] ? `<form action="http://desk.local/new"><input type="hidden" name="kind" value="${BEGINS[s.id]}"><label>${w(BEGINS[s.id] === 'page' ? 'files.new_page' : 'files.new_controller')}<input type="text" name="name"></label><button>${w('files.begin')}</button></form>` : ''));
  }],
];
const PRIVATE = /^\/mail(\/|$)|^\/library\/new$/;

function documentForm(r, size = 'long') {
  return `<form method="post" action="/library/save">${r ? `<input type="hidden" name="document" value="${r.document}"><input type="hidden" name="based" value="${r.rev}">` : ''}<label>${w('library.text')}<textarea name="text" class="${size}">\n${esc(r?.text)}</textarea></label><label>${w('library.title')}<input type="text" name="title" maxlength="${LIMIT.title}" value="${esc(r?.title)}"></label><button>${w('library.save')}</button></form>`;
}

let bytes = 0;
const measure = () => { bytes = q('PRAGMA page_count').get().page_count * q('PRAGMA page_size').get().page_size; };
measure();
setInterval(measure, 60_000);

async function handle(req, res) {
  const host = (req.headers.host ?? '').replace(/:80$/, '');
  const url = new URL('http://hall.local' + req.url);
  const who = verify(config.key, req.headers[HEADER], req.method, host, req.url);
  if (host !== 'hall.local') { html(res, 404, w('common.missing'), ''); return; }
  if (url.pathname === '/-/event') {
    if (who?.s !== 'apps' || req.method !== 'POST') { res.writeHead(403); res.end(); return; }
    const { id, kind, by, op, at, ...rest } = JSON.parse(await body(req));
    store.change(() => store.receipt(kind, by, op, rest, 'apps:' + id, at));
    res.writeHead(200); res.end();
    return;
  }
  const me = who?.p && person(who.p) ? { p: who.p, l: who.l, op: who.op } : null;
  if (me) {
    // A page of an application can load an address of the hall without showing it. That is not reading.
    me.reads = !/Mozilla/.test(req.headers['user-agent'] ?? '') || (req.headers.accept ?? '').includes('text/html');
  }
  try {
    const r = routes.find(([method, path]) => method === (req.method === 'HEAD' ? 'GET' : req.method) && path.test(url.pathname));
    if (!r) say('common.missing', 'not_found', 404);
    if (!me && (req.method === 'POST' || PRIVATE.test(url.pathname))) say('common.sign_in', 'forbidden', 403);
    let form;
    if (req.method === 'POST') {
      if (foreignOrigin(req, host)) say('common.refused', 'forbidden', 403);
      measure();
      if (bytes > QUOTA) say('common.full', 'exhausted', 507);
      form = new URLSearchParams(await body(req));
    }
    await r[2]({ req, res, url, me, form, m: r[1].exec(url.pathname) });
  } catch (e) {
    if (!(e instanceof Refusal)) console.error('hall', e);
    if (res.headersSent) { res.destroy(); return; }
    html(res, e.status ?? (e instanceof Refusal ? 400 : 500), w('common.problem'), `<p class="note">${esc(e instanceof Refusal ? said(e.message) : raw('common.failed'))}</p>`);
  }
}
createServer((req, res) => { handle(req, res).catch((e) => { console.error('hall', e); res.destroy(); }); }).listen(80, '0.0.0.0');

const control = serveControl({
  async configure(next) {
    config = next;
    writeFileSync(CONFIG + '.new', JSON.stringify(config), { mode: 0o600 });
    renameSync(CONFIG + '.new', CONFIG);
    return { last: store.lastSeq() };
  },
  accounts: () => code.accounts().then(() => true, (e) => { console.error('accounts', e.message); return false; }),
  after: ({ seq, limit }) => store.after(Number(seq) || 0, Math.min(Number(limit) || 1000, 1000)),
  ofOp: ({ op }) => store.ofOp(String(op)),
  scan: ({ op, by }) => code.scan(op ? { op, by } : undefined).then(() => undefined),
  commits: ({ repository }) => code.commits(String(repository)),
  health: async () => ({ ready: !!config.key, code: await code.healthy(), last: store.lastSeq(), storage: { used: bytes, limit: QUOTA } }),
});
store.onReceipt((r) => control.emit('receipt', r));
// A push from the desk is followed at once. This is only for what was missed, so it can be rare.
setInterval(() => code.scan(), 10 * 60_000);
process.on('unhandledRejection', (e) => console.error('unhandled', e));
process.on('SIGTERM', () => process.exit(0));
