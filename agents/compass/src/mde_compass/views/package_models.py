"""What the approval page of the complete package shows (prompt 14, 3.6): readable in two minutes, every line changeable.

Built by ``views/package_page`` from ``Brief.package``; served by ``GET /compass/sessions/{id}/package`` and drawn by the
website and the console. Every changeable line carries the address a ``package_action`` event needs (``target`` and
``line``), so a page never works out an address itself. The long document is ``GET .../package/document`` (markdown).
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_compass.domain.cards import ScreenSketch
from mde_compass.domain.common import Strict
from mde_compass.domain.package import Mark, NoKind, Palette, SizeBand


class PageOption(Strict):
    text: str
    changes: str = ""


class PageCheck(Strict):
    """One "please check this": two or three ready answers, and what we do until somebody says something."""

    id: str  # CHK-###: the ``target`` of an ``answer`` action
    question: str
    options: list[PageOption] = Field(default_factory=list)
    safe: str = ""
    answer: str = ""  # filled once it was decided


class PageFeature(Strict):
    id: str  # FTR-###: the ``target`` of ``leave_out`` and of ``change`` (line "sentence" or "name")
    name: str
    sentence: str = ""
    mark: Mark = "usual"


class PageGroup(Strict):
    id: str  # a key of catalog/package_groups.yaml
    title: str
    features: list[PageFeature] = Field(default_factory=list)


class PageLeftOut(Strict):
    id: str  # NIN-###: the ``target`` of ``bring_in``
    what: str
    kind: NoKind
    quote: str = ""  # the user's own words
    instead: str = ""


class PageAssumed(Strict):
    """A guess of ours, the ones with a figure first."""

    target: str
    line: str
    text: str
    about: str = ""  # the feature or screen it belongs to, in words
    figure: bool = False
    reason: str = ""


class PageLook(Strict):
    style: str = ""
    colours: str = ""
    colours_are_a_rule: bool = False
    main_screen: str = ""
    liked_app: str = ""
    palette: Palette | None = None
    round: Literal[0, 1, 2] = 1
    density: Literal["calm", "balanced", "full"] = "balanced"
    dark: bool = False
    layout: str = ""
    sketch: ScreenSketch | None = None


class PageSize(Strict):
    band: SizeBand = "small"
    features: int = 0
    screens: int = 0
    set_by_user: bool = False


class PackagePage(Strict):
    session_id: str = ""
    version: int = 0
    brief_hash: str = ""  # what a yes approves, together with ``version``
    language: str = "en"
    title: str = ""
    lines: list[str] = Field(default_factory=list)  # the app in two lines
    please_check: list[PageCheck] = Field(default_factory=list)  # at most five
    groups: list[PageGroup] = Field(default_factory=list)
    left_out: list[PageLeftOut] = Field(default_factory=list)
    assumed: list[PageAssumed] = Field(default_factory=list)
    look: PageLook | None = None
    size: PageSize = Field(default_factory=PageSize)
    approvable: bool = False
    blockers: list[str] = Field(default_factory=list)
