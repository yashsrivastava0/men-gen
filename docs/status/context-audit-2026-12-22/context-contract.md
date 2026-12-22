# What each agent must hand over

This page answers one question for good: what is enough context for the code generator, who supplies it, and what must stay free. It is a proposal from the audit, not a schema. The gaps between this page and today's code are in [findings.md](findings.md).

The rule behind all of it: **give every fact, make one approved look decision, leave each screen's layout free.** Facts do not restrict a designer. A missing fact is guessed, and nobody sees the guess.

## 1. One card, today and as it should be

This is the best single explanation of the problem. It uses the real freight interview.

**What the user said** (fact ids are in the freight export): dispatchers assign trucks and drivers (FCT-008), own and hired ones (FCT-057, 075). They see open bookings and truck availability by branch (FCT-034, 035). They see only their own branch (FCT-132). Every change to an assignment is logged (FCT-053). Assigning takes 25 minutes today and should take under 10 (FCT-104). It must be ready on day one (FCT-122). The driver then accepts, reaches, loads, drives and delivers (FCT-036, 037). The dispatcher confirms the delivery photo before the trip closes (FCT-077).

**What the builder receives today** (`SCR-083`, 2,215 tokens): a form called "dispatch assignment: new or edit". Purpose: "Create or change an item of dispatch assignment." Two inputs: `name` and `details`. No trip id. Eleven acceptance lines about errors, offline and double sending. None mentions choosing a truck or a driver.

**What would be enough** (about 430 tokens by the repo's own rule of 3 characters per token). `said` = the user's words, `inferred` = our reading, `ask` = nobody knows yet:

```text
Assign a truck and driver
for         dispatcher, branch manager; web portal                                    [said FCT-063]
            the dispatcher's main task, done many times a day                         [inferred]
success     from 25 minutes to under 10 per load                                      [said FCT-104]
asks first  Which trucks and drivers are free for this load?
opened from Open bookings, Booking dispatch; receives booking_id
loads       the booking: pickup, drop, material, weight, date
            trucks free in my branch, own or hired                                    [said FCT-035, 057]
            their type and capacity; drivers free for that date                       [inferred]
does        assign: creates the trip, records who did it and when                     [said FCT-053]
            the driver is told and must accept                                        [said FCT-070]
            split or merge loads: opens its own screen                                [said FCT-034]
rules       a dispatcher sees only the trips of their own branch                      [said FCT-132]
            driver licence and ID details are not shown here                          [said FCT-132]
goes wrong  someone else took the truck meanwhile; nothing free in this branch;
            the driver does not accept                                                [inferred]
unknown     what makes a truck free (current trip, maintenance, expired papers)?      [ask]
            may a dispatcher use another branch's truck?                              [ask]
            does assigning confirm the booking?                                       [default: yes]
check       a truck cannot be assigned twice for the same time                        [inferred]
yours       layout, components, order of steps, how free trucks are shown
```

It is about a fifth of the size, says far more, and dictates nothing about the look. The behaviour every screen shares (errors, offline, double sending) belongs in one shared file.

**The records behind it**

```text
Trip        booking_id, truck_id, driver_id, branch_id, status, assigned_by, assigned_at
who writes  dispatcher: truck_id, driver_id     server: everything else
moves       assigned > accepted > reached > loaded > in transit > delivered                 driver
            delivered > closed                                                             dispatcher, after confirming the photo
who sees    driver: own trips    dispatcher, branch manager: own branch
            customer: location of trips for own bookings
            operations head, group administrator: all branches                        [inferred from FCT-047]
operation   create trip: accepts booking_id, truck_id, driver_id and nothing else
            refuses: truck busy, driver busy, other branch. Rejects nothing that is not listed
```

## 2. What each agent hands over

| | Compass | Research | Spec | Design step (proposed) |
| --- | --- | --- | --- | --- |
| **Takes in** | The user's words, files and logo | The approved Brief | Brief, Research, dated platform sheets | Spec's intent page, brand, references |
| **Must hand over** | Facts with quotes. Features with a phase. Roles with what they may and may not see. Rules and money as records. Records with real fields. Brand words and files. One list of what is unknown | For each main module: journeys with failure paths, record fields and statuses, local law and formats. Each fact with its source type and "about this kind of app: yes" | Every screen with a card like section 1. API with scope, who writes what, and moves. Navigation tree. Shared parts with owners. Journeys. Dated versions. Open questions | Two or three drawn looks on the same three real screens. The user's choice. `DESIGN.md`, one small theme, a "yours to decide" list |
| **Must never do** | Save a template as the plan. Overwrite an earlier answer. Accept a contradiction | Call a fact verified because the quote exists. Choose a provider. Say how screens look | Invent a status move, a formula or a permission. Drop an approved screen in silence. Describe layout | Fix the layout of each screen. Choose without the user |
| **When it does not know** | List it as a hole with a safe default | Say "not found" | Mark `assumed` or raise a question. For access and money: deny and ask | Say which facts are missing |

## 3. What changes with size

| | About 20 screens | About 60 | About 120 |
| --- | --- | --- | --- |
| Compass | One planning call is enough | Plan per module, all shared facts in each call | Plan per area, then per module. The user reviews about ten risky points, not 185 records |
| Research | One pass | A pass per main module | The same, each stored by module |
| Spec | One look, one navigation tree | Owners for shared parts, journeys tested per feature, screen families | All of that, plus releases, a scope list naming every waiting screen, and regeneration of only what changed |
| Design | One look and one or two example screens | One brand, a variant per app, 3 to 5 example screens per app | The same, plus a consistency check after each batch |
| Builder | One or two workers in sequence | Parallel after foundation and examples | Parallel in batches, with a merge check after each |
| Context per task | Prefix, card, its operations, nearest example | The same | The same. The size of a task must not grow with the app |

Per-task size is a choice (28,000 tokens today), not a measured limit (SCL-09).

## 4. The only questions to add to the interview

One batch about the look, because today it is guessed for every app. Everything else on the missing list is drafted and shown as "we assumed this", not asked.

1. Do you have a logo, colours, a website or photos? (words, link or upload)
2. Which one or two apps do you like, and what about them? Anything to avoid?
3. How should it feel, in your own words?
4. Where and how is it used? (on the road, in sunlight, with gloves, at a desk all day, in short moments)

## 5. Facts that expire

Check these again when they are used. Do not write them into product files as if they were permanent.

| Fact, as read on 2026-12-22 | Check again | Source |
| --- | --- | --- |
| Expo SDK 58 (React Native 0.88) is current. SDK 59 was in beta since 2026-12-16, stable planned for early January 2027 | At every hand-off | [expo.dev/changelog](https://expo.dev/changelog) |
| Google Play: new apps and updates must target API 36 | Yearly, in August | [developer.android.com](https://developer.android.com/google/play/requirements/target-sdk) |
| Apple: uploads need the iOS 27 SDK from April 2027 | Before a store upload | [developer.apple.com](https://developer.apple.com/news/?id=k1mtkt1k) |
| The repo's own platform sheet was checked on 2026-11-14 | Every Expo release | `packages/spec-core/src/mde_spec_core/data/platform/capability_sheet.yaml` |

These rows come from [external.md](external.md). The lead did not open the pages a second time.
