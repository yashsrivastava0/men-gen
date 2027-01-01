"""One heavy job at a time on a computer with little memory (under 24 GB), whichever session started it.

Usage:  uv run python scripts/heavy.py "pyright" [more arguments]      (``just typecheck`` uses it)

It waits for its turn, runs the command and ends with its code. ``harness/scripts/heavy.ts`` takes the same place, so the
harness's tests and type checks and the ones of the Python side take turns. The operating system holds the place
(``harness/src/core/machine-lock.ts`` says why), so a job that is killed gives it back. Change both files together.
"""

from __future__ import annotations

import hashlib
import json
import os
import shlex
import signal
import socket
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

SMALL_BELOW_BYTES = 24 * 2**30
HEAVY_JOB = "mobigen-heavy"


def is_small_machine() -> bool:
    try:
        return os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") < SMALL_BELOW_BYTES
    except (AttributeError, ValueError, OSError):  # Windows
        return False


def _take(path: Path, text: str) -> Callable[[], None] | None:
    """Hold the place, or None when another process has it. The answer gives it back."""
    if sys.platform == "linux":
        # a socket in the abstract namespace: no file, and it ends with its process
        name = hashlib.sha256(f"{HEAVY_JOB}/1".encode()).hexdigest()[:32]
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            sock.bind(f"\0mobigen-{name}")
            sock.listen(1)
        except OSError:
            sock.close()
            return None
        path.write_text(text, encoding="utf-8")
        return sock.close
    import fcntl

    fd = os.open(path, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        os.close(fd)
        return None
    os.ftruncate(fd, 0)
    os.write(fd, text.encode())
    return lambda: os.close(fd)


def holder(path: Path) -> str:
    try:
        held = json.loads(path.read_text(encoding="utf-8"))
        what = f" ({held['what']})" if held.get("what") else ""
        return f"process {held['pid']}, since {held['started']}{what}"
    except (OSError, ValueError, KeyError, TypeError):
        return "another process"


def place() -> Path:
    return Path(tempfile.gettempdir()) / HEAVY_JOB / "slot-1"


@contextmanager
def heavy_turn(what: str, look_again: float = 1.0) -> Iterator[None]:
    if os.name != "posix" or not is_small_machine() or os.environ.get("MDE_HEAVY") == "1":
        yield
        return
    path = place()
    path.parent.mkdir(parents=True, exist_ok=True)
    now = datetime.now(UTC).isoformat()
    text = json.dumps({"pid": os.getpid(), "started": now, "what": f"{what} in {Path.cwd()}"})
    told = False
    while (give_back := _take(path, text)) is None:
        if not told:
            told = True
            print(
                "Waiting for its turn: one heavy job at a time on this computer. "
                f"Now: {holder(path)}.",
                file=sys.stderr,
                flush=True,
            )
        time.sleep(look_again)
    try:
        yield
    finally:
        give_back()


def main(argv: list[str]) -> int:
    if not argv:
        print('usage: python scripts/heavy.py "<command>" [more arguments]', file=sys.stderr)
        return 2
    command = [*shlex.split(argv[0]), *argv[1:]]
    with heavy_turn(" ".join(command)):
        child = subprocess.Popen(command, env={**os.environ, "MDE_HEAVY": "1"})
        for name in (signal.SIGINT, signal.SIGTERM):
            signal.signal(name, lambda number, _frame: child.send_signal(number))
        return child.wait()


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
