# Session C: real models, watching, plug-ins (Phase 4). Runs on the Mac.

Read [COMMON.md](COMMON.md) first. Your report is `REPORT-C.md`. Anthropic share: **USD 3.50**. A live build needs the Mac's safety box (`workspace/sandbox.ts`), so this cannot run in the cloud.

## Aim

The harness works with a real model, on more than one vendor, and one can see why a worker failed. **No real model has ever written a screen**: that is the biggest risk of the golden test, and yours to remove. Done when the gym book has real screens written by a real model that pass `check` and open in the preview.

## Your area

`harness/src/` `models/` (**not** `models/practice/`), `config/`, `runner/`, `tools/`, `plugins/` (new); `harness/config/`; `harness/src/context/prompts/how-to-work.txt`; `harness/package.json` and its lock file. Additive changes in `contracts/`, `compose/`, `conductor/` and new files in `cli/commands/` are fine; list them.

## Work, in this order

Found by reading the code on 2027-01-01; check each before you fix it.

1. **A money guard, before any live call.** The only limits are per build (USD 60) and per task; nothing adds up across builds. Add a hard total per vendor kept in one file outside the build folder, and `--max-usd` for a run. A spend limit is not another permission to run live. Proof: a second build is refused an Anthropic call at the total while another vendor still passes.
2. **Rate limits are read as billing.** `models/sort.ts` tests for "billing" before the rate words, so a Gemini or Groq 429 never retries. Also treat a vendor's "bad tool call" answer as try again, not `blocked`. Proof: unit tests with real error bodies.
3. **Choose the vendor.** With an Anthropic key present no other vendor is ever picked, and `compose/index.ts` never passes `settingsFile`. Add `--settings <file>` and one small settings file per vendor. Add Gemini models to `config/models.yaml`; then OpenRouter (vendor row, key name). Check today's model names, prices and free limits on the vendor's own page. A backup model may be Anthropic: keep it on the free vendor in those files. Groq's published limit of 8,000 tokens a minute is far below a worker's first request (about 60,000): check the account, and use Groq only for small jobs or not at all. Proof: `models` shows the vendor on every job, and `check <book>` passes its live probes.
4. **See why a worker stopped.** `conductor/worker.ts` drops the reason for `stalled`, `capped` and `handover`. Log it, and add `trace <app> [task]` (timeline, spend by vendor and job). Proof: a forced stall shows its reason.
5. **The real run.** The gym book (8 screens). Free vendors first; then Claude Haiku with your Anthropic share. A paused live build with look, rules, server calls and kit already written is in the worktree `agent-5-progress-3a2db3` (`git worktree list`), folder `harness/builds/gym-live`: copy it and `resume`, to reach the screens without paying again; if the copy will not resume, build anew. Watch the transcripts, fix what the model trips on (tool errors, unclear rules, missing facts, timeouts), run again. Count screens done, placeholders, tries, tokens and cost per screen, and put the table in your report.
6. **A score card:** `eval <app>` writes screens done, placeholders, checks, tries, review findings, cost and time as JSON.
7. **Plug-ins:** MCP servers as tools, named in settings with the jobs that may use them and the tools allowed (`plugins:` block); connected once so the tool list stays the same for the cache; extra skills per job by settings. Proof: a fake local server whose tool a listed worker calls and an unlisted one cannot see.
