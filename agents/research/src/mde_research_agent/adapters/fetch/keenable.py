"""Keenable's page reader as a ``FetchPort``.

Requests that arrive together are joined into one call (20 addresses with a key, 10 without), after a very short wait, so
``fetch(url)`` stays the only method. Text comes back as markdown and is handed on unchanged. It never raises: a page it
cannot read is a ``FetchedPage`` with a reason, and the caller tries another reader.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
from collections.abc import Callable
from datetime import date
from typing import Any
from urllib.parse import urljoin, urlsplit

from mde_research_agent.adapters.fetch.extract import detect_soft_wall
from mde_research_agent.adapters.keenable import KeenableClient, KeylessNow
from mde_research_agent.adapters.search.common import default_today, parse_published, text_of
from mde_research_agent.core.urls import public_url_problem
from mde_research_agent.ports.fetch import FetchedPage, PageImage, PageLink, SkipReason
from mde_research_agent.ports.search import SearchError

WINDOW_S = 0.05
MAX_CHARS = 50_000
IMAGES = 25
LINKS = 25
MIN_TEXT = 200
_CODE_REASONS: dict[str, SkipReason] = {
    "page_not_found": "not_found",
    "target_paywalled": "paywall",
    "target_blocked": "blocked",
    "public_domain_requires_api_key": "blocked",
    "target_rate_limited": "blocked",
    "fetch_rate_limited": "blocked",
    "target_timeout": "timeout",
    "unsupported_content_type": "unsupported",
}
_ERROR_REASONS: dict[str, SkipReason] = {
    "timeout": "timeout",
    "rate_limited": "blocked",
    "quota": "blocked",
}


class KeenableReader:
    def __init__(
        self,
        client: KeenableClient,
        *,
        window_s: float = WINDOW_S,
        max_chars: int = MAX_CHARS,
        on_billed: Callable[[int], None] | None = None,
        today: Callable[[], date] = default_today,
    ) -> None:
        self.client = client
        self._window = window_s
        self._max_chars = max_chars
        self._on_billed = on_billed
        self._today = today
        self._waiting: dict[str, asyncio.Future[FetchedPage]] = {}
        self._flying: dict[str, asyncio.Future[FetchedPage]] = {}  # asked, not yet answered
        self._timer: asyncio.Task[None] | None = None
        self._sending: set[asyncio.Task[None]] = set()
        self.pages_read = 0  # for the report: how often the service could read a page, and not
        self.pages_failed = 0

    async def aclose(self) -> None:
        await self.client.aclose()

    async def fetch(self, url: str) -> FetchedPage:
        if public_url_problem(url) is not None or len(url) > 8192:
            return FetchedPage(url=url, final_url=url, reason="private")
        # One address is asked for once: the service refuses it twice in a call, and reading it twice costs twice.
        future = self._waiting.get(url) or self._flying.get(url)
        if future is None:
            loop = asyncio.get_running_loop()
            future = self._waiting[url] = loop.create_future()
            if len(self._waiting) >= self.client.max_urls:
                self._send_waiting()
            elif self._timer is None or self._timer.done():
                self._timer = loop.create_task(self._send_after_window())
        return await asyncio.shield(future)

    async def _send_after_window(self) -> None:
        await asyncio.sleep(self._window)
        self._timer = None
        self._send_waiting()

    def _send_waiting(self) -> None:
        batch, self._waiting = self._waiting, {}
        if self._timer is not None:
            self._timer.cancel()
            self._timer = None
        if batch:
            self._flying.update(batch)
            task = asyncio.get_running_loop().create_task(self._send(batch))
            self._sending.add(task)
            task.add_done_callback(self._sending.discard)

    async def _send(self, batch: dict[str, asyncio.Future[FetchedPage]]) -> None:
        left = list(batch)
        reason: SkipReason = "error"
        try:
            while left:
                chunk = left[: self.client.max_urls]
                try:
                    data, _, keyed = await self.client.post("/v1/fetch", self._body(chunk))
                except KeylessNow:
                    continue  # the key was just rejected: cut smaller and send again
                rows = data.get("results") if isinstance(data, dict) else None
                if not isinstance(rows, list):
                    break
                self._book(rows, keyed)
                for url, row in zip(chunk, rows, strict=False):
                    self._answer(batch[url], self._page(url, row))
                left = left[len(chunk) :]
        except SearchError as err:
            reason = _ERROR_REASONS.get(err.kind, "error")
        finally:
            for url, future in batch.items():
                self._flying.pop(url, None)
                if not future.done():
                    self.pages_failed += 1
                    future.set_result(FetchedPage(url=url, final_url=url, reason=reason))

    def _body(self, urls: list[str]) -> dict[str, Any]:
        return {
            "urls": urls,
            "content": {"max_chars": self._max_chars, "images": IMAGES, "links": LINKS},
        }

    def _answer(self, future: asyncio.Future[FetchedPage], page: FetchedPage) -> None:
        if page.ok:
            self.pages_read += 1
        else:
            self.pages_failed += 1
        if not future.done():
            future.set_result(page)

    def _book(self, rows: list[Any], keyed: bool) -> None:
        """Each page says what it cost; report the sum to the credit ledger (advisory)."""
        if not (keyed and self._on_billed):
            return
        total = 0
        for row in rows:
            usage = row.get("usage") if isinstance(row, dict) else None
            amount = usage.get("credits") if isinstance(usage, dict) else None
            if isinstance(amount, int) and not isinstance(amount, bool) and amount > 0:
                total += amount
        if total:
            with contextlib.suppress(Exception):  # a ledger problem never breaks a read
                self._on_billed(total)

    def _page(self, url: str, row: object) -> FetchedPage:
        if not isinstance(row, dict):
            return FetchedPage(url=url, final_url=url, reason="error")
        error = row.get("error")
        if error is not None or row.get("status", "ok") != "ok":
            info = error if isinstance(error, dict) else {}
            status = info.get("status")
            reason = _CODE_REASONS.get(text_of(info.get("code")), "error")
            if row.get("status") == "no_content" and reason == "error":
                reason = "no_content"
            return FetchedPage(
                url=url,
                final_url=url,
                status=status if isinstance(status, int) else None,
                reason=reason,
            )
        final = text_of(row.get("url")) or url
        if public_url_problem(final) is not None:
            return FetchedPage(url=url, final_url=url, reason="private")
        content = row.get("content")
        text = content[: self._max_chars] if isinstance(content, str) else ""
        title = text_of(row.get("title"))
        wall = detect_soft_wall(title, text, final) if text else None
        if not text.strip() or wall:
            return FetchedPage(
                url=url, final_url=final, title=title, reason=wall or "no_content", status=200
            )
        return FetchedPage(
            url=url,
            final_url=final,
            text=text,
            status=200,
            content_type="text/markdown",
            title=title,
            published=parse_published(row.get("published_at"), self._today()),
            text_source="provider",
            content_hash=hashlib.sha256(text.encode("utf-8")).hexdigest(),
            bytes_read=len(text.encode("utf-8")),
            images=tuple(PageImage(u, alt) for u, alt in _entries(row.get("images"), "alt", final)),
            links=tuple(
                PageLink(u, label) for u, label in _entries(row.get("links"), "text", final)
            ),
        )


def _entries(value: object, label: str, base: str) -> list[tuple[str, str]]:
    """``(address, label)`` pairs: full web addresses only, each once."""
    out: dict[str, str] = {}
    for item in value if isinstance(value, list) else ():
        if not isinstance(item, dict):
            continue
        raw = text_of(item.get("url"))
        address = urljoin(base, raw) if raw else ""
        if urlsplit(address).scheme in ("http", "https"):
            out.setdefault(address, " ".join(text_of(item.get(label)).split()))
    return list(out.items())
