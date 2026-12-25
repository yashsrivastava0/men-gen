"""Whose page is it? A help centre of another firm with a similar name would bring false facts into a book."""

from __future__ import annotations

import pytest

from mde_research_agent.book.cast import _own_help
from mde_research_agent.book.page_kinds import app_of, is_home, is_name
from mde_research_agent.domain.book_run import CastApp
from mde_research_agent.ports.search import SearchHit


@pytest.mark.parametrize(
    ("name", "domain", "site", "is_it"),
    [
        ("Shedshare", "shedshare.example", "", True),
        ("Shedshare", "getshedshare.example", "", True),
        ("Shed Share", "shedshare.example", "", True),
        ("Shedshare: borrow tools", "shedshare.example", "", True),
        ("Appshed by Tub", "appshed.example", "", True),
        ("Tenote", "sentenote.example", "", False),  # part of another word
        ("Shed Flow", "shed.example", "", False),  # one short word of the name says nothing
        ("Shed-Connect", "shedconnect.eu", "https://www.shed.com/connect", False),  # another firm
        ("Shed-Connect", "shed.com", "https://www.shed.com/connect", True),
        ("Shed", "shedapp.com", "https://shed.co", True),  # the same label beside the known site
    ],
)
def test_the_home_of_a_maker(name: str, domain: str, site: str, is_it: bool) -> None:
    assert is_home(name, domain, site) is is_it


def test_on_a_shared_host_the_name_must_be_a_whole_part_of_the_address() -> None:
    assert is_name("Shedshare", "shedshare") and not is_name("Shed-Connect", "shedlava")


def test_the_help_centre_of_a_namesake_is_not_taken() -> None:
    app = CastApp(
        id="X01", name="Shed-Connect", kind="leader", why="", site="https://www.shed.com/connect"
    )
    hits = [
        SearchHit(url="https://shedconnect.eu/en/help", title="Help", snippet="", rank=1),
        SearchHit(
            url="https://shedconnect.zendesk.com/hc/en-us/articles/1",
            title="How to",
            snippet="",
            rank=2,
        ),
    ]
    assert _own_help(app, hits[:1]) == ("", "")
    assert _own_help(app, hits)[0].startswith("https://shedconnect.zendesk.com/")
    assert app_of("https://shedconnect.eu/en/help", [app]) is None
