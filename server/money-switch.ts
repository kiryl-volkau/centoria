// The switch of exchange, and of everything that may grow out of it. A world has it by "money" among its parts, beside "rank", without which nothing belongs to anybody.
// It founds nothing, so a world with a history can be given it by "later": ["money"].
import { part } from './parts.ts';
import { RANK } from './society.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
const own = part('money', 'CENTORIA_MONEY');
export const MONEY = { get on(): boolean { return own.on && RANK.on; } };
/** What the files of estates, bonds and crafts ask of this part. barter.ts fills it in, and without it they do as before. */
export const TENDER: {
  /** Pays what is missing to so many portions of food in anything else the other one takes. Returns the portions that are covered. */
  pay?(w: World, from: Person, to: Person, n: number, first?: boolean): number;
  /** Whether somebody has anything the other one would take instead of food. */
  can?(w: World, from: Person, to: Person): boolean;
  /** Somebody finished making something that was not meant for anybody. */
  made?(w: World, p: Person, t: Thing): void;
  /** Whether houses that could give something lack a kind of thing, so that it pays to make one more. */
  asked?(w: World, p: Person, model: Thing['model']): boolean;
  /** Something counted by the piece was picked up. True when it went into the purse. */
  pocket?(w: World, p: Person, t: Thing): boolean;
  /** A place where what somebody carries is worth more than at home. */
  away?(w: World, p: Person): boolean;
} = {};
