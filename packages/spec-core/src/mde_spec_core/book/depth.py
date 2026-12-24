"""How deep a sheet is: counted in answered questions, never in pages (prompt 16, section 8)."""

from __future__ import annotations

from .screens import ScreenWorks


def answered(works: ScreenWorks) -> set[str]:
    """The keys of the questions this sheet answers, or calls not needed with a reason."""
    return {a.question for a in works.answered if a.answer or a.where or a.not_needed}
