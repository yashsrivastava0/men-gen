# Spec outputs

What the Spec engine generated, saved here so it can be read without the app. Each row is one run, newest first. MOCK means placeholder text written by code (no model, no cost); LIVE means a real model wrote it; STAND-IN means the real engine ran offline with answers written by a coding assistant. Open the run's README first; a pack opens at `pack/INDEX.md`, a build book at `book/START.md`.

This page is written by `scripts/spec_export_outputs.py` (also `python -m mde_spec_agent bench export`). Do not edit it by hand: the next export rewrites it.

| Run | Mode | Input | Profile | Status | Calls | USD |
| --- | --- | --- | --- | --- | --- | --- |
| [`stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH`](stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/README.md) | STAND-IN | Box by Box, family move, 20 screens: the whole app | compact | approved | 22 | 0.0000 |
| [`stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y`](stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/README.md) | STAND-IN | Morning Bread, bakery, 30 screens: backbone, looks, path SCR-001 to SCR-007 | standard | approved | 23 | 0.0000 |
| [`stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS`](stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS/README.md) | STAND-IN | Home services, Pune: medium example for the front-end engine | standard | approved | 37 | 0.0000 |
| [`stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C`](stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C/README.md) | STAND-IN | Freight fleet, India: enterprise example for the front-end engine | deep | approved | 145 | 0.0000 |
| [`stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R`](stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R/README.md) | STAND-IN | Small app: yoga studio, Bengaluru | compact | approved | 16 | 0.0000 |
| [`mock-2026-11-14/run_01M7E28TP85YAYZ9DDZDSM2MCQ`](mock-2026-11-14/run_01M7E28TP85YAYZ9DDZDSM2MCQ/README.md) | MOCK | synth-big | deep | approved | 75 | 0.0000 |
| [`mock-2026-11-14/run_01M7E28H15VZPHZKPQBFNDDS9Y`](mock-2026-11-14/run_01M7E28H15VZPHZKPQBFNDDS9Y/README.md) | MOCK | thorough-freight-fleet-india | deep | approved | 84 | 0.0000 |
| [`mock-2026-11-14/run_01M7E28A6JCX8XWHJHTXSY9NNX`](mock-2026-11-14/run_01M7E28A6JCX8XWHJHTXSY9NNX/README.md) | MOCK | standard-produce-marketplace-nashik | standard | approved | 25 | 0.0000 |
| [`mock-2026-11-14/run_01M7E287S369C9XM0WQXBV09MP`](mock-2026-11-14/run_01M7E287S369C9XM0WQXBV09MP/README.md) | MOCK | quick-yoga-studio-bengaluru | compact | approved | 11 | 0.0000 |

Folders with numbers only (no pack): `bench-check`, `live-2026-11-14`, `proof-mock-2026-11-14`.
