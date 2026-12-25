# What can a world remember?

Research directions for Centoria. The first run needs an authorized model and a durable record of experience. The training ideas below are optional. Nothing here prescribes a model,
a training framework or a second stack for the PoC.

## What has been tried

A removed experiment, preserved in repository history before the restart, trained a small adapter
per inhabitant on a 1.7-billion-parameter model in about half a minute a night, and the adapter held
most of one day's facts. Notes in the prompt recalled as much or more in every comparison, and
training removed the model's ability to say it does not know something, so the proposed new world starts with bounded notes. This historical comparison does not establish what will happen in this build.

## Start with one question

If a resident invents something and dies, can a child born later use it? A book might
survive unread, an explanation might spread by word of mouth or a project might keep
working after everyone forgets how to change it. These are different outcomes.

| Where information lives | What can carry it forward | How to distinguish it |
| --- | --- | --- |
| Shared world | Books, editions, replies, project history, demonstrations | Follow publication, exposure and later use by a different identity. |
| Personal memory | Private notes or retrieved episodes | Repeat a check with the notes unavailable. |
| Inference state | A session or saved recurrent state | Clear context and state while keeping weights fixed. |
| Learned parameters | A changed checkpoint or individual adapter | Compare the same base with and without the update in clean sessions. |

Where the board names one model, a child starts from the same base model as the first residents. A
board can name several, and in a world with the part `wits` the kind of mind is drawn at birth
([generations](generations.md#a-mind-given-at-birth)). Compare people of the same kind and care, and
note when a smaller model stood in. In a world with the part [`memory`](memory.md)
personal notes fade by detail and return by cues, so a missing answer can be ordinary forgetting. Record
whether the part was on. The world limits what an infant is told
and may say ([growing up](architecture.md#growing-up)), not what its model knows. It may already know common
programming techniques. Look for details specific to this world, such as a convention
that appeared after the base model was frozen. Shared weights that are silently trained
on all residents would leak one generation's experience into the next.

## What the first build should preserve

Keep this small and private. Reuse the run history wherever possible.

- Record each inhabitant's identity, generation, model version and any personal state or
  adapter reference separately. Use one shared frozen model where practical.
- Capture which world events a resident could see, what it actually opened, what action
  it took and the observed outcome. Preserve stable references to the relevant versions.
  Keep operator notes, credentials and unrelated private messages out of learning data.
- Save the initial board, clock settings and run configuration. Record actual turn counts,
  costs and failures. A run can be inspected even when sampling makes exact replay impossible.

## A small experiment after the first run

1. Take a snapshot before a new resident encounters a particular technique. Work on copies
   away from the observation run. Keep the original world free of tests and hints.
2. Check what a fresh instance already does. Compare against one with access to the
   relevant publication. Control other paths such as a copied repository or a chat quote.
   Test a variation that calls for applying the technique in a new situation.
3. If trying local fine-tuning, use only that resident's eligible experiences. A first
   candidate is a small per-resident [LoRA adapter](https://arxiv.org/abs/2106.09685)
   updated during sleep. Prefer outcomes you can check independently, such as a working
   change. A resident claiming success in chat is weak evidence. Save the previous version
   for rollback and keep the base unchanged.
4. Clear notes, tools, context and recurrent state for a separate comparison with the
   adapter enabled and disabled. Check an older skill too. Record gains, regressions,
   training time and memory use. Repeat across runs before attributing a difference to
   training.

A new skill, a forgotten skill and a reduced ability to learn the next skill deserve
separate measurements. Equalize opportunities to act when comparing different machines
or simulation speeds. Keep these measurements outside the inhabitants' reward system.

## Other experiments from the design discussion

- **Individual differences.** Inhabitants can differ by a drawn character, body, gifts, people and
  kind of mind, so hold these equal or record them. Start several inhabitants from identical weights and compare
  how their tools, collaborators and skills diverge. Swap only the private notes or adapter
  in a copy to see which differences follow the swap.
- **Adaptation during use.** [RWKV-7](https://arxiv.org/abs/2503.14456) updates recurrent
  state. [Test-time training layers](https://proceedings.mlr.press/v267/sun25h.html)
  learn a hidden model during processing. [Titans](https://arxiv.org/abs/2501.00663)
  explores a neural long-term memory module. Decide explicitly which state resets at
  sleep or death. These mechanisms alone give no guarantee of lifelong retention.
- **A fixed capacity.** In a separate small experiment, try a budget such as 35 million
  active parameters. Compare ordinary updates with pruning and growing an equal number of
  connections. [RigL](https://proceedings.mlr.press/v119/evci20a.html) and
  [NISPA](https://proceedings.mlr.press/v162/gurbuz22a.html) offer starting points.
  Track total storage and training overhead too. An active parameter count alone tells
  little about hardware cost or whether a model can operate a computer.
