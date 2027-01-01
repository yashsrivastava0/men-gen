"""The book lane (prompt 16): the calls and steps that write the build book of a run whose export has a package.

One folder per call (ADR 0014); ``engine.py`` asks, saves and traces; the ``step_*.py`` files hold the steps;
``run/pipeline.build_book_pipeline`` puts them in order (a step that is not named there never runs).
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from mde_spec_agent.lanes.book.builder_check.spec import CALL as BUILDER_CHECK
from mde_spec_agent.lanes.book.character.spec import CALL as CHARACTER
from mde_spec_agent.lanes.book.family_check.spec import CALL as FAMILY_CHECK
from mde_spec_agent.lanes.book.judge.spec import CALL as JUDGE
from mde_spec_agent.lanes.book.look.spec import CALL as LOOK
from mde_spec_agent.lanes.book.look_ideas.spec import CALL as LOOK_IDEAS
from mde_spec_agent.lanes.book.loosen.spec import CALL as LOOSEN
from mde_spec_agent.lanes.book.messages.spec import CALL as MESSAGES
from mde_spec_agent.lanes.book.operations.spec import CALL as OPERATIONS
from mde_spec_agent.lanes.book.paths.spec import CALL as PATHS
from mde_spec_agent.lanes.book.patterns.spec import CALL as PATTERNS
from mde_spec_agent.lanes.book.pretend_data.spec import CALL as PRETEND_DATA
from mde_spec_agent.lanes.book.screen_layouts.spec import CALL as SCREEN_LAYOUTS
from mde_spec_agent.lanes.book.screen_works.spec import CALL as SCREEN_WORKS
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_agent.lanes.book.settle_join.spec import CALL as SETTLE_JOIN
from mde_spec_agent.lanes.book.step_backbone import backbone_step, loosen_step
from mde_spec_agent.lanes.book.step_connect import (
    check_step,
    connect_step,
    freeze_step,
    page_step,
    sort_step,
)
from mde_spec_agent.lanes.book.step_looks import looks_step
from mde_spec_agent.lanes.book.step_print import print_step
from mde_spec_agent.lanes.book.step_screens import (
    anchors_step,
    deepen_step,
    family_step,
    screens_step,
)
from mde_spec_agent.lanes.book.step_side import side_step, words_step
from mde_spec_agent.lanes.book.step_verify import verify_step
from mde_spec_agent.lanes.book.things.spec import CALL as THINGS
from mde_spec_agent.lanes.book.user_page.spec import CALL as USER_PAGE
from mde_spec_agent.lanes.book.ways.spec import CALL as WAYS
from mde_spec_agent.lanes.book.words.spec import CALL as WORDS

CALLS: list[Any] = [
    LOOSEN,
    SETTLE,
    SETTLE_JOIN,
    THINGS,
    WAYS,
    OPERATIONS,
    CHARACTER,
    LOOK_IDEAS,
    LOOK,
    PATTERNS,
    JUDGE,
    SCREEN_WORKS,
    SCREEN_LAYOUTS,
    BUILDER_CHECK,
    FAMILY_CHECK,
    PATHS,
    MESSAGES,
    WORDS,
    PRETEND_DATA,
    USER_PAGE,
]
STEPS: dict[str, Callable[[Any], Awaitable[None]]] = {
    "book_sort": sort_step,
    "book_loosen": loosen_step,
    "book_backbone": backbone_step,
    "book_looks": looks_step,
    "book_freeze": freeze_step,
    "book_anchors": anchors_step,
    "book_screens": screens_step,
    "book_side": side_step,
    "book_connect": connect_step,
    "book_deepen": deepen_step,
    "book_family": family_step,
    "book_verify": verify_step,
    "book_words": words_step,
    "book_check": check_step,
    "book_page": page_step,
    "book_print": print_step,
}
