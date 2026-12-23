"""HTTP: the inhabitants' services under /api, the World Keeper's page and its data under /k."""
import asyncio
import hashlib
import hmac
import json
import math
import time
from pathlib import Path

from aiohttp import web

STATIC = Path(__file__).parent / "static"
COOKIE = "centoria_keeper"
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
                    raise Refused(401, "no living person owns this token")
            elif request.url.host == "world":  # the name inhabitants reach this server by
                raise Refused(404, "not found")
            elif path not in PUBLIC and not signed_in(request):
                if path == "/":
                    raise web.HTTPSeeOther("/login")
                raise Refused(401, "sign in first")
            response = await handler(request)
        except Refused as refused:
            response = web.json_response({"error": refused.text}, status=refused.status)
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

    async def feed(request):
        limit = max(1, min(number(request, "limit", 30), 200))
        rows = store.rows("select * from posts order by id desc limit ?", limit)
        seen(request, "browse", "read the feed", rows)
        return web.json_response(rows)

    async def post(request):
        body = await read(request)
        text, reply_to = words(body, "text", POST_LIMIT), body.get("reply_to")
        if reply_to is not None and not (type(reply_to) is int and 0 < reply_to < 2**63
                                         and store.rows("select id from posts where id = ?", reply_to)):
            raise Refused(404, "there is no such post to reply to")
        day, hour = world.now()
        id = store.run("insert into posts(day, hour, author, text, reply_to) values(?,?,?,?,?)",
                       day, hour, request["name"], text, reply_to)
        happened(request["name"], "post", text, {"id": id, "reply_to": reply_to})
        return web.json_response({"id": id})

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
        state = {k: v for k, v in world.state.items() if k != "board"}
        board = world.state["board"]
        state["normal_delay"] = board["time"]["day_seconds"] / board["time"]["hours_per_day"]
        state["models"] = sorted({p["model"] for p in world.state["people"].values()})
        state["people"] = {name: {k: v for k, v in p.items() if k not in ("memory", "today")}
                           for name, p in state["people"].items()}
        state["last"] = {t: store.rows(f"select coalesce(max(id), 0) id from {t}")[0]["id"]
                         for t in ("events", "posts", "mail", "docs")}
        state["said"] = store.rows(
            "select place, actor, text, day, hour, max(id) id from events"
            " where kind = 'say' and id > ? group by place", state["last"]["events"] - 1000)
        return state

    async def state(request):
        return web.json_response(overview())

    async def events(request):
        kinds = [k for k in request.query.get("kind", "").split(",") if k]
        rows = store.events(number(request, "after", 0), request.query.get("actor"), kinds,
                            max(1, min(number(request, "limit", 200), 500)))
        return web.json_response(unpack(rows))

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
        place, text = words(body, "place", TITLE_LIMIT), words(body, "text", VISIT_LIMIT)
        name = words(body, "name", VISITOR_LIMIT) if body.get("name") not in (None, "") else "Visitor"
        try:
            return web.json_response(await world.visit(name, place, text))
        except ValueError as error:
            raise Refused(400, str(error))

    app = web.Application(middlewares=[guard])
    app.add_routes([
        web.get("/api/feed", feed), web.post("/api/feed", post),
        web.get("/api/mail", letters), web.post("/api/mail", send),
        web.get("/api/library", library), web.post("/api/library", publish),
        web.get(r"/api/library/{id:[0-9]{1,18}}", document),
        web.get("/login", login_page), web.post("/login", login), web.post("/logout", logout),
        web.get("/", page),
        web.get("/k/state", state), web.get("/k/events", events), web.get("/k/people/{name}", person),
        web.get(r"/k/turns/{id:[0-9]{1,18}}", turn), web.get("/k/feed", feed), web.get("/k/mail", all_mail),
        web.get("/k/library", library), web.get(r"/k/library/{id:[0-9]{1,18}}", document),
        web.get("/k/repos", repos), web.get("/k/days", days), web.post("/k/control", control),
        web.post("/k/visit", visit),
        web.static("/static", STATIC),
    ])
    return app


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
        raise Refused(400, "the body is a JSON object")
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
