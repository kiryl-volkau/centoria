"""The world's machines: its network, its hub (a Gitea server) and the shared computers, run through docker."""
import asyncio
import base64
import os
import re
import secrets
import socket
import time
from pathlib import Path

import aiohttp

ROOT = Path(__file__).resolve().parents[2]
HUB_IMAGE = "gitea/gitea:28.5-rootless"
COMPUTER_IMAGE = "centoria-computer"
ORG = "founders"
KEEP = 1500  # characters kept from each end of a long output

HUB_ENV = {
    "GITEA_APP_INI": "/var/lib/gitea/app.ini",
    "GITEA__server__ROOT_URL": "http://hub:3000/",
    "GITEA__server__OFFLINE_MODE": "true",
    "GITEA__server__DISABLE_SSH": "true",
    "GITEA__server__START_SSH_SERVER": "false",
    "GITEA__database__DB_TYPE": "sqlite3",
    "GITEA__security__INSTALL_LOCK": "true",
    "GITEA__security__DISABLE_WEBHOOKS": "true",
    "GITEA__service__DISABLE_REGISTRATION": "true",
    "GITEA__service__REQUIRE_SIGNIN_VIEW": "true",
    "GITEA__repository__DISABLE_MIGRATIONS": "true",
    "GITEA__mirror__ENABLED": "false",
    "GITEA__mailer__ENABLED": "false",
    "GITEA__actions__ENABLED": "false",
    "GITEA__packages__ENABLED": "false",
    "GITEA__log__LEVEL": "Warn",
}

# Output goes to a file, not to docker's pipe, so a background process cannot hold the call open.
# /dev/shm bounds the size of that file.
RUN = """
o=$(mktemp /dev/shm/out.XXXXXX) || exit 1
s=$(date +%s%N)
timeout -k 2 "$1" bash -c "$2" >"$o" 2>&1 </dev/null
c=$?
n=$(stat -c %s "$o")
echo "$c $(( ($(date +%s%N) - s) / 1000000 )) $n"
if [ "$n" -le 12000 ]; then cat "$o"; else head -c 6000 "$o"; tail -c 6000 "$o"; fi
rm -f "$o"
"""

# A home that outlived its container keeps its owner's uid.
ADD_USER = """
set -e
if ! id -u "$1" >/dev/null 2>&1; then
  if [ -d "/home/$1" ]; then useradd -M -s /bin/bash -u "$(stat -c %u "/home/$1")" "$1"
  else useradd -m -s /bin/bash "$1"; fi
fi
[ "$(id -u "$1")" -ge 1000 ]
chmod 700 "/home/$1"
"""

SIGN_IN = """
set -e
umask 077
read -r token
read -r hub
mkdir -p ~/.config/world
printf '%s\\n' "$token" > ~/.config/world/token
printf 'machine hub login %s password %s\\n' "$1" "$hub" > ~/.netrc
[ -f ~/.gitconfig ] || { git config --global user.name "$2"; git config --global user.email "$3"; }
"""


class DockerError(Exception):
    pass


async def docker(*args, stdin=None, env=None, check=True, timeout=600):
    p = await asyncio.create_subprocess_exec(
        "docker", *args, env={**os.environ, **(env or {})},
        stdin=asyncio.subprocess.PIPE if stdin is not None else asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    try:
        out, err = await asyncio.wait_for(p.communicate(stdin), timeout)
    except BaseException:
        if p.returncode is None:
            p.kill()
        raise
    if check and p.returncode:
        raise DockerError(f"docker {args[0]}: {err.decode(errors='replace').strip()[-500:]}")
    return p.returncode, out


class Machines:
    def __init__(self, world, keeper_user, keeper_password, computers, log=print):
        self.world, self.computers, self.log = world, computers, log
        self.keeper = aiohttp.BasicAuth(keeper_user, keeper_password)
        self.network = f"centoria-{world}"
        self.label = f"centoria.world={world}"

    def container(self, machine):
        return f"centoria-{self.world}-{machine}"

    async def hub(self, method, path, body=None, auth=None, ok=()):
        """Call the hub's API. A status of 400 or more raises unless it is listed in ok."""
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30)) as s:
            headers = {"Authorization": f"token {auth}"} if auth else None
            async with s.request(method, f"http://hub:3000/api/v1{path}", json=body, headers=headers,
                                 auth=None if auth else self.keeper) as r:
                if r.status >= 400 and r.status not in ok:
                    raise RuntimeError(f"hub: {method} {path}: {r.status} {(await r.text())[:300]}")
                return r.status, await r.json(content_type=None)

    async def up(self):
        await self._network()
        if (await docker("image", "inspect", COMPUTER_IMAGE, check=False))[0]:
            self.log("building the computer image")
            await docker("build", "-t", COMPUTER_IMAGE, str(ROOT / "computer"))
        env = [arg for k, v in HUB_ENV.items() for arg in ("-e", f"{k}={v}")]
        await asyncio.gather(
            self._start("hub", "/var/lib/gitea", "--tmpfs", "/etc/gitea", *env, HUB_IMAGE),
            *(self._start(c, "/home", "--init", "--memory", "1g", "--memory-swap", "1g", "--cpus", "2",
                          "--pids-limit", "256", "--security-opt", "no-new-privileges", COMPUTER_IMAGE)
              for c in self.computers))
        await self._hub_ready()
        await self._keeper_account()
        await self._founders()
        self.log("the hub and the computers are up")

    async def _network(self):
        if (await docker("network", "inspect", self.network, check=False))[0]:
            await docker("network", "create", "--internal", "--label", self.label, self.network)
        me = socket.gethostname()
        _, out = await docker("inspect", "-f", "{{range $n, $_ := .NetworkSettings.Networks}}{{$n}} {{end}}", me)
        if self.network not in out.decode().split():
            await docker("network", "connect", "--alias", "world", self.network, me)

    async def _start(self, machine, home, *args):
        name = self.container(machine)
        if not (await docker("container", "inspect", name, check=False))[0]:
            await docker("start", name)
            return
        await docker("volume", "create", "--label", self.label, name)
        await docker("run", "-d", "--name", name, "--hostname", machine, "--label", self.label,
                     "--network", self.network, "--network-alias", machine, "-v", f"{name}:{home}", *args)

    async def _hub_ready(self):
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=3)) as s:
            for _ in range(120):
                try:
                    async with s.get("http://hub:3000/api/healthz") as r:
                        if r.status == 200:
                            return
                except (aiohttp.ClientError, asyncio.TimeoutError):
                    pass
                await asyncio.sleep(1)
        raise RuntimeError(f"the hub did not become healthy; see: docker logs {self.container('hub')}")

    async def _keeper_account(self):
        status, _ = await self.hub("GET", "/user", ok=(401,))
        if status == 200:
            return
        create = ('gitea admin user create --admin --must-change-password=false --username "$U"'
                  ' --email "$U@centoria.invalid" --password "$P"')
        change = 'gitea admin user change-password --must-change-password=false --username "$U" --password "$P"'
        await docker("exec", "-e", "U", "-e", "P", self.container("hub"), "sh", "-c",
                     f'if gitea admin user list --admin | awk \'{{print $2}}\' | grep -qx "$U"; then {change}; else {create}; fi',
                     env={"U": self.keeper.login, "P": self.keeper.password})
        await self.hub("GET", "/user")

    async def _founders(self):
        if (await self.hub("GET", f"/orgs/{ORG}", ok=(404,)))[0] == 404:
            await self.hub("POST", "/orgs", {"username": ORG, "full_name": "Founders"})
        cli = ROOT / "computer" / "bin"
        help_text = (cli / "help.txt").read_text()
        handbook = (ROOT / "founders/handbook/README.md").read_text().replace("{help}", help_text.strip())
        await self._seed("handbook", "The settlement's services and commands", {"README.md": handbook})
        await self._seed("tools", "Source of the commands on the computers", {
            "README.md": (ROOT / "founders/tools/README.md").read_text(),
            "world-cli": (cli / "world-cli").read_text(), "help.txt": help_text})

    async def _seed(self, name, description, files):
        status, repo = await self.hub("GET", f"/repos/{ORG}/{name}", ok=(404,))
        if status == 404:
            _, repo = await self.hub("POST", f"/orgs/{ORG}/repos", {
                "name": name, "description": description, "default_branch": "main"})
        if repo["empty"]:
            who = {"name": "Founders", "email": f"{ORG}@centoria.invalid"}
            await self.hub("POST", f"/repos/{ORG}/{name}/contents", {
                "branch": "main", "message": f"Add {name}", "author": who, "committer": who,
                "files": [{"operation": "create", "path": path, "content": base64.b64encode(text.encode()).decode()}
                          for path, text in files.items()]})

    async def add_owner(self, org, name):
        """Make a person an owner of an organization on the hub."""
        _, teams = await self.hub("GET", f"/orgs/{org}/teams")
        owners = next(t["id"] for t in teams if t["name"] == "Owners")
        await self.hub("PUT", f"/teams/{owners}/members/{name.lower()}")

    async def bring(self, source, into):
        """Copy an open-source repository from outside into the hub, once, when a world is founded.
        The runner fetches it; the hub and the computers still reach nothing outside."""
        org, name = into.split("/")
        if (await self.hub("GET", f"/orgs/{org}", ok=(404,)))[0] == 404:
            await self.hub("POST", "/orgs", {"username": org})
        status, repo = await self.hub("GET", f"/repos/{org}/{name}", ok=(404,))
        if status == 404:
            _, repo = await self.hub("POST", f"/orgs/{org}/repos", {
                "name": name, "description": f"Brought from {source}", "default_branch": "main"})
        if not repo["empty"]:
            return
        basic = base64.b64encode(f"{self.keeper.login}:{self.keeper.password}".encode()).decode()
        script = """
set -e
cd "$(mktemp -d)"
git clone -q --depth 1 "$1" tree
cd tree
at=$(git rev-parse --short HEAD)
rm -rf .git
git init -q -b main
git add -A
git -c user.name=Outside -c user.email=outside@centoria.invalid commit -q -m "Bring $1 at $at"
git -c http.extraHeader="Authorization: Basic $BASIC" push -q "http://hub:3000/$2.git" main
"""
        p = await asyncio.create_subprocess_exec(
            "bash", "-c", script, "_", source, into, env={**os.environ, "BASIC": basic, "GIT_TERMINAL_PROMPT": "0"},
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
        out, _ = await asyncio.wait_for(p.communicate(), 300)
        if p.returncode:
            raise RuntimeError(f"could not bring {source}: {out.decode()[-300:]}")

    async def add_person(self, name, token):
        login = name.lower()
        if not re.fullmatch(r"[a-z][a-z0-9-]{0,30}", login) or login in (ORG, self.keeper.login.lower()):
            raise ValueError(f"not usable as an account name: {name!r}")
        email = f"{login}@centoria.invalid"
        await asyncio.gather(*(docker("exec", self.container(c), "bash", "-c", ADD_USER, "_", login)
                               for c in self.computers))
        if (await self.hub("GET", f"/users/{login}", ok=(404,)))[0] == 404:
            await self.hub("POST", "/admin/users", {
                "username": login, "full_name": name, "email": email, "password": secrets.token_urlsafe(24),
                "must_change_password": False})
        hub_token = await self._hub_token(login)
        await asyncio.gather(*(
            docker("exec", "-i", "-u", login, "-e", f"HOME=/home/{login}", self.container(c),
                   "bash", "-c", SIGN_IN, "_", login, name, email, stdin=f"{token}\n{hub_token}\n".encode())
            for c in self.computers))

    async def _hub_token(self, login):
        """The token a computer already holds for this person, or a new one."""
        for c in self.computers:
            _, out = await docker("exec", "-u", login, self.container(c), "cat", f"/home/{login}/.netrc", check=False)
            held = re.search(r"^machine hub login \S+ password ([0-9a-f]{40})$", out.decode(errors="replace"), re.M)
            if held:
                status, user = await self.hub("GET", "/user", auth=held[1], ok=(401, 403))
                if status == 200 and user["login"] == login:
                    return held[1]
        _, made = await self.hub("POST", f"/users/{login}/tokens", {
            "name": f"computers-{secrets.token_hex(4)}",
            "scopes": ["write:repository", "write:issue", "write:user"]})
        return made["sha1"]

    async def run(self, computer, name, command, timeout=20):
        login = name.lower()
        home = f"/home/{login}"
        # The directory a person was last in is where their next command starts.
        command = (f'cd "$(cat ~/.where 2>/dev/null)" 2>/dev/null\n{command}\n'
                   '__code=$?; pwd > ~/.where 2>/dev/null; exit $__code')
        try:
            _, out = await docker(
                "exec", "-u", login, "-w", home, "-e", f"HOME={home}", "-e", f"USER={login}",
                self.container(computer), "bash", "-c", RUN, "_", str(timeout), command, timeout=timeout + 15)
        except asyncio.TimeoutError:
            return f"[timed out after {timeout}s]"
        except (DockerError, OSError, ValueError) as e:
            return f"[the computer did not run the command: {e}]"
        head, _, body = out.partition(b"\n")
        code, ms, size = map(int, head.split())
        if size > len(body):
            text = body[:6000].decode(errors="replace")[:KEEP] + f"\n[... {size} bytes in total, middle cut ...]\n" \
                + body[6000:].decode(errors="replace")[-KEEP:]
        else:
            text = body.decode(errors="replace")
            if len(text) > 2 * KEEP:
                text = f"{text[:KEEP]}\n[... {len(text) - 2 * KEEP} characters cut ...]\n{text[-KEEP:]}"
        text = text.rstrip()
        if code in (124, 137) and ms >= timeout * 1000:
            text += f"\n[timed out after {timeout}s]"
        elif code:
            text += f"\n[exit {code}]"
        return text.lstrip("\n")

    async def repos(self):
        found, page = [], 1
        while True:
            _, answer = await self.hub("GET", f"/repos/search?sort=updated&order=desc&limit=50&page={page}")
            found += [{"full_name": r["full_name"], "owner": r["owner"]["login"], "description": r["description"],
                       "updated": r["updated_at"], "stars": r["stars_count"]} for r in answer["data"]]
            if len(answer["data"]) < 50:
                return found
            page += 1

    async def down(self):
        await asyncio.gather(*(docker("stop", "-t", "5", self.container(m), check=False)
                               for m in ["hub", *self.computers]))
