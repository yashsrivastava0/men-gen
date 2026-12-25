"""``PicturePort``: load one picture of a public address.

Every redirect is checked again (the same rules as for pages), the type is read from the first bytes and never from a
header, the body is streamed and dropped the moment it passes the size limit, and width and height are read from the
bytes. Animated or broken pictures are ``unsupported``. Nothing is written to disk here.
"""

from __future__ import annotations

import asyncio
import struct
from urllib.parse import urljoin, urlsplit

import httpx

from mde_research_agent.adapters.fetch.http import Resolver, address_is_public, system_resolver
from mde_research_agent.adapters.services import book_user_agent
from mde_research_agent.core.urls import public_url_problem
from mde_research_agent.ports.fetch import FetchedPicture, SkipReason

MAX_BYTES = 5_000_000
MAX_REDIRECTS = 5
_REDIRECTS = frozenset({301, 302, 303, 307, 308})
_ACCEPT = "image/png,image/jpeg,image/webp,image/gif"


def media_type_of(data: bytes) -> str:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return ""


def dimensions(media_type: str, data: bytes) -> tuple[int, int] | None:
    """``(width, height)`` of a whole, still picture; None when it is animated or broken."""
    reader = {"image/png": _png, "image/jpeg": _jpeg, "image/webp": _webp, "image/gif": _gif}
    try:
        size = reader[media_type](data)
    except (KeyError, IndexError, struct.error):
        return None
    return size if size and size[0] > 0 and size[1] > 0 else None


def _png(data: bytes) -> tuple[int, int] | None:
    if data[12:16] != b"IHDR" or b"IEND" not in data[-16:]:
        return None
    at = 8
    while at + 8 <= len(data):
        length, tag = struct.unpack(">I4s", data[at : at + 8])
        if tag == b"acTL":
            return None  # an animated PNG
        if tag == b"IDAT":
            break
        at += 12 + length
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def _jpeg(data: bytes) -> tuple[int, int] | None:
    if b"\xff\xd9" not in data[-64:]:
        return None
    at = 2
    while at + 4 <= len(data):
        if data[at] != 0xFF:
            return None
        marker = data[at + 1]
        if marker == 0xFF:
            at += 1
            continue
        if marker == 0x01 or 0xD0 <= marker <= 0xD8:
            at += 2
            continue
        length = struct.unpack(">H", data[at + 2 : at + 4])[0]
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            height, width = struct.unpack(">HH", data[at + 5 : at + 9])
            return width, height
        if marker == 0xDA or length < 2:
            return None
        at += 2 + length
    return None


def _webp(data: bytes) -> tuple[int, int] | None:
    if struct.unpack("<I", data[4:8])[0] + 8 > len(data):
        return None
    chunk = data[12:16]
    if chunk == b"VP8X":
        if data[20] & 0x02:
            return None  # animated
        return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    if chunk == b"VP8L" and data[20] == 0x2F:
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if chunk == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
        width, height = struct.unpack("<HH", data[26:30])
        return width & 0x3FFF, height & 0x3FFF
    return None


def _gif(data: bytes) -> tuple[int, int] | None:
    width, height = struct.unpack("<HH", data[6:10])
    at = 13 + (3 * (2 << (data[10] & 7)) if data[10] & 0x80 else 0)
    frames = 0
    while at < len(data):
        block = data[at]
        if block == 0x3B:  # the end
            return (width, height) if frames == 1 else None
        if block == 0x21:  # an extension
            at += 2
        elif block == 0x2C:  # one frame
            frames += 1
            flags = data[at + 9]
            at += 10 + (3 * (2 << (flags & 7)) if flags & 0x80 else 0) + 1
        else:
            return None
        while data[at]:
            at += 1 + data[at]
        at += 1
    return None


class PictureFetcher:
    def __init__(
        self,
        client: httpx.AsyncClient,
        *,
        resolve_names: bool = True,
        resolver: Resolver | None = None,
        max_bytes: int = MAX_BYTES,
        timeout_s: float = 20.0,
        user_agent: str = "",  # "" is the neutral name of data/providers.yaml
    ) -> None:
        self._client = client
        self._resolve_names = resolve_names
        self._resolver = resolver or system_resolver
        self._max = max_bytes
        self._timeout = timeout_s
        self._headers = {"Accept": _ACCEPT, "User-Agent": user_agent or book_user_agent()}

    async def fetch_picture(self, url: str) -> FetchedPicture:
        try:
            async with asyncio.timeout(self._timeout * 2):
                return await self._load(url)
        except (httpx.TimeoutException, TimeoutError):
            return FetchedPicture(url, reason="timeout")
        except Exception:  # the contract: never raises
            return FetchedPicture(url, reason="error")

    async def _refusal(self, url: str) -> SkipReason | None:
        problem = public_url_problem(url)
        if problem is not None:
            return "error" if problem in ("invalid_url", "scheme", "no_host") else "private"
        if not self._resolve_names:
            return None
        host = (urlsplit(url).hostname or "").rstrip(".")
        try:
            addresses = await self._resolver(host)
        except (OSError, UnicodeError):
            return "error"
        if not addresses:
            return "error"
        if not all(address_is_public(raw) for raw in addresses):
            return "private"
        return None

    async def _load(self, url: str) -> FetchedPicture:
        current = url
        for _ in range(MAX_REDIRECTS + 1):
            if reason := await self._refusal(current):
                return FetchedPicture(url, reason=reason)
            async with self._client.stream(
                "GET", current, headers=self._headers, timeout=self._timeout, follow_redirects=False
            ) as response:
                status = response.status_code
                if status in _REDIRECTS and (location := response.headers.get("location")):
                    current = urljoin(current, location.strip())
                    continue
                if status in (404, 410):
                    return FetchedPicture(url, reason="not_found")
                if status != 200:
                    return FetchedPicture(
                        url, reason="blocked" if status in (403, 429) else "error"
                    )
                data = bytearray()
                async for chunk in response.aiter_bytes():
                    data += chunk
                    if len(data) > self._max:
                        return FetchedPicture(url, reason="too_large")
            body = bytes(data)
            media = media_type_of(body)
            size = dimensions(media, body) if media else None
            if size is None:
                return FetchedPicture(url, reason="unsupported")
            return FetchedPicture(url, data=body, media_type=media, width=size[0], height=size[1])
        return FetchedPicture(url, reason="error")
