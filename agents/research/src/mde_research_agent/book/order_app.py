"""The app in neutral words, and the frame the user chose for its look."""

from __future__ import annotations

import re
from typing import Any

from mde_research_agent.book.data_files import book_data, first_phrase, known_languages, word_set
from mde_research_agent.core.countries import countries
from mde_research_agent.core.text import tokens
from mde_research_agent.domain.book_work import AppBrief, LookFrame
from mde_research_agent.intake.package import Package, said, sayings
from mde_research_agent.intake.tolerant import m, s

_NO_BLANKS = re.compile("[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]")


def languages_in(text: str, fallback: str) -> list[str]:
    """The languages a sentence names, in their order; else the language the package is written in."""
    known = {info.name.casefold(): code for code, info in known_languages().items()}
    found = [known[w] for w in tokens(text) if w in known]
    return list(dict.fromkeys(found)) or ([fallback] if fallback else [])


def countries_in(text: str) -> list[str]:
    """The countries a sentence names (their full names, never a code), in their order: in English, or as the people who
    live there write it."""
    words, found = tokens(text), dict[str, int]()
    own = book_data("country_names")
    for code, info in countries().items():
        places = [_at(words, tokens(name)) for name in (info["label"], *own.get(code, ()))]
        # scripts without blanks: the name stands somewhere inside a run of characters
        places += [
            _at(words, [w for w in words if name in w][:1])
            for name in own.get(code, ())
            if _NO_BLANKS.match(name)
        ]
        if there := [at for at in places if at >= 0]:
            found[code] = min(there)
    return sorted(found, key=lambda code: (found[code], code))


def _at(words: list[str], name: list[str]) -> int:
    """Where the words of a name stand together; -1 when they do not."""
    n = len(name)
    return next((i for i in range(len(words) - n + 1) if words[i : i + n] == name), -1) if n else -1


def read_app(pack: Package) -> AppBrief:
    """Everything about the app as a whole. ``kind_words`` are filled in by ``orders.py``, which knows the names."""
    app, niche = pack.part("app"), pack.part("niche")
    place = said(app.get("place"))
    named = countries_in(place.text) if place.mark != "open" else []
    language = s(pack.raw.get("language")).split("-")[0].lower()
    people = [
        ": ".join(x for x in (f"{r['id']} {s(r.get('name'))}", said(r.get("who")).text) if x)
        + (f" Wants: {wants}" if (wants := said(r.get("wants")).text) else "")
        for r in pack.list("people")
    ]
    lines = [said(niche.get(k)).text for k in ("who", "situation", "gap")]
    lines += [x.text for x in sayings(niche.get("consequences"))]
    return AppBrief(
        name=said(app.get("name")).text,
        sentence=said(app.get("sentence")).text,
        problem=said(app.get("problem")).text,
        niche=" ".join(x for x in lines if x),
        place="" if place.mark == "open" else place.text,
        countries=named,
        place_open=place.mark == "open" or not place.text,
        languages=languages_in(said(app.get("languages")).text, language),
        people=people,
        devices=said(app.get("devices")).text,
        offline=[x.text for x in sayings(pack.raw.get("offline"))],
        size=_size(pack),
        look=read_look(pack),
    )


def _size(pack: Package) -> Any:
    return pack.size or "small"


def read_look(pack: Package) -> LookFrame:
    look = pack.part("look")
    if not look:
        return LookFrame(colours_free=True)

    def choice(name: str) -> str:
        c = m(look.get(name))
        return ". ".join(dict.fromkeys(x for x in (s(c.get("label")), s(c.get("own_words"))) if x))

    colours = m(look.get("colours"))
    avoid = [x.text for x in sayings(look.get("avoid"))]
    refused = [s(r.get("what")) for r in pack.list("not_included") if s(r.get("kind")) != "later"]
    dark = word_set("dark_words")
    # "Your colours: green, never a black screen": the words behind "never" are a refusal too
    noes = [*avoid, *refused, *_after_no(s(colours.get("own_words")))]
    return LookFrame(
        style=choice("style"),
        colours=choice("colours"),
        palette={
            str(role): s(code)
            for role, code in m(look.get("palette")).items()
            if s(code).startswith("#")
        },
        letters=said(look.get("letters")).text,
        tone=said(look.get("tone")).text,
        pictures=said(look.get("pictures")).text,
        first_sight=said(look.get("first_sight")).text,
        main_layout=s(look.get("main_layout")),
        avoid=avoid,
        liked_app=s(m(look.get("liked_app")).get("label")),
        dark_refused=any(first_phrase(x, dark) for x in noes),
        colours_free=s(colours.get("mark")) != "said",
    )


def _after_no(text: str) -> list[str]:
    """The part of the user's words about colours that says what must not be."""
    lowered = text.casefold()
    for no in ("never", "not ", "no "):
        at = lowered.find(no)
        if at >= 0 and (at == 0 or not lowered[at - 1].isalpha()):
            return [text[at:]]
    return []
