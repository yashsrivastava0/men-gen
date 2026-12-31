"""What the approval page of the complete package gets (D-285): short enough to read in two minutes.

``GET /v1/compass/sessions/{id}/package`` answers with :class:`PackageView`, ``.../package/document`` with
:class:`PackageDocument`. ``views/package_view.py`` builds the view, ``views/package_doc.py`` prints the document. Every
line that can be changed has the ``target`` that goes into a ``package_action`` event (``domain/events.PackageAction``).
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_compass.domain.common import Strict
from mde_compass.domain.package import (
    CheckAnswer,
    FeatureChoice,
    MainLayout,
    MainScreenSketch,
    Mark,
    NotIncludedKind,
    Palette,
    SizeName,
    Strength,
    StyleLook,
)


class ViewLine(Strict):
    """A line one can touch: ``target`` and ``action`` are what the page sends back with the new text."""

    label: str = ""
    text: str
    mark: Mark = "guess"
    reason: str = ""
    target: str = ""  # "app.name", "A01", "O01"
    action: Literal["", "change_line", "assumed", "answer_open"] = ""
    remove_label: str = ""  # set where the thing itself can be taken out (a kind of person)


class ViewCheck(Strict):
    """One of "Please check these" (at most 5)."""

    target: str  # C01
    question: str
    why: str = ""
    answers: list[CheckAnswer] = Field(default_factory=list)
    proposal: str = ""  # counts until the person answers
    answer: str = ""
    own_words: str = ""


class ViewFeature(Strict):
    target: str  # F01
    name: str
    sentence: str = ""
    mark: Mark = "guess"
    choice: FeatureChoice = "first"
    screens: int = 0


class ViewFeatureGroup(Strict):
    name: str
    features: list[ViewFeature] = Field(default_factory=list)


class ViewLeftOut(Strict):
    target: str  # N01
    what: str
    kind: NotIncludedKind
    why: str = ""
    instead: str = ""


class ViewLookChoice(Strict):
    target: Literal["style", "colours", "main_screen", "liked_app"]
    label: str = ""
    own_words: str = ""
    strength: Strength = "wish"
    mark: Mark = "guess"


class ViewLook(Strict):
    choices: list[ViewLookChoice] = Field(default_factory=list)
    style: StyleLook | None = None
    palette: Palette | None = None
    layout: MainLayout | None = None
    sketch: MainScreenSketch | None = None


class PackageView(Strict):
    """In the order of the page. Lists are empty rather than missing."""

    ready: bool = False  # False: the package is not written yet, everything else is empty
    version: int = 0
    brief_hash: str = ""
    language: str = "en"
    title: str = ""
    summary: list[ViewLine] = Field(default_factory=list)  # the app in two lines, then for whom
    pretend_note: str = ""  # what the preview only pretends (signing in, paying)
    please_check: list[ViewCheck] = Field(default_factory=list)
    groups: list[ViewFeatureGroup] = Field(default_factory=list)
    left_out: list[ViewLeftOut] = Field(default_factory=list)
    assumed: list[ViewLine] = Field(default_factory=list)  # figures first
    you_tell_us: list[ViewLine] = Field(default_factory=list)  # open points with their stand-in
    unsettled: list[str] = Field(
        default_factory=list
    )  # what the second reading found and the repair could not solve
    look: ViewLook = Field(default_factory=ViewLook)
    screens: int = 0
    features: int = 0
    size: SizeName = "small"
    size_from: Literal["features", "user"] = "features"
    # a failed step is never silent: which parts the code wrote alone, and the button that writes them again
    basic_note: str = ""
    redo_label: str = ""  # "" = writing again would change nothing (or a money cap stops it)


class PackageDocument(Strict):
    version: int = 0
    brief_hash: str = ""
    markdown: str = ""
    words: int = 0
