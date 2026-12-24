"""spec.book.messages: messages and permissions of the whole app."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.messages.mock import handle
from mde_spec_agent.lanes.book.messages.schema import MessagesIn, MessagesOut

CALL = make(
    "messages",
    version=1,
    given=MessagesIn,
    answer=MessagesOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
