// The Chronicle: the Book of Firsts, what happened while the Keeper was gone, and what a mind let go of each night.
import { giftsSection } from "./gifts.js";

const $ = (id) => document.getElementById(id);
const KEPT = "centoria-seen", AWAY = 60000; // a page hidden for less than a minute was not left
const TAB_OF = { post: "feed", mail: "mail", publish: "library", open: "library", deploy: "apps", app: "apps" };
const CLOSED = "The world that is running was started without a chronicle. It begins the next time the world starts.";

const openNights = new Set();
let world = null, digest = null, marked = 0, lastEvent = -1, arriving = false, hiddenAt = 0, changed = 0;

async function ask(path, body) {
  const response = await fetch(path, body && {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(response.status === 404 ? CLOSED : (await response.json()).error);
  return response.json();
}

// ---- coming back

function kept() {
  try {
    const mark = JSON.parse(localStorage.getItem(KEPT));
    return mark?.world === world.started && mark.event <= world.event ? mark : null; // a mark of an earlier world is void
  } catch {
    return null;
  }
}

async function arrive() {
  arriving = true;
  const mark = kept();
  try {
    digest = await ask("/k/gone" + (mark ? `?after=${mark.event}&at=${mark.at}` : ""));
    changed += 1;
    const button = $("gone") || {};
    button.hidden = !(digest?.days > 0 || digest?.deaths.length || digest?.births.length);
    button.textContent = digest ? `While you were gone: ${spell(digest.days, "day")}, ${spell(digest.births.length, "birth")}, ${spell(digest.deaths.length, "death")}` : "";
  } catch {
    digest = null; // a world started before the chronicle existed
  }
  arriving = false;
  keep();
}

function keep() {
  if (!world || arriving || document.hidden || world.event === lastEvent) return;
  lastEvent = world.event;
  marked = Date.now();
  try {
    localStorage.setItem(KEPT, JSON.stringify({ world: world.started, event: world.event, at: Math.floor(marked / 1000) }));
  } catch { /* the world's own mark serves */ }
  ask("/k/seen", { event: world.event }).catch(() => {});
}

document.addEventListener("world", ({ detail }) => {
  const first = !world || world.started !== detail.perf.started;
  world = { started: detail.perf.started, event: detail.last.events };
  if (first) arrive();
  else if (Date.now() - marked > 10000) keep();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (world && Date.now() - hiddenAt > AWAY) arrive();
});

const spell = (n, word, many = word + "s") => `${n} ${n === 1 ? word : many}`;

// ---- the tab

export const chronicleKey = () => changed;
export const loadChronicle = async () => ({ digest, ...await ask("/k/firsts") });

export function showChronicle({ digest: d, firsts, slows }, ui) {
  const { h, person, none, section, when, openTab } = ui;
  const box = h("input", { type: "checkbox", checked: slows, on: { change: async () => {
    try {
      await ask("/k/firsts/slow", { on: box.checked });
    } catch (error) {
      box.checked = !box.checked;
      $("trouble").textContent = error.message;
    }
  } } });
  const where = (f) => TAB_OF[f.kind.split(":")[0]];
  return [
    section("While you were gone", d ? gone(d, ui) : none("Nothing to tell yet: the page has not seen you leave this world and return.")),
    section("Book of Firsts",
      h("label", { className: "slowly" }, box, " Slow down for a first: the hour it happens in takes its normal time"),
      firsts.length ? h("ol", { className: "firsts" }, firsts.map((f) => h("li", {},
        h("time", {}, when(f)),
        h("div", {}, h("b", {}, f.title), " ", f.actor ? person(f.actor) : h("span", { className: "dim" }, "world"),
          where(f) && [" ", h("button", { className: "link", on: { click: () => openTab(where(f)) } }, where(f))],
          h("p", { className: "dim" }, f.text || ""))))) : none("Nothing has happened for the first time yet.")),
    ...giftsSection(ui),
  ];
}

function gone(d, { h, person, none, when, openTab, openDocument }) {
  const more = (tab, text) => h("button", { className: "link", on: { click: () => openTab(tab) } }, text);
  const list = (title, rows, build) => rows?.length > 0 && [h("h3", {}, title), h("ul", { className: "lines" }, rows.map((r) => h("li", {}, build(r))))];
  const n = d.counts;
  return [
    h("p", {}, `From day ${when(d.from)} to day ${when(d.to)}: ${spell(d.days, "day")} passed. `,
      `Things said: ${n.say}. Payments: ${n.pay}. Letters: ${n.mail}. Visits: ${n.visit}.`),
    !d.events && none("Nothing happened."),
    list("Deaths", d.deaths, (e) => [person(e.actor), ` ${e.text}, day ${when(e)}`]),
    list("Births", d.births, (e) => [person(e.actor), ` ${e.text}, day ${when(e)}`]),
    list("Firsts", d.firsts, (f) => [h("b", {}, f.title), " ", f.actor && person(f.actor), ` day ${when(f)}`]),
    d.repos === null ? h("p", { className: "bad" }, "The hub did not answer, so new repositories are not listed.")
      : list("New repositories", d.repos, (r) => [h("a", { target: "_blank", rel: "noopener",
        href: "http://127.0.0.1:8301/" + r.full_name.split("/").map(encodeURIComponent).join("/") }, r.full_name), " " + (r.description || "")]),
    list("Documents", d.docs, (e) => [h("button", { className: "link", on: { click: () => openDocument(e.doc) } }, e.text), " by ", person(e.actor)]),
    list(`Posts, ${n.post} in all`, d.posts, (e) => [person(e.actor), " " + e.text]),
    d.posts.length > 0 && more("feed", "The whole feed"),
    list("Apps", d.apps, (e) => [e.actor && person(e.actor), " " + e.text]),
    d.apps.length > 0 && more("apps", "All apps"),
    h("h3", {}, "Alive now"),
    d.alive.length ? h("p", {}, d.alive.flatMap((p, i) => [i ? ", " : "", person(p.name), p.years != null ? ` ${p.years}` : ` ${p.age} d`])) : none("nobody"),
  ].flat();
}

// ---- what was let go

export const loadMemories = (name) => ask("/k/memories/" + encodeURIComponent(name)).catch(() => []);

// Word by word: what both texts share, in order. Shared scraps of one or two words between changes are not worth showing.
function compare(before, after) {
  const a = before.match(/\S+/g) || [], b = after.match(/\S+/g) || [];
  const same = (x, y) => x.toLowerCase().replace(/[.,;:!?"']/g, "") === y.toLowerCase().replace(/[.,;:!?"']/g, "");
  const longest = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    longest[i][j] = same(a[i], b[j]) ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
  const parts = [];
  const add = (kind, word) => parts.at(-1)?.kind === kind ? parts.at(-1).words.push(word) : parts.push({ kind, words: [word] });
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && same(a[i], b[j])) {
      add("kept", b[j++]);
      i += 1;
    }
    else if (j >= b.length || i < a.length && longest[i + 1][j] >= longest[i][j + 1]) add("dropped", a[i++]);
    else add("new", b[j++]);
  }
  const merged = [];
  let gap = null; // the change being gathered
  const close = () => {
    if (gap) for (const kind of ["dropped", "new"]) if (gap[kind].length) merged.push({ kind, words: gap[kind] });
    gap = null;
  };
  parts.forEach((part, at) => {
    const scrap = part.kind === "kept" && part.words.length < 3 && at > 0 && at < parts.length - 1;
    if (part.kind === "kept" && !scrap) {
      close();
      merged.push(part);
      return;
    }
    gap ||= { dropped: [], new: [] };
    if (scrap) for (const kind of ["dropped", "new"]) gap[kind].push(...part.words);
    else gap[part.kind].push(...part.words);
  });
  close();
  return merged;
}

export function showMemories(nights, { h, none }) {
  if (!nights.length) return none("no night yet");
  return nights.map((night) => {
    const key = night.person + night.day;
    if (night.before === null) return h("p", { className: "dim" }, `Night of day ${night.day}: the memory before it was not kept.`);
    const parts = compare(night.before, night.after);
    const size = (kind) => parts.filter((p) => p.kind === kind).reduce((n, p) => n + p.words.length, 0);
    const details = h("details", { open: openNights.has(key) },
      h("summary", {}, `Night of day ${night.day}: `, h("span", { className: "dim" },
        `${size("kept")} words kept, ${size("dropped")} dropped, ${size("new")} new`)),
      h("p", { className: "prose diff" }, parts.flatMap((p) => [
        h(p.kind === "dropped" ? "del" : p.kind === "new" ? "ins" : "span", {}, p.words.join(" ")), " "])));
    details.addEventListener("toggle", () => openNights[details.open ? "add" : "delete"](key));
    return details;
  });
}
