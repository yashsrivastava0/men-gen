"""robots.txt: parse one file with our own RFC 9309 matcher, and cache the answer per host.

* ``parse_robots(status, body, user_agent=...)`` turns what a ``/robots.txt`` request returned into
  ``RobotsRules``. The status decides first, as in RFC 9309: 2xx parse the body; 4xx (and a file we
  could not get at all) allow everything; 5xx disallow everything for that host.
* ``RobotsCache`` asks a loader for ``<origin>/robots.txt`` once per host (concurrent callers share
  one load) and answers ``allowed(url)``. The cache lives on the instance: no global state.
* ``Crawl-delay`` is only exposed (``crawl_delay(host)``); nothing here sleeps.

The matching is our own code, because the stdlib ``urllib.robotparser`` does not follow RFC 9309
(it takes the first matching rule in file order and has no wildcards):

* Groups: the user agent is matched by its product token (``MobigenResearchBot/1.0 (...)`` ->
  ``mobigenresearchbot``), exactly and case-insensitively. Every group that names it applies (they
  are merged); if none does, every ``*`` group applies; with neither, nothing is disallowed.
* Rules: ``Allow`` and ``Disallow`` patterns are matched from the start of the path plus query.
  ``*`` matches any run of characters and a final ``$`` anchors the end. The longest matching
  pattern wins and ``Allow`` wins a tie. An empty value is no rule. ``/robots.txt`` is always
  allowed.
* Percent-encoding is made comparable on both sides first (RFC 9309 2.2.2): bytes outside visible
  ASCII are percent-encoded, ``%xx`` of an unreserved character is decoded, other ``%xx`` get
  upper-case hex.
* Comments, blank lines, a BOM, CRLF, unknown fields and the case of field names are handled. Only
  the first ``ROBOTS_MAX_BYTES`` are read (a line cut there is dropped). No regex is built from the
  file: a pattern is split on ``*`` and its pieces are found with plain string searches, so one
  rule costs time linear in the path.
* ``Crawl-delay`` is a whole number of seconds (anything else is ignored), taken from the group
  that applies; the last one written in a group counts.
"""

from __future__ import annotations

import asyncio
import re
import string
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Final
from urllib.parse import urlsplit

ROBOTS_MAX_BYTES: Final = 512 * 1024  # RFC 9309: parse at least 500 KiB, ignore the rest

# What a loader returns: (status code, body bytes), or None when robots.txt could not be fetched
# (network error, timeout, refused address, too many redirects).
RobotsResponse = tuple[int, bytes]
RobotsLoader = Callable[[str], Awaitable[RobotsResponse | None]]

_TOKEN: Final = re.compile(r"[A-Za-z0-9_-]+")
_RULE_FIELDS: Final = {"allow": True, "disallow": False}
_UNRESERVED: Final = frozenset(string.ascii_letters + string.digits + "-._~")
# a percent-escape, or one character outside visible ASCII (space, controls, non-ASCII)
_TO_NORMALISE: Final = re.compile(r"%[0-9A-Fa-f]{2}|[^\x21-\x7e]")
_WHOLE_SECONDS: Final = re.compile(r"[0-9]+")


def product_token(user_agent: str) -> str:
    """``'MobigenResearchBot/1.0 (product research)'`` -> ``'MobigenResearchBot'`` (``*`` if none)."""
    found = _TOKEN.match(user_agent.strip())
    return found.group(0) if found else "*"


def origin_of(url: str) -> str | None:
    """``scheme://host[:port]`` (lowercase, default port dropped), or None for a non-http(s) URL."""
    try:
        parts = urlsplit(url.strip())
        port = parts.port
    except ValueError:
        return None
    scheme = parts.scheme.lower()
    host = (parts.hostname or "").lower()
    if scheme not in ("http", "https") or not host:
        return None
    shown = f"[{host}]" if ":" in host else host
    default = 80 if scheme == "http" else 443
    return f"{scheme}://{shown}" + (f":{port}" if port not in (None, default) else "")


# ------------------------------------------------------------------------------ RFC 9309 matching


def _normalise_one(found: re.Match[str]) -> str:
    text = found.group(0)
    if text[0] == "%":
        char = chr(int(text[1:], 16))
        return char if char in _UNRESERVED else text.upper()
    return "".join(f"%{byte:02X}" for byte in text.encode("utf-8", errors="replace"))


def _normalise(text: str) -> str:
    """Percent-encoding made comparable (RFC 9309 2.2.2): ``/caf%c3%a9``, ``/café`` and
    ``/caf%C3%A9`` all become ``/caf%C3%A9``; ``/%7Euser`` becomes ``/~user``; ``%2F`` stays."""
    return _TO_NORMALISE.sub(_normalise_one, text)


@dataclass(frozen=True)
class _Rule:
    """One ``Allow`` or ``Disallow`` line: its pattern split on ``*``, and whether ``$`` ends it."""

    allow: bool
    length: int  # specificity: the length of the (normalised) pattern
    pieces: tuple[str, ...]
    anchored: bool

    @classmethod
    def build(cls, allow: bool, value: str) -> _Rule | None:
        pattern = _normalise(value)
        if not pattern:
            return None  # an empty Allow or Disallow is no rule
        anchored = pattern.endswith("$")  # only a final $ is the anchor; elsewhere it is literal
        body = pattern[:-1] if anchored else pattern
        return cls(allow, len(pattern), tuple(body.split("*")), anchored)

    def matches(self, target: str) -> bool:
        """Leftmost search for each piece between the wildcards: no backtracking."""
        first, last = self.pieces[0], self.pieces[-1]
        if len(self.pieces) == 1:
            return target == first if self.anchored else target.startswith(first)
        if not target.startswith(first):
            return False
        position = len(first)
        for piece in self.pieces[1:-1]:
            found = target.find(piece, position)
            if found < 0:
                return False
            position = found + len(piece)
        if self.anchored:
            return len(target) - len(last) >= position and target.endswith(last)
        return target.find(last, position) >= 0


@dataclass
class _Group:
    agents: list[str] = field(default_factory=list[str])
    lines: list[tuple[bool, str]] = field(default_factory=list[tuple[bool, str]])  # (allow, value)
    delay: float | None = None


def _agent_of(value: str) -> str:
    """The product token a ``User-agent`` line names, lowercase: ``*``, a token, or ``''``."""
    words = value.split(None, 1)
    if words and words[0] == "*":
        return "*"
    found = _TOKEN.match(value)
    return found.group(0).lower() if found else ""


def _whole_seconds(value: str) -> float | None:
    if not _WHOLE_SECONDS.fullmatch(value):
        return None
    try:
        return float(int(value))
    except (ValueError, OverflowError):  # absurdly long numbers
        return None


def _decode(body: bytes) -> str:
    if len(body) >= ROBOTS_MAX_BYTES:
        # the rest is ignored (RFC 9309 2.5); a line cut at the cap is not a rule
        kept = body[:ROBOTS_MAX_BYTES]
        body = kept[: max(kept.rfind(b"\n"), kept.rfind(b"\r")) + 1]
    return body.decode("utf-8-sig", errors="replace")


def _groups(text: str) -> list[_Group]:
    """The groups of a file, in order. A group is a run of ``User-agent`` lines and the lines after
    it, until the next ``User-agent`` line that follows a rule or a ``Crawl-delay``."""
    groups: list[_Group] = []
    current: _Group | None = None
    reading_agents = False
    for raw in text.splitlines():
        name, colon, value = raw.split("#", 1)[0].partition(":")
        if not colon:
            continue  # blank, comment-only or not a field
        name = name.strip().lower()
        value = value.strip()
        if name == "user-agent":
            if current is None or not reading_agents:
                current = _Group()
                groups.append(current)
                reading_agents = True
            current.agents.append(_agent_of(value))
        elif current is None:
            continue  # a line before any User-agent belongs to no group
        elif name in _RULE_FIELDS:
            reading_agents = False
            current.lines.append((_RULE_FIELDS[name], value))
        elif name == "crawl-delay":
            reading_agents = False
            delay = _whole_seconds(value)
            if delay is not None:
                current.delay = delay
        # anything else (Sitemap, Host, unknown fields) is ignored
    return groups


def _groups_for(groups: list[_Group], token: str) -> list[_Group]:
    """Every group naming ``token`` (merged), else every ``*`` group, else none."""
    wanted = token.lower()
    named = [group for group in groups if wanted in group.agents]
    return named or [group for group in groups if "*" in group.agents]


def _match_target(url: str) -> tuple[str, str]:
    """(path, path plus query), normalised; ``/`` for an empty path."""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return "/", "/"
    path = _normalise(parts.path or "/")
    return path, path + ("?" + _normalise(parts.query) if parts.query else "")


@dataclass(frozen=True)
class RobotsRules:
    """The rules of one host for one user agent. ``rules is None`` means there is no file to obey:
    everything is allowed (``allow_all``) or, for a failing server, nothing is. Otherwise ``rules``
    are the lines of the group(s) for ``token``, most specific first (empty: nothing is disallowed),
    and ``delay`` is their ``Crawl-delay``."""

    rules: tuple[_Rule, ...] | None
    token: str
    allow_all: bool = True
    delay: float | None = None

    def allows(self, url: str) -> bool:
        if self.rules is None:
            return self.allow_all
        path, target = _match_target(url)
        if path == "/robots.txt":
            return True  # RFC 9309 2.2.2: always allowed
        for rule in self.rules:  # longest first, Allow before Disallow on a tie
            if rule.matches(target):
                return rule.allow
        return True

    def crawl_delay(self) -> float | None:
        return self.delay


def parse_robots(status: int | None, body: bytes = b"", *, user_agent: str = "*") -> RobotsRules:
    """Rules from a robots.txt response. ``status=None`` means it could not be fetched (allow)."""
    token = product_token(user_agent)
    if status is not None and 200 <= status < 300:
        groups = _groups_for(_groups(_decode(body)), token)
        built = (_Rule.build(allow, value) for group in groups for allow, value in group.lines)
        rules = sorted(
            (rule for rule in built if rule is not None),
            key=lambda rule: (-rule.length, not rule.allow),
        )
        delay = next((group.delay for group in groups if group.delay is not None), None)
        return RobotsRules(rules=tuple(rules), token=token, delay=delay)
    if status is not None and status >= 500:
        # RFC 9309 2.3.1.4: the server is failing, assume everything is disallowed
        return RobotsRules(rules=None, token=token, allow_all=False)
    # 4xx: no robots file; None: unreachable; anything else: nothing to obey
    return RobotsRules(rules=None, token=token, allow_all=True)


# ------------------------------------------------------------------------------------- the cache


@dataclass
class _Entry:
    rules: RobotsRules
    host: str
    expires_at: float


class RobotsCache:
    """Per-instance robots.txt cache. ``loader(origin)`` fetches ``<origin>/robots.txt``; it must not
    raise (a failure is ``None``), though anything it does raise is treated as "unreachable"."""

    def __init__(
        self,
        loader: RobotsLoader,
        *,
        user_agent: str,
        ttl_seconds: float = 86_400.0,
        max_origins: int = 2048,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._loader = loader
        self._user_agent = user_agent
        self._ttl = ttl_seconds
        self._max = max(max_origins, 1)
        self._clock = clock
        self._entries: dict[str, _Entry] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    def _fresh(self, origin: str) -> RobotsRules | None:
        entry = self._entries.get(origin)
        if entry is None or entry.expires_at <= self._clock():
            return None
        return entry.rules

    async def rules_for(self, origin: str) -> RobotsRules:
        """The rules of ``origin`` (``https://example.com``), loading robots.txt on first use."""
        cached = self._fresh(origin)
        if cached is not None:
            return cached
        lock = self._locks.setdefault(origin, asyncio.Lock())
        try:
            async with lock:
                cached = self._fresh(origin)
                if cached is not None:
                    return cached
                rules = await self._load(origin)
                self._store(origin, rules)
                return rules
        finally:
            if not lock.locked():
                self._locks.pop(origin, None)

    async def _load(self, origin: str) -> RobotsRules:
        try:
            response = await self._loader(origin)
        except Exception:  # a loader that raises is the same as an unreachable host
            response = None
        status, body = response if response is not None else (None, b"")
        return parse_robots(status, body, user_agent=self._user_agent)

    def _store(self, origin: str, rules: RobotsRules) -> None:
        host = (urlsplit(origin).hostname or "").lower()
        self._entries.pop(origin, None)
        self._entries[origin] = _Entry(rules, host, self._clock() + self._ttl)
        while len(self._entries) > self._max:
            self._entries.pop(next(iter(self._entries)))

    async def allowed(self, url: str) -> bool:
        """May the user agent fetch ``url``? True for anything that is not an http(s) URL (the
        caller's own URL checks refuse those)."""
        origin = origin_of(url)
        if origin is None:
            return True
        return (await self.rules_for(origin)).allows(url)

    def crawl_delay(self, host: str) -> float | None:
        """The ``Crawl-delay`` (seconds) a host asked of this user agent, if its robots.txt is cached
        and names one. ``host`` is a hostname or a URL. Nothing here waits: the caller decides."""
        name = (urlsplit(host).hostname or "") if "/" in host else host
        name = name.strip().lower().rstrip(".")
        for entry in self._entries.values():
            if entry.host == name:
                delay = entry.rules.crawl_delay()
                if delay is not None:
                    return delay
        return None

    def cached_origins(self) -> tuple[str, ...]:
        return tuple(self._entries)
