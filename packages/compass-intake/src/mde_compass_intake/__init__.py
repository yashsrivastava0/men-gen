"""One reader for Compass exports and Research outputs (copied from Research, contract tests on both sides: D-175).

Public: ``read_export`` (a Compass export in, a graded ``SpecInput`` out), ``check_readiness`` and ``intake`` (can Spec go
on?), ``read_research`` (a ``research.v5`` file in, a typed ``ResearchView`` out), ``pack`` (select what applies to a
need card) and the reader of agent 2's research book (``is_book``, ``sheet_for``, ``ideas_for``). Imports no agent and no model vendor.
"""

from mde_compass_intake.book_reader import (
    BookFind,
    BookIdeas,
    BookSheet,
    ideas_for,
    is_book,
    sheet_for,
    sheet_numbers,
)
from mde_compass_intake.formats import ExportRefused, Normalised, normalise
from mde_compass_intake.package import PackageView, read_package
from mde_compass_intake.reader import read_export
from mde_compass_intake.readiness import Intake, Readiness, check_readiness, intake
from mde_compass_intake.research_reader import ResearchView, pack, read_research
from mde_compass_intake.spec_input import Refusal, SpecInput

__all__ = [
    "BookFind",
    "BookIdeas",
    "BookSheet",
    "ExportRefused",
    "Intake",
    "Normalised",
    "PackageView",
    "Readiness",
    "Refusal",
    "ResearchView",
    "SpecInput",
    "check_readiness",
    "ideas_for",
    "intake",
    "is_book",
    "normalise",
    "pack",
    "read_export",
    "read_package",
    "read_research",
    "sheet_for",
    "sheet_numbers",
]
