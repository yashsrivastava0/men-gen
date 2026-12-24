# Test: is a complete package of agent 1 enough for the ones who come after?

2026-12-24. Belongs to [AGENT-1-DESIGN.md](../../../frontend-engine/AGENT-1-DESIGN.md), section 10. No live model call by our engine; the readers were assistants in the working session, each with one file and nothing else.

| Open points a front-end builder found | Today: the live yoga package | Example, first draft | After one repair, same screens | After one repair, four other screens |
| --- | --- | --- | --- | --- |
| **Serious** (several screens or the data would change) | 14 | 5 | **1** | **2** |
| Medium (one screen would change) | 26 | 22 | 22 | 26 |
| Small | 14 | 35 | 35 | 20 |
| Contradictions among them | 13 | 17 | 12 | 14 |
| Could draw the whole navigation without asking? | no | almost | nearly | nearly |
| Could make the pretend data without asking? | no | mostly | yes | partly |

| File | What it is |
| --- | --- |
| [package-first-draft.md](package-first-draft.md) | the hand-written package as the first readers got it |
| [package-after-first-repair.md](package-after-first-repair.md) | the same after one repair, as the last two readers got it |
| [the final one](../../../frontend-engine/examples/agent-1/PACKAGE-trekking-dating.md) | after a second repair; checked by code, not read again |
| `builder-today-yoga.json` | builder, today's live yoga package: Weekly Timetable, Class Details, My Bookings, Language Settings, whole app |
| `builder-first-draft.json` | builder, first draft: S09, S14, S15, S22, whole app |
| `builder-after-repair-same-screens.json` | another builder, after the repair, the same screens |
| `builder-after-repair-other-screens.json` | another builder, after the repair: S06, S10, S18, S24, whole app |
| `researcher-and-architect.json` | first draft read as market researcher and as product architect |
| `package_check.py` | the checks by code: numbers that lead nowhere, features without a screen, rules and screens that do not name each other, refused words, contrast, length. `uv run python -X utf8 package_check.py <package>` |

**The task for a builder:** "You receive one document about an app and nothing else. For four screens and the app as a whole write down everything you would still have to decide or ask. Sort each point: product (what the app does, which rule, which number, what happens next; also contradictions), detail (field lengths, exact words, call shapes), free (layout, movement). For each: how bad is a wrong guess, 1 trivial, 2 one screen changes, 3 several screens or data change. Then: could you draw the navigation, make the pretend data, name every button?"

**The researcher's findings that changed the example:** 5 of 9 look-up requests were clear. "Expected back" had left out the way from the city; 500 members in two cities means "nobody left" is the usual state at the start; the two cities lie further apart than the largest distance of the filter.

**Limits:** one reader per column, so differences of a few points mean nothing. The yoga package is of another, smaller app. The example was written by hand.
