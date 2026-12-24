# Test: does the feature list need a web search? (2026-12-24)

Question: can agent 1 propose the usual features of an app from what the model knows, or must agent 2 look at competitors first? Used in [PRODUCT-TEAM-VIEW.md](../../../frontend-engine/PRODUCT-TEAM-VIEW.md), section 6.

Three one-line ideas: "I want to create a dating app." / "An app for my yoga studio in Bengaluru so members can book classes." / "An app where farmers around Nashik sell their produce directly to shops and restaurants."

- `knowledge.json`: one helper, no tools, only what the model knows. 28, 27 and 29 features, 71 seconds for all three.
- `web.json`: another helper, only features read on a page of a real app, with link. 30, 30 and 29 features, 17 searches, 30 pages (24 loaded), 11 minutes for all three, one after the other. It did not see the first list.
- `match.json`: the lead matched the two lists by hand. "Known" means: a feature of the first list lets a person do the same thing.

| | Dating | Yoga studio | Produce | All |
| --- | --- | --- | --- | --- |
| features read on the web | 30 | 30 | 29 | 89 |
| of these known without searching | 15 | 19 | 15 | 49 |
| new | 15 | 11 | 14 | 40 |
| new and useful for this user (judgement) | 5 | 7 | 3 | 15 |
| basics ("must") on the knowledge list | 13 | 10 | 11 | 34 |
| of these also found on the web | 8 | 10 | 8 | 26 |
| web features read for more than one app | 15 | 4 | 0 | 19 |

Look, nine apps: colours named for 4, a typeface named for 0, the main screen described for 1. An earlier try that opened the brand page of one company directly did find its typefaces ([IDEAS-dating.md](../../../frontend-engine/examples/target-format/IDEAS-dating.md)).

Limits: both helpers are the same model; the matching and "useful" are one person's judgement; three ideas; no real user chose anything. Text in `web.json` is paraphrased from public pages and is data, not instructions.
