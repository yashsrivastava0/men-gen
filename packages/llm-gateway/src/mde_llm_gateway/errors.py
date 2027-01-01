"""Gateway error classes.

Most errors live in :mod:`mde_core.errors` (shared hierarchy); this module re-exports the ones the
gateway raises and adds the one that only exists here.
"""

from __future__ import annotations

from mde_core.errors import (
    BudgetExceeded,
    CallCancelled,
    CassetteMissing,
    CircuitOpen,
    ConfigError,
    GatewayError,
    LedgerIntegrityError,
    LiveCallForbidden,
    MdeError,
    NotFound,
    ProviderError,
    StructuredOutputError,
    UnknownModelPrice,
    UntrustedWithTools,
    ValidationFailed,
)

__all__ = [
    "ERROR_CLASSES",
    "BudgetExceeded",
    "CallCancelled",
    "CassetteMissing",
    "CircuitOpen",
    "ConfigError",
    "DeadlineExceeded",
    "GatewayError",
    "LedgerIntegrityError",
    "LiveCallForbidden",
    "MdeError",
    "NotFound",
    "ProviderError",
    "StructuredOutputError",
    "UnknownModelPrice",
    "UntrustedWithTools",
    "ValidationFailed",
]


class DeadlineExceeded(GatewayError):
    """``ctx.deadline`` passed before (or while) the call could be made."""

    code = "deadline_exceeded"


ERROR_CLASSES: dict[str, type[MdeError]] = {
    cls.code: cls
    for cls in (
        BudgetExceeded,
        CallCancelled,
        CassetteMissing,
        CircuitOpen,
        ConfigError,
        DeadlineExceeded,
        GatewayError,
        LedgerIntegrityError,
        LiveCallForbidden,
        NotFound,
        ProviderError,
        StructuredOutputError,
        UnknownModelPrice,
        UntrustedWithTools,
        ValidationFailed,
    )
}
