"""Which words of the package never leave in a search: the name of the app and the names of its place. An ordinary word that
is also a name must not stop or cut the searches that need it."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import BookWorld, tool_shelf_export

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.director import run_book
from mde_research_agent.book.orders import make_orders
from mde_research_agent.book.steering import load
from mde_research_agent.book.wording import QueryGate, place_names
from mde_research_agent.core.countries import countries
from mde_research_agent.core.privacy import bare_name, fold, name_terms
from mde_research_agent.ports.search import SearchRequest


def run_with(folder: Path, world: BookWorld | None = None, **app: str) -> BookContext:
    """The made-up package with another name, place or sentence of the app."""
    # a fixed ceiling: the test compares two runs, and its made-up web knows only so much
    return open_run(folder, world=world, export=_export(**app), limits={"searches": 120})


def _export(**app: str) -> dict[str, Any]:
    export = tool_shelf_export()
    for key, text in app.items():
        export["brief"]["package"]["app"][key] = {"text": text, "mark": "said"}
    return export


# --- the name of the app -------------------------------------------------------------------------------------------------
@pytest.mark.parametrize(
    ("written", "bare"),
    [
        ("Tubwash (working name)", "Tubwash"),
        ("Tubwash [our guess", "Tubwash"),
        ("Tubwash（仮）", "Tubwash"),
        ("Tubwash - a working title", "Tubwash"),
        ("Tubwash – a working title", "Tubwash"),
        ("Tubwash—working title", "Tubwash"),
        ("Tub-Wash", "Tub-Wash"),
        ("Wasch- und Trockenbuch", "Wasch- und Trockenbuch"),
        ("(no name yet)", "(no name yet)"),
    ],
)
def test_the_bare_name(written: str, bare: str) -> None:
    assert bare_name(written) == bare


@pytest.mark.parametrize(
    ("name", "query"),
    [
        ("Pagdandi (working name)", "Pagdandi trek app reviews"),
        ("Pagdandi (working name)", "how pagdandi finds partners"),
        ("Zorvik Shed - working title", "zorvik shed tools"),
        ("Zorvik Shed - working title", "what zorvik costs"),  # the word of it that is no ordinary one
        ("Zorvik Shed - working title", "ZorvikShed login"),
        ("Tool Shelf", "tool shelf reservation"),  # two ordinary words are private together
        ("Πιάτο Δρόμος", "πιατο δρομοσ εθελοντες"),
        ("Café Zorvik", "cafe reservation rules"),
        ("पगडंडी (working name)", "पगडंडी ट्रेक साथी"),
        ("工具屋（暂定）", "工具屋应用 评价"),
    ],
)  # fmt: skip
async def test_the_name_never_leaves_however_it_is_written(
    tmp_path: Path, name: str, query: str
) -> None:
    world = BookWorld.made_up()
    ctx = run_with(tmp_path, world, name=name)
    rec, _ = await ctx.pool.search(SearchRequest(query), family="names")
    assert (rec.error, world.searches) == ("private_term", [])


@pytest.mark.parametrize(
    ("query", "why"),
    [
        ("borrow tools from neighbours", ""),
        ("Tools one can borrow", ""),  # the first word has a capital anyway
        ("neighbours lend. Tools come back", ""),
        ("reviews of the tools app", "private_term"),
        ("App Tools shelf search", "private_term"),
        ("how the Tools shelf works", "private_term"),
        ("Tools", "private_term"),
    ],
)
def test_a_name_that_is_an_ordinary_word_is_only_refused_as_a_name(
    tmp_path: Path, query: str, why: str
) -> None:
    ctx = run_with(tmp_path, name="Tools (working name)")
    assert ctx.pool.blocked(query) == why


def test_an_ordinary_word_in_a_script_without_capitals(tmp_path: Path) -> None:
    export = _export(name="औजार")
    pack = export["brief"]["package"]
    pack["language"] = "hi"
    pack["features"][1]["name"] = "औजार उधार लेना"
    ctx = open_run(tmp_path, export=export)
    assert ctx.pool.blocked("पड़ोसी से औजार उधार") == ""
    assert ctx.pool.blocked("औजार ऐप समीक्षा") == "private_term"


def test_a_language_with_a_capital_on_every_noun(tmp_path: Path) -> None:
    export = _export(name="Werkzeug", sentence="Eine App, mit der die Leute Werkzeug leihen.")
    pack = export["brief"]["package"]
    pack["language"] = "de"
    pack["features"][1]["name"] = "Werkzeug leihen"
    ctx = open_run(tmp_path, export=export)
    assert ctx.pool.blocked("wie Nachbarn Werkzeug leihen") == ""
    assert ctx.pool.blocked("Bewertungen Werkzeug App") == "private_term"
    terms = name_terms("Schuppenbuch", lambda word: False, capitals=False)
    assert [(t.kind, t.text) for t in terms] == [("name", "Schuppenbuch")]


async def test_a_run_whose_app_is_called_tools_searches_as_much_as_any_other(
    tmp_path: Path,
) -> None:
    made = []
    for name in ("Corner Shed", "Tools"):
        world = BookWorld.made_up()
        out = await run_book(run_with(tmp_path / name, world, name=name), until="finds")
        made.append((len(world.searches), sum(1 for q in out.state.questions if not q.searches)))
    assert made[0] == made[1]


@pytest.mark.parametrize("name", ["Zorvik", "zorvik"])
def test_a_name_that_the_package_itself_uses_stays_private(tmp_path: Path, name: str) -> None:
    export = _export(name=name, sentence=f"{name} lets one street borrow tools.")
    export["brief"]["package"]["features"][0]["sentence"]["text"] = f"In {name} one sees the shed."
    if name[0].isupper():
        export["brief"]["package"]["features"][1]["name"] = f"{name} reminders"
    assert open_run(tmp_path, export=export).pool.blocked("what zorvik costs") == "private_term"


@pytest.mark.parametrize(
    ("text", "mark"), [("(no name yet)", "guess"), ("Nobody chose a zorvik", "open")]
)
def test_where_there_is_no_name_no_word_is_private(tmp_path: Path, text: str, mark: str) -> None:
    export = _export()
    export["brief"]["package"]["app"]["name"] = {"text": text, "mark": mark}
    ctx = open_run(tmp_path, export=export)
    for query in ("name on the shelf", "yet another tool", "zorvik tools", "who chose a tool"):
        assert ctx.pool.blocked(query) == ""


def test_vowel_signs_are_no_accents() -> None:
    assert fold("Café Ünal") == "cafe unal"
    assert fold("पगडंडी") == "पगडंडी" and fold("가게") == "가게"


# --- the names of the place ----------------------------------------------------------------------------------------------
@pytest.mark.parametrize(
    ("place", "names"),
    [
        ("Shared sheds of small towns in Norway.", {"norway"}),  # the package says "shared shed"
        ("Tool sheds in Norway", {"norway"}),
        ("Apartment houses in Vienna, Austria.", {"vienna", "austria"}),
        ("Norwegian towns", {"norwegian"}),
        ("small norwegian towns", {"norwegian"}),
        ("Pune and Mumbai in India. Indian time.", {"pune", "mumbai", "india", "indian"}),
        ("The United States", {"united"}),  # "states" is in our lists, so searches keep it
    ],
)
def test_only_names_are_names_of_the_place(tmp_path: Path, place: str, names: set[str]) -> None:
    assert place_names(run_with(tmp_path, place=place)) == names


def test_a_search_keeps_its_ordinary_words(tmp_path: Path) -> None:
    ctx = run_with(tmp_path, place="Shared tool sheds in Vienna, Austria.")
    gate, orders = QueryGate(ctx), make_orders(ctx)[0][:1]
    assert gate("shared tool shed Vienna booking", orders) == "shared tool shed booking"


def test_a_city_that_a_feature_names_stays_a_place(tmp_path: Path) -> None:
    export = _export(place="Pune in India.")
    export["brief"]["package"]["features"][0]["name"] = "Sheds near Pune"
    assert "pune" in place_names(open_run(tmp_path, export=export))


def test_where_every_noun_has_a_capital_the_package_decides(tmp_path: Path) -> None:
    export = _export(
        place="Eine Straße mit einem Schuppen voller Werkzeug und Leitern in Bremen.",
        sentence="Eine App, mit der die Leute einer Straße Werkzeug aus einem Schuppen leihen.",
    )
    pack = export["brief"]["package"]
    pack["language"] = "de"
    pack["features"][0]["name"] = "Werkzeug im Schuppen"
    pack["rules"][0]["text"] = "Leitern gehen nur an Erwachsene."
    ctx = open_run(tmp_path, export=export)
    assert place_names(ctx) == {"bremen"}


def test_every_country_has_its_other_names() -> None:
    assert set(load("words")["country_words"]) == set(countries())
