"""Builds the :class:`BookContext` of one run from an export and the outside world. The only place that does it: the
service, the command line, the stand-in tool and the tests all come through here."""

from __future__ import annotations

import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any

from mde_core.cancel import CancellationToken
from mde_core.clock import Clock, SystemClock
from mde_research_agent.book.context import BookContext, Events, NoEvents
from mde_research_agent.book.limits import limits_for
from mde_research_agent.book.places import country_in, language_codes
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.trace import Trace
from mde_research_agent.book.wording import capital_nouns, list_words, ordinary_beside_name
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.core.countries import country_name
from mde_research_agent.core.privacy import build_private_terms, name_terms
from mde_research_agent.core.text import stem
from mde_research_agent.domain.input import PrivateTerm, PrivateTerms
from mde_research_agent.ids import Ids
from mde_research_agent.intake.pack import Pack, read_pack
from mde_research_agent.intake.tolerant import m, s
from mde_research_agent.ports.bundle import BookPorts

PLAN_FILE = "book-plan.json"


@dataclass(frozen=True)
class BookInput:
    """What a run takes from an export."""

    pack: Pack
    program_id: str = ""
    brief_hash: str = ""
    private: PrivateTerms = field(default_factory=PrivateTerms)


def _name_of_the_app(pack: Pack) -> tuple[PrivateTerm, ...]:
    """The name is private, but a name that is an ordinary word must not stop every search that needs the word."""
    known, used = list_words(pack.language or "en"), ordinary_beside_name(pack)
    name = pack.app.name
    terms = name_terms(
        name.text,
        lambda word: word in known or stem(word) in used,
        capitals=not capital_nouns(pack),
    )
    return terms[:1] if name.mark == "open" else terms  # an open name is often a sentence


def read_book_input(
    export: Mapping[str, Any], private: PrivateTerms | None = None
) -> BookInput | None:
    """The package of an export, or ``None``: then the older engine runs. Accepts an export or a bare Brief."""
    brief = m(export.get("brief")) or export
    pack = read_pack(brief)
    if pack is None:
        return None
    if private is None:
        said = build_private_terms({"package": m(brief.get("package"))})
        private = PrivateTerms(terms=(*_name_of_the_app(pack), *said.terms))
    session = m(export.get("session"))
    return BookInput(
        pack=pack,
        program_id=s(brief.get("program_id"))
        or s(m(brief.get("meta")).get("program_id"))
        or s(session.get("program_id"))
        or s(session.get("id")),
        brief_hash=s(brief.get("content_hash"))
        or s(brief.get("brief_hash"))
        or s(brief.get("_hash"))
        or s(export.get("brief_hash"))
        or s(m(export.get("approved_baseline")).get("hash")),
        private=private,
    )


def open_book_run(
    given: BookInput,
    *,
    run_id: str,
    folder: Path,
    ports: BookPorts,
    gateway: Any = None,
    label: str = "",
    as_of: date | None = None,
    clock: Clock | None = None,
    ids: Ids | None = None,
    events: Events | None = None,
    limits: Mapping[str, Any] | None = None,
    only: Iterable[str] = (),
    earlier: Path | None = None,
    cancel: CancellationToken | None = None,
    extra_scopes: tuple[str, ...] = (),
) -> BookContext:
    """``gateway=None`` makes a search-only run. A folder that holds a plan already goes on with the plan's date, so every
    request it asks again is word for word the same."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    the_clock = clock or SystemClock()
    plan_path = folder / PLAN_FILE
    plan = json.loads(plan_path.read_text(encoding="utf-8")) if plan_path.is_file() else {}
    if plan and plan.get("package_hash") != given.pack.digest:
        raise ValueError("this run folder belongs to another package")
    day = date.fromisoformat(plan["as_of"]) if plan else (as_of or the_clock.now().date())
    if not plan:
        plan_path.write_text(
            json.dumps(
                {"as_of": day.isoformat(), "package_hash": given.pack.digest, "label": label},
                indent=1,
            )
            + "\n",
            encoding="utf-8",
        )
    pack = given.pack
    trace = Trace(folder, clock=the_clock)
    parts = len(pack.features) + len(pack.paths) + len(pack.screens)
    the_limits = limits_for(pack.size, limits, parts=parts)
    pool = Pool(
        folder,
        ports,
        limits=the_limits,
        trace=trace,
        as_of=day,
        private=given.private,
        refused=pack.refused(),
        own_words=pack.words,
    )
    code = country_in(pack.app.place.text) if pack.app.place.mark != "open" else ""
    ctx = BookContext(
        run_id=run_id,
        folder=folder,
        pack=pack,
        limits=the_limits,
        pool=pool,
        trace=trace,
        as_of=day,
        events=events or NoEvents(),
        label=label,
        program_id=given.program_id,
        brief_hash=given.brief_hash,
        country=code,
        country_name=country_name(code) or "" if code else "",
        languages=language_codes(pack.app.languages.text),
        only=frozenset(only),
        earlier=earlier,
        cancel=cancel,
    )
    if gateway is not None:
        ctx.runner = CallRunner(
            gateway,
            run_id=run_id,
            clock=the_clock,
            ids=ids,
            cancel=cancel,
            extra_scopes=extra_scopes,
        )
    for note in ports.notes:
        trace.note("services", note)
    return ctx
