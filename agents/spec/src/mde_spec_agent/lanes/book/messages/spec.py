"""spec.book.messages: messages and phone permissions."""

from __future__ import annotations

import json
import re

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.messages.mock import handle
from mde_spec_agent.lanes.book.messages.schema import MessagesIn, MessagesOut
from mde_spec_agent.lanes.book.origins import sources_hold
from mde_spec_core.book.texts import placeholders

_AT_START = re.compile(
    r"(?i)first (start|opening|launch)|when the app (starts|opens|is opened)|on start"
)
_SNAKE = re.compile(r"^[a-z][a-z0-9_]*$")


def whole(given: MessagesIn, out: MessagesOut) -> list[str]:
    errors: list[str] = []
    wanted = [json.loads(x)["id"] for x in given.messages.splitlines() if x.startswith("{")]
    have = [m.id for m in out.messages]
    errors += [f"{m}: needs exactly one row in `messages`" for m in wanted if have.count(m) != 1]
    errors += [f"{m}: is no message of the package; do not add messages" for m in have if m not in wanted]  # fmt: skip
    for m in out.messages:
        if given.known_screens and m.opens and m.opens not in given.known_screens:
            errors.append(f"{m.id}: {m.opens} is no screen of the app")
        if given.known_people:
            errors += [f"{m.id}: {p} is no person of the app" for p in m.to if p not in given.known_people]  # fmt: skip
        if not m.text.strip():
            errors.append(f"{m.id}: give the exact text")
        errors += [f"{m.id}: placeholder {{{p}}} must be in snake_case" for p in placeholders(m.text) if not _SNAKE.match(p)]  # fmt: skip
        if m.channel == "push" and not m.if_refused.strip():
            errors.append(f"{m.id}: say what stands in for it when messages are not allowed")
    abilities = [p.ability for p in out.phone]
    errors += [f"{a}: one row for each ability" for a in set(abilities) if abilities.count(a) > 1]
    for p in out.phone:
        if _AT_START.search(p.asked_when):
            errors.append(f"{p.ability}: never ask a permission at the first start; ask when it is needed")  # fmt: skip
        if p.asked_when and not (p.asks_with.strip() and p.if_refused.strip()):
            errors.append(f"{p.ability}: a permission needs its words and what happens if refused")
    return errors[:20]


CALL = make(
    "messages",
    version=1,
    given=MessagesIn,
    answer=MessagesOut,
    route="standard",
    effort="medium",
    untrusted=(
        "messages",
        "app",
        "screens",
        "people",
        "names",
        "abilities",
        "hints",
        "refused",
        "questions",
    ),  # fmt: skip
    fallback=handle,
    validators=(whole, sources_hold),
)
