"""Step 4: the table of what the apps have. The model sorts feature names into groups; code counts in how many apps a feature was
seen, sets the level from that and says what our package makes of it."""

from __future__ import annotations

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.sheet_text import cut
from mde_research_agent.book.steering import load
from mde_research_agent.calls.book.features import SPEC, FeaturesIn, GroupOut, NameIn
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import AppFeature, MustHave
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.intake.pack import Pack

_RANK = {"must_have": 0, "common": 1, "special": 2}


def level_of(seen: int, of: int) -> str:
    """Most apps: a must-have; two or more: common; one: special."""
    if seen >= 2 and seen >= load("steering")["must_have_from"] * of:
        return "must_have"
    return "common" if seen >= 2 else "special"


def _outside(pack: Pack) -> dict[str, str]:
    """Number of a "not included" record -> its kind."""
    return {x.id: x.kind for x in pack.not_included}


def ours_of(pack: Pack, group: GroupOut, names: list[str]) -> tuple[str, list[str]]:
    """There, refused, later or missing; and the records it belongs to."""
    outside = _outside(pack)
    known = [n for n in dict.fromkeys(group.ours) if pack.find(n) is not None or n in outside]
    refused = pack.refused()
    if any(names_refused(x, refused) for x in (group.name, *names)):
        return "refused", [n for n in known if n in outside]
    inside = [n for n in known if n not in outside]
    if inside:
        return "there", inside
    kinds = {outside[n] for n in known}
    if kinds:
        return ("later" if kinds == {"later"} else "refused"), known
    return "missing", []


def _says(state: BookState, app: str, feature: AppFeature) -> str:
    """The first find of a feature in few words, without the name of the app that already stands beside it."""
    fact = next((f.fact for f in state.finds if f.id in feature.finds), "")
    return cut(fact.removeprefix(f"In {app}, ").removeprefix(f"{app} "), 110)


async def count_must_haves(ctx: BookContext, state: BookState) -> None:
    """Fills ``must_haves``, what most apps have first."""
    pack = ctx.pack
    rows = [(p, f) for p in state.profiles for f in p.features if f.name.strip()]
    state.must_haves = []
    if not rows:
        return
    inp = FeaturesIn(
        names=[
            NameIn(n=i, app=p.name, name=f.name, says=_says(state, p.name, f))
            for i, (p, f) in enumerate(rows, 1)
        ],
        ours=[
            *(f"{f.id} {f.name}: {f.sentence.text}" for f in pack.features),
            *(f"{sc.id} {sc.name}: {sc.purpose.text}" for sc in pack.screens),
            *(f"{r.id} rule: {cut(r.text, 160)}" for r in pack.rules),
        ],
        outside=[f"{x.id} {x.kind.replace('_', ' ')}: {x.what}" for x in pack.not_included],
    )
    groups = (await ctx.call(SPEC, inp, note=f"{len(rows)} names")).output.groups
    taken: set[int] = set()
    made: list[MustHave] = []
    named = {n for g in groups for n in g.members}
    left = [GroupOut(name=f.name, members=[i], ours=[]) for i, (_, f) in enumerate(rows, 1) if i not in named]  # fmt: skip
    for g in (*groups, *left):
        mine = [n for n in dict.fromkeys(g.members) if 1 <= n <= len(rows) and n not in taken]
        if not mine:
            continue
        taken |= set(mine)
        members = [rows[n - 1] for n in mine]
        seen = list(dict.fromkeys(p.id for p, _ in members))
        ours, numbers = ours_of(pack, g, [f.name for _, f in members])
        made.append(
            MustHave(
                feature=g.name.strip() or members[0][1].name,
                seen_in=seen,
                of=len(state.profiles),
                level=level_of(len(seen), len(state.profiles)),  # type: ignore[arg-type]
                ours=ours,  # type: ignore[arg-type]
                numbers=numbers,
                finds=list(dict.fromkeys(k for _, f in members for k in f.finds)),
            )
        )
    state.must_haves = sorted(made, key=lambda m: (_RANK[m.level], -len(m.seen_in)))
