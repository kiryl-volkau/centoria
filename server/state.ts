// World records, the journal and the single writer. Everything mutable goes through touch() and commit().
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { DAY } from '../shared/units.ts';
import type { Calendar, Id, Quat, Vec3 } from '../shared/units.ts';
import type { Anim, CreatureForm, Crest, Look, Material, Motion, PersonView, PlantView, Posture, Shape, StructureView, ThingModel } from '../shared/scene.ts';
import type { ChronicleFilter, Limits } from '../shared/api.ts';
import type { PowerEffect, ProgramFact, VisitorSelf } from '../shared/visitor.ts';
import type { GlossEntry, LanguageSpec, LexiconStore } from '../shared/language.ts';
import type { Cure } from '../shared/strange.ts';
import type { Interrupt, MemoryItem, MindProfile, Step, VoiceSpec } from '../shared/mind.ts';
import type { Land, Pad, PathLine } from './terrain.ts';
import { Nearby, Plots } from './nearby.ts';
import type { Begun } from './begun.ts';
import type { Soul } from './soul.ts';
import type { Heard, Scale, TuneKind } from '../shared/music.ts';
import type { Wit, WitsMeta } from './wits.ts';
import type { Custom, Ways } from './ways.ts';
import type { Grudge } from './quarrel.ts';
import type { Holding, Tally } from './estate.ts';
import type { Bond } from './bonds.ts';
import type { Crown } from './crown.ts';
import type { Coin, MoneyYear } from '../shared/money.ts';
import type { Shade } from './beyond.ts';
import type { GodMeta } from './divine-switch.ts';
import type { Prayer } from './prayers.ts';
import type { Boon } from './boons.ts';
import type { RiteState } from './rite.ts';
import type { OldMeta, OldMind } from './oldtimes.ts';
import type { DeepsMeta } from './deeps.ts';
import type { Digging } from './delve.ts';
import type { Nature, Was } from './form.ts';
import type { GreatPlan } from './plans.ts';
import type { Nature as OtherNature, OtherBody } from './natures.ts';
import type { Kept as KeptAbility, Lead } from './shelf.ts';
import type { Invention } from './grant.ts';
import { SHAPES, type Laid } from './laid.ts';
import type { Self } from '../shared/somebody.ts';
import type { Kin } from './modules-switch.ts';
import type { Guise } from './air.ts';
import { apart } from './names.ts';
import { Heap, newId } from './util.ts';

export type GiftFamily = 'air' | 'heat' | 'bond' | 'echo';
export type Tier = 'bronze' | 'silver' | 'gold' | 'legendary';
export type Region = 'head' | 'torso' | 'left hand' | 'right hand' | 'left arm' | 'right arm' | 'left leg' | 'right leg';

export interface Impairment { id: Id; region: Region; severity: number; lasting: number; cause?: string; event?: number }
export interface Body {
  vitality: number; energy: number; food: number; water: number; warmth: number; stress: number;
  impairments: Impairment[];
  /** Simulation time these values were last integrated. */
  at: number;
  lastHarm?: { cause: string; event?: number; t: number };
  /** Illnesses running their course, and when each kind was last got over. Nobody is ever shown this, only its signs. */
  ill?: Illness[]; had?: Partial<Record<Illness['kind'], number>>;
  /** When they last ate or drank something that tasted wrong. */
  lately?: { food?: number; water?: number };
}
/** One illness. v is how bad it is now, help how well it is being looked after, by whom, and what the herbs seemed to do. */
export interface Illness { kind: 'cold' | 'fever' | 'spots' | 'flux' | 'lungs' | 'festering' | 'exhaustion' | 'wasting'; t: number; days: number; peak: number; v: number; help: number; from?: Id; region?: string; cause?: string; told?: boolean; seq?: number; by?: Id[]; cure?: 'better' | 'worse' | 'nothing'; /** What they believe it came from. */ guess?: string }
export interface Activity { step: Step; startT: number; endT: number; timer?: Id; data?: Record<string, unknown>; attempt?: number }
export interface Person {
  id: Id; name: string; named: boolean; /** What others add where somebody else alive bears the same name. Given once, for life. */ byname?: string; island: Id; home?: Id;
  bornT: number; lifespan: number; bears: boolean;
  look: Look; voice: VoiceSpec; dispositions: string[]; life: string[]; /** What they had on over their clothes before they drew up a hood. */ under?: Look['over']; /** How they looked when that was last compared, and what has become different of late, from looks.ts. */ mien?: { look: Pick<Look, 'skin' | 'hairHue' | 'hairDark' | 'hairStyle' | 'beard' | 'blood' | 'scars'>; stage: 'infant' | 'child' | 'youth' | 'adult' | 'elder'; lately: { t: number; s: string[] }[] };
  tongue: string; fluency: Record<string, number>; glossary: GlossEntry[];
  parents: Id[]; caregivers: Id[]; partners: Id[]; kin?: string;
  gifts: { family: GiftFamily; tier: Tier; drawnT: number; stage: 'birth' | 'adult'; readyT: number; /** When they found out that it is in them. Missing for as long as they do not know. */ knownT?: number; /** How often they used it, when last, and what came of that in words of their own. */ uses?: number; usedT?: number; last?: string }[];
  /** What this person makes of such gifts, -1 for dread to 1 for wonder. It begins with their nature and goes on with what they see and suffer. */ regard?: number;
  pos: Vec3; yaw: number; inside?: Id; posture: Posture; anim: Anim; expression: PersonView['expression'];
  motion?: Motion;
  body: Body; skills: Record<string, number>;
  hands: { left?: Id; right?: Id; back?: Id; head?: Id; body?: Id };
  seat?: Id; riding?: Id; rideAt?: Vec3; grip?: { target: Id; since: number }; carriedBy?: Id;
  plan: Step[]; act?: Activity; interruptOn: Interrupt[];
  since: string[]; outcome: string[]; heard: { t: number; from: Id; surface: string; lang: string; toMe: boolean; /** It was heard close by, though nobody stood there. */ voice?: boolean; /** Whom this person's own words were meant for. */ to?: Id; /** Whom the words of another were meant for that only passed by, empty when that could not be seen. */ whom?: Id | '' }[];
  reading?: { thing: Id; page: number };
  handles: Record<string, Id>; handleOf: Record<Id, string>;
  knows: Record<Id, string>; places: { id: Id; name: string; x: number; z: number }[]; seen: Record<Id, number>; /** When somebody whose name they do not know was first seen. */ met?: Record<Id, number>;
  profile?: MindProfile;
  mind: { need: boolean; urgent?: number; request?: Id; askedT?: number; askedWall?: number; retryWall?: number; decisions: number; tokens: number; rev: number; fails?: number; cloud?: number };
  asleep: boolean; alive: boolean; diedT?: number; /** Laid to rest, or taken by sea or ground. From then on nobody looks for the body, whether or not a grave still stands. */ laid?: { t: number; how: 'grave' | 'sea' | 'ground' }; deathSeq?: number; causeOfDeath?: string; /** Times they were dead and came back. bornT is moved on by the time they lay dead, the true one stands here. */ returned?: { diedT: number; t: number; cause: string; bornT: number }[]; /** What somebody's power has laid on them for a while or for good. */ charm?: Charm;
  lease?: Id; screen?: unknown; /** What this person did at the computer in this sitting, in their own words. */ tried?: string[]; /** Letters to this person that nobody has opened yet, by writer. */ letters?: Id[]; /** What they wrote in the square lately, by post. */ posts?: string[]; /** What others wrote below it and they have not read yet. */ answers?: { post: string; by: Id }[]; visitor?: boolean; /** The account of whoever lives this life in person, from players.ts. Such a body has needs and can die. */ player?: Id; being?: { kind: 'warden' | 'creature' | 'hen' | 'goat' | 'cat' | 'dog' | 'monster'; /** A monster has a body and a nature of its own, and may have been somebody. */ form?: CreatureForm; nature?: Nature; was?: Was; /** When a body that was called here is gone again. */ endsT?: number; /** Who leads it along just now. */ led?: Id; role: string; home: Vec3; range: number; energy: number; nextT: number; echoes: { surface: string; lang: string }[]; line?: string; phrase?: string; saidT?: number; /** Who this animal or creature is, from somebody.ts. */ self?: Self };
  lastMotherwards?: number;
  /** Everyday trade they are known for, one of TRADES in trades.ts. It colours their routine and never binds them. */
  trade?: string;
  /** What they set their mind on, in their own words. */
  aim?: string; /** When they last thought about it. An aim nobody returns to fades. */ aimT?: number;
  /** The mind they were born with, from wits.ts. */ wit?: Wit;
  /** Temper, longing, story and mood. Given at birth, or when an older world is opened. */ soul?: Soul;
  /** What they were raised to hold right and usual. */ ways?: Ways;
  /** Wrongs they have not let go of, by the person who did them. */ grudges?: Grudge[];
  /** What they are known for, from bonds.ts, and when a ruler last made them answer for something. */ fame?: { deeds: number; craft: number; piety: number }; fined?: number;
  ties?: Record<Id, Tie>;
  routine?: Routine; /** Squares of open country somebody has walked and not yet told of at home. */ trail?: string[];
  /** The conversation they are in, to notice when it has gone on for long. */
  talk?: { with: Id; n: number; t: number };
  /** Steps of their own that were broken off when something claimed their attention. */
  broke?: Step[];
  /** What they have begun and not finished, from begun.ts. */ begun?: Begun[];
  /** Since when words that nobody stood there to say wait to be thought about. */ struck?: number;
  /** When they did the same work by hand lately, by kind: lanterns, bell, water, pump. */ toil?: Record<string, number[]>;
  /** What they last did by their own choice, how often in a row and when. */
  did?: { t: number; what: string; n: number }[];
  /** Where they usually sleep. */
  bed?: Id;
  /** Crafts and better ways they have learned, by key from arts.ts, and what is only half learned: hours so far and at whose side. */
  arts?: Record<string, Known>; half?: Record<string, { h: number; by: Record<Id, number> }>;
  /** What went on growing after the ordinary skill was full, from mastery.ts, and whose pupil they are. */
  deep?: Record<string, Deep>; learner?: { of: Id; skill: string; t: number };
  /** Techniques they can do, and how often they saw one that they cannot. */
  forms?: Record<Id, HasForm>; eyed?: Record<Id, number>;
  /** Tunes they can sing or play, and how far others have settled in their ear. */
  tunes?: Record<Id, HasTune>; ear?: Record<Id, number>; /** What they sing or play just now, beside whatever their hands do. */ music?: Heard & { until: number };
  /** Set on the dead in the land after death, never on anybody alive. */
  shade?: Shade;
  /** What they have made out of the old age, from oldtimes.ts. */
  old?: OldMind;
  /** What they received at the giving, from boons.ts. */
  /** What an ability has laid on senses, mind and luck, and what God gave them beside the rest. */ spell?: Laid; granted?: Boon[]; /** They do not know their own name any more. */ nameless?: boolean; /** The body of an animal that they wear, with their own mind in it. */ guise?: Guise; /** Since a change of body their clothes lie in a heap, and they have only a shirt on. */ bare?: { heap: Id; t: number };
  boon?: Boon; /** What came to them in some other way, from finds.ts. It stands beside what was given. */ second?: Boon;
  /** A body that is no longer as it was, from natures.ts, when they were rid of one, and what they know to help against it: 1 helped, below 0 how often it did nothing. */
  /** Modules they carry, from modules.ts, and what they have found out about such things, by module and line. */ mods?: Kin[]; learnt?: Record<string, number>;
  other?: OtherBody; freed?: Record<Id, number>; remedies?: Record<Id, Partial<Record<Cure, number>>>;
  knight?: Vowed; /** Duels won and lost. */ duels?: { won: number; lost: number };
  /** Small things they count and keep, by sort, from goods.ts. */ purse?: Record<string, number | undefined>;
  /** What they saw given and taken, place by place, whom they found fair, and where and when people meet for it. */ market?: { by: Record<Id, Record<string, Belief>>; fair?: Record<Id, number>; /** What others keep for them, and may pass on to a third. */ kept?: { with: Id; s: string; n: number; /** When they last could not give it back. */ asked?: number }[]; /** Hours of help they gave their word for. */ due?: { to: Id; h: number; t: number }[]; spot?: Record<Id, { x: number; z: number; h: number; n: number }> };
}
/** What somebody has seen of one sort: the hours of work a piece fetched, how often it was taken, how often refused, both fading from t on. */
export interface Belief { v: number; y: number; x: number; t: number }
/** What is kept of exchange for a world, from barter.ts and mint.ts. */
export interface MoneyMeta { sinceT: number; /** The one sort a ruler wants taken, place by place. */ only?: Record<Id, { sort: string; by: Id; t: number } | undefined>; coins: Record<Id, Coin>; places: Record<Id, { years: MoneyYear[]; roll: Record<string, { n: number; idle: number; t: number }>; counts?: { sort: string; since: number }; past: { sort: string; from: number; to: number }[]; first: { sort: string; t: number; by: Id; from: Id; for: string }[] }>; /** What a ruler takes instead of a part of the harvest: pieces a year from each household, and the hours one was worth when it was set. */ dues?: Record<Id, { sort: string; n: number; v: number; t: number; paid: Record<Id, number> } | undefined>; /** Pieces somebody asked a smith for. */ order?: Record<Id, { by: Id; sign: string; metal: Coin['metal']; t: number } | undefined> }
/** From whom, or out of what, somebody has a craft. `about` marks what an older world was given when it was opened: it must have been so, nobody saw it. */
export interface Known { how: 'taught' | 'book' | 'thing' | 'tried' | 'before'; t: number; from?: Id; of?: Id; about?: true }
/** How one person stands with another. warmth -1 to 1, closeness 0 to 1. Private to the holder. */
export interface Tie { warmth: number; closeness: number; note?: string; t: number }
/** The engine's own bookkeeping of ordinary days. Nothing here is ever shown to a mind except what it says. */
export interface Routine {
  /** Name of the present occupation, from routine.ts. */
  name?: string; startT: number; untilT: number;
  /** Chosen by the person rather than by habit. */
  chosen?: boolean;
  /** Present steps were laid out by habit and give way to a decision at any time. */
  auto?: boolean;
  /** When each occupation was last taken up. */
  last: Record<string, number>;
  /** Next quiet moment to consult the mind. */
  thinkT: number; pondered?: number; answered?: number; /** When the last answer to somebody was begun. What was said before it needs no other. */ replied?: number; /** When they last had their whole life before them and not only what is near. */ whole?: number;
  fails?: number; data?: Record<string, unknown>;
  /** The last few plans without their words, and how often in a row nothing new was chosen. */
  chose?: string[]; again?: number;
  /** When they last chose to do something with a part of a device, or to fit pieces together. */
  fitT?: number;
}

/** How deep a hand has gone in one skill, 0 to 1, long after the first years have taught it everything ordinary. */
export interface Deep { v: number; /** When it was last used. */ t: number; /** Work since the last evening, and how much of it at a master's side. */ day?: number; led?: number; /** Days spent on the same step without getting any further. */ stuck?: number; /** Their own manner of doing it, and whose it was before. */ style?: string; from?: Id; /** When others called them a master, on what, and who they were. */ proof?: { t: number; by: Id[]; thing?: Id; of?: string }; tried?: number }
/** A technique with a name: a sequence of movements with a weapon, or words that give a gift its shape. */
export interface Form { id: Id; kind: 'blow' | 'gift'; name: string; by: Id; t: number; island: Id; moves?: Anim[]; arm?: 'blade' | 'shaft' | 'staff' | 'shield' | 'hands'; family?: GiftFamily; shape?: 'thread' | 'wall' | 'ring' | 'point' | 'veil'; /** What is spoken with it. */ words?: string; secret?: boolean; basedOn?: Id; /** When the last one who had it died. */ lostT?: number }
/** A piece of music somebody made, from music.ts. Its notes never change: what is changed is a piece of its own that came out of this one. */
export interface Tune {
  id: Id; kind: TuneKind; /** What its maker or others call it. */ name?: string; /** The notes as they are written down, see shared/music.ts. */ notes: string; scale: Scale; metre: 2 | 3 | 4 | 6; pace: number; words?: string[];
  /** Empty when it is older than anybody's memory. */ by: Id; wordsBy?: Id; /** Whom it was made for or about. */ about?: Id; t: number; island: Id; /** The people in whose manner it is. */ folk: string;
  how: 'found' | 'written' | 'hummed' | 'varied' | 'carried' | 'slip' | 'words' | 'before'; /** The piece it came out of, and the first of its line. */ from?: Id; root: Id;
  sung: number; lastT: number; /** Editions in which it stands. */ sheets?: Id[]; /** When so many knew it that its maker was spoken of. */ knownT?: number; /** When the last who knew it was gone and it stood nowhere. */ lostT?: number;
}
/** How somebody came by a tune, how often they have sung or played it, and when last. */
export interface HasTune { how: 'made' | 'heard' | 'taught' | 'read' | 'before'; t: number; from?: Id; n: number; lastT: number }
/** How somebody came by a technique, and how often they have done it since. */
export interface HasForm { how: 'made' | 'taught' | 'watched'; t: number; from?: Id; n: number }
/** What is told of one weapon or piece of armour: who made it, how well, what it is called and what was done with it. */
export interface Tale { by?: Id; t: number; q: number; /** The craft it shows. */ skill?: string; mark?: string; name?: string; namedBy?: Id; deeds: { t: number; who: Id; text: string }[]; hands: Id[] }
/** Bound by a vow to an order, as somebody still in training or as a knight. */
export interface Vowed { order: Id; rank: 'squire' | 'knight'; t: number; /** Who taught them, and who gave the accolade. */ under?: Id; by?: Id; madeT?: number; lord?: Id; /** Struck from the roll, and for what. */ fallen?: { t: number; why: string }; served?: number }
export interface TextOnThing { edition: Id }
export interface Thing {
  id: Id; model: ThingModel; name: string; shape: Shape; material: Material; mass: number;
  pos: Vec3; quat: Quat; wet: number; wear: number; heat?: number;
  held?: { person: Id; slot: 'left' | 'right' | 'both' | 'back' | 'head' | 'body' };
  inside?: Id; fixed?: boolean; holds?: number;
  lock?: { key: string; locked: boolean }; keyOf?: string; open?: boolean;
  owner?: Id; household?: Id; madeBy?: Id; madeT?: number; restricted?: Id; loan?: { to: Id; t: number };
  text?: TextOnThing; inscription?: string;
  portions?: number; spoilT?: number; fuel?: number;
  state?: { lit?: number; spin?: number; open?: number; screen?: boolean; fill?: number; burning?: number };
  device?: DeviceState; special?: { kind: string; data: Record<string, unknown> };
  tint: number; rev: number; gone?: string; attached?: boolean;
  file?: { name: string; data: string };
  /** What a box with a speaker plays, and the line it was given. */ music?: Heard & { until: number; text: string };
  /** Only weapons, armour and masterpieces have one. */ tale?: Tale;
  /** Arms painted on a shield. */ crest?: Crest;
  /** Who worked it at a machine bench, and with which program. */ made?: { by: Id; t: number; operations: number; project?: Id; program?: string }[];
}
export interface DeviceState {
  kind: string; charge?: number; capacity?: number; on?: boolean; drive?: number; value?: number;
  firmware?: { source: string; fingerprint: string; author: Id; installedT: number; memory: string; log: string[]; fault?: string; wakeT?: number; project?: Id };
  outputs?: Record<string, number>; /** Lines of notes on the posts, for a speaker. */ texts?: Record<string, string>; inputs?: Record<string, number | null>; wiring: number; users?: Record<Id, number>;
}
export interface Link { id: Id; kind: 'rigid' | 'lashing' | 'pivot' | 'wire' | 'tether'; a: Id; b: Id | null; pa: Vec3; pb: Vec3; axis?: Vec3; rel?: { pos: Vec3; quat: Quat }; ports?: [string, string]; strength: number; strain: number; wear: number; boost?: { factor: number; untilT: number }; by?: Id }
export interface Structure extends StructureView { /** How foul the water of a well has become, and when that was last worked out. */ foul?: number; foulT?: number; island: Id; name: string; household?: Id; hearth?: boolean; keyed?: string; /** Since when a room leans because the ground under it gives way. */ sunkT?: number; by?: Id; /** Hours of labour while being raised. */ labour?: { done: number; total: number }; /** Whoever lies in a grave. */ holds?: Id; /** Of a building with a plan: the edition of the sheet it follows, hours by person, and how far the ground sloped before it was levelled. */ sheet?: Id; hands?: Record<Id, number>; slope?: number }
export interface Plant extends PlantView { island: Id; plantedT: number; ripeT: number; by?: Id; yields: number; soil?: number }
export interface Work { id: Id; title: string; kind: string; madeT: number; by: string; island: Id; readers: { id: Id; t: number; edition: Id; /** Part of a long text where this reader stopped. */ at?: number }[] }
export interface Edition { id: Id; work: Id; label: string; author: string; authorId?: Id; t: number; basedOn?: Id; official: boolean; lang: string; surface: string; /** As it stood before its language became a real one. */ was?: string; sketch?: string; disputed?: { by: Id; t: number }[] }
/** Something many people raise together from one plan, part by part. */
export interface GreatWork {
  id: Id; name: string; plan: GreatPlan; by: Id; /** Whose wish it was, if not that of whoever marked it out. */ wish?: Id; /** What spoke for it, in words for the record. */ why?: string; /** The people in whose manner it is raised, missing for humans. */ people?: string; /** The edition of the plan it follows. */ sheet?: Id; island: Id; x: number; z: number; y: number; yaw: number;
  begunT: number; doneT?: number; /** Levelling, in hours. Gone once the ground is ready. */ ground?: { done: number; total: number }; /** The stakes and cords. */ marked?: Id; /** The structure of each part of the plan, null before its first stone and empty when nothing stays to be seen of it. */ parts: (Id | null)[];
  /** Hours by person and kind of labour. */ hours: Record<Id, { building?: number; quarrying?: number; hauling?: number; digging?: number; timber?: number }>; quarry?: [number, number]; /** Kilograms taken from the quarry. */ cut?: number;
}
export interface Group { id: Id; name: string; public: boolean; foundedT: number; island: Id; members: { person: Id; office?: string; sinceT: number; untilT?: number }[]; note?: string; possessions: Id[]; seal?: string; /** An order of people under one vow, and the sign they wear. */ order?: { vow: string; crest: Crest; by: Id } }
export interface Offer { id: Id; kind: string; from: Id; to: Id; t: number; text: string; data: Record<string, unknown>; state: 'open' | 'agreed' | 'declined' | 'lapsed' }
export interface Timer { id: Id; t: number; prio: number; seq: number; kind: string; data: Record<string, unknown> }
export interface Cell { id: Id; x: number; z: number; heat: number; fuel: number; fire: number; by?: Id; event?: number }
/** Something handed on by word of mouth. `of` is the circle that keeps it, "lock:" and a key for what lies under lock, or "tale". `key` stays the same through every telling, `core` is the wording this person has, and `hops` counts the mouths before them. */
export interface Kept { of: string; key: string; core: string; from?: Id; hops: number; /** Only a piece of it was heard. */ part?: true; /** The office that watches over it, when no closed circle does. */ office?: string }
export interface Memory extends MemoryItem { person: Id; kept?: Kept; /** When it last came to mind and how much it has gained by that, from fading.ts. */ lastT?: number; held?: number; /** One happening made of several lines, from remember.ts: from when to when, with whom, out of how many. The first line of its text says that, each of the others is something that struck. */ ev?: { a: number; b: number; who: Id[]; n: number }; /** The event that has taken over from this line. */ bound?: Id; /** So many days were like this one. */ like?: number }
/** Something somebody did before the eyes of the one who remembers it, or said to them. of: whom it was done to, by the name or looks they had then. x: into what, or the words. */
export interface Deed { t: number; k: 'turned' | 'restored' | 'changed' | 'rose' | 'shone' | 'water' | 'wall' | 'gone' | 'said'; w: number; to?: Id; of?: string; x?: string; /** It has become a tale of theirs. */ told?: boolean }
/** What one person has of another, from kith.ts. first: when they met, or the earliest that is left of it. new: they had never seen each other before. n: how many talks. since and last: when the latest one began and when its last words fell. */
export interface Met { first?: number; new?: boolean; n: number; since?: number; last?: number; deeds?: Deed[]; /** The name is gone, and later also when and where it was. */ nameless?: boolean; vague?: boolean; /** What they looked like when last seen, and whether they are taken for somebody else now, for certain or only half. */ look?: Look; other?: 'sure' | 'half'; /** The other one's voice was heard since. */ voice?: boolean; /** They saw this one become that one with their own eyes, so for them the two are one. */ is?: Id }
/** Everybody whom one person has met. It has the id of that person. */
export interface Kith { id: Id; of: Record<Id, Met>; /** The last night that put this memory in order. */ nightT?: number }
export interface Household { id: Id; name: string; home: Id; members: Id[]; island: Id }
export interface Birth { id: Id; bearer: Id; other: Id; dueT: number; seq: number }
export interface Lease { id: Id; desk: Id; person: Id; island: Id; generation: number; sinceT: number; endedT?: number }
export interface Project { id: Id; name: string; island: Id; kind: 'repository' | 'app' | 'firmware' | 'document' | 'bench'; /** Where the file of a bench program was taken from. */ origin?: { ref: string; project?: Id; by?: Id }; author: Id; status: 'running' | 'stopped' | 'failed' | 'private' | 'unknown'; firstT: number; lastT: number; release?: string; description?: string; revisions: { ref: string; author: Id; t: number; message: string }[]; uses: { who: Id; kind: 'visit' | 'use' | 'save' | 'dependency' | 'contribution' | 'repair'; t: number }[]; dependencies: string[]; source?: string }

/** Factors and marks that somebody's power laid on a body. Without untilT it stays. */
export interface Charm { size?: number; strength?: number; speed?: number; glow?: boolean; unseen?: boolean; unhurt?: boolean; untiring?: boolean; onWater?: boolean; fly?: boolean; /** Sees in the dark. */ keen?: boolean; /** Degrees by which cold is felt less. */ warm?: number; untilT?: number; /** The program that laid it. */ by?: Id }
/** A small program behind a power of the visitor. Only code that was checked here is ever kept, see programs.ts. */
export interface Program {
  id: Id; name: string; wish: string; code: string; /** What it does and what it cannot do, in the words of the wish. */ says: string[]; cannot: string[];
  /** Asked before each use. */ asks?: string; /** It is switched on and off. */ toggles?: boolean; on?: boolean;
  /** Its own memory, as JSON. */ state?: string; madeT: number; usedT?: number; uses: number;
  /** What it waits for besides time. */ hooks: { id: Id; event: string; handler: string; who?: Id; data?: unknown }[];
  /** Runs on the present day, against a program that never rests. */ day?: number; runs?: number;
  faults: { t: number; why: string }[]; /** Runs that failed one after the other. */ strikes?: number; /** Whose it is when it is not the visitor's. */ owner?: Id; /** Energy that one use takes from its owner, 0 to 100. */ tires?: number; /** What nobody in the world is told about it, for the Keeper alone. */ hides?: string[]; /** The wish asked that nobody learns who does it. Without it whoever sees its owner use it knows. */ secret?: boolean; /** The power was written anew. What this one began still runs. */ left?: boolean; /** Those it was written in place of, as long as they still run. They go with it. */ before?: Id[];
  trial?: ProgramFact[]; /** The invention it belongs to, when God laid it on its owner, from grant.ts. */ grant?: Id;
}

export interface Tables {
  person: Person; thing: Thing; link: Link; structure: Structure; plant: Plant; work: Work; edition: Edition; group: Group; offer: Offer;
  timer: Timer; cell: Cell; memory: Memory; household: Household; birth: Birth; lease: Lease; project: Project; form: Form; program: Program; holding: Holding; bond: Bond; crown: Crown; raising: GreatWork; /** The dead where they are now, from beyond.ts. */ shade: Person; /** What people pray about, from prayers.ts. */ prayer: Prayer; /** Bodies, abilities and finds that nobody thought of beforehand, from natures.ts and shelf.ts. */ strange: OtherNature | KeptAbility | Lead | Invention; /** What people dig under the ground, from delve.ts. */ delve: Digging; /** Pieces of music, from music.ts. */ tune: Tune; /** Whom people have met, from kith.ts. */ kith: Kith;
}
export type Kind = keyof Tables;
const KINDS: Kind[] = ['person', 'thing', 'link', 'structure', 'plant', 'work', 'edition', 'group', 'offer', 'timer', 'cell', 'memory', 'household', 'birth', 'lease', 'project', 'form', 'program', 'holding', 'bond', 'crown', 'raising', 'shade', 'prayer', 'strange', 'delve', 'tune', 'kith'];

export interface Site { /** The people who settled here, by its key in shared/races.ts. Missing for humans. */ people?: string; id: Id; label: string; x: number; z: number; radius: number; style: 'pine' | 'terrace' | 'ruin' | 'forest' | 'cliff'; settled: boolean; service?: string; snow: number; wetness: number; names: { by: Id; name: string }[]; shell?: number; shellT?: number; fish?: number; fishT?: number; /** Somebody made a home here after the founding. */ settledT?: number; /** What its people held with when that was last written down. */ custom?: Custom }
/** Weather somebody laid over one land for a while. */
export interface Sky { site: Id; x: number; z: number; radius: number; sky: Extract<PowerEffect, { kind: 'weather' }>['sky']; fromT: number; untilT: number }
export interface Meta {
  schema: number; board: { name: string; source: 'public' | 'private'; seed: string; foundedWall: number };
  calendar: Calendar; t: number; seq: number; order: number; sites: Site[]; languages: LanguageSpec[];
  limits: Limits; usage: { decisions: number; tokensIn: number; tokensOut: number }; runUsage: { decisions: number; tokens: number };
  ackSeq: number; ackT: number; ackWall: number; away: boolean; serviceCursor: Record<string, number>; generations: Record<Id, number>;
  geo: { lands: Land[]; pads: Pad[]; paths: PathLine[]; /** Heights of the ground and the water at the first homes of an endless land when it was founded, as the seed gives them. */ mark?: number[] }; dug: Record<string, number>; /** Wild plants of the endless land that are gone, by square: their number there and since when. */ bare?: Record<string, [number, number][]>; /** What the people of each home know of the open country, from roam.ts. */ known?: Record<Id, { seen: Record<string, number>; met: Id[] }>; holds: { reason: string; fromWall: number; toWall: number }[]; population: number; names: string[]; opening?: { target: Vec3; eye: Vec3 };
  /** Where the border to the land of the dead is thin, by land, from beyond.ts. */
  /** When whom people had met was put together from their memories, from kith.ts. */ kithT?: number; /** What was seen of people before the part memory was on has moved the ties. */ kithFelt?: boolean;
  /** What came of exchange, from barter.ts. */ money?: MoneyMeta;
  /** The larger parts this world was founded with, by their names in parts.ts. */ parts?: string[]; beyond?: { thin: Record<Id, Vec3>; /** What was said over somebody who still lives: where they will go, and up to when everything they did is let go. */ verdict?: Record<Id, { realm?: 'high' | 'shore' | 'low'; pardonT?: number }> };
  /** Names as their own people write them, from the founding of a new world. */ spelt?: Record<string, string>;
  /** The giving at sixteen, from rite.ts. */
  rite?: RiteState;
  /** What is left of the age before, from oldtimes.ts. */ old?: OldMeta;
  /** What has been opened, taken and met under the ground, from deeps.ts. */ deeps?: DeepsMeta;
  /** The shares of the minds people are born with, and what those cost, from wits.ts. */ wits?: WitsMeta;
  /** The role of God, from divine.ts. */ god?: GodMeta;
  /** What nobody thought of beforehand: since when, how many were put together so far, how much is feared where, and when a mind outside was asked, by the owner's clock. */ strange?: { sinceT: number; n: number; alarm: Record<Id, { t: number; n: number }>; asked: number[]; /** When the last find was laid out, and the last sudden ability. */ leadT?: number; suddenT?: number };
  /** The body the operator enters with. */
  visitor?: VisitorSelf; /** Everybody else from outside, by the id of the person they are in the world. */ selves?: Record<Id, VisitorSelf>; /** How unequal each place was, year by year, from estate.ts. */ society?: Record<Id, Tally[]>; /** At most one for each land. */ sky?: Sky[]; /** What people hand on has been sorted out once, from lore.ts. */ lore?: number; /** When the villages went over to Russian and English, from tongues.ts, with what people had guessed about words that nobody says any more. */ tongues?: { /** When small children began to hear their own tongue as it is said. */ heard?: number; t: number; guesses: Record<Id, GlossEntry[]>; /** What each village speaks. */ of: Record<Id, string>; /** Names given in Russian, as they are written there. */ spelt?: Record<string, string> }; /** Who knows of their gift has been sorted out once, from gifted.ts. */ gifted?: number; /** The empty islands have been given their animals once, from animals.ts. */ wilds?: number; /** What the living of each place knew how to do when it was last looked at, from arts.ts. */ arts?: Record<Id, string[]>; /** When hands were first asked how deep they go, from mastery.ts. */ mastery?: number; /** The knights of the founding have the years under their vow. */ sworn?: boolean;
}
export interface EventRecord {
  seq: number; t: number; kind: string; filter: Exclude<ChronicleFilter, 'all'>; text: string;
  people: Id[]; things: Id[]; site?: Id; pos?: Vec3; witnesses: Id[]; /** Who of them was in another body just then: what it was, and who knew whose. */ veil?: Record<Id, { as: string; saw: Id[] }>; certainty: 'recorded' | 'claimed' | 'uncertain'; parent?: number; project?: Id; work?: Id;
}
export type NewEvent = Omit<EventRecord, 'seq' | 't' | 'witnesses' | 'certainty' | 'people' | 'things'> & { people?: Id[]; things?: Id[]; witnesses?: Id[]; certainty?: EventRecord['certainty'] };

export const SCHEMA = 1;
const LOOSE: Link[] = [];
const COMPLETE = /^cp-.*\.sqlite$/, COPY = "const { DatabaseSync } = require('node:sqlite'), { parentPort, workerData: d } = require('node:worker_threads'); const db = new DatabaseSync(d.from, { readOnly: true }); db.prepare('VACUUM INTO ?').run(d.to); db.close(); parentPort.postMessage(1);";
/** Names for things are looked up from both sides but written down only once. */
function mirror(p: Person): void { const of: Person['handleOf'] = {}; for (const r in p.handles) of[p.handles[r]!] ??= r; Object.defineProperty(p, 'handleOf', { value: of, writable: true, configurable: true, enumerable: false }); }

/** Doings of every day that nobody asks about one by one two years later. */
const SMALL = new Set(['thing.put', 'thing.taken', 'play.began', 'play.ended', 'text.read', 'food.eaten', 'food.cooked', 'food.gathered', 'food.fished', 'food.harvested', 'food.planted', 'crops.tended', 'song.begun', 'tune.learned', 'fire.lit', 'place.tidied', 'contact.carried', 'contact.embraced', 'care.fed', 'infant.cried', 'bell.rung', 'fight.sparred', 'tree.felled', 'person.gestured', 'weather.lightning', 'tale.told', 'gift.used.slight', 'gift.admired', 'gift.shunned', 'animal.fed', 'illness.slight', 'prayer.said']);
/** Gives all records of one kind the same fields in the same order, for the engine finds a field many times faster when it always lies in the same place. That lasts as long as nobody takes a field away with "delete": what ends on a person or a thing is set to undefined, and nothing of it is written down. */
function even<T extends object>(all: T[]): T[] {
  const n = new Map<string, number>(); for (const v of all) for (const k in v) n.set(k, (n.get(k) ?? 0) + 1); const keys = [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)! || (a < b ? -1 : 1)), blank = JSON.stringify(Object.fromEntries(keys.map((k) => [k, null])));
  return all.map((v) => { const o = JSON.parse(blank) as T; for (const k of keys as (keyof T)[]) o[k] = v[k]; return o; });
}
export class Store implements LexiconStore {
  readonly db: DatabaseSync;
  readonly dir: string;
  readonly path: string;
  meta!: Meta;
  private maps = Object.fromEntries(KINDS.map((k) => [k, new Map()])) as unknown as { [K in Kind]: Map<Id, Tables[K]> };
  readonly t: Readonly<{ [K in Kind]: Map<Id, Tables[K]> }> = this.maps;
  private dirty = Object.fromEntries(KINDS.map((k) => [k, new Set()])) as unknown as Record<Kind, Set<Id>>;
  /** Fastenings by the pieces they hold, oldest first. */
  private ties = new Map<Id, Link[]>(); private tied = new Map<Id, Link>();
  /** Changes since the stream last looked. */
  viewDirty = new Map<Id, Kind>();
  private pending: EventRecord[] = [];
  private words: [string, string, string][] = [];
  private lex = new Map<string, { to: Map<string, string>; from: Map<string, string> }>();
  private nameSet = new Set<string>();
  readonly timers = new Heap<Timer>((a, b) => a.t < b.t || (a.t === b.t && (a.prio < b.prio || (a.prio === b.prio && a.seq < b.seq))));
  readonly near = new Nearby();
  /** Memories grouped by person. */
  readonly recall = new Map<Id, Memory[]>();
  onEvent: (e: EventRecord) => void = () => {};
  /** What an occurrence does to the people it concerns. */
  onLife: (e: EventRecord) => void = () => {};

  constructor(dir: string) {
    mkdirSync(join(dir, 'checkpoints'), { recursive: true, mode: 0o700 });
    this.dir = dir; for (const f of readdirSync(join(dir, 'checkpoints'))) if (f.endsWith('.new')) rmSync(join(dir, 'checkpoints', f), { force: true });
    this.path = join(dir, 'world.sqlite');
    this.db = new DatabaseSync(this.path);
    this.db.exec(`
      PRAGMA journal_mode = WAL; PRAGMA journal_size_limit = 67108864; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS entity(kind TEXT NOT NULL, id TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY(kind, id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS event(seq INTEGER PRIMARY KEY, t INTEGER NOT NULL, wall INTEGER NOT NULL, kind TEXT NOT NULL, filter TEXT NOT NULL, v TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS event_filter ON event(filter, seq);
      CREATE TABLE IF NOT EXISTS event_ref(ref TEXT NOT NULL, seq INTEGER NOT NULL, PRIMARY KEY(ref, seq)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS lexicon(lang TEXT NOT NULL, word TEXT NOT NULL, surface TEXT NOT NULL, PRIMARY KEY(lang, word), UNIQUE(lang, surface)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY, kind TEXT NOT NULL, wall INTEGER NOT NULL, state TEXT NOT NULL, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS decision(id TEXT PRIMARY KEY, person TEXT NOT NULL, t INTEGER NOT NULL, wall INTEGER NOT NULL, outcome TEXT NOT NULL, tokens_in INTEGER NOT NULL, tokens_out INTEGER NOT NULL, v TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS decision_wall ON decision(wall);
      CREATE TABLE IF NOT EXISTS tally(year INTEGER NOT NULL, person TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(year, person, kind)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS speech(id TEXT PRIMARY KEY, t INTEGER NOT NULL, v TEXT NOT NULL);
    `);
  }

  get founded(): boolean { return this.db.prepare("SELECT 1 FROM meta WHERE k = 'world'").get() !== undefined; }

  /** Reload the last committed state. Uncommitted changes are dropped. */
  load(): void {
    const row = this.db.prepare("SELECT v FROM meta WHERE k = 'world'").get() as { v: string };
    this.meta = JSON.parse(row.v) as Meta;
    if (this.meta.schema !== SCHEMA) throw new Error(`This world uses schema ${this.meta.schema}, this build needs ${SCHEMA}. Nothing was changed.`);
    for (const k of KINDS) { this.maps[k].clear(); this.stored[k].clear(); }
    for (const k of KINDS) this.dirty[k].clear(); this.pending = []; this.words = []; this.recall.clear(); this.ties.clear(); this.tied.clear();
    while (this.timers.size) this.timers.pop();
    for (const r of this.db.prepare('SELECT kind, id, v FROM entity').iterate() as Iterable<{ kind: Kind; id: Id; v: string }>) {
      const v = JSON.parse(r.v) as never;
      this.maps[r.kind].set(r.id, v); this.stored[r.kind].add(r.id);
    }
    for (const t of even([...this.maps.thing.values()])) this.maps.thing.set(t.id, t);
    const people = even([...this.maps.person.values()]), part = <K extends 'body' | 'mind' | 'routine' | 'being' | 'soul' | 'look'>(k: K): void => { const have = people.filter((p) => p[k]); even(have.map((p) => p[k] as object)).forEach((v, i) => { have[i]![k] = v as Person[K]; }); };
    for (const k of ['body', 'mind', 'routine', 'being', 'soul', 'look'] as const) part(k); for (const p of people) { this.maps.person.set(p.id, p); mirror(p); }
    this.plots.clear(); for (const x of this.maps.plant.values()) this.plots.set(x);
    this.near.clear(); for (const x of this.maps.thing.values()) this.near.update(x.id, x);
    for (const l of this.maps.link.keys()) this.tie(l);
    for (const timer of this.maps.timer.values()) this.timers.push(timer);
    this.alive.clear(); for (const p of this.maps.person.values()) if (p.alive) this.alive.add(p.id); this.folk++;
    for (const m of [...this.maps.memory.values()].sort((a, b) => a.t - b.t)) this.group(m);
    this.lex.clear();
    for (const r of this.db.prepare('SELECT lang, word, surface FROM lexicon').iterate() as Iterable<{ lang: string; word: string; surface: string }>) {
      const l = this.lexOf(r.lang); l.to.set(r.word, r.surface); l.from.set(r.surface, r.word);
    }
    this.nameSet = new Set(this.meta.names);
  }
  private group(m: Memory): void { const l = this.recall.get(m.person); if (l) l.push(m); else this.recall.set(m.person, [m]); }

  put<K extends Kind>(kind: K, v: Tables[K]): Tables[K] {
    this.maps[kind].set(v.id, v); if (kind === 'person') mirror(v as Person); else if (kind === 'plant') this.plots.set(v as Plant);
    if (kind === 'timer') this.timers.push(v as Timer);
    if (kind === 'memory') this.group(v as Memory);
    this.touch(kind, v.id);
    return v;
  }
  /** Counts up whenever somebody is born, dies, arrives or leaves, so that lists of people may be kept between two looks. */
  folk = 0; private readonly alive = new Set<Id>();
  touch(kind: Kind, id: Id): void {
    if (kind === 'person') { const lives = !!this.maps.person.get(id)?.alive; if (lives !== this.alive.has(id)) { if (lives) this.alive.add(id); else this.alive.delete(id); this.folk++; } }
    this.dirty[kind].add(id); if (kind === 'plant') this.lent.delete(id); if (kind === 'thing') this.near.update(id, this.maps.thing.get(id)); else if (kind === 'link') this.tie(id);
    if (kind !== 'timer' && kind !== 'memory' && kind !== 'program' && kind !== 'strange' && kind !== 'tune' && kind !== 'kith') this.viewDirty.set(id, kind);
  }
  /** What is fastened to one piece. */
  linksOf(id: Id): readonly Link[] { return this.ties.get(id) ?? LOOSE; }
  private tie(id: Id): void {
    const l = this.maps.link.get(id), old = this.tied.get(id); if (l === old) return;
    if (old) { this.tied.delete(id); for (const x of [old.a, old.b]) if (x) { const s = this.ties.get(x)?.filter((o) => o !== old); if (s?.length) this.ties.set(x, s); else this.ties.delete(x); } }
    if (l) { this.tied.set(id, l); for (const x of l.a === l.b ? [l.a] : [l.a, l.b]) if (x) { const s = this.ties.get(x); if (s) s.push(l); else this.ties.set(x, [l]); } }
  }
  /** Everything that grows, by where it stands. */
  readonly plots = new Plots();
  /** Wild plants that are only made up for the moment. They are not written down before somebody changes them. */
  private lent = new Set<Id>();
  isLent(id: Id): boolean { return this.lent.has(id); }
  lend(p: Plant): void { this.maps.plant.set(p.id, p); this.plots.set(p); this.lent.add(p.id); }
  unlend(id: Id): void { if (this.lent.delete(id)) { this.maps.plant.delete(id); this.plots.delete(id); } }
  /** Strike a wild plant from the records that is again as the land made it. It stays at hand only if its square is. */
  forget(id: Id, stay: boolean): void { if (this.dirty.plant.has(id)) return; if (this.stored.plant.delete(id)) this.db.prepare('DELETE FROM entity WHERE kind = ? AND id = ?').run('plant', id); if (stay) this.lent.add(id); else { this.maps.plant.delete(id); this.plots.delete(id); } }

  drop(kind: Kind, id: Id): void {
    // Of a wild plant that is gone for good only its number is kept.
    if (kind === 'plant' && id.startsWith('w_') && this.maps.plant.has(id)) { const [, i, j, n] = id.split('_'); ((this.meta.bare ??= {})[i + ',' + j] ??= []).push([Number(n), this.meta.t]); }
    if (kind === 'memory') { const m = this.maps.memory.get(id); if (m) { const l = this.recall.get(m.person); l?.splice(l.indexOf(m), 1); } }
    this.maps[kind].delete(id); if (kind === 'plant') this.plots.delete(id);
    this.touch(kind, id);
  }

  after(ms: number, kind: string, data: Record<string, unknown> = {}, prio = 5): Id { return this.at(this.meta.t + Math.max(0, Math.round(ms)), kind, data, prio); }
  at(t: number, kind: string, data: Record<string, unknown> = {}, prio = 5): Id {
    const timer: Timer = { id: newId('tm'), t: Math.round(t), prio, seq: ++this.meta.order, kind, data };
    this.put('timer', timer);
    return timer.id;
  }
  cancel(id: Id | undefined): void { if (id && this.maps.timer.has(id)) this.drop('timer', id); }

  emit(e: NewEvent): number {
    const veil = Object.fromEntries((e.people ?? []).flatMap((id) => { const g = this.maps.person.get(id)?.guise; return g ? [[id, { as: SHAPES.named?.(g) ?? 'an animal', saw: g.saw }]] : []; }));
    const full: EventRecord = { ...e, ...(Object.keys(veil).length ? { veil } : {}), text: apart(e.text, (e.people ?? []).flatMap((id) => this.maps.person.get(id) ?? [])), seq: ++this.meta.seq, t: this.meta.t, people: e.people ?? [], things: e.things ?? [], witnesses: e.witnesses ?? [], certainty: e.certainty ?? 'recorded' };
    this.pending.push(full);
    this.onEvent(full); this.onLife(full);
    return full.seq;
  }

  private written?: Record<'up' | 'del' | 'ev' | 'ref' | 'word' | 'meta', StatementSync>;
  /** One transaction for state, journal and cursor. Outgoing work may start only after this returns. */
  commit(): void {
    const { up, del, ev, ref, word, meta } = (this.written ??= {
      up: this.db.prepare('INSERT INTO entity(kind, id, v) VALUES(?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET v = excluded.v'), del: this.db.prepare('DELETE FROM entity WHERE kind = ? AND id = ?'),
      ev: this.db.prepare('INSERT INTO event(seq, t, wall, kind, filter, v) VALUES(?, ?, ?, ?, ?, ?)'), ref: this.db.prepare('INSERT OR IGNORE INTO event_ref(ref, seq) VALUES(?, ?)'),
      word: this.db.prepare('INSERT OR IGNORE INTO lexicon(lang, word, surface) VALUES(?, ?, ?)'), meta: this.db.prepare("INSERT INTO meta(k, v) VALUES('world', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v"),
    });
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const kind of KINDS) for (const id of this.dirty[kind]) {
        const v = this.maps[kind].get(id);
        // Much comes and goes between two commits, timers above all. It was never written down, so there is nothing to strike out.
        if (v) { up.run(kind, id, JSON.stringify(v)); this.stored[kind].add(id); } else if (this.stored[kind].delete(id)) del.run(kind, id);
      }
      const wall = Date.now();
      for (const e of this.pending) {
        ev.run(e.seq, e.t, wall, e.kind, e.filter, JSON.stringify(e));
        for (const r of new Set([...e.people, ...e.things, ...(e.project ? [e.project] : []), ...(e.work ? [e.work] : [])])) ref.run(r, e.seq);
      }
      for (const w of this.words) word.run(...w);
      meta.run(JSON.stringify(this.meta));
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK'); this.count();
      throw error;
    }
    for (const kind of KINDS) this.dirty[kind].clear(); this.pending = []; this.words = [];
  }

  /** Which records the database holds. */
  private stored = Object.fromEntries(KINDS.map((k) => [k, new Set()])) as unknown as Record<Kind, Set<Id>>;
  private count(): void { for (const k of KINDS) this.stored[k].clear(); for (const r of this.db.prepare('SELECT kind, id FROM entity').iterate() as Iterable<{ kind: Kind; id: Id }>) this.stored[r.kind].add(r.id); }
  /** Small everyday doings older than the given time are counted per person and year and then leave the journal. Everything else stays word for word. */
  thin(before: number, most = 20_000): number {
    const from = Number((this.db.prepare("SELECT v FROM meta WHERE k = 'thinned'").get() as { v: string } | undefined)?.v ?? 0), rows = this.db.prepare('SELECT seq, t, kind, v FROM event WHERE seq > ? ORDER BY seq LIMIT ?').all(from, most) as { seq: number; t: number; kind: string; v: string }[];
    const old = rows.filter((r) => r.t < before); if (!old.length) return 0; const year = (this.meta.calendar.daysPerYear || 4) * DAY;
    const count = this.db.prepare('INSERT INTO tally(year, person, kind, n) VALUES(?, ?, ?, ?) ON CONFLICT(year, person, kind) DO UPDATE SET n = n + excluded.n'), gone = this.db.prepare('DELETE FROM event WHERE seq = ?'), ref = this.db.prepare('DELETE FROM event_ref WHERE ref = ? AND seq = ?'), sums = new Map<string, [number, string, string, number]>();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const r of old) if (SMALL.has(r.kind)) { const e = JSON.parse(r.v) as EventRecord, who = e.people[0] ?? '', y = Math.floor(r.t / year), k = y + who + ' ' + r.kind, s = sums.get(k); if (s) s[3]++; else sums.set(k, [y, who, r.kind, 1]); gone.run(r.seq); for (const x of new Set([...e.people, ...e.things, ...(e.project ? [e.project] : []), ...(e.work ? [e.work] : [])])) ref.run(x, r.seq); }
      for (const s of sums.values()) count.run(...s);
      this.db.prepare("INSERT INTO meta(k, v) VALUES('thinned', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(String(old.at(-1)!.seq)); this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return old.length;
  }

  events(q: { filter?: string; before?: number; after?: number; ref?: Id; limit: number; ascending?: boolean }): (EventRecord & { wall: number })[] {
    const where: string[] = []; const args: (string | number)[] = [];
    if (q.ref) { where.push('seq IN (SELECT seq FROM event_ref WHERE ref = ?)'); args.push(q.ref); }
    if (q.filter && q.filter !== 'all') { where.push('filter = ?'); args.push(q.filter); }
    if (q.before !== undefined) { where.push('seq < ?'); args.push(q.before); }
    if (q.after !== undefined) { where.push('seq > ?'); args.push(q.after); }
    const rows = this.db.prepare(`SELECT wall, v FROM event ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY seq ${q.ascending ? 'ASC' : 'DESC'} LIMIT ?`).all(...args, q.limit) as { wall: number; v: string }[];
    return rows.map((r) => ({ ...(JSON.parse(r.v) as EventRecord), wall: r.wall }));
  }

  outbox(id: Id, kind: string, state: 'sent' | 'done' | 'failed', v: unknown): void {
    this.db.prepare('INSERT INTO outbox(id, kind, wall, state, v) VALUES(?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET state = excluded.state, v = excluded.v').run(id, kind, Date.now(), state, JSON.stringify(v));
  }
  unsettled(): { id: Id; kind: string; v: Record<string, unknown> }[] {
    return (this.db.prepare("SELECT id, kind, v FROM outbox WHERE state = 'sent'").all() as { id: Id; kind: string; v: string }[]).map((r) => ({ ...r, v: JSON.parse(r.v) as Record<string, unknown> }));
  }

  // Checkpoints are complete copies. Two rolling ones plus the last clean stop.
  checkpoint(clean = false): void {
    // Written beside the old copy first, so an interrupted stop never leaves none.
    const target = join(this.dir, 'checkpoints', clean ? 'clean-stop.sqlite' : `cp-${Date.now()}-${this.meta.t}-${this.meta.seq}.sqlite`); rmSync(target + '.new', { force: true });
    if (clean) { this.db.prepare('VACUUM INTO ?').run(target + '.new'); this.filed(target); this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); return; }
    // A copy takes a good part of a second, so a second pair of hands makes it while the world goes on. It holds everything committed before this moment.
    if (this.copying) return; this.copying = true;
    const w = new Worker(COPY, { eval: true, workerData: { from: this.path, to: target + '.new' } }); w.unref();
    w.once('error', () => { this.copying = false; rmSync(target + '.new', { force: true }); }); w.once('message', () => { this.copying = false; this.filed(target); });
  }
  private copying = false;
  private filed(target: string): void {
    const dir = join(this.dir, 'checkpoints'); renameSync(target + '.new', target);
    const old = readdirSync(dir).filter((f) => COMPLETE.test(f)).sort();
    for (const f of old.slice(0, Math.max(0, old.length - 2))) rmSync(join(dir, f), { force: true });
  }
  checkpoints(): { atWall: number; t: number; seq: number }[] {
    return readdirSync(join(this.dir, 'checkpoints')).filter((f) => COMPLETE.test(f)).map((f) => { const [, w, t, s] = f.replace('.sqlite', '').split('-'); return { atWall: Number(w), t: Number(t), seq: Number(s) }; }).sort((a, b) => b.atWall - a.atWall);
  }
  bytes(): number { return [this.path, this.path + '-wal'].reduce((n, p) => n + (existsSync(p) ? statSync(p).size : 0), 0); }

  // Lexicon
  private lexOf(lang: string): { to: Map<string, string>; from: Map<string, string> } {
    let l = this.lex.get(lang);
    if (!l) this.lex.set(lang, (l = { to: new Map(), from: new Map() }));
    return l;
  }
  languages(): LanguageSpec[] { return this.meta.languages; }
  names(): ReadonlySet<string> { return this.nameSet; }
  addName(name: string): void { for (const n of name.split(/\s+/)) if (n && !this.nameSet.has(n)) { this.nameSet.add(n); this.meta.names.push(n); } }
  surfaceOf(lang: string, word: string): string | undefined { return this.lexOf(lang).to.get(word); }
  wordOf(lang: string, surface: string): string | undefined { return this.lexOf(lang).from.get(surface); }
  add(lang: string, word: string, surface: string): boolean {
    const l = this.lexOf(lang);
    if (l.from.has(surface) || l.to.has(word)) return false;
    l.to.set(word, surface); l.from.set(surface, word); this.words.push([lang, word, surface]);
    return true;
  }
}
