"""RES-06: ``evidence_basis`` says what an item's evidence label rests on. The label and the ladder are unchanged; the
basis is decided by code from the classes and hosts of the item's sources, strongest first, and older files without it
still load and read."""

from __future__ import annotations

import pytest
from support.testing import load_fixture, run_engine

from mde_research_agent.assemble.items import LADDER_BASIS, OFFICIAL_BASES, evidence_basis_of
from mde_research_agent.catalog import load_catalog
from mde_research_agent.domain.research import Item
from mde_research_agent.report import render_report
from mde_research_agent.review import evidence_text

CAT = load_catalog()
REGISTRY = "https://developer.apple.com/design/human-interface-guidelines/"  # global authority registry, official
DOCS = "https://docs.examplepay.com/api/refunds"  # a documentation subdomain, not in the registry
GOV = "https://www.agency.gov.in/rules/invoices"  # a public-body suffix (gov.*)
VENDOR = "https://www.examplepay.com/pricing"  # a provider's own domain about itself
HELP = "https://help.examplepay.com/articles/refunds"
BLOG = "https://someblog.example/post/refunds"


@pytest.mark.parametrize(
    ("evidence", "classes", "urls", "expected"),
    [
        ("official", ["official"], [REGISTRY], "registry"),
        ("official", ["official"], [DOCS], "docs_site"),
        ("official", ["official_inferred"], [GOV], "official_pattern"),
        ("official", ["official_inferred"], [VENDOR], "vendor_self"),
        ("official", ["help"], [HELP], "help_page"),
        (
            "corroborated",
            ["press", "blog"],
            ["https://news.example/a", BLOG],
            "independent_sources",
        ),
        ("single_source", ["blog"], [BLOG], "one_source"),
        ("unverified", ["official"], [REGISTRY], "none"),
    ],
)
def test_each_basis(evidence: str, classes: list[str], urls: list[str], expected: str) -> None:
    assert evidence_basis_of(evidence=evidence, classes=classes, urls=urls, cat=CAT) == expected


@pytest.mark.parametrize(
    ("pages", "expected"),
    [
        ([("official_inferred", VENDOR), ("official", REGISTRY)], "registry"),
        ([("official", DOCS), ("official_inferred", GOV)], "official_pattern"),
        ([("official_inferred", VENDOR), ("official", DOCS)], "docs_site"),
        ([("help", HELP), ("official_inferred", VENDOR)], "vendor_self"),
        ([("blog", BLOG), ("help", HELP)], "help_page"),  # a low class never carries the label
    ],
)
def test_the_strongest_basis_wins(pages: list[tuple[str, str]], expected: str) -> None:
    classes, urls = [c for c, _ in pages], [u for _, u in pages]
    assert evidence_basis_of(evidence="official", classes=classes, urls=urls, cat=CAT) == expected


def test_the_bases_cover_the_ladder() -> None:
    assert set(LADDER_BASIS) == {"corroborated", "single_source", "unverified"}
    assert OFFICIAL_BASES[0] == "registry" and OFFICIAL_BASES[-1] == "help_page"


def test_an_item_from_an_older_file_without_the_field_still_loads_and_reads() -> None:
    old = {
        "id": "RI-001",
        "job": "services",
        "spec_need": "BN-05",
        "kind": "provider_fact",
        "label": "Refunds",
        "claim": "Refunds take 5 days.",
        "evidence": "official",
    }
    assert Item.model_validate(old).evidence_basis is None
    assert evidence_text(old) == "official"
    assert (
        evidence_text({**old, "evidence_basis": "vendor_self"}) == "official (vendor about itself)"
    )
    assert evidence_text({**old, "evidence_basis": "help_page"}) == "official (help page)"
    assert evidence_text({**old, "evidence": "single_source", "evidence_basis": "one_source"}) == (
        "single source"
    )


async def test_a_real_run_gives_every_item_a_basis_that_matches_its_label() -> None:
    run = await run_engine(load_fixture("unit-converter-tiny"))
    items = run.research["items"]
    assert items
    for it in items:
        if it["evidence"] == "official":
            assert it["evidence_basis"] in OFFICIAL_BASES, it["id"]
        else:
            assert it["evidence_basis"] == LADDER_BASIS[it["evidence"]], it["id"]
    report = render_report(run.research, run.evidence, set(), run.ctx.catalog.lanes.kinds)
    assert "**OFFICIAL** (vendor docs)" in report or "**OFFICIAL** (help page)" in report
