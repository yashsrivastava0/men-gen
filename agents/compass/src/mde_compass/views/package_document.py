"""The complete package as one readable document (prompt 14, 3.6; the form of docs/frontend-engine/examples/agent-1).

``render_package`` prints the fourteen parts with short numbers (F04, S09, R07) and says on every line where it comes
from. Each fact stands in one place; everywhere else only its number. ``document_parts`` cuts the document into
pieces for the second reading, whose fields hold 20,000 characters each. Texts come from the string files, in the
language of the package. Pure functions."""

from __future__ import annotations

from collections.abc import Iterable

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.package import (
    APP_LINES,
    LOOK_LINES,
    NICHE_LINES,
    PERSON_LINES,
    AppPackage,
    FeatureCard,
    Line,
    LookPick,
    Mark,
    Marked,
    ScreenSheet,
    short_id,
)
from mde_compass.engine.package_links import ID_IN_TEXT, Links, links_of
from mde_compass.engine.package_wire import REVIEW_PARTS

MAX_PARTS = len(REVIEW_PARTS)
MAX_PART_CHARS = 19_000


class _Printer:
    """``short`` 1 leaves out why something was guessed and the marks of single lines that are only usual; ``short`` 2
    also the parts a reader of contradictions can do without (services, look, look-ups). Every rule, state, step, screen
    and sentence of the person stays."""

    def __init__(self, package: AppPackage, short: int = 0) -> None:
        self.p = package
        self.short = short
        self.at: Links = links_of(package)
        self.catalog = load_catalog()
        self.names = {r.id: r.name for r in (*package.people, *package.features, *package.screens)}
        self.out: list[str] = []

    # ------------------------------------------------------------------------------------------ small pieces
    def t(self, key: str, **values: object) -> str:
        return self.catalog.t(f"package.{key}", self.p.language, **values)

    def text(self, value: str) -> str:
        """A text on one line, its long ids printed short."""
        flat = " ".join(value.split())
        return ID_IN_TEXT.sub(lambda m: short_id(m.group(0)), flat)

    def ids(self, ids: Iterable[str]) -> str:
        return ", ".join(short_id(i) for i in ids)

    def people(self, ids: Iterable[str]) -> str:
        return ", ".join(self.text(self.names.get(i, short_id(i))) for i in ids)

    def source(self, item: Marked) -> str:
        """``U03, U05`` for what was said, else the mark, with the reason of a guess."""
        return self.mark(item.mark, item.words, item.reason)

    def mark(self, mark: Mark, words: Iterable[str], reason: str = "") -> str:
        if mark == "said":
            return self.ids(words) or "said"
        return f"{mark}: {self.text(reason)}" if reason and not self.short else mark

    def note(self, item: Marked, parent: Marked | None = None) -> str:
        """The mark behind a line, only when it says something else than the heading above it."""
        if parent is not None and (item.mark, item.words) == (parent.mark, parent.words):
            why = item.reason and not parent.reason and not self.short
            return f" ({self.text(item.reason)})" if why else ""
        if self.short and item.mark in ("usual", "guess"):
            return ""
        return f" ({self.source(item)})"

    def heading(self, part: int) -> None:
        self.out += ["", f"## {part}. {self.t(f'part.{part}')}", ""]

    def table(self, head: Iterable[str], body: Iterable[Iterable[str]]) -> None:
        lines = [[c.replace("|", "/") for c in row] for row in body]
        if not lines:
            self.out += [self.t("nothing"), ""]
            return
        names = [self.t(f"head.{h}") if h else "" for h in head]
        self.out.append("| " + " | ".join(names) + " |")
        self.out.append("|" + " --- |" * len(names))
        self.out += ["| " + " | ".join(row) + " |" for row in lines]
        self.out.append("")

    def lines(self, lines: Iterable[Line], order: Iterable[str]) -> list[list[str]]:
        rows: list[list[str]] = []
        at = {kind: n for n, kind in enumerate(order)}
        for line in sorted(lines, key=lambda x: at.get(x.kind, len(at))):
            if line.applies and line.text:
                rows.append(
                    [f"**{self.t(f'line.{line.kind}')}**", self.text(line.text), self.source(line)]
                )
        return rows

    def case(self, line: Line, parent: Marked | None = None) -> str:
        text = self.text(line.text).rstrip(".")
        head = f"{self.text(line.case)}: " if line.case else ""
        return f"{head}{text}{self.note(line, parent)}"

    # --------------------------------------------------------------------------------------------- the parts
    def render(self) -> str:
        p = self.p
        name = self.text(p.app.name) or self.t("no_name")
        self.out = [f"# {self.t('title', name=name)}", "", self.t("legend"), "", self.t("letters")]
        self.app()
        self.niche()
        self.persons()
        self.features()
        self.not_included()
        self.paths()
        self.rules()
        self.messages()
        self.things()
        if self.short < 2:
            self.services()
            self.look()
        self.screens()
        self.open_points()
        self.words()
        return "\n".join(self.out).strip() + "\n"

    def app(self) -> None:
        p = self.p
        self.heading(1)
        rows = self.lines(p.app.lines, APP_LINES)
        if p.app.name:
            source = self.mark(p.app.name_mark, p.app.name_words)
            rows.insert(0, [f"**{self.t('line.name')}**", self.text(p.app.name), source])
        size = self.t(
            "size.text",
            features=p.size.features,
            screens=p.size.screens,
            band=self.t(f"size.{p.size.band}"),
        )
        rows.append([f"**{self.t('line.size')}**", size, ""])
        self.table(("", "what", "from"), rows)

    def niche(self) -> None:
        self.heading(2)
        self.table(("", "what", "from"), self.lines(self.p.niche.lines, NICHE_LINES))
        if self.p.niche.follows:
            self.out += [self.t("what_follows"), ""]
            for n, c in enumerate(self.p.niche.follows, 1):
                where = f": {self.ids(c.features)}" if c.features else ""
                self.out.append(f"{n}. {self.text(c.text).rstrip('.')}{where} ({self.source(c)})")
            self.out.append("")

    def persons(self) -> None:
        self.heading(3)
        for person in self.p.people:
            self.out += [
                f"**{short_id(person.id)} {self.text(person.name)}** · {self.source(person)}",
                "",
            ]
            rows = self.lines(person.lines, PERSON_LINES)
            if person.first_screen:
                first = short_id(person.first_screen)
                rows.append([f"**{self.t('line.first_screen')}**", first, ""])
            self.table(("", "what", "from"), rows)

    def features(self) -> None:
        self.heading(4)
        groups = package_groups().ids
        for group in [*groups, *sorted({f.group for f in self.p.features} - set(groups))]:
            answer = next((g for g in self.p.groups if g.group == group), None)
            cards = [f for f in self.p.features if f.group == group]
            if not cards and answer is None:
                continue
            title = self.t(f"group.{group}") if group in groups else self.t("group.other")
            self.out += [f"### {title}", ""]
            why = self.text(answer.reason) if answer is not None else ""
            if answer is not None and (answer.answer != "in" or (why and not cards)):
                state = "" if answer.answer == "in" else self.t(f"answer.{answer.answer}")
                source = self.ids(answer.words) if answer.mark == "said" else answer.mark
                self.out += [": ".join(x for x in (state, why) if x) + f" ({source})", ""]
            for card in cards:
                self.feature(card)

    def feature(self, f: FeatureCard) -> None:
        screens = self.ids(self.at.screens_of_feature.get(f.id, []))
        head = [f"**{short_id(f.id)} {self.text(f.name)}**", self.people(f.people), screens]
        self.out.append(" · ".join([x for x in head if x] + [self.source(f)]))
        said: list[str] = []

        def of(kind: str) -> list[Line]:
            return [x for x in f.lines if x.kind == kind and x.applies and x.text]

        for line in of("sentence"):
            said.append(_stop(f"{self.text(line.text).rstrip('.')}{self.note(line, f)}"))
        for kind in ("why", "starts", "sees", "does", "steps", "follows", "other_side"):
            found = of(kind)
            if found:
                body = "; ".join(self.case(x, f) for x in found)
                said.append(_stop(f"{self.t(f'line.{kind}')}: {body}"))
        for kind, ids in (
            ("rules", self.at.rules_of_feature.get(f.id, [])),
            ("messages", self.at.messages_of_feature.get(f.id, [])),
            ("remembers", self.at.things_of_feature.get(f.id, [])),
            ("needs", f.needs),
            ("leads_to", f.leads_to),
        ):
            if ids:
                said.append(f"{self.t(f'line.{kind}')}: {self.ids(ids)}.")
        for kind in ("what_if", "not_part", "done_when"):
            found = of(kind)
            if found:
                body = "; ".join(self.case(x, f) for x in found)
                said.append(_stop(f"{self.t(f'line.{kind}')}: {body}"))
        self.out += [" ".join(said), ""]

    def not_included(self) -> None:
        self.heading(5)
        rows: list[list[str]] = []
        for n in self.p.not_included:
            why = f"“{self.text(n.quote)}”" if n.quote else self.text(n.reason)
            if not why and n.mark == "said":
                why = self.t("kind.put_off" if n.kind == "later" else "kind.ticked")
            source = f" ({self.ids(n.words)})" if n.words else ""
            falls = "; ".join(self.text(x) for x in n.falls_away)
            rows.append(
                [
                    f"{short_id(n.id)} {self.text(n.what)}",
                    self.t(f"kind.{n.kind}"),
                    f"{why}{source}",
                    self.text(n.instead),
                    falls,
                ]
            )
        self.table(("what", "kind", "why", "instead", "falls_away"), rows)

    def paths(self) -> None:
        self.heading(6)
        for path in self.p.paths:
            tour = " → ".join(short_id(s.screen) for s in path.steps)
            who = f" ({self.people(path.people)})" if path.people else ""
            self.out.append(
                f"**{short_id(path.id)} {self.text(path.name)}**{who} · {self.ids(path.features)}"
                f" · {tour} · {self.source(path)}"
            )
            for n, step in enumerate(path.steps, 1):
                self.out.append(f"{n}. {short_id(step.screen)}: {self.text(step.action)}")
            for kind in ("what_if", "done_when"):
                found = [x for x in path.lines if x.kind == kind and x.applies and x.text]
                if found:
                    body = "; ".join(self.case(x, path) for x in found)
                    self.out += ["", _stop(f"{self.t(f'line.{kind}')}: {body}")]
            self.out.append("")

    def rules(self) -> None:
        self.heading(7)
        rows: list[list[str]] = []
        for r in self.p.rules:
            text = self.text(r.text)
            if r.exceptions:
                text = f"{text} {self.t('line.exceptions')}: {self.text(r.exceptions)}"
            where = self.ids([*r.features, *r.screens])
            rows.append([short_id(r.id), text, self.source(r), where])
        self.table(("", "rule", "from", "counts_on"), rows)

    def messages(self) -> None:
        self.heading(8)
        rows: list[list[str]] = []
        for m in self.p.messages:
            rows.append(
                [
                    short_id(m.id),
                    f"{self.text(m.when)} ({self.ids(m.features)})",
                    self.text(m.to_whom) or self.people(m.to),
                    self.text(m.text),
                    short_id(m.opens) if m.opens else "",
                    self.text(m.switch) or self.t("always_comes"),
                    self.source(m),
                ]
            )
        self.table(("", "when", "to", "text", "opens", "switch", "from"), rows)

    def things(self) -> None:
        self.heading(9)
        rows: list[list[str]] = []
        for t in self.p.things:
            many = f"{self.text(t.how_many)} ({t.how_many_mark})" if t.how_many else ""
            details = ", ".join(self.text(d) for d in t.details)
            used = self.ids(t.features)
            name = f"{short_id(t.id)} {self.text(t.name)}"
            rows.append([name, details, many, used, self.source(t)])
        self.table(("thing", "details", "how_many", "counts_on", "from"), rows)
        lives: list[list[str]] = []
        for t in self.p.things:
            for s in t.states:
                message = short_id(s.message) if s.message else ""
                note = self.note(s, t)
                state = f"{self.text(s.name)}{note}"
                lives.append(
                    [
                        short_id(t.id),
                        state,
                        self.text(s.how),
                        self.text(s.others),
                        self.text(s.then),
                        message,
                    ]
                )
        if lives:
            self.out += [self.t("life"), ""]
            self.table(("thing", "state", "how", "others", "then", "message"), lives)

    def services(self) -> None:
        self.heading(10)
        self.table(
            ("service", "used_for", "preview", "counts_on", "from"),
            (
                [
                    self.text(s.name),
                    self.text(s.used_for),
                    self.text(s.preview),
                    self.ids(s.features),
                    self.source(s),
                ]
                for s in self.p.services
            ),
        )
        if self.p.offline:
            body = "; ".join(self.case(x) for x in self.p.offline if x.applies and x.text)
            self.out += [_stop(f"**{self.t('line.offline')}:** {body}"), ""]

    def pick(self, label: str, pick: LookPick, more: str = "") -> None:
        if not (pick.name or pick.description):
            return
        text = ": ".join(self.text(x) for x in (pick.name, pick.description) if x)
        rule = f", {self.t('line.rule_pick')}" if pick.strength == "rule" else ""
        line = f"**{self.t(f'line.{label}')}:** {text}{more} ({self.source(pick)}{rule})."
        if pick.not_chosen:
            others = ", ".join(self.text(x) for x in pick.not_chosen)
            line += f" {self.t('line.not_chosen')}: {others}."
        self.out += [line, ""]

    def look(self) -> None:
        look = self.p.look
        self.heading(11)
        self.pick("style", look.style)
        colours = ""
        if look.palette is not None:
            roles = [
                f"{self.t(f'palette.{name}')} {value}"
                for name, value in look.palette.model_dump().items()
                if name != "name"
            ]
            colours = f". {self.text(look.palette.name)}: {', '.join(roles)}"
        self.pick("colours", look.colours, colours)
        self.pick("main_screen", look.main_screen)
        self.pick("liked_app", look.liked_app)
        for label, body, source in self.lines(look.lines, LOOK_LINES):
            self.out += [f"{label}: {body} ({source})", ""]

    def screens(self) -> None:
        self.heading(12)
        self.bottom_rows()
        groups = package_groups().ids
        for group in [*groups, *sorted({s.group for s in self.p.screens} - set(groups))]:
            sheets = [s for s in self.p.screens if s.group == group]
            if sheets:
                title = self.t(f"group.{group}") if group in groups else self.t("group.other")
                self.out += [f"### {title}", ""]
            for sheet in sheets:
                self.screen(sheet)

    def bottom_rows(self) -> None:
        """The bottom row once when everybody has the same, else one line for each kind of person."""
        same: dict[tuple[str, ...], list[str]] = {}
        for person in self.p.people:
            same.setdefault(tuple(self.at.row_of.get(person.id, [])), []).append(person.id)
        for row, people in same.items():
            head = self.t("line.main_places")
            if len(same) > 1:
                head = self.t("line.main_places_for", people=self.people(people))
            if row:
                body = ", ".join(f"{short_id(i)} {self.text(self.names[i])}" for i in row)
                self.out += [f"{head}: {body}.", ""]

    def main_place(self, s: ScreenSheet) -> list[str]:
        """Its place at the bottom, for each kind of person who has it there when it is not the same for all."""
        at = {p: row.index(s.id) + 1 for p, row in self.at.row_of.items() if s.id in row}
        if set(at) == set(s.people) and len(set(at.values())) == 1:
            return [self.t("line.main_place", n=next(iter(at.values())))]
        who = {n: [p for p in at if at[p] == n] for n in sorted(set(at.values()))}
        return [self.t("line.main_place_for", n=n, people=self.people(p)) for n, p in who.items()]

    def screen(self, s: ScreenSheet) -> None:
        ways = self.main_place(s)
        if s.start:
            ways.append(f"{self.t('line.start')} {self.text(s.start)}")
        came = [w.id for w in self.at.ways_to.get(s.id, []) if w.kind in ("screen", "message")]
        if came:
            ways.append(f"{self.t('line.from')} {self.ids(dict.fromkeys(came))}")
        head = [f"**{short_id(s.id)} {self.text(s.name)}**", self.people(s.people), *ways]
        head += [self.ids(s.features), self.ids(self.at.rules_of_screen.get(s.id, []))]
        self.out.append(" · ".join([x for x in head if x] + [self.source(s)]))
        said: list[str] = []
        for kind in ("purpose", "shows", "action", "special"):
            found: list[str] = []
            for line in s.lines:
                if line.kind != kind or not line.applies or not line.text:
                    continue
                to = (
                    f" → {f' {self.t("line.or")} '.join(map(short_id, line.leads))}"
                    if line.to
                    else ""
                )
                head_text = f"{self.text(line.case)}: " if line.case else ""
                text = self.text(line.text).rstrip(".")
                found.append(f"{head_text}{text}{to}{self.note(line, s)}")
            if found:
                said.append(_stop(f"{self.t(f'line.{kind}')}: {'; '.join(found)}"))
        self.out += [" ".join(said), ""]

    def open_points(self) -> None:
        self.heading(13)
        rows: list[list[str]] = []
        for o in self.p.open_points:
            answers = " / ".join(self.text(x.text) for x in o.options)
            question = self.text(o.question) + (f" ({answers})" if answers else "")
            safe = self.text(o.safe)
            if o.answer:
                safe = f"{self.t('decided')}: {self.text(o.answer)}"
            rows.append([short_id(o.id), question, safe, self.ids(o.targets)])
        self.table(("", "question", "safe", "counts_on"), rows)
        if self.p.look_ups and self.short < 2:
            self.table(
                ("", "question", "helps"),
                [
                    [short_id(q.id), self.text(q.question), self.ids(q.helps)]
                    for q in self.p.look_ups
                ],
            )

    def words(self) -> None:
        self.heading(14)
        rows = [
            [
                short_id(w.id),
                self.text(w.asked) or self.t("first_message"),
                " ".join(w.answer.split()),
            ]
            for w in self.p.user_words
        ]
        self.table(("", "asked", "answer"), rows)


def _stop(text: str) -> str:
    """The end of a sentence, unless it has one: "What do I bake?" gets no full stop."""
    return text if text.rstrip()[-1:] in "?!।.…" else f"{text}."


def render_package(package: AppPackage, *, short: int = 0) -> str:
    """The fourteen parts as markdown, in the language of the package. ``short`` 1 or 2 is for the second reader of a
    large package (see ``_Printer``); people always get the whole one."""
    return _Printer(package, short).render()


def _pieces(blocks: Iterable[str], limit: int) -> list[str]:
    """The blocks put together, in order, into pieces of at most ``limit`` characters. A block that is too long is cut
    at a line, and a line that is too long is cut where the limit is."""
    small: list[str] = []
    for block in blocks:
        if len(block) <= limit:
            small.append(block)
            continue
        part = ""
        for line in block.split("\n"):
            while len(line) > limit:
                small += [part, line[:limit]] if part else [line[:limit]]
                part, line = "", line[limit:]
            if part and len(part) + 1 + len(line) > limit:
                small.append(part)
                part = line
            else:
                part = f"{part}\n{line}" if part else line
        small += [part] if part else []
    out: list[str] = []
    for block in small:
        if out and len(out[-1]) + 2 + len(block) <= limit:
            out[-1] = f"{out[-1]}\n\n{block}"
        else:
            out.append(block)
    return out


def document_parts(package: AppPackage) -> list[str]:
    """The printed document for the second reading, whole, in pieces of at most 19,000 characters. Only one that is
    longer than all fields together (far more than sixty screens) is printed shorter first; if that is not enough, the
    last screens go and a sentence says so (``was_cut``)."""
    pieces: list[str] = []
    text = ""
    for short in (0, 1, 2):
        text = render_package(package, short=short)
        pieces = _pieces(text.strip().split("\n\n"), MAX_PART_CHARS)
        if len(pieces) <= MAX_PARTS:
            return pieces
    t = load_catalog().t
    screens, after = (f"## {n}. {t(f'package.part.{n}', package.language)}" for n in (12, 13))
    head, _, rest = text.partition(screens)
    sheets, _, tail = rest.partition(after)
    note = t("package.cut", package.language)
    blocks = sheets.strip().split("\n\n")
    front = [*head.strip().split("\n\n"), screens]
    back = [note, *f"{after}{tail}".strip().split("\n\n")]
    while blocks:
        blocks = blocks[: len(blocks) * 9 // 10]
        pieces = _pieces([*front, *blocks, *back], MAX_PART_CHARS)
        if len(pieces) <= MAX_PARTS:
            break
    return pieces[:MAX_PARTS]


def was_cut(package: AppPackage, parts: list[str]) -> bool:
    note = load_catalog().t("package.cut", package.language)
    return any(note in part for part in parts)


__all__ = [
    "MAX_PARTS",
    "MAX_PART_CHARS",
    "document_parts",
    "render_package",
    "was_cut",
]
