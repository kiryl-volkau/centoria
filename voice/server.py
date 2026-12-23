"""POST /say {"text", "speaker", "pace", "pitch"} answers with a WAV. Nothing is kept."""
import io
import json
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig

onnxruntime.disable_telemetry_events()  # compose.yaml gives this container no way out either

MODEL = "/model/voice.onnx"
VOICE = PiperVoice.load(MODEL)
threads = onnxruntime.SessionOptions()
threads.intra_op_num_threads = 4  # as many as compose.yaml allows; the default is one for each processor of the machine
VOICE.session = onnxruntime.InferenceSession(MODEL, sess_options=threads, providers=["CPUExecutionProvider"])
BUSY = threading.BoundedSemaphore(2)  # sentences spoken at once; the rest wait their turn


def speak(text, speaker, pace, pitch):
    """A higher pitch is the same samples played faster, so the words are first spoken that much slower."""
    sound = io.BytesIO()
    config = SynthesisConfig(speaker_id=speaker % VOICE.config.num_speakers, length_scale=pitch / pace)
    with BUSY, wave.open(sound, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(round(VOICE.config.sample_rate * pitch))
        for chunk in VOICE.synthesize(text, config):
            out.writeframes(chunk.audio_int16_bytes)
    return sound.getvalue()


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.answer(200, b"ok", "text/plain")

    def do_POST(self):
        try:
            ask = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 20000)))
            text, speaker = str(ask["text"])[:2000], int(ask["speaker"])
            pace, pitch = (max(0.5, min(float(ask.get(key, 1)), 2)) for key in ("pace", "pitch"))
        except (ValueError, KeyError, TypeError):
            return self.answer(400, b"text and speaker are needed", "text/plain")
        self.answer(200, speak(text, speaker, pace, pitch), "audio/wav")

    def answer(self, status, body, kind):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    speak("The first words take longest.", 0, 1, 1)
    ThreadingHTTPServer(("0.0.0.0", 5000), Handler).serve_forever()
