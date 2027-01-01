"""Log redaction (brief 7.11, 9.1): a key value or key-like text never reaches a log line.

Two layers: the structlog processor on its own and the stdlib logging bridge.
"""

from __future__ import annotations

import io
import logging

import structlog

from mde_core.logging import configure_logging, get_logger, register_secrets

FAKE_KEY = "sk-test-LOGLOGLOGLOGLOGLOGLOGLOGLOG0123456789"  # secret-scan: allow
GITHUB = "ghp_abcdefghijklmnopqrstuvwxyz0123456789"  # secret-scan: allow


def test_the_processor_scrubs_registered_values_and_key_like_text() -> None:
    buffer = io.StringIO()
    configure_logging("DEBUG", json=True, stream=buffer)
    try:
        register_secrets([FAKE_KEY])
        log = get_logger("security-test")
        log.info(
            "event_with_secrets",
            token=FAKE_KEY,
            note=f"hello {FAKE_KEY} and {GITHUB}",
            nested={"a": [FAKE_KEY, {"b": GITHUB}]},
            password="password = Tr0ub4dor3xyzQ9",  # secret-scan: allow
        )
        try:
            raise RuntimeError(f"upstream said: invalid key {FAKE_KEY}")
        except RuntimeError:
            log.exception("failed_with_secret_in_the_traceback")
    finally:
        structlog.reset_defaults()
        logging.basicConfig(level=logging.WARNING, force=True)
    text = buffer.getvalue()
    assert "event_with_secrets" in text and "failed_with_secret_in_the_traceback" in text
    assert FAKE_KEY not in text and GITHUB not in text and "Tr0ub4dor3xyzQ9" not in text
    assert "[REDACTED]" in text


def test_stdlib_log_lines_are_scrubbed_too() -> None:
    """GAP-6 (fixed): records written through the stdlib ``logging`` module are scrubbed by the filter ``configure_logging`` installs."""
    buffer = io.StringIO()
    configure_logging("DEBUG", json=True, stream=buffer)
    try:
        logging.getLogger("stdlib-test").warning("stdlib line with %s", GITHUB)
    finally:
        structlog.reset_defaults()
        logging.basicConfig(level=logging.WARNING, force=True)
    assert "stdlib line" in buffer.getvalue()
    assert GITHUB not in buffer.getvalue()
