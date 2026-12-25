"""Fill the search patterns of ``search_families.yaml``: placeholders get neutral words, never a sentence of the person."""

from __future__ import annotations

import re
from collections.abc import Mapping

from mde_research_agent.book.data_files import empty_words, step_number, word_set
from mde_research_agent.core.countries import country_name
from mde_research_agent.core.text import STOP_WORDS, stem
from mde_research_agent.domain.book_work import AppBrief, Order, PlannedSearch

_SLOT = re.compile(r"\{(\w+)\}")


def kind_phrase(app: AppBrief, words: int) -> str:
    """What kind of app this is, in the words of its makers when a model named them, else the strongest single words."""
    if app.kind_words and " " in app.kind_words[0]:
        return app.kind_words[0]
    return " ".join(app.kind_words[:words])


def do_phrase(order: Order) -> str:
    """The strongest words of an order, a few only: a long search finds nothing. The name of a screen says little alone
    ("Plan"), so what one does there is added."""
    words = order.search_words
    text = words[0] if words else ""
    if order.kind == "screen" and len(words) > 1 and len(text.split()) < 3:
        text = f"{text} {words[1]}"
    return strong_words(text, int(step_number("questions", "do_words"))) or text


def strong_words(text: str, most: int) -> str:
    """The words of a phrase without small ones, each once and in their order. When there are too many, words that say
    little ("see", "back") go first."""
    kept: dict[str, str] = {}
    small = STOP_WORDS | word_set("empty_other")
    for word in text.split():
        if word.casefold() not in small and len(word) > 2:
            kept.setdefault(stem(word.casefold()), word)
    while len(kept) > most:
        weak = [k for k, w in kept.items() if w.casefold() in empty_words()]
        kept.pop(weak[-1] if weak else list(kept)[-1])
    return " ".join(kept.values())


def fill(pattern: str, slots: Mapping[str, str]) -> str:
    """The pattern with its words; "" when a placeholder has none."""
    if any(not slots.get(name, "").strip() for name in _SLOT.findall(pattern)):
        return ""
    return " ".join(_SLOT.sub(lambda m: slots[m.group(1)], pattern).split())


def slots_for(app: AppBrief, order: Order, app_name: str = "") -> dict[str, str]:
    """The words an order can put into a search."""
    words = order.search_words
    first, do = words[0] if words else "", do_phrase(order)
    figure = strong_words(" ".join(words[:2]), int(step_number("questions", "figure_words")))
    longest = int(step_number("search", "longest_query_words"))
    return {
        "kind": _kind_beside(app, f"{do} {figure if order.kind == 'figure' else ''}"),
        "app": app_name,
        "do": do,
        "thing": first,
        "sign": first,
        "figure": figure,
        "ask": " ".join(first.split()[: longest - 4]),  # room for a country
        "asked_words": words[1] if len(words) > 1 else "",
    }


def _kind_beside(app: AppBrief, said: str) -> str:
    """The words for the kind of app that the rest of the search does not say already."""
    most = int(step_number("questions", "kind_words"))
    if app.kind_words and " " in app.kind_words[0]:
        return app.kind_words[0]
    there = {stem(w.casefold()) for w in said.split()}
    left = [w for w in app.kind_words if stem(w.casefold()) not in there]
    return " ".join(left[:most]) or kind_phrase(app, most)


_LABEL = re.compile(r"^(?:Our guess|Please look up|What one wants to know here|Steps):\s*")
_REMARK = re.compile(
    r"\s*\((?:our guess|chosen by the user)\)|\s*\[[A-Z]\d+[^\]]*\]|\s*\([A-Z]\d+\)", re.I
)
_NEXT_NUMBER = re.compile(r"\s+\d+\.$")


def says(order: Order) -> str:
    """What the package says about an order, one or two sentences, for a question a MODEL reads beside a page. It never
    goes into a search. Paths begin with who walks them, so their first steps are taken."""
    lines = [x for x in order.text.splitlines() if x.strip()]
    if order.kind == "path":
        lines = [x for x in lines if x.startswith("Steps:")]
    if not lines:
        return order.name
    text = _REMARK.sub("", _LABEL.sub("", lines[0])).strip()
    most = int(step_number("questions", "says_chars"))
    if order.kind == "look_up" and "?" in text:
        text = text[: text.index("?") + 1]
    if len(text) <= most:
        return text
    cut = text[:most]
    end = max(cut.rfind(". "), cut.rfind("? "))
    return (
        _NEXT_NUMBER.sub("", cut[: end + 1]) if end > most // 3 else cut.rsplit(" ", 1)[0] + " ..."
    )


def in_words(slots: Mapping[str, str], order: Order) -> dict[str, str]:
    """The same for the text of a question, which a person or a model reads: the full name."""
    return {**slots, "do": order.name, "thing": order.name, "says": says(order)}


def with_place(query: str, app: AppBrief, order: Order | None) -> tuple[str, str]:
    """``(query, country code)``. The country is added only when the answer depends on it and the package names one."""
    if order is None or not query:
        return query, ""
    if order.place_matters and app.countries:
        name = country_name(app.countries[0]) or ""
        if name and name.casefold() not in query.casefold():
            query = f"{query} {name}"
        return query, app.countries[0]
    if (
        order.here
        and len(order.here.split()) <= 3
        and order.here.casefold() not in query.casefold()
    ):
        query = f"{query} {order.here}"  # a look-up may name its own region
    return query, ""


def planned(
    query: str, family: str, *, country: str = "", language: str = "", site: str = ""
) -> PlannedSearch:
    return PlannedSearch(query=query, family=family, country=country, language=language, site=site)
