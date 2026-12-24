"""The approval page of the complete package (prompt 14, 3.6): the app in two lines, what we ask the person to check,
the features by group, what is left out, what we assumed, the look and the size. Every line that can be changed carries
the address a ``package_action`` needs. Pure: the package in, the page out."""

from __future__ import annotations

from collections.abc import Iterable, Mapping

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.cards import ScreenSketch
from mde_compass.domain.package import AppPackage, FeatureCard, LookPick
from mde_compass.engine.package_links import (
    Place,
    button_name,
    home_screen,
    lines_of,
    links_of,
    places,
    plain,
    records,
)
from mde_compass.engine.package_links import name_of as record_name
from mde_compass.engine.package_merge import figures_of
from mde_compass.engine.package_words import alike, fold, numbers_in, stem
from mde_compass.views.package_models import (
    PackagePage,
    PageAssumed,
    PageCheck,
    PageFeature,
    PageGroup,
    PageLeftOut,
    PageLook,
    PageOption,
    PageSize,
)

MAX_CHECKS = 5
MAX_ASSUMED = 20
SAME_TEXT, SAME_FIGURES = (
    0.6,
    0.4,
)  # how alike two guesses are that are one, and when two figures agree
SKETCH_ITEMS = 4
_NOT_SHOWN = (
    "not_part",
    "special",
    "action",
    "name",
)  # guesses too small for a page one reads in two minutes
_WEIGHT = {"rule": 1, "how_many": 5}


def _sentence(feature: FeatureCard) -> str:
    return next((line.text for line in lines_of(feature, "sentence")), "")


def please_check(package: AppPackage) -> list[PageCheck]:
    """At most five: what is still open comes first, and the expensive ones before the rest. Decided ones stay on the
    page as long as there is room, so the person sees that they are done."""
    names = {i: record_name(r) for i, r in records(package).items()}
    points = [o for o in package.open_points if o.options or o.safe or o.answer]
    points.sort(key=lambda o: (bool(o.answer), not o.expensive))
    return [
        PageCheck(
            id=o.id,
            question=plain(o.question, names),
            options=[
                PageOption(text=plain(x.text, names), changes=plain(x.changes, names))
                for x in o.options
            ],
            safe=plain(o.safe, names),
            answer=o.answer,
        )
        for o in points[:MAX_CHECKS]
    ]


def _figure(place: Place) -> bool:
    return bool(numbers_in(place.text)) or bool(getattr(place.item, "figures", None))


def _belongs_to(place: Place) -> set[str]:
    return {place.target, *getattr(place.item, "features", []), *getattr(place.item, "screens", [])}


def _figures(text: str) -> set[tuple[str, str]]:
    """Every number with the word behind it: "2 minutes", "5 wrong"."""
    return {(f.value, stem(fold(f.unit).split(" ")[0])) for f in figures_of(text)}


def _same_guess(a: Place, b: Place) -> bool:
    """Whether two lines are one assumption: nearly the same words, or a rule and a line of the feature it counts on
    with the same figures."""
    figures = _figures(a.text)
    if figures != _figures(b.text):
        return alike(a.text, b.text) >= SAME_TEXT
    if alike(a.text, b.text) >= (SAME_TEXT if len(figures) < 2 else SAME_FIGURES):
        return True
    together = bool(_belongs_to(a) & _belongs_to(b))
    return bool(figures) and together and (a.kind == "rule") != (b.kind == "rule")


def assumed(package: AppPackage) -> list[PageAssumed]:
    """Our guesses: first what the person left to us, then the ones with a figure, then rules, then the rest in the
    order of the package. The same assumption in two places is one row."""
    names = {i: record_name(r) for i, r in records(package).items()}
    left = load_catalog().t("package.reason.left_to_us", package.language)
    found = [
        p
        for p in places(package)
        if p.mark == "guess"
        and p.text
        and p.kind not in _NOT_SHOWN
        and not p.target.startswith("NIN-")  # shown as left out
    ]
    found.sort(
        key=lambda p: (not p.reason.startswith(left), not _figure(p), _WEIGHT.get(p.kind, 3))
    )
    out: list[PageAssumed] = []
    shown: list[Place] = []
    for p in found:
        if len(out) == MAX_ASSUMED:
            break
        if any(p.text == x.text or _same_guess(p, x) for x in shown):
            continue
        shown.append(p)
        about = ": ".join(x for x in (p.about, getattr(p.item, "case", "")) if x)
        out.append(
            PageAssumed(
                target=p.target,
                line=p.line,
                text=plain(p.text, names),
                about=plain(about, names),
                figure=_figure(p),
                reason=plain(p.reason, names),
            )
        )
    return out


def _pick(pick: LookPick) -> str:
    return pick.name or pick.description


def sketch_of(package: AppPackage) -> ScreenSketch | None:
    """The person's own main screen in a few words, from its sheet: what stands on it and its main button."""
    home = home_screen(package)
    if home is None:
        return None
    shows = [line.text for line in lines_of(home, "shows")]
    if len(shows) < SKETCH_ITEMS:
        own = [f.name for f in package.features if f.id in home.features]
        shows += [n for n in own if n not in shows]
    action = next((button_name(line) for line in lines_of(home, "action")), "")
    rows, screens = links_of(package).row_of, {s.id: s for s in package.screens}
    who = next((p.id for p in package.people if home.id in rows.get(p.id, [])), "")
    return ScreenSketch(
        title=home.name,
        items=shows[:SKETCH_ITEMS],
        action=action,
        places=[screens[i].name for i in rows.get(who, [])],
        layout=package.look.layout,
    )


def look_of(package: AppPackage) -> PageLook:
    look = package.look
    return PageLook(
        style=_pick(look.style),
        colours=_pick(look.colours),
        colours_are_a_rule=look.colours.strength == "rule",
        main_screen=_pick(look.main_screen),
        liked_app=": ".join(x for x in (look.liked_app.name, look.liked_app.description) if x),
        palette=look.palette,
        round=look.round,
        density=look.density,
        dark=look.dark,
        layout=look.layout,
        sketch=sketch_of(package),
    )


def _groups(package: AppPackage, strings: Mapping[str, str]) -> list[PageGroup]:
    ids = package_groups().ids
    out: list[PageGroup] = []
    for group in [*ids, ""]:
        cards = [f for f in package.features if (f.group if f.group in ids else "") == group]
        if cards:
            title = strings[f"package.group.{group or 'other'}"]
            features = [
                PageFeature(id=f.id, name=f.name, sentence=_sentence(f), mark=f.mark) for f in cards
            ]
            out.append(PageGroup(id=group or "other", title=title, features=features))
    return out


def package_page(
    package: AppPackage,
    *,
    session_id: str,
    version: int,
    brief_hash: str,
    approvable: bool,
    blockers: Iterable[str],
    strings: Mapping[str, str],
) -> PackagePage:
    """``strings`` are the texts of the language of the package (``load_catalog().strings[lang]``)."""
    app = {line.kind: line.text for line in package.app.lines if line.applies}
    niche = {line.kind: line.text for line in package.niche.lines if line.applies}
    lines = [app.get("sentence", ""), niche.get("who", "") or app.get("goal", "")]
    return PackagePage(
        session_id=session_id,
        version=version,
        brief_hash=brief_hash,
        language=package.language,
        title=package.app.name or strings["package.no_name"],
        lines=[x for x in lines if x],
        please_check=please_check(package),
        groups=_groups(package, strings),
        left_out=[
            PageLeftOut(id=n.id, what=n.what, kind=n.kind, quote=n.quote, instead=n.instead)
            for n in package.not_included
        ],
        assumed=assumed(package),
        look=look_of(package),
        size=PageSize(
            band=package.size.band,
            features=package.size.features,
            screens=package.size.screens,
            set_by_user=package.size.set_by == "user",
        ),
        approvable=approvable,
        blockers=list(blockers),
    )


__all__ = ["MAX_ASSUMED", "MAX_CHECKS", "assumed", "look_of", "package_page", "please_check"]
