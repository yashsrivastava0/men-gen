"""The second yes over the API: looks, an answer and an offer, a new hash, the yes with a look, resume, old runs.

The looks step is replaced by a small one, so these tests read the gate and not the writers."""

from __future__ import annotations

import json
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from mde_core.settings import load_settings
from mde_spec_agent import bookcli
from mde_spec_agent.api import create_app
from mde_spec_agent.config import load_spec_settings
from mde_spec_agent.lanes import book as lane
from mde_spec_agent.service import SpecService
from mde_spec_agent.spend import StopRequested
from mde_spec_agent.views.book_load import load_book
from mde_spec_core.book import put
from mde_spec_core.book.looks import ColourUse, FontPair, FontUse, Look
from mde_spec_core.book.screens import Layout, Placed, ScreenLooks, Zone
from mde_spec_core.book.works import Offer


async def fake_looks(ctx: Any) -> None:
    from mde_spec_agent.lanes.book.engine import open_run

    run = open_run(ctx)
    run.book.looks = [
        Look(
            number=n,
            name=f"Look {n}",
            idea=f"Idea number {n}",
            recommended=n == 2,
            colours=[ColourUse(role="main", light="#134925", dark="#8FCB9F")],
            fonts=[FontPair(name="pair", uses=[FontUse(role="body", family="system", points=18)])],
        )
        for n in (1, 2, 3)
    ]
    for brief in run.screens():
        placed = Placed(component="Box", place="centre", width_percent=90, content="hello <b>")
        layout = Layout(
            id=f"{brief.id}.layout.A",
            name="Plain",
            idea="one column",
            recommended=True,
            zones=[Zone(name="all", from_percent=0, to_percent=100, parts=[placed])],
        )
        put(run.book.screen_looks, ScreenLooks(id=brief.id, layouts=[layout]))
    run.save()


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "no-research"))
    monkeypatch.setitem(lane.STEPS, "book_looks", fake_looks)
    page = lane.STEPS["book_page"]

    async def page_with_offer(ctx: Any) -> None:
        from mde_spec_agent.lanes.book.engine import open_run

        await page(ctx)
        run = open_run(ctx)
        if not any(o.id == "OFF-01" for o in run.book.offers):
            run.book.offers.append(
                Offer(id="OFF-01", title="Reminder", what="A reminder before.", about=["SCR-001"])
            )
            run.save()

    monkeypatch.setitem(lane.STEPS, "book_page", page_with_offer)
    settings = load_spec_settings(spec_data_dir=tmp_path / "data")
    core = load_settings(llm_mode="mock", openai_api_key=None, anthropic_api_key=None)
    service = SpecService(settings, core, research_runs_dir=tmp_path / "no-research")
    with TestClient(create_app(service, settings=settings)) as c:
        yield c


def wait(client: TestClient, run_id: str) -> dict[str, Any]:
    end = time.time() + 90
    while True:
        snap = client.get(f"/api/runs/{run_id}").json()
        if snap["status"] in ("awaiting_g2", "approved", "failed", "partial"):
            return snap
        assert time.time() < end, snap
        time.sleep(0.05)


def start(client: TestClient, export: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    up = client.post("/api/inputs/upload", content=json.dumps(export))
    assert up.status_code == 201, up.text
    res = client.post("/api/runs", json={"compass_id": up.json()["id"], "offline": True})
    assert res.status_code == 202, res.text
    run_id = res.json()["run_id"]
    snap = wait(client, run_id)
    assert snap["status"] == "awaiting_g2" and snap["book"] is True, snap
    return run_id, snap


def test_the_page_shows_three_looks_drawn_as_pictures(client: TestClient, small) -> None:
    run_id, snap = start(client, small)
    page = client.get(f"/api/runs/{run_id}/views/looks").json()
    assert page["content_hash"] == snap["content_hash"]
    assert [x["number"] for x in page["looks"]] == [1, 2, 3] and page["recommended_look"] == 2
    assert page["open_points"] and page["offers"][0]["id"] == "OFF-01"
    svg = client.get(page["looks"][0]["drawing"])
    assert svg.status_code == 200 and svg.headers["content-type"].startswith("image/svg+xml")
    policy = svg.headers["content-security-policy"]
    assert "default-src 'none'" in policy and "script" not in policy
    base = f"/api/runs/{run_id}/drawings"
    for name in ("records.json", "SCR-001.Z.svg", "SCR-999.A.svg", "..%2F..%2Frun.json"):
        assert client.get(f"{base}/{name}").status_code == 404, name
    assert client.get(f"{base}/SCR-001.A.svg?look=9").status_code == 404


def test_the_old_addresses_answer_a_book_run(client: TestClient, small) -> None:
    run_id, _ = start(client, small)
    api = f"/api/runs/{run_id}"
    graph = client.get(f"{api}/views/graph").json()
    assert graph["nodes"] and set(graph) >= {"roles", "entries", "edges", "unreachable"}
    for name in ("g15", "g2", "data", "progress", "plan", "screen/SCR-001"):
        assert client.get(f"{api}/views/{name}").status_code == 200, name
    assert len(client.get(f"{api}/views/g15").json()["inventory"]) == 6
    paths = [f["path"] for f in client.get(f"{api}/pack/tree").json()["files"]]
    assert "START.md" in paths and "works/screens/SCR-001.md" in paths
    assert client.get(f"{api}/pack/file?path=START.md").text.startswith("# Build book")
    for bad in ("../run.json", "works/../../run.json", "nothing.md"):
        assert client.get(f"{api}/pack/file?path={bad}").status_code == 404
    assert client.get(f"{api}/views/journey/FLW-999").status_code == 404


def test_a_change_runs_again_with_a_new_hash_and_the_yes_is_needed_again(client: TestClient, small) -> None:  # fmt: skip
    run_id, snap = start(client, small)
    api, old = f"/api/runs/{run_id}", snap["content_hash"]
    page = client.get(f"{api}/views/looks").json()
    point = page["open_points"][0]["id"]

    def change(**body: Any) -> Any:
        return client.post(f"{api}/changes", json={"content_hash": old, **body})

    assert change(answers={point: "yes"}, content_hash="0" * 64).status_code == 409
    assert change(answers={"CHK-999": "yes"}).status_code == 400
    assert change(offers={"OFF-99": True}).status_code == 400
    assert change(look=4).status_code == 400
    assert change().status_code == 400
    only_look = change(look=3).json()
    assert only_look["rerun"] is False and only_look["content_hash"] == old

    done = change(answers={point: "Eight o'clock."}, offers={"OFF-01": True})
    assert done.status_code == 202 and done.json()["rerun"] is True
    new = wait(client, run_id)
    assert new["status"] == "awaiting_g2" and new["content_hash"] != old
    after = client.get(f"{api}/views/looks").json()
    assert {"id": point, "answer": "Eight o'clock."}.items() <= after["answered"][0].items()
    assert after["offers"][0]["taken"] is True and after["picked_look"] == 3
    assert change(answers={point: "Nine."}).status_code == 409  # the old hash
    assert client.post(f"{api}/g2", json={"content_hash": old}).status_code == 409

    yes = client.post(f"{api}/g2", json={"content_hash": new["content_hash"], "look": 1})
    assert yes.status_code == 200 and yes.json()["look"] == 1
    assert yes.json()["look_chosen_by"] == "user"
    paths = [f["path"] for f in client.get(f"{api}/pack/tree").json()["files"]]
    assert "looks/look-1.md" in paths and "looks/look-2.md" not in paths
    assert "Chosen look:** 1" in client.get(f"{api}/pack/file?path=START.md").text
    record = client.get(f"{api}").json()
    assert record["status"] == "approved" and record["chosen_look"] == 1
    assert record["gate_records"]["g2"]["content_hash"] == new["content_hash"]
    again = client.post(f"{api}/g2", json={"content_hash": new["content_hash"], "look": 1})
    assert again.status_code == 409
    later = client.post(f"{api}/changes", json={"content_hash": new["content_hash"], "look": 2})
    assert later.status_code == 409


def test_without_a_look_the_recommended_one_is_taken_and_said(client: TestClient, small) -> None:
    run_id, snap = start(client, small)
    assert client.post(f"/api/runs/{run_id}/g2", json={"content_hash": ""}).status_code == 409
    yes = client.post(f"/api/runs/{run_id}/g2", json={"content_hash": snap["content_hash"]}).json()
    assert yes["look"] == 2 and yes["look_chosen_by"] == "recommended"
    store = client.app.state.service.store  # type: ignore[attr-defined]
    last = store.events(run_id)[-1]  # the website shows where the book lies
    assert last.type == "run.finished" and last.data["offline"] is True
    assert (Path(last.data["book"]) / "records.json").is_file()


def test_a_change_that_was_stopped_goes_on_after_resume(client: TestClient, small) -> None:
    run_id, snap = start(client, small)
    service: SpecService = client.app.state.service  # type: ignore[attr-defined]
    point = client.get(f"/api/runs/{run_id}/views/looks").json()["open_points"][0]["id"]
    before, stopped = service._before_step, []

    async def stop_once(ctx: Any, name: str) -> None:
        if name == "book_connect" and not stopped:
            stopped.append(name)
            raise StopRequested("stop")
        await before(ctx, name)

    service._before_step = stop_once  # type: ignore[method-assign]
    body = {"content_hash": snap["content_hash"], "answers": {point: "Friday."}}
    assert client.post(f"/api/runs/{run_id}/changes", json=body).status_code == 202
    assert wait(client, run_id)["status"] == "partial"
    assert client.post(f"/api/runs/{run_id}/resume").status_code == 202
    done = wait(client, run_id)
    assert done["status"] == "awaiting_g2" and done["content_hash"] != snap["content_hash"]
    answered = client.get(f"/api/runs/{run_id}/views/looks").json()["answered"]
    assert answered[0]["answer"] == "Friday."


def test_the_trail_over_the_api_is_the_one_of_the_terminal(client: TestClient, small) -> None:
    run_id, _ = start(client, small)
    api = f"/api/runs/{run_id}"
    store = client.app.state.service.store  # type: ignore[attr-defined]
    folder = store.run_dir(run_id)
    trace = client.get(f"{api}/views/trace").json()["text"]
    assert "book_sort" in trace and trace == bookcli.trace_text(folder)
    number = load_book(store, run_id).rules[0].id  # type: ignore[union-attr]
    said = client.get(f"{api}/views/why", params={"number": number}).json()["text"]
    assert number in said and said == bookcli.why_text(folder, number)
    nothing = client.get(f"{api}/views/why", params={"number": "no such line anywhere"})
    assert nothing.status_code == 200 and nothing.json()["text"]
    assert client.get(f"{api}/views/why").status_code in (400, 422)
    assert client.get(f"{api}/views/why", params={"number": "x" * 201}).status_code in (400, 422)


def test_an_old_run_has_no_looks_and_no_changes(client: TestClient) -> None:
    res = client.post("/api/runs", json={"compass_id": "quick-yoga-studio-bengaluru"})
    run_id = res.json()["run_id"]
    snap = wait(client, run_id)
    assert snap["status"] == "awaiting_g2" and "book" not in snap
    api = f"/api/runs/{run_id}"
    assert client.get(f"{api}/views/looks").status_code == 409
    assert client.get(f"{api}/views/trace").status_code == 409
    assert client.get(f"{api}/views/why?number=RUL-001").status_code == 409
    assert client.post(f"{api}/changes", json={"content_hash": "x"}).status_code == 409
    assert client.get(f"{api}/views/graph").json()["nodes"]


def test_a_plan_the_builder_refuses_gets_no_yes_until_it_is_mended(
    client: TestClient, small
) -> None:
    """The first book of a cheap model was approved with names that lead nowhere, and the builder would not start."""
    run_id, _ = start(client, small)
    service = client.app.state.service  # type: ignore[attr-defined]
    path = service.store.run_dir(run_id) / "book" / "records.json"
    records = json.loads(path.read_text(encoding="utf-8"))
    records["briefs"][0]["rules"].append("RUL-977")
    path.write_text(json.dumps(records), encoding="utf-8")
    row = {"code": "B-24", "severity": "blocker", "where": "SCR-001", "why": "No rule RUL-977.", "fix": ""}  # fmt: skip
    service.store.write_text(run_id, "evidence/self-check.json", json.dumps({"errors": [row]}))
    content_hash = service.get_record(run_id)["content_hash"]
    assert client.get(f"/api/runs/{run_id}/views/g2").json()["blocking_checks_total"] == 1
    said = client.post(f"/api/runs/{run_id}/g2", json={"content_hash": content_hash})
    assert said.status_code == 409 and "RUL-977" in said.text
    assert service.get_record(run_id)["status"] == "awaiting_g2"

    text = bookcli.mend(service.store.run_dir(run_id), yes=True)
    copy = text.split()[1]
    assert "(approved)" in text.splitlines()[0] and "RUL-977" in text
    assert service.blocking_checks(copy) == []
    assert service.get_record(copy)["gates"]["g2"]["approved_by"] == "test approval"
    assert service.get_record(run_id)["status"] == "awaiting_g2"  # the source stays as it is


def test_a_new_run_mends_by_itself_before_the_yes(client: TestClient, small, monkeypatch) -> None:
    words = lane.STEPS["book_words"]

    async def words_and_a_lost_name(ctx: Any) -> None:
        from mde_spec_agent.lanes.book.engine import open_run

        await words(ctx)
        run = open_run(ctx)
        run.book.works[0].parts[0].rules.append("RUL-977")
        run.save()

    monkeypatch.setitem(lane.STEPS, "book_words", words_and_a_lost_name)
    run_id, _ = start(client, small)
    service = client.app.state.service  # type: ignore[attr-defined]
    book = load_book(service.store, run_id)
    assert book is not None and "RUL-977" not in book.works[0].parts[0].rules
    assert [f.where for f in book.flags if "RUL-977" in f.text and f.code == "mended"]
    assert service.blocking_checks(run_id) == []
