"""What two settle orders wrote about the same thing becomes one record. Code finds the pairs that sound alike, a call says
which of them are the same or cannot both hold, code joins them; everything else stays untouched."""

from __future__ import annotations

from collections.abc import Sequence
from itertools import combinations

from mde_spec_agent.lanes.book.blocks import lines_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.settle_join.schema import JoinRow, SettleJoinIn, SettleJoinOut
from mde_spec_agent.lanes.book.settle_join.spec import CALL
from mde_spec_core.book.alike import likeness, words_of
from mde_spec_core.book.works import Decision, Rule

Settled = Decision | Rule
LINES_COUNT = (
    0.5  # the same lines say less than the same words: one line can raise several questions
)


def _text(x: Settled) -> str:
    if isinstance(x, Decision):
        until = f" Until then: {x.stand_in}" if x.stand_in else ""
        return f"Question: {x.question} Answer: {x.decision}{until}"
    return f"{x.text} {x.exceptions}".strip()


def alike(orders: Sequence[Sequence[Settled]], least: float, most: int) -> list[tuple[Settled, Settled]]:  # fmt: skip
    """Pairs out of two orders that share words only few of the texts have, or rest on the same lines of the package: two
    short answers to one question often have few words in common. The most alike first."""
    rows = [(n, x) for n, order in enumerate(orders) for x in order]
    words = likeness([words_of(_text(x)) for _, x in rows])
    lines = likeness([x.from_lines for _, x in rows])
    found: list[tuple[float, int, int]] = []
    for a, b in combinations(range(len(rows)), 2):
        if rows[a][0] == rows[b][0]:
            continue
        value = words(a, b) + LINES_COUNT * lines(a, b)
        if value >= least:
            found.append((-value, a, b))
    return [(rows[a][1], rows[b][1]) for _, a, b in sorted(found)[:most]]


async def settle_once(run: BookRun, orders: Sequence[Sequence[Settled]]) -> Answer[SettleJoinOut] | None:  # fmt: skip
    """Changes the records in place. A record that went into another one has no text any more; ``gone`` tells."""
    pairs = alike(orders, run.limits.settle_alike_min, run.limits.settle_pairs_max)
    if not pairs:
        return None
    label: dict[int, str] = {}
    for x in (x for pair in pairs for x in pair):
        label.setdefault(id(x), f"S{len(label) + 1}")
    record = {label[id(x)]: x for pair in pairs for x in pair}
    given = SettleJoinIn(
        texts="\n".join(f"{name} (rests on {', '.join(x.from_lines) or 'nothing'}) {_text(x)}" for name, x in record.items()),
        lines=lines_text(run.book, ids={n for x in record.values() for n in x.from_lines}),
        pairs=[f"P{n} {label[id(a)]} {label[id(b)]}" for n, (a, b) in enumerate(pairs, 1)],
    )  # fmt: skip
    got = await run.ask(CALL, given, order="what two orders settled")
    done: set[str] = set()
    for row in got.output.joins:
        names = [x for x in dict.fromkeys(row.texts) if x in record and x not in done]
        if row.keep not in names:
            continue
        done.update(names)
        stays = record[row.keep]
        _reword(stays, row)
        for goes in (record[x] for x in names if x != row.keep):
            _join(stays, goes)
            run.note("settle", f"{row.verdict}: “{_text(goes)[:80]}” went into “{_text(stays)[:80]}”")  # fmt: skip
            _empty(goes)
    return got


def _reword(stays: Settled, row: JoinRow) -> None:
    text = row.text.strip()
    if isinstance(stays, Decision):
        stays.question = row.question.strip() or stays.question
        stays.decision = text or stays.decision
    elif text:
        stays.text, stays.exceptions = text, ""  # the new wording was made from both
    stays.stand_in = row.until_then.strip() or stays.stand_in
    stays.reason = row.reason.strip() or stays.reason


def _join(stays: Settled, goes: Settled) -> None:
    near = goes.about if isinstance(goes, Decision) else goes.screens
    if isinstance(stays, Decision):
        stays.about = list(dict.fromkeys([*stays.about, *near]))
        if isinstance(goes, Decision):
            stays.show = stays.show or goes.show
            stays.was = stays.was or goes.was
    else:
        stays.screens = list(dict.fromkeys([*stays.screens, *(s for s in near if s[:4] == "SCR-")]))
    stays.from_lines = list(dict.fromkeys([*stays.from_lines, *goes.from_lines]))
    stays.stand_in = stays.stand_in or goes.stand_in


def _empty(x: Settled) -> None:
    if isinstance(x, Decision):
        x.decision = ""
    else:
        x.text = ""


def gone(x: Settled) -> bool:
    return not (x.decision if isinstance(x, Decision) else x.text)
