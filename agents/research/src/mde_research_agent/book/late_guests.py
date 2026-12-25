"""An app that was not chosen, but whose own help pages answered many of our questions, becomes one of the apps.

The apps are chosen at the start from names and store pages. Sometimes the best one only turns up while the questions are
searched. Its facts are then in the book, but nobody could see that they belong to one app, and it would stand in no table.
Plain code notices this: many facts, from the help pages of one site that belongs to none of our apps.
"""

from __future__ import annotations

import re
from collections import defaultdict

from mde_research_agent.book.cast import store_of_chosen
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import meaning, shared, step_number
from mde_research_agent.book.page_kind import label_of, site_of, squeeze
from mde_research_agent.book.profiles import write_profiles
from mde_research_agent.book.searching import desk_of
from mde_research_agent.domain.book import AppKind
from mde_research_agent.domain.book_work import CastApp, FindNote, PageNote

_PARTS = re.compile(r"\s+[|–—·:-]\s+|\s*\|\s*")


async def take_in(ctx: BookContext, ev: Evidence) -> list[CastApp]:
    """Adds the late guests to ``ev``: app, profile, and their number on their facts and pages."""
    guests = [_guest(ctx, ev, site, pages) for site, pages in _sites(ev).items()]
    if not guests:
        return []
    ev.cast.extend(guests)
    await store_of_chosen(
        ctx, desk_of(ctx), guests
    )  # before the profile: it says what the store says
    profiles, more = await write_profiles(ctx, ev, guests)
    ev.apps.extend(profiles)
    ev.finds.extend(more)
    for app in guests:
        ctx.trace.note("late guest", f"{app.id} {app.name}: {app.why}")
    return guests


def _sites(ev: Evidence) -> dict[str, list[PageNote]]:
    """The sites of nobody that explain an app to its users and brought many facts, the richest first."""
    pages: dict[str, list[PageNote]] = defaultdict(list)
    kinds = step_number("guests", "kinds")
    for page in ev.pages:
        if not page.app and not page.problem and page.kind in kinds:
            pages[site_of(page.url)].append(page)
    found = {site: len(_facts(ev, own)) for site, own in pages.items()}
    enough = int(step_number("guests", "finds"))
    chosen = [
        s
        for s, own in pages.items()
        if found[s] >= enough and any(p.kind == "help" for p in own) and s not in _platforms(ev)
    ]
    chosen.sort(key=lambda s: -found[s])
    return {s: pages[s] for s in chosen[: int(step_number("guests", "most"))]}


def _facts(ev: Evidence, pages: list[PageNote]) -> list[FindNote]:
    ids = {p.id for p in pages}
    return [n for n in ev.finds if n.find.source in ids and not n.find.app]


def _platforms(ev: Evidence) -> set[str]:
    """Sites that also hold a store or papers for developers: their help is about phones, not about an app like ours."""
    stores = [a.store.url for a in ev.cast if a.store and a.store.url]
    return {
        site_of(u) for u in (*stores, *(p.url for p in ev.pages if p.kind in ("store", "docs")))
    }


def _guest(ctx: BookContext, ev: Evidence, site: str, pages: list[PageNote]) -> CastApp:
    facts, number = _facts(ev, pages), ctx.numbers.new("X")
    for note in facts:
        note.find = note.find.model_copy(update={"app": number})
    for page in pages:
        page.app = number
    ours = meaning(" ".join(ctx.work.app.kind_words))
    theirs = meaning(" ".join([*(p.title for p in pages), *(n.find.fact for n in facts)]))
    kind: AppKind = "rival" if shared(ours, theirs) >= 2 else "neighbour"
    helps = [p.url for p in pages if p.kind == "help"]
    return CastApp(
        id=number,
        name=_name(pages),
        kind=kind,
        why=f"Not chosen at the start: its own pages answered our questions with {len(facts)} facts.",
        home=f"https://{site}",
        help_url=helps[0],
    )


def _name(pages: list[PageNote]) -> str:
    """The name as its own titles write it ("How to pause a plan | Shed" -> "Shed"), else the name of the site."""
    label = label_of(pages[0].url)
    for page in pages:
        for part in reversed(_PARTS.split(page.title)):
            if squeeze(part) == squeeze(label):
                return part.strip()
    return label
