"""The gateway of a research book waits out limits of requests; the older engine's stays as it was."""

from mde_research_agent.config import gateway_config


def test_only_a_book_waits_out_limits() -> None:
    book = gateway_config(offline=False, for_book=True)
    older = gateway_config(offline=False)
    assert (
        book.retry.wait_out_limits and book.retry.max_total_seconds > older.retry.max_total_seconds
    )
    assert not older.retry.wait_out_limits
    assert book.rpm == older.rpm and book.concurrency == older.concurrency
