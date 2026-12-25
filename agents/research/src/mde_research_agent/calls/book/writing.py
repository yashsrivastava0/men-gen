"""What every writing call gets: one order with its card, its finds, its layout references and its neighbours, as one list of
untrusted text blocks. The answer shapes stand in ``sheet_answers.py``, the mocks and fallbacks in ``sheet_mocks.py``.

A call reads only ``text``. The other fields are the same facts in small records, for the mock and the fallback.
"""

from __future__ import annotations

import hashlib
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

TEMPLATES = Path(__file__).resolve().parent.parent / "templates"
BLOCK_CHARS = 18_000  # the gateway cuts an untrusted block at 20,000 characters
SheetKind = Literal["feature", "journey", "screen", "short", "content", "hints", "look_up"]
Pass = Literal["draft", "final"]


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


@lru_cache(maxsize=1)
def rules_stamp() -> str:
    """A hash of every shared part of the prompts. It is a field of each input, so a changed rule is a changed request also
    when the template of the call itself, which only includes it, stayed the same."""
    h = hashlib.sha256()
    for path in sorted(TEMPLATES.glob("book_part_*.jinja")):
        h.update(path.name.encode() + path.read_bytes())
    return h.hexdigest()[:12]


def blocks_of(title: str, lines: list[str], *, limit: int = BLOCK_CHARS) -> list[str]:
    """``[TITLE]`` and its lines, in as many blocks as the size limit asks for. Nothing without lines."""
    out: list[str] = []
    now: list[str] = []
    size = 0
    for line in (x for x in lines if x.strip()):
        line = line[: limit - 200]
        if now and size + len(line) > limit - 200:
            out.append("\n".join(now))
            now, size = [], 0
        now.append(line)
        size += len(line) + 1
    if now:
        out.append("\n".join(now))
    return [
        f"[{title}{f', part {i}' if len(out) > 1 else ''}]\n{body}" for i, body in enumerate(out, 1)
    ]


class FindIn(W):
    id: str  # K07
    fact: str
    quote: str
    app: str = ""  # "X01 Name", or the name on the page
    when: str = ""  # the date of the page, "" when it has none
    kind: str = "how"
    note: str = ""
    of: str = ""  # the number it was found for, when that is a neighbour

    def text(self) -> str:
        facts = [self.id, self.app or "no single app", self.kind, self.when or "no date"]
        if self.of:
            facts.append(f"found for {self.of}")
        if self.note:
            facts.append(self.note)
        return f'{" | ".join(facts)}\n  {self.fact}\n  quote: "{self.quote}"'


class LayoutIn(W):
    id: str  # Y02
    app: str = ""
    screen: str = ""
    mark: str = ""
    body: str = ""


class GuessIn(W):
    number: str
    text: str


class ActIn(W):
    does: str
    follows: str = ""
    to: str = ""


class AskedIn(W):
    question: str
    answer_by: str


class OrderIn(W):
    """One order with everything its sheet may use."""

    number: str
    kind: str  # feature, path, screen, look_up, content, hints
    name: str
    said: str = ""  # the package's own one line about it
    main: bool = False
    card: str = ""
    finds: list[FindIn] = Field(default_factory=list)
    layouts: list[LayoutIn] = Field(default_factory=list)
    neighbours: list[str] = Field(default_factory=list)
    words: list[str] = Field(default_factory=list)  # texts that the records around it fix
    screen_words: list[str] = Field(
        default_factory=list
    )  # texts in the final sheets of its screens
    guesses: list[GuessIn] = Field(default_factory=list)
    not_found: list[str] = Field(default_factory=list)
    asked: list[AskedIn] = Field(default_factory=list)
    steps: list[str] = Field(default_factory=list)  # a path: its steps
    shows: list[str] = Field(default_factory=list)  # a screen: what it shows
    acts: list[ActIn] = Field(default_factory=list)  # a screen: what one can do
    what_if: list[str] = Field(default_factory=list)
    things: list[str] = Field(default_factory=list)  # content: numbers of the things to fill
    draft: str = ""
    problems: list[str] = Field(default_factory=list)

    def blocks(self) -> list[str]:
        n = f"{self.number} {self.name}".strip()
        out = blocks_of(f"{n}: the record of the package", self.card.splitlines())
        out += blocks_of(
            f"{n}: small decisions the package only guessed",
            [f"{g.number}: {g.text}" for g in self.guesses],
        )
        out += blocks_of(
            f"{n}: words that other records fix; where you need them, take them letter by letter",
            self.words,
        )
        out += blocks_of(f"{n}: what its screens say, word for word", self.screen_words)
        out += blocks_of(f"{n}: finds", [f.text() for f in self.finds])
        out += blocks_of(
            f"{n}: layout references",
            [f"{y.id} {y.app}, {y.screen} ({y.mark})\n{y.body}" for y in self.layouts],
        )
        out += blocks_of(f"{n}: looked for and not found", self.not_found)
        out += blocks_of(f"{n}: its neighbours in short", self.neighbours)
        out += blocks_of(f"{n}: the first draft", self.draft.splitlines())
        out += blocks_of(
            f"{n}: what a developer asked after the first draft",
            [f"- {a.question} (answer from: {a.answer_by})" for a in self.asked],
        )
        out += blocks_of(f"{n}: PROBLEMS code found in this sheet", self.problems)
        return out


class WriteIn(W):
    kind: SheetKind
    stage: Pass = "draft"
    app: str  # the app as a whole
    look: str = ""  # the look the user chose (screens and the look only)
    cast: list[str] = Field(default_factory=list)  # one line for each app
    languages: list[str] = Field(default_factory=list)  # names from our own list, the first leads
    orders: list[OrderIn] = Field(min_length=1)
    apps: list[str] = Field(default_factory=list)  # the X ids that may be named in an answer
    rules: str = Field(default_factory=rules_stamp)
    # filled from the rest:
    numbers: list[str] = Field(default_factory=list)
    main: bool = False
    text: list[str] = Field(default_factory=list)  # all of it, as the model reads it

    @model_validator(mode="after")
    def _build_text(self) -> WriteIn:
        out = blocks_of("OUR APP", self.app.splitlines())
        out += blocks_of("THE LOOK OF OUR APP", self.look.splitlines())
        out += blocks_of("THE APPS WE LOOKED AT", self.cast)
        for order in self.orders:
            out += order.blocks()
        self.text = out
        self.numbers = [o.number for o in self.orders]
        self.main = any(o.main for o in self.orders)
        return self

    def order(self, number: str) -> OrderIn | None:
        return next((o for o in self.orders if o.number == number), None)
