// Gifts and ranks for the Keeper: every gift, the hidden ones marked, how the ranks are spread, and The Asking,
// a question someone has put to the Keeper, in a card of its own so that nothing repaints what is being typed.
const RANKS = ["copper", "bronze", "silver", "gold", "first light"];
let world = null;
const cards = new Map(); // question number: its card

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const shelf = make("div", { className: "askings", hidden: true });
document.body.append(shelf);

function card(asked) {
  const text = make("textarea", { rows: 3, maxLength: 600, placeholder: "Your answer. Only " + asked.who + " will hear it." });
  const answer = make("button", { type: "submit" }, "Answer"), silence = make("button", { type: "button" }, "Keep the silence");
  const trouble = make("p", { className: "bad" });
  async function send(body) {
    answer.disabled = silence.disabled = true;
    trouble.textContent = "";
    try {
      const response = await fetch("/k/asking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: asked.id, ...body }) });
      if (!response.ok) throw new Error((await response.json()).error);
      drop(asked.id);
    } catch (error) {
      trouble.textContent = error.message;
      answer.disabled = silence.disabled = false;
    }
  }
  const form = make("form", {}, make("h3", {}, asked.who + " asks the Keeper"),
    make("p", { className: "dim" }, "Day " + asked.day + ", " + String(asked.hour).padStart(2, "0") + ":00, at " + asked.years + " years. The one question of a life."),
    make("blockquote", {}, asked.question), text, make("div", {}, answer, silence), trouble);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (text.value.trim()) send({ text: text.value.trim() });
  });
  silence.addEventListener("click", () => send({ silence: true }));
  form.addEventListener("keydown", (event) => event.stopPropagation()); // the game listens for keys too
  return form;
}

function drop(id) {
  cards.get(id)?.remove();
  cards.delete(id);
  shelf.hidden = !cards.size;
}

document.addEventListener("world", ({ detail }) => {
  if (world && detail.perf?.started !== world.perf?.started) [...cards.keys()].forEach(drop); // another world
  world = detail;
  const open = (world.askings || []).filter((a) => a.state === "open" && world.people[a.who]?.alive);
  for (const id of [...cards.keys()]) if (!open.some((a) => a.id === id)) drop(id);
  for (const asked of open) if (!cards.has(asked.id)) {
    cards.set(asked.id, card(asked));
    shelf.append(cards.get(asked.id));
  }
  shelf.hidden = !cards.size;
});

const known = (g) => g.shown ? "known since they were " + (g.when?.years ?? "?") : "hidden";

// One line for each gift of a person, for their page.
export const giftLines = (p) => (p.gifts || []).map((g) => g.name + ", " + g.rank + " (" + known(g) + ")");

export function giftsSection({ h, person, section }) {
  const people = Object.values(world?.people || {}).filter((p) => p.gifts?.length);
  const all = people.flatMap((p) => p.gifts.map((g) => ({ ...g, who: p.name, alive: p.alive })));
  const askings = (world?.askings || []).filter((a) => a.state !== "open");
  return all.length ? [
    section("Gifts", [
      h("p", {}, RANKS.map((r) => r + " " + all.filter((g) => g.rank === r).length).join(", ")),
      h("ul", { className: "lines" }, all.toSorted((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank)).map((g) => h("li", {},
        person(g.who), g.alive ? " " : " † ", h("b", {}, g.name), ", " + g.rank + " ", h("span", { className: "dim" }, known(g))))),
    ]),
    askings.length > 0 && section("Questions to the Keeper", h("ul", { className: "lines" }, askings.map((a) => h("li", {},
      person(a.who), " " + a.question + " ", h("span", { className: "dim" }, a.answer ? "You answered: " + a.answer : "You kept the silence."))))),
  ] : [];
}
