# 10 · Ideas (not recommendations)

## Contents

1. What this file is
2. Structure and the big app
3. Look and feel
4. Data, money and trust
5. Words and language
6. Flow, lists and first screen
7. Tests, cost and the morning test
8. Cuts and small bugs marked IDEA
9. Count

## 1. What this file is

Every item here is at level **IDEA**: speculation, or "could be nice". None is a recommendation. Each one says why it might matter, how to find out, and what it costs. Some are cuts or bugs that the collector marked IDEA; they are listed in section 8 and marked as such.

Nothing here is needed for the first test. Decide after the morning test, and only for items the test shows to matter. The IDs and their notes are in `notes/`.

Kinds of cost used below: **q** = a question to the user or owner, **call** = a model call, **code** = code only, **time** = time in a trial. "None" means none that the notes name.

## 2. Structure and the big app

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-1001 | One file per screen, written by code, with only that screen's parts | cleanest context for one worker | build the per-screen file for one sample by code; check one worker can build the screen from it | code |
| I-1201 | One file per screen instead of two workers per screen | one worker per screen; fewer shared reads | print one file per screen for a sample; count workers and tokens | code, more disk; about 9,000 tokens of repeated start page per worker |
| I-1403 | Split the screen sheet into always-on and read-on-demand parts | smaller first request for big screens | measure one big screen with the split; compare reads and tokens | one file read per screen |
| I-1404 | Token count per screen at intake, with the real tokenizer | a too-big screen is found before the build | write per-screen counts to the intake report for both samples; compare with the /3.5 estimate | code |
| I-3001 | One person with two roles: which screens show | shop owner who is also a customer | a two-role test book; read the sheet it gives | a rule (no call) |
| I-3002 | A short first-run tour | a 60-screen app may need one | user test on a clickable prototype | a screen and a flag |
| I-3003 | A "More" tab for screens cut from the bar | solves B-3002 without a question; but it is a design choice | build one 7-tab app; look at it on a phone | screens count against the limit |
| I-3205 | A time zone per place | two shops show one zone | book with two places; check the times shown | q (multi-place apps only) |
| I-3502 | A data and store page for the owner, built from the book | owner otherwise assembles it by hand | generate the page for one sample | code |
| I-3503 | One admin list screen per approving role | approvers have no list | one generated list per role in a sample | a screen each |
| I-3501 | Offline dry run at 120 screens with a synthetic package | the 120 answer stays a guess without it | copy screens to 120 with new IDs; run the offline sort step with mock calls only | code, about an hour; no money |
| I-1202 | Look memory across books | apps may look alike (GUESS) | count repeats in the look memory file over two books | code |

## 3. Look and feel

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-1002 | Motion presets from a data file, with a short demo for each | the person chooses by looking | show three presets to two people on the approval page | demo content; a few q |
| I-1003 | One picture question in the look batch | the person may have photos or a style | count runs that ask for a picture style without being asked | one q card |
| I-1401 | A sound plan for the look | sound may be wanted later | ask the owner; no test | one line of text |
| I-3101 | A haptic kind per event | consistent touch feedback | list the events and check one haptic per event on a phone | one word per event |
| I-3102 | Dark side designed by the look, not computed | a designed dark set may look better | compare a computed and a designed dark set for one look with two people | one colour pair per role |
| I-3103 | A fixed list of component variants and states | the kit is the same on every screen | build one kit; check that screens use only those | one list in the kit step |
| I-3104 | Empty-state drawings from the character's world | empty states feel part of the app | user look test of three empty states | one drawing each, or text |
| I-3401 | Preview the chosen look at normal and largest text | the look may break only at large text | render the look at both sizes | a render step |
| I-3403 | Choose the font by script coverage | Devanagari or Arabic letters in a fallback font | table of fonts with their scripts; check each app language | code |
| I-3405 | Contrast check for text on pictures | white text on a light photo | sample the picture under the text; measure the contrast | time |
| P-1402 | Remove the motion numbers from the motion skill | the art director may write 120 ms where the book says 100 | diff the skill text with the code defaults | none |

## 4. Data, money and trust

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-2201 | A payment block for in-app payment, only if G-2201 says yes | consistent payment fields | nothing until G-2201 is answered yes in a real run | q (1 to 3 for paying apps) |
| I-3201 | A check that money stays under 2^53 in the generated server | very large sums lose a digit | unit test with a large sum | none |
| I-3202 | Run each rule's worked example as a test | a wrong boundary is found by a user first | generate tests from `rules[].example` for the gym sample; count failures | a test file per app |
| I-3203 | A who-sees-what matrix for Verify | row leaks are found by a tester first | build the matrix for one sample; compare with the records | code |
| I-3204 | A generated test for two writes on the last place | G-3203 has no test | run two parallel writes on the last place | one test per limited thing |
| I-3301 | A data list for the app, derived from the book | one list for build, delete and store labels | count sensitive fields in one sample; see if the list falls out with no question | one derive step |
| I-3302 | Verify checks timed messages and phone asks | catches B-3303 and B-3304 before agent 5 | run Verify on a book with a timed message and a camera ask | code |
| I-3303 | A store review checklist in the Plan | owner sees store risk early | compare the Plan with a hand checklist for one sample | one line per rule |
| I-3304 | "Demo: nothing is charged" on payment screens in the preview | testers do not mistake a demo for a charge | ask two testers to pay in the preview | one line of text |
| I-3305 | The share sheet as the stand-in for contacts and calendar | the app still works and the team sees a path | build one invite screen with the stand-in; read the words | time |

## 5. Words and language

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-3402 | Pseudo-translation test: longer words, mirrored layout | a longer language breaks a button | stretch each text by about 30 percent and mirror the layout | trial time; no call |
| I-2102 | A count line above the list ("14 classes this week") | the count is the first thing a user looks for | ask two users what they read first | one line per list |

## 6. Flow, lists and first screen

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-2001 | A start-screen check in Verify that runs the harness's own start rule | a book can pass Verify and open the wrong first screen | run the harness start rule on a book with a wrong first screen | code |
| I-2002 | Research on sign-in patterns for the start screen | the start screen may look like every AI-built app | run Research once for one sample start screen; compare with a plain one | search credits and one Research run |
| I-2101 | Filters apply at once, no "show" button | fewer taps | two-user phone test; count taps and time | more calls: about one per filter chip (not measured) |
| G-3413 | A start-time target for the first screen (IDEA level) | a first screen that waits on five calls feels slow | time to first paint in a trial, with and without placeholders | none; the target is a guess |
| I-3404 | Measure the start time in the trial | a heavy first screen goes unnoticed | record the time to first paint in the trial report | trial time |

## 7. Tests, cost and the morning test

| ID | Idea | Why it might matter | How to find out | Cost |
|---|---|---|---|---|
| I-1102 | A per-size budget table in the morning test | the owner decides on the spend with a table | one table in `09-morning-test.md` with the Haiku prices | none |
| I-1301 | Use the canary as agent 5's planning step | agent 5 plans a screen in the same five parts the reader uses | run the canary on one screen; compare its outline with a builder's plan | model calls per screen (the canary calls already exist) |
| I-1302 | A cheaper route for the canary | lower cost | the canary already uses `fast`; measure one run | none extra; check quality |
| I-1402 | The check's cost estimate is a formula, not a measured count | the owner may read a guess as a budget | compare the estimate with one measured screen | none |
| G-4003 | Harness cost estimate is 3x to 6x the owner's ceiling (IDEA after the disprover) | a real harness run could exceed the owner's cap | the number is agent 5's guess; a real measurement needs the owner's budget decision | q (owner decision on rule 3) |
| I-1101 | A usage-report key for the search service | usage reports on search | add the free key; check the report | owner action; free tier |
| I-4001 | Print the count of unused lines in the bench summary | the tester may not notice 264 unused lines | bench output shows the number | none |

## 8. Cuts and small bugs marked IDEA

These are not ideas in kind. The collector gave them level IDEA, so they are listed here for completeness.

| ID | Kind | Note | How to find out | Cost |
|---|---|---|---|---|
| B-1104 | bug | a search-only book is not marked in its name, so a partial book can be read as complete | produce a search-only book; check its label | none |
| C-1102 | cut | the old engine path may be dead for packaged exports | ask the owner: are there exports without a package; find the callers | q to the owner |
| C-1302 | cut | canary share below 1.0 for very large apps saves calls and loses coverage | run the canary at two shares on one book; compare misses | owner decides |
| C-2201 | cut | some sheet fields may not be read by the builder | record which sheet fields a worker reads in one run | one agent 5 run on one screen |
| C-3302 | cut | `to_whom` is prose that no reader uses | grep the harness for it; keep it for the Plan | none |
| C-3303 | cut | the messages prompt gets the whole ability sheet every run | count the tokens with the filtered list | none |
| C-3502 | cut | book keys agent 5 does not read | move them to a sidecar file; check no reader | none |

## 9. Count

54 items at level IDEA, sorted by theme above (7 in section 8 are cuts or bugs). Items in sections 2 to 7: 47. Items in section 8: 7. Total: 54. A few IDs appear in more than one note; each is counted once.
