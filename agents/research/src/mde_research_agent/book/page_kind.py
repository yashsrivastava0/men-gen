"""What kind of page is it, whose app is it about, and which page is read first? Plain patterns, no model.

The patterns are data (``data/book/page_kinds.yaml``). A page of the app's own site that fits no pattern is a ``maker``
page; a page nobody can place is ``other``.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from typing import cast
from urllib.parse import parse_qs, urlsplit

import tld

from mde_research_agent.book.data_files import book_data, patterns
from mde_research_agent.core.text import tokens
from mde_research_agent.core.urls import canonical_url, host_of, registrable_domain
from mde_research_agent.domain.book import SourceKind
from mde_research_agent.domain.book_work import CastApp


def squeeze(name: str) -> str:
    """A name as it stands in an address: "Shelf Wise" -> "shelfwise"."""
    return "".join(tokens(name))


def site_of(url: str) -> str:
    """The site an address belongs to: ``https://help.toolnest.example/x`` -> ``toolnest.example``. An ending nobody
    knows (a new or a reserved one) counts as one word."""
    host = host_of(url)
    known = registrable_domain(url)
    if (
        known == host
        and host.count(".") > 1
        and not tld.get_tld(host, fix_protocol=True, fail_silently=True)
    ):
        return ".".join(host.split(".")[-2:])
    return known


def label_of(url: str) -> str:
    """The name part of a site: ``https://help.toolnest.example/x`` -> ``toolnest``."""
    return site_of(url).split(".")[0].replace("-", "")


_STORE_ID = re.compile(r"/id(\d{6,})(?:/|$)")


def page_key(url: str) -> str:
    """What makes two addresses the same page. A store shows one app under an address for every country, language and
    device; those are one page, and the page with all its reviews is another one."""
    if kind_of(url) == "store":
        parts = urlsplit(url)
        found = _STORE_ID.search(parts.path)
        query = parse_qs(parts.query)
        number = found.group(1) if found else next(iter(query.get("id", [])), "")
        if number:
            return f"{host_of(url)}/{number}{'/reviews' if 'reviews' in parts.query else ''}"
    return re.sub(r"^http://", "https://", canonical_url(url))


def kind_of(url: str, title: str = "", *, own_site: bool = False) -> SourceKind:
    """The first kind of the data file whose pattern fits the address or the title."""
    for n, rule in enumerate(book_data("page_kinds")["rules"]):
        kind = cast(SourceKind, rule["kind"])
        if any(p.search(url) for p in _rule(n, "url")) or any(
            p.search(title) for p in _rule(n, "title")
        ):
            # an app may write "how we built it" on its own site: that is its story, not an offer to build apps
            if own_site and kind in ("agency", "list", "press", "public"):
                continue
            return kind
    return "maker" if own_site else "other"


def _rule(n: int, where: str) -> tuple[re.Pattern[str], ...]:
    rule = book_data("page_kinds")["rules"][n]
    return _compiled(tuple(str(p) for p in rule.get(where, ())))


_CACHE: dict[tuple[str, ...], tuple[re.Pattern[str], ...]] = {}


def _compiled(raw: tuple[str, ...]) -> tuple[re.Pattern[str], ...]:
    if raw not in _CACHE:
        _CACHE[raw] = tuple(re.compile(p, re.I) for p in raw)
    return _CACHE[raw]


def rank_of(kind: SourceKind, wanted: Iterable[str] = ()) -> int:
    """Lower is read first. A page of the kind a search asked for moves up."""
    data = book_data("page_kinds")
    rank = int(data["rank"].get(kind, data["rank"]["other"]))
    return rank - (int(data["wanted_bonus"]) if kind in set(wanted) else 0)


def of_another_version(kind: SourceKind, url: str) -> bool:
    """A paper for developers about an old or a coming version: its names and settings may not exist in the one that is
    used."""
    return kind == "docs" and any(p.search(url) for p in patterns("page_kinds", "old_version"))


def is_last(kind: SourceKind) -> bool:
    """Agencies, listicles and template shops: only read when nothing else came."""
    return kind in book_data("page_kinds")["last"]


def name_in_title(title: str) -> str:
    """The name of an app out of the title of its store page or help centre ("Toolnest on the store" -> "Toolnest")."""
    tail = patterns("page_kinds", "store_title_tail_list")[0]
    return " ".join(tail.sub("", title).split()) or title.strip()


def app_of(cast_: Sequence[CastApp], url: str, title: str = "") -> CastApp | None:
    """The app of the cast this page belongs to: its own site, its help centre, its page in a store.

    Many help centres stand on the site of a help service: ``toolnest.desk.example`` or ``desk.example/toolnest/en``.
    Another site with the same name in front of another ending is another company, when the app's own site is known."""
    domain, host = site_of(url), host_of(url)
    first = next((p for p in urlsplit(url).path.split("/") if p), "")
    part = squeeze(
        host.split(".")[0]
    )  # "the-shed.example" is a site of its own, "shed.desk.example" is not
    labels = {part} if part != squeeze(label_of(url)) else set[str]()
    if kind_of(url, title) == "help":
        labels.add(squeeze(first))
    for app in cast_:
        store = app.store
        own = {site_of(x) for x in (app.home, store.site if store else "") if x}
        names = labels if own else labels | {label_of(url)}
        if domain in own or (len(squeeze(app.name)) > 3 and squeeze(app.name) in names):
            return app
        if store and store.url and host == host_of(store.url):
            by_id = bool(store.store_id) and store.store_id in url
            if by_id or squeeze(name_in_title(title)) == squeeze(app.name):
                return app
    return None
