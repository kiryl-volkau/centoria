"""Runs a shell on a real terminal and copies bytes between it and stdio."""
import fcntl
import os
import pty
import select
import signal
import struct
import sys
import termios

rows, cols = int(sys.argv[1]), int(sys.argv[2])
pid, master = pty.fork()
if pid == 0:
    os.execvp(sys.argv[3], sys.argv[3:])
fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
os.kill(pid, signal.SIGWINCH)
pending = b""
stdin_open = True
while True:
    readers = [master] + ([0] if stdin_open and len(pending) < 65536 else [])
    ready, writable, _ = select.select(readers, [master] if pending else [], [])
    if master in ready:
        try:
            data = os.read(master, 65536)
        except OSError:
            break
        if not data:
            break
        os.write(1, data)
    if 0 in ready:
        data = os.read(0, 65536)
        if not data:
            break
        pending += data
    if writable:
        pending = pending[os.write(master, pending[:4096]):]
try:
    os.killpg(pid, signal.SIGKILL)
except OSError:
    pass
