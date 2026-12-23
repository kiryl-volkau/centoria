// The Live view: the world as a browser game (game.js draws it), and the page laid over it: people, panel, chat.
// The state comes from app.js once a second; events come from /k/stream, or by polling where there is none.
import { h, get, paint, two, when, count, voice, toggleDictation } from "./app.js";
import { createGame, shirt, stageOf } from "./game.js";
import { hush, speak } from "./voice.js";
import { mockLand, mockPlaces } from "./mockland.js";

const $ = (id) => document.getElementById(id);
const live = { state: null, land: null, asked: false, last: 0, chosen: null, mode: "person", record: null, again: false,
  runs: new Map(), events: [], end: "", near: null, sent: "", steps: "" };
const MODES = { walk: "Walk", fly: "Fly", follow: "Follow" };

const node = {
  scene: h("div", { className: "world" }),
  list: h("ul", { className: "folk", "aria-label": "Inhabitants" }),
  ticker: h("ol", { className: "ticker", "aria-label": "Last events" }),
  panel: h("aside", { className: "look", hidden: true, "aria-label": "Close look" }),
  modes: h("div", { className: "modes", role: "group", "aria-label": "Camera" }),
  aim: h("div", { className: "aim" }), hint: h("p", { className: "hint-line", role: "status" }),
  near: h("p", { className: "near", role: "status" }),
  text: h("input", { type: "text", maxLength: 600, autocomplete: "off", "aria-label": "What you say", placeholder: "Say something where you stand (T)" }),
  dictate: h("button", { type: "button", hidden: !voice.Recognition, title: "Dictate with the microphone" }, "Dictate"),
  aloud: h("button", { type: "button", title: "Hear people speak where they stand (M)" }, "Voices"),
  help: h("p", { className: "keys" }),
};
const chat = h("form", { className: "chat" }, node.near, h("div", {}, node.text, node.dictate, node.aloud, h("button", {}, "Say")));
$("live").append(node.scene, node.aim, h("div", { className: "left" }, node.list, node.ticker), node.panel, node.hint, chat);

let game;
try {
  game = createGame(node.scene, { onPick: pickPerson, onRead: (thing) => hint([thing.who || thing.name || thing.kind, written(thing).join(" / ")].filter(Boolean).join(": "), 12000), onMode: showModes, onMove: report });
  $("live").append(h("div", { className: "corner" }, game.map, node.modes, node.help));
  document.addEventListener("pointerlockchange", showKeys);
  showModes("walk");
  showKeys();
} catch (error) {
  node.scene.append(h("p", { className: "broken" }, "This browser cannot draw the world: " + error.message + ". The Records view works without it."));
}

// The words on a thing: those it began with, then those people have cut into it.
function written(thing) {
  const stock = Object.entries(live.state.store?.stock || {}).filter(([, n]) => n > 0).map(([kind, n]) => n + " " + kind);
  const grows = thing.kind === "sapling" && "grows into a " + thing.grows.replace("_", " ") + (thing.by ? ", planted by " + thing.by : "");
  const store = thing.kind === "kitchen" && live.state.store && "in the store: " + (stock.join(", ") || "nothing") + "; " + live.state.store.till + " credits in the till";
  return [thing.text, thing.about, grows, store, thing.made, ...(live.state.marks?.[thing.id] || []).map((m) => "“" + m.text + "” (" + m.by + ", day " + m.day + ")")].filter(Boolean);
}

function showModes(mode) {
  node.modes.replaceChildren(...Object.entries(MODES).map(([id, title]) => h("button", { type: "button", "aria-pressed": String(id === mode),
    disabled: id === "follow" && !live.chosen, on: { click: () => { game.setMode(id); game.canvas.focus(); } } }, title)));
}

function showKeys() {
  const locked = document.pointerLockElement === game.canvas;
  node.aim.hidden = !locked;
  node.help.replaceChildren(...["WASD move, Shift run, Space jump", locked ? "Mouse looks, Esc frees it" : "Click the world to look with the mouse", "E or click: look closer", "F fly, G follow, V first person", "R roofs, T talk, wheel distance", "P pause, N one hour, M voices"]
    .map((line) => h("span", {}, line)));
}

let hintTimer;
function hint(text, ms = 5000) {
  node.hint.textContent = text;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { node.hint.textContent = ""; }, ms);
}

// ---- which view is shown

const watching = () => document.querySelector(".keeper").classList.contains("watching");
function showView(name) {
  document.querySelector(".keeper").classList.toggle("watching", name === "live");
  for (const button of $("views").children) button.setAttribute("aria-pressed", String(button.dataset.view === name));
  game?.activate(name === "live");
  if (live.land) report(null, null, true);
}
$("views").addEventListener("click", (event) => {
  const name = event.target.dataset?.view;
  if (!name) return;
  history.replaceState(null, "", name === "live" ? "/" : "#" + name);
  showView(name);
  event.target.blur();
});
showView(location.hash === "#records" ? "records" : "live");

for (const id of ["pause", "step", "speed"]) $(id).addEventListener("change", back), $(id).addEventListener("click", back);
function back(event) { // so that the space bar jumps and does not press the button again
  if (watching() && (event.type === "change" || event.target.matches("button"))) game?.canvas.focus();
}

addEventListener("keydown", (event) => {
  if (!watching() || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.activeElement?.matches("input, select, textarea")) {
    if (event.key === "Escape") game?.canvas.focus();
    return;
  }
  if (event.code === "KeyT" || event.key === "Enter" && !document.activeElement?.matches("button")) {
    event.preventDefault();
    document.exitPointerLock();
    node.text.focus();
  }
  if (event.code === "KeyP") $("pause").click();
  if (event.code === "KeyN" && !$("step").disabled) $("step").click();
  if (event.code === "KeyM") node.aloud.click(), hint(voice.aloud.checked ? "Voices on" : "Voices off", 2000);
  if (event.code === "KeyX") choose(null);
});

// ---- the land, from the server or made up here

async function loadLand(again = false) {
  live.asked = true;
  live.version = live.state.land_version;
  live.loaded = performance.now();
  try {
    live.land = await get("/k/land");
  } catch {
    if (again) return void (live.version = null); // the ground stays as it was drawn, and is asked for again
    live.land = mockLand(live.state);
    hint("This running world has no land of its own yet: the ground is made up by this page, the people and events are real.", 12000);
  }
  game?.setLand(live.land, again);
  show();
}

// ---- where the human stands

let reportTimer = 0, reported = 0;
function report(x, z, now) {
  if (!game || !live.land || live.land.mock) return;
  const at = game.where(), present = watching();
  const key = [at.x.toFixed(1), at.z.toFixed(1), present].join();
  if (key === live.sent || reportTimer) return;
  reportTimer = setTimeout(async () => {
    reportTimer = 0;
    const place = game.where(), here = watching();
    live.sent = [place.x.toFixed(1), place.z.toFixed(1), here].join();
    reported = performance.now();
    try {
      live.near = (await post("/k/visitor", { x: +place.x.toFixed(1), z: +place.z.toFixed(1), present: here })).near;
      showNear();
    } catch { live.sent = ""; }
  }, now ? 0 : Math.max(0, 500 - (performance.now() - reported)));
}
addEventListener("pagehide", () => {
  if (!game || !live.land || live.land.mock) return;
  const { x, z } = game.where();
  fetch("/k/visitor", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x, z, present: false }) });
});
const post = (path, body) => get(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function showNear() {
  if (!live.state || !game) return;
  const names = live.land?.mock ? people().filter((p) => p.alive && !asleep(p) && p.place === game.where().place).map((p) => p.name) : live.near || [];
  const text = live.waiting ? "Waiting for an answer" : names.length ? "Can hear you: " + names.join(", ") : "Nobody is near enough to hear you";
  if (node.near.textContent !== text) node.near.textContent = text;
}
setInterval(showNear, 1000);

// ---- talking

chat.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = node.text.value.trim();
  if (!text || live.waiting) return;
  live.waiting = true;
  node.text.value = "";
  showNear();
  try {
    const body = { text, name: voice.visitor.value.trim() };
    if (live.land?.mock) body.place = game.where().place;
    const answer = await post("/k/visit", body), said = answer.said || answer.replies || [];
    for (const reply of said) game.say(reply.name, reply.text, 25);
    if (!said.length) hint(answer.heard?.length ? "Heard by " + answer.heard.join(", ") + ". Nobody answered." : "Nobody answered.");
  } catch (error) {
    hint("It could not be said: " + error.message);
    node.text.value ||= text;
  }
  live.waiting = false;
  showNear();
});
node.dictate.addEventListener("click", () => toggleDictation(null, node.text));
document.addEventListener("dictation", ({ detail }) => {
  node.dictate.textContent = detail ? "Stop" : "Dictate";
  node.dictate.classList.toggle("on", detail);
});
voice.aloud.addEventListener("change", showAloud);
document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); });
showAloud();

// Someone speaks near the human, or answers them: the words stay over their head for as long as they are heard.
function aloud(e) {
  const p = live.state.people[e.actor], answer = Boolean(e.data?.to_visitor);
  if (!p || !game || !voice.aloud.checked || !watching() || document.hidden || !(answer || game.near(e.actor))) return;
  speak(e.actor, e.text, { stage: stageOf(p), answer, lang: voice.language.value, at: () => game.mouth(e.actor), ears: game.ears,
    starts: (seconds) => { game.say(e.actor, e.text, seconds + 4); game.talk(e.actor, seconds); } });
}
function showAloud() {
  node.aloud.setAttribute("aria-pressed", String(voice.aloud.checked));
}
node.aloud.addEventListener("click", () => { voice.aloud.click(); showAloud(); });

// ---- people

const people = () => Object.values(live.state.people);
const asleep = (p) => p.doing ? p.doing === "sleeping" : live.state.phase === "night" || p.broke || (p.asleep_until !== null && live.state.hour < p.asleep_until);
const hungry = (p) => p.hungry_days > 0 && !p.ate_today;
const swatch = (name) => {
  const mark = h("i", { className: "swatch" });
  mark.style.background = shirt(name);
  return mark;
};

function showList() {
  const living = people().filter((p) => p.alive);
  paint(node.list, [living.map((p) => [p.name, asleep(p), p.seat, hungry(p), p.credits, p.doing]), live.chosen], () => living.map((p) => {
    const button = h("button", { "aria-pressed": String(p.name === live.chosen), title: "Follow " + p.name,
      on: { click: () => { choose(p.name, p.seat ? "screen" : "person"); game?.setMode("follow"); game?.canvas.focus(); } } },
      swatch(p.name), h("b", {}, p.name), h("span", { className: hungry(p) ? "bad" : "" }, hungry(p) ? "hungry" : asleep(p) ? "asleep" : p.seat || p.doing || "awake"),
      h("span", { className: "num" }, count(p.credits) + " cr"));
    button.dataset.focus = p.name;
    return h("li", {}, button);
  }));
}

function pickPerson(name) {
  const p = live.state.people[name];
  if (p) choose(name, name === live.chosen ? (live.mode === "person" ? "screen" : "person") : p.seat ? "screen" : "person");
}

// ---- events

const CHIPS = { hurt: (e) => "is hurt by " + (e.data?.cause || "something"), eat: () => "eats", pay: (e) => "pays " + (e.data?.amount ?? "") + (e.data?.to ? " to " + e.data.to : ""), post: () => "posts to the feed",
  mail: (e) => "writes to " + (e.data?.to || "someone"), publish: () => "publishes a book", browse: () => "reads", open: () => "reads a book", deploy: () => "puts an app online",
  take: (e) => e.text, drop: (e) => e.text, give: (e) => e.text, inscribe: (e) => "cuts words: “" + (e.data?.text || "") + "”", ring: () => "rings the bell", clear: () => "carries away rubble", birth: () => "is born", grow: (e) => e.text, work: (e) => e.text, make: (e) => e.text, sell: (e) => e.text,
  teach: (e) => "shows " + (e.data?.to || "someone") + " " + (e.data?.skill || "something"), gift: (e) => e.data?.state === "shown" ? e.text : null, sit: () => "sits down", run: (e) => "$ " + (e.data?.command || e.text).slice(0, 40) };
const PROSE = { fire: (e) => (e.actor ? ": " : "") + e.text[0].toUpperCase() + e.text.slice(1), lava: (e) => e.text[0].toUpperCase() + e.text.slice(1), rain: (e) => e.text[0].toUpperCase() + e.text.slice(1), gift: (e) => e.data?.state === "shown" ? " " + e.text : " was given something", animal: (e) => e.text[0].toUpperCase() + e.text.slice(1), say: (e) => ": “" + e.text + "”", visit: (e) => ", from outside: “" + e.text + "”", run: (e) => " ran " + (e.data?.command || e.text), post: (e) => " posted: " + e.text,
  mail: (e) => " wrote to " + (e.data?.to || "someone") + ": " + e.text, publish: (e) => " published " + e.text, memory: () => " wrote down what to remember" };

function take(events) {
  events = events.filter((e) => e.id > live.last);
  if (!events.length) return;
  live.last = events.at(-1).id;
  live.events = [...live.events, ...events].slice(-400);
  for (const e of events) {
    if (e.kind === "say") {
      game?.say(e.actor, e.text);
      aloud(e);
    }
    const chip = e.actor && CHIPS[e.kind]?.(e);
    if (chip) game?.note(e.actor, chip);
    if (["work", "make", "teach"].includes(e.kind)) game?.work(e.actor);
    if (e.kind === "eat") game?.eat(e.actor);
    if (e.kind === "ring") game?.ring();
    if (e.kind === "run" && live.runs.has(e.actor)) addRuns(e.actor, [e]);
  }
  showTicker();
  showScreens();
  if (events.some((e) => e.actor === live.chosen || e.data?.to === live.chosen)) askRecord();
  showPanel();
}

function addRuns(name, runs) {
  const known = new Map([...(live.runs.get(name) || []), ...runs].filter((e) => e.data).map((e) => [e.id, e]));
  live.runs.set(name, [...known.values()].sort((a, b) => a.id - b.id).slice(-40));
}

function showTicker() {
  const shown = live.events.filter((e) => e.kind !== "error" && !(e.kind === "gift" && e.data?.state === "given")).slice(-6);
  paint(node.ticker, shown.map((e) => e.id), () => shown.map((e) => {
    const text = (PROSE[e.kind]?.(e) ?? " " + e.text).slice(0, 300);
    return h("li", { title: text }, h("time", {}, two(e.hour)), " ", e.actor && h("b", {}, e.actor), text);
  }));
}

function showScreens() {
  for (const [id, who] of Object.entries(live.state?.seats || {})) {
    const run = who && live.events.findLast((e) => e.kind === "run" && e.actor === who && e.data?.computer === id);
    game?.setScreen(id, !who ? null : run ? ["$ " + run.data.command, ...(run.data.output || "").split("\n")] : ["$ _"]);
  }
}

let stream = null, round = 0;
async function listen() {
  const mine = ++round;
  stream?.close();
  try {
    const events = await get("/k/events?limit=300");
    if (mine !== round) return;
    live.events = events;
    live.last = events.at(-1)?.id || 0;
    for (const e of events) if (e.kind === "say" && e.day === live.state.day && e.hour === live.state.hour) game?.say(e.actor, e.text);
    showTicker();
    showScreens();
  } catch { /* the poll below tries again */ }
  if (mine !== round) return;
  let closed = false;
  const source = stream = new EventSource("/k/stream?after=" + live.last);
  source.onmessage = (message) => take([JSON.parse(message.data)]);
  source.onerror = () => { closed = source.readyState === EventSource.CLOSED; };
  const poll = async () => {
    if (mine !== round) return;
    if (closed) await get("/k/events?" + new URLSearchParams({ after: live.last, limit: 500 })).then((e) => mine === round && take(e)).catch(() => {});
    setTimeout(poll, 1000);
  };
  poll();
}

// ---- the panel: a person, or their screen

function choose(name, mode = "person") {
  if (name !== live.chosen) live.record = null;
  Object.assign(live, { chosen: name, mode });
  game?.choose(name);
  if (game) showModes(game.where().mode);
  askRecord();
  showList();
  showPanel();
}

let asking = false;
async function askRecord() {
  if (!live.chosen) return;
  if (asking) return void (live.again = true);
  asking = true;
  live.again = false;
  const name = live.chosen;
  try {
    const record = await get("/k/people/" + encodeURIComponent(name));
    addRuns(name, record.runs);
    if (name === live.chosen) live.record = record.person;
    showPanel();
  } catch { /* the next event asks again */ }
  setTimeout(() => {
    asking = false;
    if (live.again || name !== live.chosen) askRecord();
  }, 400);
}

function showPanel() {
  const name = live.chosen, p = live.state?.people[name], { mode } = live;
  node.panel.hidden = !p;
  if (!p) return;
  const runs = live.runs.get(name) || [], record = live.record?.name === name ? live.record : null;
  const scroll = node.panel.scrollTop, key = name + mode + runs.at(-1)?.id;
  paint(node.panel, [{ ...p, path: null, x: null, z: null }, mode, live.state.hour, mode === "screen" ? runs.map((e) => e.id) : [runs.at(-1)?.id, record?.today, record?.memory]], () => {
    const tab = (id, title) => {
      const button = h("button", { "aria-pressed": String(mode === id), on: { click: () => choose(name, id) } }, title);
      button.dataset.focus = id;
      return button;
    };
    return [
      h("header", {}, h("h2", {}, swatch(name), name), h("button", { title: "Close (X)", on: { click: () => { choose(null); game?.canvas.focus(); } } }, "Close")),
      h("nav", {}, tab("person", "Who they are"), tab("screen", p.seat ? "Over the shoulder" : "Last screen")),
      ...(mode === "screen" ? terminal(p, runs) : [about(p, record, runs.at(-1))]),
    ];
  });
  const screen = node.panel.querySelector(".terminal");
  if (live.end !== key) {
    if (screen) screen.scrollTop = screen.scrollHeight;
  } else node.panel.scrollTop = scroll;
  live.end = key;
}

function terminal(p, runs) {
  return [
    h("p", { className: "dim" }, p.seat ? "Sitting at " + p.seat + " now." : p.alive ? "Not at a computer now. This is what they last ran." : "No longer alive. This is what they last ran."),
    h("div", { className: "terminal", tabIndex: 0, role: "log", "aria-label": "Screen of " + p.name },
      runs.length ? runs.map((e) => h("div", {}, h("span", { className: "stamp" }, when(e)),
        h("code", {}, h("b", {}, p.name.toLowerCase() + "@" + e.data.computer + " $ "), e.data.command), h("pre", {}, e.data.output || ""))) : h("span", { className: "stamp" }, "no commands yet"),
      p.seat && h("code", {}, h("b", {}, p.name.toLowerCase() + "@" + p.seat + " $ "), h("i", { className: "cursor" }))),
  ];
}

// Whatever the world counts about a person, under the names it uses.
function counters(stats) {
  const plain = (v) => typeof v === "number" ? count(v) : Array.isArray(v) ? v.join(", ") : v && typeof v === "object" ? Object.entries(v).map(([k, n]) => k.replaceAll("_", " ") + " " + plain(n)).join(", ") : String(v);
  const rows = Object.entries(stats || {}).filter(([, v]) => v !== null && v !== "");
  return rows.length ? [h("h3", {}, "Counted"), h("dl", { className: "stats" }, rows.map(([key, v]) => h("div", { className: typeof v === "object" ? "wide" : "" }, h("dt", {}, key.replaceAll("_", " ")), h("dd", {}, plain(v)))))] : [];
}

// What someone can do, was given, is made of and has on their belt.
const METALS = ["", "copper", "bronze", "silver", "silver", "gold"]; // of a learned skill by its level, as in gifts.py
const metal = (rank) => rank && h("span", { className: "metal " + rank.replace(" ", "-") }, rank === "first light" ? "of the First Light" : rank);
function makings(p) {
  const row = (label, ...value) => h("div", {}, h("dt", {}, label), h("dd", {}, ...value)), b = p.body;
  const skills = Object.entries(p.skills || {}).filter(([, n]) => n > 0).sort((a, z) => z[1] - a[1]);
  return [
    ...(p.gifts?.length ? [h("h3", {}, "Gifts"), h("dl", { className: "stats one" }, p.gifts.map((g) => g.shown ? row(g.name, g.domain + " ", metal(g.rank)) : row("A gift " + (g.came || ""), "not yet shown")))] : []),
    ...(skills.length ? [h("h3", {}, "Skills"), h("dl", { className: "stats" }, skills.map(([name, n]) => row(name, metal(METALS[Math.min(5, Math.floor(n + 1e-6))]) || "a beginner", " " + n.toFixed(1))))] : []),
    ...(b ? [h("h3", {}, "Body"), h("dl", { className: "stats" }, row("height", b.height_cm + " cm"), row("weight", Math.round(b.weight_kg) + " kg"), row("strength", b.strength), row("stamina", b.stamina), row("can carry", b.carries_kg + " kg"),
      ...(p.health != null ? [row("health", h("span", { className: p.health < 5 ? "bad" : "" }, p.health + " of 10")), row("breath", h("span", { className: p.breath < 5 ? "bad" : "" }, p.breath + " of 10"))] : []))] : []),
    ...(p.tools?.length ? [h("h3", {}, "On the belt"), h("dl", { className: "stats" }, p.tools.map((t) => row(t.kind, t.left + " uses left")))] : []),
  ];
}

function about(p, record, last) {
  const fact = (label, ...value) => [h("dt", {}, label), h("dd", {}, ...value)];
  const kin = (names) => names.length ? names.flatMap((n, i) => [i ? ", " : null, live.state.people[n]
    ? h("button", { className: "name", on: { click: () => choose(n, "person") } }, n + (live.state.people[n].alive ? "" : " †")) : n]) : ["none known"];
  const siblings = people().filter((x) => x.name !== p.name && x.parents?.some((n) => p.parents?.includes(n))).map((x) => x.name);
  const stone = live.state.graves?.find((g) => g.who === p.name);
  const place = (id) => live.state.places.find((x) => x.id === id)?.name || id;
  return h("div", { className: "about" },
    h("p", {}, p.temperament),
    h("dl", { className: "facts" },
      fact("Home", place(p.group) || "none"), fact("Age", (p.years != null ? p.years + " years, " : "") + stageOf(p) + " (day " + p.age + " of " + p.lifespan + ")"),
      ...(p.alive ? [fact("Now", (asleep(p) ? "asleep" : p.doing || "awake") + (p.place ? ", " + place(p.place) : "") + (p.seat ? ", at " + p.seat : "")), fact("Credits", count(p.credits)),
        p.carrying?.length > 0 && fact("Carries", p.carrying.join(", ")),
        fact("Food", hungry(p) ? h("span", { className: "bad" }, "hungry for " + p.hungry_days + (p.hungry_days === 1 ? " day" : " days")) : p.ate_today ? "eaten today" : "not eaten yet today")]
        : [fact("Died", "day " + p.died_day + (p.cause ? " of " + p.cause : ""))]).flat()),
    h("h3", {}, "Lineage"),
    h("dl", { className: "facts" }, fact("Parents", ...kin(p.parents || [])), fact("Siblings", ...kin(siblings)), fact("Children", ...kin(p.children || []))),
    ...makings(p),
    ...counters(p.stats),
    ...(stone ? [h("h3", {}, "On their stone"), ...written(stone).map((line) => h("p", { className: "prose" }, line))] : []),
    h("h3", {}, "Today"),
    record?.today?.length ? h("ul", { className: "lines" }, record.today.toReversed().map((line) => h("li", {}, line))) : h("p", { className: "dim" }, record ? "nothing yet" : "loading"),
    h("h3", {}, "Memory"), h("p", { className: "prose" }, record ? record.memory || "empty" : "loading"),
    last && [h("h3", {}, "Last on their screen"), h("div", { className: "terminal short" }, h("code", {}, h("b", {}, "$ "), last.data.command), h("pre", {}, last.data.output || ""))]);
}

// ---- once a second, from app.js

function show() {
  const state = live.land?.mock ? mockPlaces(live.land, live.state) : live.state;
  if (live.land) game?.setState(state);
  if (live.land?.mock) for (const p of Object.values(state.people)) Object.assign(live.state.people[p.name], { doing: p.doing });
  showList();
  showScreens();
  showPanel();
  showNear();
}

document.addEventListener("world", ({ detail }) => {
  const before = live.state, afresh = before && detail.last.events < before.last.events;
  live.state = detail;
  people().forEach((p) => shirt(p.name)); // colours follow the order of birth, the dead included
  if (afresh) {
    live.runs.clear();
    choose(null);
  }
  if (!live.asked || afresh || live.land?.mock && people().some((p) => p.x != null)) loadLand();
  else if (live.land && !live.land.mock && detail.land_version !== live.version && performance.now() - live.loaded > 2000) loadLand(true);
  show();
  if (before && before.hour !== detail.hour) askRecord();
  const steps = people().map((p) => p.moved).join();
  if (steps !== live.steps) { // someone walked, so others may be near now
    Object.assign(live, { steps, sent: "" });
    report();
  }
  if (!before || afresh) listen();
});
