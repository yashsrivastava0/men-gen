"""Which research providers an integration may cite (RES-08), by code.

Judged per FACT, not per provider: a provider may be cited when at least one of its facts is ``official`` or
``corroborated`` (use rule R21), and only those facts are cited; one single-source fact no longer hides a provider.
Providers whose own capability is the need come before those that only list it among others (a messaging vendor that
also mentions payments is not a payment provider when payment providers were researched). Preferred, when there are
any: the providers the Brief names in the person's own words, and those whose citable facts are about the Brief's
country (``about_region`` equals the country code). Otherwise every citable provider is kept.
Nothing here names a company, a country or a provider: the names come from the Brief and the dossiers.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass

from mde_compass_intake import ResearchView, SpecInput
from mde_compass_intake.research_reader import Dossier

CITABLE = ("official", "corroborated")  # R21: a Default value rests only on these labels


@dataclass(frozen=True)
class ProviderChoice:
    dossiers: tuple[
        Dossier, ...
    ]  # the providers the integration names, preferred ones only when there are any
    cited: tuple[str, ...]  # the citable facts behind them, sorted


def _words(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.casefold()))


def brief_texts(si: SpecInput) -> tuple[str, ...]:
    """The Brief's own words where a provider could be named: integrations, existing systems, facts, the idea."""
    texts: list[str] = [si.idea.summary]
    texts += [f"{it.name} {it.notes}" for it in si.integrations]
    texts += [f"{ex.name} {ex.kind}" for ex in si.existing_systems]
    texts += [f.statement for f in si.domain_facts]
    return tuple(w for w in (_words(t) for t in texts) if w)


def _named(provider: str, texts: Iterable[str]) -> bool:
    name = _words(provider)
    return bool(name) and any(re.search(rf"(?<!\w){re.escape(name)}(?!\w)", t) for t in texts)


def choose(
    matched: Sequence[Dossier],
    view: ResearchView | None,
    si: SpecInput,
    *,
    need: str = "",
    key: Callable[[str], str] = _words,
) -> ProviderChoice:
    """The providers of one integration need (``matched``: the dossiers of that need, ``key`` the need's normal form)
    and the facts they rest on."""
    if view is None:
        return ProviderChoice((), ())
    own = [d for d in matched if need and key(d.capability) == need]
    matched = own or matched
    label = {i.id: i.evidence for i in view.items}
    region = {i.id: (i.about_region or "").casefold() for i in view.items}
    usable = {d.id: [x for x in d.item_ids if label.get(x) in CITABLE] for d in matched}
    good = [d for d in matched if usable[d.id]]
    texts = brief_texts(si)
    country = (si.geography.country_code or "").casefold()
    preferred = [
        d
        for d in good
        if _named(d.provider, texts)
        or (country and any(region[x] == country for x in usable[d.id]))
    ]
    chosen = tuple(preferred or good)
    return ProviderChoice(chosen, tuple(sorted({x for d in chosen for x in usable[d.id]})))
