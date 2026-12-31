"""The readable document of the complete package: 14 parts in markdown, printed by code from the records (D-285).

Every line says where it comes from: a ``U`` number the user said, *usual*, *guess* or *open*. Headings are in the language
of the package (``catalog/package_text.yaml``). The same printers make the parts for the second reading, so the reader sees
what a builder sees and nothing else.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from mde_compass.domain.package import (
    PALETTE_ROLES,
    STATUS_ROLES,
    FeatureCard,
    LifeState,
    Line,
    LookChoice,
    MessageRecord,
    NotIncluded,
    Package,
    PathRecord,
    PersonRecord,
    RuleRecord,
    ScreenSheet,
    ThingRecord,
)
from mde_compass.engine import fixed_cards
from mde_compass.engine.package_text import areas, t


def _cell(text: str) -> str:
    return " ".join(text.split()).replace("|", "\\|")


def _row(*cells: str) -> str:
    return "| " + " | ".join(_cell(c) for c in cells) + " |"


def _table(head: Sequence[str], rows: Iterable[Sequence[str]]) -> list[str]:
    body = [_row(*r) for r in rows]
    return [_row(*head), _row(*["---"] * len(head)), *body] if body else []


def _join(ids: Sequence[str]) -> str:
    return ", ".join(ids)


class Printer:
    """Prints one package. Each method gives markdown lines without a trailing blank line."""

    def __init__(self, pack: Package) -> None:
        self.p = pack
        self.lang = pack.language
        self.person = {w.id: w.name for w in pack.people}

    def t(self, key: str, **values: object) -> str:
        return t(self.lang, f"doc.{key}", **values)

    # ----------------------------------------------------------------------------------------- one line
    def source(self, mark: str, words: Sequence[str]) -> str:
        """``U03``, *guess*, *guess* from U03 ..."""
        if mark == "said" and words:
            return _join(words)
        name = f"*{self.t(f'mark_{mark}')}*"
        return f"{name} {self.t('from', words=_join(words))}" if words else name

    def line(self, line: Line, inherit: str = "") -> str:
        """The text with its source, unless the record already says the same."""
        if not line.filled():
            return ""
        source = self.source(line.mark, line.words)
        return line.text if source == inherit else f"{_bare(line.text)} ({source})"

    def many(self, rows: Sequence[Line], inherit: str = "") -> str:
        return "; ".join(self.line(x, inherit).rstrip(".") for x in rows if x.filled())

    def people(self, ids: Sequence[str]) -> str:
        return ", ".join(self.person.get(i, i) for i in ids) or self.t("everybody")

    # ---------------------------------------------------------------------------------------- the parts
    def app(self) -> list[str]:
        a = self.p.app
        rows = [
            (self.t(f"app_{name}"), self.line(getattr(a, name)))
            for name in (
                "name",
                "sentence",
                "problem",
                "goal",
                "place",
                "languages",
                "money",
                "devices",
                "apps",
            )
            if getattr(a, name).filled()
        ]
        if a.payment:
            choice = fixed_cards.label(fixed_cards.MONEY, a.payment, self.lang)
            rows.append((self.t("app_payment"), choice))
        size = self.t(
            "size_line",
            features=len(self.p.features),
            screens=len(self.p.screens),
            size=t(self.lang, f"size.{self.p.size}"),
        )
        return _table(("", ""), [*rows, (self.t("app_size"), size)])

    def niche(self) -> list[str]:
        n = self.p.niche
        rows = [
            (self.t(f"niche_{name}"), self.line(getattr(n, name)))
            for name in ("who", "situation", "gap")
            if getattr(n, name).filled()
        ]
        out = _table(("", ""), rows)
        if n.consequences:
            out += ["", self.t("niche_follows"), ""]
            for i, c in enumerate(n.consequences, 1):
                where = "; ".join(x for x in (_join(c.points), self.source(c.mark, c.words)) if x)
                out.append(f"{i}. {_bare(c.text)} ({where}).")
        return out

    def people_table(self, people: Sequence[PersonRecord] | None = None) -> list[str]:
        rows = self.p.people if people is None else people
        if not rows:
            return []
        screens = {s.id: s.name for s in self.p.screens}
        body: list[list[str]] = []
        for name in (
            "who",
            "wants",
            "signs_in",
            "first_screen",
            "may_see",
            "may_change",
            "never_sees",
        ):
            cells = []
            for w in rows:
                if name == "first_screen":
                    cells.append(f"{w.first_screen} {screens.get(w.first_screen, '')}".strip())
                else:
                    cells.append(self.line(getattr(w, name)))
            if any(cells):
                body.append([self.t(f"person_{name}"), *cells])
        return _table(("", *(f"{w.id} {w.name}" for w in rows)), body)

    def feature(self, f: FeatureCard) -> list[str]:
        own = self.source(f.mark, f.words)
        added = t(self.lang, "view.added") if f.added else ""
        head = " · ".join(x for x in (self.people(f.people), _join(f.screens), own, added) if x)
        out = [f"**{f.id} {f.name}** · {head}"]
        body = [
            self.line(f.sentence, own),
            self.line(f.why, own) and f"{self.t('why')} {self.line(f.why, own)}",
        ]
        out.append(" ".join(_stop(x) for x in body if x))
        flow = [
            (self.t("starts"), self.line(f.starts, own)),
            (self.t("does"), self.line(f.does, own)),
            (self.t("follows"), self.line(f.follows, own)),
            (self.t("other_side"), self.line(f.other_side, own)),
        ]
        out.append(" ".join(f"{k} {_stop(v)}" for k, v in flow if v))
        rest = [
            (self.t("rules"), _join(f.rules)),
            (self.t("what_if"), self.many(f.what_if, own)),
            (self.t("not_part"), self.many(f.not_part, own)),
            (self.t("remembers"), _join(f.remembers)),
            (self.t("needs"), _join(f.needs)),
            (self.t("leads_to"), _join(f.leads_to)),
        ]
        out.append(" ".join(f"{k} {_stop(v)}" for k, v in rest if v))
        if f.done_when.filled():
            out.append(f"{self.t('done_when')} {_stop(self.line(f.done_when, own))}")
        return [x for x in out if x.strip()]

    def features(self) -> list[str]:
        out: list[str] = []
        for g in self.p.groups:
            mine = [f for f in self.p.features if f.group == g.id]
            if not mine:
                continue
            out += ["", f"### {g.name}"]
            for f in mine:
                out += ["", *self.feature(f)]
        placed = {g.id for g in self.p.groups}
        for f in self.p.features:
            if f.group not in placed:
                out += ["", *self.feature(f)]
        return out[1:]

    def left_out(self, rows: Sequence[NotIncluded] | None = None) -> list[str]:
        return _table(
            ("#", *(self.t(k) for k in ("what", "kind", "why_no", "instead", "falls_away"))),
            (
                (
                    n.id,
                    n.what,
                    f"**{t(self.lang, f'kind.{n.kind}')}**"
                    if n.kind == "refused"
                    else t(self.lang, f"kind.{n.kind}"),
                    f"{n.why} ({self.source(n.mark, n.words)})".strip(),
                    n.instead,
                    "; ".join(n.falls_away),
                )
                for n in (self.p.not_included if rows is None else rows)
            ),
        )

    def path(self, p: PathRecord) -> list[str]:
        own = self.source(p.mark, p.words)
        out = [
            f"**{p.id} {p.name}** ({self.people(p.people)}, {own}) · {' → '.join(p.screens)}",
            " ".join(
                f"{i}. {_stop(s.text)}{f' ({s.screen})' if s.screen else ''}"
                for i, s in enumerate(p.steps, 1)
            ),
        ]
        if p.what_if:
            out.append(f"{self.t('what_if')} {_stop(self.many(p.what_if, own))}")
        if p.done_when.filled():
            out.append(f"{self.t('done_when')} {_stop(self.line(p.done_when, own))}")
        return [x for x in out if x.strip()]

    def rules(self, rows: Sequence[RuleRecord] | None = None) -> list[str]:
        def text(r: RuleRecord) -> str:
            who = f" ({self.people(r.applies_to)})" if r.applies_to else ""
            return f"{r.text}{who}"

        return _table(
            ("#", *(self.t(k) for k in ("rule", "from_col", "counts_on"))),
            (
                (r.id, text(r), self.source(r.mark, r.words), _join([*r.features, *r.screens]))
                for r in (self.p.rules if rows is None else rows)
            ),
        )

    def messages(self, rows: Sequence[MessageRecord] | None = None) -> list[str]:
        mine = self.p.messages if rows is None else rows
        more = [k for k in ("channel", "if_refused") if any(getattr(m, k) for m in mine)]
        return _table(
            (
                "#",
                *(self.t(k) for k in ("when", "to", "text", "opens", "switch", "from_col", *more)),
            ),
            (
                (
                    m.id,
                    m.when,
                    m.to,
                    f'"{m.text}"' if m.text else "",
                    m.opens,
                    m.switch or self.t("always"),
                    self.source(m.mark, m.words),
                    *(getattr(m, k) for k in more),
                )
                for m in mine
            ),
        )

    def things(self, rows: Sequence[ThingRecord] | None = None) -> list[str]:
        things = self.p.things if rows is None else rows
        out = _table(
            ("#", *(self.t(k) for k in ("thing", "details", "how_many"))),
            ((x.id, x.name, "; ".join(x.details), self.line(x.how_many)) for x in things),
        )
        life = [(x, s) for x in things for s in x.states]
        if life:

            def cells(x: ThingRecord, s: LifeState) -> tuple[str, ...]:
                how = f"{s.how} (*{self.t(f'mark_{s.mark}')}*)" if s.mark != "said" else s.how
                others = "; ".join(y for y in (_bare(s.others), s.message) if y)
                return (x.name if s is x.states[0] else "", s.name, how, others)

            out += ["", self.t("life"), ""]
            out += _table(
                [self.t(k) for k in ("thing", "state", "how", "others")],
                (cells(x, s) for x, s in life),
            )
        return out

    def things_and_world(self) -> list[str]:
        out = self.things()
        if self.p.pretend_world.filled():
            out += ["", f"**{self.t('pretend')}** {_stop(self.line(self.p.pretend_world))}"]
        return out

    def outside(self) -> list[str]:
        out = _table(
            [self.t(k) for k in ("service", "used_for", "features_col", "in_preview")],
            (
                (f"{v.id} {v.name}", v.used_for, _join(v.features), v.in_preview)
                for v in self.p.services
            ),
        )
        if self.p.offline:
            out += [
                "",
                f"{self.t('offline')} {' '.join(_stop(self.line(x)) for x in self.p.offline)}",
            ]
        return out

    def look(self) -> list[str]:
        look = self.p.look

        def choice(c: LookChoice) -> str:
            words = f'"{c.own_words}"' if c.own_words else ""
            own_label = c.label.rstrip(
                "…."
            ).strip()  # a label cut from their words says nothing new
            label = "" if own_label and own_label in c.own_words else c.label
            what = ": ".join(x for x in (label, words) if x)
            if not what:
                return ""
            strength = f", {self.t('strength_' + c.strength)}" if c.mark == "said" else ""
            return f"{what} ({self.source(c.mark, c.words)}{strength})"

        rows = [
            (self.t(f"look_{name}"), choice(getattr(look, name)))
            for name in ("style", "colours", "main_screen", "liked_app")
        ]
        if look.palette is not None:
            colours = ", ".join(
                f"{self.t(f'colour_{r}')} {getattr(look.palette, r)}"
                for r in (*PALETTE_ROLES, *STATUS_ROLES)
                if getattr(look.palette, r)
            )
            rows.append((self.t("palette"), colours))
        rows += [
            (self.t(f"look_{name}"), self.line(getattr(look, name)))
            for name in ("first_sight", "letters", "tone", "pictures")
        ]
        rows.append((self.t("look_avoid"), self.many(look.avoid)))
        rows.append((self.t("effects"), "; ".join(look.effects)))
        rows.append((self.t("motion"), "; ".join(look.motion)))
        return _table(("", ""), [r for r in rows if r[1]])

    def screen(self, s: ScreenSheet) -> list[str]:
        own = self.source(s.mark, s.words)
        head = [
            self.t("main_place", n=s.main_place) if s.main_place else "",
            f"{self.t('from_screens')} {_join(s.comes_from)}" if s.comes_from else "",
            self.people(s.people),
            _join(s.features),
            _join(s.rules),
            own,
        ]
        out = [f"**{s.id} {s.name}** · {' · '.join(x for x in head if x)}"]
        if s.purpose.filled():
            out.append(_stop(self.line(s.purpose, own)))
        if s.shows:
            out.append(f"{self.t('shows')} {_stop(self.many(s.shows, own))}")
        if s.does:
            acts = []
            for a in s.does:
                then = ", ".join(x for x in (a.follows.rstrip(". "), a.to and f"→ {a.to}") if x)
                acts.append(f"{a.text.rstrip('.')}{f': {then}' if then else ''}")
            out.append(f"{self.t('can_do')} {_stop('; '.join(acts))}")
        if s.special:
            out.append(f"{self.t('special')} {_stop(self.many(s.special, own))}")
        states = [(n, getattr(s, n)) for n in ("loading", "empty", "error", "retry")]
        if said := " ".join(f"{self.t(f'state_{n}')} {_stop(v)}" for n, v in states if v):
            out.append(said)
        if p := s.picture:
            what = "; ".join(x for x in (p.subject.rstrip("."), p.mood, p.shape, p.source) if x)
            out.append(f"{self.t('picture')} {_stop(what)}")
        return out

    def screens(self) -> list[str]:
        out: list[str] = []
        places = sorted((s for s in self.p.screens if s.main_place), key=lambda s: s.main_place)
        if places:
            rows: dict[str, list[str]] = {}  # who has the same places at the bottom has one row
            for who in [w.id for w in self.p.people] or [""]:
                mine = [s for s in places if not s.people or not who or who in s.people]
                if mine:
                    row = ", ".join(f"**{s.name}** ({s.id})" for s in mine)
                    rows.setdefault(row, []).append(self.person.get(who, who))
            for row, whose in rows.items():
                name = f" ({', '.join(whose)})" if len(rows) > 1 else ""
                out.append(f"{self.t('main_places')}{name} {row}. ")
            out[-1] += self.t("shows_order")
        placed: set[str] = set()
        for g in self.p.groups:
            mine = [s for s in self.p.screens if s.group == g.id]
            if mine:
                out += ["", f"### {g.name}"]
            for s in mine:
                placed.add(s.id)
                out += ["", *self.screen(s)]
        for s in self.p.screens:
            if s.id not in placed:
                out += ["", *self.screen(s)]
        return out

    def guesses(self) -> list[str]:
        p = self.p
        out: list[str] = []
        if p.please_check:
            out += [f"**{self.t('please_check')}**", ""]
            for c in p.please_check:
                answers = "; ".join(
                    f"{a.text}{self.mark_of(a.id, c.answer, c.proposal)}" for a in c.answers
                )
                about = f" ({_join(c.about)})" if c.about else ""
                out.append(f"- {c.id} {c.question}{about} {c.why} {self.t('answers')} {answers}")
                if c.own_words:
                    out.append(f'  "{c.own_words}"')
            out.append("")
        if p.assumed:
            out += [f"**{self.t('assumed')}**", ""]
            ordered = [*(a for a in p.assumed if a.figure), *(a for a in p.assumed if not a.figure)]
            # what is only a rule of part 7 once more is named here, not told a second time
            texts = {r.id: r.text for r in p.rules}
            rules = [a for a in ordered if len(a.about) == 1 and texts.get(a.about[0]) == a.text]
            twice = {a.id for a in rules if a.state == "shown"}
            if twice:
                numbers = _join([r.id for r in p.rules if r.mark == "guess"])
                out.append(f"- {self.t('assumed_rules', numbers=numbers)}")
            for a in (a for a in ordered if a.id not in twice):
                about = f" ({_join(a.about)})" if a.about else ""
                state = f" *{self.t(f'assumed_{a.state}')}*" if a.state != "shown" else ""
                out.append(f"- {a.id} {_stop(a.text)}{about}{state}")
            out.append("")
        if p.open_points:
            out += [f"**{self.t('open')}**", ""]
            out += [
                f"- {o.id} {o.question}{f' ({_join(o.about)})' if o.about else ''} {o.stand_in}".rstrip()
                for o in p.open_points
            ]
            out.append("")
        if p.look_ups:
            out += [f"**{self.t('look_up')}**", ""]
            out += _table(
                ("#", *(self.t(k) for k in ("question", "helps", "here"))),
                ((x.id, x.question, _join(x.helps), x.here) for x in p.look_ups),
            )
        unsettled = [f for f in p.reading.left if f.serious] if p.reading else []
        if unsettled:
            out += ["", f"**{self.t('unsettled')}**", ""]
            out += [f"- {_stop(f.text)}" for f in unsettled]
        while out and not out[-1]:
            out.pop()
        return out

    def mark_of(self, answer: str, taken: str, proposal: str) -> str:
        if taken:
            return f" ({self.t('taken')})" if answer == taken else ""
        return f" ({self.t('proposal')})" if answer == proposal else ""

    def words(self) -> list[str]:
        return _table(
            ("#", *(self.t(k) for k in ("asked", "answer"))),
            (
                (
                    u.id,
                    u.asked or self.t(f"origin_{u.origin}"),
                    f'"{u.text}"' + (f" ({u.no_place})" if u.no_place else ""),
                )
                for u in self.p.words
            ),
        )

    def area_lines(self) -> list[str]:
        """The areas every app has that are not in this one, with the reason."""
        label = {a.id: a.name(self.lang) for a in areas()}
        gone = [a for a in self.p.areas if a.state != "in"]
        return [
            f"- {label.get(a.area, a.area)}: {self.t(f'area_{a.state}')}{f' ({a.reason})' if a.reason else ''}"
            for a in gone
        ]


def _bare(text: str) -> str:
    return text.strip().rstrip(".।")


def _stop(text: str) -> str:
    text = text.strip()
    return text if not text or text[-1] in ".!?।:" else f"{text}."


def print_package(package: Package) -> str:
    """The whole document."""
    pr = Printer(package)
    title = package.app.name.text or pr.t("no_name")
    out = [f"# {pr.t('title', name=title)}", "", f"> {pr.t('intro')}"]
    left_out = pr.left_out()
    if gone := pr.area_lines():
        left_out += ["", pr.t("areas_out"), "", *gone]
    paths: list[str] = []
    for p in package.paths:
        paths += ["", *pr.path(p)]
    parts = [
        pr.app(),
        pr.niche(),
        pr.people_table(),
        pr.features(),
        left_out,
        paths[1:],
        pr.rules(),
        pr.messages(),
        pr.things_and_world(),
        pr.outside(),
        pr.look(),
        pr.screens(),
        pr.guesses(),
        pr.words(),
    ]
    for n, body in enumerate(parts, 1):
        out += ["", f"## {n}. {pr.t(f'part_{n}')}", "", *(body or [pr.t("nothing")])]
    return "\n".join(out).rstrip() + "\n"


__all__ = ["Printer", "print_package"]
