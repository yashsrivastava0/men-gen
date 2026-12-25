"""What the judge of the layouts reads: the words a person sees, never the keys of a sheet it does not have."""

from __future__ import annotations

from mde_spec_agent.lanes.book.screen_layout_write import _labels, _placed
from mde_spec_core.book.screens import Action, Placed, ScreenWorks


def test_keys_become_the_words_of_the_button():
    works = ScreenWorks(id="SCR-001", job="x", first_question="x", actions=[Action(id="SCR-001.take_back", label="Take it back", does="x")])  # fmt: skip
    assert (
        _labels(works, "Sent to the wrong one: take_back.")
        == "Sent to the wrong one: “Take it back”."
    )
    assert _labels(works, "See share_link; nothing else.") == "See share link; nothing else."


def test_a_piece_says_how_large_its_words_are_and_nothing_empty():
    piece = Placed(part="x", component="PageHead", place="left", content="", text_role="title")
    assert _placed(piece) == "PageHead left"
    piece = Placed(part="x", component="", place="below it", content="“Not shared yet.”", text_role="display", only_when="nobody joined")  # fmt: skip
    assert _placed(piece) == "below it “Not shared yet.” in display (only when nobody joined)"
