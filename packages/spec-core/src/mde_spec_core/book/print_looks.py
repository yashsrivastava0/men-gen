"""``looks/``: the free half. The character, up to three looks with their tokens, the patterns, the components, the layouts
of every screen with one drawing each, and the research sheets they refer to. After the second yes only the chosen look."""

from __future__ import annotations

import json
import re
from collections.abc import Collection
from typing import Any

from .book import Book
from .checks_base import strings
from .drawing import draw_layout
from .looks import Look
from .print_common import bullets, clean, doc, ended, joined, pairs, section, table, tag
from .screens import Layout, ScreenLooks

LEVELS = (
    "**Free.** Use it, change it or do better, as long as the fixed half (`works/`) holds. "
    "Choose once and then keep it everywhere."
)


def chosen_number(book: Book) -> int:
    """The look of the drawings: the chosen one, else the recommended one, else the first."""
    if book.meta.chosen_look:
        return book.meta.chosen_look
    ordered = sorted(book.looks, key=lambda x: (not x.recommended, x.number))
    return ordered[0].number if ordered else 0


def printed_looks(book: Book) -> list[Look]:
    """Before the second yes all of them; after it only the chosen one."""
    chosen = book.meta.chosen_look
    return sorted(
        (x for x in book.looks if not chosen or x.number == chosen), key=lambda x: x.number
    )


def look_of(book: Book, number: int) -> Look | None:
    return next((x for x in book.looks if x.number == number), None)


def letter(layout: Layout) -> str:
    return layout.id.rpartition(".")[2]


def drawing_name(screen: str, layout: Layout) -> str:
    return f"{screen}.{letter(layout)}.svg"


def character_md(book: Book) -> str:
    c = book.character
    answers = [(a.question, a.answer, a.pulls_towards, tag(a)) for a in c.answers]
    ideas = [
        (i.name, i.idea, i.shows_in)
        for i in book.ideas
        if i.kept
    ]  # fmt: skip
    return doc(
        "Character of this app",
        [clean(c.in_short), ""] if c.in_short else [],
        section("Questions and where they pull", table(("Question", "Answer", "Pulls towards", "Origin"), answers)),
        section("The world of this app", bullets(map(clean, c.world))),
        section("Must hold in every look (the person typed it)", bullets(map(clean, c.must_hold))),
        section("Must not be in any look", bullets(map(clean, c.must_not))),
        section("Ideas the looks grew from", table(("Name", "Idea", "What one sees first"), ideas)),
    )  # fmt: skip


GROWTH = (
    "",
    "With the largest letters set on the phone, body, label and small grow to twice their size; display, title, heading "
    "and number by about a third, or a long word no longer fits into a line, but never below the grown body: what is "
    "largest stays largest.",
    "",
    "Every number, price, code and clock time is set with `fontVariant: ['lining-nums', 'tabular-nums']`: many typefaces "
    "otherwise draw digits that stand higher and lower, or that change their width while they count.",
)


def _colours(uses: list[Any]) -> list[str]:
    return table(
        ("Role", "Light", "Dark", "Used for", "Named by the person"),
        [
            (u.role, u.light, u.dark, u.used_for, "S: exact in light" if u.said else "")
            for u in uses
        ],
    )


def look_md(book: Book, look: Look) -> str:
    fonts: list[str] = []
    for i, pair in enumerate(look.fonts):
        rows = [(u.role, u.family, u.points, u.weight, u.line_height, u.note) for u in pair.uses]
        fonts += section(
            f"Pair {i + 1}: {clean(pair.name)}" + (" (recommended)" if i == 0 else ""),
            [*([clean(pair.why), ""] if pair.why else []),
             *table(("Role", "Family", "Points", "Weight", "Line height", "Note"), rows)],
            3,
        )  # fmt: skip
    motion = [(m.what, m.why, m.how_fast, m.without_motion) for m in look.motion]
    parts = [(x.component, x.looks, x.states) for x in look.parts]
    own = [(c.name, c.light, c.dark, c.letters_light, c.letters_dark, c.used_for) for c in look.own_colours]  # fmt: skip
    spoilers = [(x.would_spoil, x.better) for x in look.spoilers]
    head = pairs(
        [
            ("Idea", look.idea),
            ("The main screen in it", look.first_sight),
            ("To mend while building", look.mend),
            ("Against what the person chose", look.relation.replace("_", " ")),
            ("Recommended", "yes" if look.recommended else ""),
            ("Chosen", "yes" if book.meta.chosen_look == look.number else ""),
            ("Tokens", f"`look-{look.number}.tokens.json`"),
        ]
    )
    rest = pairs(
        [
            ("Shapes", look.shapes),
            ("Corner radius", f"{look.corner_points} points"),
            ("Spacing", f"{look.spacing} (usual edge {look.spacing_points} points)" if look.spacing else ""),
            ("Depth", look.depth),
            ("Icons", look.icons),
            ("Pictures", look.pictures),
            ("Touch feedback", look.touch_feedback),
            ("Sound", look.sound),
            ("Patterns it recommends", joined(look.patterns)),
        ]
    )  # fmt: skip
    return doc(
        f"Look {look.number}: {clean(look.name)}",
        [LEVELS, "", *head, ""],
        section("Colours by role", [*_colours(look.colours), *(["", clean(look.shares)] if look.shares else [])]),
        section(
            f"The tested other colours{': ' + clean(look.other_name) if look.other_name else ''}",
            _colours(look.other_colours),
        ),
        section(
            "Colours only this look has",
            table(("Name", "Light", "Dark", "Letters on it, light", "Letters on it, dark", "Used for"), own),
        ),
        section("Typefaces", [*fonts, *GROWTH] if fonts else []),
        section("Shapes, depth, touch", rest),
        section("Motion", table(("What moves", "Why", "How fast", "With motion switched off"), motion)),
        section("The main components in this look", table(("Component", "Looks", "States"), parts)),
        section("Three things that would spoil it", table(("Would spoil it", "Better"), spoilers)),
    )  # fmt: skip


def look_use_md(book: Book, look: Look, components: Collection[str]) -> str:
    """The look for whoever builds one screen: the theme with its colours, typefaces and measures exists already, so this
    says what each of them is for, how the components of this screen look, and what would spoil it."""
    letters = [(u.role, u.points, u.note) for pair in look.fonts[:1] for u in pair.uses]
    parts = [
        (x.component, x.looks, x.states)
        for x in look.parts
        if set(re.findall(r"\w+", x.component)) & set(components)
    ]
    return doc(
        f"Look {look.number}: {clean(look.name)} (for one screen; the whole look is in `look-{look.number}.md`)",
        pairs([("Idea", look.idea), ("Shares", look.shares)]),
        [""],
        section(
            "Colours by role",
            table(("Role", "Used for"), [(u.role, u.used_for) for u in look.colours]),
        ),
        section(
            "Colours only this look has",
            table(("Name", "Used for"), [(c.name, c.used_for) for c in look.own_colours]),
        ),
        section("Letters by role", [*table(("Role", "Points", "Note"), letters), *GROWTH]),
        section(
            "Shapes, depth, touch",
            pairs(
                [
                    ("Shapes", look.shapes),
                    ("Spacing", look.spacing),
                    ("Depth", look.depth),
                    ("Icons", look.icons),
                    ("Touch feedback", look.touch_feedback),
                ]
            ),
        ),
        section(
            "Motion",
            table(
                ("What moves", "How fast", "With motion switched off"),
                [(m.what, m.how_fast, m.without_motion) for m in look.motion],
            ),
        ),
        section("Components of this screen", table(("Component", "Looks", "States"), parts)),
        section(
            "What would spoil it",
            table(("Would spoil it", "Better"), [(x.would_spoil, x.better) for x in look.spoilers]),
        ),
    )


def patterns_use_md(book: Book) -> str:
    """The chosen kinds only, without what speaks for or against them: they are chosen."""
    return doc(
        "Patterns, as chosen for the whole app",
        [f"- **{p.topic.replace('_', ' ')}**, {p.id} {clean(p.name)}: {clean(p.how)}" for p in book.patterns],
    )  # fmt: skip


def _token(name: str) -> str:
    return re.sub(r"\W+", "_", name.strip().lower()).strip("_") or "colour"


def look_tokens(look: Look) -> str:
    """Design tokens (DTCG): colours light and dark by role, the typefaces of both pairs, corner and edge."""
    colour = {
        mode: {u.role: {"$type": "color", "$value": getattr(u, mode)} for u in look.colours}
        for mode in ("light", "dark")
    }
    fonts = {
        f"pair_{i}": {
            u.role: {
                "$type": "typography",
                "$value": {
                    "fontFamily": u.family,
                    "fontSize": {"value": u.points, "unit": "px"},
                    "fontWeight": u.weight,
                    "lineHeight": u.line_height,
                },
            }
            for u in pair.uses
        }
        for i, pair in enumerate(look.fonts, 1)
    }
    size = lambda v: {"$type": "dimension", "$value": {"value": v, "unit": "px"}}  # noqa: E731
    for mode, uses in colour.items():
        own = {_token(c.name): {"$type": "color", "$value": getattr(c, mode), "$description": c.used_for} for c in look.own_colours}  # fmt: skip
        if own:
            uses["own"] = own
    data = {
        "color": colour,
        "typography": fonts,
        "radius": {"corner": size(look.corner_points)},
        "space": {"edge": size(look.spacing_points)},
    }
    return json.dumps(data, ensure_ascii=False, indent=1) + "\n"


def patterns_md(book: Book) -> str:
    out: list[str] = []
    for topic in dict.fromkeys(p.topic for p in book.patterns):
        options = []
        for p in book.patterns:
            if p.topic != topic:
                continue
            looks = joined(p.for_looks)
            options += section(
                f"{p.id} {clean(p.name)}",
                [
                    clean(p.how),
                    "",
                    *pairs(
                        [
                            ("Good when", p.good_when),
                            ("Weak when", p.weak_when),
                            ("Recommended by look", looks),
                        ]
                    ),
                ],
                3,
            )
        out += section(topic.replace("_", " ").capitalize(), options)
    return doc(
        "Patterns for the whole app",
        ["Choose one per topic before the first screen, write it into `build/chosen.json`, keep it.", ""]
        if out else [],
        out,
    )  # fmt: skip


def components_md(book: Book) -> str:
    rows = [
        (c.id, f"`{c.name}`", c.job, c.holds, joined(c.states), c.reader, joined(c.used_on))
        for c in book.components
    ]
    return doc(
        "Components",
        table(("Id", "Name", "Job", "Holds", "States", "A screen reader says", "Used on"), rows),
    )


LONG_WORDS = (
    48  # characters; a longer sentence that stands on the sheet too is only begun in a layout
)


def _said(book: Book, screen: str) -> str:
    """Everything the sheet says, to look a sentence up in."""
    works = next((w for w in book.works if w.id == screen), None)
    return " ".join(strings(works.model_dump())).casefold() if works else ""


def _begun(content: str, said: str) -> str:
    """The words of one place. The programmer reads the sheet beside it: a sentence that stands there in full is begun
    here, enough to know it by. The drawing shows it whole."""
    out = []
    for words in content.split(";"):
        inner = words.strip().strip('“”"')
        known = len(inner) > LONG_WORDS and inner.casefold() in said
        out.append(f" “{' '.join(inner.split()[:4])} …”" if known else words)
    return ";".join(out).strip()


def components_use_md(book: Book) -> str:
    """The components for whoever builds one screen: they exist already, and what each holds here stands in the layouts."""
    return doc(
        "Components of this screen",
        [f"- `{c.name}`: {clean(c.job)}" + (f" States: {ended(joined(c.states))}" if c.states else "")
         + (f" A screen reader says: {ended(c.reader)}" if c.reader else "") for c in book.components],
    )  # fmt: skip


def _layout(book: Book, screen: str, x: Layout) -> list[str]:
    said = _said(book, screen)
    zones: list[str] = []
    for z in x.zones:
        rows = [
            (
                p.part.removeprefix(f"{screen}.") or "(only looks)",
                p.component,
                p.place,
                p.only_when,
                f"{p.width_percent}%" if p.width_percent else "",
                p.height_points or "",
                p.text_role,
                p.colour_role,
                _begun(p.content, said),
                p.touch,
            )
            for p in z.parts
        ]
        stays = ", stays" if z.stays else ", scrolls"
        where = "Below the first view:" if z.below else f"{z.from_percent} to {z.to_percent}%"
        zones += [
            f"**{where} {clean(z.name)}{stays}**",
            "",
            *table(
                ("Part", "Component", "Place", "Only when", "Width", "Height pt", "Text role", "Colour role",
                 "Content", "On touch"),
                rows,
            ),
            "",
        ]  # fmt: skip
    sheet = x.takes_from and any(r.number == screen for r in book.research)
    body = [
        clean(x.idea),
        "",
        *pairs(
            [
                ("Drawing", f"`{drawing_name(screen, x)}`" + ("" if x.zones else " (no zones yet)")),
                ("Leads", x.leads),
                ("Grouped", x.grouping),
                ("Main action", x.action_place),
                ("Open or folded", x.open_or_folded),
                ("Takes from research", joined(x.takes_from)
                 + (f" (their sheet: `../research/{screen}.md`)" if sheet else "")),
                ("Not taken", x.not_taken),
            ]
        ),
        "",
        *zones,
        *pairs(
            [
                ("Bar", x.bar),
                ("Under the thumb", x.thumb),
                ("Opens", x.opens),
                ("Small phone", x.small_phone),
                ("Large text", x.large_text),
                ("To mend while building", x.mend),
                ("Good when", x.good_when),
                ("Weak when", x.weak_when),
                ("Remembered for", x.remembered_for),
                ("Only a phone can do", x.only_a_phone),
            ]
        ),
        "",
        *table(("Motion", "Why", "With motion switched off"),
               [(m.what, m.why, m.without_motion) for m in x.moves]),
        "",
        *table(("Moment", "Looks"), [(m.moment, m.looks) for m in x.moments]),
    ]  # fmt: skip
    return section(
        f"Layout {letter(x)}: {clean(x.name)}",
        body,
    )


def layouts_md(book: Book, s: ScreenLooks, only: Collection[str] = ()) -> str:
    """The free half of a screen. ``only``: these layouts in full, the others by their idea."""
    brief = next((b for b in book.briefs if b.id == s.id), None)
    offered = [
        f"- {clean(f.text)} {tag(f)}" for f in (brief.forms if brief else []) if f.origin != "said"
    ]
    touches = [
        f"- **{t.id}** {clean(t.idea)}"
        + (f" Without it: {clean(t.without)}." if t.without else "")
        + (f" Needs: {clean(t.needs)}." if t.needs else "")
        for t in s.touches
    ]
    return doc(
        f"{s.id} {clean(brief.name) if brief else ''}: how it can look",
        [LEVELS, "", *pairs([("The person came for", s.came_for)]), ""],
        section("The same in every layout", bullets(map(clean, s.same_in_all))),
        [x for layout in s.layouts if not only or letter(layout) in only for x in _layout(book, s.id, layout)],
        section(
            "Other ways to arrange it, told in short",
            [
                f"- **{clean(x.name)}** {clean(x.idea)} Leads: {ended(x.leads)} Grouped: {ended(x.grouping)}"
                for x in s.layouts
                if only and letter(x) not in only
            ],
        ),
        section("Special touches, free to ignore", touches),
        section("How the package described it (one offer among others)", offered),
        section("What the judge still minds", bullets(clean(f.text) for f in book.flags if f.code == "judge" and f.where.startswith(f"{s.id}."))),
    )  # fmt: skip


def drawings(book: Book, s: ScreenLooks) -> dict[str, str]:
    look = look_of(book, chosen_number(book))
    return {
        f"looks/screens/{drawing_name(s.id, x)}": draw_layout(book, s.id, x, look)
        for x in s.layouts
    }


def research_files(book: Book) -> dict[str, str]:
    return {
        f"looks/research/{r.number}.md": r.text if r.text.endswith("\n") else r.text + "\n"
        for r in book.research
        if r.text
    }
