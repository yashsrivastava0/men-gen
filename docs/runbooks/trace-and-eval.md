# Seeing what the agents did: trace and eval

Two commands, both offline, both reading files on this computer. No outside service.

## `just trace`: every model call

```bash
just trace              # totals for each agent and each kind of call, then what failed or had to be fixed
just trace spec         # one agent (compass, research, spec, verify)
just trace --follow     # each call as it happens, while you click through a page
just trace --clear      # start the list again
```

The gateway, which every call of every agent goes through, writes one line per call to the file named by
`LLM_TRACE_FILE`. `just flow` sets it to `data/trace/calls.jsonl`; an agent started another way writes it when the
variable is set. A line has the call's name, status, mode, model, tokens, cost, time and ids, and the error when it
failed. It never has a prompt, an answer or a word of the user. Without `just`: `uv run python scripts/llm_trace.py`.

## `just eval`: grade the newest results

```bash
just eval               # the newest research book and the newest build book
just eval spec          # one of them (research, spec)
```

It runs the graders that were there already (`evals/research_book/report.py`, `evals/spec_book/measure.py`) on the
newest saved run, practice or live, and keeps the numbers in `.cache/eval/`. In practice mode the words are
stand-ins: the numbers show that the steps work, not how good a live result would be. Compass has no grader for one
saved session; its own checks run while it writes the package.

## When a page misbehaves

| Look at | What it tells |
| --- | --- |
| the terminal of `just flow` | errors and failed requests of every part, as they happen |
| `.cache/flow/<part>.log` | everything that part said |
| `just trace --follow` | whether a click reached a model, and how the call went |
| `data/practice/*/…/runs/<run>/trace.jsonl` (live: `agents/*/.runtime/runs/`) | every step of one run of Research or Spec |
| Compass's page, "Developer" | the model calls of one session |
| Spec's page, "Show the run as a tree" | the steps of one build book |
