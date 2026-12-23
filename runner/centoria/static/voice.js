// Voices: what people say is heard in their own voice, from where they stand. The sound comes from /k/voice;
// without that service the browser's own speech is used, with a pitch and a pace for each person.
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i;
const PITCH = { infant: 1.7, child: 1.45, youth: 1.15, adult: 1, elder: .8 }, PACE = { child: 1.1, youth: 1.05, elder: .82 };
const FAR = 30; // metres at which a voice is no longer heard
const synth = window.speechSynthesis, lines = new Map(), playing = new Set();
const hash = (text) => [...text].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
let context = null, away = 0, round = 0;

synth?.getVoices(); // some browsers load the list only after the first request

// A browser lets a page make sound only after the first click or key.
for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, () => {
  context ||= new AudioContext();
  if (context.state === "suspended") context.resume();
}, true);

export const ready = () => context?.state === "running";

// Says a line after whatever this person is already saying. In options: stage; at(), the speaker's place, and ears(),
// the listener's { at, ahead }, when it is to be heard in space; answer, for a line that is never skipped;
// starts(seconds), called when the sound begins; lang, for the browser's own voices.
export function speak(name, text, options = {}) {
  if (!text?.trim() || !ready() && !navigator.userActivation?.hasBeenActive) return;
  let line = lines.get(name);
  if (!line) lines.set(name, line = { waiting: [], busy: false });
  if (!options.answer) line.waiting = line.waiting.filter((w) => w.answer); // someone fast is heard saying the newest thing
  line.waiting.push({ text, ...options });
  if (!line.busy) run(name, line);
}

// Everyone falls silent.
export function hush() {
  round++;
  for (const line of lines.values()) line.waiting = [];
  for (const sound of playing) sound.stop();
  synth?.cancel();
}

async function run(name, line) {
  line.busy = true;
  for (let next; (next = line.waiting.shift());) {
    const mine = round;
    try {
      const sound = await fetched(name, next.text);
      if (mine === round) await (sound ? play(sound, next) : browser(name, next));
    } catch (error) { console.warn("voice:", error.message); }
  }
  line.busy = false;
}

async function fetched(name, text) {
  if (performance.now() < away) return null;
  try {
    if (!ready()) await context.resume();
    const answer = await fetch("/k/voice?" + new URLSearchParams({ name, text: text.slice(0, 1200) }));
    if (answer.ok) return await context.decodeAudioData(await answer.arrayBuffer());
  } catch { /* the browser speaks instead */ }
  away = performance.now() + 60000; // asked again in a minute
  return null;
}

function play(buffer, { at, ears, starts }) {
  return new Promise((done) => {
    const source = new AudioBufferSourceNode(context, { buffer });
    let last = source, timer = 0;
    if (at && ears) {
      const panner = new PannerNode(context, { panningModel: "HRTF", distanceModel: "linear", refDistance: 3, maxDistance: FAR, rolloffFactor: 1 });
      const move = () => {
        const from = at(), to = ears();
        if (from) for (const k of ["x", "y", "z"]) panner["position" + k.toUpperCase()].value = from[k];
        const ear = context.listener;
        if (ear.positionX) {
          for (const k of ["x", "y", "z"]) ear["position" + k.toUpperCase()].value = to.at[k], ear["forward" + k.toUpperCase()].value = to.ahead[k];
        } else { // Firefox
          ear.setPosition(to.at.x, to.at.y, to.at.z);
          ear.setOrientation(to.ahead.x, to.ahead.y, to.ahead.z, 0, 1, 0);
        }
      };
      move();
      timer = setInterval(move, 60);
      last = source.connect(panner);
    }
    last.connect(context.destination);
    playing.add(source);
    source.onended = () => { clearInterval(timer); playing.delete(source); last.disconnect(); setTimeout(done, 250); };
    source.start();
    starts?.(buffer.duration);
  });
}

// Only voices installed on this machine: a browser may also offer ones that send the text away.
function browser(name, { text, stage, lang = "en", at, ears, starts }) {
  const local = synth?.getVoices().filter((v) => v.localService && !NOVELTY.test(v.name)) || [];
  const spoken = local.filter((v) => v.lang.slice(0, 2) === lang.slice(0, 2)), voices = spoken.length ? spoken : local;
  if (!voices.length) return null;
  return new Promise((done) => {
    const words = new SpeechSynthesisUtterance(text), seed = hash(name), from = at?.();
    words.voice = voices[seed % voices.length];
    words.lang = words.voice.lang;
    words.pitch = Math.min(2, (PITCH[stage] ?? 1) * (.8 + (seed >>> 8) % 40 / 100));
    words.rate = (PACE[stage] ?? 1) * (.92 + (seed >>> 16) % 20 / 100);
    if (from && ears) {
      const { at: to } = ears();
      words.volume = Math.max(.08, 1 - Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z) / FAR);
    }
    const guess = text.length * .075 / words.rate, end = () => { clearTimeout(timer); done(); };
    const timer = setTimeout(end, guess * 4000 + 30000); // some browsers never say that they have finished
    words.onstart = () => starts?.(guess);
    words.onend = words.onerror = end;
    synth.speak(words);
  });
}
