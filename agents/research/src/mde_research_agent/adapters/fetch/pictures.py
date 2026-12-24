"""``PageFetcher``: our own reader, which also gives a picture when the address is one.

It is ``HttpFetcher`` (public addresses only, checked at every redirect hop; robots; size read as it streams; no
cookies) with one more kind of answer. What a picture is, is decided by the first bytes of the file, never by its name.
"""

from __future__ import annotations

import hashlib
from urllib.parse import urlsplit

import httpx

from mde_research_agent.adapters.fetch.extract import split_content_type
from mde_research_agent.adapters.fetch.http import HttpFetcher, _Skip, _State
from mde_research_agent.ports.fetch import FetchedPage

PICTURE_MAX_BYTES = 5 * 1024 * 1024
_ENDINGS = (".png", ".jpg", ".jpeg", ".webp", ".gif")
_UNTYPED = frozenset({"", "application/octet-stream", "binary/octet-stream"})


def looks_like_picture(url: str) -> bool:
    """Only a hint for which reader to ask first; the bytes decide what it is."""
    return urlsplit(url).path.lower().endswith(_ENDINGS)


def picture_type(head: bytes) -> str:
    """The mime type by the file's first bytes; "" when it is not a picture we take."""
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    return ""


class PageFetcher(HttpFetcher):
    async def _consume(self, state: _State, response: httpx.Response) -> FetchedPage:
        media, _ = split_content_type(response.headers.get("content-type", ""))
        is_picture = media.startswith("image/") or (
            media in _UNTYPED and looks_like_picture(state.final_url)
        )
        if not (is_picture and 200 <= response.status_code < 300):
            return await super()._consume(state, response)
        state.status, state.content_type = response.status_code, media
        declared = response.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > self._max_bytes:
            raise _Skip("too_large")
        body, _ = await self._read_body(state, response, sniff=False)
        mime = picture_type(body[:16])
        if not mime:
            raise _Skip("unsupported")
        return FetchedPage(
            url=state.url,
            final_url=state.final_url,
            status=state.status,
            content_type=mime,
            content_hash=hashlib.sha256(body).hexdigest(),
            bytes_read=len(body),
            picture=body,
        )
