"""Layout references and our own layouts: zones from top to bottom with their share of the height as bold leads."""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.print_md import LAYOUT_MARKS, block, esc, ids, mark
from mde_research_agent.domain.book import LayoutReference, OurLayout, Part, Touch, Zone

NOTHING_FOR_US = "nothing for us (not described, or something our app leaves out)"


def _part(p: Part) -> str:
    bits = [esc(p.what), esc(p.place)]
    bits += [esc(x) for x in (p.size, p.shape) if x]
    if p.content:
        bits.append(f"holds: {esc(p.content)}")
    return ", ".join(b for b in bits if b)


def zones(rows: Sequence[Zone]) -> list[str]:
    return [
        f"- **{esc(z.name)}, {z.from_pct} to {z.to_pct}% of the height:** "
        + ("; ".join(_part(p) for p in z.holds) or NOTHING_FOR_US)
        + "."
        for z in rows
    ]


def _touches(rows: Sequence[Touch]) -> list[str]:
    return [f"- On {esc(t.on)}: {esc(t.follows)}" for t in rows]


def _facts(pairs: Sequence[tuple[str, str]]) -> list[str]:
    return [f"**{name}:** {esc(value)}  " for name, value in pairs if value]


def reference(y: LayoutReference, app_name: str) -> list[str]:
    """One reference, so exact that somebody could draw the screen."""
    title = ", ".join(
        x for x in (esc(app_name), esc(y.screen), LAYOUT_MARKS[y.mark], y.seen_on) if x
    )
    head = [f"#### {esc(y.id)} {title}", ""]
    about = [f"Helps {ids(y.helps)}." if y.helps else ""]
    about.append(f"Read on page {esc(y.source)}." if y.source else "")
    about.append(f"Finds: {ids(y.finds)}." if y.finds else "")
    if y.mark == "basic":
        about.append("Our own thinking, not a screen of any app.")
    return [
        *head,
        " ".join(a for a in about if a),
        "",
        esc(y.in_short),
        "",
        *zones(y.zones),
        "",
        *_facts([("Fixed", y.fixed), ("Scrolls", y.scrolls), ("Above what", y.layers)]),
        *([""] if y.fixed or y.scrolls or y.layers else []),
        *block("After a touch", "", _touches(y.touches)),
        *block("Colours", "", [f"- {esc(c.role)}: {esc(c.colour)}" for c in y.colours]),
        *_facts([("Text sizes", y.letters), ("Density", y.density)]),
        *([""] if y.letters or y.density else []),
        *block("States", "", [f"- {esc(s)}" for s in y.states]),
        *block("Good", "", [f"- {esc(s)}" for s in y.good]),
        *block("Not to take", "", [f"- {esc(s)}" for s in y.not_to_take]),
    ]


def ours(layouts: Sequence[OurLayout]) -> list[str]:
    """2 or 3 layouts for our screen, each with its address."""
    if not layouts:
        return []
    out = ["**Layouts for our screen** `our_layouts`", ""]
    for n, o in enumerate(layouts, 1):
        out += [f"**{n}. {esc(o.name)}:** {esc(o.text)} {mark(o)}", ""]
        out += [f"Good when: {esc(o.good_when)}", ""] if o.good_when else []
        out += [*zones(o.zones), ""]
        facts = _facts(
            [
                ("Fixed", o.fixed),
                ("Scrolls", o.scrolls),
                ("Above what", o.layers),
                ("Style", o.style),
            ]
        )
        out += [*facts, ""] if facts else []
        out += block("After a touch", "", _touches(o.touches))
    return out
