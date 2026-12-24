"""The character as every later writer and the judge read it."""

from __future__ import annotations

from mde_spec_core.book.looks import Character


# lines that say what is not wanted, or that only list values: no wishes to judge a look by
_NO_WISH = ("CHR.wish.must_not", "CHR.wish.palette")


def character_text(c: Character, *, wishes: bool = False) -> str:
    """``wishes``: also what each picked card asks, for a reader who does not get the lines about the look themselves."""
    out = [c.in_short] if c.in_short else []
    for a in c.answers:
        if not a.id.startswith("CHR.wish."):
            out.append(f"{a.question} {a.answer} It pulls towards: {a.pulls_towards}")
    out += [f"The world of this app: {', '.join(c.world)}"] if c.world else []
    out += [f"Must hold in every look: {x}" for x in c.must_hold]
    out += [f"Must not be: {x}" for x in c.must_not]
    if wishes:
        asked = [a for a in c.answers if a.id.startswith("CHR.wish.")]
        out += [f"Wish: {a.pulls_towards}" for a in asked if not a.id.startswith(_NO_WISH)]
    return "\n".join(out)
