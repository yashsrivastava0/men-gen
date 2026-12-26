# What our harness needs: the checklist of the study

Every chapter of this study checks a code base against the same list. The list comes from [the requirements](../requirements/OWNER-REQUIREMENTS.md); where the two differ, the requirements win.

## The product in ten lines

- A person who is not technical describes an app. Our harness (agent 5) writes it: an Expo / React Native app in TypeScript, then a backend (Node, TypeScript).
- Input: the approved build book from agent 3. Exact things (routes, server calls, words, rules, shapes) are in its `records.json`.
- Flow: read and check the book, build the frontend on demo data, check and repair, first preview, user changes, user presses **Build backend**, build and join the backend, second preview.
- Folders: `/spec` (read only), `/shared` (shapes, calls, rules, demo data), `/frontend`, `/backend`.
- Order: plain code makes `/shared`, routes and theme values. One strong worker builds the component kit and app frame (then locked), then 2 or 3 example screens. Then parallel workers, one per user journey of 3 to 7 screens.
- Size: 20 to 25 screens first, a limit of 60 now, 120 and more later.
- No dependence on one model or provider. The harness asks no permission for its own work.
- One solo developer builds it, with AI coding agents.

## The needs

| No. | Need | What to look for in the code |
| --- | --- | --- |
| N1 | **Agent loop** | model and tools in turns; streaming; stop conditions; limits on turns, tokens, time; cancel; a message from the user while it runs |
| N2 | **Error repair** | tool and build errors go back to the model; at most 3 tries for one fault, never an endless loop; finds a model that repeats itself; bad tool arguments; a cut-off answer |
| N3 | **Tools** | read, grep, glob, edit, write, check, bash, logs, look, tap, request a shared change, find a picture; a different tool set for each kind of worker; easy to add our own; long output cut; several tool calls at once |
| N4 | **File editing** | patch edits by exact text; tolerance for spaces and quotes; a patch format for models that prefer it; safe when two writes meet; an error message the model can act on |
| N5 | **Context** | one global context, word for word the same for every worker, then journey and screen context; prompt caching; one worker warms the cache first; compaction; finished work is forgotten; token counting |
| N6 | **Parallel workers** | plain code, not a model, decides who works; many at once; each may write only its own folders (a hard guard); asks for shared changes; one project folder, no merge; a queue; rate limits |
| N7 | **Pause, resume, versions** | stop at screen 40 and go on from there; survive a crash; every change of the user is a version; go back; a git commit per task |
| N8 | **Models** | any provider and model for each job; reasoning level; backup model; retry, then backup, then pause; what happens to the cache on a switch; count tokens and cost |
| N9 | **Seeing what happened** | a log line per step (time, screen ID, worker, model, tool, files, result, try, tokens, cost); request IDs; a fault report; live progress events for a web page |
| N10 | **Skills, MCP, plugins** | added at any time; a worker sees only the name until it needs the content; given per kind of worker |
| N11 | **Running the app** | a sandbox per build; long-running programs (bundler, API); preview; remote machines and containers |
| N12 | **Looking and tapping** | a picture of a screen goes into the model; use the app like a person; a reviewer that cannot edit |
| N13 | **Inside a web product** | many customers at once; isolation; an API; a queue and limits |
| N14 | **Changes by chat** | an edit session; one short question when a wish is unclear; every screen stays consistent; undo |
| N15 | **Frontend, then backend** | phases with an approval between them; one harness with two packs of templates, prompts and checks |
| N16 | **Testing the harness** | a fake model, replay of recorded calls, evals, without paid calls |
| N17 | **One person can keep it** | size, number of dependencies, clarity of the code, documents, how fast its interfaces change |

## The verdict words

| Word | Meaning |
| --- | --- |
| **copy** | take the files and keep their licence notice |
| **rewrite** | same design, our own smaller code |
| **idea** | only the thought is useful |
| **leave** | not for us |
