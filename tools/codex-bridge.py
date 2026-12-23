"""Lets a world's minds use the Codex CLI on this computer, and nothing else of this computer.

The centoria launcher starts this only for a world whose board names a "codex:" model. It listens on 127.0.0.1, takes
POST /ask with the secret from .env, and runs "codex exec" once for each question. The CLI signs in by itself; this
file never reads or passes on its credentials.

What an inhabitant reads and writes reaches the model, so the model is not trusted with this computer:
- its tools for commands, files, the web, apps, plugins and MCP servers are switched off, and the owner's own Codex
  configuration, instructions and skills are not loaded;
- the CLI's permissions deny it every file;
- the CLI itself runs inside a macOS sandbox that starts no other program, reads nothing in anyone's home but its own
  state, and writes nowhere but there and in a temporary directory that is deleted afterwards."""
import hmac
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(os.environ.get("CODEX_BRIDGE_PORT", 8310))
SECRET = os.environ.get("CODEX_BRIDGE_SECRET", "")
SECONDS = 200
GATE = threading.Semaphore(4)
STATE = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").resolve()
CODEX = os.path.realpath(shutil.which("codex") or "/nowhere/codex")

OFF = ("shell_tool unified_exec view_image apps plugins remote_plugin plugin_sharing image_generation multi_agent hooks "
       "browser_use browser_use_external computer_use in_app_browser code_mode_host goals sleep_tool tool_suggest "
       "shell_snapshot workspace_dependencies skill_mcp_dependency_install external_agent_memory_import "
       "auth_elicitation tool_call_mcp_elicitation").split()
CONFIG = ['web_search="disabled"', "project_doc_max_bytes=0", "include_environment_context=false",
          "include_permissions_instructions=false", "include_apps_instructions=false", 'approval_policy="never"',
          'history.persistence="none"', "skills.include_instructions=false", "analytics.enabled=false",
          'default_permissions="mind"', 'permissions.mind.filesystem={":root"="deny"}']

JAIL = """(version 1)
(allow default)
(deny process-exec*)
(allow process-exec* (literal (param "PROGRAM")))
(deny file-write*)
(allow file-write* (subpath (param "WORK")) (subpath (param "STATE")) (literal "/dev/null"))
(deny file-read-data (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp") (subpath "/private/var/folders"))
(allow file-read-data (subpath (param "WORK")) (subpath (param "STATE")))
(deny file-read-data file-write*
""" + "\n".join(f'  ({kind} (string-append (param "STATE") "/{name}"))' for kind, names in (
    ("literal", ("AGENTS.md", "AGENTS.override.md", "config.toml", "hooks.json", "history.jsonl")),
    ("subpath", ("skills", "rules", "sessions", "archived_sessions", "plugins", "memories", "prompts"))) for name in names) + ")\n"


class Failed(Exception):
    def __init__(self, status, why):
        super().__init__(why)
        self.status = status


def ask(model, effort, messages, schema):
    if not re.fullmatch(r"[A-Za-z0-9][\w.-]*|", model) or not re.fullmatch(r"[a-z]*", effort):
        raise Failed(400, "that is not the name of a model or an effort")
    work = Path(tempfile.mkdtemp(prefix="centoria-mind-")).resolve()
    try:
        room = work / "room"  # where the CLI is told it is; empty
        room.mkdir()
        (work / "system.md").write_text("\n\n".join(m["content"] for m in messages if m["role"] == "system"))
        said = "\n\n".join(m["content"] if m["role"] == "user" else f"You chose: {m['content']}"
                           for m in messages if m["role"] != "system")
        command = ["/usr/bin/sandbox-exec", "-p", JAIL, "-D", f"PROGRAM={CODEX}", "-D", f"WORK={work}", "-D", f"STATE={STATE}",
                   CODEX, "exec", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check",
                   "--no-subagents", "--color", "never", "--json", "-C", str(room)]
        for feature in OFF:
            command += ["--disable", feature]
        for line in [*CONFIG, f"model_instructions_file={json.dumps(str(work / 'system.md'))}",
                     *([f'model_reasoning_effort="{effort}"'] if effort else []), *EXTRA]:
            command += ["-c", line]
        if schema:
            (work / "schema.json").write_text(json.dumps(schema))
            command += ["--output-schema", str(work / "schema.json")]
        if model:
            command += ["-m", model]
        # Only these variables: an API key in the owner's shell would be billed in place of the subscription.
        env = {k: os.environ[k] for k in ("HOME", "USER", "LOGNAME", "LANG", "CODEX_HOME") if k in os.environ}
        env.update(PATH="/usr/bin:/bin", TMPDIR=str(work))
        run = subprocess.Popen([*command, "-"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               cwd=room, env=env, text=True, start_new_session=True)
        try:
            out, _ = run.communicate(said, timeout=SECONDS)
        except subprocess.TimeoutExpired:
            os.killpg(run.pid, signal.SIGKILL)
            run.communicate()
            raise Failed(504, f"the CLI did not finish in {SECONDS} seconds")
        return answer(out)
    finally:
        shutil.rmtree(work, ignore_errors=True)


def answer(out):
    text, usage, why = None, None, "the CLI gave no answer"
    for line in out.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        item = event.get("item") or {}
        if event.get("type") == "item.completed" and item.get("type") == "agent_message":
            text = item["text"]
        elif event.get("type") == "turn.completed":
            usage = event.get("usage") or {}
        elif event.get("type") in ("error", "turn.failed"):
            why = str(event.get("message") or (event.get("error") or {}).get("message"))
    if text is None or usage is None:
        why = why.replace(str(Path.home()), "~")[:300]
        final = re.search(r"usage limit|quota|log ?in|sign ?in|unauthorized|not supported|does not exist|40[0134]", why, re.I)
        raise Failed(402 if final else 502, why)
    return {"text": text, "tokens_in": usage.get("input_tokens", 0), "tokens_out": usage.get("output_tokens", 0),
            "cached": usage.get("cached_input_tokens", 0)}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # no prompt and no header is written anywhere

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        size = int(self.headers.get("content-length") or 0)
        if not hmac.compare_digest(self.headers.get("x-bridge-secret", "").encode(), SECRET.encode()):
            return self.reply(401, {"error": {"type": "secret", "message": "wrong secret"}})
        if self.path != "/ask" or size > 1_000_000:
            return self.reply(404, {"error": {"type": "request", "message": "POST /ask, up to a megabyte"}})
        try:
            body = json.loads(self.rfile.read(size))
            with GATE:
                self.reply(200, ask(body.get("model") or "", body.get("effort") or "", body["messages"], body.get("schema")))
        except Failed as e:
            self.reply(e.status, {"error": {"type": "codex", "message": str(e)}})
        except (ValueError, KeyError, TypeError) as e:
            self.reply(400, {"error": {"type": "request", "message": type(e).__name__}})


EXTRA = []  # more -c lines; the check of the jail points the CLI at a stand-in model with them

if __name__ == "__main__":
    if len(SECRET) < 32:
        sys.exit("codex-bridge: CODEX_BRIDGE_SECRET has to be set, at least 32 characters")
    if sys.platform != "darwin" or not os.path.exists("/usr/bin/sandbox-exec"):
        sys.exit("codex-bridge: runs on macOS only, because it relies on the macOS sandbox to keep the model from this computer")
    if not os.path.exists(CODEX):
        sys.exit("codex-bridge: the Codex CLI is not installed")
    status = subprocess.run([CODEX, "login", "status"], capture_output=True, text=True)
    if "ChatGPT" not in status.stdout + status.stderr:
        sys.exit("codex-bridge: the Codex CLI is not signed in with ChatGPT; run: codex login")
    print(f"codex-bridge listens on 127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
