"""What two settle orders wrote about the same thing becomes one record. Code finds the pairs that sound alike, a call says
which of them are the same or cannot both hold, code joins them; everything else stays untouched."""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Sequence
from itertools import combinations

from mde_spec_agent.lanes.book.blocks import lines_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.settle_join.schema import SettleJoinIn, SettleJoinOut
from mde_spec_agent.lanes.book.settle_join.spec import CALL
from mde_spec_core.book.works import Decision, Rule

Settled = Decision | Rule
_WORD = re.compile(r"[^\W\d_]{3,}")
_ENDING = re.compile(r"(?:ing|ed|es|s)$")


def _text(x: Settled) -> str:
    if isinstance(x, Decision):
        return f"{x.question} {x.decision}"
    return f"{x.text} {x.exceptions}".strip()


def alike(orders: Sequence[Sequence[Settled]], least: float, most: int) -> list[tuple[Settled, Settled]]:  # fmt: skip
    """Pairs out of two orders that share the words only few of the texts have, the most alike first."""
    rows = [(n, x) for n, order in enumerate(orders) for x in order]
    words = [{_ENDING.sub("", w.lower()) for w in _WORD.findall(_text(x))} for _, x in rows]
    seen = Counter(w for ws in words for w in ws)
    # a word in every text weighs nothing, a word in two of them the most
    weight = {w: math.log(len(rows) / n) ** 2 for w, n in seen.items()}
    size = [sum(weight[w] for w in sorted(ws)) for ws in words]
    found: list[tuple[float, int, int]] = []
    for a, b in combinations(range(len(rows)), 2):
        if rows[a][0] == rows[b][0] or not size[a] or not size[b]:
            continue
        shared = sum(weight[w] for w in sorted(words[a] & words[b]))
        if (value := shared / math.sqrt(size[a] * size[b])) >= least:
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
    told: list[str] = []
    for n, pair in enumerate(pairs, 1):
        told.append(f"P{n}")
        told += [f"  {label[id(x)]} (rests on {', '.join(x.from_lines) or 'nothing'}) {_text(x)}" for x in pair]  # fmt: skip
    rests = {n for pair in pairs for x in pair for n in x.from_lines}
    given = SettleJoinIn(
        pairs="\n".join(told),
        lines=lines_text(run.book, ids=rests),
        names=[f"P{n} {label[id(a)]} {label[id(b)]}" for n, (a, b) in enumerate(pairs, 1)],
    )
    got = await run.ask(CALL, given, order="what two orders settled")
    record = {label[id(x)]: x for pair in pairs for x in pair}
    into: dict[str, str] = {}

    def home(name: str) -> str:
        while name in into:
            name = into[name]
        return name

    names = {p: rest for p, *rest in (x.split() for x in given.names)}
    for row in got.output.pairs:
        two = names.get(row.pair.strip())
        if two is None or row.verdict == "different" or row.keep.strip() not in two:
            continue
        stays = home(row.keep.strip())
        goes = home(next(x for x in two if x != row.keep.strip()))
        if stays == goes:
            continue
        into[goes] = stays
        _join(record[stays], record[goes], row.text.strip(), row.reason.strip())
        run.note("settle", f"{row.verdict}: “{_text(record[goes])[:80]}” went into “{_text(record[stays])[:80]}”")  # fmt: skip
        _empty(record[goes])
    return got


def _join(stays: Settled, goes: Settled, text: str, reason: str) -> None:
    if isinstance(stays, Decision):
        stays.decision = text or stays.decision
        near = goes.about if isinstance(goes, Decision) else goes.screens
        stays.about = list(dict.fromkeys([*stays.about, *near]))
        if isinstance(goes, Decision):
            stays.show = stays.show or goes.show
            stays.was = stays.was or goes.was
    else:
        stays.text = text or stays.text
        near = goes.about if isinstance(goes, Decision) else goes.screens
        stays.screens = list(dict.fromkeys([*stays.screens, *(s for s in near if s[:4] == "SCR-")]))
    stays.from_lines = list(dict.fromkeys([*stays.from_lines, *goes.from_lines]))
    stays.reason = reason or stays.reason
    stays.stand_in = stays.stand_in or goes.stand_in


def _empty(x: Settled) -> None:
    if isinstance(x, Decision):
        x.decision = ""
    else:
        x.text = ""


def gone(x: Settled) -> bool:
    return not (x.decision if isinstance(x, Decision) else x.text)
