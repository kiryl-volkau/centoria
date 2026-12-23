# Experiment: can an inhabitant's own weights learn from its day?

This is an experiment. The simulation does not use it. It ran once, on 2026-12-23, on a MacBook
Pro (M5 Pro, 64 GB) while the local inference server was serving another model, so the timings
include contention for the GPU.

**Result.** A small adapter per inhabitant can be trained in about half a minute a night, holds
most of one day's facts, stays separate from other inhabitants' adapters, and forgets at a rate
that replay changes. Notes in the prompt
recalled as much or more in every comparison made here, and training removed
the model's ability to say it does not know something. Ollama 0.40.25 refuses to create a model
with an adapter.

## What was run

- mlx-lm 0.32.2, mlx 0.33.0, Python 3.15.3.
- Base: [Qwen/Qwen3-1.7B-MLX-4bit](https://huggingface.co/Qwen/Qwen3-1.7B-MLX-4bit), revision
  `21457c6`, 0.93 GB downloaded. A 4B model from the same publisher was the first choice; its download
  was abandoned because the connection was too slow. This is far smaller than a model the
  simulation would use, and the numbers may not carry over.
- One night: the base model writes about six questions and answers for each line of the day, the
  line itself is added as one more example, and a LoRA adapter (rank 8, last 16 layers) trains on
  them for 10 passes at learning rate 5e-5. The base never changes.
- [days.py](days.py): Mira has three days, Oren has one, ten invented events each. One hand-written
  question per event is used only for scoring, by pattern match on a greedy answer. Two seeds.
  Ten questions per day is a small sample: a difference of one or two answers means nothing.
- The learning rate, the number of passes and the wording of the question-writing prompt were
  chosen by looking at Mira's day 1 scores. Her days 2 and 3 and Oren's day were not looked at.

## Numbers

Cost of one night (about 70 examples, 175 steps):

| | |
| --- | --- |
| Writing the examples | 4 s |
| Training | 21 to 46 s |
| Training with half of two earlier days replayed | 48 to 84 s (one shorter run took 100 s) |
| Peak memory allocated by MLX, base included | 2.0 to 2.7 GB |
| Adapter on disk and in memory | 19.9 MB |

Right answers out of 10, seed 0 / seed 1, nothing in the prompt but a name and the question:

| Weights | Mira day 1 | Oren day 1 |
| --- | --- | --- |
| Base | 0 | 0 |
| Mira's adapter after day 1 | 9 / 7 | 0 / 0 |
| Oren's adapter after day 1 | 0 / 0 | 6 / 7 |
| Base with the day's lines in the prompt | 10 | 10 |

Forgetting, after three nights in a row on the same adapter:

| Share of earlier examples replayed | Day 1 | Day 2 | Day 3 |
| --- | --- | --- | --- |
| none | 2 / 2 | 3 / 1 | 10 / 10 |
| 10 % | 3 / 1 | 4 / 4 | 9 / 9 |
| 50 % | 7 / 7 | 7 / 5 | 10 / 10 |

Replay controls forgetting, but only the 50 % share clearly helped by day 3, and its cost grows with
every day kept. Scaling an adapter down fades everything in it at once: the 50 % adapter scored 24
and 22 of 30 at full strength, 20 and 20 at 0.6, 12 and 12 at 0.4, 2 and 1 at 0.2. Halving the day 1 adapter
before the second night left day 1 at 2 / 1, against 4 / 2 without halving, and did not
change how well day 2 was learned (8 / 8 both ways).

With all three days written in the prompt ([with_notes.py](with_notes.py)):

| Weights | Known facts, no notes | Known facts, with notes | Admits not knowing, with notes |
| --- | --- | --- | --- |
| Base | 1/30 | 29/30 | 5/5 |
| No replay, seeds 0 / 1 | 15 / 14 | 26 / 29 | 0/5 / 0/5 |
| 50 % replay, seeds 0 / 1 | 24 / 22 | 29 / 26 | 0/5 / 0/5 |

## What did not work

- **It stops admitting ignorance.** Asked about things no line mentions, every adapter at full
  strength invented an answer out of names and numbers it had trained on, even with the notes in
  front of it. The training examples contain no "I do not know" answers. Adding some was not tried.
- **It learns its own mistakes.** The model that writes the examples gets some wrong ("The well
  behind the hall is recommended", when the line says that well is dry). Once it copied the
  sample answer from its instructions into Mira's day, which gave her a false memory of mending a gate.
- **Training is easy to break.** At learning rate 3e-4 the model answered every question with
  "the the the". A night needs a check before its adapter replaces the previous one.
- Six ordinary-knowledge questions stayed at 6/6 in all runs. That is too few to rule out damage, and
  using tools, holding a conversation and writing code were not tested.

## Serving

Tested:

- **Ollama 0.40.25** answers `LoRA adapters are no longer supported` to a Modelfile with `ADAPTER` and to
  `adapters` in `/api/create`. Its source still passes adapters of models created earlier to its
  GGUF engine, marked as deprecated. No general adapter loading was found in its MLX engine.
- **mlx_lm.server** accepts `"adapters": "<path>"` in each request ([http_probe.py](http_probe.py)).
  It holds one model and adapter pair and reloads the base when the pair changes: a 30-token
  request took 0.7 to 0.9 s after a change and 0.25 s without one. The cost would grow with the
  base. If the request names the model `default_model`, the adapter is silently ignored.
- **In our own process** ([serving.py](serving.py)), one base stays loaded and 16 adapters sit beside it at
  19.9 MB each. Switching takes about 1 ms. One batch can also use a different adapter in every
  row: with 16 adapters all 16 answers were identical to those produced one at a time.
- Generation, noisy because of the other model: one row, 76 tokens/s for the base and 48 with an
  adapter; eight rows, 617 and 217 in total; eight different adapters in one batch, 378.

Not verified:

- Several adapters in `llama-server`. Its help lists loading several and applying them later; no
  adapter was converted or loaded.
- Fusing an adapter into a full copy of the base for Ollama. By size alone that is one whole model per
  inhabitant, on disk and for each one loaded.
- Training or serving adapters for a base of 20B or more, or a mixture-of-experts base.

## What wiring it in would take

A proposal, not a decision.

1. A small inference process on the host that keeps one MLX base and all adapters, batches
   requests from different inhabitants and speaks the API the runner uses, tool calls included.
   It would replace Ollama for these inhabitants, since an adapter fits only the base it was
   trained on.
2. A step at night that trains one inhabitant after another, scores the new adapter and
   keeps the old one if the score drops. Ten inhabitants would need roughly 4 to 8 minutes a night with this
   1.7B base and no replay. Inference would compete for the GPU meanwhile.
3. Notes stay the store of facts. On these results weights are a poor place for
   them. Whether weights are better at habits, style or a practised skill was not measured, and is
   the more useful next question. "Not knowing" examples would have to be tried first.

## Run it

```sh
cd experiments/learning
python3 -m venv .venv && .venv/bin/pip install mlx-lm==0.32.2
.venv/bin/hf download Qwen/Qwen3-1.7B-MLX-4bit --local-dir models/qwen3-1.7b-4bit \
  --revision 21457c6f51ed54a7c16e988c0844db973815c137
.venv/bin/python run.py 2        # about 14 minutes; writes results.json, with every answer
.venv/bin/python with_notes.py
.venv/bin/python serving.py
.venv/bin/python -m mlx_lm server --model "$PWD/models/qwen3-1.7b-4bit" --port 8399   # in another terminal
.venv/bin/python http_probe.py
```

The model files were fetched with curl from that revision, so the `hf download` line itself is
untested. Models, adapters and the environment are ignored by git and take about 1.8 GB.
