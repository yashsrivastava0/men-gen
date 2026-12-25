"""The answer without a model: nothing is joined."""

from __future__ import annotations

from mde_spec_agent.lanes.book.settle_join.schema import SettleJoinIn, SettleJoinOut


def handle(given: SettleJoinIn) -> SettleJoinOut:
    return SettleJoinOut(different=[x.split()[0] for x in given.pairs])
