# Cheap models and good design: what the evidence says

Written 2027-01-02, for phase 7. "Sure: high" means a primary source with a fair sample. "Medium" means one study, or a near case (web pages, not phone apps). "Low" means a small test, an anecdote or a maker's own claim.

**How it was read.** Most papers were read through a page reader that answers questions about the text, not line by line. Check a number in its source before quoting it outside. G9 and half of G25 were read directly. "Own sum" marks a calculation made here. Almost all studies are about web pages or Figma designs; G9, G13 and part of G25 are clearly about phone apps.

## 1. What do the products that make good-looking apps do?

### Takeaway
They settle the look before building, keep it in a file that every later step reads, and repair known faults with code. None has published a measured proof that this makes apps more beautiful.

### Cited Findings
- **G1.** In the one large public comparison (10 tools, 4,075 pair votes, 194 experts) Orchids won 67.5% of its pairs, Figma Make 57.1%, Lovable 54.8%, Bolt 48.9%, v0 41.2%, Replit 38.9%. The authors link winning to layout planning, chosen pictures, distinct type and few broken states, and losing to generic templates and repeated card grids. That is their guess, not a test. Websites, 2025. [UI-Bench](https://arxiv.org/html/2508.20410). Sure: medium for the ranking, low for the reasons.
- **G2.** Lovable asks what impression the app should give, and until there is an answer builds only the parts that do not depend on the look. It lists 20 named styles. [Lovable docs](https://docs.lovable.dev/features/design-guidance.md). No numbers on effect. Sure: high that it does this.
- **G3.** v0 moved work out of the model: hand-picked code examples in a read-only folder, code that swaps a missing icon for the nearest real one, automatic fixers. Vercel reports a "double-digit" rise in pages that work. It says nothing about beauty. [Vercel](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent). Sure: medium (maker's claim).
- **G4.** Google Stitch keeps the design rules in one file, DESIGN.md, with the reason for each rule, and opened the format in April 2026. The post gives no numbers. [Google](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/). Magic Patterns merged "presets" and "libraries" into one design system ([post](https://www.magicpatterns.com/blog/introducing-design-systems)). Replit's canvas makes several versions of a frame to choose from ([docs](https://docs.replit.com/build/design-with-canvas)). The last two were seen in search results only. Sure: medium.
- **G5.** Google's published system for made-to-order pages uses a prompt of about 3,000 words plus nine clean-up steps in code. The full prompt beat a minimal one only modestly; the model mattered more (Gemini 2.5 Flash 0% broken pages, 2.0 Flash-Lite up to 60%). [Generative UI](https://arxiv.org/html/2604.09577). Sure: medium.

### Inferences
- The proposal follows what the market does. That makes it sensible, not proven.

### Gaps
- No trustworthy published prompt or design engineering post was found for Rork, Vibecode or a0.dev, the three nearest to Mobigen. Onlook was not looked up; Claude Design was seen only in news. "Leaked" prompts were not used: their origin cannot be checked.

## 2. Blocks against free code, and how to keep variety

### Takeaway
Ready pieces clearly help cheap models produce *working* screens. Nobody has shown they produce more *beautiful* ones. Variety comes back when code, not the model, chooses what must differ.

### Cited Findings
- **G6.** The best evidence for blocks with a cheap model: Sanity had Claude Haiku build with its design system, 30 runs for each setup. Clean builds went from 3% (old library) to 47% (new library with structured documentation) to 70% (plus ready code pieces called "chunks"). With automatic correction rules on top it was 50%: more help is not always better. Measured: builds, not beauty. The page names the Haiku version inconsistently. [Sanity](https://sanity.io/engineering/design-system-evals). Sure: medium.
- **G7.** Even with a good parts library, models drift from it. In 280 runs by 14 models, agents used the same part as the human 61% of the time, another library part 15%, and drew their own 7%. [21st.dev](https://21st.dev/benchmarks/design-system) (a company that sells UI parts). Sure: medium.
- **G8.** Models are appropriate but alike. Across 15 models, range (how different one model's two designs for two products are) was 0.58 against 0.90 for designers; originality 0.59 against 0.76. **Muse Spark 1.3, the harness's "strong" model today, was 11th of 15 in originality (0.568) and 12th in range (0.565). Gemini 3.8 Flash was 4th (0.637) and 2nd (0.628)**, at about USD 0.12 a page against 0.08. Web pages; the authors work for Kombai, which sells a design tool. [Design Creativity Bench](https://arxiv.org/html/2610.11539). Sure: medium.
- **G9.** More examples helped, not fewer. With phone screens as examples, 7 beat both 1 and 3 on visual appeal (p = .002 and .022), overall satisfaction and "looks like a complete app". 3 against 1 made no clear difference to appeal. GPT-4o, about 100 crowd raters. Copying and sameness were **not** measured. [Kolthoff and others](https://arxiv.org/pdf/2412.11328). Sure: medium.
- **G10.** Letting code draw the differences works. One method collects the features that vary in real pages and draws a combination by chance; the model only carries it out. Variety in pictures rose from 2.45 to 4.12 with GPT-5.5 and from 3.15 to 4.08 with the cheaper Kimi K2.6 (1 means all ten alike, 10 all different). Whether the pages were better was not measured. [Mine, Sample, Render](https://arxiv.org/html/2610.21185). Sure: medium for variety, none for quality.
- **G11.** Asking a model for five answers with their probabilities also widens its choices, but large models gain about 1.5 to 2 times more than small ones. Tested on text, not design. [Verbalized Sampling](https://arxiv.org/html/2510.01171v2). Sure: medium.
- **G12.** The harness's present variety check can be passed by a change of paint. A new look must differ in 3 of 7 things; fonts, colour and motion names are three of the seven. Hero form, row form and page skeleton are not among them. Source: `harness/src/checks/look-variety.ts` and `look_axes_min: 3` in `harness/config/settings.yaml`. Sure: high (read in the code).

### Inferences
- **A block should fix the craft and leave the idea open.** Spacing, states, motion and contrast inside; picture, proportion, order and the signature part outside.
- **Code should hand each worker only the three to six blocks its screen needs.** Thirty blocks with three variants are some 90 choices.
- Ask the strong model, not the cheap one, for the unusual choice (G11), and let code record and enforce it (G10).
- One example is a weak setting in G9, and the harness has already seen workers copy its example app (PHASE-7, cause 2). Two or three that differ in *structure* are the better first guess. Test it.

### Gaps
- **At how many examples does a cheap model only copy?** No study of this for screens was found.
- No study compares blocks with free code for beauty, or measures whether a parts library makes apps look alike. Style mixing, signature parts and a memory of earlier apps are untested.

## 3. Consistency over 20 to 60 screens

### Takeaway
Colours hold when they come from tokens. What drifts is the frame of the page: headers, bars and sizes that each worker writes again. Share those in code.

### Cited Findings
- **G13.** In 29 real phone apps rebuilt by six models (5 to 21 screens each, 309 in all), every app could be built, but the best model reached only 2.99 of 5 for looking right, and Claude Haiku 4.5 2.37. Use of the right colours was good for all (0.74 to 0.85). The gap sat mostly in consistency between pages, because models wrote the navigation again on each page. [Looks Right, Works Right](https://arxiv.org/html/2607.28645v2). Sure: medium; it copies given designs, it does not invent them.
- **G14.** Models can also simply ignore a design system. In Figma tasks Claude Opus 5.5 looked at the supplied system in every run; GLM-5.3 Flash, Qwen 3.8 Max and Fable 5.1 in 14 to 29% of runs. Common faults: too much empty space (70% of runs), values that do not match (68%), uneven spacing (65%), overlap (55%), cut-off content (54%). [FigmaEval](https://arxiv.org/html/2611.32321). Sure: medium.

### Inferences
- The harness already owns the header and the way back (`screen.txt`), which is the fix G13 suggests. The same should hold for the action bar, section titles, row forms, form groups, and the empty, error and loading views.
- Put the rules and chosen blocks *into* the worker's task. Do not rely on it to open a file (G14).
- Check the whole app on one sheet early, after about six screens, not first after ten.

### Gaps
- No test was found of an anchor picture, a contact sheet or a screen plan, and none of any app over 21 screens. The 60-screen goal is beyond all published evidence.

## 4. Automatic judging

### Takeaway
Models see large differences and are near a coin toss on small ones. Designers also disagree with each other. Let the judge find clear gaps, let code measure, and leave fine taste to the owner.

### Cited Findings
- **G15.** Against 500 crowd raters, GPT-4o and Claude 3.5 chose the better of two screens about 60% of the time overall, slightly above 50% when people saw a small difference, and about 90% when it was large. They were best at "interesting" (75 to 78%) and no better than chance at "ease of use" (47 to 51%). [MLLM as a UI Judge](https://arxiv.org/html/2510.08783v1). Sure: medium (older models, 30 screens).
- **G16.** Designers themselves agree only moderately. Twenty of them judged the same 600 pairs: two designers chose the same side 62% of the time. AI judges matched a given designer 54 to 58%. Eight of his own examples raised GPT-5 only from 57.7 to 58.9%. Designers split on density, tone, and **pictures and gradients against plain usefulness**. They agreed most on forms (72%). [DesignPref](https://arxiv.org/html/2511.20513v1). Sure: high.
- **G17.** Pairs beat marks. On 654 pairs of working web apps, comparing pairs gave about 8% higher agreement with people than marking each alone. Best models 70%, Gemini 2.5 Flash-Lite 63%, Gemma 27B 60%, human experts 85%. Seeing picture and code was far better than the picture alone (70% against 59% for Claude Sonnet 4). [WebDevJudge](https://arxiv.org/html/2510.18560v2). Sure: high for pairs.
- **G18.** A detailed question list helps in some tests. With designers, agreement rose from 65.6% (one overall verdict) to 71.2% (six questions) to 76.6% (22 questions) ([FigmaEval](https://arxiv.org/html/2611.32321)). Another team saw 48.5% against 69.5% ([Amazon](https://arxiv.org/html/2604.05839)). G17 saw almost no gain from guidance when comparing pairs. Sure: medium; the sources disagree.
- **G19.** Order bias is real in cheap models and small in the best. Six open models gave the same verdict after the two pictures were swapped only 28 to 93% of the time, and none reached 55% agreement with designers on graphic design ([TASTE](https://arxiv.org/html/2605.20731)). Claude Opus 5.5 changed its mind in 1 of 175 comparisons, but on an easier question: which is closer to a given original ([Screen2Bench](https://arxiv.org/html/2611.39246)). Sure: high.
- **G20.** Thinking longer does not improve taste. Reasoning models had no clear advantage ([AesEval](https://arxiv.org/html/2603.01083)); in another test step-by-step reasoning *lowered* picture judging by 6 to 34 points, because a fluent answer outweighed what the model saw ([Seen but Overruled](https://arxiv.org/html/2612.03224)). Sure: medium.
- **G21.** Marks from different judges do not match. Three AI judges scoring 20 game screens agreed practically not at all (0.02, where 1 is full agreement). [GameUIAgent](https://arxiv.org/html/2603.14724). Sure: medium; small sample.
- **G22.** Models may favour their own family: shown for picture captions, not for screens ([paper](https://arxiv.org/pdf/2604.11589)). Seen in search results only; other work doubts it. Sure: low.
- **G23.** One round of improvement gives most of the gain. With a picture critic, Haiku 4.5 rose 3.6% after one round and 5.7% after three; keeping the best version gave 9.8%, at roughly ten times the tokens. The critic and judge were AI, so the real gain is likely smaller. [Amazon](https://arxiv.org/html/2604.05839). Sure: medium.
- **G24.** More rounds can do harm. Without a fixed list of questions, GPT-5.4 was worse than its own first draft in 10 of 15 rounds, and 11 to 21% of runs had a sudden collapse. [RubSE](https://arxiv.org/html/2608.24138). At Anthropic scores levelled off and the author sometimes preferred a middle version ([post](https://www.anthropic.com/engineering/harness-design-long-running-apps), an anecdote). Sure: medium.
- **G25.** Measures explain part of taste. Formulas for clutter, colour variety, symmetry and grid explained up to 49% of the differences in ratings of web pages, but only up to 32% for iPhone apps, even with the app's category known (Miniukovich and De Angeli 2015, [abstract](https://iris.unitn.it/handle/11572/116796), seen in search results only). In a test of 30 websites with 40 people, complexity went with *lower* first-glance ratings (r = −.34) and symmetry with higher (about .25); medium colourfulness did best, high worst ([Schmidt and Wolff](https://epub.uni-regensburg.de/43558/1/%5B21966826%20-%20i-com%5D%20The%20Influence%20of%20User%20Interface%20Attributes%20on%20Aesthetics%20%281%29.pdf)). Sure: medium.

### Inferences
- **How many pairs must the owner rank?** Own sum: with 20 pairs the judge must match him on 15 to be clearly better than a coin, and a judge that is truly right 70% of the time would pass that test only 42% of the time. With 50 test pairs it passes 86% of the time. Examples of his taste helped judges little (G16), so few are needed for set-up. So **60 pairs**: 10 as examples, 50 never shown to the judge. Show him 10 of them twice: no judge can be expected to agree with him more than he agrees with himself. At the designers' pace in G16 (600 pairs in 90 minutes) this is about a quarter of an hour.
- **Best-of-several with a weak judge buys little.** At 60% accuracy the judge gives about a fifth of what a perfect judge would (own sum: 2 × 0.60 − 1). Use it between *structurally different* drafts of the one anchor screen, where differences are large, not on all screens.
- **Against rewarding decoration:** (a) models notice "interesting" and miss "ease of use" (G15), so never ask only "which looks better"; (b) ask first what can be checked: what leads, is the main action found, is text readable, do pictures show the thing; (c) put **trap pairs** into the calibration: the same screen with added glow, gradient and badges, and a calm good screen against a busy weak one. A judge that prefers the decorated twin is not used; (d) measures are *floors and ceilings*, never a score to push up.
- **Set-up:** both orders, and a changed answer counts as a tie. A judge from another vendor than the builder. Short thinking. Gemini 3.8 Flash is a candidate; no study tested it as a judge of screens.

### Gaps
- No published test of Muse or Gemini 3.x Flash as judges of phone screens.
- No direct test of whether judges reward decoration in interfaces. G15 and G16 only point that way.
- No study judges motion automatically.

## 5. "AI slop": the known marks

### Takeaway
The lists agree with each other, but nearly all are opinion. And some of phase 7's own target pictures come close to them.

### Cited Findings
- **G26.** The only count found: code checked 1,590 new websites for 16 marks. 22% had four or more, 32% two or three. Marks included Inter everywhere, purple, permanent dark mode, gradients everywhere, large coloured glows, capital-letter labels, and equal cards with an icon on top. The list is the author's opinion. No count for each mark, and no proof that people dislike them. [Krebs](https://adriankrebs.ch/blog/design-slop/). Sure: medium for the counts, low for the meaning.
- **G27.** Anthropic's current skill names five default looks of AI: (1) warm cream, strong serif, terracotta; (2) near-black with one bright accent; (3) newspaper style with hairlines and square corners; (4) equal rounded cards, one corner radius, the same soft shadow, gradient washes; (5) small capital labels above every heading. It gives no data. [SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md). Sure: high that it says so; the claim itself is expert opinion.
- **G28.** A designer's list of 60 marks overlaps strongly and cites no data. [Supercharge](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design). Sure: low (opinion).

### Inferences
- **Own look at `today-and-target.jpg`:** today's coffee app is cream, serif and hairlines. The gym target is near-black with a glowing orange-red accent. The plant target is a gradient wash with rounded white cards and soft shadow. The coffee target has a small capital label ("FAVOURITE"). They are much better than today, mostly because a *subject* leads. But "night glow" and "soft daylight" are, as names, close to marks 2 and 4. If the families are described by effect, the harness will make a newer kind of slop.
- The cure seems to be a real subject, not a longer ban list: with the usual fonts banned, Claude moved to the next favourite, Space Grotesk ([Anthropic](https://claude.com/blog/improving-frontend-design-through-skills)).

| Mark on a phone | Put in its place | Evidence |
| --- | --- | --- |
| Equal cards in a stack | One thing leads; row form chosen by content | Opinion, widely shared; G1 names card grids in losing tools |
| Glow, glass or gradient everywhere | One light source with a reason, tied to the subject | Opinion; counted in G26 |
| Cream and serif, or black and neon | A palette taken from a real object of this app | Opinion (G27) |
| The same icon or stand-in picture on each row | A picture of that thing, or a row without pictures | Seen in our own app; G1 links pictures with winning |
| Capital labels above headings; everything slides in | Remove; one movement that explains a change | Opinion |
| Big empty space, cut text, totals that do not match | Code checks | Counted in G14 |

### Gaps
- Nothing measured was found for phone apps.

## 6. Anthropic's frontend-design skill and other design skills

### Takeaway
Useful method, thin proof. The best-supported part is form: clear orders, each "not this" with a "but this". The looks it lists are opinion.

### Cited Findings
- **G29.** Anthropic's post on the skill shows picture pairs and gives no numbers. [Anthropic](https://claude.com/blog/improving-frontend-design-through-skills). Sure: high that proof is missing.
- **G30.** One independent test compared a clearer rewrite of the skill with the original. The rewrite won 8 of 10 with Haiku, 7 of 10 with Sonnet, 6 of 10 with Opus. An AI judged, and the author wrote the test. It compares two versions, not "skill" against "no skill". The changes: orders instead of hints, no contradictions, and "never X, instead Y". [Wetch](https://www.justinwetch.com/blog/improvingclaudefrontend). Sure: low.
- **G31.** The skill's order of work is: plan (4 to 6 named colours, type, layout in words), check the plan against the brief and replace anything generic, build, look at a picture, remove one thing. No data, but Design Theater shows why the picture counts and not the description: about a quarter of what tools said about their design was missing from the result ([paper](https://arxiv.org/html/2607.22928)). Sure: medium.

### Inferences
- Keep the plan step with the strong model. Give cheap workers short orders and ready decisions, not design philosophy.

### Gaps
- No controlled test of the skill on small models was found, and none at all for other popular design skills (impeccable, taste-skill, ui-ux-pro-max).

## 7. Recommendation for each part of the proposal

| Part | Verdict | What and why |
| --- | --- | --- |
| 1. Blocks | **Keep, change** | Best supported (G6), for reliability, not yet for beauty. Start with 8 to 12; code picks three to six for a screen. Free code stays allowed where no block fits. |
| Signature parts | **Keep, strengthen** | Protects variety (G8). Made by the strong model. Count them by skeleton, not by name. |
| 2. Style families | **Change** | Keep as starting data, drop the idea of a family as a finished look. Name a family by how it builds a page (type-led, object-led, figure-led, picture-led, map-led) and let palette and texture come from the subject. Otherwise eight families become eight templates (G26, G27). |
| Category weights | **Drop** | Let the book's own idea lead; code draws the structural choices and rules out those of recent apps (G10). |
| 3. Screen plan and recipes | **Keep, change** | A plan before building fits G13 and the skill's method. Recipes set roles (what leads, what follows), not a fixed order of blocks. Two or three different examples, not one (G9). |
| 4. Motion inside parts | **Keep** | Costs the cheap model nothing. No automatic judge was found for it: the owner looks. |
| 5. Picture chain | **Keep** | Weak but steady evidence (G1). Add: no picture is better than a wrong or repeated one. |
| 6a. Measures by code | **Keep, change** | Floors and ceilings only, never a score (G25). Add overlap, cut text and mismatching totals (G14). |
| 6b. Pair review | **Keep, change** | Right method (G17). Both orders, another vendor's model, checkable questions first, trap pairs, a tie allowed. Use on anchor screens and clear outliers. |
| 6c. One round, best kept | **Keep** | Directly supported (G23, G24). |
| 6d. Whole-app sheet | **Keep** | Untested anywhere, cheap to do. First sheet after six screens. |
| 20 pairs for calibration | **Change** | 60 pairs: 10 as examples, 50 only for testing, 10 of them shown twice. |
| 7. Richer test books | **Keep, change** | Needed. Also test a plain book: if only rich books look good, the harness has learned nothing. |
| Target picture as the pass mark | **Change** | "Target must pass, today must fail" tunes the measures to our own taste in three apps. Add 20 outside screens, calm good ones among them. |
| "A rich surface is expected on main places" | **Drop** | It rewards decoration. Say instead: one clear subject leads; a rich surface is allowed when it carries that subject. |
| Strong model for the first example | **Keep** | Every later screen copies it. Also try **Gemini 3.8 Flash as art director** beside Muse Spark (G8). |
| **Add:** three drafts of the anchor screen | **Add** | Three different skeletons, chosen by judge or owner. Large differences are where a judge is reliable (G15). |
| **Add:** a grey-skeleton variety check | **Add** | Today's check can be passed by new paint (G12). |
| **Add:** an honest experiment | **Add** | Same book and model: today / rules loosened only / plus blocks / plus plan. The owner ranks blind. |
| **Add:** unfamiliar categories | **Add** | At least two, chosen *after* the blocks are frozen, for example a tide table for anglers or a choir's rehearsal book. One should have no natural "product picture". |

## 8. What nobody has shown yet

- That a block library makes cheap models' apps more beautiful, for people, in a blind test.
- How many examples make a cheap model copy instead of compose.
- Any method that holds quality over 20 to 60 screens.
- An AI judge that agrees with a given person on fine taste clearly better than another designer would (62%).
- That "slop" marks lower what users think of a phone app.
- Whether this carries over from web pages to React Native apps.
