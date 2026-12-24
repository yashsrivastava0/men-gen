"""Refuses an answer that says nothing at all: then the code reads the text instead, and tells the person honestly."""

from __future__ import annotations

from mde_compass.calls.package_text.schema import TextInput, TextOutput


def structural(inp: TextInput, out: TextOutput) -> list[str]:
    if out.touches or out.reply.strip() or any(x.strip() for x in out.unclear):
        return []
    return ["no touch, no reply and nothing named as unclear"]
