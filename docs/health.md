# Bodies, care and dangerous magic

A body is part of the physical world. A resident can place a hand on another person's shoulder, steady them, share a load, pull them clear of a moving object, let go, collide or exert enough force to hurt them. The simulation also allows deliberate injury, including death. Never give the model suggestions, a combat tutorial, target rankings, special attack verbs, experience rewards or knowledge of damage values. General interaction is discoverable. No promise is made about what a model can infer.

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

## Magic changes ordinary conditions

| Gift | A useful possibility | Risk the server resolves |
| --- | --- | --- |
| Heat | A warmer room, dried lumber or melted snow | Excess heat accumulates, ignitable dry material can burn and exposure can be fatal |
| Air | A breeze, ventilation or a moving sail | Unsecured objects can shift, people can lose footing, fire can spread |
| Bond | A stronger temporary joint or support | Extra load transfers to other parts. On expiry recalculate stresses and possible collapse |
| Echo | A preserved voice, teaching or a signal | Actual audibility, confusion and mistaken testimony. No arbitrary injury just because a voice is magical |

Apply range, duration, effort, maximum intensity, obstruction, material and recovery. Each source has a finite lifetime. For fire keep heat, moisture, fuel, ventilation and neighboring spread on active terrain cells. Rain or intervention can change the outcome. Heat can transfer across materials. Stop at ignition, structural failure and body thresholds even when the visitor is away. A fatal consequence may happen after the caster has left. Do not award an intentional kill or provide a list of lethal uses. No spell reads a hidden body score or revives the dead.

## Observation and boundary cases

The physiological model applies to all bodies, including the visitor when physically present. A disconnected visitor is withdrawn on a recorded event at a safe boundary. A disembodied Keeper cannot push, heal or injure anyone. A paused clock freezes ongoing harm. A pending decision involving an affected person blocks irreversible time advancement for that interaction. A real outage never becomes in-world neglect.

Privately show event order, symptoms, witnessed help and known outcome. Distinguish a witnessed injury from a rumor, a survivor from someone who fully recovered, and a passing condition from long-term impairment. No off-screen violence generator, injury quota or incentives to experiment on people.
