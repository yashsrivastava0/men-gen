"""What holds on every page of the app: what the package fixes, and usual habits where it is silent.

The sheets are written side by side and cannot agree among themselves. This text goes to everybody who writes or judges a sheet,
and it stands in the book, because each sheet is read alone."""

from __future__ import annotations

from mde_research_agent.book.steering import load
from mde_research_agent.intake.pack import Pack
from mde_research_agent.intake.pack_cards import app_card

TITLE = "The same on every page, wherever our package says nothing else"
WORDS = "the sentences in quotation marks are meant in the languages of the app, translated the same way on every page"


def house_rules() -> list[str]:
    return [str(x) for x in load("house")["rules"]]


def whole_app(pack: Pack) -> str:
    """The app card with everything that no single sheet may settle for itself."""
    return "\n".join(
        [app_card(pack, offline=True), f"{TITLE} ({WORDS}):", *(f"- {x}" for x in house_rules())]
    )
