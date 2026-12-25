"""The page of the second yes, and the offers."""

from __future__ import annotations

import json
from collections.abc import Collection

from mde_spec_agent.lanes.book.blocks import refused_text
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.research_in import short_number
from mde_spec_agent.lanes.book.user_page.schema import UserPageIn, UserPageOut
from mde_spec_agent.lanes.book.user_page.spec import CALL as PAGE
from mde_spec_core.book.book import UserPage
from mde_spec_core.book.checks_base import matcher
from mde_spec_core.book.languages import language
from mde_spec_core.book.works import Offer


def _json(**row: object) -> str:
    return json.dumps(row, ensure_ascii=False)


def _finds(run: BookRun) -> list[str]:
    """Offers of the research that fit screens of this app and are not refused."""
    find = matcher(run.book)
    out: list[str] = []
    for x in run.research.offers():
        title = str(x.get("name") or "")
        why = x.get("why")
        why_text = str(why.get("text", "")) if isinstance(why, dict) else str(why or "")
        if not title or find.hits(f"{title}. {why_text}"):
            continue
        about = {str(a) for a in x.get("about", [])}
        screens = [
            b.id
            for b in run.screens()
            if about & {b.id, short_number(b.id), *b.features, *map(short_number, b.features)}
        ]
        out.append(_json(id=x["id"], title=title, why=why_text, about=screens))
    return out


def _given(run: BookRun, questions: str) -> UserPageIn:
    book = run.book
    code = book.meta.language
    shown = [d for d in book.decisions if d.show]
    screens = []
    for b in run.screens():
        sheet = next((w for w in book.works if w.id == b.id), None)
        screens.append(f"{b.id} {b.name}" + (f": {sheet.job}" if sheet else ""))
    return UserPageIn(
        app="\n".join(x.text for x in book.lines if x.record == "APP" and x.kind == "sentence"),
        language=f"{language(code).name} ({code})",
        screens="\n".join(screens),
        features="\n".join(
            x.text for x in book.lines if x.record.startswith("FTR-") and x.kind == "sentence"
        ),  # fmt: skip
        decisions="\n".join(
            _json(id=d.id, question=d.question, decision=d.decision, was=d.was) for d in shown
        ),  # fmt: skip
        looks="\n".join(_json(number=x.number, name=x.name, idea=x.idea) for x in book.looks),
        offers="\n".join(_finds(run)),
        made_before="\n".join(f"{o.title}: {o.what}" for o in book.offers),
        refused=refused_text(book),
        research=run.research.mode,
        research_gaps="\n".join(run.research.not_there()),
        questions=questions,
        offers_max=max(0, run.limits.page.offers_max - len(book.offers)),
        known_screens=[b.id for b in run.screens()],
        decision_ids=[d.id for d in shown],
        look_numbers=[x.number for x in book.looks],
    )


async def write(run: BookRun, questions: str = "", round: int = 1, *, instead: Collection[str] = ()) -> None:  # fmt: skip
    """``instead``: offers a check found wrong. They go, unless the user took them; new ones may come in their place."""
    if not run.screens():
        return
    run.book.offers = [o for o in run.book.offers if o.taken or o.id not in instead]
    got = await run.ask(PAGE, _given(run, questions), order="whole app", round=round)
    _apply(run, got)


def _apply(run: BookRun, got: Answer[UserPageOut]) -> None:
    out, book, find = got.output, run.book, matcher(run.book)
    sentences = {x.look: x.sentence for x in out.looks}
    book.page = UserPage(
        in_short=find.keep_sentences(out.in_short),
        will_be_built=[x for x in out.will_be_built if not find.hits(x)],
        differs=[f"{d.decision}: {d.text}" for d in out.differs],
        looks=[sentences[n] for n in sorted(sentences)],
        research_note=out.research_note
        if run.research.mode == "none" or run.research.not_there()
        else "",
    )
    titles = {o.title.casefold() for o in book.offers}
    made: list[str] = []
    given = {
        o.id for b in (book, run.final) if b for o in b.offers
    }  # a number is never given twice
    for x in out.offers:
        if len(book.offers) >= run.limits.page.offers_max:
            break
        about = [s for s in x.about if s in {b.id for b in book.briefs}]
        if x.title.casefold() in titles or not about or find.hits(f"{x.title}. {x.what}"):
            continue
        number = next(f"OFF-{n:02d}" for n in range(1, 99) if f"OFF-{n:02d}" not in given)
        book.offers.append(
            Offer(
                id=number,
                title=x.title,
                what=x.what,
                why=x.why,
                costs=x.changes,
                about=about,
                **sourced(
                    run,
                    x.from_lines,
                    origin=x.origin,
                    reason=x.reason or "an idea of Spec, not asked for",
                ),  # fmt: skip
            )
        )
        titles.add(x.title.casefold())
        made.append(number)
        given.add(number)
    run.made(got, made)
