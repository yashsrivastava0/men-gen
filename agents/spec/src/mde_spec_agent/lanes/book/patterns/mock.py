"""The answer without a model: what phones do anyway, two ways for each topic, and the plain family of components."""

from __future__ import annotations

from typing import get_args

from mde_spec_agent.lanes.book.look.schema import PART_NAMES
from mde_spec_agent.lanes.book.patterns.schema import (
    ComponentRow,
    OptionRow,
    PatternsIn,
    PatternsOut,
    Topic,
)

_OPTIONS = {
    "bar": (
        ("Places at the foot", "The bar of the phone at the foot with one sign and one word for each main place; it stays on main places and is gone on pages that lead back.", "two to five main places", "with a single main place"),
        ("One page and a way back", "No bar. The first page leads everywhere with full rows; every other page has the back arrow of the phone and can be left with a swipe.", "one main place", "when people jump between places"),
    ),
    "list_row": (
        ("Name left, figure right", "One line for each entry, the name left and what decides right, a thin line between them; the whole row can be touched.", "one compares many entries", "when a picture decides"),
        ("Picture leads", "A square picture left, two lines beside it; the whole row can be touched.", "one recognises things by their look", "without pictures"),
    ),
    "detail_page": (
        ("What matters on top", "The name and the one fact one came for on top, everything else below in order of importance, the main button always at the foot.", "one comes to decide", "for long texts"),
        ("Opens out of its row", "The entry grows from its row into its page and goes back into it; the same picture stands on top.", "one looks at several entries one after another", "when one comes from a message"),
    ),
    "form": (
        ("One page, few fields", "All fields below each other, what is asked above each, the first one open with its keyboard, the button above the keyboard.", "up to five fields", "with many questions"),
        ("One question at a time", "One question fills the screen, the answer leads on, the arrow back keeps what was typed.", "each answer changes the next question", "for people who do it daily"),
    ),
    "sheet": (
        ("Half a sheet from below", "The sheet of the phone over the lower half with a handle; pulled away or left with a touch outside, what was chosen stays.", "a small choice", "when much has to be read"),
        ("In place", "It opens right below what was touched and pushes the rest down; touched again it closes.", "one wants to see the rest beside it", "with a long list of options"),
    ),
    "empty_state": (
        ("One sentence and the next step", "What is missing in one sentence and the button that helps, in the upper half.", "something can be done about it", "when one can only wait"),
        ("The empty form of the page", "The page as it will look, its places empty and quiet, with a sentence where the first entry will stand.", "one should see what will be here", "on small pages"),
    ),
    "feedback": (
        ("On the spot", "What was touched changes itself: the word, the sign and the state; a sentence only when more has happened than one sees.", "nearly always", "when the result is on another page"),
        ("A line above the button", "A sentence in the colour of its meaning directly above the button; it stays until the next touch.", "something failed or has to be known", "for things that go right every time"),
    ),
    "motion": (
        ("Only where something goes", "A thing moves only when it really goes from one place to another, short and without a bounce.", "people are in a hurry", "never"),
        ("Nothing moves, things change", "No way is shown; the new state stands there at once and the changed part is marked for a moment.", "older phones, motion switched off", "when one loses track of where something went"),
    ),
}  # fmt: skip
_JOBS = {
    "main_button": ("The one thing one can do next", "a verb and what it does", ["ready", "touched", "waiting", "cannot be used now"], "the words, button"),
    "second_button": ("What one can do instead", "a verb", ["ready", "touched", "cannot be used now"], "the words, button"),
    "row": ("One entry of a list", "the name, and what decides at the right", ["ready", "touched", "chosen"], "the name, then the figure"),
    "card": ("What belongs together", "a heading and its lines", ["ready"], "the heading, then its lines"),
    "picture": ("The picture of an entry", "the picture, or its first letter", ["there", "loading", "missing"], "what is to be seen, image"),
    "field": ("One thing to type", "what is asked, and what was typed", ["empty", "typing", "filled", "wrong"], "what is asked, text field, what stands in it"),
    "choice": ("One of a few options", "the options beside each other", ["ready", "chosen", "cannot be used now"], "the option, one of so many, chosen"),
    "bar": ("The way to the main places", "a sign and a word for each place", ["here", "elsewhere"], "the place, tab, one of so many"),
    "message": ("Something one has to know now", "one sentence and what one can do", ["good", "missing", "failed"], "the sentence, read out at once"),
    "empty_state": ("What to do when nothing is there yet", "one sentence and one button", ["ready"], "the sentence, then the button"),
    "number": ("The figure one came for", "the figure and what it counts", ["there", "loading", "changed"], "the figure with what it counts"),
}  # fmt: skip


def handle(given: PatternsIn) -> PatternsOut:
    options = []
    for topic in get_args(Topic):
        two = _OPTIONS[topic]
        for n, (name, how, good, weak) in enumerate(two):
            mine = [x for x in given.look_numbers if x % len(two) == (n + 1) % len(two)]
            options.append(OptionRow(topic=topic, name=name, how=how, good_when=good, weak_when=weak, for_looks=mine))  # fmt: skip
    components = [
        ComponentRow(name=PART_NAMES[key], job=job, holds=holds, states=states, used_on=given.screens, reader=reader, drawn_as=key)  # type: ignore[arg-type]
        for key, (job, holds, states, reader) in _JOBS.items()
    ]  # fmt: skip
    return PatternsOut(options=options, components=components)
