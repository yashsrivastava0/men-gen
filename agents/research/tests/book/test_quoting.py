from __future__ import annotations

from datetime import date

import pytest

from mde_research_agent.book.quoting import plain, quote_on_page
from mde_research_agent.domain.reviews import Review, parse, render

PAGE = """# How long is a loan

Tap a tool, **choose the _day_** you bring it back, then tap [Borrow](https://x.example/a_b_c).

| What | How much |
| :--- | ---: |
| A loan lasts | 7 days |

1. Open *My loans*
2. Tap `Renew all`

![The page of one tool](https://x.example/1.png) See also snake_case_name and 2 * 3 * 4.
Η επιστροφή γίνεται στην **αποθήκη**.
"""


@pytest.mark.parametrize(
    "quote",
    [
        "choose the day you bring it back, then tap Borrow.",
        "**choose the _day_** you bring it back",
        "A loan lasts 7 days",
        "| A loan lasts | 7 days |",
        "Open My loans",
        "Tap Renew all",
        "See also snake_case_name and 2 * 3 * 4.",
        "Η επιστροφή γίνεται στην αποθήκη",
        "How long is a loan",
    ],
)
def test_a_true_quote_is_found_through_the_marks_of_the_reader(quote: str) -> None:
    assert quote_on_page(quote, PAGE)


@pytest.mark.parametrize(
    "quote", ["A loan lasts 8 days", "choose the hour you bring it back", "", "a", "loan"]
)
def test_a_false_or_empty_quote_is_not(quote: str) -> None:
    assert not quote_on_page(quote, PAGE)


def test_plain_keeps_the_words() -> None:
    assert "https" not in plain(PAGE)
    assert "The page of one tool" in plain(PAGE)


def test_reviews_go_through_a_page_and_come_back() -> None:
    reviews = [
        Review(5, date(2026, 11, 2), "Finally. I can see it"),
        Review(1, None, "Lost.\nGone"),
    ]
    back = parse("Customer reviews\n" + render(reviews))
    assert [(r.stars, r.when) for r in back] == [(5, date(2026, 11, 2)), (1, None)]
    assert back[1].text == "Lost. Gone"


@pytest.mark.parametrize(
    "page",
    [
        "The screen has two tabs:\n\n- **Active**\n- **Cancelled**: what was given back",
        "Courts are listed across the top.\n3. Find your start time\n4. Tap **Reserve**",
        "Scales the letters.\n\n| Type | Default |\n|---|---|\n| boolean | `true` |",
        "• Washers and dryers side by side\n• One tap",
        "## Limits\n> Two at a time\n## Later\nmore",
    ],
)
def test_a_quote_over_several_lines_may_be_kept_in_one(page: str) -> None:
    assert quote_on_page(" ".join(page.split()), page)


def test_a_number_at_the_end_of_a_sentence_still_counts() -> None:
    assert not quote_on_page(
        "One can hold at most 3. Then it is full.", "One can hold at most 5. Then it is full."
    )
