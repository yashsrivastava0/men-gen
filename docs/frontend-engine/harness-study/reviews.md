# Two outside reviews, checked

Checked 2026-12-27. Two other AIs reviewed [the second design](architecture.md). Neither saw everything: one saw the requirements, the architecture page and the visual page; the other did not have the repository. Each point was held against your requirements, the vendors' documents and Pi's code. **Nothing was run.**

**Short version: no redesign.** Most points were right or already covered. Two found real breaks: the design edited old conversation history, and it no longer told workers that a shared part had changed.

## Context and cache review

| | Their point | Verdict | What changed |
| --- | --- | --- | --- |
| C1 | Never edit earlier messages | **Right.** The design did it twice: clearing old output and dropping pictures. On Claude Opus 5.6 and Sonnet 5.6 that is an error ([their page](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/prefix-checks)) | history is only added to; a long session ends and a new one starts |
| C2 | A picture rewrites the cached messages | **Right for the first one**; tools and shared block are kept. Anthropic's page does not say clearly what later pictures do | the builder still sees pictures; experiment 4 compares a `look` that answers in words. Not taken now: the worker that must fix a screen should see it |
| C3 | Keep the folder path out of the system prompt | **Already the rule.** Pi's coding app adds it; the loop we would use does not | a two-folder test added |
| C4 | Pi's OpenAI cache key is the session ID | **Right:** a new conversation for each screen would reuse nothing | one key for the build. Not their "one key per journey": different keys do not share |
| C5 | Claude can be warmed with an empty request; long waits lose the cache | **Right** | warm again after waits, one-hour cache where needed. The empty request is not needed |
| C6 | Changing effort or model costs the cache | **Right** | a change starts a new conversation |
| C7 | Postgres `jsonb` reorders keys | **Right for the cache**, not for Claude's history check, which ignores key order | noted for the server version |
| C8 | Code can work out what each journey needs | **Right:** the book links rules and shared values to screens, so we need not wait for agent 3 | do it when measurements ask |
| C9 | Take signatures from the type checker; build handover notes in code | **Right** | both |
| C10 | Full example screens pull every layout toward them | **Fair judgement, unproven** | the builder is told to copy habits, not layout |
| C11 | Keep the test writer and reviewer away from the code | **Already so** | nothing |

Their note that handover notes should not sit inside the cached journey block was right: the notes moved to the screen message.

## Architecture review

| | Their point | Verdict | What changed |
| --- | --- | --- | --- |
| 1 | Give each worker only what it needs; fresh conversations forget | as C8 and C9 | as above |
| 2 | A shared part changes while a worker holds the old one | **Right, a real hole** | changes are numbered and added to new and running conversations |
| 3 | A structured handover | **Right** | as C9 |
| 4 | Can Pi's packages do it without copying the loop? | **Right to ask.** Every control we need is a hook | my pick is now **install, not copy** ([choice 1](README.md#your-choices)). Limits: one serial tool makes its whole batch serial; turn, money and time limits are ours to write |
| 5 | Coordination between workers | **Mostly there:** one fixer, add-only changes, rechecks | one builder for each screen; a repeated request gets one answer; a failed recheck is a new task; journey tests run early. A worker waiting on the fixer holds its place: accepted, to be measured |
| 6 | Allow local parts; are four motion styles useful? | first **right**, second is **your requirement** | local parts are now stated |
| 7 | Tests can be wrong | **Right** | each test names its book line; failures are sorted; journey data carries from step to step; a broken screen must fail. Also: the design had turned all 652 lines into tests, against your "only the necessary ones" |
| 8 | Group failures by cause | **Mostly there** | the sorting in 7 |
| 9 | The joined app differs from the worker's copy | **Right** | tests run again after a shared change; the preview reports its version |
| 10 | Is the small store enough? Keep server code out of the app | second **right**; first **needs a test** | an import rule; experiment 1 tries the database from the first preview |
| 11 | Analyse what a change touches, and sort changes into kinds | first **right**; kinds are **not needed** | the list is wider and code picks the checks |
| 12 | Interrupted steps, and sandboxing generated code | first **right**; sandbox is **not now** (your section 21) | the commit carries the task ID |
| 13 | A reload cannot add native code; try real taps | **Right** | one line each |
| 14 | Prove it with a hard slice before adding parts | **Agreed** | that is the hand test; more is measured |

## What only a run can answer

Whether a middle-priced model passes the necessary tests, whether those tests are right, what the cache really saves, and whether the screens look premium.
