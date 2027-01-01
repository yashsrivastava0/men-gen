"""Unit tests (no database): URL handling, JSON helpers, engine settings, static conformance."""

from __future__ import annotations

import asyncio
import sys
from datetime import UTC, datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from mde_core.settings import Settings
from mde_persistence import db, jsonutil

# --------------------------------------------------------------------------- urls


@pytest.mark.parametrize(
    "raw",
    [
        "postgresql://u:p@h:1/d",
        "postgres://u:p@h:1/d",
        "postgresql+psycopg://u:p@h:1/d",
    ],
)
def test_normalize_url_always_selects_psycopg_3(raw: str) -> None:
    url = db.normalize_url(raw)
    assert url.drivername == "postgresql+psycopg"
    assert (url.host, url.port, url.database, url.username) == ("h", 1, "d", "u")
    assert db.normalize_url(url) == url


@pytest.mark.parametrize(
    "raw",
    [
        "sqlite:///x.db",
        "sqlite+aiosqlite:///x.db",
        "mysql://u@h/d",
        "postgresql+asyncpg://u@h/d",
        "postgresql+psycopg2://u@h/d",
    ],
)
def test_normalize_url_refuses_other_databases_and_drivers(raw: str) -> None:
    with pytest.raises(ValueError):
        db.normalize_url(raw)


def test_redact_url_hides_the_password() -> None:
    shown = db.redact_url("postgresql+psycopg://mde:s3cret@127.0.0.1:54329/mde")
    assert "s3cret" not in shown and "mde" in shown and "***" in shown


def test_create_engine_has_a_small_pool_and_uses_settings() -> None:
    settings = Settings(database_url="postgresql://u:p@127.0.0.1:1/unused")
    engine = db.create_engine(settings)
    assert isinstance(engine, AsyncEngine)
    assert engine.url.drivername == "postgresql+psycopg" and engine.url.database == "unused"
    pool = engine.sync_engine.pool
    assert getattr(pool, "size")() == db.POOL_SIZE == 5  # noqa: B009
    assert getattr(pool, "_max_overflow") == 0  # noqa: B009
    explicit = db.create_engine(settings, url="postgresql://u:p@127.0.0.1:1/other")
    assert explicit.url.database == "other"


def test_selector_loop_policy_is_applied_on_windows() -> None:
    db.ensure_selector_loop_policy()
    if sys.platform == "win32":
        assert isinstance(asyncio.get_event_loop_policy(), asyncio.WindowsSelectorEventLoopPolicy)


# --------------------------------------------------------------------------- json helpers


def test_strip_nul_cleans_strings_keys_and_nested_values() -> None:
    dirty = {"a\x00": ["x\x00y", {"k": "v\x00"}, 3, None, True], "n": 1.5}
    assert jsonutil.strip_nul(dirty) == {"a": ["xy", {"k": "v"}, 3, None, True], "n": 1.5}
    assert jsonutil.clean_text("a\x00b") == "ab" and jsonutil.clean_text(None) is None


def test_utc_normalises_database_timestamps() -> None:
    ist = timezone(timedelta(hours=5, minutes=30))
    local = datetime(2026, 11, 8, 17, 30, tzinfo=ist)
    assert jsonutil.utc(local) == datetime(2026, 11, 8, 12, 0, tzinfo=UTC)
    assert jsonutil.utc(local).utcoffset() == timedelta(0)  # type: ignore[union-attr]
    assert jsonutil.utc(datetime(2026, 11, 8, 12, 0)) == datetime(  # noqa: DTZ001
        2026, 11, 8, 12, 0, tzinfo=UTC
    )
    assert jsonutil.utc(None) is None
    assert jsonutil.utc_required(local).tzinfo is not None
