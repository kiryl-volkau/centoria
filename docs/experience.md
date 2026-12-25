# Seeing the world

This is the design, and the page follows it. The sections on [abilities](#giving-an-ability), [sounds](#sounds-and-music) and [other people](#other-people-in-person) describe what is built. These are the differences: the roofs of the workshops hide the monitor from the opening camera, and walking needs a keyboard. The page speaks English and Russian. A visitor arrives near the closest people outdoors, sees names only after learning them, can use the computers, and reads captions with the sound of the island's tongue above its meaning.

![Coastal village study with timber bell tower and workshop](art/village.png)

*Original generated concept study. Use its composition, materials and light as guidance. The people pictured illustrate scale. The final characters should follow the expressive animation direction below. This illustration is never a game background or an opening script.*

## First frame

Enter a full-window 3D landscape after a simple local username and password. The first view is paused on the first village. From about 14 metres high, frame the bell on the upper left, a path and a meeting table near centre, the cutaway workshop and single glowing monitor lower left, and the coast on the right. The buildings must be reachable at human scale. The actual positions and activities come from the saved world. Do not place people in a staged tableau.

Use smooth sloped land with low faceted stones, timber beams, chalk plaster, oxidized copper, blue slate and restrained clay roofs. Build a modular kit with open doorways, interiors and removable roof groups. A pine, warm workshop and sheltered estuary distinguish one community. Wind-bent grasses, flax, pale cliffs and woven screens identify the other. The ruined site should feel older through wear and repeated craftsmanship. Leave empty shores genuinely empty.

| Role | Colour | Use |
| --- | --- | --- |
| Sea | `#286D70` | Deep coastal water with shallow variations and fine bright ripples |
| Pine | `#354F40` | Tree masses and shaded grass |
| Clay | `#AB5338` | Roof and garment accents |
| Straw | `#D5AE65` | Low sunlight, harvested crops and active controls |
| Chalk | `#F4EBD8` | Plaster, subtitles and high contrast type |
| Ink | `#172629` | Quiet translucent control surfaces |

Use a low directional sun, ambient sky, contact shadows, subtle fog and shelter-aware rain. Local fires cast warm light. Night retains navigable silhouettes. Snow accumulates where the server says it does. Keep spray and moving foliage cosmetic. Fire, tide and illumination affecting sensors remain server facts.

## People and motion

Original anime-inspired faces, two or three shaded tones, controlled outlines, expressive eyes, differentiated hair masses and restrained cloth. Use one shared humanoid skeleton family with age-specific proportions and walk cycles. Distinguish people by silhouette, posture, hair, color and gait at a distance. Kin can share traits. A child grows through several body stages. Elders keep their recognizable face and voice.

Prioritize facing a speaker, glance, blink, mouth movement, seated typing, turning a page, grasping a board, carrying, sitting, planting, swimming, assisting another person and limping. Blend movement using server speed and foot contact. Place hands at actual tool sockets. A hand injury changes what can be held. Keep injuries readable through behavior and sound without graphic detail. Avoid identical idle loops and permanent floating names.

## Interaction

| Mode | Visible by default | Actions and boundary |
| --- | --- | --- |
| Keeper | Place, local date, actual speed, pause and a small history control | Drag to orbit, pan, zoom, select a person or object, follow movement. Inspection creates no in-world action |
| Visitor | Ground-level sight, proximity audio, interaction hint and captions | Walk with WASD, look with mouse, use nearby items, type or hold push-to-talk. Powers lie on the keys 1 to 9, Q lists everything the visitor can do here, P opens their body and powers. E does the thing offered, F opens more of them, G changes the hand, X puts down and R uses what is held. V is for speaking, T or Enter for typing, B for loudness, Y and N answer an offer, H pauses. In flight Space rises and C sinks. Suppress privileged knowledge and return to human pace |
| Follow | Selected name, current activity, location and time | Jump between family, work, visible body condition, memories actually recorded and nearby objects. Keep the target visible |
| At a desk | Occupant and a live, read-only view of that actual session | Expand its browser/editor, inspect accessible revision history, return to the same camera. No secret fields or injected input |
| Writings | Every text with its versions, who wrote or copied it from what, who has read it | Read it, see what was changed, ask for a translation |
| Map | On endless land, with M. Only what the homes know, with the rest left blank | Pan, zoom, choose a place or person to travel to |
| Ranks, arts, the giving, the dead, the old age | Pages of the panel, each only in a world with that part | Follow a person, a title, a technique or a find. The old age opens after a warning that it gives the history away |
| Unheard of | A page of the panel in worlds with the part `strange` | See which abilities and changed bodies there are, where they came from, how far they went, and what still waits to be found |
| Money, tunes, plans, digging | On the pages of places, groups, books and people, each only in a world with that part | See what a place has come to count in and what is owed, listen to a tune and follow its versions, read a plan |
| What somebody carries | On the page of a person, with the part `memory` | See whom they know, what shaped them, what is still open for them and what is fading |
| God | With J, only in a world with the part and only for the owner or a player given every right. U turns the body to light and back, K opens **Give an ability** | Read prayers, speak, heal, bless, set signs, write commandments, visit the dead, think up abilities and give them |
| Players | A page of the panel in worlds with a door | Let players in, invite, give rights, silence, lead out, ban, settle reports |
| Player | Their own sign-in page at their own address | The same as a visitor. They arrive on foot out of sight and walk off when they leave. They can mute, block and report others |
| Villages side by side | Population over time and what people do in each, per hundred years lived or in total | Choose the span of years |
| Visitor at a desk | The live screen, large, with a translation from the island's tongue that can be hidden | Sit down at a free one and use mouse and keyboard, pages or the command line. Beside somebody seated only look. Escape stands up or steps back |
| Chronicle | Changes since the previous acknowledged visit | Filter by people, health, work, knowledge or places. Follow each item to its evidence and return without losing the reading position |

Use a compact top strip, one collapsible side panel and a thin time control at the bottom. At small widths use a bottom sheet. Keep the center of the world clear. Keyboard focus, scalable text, reduced motion, semantic control names and captions matter. Escape releases pointer capture before closing a panel. Distinguish pause, resource limit, lost connection, waiting for an account and active simulation in words, without relying on color.

## Giving an ability

The page **Give an ability** opens with K, with the button in the bar of keys, or on somebody who is already chosen. It has two sides, **Think up** and **Shelf**.

1. The owner writes in their own words what it shall be. A few examples can be clicked and changed. If something is unclear the page asks one question, which can be left open.
2. In a world with the part `modules` a design appears, line by line and sorted by body, power, hunger, night and day, weakness, death, deeds, spreading, way of life, what others notice, things and price. Lines can be struck out, changed and added, and **Harsher** makes the whole harder. What is impossible is said with the nearest thing that is not. The limit and its danger stand below.
3. **Write it** begins the work, which can take many minutes and goes on while the page is closed. The page says which part is being written and what the trial on a copy of the world is doing. Then it shows what the ability does, what it cannot do, what the trial showed, and on a small stage how it looks and moves by day and by night.
4. For whom, when, how it comes and what the person learns are chosen below. **Give** gives it, **Keep for later** puts it on the shelf.

The shelf shows who has each ability and from whom, how often it was used, what waits for its moment and what went wrong. It can be taken from one person or ended for all from there. The bounds that nothing opens are always written on the page. What can be chosen is listed under [what God gives](world.md#what-god-gives).

An appearance of its own is data that the server checks and the page builds. Whatever in it is faulty is left out and shows the plain body.

## Hearing and speaking

Voices speak the language of the captions, so that somebody who only listens can follow what residents say to one another, from above, while following somebody or while walking unseen. People near each other take turns in the ear. The island's own words can be chosen instead.

A tap on the talk key or button opens the microphone until the next tap, and holding the key speaks one sentence. An open microphone is always shown. The page finds the sentences by loudness, sends nothing in between, stops listening when the window is hidden or somebody types, and lets a resident fall silent when the visitor speaks. The page compares the microphone with what it is playing, so that residents heard through loudspeakers are not taken for the visitor. Headphones are still the clearest. If the computer cannot recognise the visitor's language yet, the page says so and offers the operating system's own model. In Google Chrome everybody can also choose the browser's own recognition for their window. It is off until chosen, because the sound of the voice then goes to Google, and the page says so beside the switch and when the microphone first opens.

## Sounds and music

All sounds are computed in the page from short synthesised materials, prepared in the background after the page opens. No recordings are shipped. Silence is the default. Only the nearest few sounds are heard, walls and distance dull them, and with the sliders in the middle everything stays about 20 LU or more below a voice. A setting makes it calmer still. This was measured and not judged by ear.

With the part `music` the page plays exactly the piece that somebody plays, sings or hums, note by note, with the instrument's own size and material. A visitor can sing a tune they typed or hum one into the microphone. The page reckons the notes from the humming itself and sends only those. Tunes stand on sheets and on a page of their own beside the groups.

## Other people in person

A player is a friend or stranger who comes in person through the [door](operations.md#the-door-for-other-players), by an invitation or, if the owner wants, by registering. They choose a name and a body before their first visit. To residents a player is an ordinary stranger. Nobody lives on in their place when they are away. Someone whose connection breaks keeps their body for 45 seconds, and closing the page ends the visit at once. Whatever would change a player's body asks them first. After a death another life can begin ten minutes later. Players who stand near each other hear each other's real voice, which is passed on and not kept. The owner can turn that off, and any player can silence somebody for themselves. If the owner wants a faster pace while players are inside, the page asks whether to leave time as it is or lead them out, which takes up to a minute. How the door is opened is in [operations](operations.md#the-door-for-other-players).

## At a fast pace

People glide or fade between the places where they really were, and the light stands still at the fastest pace. The picture never shows a walk that did not happen. The resolution gives way before the smoothness does.

## Returning after a long absence

Open to the last place with a brief optional catch-up panel. Show elapsed simulation time, actual wall duration and interruptions. Provide three questions as filters.

- **Who is here now?** Family tree with birth, care, death, moves and living descendants. Select a missing person to see the last confirmed event, without treating disappearance as death.
- **What did they make?** Project shelf showing author, first deployment, last change, distinct users, known dependencies, current health, release and continuing use after the author's death. Open a safe preview in a separate origin. Distinguish a private experiment, a deployed service and actual use.
- **What changed hands?** A book, tool, key, technique or device with editions, readers, repairs and later custodians. Display uncertain provenance as uncertain.

Summaries link to committed evidence. Show disputed testimony side by side. Never manufacture intentions or dramatize idle time. A historical view reads retained data and cannot affect the live world. Label missing intervals. Only mark events seen after acknowledgment.

## Rendering budget

Aim for 60 frames per second on the target desktop at a normal village view. This is a target, not a measurement. Use shared geometry, grouped distant foliage, level of detail, local animation, limited active shadows and a cap on pixel ratio. Reduce costly outlines, hair simulation, particles and reflection quality before dropping silhouettes, cues or frame stability. Keep a low-detail original rig and procedural buildings available offline. No renderer is required while away.
