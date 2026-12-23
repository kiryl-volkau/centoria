"""Start one world: its machines, its inhabitants, the keeper's page, and time."""
import asyncio
import os
import tomllib
from pathlib import Path

from aiohttp import web

from . import apps
from .machines import Machines
from .mind import Halt, Router
from .social import Social
from .store import Store
from .web import make_app
from .world import World


async def forward(reader, writer, host="hub", port=3000):
    """The hub lives on the closed network; this lets the keeper's browser reach it."""
    try:
        up_reader, up_writer = await asyncio.open_connection(host, port)
    except OSError:
        writer.close()
        return

    async def pipe(source, sink):
        try:
            while data := await source.read(65536):
                sink.write(data)
                await sink.drain()
        except OSError:
            pass
        finally:
            sink.close()

    await asyncio.gather(pipe(reader, up_writer), pipe(up_reader, writer))


async def build(name, mind=None, log=print):
    read = lambda: tomllib.loads(Path(f"/app/worlds/{name}.toml").read_text())
    board = read()
    Path(f"/data/{name}").mkdir(parents=True, exist_ok=True)
    store = Store(f"/data/{name}/world.db")
    try:
        mind = mind or Router(store, board, limits=lambda: read()["mind"].get("budget"))
    except (Halt, ValueError) as e:
        raise SystemExit(f"This world does not start: {e}")
    computers = [f"computer-{i + 1}" for i in range(sum(p.get("computers", 0) for p in board["places"]))]
    machines = Machines(name, os.environ["KEEPER_USER"], os.environ["KEEPER_PASSWORD"], computers, log=log)
    await machines.up()
    machines.social = await Social.start(machines, store, board, log)
    world = World(name, board, store, mind, machines, log=log)
    await world.found()
    return world


async def main():
    name = os.environ.get("WORLD", "first")
    world = await build(name)
    app = make_app(world, os.environ["KEEPER_USER"], os.environ["KEEPER_PASSWORD"], os.environ["SECRET"])
    await apps.start(app, world)
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    await web.TCPSite(runner, "0.0.0.0", 8000).start()
    await asyncio.start_server(forward, "0.0.0.0", 3000)
    if world.machines.social:
        pages = web.AppRunner(world.machines.social.site(), access_log=None)
        await pages.setup()
        await web.TCPSite(pages, "0.0.0.0", 3001).start()
    print(f"world {name} is up", flush=True)
    await world.live()


if __name__ == "__main__":
    asyncio.run(main())
