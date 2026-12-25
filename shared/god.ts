// What passes between the page and the server for the one who is God here. No resident ever receives any of this.
// They meet only what can be seen, heard or dreamt, and make of it what they will.
import type { Realm } from './beyond.ts';
import type { ThingModel } from './scene.ts';
import type { Id, Vec3 } from './units.ts';
import type { Power, PowerEffect } from './visitor.ts';

export type SignKind = 'pillar' | 'ring' | 'star' | 'bow';
/** How the figure of light looks. light is a hex colour, size a factor of an ordinary body. */
export interface GodShape { name: string; light: string; size: number }
/** Part of VisitorSelf, only for the page of the one whose role it is. */
export interface GodSelf extends GodShape { form: 'walking' | 'revealed'; powers: Power[] }

/** Why somebody prays, read from how things stand with them. 'day' is the prayer of every day. */
export type NeedKind = 'ill' | 'self' | 'dead' | 'hungry' | 'wrong' | 'birth' | 'longing' | 'day';
export interface PrayerRow {
  id: Id; who: Id; name: string; years: number; bears?: boolean; dead?: boolean;
  why: NeedKind; about?: { id: Id; name: string }; /** What they long for. */ says?: string;
  /** Their own words. Without them they prayed in silence. */ words?: string; aloud?: boolean;
  how: 'together' | 'alone' | 'words'; /** How many others prayed there. */ with?: number;
  place: string; land: string; pos: Vec3; firstT: number; t: number; n: number;
  /** How the matter ended by itself or otherwise. */ came?: 'well' | 'died' | 'over'; cameT?: number;
  answers: { t: number; how: string; text?: string }[]; fresh?: boolean;
}
export interface SignView { id: Id; sign: SignKind; pos: Vec3; fromT: number; untilT: number; place: string; saw: number }
export interface CommandmentRow {
  work: Id; thing?: Id; text: string; t: number; land: string; place: string; stands: boolean;
  read: { name: string; id: Id; t: number }[]; copies: number; /** People who have it in mind without having read it. */ told: number; /** In what other words people hand it on. */ as?: string[]; disputed: number;
}
/** GET /api/god. on is false for anybody who may not have the role, and nothing else is sent. */
export interface GodView {
  on: boolean; worn?: GodShape; form?: 'away' | 'walking' | 'revealed';
  prayers: PrayerRow[]; fresh: number; signs: SignView[]; commandments: CommandmentRow[];
  lands: { id: Id; name: string; pos: Vec3 }[]; blessed: { id: Id; name: string; untilT: number }[]; dreams: { id: Id; name: string; text: string }[];
  /** Whether there is a land of the dead to send anybody to. */ beyond: boolean; boons: boolean;
  /** What people said to the light or to the voice, the newest first. */ said?: { id: Id; name: string; t: number; text: string }[];
}
/** GET /api/god/heart/<id> */
export interface HeartView {
  id: Id; name: string; years: number; dead?: boolean; trade?: string; land: string; blessedT?: number;
  fear?: string; flaw?: string; cannot?: string; longing?: string; story?: string; mood?: { v: number; why: string }; faith?: number;
  marks: { t: number; text: string }[]; grudges: { who: string; text: string; heat: number }[]; secrets: string[];
  /** kind is that of Reason in beyond.ts. */ deeds: { kind: string; v: number; t?: number; n?: number; who?: string }[]; harm: number; good: number;
  /** Where they are, or where they were told they will go. */ realm?: Realm; decreed?: Realm;
  prayers: PrayerRow[]; /** What they remember of a voice, a light or a sign. */ recall: { t: number; text: string }[];
  /** The ability of the sixteenth year, and what could be given instead. */ boon?: { key: string; name: string }; stock?: { key: string; name: string; says: string[] | string }[];
}
/** POST /api/god/act. Everything God does that needs no body, and so can be done from anywhere. */
export type GodAct =
  | { do: 'wear'; on: boolean } | ({ do: 'shape' } & GodShape) | { do: 'turn'; on: boolean }
  | { do: 'go'; person?: Id; at?: [number, number]; realm?: Realm }
  | { do: 'voice'; to: 'one' | 'land' | 'all'; person?: Id; land?: Id; text: string }
  | { do: 'dream'; person?: Id; land?: Id; text: string }
  | { do: 'sign'; sign: SignKind; person?: Id; land?: Id; at?: [number, number]; hours: number }
  | { do: 'inscribe'; thing: Id; text: string }
  | { do: 'command'; land: Id; text: string; at?: [number, number] }
  | { do: 'power'; effect: PowerEffect; person?: Id; thing?: Id; land?: Id; at?: [number, number] }
  | { do: 'bless'; person: Id; years: number } | { do: 'forgive'; person: Id } | { do: 'verdict'; person: Id; realm: Realm | null }
  | { do: 'revive'; person: Id } | { do: 'boon'; person: Id; key?: string } | { do: 'unboon'; person: Id }
  | { do: 'seen' } | { do: 'answer'; prayer: Id; act: Exclude<GodAct, { do: 'answer' | 'seen' | 'wear' | 'shape' | 'turn' }> };
export type { ThingModel };
