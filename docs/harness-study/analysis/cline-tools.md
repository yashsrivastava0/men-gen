# Cline: tools, editing, guards, compaction, skills, MCP and plugins

Read: `cline/sdk/packages/core/src/extensions` (tools without `team/`, context, mcp, plugin, agent-plugin, config) and parts of `services`, `session`, `runtime` and `shared`, at commit 9989d14.

Short forms used in proofs: `C/` = `cline/sdk/packages/core/src/`, `S/` = `cline/sdk/packages/shared/src/`, `A/` = `cline/sdk/packages/agents/src/`, `T/` = `C/extensions/tools/`, `X/` = `C/extensions/context/`.

Nothing was run. Every statement about behaviour comes from reading the code.

## 1. In short

- This is a small, clean tool layer: 6 to 8 tools, pluggable executors (the code that does the work), two compaction methods, and loaders for rules, skills, MCP and plugins.
- Best parts: the patch parser, the output limits, the shell runner, the compaction design, the tolerance for badly formed tool arguments.
- Weak for us: no real folder guard, no stale-file check, no lock between two writers, no glob, no browser or screenshot tool.
- The command guard is a blacklist used only in plan mode. It is not a security control.
- Verdict: **rewrite** the tools with our own guard. **Copy** the patch parser after fixing it. Take compaction as an **idea** with its numbers.

## 2. What it is for

The layer gives a model a way to act on one developer's computer, inside a chat in a terminal or an editor.

- **A tool** is a name, a description, a JSON schema and an `execute` function (`T/definitions.ts:275-295`).
- **An executor** does the real work and can be swapped. `createDefaultTools` only adds a tool when an executor is given (`T/definitions.ts:974-1026`). So a host can replace file writing or shell running and keep the schemas.
- **A preset** is a fixed set of switches per mode: `act`, `plan`, `yolo` (`T/presets.ts:21-118`).
- **Tool routing** changes the set by model name (`T/model-tool-routing.ts:60-75`).
- The design assumes weak or odd models. Schemas accept many wrong shapes (`T/schemas.ts:88-103`, `:166-176`), and error texts tell the model how to recover (`T/executors/editor.ts:253-258`).
- Limits exist because every tool output is sent again on each later request (`T/executors/output-limits.ts:1-17`).

## 3. How one request goes through it

1. At session start the runtime builds the built-in tools from preset plus model routing (`C/runtime/orchestration/runtime-builder.ts:149-187`), then adds MCP tools (`:622-631`).
2. Before a run, rule texts are added to the system prompt (`C/runtime/orchestration/session-runtime-orchestrator.ts:757-773`, `:994`).
3. Before each model request, compaction may run (`X/compaction.ts:268-375`).
4. The message builder then makes a trimmed copy for the provider. Stored history is not changed (`C/session/services/message-builder.ts:189-229`).
5. The model answers with tool calls. Hooks run first and may skip a call (`T/command-guard-extension.ts:50-82`).
6. Calls run one after another by default. Only tools marked `parallel` overlap (`A/agent-runtime.ts:2378-2406`, default at `:629`).
7. The executor runs under a time limit (`T/helpers.ts`, `withTimeout`). Each item returns `{query, result, success, error}` (`T/definitions.ts:208-242`).

```mermaid
flowchart LR
  H[history] --> K{over 90%?}
  K -->|yes| S[compaction: summary or trim]
  K -->|no| B[message builder: trim copy]
  S --> B --> M[model] --> G[hooks may skip] --> E[executor] --> H
```

## 4. Against our needs

| Need | Has / partly / no | Proof | How good |
| --- | --- | --- | --- |
| N2 repair | partly | `T/schemas.ts:88-176`, `T/helpers.ts:123-135`, `T/executors/editor.ts:253-258` | Bad argument shapes are repaired well; the "not found" edit error gives no hint where the text almost matched. |
| N3 tools | partly | `T/constants.ts:27-37` | read, search, shell, fetch, edit or patch, skills, ask, submit. No glob, list, check, look, tap or logs. |
| N4 editing | partly | `T/executors/apply-patch.ts:374-428` | Good patch format with tolerance; no stale check, no lock. |
| N5 context | partly | `X/compaction.ts:162-196`, `C/session/services/message-builder.ts:29-44` | Strong compaction; the system prompt holds date, folder and mode, so it is not the same for every worker. |
| N6 parallel workers | no (in this part) | section 6.6 | No folder guard and no write lock. |
| N9 seeing | partly | `X/compaction.ts:372-391` | Compaction logs token numbers. Other tool logging was not checked. |
| N10 skills, MCP, plugins | has | `C/extensions/config/user-instruction-plugin.ts:230-288` | Skills load late; MCP does not. |
| N11 running apps | partly | `T/executors/bash.ts:717-1110` | 30 s time limit; the model has no background tool. |
| N12 looking | partly | `T/executors/file-read.ts:250-275` | It can send an image file to the model. Nothing takes the picture. |
| N16 testing | partly | `T/executors/*.test.ts`, `X/compaction.test.ts` | Unit tests exist. Not read. |

Not in this part: N1, N7, N8, N13, N14, N15, N17 (other chapters).

## 5. What to take

| What | Files | Lines | Verdict | What it drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Patch parser and applier | `T/executors/apply-patch-parser.ts`, `apply-patch.ts`, `line-endings.ts` | 520 + 426 + 37 | **copy**, then fix (6.1) | only Node `fs`, `path` | Ready format that GPT-family models know. |
| Editor (exact replace) | `T/executors/editor.ts` | 268 | **rewrite** | nothing | Good errors; path rule and size cap are wrong for us. |
| Output limits | `T/executors/output-limits.ts` | 52 | **copy** | nothing | One place, middle cut, notice says what to do. |
| Shell runner | `T/executors/bash.ts` | 1182 | **rewrite** smaller | Node `child_process` | Process-group kill, exit grace, rolling buffer are worth it. |
| Read tool | `T/executors/file-read.ts` | 285 | **rewrite** | nothing | Paging footer and line cap. |
| Argument repair | `T/schemas.ts`, `T/helpers.ts` | 360 + 224 | **idea** | `zod` | Needed if we use many models. |
| Search | `T/executors/search.ts` | 521 | **leave** | ripgrep on PATH | Has bugs and no folder argument (section 7). |
| Command guard | `T/command-guard.ts`, `command-guard-extension.ts` | 521 + 89 | **leave** (take the hook shape) | nothing | A blacklist cannot guard folders. |
| Compaction | `X/compaction.ts`, `basic-compaction.ts`, `agentic-compaction.ts`, `compaction-shared.ts`, `budget-projection/` | 844 + 711 + 262 + 837 + 771 | **idea** / rewrite | Cline message types | The design and numbers; the code is tied to their types. |
| Outdated-read rewrite | `C/session/services/message-builder.ts` | 1812 (whole file) | **idea** | Cline message types | Saves tokens without breaking the cache each turn. |
| Skills | `C/extensions/config/user-instruction-plugin.ts`, `agent-plugin/agent-skill.ts` | 288 + 194 | **rewrite** | `yaml`, a file watcher | Name and description first, body on call. |
| MCP client | `C/extensions/mcp/` | manager 314, client 1093 | **idea**; use the official SDK | `@modelcontextprotocol/sdk` | They wrote their own stdio client; we need not. |
| Plugin system, marketplace | `C/extensions/plugin/`, `C/services/plugin-*.ts`, `marketplace.ts` | thousands | **leave** | npm, git | We do not install third-party code. |

## 6. How the best pieces work

### 6.1 File editing

**Which model gets which tool** (`T/model-tool-routing.ts:60-75`, `T/definitions.ts:1001-1006`):

| Condition | Tool |
| --- | --- |
| mode `act` and provider id contains `openai-native` | `apply_patch` |
| mode `act` and model id contains `gpt` or `codex` | `apply_patch` |
| everything else, including `yolo` mode with a GPT model | `editor` |

Never both. The match is a plain lower-case substring test.

**The editor tool.** Input: `path`, `old_text?`, `new_text`, `insert_line?` (`T/schemas.ts`, `EditFileInputSchema`). Order of work (`T/executors/editor.ts:231-267`):

1. `insert_line` given: insert before that 1-based line. Allowed range 1 to line count + 1 (`:194-215`).
2. Else, file does not exist: create it with `new_text`. **`old_text` is ignored** (`:246-248`). A typo in a path silently creates a new file holding only the fragment.
3. Else, `old_text` missing or null: error that ends "Do not re-send this call unchanged." (`:249-259`).
4. Else replace. Matching is **exact text**. The only tolerance is line endings: both strings are converted to the file's CRLF or LF (`:169-172`).
5. Zero matches: `No replacement performed: text not found in <path>.` Two or more: `multiple occurrences of text found` (`:175-183`). No count, no line numbers, no near match.
6. Success returns a line-numbered diff, at most 200 lines, split between removed and added (`:77-134`, `:228`).

A replacer function is used so that `$&` or `$$` in new code is not expanded (`:185-187`).

**Size cap.** In the `editor` tool, `old_text` and `new_text` over 6,000 characters are rejected, also when creating a file (`T/schemas.ts:10`, `T/helpers.ts:21-33`, `T/definitions.ts:733-741`). There is no separate write tool, so a 12,000-character screen file needs several calls. `apply_patch` (GPT-family models) has no such cap: the size check is used only by `editor`.

**The patch format** (`T/executors/apply-patch-parser.ts:7-16`):

```
*** Begin Patch
*** Update File: src/page.tsx      (or Add File / Delete File)
*** Move to: src/new.tsx           (optional)
@@ function name                   (optional anchor, no line numbers)
 context
-old line
+new line
*** End Patch
```

Steps:

1. Normalise input: cut to the Begin/End markers; accept shell wrappers such as `%%bash` or a code fence (`apply-patch.ts:105-137`).
2. Load every file named in Update or Delete; convert to LF and remember each file's ending (`:213-248`). Add on an existing file is an error (`parser:273-277`).
3. An `@@ name` line moves the search start to after the first line equal to `name` (also after trimming). If none matches, it is silently ignored (`parser:206-226`).
4. Find the block of context plus removed lines, from the current position. Text is first made canonical: Unicode NFC, curly quotes to straight, dash variants to `-`, non-breaking spaces to spaces, escaped quotes unescaped (`parser:58-85`).
5. Try four levels in order (`parser:347-431`):

| Level | Rule | "Fuzz" score |
| --- | --- | --- |
| 1 | equal after canonical form | 0 |
| 2 | equal ignoring spaces at line ends | 1 |
| 3 | equal ignoring spaces at both ends of lines | 100 |
| 4 | first window with edit-distance similarity of 0.66 or more | 1000 |

6. Any unmatched hunk fails the whole patch before a write. The error lists each hunk, its best similarity and up to 200 characters of its context (`apply-patch.ts:297-314`, `:389-391`; `parser:236-248`).
7. Write the files one by one (`apply-patch.ts:316-367`). The answer lists the files and the fuzz score (`:413-423`).

Fix before copying:

- Level 4 takes the **first** window over 0.66, not the best, and then removes those lines even if they differ from what the model wrote. Drop level 4 or demand uniqueness and a much higher score.
- Levels 1 to 3 also take the first match. Repeated blocks can be edited in the wrong place.
- `Move to` overwrites an existing target without a check (`apply-patch.ts:339-355`).
- Writing several files is not atomic (all or nothing). A write error half way leaves a partial change.
- While looking for an exact match it computes a full edit distance for every window that does not match (`parser:356-371`). This can be slow on large files.

**Stale files and two writers.** There is neither. I searched `mtime|stale|lastRead|fileLock|withLock|proper-lockfile|FileContextTracker` in `T/`, `C/runtime`, `C/session` and `A/`: no hit concerns edited files. The editor reads, then writes, with an await between (`editor.ts:168`, `:188`). By default calls in one reply run one after another, so this is safe inside one agent. It is not safe if a host sets `maxParallelToolCalls` to 2 or more (`C/runtime/config/agent-runtime-config-builder.ts:191-200`), or between sub-agents, which run in parallel (`T/team/spawn-agent-tool.ts:122`).

### 6.2 The tools and their limits

| Tool | Input | Output limit | Time limit | Notes |
| --- | --- | --- | --- | --- |
| `read_files` | list of `{path, start_line?, end_line?}` | 2,000 lines, 2,000 chars per line, 48,000 chars | 10 s per file | Images returned if the model takes images. Files read in parallel. |
| `search_codebase` | `queries[]` (regex). **No folder argument** | 100 results, 2 context lines, 48,000 chars | 30 s | Queries run in parallel. |
| `run_commands` | `commands[]` | 48,000 chars per command, head and tail kept | 30 s | **All commands in the list run at once** (`T/definitions.ts:194`). |
| `fetch_web_content` | `requests[{url, prompt}]` | 5 MB download | 30 s | No block on private addresses (searched `localhost|private|169.254` in `web-fetch.ts`: none). |
| `editor` / `apply_patch` | see 6.1 | diff 200 lines | 30 s | Never retried. |
| `skills` | `{skill, args?}` | none found | 15 s | |
| `ask_question` | question, 2 to 5 options | | | Empty answer is an error: the model must not invent one. |
| `submit_and_exit` | summary, `verified` | | 15 s | Ends the run. Used in `yolo`. |

Proofs: `output-limits.ts:20-52`, `T/definitions.ts:272, 368, 515, 573`, `T/executors/search.ts:338-340`.

**A second, tighter cut.** When the request is built, each text field inside a tool result (for example the output of each command) is cut to **8,000 characters**, and only `read` and `read_files` get 50,000 (`C/session/services/message-builder.ts:29-34`, `:1125-1128`). The environment variable `CLINE_MESSAGE_BUILDER_MAX_TOOL_RESULT_CHARS` can raise it. By default a model told it will get 48,000 characters per command gets far less.

For MCP tools (and a few others marked `cache-oversized`) the full text is kept in memory: up to 16 MB, dropped after 5 turns without a read. The model gets a `cline://cache/...` address that `read_files` can page through (`C/session/services/tool-result-cache.ts:5-8`, `message-builder.ts:275-298`). `run_commands` output is not kept this way.

**Shell runner** (`T/executors/bash.ts`):

- On Unix the command starts its own process group; timeout or cancel kills the whole group (`:735-813`).
- Output is held in a rolling buffer: first half fixed, second half keeps rolling.
- If the shell exits but a background child holds the pipes, it waits 1 s and returns with a note (`:1050-1095`).
- "Proceed while running": the **user** (host) can detach a running command. Its output goes to a temp log (10 MB, kept 24 h) and the model is told the path (`:39-40`, `:850-893`). The model cannot ask for this.
- For long-running programs the description only says: run in background and redirect to a tmp file (`T/definitions.ts:490`).
- The full host environment is passed to every command (`:735`).

**Parallel tool calls.** The act prompt asks the model to send many calls at once (`S/prompt/system/act.ts:22-23`). They are still run one by one, because the runtime default is `sequential` (`A/agent-runtime.ts:629`). A schema has a default of 8 (`S/agents/types.ts:942`), but I found no code that parses with that schema. So today the gain is fewer model round trips, not parallel disk work.

### 6.3 Compaction

"Compaction" means shrinking old history when the context window fills up.

**When** (`X/compaction.ts:333-371`, `X/compaction-shared.ts:17-29`):

- Usable input = the model's max input, or 90% of the context window.
- Trigger at **90%** of usable input. Unknown model limit: no automatic compaction.
- Tokens are estimated as characters / 3, and 1,600 per image (`S/llms/tokens.ts:8,21`).
- If the provider's real count for the last request was higher than the estimate, the budget is divided by that ratio, at most 4.
- Target: 70% of the trigger. For long chats (5 or more turn pairs, known output limit) 50% of usable input.
- If the provider rejects a request as too long, compaction is forced, uses only the no-model method, and the request is retried once (`X/compaction.ts:499-565`, `A/agent-runtime.ts:1390-1432`).

**Method A, `agentic` (default): a model writes a summary** (`X/agentic-compaction.ts:52-262`):

1. Keep the newest about 20,000 tokens. Cut only before an assistant message or a new user turn, so a tool call is never split from its result. The latest typed user message is never summarised (`X/compaction-shared.ts:382-415`).
2. Send the older part plus the previous summary to the summariser, which can be another model.
3. Ask for these headings: **Goal, State (Done, In Progress, Blocked), Highlights, Next, Files** (`compaction-shared.ts:708-749`).
4. The list of read and edited files is built by **code** from the tool calls, and added if the model left it out (`:463-501`).
5. On an error, fall back to method B (`compaction.ts:567-586`). An **empty** summary is not an error: compaction is skipped.

**Method B, `basic`: no model call** (`X/basic-compaction.ts:452-711`):

1. Keep every typed user message. Drop old attachments and images.
2. In the latest turn, keep the newest messages that fit, starting at an assistant message.
3. In older turns, keep the final assistant answer if it fits, newest first.
4. Where work was removed, add a notice listing files read, files edited with line ranges, and commands run, plus the last 3 assistant texts (`:61`, `:125-393`).
5. Mark survivors `preserved` so a later pass does not fold them again (`:395-421`).

**Stored history is not destroyed.** The compacted view is saved next to it with a hash of its source (`X/compaction.ts:768-844`, `C/session/models/session-compaction.ts:30,127`).

**Effect on the prompt cache** (the provider's reuse of an unchanged start of the request). My reading, not measured:

- Compaction rewrites messages, so the cached message part is lost once. Tools and system prompt stay.
- Outdated file reads (an older read of a file read again later) are replaced by `[outdated - see the latest file content]`, but only when at least 64 KB can be freed, to avoid breaking the cache often (`message-builder.ts:42-44`, `:389-470`).
- Edits do **not** mark old reads outdated; only a newer read does (`:331-375`).
- The total budget of 6 MB is deliberately large for the same reason (`:35-39`).
- For routes that need it, a cache marker is put on the last user message (`cline/sdk/packages/llms/src/providers/ai-sdk.ts:421-430`).

### 6.4 Rules and skills

**Rules** are text that is always in the prompt.

- Looked for in: `AGENTS.md` in the project root, `.clinerules`, `.cline/rules`, `~/.agents/AGENTS.md`, `~/.cline/rules`, `~/Documents/Cline/Rules` (`S/storage/paths.ts:536-601`).
- Every enabled rule goes in whole, sorted by name, as `# Rules` then `## name` (`C/runtime/safety/rules.ts:10-20`). I saw no size cap and no per-folder condition (searched `paths|conditional` in the loader).

**Skills** are text loaded only on demand.

- A folder with `SKILL.md`. Looked for in `.clinerules/skills`, `.cline/skills`, `.claude/skills`, `.agents/skills` in the project, and `~/.cline/skills`, `~/.agents/skills` (`paths.ts:468-522`).
- Before loading, the model sees only one line per skill, `- name: description`, inside the `skills` tool description (`T/definitions.ts:810-824`).
- On call it gets (`user-instruction-plugin.ts:27-41`):

```
<command-name>NAME</command-name>
<command-args>...</command-args>
<skill-root>/abs/folder</skill-root>
<command-instructions>
Description: ...

BODY
</command-instructions>
```

- Other files in the folder are read later with `read_files`, using `skill-root`.
- A host can limit skills per agent with `allowedSkillNames` (`:69-99`); configured agents also get their own tool list (`C/runtime/orchestration/runtime-builder.ts:124-139`).
- Skills from plugins are parsed strictly: name up to 64 lower-case characters equal to the folder name, description up to 1,024 (`agent-plugin/agent-skill.ts:13-15`, `:104-194`). A bad skill is skipped alone.

### 6.5 MCP and plugins

**MCP** (Model Context Protocol: a way to plug in outside tool servers).

- Configured in a JSON settings file; transports stdio, SSE, streamable HTTP (`mcp/types.ts`).
- At session start every enabled server is connected in parallel and **all** its tools are added with full schema (`runtime-builder.ts:283-305`). No late loading. A server that fails is skipped.
- Tool name `server__tool`; if too long (over 64) or with odd characters, cut and given an 8-character hash (`mcp/name-transform.ts`).
- Timeouts: 60 s per call by default, 10 s to connect (`S/mcp.ts:10`, `mcp/client.ts:72`).
- **Calls to one server are queued, one at a time** (`mcp/manager.ts:172-184`, `:291`). This matters if several workers share one simulator server.
- A stdio server gets the full host environment plus its own variables (`mcp/client.ts:468-475`).

**Plugins** are JavaScript or TypeScript modules that add tools, rules, commands and hooks.

- They run in a worker thread (`plugin/plugin-registry.ts:550`) or a child process (`plugin/plugin-config-loader.ts:415`).
- The "sandbox" protects against crashes and hangs only. Their own comment says it "is isolation, not a security boundary" (`C/runtime/tools/worker-sandbox.ts:84-89`). The child process gets the whole environment (`subprocess-sandbox.ts:308`). I searched `--permission|--allow-fs|seccomp|sandbox-exec|bwrap|firejail` in the tool and plugin runtime: none.
- Limits: import 4 s, hook 3 s, tool call 60 s (`plugin/plugin-sandbox.ts:477-524`).
- Installing runs `npm install` without `--ignore-scripts` (`C/services/plugin-install.ts:756-798`), so a package's install scripts run.

### 6.6 Guards

**Folder limits.** `restrictToCwd` is on by default but checks **only relative paths**. Any absolute path is accepted (`T/executors/editor.ts:42-64`, `apply-patch.ts:59-77`). The schema and prompt tell the model to use absolute paths (`S/prompt/system/act.ts:21`). Reading has no limit at all. I searched `clineignore|allowedPaths|writeRoots|allowedRoots|pathAllowlist|writableRoots` in `core`, `shared` and `agents`: nothing. The VS Code app has a `.clineignore` checker (`cline/apps/vscode/src/core/ignore/ClineIgnoreController.ts:15`), but only its tests create one.

So writes cannot be limited to folders as shipped. We can add it in two places: our own executors, or a `beforeTool` hook that returns `{skip: true, reason}` (`T/command-guard-extension.ts:65-79`). The shell would still need an operating-system sandbox or no shell.

**command-guard.** A list of blocked command words (`rm`, `mv`, `git commit`, `npm install`, `sed -i`, ...), plus output redirection outside `/tmp` (`T/command-guard.ts:23-187`, `:479-510`). It hides quoted text and heredoc bodies, splits on `; | & ( ) \``, and checks the first word of each part. It is registered **only in plan mode** (`runtime-builder.ts:585-590`).

It is easy to get around. From the code, each of these passes:

| Command | Why |
| --- | --- |
| `node -e "require('fs').rmSync('src',{recursive:true})"` | `node` is not listed; admitted in the header (`:13-17`) |
| `bash -c "rm -rf src"` | quoted text is hidden |
| `bash <<EOF` / `rm -rf src` / `EOF` | heredoc body is dropped before scanning |
| `echo "<<X"` then `rm -rf src` on the next line | the heredoc test runs on the raw line, so all later lines are dropped (`:262-283`) |
| `tar -xf a.tar`, `unzip a.zip`, `npm run build`, `npx anything` | not listed |
| `$(echo rm) -rf src` | the command word is computed |

### 6.7 Browser, screenshot and tapping

There is **no built-in tool** for any of these. I searched `screenshot|playwright|puppeteer|browser_action|computer_use|simulator|mobile-mcp|agent-device|adb ` in `core`, `agents` and `shared`. What exists:

- `ux_verifier`: a sub-agent with a strict prompt ("observe before acting", "do not edit source", "never fabricate a screenshot"). It gets the built-in tools (the editor and `spawn_agent` too) and plugin tools, but no MCP tools, so it looks through the shell unless a plugin adds a browser (`C/runtime/host/local/spawn-tool.ts:132-145`). A 300 s `timeoutMs` is written on it, but the agent loop does not enforce it (cline-crews.md, section 7). Runs one at a time (`T/team/ux-verification.ts:32-66`).
- A long prompt for cloud machines that explains Xvfb, `xdotool`, ImageMagick and Chromium through the shell (`C/cloud/computer-use-prompt.ts:17-66`). It is web and Linux only.
- An old Puppeteer class remains in the VS Code app, but I found it created only from settings handlers (`cline/apps/vscode/src/core/controller/browser/`).

Worth taking as an **idea**: the reviewer prompt, the "passed / failed / blocked" result with a required screenshot for passed or failed, and the rule that the reviewer cannot fix.

## 7. Weak spots and traps

1. **Absolute paths escape the folder limit.** Our parallel workers need a hard check on the resolved real path, for reads that matter and all writes, including symlinks.
2. **No stale-file check, no write lock.** We need: remember a hash at read time, refuse an edit if the file changed, one lock per file.
3. **`editor` with a wrong path creates a junk file** (`editor.ts:246-248`). Separate `write` from `edit`.
4. **6,000-character cap on writing** is too small for screen files. Cap near the model's output limit instead.
5. **Fuzzy patching can change the wrong lines** (6.1).
6. **Each command's output is cut to 8,000 characters** although the tool promises 48,000. State one true number.
7. **`read_files` resolves a relative path against the host process folder** (`file-read.ts:231-233`), while the editor uses the session folder. A server with many builds would read the wrong build.
8. **Search bugs.** With ripgrep, lines *before* a match arrive before the match and are attached to the previous one, even from another file, or dropped (`search.ts:250-276`). Only one match per file (`--max-count=1`) and always case-insensitive (`:185`). Zero results falls back to a second, slower scan in JavaScript (`:279`, `:387-405`). The pattern is passed without `--`, so one starting with `-` is read as an option.
9. **Commands in one `run_commands` call run at once.** Two installs or builds in one project would collide.
10. **Rules are inserted with a plain `String.replace`** (`S/prompt/cline.ts:211`). `$$` or `$&` inside a rule file is rewritten. The editor guards against this; the prompt builder does not.
11. **The system prompt is not shareable between workers.** It holds folder and date (`S/prompt/cline.ts:200-204`) and, for the Cline provider, git data. Our global context must hold none of that before the cache break.
12. **The skill list sits inside a tool description.** Adding or disabling a skill changes the tool block and so the cache. Fix the list per worker kind.
13. **Secrets.** Shell, MCP servers and plugins all get the host environment. In a web product each build needs a clean environment.
14. **Hidden one-user assumptions:** config and skills are read from the user's home folder; detach is a user button; `ask_question` waits for a person.
15. **A timeout in the tool wrapper only stops waiting** (`withTimeout` is a race). The file operation itself is not cancelled.

## 8. Not read, not checked

- `extensions/tools/team/` except `ux-verification.ts` (another part), `extensions/composio/`.
- Test files; whether the tests pass.
- `mcp/oauth.ts`, `mcp/config-loader.ts`, `mcp/apps.ts`, most of `mcp/client.ts`.
- The plugin loader, registry and bootstrap in detail; `plugin-uninstall`, `plugin-mcp-settings`, `mcp-management`.
- The file watcher that reloads rules and skills; hooks in general.
- `budget-projection/project.ts` beyond its policy and protected-tail parts; most of `message-builder.ts`.
- How each provider turns cache markers into real caching; cache hit rates.
- How the CLI and VS Code apps replace executors (the VS Code editor and terminal may behave differently).
- None of the guard bypasses, search bugs or race conditions were reproduced by running code.

## 9. Checked

A second reader tried to prove this chapter wrong, by reading only, and searched `apps/cli` and `apps/vscode` too.

- **Confirmed by reading:** absolute paths pass the path check in `editor` and `apply_patch`; no stale-file check or write lock; no browser, phone or screenshot tool that is wired in (the VS Code `BrowserSession` class is created only by settings handlers); no rate limiter; tools run one by one by default, and no document was found that promises 8.
- **Likely bug, traced again, confirmed by reading (not run):** ripgrep lines before a match are dropped for the first match or attached to the previous one.
- **Was wrong or too wide, now fixed:** the 6,000 cap is `editor` only; the 8,000 cut is per text field, not per whole result; `ux_verifier` tools and its unenforced time limit; the unused `.clineignore` checker was not mentioned.
- **Still unverified:** guard bypasses, search bugs and races were not run; cache behaviour at the providers; line counts for folders not re-counted.
