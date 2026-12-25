"""The base of every record of the build book (prompt 16, sections 3 and 9).

* **Every line has a number and exactly one origin** (:class:`Sourced`). A nested record is numbered by its owner:
  ``SCR-003.total`` is a part of screen SCR-003, ``SCR-003.send_order.gone`` one way its button can fail.
* **Origins.** ``said``: the user's own words. ``approved``: stands in the package the user approved (the old mark
  ``usual`` or ``guess`` is kept beside it). ``found``: a page of the research book shows it. ``usual``: well known.
  ``decided``: Spec decided it, with one sentence why. ``open``: nobody knows yet, with a safe stand-in.
* A record is stored nested; the answer of a model call is flat (``callkit/schema_check.py``) and code builds the record.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Origin = Literal["said", "approved", "found", "usual", "decided", "open"]
ORIGINS: tuple[str, ...] = ("said", "approved", "found", "usual", "decided", "open")
PackageMark = Literal["said", "usual", "guess", "open"]
# the mark of agent 1 -> our origin
ORIGIN_OF_MARK: dict[str, Origin] = {
    "said": "said",
    "usual": "approved",
    "guess": "approved",
    "open": "open",
}


class Rec(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Sourced(Rec):
    """Where a line comes from. ``from_lines`` holds package line ids (``SCR-003.shows.2``) and research numbers
    (``K12``, ``Y07``); ``decided`` needs a ``reason``, ``open`` needs a ``stand_in``."""

    origin: Origin = "decided"
    mark: str = ""  # beside "approved": the package's own mark, usual or guess
    from_lines: list[str] = Field(default_factory=list)
    reason: str = ""
    stand_in: str = ""


class Line(Sourced):
    id: str
    text: str
    topic: str = ""


class NotNeeded(Rec):
    """A package line, or a question, that needs no answer here, with the reason."""

    what: str  # a package line id, or the key of a question
    because: str


class PackageLine(Rec):
    """One line of agent 1's package as plain data (this package never imports the reader of the package).

    ``record`` is the package id it belongs to (``SCR-003``), ``kind`` its place there (``shows``, ``action``, ``rule``,
    ``state`` ...), ``case`` the button or the moment, ``to`` the screens it leads to, ``words`` the ids of the user's
    sentences behind it and ``about`` every other package id it is tied to (features, screens, people)."""

    id: str
    record: str
    kind: str
    text: str
    case: str = ""
    to: list[str] = Field(default_factory=list)
    mark: PackageMark = "guess"
    words: list[str] = Field(default_factory=list)
    reason: str = ""
    about: list[str] = Field(default_factory=list)


class Refused(Rec):
    """A thing that must appear nowhere in the book. ``also_called`` holds its other names."""

    id: str  # NIN-###
    what: str
    kind: str = "refused"
    also_called: list[str] = Field(default_factory=list)
    quote: str = ""
    falls_away: list[str] = Field(default_factory=list)  # what only made sense together with it


class Flag(Rec):
    """A hole that is said out loud: shown on the page of the second yes and printed where it belongs."""

    id: str  # FLG-001
    code: str  # the check or the step that found it: "B-02", "fallback", "critic"
    where: str  # a record id
    text: str
    order: str = ""  # the order that would close it: "screen_works:SCR-003"
