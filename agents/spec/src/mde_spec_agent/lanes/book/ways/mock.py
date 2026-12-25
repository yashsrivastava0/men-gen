"""The answer without a model: every screen gets an address made of its name, and the usual sentences for everywhere."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.backbone_text import kebab, snake, unique
from mde_spec_agent.lanes.book.ways.schema import (
    TOPICS,
    EverywhereRow,
    RouteRow,
    SharedFieldRow,
    SharedRow,
    WaysIn,
    WaysOut,
)

UNSAID = "Every app needs an answer here; written without a model."
USUAL = {
    "loading": "What was loaded before stays; only what is still missing shows that it is coming.",
    "failed": "It is said what did not work, what was typed stays, and one can try again.",
    "no_internet": "What was loaded last can still be read, with its time. Sending waits for the connection.",
    "signed_out": "Signing in opens, and afterwards one is back where one was. Nothing typed is lost.",
    "too_late": "It is said since when it is too late and what one can do now.",
    "large_text": "Text follows the size set on the phone. Lines wrap, nothing is cut off.",
    "screen_reader": "Every button says what it does. After a change the new state is read aloud.",
    "dates_and_amounts": "Days, times and amounts are written as the language of the app writes them.",
}
_SCREEN = re.compile(r"^(SCR-\d+) “(.+?)” \((.*?)\)", re.M)


def handle(given: WaysIn) -> WaysOut:
    out = WaysOut()
    signs_in = "signs in:" in given.people
    wanted = given.write_for
    if (
        given.stands and not wanted
    ):  # a repair of what is said once: what stands is the best there is
        return out
    names: list[str] = []
    paths: list[str] = []
    for screen, name, about in _SCREEN.findall(given.screens):
        names.append(unique(snake(name) or snake(screen), names))
        paths.append(unique("/" + (kebab(name) or kebab(screen)), paths, [f"-{screen[4:]}"]))
        if wanted and screen not in wanted:
            continue
        place = "main place" in about or "opens at: first" in about
        out.routes.append(
            RouteRow(
                screen=screen,
                name=names[-1],
                path=paths[-1],
                sign_in="either" if signs_in else "not_needed",
                when_missing="The first screen of this person opens and says so.",
                back="leaves the app" if place else "the screen before",
                from_lines=[screen],
            )
        )
    if not given.whole_app or given.stands:
        return out
    if signs_in:
        out.shared.append(
            SharedRow(name="me", means="the signed-in person", kept="until signing out", written_by=[], read_by=[],
                      emptied_when=["signing out"], origin="usual", reason=UNSAID)
        )  # fmt: skip
        out.shared_fields += [
            SharedFieldRow(shared="me", name="id", type="id", means="number of the person"),
            SharedFieldRow(shared="me", name="name", type="text", means="the name others see"),
        ]
    out.everywhere = [
        EverywhereRow(topic=t, text=USUAL[t], origin="usual", reason=UNSAID) for t in TOPICS
    ]
    return out
