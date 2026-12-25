"""A change that ends without a new book: the earlier one is kept beside the run, whole, and can wait for the yes again.
And what a change costs is said, and refused, before it starts."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from mde_core.settings import load_settings
from mde_spec_agent import bookcli, service_book
from mde_spec_agent.api import create_app
from mde_spec_agent.config import load_spec_settings
from mde_spec_agent.run import kept
from mde_spec_agent.service import Conflict, SpecService
from mde_spec_agent.spend import SpendRefused, StopRequested

GROWS = {"checkpoints", "events.jsonl", "trace.jsonl", "looks-memory.jsonl"}


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "no-research"))
    settings = load_spec_settings(spec_data_dir=tmp_path / "data")
    core = load_settings(llm_mode="mock", openai_api_key=None, anthropic_api_key=None)
    service = SpecService(settings, core, research_runs_dir=tmp_path / "no-research")
    with TestClient(create_app(service, settings=settings)) as c:
        yield c


def service_of(client: TestClient) -> SpecService:
    return client.app.state.service  # type: ignore[attr-defined]


def wait(client: TestClient, run_id: str) -> dict[str, Any]:
    end = time.time() + 90
    while True:
        snap = client.get(f"/api/runs/{run_id}").json()
        if snap["status"] in ("awaiting_g2", "approved", "failed", "partial"):
            return snap
        assert time.time() < end, snap
        time.sleep(0.05)


def start(client: TestClient, export: dict[str, Any]) -> tuple[str, dict[str, Any], str]:
    """A run whose book waits for the yes: its id, its snapshot and the number of an open point."""
    up = client.post("/api/inputs/upload", content=json.dumps(export)).json()
    res = client.post("/api/runs", json={"compass_id": up["id"], "offline": True})
    run_id = res.json()["run_id"]
    snap = wait(client, run_id)
    assert snap["status"] == "awaiting_g2" and snap["can_take_back"] is False, snap
    page = client.get(f"/api/runs/{run_id}/views/looks").json()
    assert page["can_take_back"] is False
    return run_id, snap, page["open_points"][0]["id"]


def files_of(folder: Path) -> dict[str, bytes]:
    """Every file of the run but the logs and the saved answers; of the record all but the time it was written."""
    out = {}
    for path in sorted(folder.rglob("*")):
        name = path.relative_to(folder)
        if not path.is_file() or name.parts[0] in GROWS or name.name.startswith("."):
            continue
        data = path.read_bytes()
        if name.as_posix() == "run.json":
            rec = json.loads(data)
            rec.pop("updated_at")
            data = json.dumps(rec, sort_keys=True).encode()
        out[name.as_posix()] = data
    return out


def end_at(service: SpecService, step: str, exc: BaseException) -> Callable[[], None]:
    """The next change ends when it comes to this step; the answer lets the steps run again."""
    before = service._before_step

    async def end(ctx: Any, name: str) -> None:
        if name == step:
            # a file only a later version of the lane writes
            ctx.store.write_text(ctx.run_id, "written-by-the-change.json", "{}")
            raise exc
        await before(ctx, name)

    service._before_step = end  # type: ignore[method-assign]

    def again() -> None:
        service._before_step = before  # type: ignore[method-assign]

    return again


@pytest.mark.parametrize(
    ("step", "exc", "status"),
    [
        ("book_backbone", StopRequested("stop"), "partial"),  # nothing of the new book is there yet
        ("book_print", SpendRefused("budget_cap", "nothing is left"), "partial"),
        ("book_check", RuntimeError("a bug"), "failed"),
    ],
    ids=["stopped", "money", "crashed"],
)
def test_taken_back_the_earlier_book_waits_again_byte_for_byte(
    client: TestClient, small: dict[str, Any], step: str, exc: BaseException, status: str
) -> None:
    run_id, snap, point = start(client, small)
    service, api, old = service_of(client), f"/api/runs/{run_id}", snap["content_hash"]
    folder = service.store.run_dir(run_id)
    (folder / "book-of-a-later-lane.json").write_text("as it was", encoding="utf-8")
    before = files_of(folder)
    page = client.get(f"{api}/views/looks").json()
    end_at(service, step, exc)
    body = {"content_hash": old, "answers": {point: "Friday."}}
    assert client.post(f"{api}/changes", json=body).status_code == 202
    ended = wait(client, run_id)
    assert ended["status"] == status and ended["can_take_back"] is True

    # until somebody decides the pages show the earlier book, and it cannot be approved over the open change
    now = client.get(f"{api}/views/looks").json()
    assert now["can_take_back"] is True and now["open_points"] == page["open_points"]
    refused = client.post(f"{api}/g2", json={"content_hash": old})
    assert refused.status_code == 409 and "take the change back" in refused.json()["error"]["fix"].lower()  # fmt: skip

    back = client.post(f"{api}/take-back")
    assert back.status_code == 200 and back.json()["status"] == "awaiting_g2"
    assert back.json()["content_hash"] == old and back.json()["can_take_back"] is False
    assert files_of(folder) == before
    last = service.store.events(run_id)[-1]
    assert last.type == "gate.opened" and last.data == {"gate": "g2", "taken_back": True}
    assert client.post(f"{api}/take-back").status_code == 409  # once is enough
    yes = client.post(f"{api}/g2", json={"content_hash": old})
    assert yes.status_code == 200 and yes.json()["status"] == "approved"


def test_a_change_goes_on_or_is_asked_again_after_it_was_taken_back(client: TestClient, small: dict[str, Any]) -> None:  # fmt: skip
    run_id, snap, point = start(client, small)
    service, api, old = service_of(client), f"/api/runs/{run_id}", snap["content_hash"]
    again = end_at(service, "book_connect", StopRequested("stop"))
    body = {"content_hash": old, "answers": {point: "Friday."}}
    client.post(f"{api}/changes", json=body)
    assert wait(client, run_id)["can_take_back"] is True
    assert client.post(f"{api}/take-back").status_code == 200
    again()
    assert client.post(f"{api}/changes", json=body).status_code == 202  # the old hash holds
    done = wait(client, run_id)
    assert done["status"] == "awaiting_g2" and done["content_hash"] != old
    assert done["can_take_back"] is False
    assert client.get(f"{api}/views/looks").json()["answered"][0]["answer"] == "Friday."
    # stopped while it waits: the new book is whole, so there is no change to take back
    client.post(f"{api}/stop")
    assert wait(client, run_id)["can_take_back"] is False
    assert client.post(f"{api}/take-back").status_code == 409
    assert client.get(f"{api}/views/looks").json()["answered"]


def test_a_change_that_still_runs_is_stopped_first(client: TestClient, small: dict[str, Any]) -> None:  # fmt: skip
    run_id, snap, _ = start(client, small)
    service = service_of(client)
    kept.keep(service.store.run_dir(run_id))
    for status in ("queued", "running"):
        service.store.update_run(run_id, status=status, step=None)
        res = client.post(f"/api/runs/{run_id}/take-back")
        assert res.status_code == 409 and "Stop it first" in res.json()["error"]["fix"]
        assert client.get(f"/api/runs/{run_id}").json()["can_take_back"] is False
    service.store.update_run(run_id, status="awaiting_g2", step="done")
    assert client.get(f"/api/runs/{run_id}").json()["content_hash"] == snap["content_hash"]


def test_a_first_writing_that_stopped_has_nothing_to_go_back_to(client: TestClient, small: dict[str, Any]) -> None:  # fmt: skip
    end_at(service_of(client), "book_connect", StopRequested("stop"))
    up = client.post("/api/inputs/upload", content=json.dumps(small)).json()
    run_id = client.post("/api/runs", json={"compass_id": up["id"]}).json()["run_id"]
    assert wait(client, run_id)["can_take_back"] is False
    res = client.post(f"/api/runs/{run_id}/take-back")
    assert res.status_code == 409 and "Resume" in res.json()["error"]["fix"]
    assert client.post("/api/runs/run_none/take-back").status_code == 404


def test_cut_off_in_the_middle_it_can_be_taken_back_once_more(
    client: TestClient, small: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    run_id, snap, point = start(client, small)
    service = service_of(client)
    folder = service.store.run_dir(run_id)
    before = files_of(folder)
    end_at(service, "book_print", StopRequested("stop"))
    body = {"content_hash": snap["content_hash"], "answers": {point: "Friday."}}
    client.post(f"/api/runs/{run_id}/changes", json=body)
    wait(client, run_id)
    copy, copied = kept._copy, []

    def full(source: Path, target: Path) -> None:
        if len(copied) == 2:
            raise OSError("the disk is full")
        copied.append(source)
        copy(source, target)

    monkeypatch.setattr(kept, "_copy", full)
    with pytest.raises(OSError, match="full"):
        asyncio.run(service_book.take_back(service, run_id))
    monkeypatch.setattr(kept, "_copy", copy)
    assert service.snapshot(run_id)["can_take_back"] is True
    asyncio.run(service_book.take_back(service, run_id))
    assert files_of(folder) == before


def test_answers_that_failed_in_the_change_get_a_new_chance(tmp_path: Path) -> None:
    folder = tmp_path / "run_1"
    for name, saved in {
        "good": {"round_of": "run_1:1", "output": {}},
        "failed": {"round_of": "run_1:1", "flagged": True},
        "failed-before": {"round_of": "run_1:0", "flagged": True},
    }.items():
        (folder / "checkpoints").mkdir(parents=True, exist_ok=True)
        (folder / "checkpoints" / f"{name}.json").write_text(json.dumps(saved), encoding="utf-8")
    kept.forget(folder, "run_1:1")
    left = sorted(p.stem for p in (folder / "checkpoints").iterdir())
    assert left == ["failed-before", "good"]


def test_from_a_terminal(client: TestClient, small: dict[str, Any], capsys: pytest.CaptureFixture[str]) -> None:  # fmt: skip
    from mde_spec_agent.__main__ import main

    run_id, snap, point = start(client, small)
    service = service_of(client)
    folder = service.store.run_dir(run_id)
    with pytest.raises(bookcli.NoBook, match="no unfinished change"):
        bookcli.take_back(folder)
    end_at(service, "book_connect", StopRequested("stop"))
    body = {"content_hash": snap["content_hash"], "answers": {point: "Friday."}}
    client.post(f"/api/runs/{run_id}/changes", json=body)
    wait(client, run_id)
    assert main(["book", "take-back", str(folder)]) == 0
    assert snap["content_hash"] in capsys.readouterr().out
    assert client.get(f"/api/runs/{run_id}").json()["status"] == "awaiting_g2"
    with pytest.raises(Conflict):
        asyncio.run(service_book.take_back(service, run_id))


# ---- what a change costs ------------------------------------------------------------------------------------------


def spend(service: SpecService, run_id: str, micros: int) -> None:
    service.record.commit(service.record.reserve(micros, label="test", run_id=run_id), micros)


def test_the_cost_of_a_change_is_said_before_it_starts(client: TestClient, small: dict[str, Any]) -> None:  # fmt: skip
    run_id, snap, point = start(client, small)
    service, api = service_of(client), f"/api/runs/{run_id}"
    before = files_of(service.store.run_dir(run_id))
    body = {"content_hash": snap["content_hash"], "answers": {point: "Friday."}}
    said = client.post(f"{api}/changes/preview", json=body).json()
    assert said["mode"] == "offline" and said["rerun"] is True and said["refused"] is False
    assert 0 < said["estimate"]["low_micros"] <= said["estimate"]["high_micros"]
    whole = client.get(f"{api}/preview").json()["estimate"]
    assert said["estimate"]["high_micros"] < whole["high_micros"]  # its own estimate, not a run's
    assert said["remaining_micros"] == said["limit_micros"] == service.record.cap_micros
    look = {"content_hash": snap["content_hash"], "look": 1}
    only_look = client.post(f"{api}/changes/preview", json=look).json()
    assert only_look["rerun"] is False and only_look["estimate"]["high_micros"] == 0
    # it asks the same questions as the change itself, and changes nothing
    assert (
        client.post(f"{api}/changes/preview", json={**body, "content_hash": "x"}).status_code == 409
    )
    nothing = {"content_hash": snap["content_hash"]}
    assert client.post(f"{api}/changes/preview", json=nothing).status_code == 400
    assert files_of(service.store.run_dir(run_id)) == before


def test_a_change_that_does_not_fit_the_money_left_does_not_start(
    client: TestClient, small: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    run_id, snap, point = start(client, small)
    service, api = service_of(client), f"/api/runs/{run_id}"
    service.store.update_run(run_id, offline=False)  # as if a live run had written it
    monkeypatch.setattr(service, "_readiness", list)
    monkeypatch.setattr(service, "_spawn", lambda run_id: pytest.fail("nothing may start"))
    body = {"content_hash": snap["content_hash"], "answers": {point: "Friday."}, "look": 1}
    high = client.post(f"{api}/changes/preview", json=body).json()["estimate"]["high_micros"]
    before = files_of(service.store.run_dir(run_id))

    # this run spent most of what one run may spend, in a period that is over: the new period alone would allow it
    spend(service, run_id, service.record.cap_micros - high + 1)
    service.record.restart("test")
    said = client.post(f"{api}/changes/preview", json=body).json()
    assert said["refused"] is True and said["remaining_micros"] == high - 1
    assert said["live"]["blocked"]["code"] == "refused_estimate"
    res = client.post(f"{api}/changes", json=body)
    assert res.status_code == 422
    error = res.json()["error"]
    assert "is left for this run" in error["message"] and "approve the book" in error["fix"]
    assert error["high_micros"] == high and error["remaining_micros"] == high - 1

    # and when nothing is left the run's own limit is named, also for a run that wants to go on
    spend(service, run_id, high - 1)
    used_up = client.post(f"{api}/changes", json=body)
    assert used_up.status_code == 409 and "one run may spend" in used_up.json()["error"]["message"]
    service.store.update_run(run_id, status="partial", partial_reason="budget_cap")
    resumed = client.post(f"{api}/resume")
    assert resumed.status_code == 409 and "from_run" in resumed.json()["error"]["fix"]
    service.store.update_run(run_id, status="awaiting_g2", partial_reason=None)
    assert client.get(api).json()["spend_micros"] == service.record.cap_micros
    left = files_of(service.store.run_dir(run_id))
    assert {k: v for k, v in left.items() if k != "run.json"} == {k: v for k, v in before.items() if k != "run.json"}  # fmt: skip
    assert client.get(api).json()["content_hash"] == snap["content_hash"]
