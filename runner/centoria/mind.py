"""Minds. An inhabitant thinks through one interface: chat(model, messages, tools) -> answer.

An action is one JSON object, {"action": name, ...arguments}. The model's reply is constrained to that shape,
so a small open-weight model cannot answer with anything that is not an action."""
import asyncio
import json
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
    properties = {"action": {"type": "string", "enum": [t["function"]["name"] for t in tools]}}
    for t in tools:
        for key, value in t["function"]["parameters"]["properties"].items():
            properties[key] = {"type": value["type"]}
    return {"type": "object", "required": ["action"], "properties": properties}


def read(text, tools):
    """The one action in a reply, with only the arguments that action takes. None when it is not an action."""
    try:
        reply = json.loads(text)
        known = next(t["function"] for t in tools if t["function"]["name"] == reply["action"])
    except (ValueError, KeyError, TypeError, StopIteration):
        return None
    return known["name"], {k: reply[k] for k in known["parameters"]["properties"] if reply.get(k) not in (None, "")}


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
                "calls": [call] if call else [], "ms": ms,
                "tokens_in": data.get("prompt_eval_count", 0), "tokens_out": data.get("eval_count", 0)}
