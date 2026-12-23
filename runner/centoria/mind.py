"""Minds. An inhabitant thinks through one interface: chat(model, messages, tools) -> answer.

An action is one JSON object, {"action": name, ...arguments}. The model's reply is constrained to that shape,
so a small open-weight model cannot answer with anything that is not an action.

A board names a mind as PROVIDER:MODEL. "ollama:qwen3.5:4b", or a name with no provider, is a local model.
"anthropic:MODEL" and "openai:MODEL" are reached over an API that costs money, "codex:MODEL" through the Codex CLI
on the host and its owner's subscription. These need a key in the environment and a budget on the board, and
Router refuses to send anything without both."""
import asyncio
import json
import os
import random
import re
import time

import aiohttp


def describe(tools):
    """The actions as an inhabitant reads them."""
    lines = []
    for t in tools:
        f = t["function"]
        required = f["parameters"]["required"]
        example = {"action": f["name"], **{k: 1 if v["type"] == "integer" else "..."
                                           for k, v in f["parameters"]["properties"].items() if k in required}}
        optional = [f"{k}: {v['description'].removeprefix('(optional) ')}"
                    for k, v in f["parameters"]["properties"].items() if k not in required]
        lines.append(f"- {json.dumps(example)}: {f['description']}" + (f" Optional: {'; '.join(optional)}." if optional else ""))
    return "\n".join(lines)


def shape(tools):
    """One flat object per action, so that an action cannot come without the arguments it needs."""
    return {"anyOf": [{
        "type": "object", "additionalProperties": False,
        "required": ["action", *t["function"]["parameters"]["required"]],
        "properties": {"action": {"type": "string", "enum": [t["function"]["name"]]},
                       **{k: {"type": v["type"]} for k, v in t["function"]["parameters"]["properties"].items()}},
    } for t in tools]}


def read(text, tools):
    """The one action in a reply, with only the arguments that action takes. None when it is not an action."""
    try:
        reply = json.loads(text)
        known = next(t["function"] for t in tools if t["function"]["name"] == reply["action"])
    except (ValueError, KeyError, TypeError, StopIteration):
        return None
    return known["name"], {k: reply[k] for k in known["parameters"]["properties"] if reply.get(k) not in (None, "")}


def fitted(messages, room=15000, whole=4):
    """What a mind is sent when an hour has grown longer than its context: the oldest results and the oldest
    written files shortened first, the last few messages whole. The record keeps everything."""
    messages, size = list(messages), sum(len(m["content"]) for m in messages)
    for i in range(2, len(messages) - whole):
        if size <= room:
            break
        old = messages[i]["content"]
        if len(old) <= 300:
            continue
        if messages[i]["role"] == "assistant":
            call = {k: v[:200] if isinstance(v, str) else v for k, v in json.loads(old).items()}
            new = json.dumps(call)
        else:
            new = old[:200] + "\n[...]\n" + old[-60:]
        messages[i] = {**messages[i], "content": new}
        size -= len(old) - len(new)
    return messages


class Ollama:
    """Open-weight models served by Ollama on the host."""

    def __init__(self, url, parallel=4):
        self.url = url.rstrip("/")
        self.gate = asyncio.Semaphore(parallel)
        self.http = None

    async def chat(self, model, messages, tools=None, actor=None, max_tokens=300):
        body = {"model": model, "messages": messages, "stream": False, "think": False,
                "keep_alive": "30m", "options": {"temperature": 0.8, "num_predict": max_tokens}}
        if tools:
            body["format"] = shape(tools)
        if self.http is None:
            self.http = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=300))
        async with self.gate:
            started = time.monotonic()
            for attempt in range(3):
                try:
                    async with self.http.post(self.url + "/api/chat", json=body) as response:
                        data = await response.json()
                        if response.status == 200:
                            break
                        error = data.get("error", response.status)
                except (aiohttp.ClientError, asyncio.TimeoutError) as e:
                    error = repr(e)
                await asyncio.sleep(2 * (attempt + 1))
            else:
                raise RuntimeError(f"model {model} did not answer: {error}")
            ms = int((time.monotonic() - started) * 1000)
        content = (data["message"].get("content") or "").strip()
        call = read(content, tools) if tools else None
        if tools:  # keep the action alone; anything else in the reply is not recorded
            content = json.dumps({"action": call[0], **call[1]}) if call else ""
        return {"message": {"role": "assistant", "content": content}, "content": content,
                "calls": [call] if call else [], "ms": ms, "cut": data.get("done_reason") == "length",
                "tokens_in": data.get("prompt_eval_count", 0), "tokens_out": data.get("eval_count", 0)}


# ---- minds that spend something of the owner's

class Halt(Exception):
    """No such call can be made now, and asking again changes nothing until the keeper does something."""

    def __init__(self, why, budget=False):
        super().__init__(why)
        self.budget = budget


def split(name):
    provider, _, model = name.partition(":")
    if provider == "codex" or provider in ("ollama", "anthropic", "openai") and model:
        return provider, model
    return "ollama", name


class Budget:
    """The hard limits on what paid minds use. Before a call the most it could use is held, and a call that might not
    fit is not sent. What was used is kept in the world's database, so a restart forgets nothing.
    limits() gives the board's [mind] budget as it is now: a limit raised there counts without a restart."""
    KINDS = ("input_tokens", "output_tokens", "codex_calls")

    def __init__(self, store, limits):
        self.store, self.read = store, limits
        self.limits = self.checked(limits())
        zero = dict.fromkeys(self.KINDS, 0)
        self.used = {"calls": 0, "cached": 0, "day": 0, "total": {**zero}, "today": {**zero}, "held": {**zero},
                     **store.load("paid", {})}
        for kind, n in self.used["held"].items():  # on their way when the runner stopped, so perhaps billed
            self.used["total"][kind] += n
            self.used["today"][kind] += n
        self.used["held"] = {**zero}

    def checked(self, limits):
        limits = {} if limits is None else limits
        known = {*self.KINDS, *(k + "_per_world_day" for k in self.KINDS)}
        if not isinstance(limits, dict) or set(limits) - known or any(type(v) is not int or v < 0 for v in limits.values()):
            raise ValueError(f"the board's [mind] budget takes whole numbers for {', '.join(sorted(known))}")
        return {**dict.fromkeys(self.KINDS, 0), **limits}

    def refresh(self):
        try:
            self.limits = self.checked(self.read())
        except (OSError, ValueError):  # a board in the middle of an edit: the last good limits stand
            pass
        day = (self.store.load("world") or {}).get("day", 0)
        if self.used["day"] != day:
            self.used.update(day=day, today=dict.fromkeys(self.KINDS, 0))

    def over(self, most, held):
        """The limits that a call using this much could pass."""
        found = []
        for kind, n in most.items():
            for key, used in ((kind, self.used["total"][kind]), (kind + "_per_world_day", self.used["today"][kind])):
                if key in self.limits and used + n + held * self.used["held"][kind] > self.limits[key]:
                    found.append(f"{used:,} of {self.limits[key]:,} {key.replace('_', ' ')} used")
        return found

    async def hold(self, most):
        while True:
            self.refresh()
            if found := self.over(most, held=False):
                raise Halt(f"the next paid call could pass the budget: {'; '.join(found)}", budget=True)
            if not self.over(most, held=True):
                break
            await asyncio.sleep(0.2)  # calls on their way hold the rest, and most of it comes back
        for kind, n in most.items():
            self.used["held"][kind] += n
        self.store.save("paid", self.used)

    def settle(self, held, used=None, cached=0):
        """Give back what was held and count what was used; used is None when nothing was billed."""
        for kind, n in held.items():
            self.used["held"][kind] -= n
        if used:
            self.refresh()
            self.used["calls"] += 1
            self.used["cached"] += cached
            for kind, n in used.items():
                self.used["total"][kind] += n
                self.used["today"][kind] += n
        self.store.save("paid", self.used)

    def public(self):
        self.refresh()
        return {**{k: self.used[k] for k in ("calls", "cached", "total", "today")}, "limits": self.limits,
                "left": {k: max(0, self.limits[k] - self.used["total"][k]) for k in self.KINDS}}


class Paid:
    """What these providers have in common: the key, the limit on calls at once, retries, and the budget."""
    name = key_name = effort = ""
    seconds, attempts = 180, 5
    backoff = 1.0  # seconds before the second attempt, doubled each time
    failure_counts = False  # whether a call that failed on the provider's side has used something

    def __init__(self, budget, options, url, room):
        self.budget, self.url, self.room = budget, url.rstrip("/"), room
        self.key = os.environ.get(self.key_name, "").strip()
        self.effort = options.get("effort", self.effort)
        self.gate = asyncio.Semaphore(options.get("parallel", 4))
        self.http = None

    def most(self, size, max_tokens):
        """The most a call can use. A token is at least one byte; the provider adds a few of its own."""
        return {"input_tokens": size + 1000, "output_tokens": max_tokens}

    def spent(self, counted):
        return {"input_tokens": counted[0], "output_tokens": counted[1]}

    def clean(self, text):
        """A provider's own words, without anything that looks like a key."""
        text = str(text).replace(self.key, "[key]") if self.key else str(text)
        return re.sub(r"\b(sk|key)-[\w*.-]+", "[key]", text)[:200]

    async def chat(self, model, messages, tools=None, actor=None, max_tokens=300):
        # Hidden reasoning counts as output, so there is room for it beside the reply. It is never kept.
        path, headers, body = self.request(model, messages, tools, max_tokens + self.room)
        data = json.dumps(body, ensure_ascii=False).encode()
        held = self.most(len(data), max_tokens + self.room)
        if self.http is None:
            self.http = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=self.seconds, connect=20))
        async with self.gate:
            started, tokens_in, tokens_out = time.monotonic(), 0, 0
            for attempt in range(self.attempts):
                reply, counted, used, wait = None, None, held, None  # unless known otherwise, a call sent was billed
                await self.budget.hold(held)
                try:
                    async with self.http.post(self.url + path, data=data, allow_redirects=False,
                                              headers={"content-type": "application/json", **headers}) as response:
                        if response.status == 200:
                            reply = await response.json(content_type=None)
                            counted = self.usage(reply)
                            if counted:
                                used = self.spent(counted)
                            content, end = self.words(reply)
                        else:
                            if not (self.failure_counts and response.status >= 500):
                                used = None
                            error = f"HTTP {response.status}"
                            wait = self.refused(model, response, await response.text())
                except aiohttp.ClientConnectorError:
                    used, error = None, "no connection"
                except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, KeyError, TypeError, AttributeError) as e:
                    reply, error = None, type(e).__name__
                finally:
                    self.budget.settle(held, used, counted[2] if counted else 0)
                if counted:
                    tokens_in, tokens_out = tokens_in + counted[0], tokens_out + counted[1]
                if reply is not None:
                    if end != "again":
                        break
                    error = "the reply did not keep to its form"
                if attempt < self.attempts - 1:
                    await asyncio.sleep(self.backoff * 2 ** attempt * random.uniform(1, 1.3) if wait is None else wait)
            else:
                raise RuntimeError(f"model {self.name}:{model} did not answer: {error}")
            ms = int((time.monotonic() - started) * 1000)
        call = None
        if tools:
            call = read(unwrapped(content), tools) if end == "whole" else None
            content = json.dumps({"action": call[0], **call[1]}) if call else ""
        return {"message": {"role": "assistant", "content": content}, "content": content,
                "calls": [call] if call else [], "ms": ms, "cut": end == "cut",
                "tokens_in": tokens_in, "tokens_out": tokens_out}

    def refused(self, model, response, text):
        """How long to wait before asking again (None: the usual backoff), or Halt when asking again is no use."""
        status, headers = response.status, response.headers
        try:
            error = json.loads(text)["error"]
            why = self.clean(f"{error.get('code') or error.get('type')}: {error.get('message')}")
        except (ValueError, KeyError, TypeError, AttributeError):
            why = "no reason given"
        if status in (401, 403):
            why = f"it does not accept what {self.key_name} holds"  # its own words can repeat part of the key
        final = status not in (408, 409, 429) and status < 500 or status == 429 and re.search(
            r"insufficient_quota|credit_balance|billing|usage_limit|spend", why)
        if final or headers.get("x-should-retry") == "false":
            raise Halt(f"{self.name}:{model} refused the call (HTTP {status}): {why}")
        try:
            wait = float(headers.get("retry-after", ""))
        except ValueError:
            return None
        if wait > 300:
            raise Halt(f"{self.name}:{model} asks to wait {wait:.0f} seconds (HTTP {status}): {why}")
        return max(0.0, wait)


def wrapped(tools, nulls):
    """shape() as these providers take it: an object at the root; with nulls, every argument present and null when unused."""
    kinds = shape(tools)["anyOf"]
    for kind in kinds:
        must, have = kind["required"], kind["properties"]
        kind["properties"] = {k: have[k] for k in sorted(have, key=lambda k: k not in must)}
        if nulls:
            kind["properties"] = {k: v if k in must else {"type": [v["type"], "null"]} for k, v in kind["properties"].items()}
            kind["required"] = list(kind["properties"])
    return {"type": "object", "additionalProperties": False, "required": ["do"], "properties": {"do": {"anyOf": kinds}}}


def unwrapped(text):
    try:
        do = json.loads(text)["do"]
        return json.dumps({**do, "action": do["action"].lower()})  # a model can change the case of an enum
    except (ValueError, KeyError, TypeError, AttributeError):
        return ""


class Anthropic(Paid):
    """The Messages API. https://platform.claude.com/docs/en/build-with-claude/structured-outputs"""
    name, key_name, effort = "anthropic", "ANTHROPIC_API_KEY", "low"

    def request(self, model, messages, tools, max_tokens):
        cache = {"type": "ephemeral"}  # a person's system text, and the hour so far, are read again by the next call
        system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
        said = [{"role": m["role"], "content": m["content"]} for m in messages if m["role"] != "system"]
        said[-1]["content"] = [{"type": "text", "text": said[-1]["content"], "cache_control": cache}]
        body = {"model": model, "max_tokens": max_tokens, "messages": said,
                "system": [{"type": "text", "text": system, "cache_control": cache}]}
        output = {"effort": self.effort} if self.effort else {}
        if tools:
            output["format"] = {"type": "json_schema", "schema": wrapped(tools, nulls=False)}
        if output:
            body["output_config"] = output
        return "/v1/messages", {"x-api-key": self.key, "anthropic-version": "2026-10-21"}, body

    def usage(self, reply):
        u = reply.get("usage")
        if not u:
            return None
        cached = u.get("cache_read_input_tokens") or 0  # input_tokens leaves out what the cache read and wrote
        return u["input_tokens"] + cached + (u.get("cache_creation_input_tokens") or 0), u["output_tokens"], cached

    def words(self, reply):
        text = "".join(b["text"] for b in reply["content"] if b["type"] == "text").strip()
        return text, {"end_turn": "whole", "max_tokens": "cut", "schema_enforcement_failed": "again"}.get(
            reply["stop_reason"], "refused")


class OpenAI(Paid):
    """Any endpoint with OpenAI's chat completions. https://developers.openai.com/api/docs/guides/structured-outputs
    The provider caches prompts without being asked."""
    name, key_name = "openai", "OPENAI_API_KEY"

    def request(self, model, messages, tools, max_tokens):
        body = {"model": model, "max_completion_tokens": max_tokens, "messages": messages}
        if self.effort:
            body["reasoning_effort"] = self.effort
        if tools:
            body["response_format"] = {"type": "json_schema", "json_schema": {
                "name": "action", "strict": True, "schema": wrapped(tools, nulls=True)}}
        return "/chat/completions", {"authorization": f"Bearer {self.key}"}, body

    def usage(self, reply):
        u = reply.get("usage")
        if not u:
            return None
        return u["prompt_tokens"], u["completion_tokens"], (u.get("prompt_tokens_details") or {}).get("cached_tokens") or 0

    def words(self, reply):
        choice = reply["choices"][0]
        return (choice["message"].get("content") or "").strip(), {"stop": "whole", "length": "cut"}.get(
            choice.get("finish_reason"), "refused")


class Codex(Paid):
    """The Codex CLI on the host, through tools/codex-bridge.py. A subscription counts messages, so calls are counted.
    The CLI takes no limit on the length of a reply."""
    name, key_name, effort = "codex", "CODEX_BRIDGE_SECRET", "low"
    seconds, attempts, failure_counts = 240, 2, True

    def most(self, size, max_tokens):
        return {"codex_calls": 1}

    def spent(self, counted):
        return {"codex_calls": 1}

    def request(self, model, messages, tools, max_tokens):
        return "/ask", {"x-bridge-secret": self.key}, {
            "model": model, "effort": self.effort, "messages": messages, "schema": wrapped(tools, nulls=True) if tools else None}

    def usage(self, reply):
        return reply["tokens_in"], reply["tokens_out"], reply["cached"]

    def words(self, reply):
        return reply["text"].strip(), "whole"


class Router:
    """Every mind of a world behind one chat(): the prefix of a model's name says who is asked."""

    def __init__(self, store, board, limits=None):
        mind = board["mind"]
        self.budget = Budget(store, limits or (lambda: mind.get("budget")))
        room, env = mind.get("thinking_room", 2000), os.environ.get
        paid = lambda kind, url: kind(self.budget, mind.get(kind.name, {}), url, room)
        self.minds = {
            "ollama": Ollama(env("OLLAMA_URL") or "http://host.docker.internal:11434", mind.get("parallel", 4)),
            "anthropic": paid(Anthropic, env("ANTHROPIC_BASE_URL") or "https://api.anthropic.com"),
            "openai": paid(OpenAI, env("OPENAI_BASE_URL") or "https://api.openai.com/v1"),
            "codex": paid(Codex, env("CODEX_BRIDGE_URL") or "http://host.docker.internal:8310")}
        people = (store.load("world") or {"people": {}})["people"].values()
        for name in {*mind["models"], *(i["model"] for i in board["inhabitants"] if i.get("model")),
                     *(p["model"] for p in people if p["alive"])}:
            self.allowed(name)

    def allowed(self, name):
        """Refuse a mind that has no key or no budget, before anything is sent."""
        provider, _ = split(name)
        if provider == "ollama":
            return
        if not self.minds[provider].key:
            raise Halt(f"the model {name} is not a local one and {self.minds[provider].key_name} is not set in .env")
        for kind in self.minds[provider].most(0, 0):
            if not self.budget.limits[kind]:
                raise Halt(f"the model {name} is not a local one and the board's [mind] budget has no {kind}", budget=True)

    async def chat(self, model, messages, tools=None, actor=None, max_tokens=300):
        provider, name = split(model)
        if provider != "ollama":
            self.budget.refresh()
            self.allowed(model)
        return await self.minds[provider].chat(name, messages, tools, actor=actor, max_tokens=max_tokens)

    def paid(self):
        """What the keeper sees of the spending."""
        return self.budget.public()
