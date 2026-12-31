# Lens E: words, reach and speed

Contents

1. Coverage table
2. What the expert would complain about
3. Findings (block 34)
4. NOT CHECKED

Scope: the words, the languages, the reach (phones, tablets, keyboard, safe areas, dark mode) and the speed (offline, network, caching, lists, images, start). Path root: `/home/user/men-gen/`. Labels: SEEN (I opened it or counted it), INFERRED (worked out from SEEN facts), GUESS (a guess). The stand-in books used are `docs/spec-agent/outputs/stand-in-2026-12-25/` (Box by Box = BB, run `run_01MAPJBN8DD3ME1P9J6J4DM8ZH`; Morning Bread = MB, run `run_01MAPJ73DC7FVQ8MSTWVDV9C6Y`). Counts were made with read-only Python on their `records.json`. DID NOT RUN: the harness, any test, any model call. Old findings are cited by ID from the other notes (B-2002 is in `trace-start.md`).

Where the words come from, in short: Compass writes the look and the languages (block 1 calls), Research gives design rules (`design` job), Spec writes the words (`spec.book.words`, prompt `agents/spec/src/mde_spec_agent/lanes/book/words/system.jinja`), the look, the layouts and the EVERYWHERE rules. Agent 5 reads the records through `harness/src/generators/app/*.ts`.

---

## 1. Coverage table

Grades: GOOD (the rule or the data is there and agent 5 reads it), THIN (it is there in prose only, or agent 5 reads it only in part), MISSING (not there), NOT CHECKED (I did not check it).

| # | Line | Agent that makes it | records.json key | Agent 5 reads it? (path) | Grade |
|---|---|---|---|---|---|
| 1 | Tone (voice of the app) | 1 (`look.tone_words` question, `slots.yaml:1165`), 3 (words prompt "one voice", `words/system.jinja:3`) | `words` (text), `character` | `words`: yes (`harness/src/generators/app/words.ts:9`). `character`: NOT CHECKED | GOOD for the words; `character` NOT CHECKED |
| 2 | Every word, including errors | 3 (every text is a word row; `words/system.jinja:3`, `ways/system.jinja:22` "how text grows" and the error rule) | `words` (880 rows BB, 453 rows MB), `works[].parts`, `everywhere` | yes: `harness/src/checks/house/words.ts:1` (HR-07, HR-08: text must come from words) | GOOD for coverage. Conflicts between sentences: B-2002 (trace-start). |
| 3 | One name for one thing | 3 (`words`), 3 (`names`, 409 rows, `kind`, `meaning`) | `names`, `words` | NOT CHECKED in harness (grep found no reader of `names`) | G-3411 |
| 4 | Languages | 1 (`experience.locales`, must, `slots.yaml:1312-1343`), 3 (other languages in the words call, `words/user.jinja:12`) | `meta.language`, `meta.languages`, `app` | yes: `harness/src/generators/app/words.ts:9`, `screens.ts:30` | GOOD for the mechanism. Closed list of two: G-3402 |
| 5 | Right-to-left | 1 (field `right_to_left` in the same slot, `slots.yaml:1333`), 3 (`side_words.py:21` writes "right to left" in the words prompt) | none. `direction` is not in `meta` (SEEN, `meta` keys: name, language, languages, size, research, only, label, research_sheets, chosen_look, look_chosen_by) | NOT READ: no harness reader of direction (grep `rtl`, `direction` in `harness/src`: only intake code) | MISSING for agent 5. G-3401 |
| 6 | Long text (grows, wraps, fits a small phone) | 3 (`ways/system.jinja:22` "how text grows"; `words/system.jinja:7` "fit a small phone"), inputs `limits` (`screen_works/schema.py:92`) | `works[].inputs[].limits`, `everywhere` | `limits`: NOT CHECKED. Large-text rules: `harness/skills/large-text-and-dark/skill.md.txt:4-8` | GOOD (rule text). Agent 5 reads the rule through the skill. |
| 7 | Plurals | 3 (words prompt has no plural rule; SEEN by grep) | `words`: 0 keys with `.one`/`.other` suffix in BB or MB. 17 (BB) and 22 (MB) texts carry a count placeholder such as `{count}` (`bread_for_tomorrow.pieces`, "Pieces: {count}") | yes, the harness knows plural keys: `harness/src/generators/app/words.ts:48` (FORM regex), `:54-68` (pluralKeys). Nothing feeds it. | MISSING. G-3403 (MUST) |
| 8 | Dates | 3 (`ways/system.jinja:22`: examples of days, times, amounts), runtime | `works` text; `everywhere` | yes: runtime `harness/template/runtime/app/words/format-core.ts:6-12` (locale from language and country), HR-27 `harness/src/checks/house/globals.ts:69` (must use format.day) | GOOD. Time zones: a plain day stays the same day (records prose, SEEN in MB) |
| 9 | Numbers | runtime (`Intl`), 3 (`ways/system.jinja:22` amounts) | `words` placeholders | yes: `format-core.ts:27` | GOOD |
| 10 | Units (kg, km, cm, temperature) | 1: none. Compass has a `place` line that names "units" in a comment only (`agents/compass/src/mde_compass/domain/package.py:72`), no field | none | NOT READ (no field) | MISSING for measured apps. G-3404 |
| 11 | Contrast | 1 (`look_contrast.py:15` MIN_CONTRAST 4.5, six text pairs), 3 (`look` colours light and dark), Research (`book_look.system.jinja:30`) | `looks[].colours[].light`, `.dark` | yes: `harness/src/generators/app/contrast.ts:16` (TEXT = 4.5), wired by `harness/src/compose/parts.ts:89` (`lookProblemsOf`) | GOOD for text on colour. Text on pictures: NOT CHECKED |
| 12 | Touch size | 3 (`screen_layouts/schema.py:33` default 48; sample touch 56 in BB `looks`), skill says 44 (`large-text-and-dark/skill.md.txt:25`) | `screen_layouts[].touch`, `looks` (touch 56 in BB sticker text) | the check exists but is NOT CALLED in production: `harness/src/checks/look-measures.ts:23` (`targetProblems`); exported at `checks/index.ts:26`; only a unit test calls it (`harness/tests/unit/checks/service.test.ts:133`) | MISSING in practice. B-3401 |
| 13 | Screen reader | 3 (`patterns/schema.py:46` reader; `screen_works/schema.py:55` order for the ear; `screen_layouts/system.jinja:49`) | `components[].reader`, `works[].reader_order` | yes: `reader` into the kit notes (`harness/src/generators/app/kit.ts:60`); `accessibilityLabel` is a spoken prop (`harness/src/checks/house/words.ts:8`) | GOOD |
| 14 | Text scaling (the phone's text setting) | 3: "how text grows" (`ways/system.jinja:22`) is about words, not the phone setting. Fonts are fixed points (BB `looks[0].fonts`: 30 pt, 26 pt, `uses[].points`) | `looks[].fonts[].uses[].points` | yes, the sizes come through; no rule ties them to the phone setting | THIN. G-3407 |
| 15 | iPhone versus Android | 3 (both platforms written into the rules: "On iPhone each place keeps the page", "on Android the back gesture", BB and MB `works` prose). 1: no platform question (no iPhone or Android slot in `slots.yaml`; only `devices.profile`, `slots.yaml:1373`) | none structured (prose only, 73 "iphone" hits and 86 "android" hits in BB `records.json`) | prose only; NOT CHECKED whether the harness reads prose rules | THIN. G-3405 |
| 16 | Small phones | 3 (layout 360 x 800 with 47 top and 34 foot, `screen_layouts/system.jinja:37`), harness skill (`large-text-and-dark/skill.md.txt:12-15`) | `screen_layouts` | yes: skill loaded for art-director and editor roles (`harness/src/roles/art-director.ts:12`) | GOOD |
| 17 | Large phones and tablets | 1: `devices.profile` offers `phones_tablets` (`slots.yaml:1373` options). 3: one layout size only (`screen_layouts/system.jinja:37`) | `screen_layouts` | yes, one size | MISSING for tablets. G-3406 |
| 18 | Keyboard (type of keyboard, where the first field sits, keyboard does not hide the button) | 3 (`patterns/mock.py:30`: first field open with its keyboard), harness reads field names to pick keyboards (`harness/src/compose/practice/screen-inputs.ts:99`; `harness/src/generators/app/kit.ts:55`) | `works[].inputs` | yes for the type (by name, GUESS: a field named `code` gets a number pad; a name not on the list gets none) | GOOD for the common types. The rule that the button stays above the keyboard: NOT CHECKED. |
| 19 | Safe areas (notch, home bar, status bar) | 3 (`screen_layouts/system.jinja:37`: 47 top, 34 foot, numbers from one phone model) | `screen_layouts` (numbers in prose) | the harness uses `SafeAreaView` (`harness/src/checks/house/imports.ts:28`); the numbers themselves are not read by any check | THIN. C-3403 (cut the fixed numbers) |
| 20 | Dark mode | 1 (`style_look.dark` bool, `domain/package.py:278`), 3 (dark colours for every role, BB `looks[0].colours[].dark`) | `looks[].colours[].dark` | yes: `harness/src/generators/app/look.ts:16` and dark variant `:77`; contrast in both modes `contrast.ts:25-35` | GOOD |
| 21 | Offline | 1 (`constraints.offline`, `slots.yaml:1658`), 3 (`ways/system.jinja:22` "what works without internet"; records `offline` lines, 105 hits in BB) | `offline`, `everywhere` | NOT CHECKED (prose rules, rule text reaches the screens through `works`) | GOOD for the rules. Reach in harness: NOT CHECKED |
| 22 | Slow network | 1: `audience.usage_context` has option `low_network` ("With a weak or slow internet", `slots.yaml:561-608`). 3: no rule uses it (grep for `usage_context`, `low_network`, `slow` in Spec: only the `pace` word in `character`) | prose only: one BB record says "10 seconds is long enough for a weak connection" | NOT READ as a field | THIN. G-3409 |
| 23 | Caching | 3 (`ways/system.jinja:20`: "Do not store what a server call can answer. The exception is ... a copy, with the time it was loaded.") | `everywhere` (8 rows) | NOT CHECKED in harness | GOOD (rule). Reach: NOT CHECKED |
| 24 | Long lists | 1 (`things.how_many`, `needs_checklist.yaml:43` N28), 3 (rules for empty, loading and next page in the lists skill). Harness skill `harness/skills/lists/skill.md.txt` (draws only what is visible; next page; empty view) | `things`, `works` | yes, through the skill | GOOD |
| 25 | Image sizes | 3: no size, format or density rule (grep for KB, pixel, 2x, 3x found nothing in Spec). Look `pictures` (BB `looks[0]`) say what a picture is, not how big. Runtime resizes uploads to 2048 px (`harness/template/runtime/server/services/files.ts:20`) | `looks[].pictures` | the upload resize is in the runtime; the drawn pictures have no size rule | MISSING for drawn and photo assets. G-3410 |
| 26 | Start time | nothing measured. 3: "what stands there already while something loads" (`ways/system.jinja:22`). 1: `constraints.performance` is "may" (`slots.yaml:1712-1717`) | none | none | THIN. G-3413 (IDEA) |
| 27 | Formal or informal address ("you") | nothing. Compass: none (grep "formal", "address": no hit). Spec: none (grep: no hit) | none | none | MISSING. G-3412 |
| 28 | Accessibility needs (the user's own list) | 1: `constraints.accessibility`, level may, default empty, options "Large text and clear contrast", "Works with a screen reader", "Speaking instead of typing" (`slots.yaml:1766-1815`) | none. Answers do not get a record of their own | NOT READ | THIN. G-3408, C-3402 |

Plus two checks that the owner listed: "contrast" (row 11) and "touch size" (row 12). Both are covered in row form above.

What the grades say in one line: the rules for layout, dark mode, screen reader, offline, caching, lists and the date and number formats are good. The words are thin in plurals, address form and one name. The phone's reach is thin: one phone size, platform rules written but not chosen, no tablets, and a touch check that no production code calls.

---

## 2. What the expert would complain about

Labels E1 to E15. The label is what the finding talks about.

- **E1. Plurals are missing.** Zero plural keys in both books, 39 texts with count placeholders in total. A count of 1 reads "1 boxes" (a constructed example; the harness is ready for forms, nothing writes them). See G-3403, P-3401.
- **E2. Right-to-left is a flag that nobody reads.** Compass asks for it (`right_to_left` in the languages slot). Spec writes "right to left" into a prompt line. The book does not carry a direction, so agent 5 would lay out an Arabic app left to right. See G-3401, B-3403, B-3404.
- **E3. Language choice is closed to two.** The languages question lists only English and Hindi, and the language detector knows only those two. See G-3402, B-3404.
- **E4. The same thing gets two names.** The `names` record exists (409 rows in BB), but no reader in the harness uses it, and no check looks for one name per concept. Harm example: "Box" on SCR-001 and "Carton" on another screen, both correct on their own. See G-3411.
- **E5. Form of address is not chosen.** A Hindi app can say "aap" on one screen and "tum" on the next. Nobody asks, and the words prompt does not say. See G-3412, P-3402.
- **E6. Units are not asked.** The place line mentions units in a comment only. A weight limit could show as "5" with no unit, or in the wrong system. See G-3404.
- **E7. Touch size has three numbers.** 48 in the Spec schema, 44 in the harness skill and check, 56 in a sample sticker. The only check with 44 is not called in production. See B-3401.
- **E8. Text size is fixed.** Fonts are set in points and nothing says they follow the phone's text setting. The "how text grows" rule is about words, not the phone setting. See G-3407, P-3403.
- **E9. Platform rules are written, not chosen.** Both iPhone and Android back behaviour appear on every screen. A team that ships only to Android gets iPhone text it will never see, and nothing tells the builder which to keep. See G-3405.
- **E10. One phone size.** The layout is one 360 x 800 view. A tablet choice in Compass has no layout. See G-3406, P-3404.
- **E11. Slow network is asked, then forgotten.** The question offers "weak or slow internet", but no rule of the book uses it. The prose line about a weak connection shows the writer knew. See G-3409.
- **E12. Drawn pictures have no size.** Upload resizing exists in the runtime. Drawn and photo assets in the look have no size, density or byte rule. See G-3410.
- **E13. Start time has no target.** The first screen says what shows while it loads, but no speed goal is set. See G-3413 (IDEA).
- **E14. The draft words are copied in full.** 828 of 880 BB words have `draft` equal to `text`. No harness reader of `draft` was found. This is weight, not a bug. See C-3401.
- **E15. Fixed safe-area numbers.** 47 and 34 points come from one phone model. The harness uses `SafeAreaView`, so the numbers add little. See C-3403.

What a writer and an accessibility expert would like (GOOD): the EVERYWHERE rules (`ways/system.jinja:22`) ask for example dates, times and amounts; the screen reader order is a field (`screen_works/schema.py:55`); every screen has a `reader` text per component; dark colours are made for the dark look, not turned round; the contrast gate is connected (`harness/src/compose/parts.ts:89`); the lists skill covers empty, loading and next-page states.

---

## 3. Findings (block 34)

Counts: 29 findings. MUST 3 (G-3401, G-3403, P-3401). WORTH IT 20. IDEA 6.

By block: gaps 13 (2 MUST, 10 WORTH IT, 1 IDEA), bugs 4 (WORTH IT), prompt changes 4 (1 MUST, 3 WORTH IT), cuts 3 (WORTH IT), ideas 5 (IDEA).

### G-3401 · Right-to-left is not carried into the build book

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 1 (answer exists), 3 (carry it) | apps that ship a language written from right to left | FIXED | M | SEEN |

- Missing: the book has no direction, so the layout, the order of rows, the back arrow and "start and end" have no basis.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1312-1343` (field `right_to_left`, sufficient text on line 1341); `agents/spec/src/mde_spec_agent/lanes/book/side_words.py:21` (direction used only in one words prompt line); no direction key in BB `meta` (SEEN); no harness reader (grep `rtl|direction` in `harness/src`: no hit outside intake).
- Harm (constructed example): an Arabic screen "Box by Box" (SCR-001) puts the email field's label on the left and the send button on the right, with the back arrow pointing the wrong way. The screen reader order stays left to right.
- Filled by: Spec, work out by code. The language code already says it (`ar`, `he`, `fa`, `ur`). Set `meta.direction` from a small table in code. No question: Compass already asks.
- Simplest fix: add `direction` (ltr or rtl) to `meta` next to `language`, computed from the language code. The layout prompt then says "mirror the row order for rtl". Harness reads `meta.direction` into the runtime.
- Cost: 0 questions, 0 model calls, no money. About 1 hour of code and one prompt line.
- My decision: keep as MUST for RTL apps only. A team building an Arabic app needs this. For other apps it does nothing.

### G-3402 · The language list is closed to English and Hindi

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps in any language other than English or Hindi | FIXED | S | SEEN |

- Missing: a language outside the two options cannot be chosen by the list.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1326-1331` (`kind: locales`, options `en`, `hi`); `agents/compass/src/mde_compass/engine/language.py:3,9,85` (detects only `en` or `hi`, else keeps the previous one).
- Harm: a user who wants Spanish gets English words, and the brief has no Spanish. Or the answer is refused by the list.
- Filled by: Compass, ask the user (the question already exists; only the options change). Do not add a question.
- Simplest fix: make the options the codes of a list of about 40 common languages, with a free-text fallback that is checked against the same list.
- Cost: 0 extra questions. About one hour of code. No model calls.
- My decision: WORTH IT. The owner's test is "nothing hard-coded to one kind of app"; two languages is a hard-coded limit.

### G-3403 · Plural forms are missing for every count

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app that shows a count (most apps) | FIXED | S | SEEN |

- Missing: texts with a count have one form only. The harness knows plural keys, but nothing writes them.
- Proof: `harness/src/generators/app/words.ts:48` (FORM regex with zero, one, two, few, many, other) and `:54-68` (pluralKeys); BB `records.json` `words`: 880 rows, 0 keys with a plural suffix, 17 texts with count placeholders; MB: 453 rows, 0 plural keys, 22 count placeholders (`bread_for_tomorrow.pieces`, "Pieces: {count}").
- Harm: a counter on a task list shows "1 tasks left" (a constructed example, the form the words call writes today). In Hindi and Arabic more forms are needed; one form cannot be right for all counts.
- Filled by: Spec, work out by code plus a prompt. Code lists the plural forms each language needs (CLDR categories). The words call writes each count text in those forms.
- Simplest fix: in the words prompt add one rule: "A text with a count placeholder gets one key per plural form of its language, same placeholder, the same meaning." Code checks the keys.
- Cost: about 10 to 20 percent more words per count text. No questions. No new call (same call, more rows). Money: small.
- My decision: MUST. Every app that counts needs it, and it is a plain fix.

### G-3404 · Units of measure are not asked or set

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps that show weights, lengths, sizes or temperatures | SUGGESTION | S | SEEN |

- Missing: no field and no question for metric or imperial.
- Proof: `agents/compass/src/mde_compass/domain/package.py:72` (`place` line "city, country, time zone, units" in a comment only); grep of `slots.yaml` for units, metric, imperial: no slot.
- Harm: a US app shows "5" for a weight limit in kilograms, or "10 km" to a user who thinks in miles.
- Filled by: Compass, assume and show. Take the system from the country and put one line in the approval page: "Units: metric, from the country. Change?"
- Simplest fix: one assumed line in `app.place`, from the country code. No question unless the user changes it.
- Cost: 0 questions if assumed; 1 tap if changed. 0 model calls.
- My decision: WORTH IT. It is cheap and avoids a visible error.

### G-3405 · The platform (iPhone, Android or both) is not chosen

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1, 3 | every app; the rules differ by platform | FIXED | S | SEEN |

- Missing: no question and no field for the platform. Spec writes both platforms' rules.
- Proof: no iPhone or Android slot in `agents/compass/src/mde_compass/catalog/slots.yaml` (grep: none); the only device slot is `devices.profile` (`slots.yaml:1373`, options phones, phones_tablets, low_end). BB `works` text: "On iPhone each place keeps the page that was open in it; on Android the back gesture leads ..." (SEEN); "Phone: iPhone" or "Phone: Android" in the mail rule (SEEN).
- Harm: an Android-only app gets the iPhone swipe-back rule on every screen, and a builder may build it.
- Filled by: Compass, assume and show: default "both", one line in the approval page. Ask only when the user names one platform.
- Simplest fix: add values `ios`, `android`, `both` to the devices slot (or a new one), default `both`. Spec then writes only the rules for the chosen platforms.
- Cost: 0 questions by default; 1 tap otherwise. 0 model calls.
- My decision: WORTH IT. It saves text and avoids wrong behaviour.

### G-3406 · Tablets and large phones get no layout

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps where the user picks phones and tablets | FIXED | M | SEEN |

- Missing: one layout size only.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/screen_layouts/system.jinja:37` ("The first view is a phone of 360 x 800 points"); `agents/compass/src/mde_compass/catalog/slots.yaml:1373` (option `phones_tablets` exists).
- Harm: a tablet shows the phone layout stretched across 1024 points: one long column, the same bottom bar, no side list.
- Filled by: Spec, work out from the Compass answer. If the answer names tablets, add a second layout size class to each screen.
- Simplest fix: one sentence in the layout prompt: "If the app runs on tablets, give each screen a second layout for a wide view, with the same parts in the same order." Layout schema gets an optional `wide` list.
- Cost: about double the layout output for tablet apps only. No questions. Money: a few cents per screen (GUESS).
- My decision: WORTH IT, only for tablet apps. Phone-only apps pay nothing.

### G-3407 · Phone text size is not a rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app (accessibility floor) | FIXED | S | SEEN |

- Missing: a rule that sizes in the look follow the phone's text setting, and that each screen still works at the largest setting.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/ways/system.jinja:22` ("how text grows", about words); BB `looks[0].fonts[].uses[].points` (30 pt, 26 pt, fixed numbers); `harness/skills/large-text-and-dark/skill.md.txt:4-8` (no fixed height around text: good, but no rule for the phone setting).
- Harm (constructed example): a user on the largest setting sees "Send me the code" cut off on SCR-001, because the button has a fixed height and the text grows with no room.
- Filled by: Spec, prompt change in the look step. No question.
- Simplest fix: one sentence in the look prompt: "Each size is a base size; the app scales it with the phone's text setting; the layout must still hold at twice the size." Also add to the EVERYWHERE rules: what a screen does at the largest text.
- Cost: 0 questions, 0 calls. Output words: small.
- My decision: WORTH IT. Most of the layout part already exists in the harness skill; this closes the one gap.

### G-3408 · The accessibility need is optional with an empty default

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | every app (floor), apps for users with special needs (extras) | FIXED | S | SEEN |

- Missing: the floor (contrast, touch size, screen reader, large text) is not a fact the book states for every app. Only the skill does. The question is optional, and the default is empty.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1766-1790` (level may, default empty); records `meta.look_chosen_by: "recommended"` (BB, SEEN): no user choice recorded.
- Harm: an app for older users, asked nothing, gets the recommended look with no check of its extra needs. The floor exists in the skill, so the danger is the extras (for example a talk-to-type path).
- Filled by: Compass, assume and show. Make the floor a default in the book; ask only for the extras.
- Simplest fix: one line in the book: "Accessibility floor: contrast 4.5 to 1 for text; touch targets at least 44 points; every icon has a spoken label; text scales." Keep the question for the extras (see C-3402).
- Cost: 0 questions for the floor. Same for extras.
- My decision: WORTH IT. Cheap and it makes the floor visible in the book, not only in a skill.

### G-3409 · Slow network is asked and then not used

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1, 3 | apps used on weak networks (most mobile apps) | FIXED | S | SEEN |

- Missing: a structured rule for slow or weak connections: when a wait shows, when a retry runs, what a small upload does.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:561-608` (`audience.usage_context`, option `low_network`); no Spec reader of `usage_context` or `low_network` (SEEN by grep); BB prose: "10 seconds is long enough for a weak connection" (SEEN in BB `records.json`).
- Harm (constructed example): on a weak connection the user taps "Send" and sees nothing for a long time, because the rule says only what shows while it loads, not when.
- Filled by: Spec, prompt change in the EVERYWHERE rules. Work out by code: the timeouts come from the harness config, not from the book.
- Simplest fix: add one EVERYWHERE row, "slow connection", that says after how many seconds a wait shows a "still working" line and what a retry does. Pass `usage_context` to the ways call.
- Cost: 0 questions. Output: one row per app. 0 calls extra.
- My decision: WORTH IT.

### G-3410 · Drawn and photo pictures have no size rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with many pictures, lists of pictures, or photos | FIXED | S | SEEN |

- Missing: a size, density or byte limit for pictures in the look and on screens.
- Proof: no size rule in Spec (grep for KB, pixel, 2x, 3x: no hit); BB `looks[0].pictures` (text only); runtime upload resize to 2048 px at `harness/template/runtime/server/services/files.ts:20` (SEEN, so uploads are covered).
- Harm: a list of 60 rows each with a 4000 px photo loads slowly; the screen stutters on a mid phone.
- Filled by: Spec, prompt change. Work out by code: a rule per picture kind (thumbnail, full).
- Simplest fix: one line in the look prompt: "Each picture has a thumbnail size and a full size, both in points, and a byte budget." The harness applies the byte budget through the existing resize.
- Cost: 0 questions. 0 calls.
- My decision: WORTH IT, only for picture-heavy apps. Most apps need a line, not a system.

### G-3411 · One name for one thing is not checked

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with several screens and many nouns | AGENT 5 DECIDES | S | INFERRED |

- Missing: a rule and a check that a concept has one display word on every screen. The `names` record is there but not read by the harness.
- Proof: BB `records.json` `names` (409 rows: `kind`, `name`, `meaning`, SEEN); harness check HR-07/08 `harness/src/checks/house/words.ts:1` (text comes from words, not that one word per concept); no reader of `names` in `harness/src` (grep: no hit).
- Harm: "Box" on SCR-001, "Carton" on SCR-004 and "Package" on the mail rule: each is fine alone, the app reads as three products.
- Filled by: Spec, work out by code: a check that each `names` entry maps to one display word; agent 5 reads the names as the glossary.
- Simplest fix: the words prompt gets the `names` list as a glossary; the harness reads it as a glossary for screen writers.
- Cost: 0 questions, 0 calls. Small code.
- My decision: WORTH IT. It matters for 60 screens and costs little.

### G-3412 · Form of address (aap or tum, du or Sie) is not chosen

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1, 3 | apps in a language with formal and informal address (Hindi, German, French, Spanish, Russian, and more) | FIXED | S | SEEN |

- Missing: no question and no rule for "you".
- Proof: grep of `agents/compass` and `agents/spec` for "formal", "informal", "address": no rule hit; `agents/spec/src/mde_spec_agent/lanes/book/words/system.jinja:3` has "one voice" only.
- Harm: a Hindi app says "आप" on SCR-001 and "तुम" on SCR-006.
- Filled by: Spec, assume and show. Default: polite form for every language that has one; one line in the approval page.
- Simplest fix: one line in the words prompt: "Use one form of address for each language, the polite one unless the Brief says otherwise, and keep it on every screen." See P-3402.
- Cost: 0 questions by default. 0 calls.
- My decision: WORTH IT.

### G-3413 · No start-time target (IDEA)

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps where the first screen is a heavy load | SUGGESTION | S | GUESS |

- Missing: a number for how soon the first screen must show.
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1712-1717` (`constraints.performance`, level may, "Speed and load"); `ways/system.jinja:22` (what stands there while it loads: good, no number).
- Harm: a first screen waits on five server calls before it shows anything.
- Filled by: Spec, assume and show: a default target, for example "first view with placeholders at once".
- Simplest fix: one line in the EVERYWHERE rules. No question.
- Cost: 0. Note: the target is a guess, so it is not a MUST.
- My decision: IDEA. Keep the rule that the first view shows at once; skip the number unless the owner asks.

---

### B-3401 · The 44-point touch check is not called

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (check) | every app with buttons | FIXED | S | SEEN |

- Missing: a production call of the touch-target check. The three numbers differ (48, 44, 56).
- Proof: `harness/src/checks/look-measures.ts:23` (`targetProblems`, default 44); `harness/src/checks/index.ts:26` (export); the only caller is `harness/tests/unit/checks/service.test.ts:133`; `agents/spec/src/mde_spec_agent/lanes/book/screen_layouts/schema.py:33` (default 48).
- Harm: a 40-point icon button passes the build and is hard to tap on a phone. Screen example: the close button on a sheet.
- Filled by: agent 5, a code change in the trial path. Not Spec.
- Simplest fix: call `targetProblems` where the trial measures boxes, and set one number in one place (48 points is the common Material and iOS size; the skill says 44). Not run: DID NOT RUN.
- Cost: 0 questions, 0 calls. Small code.
- My decision: WORTH IT. Pick one number and call the check.

### B-3402 · Two intake rules share the ID B17

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (intake check) | every run that prints the check report | FIXED | S | SEEN |

- Missing: a unique ID for the second rule.
- Proof: `harness/src/intake/checks/content.ts:77` (`item('B17', 'warn', alone, ...)`) and `:78` (`item('B17', 'info', unused, ...)`); the file header lists B13 to B17, B20, B24 to B26 (line 1).
- Harm: a report with two B17 lines cannot be sorted or muted by ID. Small harm.
- Filled by: agent 5, a one-word change in the code (give the second rule its own ID, after checking that the ID is free).
- Simplest fix: rename the second to the next free ID in the list. Not run: DID NOT RUN.
- Cost: none.
- My decision: WORTH IT (small, but a clear bug).

### B-3403 · The right-to-left test misses some language codes

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (intake check) | apps in Pashto, Kurdish, Sindhi, Yiddish, Uyghur, Dhivehi | FIXED | S | SEEN |

- Missing: codes such as `ps`, `ku`, `sd`, `yi`, `ug`, `dv` are not in the list.
- Proof: `harness/src/intake/checks/content.ts:82` (`/^(ar|he|fa|ur)\b/`); the warning at `:100` says "This language is written from right to left. It is not tested."
- Harm: a Pashto app gets no warning. It is also not tested, so it is laid out left to right.
- Filled by: agent 5 (code). Link to G-3401: the direction should come from one table, used by both.
- Simplest fix: move the list to one shared table with G-3401's table.
- Cost: none.
- My decision: WORTH IT. Fold into G-3401's fix.

### B-3404 · Language detection falls back to the previous language for non-Latin text

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | users who type in Arabic, Persian, Urdu, Hebrew or other scripts | FIXED | S | INFERRED |

- Missing: detection that knows only Devanagari and Latin. Other scripts keep the previous language.
- Proof: `agents/compass/src/mde_compass/engine/language.py:3` ("returns en or hi"), `:9` (previous language kept), `:69-81` (`devanagari_share` only; no other script test).
- Harm: a user who types Arabic gets the chat in English (INFERRED from the code path; not run). The app languages then stay English.
- Filled by: Compass, work out by code: one more script test (Unicode block ranges). No model call.
- Simplest fix: add a script check for Arabic, Hebrew and Cyrillic, using the same pattern as Devanagari.
- Cost: 0. Small code.
- My decision: WORTH IT. It is part of G-3402's fix.

---

### P-3401 · Words prompt: plural forms for every count

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app that shows a count | FIXED | S | SEEN |

- Missing: the prompt rule for plural keys (fix for G-3403).
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/words/system.jinja` (no plural rule; SEEN).
- Harm: see G-3403.
- Filled by: Spec, prompt change.
- Simplest fix. Old text, from `words/system.jinja` paragraph 3 (end of the "Keep the meaning" paragraph): "Keep every {placeholder} exactly as it is, in every language." New text: add after it: "A text with a count placeholder ({count}, {n}, {number}) is written once for each plural form of its language, under keys with the suffix .one, .few, .many or .other, as the language needs. The same placeholder stays in every form, and the meaning does not change."
- Cost: about 10 to 20 percent more words for count texts. 0 calls extra.
- My decision: MUST. Matches G-3403.

### P-3402 · Words prompt: one form of address

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps in a language with formal and informal address | FIXED | S | SEEN |

- Missing: the rule (fix for G-3412).
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/words/system.jinja:3`.
- Harm: see G-3412.
- Filled by: Spec, prompt change, with the default taken from G-3412.
- Simplest fix. Old text: "In the first language make them sound like one person who knows these people; then translate them into the other languages." New text: the same sentence, then "Use one form of address for each language, the polite one unless the Brief says otherwise, and keep it on every screen."
- Cost: 0.
- My decision: WORTH IT.

### P-3403 · Look prompt: sizes follow the phone's text setting

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | SEEN |

- Missing: the rule (fix for G-3407).
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/look/system.jinja` (no text-setting rule; SEEN by grep).
- Harm: see G-3407.
- Filled by: Spec, prompt change.
- Simplest fix. Old text: none exists; add a line to the list of what the look decides. New text: "Each size is a base size. The app scales it with the phone's text setting, so the layout must still hold at twice the size, and no text is cut off."
- Cost: 0.
- My decision: WORTH IT.

### P-3404 · Layout prompt: a wide layout when tablets are chosen

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | tablet apps | FIXED | S | SEEN |

- Missing: a second size class (fix for G-3406).
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/screen_layouts/system.jinja:37`.
- Harm: see G-3406.
- Filled by: Spec, prompt change, reading `devices.profile`.
- Simplest fix. Old text: "The first view is a phone of 360 x 800 points; 47 of them at the top and 34 at the foot belong to the phone and count inside ..." (keep). New text: add "If the app runs on tablets, give each screen a wide layout as well, with the same parts in the same order."
- Cost: double layout output for tablet apps only.
- My decision: WORTH IT.

---

### C-3401 · Cut the `draft` copy of each word

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | SEEN |

- Missing: nothing. The field is a copy.
- Proof: BB `words`: 828 of 880 rows have `draft` equal to `text`; MB: 431 of 453. No harness reader of `draft` (grep `.draft` in `harness/src`: only unrelated uses).
- Harm: none on screen. It adds about 30,000 characters to BB's book (about 8,000 tokens for any reader of the file).
- Filled by: Spec: keep `draft` only in the run folder, not in the book.
- Simplest fix: drop `draft` from the book record; keep it in the run's working file when it differs from `text`.
- Cost: saves records size. 0 questions. 0 calls.
- My decision: WORTH IT (cut).

### C-3402 · Reshape the accessibility question

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | every app that goes through the interview | FIXED | S | SEEN |

- Missing: nothing. The question asks for things the floor already gives (large text and clear contrast).
- Proof: `agents/compass/src/mde_compass/catalog/slots.yaml:1766-1815` (options A "Large text and clear contrast", B "Works with a screen reader", C "Speaking instead of typing").
- Harm: the user is asked a question the book answers anyway; time and attention cost.
- Filled by: Compass. Keep the question for C only (speaking instead of typing), which is an extra. Drop A and B from the question, because G-3408 makes them the floor.
- Simplest fix: change the options list to the extras only.
- Cost: removes two options. 0 calls.
- My decision: WORTH IT (cut). Depends on G-3408.

### C-3403 · Drop the fixed safe-area numbers

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | INFERRED |

- Missing: nothing. The runtime handles the safe area.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/screen_layouts/system.jinja:37` (47 at top, 34 at foot); `harness/src/checks/house/imports.ts:28` (`SafeAreaView` in the list of view parts the harness knows).
- Harm: none while the runtime handles insets. A builder who trusts the numbers could place a button at 47 points on an Android phone whose bar is a different height.
- Filled by: Spec, prompt change: say "keep clear of the phone's bars", without numbers.
- Simplest fix: remove the two numbers from the layout prompt; keep the 360 x 800 view for the layout drawing (GUESS: the drawing needs one size).
- Cost: 0. Fewer tokens.
- My decision: WORTH IT (cut, with the drawing size kept).

---

### I-3401 · Preview at two text sizes in the look approval

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 1 | apps that want a check before the build | SUGGESTION | M | GUESS |

- Missing: a visual check of text scale in the approval page.
- Proof: none (idea).
- Harm: the owner sees a look that breaks only at large text, after the build.
- Filled by: Compass, a second page in the approval. Cost: one picture set per look. Money: small.
- Simplest fix: render the chosen look at normal and largest text.
- Cost: time and a render step. 0 questions.
- My decision: IDEA.

### I-3402 · Pseudo-translation test: longer words, mirrored layout

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | every app with more than one language | SUGGESTION | M | GUESS |

- Missing: a test that stretches each text by about 30 percent and mirrors the layout, with no model call.
- Proof: none (idea). The harness has trial code that measures boxes (`harness/src/checks/look-measures.ts`).
- Harm: a German or Hindi text breaks a button in the layout only in the real language.
- Filled by: agent 5, a trial step with no model call.
- Simplest fix: one trial run per screen with stretched text.
- Cost: time in the trial. 0 model calls.
- My decision: IDEA.

### I-3403 · Choose the font by script coverage

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps in scripts other than Latin | SUGGESTION | S | GUESS |

- Missing: the look picks a font without checking that it has the script.
- Proof: BB `looks[0].fonts` (families: Zen Maru Gothic, Zilla Slab, Stardos Stencil, all Latin, SEEN). `harness/src/generators/app/fonts.ts` exists; script coverage not checked (NOT CHECKED).
- Harm: Devanagari or Arabic letters show in a fallback font, which looks wrong.
- Filled by: Spec, work out by code (a list of fonts with their scripts).
- Simplest fix: a table of fonts with their scripts; the look step only picks from those that cover the app's languages.
- Cost: 0 questions.
- My decision: IDEA.

### I-3404 · Measure start time in the trial

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | every app | SUGGESTION | S | GUESS |

- Missing: a start-time number from a trial run.
- Proof: none (idea). G-3413 is the target; this is the way to check it.
- Harm: a heavy first screen goes unnoticed.
- Filled by: agent 5, measure in the trial.
- Simplest fix: record the time to first paint in the trial report.
- Cost: time in the trial. 0 model calls.
- My decision: IDEA.

### I-3405 · Contrast for text on pictures

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | apps with text on photos or drawings | SUGGESTION | M | GUESS |

- Missing: a contrast check for text laid over a picture.
- Proof: `harness/src/generators/app/contrast.ts:16` and `harness/src/compose/parts.ts:89` check colour pairs only (SEEN).
- Harm: white text on a light photo.
- Filled by: agent 5, measure in the trial.
- Simplest fix: a sample of the picture under the text, in the trial.
- Cost: time. 0 model calls.
- My decision: IDEA.

---

## 4. NOT CHECKED

- The harness reader of `character` (tone) and of `names` (one name): not found by grep, not traced further.
- Whether the harness reads `works[].inputs[].limits` (text length limits) and `everywhere` rows: not traced.
- Whether Compass free text is accepted for the language answer (G-3402 GUESS). Not run.
- Keyboard rule "the button stays above the keyboard": not traced in the harness or the layout prompt.
- Reach of offline rules and caching in the harness (rows 21 and 23): the rules exist; I did not trace the reader.
- Text on pictures and contrast of pictures: only colour pairs were checked.
- The words call's portion size (300 words a portion, per the agent 3 notes): not re-checked here.
- Real rendering: no phone, no simulator, no trial. DID NOT RUN any test or build.
- Research: only the accessibility and design jobs were looked at (`agents/research/src/mde_research_agent/data/jobs/design.yaml:2,9,13,41-51`). Research content quality not checked here.
- Records for a Spanish, German or Arabic app: none exist in the repo. Every finding about a second language is INFERRED.
- Android-specific rules (back gesture, system bars): not checked beyond the prose in the samples.
