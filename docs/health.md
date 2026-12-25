# Bodies, care and dangerous magic

A body is part of the physical world. A resident can place a hand on another person's shoulder, steady them, share a load, pull them clear of a moving object, let go, collide or exert enough force to hurt them. The simulation also allows deliberate injury, including death. A blow or a shot is an ordinary possibility since [decision 60](decisions.md#60-the-engine-forbids-no-quarrel-people-do), and techniques of arms are learned from people in worlds with the part `mastery`. Never give the model suggestions, a combat tutorial, target rankings, experience rewards or knowledge of damage values. General interaction is discoverable. No promise is made about what a model can infer.

## Server state and experience

| Hidden state | What the person may feel | What another can perceive |
| --- | --- | --- |
| Vitality and serious injury | Faintness, worsening weakness or loss of consciousness | Faltering movement, collapse, response to speech |
| Hands, arms, legs and torso | Pain on motion, poor grip, weight hard to bear | Dropped item, limp, guarded posture |
| Energy, food reserve, recovery | Hunger, effort, exhaustion, relief | Slower work, resting, asking for help |
| Exposure and body warmth | Cold, heat, discomfort, gradual relief | Shivering, moving from shelter, impaired coordination |
| Stress and recollection | A remembered sensation associated with a place or event | Only speech, gestures and actions actually made |

Start with an internal vitality scale from 0 to 100, a small set of region-specific impairments, reserves and persistent exposure intervals. These numbers are provisional. The Keeper can inspect them in a privileged view only. No resident access through prompts, debug strings, action lists, transcripts, directory names, computer APIs, magic output or floating health bars. A person may describe symptoms and be wrong. Keep felt pain distinct from severity. Silence is not proof of well-being.

## Shared resolution

1. Evaluate reach, contact surfaces, attachment, support, relative motion, strength and material. Use general verbs such as reach, hold, pull, push, carry, release, place and use. A willing participant can coordinate. Others may withdraw, brace, object or move. Resolve simultaneous contact on the server with a bounded chance to react. A resident cannot directly set another's position or condition.
2. Integrate impact, sustained load, heat, cold and deprivation over simulated time. Use cumulative dose and recovery for ongoing exposure. Count a collision once per contact episode, independent of frame rate. Avoid double counting a magical cause and its physical consequence. Ordinary brush contact, waking up and mundane walking must be safe under normal conditions. Spawn bodies on valid ground with clearance. No injury from a rendering correction, restart or model latency.
3. Derive sensations, grip, pace and capacity from the updated body. Interrupt unsafe or impossible work at the first material threshold, giving people a chance to respond. A conscious person can stop, rest, signal, seek shelter or assist someone. Collapse releases held tools, invalidates dangerous manual controls and interrupts old plans. Unconscious people do not receive conversational turns.
4. Recovery depends on actual rest, nourishment, warmth, changed surroundings and available care. Let helpers carry someone, bring supplies and remain nearby. Persist partial recovery and lasting limitations. No instant reset at morning. Severe untreated harm, sustained deprivation, an accident, a physical act, a magical consequence or old age can be fatal. Zero vitality commits death once. Use the [same death transaction](generations.md#death-and-inheritance) for every cause.
5. Preserve the source chain, contact, symptom onset, intervention and outcome. Only local witnesses see the relevant sights or sounds. A later account may conflict with the evidence. Never equate physical causation with guilt, automatic hostility, criminal status or a prescribed punishment. No scripted feud or inevitable reconciliation.

## Illness, creatures and care

People fall ill and can pass some illnesses on. Rest, warmth, food and somebody's care decide much of the outcome. Animals live by care too, see [decision 84](decisions.md#84-animals-live-by-care-and-people-fall-ill). Creatures under the ground and in wild country can wound and kill, and shun things that people can find out. They never go for anybody under thirteen.

Where people [dig](world.md#digging), a roof that falls wounds and buries whoever is below until somebody digs them out. Stale air makes tired and slow, and water rises in a gallery that nobody bails. Falling earth spares anybody under thirteen.

## Bodies that are not like others

With the parts `strange` and `modules` a body can be [changed](world.md#abilities-nobody-thought-of). It runs through the same rules as any other.

| What is added | How it acts |
| --- | --- |
| A need of its own | It grows over hours or days, asks, torments and in the end drives the person. What stills it depends on the body |
| Something it cannot bear | Daylight, a metal, a sound or a place does harm while the body is exposed to it. The person feels it and goes out of it |
| Strengths | More force, speed, sight at night, wounds that close, not ageing. A deathless body falls as if dead and rises, unless what ends it was used |
| Another form | Only a body has forms. Whoever carries it stays the same person with the same memories |
| Passing on | By a bite, a touch or another act. It grows unseen for a while before it shows |

- Others see signs and may keep away, look for a cure, or nurse. Nobody is told what it is.
- What passes on by itself always has a cure that can be found. What God laid on somebody goes only when God takes it back.
- A need left unstilled for long wastes the body and can be fatal. The hunger of a module that came by chance or from an altar makes ill and does not kill. What God wished for does what the wish says.
- Nobody under thirteen is harmed, turned or fed on. A visitor or player is changed only by their own yes. Couples and children still need two adults who both agree, whatever a body wants.

## Magic changes ordinary conditions

| Gift | A useful possibility | Risk the server resolves |
| --- | --- | --- |
| Heat | A warmer room, dried lumber or melted snow | Excess heat accumulates, ignitable dry material can burn and exposure can be fatal |
| Air | A breeze, ventilation or a moving sail | Unsecured objects can shift, people can lose footing, fire can spread |
| Bond | A stronger temporary joint or support | Extra load transfers to other parts. On expiry recalculate stresses and possible collapse |
| Echo | A preserved voice, teaching or a signal | Actual audibility, confusion and mistaken testimony. No arbitrary injury just because a voice is magical |

Apply range, duration, effort, maximum intensity, obstruction, material and recovery. Each source has a finite lifetime. For fire keep heat, moisture, fuel, ventilation and neighboring spread on active terrain cells. Rain or intervention can change the outcome. Heat can transfer across materials. Stop at ignition, structural failure and body thresholds even when the visitor is away. A fatal consequence may happen after the caster has left. Do not award an intentional kill or provide a list of lethal uses. No gift reads a hidden body score or revives the dead. An [ability](world.md#the-giving-at-sixteen) or God may call somebody back, in worlds with those parts. An ability that comes from the altar or by chance always takes a price for it. One that God gives has the price that God wished for.

## Observation and boundary cases

The physiological model applies to all bodies, including the visitor when physically present. A disconnected visitor is withdrawn on a recorded event at a safe boundary. A disembodied Keeper cannot push, heal or injure anyone. Only the role of [God](world.md#god) acts from outside, in worlds founded with it. A paused clock freezes ongoing harm. A pending decision involving an affected person blocks irreversible time advancement for that interaction. A real outage never becomes in-world neglect.

Privately show event order, symptoms, witnessed help and known outcome. Distinguish a witnessed injury from a rumor, a survivor from someone who fully recovered, and a passing condition from long-term impairment. No off-screen violence generator, injury quota or incentives to experiment on people.
