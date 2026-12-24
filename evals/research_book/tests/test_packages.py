"""The mock packages are what agent 1's own model makes of the compact files."""

import json

import pytest
import yaml

from evals.research_book.packages.build import HERE, OUT, export


@pytest.mark.parametrize("name", [n for n in OUT if (HERE / f"{n}.yaml").is_file()])
def test_the_committed_export_is_up_to_date(name: str) -> None:
    compact = yaml.safe_load((HERE / f"{name}.yaml").read_text(encoding="utf-8"))
    assert json.loads(OUT[name].read_text(encoding="utf-8")) == export(name, compact)


@pytest.mark.parametrize("name", [n for n in OUT if (HERE / f"{n}.yaml").is_file()])
def test_every_number_a_package_points_to_exists(name: str) -> None:
    pack = json.loads(OUT[name].read_text(encoding="utf-8"))["brief"]["package"]
    known = {r["id"] for part in pack.values() if isinstance(part, list) for r in part if "id" in r}
    lists = ("people", "features", "screens", "rules", "remembers", "needs", "leads_to", "helps")
    for part in pack.values():
        for record in part if isinstance(part, list) else ():
            for field in (*lists, "about", "comes_from", "applies_to"):
                assert set(record.get(field) or ()) <= known, (record["id"], field)
