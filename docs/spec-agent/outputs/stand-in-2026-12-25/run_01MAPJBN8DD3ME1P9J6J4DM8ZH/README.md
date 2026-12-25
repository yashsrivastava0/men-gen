# Spec build book: Box by Box, family move, 20 screens: the whole app (STAND-IN)

One saved run of Spec for an export with a package. It wrote a build book with two halves: `works/` fixes exactly how the app works, `looks/` offers how it can look (looks, patterns, layouts, touches). The front-end engine is bound by the first and free in the second.

**STAND-IN.** The engine, its prompts, its checks and its printing are the real ones, but the answers were written by a coding assistant instead of the product's own models. No model API was called and nothing was spent. It shows that the engine works, not how well the product's models write. (The book itself may say MOCK: the run was offline.)

| | |
| --- | --- |
| Input | Box by Box, family move, 20 screens: the whole app |
| Run id | `run_01MAPJBN8DD3ME1P9J6J4DM8ZH` |
| Mode | STAND-IN |
| Status | approved |
| Chosen look | 1 |
| Screens written | 20 |
| Files and pages | 172 files, about 691 pages of text without the portions |
| Workers | 52, the largest reads 27,573 tokens |
| Model calls | 22 |
| Cost | USD 0.0000 |
| Holes by check | 2: 5, 19: 4 |
| Flags | 13 |

## Open these first

1. `book/START.md`: how to read the book, what is fixed and what is free.
2. `book/works/screens/`: one complete sheet per screen.
3. `book/looks/`: the looks, the patterns and the layouts with their drawings.
4. `book/build/plan.json`: who builds what and exactly which files and parts each worker reads. The text of each worker lies ready in `book/build/portions/`.
5. `book-checks.json`: every finding of the checks.

Left out on purpose: the run's saved answers, its event log, its trail and its input file.
