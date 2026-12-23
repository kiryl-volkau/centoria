"""Fetches the model while the image is built. Its sum is checked."""
import hashlib
import sys
import urllib.request

BASE = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/libritts_r/medium/en_US-libritts_r-medium.onnx"
SUM = "10bb85e071d616fcf4071f369f1799d0491492ab3c5d552ec19fb548fac13195"

for name in ("voice.onnx.json", "voice.onnx"):
    digest = hashlib.sha256()
    with urllib.request.urlopen(BASE + name.removeprefix("voice.onnx"), timeout=30) as source, open("/model/" + name, "wb") as out:
        while piece := source.read(1 << 20):
            digest.update(piece)
            out.write(piece)
sys.exit(None if digest.hexdigest() == SUM else "the model is not the one expected")
