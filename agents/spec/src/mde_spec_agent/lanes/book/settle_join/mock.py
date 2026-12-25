"""The answer without a model: nothing is joined."""

from __future__ import annotations

from mde_spec_agent.lanes.book.settle_join.schema import PairRow, SettleJoinIn, SettleJoinOut


def handle(given: SettleJoinIn) -> SettleJoinOut:
    return SettleJoinOut(pairs=[PairRow(pair=x.split()[0], verdict="different") for x in given.names])  # fmt: skip
