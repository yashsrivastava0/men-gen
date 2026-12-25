# compass-intake

Package `mde_compass_intake` (`packages/compass-intake/`). One tolerant reader for Compass exports (format 1, format 2, trimmed) and Research outputs, copied from Research's reader (D-175) and extended for Spec: `SpecInput` with per-field trust grades, drift flags, cleaning flags, readiness, derived (assumed) roles, `ResearchView` and `pack(research, need_card)`.

- `read_export`, `intake`, `check_readiness` (fatal only for no idea or no feature; everything else proceeds as `thin_input`), `read_research` (partial or failed research is a thin view, never a crash), `pack`.
- Trust per doc 15 3.4: a feature is Locked only with a verified quote; priority Default; structure Default; low-confidence facts Default.
- Research is untouched. `tests/contract/test_intake_parity.py` keeps both copies in step on the nine exports; the two data folders and the format fixtures must stay identical.
- To support a new Compass version: change `formats.py` here and in Research, add one trimmed fixture and one expected row.

## The complete package (D-285)

Compass now hands over `brief.package`. `SpecInput.package` (`package.py`, `PackageView`) reads it: features with all their lines, rules with figures and screens, screen sheets, messages, things and their states, paths, "not included", the look, assumed, please check (the answer, else the proposal), open points with stand-ins, look-ups and the person's words. Every line keeps its mark (`said`, `usual`, `guess`, `open`; an unreadable mark is `guess`), and an older record whose package record is a guess or open is never graded Locked. A broken record is dropped with a drift flag. `refusals()` lists what must not be built (the package's noes and the declined items; "later" is not a refusal). `package.size` sets the size band and tier. Older exports have `package = None` and read as before. Details: [package README](../../packages/compass-intake/README.md).

**The place (D-310).** The package says the place in a sentence, and Compass copies it into `context.geo`, where it was read as the name of a city. `formats._with_place` takes only the countries out of the package's line about the place; an open line names none. It is certain (`Locked`) when a sentence of the person names the country, else an assumption. A place told in the talk itself (`context.geo` with the person's words) stays as it is. Research's older reader keeps its copy as it was: its new reader takes the country from the package itself.

## Changes of 2026-12-23 (Spec context repairs, [improvements page](../spec-agent/improvements-2026-12-23.md))

- **Research reader** (`research_reader.py`): each item keeps its typed `data` block, `use_note`, its sources with class and link, and `evidence_basis` when the file has it (an additive Research field); unknown labels and extra keys are tolerated. A `partial` run is usable: its verified items, no `unverified` ones, with its gaps named. Lane-decision gaps are read whether the file holds an object or text.
- **Look and use** (`reader.py`, `spec_input.py`): graded `brand_assets` (colour words, logo), `traits`, `usage_context`, `success_measures` and `liked_apps` (borrow and avoid) are carried from the Brief.
- **Template origin** (`marks.py`, `data/structure_marks.yaml`): screens, entities and flows carry `origin` (`user`, `model`, `template`). Template means Compass's provenance ref `structure:floor` (prompt 13 fix 1), or, in an older export whose structure source is `mixed` or `fallback`, the floor's own purpose or acceptance words for that record's own feature, or an entity with only `name` and `details`.
- **The person's priorities**: `scope.priority:must_have` and `can_wait` facts (aspects on the interview facts, feature ids in `refs`) set `must` and `later` with scope kept `in`; the later statement wins and a hand edit wins over both; screen phases touched by a change are recomputed with Compass's `phase_of` rule. An export where Compass already applied them reads the same. This is a deliberate difference from Research's copy of the reader, which the parity test allows.

## Changes of 2026-12-25 (the build book of agent 3, D-411)

- **The whole package for the build book** (`book_package.py`: `package_of_export`, `read_book_package`): every line with its number, words, mark and reason. `package.py` stays the short reader of the older way; the two do not import each other.
- **Two shapes of a package** (`book_package_short.py`): the other build of agent 1 (kept in git history, not in use, D-434) writes long numbers (`SCR-005`) and lists of lines; the agent 1 in this repository writes short ones (`S05`) and a field per line (`format_version: 1`). The second is brought into the first, also the numbers inside sentences. `long_number("S05")` is `SCR-005`.

Test: `uv run pytest packages/compass-intake tests/contract`.
