"""The sheets of features, paths and screens."""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from mde_research_agent.book import print_layouts
from mde_research_agent.book.print_md import (
    block,
    esc,
    ids,
    mark,
    numbered,
    plain_block,
    said,
    single,
)
from mde_research_agent.domain.book import (
    AppWay,
    FeatureSheet,
    JourneySheet,
    LayoutReference,
    ScreenSheet,
    SheetHead,
    StateLine,
)

STATE_NAMES = {
    "first_time": "First time",
    "empty": "Empty",
    "loading": "Loading",
    "failed": "Failed",
    "offline": "No internet",
    "full": "Full",
    "too_late": "Too late",
    "nothing_found": "Nothing found",
    "waiting": "Waiting",
    "blocked": "Not allowed",
    "done": "Done",
    "other": "Other",
}


def heading(s: SheetHead, extra: str = "") -> list[str]:
    bits = [f"{s.size} sheet", extra, f"next to {ids(s.neighbours)}" if s.neighbours else ""]
    return [f"### {esc(s.id)} {esc(s.name)}", "", "; ".join(b for b in bits if b) + ".", ""]


def tail(s: SheetHead) -> list[str]:
    """What is open and what was not found."""
    out = block(
        "Open points",
        "open_points",
        numbered([f"{esc(p.question)} (for {p.who})" for p in s.open_points]),
    )
    if s.not_found:
        out += [f"Not found: {ids(s.not_found)} (see what was not found).", ""]
    return out


def app_ways(ways: Sequence[AppWay], names: Mapping[str, str]) -> list[str]:
    out: list[str] = []
    for n, way in enumerate(ways, 1):
        key = f"app_ways.{n}"
        body = [
            *plain_block("Steps", f"{key}.steps", way.steps),
            *plain_block("Details", f"{key}.details", way.details),
        ]
        if body:
            out += [
                f"**How {esc(way.app)} {esc(names.get(way.app, ''))} does it** `{key}`",
                "",
                *body,
            ]
    return out


def states(rows: Sequence[StateLine]) -> list[str]:
    body = [said(x, f"{STATE_NAMES[x.state]}{', ' + esc(x.name) if x.name else ''}:") for x in rows]
    return block("States", "states", numbered(body))


def feature(s: FeatureSheet, names: Mapping[str, str]) -> list[str]:
    return [
        *heading(s),
        *single("In short", "in_short", s.in_short),
        *app_ways(s.app_ways, names),
        *plain_block("How it usually goes", "steps", s.steps),
        *states(s.states),
        *plain_block("Rules, limits, figures", "limits", s.limits),
        *plain_block("Special cases", "special_cases", s.special_cases),
        *plain_block("What goes wrong", "goes_wrong", s.goes_wrong),
        *plain_block("What the other side sees", "other_side", s.other_side),
        *plain_block("Left open by the app's package", "left_open", s.left_open),
        *plain_block("Advice", "advice", s.advice),
        *tail(s),
    ]


def journey(s: JourneySheet, names: Mapping[str, str]) -> list[str]:
    steps = []
    for x in s.steps:
        lead = f"{esc(x.screen)}:" if x.screen else ""
        extra = [("wants", x.wants), ("hesitates over", x.fears)]
        more = "; ".join(f"{k}: {esc(v)}" for k, v in extra if v)
        steps.append(said(x, lead) + (f" ({more})" if more else ""))
    stories = []
    for x in s.stories:
        done = "".join(f"\n   - Done when: {esc(d)}" for d in x.done_when)
        stories.append(said(x) + done)
    return [
        *heading(s),
        *single("In short", "in_short", s.in_short),
        *block("Steps", "steps", numbered(steps)),
        *app_ways(s.app_ways, names),
        *plain_block("Where people give up", "gives_up", s.gives_up),
        *block(
            "What if",
            "what_ifs",
            numbered([said(x, f"{esc(x.case)} Way out:") for x in s.what_ifs]),
        ),
        *block(
            "Messages on the way",
            "messages",
            numbered(
                [
                    said(x, f"{esc(x.moment)}{', to ' + esc(x.to) if x.to else ''}:")
                    for x in s.messages
                ]
            ),
        ),
        *block("Proposed user stories", "stories", numbered(stories)),
        *plain_block("Left open by the app's package", "left_open", s.left_open),
        *plain_block("Advice", "advice", s.advice),
        *tail(s),
    ]


def screen(
    s: ScreenSheet,
    names: Mapping[str, str],
    layouts: Sequence[LayoutReference],
    printed_at: Mapping[str, str],
) -> list[str]:
    """``layouts``: the references to print under this sheet; ``printed_at``: where the other ones stand."""
    buttons = []
    for x in s.buttons:
        text = said(x, f"**{esc(x.name)}:**")
        if x.states:
            text += f"\n   - Looks: {'; '.join(esc(v) for v in x.states)}"
        if x.follows:
            text += f"\n   - Then: {esc(x.follows)}"
        buttons.append(text)
    options = []
    for x in s.components:
        when = f" Fits when: {esc(x.fits_when)}" if x.fits_when else ""
        options.append(f"**{esc(x.part)}, {esc(x.option)}:** {esc(x.text)} {mark(x)}{when}")
    elsewhere = [f"{esc(y)} (under {esc(where)})" for y, where in printed_at.items()]
    out = [
        *heading(s, "main screen" if s.main else ""),
        *single("The first question here", "first_question", s.first_question),
        *plain_block("Content, the most important first", "content", s.content),
        *block("Buttons", "buttons", numbered(buttons)),
        *states(s.states),
        *plain_block("Filter and sort", "filter_sort", s.filter_sort),
        *block("Component options", "components", numbered(options)),
        *app_ways(s.app_ways, names),
    ]
    for y in layouts:
        out += print_layouts.reference(y, names.get(y.app, ""))
    if elsewhere:
        out += [f"Also see the layout references {', '.join(elsewhere)}.", ""]
    out += [
        *print_layouts.ours(s.our_layouts),
        *plain_block("Left open by the app's package", "left_open", s.left_open),
        *plain_block("Advice", "advice", s.advice),
        *tail(s),
    ]
    return out
