// The visible display: one real browser per person with their own profile. What is captured for the operator is
// this same page, never a copy.
import { chromium } from 'playwright-core';
import { Refusal } from '../common/control.js';

export const VIEW = { width: 1100, height: 900 };
const MAX_TEXT = 6000;
const STEP_MS = 8000;

export const within = (promise, ms, message = 'The page did not answer.') => {
  let t;
  return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new Refusal('timeout', message, { retryable: true })), ms); })]).finally(() => clearTimeout(t));
};

/** Runs inside the page. Returns what is inside the visible area only. "book" remembers the marks given to the parts
 *  of this document, so that a mark keeps its meaning while the page stays. */
function survey({ maxText, book }) {
  const w = innerWidth, h = innerHeight;
  const seen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < h && r.left < w;
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) : true);
  const tidy = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
  const blockOf = (el) => { let e = el; while (e && e !== document.body && getComputedStyle(e).display.startsWith('inline')) e = e.parentElement; return e; };
  const control = (el) => { const c = el.closest('button,label,nav,[role=navigation],h1'); return c && (c.tagName === 'H1' ? tidy(c.innerText) === document.title : c.tagName !== 'LABEL' || c.control); };
  let text = '', block = null;
  const add = (s, from, own) => { if (text) text += from !== block || own ? '\n' : /^[.,:;!?)]/.test(s) ? '' : ' '; text += s; block = from; };
  const walk = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n && text.length < maxText; n = walk.nextNode()) {
    if (n.nodeType === 1) {
      if (n.tagName === 'TEXTAREA' && n.value && shown(n) && seen(n.getBoundingClientRect())) {
        const line = parseFloat(getComputedStyle(n).lineHeight) || 18;
        const top = Math.round(n.scrollTop / line);
        add(n.value.split('\n').slice(top, top + Math.ceil(n.clientHeight / line)).join('\n'), n, true);
      }
      continue;
    }
    const p = n.parentElement;
    if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|OPTION|TITLE)$/.test(p.tagName) || !n.data.trim() || !shown(p) || control(p)) continue;
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()];
    if (!rects.some(seen)) continue;
    const keep = getComputedStyle(p).whiteSpace.startsWith('pre');
    let s = n.data;
    if (keep && rects.length > 1) {
      // A long preserved text: keep only its lines inside the view.
      const all = s.split('\n');
      const box = range.getBoundingClientRect();
      const each = box.height / all.length;
      s = all.slice(Math.max(0, Math.floor(-box.top / each)), Math.ceil((h - box.top) / each)).join('\n');
    } else if (!keep) s = tidy(s);
    if (s.trim()) add(s, blockOf(p), keep);
  }
  const roles = { A: 'link', BUTTON: 'button', TEXTAREA: 'textbox', SELECT: 'list', SUMMARY: 'button' };
  const main = [], found = [], places = [], usual = document.querySelector('nav[title]');
  for (const el of document.querySelectorAll('a[href],button,input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=menuitem],[role=tab],[role=checkbox],[role=option],[contenteditable=""],[contenteditable=true],[onclick]')) {
    const nav = el.closest('nav,[role=navigation]');
    // The usual places are named in one line at the end. They open by name.
    if (nav?.title) { if (shown(el) && places.length < 12) places.push(tidy(el.innerText)); continue; }
    if (found.length >= 40) continue;
    if (!shown(el) || !seen(el.getBoundingClientRect()) || el.disabled) continue;
    const type = (el.getAttribute('type') ?? '').toLowerCase();
    let role = el.getAttribute('role') ?? roles[el.tagName] ?? 'button';
    if (el.tagName === 'INPUT') role = ({ checkbox: 'checkbox', radio: 'radio', submit: 'button', button: 'button', reset: 'button', file: 'file', range: 'slider' })[type] ?? 'textbox';
    if (el.isContentEditable) role = 'textbox';
    let label = tidy(el.getAttribute('aria-label')) || tidy(el.labels?.[0]?.innerText) || (role === 'textbox' || role === 'list' ? '' : tidy(el.innerText)) || (role === 'button' ? tidy(el.value) : '') || tidy(el.title) || tidy(el.placeholder) || tidy(el.querySelector?.('img[alt]')?.alt) || tidy(el.name);
    const item = { role, label: label.slice(0, 120) };
    if (el.tagName === 'SELECT') { item.value = tidy(el.selectedOptions[0]?.text); item.label += ' (' + [...el.options].slice(0, 30).map((o) => tidy(o.text)).join(', ') + ')'; }
    else if (role === 'checkbox' || role === 'radio') item.value = el.checked ?? el.getAttribute('aria-checked') === 'true' ? 'on' : 'off';
    else if (role === 'textbox' && el.tagName === 'TEXTAREA') item.value = el.value ? '...' : '';
    else if (role === 'textbox') item.value = type === 'password' ? '*'.repeat((el.value ?? '').length) : (el.value ?? el.innerText ?? '').slice(0, 200);
    found.push({ el, item, key: role + ' ' + item.label });
  }
  // A page that is loaded again keeps the marks of everything that is on it only once.
  const once = (key) => found.filter((f) => f.key === key).length === 1;
  const kept = {};
  for (const { el, item, key } of found) {
    let ref = book.of.get(el);
    if (!ref) { ref = once(key) && book.was[key] && !book.at.has(book.was[key]) ? book.was[key] : 'e' + ++book.e; book.of.set(el, ref); }
    book.at.set(ref, el);
    if (once(key)) kept[key] = ref;
    main.push({ ref, ...item });
  }
  const full = Math.max(document.documentElement.scrollHeight, h);
  const other = places.length ? tidy(usual.title) + ' ' + places.filter(Boolean).join(', ') : '';
  return { text: text.slice(0, maxText - other.length - 2) + (other ? '\n\n' + other : ''), title: document.title, last: book.e, kept, elements: main, scroll: { at: Math.floor((scrollY + h / 2) / h) + 1, of: Math.max(1, Math.ceil(full / h - 0.05)) } };
}

const ARGS = [
  // The person's own local user is the boundary here. See the operator notes about the inner sandbox.
  '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP *.local 127.0.0.1', '--disk-cache-size=8388608',
  '--js-flags=--max-old-space-size=384', '--renderer-process-limit=3', '--disable-gpu', '--no-pings', '--disable-sync', '--disable-component-update',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
];

/** marks: the count goes on from page to page, so a mark of an earlier page never means something else later. */
export const newMarks = () => ({ n: 0, pages: new Map() });
const PAGES = 40;
const placeOf = (url) => url.replace(/[?&]done=\w+$/, '');

export async function openBrowser({ marks = newMarks(), uid, home, env, profile, viewport = VIEW, onClose }) {
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath: '/opt/desk/open-browser', headless: true, args: ARGS, chromiumSandbox: false, viewport, acceptDownloads: false,
      env: { ...env, HOME: home, DESK_UID: String(uid) }, timeout: 30_000, timezoneId: 'UTC', locale: 'en-US', handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
    });
  } catch (e) { console.error('display', e); throw new Refusal('unavailable', 'The display did not start.', { retryable: true }); }
  context.setDefaultTimeout(STEP_MS);
  context.setDefaultNavigationTimeout(STEP_MS);
  const tabs = {};
  let current = null;
  let notices = [];
  const tell = (key, more) => { if (notices.length < 4) notices.push({ key, more: more?.slice(0, 300) }); };
  context.on('close', onClose);

  async function tab(name) {
    if (tabs[name] && !tabs[name].isClosed()) return tabs[name];
    const free = context.pages().find((p) => !Object.values(tabs).includes(p) && !p.isClosed());
    const page = free ?? (await context.newPage());
    tabs[name] = page;
    page.on('pageerror', (e) => tell('desk.page_problem', String(e?.message ?? e).split('\n')[0]));
    page.on('dialog', (d) => { tell(d.type() === 'prompt' ? 'desk.page_asks' : 'desk.page_says', d.message()); (d.type() === 'beforeunload' ? d.accept() : d.accept(d.defaultValue())).catch(() => {}); });
    // A page that opens a second window takes over the browser tab instead of hiding work behind it.
    page.on('popup', async (p) => { try { await p.waitForURL((u) => u.href !== 'about:blank', { timeout: 3000, waitUntil: 'commit' }).catch(() => {}); const url = p.url(); await p.close(); if (/^http:/.test(url)) await page.goto(url, { waitUntil: 'domcontentloaded' }); } catch { /* the page closed */ } });
    return page;
  }

  async function settle(page) {
    await new Promise((r) => setTimeout(r, 120));
    await page.waitForLoadState('domcontentloaded', { timeout: STEP_MS }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {});
  }

  const node = async (ref) => {
    if (!ref) throw new Refusal('invalid', 'Nothing was chosen. Choose one of the marks that the screen shows.');
    if (!current?.refs.has(ref)) throw new Refusal('not_found', `There is no ${String(ref).slice(0, 20)} on the screen now. Choose one of the marks that the screen shows.`);
    const el = (await current.book.evaluateHandle((k, r) => k.at.get(r), ref).catch(() => null))?.asElement();
    if (!el || !(await el.evaluate((e) => e.isConnected).catch(() => false))) throw new Refusal('stale', 'The page has changed and that is gone. Look at the screen again.');
    return el;
  };
  const gone = (e) => { if (e instanceof Refusal) throw e; throw new Refusal(/Timeout/.test(e.message) ? 'timeout' : 'stale', 'Nothing happened. Something covers it or it cannot be used like that.'); };

  return {
    context, tab, settle,
    async goto(name, url, quick) {
      const page = await tab(name);
      current = null;
      notices = [];
      try { await page.goto(url, { waitUntil: 'domcontentloaded' }); }
      catch (e) { if (/Timeout/.test(e.message)) throw new Refusal('timeout', 'The page did not open in time. Try once more or open another page.', { retryable: true }); if (!/ERR_ABORTED/.test(e.message)) throw new Refusal('not_found', 'There is nothing at that address. The page `start` lists every place.'); }
      await page.bringToFront();
      if (!quick) await settle(page);
    },
    async screen(name) {
      const page = await tab(name);
      for (let tries = 0; ; tries++) {
        try {
          if (current?.page !== page || !(await current.book.evaluate(() => true).catch(() => false))) current = { page, book: await within(page.evaluateHandle(({ n, was }) => ({ of: new WeakMap(), at: new Map(), e: n, was }), { n: marks.n, was: marks.pages.get(placeOf(page.url())) ?? {} }), STEP_MS), refs: new Set() };
          const facts = await within(page.evaluate(survey, { maxText: MAX_TEXT, book: current.book }), STEP_MS);
          current.refs = new Set(facts.elements.map((e) => e.ref));
          current.labels = facts.elements;
          marks.n = Math.max(marks.n, facts.last);
          const place = placeOf(page.url());
          const kept = { ...marks.pages.get(place), ...facts.kept };
          marks.pages.delete(place);
          if (Object.keys(kept).length < 400) marks.pages.set(place, kept);
          if (marks.pages.size > PAGES) marks.pages.delete(marks.pages.keys().next().value);
          const said = notices;
          notices = [];
          return { title: facts.title, text: facts.text, elements: facts.elements, scroll: facts.scroll, notices: said, url: page.url() };
        } catch (e) {
          if (e instanceof Refusal || tries === 2) throw e instanceof Refusal ? e : new Refusal('unavailable', 'The page could not be read.', { retryable: true });
          await settle(page); // it moved to another address while being read
        }
      }
    },
    /** Returns true when the page itself was expected to change. */
    async click(ref) {
      const el = await node(ref);
      const field = await el.evaluate((e) => /^(TEXTAREA|INPUT)$/.test(e.tagName) && !/^(button|submit|reset|checkbox|radio|image)$/.test(e.type));
      // The button of an empty form sends the words that wait in the only other form, for example an answer under a post.
      const sent = !field && (await el.evaluate((e) => {
        if (location.host !== 'hall.local' || e.tagName !== 'BUTTON' || !e.form) return false;
        const waiting = (f) => [...f.elements].some((x) => /^(TEXTAREA|INPUT)$/.test(x.tagName) && x.type !== 'hidden' && x.value.trim() && x.value !== x.defaultValue);
        const others = [...document.forms].filter(waiting);
        if (waiting(e.form) || others.length !== 1) return false;
        others[0].requestSubmit();
        return true;
      }));
      if (!sent) try { await el.click(); } catch (e) { gone(e); }
      await settle(current.page);
      return !field;
    },
    /** The mark of the only visible thing with these words on it. */
    named(label) { const all = current?.labels.filter((e) => e.label.toLowerCase() === String(label).trim().toLowerCase()) ?? []; return all.length === 1 ? all[0].ref : undefined; },
    /** Returns true when the text still waits to be sent. A field that is kept on the disk is saved as soon as it is written. */
    async type(ref, text, submit) {
      const el = await node(ref);
      const page = current.page;
      let waits = false;
      try {
        if (!(await el.evaluate((e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable))) throw new Refusal('invalid', 'That is not a field, so nothing can be written there. Fields are marked `textbox`.');
        const kind = await el.evaluate((e) => (e.tagName === 'SELECT' ? 'select' : e.tagName === 'INPUT' && /^(checkbox|radio)$/.test(e.type) ? 'check' : e.tagName === 'TEXTAREA' ? 'area' : 'text'));
        if (kind === 'select') await el.selectOption({ label: text });
        else if (kind === 'check') await el.setChecked(!/^(off|no|false|0|)$/i.test(text));
        else await el.fill(text);
        if (submit || (kind === 'area' && (await el.evaluate((e) => 'kept' in e.dataset && location.host === 'desk.local')))) {
          if (kind === 'text') await el.press('Enter');
          else await el.evaluate((e) => e.form?.requestSubmit());
        } else waits = (kind === 'text' || kind === 'area') && (await el.evaluate((e) => !!e.form));
      } catch (e) { gone(e); }
      await settle(page);
      return waits;
    },
    async press(name, key) {
      const page = await tab(name);
      try { await page.keyboard.press(key.replace(/^Ctrl\+/, 'Control+')); } catch { throw new Refusal('invalid', 'There is no such key. Some keys are `Enter`, `Tab`, `Escape`, `ArrowDown` and `PageDown`.'); }
      await settle(page);
    },
    async scroll(name, amount) {
      const page = await tab(name);
      await within(page.evaluate((a) => {
        const by = a * innerHeight * 0.85;
        const y = scrollY;
        scrollBy(0, by);
        if (scrollY !== y) return;
        // The page itself did not move. Move the largest scrolling area inside it.
        const inner = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((p, q) => q.clientHeight * q.clientWidth - p.clientHeight * p.clientWidth)[0];
        if (inner) inner.scrollTop += a * inner.clientHeight * 0.85;
      }, amount), STEP_MS);
    },
    /** Where a page is now, without opening it. */
    address(name) { return tabs[name] && !tabs[name].isClosed() ? tabs[name].url() : undefined; },
    /** A real mouse or keyboard. Returns as soon as the page has it and does not wait for what follows. */
    async raw(name, input) {
      const page = await tab(name);
      if (input.kind === 'click' || input.kind === 'wheel') {
        const x = Math.min(viewport.width - 1, input.x * viewport.width);
        const y = Math.min(viewport.height - 1, input.y * viewport.height);
        if (input.kind === 'click') await page.mouse.click(x, y, { clickCount: input.double ? 2 : 1 });
        else { await page.mouse.move(x, y); await page.mouse.wheel(0, input.by); }
      } else if (input.kind === 'text') {
        // Single keys reach programs that listen for keys. A longer text goes in at once, as from a clipboard.
        if (input.text.length <= 24 && !/[\r\n]/.test(input.text)) await page.keyboard.type(input.text); else await page.keyboard.insertText(input.text.replace(/\r\n?/g, '\n'));
      } else {
        const key = input.key.replace(/^Ctrl\+/, 'Control+');
        try { await page.keyboard.press(key); } catch (e) {
          if (!/Unknown key/.test(e.message)) throw e;
          for (const held of key.split('+').slice(0, -1)) await page.keyboard.up(held).catch(() => {});
          throw new Refusal('invalid', 'There is no such key. Some keys are `Enter`, `Tab`, `Escape`, `ArrowDown` and `PageDown`.');
        }
      }
    },
    async linkAt(name, { x, y }) { return within((await tab(name)).evaluate(([a, b]) => document.elementFromPoint(a * innerWidth, b * innerHeight)?.closest('a')?.href, [x, y]), STEP_MS); },
    async picture(name) {
      const page = await tab(name);
      const shot = await page.screenshot({ type: 'jpeg', quality: 60, timeout: 5000, animations: 'disabled', caret: 'initial', style: '*{caret-animation:manual!important}', mask: [page.locator('input[type=password]')], maskColor: '#8a8a8a' });
      return shot;
    },
    async close() { await within(context.close(), 4000).catch(() => {}); },
  };
}
