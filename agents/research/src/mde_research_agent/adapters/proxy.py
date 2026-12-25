"""Whether the environment reaches the web through a proxy, and the clients that fit.

Behind a proxy the fixed service hosts and the free addresses both go through it. The proxy then resolves host names, so
for free addresses only the text of the URL (scheme, host name, numeric addresses, port) is checked, on every redirect.
Without a proxy nothing changes: the name is resolved and checked here.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from http.cookiejar import DefaultCookiePolicy

import httpx

_NAMES = ("HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy", "HTTP_PROXY", "http_proxy")


def proxy_set(environ: Mapping[str, str] | None = None) -> bool:
    env = os.environ if environ is None else environ
    return any(env.get(name, "").strip() for name in _NAMES)


def open_client(*, timeout: float, through_proxy: bool) -> httpx.AsyncClient:
    """A client that keeps no cookies. ``through_proxy`` makes it read the environment's proxy and certificates."""
    client = httpx.AsyncClient(timeout=timeout, trust_env=through_proxy)
    client.cookies.jar.set_policy(DefaultCookiePolicy(allowed_domains=[]))
    return client
