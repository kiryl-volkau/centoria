"""A check of the minds that are not local, against a stand-in for all three providers. Nothing real is called.

    docker run --rm --network none -v "$PWD:/app:ro" centoria-runner python -m centoria.check_minds
"""
import asyncio
import json
import os
import tempfile

from aiohttp import web

from .mind import Halt, Router
from .store import Store
from .world import ANSWER, TOOLS, World

SAID = [{"role": "system", "content": "You are Ana."}, {"role": "user", "content": "It is morning."},
        {"role": "assistant", "content": '{"action": "look"}'}, {"role": "user", "content": "You see the hall."}]
MINDS = []
PEOPLE = [{"model": m} for m in ("anthropic:strong", "openai:strong", "codex:")]


class Provider:
    """Answers as the three providers do. next holds (status, headers, body) replies to give before the good ones."""

    def __init__(self):
        self.asked, self.next, self.busy, self.peak = [], [], 0, 0

    async def __call__(self, request):
        body = await request.json()
        self.asked.append((request.path, dict(request.headers), body))
        self.busy += 1
        self.peak = max(self.peak, self.busy)
        await asyncio.sleep(0.02)
        self.busy -= 1
        if self.next:
            status, headers, reply = self.next.pop(0)
            return web.json_response(reply, status=status, headers=headers)
        if request.path == "/v1/messages":
            form = body["output_config"].get("format")
            text = '{"do": {"action": "Say", "text": "hello"}}' if form else "I kept the hall."
            return web.json_response({"content": [{"type": "thinking", "thinking": ""}, {"type": "text", "text": text}],
                                      "stop_reason": "end_turn", "usage": {"input_tokens": 10, "output_tokens": 7,
                                      "cache_read_input_tokens": 80, "cache_creation_input_tokens": 10}})
        if request.path == "/v1/chat/completions":
            text = '{"do": {"action": "look", "at": null}}' if "response_format" in body else "I kept the hall."
            return web.json_response({"choices": [{"message": {"content": text}, "finish_reason": "stop"}], "usage": {
                "prompt_tokens": 100, "completion_tokens": 7, "prompt_tokens_details": {"cached_tokens": 64}}})
        text = '{"do": {"action": "wait"}}' if body["schema"] else "I kept the hall."
        return web.json_response({"text": text, "tokens_in": 50, "tokens_out": 5, "cached": 0})


def board(**budget):
    return {"mind": {"models": [p["model"] for p in PEOPLE], "budget": budget, "anthropic": {"parallel": 2}}, "inhabitants": []}


def router(path=None, **budget):
    b = board(**budget)
    r = Router(Store(path or tempfile.mktemp()), b, limits=lambda: b["mind"]["budget"])
    for mind in list(r.minds.values())[1:]:
        mind.backoff = 0.01
        MINDS.append(mind)
    return r, b["mind"]["budget"]


async def halted(coroutine):
    try:
        await coroutine
    except Halt as e:
        return str(e)
    raise AssertionError("nothing stopped it")


def refused(**budget):
    try:
        router(**budget)
    except Halt as e:
        return str(e)
    raise AssertionError("it started")


async def main():
    keys = {"ANTHROPIC_API_KEY": "sk-ant-secret1", "OPENAI_API_KEY": "sk-secret2", "CODEX_BRIDGE_SECRET": "secret3"}
    plenty = {"input_tokens": 10**6, "output_tokens": 10**6, "codex_calls": 100}
    provider, app = Provider(), web.Application()
    app.router.add_post("/{path:.*}", provider)
    runner = web.AppRunner(app)
    await runner.setup()
    await web.TCPSite(runner, "127.0.0.1", 8999).start()
    os.environ.update(ANTHROPIC_BASE_URL="http://127.0.0.1:8999", OPENAI_BASE_URL="http://127.0.0.1:8999/v1",
                      CODEX_BRIDGE_URL="http://127.0.0.1:8999")
    for key in keys:
        os.environ.pop(key, None)
    print("no key:   ", refused(**plenty))
    os.environ.update(keys)
    print("no budget:", refused())
    assert not provider.asked, "a refusal sends nothing"

    r, _ = router(**plenty)
    for person, action in zip(PEOPLE, (("say", {"text": "hello"}), ("look", {}), ("wait", {}))):
        reply = await r.chat(person["model"], SAID, TOOLS, actor="Ana")
        assert reply["calls"] == [action], reply
        assert json.loads(reply["content"]) == {"action": action[0], **action[1]}
        night = await r.chat(person["model"], SAID[:2], actor="Ana")
        assert night["content"] == "I kept the hall." and not night["calls"]
        print("one action:", person["model"], action, reply["tokens_in"], "in", reply["tokens_out"], "out")
    path, headers, body = provider.asked[0]
    assert headers["x-api-key"] == keys["ANTHROPIC_API_KEY"] and body["system"][0]["cache_control"]
    assert "temperature" not in body and body["output_config"]["format"]["schema"]["type"] == "object"
    form = provider.asked[2][2]["response_format"]["json_schema"]
    assert form["strict"] and all(set(a["required"]) == set(a["properties"]) for a in form["schema"]["properties"]["do"]["anyOf"])
    paid = r.paid()
    assert paid["total"] == {"input_tokens": 400, "output_tokens": 28, "codex_calls": 2}, paid
    assert "secret" not in json.dumps(paid) + json.dumps(r.budget.store.load("paid"))

    before = len(provider.asked)
    provider.next = [(429, {"retry-after": "0"}, {"error": {"type": "rate_limit_error", "message": "slow"}}),
                     (529, {}, {"error": {"type": "overloaded_error", "message": "busy"}})]
    assert (await r.chat("anthropic:strong", SAID, ANSWER))["calls"] and len(provider.asked) == before + 3
    print("retried after 429 and 529")
    provider.peak = 0
    await asyncio.gather(*(r.chat("anthropic:strong", SAID, ANSWER) for _ in range(8)))
    assert provider.peak == 2, provider.peak
    provider.next = [(401, {}, {"error": {"type": "x", "message": "bad key sk-secret2"}})]
    why = await halted(r.chat("openai:strong", SAID, ANSWER))
    assert "secret2" not in why
    print("bad key:  ", why)

    # The budget: the most a call can use has to fit; what is used survives a restart.
    path = tempfile.mktemp()
    r, limits = router(path, input_tokens=5000, output_tokens=5000, codex_calls=2)
    calls = 0
    while calls < 100:
        try:
            await r.chat("anthropic:strong", SAID, ANSWER)
            calls += 1
        except Halt as e:
            print("budget:   ", e)
            break
    assert 0 < calls < 100 and r.paid()["total"]["input_tokens"] == 100 * calls <= 5000
    sent = len(provider.asked)
    r, limits = router(path, input_tokens=5000, output_tokens=5000, codex_calls=2)
    await halted(r.chat("anthropic:strong", SAID, ANSWER))
    assert len(provider.asked) == sent, "over the budget nothing is sent"
    limits["codex_calls_per_world_day"] = 1
    r.budget.store.save("world", {"day": 1, "people": {}})
    await r.chat("codex:", SAID, ANSWER)
    print("a day:    ", await halted(r.chat("codex:", SAID, ANSWER)))
    r.budget.store.save("world", {"day": 2, "people": {}})
    await r.chat("codex:", SAID, ANSWER)
    del limits["codex_calls_per_world_day"]

    # The world stops in the middle of the hour, says so once, and goes on from there.
    world = World.__new__(World)
    world.mind, world.state, world.store = r, {"day": 2, "hour": 9, "paused": False, "people": {}}, r.budget.store
    world.wake, world.resumed, world.step = asyncio.Event(), asyncio.Event(), False
    world.resumed.set()
    waiting = [asyncio.ensure_future(world.think({"name": n, "model": "codex:"}, SAID, ANSWER)) for n in ("Ana", "Bo")]
    await asyncio.sleep(0.2)
    events = world.store.events()
    assert world.state["paused"] and len(events) == 1 and not any(w.done() for w in waiting)
    print("event:    ", events[0]["text"])
    limits["codex_calls"] = 10
    world.control(paused=False)
    assert all(a["calls"] for a in await asyncio.gather(*waiting))
    for mind in MINDS:
        if mind.http:
            await mind.http.close()
    await runner.cleanup()
    print("ok")


asyncio.run(main())
