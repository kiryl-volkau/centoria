import { showApps } from "./apps.js";
import { giftLines } from "./gifts.js";
import { chronicleKey, loadChronicle, loadMemories, showChronicle, showMemories } from "./chronicle.js";
import { hush, speak } from "./voice.js";

const KINDS = ["say", "go", "eat", "pay", "sit", "leave", "run", "post", "mail", "publish", "browse", "open",
  "birth", "death", "day", "sleep", "memory", "error", "keeper", "visit", "deploy", "app",
  "take", "drop", "give", "inscribe", "ring", "clear", "gift", "power", "asking", "answer", "rain"];
const SPEEDS = [1, 2, 5, 10, 30, 60, 200, 0]; // times normal speed; 0 = no waiting at all
const TABS = { visit: "Visit", person: "Person", feed: "Feed", mail: "Mail", library: "Library", hub: "Hub", apps: "Apps", chronicle: "Chronicle", numbers: "Numbers" };
const LOG_ROWS = 1000;

const $ = (id) => document.getElementById(id);
const view = { state: null, tab: "numbers", person: null, doc: null, log: 0, logRun: 0, tabKey: "", tabRun: 0 };
const openTurns = new Set(), openRuns = new Set(), turnCache = new Map();

// ---- helpers

function h(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key === "on") for (const [type, run] of Object.entries(value)) node.addEventListener(type, run);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

function s(tag, attributes, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

async function get(path, options) {
  const response = await fetch(path, options);
  if (response.status === 401) location.href = "/login";
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

// Rebuilds a part of the page only when the data behind it changed.
function paint(node, data, build) {
  const key = JSON.stringify(data);
  if (node.painted === key) return;
  node.painted = key;
  const focused = node.contains(document.activeElement) && document.activeElement.dataset.focus;
  node.replaceChildren(...[build()].flat().filter(Boolean));
  if (focused) node.querySelector(`[data-focus="${CSS.escape(focused)}"]`)?.focus();
}

const two = (n) => String(n).padStart(2, "0") + ":00";
const when = (x) => `${x.day} · ${two(x.hour)}`;
const count = (n) => Number(n || 0).toLocaleString("en");
const seconds = (ms) => (ms < 10000 ? (ms / 1000).toFixed(1) : count(Math.round(ms / 1000))) + " s";
const none = (text) => h("p", { className: "dim" }, text);
const join = (nodes, separator) => nodes.flatMap((n, i) => (i ? [separator, n] : [n]));
const people = () => Object.values(view.state.people);
const groups = () => [...new Set(people().map((p) => p.group))];

function dot(group) {
  const slot = groups().indexOf(group) + 1;
  return h("i", { className: "dot" + (slot >= 1 && slot <= 3 ? " g" + slot : "") });
}

function person(name, className = "name", ...before) {
  const known = view.state.people[name];
  const button = h("button", { className, disabled: !known, on: { click: () => inspect(name) } }, ...before, name);
  button.dataset.focus = name;
  return button;
}

function food(p) {
  const asleep = p.broke ? ", asleep: no credits" : p.asleep_until !== null && view.state.hour < p.asleep_until ? ", asleep" : "";
  if (p.hungry_days > 0 && !p.ate_today) return ["bad", `hungry ${p.hungry_days} d` + asleep];
  return ["dim", (p.ate_today ? "fed" : "not yet") + asleep];
}

export { h, get, paint, two, when, count, view, readAloud, toggleDictation };

// ---- header, people, map

function showState() {
  const w = view.state;
  document.dispatchEvent(new CustomEvent("world", { detail: w })); // live.js draws from it
  document.title = `${w.name}, day ${w.day}`;
  $("world").textContent = w.name;
  paint($("clock"), [w.day, w.hour, w.phase, w.paused], () => [
    `Day ${w.day} · ${two(w.hour)}`,
    h("span", {}, w.phase === "extinct" ? "nobody is alive" : `${w.phase}, ${w.paused ? "paused" : "running"}`)]);
  $("pause").textContent = w.paused ? "Resume" : "Pause";
  $("step").disabled = !w.paused;
  if (document.activeElement !== $("speed")) {
    const speed = w.delay ? w.normal_delay / w.delay : 0;
    $("speed").value = SPEEDS.reduce((best, x, i) => Math.abs(x - speed) < Math.abs(SPEEDS[best] - speed) ? i : best, 0);
    showSpeed(SPEEDS[$("speed").value]);
  }

  const all = people(), living = all.filter((p) => p.alive), dead = all.filter((p) => !p.alive);
  paint($("people"), [living, view.person], () => [
    h("tr", {}, h("th", {}, "Name"), h("th", { className: "num" }, "Age, days"), h("th", { className: "num" }, "Credits"), h("th", {}, "Food, sleep")),
    ...groups().filter((g) => living.some((p) => p.group === g)).flatMap((g) => [
      h("tr", { className: "group" }, h("th", { colSpan: 4 }, dot(g), g || "no group")),
      ...living.filter((p) => p.group === g).map((p) => {
        const [tone, text] = food(p);
        return h("tr", { className: p.name === view.person ? "on" : "" }, h("td", {}, person(p.name)),
          h("td", { className: "num" }, p.years != null ? `${p.years}, ${p.stage}` : `${p.age} of ${p.lifespan}`), h("td", { className: "num" }, count(p.credits)),
          h("td", { className: tone }, text));
      })])]);
  paint($("graveyard"), dead, () => dead.length ? dead.map((p) => h("li", {}, person(p.name), " ",
    h("span", { className: "dim" }, `day ${p.born_day} to ${p.died_day}${p.cause ? ", " + p.cause : ""}`))) : h("li", { className: "dim" }, "empty"));
  const families = Map.groupBy(all.filter((p) => p.parents?.length), (p) => JSON.stringify([...p.parents].sort()));
  paint($("families"), [...families], () => families.size ? [...families].map(([parents, children]) => h("li", {},
    ...join(JSON.parse(parents).map((n) => person(n)), " and "), ": ", ...join(children.map((c) => person(c.name)), ", ")))
    : h("li", { className: "dim" }, "no children yet"));

  const rooms = w.places.map((place) => ({ place, here: living.filter((p) => p.place === place.id) }));
  const lost = living.filter((p) => !w.places.some((place) => place.id === p.place));
  if (lost.length) rooms.push({ place: { id: null, name: "Elsewhere", computers: [] }, here: lost });
  paint($("rooms"), [rooms.map((r) => [r.place, r.here.map((p) => [p.name, p.group])]), w.seats, w.said, view.person],
    () => rooms.map(room));
  showVisit();

  const names = all.map((p) => p.name);
  if ($("who").options.length !== names.length + 1) {
    const chosen = $("who").value;
    $("who").replaceChildren(h("option", { value: "" }, "Everyone"), ...names.map((n) => h("option", { value: n }, n)));
    $("who").value = names.includes(chosen) ? chosen : "";
  }
}

function token(name) {
  return person(name, "token" + (name === view.person ? " on" : ""), dot(view.state.people[name]?.group));
}

function room({ place, here }) {
  const seats = view.state.seats;
  const seated = place.computers.map((c) => seats[c]);
  const standing = here.filter((p) => !seated.includes(p.name));
  const said = view.state.said.find((e) => e.place === place.id || e.place === place.name);
  return h("div", { className: "room" }, h("h3", {}, place.name),
    place.computers.length > 0 && h("div", { className: "desks" }, place.computers.map((c) => h("div", { className: "desk" },
      h("span", { className: "dim" }, c), seats[c] ? token(seats[c]) : h("span", { className: "dim" }, "empty")))),
    standing.length > 0 && h("div", { className: "floor" }, standing.map((p) => token(p.name))),
    !here.length && none("nobody here"),
    said && h("p", { className: "said", title: said.text }, `${said.actor}, ${when(said)}: ${said.text}`));
}

// ---- controls

function showSpeed(speed) {
  $("delay").textContent = speed === 0 ? "as fast as the hardware allows"
    : speed === 1 ? "normal: a world day in an hour" : `${speed} times normal`;
}

async function control(change) {
  try {
    view.state = await get("/k/control", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
    showState();
  } catch (error) {
    $("trouble").textContent = error.message;
  }
}

$("pause").addEventListener("click", () => control({ paused: !view.state.paused }));
$("step").addEventListener("click", () => control({ step: true }));
$("speed").max = SPEEDS.length - 1;
$("speed").addEventListener("input", () => showSpeed(SPEEDS[$("speed").value]));
$("speed").addEventListener("change", () => {
  const speed = SPEEDS[$("speed").value];
  control({ delay: speed ? view.state.normal_delay / speed : 0 });
});

// ---- log

function runDetails(e, summary) {
  const { computer, command, output } = e.data;
  const details = h("details", { open: openRuns.has(e.id) }, h("summary", {}, summary || `${computer}: ${command}`),
    h("pre", {}, output || "(no output)"));
  details.addEventListener("toggle", () => openRuns[details.open ? "add" : "delete"](e.id));
  return details;
}

function logRow(e) {
  const text = e.kind === "mail" && e.data?.to ? `to ${e.data.to}: ${e.text}` : e.text;
  return h("div", { className: "row " + e.kind }, h("time", {}, when(e)), h("span", { className: "kind" }, e.kind),
    e.kind === "visit" ? h("b", {}, e.actor) : e.actor ? person(e.actor) : h("span", { className: "dim" }, "world"),
    h("span", { className: "text" }, e.kind === "run" && e.data ? runDetails(e) : text || ""));
}

function restartLog() {
  view.log = 0;
  view.logRun += 1;
  $("log").replaceChildren();
  return pollLog();
}

async function pollLog() {
  const run = view.logRun, limit = view.log ? 500 : 200;
  const query = new URLSearchParams({ after: view.log, limit, actor: $("who").value, kind: $("kind").value });
  const events = await get("/k/events?" + query);
  if (run !== view.logRun || !events.length || events.at(-1).id <= view.log) return;
  if (events.length === limit) $("log").replaceChildren();
  view.log = events.at(-1).id;
  $("log").append(...events.map(logRow));
  if ($("follow").checked) {
    while ($("log").childElementCount > LOG_ROWS) $("log").firstChild.remove();
    $("log").scrollTop = $("log").scrollHeight;
  }
}

$("kind").append(...KINDS.map((k) => h("option", { value: k }, k)));
$("who").addEventListener("change", restartLog);
$("kind").addEventListener("change", restartLog);
$("follow").addEventListener("change", () => { if ($("follow").checked) $("log").scrollTop = $("log").scrollHeight; });

// ---- the right-hand panel

function inspect(name) {
  view.person = name;
  openTab("person");
  showState();
}

function openDocument(id) {
  view.tab = "library";
  view.doc = id;
  showTabs();
  refreshTab(true);
}

$("gone")?.addEventListener("click", () => {
  $("gone").hidden = true;
  $("views").querySelector('[data-view="records"]').click();
  openTab("chronicle");
});

function openTab(tab) {
  view.tab = tab;
  view.doc = null;
  showTabs();
  refreshTab(true);
}

function showTabs() {
  paint($("tabs"), view.tab, () => Object.entries(TABS).map(([id, title]) => {
    const button = h("button", { role: "tab", "aria-selected": String(id === view.tab), on: { click: () => openTab(id) } }, title);
    button.dataset.focus = id;
    return button;
  }));
}

// Each tab names the data it depends on, so that an unchanged one is not fetched again.
async function refreshTab(opened = false) {
  const { state: w, tab } = view;
  const depends = {
    visit: null,
    person: [view.person, w.last.events, w.perf.calls, w.day, w.hour], feed: w.last.posts,
    mail: [w.last.mail, w.day, w.hour], library: [w.last.docs, view.doc], hub: [w.day, w.hour], apps: [w.day, w.hour, w.last.events], chronicle: [w.last.events, w.slow_firsts, chronicleKey()], numbers: [w.perf, w.day, w.visits],
  }[tab];
  const key = JSON.stringify([tab, depends]);
  if (!opened && key === view.tabKey) return;
  const run = ++view.tabRun;
  let data, error;
  try {
    data = await load[tab]();
  } catch (problem) {
    error = problem;
  }
  if (run !== view.tabRun) return;
  view.tabKey = error ? "" : key;
  const scroll = $("tab").scrollTop;
  paint($("tab"), [tab, error ? error.message : data], () => error ? h("p", { className: "bad" }, error.message) : show[tab](data));
  $("tab").scrollTop = opened ? 0 : scroll;
}

const load = {
  visit: async () => null,
  person: async () => {
    if (!view.person) return null;
    const [data, nights] = await Promise.all([get("/k/people/" + encodeURIComponent(view.person)), loadMemories(view.person)]);
    return { ...data, nights };
  },
  chronicle: loadChronicle,
  feed: () => get("/k/feed?limit=200"),
  mail: () => get("/k/mail"),
  library: () => get(view.doc ? "/k/library/" + view.doc : "/k/library"),
  hub: () => get("/k/repos"),
  apps: () => get("/k/apps"),
  numbers: async () => ({ visits: view.state.visits, perf: view.state.perf, days: await get("/k/days") }),
};

const show = {
  visit: () => visitPanel,
  person(data) {
    if (!data) return none("Choose an inhabitant on the map or in the list.");
    const p = data.person, names = (list) => list?.length ? join(list.map((n) => person(n)), ", ") : ["none"];
    const fact = (label, ...value) => [h("dt", {}, label), h("dd", {}, ...value)];
    const place = view.state.places.find((x) => x.id === p.place)?.name || p.place;
    return [
      h("h3", {}, p.name),
      h("dl", { className: "facts" },
        fact("Group", p.group || "none"), fact("Character", p.temperament || "none"), p.gifts?.length > 0 && fact("Gifts", giftLines(p).join("; ")), fact("Model", p.model),
        fact("Age", (p.years != null ? `${p.years} years, ${p.stage}` : `${p.age} of ${p.lifespan} days`) + `, born on day ${p.born_day}`),
        p.alive ? fact("Place", place || "nowhere", p.seat ? `, at ${p.seat}` : "")
          : fact("Died", `day ${p.died_day}${p.cause ? ", " + p.cause : ""}`),
        fact("Credits", count(p.credits)), p.alive && fact("Food", food(p)[1]),
        fact("Parents", ...names(p.parents)), fact("Children", ...names(p.children)),
      ),
      section("Memory", h("p", { className: "prose" }, p.memory || "empty")),
      section("What was let go", showMemories(data.nights, { h, none })),
      section("Today", p.today?.length ? h("ul", { className: "lines" }, p.today.map((line) => h("li", {}, line))) : none("nothing yet")),
      section("Turns", data.turns.length ? data.turns.map(turnDetails) : none("none yet")),
      section("Terminal", data.runs.length ? data.runs.map((e) => e.data && runDetails(e, h("span", {},
        h("span", { className: "dim" }, `${when(e)} ${e.data.computer} `), e.data.command))) : none("no commands yet")),
    ];
  },
  feed: (posts) => posts.length ? posts.map((p) => h("article", { className: "item" + (p.reply_to ? " reply" : "") },
    person(p.author), " ", h("span", { className: "dim" }, `${when(p)}, #${p.id}${p.reply_to ? ", reply to #" + p.reply_to : ""}`),
    h("p", { className: "prose" }, p.text))) : none("No posts yet."),
  mail: (mail) => mail.length ? mail.map((m) => h("article", { className: "item" },
    person(m.sender), " to ", person(m.recipient), " ", h("span", { className: "dim" }, when(m) + (m.unread ? ", unread" : "")),
    h("p", { className: "prose" }, m.text))) : none("No letters yet."),
  library(data) {
    const go = (id) => { view.doc = id; refreshTab(true); };
    if (!Array.isArray(data)) return [h("button", { on: { click: () => go(null) } }, "All documents"), h("section", {}, h("h3", {}, data.title),
      h("p", { className: "dim" }, person(data.author), " ", when(data)), h("p", { className: "prose" }, data.text))];
    return data.length ? data.map((d) => h("article", { className: "item" },
      h("button", { className: "name", on: { click: () => go(d.id) } }, d.title),
      h("div", { className: "dim" }, person(d.author), ` day ${d.day}, ${count(d.words)} words`))) : none("Nothing published yet.");
  },
  hub: (repos) => repos.length ? repos.map((repo) => h("article", { className: "item" },
    h("a", { href: "http://127.0.0.1:8301/" + repo.full_name.split("/").map(encodeURIComponent).join("/"), target: "_blank", rel: "noopener" }, repo.full_name),
    h("div", {}, repo.description || ""), h("div", { className: "dim" }, "updated " + repo.updated))) : none("No repositories yet."),
  apps: (apps) => showApps(apps, { h, person, count, none }),
  chronicle: (data) => showChronicle(data, { h, person, none, section, when, openTab, openDocument }),
  numbers({ perf, days }) {
    const tile = (label, value) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
    const w = view.state, pace = perf.last_hour_ms ? (perf.last_hour_turns || 0) / (perf.last_hour_ms / 60000) : 0;
    const spent = (...kinds) => !kinds.some((k) => w.paid?.total[k] || w.paid?.limits[k]) ? "nothing spent; this world has no paid call"
      : kinds.some((k) => w.paid.total[k]) ? kinds.map((k) => `${count(w.paid.total[k])} of ${count(w.paid.limits[k])} ${k.replace("_", " ")} used, ${count(w.paid.left[k])} left`
        + (k + "_per_world_day" in w.paid.limits ? ` (today ${count(w.paid.today[k])} of ${count(w.paid.limits[k + "_per_world_day"])})` : "")).join("; ")
      : "nothing spent; the limit is " + kinds.map((k) => `${count(w.paid.limits[k])} ${k.replace("_", " ")}`).join(", ");
    const last = days.at(-1), columns = ["alive", "births", "deaths", "credits", "meals", "posts", "docs", "repos", "calls", "seconds"];
    return [
      h("dl", { className: "tiles" },
        tile(w.models.some((m) => /^(anthropic|openai|codex):/.test(m)) ? "Models" : "Model, run locally", w.models.join(", ")),
        tile("Real product", w.product.connected ? "connected" : "not connected: " + w.product.note),
        tile("Real money", spent("input_tokens", "output_tokens")),
        (w.paid?.limits.codex_calls || w.paid?.total.codex_calls) > 0 && tile("Subscription calls", spent("codex_calls")),
        tile("Turns a minute, last hour", pace ? pace.toFixed(1) : "none"),
        tile("Visitor has spoken", w.visits ? count(w.visits) + (w.visits === 1 ? " time" : " times") : "never"),
        tile("World days elapsed", count(w.day - 1)),
        tile("Hours simulated", count(perf.hours)), tile("Turns", count(perf.turns)), tile("Model calls", count(perf.calls)),
        tile("Tokens/s in a call", perf.call_ms ? (perf.tokens_out / perf.call_ms * 1000).toFixed(1) : "none"),
        tile("Average call", perf.calls ? seconds(perf.call_ms / perf.calls) : "none"),
        tile("Last hour took", seconds(perf.last_hour_ms || 0)),
        tile("Last day took", last ? seconds((last.seconds || 0) * 1000) : "none"),
        tile("Tokens in", count(perf.tokens_in)), tile("Tokens out", count(perf.tokens_out))),
      chart("Living inhabitants", days, "alive"), chart("Credits held", days, "credits"),
      days.length > 0 && section("Days", h("table", { className: "days" },
        h("tr", {}, h("th", {}, "day"), columns.map((c) => h("th", {}, c))),
        days.toReversed().map((d) => h("tr", {}, h("td", { className: "num" }, d.day),
          columns.map((c) => h("td", { className: "num" }, count(c === "seconds" ? Math.round(d[c] || 0) : d[c]))))))),
    ];
  },
};

function section(title, ...children) {
  return h("section", {}, h("h2", {}, title), ...children.flat());
}

function turnDetails(turn) {
  const body = h("div", {});
  const fill = async () => {
    try {
      if (!turnCache.has(turn.id)) turnCache.set(turn.id, (await get("/k/turns/" + turn.id)).messages);
      body.replaceChildren(...turnCache.get(turn.id).flatMap(message));
    } catch (error) {
      body.replaceChildren(none(error.message));
    }
  };
  if (openTurns.has(turn.id)) fill();
  const details = h("details", { open: openTurns.has(turn.id) }, h("summary", {}, when(turn) + " ",
    h("span", { className: "dim" }, `${seconds(turn.ms)}, ${count(turn.tokens_in)} in, ${count(turn.tokens_out)} out`)), body);
  details.addEventListener("toggle", () => {
    openTurns[details.open ? "add" : "delete"](turn.id);
    if (details.open && !body.hasChildNodes()) fill();
  });
  return details;
}

function message(m) {
  const block = (title, text) => h("div", { className: "msg" }, h("b", {}, title),
    h("pre", {}, typeof text === "string" ? text : JSON.stringify(text, null, 2)));
  const name = m.tool_name || m.name;
  return [
    m.thinking && block(m.role + " thinks", m.thinking),
    (m.content || !m.tool_calls?.length) && block(m.role + (name ? " " + name : ""), m.content || "(empty)"),
    ...(m.tool_calls || []).map((c) => block(`${m.role} calls ${c.function?.name}`, c.function?.arguments ?? c)),
  ].filter(Boolean);
}

function chart(title, days, field) {
  if (!days.length) return h("div", { className: "chart" }, h("h2", {}, title), none("The first point appears after the first day."));
  const left = 38, right = 340, top = 12, bottom = 98, end = days.length - 1;
  const highest = Math.max(1, ...days.map((d) => d[field] || 0));
  const unit = 10 ** Math.floor(Math.log10(highest));
  const max = 2 * Math.ceil(highest / unit / 2) * unit;
  const x = (i) => end ? left + (right - left) * i / end : right;
  const y = (i) => bottom - (bottom - top) * (days[i][field] || 0) / max;
  const text = (at, down, content, anchor) => s("text", { x: at, y: down, "text-anchor": anchor }, content);
  const heading = h("h2", {}, title);
  const cross = s("line", { class: "cross", y1: top, y2: bottom, visibility: "hidden" });
  const marker = s("circle", { class: "end", r: 5 });
  const svg = s("svg", { viewBox: "0 0 390 120", role: "img", "aria-label": `${title}, by day` },
    ...[[top, max], [(top + bottom) / 2, max / 2]].flatMap(([at, value]) => [
      s("line", { class: "grid", x1: left, x2: right, y1: at, y2: at }), text(left - 6, at + 4, count(value), "end")]),
    s("line", { class: "base", x1: left, x2: right, y1: bottom, y2: bottom }), text(left - 6, bottom + 4, "0", "end"),
    end ? text(left, 115, "day " + days[0].day, "start") : "", text(right, 115, "day " + days[end].day, "end"),
    cross, s("polyline", { class: "series", points: days.map((d, i) => `${x(i)},${y(i)}`).join(" ") }),
    marker, text(right + 10, y(end) + 4, count(days[end][field]), "start"));
  const point = (i, hover) => {
    for (const [node, key, value] of [[marker, "cx", x(i)], [marker, "cy", y(i)], [cross, "x1", x(i)], [cross, "x2", x(i)],
      [cross, "visibility", hover ? "visible" : "hidden"]]) node.setAttribute(key, value);
    heading.textContent = title + (hover ? `, day ${days[i].day}: ${count(days[i][field])}` : "");
  };
  point(end, false);
  svg.addEventListener("pointermove", (event) => {
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
    point(Math.max(0, Math.min(end, Math.round((at - left) / (right - left) * end))), true);
  });
  svg.addEventListener("pointerleave", () => point(end, false));
  return h("div", { className: "chart" }, heading, svg);
}

// ---- visiting: the panel is built once, so that a poll never disturbs what is being typed or dictated

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const languages = [...new Set([...navigator.languages, "en-US"])];
const visit = { place: null, talk: [], last: 0, polled: -Infinity, waiting: null, note: "", hearing: null };
const saved = (key, fallback) => localStorage.getItem("centoria_" + key) ?? fallback;
const save = (key, value) => localStorage.setItem("centoria_" + key, value);

const places = h("div", { className: "places" });
const talk = h("div", { className: "talk", role: "log", tabIndex: 0, "aria-label": "Conversation" });
const visitNote = h("p", { className: "dim", role: "status" });
const line = h("input", { type: "text", maxLength: 600, autocomplete: "off", "aria-label": "What you say" });
const say = h("button", { type: "submit" }, "Say");
const dictate = h("button", { type: "button", hidden: !Recognition, title: "Dictate with the microphone", on: { click: toggleDictation } }, "Dictate");
const visitor = h("input", { type: "text", maxLength: 40, value: saved("visitor", "Visitor"), on: { change: () => save("visitor", visitor.value) } });
const aloud = h("input", { type: "checkbox", checked: saved("aloud", "yes") === "yes", on: { change: () => {
  save("aloud", aloud.checked ? "yes" : "");
  if (!aloud.checked) hush();
} } });
const language = h("select", { on: { change: () => save("language", language.value) } }, languages.map((l) => h("option", { value: l }, l)));
language.value = languages.includes(saved("language")) ? saved("language") : languages[0];
export const voice = { Recognition, aloud, visitor, language }; // the Live view speaks with the same settings

const visitPanel = h("div", { className: "visitbox" }, places, talk, visitNote,
  h("form", { className: "speak", on: { submit: speakUp } }, line, dictate, say),
  h("div", { className: "voice" }, h("label", {}, "Your name ", visitor),
    h("label", {}, aloud, " Hear people's voices"),
    Recognition && h("label", {}, "Dictation ", language)),
  h("p", { className: "dim hint" },
    Recognition ? "Dictation is done by the browser; some browsers send the audio to their vendor's servers. " : "",
    "Voices are made on this machine."));

const isAwake = (p) => p.asleep_until === null || view.state.hour >= p.asleep_until;
const inPlace = (id) => people().filter((p) => p.alive && p.place === id);

function showVisit() {
  const all = view.state.places;
  if (!all.some((p) => p.id === visit.place)) visit.place = (all.find((p) => inPlace(p.id).some(isAwake)) || all[0]).id;
  const rooms = all.map((p) => [p.id, p.name, inPlace(p.id).map((x) => x.name + (isAwake(x) ? "" : " (asleep)")).join(", ")]);
  paint(places, [rooms, visit.place], () => rooms.map(([id, name, here]) => {
    const button = h("button", { "aria-pressed": String(id === visit.place), on: { click: () => {
      Object.assign(visit, { place: id, note: "" });
      hush();
      showVisit();
      talk.scrollTop = talk.scrollHeight;
    } } }, h("b", {}, name), h("span", { className: here ? "" : "dim" }, here || "nobody here"));
    button.dataset.focus = id;
    return button;
  }));
  line.placeholder = "Say something in " + all.find((p) => p.id === visit.place).name;

  const said = visit.talk.filter((e) => e.place === visit.place).slice(-100);
  const atEnd = talk.scrollHeight - talk.scrollTop - talk.clientHeight < 30;
  paint(talk, [visit.place, said.map((e) => e.id)], () => said.length ? said.map((e) => h("div", { className: e.kind === "visit" ? "visitor" : "" },
    e.kind === "visit" ? h("b", {}, e.actor) : person(e.actor, "name", dot(view.state.people[e.actor]?.group)),
    h("span", { className: "dim" }, " " + when(e) + (e.kind === "visit" ? ", from outside" : "")), h("p", {}, e.text)))
    : none("Nobody has spoken here lately."));
  if (atEnd) talk.scrollTop = talk.scrollHeight;

  const { waiting } = visit;
  const left = waiting?.names.filter((n) => !visit.talk.some((e) => e.id > waiting.after && e.actor === n && e.data?.to_visitor));
  visitNote.textContent = !waiting ? visit.note
    : left.length ? `Waiting for ${left.join(", ")} to answer in ${waiting.place}` : "";
  say.disabled = Boolean(waiting);
}

async function pollTalk() {
  const events = await get("/k/events?" + new URLSearchParams({ kind: "say,visit", after: visit.last, limit: 500 }));
  const fresh = events.filter((e) => e.id > visit.last);
  const live = performance.now() - visit.polled < 5000; // a backlog is shown, not read aloud
  visit.polled = performance.now();
  if (!fresh.length) return;
  visit.last = fresh.at(-1).id;
  visit.talk = [...visit.talk, ...fresh].slice(-500);
  if (live && aloud.checked && !document.querySelector(".keeper.watching")) fresh.filter((e) => e.data?.to_visitor && e.place === visit.place).forEach(readAloud);
  showVisit();
}

async function speakUp(event) {
  event.preventDefault();
  const text = line.value.trim();
  if (!text || visit.waiting) return;
  visit.hearing?.abort();
  visit.hearing = null;
  showDictation();
  line.value = "";
  const place = view.state.places.find((p) => p.id === visit.place);
  visit.waiting = { place: place.name, after: Math.max(visit.last, view.state.last.events),
    names: inPlace(place.id).filter(isAwake).map((p) => p.name) };
  visit.note = "";
  showVisit();
  try {
    const { heard, replies } = await get("/k/visit", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ place: place.id, text, name: visitor.value.trim() }) });
    if (!heard.length) visit.note = `Nobody awake was in ${place.name} to hear it.`;
    else if (!replies.length) visit.note = `Heard by ${heard.join(", ")}. Nobody answered.`;
    await pollTalk();
  } catch (error) {
    visit.note = "Something went wrong: " + error.message;
    line.value ||= text;
  }
  visit.waiting = null;
  showVisit();
}

function showDictation() {
  dictate.textContent = visit.hearing ? "Stop" : "Dictate";
  dictate.classList.toggle("on", Boolean(visit.hearing));
  document.dispatchEvent(new CustomEvent("dictation", { detail: Boolean(visit.hearing) }));
}

function toggleDictation(event, input = line) {
  if (visit.hearing) return visit.hearing.stop();
  hush();
  const hearing = new Recognition(), before = input.value.trim();
  Object.assign(hearing, { lang: language.value, interimResults: true, continuous: true });
  hearing.onresult = (event) => {
    if (visit.hearing !== hearing) return;
    const heard = [...event.results].map((r) => r[0].transcript.trim()).join(" ");
    input.value = [before, heard].filter(Boolean).join(" ").slice(0, input.maxLength);
  };
  hearing.onerror = (event) => {
    if (visit.hearing !== hearing) return;
    visit.note = "Dictation stopped: " + event.error;
    showVisit();
  };
  hearing.onend = () => {
    if (visit.hearing !== hearing) return;
    visit.hearing = null;
    showDictation();
    input.focus();
  };
  visit.hearing = hearing;
  visit.note = "";
  hearing.start();
  showDictation();
}

function readAloud(e) {
  speak(e.actor, e.text, { stage: view.state.people[e.actor]?.stage, answer: true });
}

// ---- once a second

async function tick() {
  try {
    const before = view.state;
    view.state = await get("/k/state");
    if (before && view.state.last.events < before.last.events) { // the world was started afresh
      turnCache.clear();
      view.person = null;
      Object.assign(visit, { talk: [], last: 0, polled: -Infinity, note: "" });
      await restartLog();
    }
    showState();
    showTabs();
    await Promise.all([pollLog(), refreshTab(), view.tab === "visit" && pollTalk()]);
    $("trouble").textContent = "";
  } catch (error) {
    $("trouble").textContent = "No answer from the world: " + error.message;
  }
  setTimeout(tick, 1000);
}
tick();
