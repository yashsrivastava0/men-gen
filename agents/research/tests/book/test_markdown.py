"""A true quote is found whatever marks stand between its words; a false one is not."""

import pytest
from support.book_world import EXAMPLE_BOOK, BookWorld

from mde_research_agent.core.markdown import links_in, locate, plain, quote_on_page, readable
from mde_research_agent.domain.book import ResearchBook

PAGE = """# How to **book**

Open the [Plan](https://help.example/plan "the plan") and touch a *free* slot. ![icon](https://x.example/i(1).png) It turns blue.

1. Choose the day.
2. Touch __Book__ at the bottom.

| Plan | Longest | Price |
|:-----|--------:|-------|
| Small | 7 days | free |

> You can cancel until 10\\. Fees &amp; fines do not exist.<br>Really.

- [ ] A line with `code_name` and snake_case_words
"""


@pytest.mark.parametrize(
    "quote",
    [
        "Open the Plan and touch a free slot.",
        "Open the [Plan](https://help.example/plan) and touch a *free* slot.",
        "touch a free slot. It turns blue.",
        "Choose the day. Touch Book at the bottom.",
        "1. Choose the day. 2. Touch __Book__ at the bottom.",
        "Small 7 days free",
        "| Small | 7 days | free |",
        "You can cancel until 10. Fees & fines do not exist. Really.",
        "A line with code_name and snake_case_words",
        "Open the Plan ... It turns blue.",
    ],
)
def test_a_true_quote_is_found_with_or_without_its_marks(quote: str) -> None:
    assert quote_on_page(PAGE, quote)


@pytest.mark.parametrize(
    "quote",
    [
        "",
        "Open the Plan and touch a booked slot.",
        "It turns blue. Open the Plan",
        "You can cancel until 12.",
        "Small 14 days free",
        "Plan",
    ],
)
def test_a_wrong_quote_is_not_found(quote: str) -> None:
    assert not quote_on_page(PAGE, quote)


LISTS = """You have 3 options:

- Show the *system* notification
- Show a [dialog of your own](https://help.example/dialog)

   = [ab] + nothing else
"""


@pytest.mark.parametrize(
    "quote",
    [
        "You have 3 options: - Show the system notification - Show a dialog of your own",
        "You have 3 options: * Show the *system* notification * Show a [dialog of your own",
        "dialog of your own](https://help.example/dialog) - = [ab] + nothing else",
        "Show a [dialog of your own](https://help.exam",
    ],
)
def test_a_list_quoted_on_one_line_or_cut_in_a_link_is_found(quote: str) -> None:
    assert quote_on_page(LISTS, quote)


@pytest.mark.parametrize(
    "quote",
    [
        "You have 4 options: - Show the system notification",
        "You have 3 options: - Show a dialog of your own",
        "- - -",
    ],
)
def test_a_list_on_one_line_must_still_have_the_words_of_the_page(quote: str) -> None:
    assert not quote_on_page(LISTS, quote)


def test_the_place_of_a_quote_is_its_place_in_the_stored_page() -> None:
    span = locate(PAGE, "touch a free slot")
    assert span is not None
    assert PAGE[span[0] : span[1]] == "touch a *free* slot"


def test_plain_text_reads_like_the_page_and_stays_as_it_is_when_cleaned_again() -> None:
    text = plain(PAGE)
    assert text.startswith("How to book\n\nOpen the Plan and touch a free slot.")
    assert not any(sign in text for sign in ("**", "](", "|", "<br>", "&amp;"))
    assert plain(text, numbers=True) == plain(plain(PAGE, numbers=True), numbers=True)


async def test_every_quote_of_the_example_book_is_found() -> None:
    book = ResearchBook.model_validate_json(EXAMPLE_BOOK.read_text(encoding="utf-8"))
    fetch = BookWorld().fetcher
    pages = {q.id: (await fetch.fetch(q.url)).text for q in book.sources}
    for find in book.finds:
        assert quote_on_page(pages[find.source], find.quote), find.id
        assert quote_on_page(pages[find.source], plain(find.quote)), find.id


def test_links_stand_in_the_text_of_a_page() -> None:
    page = (
        "# Help\n- [## Borrow a tool](https://help.toolnest.example/c/1 'title')\n"
        "- [**Give it back**](https://help.toolnest.example/a_(new))\n"
        "![a picture](https://help.toolnest.example/p.png) [mail us](mailto:a@toolnest.example)\n"
        "[Borrow again](https://help.toolnest.example/c/1)"
    )
    assert links_in(page) == [
        ("https://help.toolnest.example/c/1", "Borrow a tool"),
        ("https://help.toolnest.example/a_(new)", "Give it back"),
    ]


def test_a_model_reads_the_words_and_not_the_addresses() -> None:
    page = (
        "# Book a slot\n\n![A calendar with two rows](https://pics.example/a.png?x=1&y=(2))\n\n\n\n"
        '1. Tap [a free slot](https://help.example/slot "Slot").\n2. Press **Book**.\n'
        "[![Logo](https://pics.example/l.png)](https://help.example/)\n![](https://pics.example/none.png)\n"
        "| Day | Slots |\n| --- | --- |\n| Monday | 4 |"
    )
    seen = readable(page)
    assert "http" not in seen
    assert "![A calendar with two rows]()" in seen and "![Logo]()" in seen
    assert "1. Tap a free slot." in seen and "| Monday | 4 |" in seen and seen.startswith("# Book")
    for quote in ("Tap a free slot.\n2. Press **Book**.", seen[: seen.index("Press")]):
        assert locate(page, quote), "what a model copies from it is found on the stored page"
