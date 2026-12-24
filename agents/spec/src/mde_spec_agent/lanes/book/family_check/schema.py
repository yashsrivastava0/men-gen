"""What spec.book.family_check is given and what it answers: small changes to single texts."""

from __future__ import annotations

from pydantic import Field

from mde_spec_agent.lanes.book.maker import BookIn, BookOut


class FamilyCheckIn(BookIn):
    family: str = ""
    screens: list[str] = []
    side_by_side: str = (
        ""  # every text of every screen that may change, "SCR-003.send_order | label | Send order"
    )


class ChangeRow(BookOut):
    number: str = Field(description="number of the row: SCR-003.send_order")
    field: str = Field(description="the field, as it stands between the bars: says")
    text: str = Field(description="the new text, whole")
    why: str = Field(description="which other screens say or do it like this")


class FamilyCheckOut(BookOut):
    changes: list[ChangeRow] = []
