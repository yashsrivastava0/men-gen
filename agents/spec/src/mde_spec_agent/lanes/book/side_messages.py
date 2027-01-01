"""Messages and phone abilities. Link and date of a module come from the capability sheet, never from a model."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

import yaml

import mde_spec_core
from mde_spec_agent.lanes.book.blocks import (
    app_text,
    people_text,
    refused_text,
    route_text,
    thing_text,
)
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.messages.schema import MessagesIn, MessagesOut, PhoneRow
from mde_spec_agent.lanes.book.messages.spec import CALL as MESSAGES
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.side_common import add_decision
from mde_spec_core.book.book import put
from mde_spec_core.book.builder import ability_name, library_for, runtime
from mde_spec_core.book.texts import message_key
from mde_spec_core.book.works import PhonePart

SHEET = Path(mde_spec_core.__file__).parent / "data" / "platform" / "capability_sheet.yaml"
# the words the builder reads
CHANNELS = {"push": "push", "text_message": "text message", "email": "email", "inside_app": "in the app"}  # fmt: skip
# the words of the package for the same
SAID_CHANNELS = {"push": "push", "text message": "text message", "sms": "text message", "email": "email", "in the app": "in the app", "inbox": "in the app"}  # fmt: skip


@cache
def sheet() -> dict[str, dict[str, Any]]:
    data = yaml.safe_load(SHEET.read_text(encoding="utf-8"))
    return {x["id"]: x for x in data["capabilities"]}


def _abilities() -> str:
    out: list[str] = []
    for x in sheet().values():
        note = str(x.get("note", "")).split(". ")[0]
        out.append(f"{x['id']} (tier {x['tier']}; {', '.join(x.get('platforms', [])) or 'none'}): {x['label']}. {note}")  # fmt: skip
    can = runtime()
    out.append(f"Call an ability by one of these names, others cannot be built: {', '.join(can.phone)}. Looks and movement are no ability.")  # fmt: skip
    return "\n".join(out)


def _said(run: BookRun, number: str) -> dict[str, str]:
    """What the package itself says about a message: it stands, whatever a writer answers."""
    m = next((x for x in run.package.messages if x.id == number), None)
    if m is None:
        return {}
    said = {
        "channel": SAID_CHANNELS.get(m.channel.strip().lower(), ""),
        "if_refused": m.if_refused.strip(),
    }
    return {k: v for k, v in said.items() if v}


def _given(run: BookRun, questions: str = "") -> MessagesIn:
    book = run.book
    rows = [
        json.dumps(
            {
                "id": m.id,
                "when": m.when,
                "to": m.to,
                "to_whom": m.to_whom,
                "text": m.text,
                "opens": m.opens,
                "switch": m.switch,
                **_said(run, m.id),
            },  # fmt: skip
            ensure_ascii=False,
        )
        for m in book.messages
    ]
    screens = []
    for b in run.screens():
        mine = [x for x in book.lines if x.record == b.id and x.kind in ("purpose", "action")]
        screens.append(f"{route_text(book, b.id)} “{b.name}”: " + " | ".join(f"{x.case} {x.text}".strip() for x in mine))  # fmt: skip
    features = [x.id for x in book.lines if x.kind == "feature"]
    hints = [
        f"{h.get('id')} {h.get('part', '')}: "
        + " ".join(o.get("text", "") for o in h.get("offers", []))
        + f" ({h.get('link', '')}, read {h.get('read', '')})"  # fmt: skip
        for h in run.research.hints([*features, *[b.id for b in book.briefs]])
    ]
    return MessagesIn(
        messages="\n".join(rows),
        app=app_text(book),
        screens="\n".join(screens),
        people=people_text(book),
        names="\n".join(thing_text(t) for t in run.at_freeze().things),
        abilities=_abilities(),
        hints="\n".join(hints),
        refused=refused_text(book),
        questions=questions,
        known_screens=[b.id for b in book.briefs],
        known_people=[p.id for p in book.people],
    )


async def write(run: BookRun, questions: list[str] | None = None, round: int = 1) -> None:
    if not run.screens():
        return
    got = await run.ask(MESSAGES, _given(run, "\n".join(questions or [])), order="whole app", round=round)  # fmt: skip
    _apply(run, got, keep=not questions)


def _part(run: BookRun, number: str, row: PhoneRow) -> PhonePart:
    known = sheet().get(row.ability, {})
    hint = next((h for h in run.research.hints([b.id for b in run.book.briefs]) if h.get("id") in row.from_lines), {})  # fmt: skip
    screens = {b.id for b in run.book.briefs}
    return PhonePart(
        id=number,
        ability=row.ability,
        asked_when=row.asked_when,
        asks_with=row.asks_with,
        if_refused=row.if_refused,
        iphone=row.iphone,
        android=row.android,
        expo_part=library_for(row.ability, row.expo_part),
        link=str(known.get("source_url") or hint.get("link") or ""),
        read_on=str(known.get("checked_on") or hint.get("read") or ""),
        screens=[s for s in row.screens if s in screens],
        **sourced(run, row.from_lines, origin=row.origin, reason=row.reason),
    )


def _apply(run: BookRun, got: Answer[MessagesOut], *, keep: bool) -> None:
    out, book, before = got.output, run.book, run.final
    made: list[str] = []
    for m in list(book.messages):
        old = next((x for x in before.messages if x.id == m.id), None) if before else None
        if keep and old and old.channel and old.text_key and run.stays([m.id, *([m.opens] if m.opens else [])], got, call=MESSAGES.id):  # fmt: skip
            put(book.messages, old.model_copy(deep=True, update=_said(run, m.id)))
            continue
        row = next((x for x in out.messages if x.id == m.id), None)
        if row is None:
            continue
        put(
            book.messages,
            m.model_copy(
                update={
                    "to": row.to or m.to,
                    "to_whom": row.to_whom,
                    "channel": CHANNELS[row.channel],
                    "when": row.when.strip() or m.when,
                    "text": row.text,
                    "text_key": message_key(m.id),
                    "opens": row.opens,
                    "with_values": row.with_values,
                    "switch": row.switch,
                    "if_refused": row.if_refused,
                    **_said(run, m.id),
                }
            ),
        )
        made.append(m.id)
    numbers = {p.ability: p.id for p in before.phone} if before else {}
    parts: list[PhonePart] = []
    for row in out.phone:
        row = row.model_copy(update={"ability": ability_name(row.ability)})
        if not row.ability or any(p.ability == row.ability for p in parts):
            continue
        if row.ability not in runtime().phone:  # the builder cannot run it: left out, and said
            known = sheet().get(row.ability, {})
            wanted = known.get("label") or row.ability.replace("_", " ")
            why = f"Expo cannot do it ({known['source_url']})." if known.get("tier") == "C" else "The builder cannot run it."  # fmt: skip
            if not any(row.ability in x.wanted for x in out.cannot):
                made.append(add_decision(run, "messages", f"Can this be built: {wanted}?", "It is left out; the screens work without it.", why, about=row.screens, kind="cannot_work", show=True))  # fmt: skip
            continue
        number = numbers.get(row.ability) or next(f"PHN-{n:02d}" for n in range(1, 99) if f"PHN-{n:02d}" not in {*numbers.values(), *(p.id for p in parts)})  # fmt: skip
        parts.append(_part(run, number, row))
    book.phone = sorted(parts, key=lambda p: p.id)
    made += [p.id for p in parts]
    for x in out.cannot:
        made.append(add_decision(run, "messages", f"Can this be built: {x.wanted}?", x.instead, x.reason, about=x.about, kind="cannot_work", show=True))  # fmt: skip
    run.made(got, made)
