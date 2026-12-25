// What the person at the browser may make of the body they enter with. Residents never receive any of this as data.
// They only meet what a bystander could see, hear or feel, and what they make of it is their own affair.
import type { Look, ThingModel } from './scene.ts';
import type { GodSelf } from './god.ts';
import type { Id, Vec3 } from './units.ts';

/** GET and PUT /api/visitor. Kept with the world, so the same body comes back. */
export interface VisitorSelf {
  /** What the visitor calls themselves. Residents learn it only by being told. */
  name: string;
  /** 18 to 90. */
  years: number;
  look: Look;
  /** Whom others take them for at a glance. Without it they are described as a person. */
  seen?: 'woman' | 'man';
  powers: Power[];
  /** The peoples one may belong to here, besides humans, by their keys in shared/races.ts. Told by the server, never sent back. Which one it is stands in look.blood. */
  peoples?: string[];
  /** The role of God, only for the page of whoever wears it. The page never sends it back as part of a body. */
  god?: GodSelf;
}

/** Lasting ones are switched on and off. The others happen once each time. */
export type PowerEffect =
  | { kind: 'fly' | 'unseen' | 'unhurt' | 'untiring' | 'through_walls' | 'on_water' | 'glow' }
  /** Factors: speed 0.2 to 20, strength 0.2 to 50, size 0.2 to 6. */
  | { kind: 'speed' | 'strength' | 'size'; by: number }
  /** To the point or person aimed at, up to far metres away. */
  | { kind: 'leap'; far: number }
  /** The gifts residents have, at any strength and without rest. */
  | { kind: 'gift'; family: 'air' | 'heat' | 'cold' | 'bond' | 'echo'; tier: 'bronze' | 'silver' | 'gold' | 'legendary' }
  | { kind: 'make'; model: ThingModel; name?: string; count: number }
  | { kind: 'unmake' }
  /** Lifts what is aimed at and carries it before the visitor until used again. */
  | { kind: 'lift' }
  /** Away from the visitor, or towards them when negative. Newton seconds. */
  | { kind: 'push'; force: number }
  | { kind: 'heal' | 'mend' | 'wake' | 'sleep'; radius: number }
  | { kind: 'grow'; radius: number }
  | { kind: 'light' | 'douse'; radius: number }
  /** Over the island the visitor stands on. */
  | { kind: 'weather'; sky: 'clear' | 'rain' | 'snow' | 'storm' | 'fog' | 'still'; hours: number }
  /** Heard as if spoken beside everybody within radius metres. The words are typed when it is used. */
  | { kind: 'voice'; radius: number }
  /** A finished building on the best ground near the place aimed at. Only in a world where great works are switched on. */
  | { kind: 'raise'; what: 'castle' | 'hold' | 'tower' | 'wall' | 'hall' | 'chapel' | 'stable' | 'smithy' | 'cells' | 'well' | 'mill' | 'bridge' | 'road' }
  /** Gives the person aimed at a gift of their own. It stays with them. */
  | { kind: 'bestow'; family: 'air' | 'heat' | 'bond' | 'echo'; tier: 'bronze' | 'silver' | 'gold' | 'legendary' };

export interface Power {
  id: Id;
  name: string;
  /** Number key 1 to 9. */
  key?: number;
  /** One to six effects that happen together. May be empty when a program does it all. */
  does: PowerEffect[];
  /** What the fixed effects cannot do is done by a small program written for the wish. The page sends back only its id. */
  program?: PowerProgram;
}

/** Everything the page needs to say what a program will do. */
export interface PowerProgram {
  id: Id;
  wish: string;
  code: string;
  /** In the language of the wish. */
  says: string[];
  cannot: string[];
  /** Asked before each use, for a program that needs words. */
  asks?: string;
  /** It is switched on and off. */
  toggles?: boolean;
  on?: boolean;
  /** What it did when it was tried out on a copy of the world. */
  trial: ProgramFact[];
  /** What it has begun and what is still to come. */
  waiting: { count: number; /** Time in the world until the next. */ nextMs?: number; /** Things it listens for. */ hooks: number; /** How many of all these an earlier wish of this power began. */ earlier?: number };
  uses: number;
  /** Milliseconds in a year of this world. */
  yearMs?: number;
  /** Parts that only the Keeper is told. */
  hides?: string[];
  /** Nobody learns who does it, even when they stand beside it. */
  secret?: boolean;
  /** The last thing that went wrong. */
  fault?: string;
}

/** One deed of a program, named by the engine and not by the program. */
export interface ProgramFact {
  deed: 'revive' | 'turn' | 'restore' | 'call' | 'look' | 'age' | 'charm' | 'voice' | 'heal' | 'hurt' | 'health' | 'sleep' | 'wake' | 'gift' | 'skill' | 'move' | 'push' | 'make' | 'remove' | 'change' | 'light' | 'fire' | 'douse' | 'grow' | 'plant' | 'raise' | 'weather' | 'sound' | 'say' | 'after' | 'every' | 'when' | 'alter' | 'cure' | 'hand' | 'ability' | 'perceive' | 'feel' | 'senses' | 'compel' | 'forget' | 'remember' | 'forgotten' | 'dream' | 'luck' | 'tongue' | 'kill' | 'lifespan' | 'spread' | 'leave' | 'guise';
  /** Of a body that became another one: what it gives, what it cannot bear, what it needs, how it passes on and what ends it. */
  body?: { en: string; ru: string };
  /** Time in the world between the use and this deed. */
  afterMs?: number;
  /** How long it waits, for after and every. */
  ms?: number;
  /** How often it happened in one trial. */
  n?: number;
  /** A name or a short English word for what it was about. */
  what?: string;
}

/** POST /api/visitor/power { text } puts a wish in plain words into a power the visitor can look over before keeping it. */
export interface PowerDraft {
  power: Power;
  /** Parts of the wish that nothing here can do, in the visitor's words. */
  missing: string[];
}

/** GET /api/visitor/deeds: every step a resident could take here and now, for the visitor's own hands. */
export interface Deed {
  verb: string;
  means: string;
  fields: ('target' | 'other' | 'text' | 'manner' | 'amount' | 'minutes' | 'bearing' | 'label')[];
  manners?: string[];
}

export type VisitorMessage =
  /** Use a power. on switches a lasting one. at is where the visitor aims, target whom or what they aim at. */
  | { type: 'power'; ref: string; id: Id; on?: boolean; target?: Id; at?: Vec3; text?: string }
  /** Take a step from the list of deeds. target and other are ids the visitor can see. */
  | { type: 'deed'; ref: string; verb: string; target?: Id; other?: Id; text?: string; manner?: string; amount?: number; minutes?: number; bearing?: number; label?: string };
