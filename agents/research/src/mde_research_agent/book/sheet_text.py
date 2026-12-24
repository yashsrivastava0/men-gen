"""A sheet, an app or a layout reference written out in words, for the calls that read one.

Every line carries its address (``domain/book_lines.py``), so a problem or a question can name the place it means.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from pydantic import BaseModel

from mde_research_agent.domain.book import (
    AppProfile,
    LayoutBody,
    Line,
    Part,
    Sheet,
    SheetHead,
    Zone,
)

HEAD = set(SheetHead.model_fields) | {
    "main",
    "layout_refs",
    "helps",
    "thing",
    "official",
    "read_on",
}


def _marks(line: Line) -> str:
    return f"[{line.mark}{' ' + ' '.join(line.rests_on) if line.rests_on else ''}]"


def zone_text(zones: Iterable[Zone]) -> list[str]:
    """``12-40% Today: card (full width; about 24% of the height; light corners; photo left ...)``."""

    def part(p: Part) -> str:
        more = "; ".join(x for x in (p.place, p.size, p.shape, p.content) if x)
        return f"{p.what} ({more})" if more else p.what

    return [
        f"{z.from_pct}-{z.to_pct}% {z.name}: {' | '.join(part(p) for p in z.holds) or '(nothing named)'}"
        for z in zones
    ]


def _extras(line: Line) -> str:
    """What a line says beside its text: its state, its button, the case it is for."""
    out = []
    for name in type(line).model_fields:
        value = getattr(line, name)
        if name in ("text", "mark", "rests_on", "id") or not value:
            continue
        if isinstance(value, str):
            out.append(f"{name}: {value}")
        elif isinstance(value, list) and isinstance(value[0], str):
            out.append(f"{name}: {'; '.join(value)}")
    return " | ".join(out)


def line_text(address: str, line: Line) -> list[str]:
    extras = _extras(line)
    out = [f"{address} {_marks(line)} {line.text}{f'  ({extras})' if extras else ''}"]
    zones = getattr(line, "zones", None)
    if isinstance(zones, list):
        out += [f"    {z}" for z in zone_text(zones)]
    touches = getattr(line, "touches", None) or []
    return out + [f"    touch {t.on}: {t.follows}" for t in touches]


def body_text(record: BaseModel, address: str, skip: Iterable[str] = ()) -> list[str]:
    """Every line of a record with its address, in the order of the file."""
    out: list[str] = []
    left_out = set(skip)
    for name in type(record).model_fields:
        if name in left_out:
            continue
        value = getattr(record, name)
        here = f"{address}.{name}"
        if isinstance(value, Line):
            out += line_text(here, value)
        elif isinstance(value, list):
            for n, item in enumerate(value, 1):
                if isinstance(item, Line):
                    out += line_text(f"{here}.{n}", item)
                elif isinstance(item, BaseModel):
                    app = getattr(item, "app", "")
                    out += [f"{here}.{n}{f' app {app}' if app else ''}"]
                    out += body_text(item, f"{here}.{n}", ("app",))
        elif isinstance(value, str) and value:
            out.append(f"{here}: {value}")
    return out


def sheet_text(sheet: Sheet) -> str:
    return "\n".join(body_text(sheet, sheet.id, HEAD))


def empty_parts(sheet: Sheet) -> list[str]:
    """The parts of a sheet that say nothing."""
    return [
        name
        for name in type(sheet).model_fields
        if name not in HEAD and isinstance(getattr(sheet, name), list) and not getattr(sheet, name)
    ]


def opening(sheet: Sheet) -> str:
    """The one line that tells a neighbour what this sheet is about."""
    line = getattr(sheet, "in_short", None) or getattr(sheet, "first_question", None)
    return (
        f"{sheet.id} {sheet.name}: {line.text}"
        if isinstance(line, Line)
        else f"{sheet.id} {sheet.name}"
    )


def layout_text(y: LayoutBody) -> str:
    """A layout reference in full: all that is known of it, part by part."""
    out = [f"in short: {y.in_short}", *zone_text(y.zones)]
    for name in ("fixed", "scrolls", "layers", "letters", "density"):
        if value := getattr(y, name):
            out.append(f"{name}: {value}")
    out += [f"touch {t.on}: {t.follows}" for t in y.touches]
    if y.colours:
        out.append("colours: " + "; ".join(f"{c.role} = {c.colour}" for c in y.colours))
    for name in ("states", "good", "not_to_take"):
        if value := getattr(y, name):
            out.append(f"{name.replace('_', ' ')}: {'; '.join(value)}")
    return "\n".join(out)


def app_text(app: AppProfile, parts: Sequence[str]) -> list[str]:
    """The lines of an app's profile in some of its parts."""
    out: list[str] = []
    for name in parts:
        for n, line in enumerate(getattr(app, name), 1):
            out += line_text(f"{app.id}.{name}.{n}", line)
    return out
