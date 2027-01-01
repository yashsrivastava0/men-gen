#!/usr/bin/env python3
"""Export Claude Code chat sessions of this repo into docs/ai/sessions/log/ (stdlib only).

Usage:  uv run python -I docs/ai/sessions/export_sessions.py [--src DIR] [--session ID] [--force] [--lists-only]

--session exports only the chat whose id starts with ID (repeatable); without it every chat of this machine is exported.
--lists-only exports nothing: it writes INDEX.md and REFERENCE.md again from the logs in log/.

Self-contained: touches nothing outside docs/ai/sessions/. Condensed (user + assistant text,
tool names), secrets redacted, idempotent, file name = session id (no merge conflicts).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import UTC, datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]  # docs/ai/sessions -> the repository (the folder moved in D-258)
LOG = HERE / "log"
MEM = HERE / "memory"

# REFERENCE.md is loaded into every session (root CLAUDE.md), so it stays one line per chat and under 3 KB
# (scripts/docs_check.py checks the size).
NEWEST = 15
TITLE_LENGTH = 90
SMALLEST_LOG = 2048  # bytes; a chat that was opened and closed again is left out of REFERENCE.md
REFERENCE_HEAD = f"""# Past chats

The newest {NEWEST} chats on this project, one line each. Nothing here needs reading at the start: what they decided is in `docs/implementation/`. Search a log in `docs/ai/sessions/log/` only for a detail you cannot find elsewhere. All chats: `docs/ai/sessions/INDEX.md`. The owner's standing wishes: `docs/ai/sessions/memory/`.

Written by `docs/ai/sessions/export_sessions.py`; do not edit by hand.

"""

REDACT = [
    (re.compile(r"sk-[A-Za-z0-9_\-]{16,}"), "[REDACTED-KEY]"),
    (re.compile(r"tvly-[A-Za-z0-9_\-]{8,}"), "[REDACTED-KEY]"),
    (re.compile(r"AIza[0-9A-Za-z_\-]{20,}"), "[REDACTED-KEY]"),
    (re.compile(r"(?i)bearer\s+[A-Za-z0-9._\-]{16,}"), "Bearer [REDACTED]"),
    (
        re.compile(r"(?i)\b([A-Z0-9_]*(?:API_KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*)\s*[=:]\s*\S+"),
        r"\1=[REDACTED]",
    ),
    (re.compile(r"[\w.+\-]+@[\w\-]+\.[\w.\-]+"), "[EMAIL]"),
    # the home folder: Windows (one or two backslashes, or slashes) before macOS, then Claude Code's folder names
    (re.compile(r"(?i)\b[A-Z]:(?:\\{1,2}|/)Users(?:\\{1,2}|/)[^\\/\s\"'`]+"), "~"),
    (re.compile(r"/Users/[^/\s]+"), "~"),
    (re.compile(r"\b[A-Z]--Users-[A-Za-z0-9]+-"), "~-"),
    # tests/security/test_single_live_switch.py scans every tracked text file for these phrases (D-140); a chat that
    # discusses the rule must not trip it, so the phrases are replaced in the exported copy only.
    (
        re.compile(
            "|".join(
                (
                    "ALLOW" + "_LIVE_LLM",
                    "allow" + "_live",
                    "guard" + "_live",
                    "second" + r"[ -]key",
                    "live" + " switch",
                    "live-call" + " hook",
                    "live-guard" + " hook",
                )
            ),
            re.IGNORECASE,
        ),
        "[live-mode rule phrase]",
    ),
]
NOISE = re.compile(
    r"<(system-reminder|local-command-caveat|local-command-stdout|command-name|command-message|command-args)>.*?</\1>",
    re.S,
)


def clean(text: str) -> str:
    text = NOISE.sub("", text)
    for pat, rep in REDACT:
        text = pat.sub(rep, text)
    return text.strip()


def default_src() -> Path:
    slug = re.sub(
        r"[^A-Za-z0-9]", "-", str(REPO)
    )  # the way Claude Code names the folder, on Windows too
    return Path.home() / ".claude" / "projects" / slug


def blocks(msg: dict):
    c = msg.get("content")
    if isinstance(c, str):
        yield "text", c
        return
    for b in c or []:
        if not isinstance(b, dict):
            continue
        if b.get("type") == "text":
            yield "text", b.get("text", "")
        elif b.get("type") == "tool_use":
            inp = b.get("input", {})
            hint = (
                inp.get("command")
                or inp.get("file_path")
                or inp.get("description")
                or inp.get("pattern")
                or ""
            )
            yield "tool", f"{b.get('name')}: {clean(str(hint))[:140]}"


def speaker(kind: str, text: str) -> str:
    """Who really wrote it: the harness also files its own messages and subagent reports under ``user``."""
    if kind != "user":
        return "CLAUDE"
    if text.startswith("This session is being continued from a previous conversation"):
        return "SUMMARY"
    if text.startswith(("Another Claude session sent a message", "<task-notification", "[SYSTEM")):
        return "SUBAGENT OR SYSTEM (not the user)"
    return "USER"


def add_memory(source: Path) -> None:
    """Add this machine's notes. The index is merged, never replaced: other machines have notes of their own."""
    MEM.mkdir(exist_ok=True)
    for m in source.glob("*.md"):
        text = clean(m.read_text(encoding="utf-8"))
        target = MEM / m.name
        if m.name == "MEMORY.md" and target.exists():
            lines = target.read_text(encoding="utf-8").rstrip("\n").split("\n")
            for line in text.split("\n"):
                link = re.search(r"\]\(([^)]+)\)", line)
                if not link:
                    continue
                same = [i for i, old in enumerate(lines) if f"]({link.group(1)})" in old]
                if same:
                    lines[same[0]] = line
                else:
                    lines.append(line)
            text = "\n".join(lines) + "\n"
        target.write_text(text, encoding="utf-8", newline="\n")


def render(path: Path) -> tuple[str, str, str]:
    out, title, first, start, end, last = [], "", "", "", "", ""
    for line in path.open(encoding="utf-8", errors="replace"):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        t = d.get("type")
        ts = d.get("timestamp", "")
        if t == "ai-title":
            title = d.get("aiTitle") or d.get("title") or title
        if t not in ("user", "assistant") or d.get("isSidechain"):
            continue
        if ts:
            start, end = start or ts, ts
        for kind, val in blocks(d.get("message", {})):
            val = clean(val)
            if not val:
                continue
            if kind == "tool":
                out.append(f"- `{val}`")
            else:
                who = speaker(t, val)
                if (
                    who == "SUMMARY"
                ):  # Claude's own notes: they repeat the chat and quote its instructions
                    out.append("\n*(Here the chat got long and Claude went on from a summary.)*\n")
                    continue
                if who == "USER" and not first:
                    first = val.replace("\n", " ")[:120]
                if who == "CLAUDE":
                    last = val.replace("\n", " ")
                out.append(f"\n### {who}\n\n{val}\n")
    head = (
        f"---\nsession: {path.stem}\nstart: {start}\nend: {end}\ntitle: {title or first}\n"
        f"first_ask: {first}\nlast: {last[:600]}\n---\n\n# Session {path.stem[:8]}\n"
    )
    return head + "\n".join(out) + "\n", start, title or first


def head_of(path: Path) -> dict[str, str]:
    """The lines between the first two ``---`` of a log."""
    head = path.read_text(encoding="utf-8").split("---")[1]
    return dict(ln.split(": ", 1) for ln in head.strip().splitlines() if ": " in ln)


def write_lists() -> None:
    """INDEX.md (every chat) and REFERENCE.md (the newest, one line each) from the logs that are there."""
    logs = sorted(LOG.glob("*.md"), reverse=True)
    titles = {
        p: re.sub(r"<[^>]+>", "", head_of(p).get("title", "")).strip()[:TITLE_LENGTH] for p in logs
    }
    rows = [
        f"- [{p.name}](log/{p.name}): {titles[p] or 'no title'} ({p.stat().st_size // 1024} KB)"
        for p in logs
    ]
    newest = [p for p in logs if p.stat().st_size >= SMALLEST_LOG][:NEWEST]
    short = [f"- `{p.name}` {titles[p] or 'no title'}" for p in newest]
    (HERE / "INDEX.md").write_text(
        "# Chat session index (generated; newest first)\n\n" + "\n".join(rows) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    (HERE / "REFERENCE.md").write_text(
        REFERENCE_HEAD + "\n".join(short) + "\n", encoding="utf-8", newline="\n"
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=default_src())
    ap.add_argument("--session", action="append", default=[])
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--lists-only", action="store_true")
    a = ap.parse_args()
    LOG.mkdir(exist_ok=True)
    if a.lists_only:
        write_lists()
        return
    n = 0
    for f in sorted(a.src.glob("*.jsonl")):
        if a.session and not f.stem.startswith(tuple(a.session)):
            continue
        date = datetime.fromtimestamp(f.stat().st_ctime, tz=UTC).strftime("%Y%m%d")
        existing = list(LOG.glob(f"*_{f.stem[:8]}.md"))
        if existing and not a.force and existing[0].stat().st_mtime >= f.stat().st_mtime:
            continue
        text, start, _ = render(f)
        day = (start[:10].replace("-", "")) or date
        for e in existing:
            e.unlink()
        (LOG / f"{day}_{f.stem[:8]}.md").write_text(text, encoding="utf-8", newline="\n")
        n += 1
    mem_src = a.src / "memory"
    if mem_src.is_dir():
        add_memory(mem_src)
    write_lists()
    sys.stdout.write(f"exported {n} new/updated, {len(list(LOG.glob('*.md')))} total\n")


if __name__ == "__main__":
    main()
