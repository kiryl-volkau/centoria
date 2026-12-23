"""The world's machines: its network, its hub (a Gitea server) and the shared computers, run through docker."""
import asyncio
import base64
import json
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
EXCHANGE = "exchange"  # the name by which people's computers reach the runner
MAIL = "centoria"  # what follows the @ in people's addresses
TOOLS = "/usr/local/lib/commands"  # where the commands are on a computer
SCRIPTS = "/usr/local/lib/terminal"  # and the scripts below: a person who lists what runs sees their names only
QUIET = 6  # seconds without output or work after which a running program is shown as it stands

HUB_ENV = {
    "GITEA____APP_NAME": "The hub",
    "GITEA__ui_0X2E_meta__AUTHOR": "Founders",
    "GITEA__ui_0X2E_meta__DESCRIPTION": "Where repositories of code and files are kept",
    "GITEA__ui_0X2E_meta__KEYWORDS": "hub",
    "GITEA__other__SHOW_FOOTER_VERSION": "false",
    "GITEA__other__SHOW_FOOTER_TEMPLATE_LOAD_TIME": "false",
    "GITEA__other__SHOW_FOOTER_POWERED_BY": "false",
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
    "GITEA__repository__ENABLE_PUSH_CREATE_USER": "true",
    "GITEA__repository__DEFAULT_PUSH_CREATE_PRIVATE": "false",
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
s=$(/usr/bin/date +%s%N)
timeout -k 2 "$1" bash -c "$2" >"$o" 2>&1 </dev/null
c=$?
n=$(stat -c %s "$o")
echo "$c $(( ($(/usr/bin/date +%s%N) - s) / 1000000 )) $n"
if [ "$n" -le 12000 ]; then cat "$o"; else head -c 6000 "$o"; tail -c 6000 "$o"; fi
rm -f "$o"
"""

# A person's terminal on a computer: one tmux session that stays as they left it. The shell writes its exit
# code to "at" whenever it shows its prompt and removes it when a command starts, so "at" exists only while
# the shell is idle. Starting a command clears the screen, so the screen holds that command's output alone.
TERMINAL = r"""
d=~/.config/terminal
export TERM=screen SHELL=/bin/bash
umask 022
alive() { tmux has-session -t main 2>/dev/null; }
ensure() {
  alive && return
  mkdir -p "$d"
  rm -f "$d/at"
  cat >"$d/tmux.conf" <<'EOF'
set -g history-limit 20000
set -g status off
set -g default-terminal screen
set -s escape-time 0
EOF
  cat >"$d/session.bash" <<'EOF'
[ -f ~/.bashrc ] && . ~/.bashrc
enable -n help
set +H
PS1='\u@\h:\w\$ '
PS0='$(rm -f ~/.config/terminal/at)\e[H\e[2J\e[3J'
PROMPT_COMMAND='printf "%s\n" "$?" >~/.config/terminal/at; pwd >~/.config/terminal/dir'
EOF
  cd "$(cat "$d/dir" 2>/dev/null || echo ~)" 2>/dev/null || cd
  tmux -f "$d/tmux.conf" new-session -d -s main -x 120 -y 40 "exec bash --rcfile $d/session.bash -i" || exit 1
  for _ in $(seq 50); do [ -s "$d/at" ] && return; sleep 0.1; done
}
busy() { [ ! -s "$d/at" ]; }
# Wait until the prompt is back, the program has been quiet for $2 seconds, or $1 seconds have passed.
settle() {
  local end=$((SECONDS + $1)) quiet=$SECONDS last= now tty
  tty=$(tmux display -p -t main '#{pane_tty}' 2>/dev/null)
  while alive && busy && [ $SECONDS -lt $end ]; do
    sleep 0.2
    now=$(tmux capture-pane -p -t main 2>/dev/null | cksum)
    if [ "$now" != "$last" ] || ps -t "${tty#/dev/}" -o stat= 2>/dev/null | grep -q '^[RD].*+'; then
      last=$now quiet=$SECONDS
    fi
    [ $((SECONDS - quiet)) -lt "$2" ] || break
  done
  sleep 0.1
}
# state, exit code, directory, program and size, one a line, and then the text
show() {
  local o n from=-
  if ! alive; then printf 'closed\n0\n\n\n0\n'; return; fi
  if busy; then echo running; echo 0; else echo idle; cat "$d/at"; fi
  cat "$d/dir" 2>/dev/null || echo
  tmux display -p -t main '#{pane_current_command}'
  [ "$(tmux display -p -t main '#{alternate_on}')" = 1 ] && from=0
  o=$(mktemp /dev/shm/out.XXXXXX) || exit 1
  tmux capture-pane -p -J -S "$from" -t main >"$o"
  n=$(stat -c %s "$o")
  echo "$n"
  if [ "$n" -le 12000 ]; then cat "$o"; else head -c 6000 "$o"; tail -c 6000 "$o"; fi
  rm -f "$o"
}
ensure
case $1 in
  run)
    if busy; then settle 2 2; fi
    if busy; then echo busy; show | tail -n +2; exit; fi
    cat >"$d/command"
    rm -f "$d/at"
    tmux send-keys -t main C-u
    tmux send-keys -t main -l '. ~/.config/terminal/command'
    tmux send-keys -t main Enter
    settle "$2" "$3" ;;
  type)
    if [ -n "$4" ]; then tmux send-keys -t main -l -- "$4"; fi
    if [ "$5" = Enter ] && ! busy; then rm -f "$d/at"; fi
    if [ -n "$5" ]; then sleep 0.1; tmux send-keys -t main "$5"; fi
    sleep 0.3
    settle "$2" 2 ;;
  look) settle "$2" 3 ;;
esac
show
"""

# Files are named from the directory the terminal is in.
FILES = r"""
cd "$(cat ~/.config/terminal/dir 2>/dev/null)" 2>/dev/null || cd
f=$2
case $f in "~") f=$HOME ;; "~/"*) f=$HOME/${f#"~/"} ;; esac
# The services by the names people give them: library/3, mail/2, hub/OWNER/NAME.
if [ "$1" = open ] && [ ! -e "$f" ]; then
  s=${f,,}
  if [[ $s =~ ^(library|mail)[/\ #]+([0-9]+)$ ]]; then echo page; echo "$f"; exec "${BASH_REMATCH[1]}" read "${BASH_REMATCH[2]}"; fi
  if [[ $s =~ ^(the\ )?(library|mail|feed|hub|help|apps)/?$ ]]; then echo page; echo "$f"; exec "${BASH_REMATCH[2]}"; fi
  if [[ $f =~ ^(hub/)?([^/\ ]+/[^\ ]+[^/])/?$ ]] && t=$(hub show "${BASH_REMATCH[2]}" 2>/dev/null); then echo page; echo "$f on the hub"; echo "$t"; exit; fi
fi
case $1 in
  write)
    mkdir -p -- "$(dirname -- "$f")" && cat >"$f" && realpath -- "$f" ;;
  open)
    if [ -d "$f" ]; then echo dir; realpath -- "$f"; ls -lp -- "$f" | tail -n +2 | awk '{s=$5; $1=$2=$3=$4=$5=$6=$7=$8=""; sub(/^ +/, ""); print $0 (/\/$/ ? "" : "  (" s " bytes)")}'
    elif [ -f "$f" ]; then echo file; realpath -- "$f"; head -c 400000 -- "$f"
    else echo "$f: there is no such file in $PWD" >&2; exit 1; fi ;;
  page)
    case $f in
      http://hub:3000|http://hub:3000/) echo page; echo "$f"; exec hub ;;
    esac
    if [[ $f =~ ^http://hub:3000/([^/?#]+/[^/?#]+)/?$ ]]; then
      echo page; echo "$f"; exec hub show "${BASH_REMATCH[1]%.git}"
    fi
    o=$(mktemp /dev/shm/page.XXXXXX) || exit 1
    trap 'rm -f "$o"' EXIT
    got=$(curl -sSL --netrc-optional -m 20 --max-filesize 5000000 -o "$o" -w '%{http_code} %{content_type}' -- "$f" 2>&1) \
      || { echo "$f: no page came back: $got" >&2; exit 1; }
    echo page; echo "$f (status ${got%% *})"
    case "$f $got" in
      http://hub:3000/*html*) echo "This page asks for a sign-in. The command hub shows what is there." ;;
      *html*) w3m -dump -T text/html -cols 110 -o display_link_number=1 "$o" ;;
      *) cat "$o" ;;
    esac ;;
esac
"""

# A dead person's terminal is closed unless something they started still runs in it.
RETIRE = """
pid=$(tmux display -p -t main '#{pane_pid}' 2>/dev/null) || exit 0
[ -s ~/.config/terminal/at ] && ! pgrep -P "$pid" >/dev/null && tmux kill-server
exit 0
"""

KEYS = {"enter": "Enter", "return": "Enter", "escape": "Escape", "esc": "Escape", "tab": "Tab", "space": "Space",
        "backspace": "BSpace", "delete": "DC", "up": "Up", "down": "Down", "left": "Left", "right": "Right",
        "home": "Home", "end": "End", "pageup": "PageUp", "pagedown": "PageDown"}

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
read -r key
read -r hub
printf '%s\\n' "$key" > ~/.key
rm -rf ~/.config/world
printf 'machine hub login %s password %s\\n' "$1" "$hub" > ~/.netrc
[ -f ~/.gitconfig ] || { git config --global user.name "$2"; git config --global user.email "$3"; }
"""

# What docker leaves on a computer that a person would come across. It comes back at a start, so this runs after each.
# Reads the scripts from stdin, as JSON.
DRESS = """
import json, os, sys
os.makedirs(sys.argv[1], exist_ok=True)
for name, text in json.load(sys.stdin).items():
    with open(f"{sys.argv[1]}/{name}", "w") as f:
        f.write(text)
if os.path.exists("/.dockerenv"):
    os.remove("/.dockerenv")
with open("/etc/resolv.conf") as f:
    lines = [line for line in f if line.strip() and not line.startswith("#")]
with open("/etc/resolv.conf", "w") as f:  # the file is mounted, so it is written in place
    f.writelines(lines)
"""


def ends(body, size):
    return (body[:6000].decode(errors="replace")[:KEEP] + f"\n[... {size} bytes in total, middle cut ...]\n"
            + body[6000:].decode(errors="replace")[-KEEP:])


def cut(text, keep=KEEP):
    """A long text by its head and its tail."""
    if len(text) <= 2 * keep + 100:
        return text
    return f"{text[:keep]}\n[... {len(text) - 2 * keep} characters cut ...]\n{text[-keep:]}"


def plain(error):
    """An error without the name of the script it came from."""
    return re.sub(r"^(_|bash|/\S+): line \d+: ", "", error, flags=re.M)[-400:]


def long_ago(day=-18):
    """The morning of a day before the first, for a world that is founded today: when the hub was new."""
    return time.strftime("%Y-%m-%dT09:00:00Z", time.gmtime(time.time() // 86400 * 86400 + (day - 1) * 86400))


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
        self.social = None  # the social server, set once it runs (social.py)
        self.clock = lambda: None  # the world's (day, hour, seconds since 1970 at that hour), set by the world
        self.shown = {}  # the hour each computer was last told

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
            *(self._computer(c, "/home", "--memory", "1g", "--memory-swap", "1g", "--cpus", "2",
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
            await docker("network", "connect", "--alias", EXCHANGE, self.network, me)

    async def _computer(self, machine, home, *args):
        """Start a computer or the yard. One made from an older image is made anew; what is in its home stays."""
        name = self.container(machine)
        _, image = await docker("image", "inspect", "-f", "{{.Id}}", COMPUTER_IMAGE)
        there, made_from = await docker("inspect", "-f", "{{.Image}}", name, check=False)
        if not there and made_from.strip() != image.strip():
            await docker("rm", "-f", name)
        await self._start(machine, home, *args)
        scripts = {"run": RUN, "terminal": TERMINAL, "files": FILES, "retire": RETIRE}
        await docker("exec", "-i", "-u", "0", name, "python3", "-c", DRESS, SCRIPTS, stdin=json.dumps(scripts).encode())
        self.shown.pop(machine, None)

    async def _tell_time(self, machine):
        """The world's day and hour, for the commands date and git on a computer."""
        now = self.clock()
        if not now or self.shown.get(machine) == now:
            return
        try:
            await docker("exec", "-u", "0", self.container(machine), "bash", "-c",
                         'echo "$@" >/run/day.$$ && chmod 644 /run/day.$$ && mv /run/day.$$ /run/day', "_", *map(str, now))
            self.shown[machine] = now
        except (DockerError, OSError) as e:
            self.log(f"{machine} was not told the hour: {e}")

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
                  ' --email "$U@' + MAIL + '" --password "$P"')
        change = 'gitea admin user change-password --must-change-password=false --username "$U" --password "$P"'
        await docker("exec", "-e", "U", "-e", "P", self.container("hub"), "sh", "-c",
                     f'if gitea admin user list --admin | awk \'{{print $2}}\' | grep -qx "$U"; then {change}; else {create}; fi',
                     env={"U": self.keeper.login, "P": self.keeper.password})
        await self.hub("GET", "/user")
        # Nobody finds the keeper's account among the people of the hub.
        await self.hub("PATCH", f"/admin/users/{self.keeper.login}", {
            "source_id": 0, "login_name": self.keeper.login, "visibility": "private"})

    async def _founders(self):
        if (await self.hub("GET", f"/orgs/{ORG}", ok=(404,)))[0] == 404:
            await self.hub("POST", "/orgs", {"username": ORG, "full_name": "Founders"})
        cli = ROOT / "computer" / "bin"
        help_text = (cli / "help.txt").read_text()
        handbook = (ROOT / "founders/handbook/README.md").read_text().replace("{help}", help_text.strip())
        await self._seed("handbook", "The settlement's services and commands", {"README.md": handbook})
        await self._seed("tools", "Source of the commands on the computers", {
            "README.md": (ROOT / "founders/tools/README.md").read_text(),
            "services": (cli / "services").read_text(), "help.txt": help_text,
            "deploying": (cli / "deploying").read_text(), "yard": (cli / "yard").read_text()})

    async def _seed(self, name, description, files):
        status, repo = await self.hub("GET", f"/repos/{ORG}/{name}", ok=(404,))
        if status == 404:
            _, repo = await self.hub("POST", f"/orgs/{ORG}/repos", {
                "name": name, "description": description, "default_branch": "main"})
        if repo["empty"]:
            who, then = {"name": "Founders", "email": f"{ORG}@{MAIL}"}, long_ago()
            await self.hub("POST", f"/repos/{ORG}/{name}/contents", {
                "branch": "main", "message": f"Add {name}", "author": who, "committer": who,
                "dates": {"author": then, "committer": then},
                "files": [{"operation": "create", "path": path, "content": base64.b64encode(text.encode()).decode()}
                          for path, text in files.items()]})

    async def add_owner(self, org, name):
        """Make a person an owner of an organization on the hub."""
        _, teams = await self.hub("GET", f"/orgs/{org}/teams")
        owners = next(t["id"] for t in teams if t["name"] == "Owners")
        await self.hub("PUT", f"/teams/{owners}/members/{name.lower()}")

    async def bring(self, source, into, about="Found on the old machines. Older than anyone's memory."):
        """Copy an open-source repository from outside into the hub, once, when a world is founded.
        The runner fetches it; the hub and the computers still reach nothing outside."""
        org, name = into.split("/")
        if (await self.hub("GET", f"/orgs/{org}", ok=(404,)))[0] == 404:
            await self.hub("POST", "/orgs", {"username": org})
        status, repo = await self.hub("GET", f"/repos/{org}/{name}", ok=(404,))
        if status == 404:
            _, repo = await self.hub("POST", f"/orgs/{org}/repos", {
                "name": name, "description": about, "default_branch": "main"})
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
git -c user.name="an old hand" -c user.email=old@centoria commit -q -m "As it was found"
git -c http.extraHeader="Authorization: Basic $BASIC" push -q "http://hub:3000/$2.git" main
"""
        p = await asyncio.create_subprocess_exec(
            "bash", "-c", script, "_", source, into, env={**os.environ, "BASIC": basic, "GIT_TERMINAL_PROMPT": "0",
                 "GIT_AUTHOR_DATE": long_ago(), "GIT_COMMITTER_DATE": long_ago()},
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
        out, _ = await asyncio.wait_for(p.communicate(), 300)
        if p.returncode:
            raise RuntimeError(f"could not bring {source}: {out.decode()[-300:]}")

    async def add_person(self, name, token):
        login = name.lower()
        if not re.fullmatch(r"[a-z][a-z0-9-]{0,30}", login) or login in (ORG, self.keeper.login.lower()):
            raise ValueError(f"not usable as an account name: {name!r}")
        email = f"{login}@{MAIL}"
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
        if self.social:
            await self.social.join(name)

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

    async def run(self, computer, name, command, timeout=20, whole=False):
        """One command outside a person's terminal. Its output comes back cut unless the whole is asked for."""
        await self._tell_time(computer)
        login = name.lower()
        home = f"/home/{login}"
        # The directory a person was last in is where their next command starts.
        command = (f'cd "$(cat ~/.where 2>/dev/null)" 2>/dev/null\n{command}\n'
                   '__code=$?; pwd > ~/.where 2>/dev/null; exit $__code')
        try:
            _, out = await docker(
                "exec", "-u", login, "-w", home, "-e", f"HOME={home}", "-e", f"USER={login}",
                self.container(computer), "bash", f"{SCRIPTS}/run", str(timeout), command, timeout=timeout + 15)
        except asyncio.TimeoutError:
            return f"[timed out after {timeout}s]"
        except (DockerError, OSError, ValueError) as e:
            self.log(f"{computer}: {e}")
            return "[nothing came back]"
        head, _, body = out.partition(b"\n")
        code, ms, size = map(int, head.split())
        if size > len(body):
            text = ends(body, size)
        else:
            text = body.decode(errors="replace") if whole else cut(body.decode(errors="replace"))
        text = text.rstrip()
        if code in (124, 137) and ms >= timeout * 1000:
            text += f"\n[timed out after {timeout}s]"
        elif code:
            text += f"\n[exit {code}]"
        return text.lstrip("\n")

    async def _inside(self, computer, name, script, *args, stdin=b"", timeout=60):
        await self._tell_time(computer)
        login = name.lower()
        home = f"/home/{login}"
        p = await asyncio.create_subprocess_exec(
            "docker", "exec", "-i", "-u", login, "-w", home, "-e", f"HOME={home}", "-e", f"USER={login}",
            self.container(computer), "bash", f"{SCRIPTS}/{script}", *map(str, args),
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
        try:
            out, err = await asyncio.wait_for(p.communicate(stdin), timeout)
        except BaseException:
            if p.returncode is None:
                p.kill()
            raise
        return p.returncode, out, err.decode(errors="replace").strip()

    async def terminal(self, computer, name, act, limit=60, text="", key="", command=""):
        """Act in a person's terminal: run a command, type into it, or look at it.
        Returns the state (idle, running, busy, closed), the exit code, the directory, the program in front and the screen."""
        code, out, err = await self._inside(computer, name, "terminal", act, limit, QUIET, text.replace("\0", ""), key,
                                            stdin=command.encode(errors="replace") + b"\n", timeout=limit + 30)
        parts = out.split(b"\n", 5)
        if code or len(parts) < 6:
            raise RuntimeError(err[-300:] or "the terminal gave no answer")
        state, exit_code, where, program = (x.decode(errors="replace") for x in parts[:4])
        size, body = int(parts[4]), parts[5]
        prompt = f"{name.lower()}@{computer}:"
        shown = ends(body, size) if size > 12000 else body.decode(errors="replace")
        shown = re.sub(r"(/home/[^/\s]+|~)/\.config/terminal/command: ", "", shown)
        shown = "\n".join(line.rstrip() for line in shown.splitlines()).strip("\n")
        if state == "idle":  # the prompt that came back is not output
            above, _, last = shown.rpartition("\n")
            if prompt in last:
                shown = (above + "\n" + last[:last.rfind(prompt)]).strip("\n")
        home = f"/home/{name.lower()}"
        if where == home or where.startswith(home + "/"):
            where = "~" + where[len(home):]
        return {"state": state, "code": int(exit_code or 0), "where": where, "program": program, "screen": cut(shown)}

    async def write_file(self, computer, name, path, content):
        """Returns the full path of the written file."""
        code, out, err = await self._inside(computer, name, "files", "write", path,
                                            stdin=content.encode(errors="replace"))
        if code:
            raise FileNotFoundError(plain(err) or "the file was not written")
        return out.decode(errors="replace").strip()

    async def open(self, computer, name, target):
        """What a file, a directory or an address holds: (dir | file | page, its full name, its text)."""
        page = "://" in target
        code, out, err = await self._inside(computer, name, "files", "page" if page else "open", target)
        kind, _, rest = out.decode(errors="replace").partition("\n")
        title, _, text = rest.partition("\n")
        if code:
            raise FileNotFoundError(plain(err) or text.strip() or "it did not open")
        return kind, title, text

    async def retire(self, name):
        for c in self.computers:
            try:
                await self._inside(c, name, "retire", timeout=20)
            except Exception as e:
                self.log(f"closing the terminal of {name} on {c}: {e}")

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
                               for m in ["hub", "social", *self.computers]))
