"""KeenableReader: ``POST /v1/fetch`` as a ``FetchPort``.

Calls of ``fetch`` that come within about 30 ms of each other go out as one request (up to 20 pages, 10 on the keyless
address). Every page comes back with its text as markdown, its pictures (with the text around each) and its links with
the tracking noise cut off. A page the service cannot read comes back with a reason; ``fetch`` never raises.
"""

from __future__ import annotations

import asyncio
import re
import unicodedata
from collections.abc import Callable
from datetime import date
from typing import Any
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

from mde_research_agent.adapters.fetch.extract import content_hash, detect_soft_wall
from mde_research_agent.adapters.search.common import default_today, parse_published, text_of
from mde_research_agent.adapters.search.keenable import (
    KeenableClient,
    Keyless,
    PageRefused,
    usage_of,
)
from mde_research_agent.adapters.services import tracking
from mde_research_agent.core.urls import public_url_problem
from mde_research_agent.ports.fetch import FetchedPage, PageImage, PageLink, SkipReason
from mde_research_agent.ports.search import SearchError

BATCH_KEYED, BATCH_KEYLESS = 20, 10
GATHER_S = 0.03
MAX_CHARS = 50_000
MAX_IMAGES = 25
MAX_LINKS = 150  # the service allows 1,000 for the same price; an index page needs them
NEAR_CHARS = 160
MIN_TEXT_CHARS = 80

_REASONS: dict[str, SkipReason] = {
    "target_blocked": "blocked",
    "public_domain_requires_api_key": "blocked",
    "fetch_rate_limited": "blocked",
    "target_rate_limited": "blocked",
    "page_not_found": "not_found",
    "not_stored": "not_found",
    "target_wrong_page": "no_content",  # the site showed the service another page: our own reader tries
    "target_paywalled": "paywall",
    "content_not_extracted": "no_content",
    "private_url_not_allowed": "private",
    "target_timeout": "timeout",
}
_MD_IMAGE = re.compile(r"!\[([^\]]*)\]\([^)]*\)")
_MD_LINK = re.compile(r"\[([^\]]*)\]\([^)]*\)")


def clean_link(url: str, base: str = "") -> str:
    """An absolute http(s) link without tracking parameters and text fragments, or ""."""
    full = urljoin(base, url.strip()) if base else url.strip()
    try:
        parts = urlsplit(full)
    except ValueError:
        return ""
    if parts.scheme.lower() not in ("http", "https") or not parts.netloc:
        return ""
    exact, prefixes = tracking()
    query = urlencode(
        [
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if k.lower() not in exact and not k.lower().startswith(prefixes)
        ]
    )
    fragment = "" if parts.fragment.startswith(":~:") else parts.fragment
    return urlunsplit((parts.scheme, parts.netloc, parts.path, query, fragment))


def _plain(text: str) -> str:
    text = _MD_LINK.sub(r"\1", _MD_IMAGE.sub(" ", text))
    text = re.sub(r"!?\[|\]\([^)\s]*\)?|^\S*\)|[*_`#>|]+", " ", text)
    return " ".join(text.split())


def near_text(content: str, url: str, alt: str) -> str:
    """About 160 characters of plain text around the picture's place; "" when its place cannot be told."""
    at, end = content.find(url), 0
    if at >= 0:
        start = content.rfind("![", max(0, at - 400), at)
        start = start if start >= 0 else at
        close = content.find(")", at + len(url))
        end = close + 1 if close >= 0 else at + len(url)
        at = start
    elif alt and (at := content.find(alt)) >= 0:
        end = at + len(alt)
    else:
        return ""
    half = NEAR_CHARS // 2
    before = _plain(content[max(0, at - 3 * half) : at])[-half:]
    after = _plain(content[end : end + 3 * half])[:half]
    return f"{before} {after}".strip()


class KeenableReader:
    def __init__(
        self,
        client: KeenableClient,
        *,
        gather_s: float = GATHER_S,
        today: Callable[[], date] = default_today,
        on_credits: Callable[[int], None] | None = None,
    ) -> None:
        self.client = client
        self._gather = gather_s
        self._today = today
        self._on_credits = on_credits
        self.paid_micros = 0  # money for pages read from the prepaid balance
        self._open: dict[str, list[asyncio.Future[FetchedPage]]] = {}
        self._timer: asyncio.Task[None] | None = None
        self._running: set[asyncio.Task[None]] = set()

    def __repr__(self) -> str:
        return f"KeenableReader({self.client!r})"

    @property
    def batch_size(self) -> int:
        return BATCH_KEYLESS if self.client.keyless else BATCH_KEYED

    async def fetch(self, url: str) -> FetchedPage:
        if public_url_problem(url) is not None:
            return _failed(url, "private")
        waiting: asyncio.Future[FetchedPage] = asyncio.get_running_loop().create_future()
        self._open.setdefault(url, []).append(waiting)
        if len(self._open) >= self.batch_size:
            self._send_open()
        elif self._timer is None:
            self._timer = asyncio.create_task(self._later())
        return await waiting

    async def _later(self) -> None:
        await asyncio.sleep(self._gather)
        self._timer = None
        self._send_open()

    def _send_open(self) -> None:
        if self._timer is not None and self._timer is not asyncio.current_task():
            self._timer.cancel()
            self._timer = None
        batch, self._open = self._open, {}
        if batch:
            task = asyncio.create_task(self._read(batch))
            self._running.add(task)
            task.add_done_callback(self._running.discard)

    async def _read(self, batch: dict[str, list[asyncio.Future[FetchedPage]]]) -> None:
        urls = list(batch)
        try:
            pages = await self._pages(urls)
        except Exception:  # the promise is: never raises
            pages = {}
        for url, waiters in batch.items():
            page = pages.get(url) or _failed(url, "error")
            for w in waiters:
                if not w.done():
                    w.set_result(page)

    async def _pages(self, urls: list[str]) -> dict[str, FetchedPage]:
        size = self.batch_size
        if len(urls) > size:
            out: dict[str, FetchedPage] = {}
            for i in range(0, len(urls), size):
                out.update(await self._pages(urls[i : i + size]))
            return out
        body = {
            "urls": urls,
            "content": {"max_chars": MAX_CHARS, "images": MAX_IMAGES, "links": MAX_LINKS},
        }
        try:
            data = await self.client.post("/v1/fetch", body)
        except Keyless:
            return await self._pages(urls)  # keyless now: perhaps in smaller batches
        except PageRefused as exc:
            # the whole call fails when every page of it fails the same way
            reason = _REASONS.get(exc.code) or ("no_content" if exc.status == 422 else "error")
            return {u: _failed(u, reason, exc.status) for u in urls}
        except SearchError as exc:
            reason = {"timeout": "timeout", "rate_limited": "blocked"}.get(exc.kind, "error")
            return {u: _failed(u, reason, exc.status) for u in urls}  # type: ignore[arg-type]
        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(results, list):
            return {}
        out = {}
        credits = 0
        for url, entry in zip(urls, results, strict=False):
            if not isinstance(entry, dict):
                continue
            used, micros, _ = usage_of(entry)
            credits += used
            self.paid_micros += micros
            out[url] = self._page(url, entry)
        if credits and self._on_credits is not None:
            self._on_credits(credits)
        return out

    def _page(self, url: str, entry: dict[str, Any]) -> FetchedPage:
        error = entry.get("error")
        if isinstance(error, dict):
            status = error.get("status") if isinstance(error.get("status"), int) else None
            reason = _REASONS.get(str(error.get("code"))) or (
                "no_content" if status == 422 else "not_found" if status == 404 else "error"
            )
            return _failed(url, reason, status)
        content = entry.get("content")
        text = unicodedata.normalize("NFC", content).strip() if isinstance(content, str) else ""
        text = text.replace("\x00", "")[:MAX_CHARS]
        title = text_of(entry.get("title"))
        if len(text) < MIN_TEXT_CHARS:
            return _failed(url, "no_content", 200, title)
        if wall := detect_soft_wall(title, text, url):
            return _failed(url, wall, 200, title)
        return FetchedPage(
            url=url,
            final_url=url,
            text=text,
            status=200,
            content_type="text/markdown",
            title=title,
            published=parse_published(entry.get("published_at"), self._today()),
            text_source="provider",
            content_hash=content_hash(text),
            bytes_read=len(text.encode("utf-8")),
            images=_images(entry.get("images"), text, url),
            links=_links(entry.get("links"), url),
        )


def _failed(
    url: str, reason: SkipReason, status: int | None = None, title: str = ""
) -> FetchedPage:
    return FetchedPage(url=url, final_url=url, status=status, reason=reason, title=title)


def _images(raw: object, content: str, base: str) -> tuple[PageImage, ...]:
    out: list[PageImage] = []
    seen: set[str] = set()
    for item in raw if isinstance(raw, list) else []:
        if not isinstance(item, dict) or not (src := text_of(item.get("url"))):
            continue
        full = urljoin(base, src)  # picture addresses keep their parameters: they may be signed
        if full in seen or urlsplit(full).scheme not in ("http", "https"):
            continue
        seen.add(full)
        alt = " ".join(text_of(item.get("alt")).split())
        out.append(PageImage(full, alt, near_text(content, src, alt)))
    return tuple(out)


def _links(raw: object, base: str) -> tuple[PageLink, ...]:
    out: dict[str, PageLink] = {}
    for item in raw if isinstance(raw, list) else []:
        if not isinstance(item, dict) or not (href := text_of(item.get("url"))):
            continue
        link = clean_link(href, base)
        if link and link not in out:
            out[link] = PageLink(link, " ".join(text_of(item.get("text")).split()))
    return tuple(out.values())
