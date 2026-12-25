// Every waiting time and bound of the live voice. The service has no event for the end of a sentence in either
// direction, so these decide how quick and how patient a conversation feels.

export const ADDRESS = 'wss://api.openai.com/v1/live/sessions';
export const MODEL = 'gpt-live-1.2';
/** Mono PCM16 at 24 kHz. */
export const BYTES_PER_MS = 48;

export const MAX_SESSIONS = 2;
export const IDLE_MS = 45_000;
export const START_MS = 10_000;
/** The last count of seconds comes with the end. The documentation waits this long for it. */
export const CLOSE_MS = 15_000;
/** Opening a session is billed as this much at least. */
export const OPENING_SECONDS = 15;
/** What OpenAI asked for a minute of sound on 24 December 2026. Silence costs the same while a session is open. */
export const DOLLARS_PER_MINUTE = 0.05;
/** After a failure nobody tries again before this, twice as long each time. */
export const REST_MS = 30_000;
export const MAX_REST_MS = 600_000;

export const TICK_MS = 100;
/** A held sentence may arrive unevenly. Silence is only put in when nothing came for this long. */
export const GAP_MS = 400;
export const MAX_SENTENCE_MS = 60_000;

/** After the visitor let go: how long no new words may come when the transcript reached the end of the sound, and when it did not. */
export const SETTLE_MS = 150;
export const SETTLE_OPEN_MS = 900;
export const SETTLE_MAX_MS = 3_000;
/** Every word shows how late the service writes. The last one gets as long as the latest of its sentence and this. Before the first word this is assumed. */
export const LATE_MORE_MS = 150;
export const LATE_MS = 400;
/** A pause after which the words so far are worth translating. */
export const SOON_MS = 150;
/** Times in a transcript are approximate. */
export const NEAR_MS = 500;

/** Below this loudness, of 1, a piece of sound counts as silence. */
export const SILENT_RMS = 0.004;
/** And below this a piece from the microphone is only the room. */
export const ROOM_RMS = 0.009;
/** 500 tokens are allowed in one request, also in Cyrillic. Longer lines are left to the local voice. */
export const MAX_LINE_CHARS = 900;
export const MAX_LINES_WAITING = 3;
/** No sound of the line by then: the local voice takes over. */
export const FIRST_SOUND_MS = 5_000;
/** Sound without any transcript yet is trusted after this, when nothing else was being said before. */
export const TRUST_MS = 800;
/** Silence that ends a line whose last word was heard, and one whose last word was not. */
export const QUIET_MS = 450;
export const PAUSE_MS = 1_500;
/** After its last word a line is over at the first gap. Nobody speaks faster than this, so a transcript that runs ahead of the sound does not cut it. */
export const GAP_AFTER_MS = 200;
export const FASTEST_MS_PER_CHAR = 45;
/** So many lines without a sound and the connection is given up. */
export const MAX_MUTE = 2;
/** The hard limit: this and so much for each letter. */
export const LINE_MS = 4_000;
export const LINE_MS_PER_CHAR = 160;
export const MAX_LINE_MS = 90_000;
