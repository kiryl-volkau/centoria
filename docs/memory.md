# Memory

How people remember, what of it the engine takes over and what it leaves out. The first half is a reading of research. Most figures were taken from abstracts and reviews, not from the full papers, and are given to show an order of size. The second half says what a world does when the part `memory` is on. The part can [join a world with a history](operations.md#parts-that-can-join-later). It was checked on copies of one, and it runs in a living world. Whether people there live differently because of it has not been studied.

## What holds in people

**The present is narrow.** About four things can be held in mind at once when nothing is repeated under the breath (Cowan 2001). What was just heard or seen leaves a trace of seconds. Everything older has to be brought back.

**Life is kept as events.** The stream of a day is cut where something changes: another place, other people, another aim (Zacks, Radvansky). Inside an event things hang together, across a border they are harder to connect. What happens many times alike becomes one pattern, and the single day is lost.

**Weight is set at the beginning and by what follows.** Attention, surprise, meaning for oneself and strong feeling make a memory last, and arousal works on after the event (McGaugh 2004). Calling something to mind strengthens it more than reading it again (Roediger and Karpicke 2006). Repetition far apart does more than repetition at once, and the best gap grows with the time it has to last (Cepeda and others 2006).

**Forgetting is fast at first and slow later.** The old curve was found again a century later by one person learning lists (Murre and Dros 2015). Sleep keeps what matters or will be needed, and more of the sense than of the wording (Diekelmann and Born 2010).

**Shocks stay, but not as a photograph.** People stay sure of such memories while the details drift as they do in any other (Talarico and Rubin 2003). Most of the loss comes in the first year, after that the story is steady, mistakes included (Hirst and others 2015).

**People are kept longest, their names least.** Faces of schoolmates were recognized by nine in ten after fifteen years and more, while names had to be searched for and were lost much earlier (Bahrick and others 1975). A name says nothing about its bearer, which is why a trade is easier to keep than the same word as a surname (McWeeny and others 1987). One can be certain of having met somebody and not know where: knowing again and recalling are two things (Yonelinas 2002). A word on the tip of the tongue comes to the young about once a week, to the old more often, and about half of them are found soon.

**Things come by themselves.** Memories that nobody looked for arise a few times a day, mostly in idle moments and mostly with a cue one can name (Berntsen). Smells reach far back into childhood (Chu and Downes 2000), songs bring back people and times (Janata and others 2007), and being in the same place helps a little (Smith and Vela 2001). That a sad mood brings sad memories is small and disputed.

**Telling changes what is told.** The source of a memory is worked out, not stored, and is easily lost or mistaken (Johnson, Hashtroudi and Lindsay 1993). A tale passed on becomes shorter and moves towards what the teller finds likely (Bartlett 1932). The next recall contains the last telling.

**Age.** Adults have hardly anything from before three or four. Children still have such memories and lose them at about seven to nine (Bauer and Larkina 2013). Old people have most from the years between ten and thirty. With age single events and their sources get weaker, knowledge and skills hardly do. Dementia is an illness of some and not what age does to all.

**Gaps.** A blow on the head can take the minutes before it and some after it. High fever and exhaustion leave little behind. Heavy drinking does too.

**Animals.** Dogs know people by voice and face and prefer whoever was good to them.

## What a world does with it

The code is in `server/fading.ts` (strength), `server/remember.ts` (the night, what surfaces, telling) and `server/kith.ts` (people). Tales are in `server/lore.ts`, skills in `server/mastery.ts`.

- **The present** is the talk and what is happening. It stands on the page as it is and is not touched for three hours.
- **Events.** In sleep the lines of a talk become one event: with whom, where, how long, and the two or three lines that struck. The single lines go after some days. Promises and what weighs most keep their own line.
- **Alike days** become one memory with a count. A text read again is one memory too and holds better, more so if the readings lay apart.
- **Strength.** Each memory has a half-life that doubles again and again with its weight, from hours for a trifle to more than a lifetime for a shock. Birth wits, the age at which it happened and being clouded change it. Speaking of something raises it by as much as had faded, so once in a while does more than ten times in an evening. Standing on a page does not count as recall.
- **Fading** takes the wording first, then the details, then the event. Of a book the title is left last. Of a tale the teller is forgotten before the tale.
- **People.** For everybody met there is a first and a last meeting, how often they talked and what they did in front of one. Whoever did something that struck stays for life. Whoever was only met loses the name, then place and time, then the face. The page says it plainly: since when, what stands between the two, or only that the face is known from somewhere.
- **Another face.** A visitor who comes back with other looks is not known by sight. The voice reminds of the one who is known. A name or having seen the change settles it.
- **What surfaces.** Now and then one old memory comes back because of a song, a smell, the day of the year, the place or a dark mood, and the page names the cause.
- **Telling.** What struck most becomes a tale with one key for all who saw it, and goes on from mouth to mouth. An event keeps the words in which it was last told.
- **Age and state.** Nothing is kept from before two and a half, and little from before four once somebody is older. The years from ten to thirty hold best. After sixty-five new things take hold less. A few, by chance of birth, become confused late in life. A heavy blow on the head takes most of the last half hour, high fever and exhaustion weaken what is laid down.
- **An older world.** When the part joins, whom somebody has met and what was done in front of them is worked out once from the lines that were kept. What was already lost stays lost.
- **The Keeper's page** of a person shows whom they know, what shaped them, what is still open for them, which books they read and what is fading. No resident sees any of this.
- **Without a mind** the same record moves ties, so habit keeps its distance, visits or settles a quarrel.

## What it leaves out

- Learned lists, exact spans and measured reaction times. Nobody here is a test subject.
- False memories made on purpose. A memory may lose its details and its source or take the words of a telling. The engine never adds something nobody said or saw.
- A penalty for age. Only the few who become confused lose their thread.
- Drink. The world has no lasting state of drunkenness, so it leaves no gaps yet.
- Instructions. What comes back is a fact with its age. What somebody does with it is up to them.
