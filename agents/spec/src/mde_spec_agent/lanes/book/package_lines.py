"""The package of agent 1 as plain numbered lines (``mde_spec_core.book.PackageLine``).

The checks of the book live in ``mde_spec_core``, which must not import the reader of the package, so the lane makes this
list. **Every sentence of the package gets a number** (``SCR-003.shows.2``, ``ENT-001.detail.3``, ``RUL-005``); check 1 then
proves that each one is used in a record or marked "not needed, because".
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable, Iterator
from typing import cast

from mde_compass_intake.book_package import Line as SourceLine
from mde_compass_intake.book_package import Package, Pick
from mde_spec_core.book import PackageLine
from mde_spec_core.book.base import PackageMark


def package_lines(p: Package) -> list[PackageLine]:
    """Every line, in the order of the package. A number appears once."""
    out = list(_all(p))
    seen = Counter(x.id for x in out)
    double = sorted(k for k, n in seen.items() if n > 1)
    if double:
        raise ValueError(f"package numbers used twice: {double[:5]}")
    return out


def _all(p: Package) -> Iterator[PackageLine]:
    if p.name:
        yield PackageLine(
            id="APP.name",
            record="APP",
            kind="name",
            text=p.name,
            mark=_m(p.name_mark),
            words=list(p.name_words),
            reason=p.name_reason,
        )
    yield from _lines("APP", p.app_lines)
    yield from _lines("NICHE", p.niche)
    for n, f in enumerate(p.follows, 1):
        yield PackageLine(
            id=f"NICHE.follows.{n}",
            record="NICHE",
            kind="follows",
            text=f.text,
            mark=_m(f.mark),
            words=list(f.words),
            reason=f.reason,
            about=list(f.features),
        )
    for x in p.people:
        yield _head(x.id, "person", x.name, x.mark, x.words, x.reason, [x.first_screen])
        yield from _lines(x.id, x.lines)
    for g in p.groups:
        if g.answer != "in":
            text = f"{g.group}: {g.answer.replace('_', ' ')}"
            yield PackageLine(
                id=f"GROUP.{g.group}",
                record="GROUP",
                kind="group",
                text=text,
                mark=_m(g.mark),
                reason=g.reason,
            )
    for x in p.features:
        about = [*x.people, *x.needs, *x.leads_to, *x.remembers]
        reason = f"added: nobody asked for it. {x.reason}".strip() if x.added else x.reason
        yield _head(x.id, "feature", x.name, x.mark, x.words, reason, about)
        yield from _lines(x.id, x.lines)
    for n, x in enumerate(p.not_included, 1):
        text = " ".join(t for t in (x.what, x.instead and f"Instead: {x.instead}") if t)
        yield _head(x.id or f"NIN-{n:03d}", x.kind, text, x.mark, x.words, x.reason, [x.feature])
    for x in p.paths:
        yield _head(x.id, "path", x.name, x.mark, x.words, x.reason, [*x.people, *x.features])
        for n, (screen, action) in enumerate(x.steps, 1):
            yield PackageLine(
                id=f"{x.id}.step.{n}",
                record=x.id,
                kind="step",
                text=action or "is here",
                mark=_m(x.mark),
                about=[screen],
            )
        yield from _lines(x.id, x.lines)
    for x in p.rules:
        text = " ".join(t for t in (x.text, x.exceptions and f"Exception: {x.exceptions}") if t)
        yield _head(
            x.id, "rule", text, x.mark, x.words, x.reason, [*x.screens, *x.features, *x.people]
        )
    for x in p.messages:
        text = f"{x.when}: “{x.text}”" if x.text else x.when
        yield _head(x.id, "message", text, x.mark, x.words, x.reason, [x.opens, *x.to, *x.features])
        if x.switch:
            yield PackageLine(
                id=f"{x.id}.switch", record=x.id, kind="switch", text=x.switch, mark=_m(x.mark)
            )
    for x in p.things:
        yield _head(x.id, "thing", x.name, x.mark, x.words, x.reason, x.features)
        for n, detail in enumerate(x.details, 1):
            yield PackageLine(
                id=f"{x.id}.detail.{n}", record=x.id, kind="detail", text=detail, mark=_m(x.mark)
            )
        if x.how_many:
            yield PackageLine(
                id=f"{x.id}.how_many",
                record=x.id,
                kind="how_many",
                text=x.how_many,
                mark=_m(x.how_many_mark),
            )
        for n, st in enumerate(x.states, 1):
            parts = (
                st.how,
                st.others and f"Others see: {st.others}",
                st.then and f"Then: {st.then}",
            )
            yield PackageLine(
                id=f"{x.id}.state.{n}",
                record=x.id,
                kind="state",
                case=st.name,
                text=" ".join(t for t in parts if t) or st.name,
                mark=_m(st.mark),
                words=list(st.words),
                reason=st.reason,
                about=[st.message] if st.message else [],
            )
    for n, x in enumerate(p.service_sheets, 1):
        text = " ".join(
            t
            for t in (f"{x.name}: {x.used_for}", x.preview and f"In the preview: {x.preview}")
            if t
        )
        yield PackageLine(
            id=f"SERVICE.{n}",
            record="SERVICE",
            kind="service",
            text=text,
            mark=_m(x.mark),
            reason=x.reason,
            about=list(x.features),
        )
    yield from _lines("OFFLINE", p.offline)
    yield from _look(p)
    for x in p.screens:
        yield _head(x.id, "screen", x.name, x.mark, x.words, x.reason, [*x.people, *x.features])
        if x.start:
            yield PackageLine(
                id=f"{x.id}.start", record=x.id, kind="start", text=x.start, mark=_m(x.mark)
            )
        yield from _lines(x.id, x.lines)
    for x in p.open_points:
        text = " ".join(t for t in (x.question, x.safe and f"Until then: {x.safe}") if t)
        yield _head(x.id, "open_point", text, x.mark, (), x.reason, x.targets)
    for x in p.look_ups:
        yield PackageLine(
            id=x.id, record=x.id, kind="look_up", text=x.question, mark="open", about=list(x.helps)
        )
    for x in p.user_words:
        text = f"{x.asked} → {x.answer}" if x.asked else x.answer
        yield PackageLine(id=x.id, record=x.id, kind="words", text=text, mark="said")


def _look(p: Package) -> Iterator[PackageLine]:
    look = p.look
    picks: list[tuple[str, Pick]] = [
        ("style", look.style),
        ("colours", look.colours),
        ("main_screen", look.main_screen),
        ("liked_app", look.liked_app),
    ]
    for kind, pick in picks:
        if not (pick.name or pick.description):
            continue
        text = ": ".join(t for t in (pick.name, pick.description) if t)
        chosen = f" ({pick.strength})"
        passed = f" Not chosen: {', '.join(pick.not_chosen)}." if pick.not_chosen else ""
        yield PackageLine(
            id=f"LOOK.{kind}",
            record="LOOK",
            kind=kind,
            text=f"{text}{chosen}{passed}",
            mark=_m(pick.mark),
            words=list(pick.words),
            reason=pick.reason,
        )
    if look.palette:
        colours = ", ".join(f"{role} {value}" for role, value in look.palette)
        yield PackageLine(
            id="LOOK.palette",
            record="LOOK",
            kind="palette",
            text=f"{look.palette_name}: {colours}".lstrip(": "),
            mark=_m(look.colours.mark),
            words=list(look.colours.words),
        )
    if look.layout or look.density or look.round or look.dark:
        corners = {0: "square", 1: "softly rounded", 2: "very round"}.get(look.round, "")
        main = look.layout and f"main screen as {look.layout}"
        bits = (
            main,
            look.density,
            corners and f"corners {corners}",
            "dark" if look.dark else "light",
        )
        yield PackageLine(
            id="LOOK.shape",
            record="LOOK",
            kind="shape",
            text=", ".join(b for b in bits if b),
            mark=_m(look.style.mark),
        )
    yield from _lines("LOOK", look.lines)


def _lines(record: str, lines: Iterable[SourceLine]) -> Iterator[PackageLine]:
    count: Counter[str] = Counter()
    for x in lines:
        kind = x.kind or "line"
        count[kind] += 1
        yield PackageLine(
            id=f"{record}.{kind}.{count[kind]}",
            record=record,
            kind=kind,
            text=x.text or "does not apply",
            case=x.case,
            to=[t for t in dict.fromkeys((x.to, *x.or_to)) if t],
            mark=_m(x.mark),
            words=list(x.words),
            reason=x.reason,
        )


def _head(
    number: str,
    kind: str,
    text: str,
    mark: str,
    words: Iterable[str],
    reason: str,
    about: Iterable[str],
) -> PackageLine:
    return PackageLine(
        id=number,
        record=number,
        kind=kind,
        text=text,
        mark=_m(mark),
        words=list(words),
        reason=reason,
        about=[a for a in dict.fromkeys(about) if a],
    )


def _m(mark: str) -> PackageMark:
    return cast(PackageMark, mark) if mark in ("said", "usual", "guess", "open") else "guess"
