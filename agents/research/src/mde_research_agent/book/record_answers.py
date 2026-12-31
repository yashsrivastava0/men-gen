"""Turns the answers about real content, build hints and look-ups into the shapes of the book, as ``answers.py`` does for sheets."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from datetime import date
from urllib.parse import urlsplit

from mde_research_agent.book.answers import Shown, clean, fields_of
from mde_research_agent.book.context import BookContext
from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.domain import book as b
from mde_research_agent.domain.book_run import BookState, Order
from mde_research_agent.intake.pack import PThing

_BEHIND = re.compile(r"\s*\((?:[A-Z]{1,2}\d+(?:,\s*| and )?)+\)\s*$")
_ALL_QUOTED = re.compile(r"[“\"„«]([^“”\"„«»]+)[”\"“»]")


def _entry(line: b.Line) -> b.Line:
    """An entry is put into the app as it stands: without the number of the record it comes from and without quotation marks."""
    text = _BEHIND.sub("", line.text)
    if m := _ALL_QUOTED.fullmatch(text):
        text = m[1].strip()
    return line.model_copy(update={"text": text or line.text})


def content(
    ctx: BookContext, things: Sequence[str], out: a.ContentOut, shown: Shown
) -> list[b.ContentRecord]:
    """One record for each thing and language that has something. The number comes from the place of the thing in the
    package and of the language in our list, so it stays the same when it is written again."""
    pack, languages = ctx.pack, ctx.languages or ("",)
    every = [t.id for t in pack.things]
    fields = {
        "entry": "entries",
        "sample": "samples",
        "longest": "longest",
        "hard_case": "hard_cases",
        "word": "words",
    }
    done = []
    for thing in things:
        rec = pack.find(thing)
        if not isinstance(rec, PThing):
            continue
        screens = [f.screens for f in pack.features if thing in f.remembers]
        for at, code in enumerate(languages):
            rows = [
                r for r in out.rows if r.thing == thing and (r.language or languages[0]) == code
            ]
            lists = {f: shown.lines(r for r in rows if r.part == p) for p, f in fields.items()}
            for f in ("entries", "samples", "longest"):
                lists[f] = [_entry(x) for x in lists[f]]
            lists["samples"] = [x.model_copy(update={"mark": "advice"}) for x in lists["samples"]]
            figures = _figures(thing, out.figures, shown) if at == 0 else []
            if any(lists.values()) or figures:
                number = every.index(thing) * len(languages) + at + 1
                done.append(
                    b.ContentRecord(
                        id=f"J{number:02d}",
                        about=list(dict.fromkeys([thing, *(s for ss in screens for s in ss)])),
                        thing=rec.name,
                        language=code,
                        figures=figures,
                        **lists,
                    )
                )
    return done


def _figures(thing: str, rows: Iterable[a.FigureRow], shown: Shown) -> list[b.FigureNote]:
    done = []
    for r in rows:
        line = shown.line(r) if r.thing == thing else None
        if line and (low := clean(r.low, 40)):
            sites = {
                urlsplit(page.url).hostname
                for k in line.finds
                if (page := shown.pages.get(shown.finds[k].page))
            }
            done.append(
                b.FigureNote(
                    **fields_of(line),  # type: ignore[arg-type]
                    low=low,
                    high=clean(r.high, 40),
                    unit=clean(r.unit, 40),
                    sources=len(sites),
                )
            )
    return done


def hints(out: a.HintsOut, shown: Shown) -> list[b.BuildHint]:
    done = []
    for head in out.hints:
        rows = [r for r in out.rows if r.part.strip().casefold() == head.part.strip().casefold()]
        offers = shown.lines(r for r in rows if r.kind == "offer")
        problems = shown.lines(r for r in rows if r.kind == "problem")
        if not clean(head.part) or not (offers or problems):
            continue
        link, read = _official(shown, [k for x in (*offers, *problems) for k in x.finds])
        done.append(
            b.BuildHint(
                id=f"H{len(done) + 1:02d}",
                part=clean(head.part),
                about=[n for n in dict.fromkeys(head.about) if n in shown.numbers],
                offers=offers,
                problems=problems,
                # where it runs is a fact: without any page behind the hint nobody knows it
                runs_in=head.runs_in if any(x.finds for x in (*offers, *problems)) else "not_sure",
                runs_note=clean(head.runs_note),
                link=link,
                read=read,
            )
        )
    return done


def _official(shown: Shown, finds: Iterable[str]) -> tuple[str, date | None]:
    """The official page behind a hint and the day it was read."""
    for k in finds:
        page = shown.pages.get(shown.finds[k].page)
        if page and page.kind == "docs":
            return page.url, page.read
    return "", None


def look_ups(
    ctx: BookContext, state: BookState, orders: Sequence[Order], out: a.LookUpOut, shown: Shown
) -> list[b.LookUpAnswer]:
    done = []
    asked = {x.id: x for x in ctx.pack.asked()}
    for order in orders:
        rec = asked.get(order.id)
        done.append(
            b.LookUpAnswer(
                number=order.id,
                question=getattr(rec, "question", "") or order.name,
                helps=list(getattr(rec, "helps", ())),
                answer=[
                    x for x in shown.lines(r for r in out.rows if r.number == order.id) if x.finds
                ],
                not_found=[z.id for z in state.not_found if order.id in z.about],
            )
        )
    return done
