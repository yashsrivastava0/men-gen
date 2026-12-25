"""Candidates for the cast: hits of stores and of the web, merged by app and not by address.

A store hit is an app. A page of the web is one only when the name of its site is also the name in its title and the page
is not an agency, a list, a forum or a document. A list of "the ten best" is no app but may name some: each name counts
only when the store knows it.
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Collection, Iterable, Sequence
from urllib.parse import urlsplit

from mde_research_agent.book.data_files import meaning, shared, step_number
from mde_research_agent.book.page_kind import kind_of, label_of, name_in_title, squeeze
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.searching import Hit
from mde_research_agent.calls.book.cast import CandidateLine
from mde_research_agent.core.markdown import plain
from mde_research_agent.core.text import tokens
from mde_research_agent.domain.book_work import Candidate, Order

_APP_PAGES = ("help", "maker", "store", "story", "other")
_NAMED = re.compile(
    r"^\s*(?:#{1,5}\s*)?(?:\d{1,2}\s*[.):-]\s*)([^\n]{2,60})$|^\s*#{2,5}\s+([^\n]{2,60})$|\*\*([^*\n]{2,40})\*\*",
    re.M,
)
_CAPITALS = re.compile(r"(?<=[a-z,;:] )[A-Z][\w'’]+(?: [A-Z][\w'’]+){0,2}")


def web_name(url: str, title: str) -> str:
    """The name of the app a web page belongs to, or "" when the page does not look like an app's own."""
    label = label_of(url)
    words = title.split()
    for n in (1, 2, 3):
        for i in range(len(words) - n + 1):
            if len(label) > 2 and squeeze(" ".join(words[i : i + n])) == label:
                own = i == 0 or urlsplit(url).path in ("", "/") or kind_of(url, title) == "help"
                return " ".join(words[i : i + n]).strip(" -–—|:·,.") if own else ""
    return ""


def names_in_list(text: str) -> list[str]:
    """Names a list of apps may hold: its headings and bold words first, else words written like names."""
    found = [plain(next(g for g in m.groups() if g)) for m in _NAMED.finditer(text)]
    names = [name_in_title(x) for x in found if x]
    names = [n for n in names if 0 < len(n.split()) <= 4 and n[:1].isupper()]
    if not names:
        names = _CAPITALS.findall(plain(text))
    return [
        name for name, _ in Counter(names).most_common(int(step_number("cast", "names_from_lists")))
    ]


class Candidates:
    def __init__(self) -> None:
        self.all: list[Candidate] = []
        self.help_urls: dict[str, str] = {}
        self._keys: dict[str, Candidate] = {}

    def _find(self, keys: Iterable[str]) -> Candidate | None:
        return next((self._keys[k] for k in keys if k in self._keys), None)

    def _put(self, keys: Sequence[str], name: str, search_id: str) -> Candidate:
        found = self._find(keys)
        if found is None:
            found = Candidate(id=f"C{len(self.all) + 1:02d}", name=name, times_seen=0)
            self.all.append(found)
        for k in keys:
            self._keys.setdefault(k, found)
        if search_id not in found.found_by:
            found.found_by.append(search_id)
            found.times_seen = len(found.found_by)
        return found

    def add_store(
        self, hit: Hit, search_id: str, *, liked: str = "", moment: str = ""
    ) -> Candidate | None:
        facts = hit.store
        if facts is None or not facts.name.strip():
            return None
        name = name_in_title(facts.name)
        keys = [squeeze(name)] + ([label_of(facts.site)] if facts.site else [])
        c = self._put([k for k in keys if k], name, search_id)
        c.near = c.near or moment
        if c.store is None:
            c.store, c.url = facts, facts.url
            c.says = _short(facts.description or hit.snippet)
        c.liked = c.liked or (bool(liked) and squeeze(liked) == squeeze(name))
        return c

    def add_web(
        self, hit: Hit, search_id: str, *, liked: str = "", moment: str = ""
    ) -> Candidate | None:
        """``moment``: this search looked for apps of another kind. There a help page often answers whose title does not
        name the app; then the name of its site stands for it."""
        kind = kind_of(hit.url, hit.title)
        name = web_name(hit.url, hit.title) if kind in _APP_PAGES else ""
        if not name and moment and kind == "help":
            name = label_of(hit.url).capitalize()
        if not name:
            return None
        c = self._put([label_of(hit.url)], name, search_id)
        c.near = c.near or moment
        c.url = c.url or hit.url
        c.says = c.says or _short(hit.snippet)
        c.liked = c.liked or (bool(liked) and squeeze(liked) == squeeze(name))
        if kind == "help":
            self.help_urls.setdefault(c.id, hit.url)
        return c


def _short(text: str) -> str:
    return " ".join(plain(text).split())[: int(step_number("cast", "says_chars"))]


def built_on_refused(c: Candidate, guard: Guard) -> bool:
    """Do the first lines an app says about itself speak of several refused things? Then it is built around them."""
    first = c.says[: int(step_number("cast", "first_lines_chars"))]
    found = {
        tuple(sorted(tokens(r)))
        for r in guard.refused
        if guard.refused_in(first) and _speaks(first, r)
    }
    return len(found) >= int(step_number("cast", "built_on_refused"))


def _speaks(text: str, name: str) -> bool:
    from mde_research_agent.core.refused import names_refused

    return names_refused(text, [name])


def lines_for(
    candidates: Sequence[Candidate],
    kind_words: Sequence[str],
    moments: Sequence[Order],
    help_urls: Collection[str] = (),
) -> list[CandidateLine]:
    """The candidates as the call sees them, the best first. ``fit`` counts shared words; the two strongest count twice."""
    kind = meaning(" ".join(kind_words))
    strongest = kind[:2]
    out = []
    for c in candidates:
        words = meaning(f"{c.name} {c.says} {c.store.category if c.store else ''}")
        fits = [
            (shared(words, meaning(" ".join(o.search_words))), -o.rank, o.name) for o in moments
        ]
        best = max(fits, default=(0, 0, ""))
        out.append(
            CandidateLine(
                id=c.id,
                name=c.name,
                says=c.says,
                category=c.store.category if c.store else "",
                rating=c.store.rating if c.store else "",
                ratings=c.store.ratings if c.store else 0,
                times_seen=c.times_seen,
                liked=c.liked,
                fit=shared(words, kind) + shared(words, strongest),
                moment=c.near or (best[2] if best[0] else ""),
                near=bool(c.near),
                has_help=c.id in help_urls,
                pictures=len(c.store.screenshots) if c.store else 0,
            )
        )
    out.sort(key=lambda x: (not x.liked, -x.fit, not x.moment, -x.times_seen, -x.ratings, x.id))
    most = int(step_number("cast", "candidates"))
    # an app of another kind shares few words with ours: some places are kept for those
    first = out[: most - int(step_number("cast", "neighbour_places"))]
    others = [x for x in out if x not in first]
    kept = _in_turns([x for x in others if x.near]) + [x for x in others if not x.near]
    return [*first, *kept][:most]


def _in_turns(lines: Sequence[CandidateLine]) -> list[CandidateLine]:
    """One for each moment, then the second of each, so that one moment does not take all the places."""
    turn: Counter[str] = Counter()
    placed = []
    for x in lines:
        placed.append((turn[x.moment], x))
        turn[x.moment] += 1
    return [x for _, x in sorted(placed, key=lambda t: t[0])]
