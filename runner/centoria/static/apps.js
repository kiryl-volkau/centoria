// The Apps tab: what inhabitants have running in the yard. Each opens on an origin of its own.
export const showApps = (apps, { h, person, count, none }) => apps.length ? apps.map((a) => h("article", { className: "item" },
  a.state === "stopped" ? h("b", {}, a.name)
    : h("a", { href: "/k/app/" + encodeURIComponent(a.name) + "/", target: "_blank", rel: "noopener" }, a.name),
  " ", h("span", { className: a.state === "down" ? "bad" : "dim" }, a.state),
  h("div", {}, "by ", person(a.owner)),
  h("div", { className: "dim" }, a.address + ", from ",
    h("a", { href: "http://127.0.0.1:8301/" + a.repo.split("/").map(encodeURIComponent).join("/"), target: "_blank", rel: "noopener" }, a.repo),
    ` at ${a.commit.slice(0, 7)}, requests since the yard started: ${count(a.opened)}`))) : none("No apps yet.");
