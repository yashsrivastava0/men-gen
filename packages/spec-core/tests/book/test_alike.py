"""Which main screen the person means with the one they chose."""

from __future__ import annotations

from mde_spec_core.book import Book, PackageLine
from mde_spec_core.book.alike import screen_of_the_choice, weights, words_of
from mde_spec_core.book.screens import ScreenBrief
from mde_spec_core.book.works import Person


def book(choice: str) -> Book:
    made = Book()
    made.briefs = [ScreenBrief(id="SCR-001", name="The shelf"), ScreenBrief(id="SCR-002", name="Who has it"), ScreenBrief(id="SCR-003", name="Me")]  # fmt: skip
    made.people = [Person(id="ROL-001", name="Neighbour", first_screen="SCR-002")]
    lines = (("SCR-001", "Every thing with its picture, the free ones first."), ("SCR-002", "Every thing with the name of the person who has it, and the day it comes back."), ("SCR-003", "Every setting."))  # fmt: skip
    made.lines = [PackageLine(id=f"{s}.shows.1", record=s, kind="shows", text=t) for s, t in lines]
    if choice:
        made.lines.append(PackageLine(id="LOOK.main_screen", record="LOOK", kind="look", text=choice))  # fmt: skip
    return made


def test_the_choice_leads_to_the_screen_that_shares_its_words():
    every = ["SCR-001", "SCR-002", "SCR-003"]
    assert screen_of_the_choice(book("Large pictures, free things on top"), every) == "SCR-001"
    assert (
        screen_of_the_choice(book("I see at once which day a thing comes back"), every) == "SCR-002"
    )
    # nothing chosen, or nothing said about any screen: where the first people begin
    assert screen_of_the_choice(book(""), every) == "SCR-002"
    assert screen_of_the_choice(book("Quiet"), every) == "SCR-002"
    assert screen_of_the_choice(book("Quiet"), ["SCR-003"]) == "SCR-003"
    assert screen_of_the_choice(book("Quiet"), []) == ""


def test_a_word_in_every_text_weighs_nothing():
    weight = weights([words_of("the loaf waits"), words_of("The loaves waited")])
    assert weight["the"] == 0 and weight["wait"] == 0 and weight["loaf"] > 0
