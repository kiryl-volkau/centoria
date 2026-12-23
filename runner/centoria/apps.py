"""The yard: the machine that keeps inhabitants' apps running. The program on it is computer/bin/yard;
this is the world's side of it: who may deploy, what is recorded, and the Keeper's way in."""
import asyncio
import json
import os
import re
import socket

import aiohttp
from aiohttp import web

from . import machines
from .web import COOKIE, SIGNED_IN, Refused, from_inside, read

HOST_PORT = int(os.environ.get("APPS_PORT", 8303))  # where the Keeper's browser finds the apps
ARCHIVE_LIMIT = 30 << 20
FOUNDERS_APP = "noticeboard"
# Apps have an origin of their own, away from the Keeper's page, and reach nothing beyond it.
APP_HEADERS = {
    "Content-Security-Policy": "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; form-action 'self';"
                               " base-uri 'self'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Cache-Control": "no-cache",
}
DROPPED = {"connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade", "host", "content-length",
           "accept-encoding"}


class Yard:
    def __init__(self, world):
        self.world, self.machines = world, world.machines
        self.lock = asyncio.Lock()

    # ---- the machine

    async def up(self):
        await self.machines._computer(
            "yard", "/srv/yard", "--memory", "1g", "--memory-swap", "1g", "--cpus", "2", "--pids-limit", "512",
            "--security-opt", "no-new-privileges", machines.COMPUTER_IMAGE, "python3", f"{machines.TOOLS}/yard")
        for _ in range(40):
            try:
                there = await self.apps()
                break
            except (aiohttp.ClientError, asyncio.TimeoutError):
                await asyncio.sleep(0.5)
        else:
            raise RuntimeError(f"the yard does not answer; see: docker logs {self.machines.container('yard')}")
        source = machines.ROOT / "founders" / FOUNDERS_APP
        await self.machines._seed(FOUNDERS_APP, "A board anyone can pin a notice to", {
            str(f.relative_to(source)): f.read_text() for f in sorted(source.rglob("*"))
            if f.is_file() and "__pycache__" not in f.parts})
        if not any(a["name"] == FOUNDERS_APP for a in there):
            await self.install(None, f"{machines.ORG}/{FOUNDERS_APP}", FOUNDERS_APP)

    async def ask(self, op, data=b"", **what):
        _, out = await machines.docker("exec", "-i", self.machines.container("yard"), "python3", f"{machines.TOOLS}/yard", "ctl",
                                       stdin=json.dumps({"op": op, **what}).encode() + b"\n" + data, timeout=60)
        answer = json.loads(out)
        if "error" in answer:
            raise Refused(409, answer["error"])
        return answer

    async def apps(self):
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as s:
            async with s.get("http://yard/.apps") as r:
                return sorted(await r.json(), key=lambda a: a["name"])

    async def find(self, name):
        app = next((a for a in await self.apps() if a["name"] == name), None)
        if not app:
            raise Refused(404, f"there is no app named {name}")
        return app

    # ---- deploying

    async def repo(self, full_name, token):
        if not re.fullmatch(r"[\w-][\w.-]*/[\w-][\w.-]*", full_name, re.A):
            raise Refused(400, f"not in the form OWNER/REPO: {full_name}")
        status, repo = await self.machines.hub("GET", f"/repos/{full_name}", auth=token, ok=(403, 404))
        if status != 200:
            raise Refused(404, f"the hub has no repository {full_name}")
        return repo

    async def may_change(self, person, token, app):
        """An app's owner may, and whoever can push to the repository it came from."""
        if person == app["owner"]:
            return True
        try:
            return (await self.repo(app["repo"], token))["permissions"]["push"]
        except Refused:
            return False

    async def install(self, person, repo_name, name):
        """Deploy a repository for a person, or for the founders when person is None."""
        async with self.lock:
            token = await self.machines._hub_token(person.lower()) if person else None
            repo = await self.repo(repo_name, token)
            name = re.sub(r"[^a-z0-9-]+", "-", (name or repo["name"]).lower()).strip("-")[:31]
            if not name:
                raise Refused(400, "an app's name has letters or digits")
            there = next((a for a in await self.apps() if a["name"] == name), None)
            if there and person and not await self.may_change(person, token, there):
                raise Refused(403, f"the name {name} belongs to an app of {there['owner']}")
            if repo["empty"]:
                raise Refused(409, f"{repo['full_name']} is empty: it has no commits")
            _, commits = await self.machines.hub(
                "GET", f"/repos/{repo['full_name']}/commits?limit=1&stat=false&files=false", auth=token)
            commit = commits[0]["sha"]
            app = await self.ask("deploy", await self.archive(repo["full_name"], commit, token), name=name,
                                 repo=repo["full_name"], commit=commit, owner=person or repo["owner"]["login"])
        self.event("deploy", person, f"deployed {app['repo']} as {name}: {app['state']}",
                   {"name": name, "repo": app["repo"], "commit": commit, "address": app["address"], "state": app["state"]})
        return app

    async def archive(self, full_name, commit, token):
        headers = {"Authorization": f"token {token}"} if token else None
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30)) as s:
            async with s.get(f"http://hub:3000/api/v1/repos/{full_name}/archive/{commit}.tar.gz", headers=headers,
                             auth=None if token else self.machines.keeper) as r:
                if r.status != 200:
                    raise Refused(502, f"the hub did not hand over {full_name} ({r.status})")
                data = bytearray()
                async for chunk in r.content.iter_chunked(65536):
                    data += chunk
                    if len(data) > ARCHIVE_LIMIT:
                        raise Refused(413, "the repository is too large for the yard")
                return bytes(data)

    async def stop(self, person, name):
        async with self.lock:
            app = await self.find(name)
            if person != app["owner"] and not await self.may_change(
                    person, await self.machines._hub_token(person.lower()), app):
                raise Refused(403, f"{name} belongs to {app['owner']}")
            await self.ask("stop", name=name)
        self.event("app", person, f"stopped {name}", {"name": name, "state": "stopped"})

    # ---- the record

    def event(self, kind, person, text, data):
        place = self.world.state["people"][person]["place"] if person else None
        self.world.event(kind, person, text, place, data)

    async def watch(self):
        """Record when an app comes up or goes down, and from which computer apps are opened."""
        before = None
        while True:
            try:
                now = {a["name"]: a for a in await self.apps()}
                seats = {}
                for c in self.machines.computers:
                    try:
                        seats[(await asyncio.get_running_loop().getaddrinfo(c, None, family=socket.AF_INET))[0][4][0]] = c
                    except OSError:
                        pass
                for name, app in now.items() if before is not None else ():
                    was = before.get(name)
                    if was and was["state"] != app["state"] and "stopped" not in (was["state"], app["state"]):
                        self.event("app", None, f"{name} is {app['state']}", {"name": name, "state": app["state"]})
                    for address, hits in app["hits"].items():
                        old = was["hits"].get(address, 0) if was else 0
                        fresh = hits - old if hits >= old else hits  # the count starts over with the yard
                        if fresh and address in seats:
                            self.event("app", None, f"{name} was opened from {seats[address]}",
                                       {"name": name, "computer": seats[address], "times": fresh})
                before = now
            except (aiohttp.ClientError, asyncio.TimeoutError):
                pass
            await asyncio.sleep(5)


def install(app, world):
    """Add the yard to the world's web server. Its guard covers these addresses as it does the others."""
    yard = Yard(world)

    def reached(handler):
        async def call(request):
            try:
                return await handler(request)
            except (aiohttp.ClientError, asyncio.TimeoutError, machines.DockerError, RuntimeError, ValueError):
                raise Refused(502, "the yard did not answer")
        return call

    async def listed(request):
        return web.json_response([{k: v for k, v in a.items() if k != "hits"} | {"opened": sum(a["hits"].values())}
                                  for a in await yard.apps()])

    async def deploy(request):
        body = await read(request)
        repo, name = str(body.get("repo") or "").strip(), str(body.get("name") or "").strip()
        repo = re.sub(r"^http://hub:3000/", "", repo).removesuffix("/").removesuffix(".git")
        if "/" not in repo:
            repo = f"{request['name'].lower()}/{repo}"
        return web.json_response(await yard.install(request["name"], repo, name))

    async def logs(request):
        return web.json_response(await yard.ask("logs", name=request.match_info["name"]))

    async def stop(request):
        await yard.stop(request["name"], request.match_info["name"])
        return web.json_response({"stopped": True})

    async def opened(request):
        """The app itself is served from another port, so that its scripts are strangers to this page."""
        raise web.HTTPFound(request.url.with_port(HOST_PORT).with_path(
            f"/{request.match_info['name']}/{request.match_info['rest']}"))

    app.add_routes([
        web.get("/api/apps", reached(listed)), web.post("/api/apps", reached(deploy)),
        web.get("/api/apps/{name}/logs", reached(logs)), web.post("/api/apps/{name}/stop", reached(stop)),
        web.get("/k/apps", reached(listed)), web.get("/k/apps/{name}/logs", reached(logs)),
        web.get("/k/app/{name}/{rest:.*}", opened)])
    return yard


def front(signed_in):
    """What the Keeper's browser opens apps through: the yard, behind the Keeper's session."""
    async def pass_on(request):
        if from_inside(request):  # people open apps at the yard; this door is the Keeper's
            return web.Response(status=404)
        if not signed_in(request):
            return web.Response(status=401, text="Sign in on the Keeper's page first.", headers=APP_HEADERS)
        headers = [(k, v) for k, v in request.headers.items() if k.lower() not in DROPPED | {"cookie"}]
        cookies = "; ".join(f"{k}={v}" for k, v in request.cookies.items() if k != COOKIE)  # never the Keeper's own
        if cookies:
            headers.append(("Cookie", cookies))
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=60), auto_decompress=False,
                                             cookie_jar=aiohttp.DummyCookieJar()) as s:
                async with s.request(request.method, f"http://yard{request.raw_path}" if request.raw_path.startswith("/")
                                     else "http://yard/", headers=headers, data=await request.read() or None,
                                     allow_redirects=False) as r:
                    response = web.StreamResponse(status=r.status)
                    for key, value in r.headers.items():
                        if key.lower() not in DROPPED and not (
                                key.lower() == "set-cookie" and value.strip().startswith(COOKIE)):
                            response.headers.add(key, value)
                    response.headers.update(APP_HEADERS)
                    await response.prepare(request)
                    async for chunk in r.content.iter_chunked(65536):
                        await response.write(chunk)
                    await response.write_eof()
                    return response
        except (aiohttp.ClientError, asyncio.TimeoutError):
            return web.Response(status=502, text="The yard did not answer.", headers=APP_HEADERS)

    app = web.Application(client_max_size=10 << 20)
    app.router.add_route("*", "/{path:.*}", pass_on)
    return app


async def start(app, world, port=8080):
    """Called once when the world starts. A yard that fails is recorded; the world goes on without it."""
    yard = install(app, world)
    runner = web.AppRunner(front(app[SIGNED_IN]), access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", port).start()

    async def run():
        try:
            await yard.up()
        except Exception as e:
            world.event("error", None, f"the yard is not up: {getattr(e, 'text', e)}")
        await yard.watch()

    yard.task = asyncio.create_task(run())  # the world does not wait for it
    return yard
