# Phase 6 report: the first real app, on Meta's models

**Does app generation work? Not yet shown.** (Kept current while the work runs, 2027-01-01/02, UTC.)

The brief: [PHASE-6.md](PHASE-6.md). The owner's start message wins where it differs.

## Pick up here

- Machine: cloud, environment `mem-gen2` (the session was started on "mem gen" and moved).
- Setup done: `uv sync --all-packages`, `bash scripts/cloud-setup.sh`, `apt-get install bubblewrap`.
- Four helpers work side by side: the Linux box and the models; prompts, context and tools; conductor and gate; the proof book.

## Money (Meta, USD; at most 10.00)

| When (UTC) | What | Cost | Sum |
| --- | --- | --- | --- |
| 2027-01-01 22:05 | one probe from the Python gateway | 0.0000 (a list call) | 0.0000 |
| 2027-01-01 22:08 | the harness's probe of Ember (5 calls) | 0.0002 | 0.0002 |
| 2027-01-01 22:15 | Ember: several tools at once, a tool's picture, cache, effort, errors (15 calls) | 0.0054 | 0.0056 |
| 2027-01-01 22:18 | Spark: the same without effort (8 calls) | 0.0541 | 0.0597 |
| 2027-01-01 22:24 | both: reading a real screenshot, from a user message and from a tool | 0.0102 | 0.0699 |

**A second session spends from the same USD 10.** "Agent 5 harness phase 5" also runs Phase 6 (the owner told it to go on at 22:00 UTC) and has a live gym build with its own cap of USD 3.00. It is counted here as 3.00 until it says what it spent.

## First 20 minutes

| Question | Answer |
| --- | --- |
| A safety box on Linux? | yes: `bwrap` 0.9 installs with apt and works, network and file system closed |
| A Meta call from the harness? | yes, its first ever: answers, reads a picture, reads its cache, calls a tool |
| From the Python gateway? | yes |
| Blocked | `cdn.playwright.dev` (the browser already on the machine works), Expo's servers, Pexels, `dev.meta.ai` |
| Only the owner | real photos: `images.pexels.com` and a key for `api.pexels.com` (without them stand-in pictures) |

## How Meta behaves, measured through the harness

| | Ember | Spark |
| --- | --- | --- |
| Three tool calls in one reply | yes | yes |
| Two edits in one `edit` call | yes | yes |
| A picture given by a tool is seen | yes | yes (not a 32 px one: the start check's test picture was too small and would have blocked a build) |
| Long prompt sent again | 99.7% from the cache | 99.6% from the cache |
| Speed | about 350 output tokens a second; a small code task 3 to 6 s | about 100 to 150 |
| Effort low to max on a small task | 800 to 2,000 thinking tokens, no clear order | not measured |
| Errors | 400, 401, 404 and 429 come as JSON with a clear sentence | the same |
