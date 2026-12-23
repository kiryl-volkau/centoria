# The voices: a small text-to-speech server. It is a program of its own beside the runner because Piper is GPL-3.0.
# The model (LibriTTS-R, CC BY 4.0) holds 904 speakers; a speaker's number is a person's voice.
FROM python:3.12-slim
RUN pip install --no-cache-dir --timeout 15 --retries 10 piper-tts==1.9.2
# After the packages, not beside them: two downloads at once have stalled the build on a slow connection.
COPY fetch.py /model/fetch.py
RUN python /model/fetch.py
COPY server.py /app/server.py
USER nobody
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
CMD ["python", "/app/server.py"]
