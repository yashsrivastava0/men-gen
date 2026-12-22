# Audit: DESIGN knowledge from Compass to the code generator (2026-12-22, read-only)

Marks: **[V]** verified in code, data or by running the repo's own functions offline. **[I]** inferred. **[S]** external source.
Paths are relative to `the repository root`. "Freight", "produce", "yoga" are the three real Compass exports; packs are the MOCK runs of 2026-11-14 (prose is placeholder, code output is real).

## 0. Verdict

The owner's fear ("too much context restricts the design") is **not** the main problem in the code. The pack almost never dictates layout. The problems are, in order:

1. **Loss.** What the user says about their look is dropped before the design call, and most of what the design call writes is dropped before the generator.
2. **No decision.** Standard and deep packs hand over three looks and mark none as chosen. The user never sees any of them.
3. **Neutral defaults posing as a brand.** The token file is a full, well-checked but generic Material-style theme, delivered as a "Default" that the generator will probably follow.
4. **A design lead who may not describe a look.** The design prompt forbids words about how things look, so it can only pick from enumerations.

So: do not loosen the screen cards. Repair the losses, delete the neutral theme noise, and make the look **one committed, seen, user-approved decision** in a separate Design step.

I found no app or screen built from a pack anywhere in the saved outputs, so "the design will be bad" is a prediction, not a measurement. Section 6 gives a cheap test.

---

## 1. What reaches the generator, item by item

| Item | Verdict | Evidence |
|---|---|---|
| `global/design-direction.md` | **Broken: thin** | [V] `packages/spec-core/src/mde_spec_core/pack.py:420-425` prints only `id, name, mood, ambition, motion, voice`. File sizes: 128, 436, 477 and 466 bytes. |
| Direction fields written, then dropped | **Lost** | [V] `graph.json` of freight holds `audience_context`, `density`, `depth`, `shape`, `imagery`, `type_personality`, `dark_stance`, `delight_budget`, `avoid[]`, `emotional_goals[]`. None is rendered. The anti-generic list (`avoid`) and the admin variant (stored as a sentence inside `audience_context`, `dsgn/_node.py:26-37`) never leave the graph. Doc 17 section 5.2 says all of these belong in the file. |
| Which look is chosen | **Missing** | [V] `spec-config.yaml:45` `directions: {compact: 1, standard: 3, deep: 3}`. The `Direction` model has no "chosen" field (`graph.py:377-401`). `approve_g2` (`service.py:1282-1340`) accepts a hash, blocker acknowledgement and suggestion choices only. |
| Silent de facto choice | **Wrong** | [V] `lanes/screens/common.py:128` takes the first direction by id for the glossary voice line, which the copy is written with. If the generator picks direction 2 or 3, the words are in another voice. |
| `global/tokens.dtcg.json` | **Too big, generic, undecided** | See 1.1. |
| Token access for screen workers | **Missing** | [V] Only the W0 foundation task reads the token file (`pack.py:763`). `prefix_files` (`pack.py:511-517`) has no token names, although doc 18 G-3 says the prefix carries them. Each card ends "tokens: names only; none used by value" (`render.py:328`) without listing any name. |
| `global/assets.json` | **Thin, one wrong rule** | [V] In no task's `reads`. 8 to 16 `brand_mark` needs per multi-app program, one set per app, all `source_policy: generate`, including for the freight company that said it has a logo. Lighting, crop and aspect words are refused (`asset_rules.yaml:33`) because they "belong to the front end", but no shared photo or illustration art direction exists anywhere, so parallel image calls will not match [I]. Photos carry `avoid: real people` (`asset_rules.yaml:23`), which is odd for a yoga studio. The fallback cites a "brand typeface" that nobody defines. |
| `global/behaviors.md` | **Good** | [V] Loading, offline, permission, media, lifecycle rules in plain words, no form. In INDEX, but in no task's `reads`. |
| `global/blocks.md` | **Thin** | [V] Empty in 3 of 4 packs; one block in freight. There is effectively no shared-component hint. |
| Personas, stories, journeys, emotions, moments that matter | **Lost** | [V] Freight's graph has 15 personas and 71 flows with 396 stages, each with an emotion. `assemble()` never writes them. Cards cite `US-S009` and `ENT-004:submitted` that no file defines (hero records survive only as `examples` inside contract schemas, `contract.py:1059`). |
| Navigation importance | **Missing** | [V] `navigation.md` is a list of screen edges; `app.md` is name, roles and a count. Doc 15 section 2.1 promises "primary destinations and their importance in three levels". The generator must guess the app's shell. |
| Platform facts (iOS against Android) | **Missing** | [V] A dated capability sheet exists (`data/platform/capability_sheet.yaml`) but is only used by checks and views. `platform fidelity` is in doc 17 section 5.2, not in the schema. |
| Motion intents, `DESIGN.md` | **Missing** | [V] Both promised in docs 15 and 17; neither file is written. Motion survives only as a word inside some `.could.md` entries. |
| Screen cards: purpose, regions, importance, states, copy | **Mostly enough** | Meaning is well carried. Gaps in section 2. |
| AGENTS.md | **Good** | [V] `pack.py:644` "HOW it looks is yours"; line 651 "Visual consistency across parallel workers is NOT guaranteed by the pack: build the pilot screens first and write your own design-language record." Honest and right, but nothing implements that record. |

### 1.1 The token file

**Contents [V].** Per direction: `tree` 23,000 characters (411 leaves: 216 raw palette steps, 106 scheme roles, type, spacing, radius, elevation, motion), plus `contrast` 16,100, `names` 11,500, `refs` 2,400, `report` 400. Totals: 53,516 characters (yoga, one direction); 160,000 to 161,000 (three directions).

- At the repo's own 3 characters per token that is about 18k and 54k tokens. The foundation task's `read_tokens` counts only prefix plus allowance (`pack.py:767`), so a read of about 54k is reported as fitting a 28k budget. That is a **budgeting bug**.
- `names`, `refs`, `contrast` and `report` are validator evidence (57% of the file). The generator does not need them.
- One direction, resolved, semantic roles only (light, dark, type, radius, space, motion) is **5,215 characters, about 1.7k tokens** (I built and measured it). That is about 30 times smaller.

**Where values come from [V].**

| Value | Origin |
|---|---|
| Seed colour | brand hex if Locked, else a hex the model picks, else a **hash** of the direction id (`tokens.py:143`) |
| All other brand hues | fixed arithmetic: secondary = same hue at chroma 16, tertiary = hue + 60, neutrals at chroma 4 (`token_tables.yaml:10-15`) |
| Light and dark roles | fixed tones 40/80, 90/30 and so on: the Material 3 recipe |
| Success, warning, error, info, dataviz | the same constants for every app |
| Radius, spacing, motion, shadow | a preset row per enumerated axis (5 shapes, 5 densities, 6 motions, 5 depths) |
| Type | a preset; **3 of 7 type personalities give identical font stacks** (neutral, humanist, geometric: `system-ui, Noto Sans`); editorial and classic_serif say only `serif`; technical says `monospace` for labels |

**Would two very different apps look alike?** [V] Between the first directions of any two of the four packs, 271 to 294 of 412 leaves are byte-identical, and 42 to 62 of the 74 non-colour leaves. All 106 scheme-role mappings are the same. What differs: one hue ramp, corner radius, inset, durations. So: different tint, same skin. This is the generic look that vendor guidance tells people to avoid (default font stacks, evenly spread palettes) [S1, S2].

**Colour faults I measured [V].**
- Vivid brands turn muddy: seed `#ff6a00` gives light `primary` `#a14000` (brown); `#ffd400` gives `#715d00` (olive). Even a Locked orange keeps `brand` but sets `primary`, `pressed`, `selected` to brown.
- Status colours collide with the brand, in the real packs: freight direction 1 primary `#1460a5` against info `#00629d`, colour difference 2.6; freight direction 2 `#3b6a1c` against success `#296b2a`, 4.3; produce direction 2 `#885200` against warning `#825500`, 3.0. (Under about 10 the two read as one colour.) Nothing checks this, and freight and produce are status-driven apps.
- Touch target token is 44 px; Android guidance is 48 dp [S8].
- Values are CSS-shaped (`px` strings, font fallback stacks, box-shadow). React Native takes one family name per platform and numbers, so the generator must translate everything [I, consistent with Expo's font docs S7].

**What is good:** contrast is computed and asserted in light and dark, brand colour is never altered, script fonts (Devanagari, Kannada) are chosen, output is deterministic. Keep that engine as a **checker and deriver**, not as the author of the look.

---

## 2. What restricts design in practice

### Good guardrails: keep
- No widget, position or size field in cards; `HOW it looks is yours`.
- V-37 mobile fit: warnings only; blocks only at twice a limit or for hover/right-click (`validators/screens.py:349-455`). **Never tripped** in the 180 screens of the four packs. Harmless.
- One primary action per decision; approve and reject count as one.
- Accessibility floors, contrast checks, states with a required message, reduced-motion alternatives.
- Widget-suffix lint on keys: harmless, keeps ids stable.
- COULD ideas in their own file.

### Harmful
1. **Form-word lint inside the design call.** `dsgn/system.jinja` rule 12: "never use words that describe how something looks or where it sits (positions, widgets, units, colours, motion verbs)". The one place whose job is the look may not describe it. In code any hit is an **error**: one re-ask, then the canned text (`dsgn/validate.py:51-56, 82`; `step_design.py:70-87`). Tested: "A single gradient sky that changes through the day", "Oversized buttons a gloved driver can hit in sunlight" and "A status badge for every truck" are all refused.
   Real cost: live run `...FHG79YYGRA` threw away the model's direction and shipped the canned one because its *avoid* list said "banner" and "left". The avoid list and some words have since been exempted (D-185, D-189), the principle has not changed.
2. **Silent replacement in cards.** `scrn/build.py:312-329`: a region or purpose text with one form word is replaced by the generic baseline text; `:561-566` drops the whole COULD idea. A specific sentence is worth more than a clean one. In a live standard run an idea was hit because of "bounce".
3. **60 degree hue gap between candidates** (`spec-config.yaml:89`). Sensible for a blank brand, harmful when the user has named colours that intake lost: for a "deep blue and orange" company at least one of three looks must leave the brand. The freight pack offers blue, **green** and **red** [V].
4. **Ambition from the device, not the audience.** `design_data.yaml:9` maps `phone: consumer, web: enterprise`. A driver's work app on a phone is "consumer", so its default is `expressive`. The axis file itself says operations should be `refined`.
5. **One direction for five apps.** The per-role variant exists only as a sentence that is not rendered.

### "The order carries no meaning"
[V] `render.py:154-155` sorts regions alphabetically. Not dictating order is right. But the only hierarchy left is three levels, and it is weak: 36 of 180 screens have two or more `primary` regions with no rank between them, and 22 have none. In `SCR-017` (freight) "the longer description of the trip" (supporting) is printed before "the key facts about the trip" (primary) only because d comes before s. In 77 of 180 cards the first listed region is not primary. Models tend to follow listing order [I], so alphabetical order can leak into layouts as noise.

**So yes, information hierarchy is thrown away.** Hierarchy is content knowledge, not styling: it is what users ask first. Research on expressive design finds that emphasis on the right element is what speeds people up (correct element fixated 33% faster, tasks 20% faster, 48 people, 10 apps) [S5]; the generator can only emphasise the right thing if the pack says what it is. Fix: `rank: 1..n`, a one-line `asks_first` ("Where is my load and will it be late?"), print in rank order, and change the comment to "rank is what matters to the person, not where it goes".

Also lost from the card: region `attrs` (`grouping`, `columns`, `selection`, `editable`, `stream`). The model writes them and validators check them; `_region()` (`render.py:77-94`) never prints them. They reach only `needs.json`.

---

## 3. User-side design input: lost or never asked

| Input | State | Evidence |
|---|---|---|
| Brand colours, logo | **Asked, answered, lost** | [V] Freight user: "Brand colors are deep blue and orange; the logo is a truck-and-bridge mark. There is no full brand guide yet." Spec intake maps `brand` from `brand.name` only (`packages/compass-intake/.../reader.py:718`). I ran the real reader: `SpecInput.brand = ('TruckSetu',)`, `has_logo=False`, `colour=None`. The sentence survives as a loose domain fact that the design call never reads (`brief.py:53-69`). "deep blue" and "orange" occur **0 times** in all four pack folders. |
| Brand colour in words | **Never usable** | [V] `brand_colour_pattern` needs a hex, searched in the *name*. With today's intake the Locked-brand path can only fire if the app's name contains a hex code. |
| Tone | **Never asked, presented as asked** | [V] All three real Briefs: `calm_simple`, `status: assumed`, provenance `pattern`. `ask_policy: infer` with a default (`slots.yaml:1164-1186`). The design call gets "Tone words: calm_simple" and "Density asked for: balanced" with no marker that nobody asked. A yoga studio, a farm marketplace and a truck fleet get the same mood input. The menu has only three moods. |
| Looks they like, screenshots | **Slot exists, never filled, never read** | [V] `look.visual_references` is empty in all three; no `visual_references` in Spec or intake code. |
| Reference apps: borrow, avoid | **Half lost** | [V] Compass stores `borrow` and `avoid`; `reader.py:769` keeps only `label`. |
| Age, tech comfort | **Captured, lost** | [V] Freight `traits: [tech_new, tech_comfortable, multilingual]`; not in SpecInput. |
| Context of use | **Captured, lost; options thin** | [V] Yoga `usage_context: [on_the_go]`; not in SpecInput. Options are on the go, low network, shared device: no sunlight, gloves, noise, night, one hand for most of a shift, distance, session length. |
| Website, photos, store page | **Not asked as such** | The brand card offers "I have a link". Nobody reads the site for colours, logo or photos. |
| Platform feel | Not asked (fine) | Should be a stated default, not a question. |
| Research on look and conventions | **Not wired** | [V] Doc 15 step table says DSGN reads "Research design slice"; the word "research" does not occur in the design lane. |

**Good:** Compass already has the right slots and a good style guide ("Ask for mood in plain words and a reference, not colors or fonts"). It builds a full `consumer_views.design` view with brand assets, references, density, audience and usage context (`views/consumers.py:328-343`). Spec simply does not use it.

**G2 today [V].** Doc 06 section 3 promises a "Look" view ("style tile rendered from tokens, three directions if still open") and doc 17 says the user's pick sets the ambition. `views/g2.py` returns no direction, token or look key; `apps/spec-bench` never renders one (the only trace is a motion row "the X direction" in the needs view). **The user approves a spec without ever seeing a colour.**

**Spend share [V].** In the live deep run the design call cost USD 0.0021 of 0.5382 (0.4%). In all nine live runs it cost between zero (fallback) and USD 0.004.

---

## 4. Options for "another way"

| Option | Where it belongs | Cost | Risk | Verdict |
|---|---|---|---|---|
| (a) Design intent brief: facts per app and role | Compass asks, Spec writes | Very low, mostly code | Turning guesses into facts; needs a source tag on every line | **Do first.** Owner's "correct knowledge" |
| (b) Separate Design step: 2-3 rendered looks, pick one, write the design language, pilot screens as exemplars | New step after the Freeze, shown at G2; pilots in the code engine | Medium: about 60k to 150k output tokens per app on a strong, image-capable route [I], against 1.3k to 5.5k today | Options that differ only in tint; user picks the prettiest, not the fittest; extra moving part | **Core recommendation** |
| (c) Reference images, screenshots | Compass uploads; Design step reads | Low; needs image input in the gateway | Copying someone's trade dress; untrusted content | **Yes, optional**: store "borrow" and "avoid" per image, never "make it like X" |
| (d) Tokens as defaults with rationale | Design step writes, code checks | Low | Without rationale they are noise; as presets they anchor | **Yes, one compact theme** |
| (e) Platform conventions | Dated data file, injected | Low | Goes stale; date it | **Yes**: what follows the OS, what is ours |
| (f) Anti-generic list | Design step, per project, plus a short global one | Trivial | Long bans create a new cliche | **Yes, at most 10 lines** |
| (g) Screenshot feedback loops | Code engine: heavy on pilots, light on the rest | Medium per pilot, low per screen | The judge likes its own family's output | **Yes**, with a separate judge and written criteria |

**What sources say**
- Vague input gives average output: "When prompts are underspecified, models often fall back to high-frequency patterns from the training data" [S2]; models "converge toward generic, 'on distribution' outputs" [S1].
- The useful level is dimensions, inspirations and named defaults to avoid, "without being overly prescriptive" [S1]. That is neither today's enumerations nor per-screen layout.
- OpenAI recommends a small core token set, visual references, several visual options first, real copy, and checking rendered pages [S2].
- Google's open DESIGN.md format pairs tokens with prose: "The tokens are the normative values; the prose provides context for how to apply them." [S3]
- Anthropic's long-run harness had the planner "create a visual design language for the app as part of the spec", stay high-level so spec errors do not cascade, and used a **separate** evaluator graded on design quality, originality, craft and functionality. Warnings from the same post: the evaluator is "inclined to be generous", and wording such as "museum quality" made outputs converge [S4].
- A visual critic loop on rendered pages gave "up to 17.8% increase in performance over three refinement cycles" (web pages, not mobile) [S6].
- Seeing several designs in parallel gave better and more diverse results than one at a time (2010, web ads; a later physical-prototype study was inconclusive) [S9].
- Expressive design fails when familiar patterns break; Google saw usability drop when a playlist became scattered art and when labels were removed [S5b].
- Platform facts matter now: with Expo native tabs, iOS 26 draws the tab bar in Liquid Glass and ignores a custom background; Android allows at most 5 tabs [S7]. A generator without these facts will design a tab bar it cannot build.

---

## 5. Recommendation

**Split design knowledge into three kinds, and treat each differently.**

1. **Facts** (who, where, brand, content, limits): give all of them, sourced. Facts do not restrict.
2. **The look**: exactly **one** decision per product, made with eyes open, approved by the user.
3. **Composition of each screen**: free, inside the look, guided by hierarchy and by finished example screens.

### 5.1 Flow

```
Compass: one short "look" batch (brand, liked apps, feeling, where it is used)
  -> Spec: design-intent facts; ranks on cards
  -> Freeze
  -> DESIGN STEP: 2-3 looks, each rendered on the SAME real screens with the user's own content
  -> G2 "Look" tab: user picks one, or mixes ("A with B's colours"), or asks for one more round
  -> DESIGN.md + tokens.json (one theme)            [approved, own hash]
  -> Code engine W0: theme + shared components (one owner)
  -> W2: 3-5 pilot screens per app, screenshot loop, user sees the slice (doc 06 G2.5)
  -> freeze pilots as exemplars
  -> W3: 60-120 screens in parallel
```

- **Screens to render for the choice:** the app's home, the core-task screen, and the **densest** screen. The dense one stops the user from choosing a poster that cannot hold a dispatch list.
- **Rendering:** phone-sized HTML made from the real card, copy and hero records. It is a picture for a decision, not product code.
- **Small apps:** one look, rendered, with "show me others".
- **Several apps in one program:** one brand, with a named variant per app (driver app: big, high contrast, few choices; dispatcher portal: dense, quiet).

### 5.2 Artifacts

**A. `design/intent.md`**: facts only. *Written by* Spec (code assembles, one narrow call to phrase). *Approved* with the spec at G2. About 600 to 900 tokens per app. Every line tagged `said`, `default` or `inferred`.
- product in one line; what success feels like, in the user's words
- per app and role: who, tech comfort, age if stated, reading languages; place, light, hands, noise, network; how often and how long; what a mistake costs
- top three tasks by frequency; the moments that matter and the emotion there
- content character: photos, numbers, maps or documents; typical and extreme counts; longest strings per language
- brand: name, colours verbatim and as hex when known, logo file, typeface, website
- references: name or image, borrow, avoid
- platforms; accessibility floors

**B. `design/options/<A|B|C>/`**: rendered PNGs, a two-sentence idea, and why it fits these people. *Written by* the Design step. Kept as a record, never sent to screen workers.

**C. `design/choice.json`**: `{chosen, mixed_from, user_notes, approved_by, at, intent_hash, look_hash}`. *Written by code* at approval. A separate `look_hash` lets the look change without re-approving the spec, and the reverse.

**D. `design/DESIGN.md`**: the chosen look only, at most about 3k tokens. *Written by* the Design step after the pick. *Approved by* the user through the pick. Use Google's section order [S3]:
- **Overview**: one idea in a sentence, and what it rules out
- **Colors**: role of each colour and *when not to use it*; accent budget; status colours that cannot be confused with the brand
- **Typography**: real families that Expo can load, the pairing per script, or an explicit "system font, because..."
- **Layout**: rhythm and density per app variant. No per-screen layouts
- **Elevation, Shapes, Motion**: the rule and the reason; two or three signature moments
- **Voice**
- **Components**: 8 to 12 signature components in prose (what makes our list row, status, primary action, empty state ours)
- **Imagery**: one art direction line shared by all image requests
- **Platform**: what follows iOS and Android as is, what is ours on both
- **Do and don't**: at most 10, specific to this product
- **Yours to decide**: an explicit list of freedoms for screen workers

**E. `design/tokens.json`**: one theme, semantic roles, light and dark, in React Native units, about 1.7k tokens. The Design step picks values; code derives missing roles and **checks** contrast, brand kept, status colours distinguishable, script fonts present. Each value has `source: user | design | derived`.

**F. `design/components.json` and `design/exemplars/<SCR>/`** (`screen.tsx`, light and dark PNG, five lines on "what to copy, what not to"). *Written by* the code engine's foundation owner and pilot workers. *Approved by* the user at the slice preview, then frozen.

### 5.3 How parallel workers stay consistent over 60 to 120 screens

Each screen worker reads: prefix, `DESIGN.md`, `tokens.json`, `components.json`, the **one or two nearest exemplars** (code picks by `screen_type` and shapes), and its card. My estimate is 8k to 12k tokens of design context, the same bytes for all workers apart from the exemplar. Today's `front_end_allowance` of 4k (`spec-config.yaml:13`) must grow.

Rules:
1. Use tokens and registry components. Compose freely.
2. Need something new? Ask the registry owner; no private copies.
3. One screenshot check per screen by a separate judge: same family as the exemplars? right thing emphasised? works at 200% text, in the longest language, in dark mode?
4. Two canary screens before the fan-out (already in doc 17).
5. A change to `DESIGN.md` after the freeze creates a new version and lists the screens to re-check.

Pilots get up to three improvement rounds. Judge on the four criteria of S4, with written examples of good and bad. A judge from a different model family than the writer is safer [I]; routes make that a configuration matter (rule 14).

### 5.4 Things to decide or watch

- **Repo rules.** `CLAUDE.md` says the repo stops at the hand-off with no frontend here. A Design step that renders pictures is new scope: it needs the owner's yes and an ADR. Building it as the first phase of the code engine also works, but then the user approves G2 blind.
- **Gateway.** I found no image input in `packages/llm-gateway/src`. References and screenshot judging need it, vendor-neutral.
- **Untrusted input.** Uploaded images and websites are data (rule 5). No tools in the call that reads them.
- **Sameness.** Three looks can still be one look in three tints. Require different *ideas* and let a judge reject pairs that look alike in the screenshots, instead of counting enum differences and hue degrees.

---

## 6. Prove it cheaply first

Same generator, same three screens (freight driver home, freight dispatch list, yoga booking), three inputs: (1) today's pack; (2) today's pack with the lost facts restored and one compact theme; (3) that plus `DESIGN.md` and one exemplar. The owner ranks nine screenshots blind. If 3 does not clearly beat 1, do not build the step. Nothing in the repo has tested this yet, as far as I found.

---

## 7. Ranked changes

Size: S = one or two files; M = one package; L = several packages or a new one.

| # | Change | Size | Why |
|---|---|---|---|
| 1 | Intake: carry `brand.assets`, `visual_references`, references with borrow/avoid, `usage_context`, `traits` into SpecInput and the design call; mark defaults as "not asked" | S-M | User's own words are lost today |
| 2 | Render every direction field; mark one `chosen`; send only that one | S | The generator gets 6 of about 16 fields, three times, with no decision |
| 3 | Token file: one theme, semantic roles only; move `names`, `refs`, `contrast`, `report` to `evidence/`; count it in the W0 budget; add token names to the prefix | S | About 54k down to about 1.7k tokens |
| 4 | Cards: `rank`, `asks_first`, print in rank order, print `attrs` | S-M | Hierarchy |
| 5 | Remove the form-word lint from the design call; in cards warn, never replace or drop | S | Stops destroying good text |
| 6 | Write personas, journeys with emotion, moments, and nav importance into the pack; list `assets.json` and `behaviors.md` in task reads | M | Already in the graph |
| 7 | Compass: one look batch, always asked (brand and link or upload; one or two liked apps and why; feeling in own words; where and how it is used, with light, hands, session length) | M | Same mood for every app today |
| 8 | Token checks: status against brand distance; 48 dp on Android; keep vivid brand colours vivid | S | Real collisions in the packs |
| 9 | Run the test in section 6 | S-M | Before any large build |
| 10 | Design step with rendered looks and the G2 Look tab; `DESIGN.md`, `choice.json` | L | The "another way" |
| 11 | Gateway image input | M | Needed by 10 and 12 |
| 12 | Pilots as frozen exemplars, component registry, separate screenshot judge (code engine) | L | Consistency over 60 to 120 screens |
| 13 | `platform-facts` file from the capability sheet, dated | S | iOS and Android differ |

**Remove**
- the three-directions-in-the-pack handover, and the hash-derived seed as a silent default
- `names`, `refs`, `contrast`, `report` and the 216 raw palette steps from the generator's file
- the form-word ban for the design author; the replace-with-baseline and drop-idea behaviour
- `phone: consumer, web: enterprise`
- the 60 degree hue rule whenever any brand colour is known, in hex or words
- per-app `brand_mark: generate` when the user has a logo; the blanket "avoid real people"
- the phrase "the order carries no meaning"

**Keep:** the meaning-not-form cards, the closed vocabularies, V-37 as a warning, contrast maths, accessibility floors, the pilot-first plan of doc 17, and the promise in AGENTS.md that the look belongs to the front end.

---

## Sources

- S1 Anthropic, Prompting for frontend aesthetics: https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics
- S2 OpenAI, Designing delightful frontends with GPT-5.4: https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4
- S3 Google Labs, DESIGN.md specification: https://raw.githubusercontent.com/google-labs-code/design.md/main/docs/spec.md
- S4 Anthropic, Harness design for long-running application development: https://www.anthropic.com/engineering/harness-design-long-running-apps
- S5 Google Research, Usability hasn't peaked: https://research.google/pubs/usability-hasnt-peaked-exploring-how-expressive-design-overcomes-the-usability-plateau/
- S5b Google Design, Expressive design research: https://design.google/library/expressive-material-design-google-research
- S6 Vision-Guided Iterative Refinement for Frontend Code Generation: https://arxiv.org/abs/2604.05839
- S7 Expo native tabs: https://docs.expo.dev/router/advanced/native-tabs/ and fonts: https://docs.expo.dev/develop/user-interface/fonts
- S8 Google accessibility, touch target size: https://support.google.com/accessibility/android/answer/7101858
- S9 Dow et al., Parallel prototyping (search summary only, not read in full): https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf

S1 to S7 were read through a fetch tool that summarises pages, so quotes are as that tool returned them. Apple's guideline pages did not load; iOS 26 facts come from Expo's page.

## Method and limits

Ran offline, no writes to the repo, no model calls: the repo's own `read_export`, `brand_facts`, `brief_text`, `build_tokens` and `form_word_findings`. Scripts are beside this file: `tok.py`, `tok2.py`, `look.py`, `brand.py`, `prove_brand.py`, `asked.py`, `cards.py`. Screen statistics come from mock structures. No live pack is saved in the repo (only live reports), so I could not read real direction prose.
