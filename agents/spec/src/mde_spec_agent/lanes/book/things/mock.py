"""The answer without a model: a field for each detail, the states in the order of the package. It shows at once that nobody
thought about it (a sentence as a name), and it holds nothing the lines do not say."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import Given, given_lines, snake, words_of
from mde_spec_agent.lanes.book.things.schema import (
    FieldRow,
    MoveRow,
    StateRow,
    ThingRow,
    ThingsIn,
    ThingsOut,
)
from mde_spec_core.book.works import FieldType

# words that name a type by themselves; the first that fits counts
_TYPES: tuple[tuple[str, FieldType], ...] = (
    (r"^whether\b|^if\b", "yes_no"),
    (r"\bhow many\b|\bnumber of\b", "whole_number"),
    (r"\bprice\b|\btotal\b|\bcosts?\b|\bamount\b", "money"),
    (r"\bphone number\b", "phone_number"),
    (r"\be-?mail\b", "email"),
    (r"\bpicture\b|\bphoto\b", "picture"),
    (r"^since when\b|^when\b|\band when\b", "moment"),
    (r"\bdate\b|\bwhich day\b", "date"),
)
UNSAID = "The package does not say it; written without a model."


def handle(given: ThingsIn) -> ThingsOut:
    words = {x.record: x.text for x in given_lines(given.things) if not x.kind}
    words |= dict(re.findall(r"^(ENT-\d+) “(.+)”$", given.others, re.M))
    out = ThingsOut()
    for thing, lines in _by_thing(given.things).items():
        out.things.append(ThingRow(thing=thing, name=words[thing], means=words[thing], lives="server", whose=""))  # fmt: skip
        for x in lines:
            if x.kind == "detail":
                out.fields.append(field_of(thing, x, words))
        _states(out, thing, [x for x in lines if x.kind == "state"], given.buttons)
    return out


def _by_thing(text: str) -> dict[str, list[Given]]:
    out: dict[str, list[Given]] = {}
    for x in given_lines(text):
        out.setdefault(x.record, []).append(x)
    return out


def field_of(thing: str, x: Given, words: dict[str, str]) -> FieldRow:
    low = x.text.lower()
    kinds: list[FieldType] = [k for pattern, k in _TYPES if re.search(pattern, low)]
    kind = kinds[0] if kinds else "text"
    refers = ""
    if m := re.search(r"\bwhich (\w+)", low):
        refers = next((k for k, w in words.items() if words_of(w)[:1] == [m[1]] and k != thing), "")
    return FieldRow(
        thing=thing,
        name=snake(x.text),
        type="reference" if refers else kind,
        means=x.text,
        required=True,
        refers_to=refers,
        written_by="",
        from_lines=[x.id],
    )


def _states(out: ThingsOut, thing: str, lines: list[Given], buttons: str) -> None:
    names = ["_".join(words_of(x.case or x.text)[:5]) for x in lines]
    for n, (x, name) in enumerate(zip(lines, names, strict=True)):
        out.states.append(
            StateRow(
                thing=thing, name=name, means=x.text, start=n == 0, final=n > 0, from_lines=[x.id]
            )  # fmt: skip
        )
        sent = re.findall(r"\[sends (MSG-\d+)", x.text)
        out.moves.append(
            MoveRow(
                thing=thing,
                frm=names[0] if n else "",
                to=name,
                who="",
                by=_by(x.text, buttons),
                message=sent[0] if sent else "",
                from_lines=[x.id],
            )
        )


def _by(text: str, buttons: str) -> str:
    """The button the line names, if a screen has it; else the line itself as an outside event."""
    how = text.split(" Others see:")[0].split(" Then:")[0]
    found: list[tuple[int, str]] = []
    for line in buttons.splitlines():
        screen, _, rest = line.partition(" ")
        for button in re.findall(r"“([^”]+)”", rest):
            if re.search(rf"(?<!\w){re.escape(button)}(?!\w)", how):
                found.append((-len(button), f"{screen}: {button}"))
    return min(found, key=lambda x: x[0])[1] if found else f"outside: {how}"
