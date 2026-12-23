"""One night for one inhabitant: a list of event lines becomes training examples, then a LoRA adapter."""

import json
import random
import re
import time
from pathlib import Path

import mlx.core as mx
import mlx.nn as nn
import mlx.optimizers as optim
from mlx.utils import tree_flatten
from mlx_lm import batch_generate, load
from mlx_lm.tuner.trainer import TrainingArgs, train
from mlx_lm.tuner.utils import linear_to_lora_layers

HERE = Path(__file__).parent
MODEL = HERE / "models/qwen3-1.7b-4bit"
ADAPTERS = HERE / "adapters"
LORA = {"rank": 8, "scale": 20.0, "dropout": 0.0}
LAYERS = 16

WRITE_QUESTIONS = """This happened to {name} on day {day}:
{line}

Write 6 different short questions about this, each with a one-sentence answer that restates the fact. Name the people \
and things involved in every question. Ask about every detail: who, what, which, where, how many. In questions and \
answers write {name} wherever the text says "you", and keep every other name as it is. Use only what is written above.
Reply with a JSON list only. Every answer is a full sentence, as in this one about another day:
[{{"q": "What did Nils use to mend the gate?", "a": "Nils mended the gate with a borrowed hammer."}}, ...]"""


class Mind:
    """One frozen base in memory and one adapter at a time laid over it."""

    def __init__(self):
        self.model, self.tokenizer = load(str(MODEL))
        self.base_bytes = mx.get_active_memory()
        self.model.freeze()
        linear_to_lora_layers(self.model, LAYERS, LORA)
        self.model.eval()
        mx.eval(self.model.parameters())
        self.blank = self.weights()

    def weights(self):
        return dict(tree_flatten(self.model.trainable_parameters()))

    def wear(self, adapter=None, strength=1.0):
        weights = adapter or self.blank
        if strength != 1.0:
            weights = {k: v * strength if k.endswith("lora_b") else v for k, v in weights.items()}
        self.model.load_weights(list(weights.items()), strict=False)
        mx.eval(self.model.trainable_parameters())

    def prompt(self, name, question, notes=""):
        system = f"You are {name}, an inhabitant of Centoria." + (f"\n\n{notes}" if notes else "")
        messages = [{"role": "system", "content": system}, {"role": "user", "content": question}]
        # This release's chat template has no enable_thinking switch; an empty think block turns thinking off.
        text = self.tokenizer.apply_chat_template(messages, add_generation_prompt=True, tokenize=False) + "<think>\n\n</think>\n\n"
        return self.tokenizer.encode(text, add_special_tokens=False)

    def ask(self, prompts, max_tokens=60):
        self.model.eval()
        return batch_generate(self.model, self.tokenizer, prompts, max_tokens=max_tokens).texts

    def examples(self, name, day, lines):
        """The inhabitant's own base model asks itself about each line. The adapter is off while it does."""
        self.wear()
        texts = self.ask([self.prompt(name, WRITE_QUESTIONS.format(name=name, day=day, line=l)) for l in lines], 600)
        made = []
        for line, text in zip(lines, texts):
            for q, a in re.findall(r'"q":\s*"(.*?)",\s*"a":\s*"(.*?)"\s*}', text, re.S):
                made.append([q, a])
            made.append([f"What do you remember from day {day}, around {line[:5]}?", line[6:]])
        return made

    def sleep(self, name, examples, start=None, epochs=10, rate=5e-5, seed=0):
        """Train from `start` (last night's adapter, or nothing). Returns the new adapter and what it cost."""
        random.seed(seed), mx.random.seed(seed)
        self.wear(start)
        data = []
        for q, a in random.sample(examples, len(examples)):
            head = self.prompt(name, q)
            data.append((head + self.tokenizer.encode(a + "<|im_end|>\n", add_special_tokens=False), len(head)))
        steps = epochs * len(data) // 4
        losses = []
        report = type("Report", (), {"on_train_loss_report": lambda _, r: losses.append(r["train_loss"]), "on_val_loss_report": lambda *_: None})()
        mx.clear_cache(), mx.reset_peak_memory()
        began = time.time()
        ADAPTERS.mkdir(exist_ok=True)
        train(self.model, optim.Adam(learning_rate=rate), data,
              args=TrainingArgs(batch_size=4, iters=steps, steps_per_report=max(1, steps // 5), steps_per_save=10**9,
                                max_seq_length=512, adapter_file=str(ADAPTERS / "last.safetensors")),
              training_callback=report)
        self.model.eval()
        return self.weights(), {"examples": len(data), "steps": steps, "seconds": round(time.time() - began, 1),
                                "peak_gb": round(mx.get_peak_memory() / 1e9, 2), "loss": [round(x, 3) for x in losses]}

    def save(self, label, adapter):
        """The directory layout mlx_lm.load and mlx_lm.server read. Returns its size in bytes."""
        path = ADAPTERS / label
        path.mkdir(parents=True, exist_ok=True)
        mx.save_safetensors(str(path / "adapters.safetensors"), adapter)
        (path / "adapter_config.json").write_text(json.dumps({"fine_tune_type": "lora", "num_layers": LAYERS, "lora_parameters": LORA}))
        return (path / "adapters.safetensors").stat().st_size
