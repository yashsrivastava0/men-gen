# Models, pictures and ready assets for the design phase

Read on 2027-01-02. All links were opened that day unless marked "search only" (then only a search summary was seen). Quotes came through a page reader, not by eye: check a sentence again before using it in a dispute. "Estimate" and "my reading" are mine. No key was used and no model was called.

## Which source can do what?

### Takeaway

Meta does nearly everything for little money, pictures included (USD 0.01 each). One Gemini account is a good free second pair of eyes. Experiential Labs' free plan sells de-identified content, so it gets none of our work.

### Cited findings

| Source | Good for | Limit | Price | Our data | Verdict |
| --- | --- | --- | --- | --- | --- |
| **Meta** Spark 1.3, Ember 1.1 | look, drawings, kit, screens; both take pictures ([models](https://dev.meta.ai/docs/models)) | 3,000 requests a minute per team ([pricing](https://dev.meta.ai/docs/pricing)) | Spark 1.25 in / 4.25 out; Ember 0.07 / 0.35 per million tokens (same page) | Not used for training; API has only this "Standard" mode ([modes](https://dev.meta.ai/docs/pricing-rate-limits)). People may review use ([terms 10.3](https://dev.meta.ai/legal/terms-of-service)) | **Main source** |
| **Meta** Muse Image 2 | made-to-order pictures, up to 10 reference pictures | 150 requests a minute | **USD 0.01 a picture** ([pricing](https://dev.meta.ai/docs/pricing)) | As above; we own the output as far as law allows (terms 4.1) | **First choice for made pictures** |
| **Google Gemini, free** | second drawer, screenshot judge | Per project; text-model numbers only in the owner's AI Studio | 0 | Used to improve products; people may read it | **One account, our own test books only** |
| **Anthropic** Haiku 5.5, Sonnet 5.6 | paid judge from another vendor | not checked | 0.10 / 0.50 and 2 / 10 (`config/models.yaml`) | not checked | **Paid fallback** |
| **OpenRouter, free** | a probe | 20 a minute, 50 a day; 1,000 a day after USD 10 of credits ([limits](https://openrouter.ai/docs/api-reference/limits)) | 0 | OpenRouter stores no prompts unless you opt in ([privacy](https://openrouter.ai/docs/guides/privacy/data-collection)); the model's maker may differ | **Not for builds** |
| **Groq, free** | short text | qwen3.8-27b: 10 a minute, 100 a day, 8,000 tokens a minute, per organisation ([limits](https://console.groq.com/docs/rate-limits)) | 0 | Not kept by default; up to 30 days for faults or abuse ([data](https://console.groq.com/docs/your-data)) | **Not for this phase** |
| **Experiential Labs** | gateway to many models | 10 a minute and 1M tokens a day shared, on free core models ([reference](https://platform.experientiallabs.ai/llms.txt)) | list price; Pro from USD 20 a month | **Free plan: stored, de-identified, sold** | **Do not use on the free plan** |
| **Pexels** | photos | 200 an hour, 20,000 a month ([docs](https://www.pexels.com/api/documentation/)) | 0 | search words only | **First for photos** |
| **Pixabay** | photos, drawings, some vectors | 100 in 60 s ([docs](https://pixabay.com/api/docs/)) | 0 | search words only | **Second for photos** |
| **Unsplash** | photos | quota not stated | 0 | search words only | **No** |
| Tavily, Keenable | web search | not checked | | | Not needed here |

### Inferences

- Groq: one picture counts as 2,048 tokens and a request takes at most 3 ([vision](https://console.groq.com/docs/vision)). One screen worker brings 20,000 to 46,000 new tokens (`PHASE-6-REPORT.md:209`), so it does not fit in 8,000 a minute. The page calls its table "Developer", but the [model page](https://console.groq.com/docs/models) gives Developer 1,000 a minute for the same model. So I read the small numbers as the free plan.
- OpenRouter: one screen took 16 to 73 model turns in phase 6. Fifty requests a day is about one or two screens.

### Gaps

- Anthropic's data terms and limits, Tavily and Keenable were not researched.

## What do Google's terms say about several accounts?

### Takeaway

**Do not rotate the four keys.** No sentence names "several accounts", but the terms forbid getting around limits, and that is what rotation is for.

### Cited findings

**The sentence that decides,** [Google APIs Terms, 2(d)](https://developers.google.com/terms), last modified 2021-11-09:

> "Google sets and enforces limits on your use of the APIs (e.g. limiting the number of API requests that you may make or the number of users you may serve), in our sole discretion. You agree to, and will not attempt to circumvent, such limitations documented with each API. If you would like to use any API beyond these limits, you must obtain Google's express consent (and Google may decline such request or condition acceptance on your agreement to additional terms and/or charges for that use)."

- These terms bind Gemini users: "you must accept (1) the Google APIs Terms of Service" and the additional terms ([Gemini terms](https://aistudio.google.com/docs/terms), effective 2026-03-23).
- The limit: "Rate limits are applied per project, not per API key." Days reset at midnight Pacific time ([rate limits](https://aistudio.google.com/docs/rate-limits)).
- Penalty: "Google may suspend access to the APIs by you or your API Client without notice" (Google APIs Terms, 3(a)).
- The Gemini terms themselves have no sentence on several accounts or projects.
- Asked in October 2026 whether friends' free keys may serve one project, the forum answered "We can't provide specific legal guidance on this forum" and pointed to the "API Limitations" section above ([thread](https://discuss.ai.google.dev/t/is-it-allowed-to-use-friends-free-tier-api-keys-for-a-shared-project/190686)). The answerer's role is not shown.

**Free-tier data:** "human reviewers may read, annotate, and process your API input and output", and "Do not submit sensitive, confidential, or personal information to the Unpaid Services." For apps offered to users in the EEA, Switzerland or the UK: "You may use only Paid Services" ([terms](https://aistudio.google.com/docs/terms)).

**Free models** ([pricing](https://aistudio.google.com/docs/pricing)):

| Model | Free | Paid, per million tokens |
| --- | --- | --- |
| Gemini 4 Hydrogen, Helium, 3.8 Flash, 3.6 Flash | yes | 1.50 / 7.50 |
| 3.5 Flash-Lite | yes | 0.30 / 2.50 |
| Gemma 4 | yes | free only |
| Gemini 4 Carbon, 4 Neon, 3.1 Pro | no | 2 to 4 / 12 to 20 |
| **Every picture model** (Nano Banana family) | **no** | 0.0336 to 0.134 for a 1K picture; 0.0168 in batch for some |

### Inferences

- My reading: one account, one project, within its limit, is fine. Switching to the next account when the first is used up is an "attempt to circumvent". That the accounts are separate does not help: one person's one job uses them all. Spreading calls over them from the start has the same purpose.
- Honest ways to get more: turn on billing for one project (Tier 1: a first payment, usually USD 5, same rate-limits page), or ask Google. With billing, content is not used for improvement.
- The harness already reads only `GEMINI_API_KEY` (`src/models/vendors.ts`). Nothing needs to change, and no rotation should be built.

### Gaps

- **Free requests a day for Hydrogen, Helium and 3.8 Flash are not on the public page.** It says they "can be viewed in Google AI Studio". The owner can read them there in a minute.

## What is "Experiential Labs"?

### Takeaway

A real, very young gateway. It works, but it saves nothing on models we already have keys for, and its free plan trades in our content.

### Cited findings

- Legal name: Resolute Labs AI, Inc., Delaware ([terms](https://www.experientiallabs.ai/terms), effective 2026-11-17). Y Combinator, summer 2026; founders Kion Fallah and Silen Naihin; team of two (search only: [Y Combinator](https://www.ycombinator.com/companies/experiential-labs)). Launched 2026-09-05; one user review ([Product Hunt](https://www.producthunt.com/products/experiential-labs)).
- One address, `https://api.experientiallabs.ai/v1`. It speaks OpenAI's Chat, Responses and Images formats and Anthropic's Messages ([reference](https://platform.experientiallabs.ai/llms.txt)). So an adapter would be one entry in `vendors.ts`.
- New accounts need a USD 1 card check before the first call it pays for (same page). "Nothing in these Terms guarantees any free credits" (terms 5.2).
- **Data on the free plan:** it will "sell or license it to third-party businesses, including AI developers and approved data resellers"; "participation is a condition of the free plan and cannot be disabled at the account level"; "De-identified data and datasets may be retained and licensed indefinitely" ([privacy](https://www.experientiallabs.ai/privacy) 13.1, 13.2, 13.6). On paid plans it is opt-in.
- Users may not "use multiple accounts to circumvent usage limits, fees, or enforcement actions" (terms 3).
- Prices seen in its [public list](https://api.experientiallabs.ai/api/models): GPT-6.2 Sol 2 / 10, GPT-6 Luna 0.10 / 0.50, Haiku 5.5 0.10 / 0.50, Muse Wonder 4 / 20.

### Inferences

- Our prompts hold the harness's own craft: blocks, recipes, rules. On the free plan that could be sold on. That rules it out, whatever the price.
- Its only gain is models without a key of our own, such as GPT-6.x. Worth a thought only on a paid plan with zero retention.

### Gaps

- No picture model appeared in the parts of the list I could read, though the service has picture addresses. The count of 313 was not confirmed.
- Whether an account with bought credits and no subscription counts as "free" is not said. Ask founders@experientiallabs.ai.
- The owner can list models and prices without any key. Not tried here, since this machine may not reach that host: `curl -s https://api.experientiallabs.ai/api/models -o explabs-models.json`

### Checked again after the owner's message (2027-01-02)

The owner wants GPT-6 Luna through this gateway, free only. Read on [free models](https://docs.experientiallabs.ai/kb/free-models), the [Luna page](https://platform.experientiallabs.ai/models/gpt-6-luna), [credits](https://docs.experientiallabs.ai/kb/credits-and-billing) and the terms:

- **Limits:** 10 requests a minute, 250,000 input tokens a minute, 1,000,000 tokens a day in and out, shared by the free core models (Luna, DeepSeek V4.1 Flash, Clef). New day at 00:00 UTC, 5:30 in India. Whether cached input counts is not said.
- **It reads pictures**, uses tools and gives structured answers. The thinking level cannot be set.
- **The name `gpt-6-luna:free` is not on these pages.** They call the model `gpt-6-luna` and keep the ending `:free` for promotions; `GET /v1/models` lists the spellings an account may use. A `:free` name is "refused with free_limit_reached after, never charged". The plain name may go on to credits if the switch "Keep going on credits" is on.
- **Cost stands in the answer** as `usage.cost`, in dollars.
- **Could cost by accident:** "Keep going on credits", auto-recharge, the gateway's web search (USD 0.007 a search).
- **The price of free:** storage is on by default, and the terms (7.4) take a "worldwide, royalty-free, perpetual, irrevocable, transferable, and sublicensable license" to what is sent, with the right to sell it without names. It cannot be switched off on the free plan. So only pictures of our own test apps and a short question go there, never our prompts, blocks or a user's idea.
- Unsplash's free level is 1,000 requests an hour ([developers](https://unsplash.com/developers)). Its [terms](https://unsplash.com/api-terms) (6) still demand that pictures load from its addresses, and call anything else "a material breach".

## How good are Meta's models, and what does USD 8 buy?

### Takeaway

Spark draws SVG about as well as models that cost several times more. USD 8 covers three live apps, all their pictures and a better judge, with little left over.

### Cited findings

- Spark 1.3 on Design Arena's SVG board: 1333 in [one copy](https://modelgrep.com/best/svg) (1 January) and 1361 in [another](https://genmagic.co/benchmarks/da-svg) (2 January). The second says gaps of tens of points are noise.
- Ember 1.1 is **not** on that board. It scores 46 on a coding-agent index, against 44 for Meta's dearest model, at about USD 0.08 a task (search only: [Artificial Analysis](https://artificialanalysis.ai/models/muse-ember-1-1)).
- Real spend (`PHASE-6-REPORT.md`): coffee app USD 1.03 for six screens, 0.86 of it on Spark. Parts 0.33, reviewer 0.39 together, look 0.06, a screen 0.007 to 0.033.

### Inferences (estimates)

| Use of USD 8 | USD |
| --- | --- |
| Coffee, gym and plants once (`PHASE-7.md`) | 4.50 |
| A drawing job on Spark for each app, sized like the parts job | 1.00 |
| 20 made pictures an app | 0.60 |
| Pair review, sized like today's reviewer | 1.20 |
| **Left** | **0.70** |

Alternatively: about seven plain six-screen apps, or 800 pictures. There is no room for a second try of all three apps. Free Gemini review on one account would save most of the 1.20.

`settings.yaml` stops Meta at USD 5 in all on one machine, and phase 6 already spent USD 10.16 over two sessions. The owner must say whether USD 8 is new money, and the cap must be raised for it.

### Gaps

- No published score for either model on judging UI pictures. No SVG score for Ember.

## Which models draw SVG well, and which can judge a screenshot?

### Takeaway

Use Spark to draw, with Gemini 4 Hydrogen as free second. Trust any judge only on large differences.

### Cited findings

| Model | SVG score ([board copy](https://genmagic.co/benchmarks/da-svg), 2 January) | List price | Can we use it? |
| --- | --- | --- | --- |
| Gemini 4 Carbon | 1449 | 4 / 20 | paid only |
| GPT-6.1 Sol | 1405 | 2 / 10 | no OpenAI key named |
| **Gemini 4 Hydrogen** | 1376 | **free** or 1.50 / 7.50 | needs a record in `models.yaml` |
| Claude Opus 5.5 | 1365 | 4 / 20 | yes |
| **Muse Spark 1.3** | 1361 | 1.25 / 4.25 | **ready today** |
| Gemini 3.8 Flash | 1335 | free or 1.50 / 7.50 | ready today |
| Claude Sonnet 5.5 | 1334 | 2 / 10 | yes |
| Claude Haiku 5.5 | 1262 | 0.10 / 0.50 | ready today |

- SVG makers for sale: [Recraft](https://www.recraft.ai/docs/api-reference/pricing) up to USD 0.30 a vector picture, turning a picture into vectors 0.01, no free units. Quiver Arrow 2: USD 4 / 20 per million tokens, prepaid (search only: [Vercel](https://vercel.com/ai-gateway/models/arrow-2)).
- Judging pairs of interfaces: Claude 3.5 and GPT-4o agreed with people in about 60% of pairs, slightly above chance when the two were close, and about 90% when they were far apart ([study](https://arxiv.org/html/2510.08783); old models, 30 interfaces).
- On mobile UI ratings, newer models agreed almost perfectly with experts on looks, but overrated function (search only: [paper](https://dl.acm.org/doi/10.1007/978-3-032-30549-7_12)).

### Inferences

- This supports the plan: the judge may reject clear losers, and the owner's 20 pairs decide how far it counts.
- The judge should not be the model that made the screen. Spark makes the look and today also reviews it.

### Gaps

- Sonnet 5.6, Opus 5.6 and Helium have no SVG score yet. The board rates single drawings, not a matching set in one style. Only our own test shows that.

## Where can made pictures come from?

### Takeaway

Muse Image 2, at one cent. No Gemini picture model is free.

### Cited findings

| Service | Price a picture | Transparent ground | Rights |
| --- | --- | --- | --- |
| **Muse Image 2** | 0.01 | **not documented**; gives webp, png, jpeg, up to 4.6 megapixels ([guide](https://dev.meta.ai/docs/muse-image)) | ours (terms 4.1) |
| Gemini 3.1 Flash Lite Image | 0.0336; batch 0.0168 | not checked | Google claims no ownership |
| Cloudflare Workers AI | 10,000 free units a day: about 95 pictures with FLUX.2 klein 4B (estimate) ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)) | not checked | model's licence not checked; needs a new account |
| Recraft | from 0.007; removing the ground 0.01 | by that second step | ours, but not for training AI |

### Inferences

- For a cut-out object, ask for a plain ground in the theme's colour, or remove it afterwards. Test transparency with one picture (USD 0.01) before designing around it.
- Meta's picture address has OpenAI's shape, but the harness has no picture-making adapter yet. That is new work.

### Gaps

- Watermarks on Muse Image pictures: nothing found.

## What may we do with photos?

### Takeaway

Pexels first, Pixabay second, both downloaded and credited. Not Unsplash.

### Cited findings

| | Pexels | Pixabay | Unsplash |
| --- | --- | --- | --- |
| New keys | "currently paused" ([API page](https://www.pexels.com/api/)); the docs still say instant | not checked | not checked |
| Download or link | no rule found | download; "Permanent hotlinking" not allowed; cache searches 24 h ([docs](https://pixabay.com/api/docs/)) | **must** load from its addresses ([terms 6](https://unsplash.com/api-terms)) |
| Credit | prominent link to Pexels; photographer where possible | show the source when showing search results | photographer and Unsplash, at every picture |
| Not allowed | selling or passing on photos unchanged on their own; a similar service ([terms](https://www.pexels.com/terms-of-service/), 2026-10-20) | the same ([terms](https://pixabay.com/service/terms/), 2026-10-20); "Systematic mass downloads" | sharing the key |
| AI | no scraping for machine learning | no scraping for machine learning | AI use only after asking (terms 12) |

### Inferences

- A photo set into a designed screen is not "on its own", so shipping it inside an app looks fine. A shared photo library offered to all users would not.
- Every generated app needs a small "Picture credits" page. The harness already saves a licence record for each picture.
- Only Pexels has an adapter (`src/tools/pictures.ts`). Pixabay needs one, and must be made to skip brands and logos.

## Which ready assets may ship inside generated apps?

### Takeaway

Enough is free and clean. Avoid unDraw. Keep the licence text with each asset.

### Cited findings

| Asset | Licence | Ship it? | Note |
| --- | --- | --- | --- |
| **Lucide** icons | ISC, part MIT ([licence](https://lucide.dev/license)) | **yes** | installed; keep the notice |
| **Phosphor** icons | MIT ([source](https://github.com/phosphor-icons/core)) | **yes** | about 1,250, **with duotone**; a second icon voice for playful families |
| **Fluent emoji** | MIT ([licence](https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE)) | **yes** | keep the notice; styles not confirmed on the page |
| **3dicons** | CC0 ([source](https://github.com/realvjy/3dicons)) | **yes** | 100+ 3D objects, 4 styles, 3 angles; well known, so use rarely |
| **Open Peeps** | CC0 ([site](https://www.openpeeps.com/)) | **yes** | people, SVG and PNG |
| **ambientCG** textures | CC0 ([licence](https://docs.ambientcg.com/license/)) | **yes** | raw files may be included |
| **Kenney** interface sounds | CC0 (search only: [pack](https://kenney.nl/assets/interface-sounds)) | **yes** | 100 sounds |
| **Google Fonts** | mostly OFL 1.1, some Apache 2 ([source](https://github.com/google/fonts)) | **yes** | the harness ships 21 families; licence and notice stand in `fonts/catalogue.json` |
| Hero Patterns | CC BY 4.0 ([site](https://heropatterns.com/)) | with credit | easier to draw our own |
| **LottieFiles**, public files | Lottie Simple License ([text](https://lottiefiles.com/page/license)) | **single files, yes** | licence goes along, changes stay under it; no right to "compile Files from LottieFiles to replicate or develop a similar or competing service" |
| **unDraw** | own ([licence](https://undraw.co/license)) | **no** | no packs, no automated download, no AI use, no similar service |
| Humaaans | sources disagree (search only) | **no**, until read | |

### Inferences

- Do not build a searchable Lottie library into the harness: that comes near "compile". A few chosen files, or better our own motion in code, is safe.
- Grain, patterns and gradients: make them in code. No licence, and they take the theme's colours.
- The 21 fonts have display faces (Big Shoulders, Stardos Stencil, Young Serif) and only Space Grotesk marked for figures. Add one or two more with even-width numbers.

### Gaps

- Kenney's and Google Fonts' own help pages did not open.

## Who should do what?

### Takeaway

Spark for taste, Ember for volume, free Gemini on one account as the outside eye, one-cent pictures where no photo fits.

### Inferences (my proposal)

| Job | First | Fallback | Why |
| --- | --- | --- | --- |
| Blocks, families, recipes | the coding session, by hand, once | none | the taste lives here; no harness money |
| Art direction | Spark | Gemini 4 Hydrogen (test books), Sonnet 5.6 | about USD 0.06 an app |
| Drawing SVG objects | Spark, one job an app, whole set at once | Hydrogen (test books), Sonnet 5.6 | close to the best, adapter ready |
| Signature parts and first example screen | Spark | Sonnet 5.6 | every later screen copies them |
| Other screens | Ember | Spark after two failures | 1 to 3 cents a screen |
| Judging screenshots | Gemini 3.8 Flash or Hydrogen, **one** free account, test books only | Haiku 5.5, then Sonnet 5.6 | another vendor than the maker |
| Faults | as today (Spark) | as today | works |
| Real users' apps | paid models only | | free Gemini content may be read by people |
| Photos | Pexels | Pixabay | |
| Made pictures | Muse Image 2 | Gemini Flash Lite Image, paid | USD 0.01 |
| Icons | Lucide | Phosphor duotone, by family | |

**Before step 5, a small drawing test:** the same 12 objects from Spark, Hydrogen and Ember, put side by side for the owner. Estimate: under USD 0.50.

### Gaps

- Whether Ember, filling good blocks, is enough for main screens. Only the live test shows it.
