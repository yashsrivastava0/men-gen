# Input of the front-end engine (agent 5)

Everything you need to design the fifth agent, the engine that writes the Expo / React Native app. **This folder does not design or build it.** It shows what the four agents before it really hand over.

**2026-12-26:** a first architecture for agent 5 is proposed in [AGENT-5-HARNESS.md](../harness-study/history/AGENT-5-HARNESS.md) (D-435). It reads agent 3's newer build book, not the packs below.

## Read in this order

1. [AGENT-HANDOFFS.md](AGENT-HANDOFFS.md): what each agent takes, does and gives to the next; every file agent 5 receives; what is missing; the decisions that are yours.
2. [CONTEXT-MAP.md](CONTEXT-MAP.md) (2026-12-24): what agent 5 needs, item by item: global, per screen, optional ideas; what is missing today and from which agent. With four screens [written in that format](examples/target-format/GLOBAL.md) and a [first build test](../status/context-audit-2026-12-22/build-test-2026-12-24.md).
3. One example, best the medium one:

| Size | App | Screens | Guide | The input itself |
| --- | --- | --- | --- | --- |
| Small | yoga studio, Bengaluru: 1 phone app | 16 | [small-yoga.md](examples/small-yoga.md) | [pack](../spec-agent/outputs/stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R/pack/INDEX.md) |
| Medium | home services, Pune: 3 phone apps | 58 | [medium-home-services.md](examples/medium-home-services.md) | [pack](../spec-agent/outputs/stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS/pack/INDEX.md) |
| Enterprise | freight fleet, India: 6 apps, 4 of them on the web | 134 | [enterprise-freight.md](examples/enterprise-freight.md) | [pack](../spec-agent/outputs/stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C/pack/INDEX.md) |

4. [examples/task-inputs/](examples/task-inputs/): the exact text agent 5 would read for single tasks. This is the closest you can get to standing in its place.
5. [PROJECT-STRUCTURE.md](PROJECT-STRUCTURE.md): the whole project: folders, agents, data, model gateway, web pages, components, rules, known gaps.

## How the examples were made

There are no API credits, so no product model was called and nothing was spent. The **real** engines ran on this computer. Each time they wanted to ask a model, the question was saved to a file, a coding-assistant subagent wrote the answer from that file alone, and the engine continued with it (`evals/spec/stand_in.py` and `stand_in_research.py`).

| | Real | Not real |
| --- | --- | --- |
| Structure, ids, API, permissions, tasks, sizes, checks | made by the engine's own code | |
| Wording, stories, rules, sample values | | written by subagents, not by your product's models. Expect a live run to read differently |
| Small app | live interview, live research | |
| Medium app | its web pages are real and every quote was found again by code | the interview is invented; the research is smaller than a live run |
| Enterprise app | live interview, live research | 68 screens, 13 data records and 12 journeys were empty filler in the live run. They were rewritten by hand from the person's own facts, with the same ids. The person never approved that rewrite |

Mistakes that the checks found were **left in**. They show what agent 5 has to live with today.

## The five things to know before you draw

1. **The reading limit is too small.** Spec lets one build task read 28,000 tokens. The medium and the big app do not fit, and then Spec makes no pack at all. Both were made with a raised limit (33,000 and 42,000).
2. **A builder could finish 3 of 19 tested screens without inventing a fact** (small 2 of 6, medium 1 of 6, enterprise 0 of 7). The screens are described well; what is missing is which operation fills which field, and where each id comes from. Reports: [small](examples/reading-tests/small-yoga.md), [medium](examples/reading-tests/medium-home-services.md), [enterprise](examples/reading-tests/enterprise-freight.md).
3. **Nobody owns what is shared:** common components, screens used by several apps, and what a finished task hands to the next one.
4. **There is no picture of the look.** One written direction and a theme, nothing more.
5. **Nobody receives questions or changes.** The pack tells the builder to raise a decision, but not to whom.

Details and sources: [AGENT-HANDOFFS.md](AGENT-HANDOFFS.md), sections 7 and 8.

## Make them again

```
uv run python -m evals.spec.stand_in run --help
uv run python -m evals.spec.stand_in reads --pack <pack folder> --task T-0003
uv run python -m mde_spec_core check <pack folder>
```
