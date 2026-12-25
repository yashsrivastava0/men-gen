"""The judge (prompt 16, section 6.4): it never wrote what it judges and does not know which call wrote what."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Literal

from mde_spec_agent.lanes.book.character.text import character_text
from mde_spec_agent.lanes.book.engine import BookRun, digest
from mde_spec_agent.lanes.book.judge.schema import JudgeIn, VerdictRow
from mde_spec_agent.lanes.book.judge.spec import CALL

Kind = Literal["ideas", "looks", "layouts", "touches"]
GROUPS = 4  # screens judged in one call


@dataclass(frozen=True)
class Candidate:
    id: str  # IDEA-3, LOOK-2, SCR-003.layout.A, SCR-003.touch.1
    text: str  # everything the judge sees of it
    ordinary_is_fine: bool = False  # a settings page may be ordinary: no swap test


@dataclass(frozen=True)
class Verdict:
    id: str
    keep: bool
    reason: str = ""  # what to change, in words the writer can act on
    failed: tuple[str, ...] = field(default=())  # swap, difference, fit, at_home
    place: int = 0  # 1 = the best
    mend: str = ""  # small faults of one that stays
    do_anyway: bool = False  # nothing special, but useful: it is built as a matter of course


async def judge(
    run: BookRun, kind: Kind, candidates: Sequence[Candidate], *, about: str, keep: int = 0, round: int = 1, heads: Mapping[str, str] | None = None
) -> list[Verdict]:  # fmt: skip
    """One verdict for each candidate, in their order. ``about`` says whose they are ("whole app", "SCR-003"). ``keep``: how
    many may stay; 0 = each is judged for itself. ``heads``: what holds for every candidate of a screen, said once."""
    groups: dict[str, list[Candidate]] = {}
    for c in candidates:
        groups.setdefault(_group(c.id, about), []).append(c)
    # the order follows the text, not the writer
    mixed = [
        (name, sorted(them, key=lambda c: digest(_nameless(c)))) for name, them in groups.items()
    ]

    def given(batch: list[tuple[str, list[Candidate]]]) -> JudgeIn:
        labels = _labels(batch)
        shown = []
        for n, (name, them) in enumerate(batch, 1):
            head = (heads or {}).get(name) or (name if name.startswith("SCR-") else "")
            shown.append(f"=== G{n}" + (f", {head}" if head else ""))
            shown += [f"--- {label}\n{_nameless(c)}" for label, c in labels.items() if c in them]
        return JudgeIn(
            kind=kind,
            keep=keep,
            labels=list(labels),
            ordinary=[label for label, c in labels.items() if c.ordinary_is_fine],
            character=character_text(run.book.character, wishes=True),
            # PICTURES COME HERE: draw_layout(...) of each candidate, once the gateway takes pictures
            items="\n\n".join(shown),
        )

    got = await run.ask_all(
        CALL,
        mixed,
        given,
        size=GROUPS,
        name=lambda g: f"{kind} of {g[0]}",
        about=lambda g: [c.id for c in g[1]],
        round=round,
    )
    found: dict[str, Verdict] = {}
    for batch, answer in got:
        rows = {v.label: v for v in answer.output.verdicts}
        labels = _labels(batch)
        for _, them in batch:
            mine = [(c, rows.get(label)) for label, c in labels.items() if c in them]
            found.update({v.id: v for v in _settled(mine, keep)})
    return [found[c.id] for c in candidates]


def _group(number: str, about: str) -> str:
    m = re.match(r"SCR-\d+", number)
    return m[0] if m else about


def _labels(batch: Sequence[tuple[str, Sequence[Candidate]]]) -> dict[str, Candidate]:
    return {
        f"G{n}-{chr(64 + k) if k <= 26 else k}": c
        for n, (_, them) in enumerate(batch, 1)
        for k, c in enumerate(them, 1)
    }


def _nameless(c: Candidate) -> str:
    """Its own number would tell who wrote it and in which order."""
    return c.text.replace(c.id, "this one").strip()


def _settled(rows: Sequence[tuple[Candidate, VerdictRow | None]], keep: int) -> list[Verdict]:
    """Ranks without a gap, no swap test where ordinary is fine, and never more than may stay."""
    out: list[Verdict] = []
    ranked = sorted(rows, key=lambda r: (r[1] is None or not r[1].keep, r[1].place if r[1] else 99))
    left = keep or len(rows)
    for place, (c, row) in enumerate(ranked, 1):
        if row is None:  # not judged: it stays when there is room
            out.append(Verdict(c.id, keep=left > 0, place=place))
            left -= 1
            continue
        failed = tuple(dict.fromkeys(x for x in row.failed if x != "swap" or not c.ordinary_is_fine))  # fmt: skip
        excused = c.ordinary_is_fine and "swap" in row.failed and not failed
        stays = (row.keep or excused) and left > 0
        left -= stays
        out.append(Verdict(c.id, keep=stays, reason=row.reason, failed=failed, place=place, mend=row.mend.strip() if stays or row.do_anyway else "", do_anyway=row.do_anyway and not stays))  # fmt: skip
    return out
