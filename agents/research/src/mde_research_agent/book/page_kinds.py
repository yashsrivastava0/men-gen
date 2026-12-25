"""What kind of page an address is, and which hits of a search are worth opening. The rules are data
(``data/book/pages.yaml``): help pages, stores, makers and people who report from use come first; agencies, lists of "the ten
best" and template shops are opened only when nothing else is there."""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Collection, Iterable, Sequence
from dataclasses import dataclass, replace
from functools import lru_cache
from urllib.parse import parse_qsl, unquote, urlsplit

import tld

from mde_research_agent.book.quoting import plain
from mde_research_agent.book.steering import load
from mde_research_agent.core.passages import render, select_passages, windows
from mde_research_agent.core.privacy import app_words, bare_name, fold
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import jaccard, stem_set, tokens
from mde_research_agent.core.urls import canonical_url, host_of, is_public_url, registrable_domain
from mde_research_agent.domain.book import PageKind
from mde_research_agent.domain.book_run import CastApp
from mde_research_agent.ports.search import SearchHit

_LOCALE = re.compile(r"^[a-z]{2}([-_][a-z]{2,4})?$", re.I)


def is_locale(segment: str) -> bool:
    """A part of a path that only says the language: "en", "pt-br"."""
    return bool(_LOCALE.match(segment))


def ends_with(host: str, domains: Iterable[str]) -> bool:
    return any(host == d or host.endswith(f".{d}") for d in domains)


def current_address(url: str) -> str:
    """The page of a manual in its current version, when the address names an old one."""
    host = host_of(url)
    for rule in load("pages")["current"]:
        if ends_with(host, [rule["host"]]):
            return re.sub(rule["old"], rule["now"], url, count=1)
    return url


def in_current_version(hits: Sequence[SearchHit]) -> list[SearchHit]:
    """The hits with manuals in their current version; two old versions of one page are one hit."""
    out: dict[str, SearchHit] = {}
    for h in hits:
        url = current_address(h.url)
        out.setdefault(url, h if url == h.url else replace(h, url=url))
    return list(out.values())


def domain_of(host: str) -> str:
    """The domain a maker owns: ``help.name.com`` and ``www.name.com`` are both ``name.com``. On a host where everybody can
    have a page it is no more than that host. A suffix the public list does not know counts as one label."""
    if is_shared_host(host):
        return host
    found = registrable_domain(host)
    labels = host.split(".")
    if (
        found == host
        and len(labels) > 2
        and not tld.get_tld(host, fix_protocol=True, fail_silently=True)
    ):
        return ".".join(labels[-2:])
    return found


def _path(url: str) -> str:
    return unquote(urlsplit(url).path or "/").casefold()


def _says(title: str, phrases: Iterable[str]) -> bool:
    """One of the phrases stands in the title word for word, or with a plural s. Small words count here: "app like" and "top 5"
    are not "like" and "5"."""
    words = f" {' '.join(tokens(title))} "
    return any(f" {p} " in words or f" {p}s " in words for p in phrases)


def _fits(rule: dict[str, list[str]], host: str, path: str, title: str) -> bool:
    labels = host.split(".")
    checks = {
        "host": lambda xs: ends_with(host, xs),
        "host_starts": lambda xs: labels[0] in xs,
        "path_has": lambda xs: any(x in f"{path}/" for x in xs),
        "title_has": lambda xs: _says(title, xs),
    }
    results = [check(rule[name]) for name, check in checks.items() if name in rule]
    return all(results) if rule.get("all") else any(results)


def kind_of(url: str, title: str = "", app: str = "") -> PageKind:
    """``app``: the name of an app of the cast when the search was about it; its own site is the maker's."""
    host, path = host_of(url), _path(url)
    for rule in load("pages")["rules"]:
        if _fits(rule, host, path, title):
            return rule["kind"]  # type: ignore[no-any-return]
    return "maker" if app and is_home(app, domain_of(host)) else "other"


def same_home(home: str, url: str) -> bool:
    """Does ``url`` belong to the maker of the page ``home``? On his own domain everything does. On a host where everybody can
    have a page only that very page does, with what lies below it, never the whole host and never its sister hosts."""
    host, there = host_of(home), host_of(url)
    if not host or not there:
        return False
    if not is_shared_host(host):
        return domain_of(there) == domain_of(host)
    if there != host:
        return False
    mine, other = urlsplit(canonical_url(home)), urlsplit(canonical_url(url))
    root, path = mine.path.rstrip("/").casefold(), other.path.rstrip("/").casefold()
    if mine.query:  # the page is named behind the question mark: "profile.php?id=7"
        return path == root and set(parse_qsl(mine.query)) <= set(parse_qsl(other.query))
    if not root:
        return not path or _is_rented(host)
    return path == root or path.startswith(f"{root}/")


def app_of(url: str, cast: Sequence[CastApp]) -> CastApp | None:
    """The app of the cast whose own site or help centre this address belongs to."""
    host = host_of(url)
    for app in cast:
        if (
            app.help
            and host_of(app.help) == host
            and (not is_shared_host(host) or _is_rented(host))
        ):
            return app  # "name.zendesk.com" holds one help centre, in all its languages
        if any(same_home(x, url) for x in (app.site, app.help) if x):
            return app
    if is_shared_host(host):
        return None
    domain = domain_of(host)
    return next((a for a in cast if is_home(a.name, domain, a.site)), None)


def _bare(label: str) -> str:
    """``gethinge`` and ``hingeapp`` are both ``hinge``."""
    flat = re.sub(r"[^a-z0-9]", "", label.casefold())
    for word in load("pages")["home_words"]:
        for rest in (flat.removeprefix(word), flat.removesuffix(word)):
            if rest != flat and len(rest) >= 4:
                return rest
    return flat


def is_home(name: str, domain: str, site: str = "") -> bool:
    """Is this the maker's own domain? The label is the name, with or without a word such as "app" or "get", or the first
    words of a longer name. Part of another word is not enough: ``sentenote.com`` is not the home of Tenote. When the
    site of the app is known, another domain counts only under the same label (``name.com`` beside ``name.co.uk``): two
    firms can have the same name."""
    label = domain.split(".")[0]
    if site and not is_shared_host(host_of(site)):
        home = domain_of(host_of(site))
        return domain == home or _bare(label) == _bare(home.split(".")[0])
    return is_name(name, label)


def is_name(name: str, label: str, *, begins: bool = False) -> bool:
    """Is a part of an address (a label of the host, a folder of the path) this name? The first words of a longer name are, when
    the rest of it says nothing. ``begins``: they always are, for a page that gives itself this name."""
    words = tokens(name)
    whole = "".join(words)
    written = {re.sub(r"[^a-z0-9]", "", label.casefold()), _bare(label)}
    if len(whole) < 4:
        return False
    short = "".join(name_words(name))
    if written & {whole, _bare(whole), short if len(short) >= 4 else whole}:
        return True
    starts = {
        "".join(words[:i])
        for i in range(1, len(words))
        if begins or says_nothing(words[i:]) or words[i] in load("words")["made_by"]
    }
    return any(len(x) >= 5 and x in starts for x in written)


# --- names of apps -----------------------------------------------------------------------------------------------------
@lru_cache(maxsize=4096)
def name_words(name: str) -> tuple[str, ...]:
    """What an app is called: small letters without accents, without "app", without a legal form, and without what stands in
    brackets or after a dash or a colon."""
    data = load("words")
    text = bare_name(name)
    head = re.split(r"[:|]", text, maxsplit=1)[0]
    words = tuple(tokens(fold(head if tokens(head) else text)))
    left = tuple(w for w in words if w not in app_words())
    forms = set(data["legal_forms"])
    while n := next((n for n in (4, 3, 2, 1) if len(left) > n and "".join(left[-n:]) in forms), 0):
        left = left[:-n]
    return left or words


def says_nothing(words: Iterable[str]) -> bool:
    """Only words that tell the versions of one app apart, or that stand behind any name."""
    data = load("words")
    lists = (data["versions"], data["legal_forms"], data["page_words"])
    return set(words) <= {fold(w) for rows in lists for w in rows} | app_words()


def same_name(a: str, b: str, also: Collection[str] = ()) -> bool:
    """Do two names mean one app? A longer name that only begins like a shorter one is another app, unless the rest says
    nothing. ``also``: more words that say nothing here, those of the maker."""
    short, long = sorted((name_words(a), name_words(b)), key=len)
    if not short or "".join(short) == "".join(long):
        return bool(short)
    rest = [w for w in long[len(short) :] if w not in also]
    return long[: len(short)] == short and says_nothing(rest)


# --- hosts that many share ---------------------------------------------------------------------------------------------
@lru_cache(maxsize=1)
def _shared_hosts() -> frozenset[str]:
    data = load("pages")
    ruled = (h for r in data["rules"] if r["kind"] != "docs" for h in r.get("host", ()))
    return frozenset([*ruled, *(h for hosts in data["shared_hosts"].values() for h in hosts)])


@lru_cache(maxsize=4096)
def is_shared_host(host: str) -> bool:
    """A host on which everybody can have a page (a site builder, a store, a help service, a forum): it says nothing about the
    owner."""
    return ends_with(host, _shared_hosts())


def _is_rented(host: str) -> bool:
    """``name.builder.com``: a shared host with a part in front that belongs to one maker."""
    return is_shared_host(host) and host not in _shared_hosts()


def help_root(url: str) -> str:
    """The start of the help centre an article belongs to: its host, or the part of its path that all articles share. Only
    cut out of an address that a search returned, never made up."""
    parts = urlsplit(url)
    segments = [x for x in parts.path.split("/") if x]
    roots = [r.strip("/") for r in load("pages")["help_roots"]]
    at = next((i for i, seg in enumerate(segments) if seg.casefold() in roots), None)
    if at is None and not is_shared_host(host_of(url)):
        return f"{parts.scheme}://{parts.netloc}/"
    keep = 1 if at is None else at + 1
    if len(segments) > keep and is_locale(segments[keep]):
        keep += 1
    return f"{parts.scheme}://{parts.netloc}/" + "/".join(segments[:keep])


# --- choosing hits -----------------------------------------------------------------------------------------------------
@dataclass(frozen=True)
class RankedHit:
    hit: SearchHit
    kind: PageKind
    fit: float  # share of the wanted words that title, address and snippet hold
    score: float
    last: bool  # opened only when nothing else is there
    query: str = ""  # the search that brought it


def rank_hits(
    hits: Iterable[SearchHit],
    words: frozenset[str],
    *,
    family: str = "",
    query: str = "",
    cast: Sequence[CastApp] = (),
    refused: Collection[str] = (),
) -> list[RankedHit]:
    """The hits worth opening, best first. The kind of page counts first, then the shared words, then the place in the list."""
    data = load("pages")
    wants = load("families")["families"].get(family, {}).get("wants", ())
    out: list[RankedHit] = []
    for i, hit in enumerate(hits):
        host = host_of(hit.url)
        if not is_public_url(hit.url) or ends_with(host, data["never_open"]):
            continue
        if refused and names_refused(hit.title, refused):
            continue
        owner = app_of(hit.url, cast)
        kind = kind_of(hit.url, hit.title, owner.name if owner else "")
        address = re.sub(r"[/._\-?=&+]+", " ", f"{host} {_path(hit.url)}")
        have = stem_set(f"{hit.title} {address} {hit.snippet[:600]}")
        fit = len(words & have) / max(1, len(words))
        score = data["worth"][kind] + (data["wanted"] if kind in wants else 0) + 6 * fit - 0.2 * i
        out.append(RankedHit(hit, kind, fit, score, kind in data["last"], query))
    return sorted(out, key=lambda r: (r.last, -r.score, r.hit.url))


def _front_page(r: RankedHit) -> bool:
    """The front page of a site answers no exact question; that of a maker tells what the app is."""
    return r.kind not in ("maker", "store") and not [
        x for x in urlsplit(r.hit.url).path.split("/") if x and not is_locale(x)
    ]


def choose(
    ranked: Sequence[RankedHit], most: int, per_site: int, taken: Collection[str] = ()
) -> list[RankedHit]:
    """Up to ``most`` hits, not more than ``per_site`` of one site. A page of the last kinds only when there is no other. The
    searches of a question look from different sides, so a second page of the same search has to be clearly better."""
    data = load("pages")
    sites: Counter[str] = Counter()
    searches: Counter[str] = Counter(r.query for r in ranked if r.hit.url in taken)
    titles = [_title(r) for r in ranked if r.hit.url in taken]
    left = [r for r in ranked if not r.last] or list(ranked)
    left = [r for r in left if r.hit.url not in taken and not _front_page(r)]
    out: list[RankedHit] = []
    while left and len(out) < most:
        r = min(left, key=lambda r: (data["again"] * searches[r.query] - r.score, r.hit.url))
        left.remove(r)
        site, title = domain_of(host_of(r.hit.url)), _title(r)
        if sites[site] >= per_site or any(jaccard(title, t) >= data["same_title"] for t in titles):
            continue  # enough of this site, or the same page in an archive or at a mirror
        titles.append(title)
        sites[site] += 1
        searches[r.query] += 1
        out.append(r)
    return out


def _title(r: RankedHit) -> frozenset[str]:
    """The words of a title without the name of the site. One word alone does not tell two pages apart: then the address."""
    site = set(tokens(re.sub(r"[.\-]", " ", host_of(r.hit.url))))
    own = [x for x in tokens(r.hit.title) if x not in site]
    return frozenset(own or [r.hit.url])


# --- a page as a call reads it -------------------------------------------------------------------------------------------
_PICTURE = re.compile(r"!\[([^\]\n]*)\]\([^)\n]*\)")
_LINK = re.compile(r"\[([^\]\n]*)\]\([^)\n]*\)")
_ADDRESS = re.compile(r"(?:https?://|www\.)\S+")
_BLANK = re.compile(r"\n\s*\n\s*(?:\n\s*)*")


def readable(text: str) -> str:
    """The page without pictures and addresses; the words of a link stay, headings and tables too."""
    out = _ADDRESS.sub("", _LINK.sub(r"\1", _PICTURE.sub("", text)))
    return _BLANK.sub("\n\n", out).strip()


def cut(text: str, terms: Sequence[str], most: int) -> str:
    """The whole page, or the passages of a long one that share most words with ``terms``, in the order of the page."""
    body = readable(text)
    return body if len(body) <= most else render(select_passages(body, terms, max_chars=most))


@lru_cache(maxsize=1024)
def _words_in(text: str) -> frozenset[str]:
    return stem_set(plain(text))


@lru_cache(maxsize=1024)
def _passages(text: str, near: int) -> tuple[frozenset[str], ...]:
    """The words of each two neighbouring windows, so that no passage is cut in the middle."""
    parts = [text[a:b] for a, b in windows(text, window_chars=near // 2)]
    return tuple(_words_in(" ".join(parts[i : i + 2])) for i in range(max(1, len(parts) - 1)))


class Rarity:
    """How much a word says: a word that stands on nearly every page ("booking" in a booking app) says little about whether a
    page answers a question, a word that stands on few of them says much."""

    def __init__(self, texts: Iterable[str]) -> None:
        self.pages = 0
        self.on: Counter[str] = Counter()
        for text in texts:
            self.pages += 1
            self.on.update(_words_in(text))

    def _of(self, word: str) -> float:
        return math.log(1 + (self.pages + 1) / (self.on[word] + 1))

    def share(self, words: Iterable[str], text: str, near: int) -> float:
        """Which share of what these words say one passage of about ``near`` characters holds, from 0 to 1. Words that are
        scattered over a long page have nothing to do with each other."""
        every = {w: self._of(w) for w in words}
        whole = sum(every.values())
        if whole <= 0:
            return 0.0
        return max(
            (
                sum(v for w, v in every.items() if w in have) / whole
                for have in _passages(text, near)
            ),
            default=0.0,
        )


def name_in_title(title: str, host: str) -> str:
    """The name of the app or service in the title of its own page, or "" when no part of the title fits the address."""
    data = load("pages")
    parts = [title]
    for mark in data["title_marks"]:
        parts = [p for x in parts for p in x.split(mark)]
    domain = domain_of(host)
    label = domain.split(".")[0].replace("-", "")
    fits = [
        part
        for part in (p.strip() for p in parts)
        if part.casefold() not in data["title_tails"]
        and 0 < len(tokens(part)) <= 4
        and is_name(part, domain.split(".")[0], begins=True)
    ]
    # "Table booking system | Tablebook": the part that is the address beats one that only shares words with it
    return min(fits, key=lambda x: ("".join(tokens(x)) != label, len(tokens(x))), default="")
