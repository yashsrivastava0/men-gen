"""The build book of agent 3 (prompt 16, D-320 to D-322): records, checks by code, printer, drawing, cutting.

The fixed half ("works") says exactly how the app works; the free half ("looks") offers how it can look, move and feel.
Agent 4 reads this package later; it imports no agent and not the reader of the package (``.importlinter``).
"""

from .base import ORIGINS, Flag, Line, NotNeeded, PackageLine, Rec, Refused, Sourced
from .book import BOOK_SCHEMA, RECORDS_FILE, Book, BookMeta, dumps, load, loads, put, walk
from .checking import CheckInput, Finding
from .limits import BookLimits, limits

__all__ = [
    "BOOK_SCHEMA",
    "ORIGINS",
    "RECORDS_FILE",
    "Book",
    "BookLimits",
    "BookMeta",
    "CheckInput",
    "Finding",
    "Flag",
    "Line",
    "NotNeeded",
    "PackageLine",
    "Rec",
    "Refused",
    "Sourced",
    "dumps",
    "limits",
    "load",
    "loads",
    "put",
    "walk",
]
