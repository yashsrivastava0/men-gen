"""The answer without a model: one list and one record for each thing, one call for every change a button makes, and the
ready-made calls for signing in. For requests: a name made of the first words of what was asked for."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import camel, ids_in, kebab, pascal, snake, words_of
from mde_spec_agent.lanes.book.operations.schema import (
    AnswerRow,
    CallRow,
    InRow,
    NewFieldRow,
    NewNameRow,
    OperationsIn,
    OperationsOut,
    OutRow,
)

THING = re.compile(r"^(\w+) \((ENT-\d+), “(.*?)”; on ([^)]*)\)", re.M)
MOVE = re.compile(r"^  (ENT-\d+\.move\.\d+) (\w+) -> (\w+): .*?by (SCR-\d+): (.+)$", re.M)
REQUEST = re.compile(r"^(REQ-\d+) (\S+) needs a (\w+): (.*?)(?: Why: .*)?$", re.M)
WHOSE = "The package does not say it; written without a model."


def plural(name: str) -> str:
    if re.search(r"[^aeiou]y$", name):
        return f"{name[:-1]}ies"
    return name if name.endswith("s") else f"{name}es" if name.endswith(("x", "ch", "sh")) else f"{name}s"  # fmt: skip


def handle(given: OperationsIn) -> OperationsOut:
    return _answers(given) if given.task == "requests" else _area(given)


def _area(given: OperationsIn) -> OperationsOut:
    out = OperationsOut()
    signed = "signs in:" in given.people
    here = set(ids_in(given.buttons, "SCR"))
    for name, thing, _label, where in THING.findall(given.things):
        screens = [s for s in ids_in(where, "SCR") if s in here]
        address = f"/{kebab(plural(name))}"
        number = f"{snake(name)}_id"
        for call, path in ((f"list{plural(name)}", address), (f"get{name}", f"{address}/{{{number}}}")):  # fmt: skip
            out.calls.append(
                CallRow(name=call, method="GET", path=path, does=f"brings {name}", sign_in=signed, whose=WHOSE,
                        second_call="the same answer", screens=screens, from_lines=[thing])
            )  # fmt: skip
            many = call.startswith("list")
            out.outs.append(
                OutRow(call=call, name=snake(plural(name) if many else name), type="reference", many=many, ref=f"{name}.id")
            )  # fmt: skip
        out.ins.append(InRow(call=f"get{name}", name=number, type="id", ref=f"{name}.id"))
        for number_of_move, frm, _to, screen, button in MOVE.findall(given.things):
            if number_of_move.startswith(f"{thing}."):
                add_move(out, name, (number_of_move, frm, screen, button), signed)
    for name, rows in re.findall(r"^(\w+) \(ENT-\d+\):\n((?:  .*\n?)+)", given.moves, re.M):
        for number_of_move, frm, _to, screen, button in MOVE.findall(rows):
            add_move(out, name, (number_of_move, frm, screen, button), signed)
    for line in given.standard.splitlines():
        if m := re.match(r"^(\w+) (GET|POST|DELETE) (\S+): (.*)$", line):
            out.calls.append(
                CallRow(name=m[1], method=m[2], path=m[3], does=m[4], sign_in="/auth/" not in m[3], whose="the caller's own",  # type: ignore[arg-type]
                        second_call="the same answer; nothing happens twice", screens=[], origin="usual", reason="Every app with accounts needs it.")
            )  # fmt: skip
    return out


def add_move(out: OperationsOut, thing: str, move: tuple[str, str, str, str], signed: bool) -> None:
    """The call behind a button that changes the state of a thing. A button with the same words changes it with one call."""
    number, frm, screen, button = move
    own = thing if not set(words_of(thing)) & set(words_of(button)) else ""
    name = camel(f"{button} {own}", 6)
    known = next((c for c in out.calls if c.name == name), None)
    if known is not None:
        known.moves.append(number)
        known.screens = list(dict.fromkeys([*known.screens, screen]))
        return
    new = frm == "new"
    value = f"{snake(thing)}_id"
    path = f"/{kebab(plural(thing))}"
    path += f"/{kebab(button)}" if new else f"/{{{value}}}/{kebab(button)}"
    out.calls.append(
        CallRow(name=name, method="POST", path=path, does=f"{button}: {thing} changes its state", sign_in=signed, whose=WHOSE,
                second_call=WHOSE, screens=[screen], moves=[number], reloads=[f"list{plural(thing)}", f"get{thing}"],
                from_lines=[number.partition(".")[0]])
    )  # fmt: skip
    if not new:
        out.ins.append(InRow(call=name, name=value, type="id", ref=f"{thing}.id"))
    out.outs.append(OutRow(call=name, name=snake(thing), type="reference", ref=f"{thing}.id"))


def _answers(given: OperationsIn) -> OperationsOut:
    out = OperationsOut()
    things = THING.findall(given.things)
    owner = things[0][0] if things else ""
    for number, _asked_by, kind, needs in REQUEST.findall(given.requests):
        word = snake(needs, 3) or "value"
        name = word
        if kind == "operation":
            name = camel(needs)
            out.calls.append(
                CallRow(name=name, method="POST", path=f"/{kebab(needs)}", does=needs, sign_in=True, whose=WHOSE, second_call=WHOSE, screens=[])
            )  # fmt: skip
        elif kind in ("thing", "component"):
            name = pascal(needs, 3)
            if kind == "thing":
                out.new_names.append(NewNameRow(name=name, kind="thing", means=needs))
        elif kind == "shared":
            out.new_names.append(NewNameRow(name=name, kind="shared", means=needs))
        elif kind == "field" and owner:
            name = f"{owner}.{word}"
            out.new_fields.append(NewFieldRow(owner=owner, name=word, type="text", means=needs))
        out.answers.append(
            AnswerRow(request=number, name=name, exists=False, because="written without a model")
        )
    return out
