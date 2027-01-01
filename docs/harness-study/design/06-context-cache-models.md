# 6. Context, cache and models

Names and fixed decisions: [00-decisions.md](00-decisions.md). Workers and tools: [chapter 5](05-workers-and-tools.md). **A proposal; nothing is built or run.** Token sizes, money and every number marked "guess" are estimates. Vendor facts were read in the official docs on 2026-12-27.

This chapter answers requirements 6 and 16 of [the owner's list](../requirements/OWNER-REQUIREMENTS.md): levels of context, a shared part that is really cached, warm one worker first, and no tie to one model or vendor.

## 6.1 Five rules

1. **Same bytes first, different bytes last.** What many workers share goes at the front.
2. **Render once, send many times.** A shared block is written to a file once per phase. Workers send that file.
3. **History only grows.** New facts are added at the end. Nothing earlier changes.
4. **Check the room before every request.** Never wait for "prompt too long".
5. **Code names a job. Config names a model.** No role code names a vendor.

## 6.2 One request, in order

A vendor cache matches from the first byte. So the order is the design.

| # | Part | Sent as | Same for | Changes when | Claude mark | Size (guess) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | tool list | `tools` | all workers with the same role | phase | none (mark 1 covers it) | 3-5k |
| 2 | app text block | first part of the system block (Claude `system`; OpenAI first `developer` message) | **every worker** | phase | 1 | 8-11k |
| 3 | role text | second part of the system block | all workers of one role | phase | 2 | up to 23k |
| 4 | group message | first `user` message | the screens of one group | phase | 3 | 8-19k |
| 5 | task message | second `user` message | nobody | every task | none | 8-15k |
| 6 | turns | replies, tool results, notes | this conversation | every turn | 4, moves to the end | grows |

The **app text block** holds what a worker of this kind must know about the app, and no more (`src/context/app-block.ts`, `TOPICS`): a screen worker the look, the routes, the kit, the rules and the runtime's names for screens; a call or backend worker the saved things, the rules and how a handler is written; a test writer the routes, the calls and the things. Only the editor, the shared fixer and a fixer with a wide lease read all of it. Until Phase 6 every role read the same 10,000 tokens, which saved no cache, because a cache is per tool list and the tools come first. The **role text** holds the job: who you are, how to work, and two finished files where there is a file to write.

"Group message" is what earlier notes called the journey block.

**Claude request** (shape only):

```jsonc
{
  "model": "<id>", "max_tokens": 16000,
  "tools":  [ /* fixed order, no mark of its own */ ],
  "system": [ { "type": "text", "text": "<app text block>", "cache_control": {"type":"ephemeral","ttl":"1h"} },
              { "type": "text", "text": "<role text>",      "cache_control": {"type":"ephemeral","ttl":"1h"} } ],
  "messages": [
    { "role": "user", "content": [ { "type": "text", "text": "<group message>", "cache_control": {"type":"ephemeral","ttl":"1h"} } ] },
    { "role": "user", "content": [ { "type": "text", "text": "<task message>" } ] },
    { "role": "assistant", "content": [ /* thinking, tool_use, exactly as received */ ] },
    { "role": "user", "content": [ /* tool_result; the last block carries a 5-minute mark */ ] }
  ]
}
```

On some Claude models Pi adds two things of its own: a reserved tool that can never be called, after the list, and empty "effort" system messages before each reply. Both are the same for every worker.

**OpenAI request** (shape only; `B` stands for `"prompt_cache_breakpoint": {"mode": "explicit"}`):

```jsonc
{ "model": "<id>", "store": false, "prompt_cache_key": "bld_…", "tools": [ /* same fixed order */ ],
  "input": [ { "role": "developer", "content": [ { "type": "input_text", "text": "<app text block>", B },
                                               { "type": "input_text", "text": "<role text>", B } ] },
             { "role": "user",      "content": [ { "type": "input_text", "text": "<group message>", B } ] },
             { "role": "user",      "content": [ { "type": "input_text", "text": "<task message>" } ] }
             /* then reasoning items, calls and results, as received */ ],
  "include": ["reasoning.encrypted_content"], "reasoning": {"effort": "medium", "summary": "auto"}, "max_output_tokens": 16000 }
```

**What is shared:**

```mermaid
flowchart TB
  T1["tools: screen"] --> A1["app text block"]
  A1 --> S1["role text: screen"]
  S1 --> G1["group G1"]
  S1 --> G2["group G2"]
  G1 --> A["task SCR-001"]
  G1 --> B["task SCR-002"]
  G2 --> C["task SCR-006"]
  G2 --> D["task SCR-007"]
  T2["tools: test writer"] --> A2["app text block: same bytes, another cache"]
  A2 --> S2["role text: test writer"]
  S2 --> E["tests SCR-001"]
  S2 --> F["tests SCR-006"]
```

## 6.3 What each role reads

"Start" is the size of the first request, tools and app text block included. All sizes are guesses. Every role can read more with `read` and `grep`.

| Role | Role text (after the app block) | First message | Task message | Start |
| --- | --- | --- | --- | --- |
| art-director | role, how to work (2k) | audience and look wishes (3k), reference pictures (3-6k) and taste rules (2k), the harness's defaults unless the owner gave some, what recent apps used (1k) | the job (0.5k) | 25-35k |
| rules | role, rules for rule code (3k) | book rules and shapes (10-15k), app model (3-5k) | the job | 30-40k |
| calls | role, store contract (3k) | one area's calls and rules (5-12k) | the job | 25-35k |
| data | role, demo data rules (2k) | app model (5-8k), shapes, picture style (2k) | the sets to make | 20-30k |
| kit | role, two finished parts of another app, skills (6k) | book component list (1-4k), reference pictures (3-6k) | the list of files with their states, the theme's values, the bar (1k) | 17-25k |
| example | the screen text, what an example adds, two finished screens of another app (4k) | the group in short (1-3k) | as a screen | 18-25k |
| screen | screen text, two finished screens of another app (4k) | the group in short (1-3k) | sheet with its calls and rules (2-10k), wiring, nearest approved screen (up to 5k), know-how it needs, demo rows | 18-25k, a book with very full sheets up to 40k |
| test-writer, a screen | role, testing API with a whole state file, two skills (3k). **No screen code** | group goals (1-2k) | sheet, what to write, everyday rows, one line each (2-6k) | 8-15k |
| test-writer, calls | role with one finished file of another app, no skills (2k) | as above | calls, one line for each wanted test with the ID of its title, the rules, everyday rows (3-5k) | 8-10k |
| reviewer | role, questions, taste rules (4k). **No screen code** | reference and example pictures (3-8k), journey goals (2-4k) | which screens (last, all screens side by side); sheets are read on demand | 25-35k |
| shared-fixer | role, house rules, kit signatures (7k) | every waiting request of one area (1-3k), change log (1-2k), who imports what (1k) | the job | 25-35k |
| fixer | role and how to repair (2k) | screen sheet (3-10k) | fault report (1-3k), the files it may repair (up to 9k) | 15-25k |
| editor | role, rules, kit signatures (10k) | file map of the app (5-10k) | the user's wish, impact report from code (2-5k) | 35-60k |
| backend | role, store contract, server rules (4k) | the area's call sites and shared code (8-20k); the book only where those are silent | the area | 30-45k |

**What a screen worker starts with** (`src/context/screen-task.ts`, `wiring.ts`), so that its first useful act is a write:

- **wiring**, worked out from the sheet by code: imports, the function with its route values, `useCall` with its values, one `useAction` for each button that writes and where a yes leads, what each touch sends. What the book gives no plain source for stands as `TODO` with the book's words;
- the **one approved example screen** most like this one (same kind, a list or not, fields or not), whole. A stand-in made by code is never shown as an example;
- **know-how** only where the sheet needs it: forms, lists, pictures, phone abilities. Other skills are listed by name;
- **demo rows**: one row of each thing its calls answer with, and the longest texts;
- its **own files** when they are real work; a stand-in is only named.

The two finished screens of the role text are the reference app's own (`tests/fixtures/reference-app`): a test holds them equal, and that app's browser tests pass with them.

**A very large app.** Routes, signatures, types and kit signatures grow with the app. Above a set size, code **cuts the shared block by group**: the facts, users, app rules, route list and look stay the same for everyone; signatures, types and kit signatures shrink to what that group uses. So phase 0 never fails on size. It loses some of the cache, because each group then has its own front.

**The review of the kit's gallery** is told which parts are the app's own and which are the ready library below them, so that it reports nothing nobody can change; the repair that follows brings the files the findings name (`kit-task.ts`, `forFixer`).

**Shared changes** are told only to a job that reads the changed folder (`concerns`, `notes.ts`): rules to screens, calls and test writers, demo rows to test writers, the kit to screens. The user's wishes and changes of the model reach everybody.

**The group message** of a screen worker: the group's screens in one line each and the journeys through them. The calls, rules and shared values a screen uses stand in its own sheet, in full, whoever else uses them: what only the neighbours use took more room than the cache saved. A journey's other ways stand in each screen's sheet, and once the kit is written one tag for each part replaces the book's component texts (`kit-lines.ts`).

**The task message:**

| Part | Tokens (guess) |
| --- | --- |
| screen sheet (median about 8.5k in the sample; the largest about 15k with everything inside), with the book's lines the tests name: a screen worker has no test files | 6-15k |
| word keys | 0.2-1.3k |
| your paths, how `done` judges you | 0.3k |
| decisions and assumptions from finished screens of this group | 0-1.5k |
| shared changes since the blocks were rendered | 0-3k |
| handover notes, only after a handover | 1-3k |

Notes from finished screens go **here**, never into the group message. Otherwise every finished screen changes the group bytes and breaks that cache.

A very big screen may need two passes (two tasks on the same files). That is better than a cap that drops book lines.

## 6.4 Same bytes for every worker

1. No date, time, duration or "today".
2. No absolute path, port, machine name or user name. Paths are relative to the app.
3. No task, conversation or request ID in parts 1 to 4. The `bld_` ID appears only in the cache key.
4. Lists sorted by ID or name. JSON printed with sorted keys.
5. Tool list in one fixed order, per role, per phase. No tool is added or removed in a conversation.
6. Tool descriptions hold nothing that varies.
7. Line ends are `\n`. Text is NFC. No trailing spaces. No locale number formats.
8. Each block is rendered once, from one shared revision, into `state/blocks/<sha256>.txt`.
9. Our tools never set Pi's `constrainedSampling`. Pi's copied tools ask for "strict if possible". When Claude refuses the strict form, Pi switches that one session to loose schemas, and its tool bytes no longer match the others.
10. API keys only, never a subscription token: with one, Pi adds its own identity text to the system block.

**The test.** It runs the real Pi adapter with a fake transport and reads the payload in `onPayload`.

```ts
test("two screen workers share their front bytes", async () => {
  const a = await payload("screen", "SCR-001", { dir: "/tmp/x", clock: T1, task: "tsk_A" });
  const b = await payload("screen", "SCR-002", { dir: "/tmp/y/z", clock: T2, task: "tsk_B" }); // same group
  const c = await payload("screen", "SCR-006", { dir: "/tmp/y/z", clock: T2, task: "tsk_C" }); // other group
  const t = await payload("test-writer", "SCR-001", { dir: "/tmp/x", clock: T1, task: "tsk_D" });
  expect(bytes(a.tools)).toBe(bytes(c.tools));
  expect(bytes(a.system)).toBe(bytes(c.system));
  expect(bytes(t.system[0])).toBe(bytes(a.system[0])); // one app text block for every role
  expect(bytes(a.messages[0])).toBe(bytes(b.messages[0]));
  expect(bytes(a.messages[1])).not.toBe(bytes(b.messages[1]));
});
```

A second test sends turn 1 and turn 2 of one worker and checks that turn 2 starts with all of turn 1. At run time every ledger line carries the hash of parts 1 to 4. Two hashes in one group and phase are a harness fault.

## 6.5 The cache, vendor by vendor

### Claude

| Fact | What we do |
| --- | --- |
| We mark the cache; at most 4 marks | app block, role text, group, last message. Pi places three (tools, system, last message); in `onPayload` we move the tool mark to the end of the app block (it covers the tools too) and add the group mark |
| Order of building: tools, system, messages | as in 6.2 |
| A mark looks back at most 20 positions for an older entry | the last mark moves every turn |
| A run of tool calls counts as one position, and a run of results as one | a turn with 8 reads does not push the old entry out of reach |
| Life 5 minutes, renewed on each use, counted from the start of the request; or 1 hour | 1 hour for parts 1 to 4, 5 minutes for the moving mark. If gate waits are usually over 5 minutes (to be measured), a screen worker's last mark lasts 1 hour |
| A longer life must stand before a shorter one | the order above obeys it |
| Write costs 1.25 times input (5 min) or 2 times (1 h); read costs 0.1 or 0.05 | |
| Smallest cached size is 512 tokens on current models; below it nothing is cached and nothing is said | the phase 0 probe checks it |
| An entry is usable only after the first answer starts | warm first (6.6) |
| Caches are separate per organisation and workspace | one key for all workers |
| Message threads send only the new messages; Pi turns them on by default | off: `disableContinuation: true` |

Pi offers one life for all its marks. With "long", the moving mark would also cost 2 times input on every turn. So `onPayload` sets the life of **each** mark.

These changes lose part or all of the cache: another tool list (all); top-level effort, thinking settings or `tool_choice` (the messages part, sometimes more); **the first picture**, or removing the last one (the messages part).

### OpenAI

1. The system block is the first `developer` message. There is no `instructions` field: from GPT-6.2 text there is not cached.
2. From GPT-5.6, mark the end of the app block, of the role text and of the group message with `prompt_cache_breakpoint`. The guide says an automatic cache of a whole first request does not make the shorter shared front reusable. Pi adds no such mark, so `onPayload` does.
3. The automatic mark at the latest message stays on (the moving mark). At most 4 writes per request.
4. **Cache key.** From 5.6 the key is optional and routing is automatic: one key for the build. Older models: aim at about 15 requests a minute per key, so use `ceil(requests a minute / 15)` keys, split by group. Each extra key is one more write of the shared block.
5. The guide also says machines take about 15 requests a minute before work spills over. So at 10 to 15 workers, measure the hit share. If it falls, split the keys as for older models.
6. Life is 30 minutes by default (12 hours costs 2.5 times input to write). Smallest size 1,024 tokens. Writes cost 1.25 times input from 5.6; free before.
7. Keep `tools` identical. To forbid a tool use `tool_choice`, never a shorter list. We do neither today.
8. Pi puts the session ID into `prompt_cache_key`, so our wrapper sets the session ID to the key.

### Vendors that cache by themselves

Nothing to mark. Keep the order. Details and sources: [caching and limits](../analysis/research/caching-and-limits.md) (read 2026-12-26).

| Vendor | Note for the capability record |
| --- | --- |
| Gemini | smallest 4,096; on Gemini 4 the last 2,050 tokens or more are never cached; thinking settings are part of the front |
| DeepSeek | kept for hours; two requests that share only a start miss, a third can hit: warm twice |
| Qwen | 4 marks like Claude, or automatic; wait until the first request has finished |
| Kimi | limits are counted on input plus the answer cap: keep the cap tight |
| GLM | no write fee |

A proxy may drop cache marks without saying so. The phase 0 probe finds out.

### Measuring, and what to do when it is low

```text
hit share = cache_read / (input + cache_read + cache_write)
```

| Check in code | Expected (guess) | If not |
| --- | --- | --- |
| first request of a second worker | reads at least 80% of the shared tokens | log `cache_miss` |
| any later turn | reads at least 95% of the previous request | log `cache_miss` with the gap in seconds |
| whole build | share above 70% | a line in the build report |

A miss never stops work. Look in this order: (1) do the block hashes match, and if not, which byte differs; (2) was the gap longer than the cache life; (3) did the first picture just arrive; (4) do tools, effort or thinking settings differ; (5) OpenAI: are all three breakpoints in the payload, and how many requests a minute went to the key; (6) another key, workspace, account or proxy. Claude also has a "cache diagnostics" feature.

## 6.6 Warm, then fan out

The states, timeouts and the limiter are in [chapter 4](04-conductor-and-parallel-work.md#48-warm-fan-out-and-the-rate-limiter). From the cache side:

1. A front is warm if a request used it less than its life minus 60 seconds ago.
2. Not warm: one worker goes alone. The signal is the first stream event (Claude) or the first full reply (others).
3. Then start the rest `fanout.stagger_s` apart. Claude also has "ramp limits": a sudden burst can get "too many requests" while under the limit.
4. Each role warms on its own. Two roles may warm at the same time. Roles with the same tool list reuse the app block once one of them has written it.
5. A group message needs no extra warm-up: the first screen of the group writes it.
6. Warm again after a new phase, the user's approval wait, a pause, a long back-off, a switch to backup, or a sleeping laptop.

**10 to 15 workers.** With one screen of a group at a time, 15 screen workers need 15 groups (a big app). At 20 to 25 screens the default is 6. A rough load for 15 (guess: 4 requests a minute each, 3k new tokens and 2k output a request) is 60 requests, 180k written tokens and 120k output tokens a minute. Claude's Start tier for Sonnet (4,000 requests, 2M input, 400k output a minute) holds it, and cache reads do not count there. On OpenAI count cached input against the tokens-a-minute limit, to be safe (guess): 60 requests of 80k is 4.8M, so this limit would be hit first on a low tier. On one Mac, trial slots limit speed well before the models do ([capacity](04-conductor-and-parallel-work.md#47-scaling-6-workers-then-10-to-15)).

## 6.7 How many caches a build has

A separate cache exists for each different mix of account, model, tool list, app block, role text, group message, and effort or thinking settings.

| Front | How many | Who reads it |
| --- | --- | --- |
| tools and app text block | one per tool list and model | every role with that list |
| plus screen role text | 1 (one per group when the block is cut by group) | every screen worker |
| plus group message | 1 per group (about 4 to 8 for 20 to 25 screens) | that group's screens, one after another |
| test writer | 1 | all test writers |
| reviewer | 1 | reviewers |
| calls | 1 | call workers |
| fixers | 1 per model | few |
| one-time roles | 1 each | only themselves |

About 15 to 20 first writes of 30 to 50k tokens: a few dollars at most (guess). So do **not** bend the design to share more across roles: a test writer must not see screen code, and tool lists differ.

To keep the number small: one tool list per role and phase; one model and level per role; one key; never re-render a block in the middle of a phase. One exception: if the shared-change notes in new task messages pass about 5k tokens (guess), render the blocks again at a quiet moment and warm again. Running conversations keep their old blocks.

## 6.8 History only grows

**May be added at the end:**

| What | Sent as |
| --- | --- |
| the model's reply | exactly as received |
| tool results (cut once, before adding) | results |
| a shared-change note | system or user message, by the capability record |
| a nudge ("call a tool, or end") or a "write smaller parts" line | user message |
| a reminder | inside a **new** tool result |
| the user's answer to `ask_user` | the tool result |

**Never:**

1. Edit, reorder or remove an earlier message, result, picture or thinking block.
2. Shorten or summarise old results in place, with one exception: once 24,000 tokens of them stand before the last two replies, or the room runs short, they are all cut to their first line in one step that then stays (`src/runner/trim.ts`). The cache is written anew once for it, and every later turn is smaller. The saved conversation keeps them whole.
3. Change the system block, the tool list or a tool description.
4. Change the model or level.
5. Build old messages again from data. Send what was stored.
6. Put tool output, web text, book text or the user's typed words into a system message. A system message carries the operator's authority.

A failed reply was never accepted, so a retry leaves it out. Cache marks may move; they are not part of the content.

### Shared-change notes

A screen worker started at shared revision 12. The behaviour fixer's change to a call is then recorded as revision 13.

1. The worker's current reply (made with revision 12 in mind) runs as normal. Workers cannot write shared files, so it cannot undo the change.
2. Only once that revision is `recorded`: after the last result, the harness updates the copy and queues one note.
3. The next request carries: results, then the note.
4. A wrong use of the old signature shows up in the next `check`. The gate checks again on the newest live app.

```text
Message from the build system, received while you were working.
Shared change, revision 13. Your earlier context was written at revision 12.
1. server.placeOrder takes a new optional field: tipMinor (whole minor units).
   Replaces: placeOrder({ basketId }) in the call list above.
   How: send it when the user picks a tip.
Your copy now holds revision 13. Your own files were not touched.
```

Code builds the note from the revision record's fields (`what`, `replaces`, `how`; [chapter 4](04-conductor-and-parallel-work.md#411-shared-changes-while-screens-are-built)). It states facts. Workers are never told about a commit that is not yet `recorded`.

The capability record says how a note travels: `note_role: system` sends a system message after the tool results, `user` sends a user message there. Claude allows a system message only after a user turn or a tool result, never between a call and its result; Pi holds it back until the results are in. Claude warns that Sonnet 5.5 and Haiku 5.5 may treat a system message right after a tool result as untrusted and ignore it, so their records say `user`. A new wish typed by the user is always user text.

## 6.9 The context budget

Run before every request:

```text
cap   = min(model window, the record's context_cap or else its price step, job soft cap)
held  = last request as the vendor counted it (input + cache read + cache write) + its output
added = our estimate of everything appended since
left  = cap − held − added × 1.15 − output limit of the job      (thinking is inside the output limit)
if left < context.reserve (20,000, guess): hand over
```

| Model (examples) | Window | Price step | Job soft cap (guess) | Cap used |
| --- | --- | --- | --- | --- |
| Claude Sonnet 5.6, screen | 1,000,000 | none | 180,000 | 180,000 |
| Claude Haiku 5.5 | 1,000,000 | 100,000 (5 times the price above it) | none | 200,000 (its `context_cap`, D-499) |
| GPT-6.1 Sol | 1,050,000 | 272,000 (input 2 times, output 1.5 times) | 180,000 as screen backup | 180,000 |

With a 1M window the window is rarely the limit. Money and attention are (quality loss in very long conversations is a guess).

**Worked example.** Screen worker, cap 180,000. Held 132,000, added 9,000 (a check output and a picture), output limit 16,000: left = 180,000 − 132,000 − 10,350 − 16,000 = 21,650. Go on. One turn later held is 146,000, added 6,000: left = 11,100. Hand over.

**Estimator.** The first request has no vendor count, so estimate all of it. Pi's rule is 3.5 characters a token and 4,800 characters a picture. Keep the ratio "real / estimated" per model from each reply and apply it. Newer Claude tokenizers give about 30% more tokens than old ones, and non-Latin text differs more. The error only touches `added`, so it stays small. Claude's free token-counting call can size the fixed blocks in phase 0.

Pi also shrinks the answer limit by itself to fit the window. Our check runs first, so this never triggers silently.

**Checks around it.** Phase 0 computes the start size of every role. A very large app does not fail here: above a set size the shared block is cut by group (6.3). A tool result that would not fit is cut harder **before** it is added (full text in `.out/`). At most 2 handovers per task (guess), then the task is `capped`. A vendor's "too long" answer is a harness fault, handled as a handover.

**Pictures.** Downscale before adding: one screenshot at 1x (390 by 844) is about 430 tokens on Claude and on OpenAI; the same at 3x is about 3,800 on Claude. Full-page pictures are scaled to 1,568 px on the long side at most. At most `pictures.max` (12, guess) per conversation; after that `look` returns words only. A picture equal to the last one is replaced by "same as before" before it is added. A model that cannot see gets a loud failure at phase 0: Pi would otherwise swap pictures for placeholder text without a word.

**Command output** is cut once, on arrival (limits in [chapter 5](05-workers-and-tools.md)): start and end kept, full text in `.out/`. Never cut again later. Several reads in one reply share a total of 60,000 characters (guess).

### Handover

The copy and its files stay. Only the conversation is new. Parts 1 to 4 are the same bytes, so they hit the cache. The task message is rebuilt by code. It uses the `done` fields if an earlier worker gave them; a worker that ran out of room never called `done`, so its last plain sentence is quoted and labelled.

```text
HANDOVER  SCR-006 Order summary, conversation 2 of this task. Reason: context low.
FILES      frontend/screens/SCR-006/Screen.tsx (212 lines), parts/TipPicker.tsx (64)
CHECK      pass (types, lint)
LAST done  5 of 7 tests pass. T-03 "tip changes total": expected "$4.40", saw "$4.00"
TRIES      fault flt_…: 1 of 3 used
SHARED     revisions 13 and 14 since your blocks (below)
ALREADY LOOKED AT (open one again only when you need its words)
  frontend/kit/Card.tsx  lines 1-80 of 80
  grep "useCall": runtime/calls.ts
EARLIER WORKER SAID  "Total still ignores the tip; checking the price helper."
FROM done  (none: not called)
```

When `done` was given (a fixer after a failed try), the last part holds: summary, decisions for later screens, assumptions, approved exceptions, state behaviour, questions.

## 6.10 Thinking and reasoning

1. Every job sets a level. Pi's default is "off", which becomes `high` on models that cannot turn thinking off.
2. One level and one model per conversation, although some vendors let the level change in place.
3. Send replies back exactly, with empty thinking blocks (Claude) and encrypted reasoning items (OpenAI).
4. Newer Claude models check that system, tools and earlier messages are unchanged. A change gives an error or drops the thinking. On some models Pi asks for "drop", so a bug would be silent. Therefore every `input_transformations` entry (Pi shows it as a diagnostic) is logged as harness fault `thinking_dropped`. Our tests set the behaviour to "error".
5. Kept thinking counts into the context at full length, even when its text is not shown.
6. A backup model means a **new conversation** with a handover. It cannot read the other model's thinking anyway.
7. Some Claude models' thinking works only in the account that made it. One account.
8. Pi can ask Claude's server to fall back to another model. Switch that off (empty `allowedFallbackModels`): backup is our decision, and the ledger must name the real model.
9. We set no temperature. `tool_choice` stays `auto`.

## 6.11 The two config files

Model names are examples from today's catalogs, not advice. The owner's rule: strong for shared work, examples and hard repairs; cheaper for plain screens. Since 2027-01-01 Haiku writes the screens and most other jobs (D-499): the shipped choice is `harness/config/settings.yaml`, not the copy below.

```yaml
# config/settings.yaml: what each job uses. Money is in micro-dollars.
# change one tier to move every job that uses it; "other" is another vendor, for review and backup
tiers: {strong: claude-opus-5-6, middle: claude-sonnet-5-6, cheap: claude-haiku-5-5, other: gpt-6.1-sol}
jobs:                        # pictures: required | allowed | no
  art-director: {model: strong, level: high,   backup: other,  output: 32000, pictures: required, parallel: 1}
  rules:        {model: strong, level: high,   backup: other,  output: 32000, pictures: no,       parallel: 1}
  calls:        {model: middle, level: medium, backup: other,  output: 16000, pictures: no,       parallel: 4}
  data:         {model: cheap,  level: medium, backup: middle, output: 8000,  pictures: allowed,  parallel: 1}
  kit:          {model: strong, level: high,   backup: other,  output: 32000, pictures: required, parallel: 1}
  example:      {model: strong, level: high,   backup: other,  output: 32000, pictures: required, parallel: 1}
  screen:       {model: middle, level: medium, backup: other,  output: 16000, pictures: required, parallel: 15, soft_cap: 180000}
  test-writer:  {model: strong, level: high,   backup: other,  output: 16000, pictures: no,       parallel: 6}
  reviewer:     {model: other,  level: high,   backup: strong, output: 32000, pictures: required, parallel: 3}
  shared-fixer: {model: strong, level: high,   backup: other,  output: 32000, pictures: allowed,  parallel: 2}   # one look, one behaviour
  fixer:        {model: cheap,  level: medium, backup: middle, output: 16000, pictures: allowed,  parallel: 4}
  fixer-try3:   {model: strong, level: high,   backup: other,  output: 32000, pictures: allowed,  parallel: 2}
  editor:       {model: strong, level: high,   backup: other,  output: 32000, pictures: required, parallel: 1}
  backend:      {model: middle, level: medium, backup: other,  output: 16000, pictures: allowed,  parallel: 4}
  test-compare: {model: other,  level: medium, backup: strong, output: 8000,  pictures: no,       parallel: 2}   # money, permission, saved-data tests against the book
# context, cache and calls (this chapter)
context:  {reserve: 20000, margin: 0.15, handovers_per_task: 2}
pictures: {max: 12, max_side_px: 1568}
cache:    {life_front: 1h, life_turns: 5m, anchor_picture: false}
retry:    {per_request: 5, first_wait_s: 1, max_wait_s: 600}
stream:   {first_event_s: 120, silence_s: 90, silence_s_high_effort: 300}
# scheduling and limits (chapter 4); checks and repair (chapter 7)
workers:  {max: 6, lanes_per_group: 1}
trials:   {max: 2}
checks:   {max: 2}
gate:     {batch_max: 5, batch_wait_s: 10, max_wait_s: 300}
fanout:   {stagger_s: 3, warm_timeout_s: 90}
rate:     {calm_s: 120}
outage:   {max_min: 10}
tries:    {per_fault: 3, per_task: 6}
repairs:  {per_group: 5}
repair:   {placeholders_max: 3}
tests:    {ahead: 2, per_screen_max: null, reruns: 3, min_pass_share: null}   # null: not decided
review:   {rounds: 2}
quality:  {look_axes_min: null}
request:  {max: 5, timeout_min: 15}
change:   {editor_screens: 2}
task:     # turn and money caps are per role (chapter 5); stall_s stays above the longest silence limit
  turns_max: {art-director: 30, rules: 80, calls: 60, data: 40, kit: 120, example: 80, screen: 40, test-writer: 25, reviewer: 30, shared-fixer: 40, fixer: 40, editor: 100, backend: 80}
  cost_max:  {art-director: 2000000, rules: 5000000, calls: 3000000, data: 1000000, kit: 8000000, example: 5000000, screen: 2000000, test-writer: 2000000, reviewer: 2000000, shared-fixer: 4000000, fixer: 2000000, editor: 8000000, backend: 3000000}
  minutes_max: 30
  stall_s: 360
  disputes_max: 2
budget:   {build: 60000000, phase: 25000000, warn_at: 0.8}   # USD 60 and 25 (guesses; the owner sets them); the first slice uses the build cap only
```

`workers.max` caps the counted workers in total (shared fixers and the editor do not count); `parallel` caps one job. For counted workers the lower one wins.

```yaml
# config/models.yaml: one capability record per model. Prices: micro-USD per million tokens.
claude-opus-5-6: &claude          # "<<: *claude" below copies this record
  vendor: anthropic
  window: 1000000
  max_output: 128000
  cache: {kind: marks, marks: 4, lookback: 20, min_tokens: 512, lives: [5m, 1h], warm_after: first_event, key_rule: none}
  system_mid_conversation: true
  note_role: system
  levels: [low, medium, high, xhigh, max]
  pictures: {input: true, in_results: true, patch_px: 28, max_per_request: 600}
  price: {input: 4000000, output: 20000000, read: 200000, write_short: 5000000, write_long: 8000000}
claude-sonnet-5-6:
  <<: *claude
  price: {input: 2000000, output: 10000000, read: 100000, write_short: 2500000, write_long: 4000000}
claude-haiku-5-5:
  <<: *claude
  note_role: user
  level_floor: medium        # measured in this repository's gateway: low extracted worse
  price_step: {above: 100000, input_times: 5, output_times: 5}
  price: {input: 100000, output: 500000, read: 10000, write_short: 125000, write_long: 200000}
gpt-6.1-sol:
  vendor: openai
  window: 1050000
  max_output: 128000
  cache: {kind: breakpoints, breakpoints: 4, min_tokens: 1024, lives: [30m, 12h], warm_after: first_reply, key_rule: build}
  system_mid_conversation: true
  note_role: system
  levels: [low, medium, high, xhigh, max]
  pictures: {input: true, in_results: true, patch_px: 32, max_per_request: 1500}
  price_step: {above: 272000, input_times: 2, output_times: 1.5}
  price: {input: 2000000, output: 10000000, read: 100000, write_short: 2500000, write_long: 5000000}
```

A record starts from Pi's catalog. We override only what Pi lacks or gets wrong. A job naming a model without a record stops at phase 0.

**Since 2027-01-01** the files hold more than this first plan: a tier is a list (the first model whose vendor has a key), and the vendors are Anthropic, OpenAI, Google, Meta (Muse models, `META_API_KEY`), OpenRouter and Groq. Meta stands first in the lists since Phase 6. `model: <id>` in the settings, or `--model <id>`, is one model for every job. Meta reads pictures in the user's messages only, so a picture from a tool is moved there just before the request is sent (`src/models/vendors.ts`). How to choose: [the harness README](../../../harness/README.md#choosing-the-model).

## 6.12 The model port

All calls go through one port around `pi-ai`. It owns retries (Pi set to 0), waiting, the limiter, error names and the ledger line. Worker-level troubles (loops, stuck, turn caps) are in [chapter 5](05-workers-and-tools.md).

| What comes back | Our name | Action |
| --- | --- | --- |
| 429 with `retry-after`, 500, 502, 503, 504, 529, network reset, error inside a stream, OpenAI `slow_down` | `try_again` | wait what the server says, else 1 s doubling with jitter. After `retry.per_request`: backup, also another model of the same vendor |
| 429 "ramp limit" | `ramp` | spread the starts, halve workers |
| 401, 402, 403; OpenAI `insufficient_quota` (it arrives as 429); Claude spend cap (429, no `retry-after`, `enforced_spend_limit_reached`) or your own spend limit (400 "specified API usage limits"); a vendor's "no balance" code | `money_or_key` | no retry. If the job's backup is **another vendor**, use it (new conversation); else **pause the whole build once**. Tell the operator either way |
| 400 that names `safety_identifier` (Meta; every request to it carries the build's hashed random ID) | `key` | as above: pause once, in plain words |
| "prompt too long", `model_context_window_exceeded` | `too_long` | harness fault; handover |
| 400 "thinking block bound to a different conversation" | `history_edited` | harness fault; handover |
| other 400, unknown model | `bad_request` | harness fault; no retry |
| refusal, content filter | `refused` | backup once, then `needs_user` |
| cut at the length limit | `cut` | no call of that reply runs (Pi); ask for smaller parts; twice: `stalled` |
| end of turn with nothing in it | `empty` | do not resend as it is; add "continue"; twice: `stalled` |
| no first event, or silence | `silent` | abort; counts as a retry |
| tool arguments that do not parse or fit the schema | `bad_args` | an error result that says why. Never guess a missing end, never run half a call |

Rules:

1. Error names are mapped per vendor inside the port. The same word differs: Qwen's `insufficient_quota` means tokens a minute, not money.
2. A wait longer than `retry.max_wait_s` pauses the job instead of sleeping.
3. No tool has run yet when a request fails, so a retry cannot run anything twice.
4. Backup: new conversation with a handover, kept until the task ends. The next task tries the main model again.
5. Many connection or server errors in a row from one model open its circuit breaker, described in [chapter 4](04-conductor-and-parallel-work.md#48-warm-fan-out-and-the-rate-limiter).
6. Backup fails too, or there is none of another vendor after a key or billing error: pause, keep every copy, resume the same screens. The first slice has no backup vendor yet.
7. Pi drops Claude's keep-alive pings, so our silence watchdog cannot see them. High effort needs a longer silence limit. Measure it.
8. Every attempt gets a ledger line, failed ones too: a cut stream is still billed. If usage is missing, estimate and mark `estimated`.

**Tiny calls before the build (phase 0).** For every job and its backup, [chapter 2](02-book-app-model-generators.md#the-models) lists them: record present, key and credit, one tool call, a picture it must read, the level accepted, a second call that reads the cache. Add one here: put a note after a tool result, in the way the record says; it must be accepted. Cost: cents. The result and the level really used go into `state/intake-report.json`. Model names and prices move; this is why a stale file fails early.

## 6.13 Cost

Per request we keep: `input` (not cached), `cacheRead`, `cacheWrite` (and the 1-hour share), `output` (reasoning is inside it) and `reasoning` (to see). Pictures are part of input. Cost is tokens times our price table, rounded **up** to whole micro-dollars; above a price step the multiplier covers the whole request. Pi's own cost is stored beside it to spot a wrong table.

```json
{"ts":"2026-12-27T10:14:03.412Z","seq":5121,"build":"bld_01K","phase":"4","task":"tsk_0Q7","conversation":"cnv_0A9","turn":7,"role":"screen","screen":"SCR-006","vendor":"anthropic","model":"claude-sonnet-5-6","level":"medium","input":1840,"cacheRead":58200,"cacheWrite":3100,"cacheWrite1h":0,"output":2310,"reasoning":900,"costMicroUsd":40350,"attempt":1,"outcome":"ok","prefix":"9f3c…","sharedRevision":13,"ms":21400,"requestId":"req_…"}
```

(1,840 × 2 + 58,200 × 0.1 + 3,100 × 2.5 + 2,310 × 10 = 40,350 micro-dollars.)

**Budgets.** Before a request, the port **reserves** its worst case: the input (cached part at the read price, the rest at the write price) plus the full output limit. After the reply the real cost replaces it. So 15 workers cannot overshoot together. When the money held for calls in flight leaves no room, a new task **waits for them to settle**; the build pauses only if it still does not fit. The first slice has one build cap; reservations come later.

| Limit reached | What happens |
| --- | --- |
| `task.cost_max` | the task is `capped`. A screen's files are judged (`check`, then the gate); other roles are done only if no stub is left and every listed item changed ([chapter 5](05-workers-and-tools.md)) |
| `budget.phase` or `budget.build` | first wait for calls in flight to settle; if there is still no room, no new request starts, running ones finish, the build pauses, nothing is lost, and the operator may raise it |
| 80% of any | a warning in the log and on the screen |

**Rough cost of a 20-screen build. A guess**, built from assumed request counts; it could be half or double.

| Work | USD |
| --- | --- |
| art direction, rules, kit, calls, data, examples (strong and middle) | 8-18 |
| tests (strong), about 0.25 a screen at most | 3-5 |
| screens (middle), about 0.5 each when they go well | 8-14 |
| repairs, review, journeys | 5-12 |
| all | about 25-50 |

Once the cache works, output (with thinking) is about half of a screen's cost. So the level and the length of what is written matter more than further cache tricks.

## 6.14 Small things that will bite

| Case | Answer |
| --- | --- |
| A cache life is counted from the start of a request, so a 4-minute answer leaves 1 minute of a 5-minute entry | 1 hour on parts 1 to 4 |
| A wait in the gate is longer than the life of the turn cache | if gate waits are usually over 5 minutes, a screen worker's last mark lasts 1 hour (to be measured) |
| The first screenshot rewrites the cached messages once per conversation (about the price of one write of the history) | test `cache.anchor_picture`: one approved example picture in the group message from the start. Not verified that it helps |
| Group screens are far apart in time (gate, queues) | 1 hour on the group mark; if it still expires, the next screen just writes it again |
| Gate publishes while a worker thinks | covered by 6.8 |
| The harness restarts | screen and other fresh roles: a new conversation over the kept files. Fixer and editor: replay the saved transcript with the same system prompt and tools |
| A second API key from another account | do not: caches and some thinking do not cross |
| Speed or service tier switched mid-conversation | do not; effect on the cache not checked |
| Transcripts grow large with pictures | store a picture once by hash; send the same stored bytes |
| A secret printed by a command | redact **before** adding to history, because history is never edited after |
| A vendor changes prices or a model is retired | prices and records are config; phase 0 fails on an unknown ID |

## 6.15 To be measured first

(1) Cache read after the first picture, with and without the anchor picture. (2) OpenAI: hit share with and without explicit breakpoints; one key against several at 60 requests a minute. (3) Claude: 10 to 15 workers started at the first event of one. (4) Estimator error over a whole task. (5) Longest quiet gap in a high-effort reply, per vendor. (6) Real size of each block, and real cost of one screen. (7) How long a worker waits for the gate, which sets the life of the last mark.

These belong to the trials in [the study's architecture page](../analysis/architecture.md) (cache experiment) and cost cents to a few dollars.
