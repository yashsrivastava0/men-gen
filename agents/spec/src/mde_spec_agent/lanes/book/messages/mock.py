"""The answer without a model: the messages as the package says them, and messages to the phone only where one is pushed."""

from __future__ import annotations

import json
import re

from mde_spec_agent.lanes.book.messages.schema import MessageRow, MessagesIn, MessagesOut, PhoneRow
from mde_spec_core.book.texts import snake

STAND_IN = "It is shown inside the app the next time it is opened."
ASK = "May this app send you messages?"  # a plain default; the words call translates it


def handle(given: MessagesIn) -> MessagesOut:
    out = MessagesOut()
    for line in given.messages.splitlines():
        if not line.startswith("{"):
            continue
        row = json.loads(line)
        pushed = "text message" not in row["when"].lower()
        out.messages.append(
            MessageRow(
                id=row["id"],
                to=row["to"],
                to_whom=row["to_whom"],
                channel="push" if pushed else "text_message",
                text=re.sub(r"\{([^{}]+)\}", lambda m: f"{{{snake(m[1])}}}", row["text"]),
                opens=row["opens"],
                with_values=[],
                switch=row["switch"],
                if_refused=STAND_IN if pushed else "",
            )
        )
    pushed_rows = [m for m in out.messages if m.channel == "push"]
    if pushed_rows:
        out.phone.append(
            PhoneRow(
                ability="push_remote",
                asked_when="when the person first does something that leads to a message",
                asks_with=ASK,
                if_refused=STAND_IN,
                iphone="",
                android="",
                expo_part="",
                screens=sorted({m.opens for m in pushed_rows if m.opens}),
                from_lines=[m.id for m in pushed_rows],
            )
        )
    return out
