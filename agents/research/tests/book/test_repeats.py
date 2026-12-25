"""One find is enough for a thing an app says in three places."""

from __future__ import annotations

from mde_research_agent.book.repeats import known, once, same
from mde_research_agent.domain.book import Find


def find(fact: str, quote: str, *, n: int = 1, app: str = "X01", source: str = "s001") -> Find:
    return Find(
        id=f"K{n:03d}",
        kind="feature",
        fact=fact,
        quote=quote,
        source=source,
        app=app,
        about=["F01"],
        read_on="2026-12-25",
    )


CLOCK = "With a proper 24-hour clock and weeks that start on Monday."


def test_the_same_words_of_an_app_on_two_pages_are_one_find() -> None:
    a = find("Times are shown with a 24-hour clock and weeks start on Monday.", CLOCK)
    b = find(
        "The calendar uses a 24-hour clock and weeks that start on Monday.",
        CLOCK,
        n=2,
        source="s002",
    )
    assert [f.id for f in once([a, b])] == ["K001"]


def test_two_facts_of_one_quote_stay_two() -> None:
    quote = "Tap a free slot to book it. A long press opens the rules of the shed."
    a = find("A free slot is booked with a tap.", quote)
    b = find("A long press on a slot opens the rules of the shed.", quote, n=2)
    assert len(once([a, b])) == 2


def test_other_figures_other_apps_and_other_voices_are_not_repeats() -> None:
    a = find("A tool can be kept for 7 days.", "You can keep a tool for 7 days.")
    assert not same(
        known(a), known(find("A tool can be kept for 14 days.", "Keep a tool for 14 days."))
    )
    assert not same(known(a), known(a.model_copy(update={"app": "X02"})))
    one = find(
        "Neighbours forget to bring tools back.", "People always forget to bring back tools", app=""
    )
    two = find(
        "Tools are often not brought back in time.",
        "People always forget to bring back tools",
        app="",
        source="s009",
    )
    assert not same(known(one), known(two))


def test_a_part_of_a_longer_fact_goes_whichever_came_first() -> None:
    whole = find(
        "A tool is lent with two taps, for 1 to 7 days.",
        "Lend it in two taps. Keep it for 1 to 7 days.",
    )
    part = find("A tool is lent with two taps.", "Lend it in two taps.", n=2, source="s002")
    assert [f.id for f in once([whole, part])] == ["K001"]
    assert [f.id for f in once([part, whole])] == ["K001"]
