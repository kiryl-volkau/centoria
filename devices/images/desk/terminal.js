// One shell on a real terminal for the seated person. It ends with the session.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import headless from '@xterm/headless';
import { LIMIT_ARGS, runAs } from '../common/procs.js';

export const ROWS = 40;
export const COLS = 110;
const KEYS = {
  Enter: '\r', Tab: '\t', Escape: '\x1b', Backspace: '\x7f', Delete: '\x1b[3~', Space: ' ',
  ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', PageUp: '\x1b[5~', PageDown: '\x1b[6~',
};

/** fileMb: the largest file a program of this shell may write. */
export function openTerminal({ uid, home, env, fileMb, onExit }) {
  const term = new headless.Terminal({ rows: ROWS, cols: COLS, scrollback: 2000, allowProposedApi: true });
  let prompts = 0;
  let last = Date.now();
  let ended = false;
  term.parser.registerOscHandler(777, () => { prompts++; return true; });
  const child = spawn('prlimit', [...LIMIT_ARGS(800, fileMb, 1024), 'python3', '-I', '/opt/desk/pty.py', String(ROWS), String(COLS), '/bin/bash', '--rcfile', '/opt/desk/shellrc', '-i'], {
    cwd: home, uid, gid: uid, env: { ...env, TERM: 'xterm-256color' }, stdio: ['pipe', 'pipe', 'ignore'], detached: true,
  });
  child.stdout.on('data', (d) => { last = Date.now(); term.write(d); });
  child.stdin.on('error', () => {});
  const end = () => { if (!ended) { ended = true; onExit(); } };
  child.on('error', end);
  child.on('exit', end);
  // Programs may ask the terminal for its state. Answer as a terminal does.
  term.onData((d) => { if (!ended) child.stdin.write(d); });

  let up = 0;
  let asked = 0;
  /** What a key sends to the shell, or undefined if there is no such key. */
  const bytesOf = (key) => { const control = /^(?:Control|Ctrl)\+([A-Za-z])$/.exec(key); return control ? String.fromCharCode(control[1].toUpperCase().charCodeAt(0) - 64) : KEYS[key] ?? (key.length === 1 ? key : undefined); };
  const flush = () => new Promise((r) => term.write('', r));
  async function settle(from, max) {
    const start = Date.now();
    while (Date.now() - start < max && !ended) {
      await new Promise((r) => setTimeout(r, 60));
      const quiet = Date.now() - Math.max(last, start);
      if (prompts > from && quiet > 80) break;
      if (quiet > 2500) break;
    }
    await flush();
  }

  return {
    get ended() { return ended; },
    /** The last command has not given the prompt back. */
    get busy() { return !ended && prompts <= asked; },
    /** Takes away the right to write to files from the shell itself. Returns the processes that may stay. */
    async curb() {
      const stay = [child.pid];
      try { stay.push(...readFileSync(`/proc/${child.pid}/task/${child.pid}/children`, 'utf8').trim().split(/\s+/).filter(Boolean).map(Number)); } catch { /* it ended */ }
      for (const pid of stay) await runAs(uid, 'prlimit', ['--pid', String(pid), '--fsize=0:0']);
      return stay;
    },
    ready: () => settle(0, 5000),
    async line(text) {
      up = 0;
      const from = prompts;
      child.stdin.write(text.replace(/\r\n?|\n/g, '\r').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '') + '\r');
      await settle(from, 15_000);
      asked = from;
    },
    async press(key) {
      const bytes = bytesOf(key);
      if (bytes === undefined) return false;
      up = 0;
      const from = prompts;
      child.stdin.write(bytes);
      await settle(from, 3000);
      return true;
    },
    /** Characters or one key exactly as they come from a keyboard, without waiting for an answer. */
    raw({ text, key }) {
      const bytes = text === undefined ? bytesOf(key) : text.replace(/\r\n?|\n/g, '\r').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
      if (bytes === undefined) return false;
      up = 0;
      if (bytes.includes('\r')) asked = prompts;
      child.stdin.write(bytes);
      return true;
    },
    scroll(amount) { this.lines(Math.round(amount * (ROWS - 4))); },
    lines(n) { up = Math.max(0, Math.min(term.buffer.active.baseY, up - n)); },
    view() {
      const b = term.buffer.active;
      const top = Math.max(0, b.baseY - up);
      const rows = [];
      for (let i = 0; i < ROWS; i++) rows.push(b.getLine(top + i)?.translateToString(true) ?? '');
      while (rows.length && !rows.at(-1)) rows.pop();
      return { text: rows.join('\n'), cursor: up ? null : { row: b.cursorY, col: b.cursorX }, scroll: { at: Math.floor(top / ROWS) + 1, of: Math.max(1, Math.ceil((b.baseY + ROWS) / ROWS)) } };
    },
    close() { ended = true; child.stdin.destroy(); try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it ended */ } term.dispose(); },
  };
}
