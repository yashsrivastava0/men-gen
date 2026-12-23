# Reading notes: waiting, clarifying questions, glass

Seven pages on agent interfaces, paging of questions and Liquid Glass, with what each one can and cannot prove. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

**Load status:** Six of seven pages loaded. Page 5 (PMC) returned a reCAPTCHA "Checking your browser" page, so I have nothing from its article. I did not retry, since the same URL would likely hit the same check. Page 6 loaded but contains only the abstract, with no results.

**Page 1: Practical Interface Patterns For AI Transparency (Part 2), Yocco, May 13, 2026** (https://www.smashingmagazine.com/2026/05/practical-interface-patterns-ai-transparency/)

Recommendations:
- Drop generic waiting text such as "Loading" or "Working." Build status lines from three parts: an action verb, the specific item, and the limit or rule applied. [P1]
- Target voice is active and explanatory: "Here is exactly how I am working to solve your problem." [P1]
- Match tone to risk: friendly for low-stakes tasks, plain and mechanical for high-stakes ones. [P1]
- Patterns named:
  - Living breadcrumb: a subtle status line that cycles through steps, for background tasks. [P1]
  - Dynamic checklist: every planned step shown as complete, in progress, or pending, for high-stakes multi-step work. It needs front-end state driven by back-end step events. [P1]
  - Thinking toggle: an expandable, sanitized view of raw logs for expert users. [P1]
  - Audit trail: a post-task "show work" receipt. [P1]
- Partial success: show each sub-result as succeeded or failed, not one failure banner. [P1]
- When an external service fails, name that service and give the retry time, so the agent does not look incompetent. [P1]

Evidence: author's opinion. The article recommends A/B tests and usability studies but reports no results, sample sizes, or figures. Its "research with these experts" has no sample size. [P1]

Backfire:
- Sanitize thinking-toggle logs, or they can expose internal names or tokens. [P1]
- Dynamic checklists add engineering cost. [P1]
- Users who tune out judge the output alone, and if it looks wrong they redo the work by hand. The audit trail is meant to prevent this. [P1]

**Page 2: Identifying Necessary Transparency Moments (Part 1), Yocco, Apr 7, 2026** (https://www.smashingmagazine.com/2026/04/identifying-necessary-transparency-moments-agentic-ai-part1/)

Recommendations:
- Run a Decision Node Audit with engineers, product, and content people. Map every step, mark each step that depends on a probability or confidence score, write a message for each, and check the result. [P2]
- Impact/risk matrix with a reversibility axis: [P2]
  - Low impact, reversible: auto-execute, with a passive toast or log.
  - High impact, reversible: review, with a notification and review trail.
  - High impact, irreversible: intent preview, a modal or explicit permission.
  - Low impact, irreversible: the table says "Confirm" with a simple undo, using archiving an email as the example. This conflicts with the text, which says low-stakes actions are easy to undo. The matrix needs fixing before use. [P2]
- Message formula: say what the system is comparing and why, tied to the user's goal, not a bare action. The article splits one four-second wait into two messages: checking the user's calendar for open times, then syncing with the provider's schedule to secure the appointment. [P2]
- Avoid vague labels like "Reviewing contracts," and avoid developer strings. [P2]
- Show every event and the screen gets noisy. The case study had 50+ backend events per claim and pruned most of them. [P2]

Evidence: mostly anecdote. The Meridian case (labeled "not real name") gives no completion or trust figures. A "Wait, Why?" protocol observed users asking whether the system was stuck during a four-second static screen in a healthcare scheduling study, but gives no sample size. The claim that the split "reduced" anxiety has no numbers. [P2]

Backfire:
- Intent previews on reversible actions cause alert fatigue. [P2]
- Messages need real engineering hooks. A generic backend "working" status cannot support them. [P2]

**Page 3: Designing For Agentic AI: Practical UX Patterns, Yocco, Feb 11, 2026** (https://www.smashingmagazine.com/2026/02/designing-agentic-ai-practical-ux-patterns/)

Patterns:
- Intent preview (before action): a numbered plan with three choices: proceed, edit, or handle it myself. Required for irreversible, financial, or externally shared actions. [P3]
- Autonomy dial (before action): four levels, from observe and suggest, through plan and propose and act with confirmation, to act autonomously for pre-approved task types with after-the-fact notice. Set per task type. [P3]
- Explainable rationale: a "because you said X, I did Y" structure. [P3]
- Confidence signal: a percentage, a scope statement, and a visual cue. [P3]
- Action audit and undo: a timeline, a status per action, and a stated undo window (e.g., 15 minutes). [P3]
- Escalation pathway: ask a clarifying question, offer options, or hand off to a human. [P3]
- Repair: acknowledge the error, state the correction, and give a route to human support. [P3]
- Rollout: suggest and propose first, then act with confirmation, then autonomy for pre-approved tasks only after data supports it. [P3]

Thresholds, which the author calls "representative benchmarks based on industry standards" with no source given: [P3]
- Intent preview accepted without edit above 85%.
- Override rate above 10% triggers a model review.
- Undo rate above 5% for a task means disable automation for that task.
- Escalation rate of 5 to 15% is healthy.
- Recovery after escalation above 90%.
- Confidence-to-acceptance correlation above 0.8.

Evidence: author's opinion. No studies or sample sizes. [P3]

Backfire:
- Without a dial, one failure makes users abandon the agent instead of turning down its permissions. [P3]
- The article sets a calibration target for confidence scores but does not say what to do when scores miss it. An uncalibrated score misleads. [P3, my inference]

**Page 4: NN/g, "Liquid Glass Is Cracked, and Usability Suffers in iOS 26," Budiu, Oct 10, 2025** (https://www.nngroup.com/articles/liquid-glass/)

Evidence: expert critique of iOS 26 screenshots and interactions. No participants, sample size, or measured results. [P4]

Points:
- Text on images and text on text hurt legibility. Floating controls work only when they stand out from the content behind them. [P4]
- Animation should carry meaning. Decorative motion on buttons and filters distracts. [P4]
- Controls that appear and vanish with context (for example, a Safari forward button) break predictability. [P4]
- Keep touch targets spaced. The article cites 0.4 cm between targets and 1 cm by 1 cm tap areas. [P4]
- Keep labels on back navigation. Removing them causes confusion. [P4]

Backfire: the article is about iOS, not agent workspaces. Applying it to a floating status bar over agent output is my inference, not the page's claim. [P4, my inference]

**Page 5: PMC3355147, one-at-a-time vs all-at-once questions.** Not read. The fetch returned a reCAPTCHA page, so I have no results, numbers, or sample sizes. [P5]

**Page 6: Effects of Pagination on Short Online Surveys, Sedley and Callegaro, 2012** (https://research.google/pubs/effects-of-pagination-on-short-online-surveys/)

- Abstract only. No completion, breakoff, time, or satisfaction figures and no sample size. [P6]
- Design: split-ballot, three versions of a roughly 15-question survey: one question per page, logical groups across several pages, and as few pages as possible. Outcomes measured include breakoff, response time, nonresponse, interitem correlations, and perceived length or difficulty. [P6]
- The abstract's hypotheses are predictions, not results: the fewest-page version should cause more early breakoff, and the most-page version more breakoff mid-survey. [P6]
- The full text is a PDF on a Google storage host. I did not fetch it. Ask if you want it read. [P6]

**Page 7: Ask Before or After? Clarification Timing in Generative AI, UC Berkeley I School, last updated May 8, 2026** (https://www.ischool.berkeley.edu/projects/2025/ask-or-after-clarification-timing-and-user-experience-generative-ai)

- Controlled task study, 30 participants, paired text and image tasks, six tasks, a Likert survey after each task, and semi-structured interviews. Three conditions: no questions, ask first, ask after. [P7]
- Either clarification condition raised trust and reliability over no questions, and also raised cognitive overhead. [P7]
- Timing alone made no significant overall UX difference. The one exception: ask-after gave significantly higher trust on text tasks. [P7]
- The authors say clarification works as a thinking aid, and its benefit grows with task uncertainty and output irreversibility. [P7]
- The abstract does not report the result for the hypothesis that image tasks benefit more. [P7]

Evidence: 30 participants in total. The abstract gives no per-condition counts or effect sizes. It is a student project. [P7]

Backfire: because the extra overhead is real, clarification may cost more than it returns on low-uncertainty, reversible tasks. That is my inference from the abstract's conditions, not the authors' claim. [P7, my inference]

**URLs read:** https://www.smashingmagazine.com/2026/05/practical-interface-patterns-ai-transparency/ ; https://www.smashingmagazine.com/2026/04/identifying-necessary-transparency-moments-agentic-ai-part1/ ; https://www.smashingmagazine.com/2026/02/designing-agentic-ai-practical-ux-patterns/ ; https://www.nngroup.com/articles/liquid-glass/ ; https://research.google/pubs/effects-of-pagination-on-short-online-surveys/ ; https://www.ischool.berkeley.edu/projects/2025/ask-or-after-clarification-timing-and-user-experience-generative-ai . Attempted and blocked: https://pmc.ncbi.nlm.nih.gov/articles/PMC3355147
