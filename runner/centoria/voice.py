"""Everyone's voice. A speaker of the model is chosen from the name and kept for life; the stage of life moves its pitch
and pace. The sound comes from the voice container (voice/) and is kept in data/WORLD/voice."""
import asyncio
import hashlib
import os
from pathlib import Path

import aiohttp

URL = os.environ.get("VOICE_URL", "http://voice:5000")
SPEAKERS = 904
LINE_LIMIT = 1200  # characters spoken; the rest of a longer line is only read
KEPT = 600  # sounds on disk
PACE = 0.82  # the model on its own speaks faster than people do
STAGES = {"infant": (1.42, 1.0), "child": (1.28, 1.1), "youth": (1.1, 1.05), "adult": (1.0, 1.0), "elder": (0.93, 0.84)}


def stage(person, life):
    """The stage the world gives, or one read from the age where it gives none."""
    if person.get("stage"):
        return person["stage"]
    age = person["age"]
    return "child" if age < life.get("adult_age", 1) else "elder" if age >= person["lifespan"] - 2 else "adult"


def voice_of(name, stage):
    seed = hashlib.sha256(name.casefold().encode("utf-8", "replace")).digest()
    pitch, pace = STAGES.get(stage, STAGES["adult"])
    return {"speaker": int.from_bytes(seed[:4]) % SPEAKERS,
            "pitch": round(pitch * (0.96 + seed[4] / 255 * 0.08), 3), "pace": round(PACE * pace * (0.95 + seed[5] / 255 * 0.12), 3)}


async def spoken(folder, name, stage, text):
    """The path of a WAV with these words in this person's voice. None when there is no voice service."""
    ask = {"text": " ".join(text.split())[:LINE_LIMIT], **voice_of(name, stage)}
    path = Path(folder) / (hashlib.sha256(repr(sorted(ask.items())).encode("utf-8", "replace")).hexdigest() + ".wav")
    if path.exists():
        return path
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=40, connect=2)) as session:
            async with session.post(URL + "/say", json=ask) as answer:
                if answer.status != 200:
                    return None
                sound = await answer.read()
    except (aiohttp.ClientError, asyncio.TimeoutError):
        return None
    path.parent.mkdir(parents=True, exist_ok=True)
    for old in sorted(path.parent.glob("*.wav"), key=lambda p: p.stat().st_mtime)[:-KEPT]:
        old.unlink(missing_ok=True)
    part = path.with_suffix(f".{id(ask)}")
    part.write_bytes(sound)
    part.replace(path)
    return path
