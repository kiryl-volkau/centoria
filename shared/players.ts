// Other people in the world: friends or strangers who come in person beside the owner. Off unless the owner switches it on.
// They reach a door of its own, on its own port, where only what is named here exists. Residents never receive any of this.
import type { Id } from './units.ts';

/** What the owner may give. Whoever has none of them is an ordinary resident. */
export const RIGHTS = ['powers', 'make', 'arms', 'computers', 'see', 'pace', 'guests', 'all'] as const;
/** powers: abilities of their own. make: abilities that make, take away or change things for good. arms: hurting somebody who did not begin it, and fire outside a hearth.
 * computers: the village computers. see: the view of the Keeper. pace: the pace of time. guests: inviting, leading out, banning. all: everything the owner can do inside the world.
 * The account of the models, keys, files, limits, stopping and deleting worlds, and giving rights are in none of them. */
export type Right = (typeof RIGHTS)[number];

export interface DoorView {
  open: boolean;
  /** Why nobody can come in now. off: the owner keeps it shut. */
  why?: 'off' | 'pace' | 'paused' | 'full' | 'closing';
  /** When it was last open. */
  fromWall?: number; toWall?: number;
  /** Who may register. */
  join: 'invite' | 'open';
}
export interface GuestInfo { rights: Right[]; /** They have been in the world and are somebody there. */ someone: boolean; /** Their person died. Another life can begin then. */ againWall?: number }
/** Part of SessionInfo at the players' door. guest only when signed in. */
export interface PlayersInfo { /** This page is the owner's own. */ owner?: true; door: DoorView; voice: boolean; guest?: GuestInfo }

/** Messages on /ws that only players get. closing: they are led out after that time. */
export type DoorMessage = { type: 'door'; state: 'closing'; inMs: number; why: 'pace' | 'owner' | 'paused' } | { type: 'door'; state: 'died'; againWall: number } | { type: 'door'; state: 'shut' } | { type: 'door'; state: 'rights'; rights: Right[] };

// /voice carries the real voices of people who are in the world, owner and players alike. Nothing of it is kept.
/** Up, binary: 40 ms of sound, 16 kHz mono, one byte a sample (G.711 mu-law). */
export const VOICE_RATE = 16_000, VOICE_FRAME = 640;
/** Down, binary: kind 1, number of the speaker (uint16), loudness 0 to 255, wall between 0 or 1, where from as x, y, z in decimetres (int16 each), then the sound. */
export const VOICE_HEAD = 11;
export type VoiceUp = { type: 'loud'; loudness: 'whisper' | 'normal' | 'shout' };
/** Whoever was heard in the last ten minutes. */
export interface VoiceNear { n: number; id: Id; what: string; /** 0 when they cannot be heard now. */ level: number; wall: boolean; mute: boolean; block: boolean }
export type VoiceDown = { type: 'voices'; list: VoiceNear[]; /** false: the owner switched voices off, or yours. */ on: boolean };
// POST /api/voices/mute {id, on} | /api/voices/block {id, on} | /api/voices/report {id, why?} | /api/voices/out {id} for the right "guests"

/** GET /api/keeper/players, for the owner. */
export interface PlayerRow {
  id: Id; name: string; rights: Right[]; banned?: true; /** The owner switched their voice off. */ silent?: true;
  inside: boolean; sinceWall?: number; lastWall?: number; madeWall: number;
  person?: { id: Id; name: string; place: string };
  /** In the last hour. */ answers: number; listenMinutes: number;
  /** In all. */ total: { answers: number; listenMinutes: number; voiceMinutes: number };
}
export interface InviteRow { id: Id; label: string; left: number; untilWall: number; by?: string }
export interface ReportRow { id: Id; wall: number; by: string; about: Id; name: string; place: string; why?: string }
export interface UsedRow { wall: number; who: string; right: string; what: string }
export interface PlayersView {
  door: DoorView; /** The owner lets people in at all. */ on: boolean; voice: boolean; most: number;
  /** Answers of residents that come first, and minutes of speech put into words, for each player in an hour. */ answers: number; listen: number;
  /** Where the page of the players is. */ address: string; /** Only this computer reaches it. */ here: boolean; /** What keeps the door from opening at all. */ stuck?: string;
  players: PlayerRow[]; invites: InviteRow[]; reports: ReportRow[]; used: UsedRow[]; places: { id: Id; label: string }[];
  /** What the hour allows the whole world in the cloud, if it thinks there. */ allowance?: number;
}
// POST /api/keeper/players/door {on?, join?, voice?, most?, answers?, listen?}   /invite {label, uses, days, site?} -> {code}   /uninvite {id}
//      /rights {id, rights}   /out {id}   /ban {id, on}   /silent {id, on}   /remove {id}   /clear {}   /done {id}
