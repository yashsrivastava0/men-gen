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


def test_who_stays_does_not_send_to_a_layout_that_went() -> None:
    from mde_spec_agent.lanes.book.screen_layout_write import _forget
    from mde_spec_core.book.screens import Layout

    gone = Layout(id="SCR-007.layout.A", idea="x", name="The open slip")
    stays = [
        Layout(
            id="SCR-007.layout.B",
            name="n",
            idea="x",
            weak_when="Checking more than two rows: then C; changing: then A.",
        ),
        Layout(
            id="SCR-007.layout.C",
            name="n",
            idea="x",
            weak_when="A long list pushes the sum down: then A; at the counter B.",
        ),
        Layout(
            id="SCR-007.layout.D",
            name="n",
            idea="x",
            weak_when="The picture is half as wide as in A.",
            good_when="A row or two.",
        ),
    ]
    _forget(stays, gone)
    assert stays[0].weak_when == "Checking more than two rows: then C; changing."
    assert stays[1].weak_when == "A long list pushes the sum down; at the counter B."
    assert stays[2].weak_when == "The picture is half as wide as in “The open slip” (not taken)."
    assert stays[2].good_when == "A row or two."


def test_the_judge_reads_names_where_the_writer_wrote_letters() -> None:
    from mde_spec_agent.lanes.book.screen_layout_write import _by_name
    from mde_spec_core.book.screens import Layout

    two = [
        Layout(id="SCR-001.layout.A", name="The shelf", idea="x"),
        Layout(id="SCR-001.layout.B", name="One at a time", idea="x"),
    ]
    assert _by_name("Below: rows as in A; a photo larger than in B.", two) == (
        "Below: rows as in “The shelf”; a photo larger than in “One at a time”."
    )
    assert _by_name("Next to A row of three, in C.", two) == "Next to A row of three, in C."
