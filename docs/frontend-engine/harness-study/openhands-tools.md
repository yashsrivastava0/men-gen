# openhands-sdk: tools, sub-agents, hooks, skills, plugins, MCP

Read: `openhands-tools/openhands/tools` and the `tool/ hooks/ skills/ plugin/ mcp/ subagent/ security/ git/` folders of the SDK, commit a0ff958. Read only, nothing was run.

Paths below start at the code base folder `openhands-sdk`. Two short forms are used:
`T/` = `openhands-tools/openhands/tools/`, `S/` = `openhands-sdk/openhands/sdk/`.

## 1. In short

- This is the box of things the model can use: shell, file editors, search, browser, sub-agents, plus the ways to extend it (hooks, skills, plugins, MCP).
- Good and worth rebuilding: the patch parser, the shell's two timeouts, locks per resource, the hook contract, skills loaded on demand, compare-before-write for shared memory.
- Weak for us: no protection against stale file writes, no "write only in these folders" guard, weak tools for testing a mobile app, sub-agents picked by the model and run without the parent's hooks.
- It is Python. TypeScript is the current proposal for our harness (not decided, OWNER-REQUIREMENTS section 22), so read every "take" as **rewrite** or **idea**, not copy.
- Verdict: a parts book, not a base. Take about six designs. Leave the browser tool, the workflow tool and the terminal pane pool.

## 2. What it is for

The SDK runs a general coding agent: a person gives a task, one model works in one folder, asking for tools.

The design ideas:

- **A tool is three things:** an action (the input, a Pydantic model), an executor (the code that runs) and an observation (what comes back to the model). Pydantic is a Python library that checks data shapes.
- **Each model family gets the editor it was trained on:** a string-replace editor (Claude style, `T/file_editor`), a patch format (GPT style, `T/apply_patch`), and four file tools in Google's style (`T/gemini`). Presets choose (`T/preset/default.py:37`, `T/preset/gpt5.py`, `T/preset/gemini.py`).
- **Extensions use formats other products already use:** `SKILL.md` folders, `.mcp.json`, Claude Code style hook files and plugins.
- **The model decides about helpers:** sub-agents are started by a tool call the model makes.

## 3. How one tool call goes through it

```mermaid
flowchart LR
  A[model answers with tool calls] --> B[PreToolUse hooks]
  B -->|deny| R[refusal goes back to the model]
  B -->|allow| C[ParallelToolExecutor: lock per resource]
  C --> D[tool executor]
  D --> E[PostToolUse hooks, path rules]
  E --> F[observation goes to the model]
```

1. The model's reply becomes action events. Each event passes through the hook callback. A PreToolUse hook that denies marks the action id as blocked (`S/hooks/conversation_hooks.py:131`, `:175`; `S/conversation/state.py:870`).
2. The agent splits the batch. Blocked calls are not run (`S/agent/agent.py:397`). They come back as a rejection with the hook's reason (`S/agent/agent.py:499`).
3. The rest go to `ParallelToolExecutor` (`S/agent/parallel_executor.py:79`). The default is one call at a time (`tool_concurrency_limit = 1`, `S/agent/base.py:315`).
4. Each tool says which resources a call touches (`declared_resources`, `S/tool/tool.py:537`). The executor locks those names, for example `file:/a.ts` (`S/agent/parallel_executor.py:236`).
5. Exceptions become error events for the model, not crashes (same function).
6. The observation turns itself into text and images for the model, cut to a size limit (`S/utils/truncate.py:50`).
7. If the call touched a file that matches a "path rule" skill, the rule's text is added to the observation, once per conversation (`S/conversation/impl/local_conversation.py:807`).

## 4. Against our needs

| Need | Verdict | Proof | How good |
| --- | --- | --- | --- |
| N2 error repair | partly | literal-argument hint `T/terminal/impl.py:620`; editor errors `T/file_editor/editor.py:251-260`; Stop hook sends the agent back `S/conversation/impl/local_conversation.py:3056` | Errors are clear; nothing in these parts counts 3 tries per fault. |
| N3 tools | partly | shell, editors, grep, glob, browser, task; custom tools via `register_tool` `S/tool/registry.py:130` | Easy to add our own; no `check`, `logs`, `tap`, `find_image`. |
| N4 file editing | partly | exact replace `T/file_editor/editor.py:198`; patch `T/apply_patch/core.py` | Good parsing, no stale-write check. |
| N6 parallel workers | partly | locks `S/conversation/resource_lock_manager.py`; `map_agents` `T/workflow/impl.py:141` | Fan-out exists; locks are per agent, no folder guard, shared browser. |
| N7 versions | no (in these parts) | `S/git/` reads diffs and commit lists; a grep of `S/git` for `"commit" "add" "stash" "revert" "worktree"` found only checkout and reset in the plugin clone cache (`S/git/cached_repo.py:380`, `:768`). The agent server does make a git worktree per child conversation (`openhands-agent-server/openhands/agent_server/conversation_service.py:2609-2625`) | We write commit per task ourselves. |
| N9 seeing | partly | hook runs are recorded as events `S/hooks/conversation_hooks.py`; sub-agent cost is folded into the parent `T/task/manager.py:538` | Useful pattern for cost per worker. |
| N10 skills, MCP, plugins | has | `S/skills/`, `S/mcp/`, `S/plugin/` | Skills are good; MCP tool schemas all load up front. |
| N11 running the app | partly | persistent shell with timeouts `T/terminal/` | Can run a bundler in the background; no process manager, no log tool. |
| N12 looking and tapping | partly | screenshot into the model `T/browser_use/definition.py:133`; a text-only model can send images to a vision model (`S/tool/builtins/vision_inspect.py:24`, `S/agent/agent.py:993-1001`) | Web pages only, no touch, no console. |
| N14 changes by chat | partly | `undo_edit` `T/file_editor/editor.py:710` | Per file, in memory of one agent. Not a version system. |
| N16 testing | partly | tools are plain classes; repo has `tests/tools/` | Fake model support is not in this part. |

Not in this part: N1, N5, N8, N13, N15, N17 (only touched where noted).

## 5. What to take

Line counts are `wc -l` of the whole file.

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Patch parser and matcher | `T/apply_patch/core.py`, `definition.py` | 507 + 196 | rewrite | nothing but Pydantic | Small, pure, I/O is passed in. Fix its three holes (section 7). |
| String-replace editor behaviour: errors, snippet reply, atomic write | `T/file_editor/editor.py` | 879 | rewrite | `binaryornot`, encoding detection | Keep uniqueness check, atomic write, CRLF keeping. Drop the rest. |
| Two-timeout shell contract | `T/terminal/terminal/terminal_session.py`, `T/terminal/definition.py` | 979 + 372 | idea | tmux or a Unix PTY, a custom shell prompt, tree-sitter | The contract is worth it, the screen-scraping code is not. |
| Resource locks and `declared_resources` | `S/conversation/resource_lock_manager.py`, `S/agent/parallel_executor.py` | 117 + 323 | rewrite | a FIFO lock (163 lines) | Make one lock manager for all workers, not one per agent. |
| Head-and-tail truncation that saves the full text to a file | `S/utils/truncate.py` | 118 | rewrite | none | Cheap and solves long logs. |
| Hook contract (event JSON in, decision out) | `S/hooks/` | 1886 total | idea | shell processes per hook | For us, plain functions in code. Add "change the input". |
| Skills: folder, frontmatter, name+description only, `invoke_skill`, path rules | `S/skills/skill.py`, `S/tool/builtins/invoke_skill.py` | 1624 + 198 | rewrite (much smaller) | YAML frontmatter | Exactly N10. Path rules fit our `/shared`, `/frontend`, `/backend`. |
| Compare-before-write on shared notes | `T/project/impl.py:682-736` | about 55 | idea | their agent server | The right answer to "two workers change one shared file". |
| Worker definition as a markdown file (tools, model, skills, budget, hooks) | `S/subagent/schema.py`, `registry.py` | 389 + 485 | idea | profile store | Good shape for "screen builder", "fixer", "reviewer". |
| Browser tool, workflow tool, tmux pane pool, TOM | `T/browser_use`, `T/workflow`, `T/terminal/terminal/tmux_pane_pool.py`, `T/tom_consult` | large | leave | `browser-use`, `libtmux` | Section 7. |
| Project tools (the model's side of the server's "Projects": coordinator and workers) | `T/project`, `T/child_conversation` | about 2,000 | idea | agent server | Read the design (server chapter 6.8); the code needs their server. |

## 6. How the best pieces work

### 6.1 File editing: two editors, their exact rules

**String replace** (`T/file_editor/editor.py:198-300`). Commands: `view`, `create`, `str_replace`, `insert`, `undo_edit`.

1. The path must be absolute. A relative path gets "Maybe you meant /root/x?" if that file exists (`:657`). `create` refuses an existing file; all other commands refuse a missing one.
2. Read the whole file as text. CRLF becomes LF on read.
3. Find every start of `old_str`, overlapping ones too.
4. If none: strip `old_str` (leading and trailing white space only) and search again. There is **no** other tolerance: a grep of `T/file_editor`, `T/apply_patch`, `T/gemini` for `unicodedata|curly|u201|expandtabs|difflib|did you mean` found only diff drawing code. No quote or indentation matching.
5. None: ``No replacement was performed, old_str `...` did not appear verbatim in PATH.`` More than one: `Multiple occurrences of old_str ... in lines [3, 40]. Please ensure it is unique.` `new_str == old_str` is also an error.
6. Write atomically: temp file in the same folder, copy permission bits, rename over the target (`:499-558`). A symlink is followed first. CRLF files stay CRLF.
7. Reply with `cat -n` of 4 lines around the change. The model sees its result without reading again. Long views are cut at 16,000 characters with a note that says to use `grep -n` (`T/file_editor/utils/constants.py`).

Other limits: 10 MB file cap; binary files refused; image files are returned as images (`:352`).

**Patch** (`T/apply_patch/core.py`). Format: `*** Begin Patch`, then `*** Update File:` / `*** Add File:` / `*** Delete File:`, optional `*** Move to:`, `@@` anchors, lines starting `+ - space`, `*** End Patch`.

Order: find the files the patch names, load them, parse, compute new contents, queue all writes, run the queue only if nothing failed (`T/apply_patch/definition.py:95-123`). So a bad patch changes nothing.

Context matching tries three passes, in order, and takes the first hit (`T/apply_patch/core.py:231-250`):

| Pass | Compare | "fuzz" score |
| --- | --- | --- |
| 1 | lines exactly | 0 |
| 2 | ignoring trailing spaces | 1 |
| 3 | ignoring leading and trailing spaces | 100 |

`*** End of File` hunks try the end of the file first; if found only elsewhere, fuzz +10000. Paths that leave the workspace are refused (`definition.py:74-83`). CRLF files stay CRLF. For GPT models on the Responses API the tool is sent as a bare `{patch: string}` schema (`definition.py:173`).

**Gemini-style edit** (`T/gemini/edit/impl.py`): `old_string`, `new_string`, `expected_replacements`. Replace all only if the count matches exactly: `Expected 1 occurrence but found 3`. A good, simple rule.

**Undo** (`editor.py:710`): each editor keeps the last 10 previous versions of each file in a temp folder and writes the last one back.

**Stale and concurrent writes.** One call is locked on `file:<resolved path>` (`T/file_editor/definition.py:198-208`), 30 s wait. Nothing remembers what the model last read: a grep of the editors for `mtime|stale|modified since|content_hash` hits only the encoding cache. The only protection is that `old_str` must still be found.

### 6.2 Terminal: a shell that stays, with two timeouts

The difference from a plain "exec": one long-lived shell. `cd`, variables and virtual environments stay. A command can return before it ends, and later calls talk to it.

Input: `command`, `is_input`, `timeout`, `reset` (`T/terminal/definition.py:86`).

- **How it knows a command ended:** the shell prompt is set to print a JSON block between `###PS1JSON###` and `###PS1END###` with exit code and folder (`T/terminal/constants.py:5-13`, `metadata.py:45`). The code polls the screen and counts these blocks. Poll gap: elapsed/4, between 0.02 s and 0.5 s (`terminal_session.py:976`).
- **Soft timeout:** no new output for 30 s (`constants.py:31`) returns exit code `-1` and says the command still runs.
- **Hard timeout:** if the call gave `timeout`, the soft one is off and the call returns at that time (`terminal_session.py:902-950`). Neither kills the process.
- **Follow-ups:** empty command = "give me more output"; `is_input=true` sends text or keys (`C-c`, `C-d`, `C-z`, arrows, `TAB`, `ENTER`). Only the new output is returned (the old part is removed as a prefix).
- **While one runs**, a new command is refused: `[Your command "x" is NOT executed. The previous command is still running ...]` (`terminal_session.py:750`; single-shell mode only, see 7).
- **Guards:** two commands on separate lines are refused (`:667`); a JSON or list literal sent as a command gets a hint instead of running (`T/terminal/impl.py:620`); a dead shell is recreated before the next command (`impl.py:484`).
- **Output:** 30,000 characters, head and tail kept, middle cut (`constants.py:18`). Scrollback 10,000 lines.
- **Secrets:** exported into the shell only when the command names them, then masked in the output (`impl.py:377`, `:411`).
- **Managed hosts:** a foreground timeout above 90% of the host's idle limit is refused (`T/terminal/timeout_policy.py:8`, `:75`).

Long-running programs have no tool of their own. The description tells the model to run `cmd > server.log 2>&1 &` and read the file (`T/terminal/descriptions.py:19`).

### 6.3 Locks and truncation

**Resources** (`S/tool/tool.py:251`): `DeclaredResources(keys, declared)`.

- `declared=False` (the default): lock `tool:<name>`, so the tool never runs twice at once.
- `declared=True, keys=()`: no lock (grep, glob, task).
- keys given: lock each, taken in sorted order so two calls cannot deadlock. Waits: file 30 s, terminal, browser and MCP 300 s, tool 60 s (`S/conversation/resource_lock_manager.py:21`).

**Truncation** (`S/utils/truncate.py:50`): over the limit, keep the first half and last half around a notice. With a save folder, the full text is written to `<tool>_output_<hash>.txt` and the notice names the file and the line where the cut starts. The model can then read that part.

### 6.4 Hooks: block yes, change no

Six events: `PreToolUse, PostToolUse, UserPromptSubmit, SessionStart, SessionEnd, Stop` (`S/hooks/types.py:12-17`). Three kinds: a shell command, a one-shot model question, or a small agent (`S/hooks/config.py:40`). A matcher is a tool name, `*` or a regular expression (`:142`).

Command hook: event JSON on stdin. **Exit 2 = block.** Or print `{"decision":"deny","reason":...,"additionalContext":...}`. Any other non-zero exit, and a timeout (default 60 s), does **not** block (`S/hooks/executor.py:584-630`). Model and agent hooks also allow when they fail (`:196`).

| Want | Possible? |
| --- | --- |
| Block a tool call with a reason the model reads | yes |
| Change the tool's input | no: `HookResult` has no such field (`executor.py:31-75`); grep `updated_input|updatedInput|modified_input` in `S/hooks` found nothing |
| Change or hide a tool's result | no: PostToolUse results are only logged (`conversation_hooks.py:183-246`) |
| Add text to the user's message or at session start | yes (`additionalContext`) |
| Refuse to let the agent finish, with feedback | yes, Stop hook (`local_conversation.py:3056-3085`) |

The Stop hook is a ready-made "screen is not done, here is why" gate. I saw no counter for refusals there; other limits end it, such as the step limit (default 500, `local_conversation.py:326`).

**Limit writes to folders?** Not built in.

- `FileEditorExecutor` can take a list of exact files it may change (`T/file_editor/impl.py:28-57`). It is used by the planning editor for `PLAN.md`. It is files, not folders.
- `apply_patch` is confined to the workspace root only.
- String-replace and Gemini editors accept any absolute path (`editor.py:657-708`, `T/gemini/edit/impl.py`).
- The shell has no limit at all.
- So a folder guard would be a PreToolUse hook that reads `path` (and parses patch text), or our own executor check. Do the second.

### 6.5 Skills, plugins, MCP

**Skill** = a folder with `SKILL.md`: YAML header (`name`, `description`, optional triggers, licence, `allowed-tools`) and a body; optional `scripts/ references/ assets/`; optional `.mcp.json` (`S/skills/skill.py:397-452`).

- The system prompt holds only name and description (cut at 1,024 characters) in an `<available_skills>` block. The file path is left out on purpose, so the model must call `invoke_skill(name)` (`skill.py:1544-1624`).
- `invoke_skill` returns the body plus where its folder is (`S/tool/builtins/invoke_skill.py:90-160`). It is added only if at least one such skill exists (`S/agent/base.py:609`).
- Other ways in: keyword in the user's message, or a **path rule**: text injected when a tool touches a file matching a glob (`skill.py:759`; `local_conversation.py:836-870`). Path rules read the action's `path` field, so `apply_patch` (field `patch`) and Gemini tools (field `file_path`) do not fire them.
- On invoke, ``!`command` `` inside the text **runs in a shell** and is replaced by its output (10 s, 50 KB, `S/skills/execute.py:29-75`). Check any third-party skill pack for this.
- `allowed-tools` is read but I found no place that enforces it for a skill (grep `.allowed_tools` in `S` hits only command conversion, `S/plugin/types.py:394`).

**Plugin** = a folder with `skills/ commands/ agents/ hooks/hooks.json .mcp.json` (`S/plugin/plugin.py:36-70`). Commands become keyword skills. Skills with the same name are replaced by the plugin's.

**MCP** (Model Context Protocol, a standard way to plug in outside tool servers): connect, list tools, wrap each as a normal tool; follows list-changed notices; one reconnect on a lost session; 300 s call limit (`S/mcp/utils.py:395`, `S/mcp/tool.py:49`, `:100-175`). Every tool's schema goes to the model from the start: grep `tool_search|defer_loading|deferred tool` in `S` found nothing.

**Choosing per agent:** a tool list per agent; a regex filter `filter_tools_regex` over tool names (`S/agent/base.py:160`, `:600`); a `disabled_skills` list (`S/context/agent_context.py:176`); and in a worker file, `tools:` and `skills:` by name (`S/subagent/registry.py:163-290`).

### 6.6 Sub-agents: task, workflow, delegate

| Tool | Who decides how many | Parallel | State |
| --- | --- | --- | --- |
| `task` (`T/task/`) | the model, one call per sub-agent | several calls in one reply, only if `tool_concurrency_limit > 1` | the one to read |
| `workflow` (`T/workflow/`) | the model writes a Python script | `max_concurrency` default 8, max 64 (`definition.py:35`) | marked MVP |
| `delegate` (`T/delegate/`) | - | - | deprecated; only old data shapes remain |

**task** (`T/task/manager.py`):

- Input: `prompt`, `subagent_type`, `description`, `resume`. The call blocks until the helper ends.
- A worker type is a markdown file in `.agents/agents/` or `.openhands/agents/`, a plugin, or code. Built in: general-purpose, code-explorer, bash-runner, web-researcher (`T/preset/subagents/`).
- The helper gets its own conversation and history, by default the parent's model (copy, streaming off, own cost counter; a worker file can name a saved model profile instead, `S/subagent/registry.py:224-234`), the **same working folder**, and the parent's prompt cache key (`:246`, `:354`, `:390-422`). Sharing the cache key is worth copying for N5.
- Step limit and money budget: from the worker file, else the parent's. **Each helper gets the full parent budget**, not a share (`:281-290`).
- Result: only the helper's final message. On a step limit or stuck state the parent gets an error with the partial text (`:465-500`). It never comes back as an empty success.
- An optional scope stops a helper from having tools the parent lacks (`S/subagent/scope.py:38`).

**A fourth way lives in the agent server:** `start_child_conversation` starts a whole conversation, in its own git worktree by default (`T/child_conversation/definition.py:36-37`). With the experimental "Projects" feature, one coordinator model steers several such workers. See the server chapter, 6.8.

**workflow** (`T/workflow/impl.py`): the script gets `run_agent`, `map_agents(items, prompt)`, `reduce_agent`, `pipeline(items, *stages)`. A pipeline has no barrier between stages. Limits: script 20,000 characters, one hour, reduce input 12,000 characters with whole items dropped and counted. The script is run with `exec` after a best-effort syntax check (`:344-434`). The shape of these four calls is a good API for **our plain code**. Running model-written code is not.

## 7. Weak spots and traps

Found by reading; none were run.

**File editing**

1. No "you changed it since I read it" check. Two workers can each replace different strings in one file and neither knows.
2. `undo_edit` restores the **whole** old file. If another worker edited it since, those edits are lost.
3. `create` records the new text as history (`editor.py:144-146`), so undo after create changes nothing and still says it succeeded.
4. The strip fallback strips `old_str` but not `new_str` (`editor.py:236-248`). White space the model put in both can end up doubled.
5. `apply_patch` takes the **first** match. There is no "not unique" error. A fuzzy match is applied and the model is told only `Done!` (`definition.py:125-131`).
6. `apply_patch` `Add File` does not check that the file is new: it overwrites (`core.py:145-150`). `Move to` also overwrites. Added files get no final newline (`core.py:227`).
7. `apply_patch` writes are not atomic (`definition.py:105-110`), and it declares no file resources, so it does not share locks with the other editor.

**Terminal**

8. **In tmux mode (the default when tmux is installed) a new command interrupts the one still running.** Panes are made only when needed (`tmux_pane_pool.py:126`), so one-at-a-time work has one pane. After a soft timeout it goes back to the pool; the next new command gets it, sees the unfinished state and sends interrupt (`T/terminal/impl.py:529-570`, `:277-300`). Start a dev server in the foreground, run `ls`, and the server is stopped. The tests cover follow-ups (`tests/tools/terminal/test_pool_integration.py`, `TestFollowUpsReachTheRunningCommand`); I found no test for this case.
9. When calls do run at the same time, more panes appear (up to 4). Then `cd` and variables differ per pane and panes rotate first-in first-out (`tmux_pane_pool.py:285`). The "persistent session" promise no longer holds.
10. The tool description tells the model the soft timeout is 10 s (`descriptions.py:13`); the constant and the `timeout` field description say 30 s (`definition.py:109`).
11. Output is cut to 30,000 characters in the session (`terminal_session.py:336`, `:395`) **before** the step that saves the "complete output" to a file (`definition.py:193`). The saved file is the clipped one.
12. The design depends on scraping a terminal screen. It has many special cases (heredocs, lost prompt markers, pane death). We need only: run, run in background, read log, kill. Use child processes, not a fake terminal.

**Search**

13. `grep` returns **file names only**, always ignores case, max 100 (`T/grep/impl.py:241`). Our workers need line numbers and text.

**Browser (our N12)**

14. Tools: navigate, click by element number, type, get state (with optional screenshot), get page text, scroll up/down, back, tabs, cookies/storage, session recording (`T/browser_use/definition.py:154-734`). No tap by position, swipe, long press, drag or key press, and no console or network log: grep `console|keypress|coordinate|drag|hover|viewport|mobile|touch|swipe` in `T/browser_use/*.py` found nothing relevant.
15. Could it drive an Expo web preview? It can open a localhost URL, see numbered elements and a screenshot, click and type. Whether React Native Web buttons are detected as clickable, and whether a phone-sized window can be set (extra settings are passed to the `browser-use` library, `impl.py:513-528`): **not checked**. It cannot do gestures, safe areas or anything native. Use Playwright (web) and Maestro or agent-device (phone) instead.
16. One browser for the whole process, shared by parent, helpers, parallel workers and every other conversation in that server (a class variable, `definition.py:806`, `:829-850`). Parallel screen reviewers would fight over one tab.

**Sub-agents and hooks**

17. Helpers get only the hooks written in their own worker file, not the parent's (`T/task/manager.py:238`, `:303`). A folder guard set on the parent would not apply to them.
18. Each agent has its own lock manager (`S/agent/agent.py:642`; `parallel_executor.py:77`), so file locks do not cross workers.
19. A worker's own MCP servers are dropped; it gets exactly the parent's (`S/subagent/scope.py:79`, `manager.py:416`). The built-in web-researcher lists two servers in its file that this throws away when it runs as a helper.
20. `task` and `workflow` have no `interrupt` of their own (grep `def interrupt` in `T/task`, `T/workflow`: nothing). Whether cancelling the parent stops running helpers: not checked further.
21. `map_agents` with its own `max_concurrency` makes a new semaphore (`T/workflow/impl.py:156-160`), so two such calls together can pass the global limit. If one item fails, the whole call raises and the finished results are lost (`:187`).
22. Hooks fail open: a crashed guard script allows the call.

**What we must do differently**

- One lock manager and one "file version seen by this worker" table for all workers. Refuse a write when the file changed since that worker read it (the idea of `base_revision`, `T/project/impl.py:682-736`: on conflict return the current content and say "merge and retry").
- Write guard by folder inside every write tool, deny by default, not in hooks. No shell for parallel screen builders.
- Edits: one matcher for all formats. Refuse non-unique matches. Say when a match was fuzzy. Atomic writes. New-file tools must refuse existing files.
- Undo by git commit per task, not by per-file memory.
- Plain code starts workers; one shared money and rate budget.
- A browser context per worker.

**Assumptions built in:** one folder, one person, a Unix or PowerShell shell, a Chromium browser, a model that decides on delegation. Tools are largely vendor-neutral, but the three editor families show that the choice of edit tool should follow the model.

## 8. Not read, not checked

- Nothing was run, so items 8, 11 and the other "traps" are from reading only.
- Not read: `T/ask_oracle`, `T/ask_user`, `T/child_conversation/impl.py`, `T/conversation_mentions`, `T/reaction`, `T/message_edit`, `T/tom_consult`, Windows terminal code, `tmux_terminal.py` and most of `subprocess_terminal.py`, browser recording.
- `S/security/`: only the file list and the default policy (`NeverConfirm`, `S/conversation/state.py:182`). The analyzers rate risk and ask for confirmation; how good they are was not checked.
- `S/mcp/oauth.py`, `config.py`; `S/plugin` fetch, install, marketplace; `S/skills` public and installed skill loading: not checked.
- The `browser-use` library is a dependency and is not in this repository.
- Whether `resume` of a task keeps its history (helpers are made with `delete_on_close=True`): not checked.
- The `gemini` read, write and list tools: read only the parts cited.

## 9. Checked

A second reader tried to disprove this chapter by reading the code. Nothing was run.

**Held up:** in tmux mode a new command after a soft timeout interrupts the running one (`terminal/impl.py` `_execute_pooled` hands the only pane out again and `_prepare_pooled_session` sends the interrupt; the pool tests cover follow-ups only); `apply_patch` takes the first match, `Add File` overwrites, fuzzy matches are silent; hooks fail open (exit 1 and timeouts do not block) and have no way to change input or results; helpers get only their own file's hooks (`task/manager.py:238`, `:303`); no folder rule in the string-replace and Gemini editors; `grep` returns file names only, ignores case; default concurrency 1; one lock manager per agent; all MCP schemas load up front (grep found no deferred loading). More than 20 file:line references opened.

**Fixed:** a helper is not tied to the parent's model; the project tools are the client side of a real multi-worker feature, not a small extra to leave unread; server-side git worktrees and the vision tool were missing; the 10 s / 30 s note now names both texts; the browser is shared wider than said.

**Not verified:** whether cancelling a parent stops running helpers (no `interrupt` in `task` or `workflow`); whether React Native Web elements are clickable for the browser tool; how often tmux is present where the server runs (their Dockerfile installs it).
