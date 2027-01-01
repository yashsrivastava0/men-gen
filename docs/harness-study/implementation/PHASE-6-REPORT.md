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

## First 20 minutes

| Question | Answer |
| --- | --- |
| A safety box on Linux? | yes: `bwrap` 0.9 installs with apt and works, network and file system closed |
| A Meta call from the harness? | yes, its first ever: answers, reads a picture, reads its cache, calls a tool |
| From the Python gateway? | yes |
| Blocked | `cdn.playwright.dev` (the browser already on the machine works), Expo's servers, Pexels, `dev.meta.ai` |
| Only the owner | real photos: `images.pexels.com` and a key for `api.pexels.com` (without them stand-in pictures) |
