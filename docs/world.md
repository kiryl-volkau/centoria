# Rules of a world

The board contains causes and starting conditions. Someone may never travel, read an old ledger or use a gift. All examples in this file are design notes outside the residents' world.

A world lies either on a few islands or on endless land. The first half of this file holds for both. The sections from [endless land](#endless-land) on describe named parts, which a world has only if it was [founded with them](operations.md#founding-a-world). They are implemented and were tried on drafts and copies. Eight of them can also [join a world with a history](operations.md#parts-that-can-join-later). Where a section says that something was seen in a living world, it was seen there briefly and not followed over generations.

## Spatial truth

Use metres, a continuous shoreline and a seeded height field sampled by the renderer, navigation, exposure and the physics service. One coherent ocean. The public board of islands starts with two settlements about 650 m apart, radii near 110 m, an off-axis ruined site and reachable empty coasts. Additional terrain can be materialized from stable regional coordinates. Check nearest shoreline separation against all initial viewing distances. Usual sight ends around 120 m even at elevation. Sound, visible light and weather have distinct ranges. No distant names, map pins, hidden network directories, automatic discoveries or global navigation options.

A person can travel by bearing and time, stop, turn around, swim, carry a load or board an assembly. Entering the sea is safe. No curse, transformation, drowning timer, stamina death or navigation barrier is caused by immersion. Occupied hands and cargo capacity matter. Separate impacts or other hazards have their ordinary consequences. Avoid routing ordinary land trips through water. New land can be named, revisited, farmed and inhabited without claiming a territory through a menu. No free inhabitants, machines or network connections arrive with a traveler.

## What can be known

Give each object an actual position, custody, condition and history. Each statement has a source, time, surface form and eligible audience. Each witness has a separate record of what they perceived. A belief may be absent, revised or contested. A copy keeps its own content and custody. A new authorized edition never overwrites older copies. The Keeper can follow real citations, transfers and conflicting accounts, with gaps marked unknown.

A public institution can teach, lend, record births and preserve useful work. A closed circle can have a different oral tradition, roles and keys. Knowledge, membership, property and control of a service are distinct. Teaching requires exposure. Succession requires a transfer. The group can outlive its purpose or disappear. Nonhuman custodians can have bounded standing duties and sensory limits. No omniscient alarm, memory erasure, forced encounter or administrative deletion.

## Invention through reusable rules

Keep the action vocabulary small enough to understand in one observation. Residents can inspect, measure, cut, shape, place, bind, unbind, push, pull, turn, carry, heat, cool and write. Expose applicable operations and plainly observable effects. A new name for an object may be coined by a resident. A name never grants a capability.

Represent each assembly as parts and joints. Give a part a material, simple shape, dimensions, mass, water uptake, position and orientation. Give a joint a location, type, working load and current wear. Support rigid joints, lashings and a pivot. Track carried loads, supports and whether a surface can be stood on. A tree can yield a log and offcuts. A saw divides a log into shorter or thinner pieces. Conserve material across cuts and record scrap. Start with timber, fiber, cloth, stone and clay, plus existing hand tools. Do not implement every possible craft.

Use an approximate server model that the operator can inspect. Floating parts contribute support according to their submerged volume. Include bodies, cargo and absorbed water in the load. Estimate tilt from the positions of loads and supports, let an overburdened side dip and let unsecured cargo slide. A gust pushes an exposed surface according to area and orientation. A person pushing against water with a broad object can move a free assembly. A loose lashing can stretch or fail. A floating object can be tethered. A resident can board, step off and recover pieces. A linked assembly can also rest on land or span a gap.

The same part can be a shelf, a ramp, a work surface or part of an unnamed floating structure. No special boat class, build-boat command, unlock, quest, knowledge flag or recipe recognizer. The engine must accept a useful design the author never named. Show a low edge, a slipping rope or a wet object rather than handing out design advice. Residents may save their own drawings, publish instructions and name reusable assemblies.

Keep movement inexpensive. Recompute supports after a cut, load change, joint failure, weather change or magical effect. Resolve motion in small bounded steps only while something moves or contacts another body. Let stable structures sleep. While the visitor is gone, advance to the next relevant contact or threshold for predictable motion. Keep collisions, drift, witnesses and failures consistent at every playback speed.

## Magic in ordinary life

A person receives one gift at birth and a second on their eighteenth biological birthday. Record both draws against the resident and life stage so that a restart cannot redraw them. Materialize the first gift and any already-earned second gift when founding an older population. A gift, its rarity, a trained skill and a cloud model profile are independent. Do not equate social standing or intelligence with a draw.

For the first board use four families of effects. Suggested rarity weights are 60% bronze, 28% silver, 10% gold and 2% legendary for each draw. Keep them configurable. A run can have no legendary resident. Draw one family and one rank. These examples describe physical ranges. All tiers obey the same exposure rules.

| Family | Bronze | Silver | Gold | Legendary |
| --- | --- | --- | --- | --- |
| Air | A short puff at arm's reach | Hold a small steady draft | Steer a gust across a courtyard | Divert a local wind band briefly |
| Heat | Warm a held object | Dry a small stack | Move heat between nearby surfaces | Hold one small area above freezing through a cold spell |
| Bond | Sense strain by touch | Tighten one existing lashing | Distribute load across a connected frame | Hold a damaged assembly together temporarily |
| Echo | Replay a few heard sounds | Repeat a short phrase exactly | Preserve sound in a chosen object | Let a group hear an old recorded scene together |

Constrain every effect by reach, magnitude, duration and recovery time. Bronze effects should be cheap and repeatable. Legendary effects should be rare to use. Show sensations and observable results. Do not give a list of useful applications. Air produces wind through the usual wind system. Heat changes temperature. Echo preserves the original sounds, including words the listener cannot understand. No spell translates unknown languages, reveals the global map or permanently creates matter. When a magical effect expires, normal material rules continue. Knowledge of a technique can survive the person who had the power.

## A weather system residents can use

Model one moving front with wind direction and strength, precipitation, temperature and visibility sampled locally. Vary it from a saved seed. Let rain wet exposed parts, add weight to absorbent cargo and replenish soil moisture. Cold precipitation accumulates as snow, changes travel time and melts with heat. Lightning is a short local event with light, delayed thunder and a visible physical consequence such as splitting an exposed branch. Light, sound and damage have distinct observation ranges. A storm can move debris between islands. Do not arrange a first contact by weather. Do not schedule a strike to advance a plot.

Residents see wet ground, bent grass, clouds, snow depth, light and sound. They can record and compare observations. The future schedule belongs to the engine. A program can make an incorrect forecast. No ambient model call is needed to decide whether it rains.

## Different languages and the possibility of union

The first settled place speaks, writes and thinks in Russian, the second in English, see [decision 88](decisions.md#88-one-village-speaks-russian-the-other-english). On endless land one village of people speaks English and everybody else Russian. The first build used invented tongues to keep a multilingual model from knowing both. That barrier is weaker now, because a model knows both languages from training. The engine keeps the boundary instead: whoever has not learned a language catches it only in part. The ancient tongue is still invented and nobody knows it at the start.

Think of one utterance as an original surface form and a set of witnesses. Persist the form in which it was said or written. A speaker's own intended meaning and any Keeper translation are privileged data. Native listeners receive the fluent reading. Unfamiliar listeners get only the same audible or written forms they encountered, gestures, observable referents and their own translations or guesses. Once a word is coined it can travel unchanged.

An unfamiliar word beside a coil might refer to rope, circle, mine or give. Let listeners point back, try it with another object, write a glossary or remain mistaken. Never auto-award the right definition after a fixed number of encounters. Store individual hypotheses with examples, allow conflicting interpretations, and let residents publish or teach their own dictionaries. A child in a mixed household can be exposed to both languages. Permit signs, drawings, numerical examples and software as voluntarily discovered ways to communicate.

Use the same boundary for speech, books, screen text, mail, social posts, notes, summaries, search results, filenames and printed output. Keep foreign messages in their public form at the source so screenshots and copied files cannot carry an invisible translation. Prevent metadata, API fields and voice transcripts from leaking the author's meaning. A real shared programming language may provide a bridge if people exchange actual code. Preserve that possibility and document it as a source of shared prior knowledge. Never give a resident permission to read the translation table, the Keeper transcript or another mind's context.

Contact can lead to repeated visits, a mixed household, a joint enterprise, a shared vocabulary or continued separation. Preserve identity, belongings and language knowledge when someone moves. Allow residents to set up shared practices or institutions through documents, voluntary agreements and real shared work. Do not merge populations, permissions, networks, dictionaries or collective memory automatically. The Keeper sees evidence such as a jointly edited chart or terms adopted by children. There is no “civilization united” flag.

## Consequences

Every physical or magical source feeds the same [body and exposure rules](health.md). Weather, magic and a manufactured device can change the same temperature or exert a force at the same location. A change can be helpful, harmless, injurious or fatal. Record the physical result and observable traces without assigning intent. [Devices](devices.md) describe how signals reach matter.

## Force and restraint

People can turn a tool or a weapon on one another, see [decision 60](decisions.md#60-the-engine-forbids-no-quarrel-people-do). A blow or an arrow uses distance, skill, strength, what is held and what is in the way. It feeds the same body and exposure rules as a fall. A person hit reacts first by habit: hold off, strike back, flee, yield or call for help, according to temper and kinship. Whoever saw it remembers who did it.

Restraint has only sources inside the world. A village may have a Scripture with commandments, somebody who leads prayers and calls on wrongdoers, people who stand guard, or none of these and a ring where quarrels are fought out. The old wardens warn an intruder before they use force. Each of these can fail, be doubted, be bribed with kindness or die out, because each is carried by people or by a place.

Two bounds belong to the engine and not to the world. Nobody under thirteen can be chosen as a target, and offers of a household or a child exist only between unrelated adults.

## Endless land

With the part `land` the whole ground is computed from one seed: seas and coasts, hills and mountains, rivers and lakes, and climates from meadow, heath and wood to marsh, snow, desert, broken land and ash. Ruins, towers, rings of stone, caves, shafts and sunken places stand in it, and ores lie in the rock. There is no edge that people meet. The same seed always gives the same land, so only what somebody changed is saved.

The first homes are chosen where the ground suits them: open country, wood, mountain and dry country, out of sight of one another where the land allows it. The Keeper has a map that shows only what the homes know. Residents have no map unless they draw one.

## Peoples

With the part `peoples` the wood is home to elves, the mountain to dwarves, the dry country to orcs and the open country to humans. They differ by tendencies in strength, needs, gifts, learning, temper and ageing, never by fixed roles. An elf is grown at about 36 and an orc is old at about 45. Children of two peoples stand between their parents. While the world is near its limit of people, room for births is kept for each people. Each settlement has its own houses, elders, books, graves and animals.

## A lost age

With the part `old_times` the seed also gives a history that ended long ago: its peoples, cities, schools, machines and how it came to an end. Nothing tells it as a whole. Finds are true pieces of it, in a tongue nobody speaks. Some old machines still work, such as a lamp without oil.

There are about a dozen old arts. They can be learned from writing, a teacher, watching, touch, a dream or by chance, only by some people, and often partly wrong. Each has a price. The church of a place keeps a closed chest of finds and has its own rule about who may see it. The Keeper can read the true history only after a warning that it spoils the search.

## Under the ground

With the part `deeps` caves, tombs, stores, temples, works and buried streets have one to four levels. A level is laid out when somebody first enters it. From then on what was opened, taken or broken stays so. Ways are shut by doors, rubble, bars, levers, weights, light, words and keys. Traps have signs that can be seen. There are hidden finds on open land too. Every village has long known one dark place nearby, and people may go together to look.

About twenty kinds of creatures live there and in wild country. Each has a sense it hunts by, places it keeps to and things it shuns. Some can be tamed. Hunger, season or disturbance can bring some near a settlement. None of them goes for anybody under thirteen.

Two worlds of sixty years showed that finds grow fewer as the places nearby are searched. In the smaller one they had nearly stopped.

## Digging

With the part `delve`, beside `deeps`, people dig for themselves: a cellar under their own house with a trapdoor, a well, a passage, a mine, a room or a crypt with niches for the dead. The ground gives way block by block, a metre at a time.

| What decides | How |
| --- | --- |
| Pace | Sand, soil, clay, soft stone or rock, the tool in the hand, light and the strength of whoever digs |
| What comes out | Spoil, clay, stone and iron ore are real things that somebody has to carry away and can use |
| Roof | A wide one needs timber props or stone arches. Cracks and crumbling earth warn first, then it falls and buries whoever is below. Others can hear them and dig them out |
| Water and air | Water rises to the level of the ground water. Air goes stale until a second opening lets it move |
| Use | Food in a dry cellar keeps about twice as long. A passage can break into an old place |

Nobody under thirteen digs or goes down alone, and falling earth spares them. Digging was tried step by step and in a small world. Years of free digging in a large one have not been observed.

## Rank and property

With the part `rank` ground, houses, stores and great works can belong to a person. Bonds follow from it: service under arms, work in a house, rented land and debt. Both sides owe something and either can end it. Service under arms begins at sixteen, other work at thirteen. Somebody can claim to rule. Grown people acknowledge it or refuse, and a ruler can decree a part of the harvest, peace, punishment for theft, who bears arms, who gets land, or freedom from dues. Heirs follow by the custom of the place. Ground that lies fallow goes back to everybody. Nobody is owned. Whether anybody rises, falls or rebels is not decided by the engine. Only the Keeper sees a yearly measure of how unequal a place is.

A realm with a past of its own can be founded with the world or added later to a closed one: a queen, knights, free farmers, tenants, servants, a castle and laws. The command is in [operations](operations.md#commands).

## Mastery and knights

With the part `mastery` skill has a depth beyond practice. It grows over years, stays on plateaus, takes a manner from a teacher and fades with age. A master is somebody whose masterpiece other masters accepted. Techniques of arms and spoken words for gifts belong to whoever made them and can be taught, kept, stolen or lost. Quarrels can be settled by a duel with agreed rules. Good blades can have a name. Orders have a vow and a crest, take squires and make knights, and can strike somebody off the roll. Nobody under thirteen fights with weapons.

## Great works

With the part `great_works` people can raise castles, towers, walls, halls, chapels, stables, smithies, wells, mills, bridges and roads. A plan is a sheet that can be read, copied and changed. Work goes part by part with dressed stone, timber and hours, and the skill of the builders sets look, time and strength. Weather opens bad masonry. Parts can burn or be breached, and gates and drawbridges move. A work begun for a common reason belongs to nobody. One that a person wished for is theirs.

## Buildings by own plans

With the part `own_plans` anybody can think up a building. The plan is a sheet in plain words with measures, for example a room of four by five metres with a door to the south and a stair. A fixed step without a model turns the words into rooms, walls, doors, windows, stairs, roofs, balconies, terraces and yards on a grid of a quarter metre, or says in a sentence what cannot stand. The same words always give the same building.

It is raised room by room and can be extended, joined to another, altered, repaired and pulled down. Whoever copies a plan can make mistakes. Spans, loads, ground, weather and skill decide what holds, and a bad building shows signs before it falls. What a room is follows from how it is used. A place comes to its own way of building because people see what their neighbours have, and what nobody keeps up is overgrown.

One place holds at most 44 such buildings with 5 unfinished at once, a world 260. Earlier buildings stay as they are. This was proven step by step and in a free draft of 42 years.

## Exchange and money

With the part `money`, beside `rank`, people exchange by worth. Everybody reckons a thing in hours of their own work, from what they need, what they have in store, what they like and what they saw others give for it. Shells, salt, beads, rings, furs, bits of silver and old coins pass by the piece. Things can also be promised, owed, paid off, given for a song or a favour, taken as a toll, or stolen out of a purse.

No price, no currency and no date is set. Something that keeps, divides and is hard to fake may come to be taken only to be passed on, in one place and not in another, and may fall out of use again. Whoever can work metal can strike pieces with a sign, and somebody else can make false or clipped ones. A ruler can take dues in something else than harvest or want only their own sign. What a place "counts in" is a label on the Keeper's page and changes nothing in the world.

Nobody is bought or sold, and nobody under thirteen owes anything. Money came about by itself in some places of a reduced draft of sixty years. On the full engine only single steps were tried. Coins, forgery and their consequences have not been seen in a long run.

## Music

With the part `music` a piece is notes, metre, scale and perhaps words, with a maker and an origin. It is written in numbers, 1 for the home note up to 7 and 0 for silence, with signs for length and height. Somebody finds a tune, others learn it by ear and change it a little without meaning to, and it is gone when the last head and the last sheet are gone. Nobody is told to compose.

Instruments sound by their true size and material, and a hollowed piece from the [workbench](devices.md#the-workbench) can be a flute. A program can play a line of notes through a box with a speaker. A piece has up to 96 notes, a head holds up to 24 tunes and a place up to 90 living ones. This was checked on drafts and on a copy of a world with a history. What becomes of a tune over generations has not been watched.

## How people see each other

With the part `looks` people describe each other by what shows of a body from where they stand: the two or three things that set somebody apart among those who live there, as far as distance, light and direction allow. Somebody known appears by name with what has changed about them. From afar or in the dark people take one for another. Cuts and burns leave marks. Whoever has never met a people has no word for it.

A child has eyes and hair from one parent and a skin between both. Liking a face takes no account of people or skin, and no feature carries a meaning. This was checked on copies. How a real mind writes about faces has hardly been looked at yet.

## The giving at sixteen

With the parts `rite` and `programs` whoever turns sixteen is called to the church of the place in the evening, and the village gathers. Peoples that ripen slowly count differently. Some stay away and receive it where they are. The person receives one ability, before everybody. They know what it can do and its bound. A cost, if it has one, shows only by living with it. Grown people who never had one are called over the years. Abilities have four tiers. The great ones are few and unique among the living, the others can come again with another price, more seldom the more people have them. A name is never used for two living people. This is apart from the two gifts of air, heat, bond and echo.

With `strange` and `modules` an ability is got ready up to a year ahead by the same [generator](architecture.md#abilities-as-modules) that serves God and chance: written for this person by an approved cloud mind, put together from parts or made by chance, and tried on a copy. Without these parts, or when nothing is ready or something does not take hold, it comes from a stock. The altar never waits.

The rite was seen in three worlds of 27 to 32 years. The altar with the generator was tried on copies with 21 rites and 72 people, without a real mind writing for it.

## Abilities nobody thought of

With the part `strange`, beside `programs` and `rite`, an ability can also come from a page, a thing, a dream, a failed attempt, a teacher, a thief, somebody dying or a machine. It is made of parts by chance or by a mind, never taken from a list of ready ones, and tried on a copy before it can come to anybody.

It can also change a body. Such a body is put together anew each time: what it gives, what it cannot bear, what it needs, how it passes to others and what ends it. Others see signs, and nobody is told a name for it. Whoever it is, the person inside stays themselves and can resist.

- What passes on by itself always has a cure that can be found, goes over thinner with every hand, and some people do not take it.
- A need that is not stilled for long weakens and in the end kills. An ability that is a module and comes by chance or from an altar stops before that: its hunger makes ill and does not kill.
- A need that nobody could still where the person lives is not made. A need that only the night can still wakes them at night.
- Nobody under thirteen is harmed, turned or fed on. A visitor or player is changed only by their own yes. An ability that is a module takes hold of nobody who is with child.

Changed bodies were followed over sixty years on copies. The part has been switched on in a living world, where only the beginning has been seen.

## God

With the part `divine` the owner may take on the role of God and lay it down again. The role has an unrecognised body and one of light. It can speak, send dreams, heal, bless, set a sign in the sky, cut a commandment in stone, answer prayers and [think up an ability and give it](#what-god-gives). A prayer is kept with the real need behind it. People receive only what they see, hear or dream. Nobody is told who it was, what to feel or whether a prayer was heard. The bounds for children and households hold for this role too.

### What God gives

Beside the role this needs `programs` and `rite`. The owner writes in their own words what somebody shall have. A small wish becomes a single program. With the part `modules` a larger one is first laid out as a design in plain lines, which can be struck out, changed, added to or made harsher. Then it is written and tried on a copy of the world for some days. The page says what it does, what it cannot do and what is nearest to that. If it fails, the reason is told and nothing is given in its place.

| Choice | What there is |
| --- | --- |
| For whom | A person, a household, a settlement, a people, an office, an animal, somebody dead, whoever takes a thing, enters a place or is born, or God's own body |
| When | Now, after some years, at an age, at their death or when they come back from the dead |
| How | Openly with light, in a dream, quietly, by the hand of a priest, or only by its effects |
| What they learn | All of it, all but the price, only the owner's words, or nothing |
| How far it spreads | Without a limit, or held back to at most a third of a settlement. This can be changed at any time. The danger is said in one line first |

Whatever was thought up stays on a shelf. From there it can be given again, renamed, made fuller, taken from one person or ended for all at once. What God laid on somebody goes only when God takes it back. What went on from them to others has cures.

An ability used by hand waits until its bearer is sixteen, and what harms waits until thirteen. Nobody under thirteen is ever its victim, whatever the wish says. Couples and children come only from two adults who both agree, and a guest is changed only by their own yes.

Gifts written as single programs by a real cloud mind have been given in a living world. Whole modules were tried on copies with a stand-in for the mind. A strong mind writing one has not been observed.

## The countries of the dead

With the part `beyond` the dead arrive on a grey shore and go on to a bright country or a sunken one. Only recorded deeds are weighed: harm, harm made good, care and being loved. Nobody under thirteen goes below. Years, forgiveness or God can change the place. Children go on growing up there and nobody ages. The dead keep their memories. Their days are played out only while somebody looks. The living receive only dreams, cold air at a thin place and a rare figure at dusk. Otherwise they only believe, and may believe different things. It is possible to cross at a thin place and to come back.
