"""The four calls of Verify on a book: the same thing, contradictions, thin screens, a richer look."""

from __future__ import annotations

from mde_spec_core.verify_port import PortCallSpec
from mde_verify_agent.book.calls.clash.spec import CALL as CLASH
from mde_verify_agent.book.calls.enrich.spec import CALL as ENRICH
from mde_verify_agent.book.calls.same.spec import CALL as SAME
from mde_verify_agent.book.calls.thin.spec import CALL as THIN

CALLS: tuple[PortCallSpec, ...] = (SAME, CLASH, THIN, ENRICH)

__all__ = ["CALLS", "CLASH", "ENRICH", "SAME", "THIN"]
