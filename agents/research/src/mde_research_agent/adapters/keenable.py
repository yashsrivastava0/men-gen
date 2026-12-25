"""One small client for the Keenable API, shared by search and page reader. Plain ``httpx``, no SDK.

What the whole process has to agree on lives here, because the service counts per key, not per adapter:

* ``Brake``: one gap between calls, below the limit of 10 calls a second;
* ``KeyState``: a key that got a 401 is never sent again (the keyless address is used instead), and a key that ran out of
  credits (402) is not tried again. Both can be read, for the trace and the preflight.

With a key the call carries ``X-API-Key``. Without one it goes to the ``/public`` address with a neutral title header
(never our product name) and reads at most 10 pages a call.
"""

from __future__ import annotations

import asyncio
import threading
import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field
from typing import Any

import httpx

from mde_research_agent.adapters.search.common import (
    Secret,
    error_from_response,
    parse_retry_after,
    transport_error,
)
from mde_research_agent.ports.search import SearchError
from mde_research_agent.spend.credits import key_fingerprint

BASE_URL = "https://api.keenable.ai"
NEUTRAL_TITLE = "page-reader"
NEUTRAL_USER_AGENT = "Mozilla/5.0 (compatible; page-reader/1.0)"
MAX_URLS_KEYED = 20
MAX_URLS_KEYLESS = 10
MIN_GAP_S = 0.15  # the service takes 10 calls a second; at 9 it still refused some of a burst
MAX_WAIT_S = 30.0  # a longer Retry-After is not waited for: the reserve service is quicker
TRIES = 3
TRIES_TOO_FAST = 7  # a 429 only asks to slow down: worth more patience than an error
_RETRY_STATUS = frozenset({422, 500, 502, 503, 504, 529})


class KeylessNow(Exception):
    """The key was just rejected and the request is too big for the keyless address: cut it and send it again."""


class Brake:
    """Keeps a minimum gap between the calls of everyone who shares it (also across event loops and threads)."""

    def __init__(
        self,
        gap_s: float = MIN_GAP_S,
        clock: Callable[[], float] = time.monotonic,
        sleeper: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self.gap_s = gap_s
        self._clock, self._sleep = clock, sleeper
        self._next = 0.0
        self._lock = threading.Lock()

    async def wait(self) -> None:
        with self._lock:  # take a slot first, then sleep, so two waiters never share one
            now = self._clock()
            slot = max(now, self._next)
            self._next = slot + self.gap_s
        if slot > now:
            await self._sleep(slot - now)

    def hold(self, seconds: float) -> None:
        """Nobody calls for so long: when the service says "too fast" to one, the others would only be refused too."""
        with self._lock:
            self._next = max(self._next, self._clock() + seconds)


@dataclass
class KeyState:
    """What is known about keys, by fingerprint (never the key itself)."""

    rejected: set[str] = field(default_factory=set)
    used_up: set[str] = field(default_factory=set)


PROCESS_BRAKE = Brake()
PROCESS_STATE = KeyState()


def key_was_rejected(key: str, state: KeyState = PROCESS_STATE) -> bool:
    return key_fingerprint(key) in state.rejected


def key_is_used_up(key: str, state: KeyState = PROCESS_STATE) -> bool:
    return key_fingerprint(key) in state.used_up


def _sendable(key: str) -> bool:
    return key.isascii() and all(33 <= ord(c) < 127 for c in key)


def _body_code(response: httpx.Response) -> tuple[str, bool | None]:
    try:
        data = response.json()
    except ValueError:
        return "", None
    if not isinstance(data, dict):
        return "", None
    retry = data.get("retryable")
    return str(data.get("code") or ""), retry if isinstance(retry, bool) else None


class KeenableClient:
    """``post(path, body)`` returns ``(json, latency in ms, was a key used)`` or raises ``SearchError``."""

    def __init__(
        self,
        api_key: str | None,
        *,
        client: httpx.AsyncClient | None = None,
        base_url: str = BASE_URL,
        timeout_s: float = 45.0,
        brake: Brake | None = None,
        state: KeyState | None = None,
        sleeper: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        key = (api_key or "").strip()
        self._secret = Secret(key) if key else None
        self.fingerprint = key_fingerprint(key) if key else None
        self._client = client
        self._owns_client = client is None
        self._base = base_url.rstrip("/")
        self._timeout = timeout_s
        self.brake = brake or PROCESS_BRAKE
        self.state = state or PROCESS_STATE
        self._sleep = sleeper
        if key and not _sendable(key):
            self.state.rejected.add(key_fingerprint(key))

    def __repr__(self) -> str:
        return f"KeenableClient(keyless={self.keyless})"

    @property
    def key_rejected(self) -> bool:
        return self.fingerprint is not None and self.fingerprint in self.state.rejected

    @property
    def out_of_credits(self) -> bool:
        return self.fingerprint is not None and self.fingerprint in self.state.used_up

    @property
    def keyless(self) -> bool:
        return self._secret is None or self.key_rejected

    @property
    def max_urls(self) -> int:
        return MAX_URLS_KEYLESS if self.keyless else MAX_URLS_KEYED

    async def aclose(self) -> None:
        if self._owns_client and self._client is not None:
            client, self._client = self._client, None
            await client.aclose()

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=self._timeout)
        return self._client

    async def post(self, path: str, body: Mapping[str, Any]) -> tuple[Any, int, bool]:
        attempt = 0
        while True:
            keyed = not self.keyless
            if keyed and self.out_of_credits:
                raise SearchError("quota", "Keenable credits are used up")
            if not keyed and len(body.get("urls", ())) > MAX_URLS_KEYLESS:
                raise KeylessNow()
            headers = {"User-Agent": NEUTRAL_USER_AGENT, "Accept": "application/json"}
            if keyed and self._secret is not None:
                headers["X-API-Key"] = self._secret.reveal()
                url = f"{self._base}{path}"
            else:
                headers["X-Keenable-Title"] = NEUTRAL_TITLE
                url = f"{self._base}{path}/public"
            await self.brake.wait()
            attempt += 1
            started = time.monotonic()
            try:
                response = await self._get_client().post(
                    url,
                    json=dict(body),
                    headers=headers,
                    timeout=self._timeout,
                    follow_redirects=False,  # a redirect must never carry the key elsewhere
                )
            except (httpx.HTTPError, TimeoutError) as exc:
                if attempt >= TRIES:
                    raise transport_error("Keenable", exc) from exc
                await self._sleep(2.0 ** (attempt - 1))
                continue
            status = response.status_code
            if 200 <= status < 300:
                try:
                    data = response.json()
                except ValueError as exc:
                    raise SearchError(
                        "bad_response", "Keenable sent a body that is not JSON"
                    ) from exc
                return data, int((time.monotonic() - started) * 1000), keyed
            code, retryable = _body_code(response)
            if status == 401 and keyed and self.fingerprint is not None:
                self.state.rejected.add(self.fingerprint)
                attempt = 0  # the keyless address gets its own tries
                continue
            if status == 402 and keyed and self.fingerprint is not None:
                if code in ("", "insufficient_credits"):
                    self.state.used_up.add(self.fingerprint)
                    raise SearchError("quota", "Keenable credits are used up", status=402)
            elif status == 429:
                asked = parse_retry_after(response.headers.get("retry-after"))
                wait = max(asked or 0.0, min(2.0 ** (attempt - 1), MAX_WAIT_S))
                if (
                    retryable is not False
                    and attempt < TRIES_TOO_FAST
                    and (asked or 0) <= MAX_WAIT_S
                ):
                    self.brake.hold(wait)  # the next turn of the loop waits for it
                    continue
            elif status in _RETRY_STATUS and retryable is not False and attempt < TRIES:
                asked = parse_retry_after(response.headers.get("retry-after"))
                await self._sleep(min(asked or 2.0 ** (attempt - 1), MAX_WAIT_S))
                continue
            raise error_from_response("Keenable", response, self._secret)
