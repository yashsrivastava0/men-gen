"""The approval page of the complete package: what a person has to see before they say yes, in two minutes (D-285).

First what is not sure ("Please check these"), then the features, then what is not included, then what we assumed with the
figures first. The page never shows our numbers: a sentence that names one gets the name of the record instead. The numbers
are only in ``target``, which goes back with the touch.
"""

from __future__ import annotations

import re

from mde_compass.domain.brief import Brief
from mde_compass.domain.hashing import brief_hash
from mde_compass.domain.package import PACKAGE_ID_RE, FeatureCard, Line, Package
from mde_compass.engine import fixed_cards
from mde_compass.engine.basic_parts import MONEY, PACKAGE_PARTS
from mde_compass.engine.package_text import t
from mde_compass.views.package_models import (
    PackageView,
    ViewCheck,
    ViewFeature,
    ViewFeatureGroup,
    ViewLeftOut,
    ViewLine,
    ViewLook,
    ViewLookChoice,
)

SUMMARY = ("name", "sentence", "goal", "place", "languages", "money")
LOOKS = ("style", "colours", "main_screen", "liked_app")
_BRACKET = re.compile(r"\s*\(([^()]*)\)")
_NUMBER = re.compile(r"\b([A-Z]\d{2,3})\b((?:(?!\b[A-Z]\d{2,3}\b).)*)", re.S)


def plain(pack: Package, text: str) -> str:
    """The sentence without our numbers: in brackets they go, inside a sentence the name stands."""

    def bracket(m: re.Match[str]) -> str:
        parts = [p.strip() for p in m[1].split(",")]
        ours = all(PACKAGE_ID_RE.match(p) and pack.find(p) is not None for p in parts)
        return "" if ours else m[0]

    def name(m: re.Match[str]) -> str:
        rec = pack.find(m[1])
        called = next(
            (v for k in ("name", "what", "text", "question") if (v := getattr(rec, k, ""))), ""
        )
        if not isinstance(called, str) or not called:
            return m[0]
        rest = m[2] or ""
        for form in (f' "{called}"', f" {called}"):  # the name stands there already
            if rest.startswith(form):
                return f'"{called}"{rest[len(form) :]}'
        return f'"{called}"{rest}'

    # one number at a time, with what stands behind it up to the next number
    return _NUMBER.sub(name, _BRACKET.sub(bracket, text))


def basic_note(brief: Brief, language: str) -> tuple[str, str]:
    """What to say about the parts no model wrote, and the label of the button that writes them again."""
    basic = brief.meta.basic_parts
    if not basic:
        return "", ""
    money = MONEY in basic.values()
    parts = ", ".join(t(language, f"basic.part_{part}") for part in sorted(basic))
    note = t(language, "basic.money" if money else "basic.note", parts=parts)
    again = not money and any(part in PACKAGE_PARTS for part in basic)
    return note, t(language, "basic.redo") if again else ""


def _feature_line(pack: Package, feature: FeatureCard) -> str:
    text = plain(pack, feature.sentence.text)
    if not feature.added:
        return text
    mark = t(pack.language, "view.added")
    return f"{text} ({mark})" if text else mark


def _choices_and_people(pack: Package) -> list[ViewLine]:
    """Phones, paying and the kinds of people: each can be changed here like any other line."""
    lang = pack.language
    out: list[ViewLine] = []
    for kind, value in (("platform", pack.app.platform), ("payment", pack.app.payment)):
        if not value:
            continue
        card = fixed_cards.PLATFORM if kind == "platform" else fixed_cards.MONEY
        choices = " · ".join(fixed_cards.labels(card, lang))
        chosen = fixed_cards.label(card, value, lang)
        theirs = any(chosen in u.text for u in pack.words)  # they chose it or wrote it themselves
        out.append(
            ViewLine(
                label=t(lang, f"doc.app_{kind}"),
                text=chosen,
                mark="said" if theirs else "usual",
                reason=t(lang, "view.choose", choices=choices),
                target=f"app.{kind}",
                action="change_line",
            )
        )
    out += [
        ViewLine(
            label=t(lang, "view.person"),
            text=w.name,
            mark=w.mark,
            reason=plain(pack, w.who.text),
            target=f"{w.id}.name",
            action="change_line",
            remove_label="" if w.id == pack.people[0].id else t(lang, "view.remove_person"),
        )
        for w in pack.people
    ]
    return out


def approval_view(brief: Brief) -> PackageView:
    """What ``GET .../package`` answers. ``ready`` is False until the package is written."""
    pack = brief.package
    if pack is None or not pack.written:
        language = pack.language if pack is not None else "en"
        return PackageView(version=brief.version, language=language)

    def line(value: Line, label: str, target: str) -> ViewLine:
        return ViewLine(
            label=t(pack.language, label),
            text=plain(pack, value.text),
            mark=value.mark,
            reason=plain(pack, value.reason),
            target=target,
            action="change_line",
        )

    summary = [
        line(getattr(pack.app, n), f"doc.app_{n}", f"app.{n}")
        for n in SUMMARY
        if getattr(pack.app, n).filled()
    ]
    if pack.niche.who.filled():
        summary.insert(2, line(pack.niche.who, "doc.niche_who", "niche.who"))
    summary += _choices_and_people(pack)

    groups: list[ViewFeatureGroup] = []
    known = {g.id for g in pack.groups}
    for g in [*pack.groups, None]:
        cards = [f for f in pack.features if (f.group == g.id if g else f.group not in known)]
        if not cards:
            continue
        rows = [
            ViewFeature(
                target=f.id,
                name=f.name,
                sentence=_feature_line(pack, f),
                mark=f.mark,
                screens=len(f.screens),
            )
            for f in cards
        ]
        groups.append(ViewFeatureGroup(name=g.name if g else "", features=rows))

    # what is still to look at stands first; what is settled stays on the page and can be changed again
    assumed = sorted(pack.assumed, key=lambda a: (a.state != "shown", not a.figure))
    checks = sorted(pack.please_check, key=lambda c: bool(c.answer or c.own_words))
    look = pack.look
    note, redo = basic_note(brief, pack.language)
    return PackageView(
        basic_note=note,
        redo_label=redo,
        ready=True,
        version=brief.version,
        brief_hash=brief_hash(brief),
        language=pack.language,
        title=pack.app.name.text or t(pack.language, "doc.no_name"),
        summary=summary,
        pretend_note=t(pack.language, "view.pretend"),
        please_check=[
            ViewCheck(
                target=c.id,
                question=plain(pack, c.question),
                why=plain(pack, c.why),
                answers=[a.model_copy(update={"text": plain(pack, a.text)}) for a in c.answers],
                proposal=c.proposal,
                answer=c.answer,
                own_words=c.own_words,
            )
            for c in checks
        ],
        groups=groups,
        left_out=[
            ViewLeftOut(
                target=n.id,
                what=n.what,
                kind=n.kind,
                why=plain(pack, n.why),
                instead=plain(pack, n.instead),
            )
            for n in pack.not_included
        ],
        assumed=[
            ViewLine(
                text=plain(pack, a.text),
                mark=a.mark,
                reason=plain(pack, a.reason),
                target=a.id,
                action="assumed",
            )
            for a in assumed
        ],
        you_tell_us=[
            ViewLine(
                label=plain(pack, o.question),
                text=o.stand_in,
                mark="open",
                target=o.id,
                action="answer_open",
            )
            for o in pack.open_points
        ],
        unsettled=list(
            dict.fromkeys(  # every note that is left, the serious ones first
                plain(pack, f.text.split(" -> ")[0])
                for f in sorted(
                    pack.reading.left if pack.reading else [], key=lambda f: not f.serious
                )
            )
        ),
        look=ViewLook(
            choices=[
                ViewLookChoice.model_validate(
                    {
                        "target": name,
                        "label": (c := getattr(look, name)).label,
                        "own_words": c.own_words,
                        "strength": c.strength,
                        "mark": c.mark,
                    }
                )
                for name in LOOKS
            ],
            style=look.style_look,
            palette=look.palette,
            layout=look.main_layout,
            sketch=look.sketch,
        ),
        screens=len(pack.screens),
        features=len(pack.features),
        size=pack.size,
        size_from=pack.size_from,
    )


__all__ = ["approval_view", "basic_note", "plain"]
