import { randomBytes } from 'node:crypto';
import { accessSync, constants, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { z } from 'zod';
import { compiled, NoCompiler, run } from '../native.ts';
import { writePrivate } from '../store.ts';

// Listening happens on this computer only. The small program beside this file uses the recognition of macOS.
// It never asks the system for anything the operator has not installed.

const MAX_AUDIO_IN = 20 * 1024 * 1024;
const MAX_WAITING = 3;
/** Below this the program heard a language it does not know, or noise. */
const SURE = 0.6;
const RECHECK_MS = 60_000;
/** A model is a few hundred megabytes. */
const INSTALL_MS = 40 * 60_000;

export type Tongue = 'en' | 'ru';
export type ListenLack = 'listen_preparing' | 'listen_system' | 'listen_tools' | 'listen_failed' | 'listen_command';
const State = z.enum(['ready', 'missing', 'unsupported']);
const Installed = z.object({ en: State, ru: State });
const Heard = z.object({ text: z.string(), language: z.string(), confidence: z.number() });


export const isWav = (b: Buffer): boolean => b.length >= 44 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE';

export interface Listener {
  status(): { ready: boolean; detail: string };
  /** Why no language at all can be understood. A missing model is told by hears. */
  lack(): ListenLack | undefined;
  hears(): z.infer<typeof Installed>;
  /** Asks the system for its own model. Only ever called for a click of the operator. */
  install(language: Tongue): Promise<boolean>;
  /** The language is a hint. Without it both are tried and the surer one counts. */
  transcribe(input: { mime: string; data: Uint8Array; language?: Tongue }): Promise<{ text: string; language?: Tongue } | null>;
  close(): Promise<void>;
}

export function createListener(options: { stateDir: string; log(line: string): void }): Listener {
  const dir = join(options.stateDir, 'listen');
  let program = '';
  const configured = process.env['CENTORIA_STT_COMMAND'];
  const own = external(configured);
  let state: 'preparing' | 'ready' | 'no_compiler' | 'failed' = 'preparing';
  let installed: z.infer<typeof Installed> = { en: 'missing', ru: 'missing' };
  let checkedWall = 0;
  let checking: Promise<void> | undefined;
  let installing: Promise<unknown> = Promise.resolve();
  let turn: Promise<unknown> = Promise.resolve();
  let waiting = 0;
  let closed = false;

  function external(path: string | undefined): string | undefined {
    if (!path || !isAbsolute(path)) return undefined;
    try {
      accessSync(path, constants.X_OK);
      return statSync(path).isFile() ? path : undefined;
    } catch { return undefined; }
  }

  async function prepare(): Promise<void> {
    try {
      program = await compiled(new URL('./listen.swift', import.meta.url), options.stateDir, 'listen');
      await look();
      state = 'ready';
    } catch (error) {
      state = error instanceof NoCompiler ? 'no_compiler' : 'failed';
      if (state === 'failed') options.log('speech: the local listener could not be prepared');
    }
  }

  async function look(): Promise<void> {
    checkedWall = Date.now();
    installed = Installed.parse(JSON.parse(await run(program, ['--status'], 20_000)));
  }

  /** The operator may add a language while the world is open. */
  function recheck(): void {
    if (own || closed || checking || Date.now() - checkedWall < RECHECK_MS || state === 'preparing' || state === 'no_compiler') return;
    checkedWall = Date.now();
    checking = (state === 'failed' ? prepare() : look()).catch(() => undefined).finally(() => { checking = undefined; });
  }

  if (!own) checking = prepare().finally(() => { checking = undefined; });

  const has = (l: Tongue): boolean => installed[l] === 'ready';
  function status(): { ready: boolean; detail: string } {
    if (own) return { ready: true, detail: 'Listening uses the configured local command.' };
    recheck();
    const bad = configured ? 'CENTORIA_STT_COMMAND is not the absolute path of an executable file. ' : '';
    if (state === 'preparing') return { ready: false, detail: `${bad}Listening is being prepared.` };
    if (state === 'no_compiler') return { ready: false, detail: `${bad}Listening needs macOS with the Xcode command line tools. Typing still works.` };
    if (state === 'failed') return { ready: false, detail: `${bad}The local listener could not be prepared. Typing still works.` };
    const names = { en: 'English', ru: 'Russian' } as const;
    const able = (['en', 'ru'] as const).filter(has).map((l) => names[l]);
    const lacking = (['en', 'ru'] as const).filter((l) => !has(l));
    const heard = able.length ? `${able.join(' and ')} speech is understood on this computer.` : 'No spoken language is understood yet.';
    const add = lacking.map((l) => (installed[l] === 'unsupported' ? `This version of macOS cannot recognise ${names[l]}.`
      : `${names[l]} needs the system's own model, which is not installed. Get it under Talking in this window's settings, or add ${names[l]} in System Settings, Keyboard, Dictation.`));
    return { ready: able.length > 0, detail: [bad.trim(), heard, ...add].filter(Boolean).join(' ') };
  }

  async function hear(path: string, language: Tongue | undefined): Promise<{ text: string; language?: Tongue } | null> {
    if (own) {
      const text = tidy(await run(own, [path, ...(language ? [language] : [])], 60_000, 64_000));
      return text ? { text } : null;
    }
    const got = Heard.parse(JSON.parse(await run(program, [path, ...(language ? [language] : [])], 60_000, 64_000)));
    const text = tidy(got.text);
    if (!text || got.confidence < SURE) return null;
    return { text, ...(got.language === 'en' || got.language === 'ru' ? { language: got.language } : {}) };
  }
  const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 2000);

  function hears(): z.infer<typeof Installed> {
    if (own) return { en: 'ready', ru: 'ready' };
    recheck();
    // Nothing can be fetched before the program that asks for it is there.
    return state === 'ready' ? { ...installed } : { en: 'unsupported', ru: 'unsupported' };
  }

  /** One at a time. What counts is what the system says afterwards, not how the request ended. */
  function install(language: Tongue): Promise<boolean> {
    const mine = installing.then(async () => {
      if (own) return true;
      await checking;
      if (closed || state !== 'ready' || installed[language] === 'unsupported') return false;
      if (!has(language)) {
        await run(program, ['--install', language], INSTALL_MS).catch(() => options.log(`speech: the system did not deliver its model for ${language}`));
        await look().catch(() => undefined);
      }
      return has(language);
    });
    installing = mine.catch(() => undefined);
    return mine;
  }

  function lack(): ListenLack | undefined {
    if (own) return undefined;
    recheck();
    if (configured && state !== 'ready') return 'listen_command';
    return state === 'ready' ? undefined : state === 'no_compiler' ? (process.platform === 'darwin' ? 'listen_tools' : 'listen_system') : state === 'failed' ? 'listen_failed' : 'listen_preparing';
  }

  return {
    status,
    lack,
    hears,
    install,
    async transcribe({ data, language }) {
      if (closed || waiting >= MAX_WAITING || data.length > MAX_AUDIO_IN) return null;
      if (!own && checking && state === 'preparing') await checking;
      if (!own && (state !== 'ready' || (language ? !has(language) : !has('en') && !has('ru')))) return null;
      const audio = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
      if (!isWav(audio)) return null;
      waiting++;
      const mine = turn.then(async () => {
        if (closed) return null;
        const path = join(dir, `heard-${randomBytes(8).toString('hex')}.wav`);
        try {
          await writePrivate(path, audio);
          return await hear(path, language);
        } catch {
          options.log('speech: local listening failed');
          return null;
        } finally {
          // What somebody said into the microphone is not kept.
          await rm(path, { force: true });
          waiting--;
        }
      });
      turn = mine;
      return mine;
    },
    async close() {
      closed = true;
      await Promise.all([turn, checking]);
    },
  };
}