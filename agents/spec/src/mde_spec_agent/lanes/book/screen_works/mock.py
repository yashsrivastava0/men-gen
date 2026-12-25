"""The answer without a model: a part for each thing the package shows, a button for each action with its target, a moment
for each special case. No answer is made up: what the package does not say stays open (``screen_write`` lists it)."""

from __future__ import annotations

import re
from dataclasses import dataclass

from mde_spec_agent.lanes.book.backbone_text import given_lines, snake
from mde_spec_agent.lanes.book.screen_works.schema import (
    ActionRow,
    ClosedRow,
    MomentRow,
    OtherWayRow,
    PartRow,
    ScreenRow,
    ScreenWorksIn,
    ScreenWorksOut,
)

_FACT = re.compile(r"^([A-Z][\w.-]*(?:, [A-Z][\w.-]*)*) \((\w+)\) (.*)$")


@dataclass(frozen=True)
class _Fact:
    screen: str
    numbers: list[str]
    topic: str
    text: str

    def own(self) -> list[str]:
        return [n for n in self.numbers if n.startswith("SCR-")]


def _facts(text: str) -> list[_Fact]:
    out: list[_Fact] = []
    screen = ""
    for raw in text.splitlines():
        if raw.startswith("== "):
            screen = raw.split(" ")[1]
        elif m := _FACT.match(raw):
            out.append(_Fact(screen, m[1].split(", "), m[2], m[3]))
    return out


def _free(text: str, words: int, taken: set[str], otherwise: str) -> str:
    """A short name of these words that is not taken yet."""
    name = snake(text, words) or otherwise
    found = next(x for n in range(1, 99) if (x := name if n == 1 else f"{name}_{n}") not in taken)
    taken.add(found)
    return found


def handle(given: ScreenWorksIn) -> ScreenWorksOut:
    out = ScreenWorksOut()
    if given.asked:  # the second writing: nothing to add without a model
        out.closed = [ClosedRow(question=q, where=[], still_open=True) for q in given.asked]  # fmt: skip
        return out
    facts = _facts(given.facts)
    lines = given_lines(given.lines)
    for screen in given.screens:
        keys, cases = set[str](), set[str]()
        own = [x for x in lines if x.record == screen]
        mine = [f for f in facts if f.screen == screen]
        purpose = next((x.text for x in own if x.kind == "purpose"), "")
        job = next((f.text for f in mine if f.topic == "job"), "") or purpose
        out.screens.append(ScreenRow(screen=screen, job=job, first_question=purpose, reader_order=[]))  # fmt: skip
        shows = [(f.numbers, f.text) for f in mine if f.topic == "shows"]
        for numbers, text in shows or [([x.id], x.text) for x in own if x.kind == "shows"]:
            out.parts.append(
                PartRow(
                    screen=screen,
                    key=_free(text, 3, keys, "part"),
                    what=text,
                    sources=[],
                    format="",
                    missing="",
                    longest="",
                    from_lines=numbers,
                )
            )
        for x in own:
            fact = next((f for f in mine if f.own() == [x.id]), None)
            text = (fact.text if fact else x.text).removeprefix(f"{x.case}: ") or x.case
            numbers = fact.numbers if fact else [x.id]
            if x.kind == "action":
                to = next((s for s in x.to[:1] if s != screen), "")
                out.actions.append(
                    ActionRow(
                        screen=screen,
                        key=_free(x.case, 3, keys, "button"),
                        label=x.case,
                        does=text,
                        changes="" if to else text,
                        leads_to=to,
                        from_lines=numbers,
                    )
                )
                for other in x.to[1:]:
                    if other not in (screen, to):
                        key = out.actions[-1].key
                        out.other_ways.append(OtherWayRow(screen=screen, action=key, leads_to=other, when=text))  # fmt: skip
            elif x.kind == "special":
                out.moments.append(
                    MomentRow(
                        screen=screen,
                        key=_free(x.case, 4, cases, "case"),
                        question="",
                        moment=x.case,
                        happens=text,
                        from_lines=numbers,
                    )
                )
        spoken = [r.key for t in (out.parts, out.actions) for r in t if r.screen == screen]
        out.screens[-1].reader_order = spoken
    return out
