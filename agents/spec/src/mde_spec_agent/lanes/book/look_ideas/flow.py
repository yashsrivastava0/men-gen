"""More ideas than needed, from two starting points, and somebody else keeps three (prompt 16, section 6.4)."""

from __future__ import annotations

from collections.abc import Sequence

from mde_spec_agent.lanes.book.character.text import character_text
from mde_spec_agent.lanes.book.engine import BookRun, side_by_side
from mde_spec_agent.lanes.book.judging import Candidate, Verdict, judge
from mde_spec_agent.lanes.book.look.build import Wishes
from mde_spec_agent.lanes.book.look.memory import ideas_alike
from mde_spec_agent.lanes.book.look_ideas.schema import LookIdeasIn
from mde_spec_agent.lanes.book.look_ideas.spec import CALL
from mde_spec_core.book import Book
from mde_spec_core.book.alike import screen_of_the_choice
from mde_spec_core.book.looks import LookIdea

STARTS = ("world", "moment")
WHOLE = "whole app"


def idea_text(i: LookIdea) -> str:
    rows = (("", f"“{i.name}”: {i.idea}"), ("First sight: ", i.shows_in), ("On other screens: ", i.elsewhere), ("Colours: ", i.colours), ("Letters: ", i.letters))  # fmt: skip
    return "\n".join(f"{k}{v}" for k, v in rows if v.strip())


def screens_text(book: Book) -> str:
    """The main screen the person's choice speaks about, line by line; of the others what one comes for."""
    main = [b for b in book.briefs if b.main] or book.briefs[:1]
    wanted = screen_of_the_choice(book, [b.id for b in main])
    first = next((b for b in main if b.id == wanted), None)

    def lines(screen: str, kinds: Sequence[str]) -> list[str]:
        return [
            f"{x.case}: {x.text}" if x.kind == "action" and x.case else x.text
            for x in book.lines
            if x.record == screen and x.kind in kinds
        ]

    out = [f"{first.name}: {' '.join(lines(first.id, ('purpose',)))}"] if first else []
    out += [f"  {t}" for t in lines(first.id, ("shows", "action"))] if first else []
    out += [f"{b.name}: {' '.join(lines(b.id, ('purpose',)))}" for b in main if b is not first]
    return "\n".join(out)


async def write_ideas(run: BookRun, wishes: Wishes, *, chosen: str, research: str) -> dict[int, LookIdea]:  # fmt: skip
    """The three ideas that stay, by the number of the look each one becomes."""
    book, limit = run.book, run.limits.looks
    screens = screens_text(book)
    character = character_text(book.character)
    others = "\n".join(ideas_alike(run, f"{character}\n{screens}"))
    near: dict[str, str] = {}
    verdicts: dict[str, Verdict] = {}
    book.ideas = []

    def left(kept: bool) -> list[LookIdea]:
        return [i for i in book.ideas if (v := verdicts.get(i.id)) and v.keep == kept]

    async def one(start: str, want: int, round: int) -> list[LookIdea]:
        gone = "\n\n".join(f"{idea_text(i)}\nWhy it went back: {verdicts[i.id].reason}" for i in left(False))  # fmt: skip
        given = LookIdeasIn(
            start=start,  # type: ignore[arg-type]
            want=want,
            rule=wishes.rule,
            left_open=wishes.left_open,
            character=character,
            screens=screens,
            chosen=chosen,
            research=research,
            rejected=gone,
            kept="\n\n".join(idea_text(i) for i in left(True)),
            others_have=others,
        )
        got = await run.ask(CALL, given, order=f"ideas from the {start}", about=[WHOLE], round=round)  # fmt: skip
        first = 1 + (round - 1) * len(STARTS) * limit.ideas_per_call + STARTS.index(start) * want
        rows = []
        for n, r in enumerate(got.output.ideas[:want], first):
            near[f"IDEA-{n}"] = r.nearness
            rows.append(LookIdea(id=f"IDEA-{n}", start=start, name=r.name, idea=r.idea, shows_in=r.shows_in, elsewhere=r.elsewhere, colours=r.colours, letters=r.letters))  # type: ignore[arg-type]  # fmt: skip
        run.made(got, [i.id for i in rows])
        return rows

    for round in range(1, limit.rounds + 1):
        lacking = limit.ideas_kept - len(left(True))
        want = limit.ideas_per_call if round == 1 else min(lacking + 1, limit.ideas_per_call)
        fresh = [i for rows in await side_by_side(one(s, want, round) for s in STARTS) for i in rows]  # fmt: skip
        book.ideas += fresh
        asked = [*left(True), *fresh]
        for v in await judge(run, "ideas", [Candidate(i.id, idea_text(i)) for i in asked], about=WHOLE, keep=limit.ideas_kept, round=round):  # fmt: skip
            verdicts[v.id] = v
        if len(left(True)) >= limit.ideas_kept:
            break
        run.note("ideas", f"round {round}: {len(left(True))} of {len(asked)} ideas stayed")
    kept = sorted(left(True), key=lambda i: verdicts[i.id].place)
    if len(kept) < limit.ideas_kept:
        # the last ones were judged knowing why the first ones went back
        rest = sorted(left(False), key=lambda i: (-_round_of(i, limit.ideas_per_call), verdicts[i.id].place))  # fmt: skip
        extra = rest[: limit.ideas_kept - len(kept)]
        names = ", ".join(f"“{i.name}”" for i in extra)
        run.flag("ideas", WHOLE, f"The judge kept {len(kept)} of {len(book.ideas)} ideas. The best of the others were taken as well: {names}.", "look_ideas:whole app")  # fmt: skip
        kept += extra
    stays = {i.id for i in kept}
    for i in book.ideas:
        v = verdicts[i.id]
        i.kept, i.failed = i.id in stays, list(v.failed)
        i.verdict = f"{v.reason} To mend: {v.mend}" if v.mend else v.reason
    return _numbered(kept, near)


def _round_of(i: LookIdea, per_call: int) -> int:
    return (int(i.id.rpartition("-")[2]) - 1) // (len(STARTS) * per_call)


def _numbered(kept: Sequence[LookIdea], near: dict[str, str]) -> dict[int, LookIdea]:
    """Look 1 stays inside what the person chose, look 3 may be the boldest: each gets the idea that is nearest to that."""
    pool = list(kept)
    first = next((i for i in pool if near[i.id] == "inside"), pool[0])
    pool.remove(first)
    bold = next((i for i in pool if near[i.id] == "bolder"), None)
    if bold:
        pool.remove(bold)
        pool.append(bold)
    return dict(enumerate([first, *pool], 1))
