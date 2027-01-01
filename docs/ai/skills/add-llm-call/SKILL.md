---
name: add-llm-call
description: Add or change a model call of one agent: schema, prompt, mock handler, fallback, checks, tests. Use whenever a prompt, a schema or a call is added or changed.
---

# Add or change a model call

Calls live in the agent that uses them ([ADR 0014](../../../adr/0014-call-spec-registration-from-agent-packages.md)). The rules are in [rules/prompts.md](../../rules/prompts.md). Copy a neighbour:

| Agent | Where | Looks like |
| --- | --- | --- |
| Compass | `agents/compass/src/mde_compass/calls/<name>/` | `spec.py`, `schema.py`, `*.jinja`, `mock.py`, `fallback.py`, `validate.py`, `adapter.py`, `examples/` |
| Research | `agents/research/src/mde_research_agent/calls/book/<name>.py` | one file; templates in `calls/templates/` |
| Spec | `agents/spec/src/mde_spec_agent/lanes/book/<name>/` | `spec.py`, `schema.py`, `system.jinja`, `user.jinja`, `mock.py` |
| Verify | `agents/verify/src/mde_verify_agent/book/calls/` | the same |

1. **Ask whether code can do it.** A call costs money and time in every run.
2. **Schema.** Models for input and answer, in the agent. Closed lists as `Literal`, no open objects, little nesting.
3. **Spec.** `id` with the agent's prefix, `version=1`, `route` (`fast`, `standard`, `deep`), effort, `max_output_tokens`, `untrusted_inputs`, `mock_handler`, `fallback`. Never a model or vendor name.
4. **Prompt.** One job, short. Say what to copy and what never to make up. Give only what the call needs.
5. **Mock handler.** Same input, same valid answer, so practice mode goes through.
6. **Checks and fallback.** Code checks the answer and sends the exact fault back once. Then the fallback, and the gap is said.
7. **Tests.** The mock's answer is valid, the templates render, a wrong answer is refused, the fallback works. Then `just check`.
8. **Changing a call.** Raise `version`. Saved answers and cassettes of the old one no longer fit.
9. **Measure** a changed prompt with the small cases before and after ([eval-plan](../../../evals/eval-plan.md)). A live measurement is the lead's: put the command into your report.
10. **Docs.** Compass: `docs/prompts/compass-calls.md`. The others: the package page, if what the agent does has changed.
