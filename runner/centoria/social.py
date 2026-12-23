"""The settlement's social network: a GoToSocial server on the closed network.

People reach it through the runner's /api/feed. The server holds the accounts, posts, follows and likes; the
runner's table "posts" gives every post a short number and the world's own day and hour.
"""
import asyncio
import html
import re
import secrets
from urllib.parse import parse_qs, quote, urlsplit

import aiohttp
from aiohttp import web

from .machines import MAIL

IMAGE = "superseriousbusiness/gotosocial:0.22.6"
BASE = "http://social:8080"
OOB = "urn:ietf:wg:oauth:2.0:oob"
SCOPES = "read write admin"
ENV = {
    "GTS_HOST": "social:8080",
    "GTS_PROTOCOL": "http",
    "GTS_PORT": "8080",
    "GTS_DB_TYPE": "sqlite",
    "GTS_DB_ADDRESS": "/gotosocial/storage/sqlite.db",
    "GTS_STORAGE_LOCAL_BASE_PATH": "/gotosocial/storage/files",
    "GTS_WAZERO_COMPILATION_CACHE": "/gotosocial/storage/.wazero",
    "GTS_LETSENCRYPT_ENABLED": "false",
    "GTS_ACCOUNTS_REGISTRATION_OPEN": "false",
    "GTS_INSTANCE_FEDERATION_MODE": "allowlist",
    "GTS_ADVANCED_RATE_LIMIT_REQUESTS": "0",
    "GTS_ADVANCED_THROTTLING_MULTIPLIER": "0",
    "GTS_LOG_LEVEL": "error",
}
# The server's own pages explain a wider network of servers that nobody here can reach, and show the clock of the machine
# underneath. They are rewritten before the server starts; doing it again changes nothing.
START = r"""
cd /gotosocial/web/template
printf '' >index_what_is_this.tmpl
printf '' >index_register.tmpl
cat >index.tmpl <<'EOF'
{{- with . }}
<main class="about">
    <section class="about-section" role="region" aria-labelledby="about">
        <h3 id="about">About {{ .instance.Title -}}</h3>
        <div class="about-section-contents">
            {{- if .instance.ShortDescription }}
            {{ .instance.ShortDescription | noescape }}
            {{- else }}
            <p>Nothing has been written here yet.</p>
            {{- end }}
            {{- if .showAcctDir }}
            <p><a href="/directory">The people here</a></p>
            {{- end }}
        </div>
    </section>
</main>
{{- end }}
EOF
cat >about.tmpl <<'EOF'
{{- with . }}
<main class="about">
    <section class="about-section" role="region" aria-labelledby="about">
        <h3 id="about">About {{ .instance.Title -}}</h3>
        <div class="about-section-contents">
            {{- if .instance.Description }}
            {{ .instance.Description | noescape }}
            {{- else }}
            <p>Nothing has been written here yet.</p>
            {{- end }}
        </div>
    </section>
</main>
{{- end }}
EOF
cat >page_footer.tmpl <<'EOF'
{{- with . }}
<nav>
    <ul class="nodot">
        <li id="about"><a href="/about" class="nounderline">About {{ .instance.Title }}</a></li>
        {{- if .showAcctDir }}
        <li id="directory"><a href="/directory" class="nounderline">The people here</a></li>
        {{- end }}
    </ul>
</nav>
{{- end }}
EOF
sed -i 's/ - GoToSocial$//' page.tmpl
sed -i 's/; peered with {{ template "strapInstances" . }}//; s/Instance Logo/The feed/' page_header.tmpl
sed -i "s/This GoToSocial user hasn't written a bio yet!/Nothing written about themselves./; /joineddt/d; /joineddd/d" profile_about_user.tmpl
sed -i 's/ datetime="{{- .CreatedAt -}}">{{- .CreatedAt | timestampPrecise -}}/>The whole thread/' status_info.tmpl
sed -i 's/, {{ .CreatedAt | timestampPrecise }} (server time)//' status_attributes.tmpl
sed -i "s/Hello cherished visitor! Here's a list of accounts on this instance.*recent post):/Those who have an account, the last to post first:/; s/Account Directory/The people here/" directory.tmpl
cd /gotosocial
exec ./gotosocial server start
"""
CREATE = f"""
set -e
./gotosocial admin account create --username "$U" --email "$U@{MAIL}" --password "$P"
[ -z "$ADMIN" ] || ./gotosocial admin account promote --username "$U"
"""
CHANGE = './gotosocial admin account password --username "$U" --password "$P"'


class SocialError(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status = status


def plain(content):
    """The text of a post or profile, which the server keeps as HTML."""
    content = re.sub(r"<br\s*/?>|</p>\s*<p>", "\n", content or "")
    return html.unescape(re.sub(r"<[^>]+>", "", content)).strip()


class Social:
    def __init__(self, machines, store, board):
        self.machines, self.store = machines, store
        homes = {p["id"] for p in board["places"] if p.get("keeps_feed")}
        self.admins = {i["name"] for i in board["inhabitants"] if i["home"] in homes}
        self.title = board["name"]
        # {"app": ..., "people": {name: {login, password, token, id}}}
        self.state = store.load("social", {"app": None, "people": {}})
        store.db.execute("create table if not exists feed_refs (post integer primary key, status text unique)")
        self.lock = asyncio.Lock()  # accounts are made one at a time: the command writes to the server's database

    @classmethod
    async def start(cls, machines, store, board, log=print):
        """The running server, or None: then the feed lives in the runner's own table."""
        try:
            social = cls(machines, store, board)
            await social.up()
            log("the social server is up")
            return social
        except Exception as e:
            log(f"the social server did not start, the feed stays in the runner: {e}")

    async def join(self, name):
        """Someone was born. An account that cannot be made now is made when they first use the feed."""
        try:
            await self.add_person(name)
        except Exception as e:
            self.machines.log(f"no feed account for {name} yet: {e}")

    def save(self):
        self.store.save("social", self.state)

    async def call(self, method, path, name=None, body=None, params=None):
        """Call the server's API as a person."""
        headers = {"Authorization": "Bearer " + self.state["people"][name]["token"]} if name else {}
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30)) as s:
                async with s.request(method, BASE + path, json=body, params=params, headers=headers) as r:
                    answer = await r.json(content_type=None)
                    if r.status >= 400:
                        text = answer.get("error") if isinstance(answer, dict) else None
                        raise SocialError(r.status, text or r.reason)
                    return answer
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as e:
            raise SocialError(502, f"the social server did not answer: {e or type(e).__name__}")

    # ---- the server and its accounts

    async def up(self):
        env = [arg for k, v in ENV.items() for arg in ("-e", f"{k}={v}")]
        await self.machines._start("social", "/gotosocial/storage", *env, "--entrypoint", "sh", IMAGE, "-c", START)
        for _ in range(120):
            try:
                await self.call("GET", "/api/v1/instance")
                break
            except SocialError:
                await asyncio.sleep(1)
        else:
            raise RuntimeError(f"no answer; see: docker logs {self.machines.container('social')}")
        if not self.state["app"]:
            app = await self.call("POST", "/api/v1/apps", body={
                "client_name": "feed", "redirect_uris": OOB, "scopes": SCOPES})
            self.state["app"] = {k: app[k] for k in ("client_id", "client_secret")}
            self.save()

    async def add_person(self, name):
        async with self.lock:
            person = self.state["people"].get(name)
            if person and person.get("token"):
                return
            login = name.lower().replace("-", "_")
            if not person:
                person = {"login": login, "password": secrets.token_urlsafe(24) + "aA1!", "token": None, "id": None}
                self.state["people"][name] = person
                self.save()  # before the account exists, so that its password is never lost
            await self._account(person, name in self.admins)
            person["token"] = await self._sign_in(person)
            me = await self.call("GET", "/api/v1/accounts/verify_credentials", name)
            person["id"] = me["id"]
            await self.call("PATCH", "/api/v1/accounts/update_credentials", name,
                            {"display_name": name, "locked": False, "discoverable": True})
            self.save()
            if name in self.admins and not self.state.get("titled"):
                await self.call("PATCH", "/api/v1/instance", name, {"title": self.title})
                self.state["titled"] = True
                self.save()

    async def _account(self, person, admin):
        from .machines import DockerError, docker
        env = {"U": person["login"], "P": person["password"], "ADMIN": "1" if admin else ""}
        args = ("exec", "-e", "U", "-e", "P", "-e", "ADMIN", self.machines.container("social"), "sh", "-c")
        try:
            await docker(*args, CREATE, env=env)
        except DockerError:  # it exists already
            await docker(*args, CHANGE, env=env)

    async def _sign_in(self, person):
        """The server gives tokens only through its sign-in pages, so this walks through them."""
        app = self.state["app"]
        jar = aiohttp.CookieJar(unsafe=True)
        async with aiohttp.ClientSession(BASE, cookie_jar=jar, timeout=aiohttp.ClientTimeout(total=30)) as s:
            async with s.get("/oauth/authorize", params={"client_id": app["client_id"], "redirect_uri": OOB,
                                                         "response_type": "code", "scope": SCOPES}) as r:
                await r.read()
            async with s.post("/auth/sign_in", data={"username": f"{person['login']}@{MAIL}",
                                                     "password": person["password"]}) as r:
                await r.read()
            async with s.post("/oauth/authorize", allow_redirects=False) as r:
                code = parse_qs(urlsplit(r.headers.get("Location", "")).query).get("code")
                if not code:
                    raise SocialError(502, f"no sign-in for {person['login']}: {r.status} {(await r.text())[-300:]}")
            async with s.post("/oauth/token", json={**app, "redirect_uri": OOB, "code": code[0], "scope": SCOPES,
                                                    "grant_type": "authorization_code"}) as r:
                answer = await r.json(content_type=None)
                if r.status != 200:
                    raise SocialError(502, f"no token for {person['login']}: {answer}")
                return answer["access_token"]

    # ---- what people do there

    def name_of(self, account):
        return next((n for n, p in self.state["people"].items() if p["id"] == account["id"]), account["username"])

    def _status(self, post):
        found = self.store.rows("select status from feed_refs where post = ?", post)
        if not found:
            raise SocialError(404, "there is no such post")
        return found[0]["status"]

    def _account_of(self, name):
        """The person of that name, however it is written, and the id of their account."""
        for known, person in self.state["people"].items():
            if known.casefold() == name.strip().lstrip("@").casefold() and person["id"]:
                return known, person["id"]
        raise SocialError(404, f"nobody named {name} has an account")

    async def post(self, day, hour, name, text, reply_to=None):
        body = {"status": text, "visibility": "public", "content_type": "text/plain"}
        if reply_to is not None:
            body["in_reply_to_id"] = self._status(reply_to)
            to = self.store.rows("select author from posts where id = ?", reply_to)[0]["author"]
            login = self.state["people"].get(to, {}).get("login")
            if login and to != name and f"@{login}" not in text.lower():
                body["status"] = f"@{login} {text}"  # the server tells a person of a reply only when it names them
        made = await self.call("POST", "/api/v1/statuses", name, body)
        id = self.store.run("insert into posts(day, hour, author, text, reply_to) values(?,?,?,?,?)",
                            day, hour, name, text, reply_to)
        self.store.run("insert into feed_refs(post, status) values(?,?)", id, made["id"])
        return id

    async def posts(self, name=None, limit=30, by=None, followed=False):
        """Posts, newest first, with what the server knows of them. A post it no longer has is left out."""
        if followed:
            home = await self.call("GET", "/api/v1/timelines/home", name, params={"limit": str(min(limit, 40))})
            marks = ",".join("?" * len(home))
            rows = self.store.rows("select p.*, r.status from posts p join feed_refs r on r.post = p.id"
                                   f" where r.status in ({marks}) order by p.id desc", *(s["id"] for s in home))
        else:
            where, args = ("where p.author = ?", [self._account_of(by)[0]]) if by else ("", [])
            rows = self.store.rows("select p.*, r.status from posts p left join feed_refs r on r.post = p.id"
                                   f" {where} order by p.id desc limit ?", *args, limit)
        reader = name or next((n for n, p in self.state["people"].items() if p["token"]), None)
        refs, known = [r["status"] for r in rows if r["status"]], {}
        for i in range(0, len(refs), 20):
            for s in await self.call("GET", "/api/v1/statuses", reader, params=[("id[]", x) for x in refs[i:i + 20]]):
                known[s["id"]] = s
        shown = []
        for row in rows:
            ref = row.pop("status")
            if ref and ref not in known:
                continue
            s = known.get(ref, {})
            shown.append({**row, "likes": s.get("favourites_count", 0), "replies": s.get("replies_count", 0)})
        return shown

    async def like(self, name, post):
        await self.call("POST", f"/api/v1/statuses/{self._status(post)}/favourite", name)

    async def follow(self, name, other, on=True):
        known, id = self._account_of(other)
        if known == name:
            raise SocialError(400, "an account cannot follow itself")
        await self.call("POST", f"/api/v1/accounts/{id}/{'follow' if on else 'unfollow'}", name)
        return known

    async def profile(self, name, other):
        known, id = self._account_of(other)
        account, followers, following = await asyncio.gather(
            self.call("GET", f"/api/v1/accounts/{id}", name),
            self.call("GET", f"/api/v1/accounts/{id}/followers", name, params={"limit": "80"}),
            self.call("GET", f"/api/v1/accounts/{id}/following", name, params={"limit": "80"}))
        return {"name": known, "about": plain(account["note"]), "posts": account["statuses_count"],
                "followers": [self.name_of(a) for a in followers], "following": [self.name_of(a) for a in following],
                "admin": known in self.admins, "page": f"{BASE}/@{account['username']}"}

    async def describe(self, name, text):
        await self.call("PATCH", "/api/v1/accounts/update_credentials", name, {"note": text})

    async def notices(self, name):
        found = []
        for n in await self.call("GET", "/api/v1/notifications", name, params={"limit": "20"}):
            status, post = n.get("status"), None
            if status:
                ref = self.store.rows("select post from feed_refs where status = ?", status["id"])
                post = ref[0]["post"] if ref else None
            found.append({"kind": n["type"], "from": self.name_of(n["account"]), "post": post,
                          "text": plain(status["content"]) if status else ""})
        return found

    async def about(self, name, text=None):
        """What the server says about itself. It lets only its administrators change that."""
        if text is not None:
            await self.call("PATCH", "/api/v1/instance", name, {"short_description": text, "description": text})
        i = await self.call("GET", "/api/v1/instance")
        return {"title": i["title"], "about": plain(i["short_description"]), "admins": sorted(self.admins)}

    # ---- its pages, for the keeper's browser

    def site(self):
        """The server's own web pages. Their links name the server as the closed network knows it, so they are
        rewritten to the address the browser used."""
        async def front(request):
            esc = html.escape
            people = "".join(f'<li><a href="/@{quote(p["login"])}">{esc(n)}</a></li>'
                             for n, p in self.state["people"].items() if p["id"])
            rows = self.store.rows("select p.*, r.status from posts p join feed_refs r on r.post = p.id"
                                   " order by p.id desc limit 50")
            posts = "".join(
                f'<article><a href="/@{quote(self.state["people"][p["author"]]["login"])}/statuses/{p["status"]}">'
                f'{esc(p["author"])}, day {p["day"]} {p["hour"]:02d}:00</a><p>{esc(p["text"])}</p></article>'
                for p in rows if p["author"] in self.state["people"])
            title = esc(self.title)
            return web.Response(content_type="text/html", text=(
                f'<!doctype html><html lang="en"><meta charset="utf-8"><title>{title}</title>'
                '<meta name="viewport" content="width=device-width, initial-scale=1"><style>'
                'body{font:16px/1.5 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem;color-scheme:light dark}'
                'ul{display:flex;flex-wrap:wrap;gap:.3rem 1rem;list-style:none;padding:0}'
                'article{border-top:1px solid #8886;padding:.7rem 0}p{margin:.2rem 0;white-space:pre-wrap}</style>'
                f'<h1>{title}</h1><p><a href="/about">About this server</a></p><ul>{people}</ul>'
                f'{posts or "<p>No posts yet.</p>"}</html>'))

        async def relay(request):
            here = f"http://{request.host}"
            headers = {k: v for k, v in request.headers.items()
                       if k.lower() not in ("host", "accept-encoding", "connection", "content-length", "origin")}
            if "Origin" in request.headers:
                headers["Origin"] = BASE
            try:
                async with aiohttp.ClientSession(cookie_jar=aiohttp.DummyCookieJar(),
                                                 timeout=aiohttp.ClientTimeout(total=30)) as s:
                    async with s.request(request.method, BASE + request.raw_path, headers=headers,
                                         data=await request.read() or None, allow_redirects=False) as r:
                        body = await r.read()
                        if r.content_type in ("text/html", "application/json"):
                            body = body.replace(BASE.encode(), html.escape(here).encode())
                        response = web.Response(status=r.status, body=body)
                        for k, v in r.headers.items():
                            if k.lower() not in ("content-length", "content-encoding", "transfer-encoding",
                                                 "connection", "content-type", "date", "server"):
                                response.headers.add(k, v.replace(BASE, here))
                        if "Content-Type" in r.headers:
                            response.headers["Content-Type"] = r.headers["Content-Type"]
                        return response
            except (aiohttp.ClientError, asyncio.TimeoutError):
                return web.Response(status=502, text="The social server did not answer.")

        app = web.Application()
        app.router.add_get("/", front)
        app.router.add_route("*", "/{path:.*}", relay)
        return app
