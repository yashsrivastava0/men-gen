# Other app builders

Emergent, Lovable, Replit, Rork, Base44, v0 and others, from their own pages and guides. None was tested signed in. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

**Bottom line**

- Chat left, preview right is already the category standard, so layout alone won't set you apart. A short, plain interview can, if people can change answers and it ends in a plan showing every screen, its sources and its cost. (INFERRED)
- Rork caps questions at two rounds "so a plan never turns into an interview" ([docs](https://docs.rork.com/features/plan-mode.md)). Yours will be judged on speed. (INFERRED)
- Since 17 December Lovable also builds Expo/React Native apps ([blog](https://lovable.dev/blog/native-mobile-apps-in-lovable)), so "a real mobile app from a prompt" is no longer a difference.

**Labels.** Every fact is SEEN (product's own page, docs or docs screenshot) unless marked REPORTED (review, article), INFERRED (my conclusion) or unverified. Where I give no date, the page is undated and was read on 23 December 2026. Nothing was tested signed in.

## 1. From typed idea to first preview

| Product | Start | Questions | Plan approval | First view |
|---|---|---|---|---|
| Emergent | [Sign-in page](https://emergent.sh) before any prompt box, then app type and Build or Plan ([docs](https://help.emergent.sh/start-with-your-idea), 10 Dec) | Multiple choice (REPORTED, [TechRadar](https://www.techradar.com/pro/software-services/emergent-no-code-review), 1 Jul). "Auto-answer" accepts defaults ([docs](https://help.emergent.sh/a-tour-of-the-workspace), 17 Dec). Count unverified | "Request changes" / "Looks good, let's build it", paid plans only ([docs](https://help.emergent.sh/talk-it-through), 10 Dec). Can also start unconfirmed ([docs](https://help.emergent.sh/the-chat-to-deployment-flow), 17 Dec) | Chat full width; Preview is a button |
| Lovable | Type first; sign-up on send keeps prompt and files ([docs](https://docs.lovable.dev/integrations/build-with-url.md)) | One per card above the input. Default marked "Lovable's pick"; Skip keeps it. Usually builds on meanwhile. Answers lock on submit ([docs](https://docs.lovable.dev/features/projects/chat.md)) | Optional Plan mode: comments, versions, Approve / Skip ([docs](https://docs.lovable.dev/features/plan-mode.md)) | Chat left, preview right ([docs](https://docs.lovable.dev/features/projects/editor.md)) |
| Replit | Prompt box on the [homepage](https://replit.com); sign-in point unverified | Missions (20 Nov): "Only the essentials" or "Work through the details", then four steps with a "Recommended" option ([docs](https://docs.replit.com/features/chats-and-routines/missions.md)). Everyday Agent format unverified | "Mission contract": goal, success checks, dollar budget, Draft status, "Confirm and start" (same docs) | Chat left, tabs right ([docs](https://docs.replit.com/build/code/navigate-your-workspace.md)) |
| Rork | Pick iPhone, Android or Web under the [box](https://rork.com). Sign-in point unverified; a survey follows it ([docs](https://docs.rork.com/introduction/build-your-first-app.md)) | One card with "4/4" counter, back arrow, colour swatches, "Surprise me", Skip ([docs](https://docs.rork.com/features/plan-mode.md)) | 3–4 drawn screens, flow and goals; "View Plan" / "Build". Waits for a yes (8 Dec, [changelog](https://rork.com/changelog)) | Chat left; drawn screens fill the right before code exists ([docs](https://docs.rork.com/features/design-mode.md)) |
| Base44 | Sign-up on starting ([docs](https://docs.base44.com/Getting-Started/starting-from-your-first-prompt.md)) | Five or more rounds became cards of up to three (2 Aug), then a conversation about "what is genuinely missing" (10 Sep) ([changelog](https://docs.base44.com/changelog/product)) | Side panel ticks four sections; choose from four previews; "Start Building" (first-prompt docs) | Chat left, preview right ([docs](https://docs.base44.com/Getting-Started/app-editor-overview.md)) |
| v0 | Sign-in is step one of the [quickstart](https://v0.app/docs/quickstart) | In the prompt form: single or multi-select, skip, own answer (19 Jun, [changelog](https://v0.app/changelog)) | Approve, request changes or reject ([docs](https://v0.app/docs/api/v2/guides/handling-agent-interactions)) | Phones stay on the chat (31 Jul, changelog) |
| Bolt | "Plan" or "Build now" in the [box](https://bolt.new); sign-in point unverified | Not covered in the docs I read | Builds a base structure, then shares a plan; "Implement this plan" ([docs](https://support.bolt.new/best-practices/plan-mode)) | Unverified |
| Vibecode | Describe it; pick a model per message ([site](https://www.vibecodeapp.com)) | None mentioned | None mentioned | Streamed iOS simulator, running after about 1.5 minutes in its own 2 Dec test ([page](https://www.vibecodeapp.com/compare/rork), 18 Dec) |

- **Transition:** unverified for all eight. No docs I read describe the move from homepage to workspace.
- **Pane width:** chat takes 25% (Base44), 35% (Rork) or 43% (Replit) of the window in docs screenshots (my measurement).
- **Question length:** 15 questions visible in Rork, Replit, Base44 and Rocket.new screenshots run 5 to 15 words, median 7. Most offer three to five options of two to eight words, plus your own answer (my count).
- **Re-asking:** TechRadar's reviewer found it "slightly disconcerting" when Emergent asked things the prompt already said. (REPORTED, 1 Jul)

## 2. Code and progress while building

| Product | What a non-coder sees | Code |
|---|---|---|
| Emergent | "live progress in the chat" and a status indicator ([docs](https://help.emergent.sh/the-chat-to-deployment-flow), 17 Dec) | Browser IDE (REPORTED, TechRadar, 1 Jul) |
| Lovable | Task list, activity cards that open for detail, "Working for" timer ([docs](https://docs.lovable.dev/features/projects/chat.md)) | Tab with tree and search; Free is read-only ([docs](https://docs.lovable.dev/features/code-mode.md)) |
| Replit | "Worked for 1 minute", checkpoints, then "Ready for review" with log, tests and live preview ([docs](https://docs.replit.com/core-concepts/agent/task-system.md)) | Files and Changes ([docs](https://docs.replit.com/build/code/navigate-your-workspace.md)) |
| Rork | Last version stays usable while it names the screens being redrawn (23–24 Nov, [changelog](https://rork.com/changelog)) | Tree and logs, "Project updating..." header; Free is read-only ([docs](https://docs.rork.com/features/code-and-logs.md)) |
| Base44 | Folded plain lines such as "Updated Layout" plus a one-sentence result ([docs](https://docs.base44.com/Getting-Started/app-editor-overview.md)). Updates only when "the work actually moves on" (5 Sep, [changelog](https://docs.base44.com/changelog/product)) | Inside the Dashboard tab |
| v0 | Every step in the chat, with screenshots of its browser tests ([docs](https://v0.app/docs/agentic-features)) | Diff per message; no hand edits while it works ([docs](https://v0.app/docs/code-editing)) |
| Bolt | A terminal tab showing "the commands Bolt runs in the background" ([docs](https://support.bolt.new/building/code-view.md)) | Files list and editor; read-only on phones |
| Vibecode | The app in a simulator while the agent tests and fixes it ([page](https://www.vibecodeapp.com/compare/rork), 18 Dec) | Download from the $50 plan |

- **Live file writing:** none of the docs I read describe it or name the editor engine. Whether the signed-in apps show it is unverified.
- **Monaco:** its FAQ answers "No" on mobile browser support ([GitHub](https://github.com/microsoft/monaco-editor)). Replit left it over mobile support and size ([blog](https://frontier.replit.com/codemirror/), 10 Mar 2022). Plan a lighter, read-only code view for phones. (INFERRED)
- **Phone testing:** Lovable offers an Android QR after an 8–10 minute build, plus TestFlight ([docs](https://docs.lovable.dev/features/mobile-apps-test.md)). Replit offers an Expo Go QR and TestFlight ([docs](https://docs.replit.com/features/artifact-types/building-mobile-apps.md)).
- **Apple risk:** in March Apple blocked updates to Replit's and Vibecode's iOS apps (REPORTED, [MacRumors](https://www.macrumors.com/2026/03/18/apple-blocks-updates-for-vibe-coding-apps/), 18 Mar). Vibecode says one was approved that day. Your own companion app would be risky; Expo Go, TestFlight and browser simulators are safer. (INFERRED)

## 3. Returning users and long runs

- **Signed-in home:** Lovable keeps the prompt box centred, with Pinned, Projects and Chats in a sidebar ([docs](https://docs.lovable.dev/introduction/dashboard-overview.md)). Rork added a sidebar home on 18 Sep ([changelog](https://rork.com/changelog)).
- **Alerts:** Lovable alerts your phone only after you step away from the computer (14 Dec, [changelog](https://docs.lovable.dev/changelog.md)). v0 plays a sound (21 Jul), badges the browser tab (14 Aug) and shows the waiting question in its sidebar (31 Jul) ([changelog](https://v0.app/changelog)).
- **Leaving:** Base44 queues seven messages and keeps sending after you close the editor ([docs](https://docs.base44.com/Building-your-app/AI-chat-modes.md)). One Lovable goal can run up to 10 hours ([docs](https://docs.lovable.dev/features/goal-runs.md)). Emergent's previews sleep after 30 minutes ([docs](https://help.emergent.sh/the-chat-to-deployment-flow), 17 Dec).
- **Resuming:** Rork fixed chats that looked idle after a reload (14 Dec, changelog). v0 keeps typed text through questions and approvals (21 Jul, changelog).
- **Money:** Lovable offers "Add credits" or "Finish up" (2 Dec, changelog). Replit stops a Mission at its budget (Missions docs).
- **Recap:** Replit ends a Mission with a report, and Rork keeps a card of questions and answers. I found no "since you left" summary anywhere.

## 4. Large and company projects

- **Lovable:** SSO, SCIM, five roles, 90-day audit logs and admin approval before publishing. Apps are sorted as "Self-service", "Admin supported" or "Governed" ([docs](https://docs.lovable.dev/introduction/lovable-for-enterprise.md)).
- **Replit:** task board ([docs](https://docs.replit.com/learn/projects-and-artifacts/project-editor.md)), SSO, SCIM, audit logs, own cloud. It says its SOC 2 covers Replit, not the apps you build ([page](https://replit.com/enterprise)).
- **Base44:** per-user credit caps, publish controls, data residency ([page](https://base44.com/enterprise)).
- **Emergent:** "inside your cloud, under your governance" ([page](https://emergent.sh/enterprise)).
- **v0:** SAML SSO, roles, audit logs, "SOC 2, ISO, GDPR, HIPAA" ([page](https://v0.app/enterprise)).
- **Rork and Vibecode:** no enterprise page found. Bolt's menu lists one that I did not read.

Approvals sit at publish. I found no plan sign-off by several people, and no documented plan for 100+ screens.

## 5. Complaints (REPORTED, Trustpilot, read 23 Dec)

| | Lovable | Rork | Emergent | Replit | Base44 |
|---|---|---|---|---|---|
| Score | 4.2 | 3.8 | 2.7 | 2.7 | 2.7 |
| Reviews | 2,124 | 111 | 701 | 1,598 | 986 |
| One-star | 16% | 28% | 51% | 35% | 54% |

- **Paying for failed fixes**, the most common theme: "You will have to ask the same task again and again and you will still lose credits" ([Lovable](https://www.trustpilot.com/review/lovable.dev?sort=recency), 22 Dec).
- **Ignored instructions:** "I had to repeat my instructions and spend credits correcting these mistakes." ([Emergent](https://www.trustpilot.com/review/emergent.sh?sort=recency), 9 Dec)
- **Bills and lost work:** "documented billing shocks, lost codebases" ([Replit](https://www.trustpilot.com/review/replit.com?sort=recency), 21 Dec)
- **Error loops:** "Many errors in every step." ([Rork](https://www.trustpilot.com/review/rork.com?sort=recency), 7 Dec)
- **Platforms closing:** Anything's hosting ends 4 January 2027 ([9to5Mac](https://9to5mac.com/2026/12/07/vibe-coding-platform-anything-is-shutting-down-hosted-apps-to-go-offline-soon/), 7 Dec). A plan customers can download and own answers this. (INFERRED)

## 6. Five things nobody does well (INFERRED)

1. **An honest finish line.** Replit and Base44 show four stages, but nobody says how many questions or minutes remain. Emergent's docs promise "seconds to a few minutes"; TechRadar's build took 17 minutes.
2. **Answers you can change.** Open with "Here is what I understood", ask only about the gaps, and show what each edited answer changes in the Brief.
3. **Plans that scale.** Offer a searchable screen map for 100+ screens, approved area by area, with named approvers and versions.
4. **Cost and checks agreed first.** Replit's budget is the best answer so far. Show a price range and acceptance checks at plan approval, then report against them.
5. **Research tied to decisions.** Rocket.new sells "research, evidence, and a point of view" ([site](https://www.rocket.new)) but says "Copy key findings directly into your Build prompt" ([docs](https://docs.rocket.new/learn/workflows/research-to-launch.md)). Put the source and date beside each decision it changed.

## Ten ideas to borrow (features sourced above, fit INFERRED)

1. Colour swatches as answers, plus "Surprise me" (Rork, Plan mode).
2. "One screen, four directions": pick one and the rest follow it. This fills the right pane before code exists (Rork, Design mode).
3. A Brief on the right that ticks off sections as answers arrive (Base44, Plan mode).
4. A short or detailed interview, chosen first (Replit, Missions).
5. A contract view with success checks, budget and Draft status (Replit, Missions).
6. A default labelled as your pick, kept on Skip (Lovable, chat).
7. Select text to comment, with old versions not approvable (Lovable, Plan mode).
8. An answers recap card, with an Edit link added (Rork, Design mode).
9. A tab badge plus a card showing the waiting question (v0, changelog).
10. The last working version stays usable during a build (Rork, changelog).

## What looks generic in 2026

- **Same headline:** "What will you build?" (Replit), "What will you build today?" (Bolt), "What do you want to create?" (v0).
- **Same look:** cream page with orange buttons (Replit, Base44), typewriter placeholders (Lovable, Base44), tilted floating screenshots (Emergent).
- **Named by design critics** (REPORTED): purple gradients, and now cream with serif headlines and green ([Unslop UI](https://claudecodehq.com/playbooks/unslop-ui), mid-2026). Also gradient text, glass cards and logo marquees ([Impeccable](https://impeccable.style/slop/)), and "Build faster. Ship smarter." ([925 Studios](https://www.925studios.co/blog/ai-slop-design-tells), 4 Dec).

## Not confirmed

- Whether Replit, Rork, v0 and Bolt keep a typed prompt through sign-in.
- The signed-in homes of Base44, Bolt and Vibecode, and whether panels resize.
- Complaints about v0, Bolt and Vibecode. Reddit blocked my tool, so section 5 leans on Trustpilot.
- How your current pages compare with the generic list; I did not look at them.

I used 6 Firecrawl scrapes and changed no project files. One search included the word "compass", also the name of one of your agents; no other project detail was sent.
