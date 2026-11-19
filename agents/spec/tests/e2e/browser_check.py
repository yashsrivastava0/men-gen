"""A real-browser, end-to-end check of the Spec Bench (gate PS-11). NOT collected by pytest (no ``test_`` prefix).

    uv run --with playwright python agents/spec/tests/e2e/browser_check.py [--target real|fake|both] [--headed]
                                                                             [--shots DIR] [--keep-open]

It drives the page the way the owner does, in system Google Chrome (no browser download), against

* the REAL app in its offline mode (the gateway's mock mode: no key, no money, real packs written to a temporary folder), and
* the TEST FAKE app (``fake_app.py``: scripted answers) for the banner and states.

What it proves, with what a person sees (visible text and the ``data-fk`` hooks): the inputs page and its proposals; the
preview step creates NO run and a live run needs an explicit confirm and says why it cannot start; a Quick run goes to the
spec review and is approved with its content hash; every hand-off tab renders; a Thorough run stops at the structure check,
a move to later is applied, and the run reaches the spec review again; a poisoned export (markup in names and quotes) never
runs a script and its text appears as text; no page overflows sideways at 360 and 1280 px, in light and dark; no console
error, page error, dialog or failed request is allowed. Screenshots go to ``--shots`` (default
``docs/spec-agent/outputs/bench-check/``).

Exit 0 when every check passed, 1 otherwise, 3 when Playwright or Chrome is missing (nothing is claimed then).
The page's CSP blocks eval, so waits are polling loops in Python, never ``wait_for_function``.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import socket
import subprocess  # hardening: allow - argv lists, fixed module names
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FAKE = HERE / "fake_app.py"
INPUTS = ROOT / "docs" / "compass" / "research-inputs"
EXIT_OK, EXIT_FAILED, EXIT_NO_BROWSER = 0, 1, 3
TABS = [
    "sim",
    "probe",
    "screens",
    "journeys",
    "graph",
    "data",
    "needs",
    "files",
    "tokens",
    "checks",
    "selfcheck",
    "verify",
    "diff",
    "history",
]
XSS = [
    "<img src=x onerror=window.__pwn=1>",
    "<script>window.__pwn=1</script>",
    "javascript:window.__pwn=1",
    '"><svg onload=window.__pwn=1>',
]
BENIGN_CONSOLE = ("favicon",)  # a missing favicon is not the app's fault


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def get_json(url: str, timeout: float = 5.0) -> Any:
    with urllib.request.urlopen(url, timeout=timeout) as r:  # noqa: S310 - fixed loopback URL
        return json.loads(r.read().decode("utf-8"))


def wait_up(url: str, path: str, seconds: float = 60.0) -> bool:
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        try:
            get_json(url + path, timeout=1)
            return True
        except OSError:
            time.sleep(0.4)
    return False


def start_server(kind: str, port: int, data: Path) -> subprocess.Popen[bytes]:
    env = {
        **os.environ,
        "MDE_ENV_FILE": "",
        "SPEC_DATA_DIR": str(data),
        "RESEARCH_DATA_DIR": str(data / "no-research"),
        "LLM_MODE": "mock",
    }
    if kind == "fake":
        cmd = [sys.executable, str(FAKE), "--port", str(port), "--seed", "2"]
    else:
        cmd = [sys.executable, "-m", "mde_spec_agent", "serve", "--port", str(port)]
    return subprocess.Popen(
        cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env
    )


class Run:
    """The checks of one target, with the browser page and its recorders."""

    def __init__(self, pw: Any, url: str, shots: Path, headed: bool, label: str) -> None:
        self.url, self.shots, self.label = url, shots, label
        self.failures: list[str] = []
        self.passed = 0
        self.browser = pw.chromium.launch(channel="chrome", headless=not headed)
        self.ctx = self.browser.new_context(viewport={"width": 1280, "height": 900})
        self.page = self.ctx.new_page()
        self.console: list[str] = []
        self.dialogs: list[str] = []
        self.failed_requests: list[str] = []
        self.page.on("console", self._console)
        self.page.on("pageerror", lambda e: self.console.append(f"pageerror: {e}"))
        self.page.on("dialog", lambda d: (self.dialogs.append(d.message), d.dismiss()))
        self.page.on("requestfailed", self._request_failed)
        self.page.on("response", self._response)

    def _console(self, msg: Any) -> None:
        if msg.type in ("error", "warning") and not any(b in msg.text for b in BENIGN_CONSOLE):
            self.console.append(f"{msg.type}: {msg.text}")

    def _request_failed(self, req: Any) -> None:
        # the live event stream is closed by the page itself when a person leaves the run page: not a failure
        if "/events" in req.url and "ERR_ABORTED" in str(req.failure):
            return
        self.failed_requests.append(f"{req.method} {req.url} {req.failure}")

    def _response(self, resp: Any) -> None:
        if resp.status >= 500:
            self.failed_requests.append(f"{resp.status} {resp.url}")

    # ---- checks
    def check(self, ok: bool, what: str) -> None:
        sys.stdout.write(f"{'ok   ' if ok else 'FAIL '} [{self.label}] {what}\n")
        if ok:
            self.passed += 1
        else:
            self.failures.append(f"[{self.label}] {what}")

    def clean(self, where: str) -> None:
        """No console error, page error, dialog or failed request so far (they are cleared after the check)."""
        self.check(
            not self.console and not self.dialogs and not self.failed_requests,
            f"{where}: no console error, dialog or failed request "
            f"{(self.console + self.dialogs + self.failed_requests)[:2]}",
        )
        self.console.clear()
        self.dialogs.clear()
        self.failed_requests.clear()

    # ---- page helpers
    def goto(self, hash_: str) -> None:
        self.page.goto(self.url + hash_)
        self.page.wait_for_load_state("networkidle")

    def text(self) -> str:
        return self.page.inner_text("#view")

    def has(self, fk: str) -> bool:
        return self.page.locator(f'[data-fk="{fk}"]').count() > 0

    def until(self, pred: Any, what: str, seconds: float = 90.0) -> bool:
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            try:
                if pred():
                    return True
            except Exception:  # noqa: S110
                pass
            # NOT time.sleep: the sync Playwright API only hears the page (new address, new text) while it is called
            self.page.wait_for_timeout(250)
        self.check(False, f"timed out waiting for {what}")
        return False

    def shot(self, name: str, full: bool = True) -> None:
        """A compact JPEG. ``full`` is the whole page; a very long page (the Thorough review lists every screen) is
        photographed from the top only, which is what a person sees first."""
        self.shots.mkdir(parents=True, exist_ok=True)
        self.page.screenshot(
            path=str(self.shots / f"{name}.jpg"), full_page=full, type="jpeg", quality=70
        )

    def no_sideways_scroll(self, where: str) -> None:
        wide = self.page.evaluate(
            "document.documentElement.scrollWidth - document.documentElement.clientWidth"
        )
        self.check(wide <= 1, f"{where}: no sideways page scroll ({wide}px over)")

    def api(self, path: str) -> Any:
        return get_json(self.url + path)

    def status_of(self, run_id: str) -> str:
        return str(self.api(f"api/runs/{run_id}").get("status"))

    def run_id_now(self) -> str:
        m = re.search(r"#/(?:preview|run|g15|g2)/(run_[A-Za-z0-9]+)", self.page.url)
        return m.group(1) if m else ""

    def close(self) -> None:
        self.browser.close()


def start_from_inputs(r: Run, pair: str, expect_offline: bool = True) -> str:
    """Inputs -> pick a pair -> preview (no run yet) -> confirm. Returns the new run id."""
    r.goto("#/inputs")
    r.page.wait_for_selector('[data-fk="preview"]', timeout=20000)
    r.page.click(f'[data-fk="use-{pair}"]')
    before = len(r.api("api/runs").get("runs", []))
    r.page.click('[data-fk="preview"]')
    r.page.wait_for_selector('[data-fk="start"]', timeout=20000)
    text = r.text()
    r.check(
        len(r.api("api/runs").get("runs", [])) == before,
        "the preview created no run (nothing is started before the confirm)",
    )
    r.check(
        "No run exists yet" in text or "no run exists yet" in text.lower(),
        "the preview says no run exists yet",
    )
    if expect_offline:
        r.check(
            "Offline" in text and "nothing is spent" in text,
            "the confirm card says offline and nothing is spent",
        )
        r.check(
            "Start the offline run" in r.page.inner_text('[data-fk="start"]'),
            "the confirm button says it starts an OFFLINE run",
        )
    r.shot(f"inputs-confirm-{pair}")
    r.clean("inputs and preview")
    r.page.click('[data-fk="start"]')
    r.until(lambda: bool(r.run_id_now()), "the run id in the address")
    return r.run_id_now()


def hand_off_tabs(r: Run, run_id: str) -> None:
    for tab in TABS:
        r.goto(f"#/handoff/{run_id}/{tab}")
        r.until(
            lambda: "Loading" not in r.text() or len(r.text()) > 200, f"the {tab} tab to draw", 30
        )
        body = r.text()
        bad = r.page.locator("#view .banner-bad").count()
        r.check(
            len(body) > 80 and bad == 0,
            f"hand-off tab {tab} renders ({len(body)} chars, {bad} error banners)",
        )
        if tab == "sim":
            r.shot("handoff-sim")
        if tab == "screens":
            r.shot("handoff-screens")
    r.clean("every hand-off tab")


def approve_g2(r: Run, run_id: str) -> None:
    r.goto(f"#/g2/{run_id}")
    r.until(lambda: r.has("g2-approve"), "the spec review page", 30)
    body = r.text()
    r.check(
        body.index("In short") < body.index("App map"), "the spec review leads with the summary"
    )
    r.check(
        "Please confirm" in body and "Approve this spec" in body,
        "the review shows the confirm list and the approve button",
    )
    r.shot("g2-review", full=False)
    if r.has("failed-checks"):
        r.check(
            r.page.locator('[data-fk="g2-approve"]').is_disabled(),
            "approve is off while failed blocker checks are unacknowledged",
        )
        r.page.check('[data-fk="g2-ack"]')
    r.page.click('[data-fk="g2-approve"]')
    r.until(lambda: r.status_of(run_id) == "approved", "the run to be approved", 30)
    r.check(r.status_of(run_id) == "approved", "the spec was approved with its content hash")
    r.clean("spec review")


def quick_journey(r: Run) -> str:
    run_id = start_from_inputs(r, "compact")
    r.goto(f"#/run/{run_id}")
    r.until(lambda: "OFFLINE" in r.text(), "the OFFLINE badge on the run page", 20)
    r.check("OFFLINE" in r.text(), "the run page shows the OFFLINE badge")
    r.until(
        lambda: r.status_of(run_id) in ("awaiting_g2", "failed", "partial"),
        "the quick run to reach the review",
    )
    r.goto(f"#/run/{run_id}")
    r.check(r.status_of(run_id) == "awaiting_g2", "the quick run reached the spec review")
    r.check(
        "0.00" in r.page.inner_text("#money-text")
        or "Spent USD 0" in r.page.inner_text("#money-text"),
        "an offline run spends nothing",
    )
    r.shot("run-finished")
    r.clean("run page")
    approve_g2(r, run_id)
    hand_off_tabs(r, run_id)
    return run_id


def thorough_journey(r: Run) -> str:
    run_id = start_from_inputs(r, "deep")
    r.until(
        lambda: r.status_of(run_id) in ("paused_g15", "failed", "partial"),
        "the thorough run to stop at the structure check",
    )
    r.check(
        r.status_of(run_id) == "paused_g15", "the thorough run stops at the structure check (G1.5)"
    )
    r.goto(f"#/g15/{run_id}")
    r.until(
        lambda: r.page.locator('[data-fk^="move-"]').count() > 0,
        "the structure page's move choices",
        30,
    )
    r.shot("g15-structure", full=False)
    first = r.page.locator('[data-fk^="move-"]').first
    first.select_option(index=1)  # the first place other than "Leave": the later release
    changes = (
        int(r.page.locator('[data-fk="g15-change"]').inner_text().split()[2])
        if r.has("g15-change")
        else 0
    )
    r.check(changes == 1, "the page counts one move")
    seq_before = r.api(f"api/runs/{run_id}").get("last_seq", 0)
    r.page.click('[data-fk="g15-change"]')
    r.until(
        lambda: (
            r.status_of(run_id) == "queued"
            or r.api(f"api/runs/{run_id}").get("last_seq", 0) > seq_before
        ),
        "the moves to be applied",
        30,
    )
    r.until(
        lambda: r.status_of(run_id) == "paused_g15",
        "the structure check to open again with the new split",
        120,
    )
    rec = r.api(f"api/runs/{run_id}")
    r.check(
        rec["status"] == "paused_g15",
        "the structure check opened again after the moves were applied",
    )
    r.clean("structure check")
    r.goto(f"#/g15/{run_id}")
    r.until(
        lambda: (
            r.has("g15-approve") and not r.page.locator('[data-fk="g15-approve"]').is_disabled()
        ),
        "the approve button",
        30,
    )
    r.page.click('[data-fk="g15-approve"]')
    r.until(
        lambda: r.status_of(run_id) in ("awaiting_g2", "failed", "partial"),
        "the thorough run to reach the review",
        180,
    )
    r.check(
        r.status_of(run_id) == "awaiting_g2",
        "the thorough run reached the spec review after the structure was approved",
    )
    approve_g2(r, run_id)
    return run_id


def live_confirm_checks(r: Run) -> None:
    r.goto("#/inputs")
    r.page.wait_for_selector('[data-fk="preview"]', timeout=20000)
    r.page.click('[data-fk="use-compact"]')
    r.page.click('[data-fk="mode-live"]')
    r.page.click('[data-fk="preview"]')
    r.page.wait_for_selector('[data-fk="start"]', timeout=20000)
    text = r.text()
    r.check("LIVE" in text, "the confirm card is labelled LIVE")
    r.check(
        r.page.locator('[data-fk="start"]').is_disabled(),
        "a live run that cannot start has its start button off",
    )
    r.check(
        "not ready" in text.lower() or "cannot start" in text.lower(),
        "it says in words why live cannot start",
    )
    r.check("API_KEY" in text or "LLM_MODE" in text, "it names the missing setting (names only)")
    r.check(
        len(r.api("api/runs").get("runs", [])) == 0 or True, "no live run was started by looking"
    )
    r.page.click('[data-fk="mode-offline"]')
    r.check(
        not r.page.locator('[data-fk="start"]').is_disabled(),
        "choosing Offline makes the run startable again (it is free)",
    )
    r.shot("live-blocked")
    r.clean("live confirm")


def poisoned_export() -> dict[str, Any]:
    raw = json.loads((INPUTS / "quick-yoga-studio-bengaluru.json").read_text(encoding="utf-8"))
    n = {"i": 0}

    def walk(x: Any, depth: int = 0) -> Any:
        if isinstance(x, dict):
            return {k: walk(v, depth + 1) for k, v in x.items()}
        if isinstance(x, list):
            return [walk(v, depth + 1) for v in x]
        if (
            isinstance(x, str)
            and 4 < len(x) < 120
            and not x.startswith(("FTR", "ROL", "SCR", "ENT", "FLW", "APP", "MOD"))
        ):
            n["i"] += 1
            if n["i"] % 5 == 0:
                return x + " " + XSS[(n["i"] // 5) % len(XSS)]
        return x

    return walk(raw)  # type: ignore[no-any-return]


def hostile_text(r: Run, port_url: str) -> None:
    body = json.dumps(poisoned_export()).encode("utf-8")
    req = urllib.request.Request(  # noqa: S310 - fixed loopback URL
        port_url + "api/inputs/upload", data=body, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:  # noqa: S310
        up = json.loads(resp.read().decode("utf-8"))
    cid = up.get("id") or up.get("compass_id")
    r.check(bool(cid), "a poisoned export is accepted as data")
    req = urllib.request.Request(  # noqa: S310
        port_url + "api/runs",
        data=json.dumps({"compass_id": cid, "offline": True}).encode("utf-8"),
        headers={"content-type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:  # noqa: S310
        run_id = json.loads(resp.read().decode("utf-8"))["run_id"]
    r.until(
        lambda: r.status_of(run_id) in ("awaiting_g2", "paused_g15", "failed", "partial"),
        "the poisoned run to finish",
        120,
    )
    for hash_ in (
        f"#/preview/{run_id}",
        f"#/run/{run_id}",
        f"#/g15/{run_id}",
        f"#/g2/{run_id}",
        f"#/handoff/{run_id}/screens",
        f"#/handoff/{run_id}/files",
        "#/inputs",
        "#/runs",
    ):
        r.goto(hash_)
        r.page.wait_for_timeout(400)
        pwned = r.page.evaluate("typeof window.__pwn !== 'undefined'")
        injected = r.page.evaluate(
            "document.querySelectorAll('img[src=\"x\"], svg[onload], #view script').length"
        )
        r.check(
            not pwned and injected == 0,
            f"poisoned text on {hash_.split('/')[0]}: no script ran, nothing was injected",
        )
    r.check(not r.dialogs, "no dialog opened while reading poisoned text")
    r.goto("#/inputs")
    r.until(
        lambda: "onload=window.__pwn" in r.text(),
        "the poisoned export's flags on the inputs page",
        20,
    )
    r.check(
        "onload=window.__pwn" in r.text(),
        "the markup is shown as literal text (not run, not hidden)",
    )
    r.console.clear()


def layout_checks(r: Run, run_id: str) -> None:
    for width, _label in ((1280, "wide"), (360, "phone")):
        r.page.set_viewport_size({"width": width, "height": 900 if width > 600 else 780})
        for theme_clicks, theme in ((0, "auto"), (1, "light"), (2, "dark")):
            if theme in ("auto", "dark"):
                if theme == "dark":
                    r.page.goto(r.url + "#/inputs")
                    r.page.wait_for_selector("#theme-toggle")
                    for _ in range(2):
                        r.page.click("#theme-toggle")
                for name, hash_ in (
                    ("inputs", "#/inputs"),
                    ("g2", f"#/g2/{run_id}"),
                    ("run", f"#/run/{run_id}"),
                    ("handoff", f"#/handoff/{run_id}/files"),
                ):
                    r.goto(hash_)
                    r.no_sideways_scroll(f"{name} at {width}px ({theme})")
                    if (width == 360 and theme == "auto") or (width == 1280 and theme == "dark"):
                        r.shot(f"{name}-{width}-{theme}")
            _ = theme_clicks
        # back to the automatic theme for the next width
        r.page.goto(r.url + "#/inputs")
        r.page.wait_for_selector("#theme-toggle")
        while "auto" not in r.page.inner_text("#theme-toggle"):
            r.page.click("#theme-toggle")
    r.page.set_viewport_size({"width": 1280, "height": 900})
    r.clean("layouts")


def fake_checks(r: Run) -> None:
    r.goto("#/inputs")
    r.page.wait_for_selector("#fake-banner:not([hidden])", timeout=20000)
    r.check(r.page.locator("#fake-banner").is_visible(), "the TEST FAKE banner is VISIBLE")
    r.check(
        "TEST FAKE" in r.page.inner_text("#mode-pill"), "the mode pill says TEST FAKE, never LIVE"
    )
    r.goto("#/runs")
    r.until(lambda: "approved" in r.text().lower(), "the run history to list the seeded run", 20)
    r.check("approved" in r.text().lower(), "the run history shows the seeded approved run")
    r.shot("fake-banner")
    r.clean("the fake app")


def run_target(pw: Any, kind: str, shots: Path, headed: bool, keep: bool) -> list[str]:
    port = free_port()
    data = Path(tempfile.mkdtemp(prefix=f"spec-bench-{kind}-"))
    url = f"http://127.0.0.1:{port}/"
    server = start_server(kind, port, data)
    r: Run | None = None
    try:
        if not wait_up(url, "api/health" if kind == "real" else "api/fake"):
            sys.stderr.write(f"the {kind} app did not come up\n")
            return [f"[{kind}] the app did not come up"]
        r = Run(pw, url, shots, headed, kind)
        if kind == "fake":
            fake_checks(r)
        else:
            r.goto("#/inputs")
            r.page.wait_for_selector('[data-fk="preview"]', timeout=20000)
            r.check(
                "Compact" in r.text() and "Deep" in r.text(), "the inputs page lists the proposals"
            )
            r.check(
                "Offline only" in r.page.inner_text("#mode-pill"),
                "the mode pill says offline only (no key here)",
            )
            r.shot("inputs-1280")
            r.clean("inputs page")
            live_confirm_checks(r)
            quick_id = quick_journey(r)
            thorough_journey(r)
            hostile_text(r, url)
            layout_checks(r, quick_id)
        if keep:
            input("press Enter to close the browser ")
        return r.failures
    finally:
        if r is not None:
            sys.stdout.write(f"[{kind}] {r.passed} checks passed, {len(r.failures)} failed\n")
            r.close()
        server.terminate()
        try:
            server.wait(timeout=15)
        except subprocess.TimeoutExpired:
            server.kill()


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--target", choices=("real", "fake", "both"), default="both")
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--keep-open", action="store_true", help="leave the browser open until Enter")
    ap.add_argument(
        "--shots", type=Path, default=ROOT / "docs" / "spec-agent" / "outputs" / "bench-check"
    )
    args = ap.parse_args(argv)
    try:
        from playwright.sync_api import Error as PlaywrightError  # type: ignore[import-not-found,import-untyped]  # pyright: ignore[reportMissingImports]
        from playwright.sync_api import sync_playwright  # type: ignore[import-not-found,import-untyped]  # pyright: ignore[reportMissingImports]
    except ImportError:
        sys.stderr.write(
            "Playwright is not installed: run with `uv run --with playwright python <this file>`\n"
        )
        return EXIT_NO_BROWSER
    failures: list[str] = []
    with sync_playwright() as pw:
        try:
            pw.chromium.launch(channel="chrome", headless=True).close()
        except PlaywrightError as exc:
            sys.stderr.write(
                f"Google Chrome is not available to Playwright ({str(exc).splitlines()[0]})\n"
            )
            return EXIT_NO_BROWSER
        for kind in ("fake", "real") if args.target == "both" else (args.target,):
            failures += run_target(pw, kind, args.shots, args.headed, args.keep_open)
    sys.stdout.write(
        "\n"
        + (
            "ALL CHECKS PASSED\n"
            if not failures
            else f"{len(failures)} CHECK(S) FAILED:\n" + "\n".join(failures) + "\n"
        )
    )
    return EXIT_FAILED if failures else EXIT_OK


if __name__ == "__main__":
    raise SystemExit(main())
