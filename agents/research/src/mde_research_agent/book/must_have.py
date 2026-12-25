"""Step 4: which features the apps share, counted by code, against our package."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from typing import Literal

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import meaning, shared, step_number
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.calls.book.features import (
    SPEC,
    FeatureRow,
    FeaturesIn,
    OurFeature,
    SeenLine,
    block,
)
from mde_research_agent.core.text import same_thing
from mde_research_agent.domain.book import MustHaveRow
from mde_research_agent.domain.book_work import CastApp

_SHOWS = ("steps", "feature", "rule", "state", "other")
"""Kinds of finds that show that an app has something. A complaint or a colour does not."""
_TOLD = ("features", "main_path", "main_screens", "limits")
"""The parts of a profile that say what one can do in an app."""
SAYS_CHARS = 900
WHOLE_APP = "app"
"""The number of what holds for the whole app, such as what works without internet: there, and in no one feature."""
LATER, REFUSED = "later", "refused"
"""What we have only later and what was refused get numbers for the call: ``later1``, ``refused1``."""
Level = Literal["must", "common", "special"]
Ours = Literal["there", "later", "refused", "missing"]


async def must_have_table(ctx: BookContext, ev: Evidence) -> list[MustHaveRow]:
    """Uses ``ev.apps`` and ``ev.finds``. A feature nobody saw in an app is "not seen", never "not there"."""
    lines, finds = _lines(ev)
    looked_into = [a for a in ev.cast if any(x.app == a.id for x in lines)]
    if not looked_into:  # an app of which nothing could be read says nothing about what apps have
        return []
    # every feature of the package, also the ones this run was not asked about: they are not missing in our app
    texts = {o.id: " ".join(o.text.split())[:SAYS_CHARS] for o in ctx.work.of("feature")}
    ours = [
        OurFeature(id=n, name=ctx.work.package_numbers[n], says=texts.get(n, ""))
        for n in _numbers(ctx, "F")
    ]
    inp = FeaturesIn(
        app=ctx.work.app.sentence,
        apps=[f"{a.id} {a.name} ({a.kind})" for a in looked_into],
        ours=ours,
        paths=[
            f"{o.id} {o.name}: {' '.join(o.text.split())[:SAYS_CHARS]}" for o in ctx.work.of("path")
        ],
        whole=[f"{WHOLE_APP}: {x}" for x in ctx.work.app.offline],
        rules=[f"{n} {ctx.work.package_numbers[n]}" for n in _numbers(ctx, "R")],
        later=[f"{LATER}{n} {x}" for n, x in enumerate(ctx.work.later, 1)],
        refused=[f"{REFUSED}{n} {x}" for n, x in enumerate(ctx.work.stop, 1)],
        left_out=ctx.work.left_out,
        lines=lines,
        text=block(lines),
    )
    result = await ctx.ask.ask(SPEC, inp, takes=f"{len(lines)} lines of {len(ev.cast)} apps")
    guard = Guard(ctx.work, ctx.private)
    by_n = {x.n: x for x in lines}
    rows = [
        row
        for r in result.output.rows
        if (row := _row(ctx, looked_into, guard, r, by_n, finds)) is not None
    ]
    return sorted(
        _merged(rows), key=lambda r: (("must", "common", "special").index(r.level), -len(r.seen_in))
    )


def _numbers(ctx: BookContext, letter: str) -> list[str]:
    return [n for n in ctx.work.package_numbers if re.fullmatch(rf"{letter}\d+", n)]


def _lines(ev: Evidence) -> tuple[list[SeenLine], dict[int, list[str]]]:
    """What each app has, numbered: what its profile says it can do first, then its finds. The second part says which
    finds a line rests on. The apps take turns, so that a long help centre does not push another app out."""
    per_app: list[list[tuple[str, str, list[str], list[str]]]] = []
    about = {n.find.id: n.find.about for n in ev.finds}
    for app in ev.cast:
        profile = next((p for p in ev.apps if p.id == app.id), None)
        rows, used = [], set[str]()
        for line in (x for part in _TOLD for x in getattr(profile, part, ())):
            used |= set(line.rests_on)
            helps = [i for k in line.rests_on for i in about.get(k, [])]
            rows.append((app.id, line.text, list(dict.fromkeys(helps)), list(line.rests_on)))
        for n in ev.finds:
            f = n.find
            if f.app == app.id and f.kind in _SHOWS and f.id not in used:
                rows.append((app.id, f.fact, list(f.about), [f.id]))
        per_app.append(rows)
    most = int(step_number("must_have", "finds_in_call"))
    longest = max(map(len, per_app), default=0)
    turns = [rows[i] for i in range(longest) for rows in per_app if i < len(rows)][:most]
    lines, finds = [], {}
    for n, (app_id, says, helps, ks) in enumerate(turns, 1):
        lines.append(SeenLine(n=n, app=app_id, says=" ".join(says.split()), helps=helps))
        finds[n] = ks
    return lines, finds


def _row(
    ctx: BookContext,
    apps: Sequence[CastApp],
    guard: Guard,
    row: FeatureRow,
    lines: dict[int, SeenLine],
    finds: dict[int, list[str]],
) -> MustHaveRow | None:
    named = [n for n in dict.fromkeys(row.lines) if n in lines]
    name = " ".join(row.feature.split())
    if not named or not name or guard.left_out_in(name):
        return None
    seen = {lines[n].app for n in named}
    seen_in = [a.id for a in apps if a.id in seen]
    known = {n for letter in "FPR" for n in _numbers(ctx, letter)}
    ids = [i for i in dict.fromkeys(row.ours) if i in known]
    return MustHaveRow(
        feature=name,
        level=level_of(len(seen_in), len(apps)),
        seen_in=seen_in,
        not_seen_in=[a.id for a in apps if a.id not in seen],
        of=len(apps),
        ours=_ours(ctx, guard, name, ids, row.ours),
        ours_ids=ids,
        finds=list(dict.fromkeys(k for n in named for k in finds[n])),
    )


def level_of(seen: int, of: int) -> Level:
    """must: at least half of the apps and at least two; common: two or more; special: one."""
    if seen >= 2 and 100 * seen >= int(step_number("must_have", "must")) * of:
        return "must"
    return "common" if seen >= 2 else "special"


def _ours(
    ctx: BookContext, guard: Guard, name: str, ids: Sequence[str], named: Sequence[str]
) -> Ours:
    """Refused wins over everything: a refused thing is never called missing, and never offered."""
    marks = {f"{REFUSED}{n}" for n, _ in enumerate(ctx.work.stop, 1)}
    if guard.refused_in(name) or (marks & set(named) and not ids):
        return "refused"
    if ids or (WHOLE_APP in named and ctx.work.app.offline):
        return "there"
    planned = {f"{LATER}{n}" for n, _ in enumerate(ctx.work.later, 1)} & set(named)
    return "later" if planned or is_later(name, ctx.work.later) else "missing"


def is_later(name: str, later: Iterable[str]) -> bool:
    words = meaning(name)
    for x in later:
        both = shared(words, meaning(x))
        if same_thing(name, x) or (both >= 2 and both * 3 >= 2 * len(set(words))):
            return True
    return False


def _merged(rows: Sequence[MustHaveRow]) -> list[MustHaveRow]:
    """Two rows with nearly the same name are one."""
    out: list[MustHaveRow] = []
    for row in rows:
        n = next(
            (
                i
                for i, r in enumerate(out)
                if r.ours == row.ours
                and r.ours_ids == row.ours_ids
                and same_thing(r.feature, row.feature, threshold=0.8)
            ),
            None,
        )
        if n is None:
            out.append(row)
            continue
        old = out[n]
        seen = set(old.seen_in) | set(row.seen_in)
        everyone = [*old.seen_in, *old.not_seen_in]
        out[n] = old.model_copy(
            update={
                "seen_in": sorted(seen),
                "not_seen_in": sorted(i for i in everyone if i not in seen),
                "level": level_of(len(seen), old.of),
                "finds": list(dict.fromkeys([*old.finds, *row.finds])),
            }
        )
    return out
