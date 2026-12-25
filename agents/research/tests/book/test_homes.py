"""Whose page is it? A help centre of another firm with a similar name would bring false facts into a book."""

from __future__ import annotations

import pytest

from mde_research_agent.book.cast import _own_help
from mde_research_agent.book.page_kinds import (
    app_of,
    domain_of,
    is_home,
    is_name,
    is_shared_host,
    same_home,
    same_name,
)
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
        ("Booking Buddy", "booking.example", "", False),  # another app that begins alike
        ("Lendwell Pro", "lendwell.example", "", True),  # "pro" says nothing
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


@pytest.mark.parametrize(
    ("home", "url", "mine"),
    [
        ("https://sites.google.com/view/lendly", "https://sites.google.com/view/lendly/faq", True),
        ("https://sites.google.com/view/lendly", "https://sites.google.com/view/lendly-two", False),
        ("https://sites.google.com/view/lendly", "https://support.google.com/families/answer/7", False),
        ("https://sites.google.com/view/lendly", "https://www.google.com/", False),
        ("https://www.facebook.com/lendly", "https://facebook.com/Lendly/about", True),
        ("https://www.facebook.com/lendly", "https://www.facebook.com/help/", False),
        ("https://www.facebook.com/profile.php?id=7", "https://www.facebook.com/profile.php?id=8", False),
        ("https://github.com/lend/lendly", "https://github.com/lend/other", False),
        ("https://github.com/", "https://github.com/lend/other", False),
        ("https://lendly.wixsite.com/", "https://lendly.wixsite.com/shed/how-it-works", True),
        ("https://lendly.wixsite.com/shed", "https://other.wixsite.com/shed", False),
        ("https://play.google.com/store/apps/details?id=a.b", "https://play.google.com/store/apps/details?id=c.d", False),
        ("https://www.lendly.example/shed", "https://help.lendly.example/start", True),
        ("", "https://www.lendly.example/", False),
    ],
)  # fmt: skip
def test_on_a_host_everybody_can_use_only_the_page_itself_is_the_makers(
    home: str, url: str, mine: bool
) -> None:
    assert same_home(home, url) is mine


@pytest.mark.parametrize(
    "host",
    [
        "sites.google.com", "docs.google.com", "name.webflow.io", "name.carrd.co", "name.notion.site",
        "facebook.com", "name.tumblr.com", "github.com", "name.github.io", "name.web.app",
        "play.google.com", "name.itch.io", "medium.com", "name.wordpress.com", "linktr.ee",
        "forms.gle", "name.zendesk.com", "reddit.com",
    ],
)  # fmt: skip
def test_hosts_of_every_kind_are_known_as_shared(host: str) -> None:
    assert is_shared_host(host) and domain_of(host) == host


def test_an_app_on_a_shared_host_gets_no_strangers_page() -> None:
    lendly = CastApp(
        id="X01", name="Lendly", kind="leader", why="", site="https://sites.google.com/view/lendly"
    )
    desk = CastApp(
        id="X02", name="Shed Desk", kind="leader", why="", help="https://intercom.help/shed-desk/en"
    )
    cast = [lendly, desk]
    assert app_of("https://sites.google.com/view/lendly/faq", cast) is lendly
    assert app_of("https://support.google.com/families/answer/7", cast) is None
    assert app_of("https://sites.google.com/view/toolbox", cast) is None
    assert app_of("https://intercom.help/shed-desk/en/articles/1", cast) is desk
    assert app_of("https://intercom.help/other-desk/en/articles/1", cast) is None


def test_a_site_found_on_a_shared_host_is_the_page_and_not_the_host() -> None:
    app = CastApp(id="X01", name="Shedshare", kind="leader", why="")
    hit = SearchHit(url="https://shedshare.wixsite.com/tools?lang=en", title="Tools", snippet="")
    assert _own_help(app, [hit]) == ("", "https://shedshare.wixsite.com/tools")
    buddy = CastApp(id="X02", name="Booking Buddy", kind="leader", why="")
    stranger = SearchHit(url="https://www.booking.example/help/", title="Help", snippet="")
    assert _own_help(buddy, [stranger]) == ("", "")


@pytest.mark.parametrize(
    ("a", "b", "one"),
    [
        ("Tubwash", "TUBWASH app", True),
        ("Tubwash", "Tubwash: wash in turns", True),
        ("Tubwash", "Tubwash – wash in turns", True),
        ("Tubwash", "Tubwash GmbH", True),
        ("Tubwash", "Tubwash S.r.l.", True),
        ("Tub-Wash", "Tub Wash", True),
        ("Café Lendo", "Cafe Lendo", True),
        ("Ελληνικά Εργαλεία", "ελληνικα εργαλεια", True),
        ("Tubwash", "Tubwash Pro", True),
        ("Tubwash", "Tubwash Help Center", True),
        ("Tubwash", "Tubwash Connect", False),
        ("Shelf", "Shelf Life Tracker", False),
        ("App", "Plus", False),
        ("Tubwash", "", False),
    ],
)
def test_two_names_of_one_app(a: str, b: str, one: bool) -> None:
    assert same_name(a, b) is one and same_name(b, a) is one
