"""What it costs to keep several adapters over one base. Run after run.py; uses its saved adapters."""

import statistics
import time

import mlx.core as mx
from mlx_lm import load
from mlx_lm.models.cache import make_prompt_cache
from mlx_lm.tuner.lora import LoRALinear

from sleep import ADAPTERS, MODEL, Mind

mind = Mind()
paths = sorted(ADAPTERS.glob("*/adapters.safetensors"))[:16]
TOKENS = 100


def answer(model, prompt, rows):
    """Greedy decoding of one prompt in several rows for a fixed number of tokens."""
    cache = make_prompt_cache(model)
    y = mx.argmax(model(mx.array([prompt] * rows), cache=cache)[:, -1], axis=-1)
    out = [y]
    mx.eval(y)
    began = time.perf_counter()
    for _ in range(TOKENS - 1):
        y = mx.argmax(model(y[:, None], cache=cache)[:, -1], axis=-1)
        mx.eval(y)
        out.append(y)
    rate = rows * (TOKENS - 1) / (time.perf_counter() - began)
    return [mind.tokenizer.decode(row).split("<|im_end|>")[0] for row in mx.stack(out, axis=1).tolist()], rate


before = mx.get_active_memory()
held = []
for path in paths:
    adapter = mx.load(str(path))
    mx.eval(adapter)
    held.append(adapter)
print(f"{len(held)} adapters held in memory: {(mx.get_active_memory() - before) / 1e6 / len(held):.1f} MB each")

took = []
for i in range(48):
    began = time.perf_counter()
    mind.wear(held[i % len(held)])
    took.append(time.perf_counter() - began)
print(f"switch adapter in process: median {statistics.median(took) * 1000:.2f} ms")

prompt = mind.prompt("Mira", "What is the name of Sela's sorting program?")
plain, _ = load(str(MODEL))
for rows in (1, 8):
    rates = {"base": [], "adapter": []}
    for _ in range(5):
        rates["base"].append(answer(plain, prompt, rows)[1])
        rates["adapter"].append(answer(mind.model, prompt, rows)[1])
    print(f"{rows} row(s), tokens/s in total: " + ", ".join(f"{k} {statistics.median(v):.0f} ({min(v):.0f}-{max(v):.0f})" for k, v in rates.items()))

alone = []
for adapter in held:
    mind.wear(adapter)
    alone += answer(mind.model, prompt, 1)[0]

# A different adapter in every row of one batch: stack A and B along the batch axis; matmul does the rest.
layers = [(name, m) for name, m in mind.model.named_modules() if isinstance(m, LoRALinear)]
for rows in (8, len(held)):
    for name, module in layers:
        module.lora_a = mx.stack([held[i][name + ".lora_a"] for i in range(rows)])
        module.lora_b = mx.stack([held[i][name + ".lora_b"] for i in range(rows)])
    mx.eval(mind.model.trainable_parameters())
    runs = [answer(mind.model, prompt, rows) for _ in range(5)]
    same = sum(a == b for a, b in zip(runs[0][0], alone))
    rates = [r for _, r in runs]
    print(f"{rows} different adapters in one batch: {statistics.median(rates):.0f} tokens/s in total ({min(rates):.0f}-{max(rates):.0f}), "
          f"{same}/{rows} answers identical to the one-at-a-time ones, {len(set(alone[:rows]))} distinct answers")
