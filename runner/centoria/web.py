"""HTTP: the inhabitants' services under /api, the World Keeper's page and its data under /k."""
import asyncio
import hashlib
import hmac
import json
import math
import socket
import time
from pathlib import Path

from aiohttp import web

from . import chronicle, gifts, voice
from .machines import EXCHANGE
from .social import SocialError

STATIC = Path(__file__).parent / "static"
COOKIE = "centoria_keeper"
SIGNED_IN = web.AppKey("signed_in", object)  # apps.py asks it who may open apps
SESSION_SECONDS = 30 * 24 * 3600
POST_LIMIT, LETTER_LIMIT, TITLE_LIMIT, DOCUMENT_LIMIT = 1000, 4000, 200, 40000
VISIT_LIMIT, VISITOR_LIMIT = 600, 40
PUBLIC = {"/login", "/static/style.css"}
HEADERS = {
    "Content-Security-Policy": "default-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Cache-Control": "no-cache",
}


def make_app(world, keeper_user: str, keeper_password: str, secret: str) -> web.Application:
    if not (keeper_user and keeper_password and secret):
        raise ValueError("the keeper's user, password and the secret must not be empty")
    store = world.store
    login_lock = asyncio.Lock()

    def sign(text):
        key = "|".join((secret, keeper_user, keeper_password)).encode()
        return hmac.new(key, text.encode("utf-8", "replace"), hashlib.sha256).hexdigest()

    def signed_in(request):
        expires, _, signature = request.cookies.get(COOKIE, "").partition(".")
        return same(signature, sign(expires)) and int(expires) > time.time()

    @web.middleware
    async def guard(request, handler):
        path = request.path
        try:
            if path.startswith("/api/"):
                scheme, _, token = request.headers.get("Authorization", "").partition(" ")
                request["name"] = world.owner(token.strip()) if scheme.lower() == "bearer" and token.strip() else None
                if not request["name"]:
                    raise Refused(401, "no living person holds this key")
            elif from_inside(request):  # the keeper's side is not there for the computers
                raise Refused(404, "not found")
            elif path not in PUBLIC and not signed_in(request):
                if path == "/":
                    raise web.HTTPSeeOther("/login")
                raise Refused(401, "sign in first")
            response = await handler(request)
        except Refused as refused:
            response = web.json_response({"error": refused.text}, status=refused.status)
        except SocialError as error:
            response = web.json_response({"error": str(error)}, status=error.status if error.status in (400, 403, 404, 422) else 502)
        except web.HTTPException as error:
            if error.status < 400:
                error.headers.update(HEADERS)
                raise
            response = web.json_response({"error": error.reason}, status=error.status)
        response.headers.update(HEADERS)
        return response

    # ---- the inhabitants' services

    def happened(name, kind, text, data):
        world.event(kind, name, text, world.state["people"][name]["place"], data)

    def seen(request, kind, text, rows):
        """Keeps what an inhabitant was shown apart from what they did with it."""
        if request.get("name"):
            happened(request["name"], kind, text, {"ids": [r["id"] for r in rows][:50]})

    async def social(request):
        """The social server, with an account for whoever asks; None when the feed lives in this runner."""
        server = getattr(world.machines, "social", None)
        if server and request.get("name"):
            await server.add_person(request["name"])
        return server

    async def network(request):
        server = await social(request)
        if not server:
            raise Refused(404, "the feed has only posts and replies")
        return server, request["name"]

    async def feed(request):
        limit = max(1, min(number(request, "limit", 30), 200))
        name, by, followed = request.get("name"), clean(request.query.get("by", "")), "followed" in request.query
        server = await social(request)
        if server:
            try:
                rows = await server.posts(name, limit, by, followed and bool(name))
            except SocialError:
                if name:
                    raise
                server = None  # the Keeper still sees the runner's own record
        if not server:
            rows = store.rows("select * from posts where ? in ('', lower(author)) order by id desc limit ?",
                              by.lower(), limit)
        seen(request, "browse", f"read the posts of {by}" if by else
             "read the posts of those they follow" if followed else "read the feed", rows)
        return web.json_response(rows)

    async def post(request):
        body = await read(request)
        text, reply_to = words(body, "text", POST_LIMIT), body.get("reply_to")
        if reply_to is not None and not (type(reply_to) is int and 0 < reply_to < 2**63
                                         and store.rows("select id from posts where id = ?", reply_to)):
            raise Refused(404, "there is no such post to reply to")
        name, (day, hour) = request["name"], world.now()
        server = await social(request)
        if server:
            id = await server.post(day, hour, name, text, reply_to)
        else:
            id = store.run("insert into posts(day, hour, author, text, reply_to) values(?,?,?,?,?)",
                           day, hour, name, text, reply_to)
        happened(name, "post", text, {"id": id, "reply_to": reply_to})
        return web.json_response({"id": id})

    async def like(request):
        server, name = await network(request)
        id = (await read(request)).get("id")
        if type(id) is not int or not 0 < id < 2**63:
            raise Refused(400, "id is the number of a post")
        await server.like(name, id)
        happened(name, "like", f"liked post #{id}", {"id": id})
        return web.json_response({"id": id})

    async def follow(request):
        server, name = await network(request)
        body = await read(request)
        on = body.get("on", True) is not False
        other = await server.follow(name, words(body, "name", TITLE_LIMIT), on)
        happened(name, "follow", f"{'followed' if on else 'stopped following'} {other}", {"name": other, "on": on})
        return web.json_response({"name": other})

    async def notices(request):
        server, name = await network(request)
        rows = await server.notices(name)
        happened(name, "browse", "read their notices on the feed", {"ids": [r["post"] for r in rows if r["post"]]})
        return web.json_response(rows)

    async def profile(request):
        server, name = await network(request)
        if request.method == "POST":
            text = words(await read(request), "text", POST_LIMIT)
            await server.describe(name, text)
            happened(name, "profile", text, None)
        found = await server.profile(name, clean(request.query.get("name", "")) or name)
        if request.method == "GET":
            happened(name, "browse", f"read the profile of {found['name']}", {"name": found["name"]})
        return web.json_response(found)

    async def about_feed(request):
        server, name = await network(request)
        text = words(await read(request), "text", POST_LIMIT) if request.method == "POST" else None
        answer = await server.about(name, text)
        if text:
            happened(name, "profile", f"changed what the social server says about itself: {text}", None)
        return web.json_response(answer)

    async def letters(request):
        name = request["name"]
        rows = store.rows("select * from mail where sender = ? or recipient = ? order by id desc", name, name)
        store.run("update mail set unread = 0 where recipient = ? and unread", name)
        for row in rows:
            row["unread"] = bool(row["unread"]) and row["recipient"] == name
        seen(request, "browse", "read their mail", rows)
        return web.json_response(rows)

    async def send(request):
        body = await read(request)
        to, text = words(body, "to", TITLE_LIMIT).strip(), words(body, "text", LETTER_LIMIT)
        recipient = next((n for n in world.state["people"] if n.casefold() == to.casefold()), None)
        if not recipient:
            raise Refused(404, f"nobody named {to} has lived here")
        day, hour = world.now()
        id = store.run("insert into mail(day, hour, sender, recipient, text) values(?,?,?,?,?)",
                       day, hour, request["name"], recipient, text)
        happened(request["name"], "mail", text, {"id": id, "to": recipient})
        return web.json_response({"id": id})

    async def library(request):
        searched = [clean(word) for word in request.query.get("q", "").split()[:20]]
        where = " and ".join(["instr(lower(title || ' ' || text), lower(?))"] * len(searched)) or "1"
        rows = store.rows(f"select * from docs where {where} order by id desc", *searched)
        seen(request, "browse", "searched the library for " + " ".join(searched) if searched else "listed the library", rows)
        return web.json_response([
            {"id": d["id"], "day": d["day"], "author": d["author"], "title": d["title"], "edition": d["edition"],
             "words": len(d["text"].split())} for d in rows])

    async def document(request):
        row = one("docs", request)
        if request.get("name"):
            happened(request["name"], "open", f"opened book {row['id']}: {row['title']} by {row['author']}",
                     {"id": row["id"], "author": row["author"]})
        return web.json_response(row)

    async def publish(request):
        body = await read(request)
        title, text = words(body, "title", TITLE_LIMIT).strip(), words(body, "text", DOCUMENT_LIMIT)
        day, hour = world.now()
        edition = 1 + store.rows("select count(*) n from docs where author = ? and lower(title) = lower(?)",
                                 request["name"], title)[0]["n"]
        id = store.run("insert into docs(day, hour, author, title, text, edition) values(?,?,?,?,?,?)",
                       day, hour, request["name"], title, text, edition)
        happened(request["name"], "publish", f"{title} (edition {edition})", {"id": id, "edition": edition})
        return web.json_response({"id": id, "edition": edition})

    def one(table, request):
        rows = store.rows(f"select * from {table} where id = ?", int(request.match_info["id"]))
        if not rows:
            raise Refused(404, "nothing has that number")
        return rows[0]

    # ---- the Keeper

    async def login_page(request):
        return web.FileResponse(STATIC / "login.html")

    async def login(request):
        form = await request.post()
        async with login_lock:  # one attempt at a time, each wrong one costs a second
            right = same(str(form.get("user", "")), keeper_user) & same(str(form.get("password", "")), keeper_password)
            if not right:
                await asyncio.sleep(1)
        if not right:
            page = (STATIC / "login.html").read_text().replace("<!--error-->", "Wrong username or password.")
            return web.Response(text=page, content_type="text/html", status=401)
        expires = str(int(time.time()) + SESSION_SECONDS)
        response = web.Response(status=303, headers={"Location": "/"})
        response.set_cookie(COOKIE, f"{expires}.{sign(expires)}", max_age=SESSION_SECONDS, httponly=True,
                            samesite="Strict", secure=request.secure)
        return response

    async def logout(request):
        response = web.Response(status=303, headers={"Location": "/login"})
        response.del_cookie(COOKIE)
        return response

    async def page(request):
        return web.FileResponse(STATIC / "index.html")

    def overview():
        state = {k: v for k, v in world.state.items() if k not in ("board", "feet")}
        state["visitor"] = world.visitor
        board = world.state["board"]
        state["hours"] = [board["time"]["first_hour"], board["time"]["hours_per_day"]]
        state["normal_delay"] = board["time"]["day_seconds"] / board["time"]["hours_per_day"]
        state["paid"] = world.mind.paid() if hasattr(world.mind, "paid") else None
        state["models"] = sorted({p["model"] for p in world.state["people"].values() if p["model"]})
        state["people"] = {name: {**{k: v for k, v in p.items() if k not in ("memory", "today")},
                                  "doing": world.posture(p)}
                           for name, p in state["people"].items()}
        state["last"] = {t: store.rows(f"select coalesce(max(id), 0) id from {t}")[0]["id"]
                         for t in ("events", "posts", "mail", "docs")}
        state["said"] = store.rows(
            "select place, actor, text, day, hour, max(id) id from events"
            " where kind = 'say' and id > ? group by place", state["last"]["events"] - 1000)
        return state

    async def land(request):
        return web.json_response(world.land.public(world.state["graves"]))

    async def visitor(request):
        body = await keeper_body(request)
        x, z, present = body.get("x"), body.get("z"), body.get("present", True)
        if not (type(present) is bool and all(type(n) in (int, float) and math.isfinite(n) for n in (x, z))):
            raise Refused(400, "x and z are numbers, present is a boolean")
        world.visitor = {"x": max(0, min(x, world.land.w - 1)), "z": max(0, min(z, world.land.d - 1)), "present": present}
        near = [p["name"] for p in world.living() if present and world.visitor_near(p)]
        return web.json_response({"near": near})

    async def state(request):
        return web.json_response(overview())

    async def events(request):
        kinds = [k for k in request.query.get("kind", "").split(",") if k]
        rows = store.events(number(request, "after", 0), request.query.get("actor"), kinds,
                            max(1, min(number(request, "limit", 200), 500)))
        return web.json_response(unpack(rows))

    closing = asyncio.Event()

    async def stream(request):
        """The log as it is written, as server-sent events. A browser that reconnects names the last one it saw."""
        seen_last = request.headers.get("Last-Event-ID", "")
        after = int(seen_last) if seen_last.isdecimal() and len(seen_last) <= 18 else number(request, "after", 0)
        after = min(after, store.rows("select coalesce(max(id), 0) id from events")[0]["id"])
        response = web.StreamResponse(headers={**HEADERS, "Content-Type": "text/event-stream"})
        await response.prepare(request)
        quiet = 0
        try:
            await response.write(b"retry: 2000\n\n")
            while not closing.is_set():
                rows = unpack(store.events(after, limit=500))
                for row in rows:
                    after = row["id"]
                    await response.write(f"id: {after}\ndata: {json.dumps(row)}\n\n".encode())
                quiet = 0 if rows else quiet + 1
                if quiet and quiet % 40 == 0:  # a dead connection is noticed only by writing to it
                    await response.write(b": still here\n\n")
                await asyncio.sleep(0.3)
        except ConnectionError:
            pass
        return response

    async def close_streams(app):
        closing.set()

    async def speak(request):
        """GET /k/voice?name=NAME&text=TEXT: the words in that person's own voice, a WAV."""
        name, text = request.query.get("name", ""), clean(request.query.get("text", ""))
        someone = world.state["people"].get(name)
        if not someone or not text.strip():
            raise Refused(404 if text.strip() else 400, "a voice needs the name of a person and a text")
        path = await voice.spoken(f"/data/{world.id}/voice", name, voice.stage(someone, world.state["board"]["life"]), text)
        if not path:
            raise Refused(503, "the voice service does not answer")
        return web.FileResponse(path)

    async def person(request):
        name = request.match_info["name"]
        if name not in world.state["people"]:
            raise Refused(404, "nobody of that name")
        return web.json_response({
            "person": world.state["people"][name],
            "turns": store.rows("select id, day, hour, model, ms, tokens_in, tokens_out from turns"
                                " where actor = ? order by id desc limit 30", name),
            "runs": unpack(store.events(actor=name, kinds=["run"], limit=30))[::-1]})

    async def turn(request):
        row = one("turns", request)
        return web.json_response({**row, "messages": json.loads(row["messages"])})

    async def all_mail(request):
        return web.json_response(store.rows("select * from mail order by id desc limit 300"))

    async def repos(request):
        try:
            return web.json_response(await world.machines.repos())
        except Exception as error:
            raise Refused(502, f"the hub did not answer: {error}")

    async def days(request):
        return web.json_response([{"day": d["day"], **json.loads(d["stats"])}
                                  for d in store.rows("select * from days order by day")])

    async def keeper_body(request):
        if request.content_type != "application/json":  # keeps other sites' forms out
            raise Refused(415, "send application/json")
        return await read(request)

    async def control(request):
        body = await keeper_body(request)
        paused, delay, step = body.get("paused"), body.get("delay"), body.get("step", False)
        if not (type(paused) in (bool, type(None)) and type(step) is bool and (
                delay is None or type(delay) in (int, float) and math.isfinite(delay) and 0 <= delay <= 3600)):
            raise Refused(400, "paused and step are booleans, delay is 0 to 3600 seconds")
        world.control(paused=paused, delay=delay, step=step)
        return web.json_response(overview())

    async def visit(request):
        body = await keeper_body(request)
        place = words(body, "place", TITLE_LIMIT) if body.get("place") not in (None, "") else ""
        text = words(body, "text", VISIT_LIMIT)
        name = words(body, "name", VISITOR_LIMIT) if body.get("name") not in (None, "") else "Visitor"
        try:
            return web.json_response(await world.visit(name, place, text))
        except ValueError as error:
            raise Refused(400, str(error))

    app = web.Application(middlewares=[guard])
    app.on_shutdown.append(close_streams)
    app[SIGNED_IN] = signed_in
    app.add_routes([
        web.get("/api/feed", feed), web.post("/api/feed", post),
        web.post("/api/feed/like", like), web.post("/api/feed/follow", follow), web.get("/api/feed/notices", notices),
        web.get("/api/feed/profile", profile), web.post("/api/feed/profile", profile),
        web.get("/api/feed/about", about_feed), web.post("/api/feed/about", about_feed),
        web.get("/api/mail", letters), web.post("/api/mail", send),
        web.get("/api/library", library), web.post("/api/library", publish),
        web.get(r"/api/library/{id:[0-9]{1,18}}", document),
        web.get("/login", login_page), web.post("/login", login), web.post("/logout", logout),
        web.get("/", page),
        web.get("/k/land", land), web.post("/k/visitor", visitor), web.get("/k/state", state), web.get("/k/events", events), web.get("/k/stream", stream), web.get("/k/people/{name}", person), web.get("/k/voice", speak),
        web.get(r"/k/turns/{id:[0-9]{1,18}}", turn), web.get("/k/feed", feed), web.get("/k/mail", all_mail),
        web.get("/k/library", library), web.get(r"/k/library/{id:[0-9]{1,18}}", document),
        web.get("/k/repos", repos), web.get("/k/days", days), web.post("/k/control", control),
        web.post("/k/visit", visit),
        web.static("/static", STATIC),
    ])
    chronicle.install(app, world, keeper_user)
    gifts.install(app, world)
    return app


def from_inside(request):
    """Whether a request came over the closed network, where the computers are."""
    if request.url.host == EXCHANGE:
        return True
    try:
        return request.transport.get_extra_info("sockname")[0] == socket.gethostbyname(EXCHANGE)
    except (OSError, AttributeError, TypeError):
        return False


class Refused(Exception):
    def __init__(self, status, text):
        self.status, self.text = status, text


def same(a, b):
    return hmac.compare_digest(a.encode("utf-8", "replace"), b.encode("utf-8", "replace"))


def clean(text):
    return text.encode("utf-8", "replace").decode()


def number(request, key, default):
    text = request.query.get(key, "")
    if not text:
        return default
    if not (text.isascii() and text.isdecimal() and len(text) <= 18):
        raise Refused(400, f"{key} is a whole number")
    return int(text)


async def read(request):
    try:
        body = await request.json()
    except (ValueError, RecursionError):
        body = None
    if not isinstance(body, dict):
        raise Refused(400, "what was sent cannot be read")
    return body


def words(body, key, limit):
    text = body.get(key)
    if not isinstance(text, str) or not text.strip():
        raise Refused(400, f"{key} is missing or empty")
    if len(text) > limit:
        raise Refused(400, f"{key} holds at most {limit} characters, this one has {len(text)}")
    return clean(text)


def unpack(events):
    return [{**e, "data": json.loads(e["data"]) if e["data"] else None} for e in events]
