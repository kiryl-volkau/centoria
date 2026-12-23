"""Does mlx_lm.server take an adapter per request? Start it first (see README.md)."""

import json
import sys
import time
import urllib.request

from sleep import ADAPTERS, MODEL

PROMPT = ("<|im_start|>system\nYou are Mira, an inhabitant of Centoria.<|im_end|>\n<|im_start|>user\nWhat is the name of "
          "Sela's sorting program?<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n")

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8399"


def ask(adapter, model=str(MODEL)):
    body = {"model": model, "max_tokens": 30, "temperature": 0, "stop": ["<|im_end|>"], "prompt": PROMPT}
    if adapter:
        body["adapters"] = str(ADAPTERS / adapter)
    began = time.time()
    request = urllib.request.Request(url + "/v1/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
    reply = json.load(urllib.request.urlopen(request))["choices"][0]["text"]
    print(f"{time.time() - began:5.2f}s  {adapter or 'no adapter':16} {'' if model == str(MODEL) else '(model=' + model + ')'} {reply!r}")


for adapter in (None, "mira-1-seed0", "mira-1-seed0", "oren-1-seed0", "mira-1-seed0", "oren-1-seed0", None):
    ask(adapter)
ask("mira-1-seed0", "default_model")
