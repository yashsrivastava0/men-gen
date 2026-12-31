# Context strategy: what fills a worker, and how the three harnesses deal with it

2027-01-01. Sizes are the harness's own estimate (characters / 3.5), measured with no model call. Claims about Pi, Cline and OpenHands come from the earlier study pages and a few files read again; nothing of theirs was run.

## Verdict

- The slices exist. `src/context` gives every worker a global block, a role block, a group or area block and a task block.
- They are **too big**, and workers **read again what they already have**.
- None of the three harnesses slices a specification for a helper. We can, because our input is a book with IDs, so code can cut it without searching.

## What a worker opens with

Tool definitions add about 7,000 (seen in the live run).

| Book | Screens / calls / rules | Rules worker | Screen worker | of it: global | of it: group | of it: task |
| --- | --- | --- | --- | --- | --- | --- |
| Gym classes (built, with kit) | 8 / 10 / 7 | 15,000 | 24,000 | 12,000 | 1,000 | 2,000 |
| Box by Box | 20 / 46 / 99 | 38,000 | 59,000 | 24,000 | 18,000 | 10,000 |
| Morning Bread | 7 / 52 / 105 | 39,000 | 62,000 | 26,000 | 20,000 | 9,000 |

Size follows calls and rules more than screens. The last two rows have no built kit, so a real build is a few thousand larger.

Where Box by Box's screen worker spends it:

- Global: the look 7,700; the book's kit components 5,100; the app's facts and routes 3,600; the runtime's names 3,300.
- Group: journeys 7,700; calls 5,400; shared values 2,300; rules 1,800.

By the arithmetic (not seen), at the old 100,000 limit such a screen worker would hand over after one answer: 100,000 − 66,000 opening − 16,000 answer leaves less than the 20,000 reserve. Haiku's 200,000 limit (D-465) must stay until the blocks shrink.

## Why the rules worker ran out (gym run)

It **had** all 7 rules and the shared values, in its group block. It still read:

- `spec/records.json`, the raw book, about 35,000 tokens (the Sonnet worker);
- `shared/model/app.json`, up to 14,000 in one read, though the global block is made from it;
- runtime files, to see how its functions would be called.

Haiku had about 28,000 tokens of room, filled it, and was restarted. The handover lists files written, tries and last results, not what had been learned, so it read much the same again. Six Haiku conversations wrote no file.

## The same problems, four harnesses

| Problem | Pi | Cline | OpenHands | Ours now | Take |
| --- | --- | --- | --- | --- | --- |
| History too long | model summary; keeps the newest 20,000; never splits a call from its result | summary at 90%; a fallback with no model that lists files read and commands | summary at 240 events or the token limit | new conversation from a handover | Cline's fallback list: put files read and facts found into the handover |
| One huge tool result | 2,000 lines or 50 KB, says how to read on | 48,000 characters, cut to 8,000 when resent (reads 50,000) | head and tail, full text in a file | Pi's limits (50 KB is about 14,000 tokens) | a smaller limit for small-room models |
| What a helper is told | free text written by the parent model | free text written by the parent model | free text written by the parent model | code cuts the book | keep ours |
| Finding things | the helper searches; a "scout" helper on Haiku returns a short report | the helper searches | the helper searches; rules appear when a matching file is touched | sheet plus search | a scout only for the user's change requests, where code cannot know the files |
| Cache | keeps the start unchanged | a date in the start can break it | two marks; helpers share a key | four marks, one key per build | nothing |

Sources: [pi-engine](pi-engine.md) 6.4, [pi-tools](pi-tools.md) 6.3, [cline-tools](cline-tools.md) 6.2 and 6.3, [openhands-engine](openhands-engine.md) 6.4, [openhands-tools](openhands-tools.md) 6.6; `pi/packages/coding-agent/examples/extensions/subagent/`.

## The plan for the context component

It is `src/context`; it needs these, not a second component.

1. **A size report**: each job's opening size for a book, with no model call, and a budget per block that a test holds.
2. **Cut deeper.** A screen gets its own journey steps, not the group's. Once the kit is written, the kit's signatures replace the book's component texts, and the look shrinks to what a screen author uses. Target, unproven: a screen worker under 30,000 on Box by Box.
3. **Say the package is complete**, and refuse or limit reads of `spec/records.json` and `shared/model/app.json`. Put the few signatures a job must match into its task.
4. **Read limits by room**: a smaller result limit for a model whose room is small.
5. **A handover that remembers**: files read and what they gave, written by code.
6. **No regex for code facts**: the kit's signatures are picked out by a pattern (`app-block.ts`, `kitSignatures`). It worked on the gym kit, and would silently miss a component written as `export const`. Use the TypeScript compiler.

## Built the same day (Phase 1, D-466)

Items 1 to 6 are built, in part for item 4: one smaller read limit for every model (24 KB a file, 6 KB for the whole book or app model), not one by room.

Screen worker's opening, with a written kit of real size, the same kit before and after, tool texts not counted:

| Book | Before | After |
| --- | --- | --- |
| Box by Box | 59,600 | 51,100 |
| Morning Bread | 75,300 | 65,800 |

- **The target of 30,000 was not met.** What is left is the book's own text, the screen's sheet (up to 19,000 for the richest screen) and the skills (7,900). Cutting those loses information or quality.
- Test writer and reviewer are about 5,000 smaller. Rules, calls, data, kit and art director are **not** smaller; they should only read less afterwards.
- A fault found on the way: the books here name 30 and 32 components, and the kit's signatures were capped at 5,000 tokens, so part of such a kit would have been cut off. The cap is 8,000.
- `tests/unit/context/size.test.ts` holds a limit for each job; `CONTEXT_SIZES=1` prints the table.

## Not checked

- No size was measured on a live screen worker; no screen has been written.
- Whether shorter context changes quality: only a live run can tell.
- Verify (agent 4) writes no per-worker files (D-459): the cutting is this component's job.
