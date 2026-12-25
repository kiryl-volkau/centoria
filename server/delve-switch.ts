// The switch of what people dig themselves, in a file of its own like the one of the deeps.
import { DEEPS } from './deeps-switch.ts';
import { part } from './parts.ts';
/** Cellars, mines, tunnels and rooms that somebody digs. A world has it by "delve" among its parts, beside "deeps", whose way of having places below it uses. It founds nothing, so a running world can be given it at any time. */
const own = part('delve', 'CENTORIA_DELVE');
export const DELVE = { get on(): boolean { return own.on && DEEPS.on; } };
