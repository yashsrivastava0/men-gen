"""The printed book: the eleven parts in order, one address for every line, nothing of the JSON lost, and text of the web
that cannot break it."""

from __future__ import annotations

import re
from typing import Any

from support.book_example import example_book

from mde_research_agent.book.printer import print_book
from mde_research_agent.book.printer_base import esc, unesc, words
from mde_research_agent.book.why import resolve
from mde_research_agent.book.why_sources import Sources
from mde_research_agent.domain import book as b

PARTS = ("summary", "apps", "must_haves", "features", "journeys", "screens", "look", "content", "hints", "offers", "sources")  # fmt: skip
STAMPS = {
    "schema",
    "run_id",
    "program_id",
    "brief_hash",
    "package_hash",
    "orders_stamp",
    "stamp",
    "refs",
}
# fields whose value is printed as a word of data/book/print.yaml, or that only steers the printing
AS_WORDS = {"mark", "kind", "level", "ours", "verdict", "belongs_to", "runs_in", "behaves", "depth", "status"}  # fmt: skip


def test_the_parts_come_in_the_order_of_the_book() -> None:
    text = print_book(example_book()).text
    heads = [words()["parts"][p] for p in PARTS]
    found = [text.index(f"\n## {h}\n") for h in heads]
    assert found == sorted(found)
    assert text.startswith("# Research book") and "MOCK" in text.split("\n## ")[0]


def test_every_line_has_an_address_and_every_address_leads_to_a_record() -> None:
    book = example_book()
    printed = print_book(book)
    lines = printed.text.rstrip("\n").split("\n")
    assert len(printed.addresses) == len(lines)
    src = Sources(book=book)
    header = {"label", "as_of", "status", "size", "languages", "country", "counts", "no_rival", "look.frame", "look.colours_open"}  # fmt: skip
    for line, address in zip(lines, printed.addresses, strict=True):
        if line.startswith("#") and not line.startswith("####"):
            assert address == "", line
        if address and address not in header and not address.startswith("gaps"):
            assert resolve(src, address) is not None, f"{address}: {line}"
    at = printed.addresses.index("S02 states[1]")
    assert "Bring one back first." in lines[at] and lines[at].endswith("[Found K02]")


def _leaves(node: Any, key: str = "") -> Any:
    if isinstance(node, dict):
        for k, v in node.items():
            if k not in STAMPS | AS_WORDS and not (k == "orders" and node.get("schema")):
                yield from _leaves(v, k)
    elif isinstance(node, list):
        for v in node:
            yield from _leaves(v, key)
    elif isinstance(node, (str, int)) and not isinstance(node, bool) and node not in ("", 0):
        yield key, str(node)


def test_nothing_of_the_json_is_lost() -> None:
    book = example_book()
    text = unesc(print_book(book).text)
    missing = [
        (key, value)
        for key, value in _leaves(book.to_json_dict())
        if " ".join(value.split()) not in text and key != "cost_micros"
    ]
    # a role of a palette is printed with blanks, a counted search as its own word
    assert missing == []


def test_marks_and_layouts_are_exact() -> None:
    text = print_book(example_book()).text
    assert "[Found K07, K17]" in text and "[Advice K07]" in text and "[Usual]" in text
    assert "- Header, 0 to 9% of the height, fixed:" in text
    assert re.search(r"- main button: place centre; 92% wide; 7% high; shape softly rounded", text)
    assert "#### Y01 Shedshare, One tool, Seen, 2026-12-01" in text
    assert "| Feature | Seen in | Level |" in text
    assert "searches tried: tool library overdue tool" in text


def test_text_of_the_web_cannot_break_the_book() -> None:
    nasty = "a | b\n# heading <script>x</script> [link](http://evil.example) ![i](www.e.example/p.png) `x` *y*"
    book = example_book()
    book.features[0].steps[0].text = nasty
    book.must_haves[0].feature = nasty
    book.finds[0].quote = nasty
    book.sources[0].url = "https://a.example/x|y (z)"
    printed = print_book(book)
    assert len(printed.addresses) == len(printed.text.rstrip("\n").split("\n"))
    assert "<script>" not in printed.text
    assert not re.search(r"(?<!\\)\]\((?:www|http)", printed.text) and not re.search(
        r"(?<!\\)!\[", printed.text
    )
    assert "://evil" not in printed.text and "www.e.example" not in printed.text
    assert "\n# heading" not in printed.text
    assert "https://a.example/x%7Cy%20%28z%29" in printed.text
    row = next(x for x in printed.text.split("\n") if x.startswith("| a \\| b"))
    assert len(re.findall(r"(?<!\\)\|", row)) == 7
    assert unesc(esc(nasty)) == " ".join(nasty.split())


def test_a_book_with_nothing_in_it_prints() -> None:
    empty = b.Book(as_of=example_book().as_of, status="partial", gaps=["the search was down"])
    printed = print_book(empty)
    assert "the search was down" in printed.text and "left open" in printed.text
    assert "## 4." not in printed.text and "## 11." not in printed.text


def test_brackets_stay_readable_and_never_make_a_link() -> None:
    from mde_research_agent.book.printer_base import esc, unesc

    assert esc("“Your next time: [day], [hours]”") == "“Your next time: [day], [hours]”"
    for text in ("[here](x)", "[a][b]", "[a]: x", "![pic](x)", "ends with [day]"):
        assert "\\" in esc(text) and unesc(esc(text)) == text
