"""VER-06: what the person refused is searched for in the pack, with no alarm on ordinary words."""

from __future__ import annotations

from verify_support.calls import GatewayCall

from mde_spec_core.verify_port import BriefView, FinalInput, RefusedRef
from mde_verify_agent import checks, digest
from mde_verify_agent.port import build_verify_port

REFUSED = [
    RefusedRef(what="Public ratings", also_called=["stars", "score"]),
    RefusedRef(what="Payments", also_called=["deposit"]),
    RefusedRef(what="Several streets", kind="later"),
]


def test_a_planted_refused_feature_in_a_screen_is_found() -> None:
    files = {
        "screens/SCR-004.md": "# Profile\n- the person shows the public rating of a neighbour\n",
        "screens/SCR-005.md": "# Tools\n- ask for a deposit\n",
    }
    found = checks.refused_defects(files, REFUSED)
    assert [(d.node, d.severity, d.code) for d in found] == [
        ("screens/SCR-004.md", "blocker", "S-REFUSED"),
        ("screens/SCR-005.md", "blocker", "S-REFUSED"),
    ]
    assert "Public ratings" in found[0].reason and "public rating of" in found[0].reason


def test_ordinary_words_absences_and_platform_text_raise_nothing() -> None:
    files = {
        "screens/SCR-001.md": "Start here. There are no payments. A public list of tools. The street of the person.",
        "global/rules.md": "Payments are not included. Never ask for a deposit.",
        "global/platform.md": "Ratings in the store and payments follow the store rules.",
        "evidence/x.md": "deposit",
    }
    assert checks.refused_defects(files, REFUSED) == []
    assert checks.refused_defects({"screens/a.md": "deposit"}, []) == []


def test_a_name_the_app_needs_itself_is_not_searched_for_but_the_other_names_are() -> None:
    refused = [RefusedRef(what="Blocking", also_called=["ban a member"], searchable=False)]
    files = {"screens/a.md": "The owner can block days.", "screens/b.md": "Ban a member."}
    found = checks.refused_defects(files, refused)
    assert [d.node for d in found] == ["screens/b.md"] and "'Blocking'" in found[0].reason


def test_a_name_never_runs_from_one_field_into_the_next() -> None:
    refused = [RefusedRef(what="Open question", also_called=["message before"])]
    files = {
        "screens/a.md": "leads_to: [SCR-1.open_questions_waiting]",
        "contract/a.yaml": "{code, message, before: x}",
    }
    assert checks.refused_defects(files, refused) == []
    assert checks.refused_defects({"screens/a.md": "Send a message before that"}, refused)


async def test_the_final_critic_reports_it_and_reads_the_list(cfg, big_graph) -> None:
    brief = BriefView(
        summary="A tool library",
        refused=REFUSED,
        rules=["FCT-1 [said] back within a week"],
        done_when=["FTR-001: the tool is back"],
    )
    report = await build_verify_port(GatewayCall(), cfg).final_critic(
        FinalInput(graph=big_graph, brief=brief, pack_files={"screens/SCR-001.md": "Pay a deposit"})
    )
    assert [d.code for d in report.blockers] == ["S-REFUSED"]
    text = digest.brief_text(brief)
    assert "Not included (refused): Public ratings" in text
    assert "Rule: FCT-1" in text and "Done when: FTR-001" in text
