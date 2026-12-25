# Research book

> **STAND-IN: the answers of the model were written by stand-ins, not by the product's own models. It shows what the agent does and what it asks for, not how well the live models write.**

This is a research book: how the best existing apps solve the features, paths and screens of one app. It is written for whoever specifies, checks and builds that app. What it says about other apps is material to improve on, never an order.

**App:** An app for the 14 flats of one house, in which a flat books a time to wash in the shared laundry room.  
**Size:** small; **place:** open; **languages:** en  
**Run:** rrn_standin, stand-in, complete, made on 2026-12-25  
**Work:** 137 searches, 105 pages, 24 pictures, 362 model calls, 460 finds kept, 125 dropped

## How to read it

- [Found K001]: read on a page; the numbers are the finds in the last part.
- [Usual]: well known for this kind of app; no page was found.
- [Our advice, rests on K001, F02]: our own conclusion, and what it rests on.
- [Our package F02]: the user's own package says it, under that number; it is decided.
- Layouts are Seen (read from a picture), Described (from text) or Basic structure (our own thinking, not a picture of any app).

Every line has an address: the number of the sheet, the word in `code` above its list, and its place in that list, for example `S03.states.2`. `why <run folder> <address>` shows the pages and searches behind it. Numbers: F, P, S, L, R are the app's own; X app, K find, Y layout, D look direction, J content, H build hint, E offer, Z not found, Q page.

## Contents

1. Summary (lines: 5)
2. App profiles (apps: 6)
3. Must-have table (features: 36)
4. Feature sheets (sheets: 16)
5. Journey sheets (sheets: 8)
6. Screen sheets (sheets: 12, layout references: 23)
7. The look (directions: 4)
8. Real content (sheets: 7)
9. Build hints (hints: 5)
10. Offers, checks and what was not found (offers: 4, figure checks: 16, answers: 5, not found: 11)
11. Finds (finds: 460)
12. Sources (pages: 105)

## 1. Summary

**The first things to know** `summary`

1. The first screen must answer “When is a machine free, and when is it my turn?” in one look: the flat's next booking as one line, and below it one day with its five slots, both machines and the dryer side by side inside the width of the phone, because a user of CourtReserve calls its calendar hard to navigate on a phone (2026-01-16). [Our advice, rests on S02, F01, F04, K018, K063]
2. A booking may cost three touches (slot, machine, “Book”) and no typing: LaundryShare needs two taps, so our third touch is only for the choice of the machine, and no page for checking the details may follow as in CourtReserve. [Our advice, rests on F02, S03, K021, K053]
3. The moment that needs the most care is a booking that falls away: before the caretaker blocks a machine or closes a day, one question names the number of bookings that are hit, as CourtReserve does, and within 1 minute a message leads each flat to the reason and to “Pick a new time”. [Our advice, rests on F08, F11, F15, K123]
4. BookPoint advises the same limit of 2 upcoming bookings per flat, so what decides is when we say it: S03 shows “You have 2 bookings” in the place of “Book” as soon as it opens, while CourtReserve lets people try and then refuses, in one case with the words “Validation Error”. [Our advice, rests on F03, R03, K110, K095, K102]
5. The paper list can only go when all 14 flats are in the app, so the flat's code and one touch must open the plan with no name, e-mail address or welcome page in between: users of CourtReserve got stuck at a waiver page (2026-05-21) and at a step that asks for an organization (2025-12-05). [Our advice, rests on F06, P01, P06, K066, K199]

## 2. App profiles

### X01 WashWash

**Kind:** rival  
**Why chosen:** It is set up for one building with its number of flats, needs no registration, and neighbours get in with a shared key and then pick their flat. That is the closest thing here to our one code per flat, and its text walks through the steps up to tapping a free slot in the weekly calendar.  
**Pages:** Q001  

**Main screens** `main_screens`

1. The booking screen is a weekly calendar with free slots that can be tapped. [Found K001]
2. Each appliance, such as a tumble dryer, drying room or extra washer, has its own calendar. [Found K002]

**Main path, step by step** `main_path`

1. The "access key" is shared with the neighbours by WhatsApp or link. [Found K003]
2. Each neighbour picks their flat, with no registration and no email, and can book at once. [Found K003]
3. The person taps a free slot in the weekly calendar to book a laundry time. [Found K001]

**Words it uses** `words`

1. The shared key is called "access key" in one place and "project key" in another. [Found K003, K006]
2. The project key is found in the "apartment settings". [Found K006]

**Limits and figures** `limits`

1. Slots go in 30-minute intervals, with a duration from 1 to 12 hours. [Found K001]
2. A maximum number of bookings per week can be set, and the app enforces it. [Found K005]
3. Quiet hours can be set, for example 10 pm to 7 am or weekends only, and the app enforces them. [Found K005]
4. A flat can set an optional 4-digit PIN so that no one else books or cancels its laundry time. [Found K004]

**Features seen** `features`

1. Weekly recurring bookings are possible. [Found K001]
2. Each appliance calendar has its own rules and quiet hours. [Found K002]
3. Someone who lost the key asks a neighbour, who shares it again from the apartment settings by WhatsApp or link. [Found K006]
4. All neighbours use the calendar from the phone, synchronised in real time, without installing an app. [Found K007]

### X02 LaundryShare

**Kind:** rival  
**Why chosen:** It replaces the paper sheet, shows who has the washer or dryer and when, day by day, and promises a booking in two taps. It also lets people book a dryer right after the wash, and it has 7 pictures in the store to study.  
**Category:** Lifestyle  
**Links:** [store page](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>)  
**Pages:** Q002, Q003  

**Main screens** `main_screens`

1. The plan shows day by day who has the washer or dryer and when. [Found K008]
2. Washers, dryers and drying rooms stand side by side in the shared calendar. [Found K009, K018]
3. The home screen has a way to book the next free slot directly. [Found K011]

**Main path, step by step** `main_path`

1. The admin puts up one QR poster or shares an invite code. [Found K020]
2. A neighbour scans the QR poster in the laundry room or enters the invite code, or sets up a new laundry room. [Found K019]
3. The neighbour joins with their own email. [Found K020]
4. The person taps a free time on the calendar; two taps book the machine. [Found K021, K018]

**Look** `look`

1. Times use a 24-hour clock and weeks start on Monday. [Found K023]

**Limits and figures** `limits`

1. The house sets how far ahead people can book, the longest slot and weekly limits. [Found K014]
2. The house can set rest days, for example no laundry on Sundays. [Found K013]
3. Neighbours see a person's name, emoji and bookings, nothing more. [Found K016]

**Features seen** `features`

1. A dryer can be booked for right after the wash. [Found K010]
2. A broken machine can be reported in two taps. [Found K012, K022]
3. The admin can mark a machine out of order, with no penalty for anyone. [Found K012, K022]
4. When a machine is marked out of order, everyone is told. [Found K012]
5. The calendar updates live for everyone. [Found K018]
6. Neighbours can be invited with a link, an invite code or a printable QR poster. [Found K015]
7. No member list has to be kept by hand. [Found K020]
8. A Home Screen widget shows the next wash. [Found K017]

### X03 Wash Flow

**Kind:** rival  
**Why chosen:** It has weekly limits and conflict checks on bookings, tenants join with a code, and admins manage buildings and devices. So it shows the rules and the caretaker's side, which the texts of the simpler laundry calendars hardly mention.  
**Pages:** Q004, Q009  

**Main path, step by step** `main_path`

1. The manager creates the property and adds the machines, which takes about 15 minutes per property. [Found K024, K042]
2. The manager passes the access code to the tenants. [Found K024, K042]
3. Tenants register themselves and join with the code. [Found K024, K025, K043]
4. Tenants then book a free time slot for the washing machine or tumble dryer in the app. [Found K026, K041, K024]

**Limits and figures** `limits`

1. There are weekly limits and a maximum duration per user. [Found K028, K044]
2. Bookings are checked for conflicts automatically and double bookings are prevented. [Found K027, K041]
3. Push reminders arrive in the iOS and Android app even when it is closed; in the browser only while Wash Flow is open. [Found K029]

**Features seen** `features`

1. A push reminder is sent before the laundry slot. [Found K027, K041]
2. Bookings can be single or recurring. [Found K028, K044]
3. Admins manage buildings and devices centrally. [Found K025, K043]

### X04 JoulesCloud

**Kind:** neighbour  
**Why chosen:** It books shared laboratory instruments with one lane per instrument and keeps reservations, maintenance and incidents on a single timeline. Users report problems in two clicks, so a fault and the bookings on that machine are seen together.  
**Pages:** Q005, Q010, Q011, Q012  

**Main screens** `main_screens`

1. The booking screen is a week or day planner with one lane per instrument. [Found K030, K045]
2. The dashboard of the person who runs the facility shows what is broken, what is overdue and where incidents are piling up. [Found K036]

**Main path, step by step** `main_path`

1. The person books by dragging on the instrument's lane. [Found K030, K045]

**Look** `look`

1. Instruments in the planner are grouped by type and colour-coded. [Found K030, K045]
2. Notifications have an unread badge and a notification centre. [Found K037]

**Words it uses** `words`

1. An instrument's statuses are "Enabled", "Maintenance", "Out of service" and "Disabled". [Found K034]

**Limits and figures** `limits`

1. A maximum number of reservations per day per user can be set. [Found K031]
2. Usage quotas can be set per instrument so that one group cannot take all the best slots. [Found K048]
3. Cancellation and modification have a cut-off time before the start. [Found K032]
4. Non-working days and holidays apply to the whole facility. [Found K033, K046]
5. Working hours are set per instrument, and each competency level has its own. [Found K046]

**Features seen** `features`

1. Anyone can report a problem from a booking or their progress page; technicians triage and resolve it. [Found K035]
2. The status history of an instrument gives reasons. [Found K034]
3. Bookings produce email notices and reminders. [Found K047, K049]
4. Users are notified in the app about session decisions, incidents and approvals. [Found K037]
5. Cancelling is made easy so that the slot is freed early for others. [Found K050]

### X05 CourtReserve

**Kind:** neighbour  
**Why chosen:** Players book shared courts in a few taps under their club's rules, see their upcoming reservations at a glance and get notifications for schedule changes and openings. It has a full text and 5 pictures in the store; paying in the app is only one part of it.  
**Category:** Sports  
**Rating:** 2.8 of 5, 376 ratings  
**Links:** [store page](<https://apps.apple.com/us/app/courtreserve/id1392556575?uo=4>), [help](<https://help.courtreserve.com/>)  
**Reviews:** 50 read, from 2026-01-10 to 2026-12-09  
**Pages:** Q006, Q015, Q016, Q017, Q018, Q019, Q020, Q021, Q022, Q023, Q024, Q007, Q013, Q014  

**Main screens** `main_screens`

1. The Home screen has a "My Bookings" section where upcoming reservations are seen at a glance. [Found K055, K038]
2. A scheduler is browsed to find a free day, time and court. [Found K051]
3. The booking confirmation page has the cancellation information and the cancel option at the bottom. [Found K061]

**Main path, step by step** `main_path`

1. Open the app and on the "Home" screen tap "Reservations", then "Book a Court". [Found K051]
2. If prompted, select a "Reservation Type". [Found K051]
3. Browse the scheduler for a free day, time and court, then tap "Reserve". [Found K051]
4. The next screen shows the reservation details, partly filled in, to review and change; the court is preset to the one chosen and can be changed by tapping the field. [Found K053, K052]
5. The finished reservation appears under "My Bookings" on the Home screen. [Found K055]

**Words it uses** `words`

1. A closed time shows "Closed Window." unless the admin's text from the "Notes" field replaces it on the member portal. [Found K056]
2. Outside the allowed cancellation window a disabled option "Cancellation Closed" is shown. [Found K059]
3. Where cancelling is not allowed, a message says so and "Cancel Reservation" is disabled. [Found K060]

**Limits and figures** `limits`

1. The cancellation window is shown as a message, for example "Players can cancel up to 24 hours in advance". [Found K058]

**Features seen** `features`

1. Notifications are sent for schedule changes, waitlists and openings. [Found K039]
2. Admins use the same app to check today's schedule and manage reservations. [Found K040]
3. Extra resources such as ball machines can be added to the same reservation if the player's plan permits. [Found K054]
4. An admin removes a time window with the red trash icon and confirms with "Yes". [Found K057]

**People praise** `praised`

1. Booking a court is easy. (8 of 50 reviews) [Found K069]
2. One can find clubs, games and events nearby, also while travelling. (4 of 50 reviews) [Found K070]
3. Activities, bookings and club information are all followed in one place. (3 of 50 reviews) [Found K071]
4. On arrival one checks in with the app, for example by scanning a QR code. (2 of 50 reviews) [Found K072]
5. The new version of the app is fast. (2 of 50 reviews) [Found K073]

**People hate** `hated`

1. The app often freezes or stays on a blank or logo screen when opened, and reinstalling does not reliably help. (6 of 50 reviews) [Found K062]
2. The app gets stuck on the waiver screen, with no way back or forward. (2 of 50 reviews) [Found K066]
3. Loading and switching between menus is very slow. (2 of 50 reviews) [Found K068]
4. The calendar is hard to navigate on a phone. (1 of 50 reviews) [Found K063]
5. All courts are taken within one second of becoming available, so booking by hand is impossible. (1 of 50 reviews) [Found K064]
6. After a waitlist notification the Save button is hidden on a small phone, so the booking cannot be completed. (1 of 50 reviews) [Found K065]
7. The app keeps logging the user out. (1 of 50 reviews) [Found K067]

### X06 bookpoint

**Kind:** rival  
**Why chosen:** Not chosen at the start: its own pages answered our questions with 21 facts.  
**Links:** [help](<https://bookpoint.app/en/help/share-common-rooms-fairly>)  
**Pages:** Q030, Q048  

**Main screens** `main_screens`

1. A board shows the slots; with "Show who booked" on, members see each other's names on taken slots, and admins always see who booked. [Found K116, K191]

**Main path, step by step** `main_path`

1. When booking, a person sees the resource's "House rules", which hold the reasons for the limits. [Found K117]
2. To give a booking back, the person cancels it with one tap in the app. [Found K115]

**Words it uses** `words`

1. Settings are called "Limits per group", "Book ahead" and "Can be booked until". [Found K109, K112, K114]
2. Other names it uses are "Places per slot", "Show who booked", "House rules" and "Access details". [Found K183, K116, K117, K193]

**Limits and figures** `limits`

1. Limits count per flat when each flat's residents are put in a group and "Limits per group" is on. [Found K109]
2. Advised limit: 2 upcoming bookings per member or flat; once a booking has passed, the next can be made. [Found K110, K188]
3. A cap per calendar week or month can be added, such as 3 washes or 4 hours a week; a booking counts in the week it starts in. [Found K111, K189]
4. Advised booking window for laundry: 7 to 14 days ahead, set per resource with "Book ahead". [Found K112, K187]
5. Advised slot length: 90 minutes for a washer and 60 minutes for a dryer. [Found K185]
6. Opening hours are set to the building's agreed quiet hours, for example 07:00 to 22:00. [Found K186]
7. With "Can be booked until", a slot that has already started can still be booked while enough is left, for example until 30 minutes before its end. [Found K114, K190]

**Features seen** `features`

1. Identical washing machines can be one resource with "Places per slot" 2: two people book the same slot and the third sees it is full. [Found K183]
2. A washer and a dryer are separate resources, so a person can book a wash and then a dry. [Found K184]
3. "Show who booked" under "Settings" can be left off for privacy; then only admins see names. [Found K116]
4. While a machine is out of order, it is closed for booking. [Found K192]
5. "Access details", such as the door code or where the key is, are shown only to people with a confirmed booking, on that day. [Found K193]
6. An admin can always book over the limits, for example for a neighbour without a smartphone. [Found K194]

## 3. Must-have table

"Not seen" never means "not there".
"Perhaps": a fact on the same number of our package speaks of this app; read it before you count the app out.

| Feature | Level | Seen in | Perhaps in | Not seen in | In our app | Finds |
| --- | --- | --- | --- | --- | --- | --- |
| Book a free time | Must have | 5 of 5 (X01, X02, X03, X04, X05) | - | - | there (F02) | K003, K026, K031, K051, K052, K021 |
| Keep to a limit of bookings | Must have | 3 of 5 (X01, X02, X04) | X03, X05: K028, K044, K179, K092, K093, K094 | - | there (F03) | K031, K005, K048, K014 |
| Get in with a shared code | Must have | 3 of 5 (X01, X02, X03) | - | X04, X05 | there (F06) | K024, K003, K042, K019 |
| Hand out the access code | Must have | 3 of 5 (X01, X02, X03) | - | X04, X05 | there (F09) | K006, K024, K015, K042 |
| Be reminded before the slot | Common | 2 of 5 (X03, X04) | X02, X05: K081, K107, K215 | X01 | there (F12) | K027, K041, K047, K049, K029 |
| Cancel my own booking | Common | 2 of 5 (X04, X05) | X01, X03: K004, K178 | X02 | there (F05) | K050, K059, K060 |
| Report a broken machine | Common | 2 of 5 (X02, X04) | - | X01, X03, X05 | there (F10) | K035, K012, K022 |
| Be told when a machine breaks | Common | 2 of 5 (X02, X04) | - | X01, X03, X05 | there (F11) | K012, K037 |
| Repeat a booking every week | Common | 2 of 5 (X01, X03) | - | X02, X04, X05 | missing | K001, K028, K044 |
| Set a cut-off time for cancelling | Common | 2 of 5 (X04, X05) | - | X01, X02, X03 | there (R10) | K032, K059 |
| Set regular days without booking | Common | 2 of 5 (X02, X04) | - | X01, X03, X05 | there (R01) | K033, K046, K013 |
| See the calendar change live | Common | 2 of 5 (X01, X02) | - | X03, X04, X05 | there (R25) | K007, K018 |
| Use it in the browser | Common | 2 of 5 (X01, X03) | - | X02, X04, X05 | missing | K007, K029 |
| Set up a new laundry room | Common | 2 of 5 (X02, X03) | - | X01, X04, X05 | missing | K024, K042, K019 |
| Join yourself without a member list | Common | 2 of 5 (X02, X03) | - | X01, X04, X05 | there (R15) | K024, K020, K042 |
| Set hours and rules per machine | Common | 2 of 5 (X01, X04) | - | X02, X03, X05 | missing | K002, K046, K048 |
| See who has booked when | Special | 1 of 5 (X02) | - | X01, X03, X04, X05 | there (F01) | K008 |
| See my upcoming bookings | Special | 1 of 5 (X05) | - | X01, X02, X03, X04 | there (F04) | K038 |
| Mark a machine out of order | Special | 1 of 5 (X02) | X04: K034, K083, K195 | X01, X03, X05 | there (F08) | K012, K022 |
| Be told when the schedule changes | Special | 1 of 5 (X05) | - | X01, X02, X03, X04 | there (F11) | K039 |
| Close a holiday for everyone | Special | 1 of 5 (X04) | X05: K057 | X01, X02, X03 | there (F15) | K033, K046 |
| Add an extra to the same booking | Special | 1 of 5 (X05) | X01: K002 | X02, X03, X04 | there (F14) | K054 |
| Book the dryer after the wash | Special | 1 of 5 (X02) | X01, X03, X05: K002, K026, K041, K176, K181 | X04 | there (F14) | K010 |
| Be told when a slot opens | Special | 1 of 5 (X05) | - | X01, X02, X03, X04 | later | K039 |
| See why a machine is blocked | Special | 1 of 5 (X04) | - | X01, X02, X03, X05 | later | K034 |
| Manage everyone's bookings as admin | Special | 1 of 5 (X05) | - | X01, X02, X03, X04 | later | K040 |
| Set quiet hours | Special | 1 of 5 (X01) | - | X02, X03, X04, X05 | there (R01) | K002, K005 |
| Set how far ahead to book | Special | 1 of 5 (X02) | - | X01, X03, X04, X05 | there (R07) | K014 |
| Set the longest booking | Special | 1 of 5 (X02) | - | X01, X03, X04, X05 | there (R01) | K014 |
| Keep others from changing my bookings | Special | 1 of 5 (X01) | - | X02, X03, X04, X05 | there (R10) | K004 |
| Pick my flat when joining | Special | 1 of 5 (X01) | - | X02, X03, X04, X05 | there (R15) | K003 |
| Join by scanning a QR poster | Special | 1 of 5 (X02) | - | X01, X03, X04, X05 | missing | K015, K019 |
| See that cancelling is closed | Special | 1 of 5 (X05) | - | X01, X02, X03, X04 | missing | K059, K060 |
| See my next slot in a widget | Special | 1 of 5 (X02) | - | X01, X03, X04, X05 | missing | K017 |
| Change a booking | Special | 1 of 5 (X04) | - | X01, X02, X03, X05 | missing | K032 |
| Get a booking notice by e-mail | Special | 1 of 5 (X04) | - | X01, X02, X03, X05 | missing | K047, K049 |

## 4. Feature sheets

### F01 See who washes when

full sheet; next to F02, F04, S02.

**In short** `in_short`: The first page is one day: at the top a row of 14 days that is pushed sideways, below it the five slots one under the other, and in each slot washing machine 1, washing machine 2 and the dryer side by side, each saying free, blocked or the name of the flat; a touch on a slot opens it on S03. [Our advice, rests on F01, S02, R09, K018, K308, Y01]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The person opens the shared calendar and sees every washer, dryer and drying room side by side, one column per machine. [Found K018, Y01]
2. A sideways strip of days stands above the day; day by day the person sees who has the washer or dryer and when. [Found K008, Y01]
3. Hour labels stand at the left of the day, and each booking is a coloured block in the column of its machine with the name of the holder in it. [Found Y01]
4. A free machine is booked in two taps from there. [Found K018]
5. The calendar updates live for everyone. [Found K018]

**Details** `app_ways.1.details`

1. Neighbours see a person's name, emoji and bookings, “nothing more”. [Found K016]
2. When a laundry room turns on the anonymous mode, other members see a person only as “Neighbor”; admins still see the real names. [Found K164]
3. The page of a slot that somebody else has booked is a short stack at the left edge: the name of the machine, the time with the holder, the status, one button over the full width and a small explanation under it. It also has a waiting list, which our app gets only later. [Found Y05]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The person opens a weekly or a daily planner. [Found K045]
2. Each instrument has its own lane or row; the rows are grouped by type and colour-coded. [Found K030, K045]
3. The week calendar of one instrument, seen on a desktop page: the list of equipment fills the left fifth, to its right stand the header of the instrument, a toolbar and a grid of seven days with the bookings as blocks. [Found Y04]
4. A booking is made by dragging in the planner. [Found K030, K045]

**How X05 CourtReserve does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. At the top the person finds a selector for the place, a line with the month and arrows, and a strip of seven days. [Found Y13]
2. Below the strip stand large cards with the activities of the chosen day, above a floating bar with the places of the app. [Found Y13]

**Details** `app_ways.3.details`

1. A time that is greyed out or has no “Reserve” button cannot be booked (2026-11-12). [Found K137]

**How X01 WashWash does it** `app_ways.4`

**Details** `app_ways.4.details`

1. All neighbours use the calendar of the house from the phone; it is synchronised in real time and needs no installation. [Found K007]
2. A confirmed booking is visible to everyone at once, without waiting and without a confirmation by a property manager. [Found K088]

**How X03 Wash Flow does it** `app_ways.5`

**Details** `app_ways.5.details`

1. The app says that an update is required instead of showing an incomplete schedule (2026-12-06). [Found K177]

**How X06 bookpoint does it** `app_ways.6`

**Details** `app_ways.6.details`

1. A switch “Show who booked” under “Settings” lets neighbours see each other's names on the taken slots; when it is off, only the admins see who booked. [Found K116, K191]

**How it usually goes** `steps`

1. The app opens on the place Plan (S02), at the bottom left, with today; it is also the first thing after getting in (F06). [Our package F01, S02]
2. On top of the plan stands the next booking of the own flat as one line with day, slot, machine and dryer (what a touch on it does: see F04). [Our package F04]
3. Then comes the row of days: today and the 13 days after it, and no other day (a guess). [Our package F01, R07]
4. Each day in the row is a tile with the short name of the day and its number, without a dot or a dash; Sundays and closed days have pale letters. So one sees before touching a day that it has no slot. [Our package S02, R07]
5. Below the row stand the five slots of the day from 7 to 22 o'clock, one below the other (a guess). [Our package F01, R01]
6. In each slot stand washing machine 1, washing machine 2 and the dryer; each says free, blocked or the name of the flat that has it, so that one knows at which door to ring. [Our package F01, R09]
7. A touch on another day in the row shows the slots of that day. [Our package F01]
8. A touch on a slot opens it on S03 with this day and this slot already chosen; there one books (F02). Looking alone changes nothing. [Our package F01, F02]
9. In a slot in which the own flat has no booking the whole line is one area to touch, over the full width and not one area per machine, because the machine is chosen on S03 and the person has one hand free. In a slot with an own booking the fields are touched separately: the own field opens S05, a free field beside it opens S03 for the second machine. [Our advice, rests on F01, F02, S02, APP]
10. Whoever comes back from S03 finds the same day and the same place in the list as before; after a booking the name of the own flat stands at the machine, and the line on top (F04) is new. [Our advice, rests on F01, F02, R25]

**States** `states`

1. First time, Right after getting in: The plan with today is the first thing one sees after getting in; nothing has to be set up first. [Our package F01, S02]
2. Empty, Nothing booked on the day: All five slots stand there as free, with no extra text; each can be touched. [Our package F01]
3. Full, Every machine of the day is taken: Each slot shows the names of the flats and can still be touched to look at it. In the row of days this day looks like any other, and it stays touchable, because one wants to see who has the machines. [Our advice, rests on F01, S02, R09]
4. Loading, The plan opens: The row of days stands there at once and stays; when loading takes longer than 1 second, five empty grey rows take the place of the slots until the plan has loaded. [Our package S02]
5. No internet, No internet: The last loaded plan stays, with “As of 14:05” above it. A slot can be looked at but not booked: the button is grey, and below it stands “You need a connection to …”. When the connection is back, the plan loads again by itself, without a touch (a guess). [Our package F01, R24, APP]
6. Failed, The plan cannot be loaded and nothing is stored: A help page of another app, Noona HQ, describes an error with a “Reload” button; the person checks the internet connection and selects “Reload”. [Found K168]
7. Not allowed, A machine is blocked: The machine stands as “blocked” in every slot that has not ended, on every day, until the caretaker opens it (F08). The other washing machine of the slot can still be booked. [Our package F01, R11]
8. Too late, Today is over: When all slots of today are over or closed, the plan opens on the next day that has a slot one can still book. [Our package F01]
9. Done, Somebody has just booked: The name of the flat appears at the machine within 10 seconds, without a touch (a guess). [Our package F01, R25]
10. Other, The app is too old: Wash Flow (X03) tells the user that an update is required instead of showing an incomplete schedule (2026-12-06). [Found K177]
11. Other, A day without a slot: A Sunday or a day the caretaker has closed has pale letters in the row of days. After a touch one sentence stands in the place of the five slots, for example “No washing on Sundays” or “The laundry room is closed on this day”. [Our advice, rests on S02, R01, F01]

**Rules, limits, figures** `limits`

1. Five slots a day from Monday to Saturday: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock; on Sundays there is none (a guess). [Our package R01]
2. Only today and the 13 days after it can be seen and booked. A free machine can also be booked in a slot that has already begun, until that slot ends (a guess). [Our package R07]
3. A booking, a cancelling or a block made on another phone shows within 10 seconds while the plan is open (a guess). [Our package R25, F01]
4. The bookings of a day are deleted at midnight at the end of that day, and earlier days cannot be looked at (a guess). [Our package R23]
5. There is no view of a whole month and no name or picture of a person in the plan (a guess for the month; that no person is named the user has decided). [Our package F01, R09]
6. One booking page outside our list shows as many days as our plan: a strip of the next 14 days, pushed sideways, each with dots and a label such as “6 left”, “Full” or “Closed” (2026-11-01). [Found K308]
7. Two of our apps show seven days at once: X05 as a strip above the cards of one day, X04 as a grid on a desktop page. [Found Y13, Y04]

**Special cases** `special_cases`

1. The plan stays open over midnight: the old day goes, a new last day comes, and the day that is shown stays, unless it is the one that went; then the next day with a free slot is shown. [Our advice, rests on R23, R07]
2. The plan changes while a finger is on it: the slots keep their places and only the word at the machine changes, so that no touch lands on a wrong slot. [Our advice, rests on F01, R25]
3. A long name of a flat stands on two lines in the column of its machine and is not cut off at the end, because the name tells at which door to ring. [Our advice, rests on R09, Y01, K437]
4. A machine is blocked while somebody looks at the day: the word “blocked” takes the place of “free” or of the flat's name within 10 seconds, and the slot stays where it is. [Our advice, rests on R11, R25, F08]

**What goes wrong** `goes_wrong`

1. A user of X05 writes that the calendar is hard to navigate on a phone, even with its filters (2026-01-16). [Found K063]
2. When a later day does not show in X05, the advice is to close and reopen the app or to refresh the browser; what can be booked also depends on the rules of the club (2026-11-09). [Found K103]

**What the other side sees** `other_side`

1. All flats and the caretaker see the same plan with the same names of flats; names of persons appear nowhere, and nobody learns who has looked at it. [Our package F01, R09]

**Left open by the app's package** `left_open`

1. What stands below the row of days when a Sunday or a closed day is touched: one sentence, and which one, or the five slots in grey? [Our advice, rests on R01, K308]
2. How do the slots of today look that have already ended, and does a touch on them still open S03? [Our advice, rests on K137, R23]
3. What does one see without a connection on a day that was not opened before: are all 14 days loaded together, or does a line say that this day is missing? [Our advice, rests on R24, APP]
4. How does the own flat stand out in the plan from the names of the other flats? [Our advice, rests on R09, Y01]
5. Which signs and colours tell free, taken and blocked apart, so that also somebody who does not see colours well can read them? [Our advice, rests on F01, K440]
6. How long may the name of a flat be, and is a long one put on two lines, written smaller or cut off when three columns stand side by side? [Our advice, rests on R09, Y01]
7. When the five slots do not fit on the screen and the slot from 16 to 19 o'clock is running, does the plan stand at the first slot of the day or at the running one? [Our advice, rests on R01, R07]

**Advice** `advice`

1. Take over from X02 one column per machine and the machines side by side in one slot, because one look then answers which of them is free. Do not take over its hours at the left edge: our day has five fixed slots, so each slot is one row with its time. [Our advice, rests on K018, Y01, F01]
2. Leave out the week planner and the dragging of X04, because our people hold an upright phone with one hand and a basket with the other. X02 needs two taps for the same thing, and a user of X05 already finds a calendar hard to handle on a phone. [Our advice, rests on K018, K030, K063, Y04, APP]
3. Count a day as full when no washing machine is free on it, even when the dryer is, because the dryer is only a tick on the booking of a washing machine. [Our advice, rests on APP, K440]
4. Tell the three states apart by more than colour: free is an empty field with the word “Free”, taken is a filled field with the name of the flat, blocked is a hatched field with the word “blocked”. The own flat is filled in the main colour of the app, all others in one quiet colour. [Our advice, rests on Y01, K440, R11]
5. Let the slots of today that have ended stay in their place, in grey as in X05, and let a touch on them do nothing, because nothing can be booked there and their bookings are deleted only at midnight. [Our advice, rests on K137, R23]
6. Open today at the slot that is running, with the ended ones above it, because a free machine can still be booked in a running slot and the person has about half a minute. [Our advice, rests on R07, APP]
7. Load all 14 days together each time the plan loads, so that every day of the row can be read in the cellar without a signal and “As of 14:05” is true for all of them. [Our advice, rests on R24, APP]
8. Head the columns with short names that people say out loud, as a household laundry app does with “W1” or “Dryer left”: here for example “Machine 1”, “Machine 2” and “Dryer”. [Our advice, rests on K437]
9. Build no anonymous mode as in X02 and no switch “Show who booked” as in X06, because the user wants every flat to see who has booked. [Our advice, rests on K164, K116, K191, R09]
10. Write only the name of the flat, without an emoji or a person's name as in X02, because the flat books and not the person. [Our advice, rests on K016, R09]
11. Let the plan bring itself up to date, as X01 and X02 do, and say its time when it cannot. Nobody should have to close the app to see the true plan, as X05 advises. [Our advice, rests on K007, K103, K018, R25]
12. When the plan cannot load and nothing is stored, show one sentence and a button “Reload” in the place of the slots; when the app is too old, say so in the same place instead of showing a plan with holes. [Our advice, rests on K168, K177]

**Open points** `open_points`

1. What stands in the place of the five slots on a day that has no slot to book, that is on a Sunday and on a day the caretaker has closed: one sentence (which one), or the slots in grey? (for spec)
2. What does one see without a connection on a day of the row that was not opened before: its bookings, because all 14 days are always loaded together, or a line that this day has not been loaded? (for spec)
3. What happens at a touch on a slot of today that has already ended: does S03 open without a button, or does the touch do nothing? (for spec)
4. How is a long flat name shown when washing machine 1, washing machine 2 and the dryer stand side by side and each has a third of the width of the phone: on two lines, smaller, or cut off at the end? (for spec)
5. When the five slots do not fit on the screen and the plan opens on today at 17 o'clock, does it stand at the first slot of the day or at the slot that is running? (for spec)

### F02 Book a time to wash

full sheet; next to F01, F06, F04, F05, F12, F03, F14, S02, S03, S05.

**In short** `in_short`: A touch on a slot in the plan (S02) opens S03 with the day and the slot; a free washing machine is chosen there, or is already chosen when only one is free, and the wide button “Book” at the bottom ends it: three touches, nothing to type, then S05 with the word “Booked”. [Our advice, rests on F02, S03, K021, K052, Y11]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The person sees every washer, dryer and drying room side by side, one column per machine, and what is free. [Found K079, Y20, Y01]
2. The person taps a free time on the calendar. [Found K021]
3. With the second tap the machine is booked: “Two taps, and the machine is yours.” [Found K021]

**Details** `app_ways.1.details`

1. When a slot is taken, one can join a waitlist and gets the slot automatically when it is cancelled. [Found K076, K082]
2. The app gives “a heads-up when a slot opens up soon”. [Found K077]

**How X01 WashWash does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. For the first booking the person opens washwash.app, enters the key of the house and chooses the own flat. [Found K091]
2. The person taps a free slot in the weekly calendar. [Found K001, K091]
3. The person chooses how long the booking lasts. [Found K087]
4. The person confirms. [Found K087]
5. The booking is visible to everyone at once, without waiting and without a confirmation by a property manager. [Found K088]

**Details** `app_ways.2.details`

1. The length of a booking: the German text says 30 minutes to 12 hours, the English text 1 to 12 hours, in steps of 30 minutes; both texts were read on the same day. [Found K087, K001, K226]
2. Quiet hours, for example 22:00 to 7:00 or all of Sunday, cannot be booked at all, and the app also keeps a largest number of bookings per week. [Found K089, K005]

**How X05 CourtReserve does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. On the “Home” screen the player taps “Reservations”, then “Book a Court”, and selects a “Reservation Type” if asked (2026-10-19). [Found K051]
2. The player looks through the scheduler for a free day, time and court and taps “Reserve” (2026-10-19). [Found K051]
3. The next screen shows the details of the booking, some filled in by the app, to be checked and changed before finishing (2026-10-19). [Found K053]
4. The court is preset to the one tapped on the scheduler; a tap on the field chooses a different one (2026-10-19). [Found K052]

**Details** `app_ways.3.details`

1. The summary before booking is a sheet that comes up from the bottom edge over the dimmed page of the place; it sums up the booking and ends in one wide button to reserve. [Found Y11]
2. On the web page the date is chosen with arrows or with the date at the top left, then the button “RESERVE” at the time slot is clicked. [Found K290]
3. A booking against the rules of the club is not hidden: the player can try it, reads a warning message, and the booking is prevented (2026-11-05). [Found K095]

**How X03 Wash Flow does it** `app_ways.4`

**Details** `app_ways.4.details`

1. The app checks each booking for conflicts and prevents double bookings; there are single and recurring bookings, a weekly limit and a longest duration per user. [Found K027, K041, K044, K028]
2. Washers and dryers are both booked as time slots of their own, not the dryer as an addition to the washer. [Found K026, K041, K176]
3. A reservation can repeat, for example “every Thursday at 6 PM” (2026-12-06). [Found K178]

**How it usually goes** `steps`

1. One touches a slot in the plan (S02); the day and the slot are chosen with that touch. [Our package F02, S02]
2. S03 opens with the day and the slot and shows the two washing machines, each free, blocked or with the name of the flat that has it. [Our package F02, S03]
3. The top line of S03 names the slot in the same words as the question on cancelling (F05), for example “Thursday, 13 to 16”, so that one sees at once when the wrong slot was touched. [Our advice, rests on F05, F02, S03]
4. One touches a free washing machine; when only one is free, it is already chosen and this touch falls away. [Our package F02]
5. If wanted, one sets the tick “with dryer” (see F14); the booking works without it. [Our package F02, F14]
6. One touches “Book”; nothing has to be typed. [Our package F02]
7. “Book” is one wide button at the bottom of S03 and books at once, without a second page to check: the day, the slot, the machine and the tick stand right above it. [Our advice, rests on F02, Y11, K053]
8. S05 opens with the word “Booked”. The plan carries the name of the flat in this slot, My bookings (S04) shows the booking, and it counts towards the 2 (F03; a guess for the counting). [Our package F02, S05, R04]

**States** `states`

1. Loading, S03 opens: The day and the slot stand there at once; the two machines stand there too, with the words the plan already knows, and only a changed word is replaced a moment later. [Usual]
2. Other, Both washing machines free: No machine is chosen, because the person chooses one; “Book” stands there in grey and takes the main colour as soon as a machine is touched. [Our advice, rests on F02]
3. Other, One washing machine free: The free machine is already chosen, the other one shows the name of its flat or that it is blocked; one touch on “Book” is enough. [Our package F02]
4. Full, Both washing machines taken or blocked: S03 shows by which flat each machine is taken, or that it is blocked, and has no button “Book”, only the way back to the plan. [Our package F02]
5. Too late, Another flat was faster, one machine is left: “Flat 5 was faster. Washing machine 2 is still free.” stands on the same screen, and the other machine can be chosen there (a guess). [Our package F02, R02]
6. Too late, Another flat was faster, nothing is left: “Flat 5 was faster.” stands above “Nothing is free in this slot”. Both machines show their flats, “Book” is gone, and the way back is “Plan” at the top left. [Our advice, rests on F02, R02, S03]
7. Too late, The slot is over: The button turns into “This slot is over”; a touch leads back to the plan. [Our package F02]
8. Waiting, “Book” was touched, the answer is on its way: The button shows “Booking …” and takes no second touch; the machines and the tick cannot be changed until the answer is there. [Our advice, rests on S03]
9. Failed, The connection breaks off after “Book”: “Not booked yet” stands there with the button “Try again”; the word “Booked” never appears before the booking has really arrived. [Our package F02]
10. No internet, No connection when S03 opens: The machines stand there as they were loaded last, with “As of 14:05” above them; “You need a connection to book” stands in place of “Book”. With the connection back “Book” comes back by itself. [Our advice, rests on S03, R24, APP]
11. Not allowed, The flat already has 2 bookings: “Book” is not there; in its place stand the line “You have 2 bookings. Cancel one, or wait until one is over.” and the button “My bookings” (see F03). [Our package F03, R03]
12. Done, Booked: S05 shows “Booked”; from there one can set the dryer tick (F14) or cancel (F05). [Our package F02, S05]

**Rules, limits, figures** `limits`

1. A booking is always one slot of 3 hours: 7 to 10, 10 to 13, 13 to 16, 16 to 19 or 19 to 22 o'clock, from Monday to Saturday; on Sundays there is none (a guess). [Our package R01, F02]
2. Today and the 13 days after it can be booked, and no other day; a slot that has begun can be booked until it ends (a guess). [Our package R07]
3. In one slot a washing machine belongs to at most one flat; the booking that arrives first counts (a guess). [Our package R02]
4. A flat has at most 2 bookings at a time, counted over all its phones (what S03 shows then: F03). [Our package R03, F03]
5. The dryer goes to one flat per slot, the one that ticks “with dryer” first; the tick does not count as a booking. [Our package R05, F14]
6. X06 advises to open the laundry room for booking 7 to 14 days ahead (one source). [Found K112]
7. X06 advises slots of 90 minutes for a washer and 60 minutes for a dryer (one source). [Found K185]
8. In X06 the setting “Can be booked until” lets somebody take a slot that has already started, for example until 30 minutes before its end (one app, two pages). [Found K190, K114]

**Special cases** `special_cases`

1. Two flats touch “Book” in the same moment: the booking that arrives first counts; the later flat reads “Flat 5 was faster. Washing machine 2 is still free.” and can choose again on the same screen (a guess). [Our package F02, R02]
2. The chosen machine is taken by another flat while S03 is open, before the touch on “Book”: the machine shows the name of that flat, the choice falls away, and “Book” is grey until the other machine is touched. The choice does not jump by itself, because the person would book a machine without having seen it. [Our advice, rests on R02, R25, F02]
3. The connection breaks off after the touch, but the first try did arrive: “Try again” must find the booking that is there and show “Booked”, because a second one would use up the 2 of the flat. [Our advice, rests on F02, R02, R03]
4. Somebody closes the app after the touch on “Book”, before the answer has come: a booking that arrives holds. At the next start it stands as the line on top of the plan and in My bookings (S04, see F04); if nothing arrived, nothing stands there. [Our advice, rests on F02, F04, R02]
5. Somebody leaves S03 open for a long time: the slot is not held for this flat, because only a booking that has arrived counts; what others book in the meantime shows on the open page. [Our advice, rests on R02, S03, R25]
6. A second phone of the same flat books the same machine in the same moment: the later phone does not read that its own flat was faster, but goes to S05 with “Booked”, because all phones of a flat share the booking. [Our advice, rests on R03, R25, APP]
7. The slot has already begun: a free machine can still be booked until the slot ends, and the booking ends with the slot and not 3 hours after the touch. [Our advice, rests on R07, F02]
8. A flat wants both washing machines in one slot: it books each machine for itself, both count towards the 2, and one tick “with dryer” is enough for both (a guess for the counting). [Our package R04, R05]

**What goes wrong** `goes_wrong`

1. A user of X05 writes that all courts are taken within one second of becoming available and that it is “impossible to reserve without using scripts” (2026-01-27). [Found K064]
2. In one house people start washing when somebody has not used the slot 10 minutes after its beginning (2026-02-15). [Found K281]
3. The manual for the flats of a university says the opposite: whoever has the slot is the only user of the laundry room for the whole time, also when not all of it is used (2016-12-06). [Found K262]
4. A fixed slot every week is called “completely dysfunctional” for anyone who does not work a consistent schedule (2026-02-15). [Found K285]
5. A phone that shows “Booked” too early sends somebody down to the cellar with a full basket for nothing, so the word appears only after the answer of the server. [Our advice, rests on F02, APP]

**What the other side sees** `other_side`

1. The other flats see the name of the flat in this slot of the plan, within 10 seconds when they have it open (a guess for the time); they get no message. [Our package F02, R25]

**Left open by the app's package** `left_open`

1. What does a touch on a slot open in which the own flat already has one washing machine: S03 with the other machine, or the own booking on S05? [Our advice, rests on R04, F02]
2. Is S03 a page that covers the plan, or a sheet that comes up from the bottom over the plan and can be pushed down again? [Our advice, rests on S03, Y11]
3. Where does the way back lead from S05 right after booking: to the plan on the day of the booking, or to S03? [Our advice, rests on F02, S05]
4. At what time of day does the new last day of the plan open for booking? [Our advice, rests on K064, R07]
5. Does S03 say how much of a slot that has already begun is left? [Our advice, rests on R07, K190]

**Advice** `advice`

1. Stay with three touches. X02 needs two taps, X01 adds a choice of the duration and a confirmation, X05 goes over two places and a page of details before the booking is made. A praise of X05 names what counts: “I check what's open, book a court” (2026-10-06). [Our advice, rests on K021, K079, K087, K051, K069, F02]
2. Build S03 as a sheet from the bottom edge over the dimmed plan, as X05 does with its summary: the plan of the day stays behind it, “Book” lies near the thumb of the one free hand, and pushing the sheet down is the way back. [Our advice, rests on Y11, S03, APP]
3. Take over from X05 the machine that is already chosen, but leave out its page for checking details, because our booking has only a machine and one tick. [Our advice, rests on K052, K053, F02]
4. Open S03 also for a slot in which the own flat has one machine: that machine carries the own flat's name and leads to S05 with a touch, the other one can be booked, because both bookings may lie in the same slot. [Our advice, rests on R04, S05]
5. Let the way back from S05 lead to the plan on the day of the booking, where the own name now stands in the slot; S03 has done its work and is not shown again. [Our advice, rests on F02, S05, S02]
6. Open the new last day at midnight, when “today” changes. The rush that X05 has is smaller here, because no flat can take more than 2 slots. [Our advice, rests on R07, R03, K064]
7. For a slot that is running, let S03 say until when the machine can be used, for example “Already running, until 16 o'clock”. X06 stops such bookings for example 30 minutes before the end; our rule lets them go on until the slot ends. [Our advice, rests on R07, K190, K114]
8. Leave out the choice of a duration that X01 has, because each of our slots has the same 3 hours. [Our advice, rests on K087, R01]
9. Keep the two washing machines as two with their own names and not as one thing with 2 places, as X06 advises for machines of the same kind, because one of them can be blocked while the other still runs. [Our advice, rests on K183, F02]
10. Do not make the dryer a booking of its own as X03 and X06 do, because the user has decided that it is a tick on the washing machine (F14). [Our advice, rests on K026, K184, R05]
11. Do not free a slot that nobody uses, as people in one house do after 10 minutes: the user has decided that a booked slot stays booked, as the manual for the flats of a university has it. [Our advice, rests on K281, K262, R08]
12. Show no queue at a full slot, unlike X02: the waiting list is wanted only later, so S03 now shows which flats have the machines. [Our advice, rests on K076, K082, F02]

**Open points** `open_points`

1. What does a touch on a slot open in which the own flat already has one washing machine: S03 with the other machine to choose, or the own booking on S05, and how does one get from there to the other page? (for spec)
2. Is S03 a page of its own that covers the plan, or a sheet that slides up over the plan and can be pushed down again? (for spec)
3. When the machine that is chosen on the open S03 is taken by another flat before the touch on “Book”, does the choice move by itself to the machine that is still free, or is nothing chosen then? (for spec)
4. Where does the way back lead from S05 right after booking: to the plan on the day of the booking, or to S03, where the slot was chosen? (for spec)
5. What does the flat that was too late read when no other washing machine is free in this slot, since “Washing machine 2 is still free” does not fit then, and which button stands below it? (for spec)
6. What happens when somebody leaves S03 or closes the app after the touch on “Book”, before the answer has come: does the booking hold if it arrives, and where does the person see at the next start whether it did? (for spec)

### F03 Keep to 2 bookings per flat

full sheet; next to F02, F05, S03, S04, S02.

**In short** `in_short`: From the first booking on, S04 shows above its list how many of the 2 are used (“1 of 2”). With 2 bookings S03 has no “Book” from the start, but in its place the line “You have 2 bookings. Cancel one, or wait until one is over.” and a button “My bookings”; the server counts per flat over all its phones. [Our advice, rests on F03, R03, K110, K209, K095]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A player with a limit of three has three future bookings on the calendar, for example for Monday, Wednesday and Friday (2026-11-05). [Found K092]
2. The player can still attempt one more; the limit is not hidden, but nothing says it beforehand (2026-11-05). [Found K095]
3. An error message appears and the booking is prevented (2026-11-05). [Found K092, K095]
4. After one of the bookings has been played or cancelled, the player can book again (2026-11-05). [Found K092]

**Details** `app_ways.1.details`

1. The bookings that count are called “outstanding”: any future booking recorded on the calendar (2026-11-05). [Found K131]
2. Its words at a limit: “You have reached your max registrations allowed during this time period.” (2026-11-05) and “Validation Error: You have reached the max number of courts allowed to reserve per day.” (2026-11-09). [Found K096, K102, K130]
3. A limit for a family counts all members together: with 5 allowed, three of one member and two of another reach it, and every further attempt by anyone in the family is blocked (2026-11-05). [Found K132, K093]
4. Cancelled registrations do not count, so cancelling frees the time; those that wait for an approval do count (2026-11-05). [Found K097]
5. A club can also limit bookings in the same hour: with one allowed, a second court in that hour is refused with an error. Bookings that overlap even partly count, bookings one right after the other do not (2026-11-05). [Found K134, K135]
6. A club can lift the limits shortly before the start: with 2 hours set, members can book any free court within 2 hours of the start, even when they have reached other limits (2026-11-05). [Found K099]

**How X06 bookpoint does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The admin puts the people of each flat in a group and turns on “Limits per group”, so that the limit counts per flat and not per person. [Found K109]
2. The admin sets how many upcoming bookings a flat can hold at once; 2 is the number the app advises. [Found K188, K110]
3. The admin writes the reasons into the “House rules” of the machine; everyone sees them when they book. [Found K117]
4. As soon as a booking has passed, there is room for the next one. [Found K110, K188]

**Details** `app_ways.2.details`

1. An admin can always book over the limits, for example for a neighbour who does not use a smartphone. [Found K194]

**How X01 WashWash does it** `app_ways.3`

**Details** `app_ways.3.details`

1. A largest number of bookings per week can be set, and the app enforces it by itself. [Found K005]

**How X02 LaundryShare does it** `app_ways.4`

**Details** `app_ways.4.details`

1. The rules of the house set weekly limits, the longest slot and how far ahead people can book. [Found K014]

**How X03 Wash Flow does it** `app_ways.5`

**Details** `app_ways.5.details`

1. There are weekly limits and a longest duration per user, and each machine is created with its own settings for them. [Found K044, K028, K179]

**How X04 JoulesCloud does it** `app_ways.6`

**Details** `app_ways.6.details`

1. A largest number of reservations per day per user can be set for each instrument; the reason given is that otherwise “one group can take all the best slots” (2026-11-08). [Found K031, K048]

**How it usually goes** `steps`

1. My bookings (S04) shows how many of the 2 are used, for example “1 of 2”. [Our package F03, S04]
2. The count stands above the list on S04 from the first booking on, so that a flat knows it before it looks for another slot in the plan. [Our advice, rests on F03, S04, K209]
3. With 2 bookings one can still open a slot in the plan; on S03 the line “You have 2 bookings. Cancel one, or wait until one is over.” and the button “My bookings” stand in the place of “Book”. [Our package F03, S03]
4. The two machines on S03 stand there only to be read: which flat has them, or that one is free. They cannot be chosen, and the tick “with dryer” is grey, because nothing could be booked with them. [Our advice, rests on F03, F02, F14]
5. A touch on “My bookings” opens S04; there one of the 2 can be opened and cancelled (F05). [Our package F03, S04, F05]
6. As soon as a booking ends, is cancelled or falls away, S04 shows “1 of 2” and “Book” is back on S03 (a guess); nobody has to unlock anything. [Our package F03, R04]

**States** `states`

1. Empty, No booking: No count stands on S04, only “Your flat has no booking” and the button “To the plan”; the count comes with the first booking, and every free slot can be booked. [Our advice, rests on F03, S04]
2. Other, 1 booking: S04 shows “1 of 2”, and S03 has the button “Book” as usual. [Our package F03, S04]
3. Full, 2 bookings: S03 shows “You have 2 bookings. Cancel one, or wait until one is over.” in the place of “Book”, with the button “My bookings” below it. [Our package F03, S03]
4. Loading, S03 opens before the count is known: The place of the button is a grey shape until the count is there, so that no button appears that has to be taken away again. [Usual]
5. Too late, The other phone of the flat was faster: The touch on “Book” brings no booking but the same line, “You have 2 bookings. Cancel one, or wait until one is over.”, with the button “My bookings”. [Our package F03, R03]
6. Done, Room for the next booking: S04 shows “1 of 2”, and “Book” appears on S03 by itself within 10 seconds after a slot has ended (a guess). [Our package F03, R04, R25]
7. No internet, No connection: The count is the one that was loaded last, with “As of 14:05” above it. On S03 the line for the missing connection wins over the line for the limit, because without a connection nothing can be cancelled either. [Our advice, rests on APP, F03]

**Rules, limits, figures** `limits`

1. At most 2 bookings per flat at a time, counted over all its phones, not per person, per week or per machine. [Our package R03]
2. A booking counts until its slot ends, so also while the machine is running; a cancelled one or one that has fallen away stops counting at once (a guess). [Our package R04]
3. There are no more bookings for large families and no exception that the caretaker could make for one flat. [Our package F03]
4. The flat of the caretaker has the same limit: the caretaker books like all others. [Our package W02, R03]
5. One of our apps, X06, advises exactly our limit on two of its pages: 2 upcoming bookings at once, so that nobody claims every Saturday morning in one go and the next wash can be booked as soon as one is done. [Found K110, K188]
6. X06 also knows a cap per week, for example 3 bookings or 4 hours per calendar week; a booking counts in the week in which it starts. [Found K111, K189]
7. The washing service KaWo1 allows at most 5 appointments per week and shows how many are left (one source). [Found K209]
8. Three houses count per week: one allows each flat up to 2 time-units, altogether 3 hours per week (2016-12-06); one gave each flat one slot of 5 hours per week; for a third somebody proposes one day per week, and every further day that is booked counts as free (both 2026-02-15). [Found K261, K277, K280]

**Special cases** `special_cases`

1. Two people of one flat book the third slot at the same moment on two phones: the later one is refused with the same line as above. [Our package F03, R03]
2. The refused person touches “My bookings” and finds both bookings there, also the one the other phone made a moment ago; so the list explains the refusal, and no other message is needed. [Our advice, rests on F03, S04, R25]
3. The second booking ends at 13 o'clock while S03 is open: “Book” appears by itself within 10 seconds (a guess for the time). [Our package F03, R25]
4. Both bookings lie in the same slot, one on each washing machine: that is allowed, and they count as 2; when the slot ends, both are free again at once (a guess). [Our package R04]
5. A booking falls away because a machine is blocked: it stops counting in that moment. When My bookings still shows it as fallen away (F04), the count above the list leaves it out. [Our advice, rests on R04, F03, F04]
6. One of the 2 bookings lies in the very slot that is opened: the line about the 2 bookings stands there as everywhere, and the line of the own machine reads “your flat” and does not react; the way to the booking is the button “My bookings”. [Our advice, rests on F03, S03, R04]

**What goes wrong** `goes_wrong`

1. On a paper plan a neighbour took the book in January and reserved every Wednesday of the year, although only 2 weeks ahead were allowed (2026-02-15). [Found K278]
2. On one page people write how they would help themselves: cross out the name of somebody who has booked too much, write their own and wash, or take a picture of the plan and complain to the agency of the house (2026-02-15). [Found K282, K279]
3. A limit that is too tight brings complaints as well: one full day every 3 weeks was called ridiculous in one house, and it was changed to one slot of 5 hours per week (2026-02-15). [Found K277]
4. X06 writes that behind arguments about shared rooms stands the feeling “that someone else always gets the good times”. [Found K113]

**What the other side sees** `other_side`

1. The other flats do not notice that a flat has reached its limit. [Our package F03]
2. In the plan stand only the names at the booked machines; no count and no sign tells that a flat has 2. [Our advice, rests on F03, S02]

**Left open by the app's package** `left_open`

1. Does the app say anywhere why there is a limit of 2, as X06 does in its “House rules”? [Our advice, rests on K117, F03]
2. Does the plan already show the own flat that it has reached its limit, or does one learn it only after touching a slot? [Our advice, rests on K095, F03, S02]
3. When somebody at the limit cancels a booking from S04, does the app lead back to the slot they wanted, or do they look for it in the plan again? [Our advice, rests on F03, F05, S04]
4. With 2 bookings, can the machines and the tick “with dryer” on S03 still be touched, or do they stand there only to be read? [Our advice, rests on F03, F02]
5. What does S03 show at the limit when one of the 2 bookings lies in the slot that was opened? [Our advice, rests on F03, R04]

**Advice** `advice`

1. Say the limit before the touch and not after it: X05 lets the player go through the booking and refuses at the end, our S03 shows the line instead of the button as soon as it opens. [Our advice, rests on K095, K092, F03]
2. Do not take over the words of X05 such as “Validation Error”, because they do not say what to do; our line names both ways out, cancelling or waiting. [Our advice, rests on K096, K102, F03]
3. Show the count from the first booking on and not only at the limit, as the washing service KaWo1 does, because a flat with one booking left chooses its slot with more care. [Our advice, rests on K209, F03]
4. After a cancelling that began at the limit, offer the wanted slot again: a button on S04 such as “Back to Thursday, 13 to 16”. The person had already found the slot and has about half a minute. [Our advice, rests on F03, F05, S03]
5. Write the reason once, small, under the count on S04, for example “Each flat has 2 at a time, so that all 14 flats get a turn.” X06 shows its reasons at the booking; on S03 the line about the limit already needs the place. [Our advice, rests on K117, K113, F03]
6. Do not grey out the plan of a flat that has 2 bookings: the plan is also there to see who washes when (F01), and the line on S03 is one touch away. [Our advice, rests on F03, S02]
7. Leave out a count per week as in X01, because it needs a day on which the week begins, as X05 has to set one, while ours is explained in one sentence: 2 at a time. [Our advice, rests on K005, K098, R03]
8. Do not add a limit for the same hour as X05 has: two machines in one slot are allowed here, and they simply use up the 2. [Our advice, rests on K134, R04]
9. Do not lift the limit shortly before a slot as X05 can, because the user has set 2 at a time without an exception. [Our advice, rests on K099, R03]
10. Give the caretaker no way over the limit, as X06 gives its admin, because our package wants no exception for one flat. [Our advice, rests on K194, F03]
11. Check the limit on the server for the flat and not on the phone, because a second phone may have booked a moment ago. X05 for families and X06 for flats count in the same way, all members together. [Our advice, rests on K109, K132, R03]

**Open points** `open_points`

1. When somebody at the limit touches “My bookings” on S03 and cancels a booking there, does the app lead back to the slot they wanted, or do they have to look for it in the plan again? (for spec)
2. With 2 bookings, can the washing machines and the tick “with dryer” on S03 still be touched, or do they stand there only to be read? (for spec)
3. What does S03 show at the limit when one of the 2 bookings lies in the very slot that was opened: the line “You have 2 bookings …” as everywhere, or the way to this booking? (for spec)

### F04 See my flat's bookings

full sheet; next to F02, F05, S02, S04, S05.

**In short** `in_short`: The next booking of the flat stands as one line on top of the plan (S02), above the slots, with day, slot, machine and dryer; My bookings (S04), the second place at the bottom, shows all bookings that have not ended as wide rows, the earliest first, and a touch on one opens S05. [Our advice, rests on F04, R22, S02, S04, K202, Y07]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The player opens the app and sees “Your upcoming reservations at a glance”: a completed reservation stands in the section “My Bookings” on the Home screen (2026-10-19). [Found K055, K038]
2. For the whole list the player taps “Account” in the bar at the bottom and then “My Bookings” (2026-11-19). [Found K275]
3. Under the tab “Active” each date has its own booking card (2026-10-19). [Found K127]
4. On the web page the member goes to “Reservations” in the header, then “My Reservations”; “Edit Reservation” opens the page “Reservation Details”, where the booking can be edited (2026-10-19). [Found K180]

**Details** `app_ways.1.details`

1. A second way on the web page: a click on the own name at the top right, then “My Bookings” (2026-11-12). [Found K140, Y16]
2. The screen “My Clubs” has a tab “Bookings” with every reservation, lesson and registration of all clubs of the player (2026-11-19). [Found K276]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. On the page of today's bookings (seen on a desktop page) a card at the top carries the title and a link to the own bookings. [Found Y07]
2. Below it one card holds the sessions of today as wide rows, one below the other, ordered by the time they start. [Found Y07]

**How X02 LaundryShare does it** `app_ways.3`

**Details** `app_ways.3.details`

1. A widget on the Home Screen of the phone shows the next wash, so that the app need not be opened for it. [Found K017]
2. In the plan of the day each booking is a coloured block with the name of the holder, so the own one is found by reading the names. [Found Y01]

**How it usually goes** `steps`

1. One opens the app and reads the next booking on top of the plan, above the slots: day, slot, machine, with or without dryer. No touch is needed. [Our package F04, S02]
2. The line reads “Your next time: today, 13 to 16, washing machine 1, with dryer”. [Our package F04, S02]
3. One touches My bookings, the second place at the bottom, and sees all bookings of the flat that have not ended. [Our package F04, S04, APP]
4. The booking with the earliest start stands first (a guess); at most 2 that count can stand there, so the list has no search and no filter. [Our package R22, R04]
5. Each booking is one row over the full width: the day and the slot in bold on the first line, the washing machine in bold and “with dryer” one step smaller on the second. The whole row can be touched. [Our advice, rests on Y07, K127, F04, S04]
6. A touch on a booking opens S05, where it can be cancelled (F05). [Our package F04, S05, F05]
7. Coming back from S05 one stands in the list again; after a cancelling the row is gone there, and the line on S02 shows the next booking or is missing. [Our advice, rests on F04, F05, R25]

**States** `states`

1. Empty, No booking: S04 says “Your flat has no booking” with the button “To the plan”; on S02 the line is missing. [Our package F04, S02, S04]
2. Loading, My bookings opens: Grey shapes stand in the place of the rows until they have loaded; the places at the bottom can already be touched. [Usual]
3. No internet, No connection: The bookings that were loaded last stay readable, with “As of 14:05” above them; cancelling needs a connection (a guess). When the connection is back, the list loads again without a touch. [Our package R24, APP]
4. Failed, The list cannot be loaded and nothing is stored: Proposed words: “Your bookings do not load.” with a button “Try again”. The sentence “Your flat has no booking” must not stand there, because somebody would book a second time or miss the slot. [Our advice, rests on F04, R24, S04]
5. Done, Just booked: The new booking stands at once in the line on S02 and in the list on S04, and on the second phone of the flat within 10 seconds (a guess). [Our package F04, R25]
6. Other, Slot running: “Now, until 16 o'clock” stands in place of the day, on S02 and on S04; a touch on the row still opens S05. [Our package F04]
7. Other, Booking fallen away: The row on S04 is struck through and carries its machine and the reason “This machine was blocked” or “Closed on this day”; a line on S02 says so too (a guess; what one can do then: F11). [Our package F04, R22]

**Rules, limits, figures** `limits`

1. A booking counts towards the 2 until its slot ends, and so long it stands in the list (a guess). [Our package R04]
2. A booking that has fallen away stays in the list, marked, until its slot would have ended (a guess); it does not count towards the 2. [Our package R22]
3. A booking made or cancelled on one phone shows on the other phones of the flat within 10 seconds, when they have the plan or a booking open (a guess). [Our package R25]
4. The app shows no list of earlier washing times and puts no copy into the calendar of the phone. [Our package F04]

**Special cases** `special_cases`

1. Both bookings lie in the same slot, one on each washing machine: they stand as two rows one below the other, washing machine 1 first, because each can be cancelled for itself. [Our advice, rests on R04, R22]
2. One booking is running and another one lies ahead: the line on S02 shows the running one with “Now, until 16 o'clock”, because the earliest start comes first; the later one is one touch away on S04. [Our advice, rests on F04, R22]
3. Another phone of the flat cancels a booking while S04 is open: the row goes away by itself, so that nobody opens a booking that is gone. [Our advice, rests on F04, R25]
4. The slot ends while S04 is open: the row leaves the list by itself, and the next booking moves up, also in the line on S02. [Our advice, rests on F04, R22]
5. Without a connection a slot comes to its end: the phone takes the row away by its own clock, because the end of a slot is known without loading. [Our advice, rests on R24, F04]

**What goes wrong** `goes_wrong`

1. A user of X05 with several clubs complains that no Home Screen shows all current reservations and that one has to switch between the clubs to see when the next booking is (2025-12-05). [Found K202]
2. Later help pages of X05 describe both: “My Bookings” on the Home screen (2026-10-19) and a tab “Bookings” over all clubs (2026-11-19). [Found K276, K055]
3. Without the line on the plan a flat has to search the whole plan for its own time and misses it (a guess). [Our package F04]

**What the other side sees** `other_side`

1. All phones of the flat show the same bookings, whoever made them (F07). [Our package F04, F07]
2. The other flats see the booking only at its slot in the plan (F01); the line on top and the struck-through row are shown to the own flat alone. [Our advice, rests on F04, R22]

**Left open by the app's package** `left_open`

1. How is the day written in the line and in the list: as “Today” and “Tomorrow”, as the weekday alone, or with the date? [Our advice, rests on F04, R22]
2. Until when does the line about a booking that has fallen away stand on top of the plan? [Our advice, rests on F04, R22]
3. What does a touch on a struck-through booking open: S05 with the reason and without “Cancel booking”, or nothing? [Our advice, rests on F04, S05]
4. Does the line with the next booking stand above or below the row of days, and does it stay while another day is shown? [Our advice, rests on F04, S02]
5. Does a touch on the line above the plan open the booking itself (S05) or the list (S04)? [Our advice, rests on F04, S05, S04]
6. What stands in the one line on S02 when both bookings lie in the same slot: one machine, or both? [Our advice, rests on R04, F04]
7. When one booking has fallen away and another one still holds, do both lines stand on top of S02, and which one is first? [Our advice, rests on F04, R22]
8. How does the plan mark the own booking in its slot, so that it is found without reading all names? [Our advice, rests on F04, Y01]

**Advice** `advice`

1. Take over from X05 that the own bookings stand on the first screen, and give them a place of their own at the bottom instead of the detour over “Account”. Having to look for the next booking is what a user of X05 complains about. [Our advice, rests on K055, K275, K202, F04]
2. Write “Today” and “Tomorrow” for these two days and the weekday with the date for all others, in the line and in the list, because each weekday can come twice within the days that can be booked. [Our advice, rests on F04, R22]
3. Put the line above the row of days and let it stay while another day is shown: it belongs to the flat and not to the day that is open. [Our advice, rests on F04, S02]
4. Let a touch on the line open the booking itself (S05), because it names exactly one booking; the list is reached with the place at the bottom. [Our advice, rests on F04, S05]
5. When both bookings lie in the same slot, write both machines into the one line (“Washing machine 1 and 2”); a touch then opens the list, because two bookings are meant. [Our advice, rests on R04, F04]
6. Show the line about a booking that has fallen away above the line with the next one, in the warning colour, and leave it until its slot would have ended, as in the list. Otherwise the person of the flat who has not read it goes down with a basket for nothing. [Our advice, rests on F04, R22]
7. Let a struck-through row open S05 as well, with the reason and without “Cancel booking”, because a row that does not answer looks broken and there is nothing left to cancel. [Our advice, rests on F04, R22, S05]
8. Leave out tabs such as “Active”, because our list holds only the bookings that have not ended and those that have fallen away. [Our advice, rests on K127, F04]
9. Leave out a widget like the one of X02: our package names two places, the line on the plan and My bookings, and the line already answers without a touch. [Our advice, rests on K017, F04]
10. Keep the plan and the next booking together on S02: a user of X05 praises that one can “keep track of everything in one place” (2026-09-30). [Our advice, rests on K071, F04]

**Open points** `open_points`

1. How is the day written in the line on the plan and in the list: as “Today” and “Tomorrow”, as the weekday alone, or with the date, since each weekday comes twice in the 14 days? (for spec)
2. Until when does the line about a booking that has fallen away stand on top of the plan: until its slot would have ended, until it was read, or until somebody touches it away? (for spec)
3. What does a touch on a struck-through booking in the list open: S05 with the reason and without “Cancel booking”, or nothing? (for spec)
4. Does the line with the next booking stand above or below the row of days, and does it stay there while another day is shown? (for spec)

### F05 Cancel my own booking

full sheet; next to F02, S05, S04, S02.

**In short** `in_short`: “Cancel booking” on S05 brings up a sheet from the bottom edge with one question that names the day and the slot (“Cancel Thursday, 13 to 16?”), the blue answer “Cancel booking” and below it “Keep it”; after the second touch the slot is free for all flats at once, and this works until the last minute of the slot. [Our advice, rests on F05, R10, K289, K309, K311, S05]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. On the web page the player clicks “MY PROFILE” at the top right. [Found K289]
2. The player finds the reservation by date and time and clicks “DETAILS” on the right. [Found K289]
3. The player clicks the red button “CANCEL RESERVATION” at the upper left. [Found K289]
4. The player clicks “CANCEL RESERVATION” a second time; then it is cancelled. [Found K289]

**Details** `app_ways.1.details`

1. On the confirmation page of a booking the words about cancelling and the option to cancel stand at the bottom; a message names the time of the club, for example “Players can cancel up to 24 hours in advance” (2026-12-09). [Found Y21, K058]
2. Inside the allowed time “Cancel Reservation” can be touched; outside it a disabled option “Cancellation Closed” stands there (2026-12-09). [Found K085, K059]
3. Where cancelling is not allowed at all, a message says so and “Cancel Reservation” appears disabled (2026-12-09). [Found K060]
4. For one date of an event the way is another one: “Edit Registration” on the booking card, “Withdraw”, an optional reason in the field “Withdraw Reason”, and “Withdraw” again (2026-10-19). [Found K126]

**How X03 Wash Flow does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The tenant cancels a single booking or an entire series with one tap (2026-12-06). [Found K178]

**How X06 bookpoint does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. Cancelling takes one tap in the app; X06 advises to ask people to cancel what they will not use. [Found K115]

**How X04 JoulesCloud does it** `app_ways.4`

**Details** `app_ways.4.details`

1. The booking calendar has its own dialogs with the details for reserving, cancelling and changing a reservation. [Found K084]
2. The app makes cancelling easy on purpose: “The earlier it is released, the more likely someone will use it.” (2026-11-08) [Found K050]

**How X02 LaundryShare does it** `app_ways.5`

**Details** `app_ways.5.details`

1. A slot that is cancelled goes automatically to the person on the waitlist. [Found K082]

**How X01 WashWash does it** `app_ways.6`

**Details** `app_ways.6.details`

1. A flat can set a 4-digit PIN so that nobody else books or cancels its laundry time. [Found K004]

**How it usually goes** `steps`

1. One opens the own booking on S05, for example from My bookings (S04, see F04), and touches “Cancel booking”. [Our package F05, S05, S04, F04]
2. The app asks “Cancel Thursday, 13 to 16?” with the answers “Cancel booking” and “Keep it”; only the first one cancels. [Our package F05]
3. The question comes as a sheet from the bottom edge over the dimmed S05: the question at the top, below it “Cancel booking” filled blue with white letters over the full width, at the very bottom “Keep it” in white with a blue frame. A touch on the dimmed part does the same as “Keep it”. [Our advice, rests on K309, K311, K312, F05, S05]
4. After “Cancel booking” the booking is gone from S04 and from the plan, the dryer tick with it, and it no longer counts towards the 2 (a guess for the counting). [Our package F05, R04]
5. One is back on S04 and reads “Cancelled” for 3 seconds; there is nothing to close. [Our package F05, S04]
6. From there the next touch is often a new booking: the count on S04 has gone down by one, and the plan (S02) shows the slot as free, so one can take another slot at once (F02). [Our advice, rests on F05, F02, R04]

**States** `states`

1. Other, The question: “Cancel Thursday, 13 to 16?” with “Cancel booking” and “Keep it”; “Keep it” goes back to S05, and nothing has changed. [Our package F05]
2. Loading, After the second touch: The blue button shows that it is working and cannot be touched a second time; the sheet stays open until the answer is there. [Usual]
3. Done, Cancelled: S04 stands there without the booking and shows “Cancelled” for 3 seconds. [Our package F05, S04]
4. No internet, No internet: “Cancel booking” is grey, with “You need a connection to change this” below it; the booking stays (a guess). [Our package S05, F05, R24]
5. Failed, The connection breaks off while cancelling: The button on S05 stays grey with “Cancelling …”, “We are checking whether it is cancelled.” stands above it, and the check runs by itself. “Cancelled” never stands there before the server has answered, because the slot would still carry the name of the flat for all others. [Our advice, rests on F05, R24, S05]
6. Too late, Another phone of the flat was faster: S05 says “This booking no longer exists”, below it “Your flat has cancelled it on another phone.”, and has only the button “My bookings”, which leads to S04. [Our advice, rests on S05, F05, S04]
7. Not allowed, A booking of another flat: Only the flat itself can cancel; there is no button for it at the booking of another flat, also not on the phone of the caretaker. [Our package R10]

**Rules, limits, figures** `limits`

1. Only the flat itself can cancel its booking, from any of its phones, until the slot ends; there is no last moment before the start and no penalty (a guess for the penalty). [Our package R10, F05]
2. “Cancelled” stands on S04 for 3 seconds. [Our package F05]
3. Two of our apps have a last moment: X04 a cut-off time before the start for cancelling and changing (its length is not named), X05 the time of the club, for example 24 hours before (2026-12-09), and a setting that stops changes some hours before the start (2026-10-19). [Found K032, K058, K182]
4. In X05 cancelled registrations do not count towards the limit of overlapping bookings, so cancelling frees the time (2026-11-05, one source). [Found K097]
5. In the self-service of KaWo1 one clicks “cancel” in the section “upcoming appointments”; once cancelled, the same appointment cannot be booked again (one source). [Found K208, K207]
6. Apple's guide for iPhones: a sheet from below asks before something is done that may destroy something, and it, not a window in the middle, offers the choices for an action the person started on purpose. [Found K310, K449]
7. Apple's guide on the places: the choice that destroys is red and stands at the top of the sheet, the button that leaves everything as it was always stands at the bottom. [Found K311, K312, K452]
8. For a window in the middle Apple says something else: it is for rare actions that cannot be undone, and its button is not red when the person chose the action on purpose. [Found K448, K450]

**Special cases** `special_cases`

1. The slot is running: cancelling still works until it ends, and another flat can take the rest of the slot (a guess for the rest). [Our package R10, R07]
2. The slot was cancelled by mistake: a cancelling cannot be taken back; one books again, if the slot is still free (a guess). [Our package F05]
3. The slot ends while the question stands there: nothing is cancelled any more, the sheet closes, and S05 stays open with “This washing time is over”. [Our advice, rests on F05, R10, S05]
4. Another phone of the flat cancels while the question stands on this one: the sheet closes, and S05 says “This booking no longer exists”, below it “Your flat has cancelled it on another phone.” and the button “My bookings”. [Our advice, rests on F05, M08, S05]
5. The cancelling did arrive, but the answer was lost: the check that runs by itself finds the booking already cancelled by this phone, and the phone shows S04 with “Cancelled”. The sentence “Your flat has cancelled it on another phone.” on S05 is only for a cancelling by another phone, because otherwise the person would ask in the flat who did it. [Our advice, rests on F05, S04, S05]
6. With the booking its reminder (M01) falls away on all phones of the flat, because a reminder of a slot that was given back would send somebody to the cellar. [Our advice, rests on F05, APP]

**What goes wrong** `goes_wrong`

1. On one paper plan the names stood in pencil with an eraser beside it: one could delete the own name, and someone could take that slot (2026-02-15). [Found K283]
2. A flat does not come and does not cancel: the machine stays empty until the slot ends, because nobody else may take it, so the way to “Cancel booking” must be short. [Our advice, rests on R08, K050]

**What the other side sees** `other_side`

1. The slot is free in the plan for all flats at once, and they get no message. [Our package F05]
2. The other phones of the same flat, not the one that cancelled, get the message “Your flat has cancelled: {day}, {slot}, {machine}.”; a touch on it opens S04. [Our package M08]

**Left open by the app's package** `left_open`

1. How does the guide for Android want such a question to be shown? The finds hold only the guide for iPhones. [Our advice, rests on K309, K449]
2. Which Thursday does “Cancel Thursday, 13 to 16?” mean, since each weekday comes twice in today and the 13 days after it? [Our advice, rests on F05, R07]
3. Which machine does the question name when both bookings of the flat lie in the same slot, since the question would fit both? [Our advice, rests on F05, R04]
4. What does the phone show when the cancelling did arrive and only the answer was lost? [Our advice, rests on F05, S04]
5. Where on S04 does the word “Cancelled” stand for 3 seconds? [Our advice, rests on F05, S04]
6. Does the app say during a running slot that cancelling gives the rest to the others, as people in one house do with a sign that the room is free for the rest of the day (2026-02-15)? [Our advice, rests on K284, R10, R07]
7. Does the question also say that the dryer is given back with the booking? [Our advice, rests on F05]

**Advice** `advice`

1. Take over the second touch from X05 and not the single tap of X03 and X06, because a cancelling cannot be taken back here and another flat can have the slot a moment later. Leave out the first two steps of X05: our button stands on the booking itself. [Our advice, rests on K289, K115, K178, F05]
2. Stay with “Keep it”, although Apple wants the word “Cancel” on the button that leaves everything as it was: beside “Cancel booking” nobody could tell the two apart. Both answers keep Apple's length of one or two words. [Our advice, rests on K451, K453, F05]
3. Use the same sheet from below on Android, because the finds name nothing else for it and the blue answer then lies near the thumb on every phone. [Our advice, rests on K309, K449, F05, S05]
4. Name the day so that it fits one booking only: “today” or “tomorrow”, otherwise the weekday with the date; and add the machine when both bookings lie in the same slot, as M08 does with {machine}. [Our advice, rests on F05, R07, M08]
5. Put a small second line under the question only when it is true: “The dryer is given back too.” with a set tick, and “The rest of the slot is then free for others.” in a running slot. [Our advice, rests on F05, K284, R07]
6. Show “Cancelled” as a strip just above the three places at the bottom of S04: the list closes up where the booking stood, so the word would jump there, and at the top it would cover the count of bookings. [Our advice, rests on F05, S04]
7. Leave out the cut-off times of X04 and X05 and the greyed “Cancellation Closed”, because a slot given back late still helps a neighbour in our house. [Our advice, rests on K032, K085, K182, R10]
8. Ask for no reason as X05 does with “Withdraw Reason”, because no place in our app would show it and one hand holds the basket. [Our advice, rests on K126, F05]
9. Let the flat book the same slot again after cancelling, unlike the self-service of KaWo1, because our package names this as the way back after a mistake. [Our advice, rests on K208, F05]
10. Let the slot go back to the plan for everybody; giving it to a waiting flat by itself, as X02 does, belongs to the waiting list, which is wanted later. [Our advice, rests on K082, F05]
11. Let the server check in one place who may cancel a booking, because in the first version only the flat itself may, and cancelling another flat's booking is wanted later. [Our advice, rests on R10]
12. Leave out a PIN like the one in X01, because our phone is already signed in with the code of its flat and shows “Cancel booking” only at bookings of this flat. [Our advice, rests on K004, R10, F06]

**Open points** `open_points`

1. Where on S04 does the word “Cancelled” stand for 3 seconds: as a strip at the top, above the three places at the bottom, or in the place of the booking that went away? (for spec)

### F06 Get in with my flat's code

full sheet; next to F01, F07, F02, F16, S01, S02.

**In short** `in_short`: S01 holds one field for the 6 signs of the code and the button “Get in”; one touch on it opens the plan (S02), and from then on this phone opens on the plan at every start, until the caretaker makes a new code for the flat. [Our advice, rests on F06, R15, S01, K090]

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The person opens washwash.app and enters the key of the house (“project key”). [Found K091]
2. On the first visit the person chooses the own flat from a list. [Found K090]
3. The week calendar of the laundry room opens, and a tap on a free time books it. [Found K091]
4. The device remembers the flat; the next time the week calendar opens directly. [Found K090]

**Details** `app_ways.1.details`

1. Joining asks for no registration and no email address; the key reaches the neighbours by WhatsApp, SMS or a link. [Found K003, K227]
2. Who has lost the key asks a neighbour, who finds it in the settings of the own flat and shares it again by WhatsApp or link. [Found K006]
3. A flat can also protect itself with a PIN of its own. When it is lost, the saved recovery code sets a new one in Settings; without that a neighbour has to add a new flat for the person. [Found K228]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The person scans the QR poster in the laundry room or enters the invite code. [Found K019]

**Details** `app_ways.2.details`

1. Whoever has no code can set up a new laundry room for the building instead of joining one. [Found K019]

**How X03 Wash Flow does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. The manager shares the code of the property with the tenants. [Found K143, K292]
2. The tenants register themselves with it, nobody enters them by hand, and they can book at once. [Found K143, K024, K292]

**Details** `app_ways.3.details`

1. Tenants come in with a code, while admins manage the buildings and the devices in one central place. [Found K025, K043]

**How it usually goes** `steps`

1. The first start of the app on a phone opens S01 with the field for the code and the button “Get in”; nobody looks around without a code. [Our package F06, S01]
2. The writing mark already stands in the field and the keyboard is open, with capital letters and without automatic correction. [Usual]
3. One types or pastes the 6 letters and digits; small letters become capital letters, and spaces are ignored (a guess for the form of the code). [Our package F06, R15]
4. “Get in” works as soon as 6 signs are there. [Our package F06]
5. Before the sixth sign “Get in” is grey, so that nobody loses one of the 5 tries with half a code. [Our advice, rests on F06, R18]
6. With the caretaker code the app also asks once which of the 14 flats is the own one; with the ordinary code of a flat this step does not come (a guess). [Our package F06, R17, R26]
7. The plan (S02) opens with today (F01); there is no page of welcome in between. [Our package F06, S02, F01]
8. The next start opens the plan at once, also after the app was closed or the phone was switched off. [Our package F06]

**States** `states`

1. First time, First start on this phone: S01 stands there with the empty field and the button “Get in”; there is no way to the plan without a code. The same page comes back after the flat was taken off this phone (F16). [Our package F06, S01]
2. Loading, The code is being checked: The button shows that it is working and cannot be touched a second time; the code stays readable in the field. [Usual]
3. Failed, Wrong code: “We do not know this code. Please check it, or ask the caretaker.” What was typed stays in the field, so one sign can be corrected. [Our package F06]
4. Not allowed, 5 wrong codes in a row: The field is closed and counts down “Try again in 10 minutes”; after that a code can be typed again (a guess). [Our package F06, R18]
5. No internet, No internet: “You need a connection to get in” with the button “Try again”; the code stays in the field. [Our package F06]
6. Other, Caretaker code typed: A page of its own comes in the place of the field: the question “Which flat is yours?” and the 14 flats as buttons; one touch chooses and opens the plan. A wrong touch is no harm, because the flat can be changed on S11. [Our advice, rests on R26, F06, K090]
7. Done, In: The plan stands there; the app never asks for the code again on this phone unless the code changes. [Our package F06, S02]
8. Other, The code was changed: The phone is signed out and S01 stands there again. Proposed line above the field: “The code of your flat has changed. Ask the caretaker for the new one.” The bookings stay with the flat and are there again after getting in. [Our advice, rests on R16, F06]

**Rules, limits, figures** `limits`

1. The code has 6 letters and digits, without 0, O, 1, I and L; it works on as many phones as the flat likes and stays valid until the caretaker makes a new one (a guess). [Our package R15]
2. After 5 wrong codes in a row a phone waits 10 minutes before the next try (a guess). [Our package R18]
3. With the right code one is on the plan within one minute after installing. [Our package F06]
4. The app asks for no password, no e-mail address and no phone number, and a code cannot be asked for in the app. [Our package F06]
5. In an app for the crews of a station the join code is six digits; a code written as 769 850 or 769-850 is typed as the numbers only (2026-11-16, one source). [Found K155]

**Special cases** `special_cases`

1. A pasted code has a hyphen in the middle: the field drops it like a space, because people write codes in two groups. [Our advice, rests on K155, F06]
2. A whole message is pasted: when 6 allowed signs are left after spaces and hyphens are dropped, they are taken; otherwise the field stays empty and says “Paste only the 6 signs of the code.” [Our advice, rests on F06, R15]
3. Somebody types 0, O, 1, I or L: the field does not take the sign, and a line below it says “Codes never hold 0, O, 1, I or L.” So a misread sign is noticed before it costs one of the 5 tries. [Our advice, rests on R15, R18, S01]
4. A try without a connection does not count as a wrong code, because nobody has checked it. [Our advice, rests on F06, R18]
5. The app is closed while the 10 minutes run: the waiting time goes on and is shown again at the next start, because otherwise closing the app would bring new tries. [Our advice, rests on R18]
6. The caretaker closes the app before choosing the own flat: at the next start S01 shows the empty field, and the question comes after the caretaker code has been typed again, because the phone is not in before a flat is chosen. [Our advice, rests on R26, S01]
7. A second phone with the caretaker code is not asked for the flat again, because the choice counts for all phones with this code (a guess). [Our package R26, R17]
8. The caretaker's flat has two codes: its ordinary code opens only the flat, the caretaker code also opens the pages for looking after the house. When the ordinary code is renewed, the phones with the caretaker code stay in (a guess). [Our package R17, R16]

**What goes wrong** `goes_wrong`

1. Users of X05 complain that they are logged out again and again: “Keeps logging me out.” (2026-02-21) and “Every time I open the app I need to log in please fix it!!!” (2025-12-05). [Found K067, K200]
2. The same user writes that the button to log in lies under the sign for the phone's signal at the top edge (2026-02-21). [Found K067]
3. A new user of X05 could not sign up, because the app asked to add an organization and this step could not be skipped (2025-12-05). [Found K199]
4. In X05 the login fails when the email address is not the one the club has on file; the advice is to ask the club for the right address or to use “Forgot Password” (2026-11-09). [Found K101]
5. The code is lost: another phone of the flat cannot show it, so one asks the caretaker, who reads it out from S11. [Our package F06]
6. The caretaker code is lost and no phone with it is signed in any more: only the person who set up the app can give out a new one (a guess). [Our package R27]

**What the other side sees** `other_side`

1. The caretaker sees one phone more at this flat on S10; the other flats notice nothing. [Our package F06, S10]
2. For a lost code the caretaker opens S11 and reads the code of the flat out. [Our package F06, S11]

**Left open by the app's package** `left_open`

1. On which page does the caretaker choose the own flat, and is it a list as in X01 or a field of 14 buttons? [Our advice, rests on R26, F06, K090]
2. What does S01 say to somebody whose phone was signed out by a new code? [Our advice, rests on R16, S01]
3. How many tries does a phone have after the 10 minutes: 5 new ones, or only one before it has to wait again? [Our advice, rests on R18]
4. Under which name does the app stand on the phone and at the top of S01, so that somebody with a code sees that it is the right app for this house? [Our advice, rests on F06, S01]
5. Which sentence on S01 tells somebody without a code who gives it to them, and does it stand there from the start? [Our advice, rests on F06, S01, K158]
6. When somebody types 0, O, 1, I or L, does the sign appear in the field with a hint, or does the field not take it? [Our advice, rests on R15, F06]
7. How do the app and the code come together: does the caretaker send a link to the stores, or only the code? [Our advice, rests on K162, K227, F06]

**Advice** `advice`

1. Stay with one step. X01 needs the key and then the list of flats, X03 the code and then a registration; our code belongs to one flat, so the list falls away and nobody can pick the flat of a neighbour by mistake. [Our advice, rests on K090, K091, K143, R15]
2. Leave out the QR poster in the laundry room that X02 has: our code opens one flat, and everybody who passes the poster could get in as this flat. [Our advice, rests on K019, R15]
3. Keep the touch on “Get in” and do not join by itself at the last sign, as the app for station crews does (2026-11-16), because a mistake in the last sign would cost one of the 5 tries. [Our advice, rests on K157, R18]
4. Keep the phone signed in without an end date, because users of X05 complain when they have to log in at every start. [Our advice, rests on K067, K200, F06]
5. Keep “Get in” right below the field and away from the top edge of the phone, above the open keyboard: a user of X05 finds its button hidden under the signs at the top. [Our advice, rests on K067, S01]
6. Write from the start, small, below the button: “No code? The caretaker gives it to you.” The station app names the persons to ask as well, and a line that comes only after a touch is not found by somebody who is stuck. [Our advice, rests on K158, F06, S01]
7. Give 5 new tries after the 10 minutes, because the count of wrong codes in a row then begins anew and the page needs no second kind of waiting. [Our advice, rests on R18, F06]
8. When the caretaker sends the code, let the message hold it as plain text that can be copied, next to the way to the store: the person installs the app first and pastes the code afterwards. The station app shows both on one page, the code with “Copy code” and buttons for the two stores. [Our advice, rests on K162, K227, F06]

**Open points** `open_points`

1. On which page does the caretaker choose the own flat out of the 14 after the caretaker code: in the place of the field on S01, or on a page of its own, and is it a list or a field of 14 buttons? (for spec)
2. What does S01 say to somebody whose phone was signed out by a new code, so that they know why the plan is gone and what they have to type? (for spec)
3. How many tries does a phone have after the 10 minutes are over: 5 new ones, or only one before it has to wait again? (for spec)
4. Under which name does the app stand on the phone and at the top of S01, so that somebody with a code sees that it is the right app for this house? (for user)
5. Which sentence on S01 tells somebody without a code who gives it to them, and does it stand there from the start or only after a touch? (for spec)
6. When somebody types 0, O, 1, I or L, does the sign appear in the field with a hint, or does the field not take it, and what does the hint say? (for spec)

### F07 Share one flat between phones

full sheet; next to F06, S01, S04, S11.

**In short** `in_short`: The second phone types the same flat code on S01 and is in: no set-up, and nobody has to agree. The server keeps every booking with the flat and not with the phone, so all phones show the same list on S04, each can book and cancel, and the limit of 2 counts for all of them together. [Our advice, rests on F07, R15, R03, M08]

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A neighbour who is already in shares the access key by WhatsApp or link. [Found K003, K006]
2. The other person opens the calendar with it and chooses the own flat from a list; there is no registration and no email. [Found K003, K090]
3. The person can book at once. [Found K003]
4. The device remembers the flat and opens directly on the week calendar the next time. [Found K090]

**Details** `app_ways.1.details`

1. A flat can set a 4-digit PIN so that nobody else books or cancels its laundry time. [Found K004]
2. A lost key stands in the apartment settings of every neighbour who is already in; one of them shares it again. [Found K006]
3. The calendar of the building is synchronised in real time on the phones of all neighbours. [Found K007, K074]

**How X05 CourtReserve does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. A club sets a limit for the whole family, for example 5 future reservations; one member has three, another one two (2026-11-05). [Found K132]
2. The family has reached the limit, and every further attempt by anyone in it is blocked (2026-11-05). [Found K132]
3. When a reservation is cancelled, emails go to family members; the admin picks which family roles get them (2026-10-21). [Found K217]

**Details** `app_ways.2.details`

1. There is a number of future reservations for one member and a combined number for the family; for the family only what its own members have booked counts (2026-11-05). [Found K093, K094]

**How X06 bookpoint does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. The admin puts the people of each flat in a group and turns on “Limits per group”; from then on the limits count per flat and not per person. [Found K109]

**How X02 LaundryShare does it** `app_ways.4`

**Details** `app_ways.4.details`

1. Neighbours are invited with a link, an invite code or a QR poster to print. [Found K015]

**How it usually goes** `steps`

1. The second person installs the app and types the code of the flat on S01 (how one gets the code and types it: F06); there is nothing to set up, and nobody has to agree. [Our package F07, S01]
2. The first phone gets no message that a second one is in, because nobody has to agree and the only message between the phones of a flat is M08. [Our advice, rests on F07, M08]
3. S04 on the new phone shows the bookings of the flat, also those that were made on the other phone. [Our package F07, S04]
4. Every phone can book, cancel and change the dryer tick, and it counts for the whole flat. [Our package F07, R10]
5. A booking made on one phone stands on the second phone within 10 seconds, on S02 and on S04; no message comes. [Our package F07, S02, S04]
6. When one phone cancels, the others read “Your flat has cancelled: {day}, {slot}, {machine}.” (M08); a touch on the message opens S04, where the booking is gone. [Our package F07, M08]

**States** `states`

1. First time, The second phone is in: Right after the code S04 already shows the bookings that the flat has made on other phones. [Our package F07, S04]
2. Loading, The bookings of the flat load: Grey shapes stand in the place of the bookings, and not the sentence for a flat without a booking, because the other phone may have booked. [Usual]
3. Done, The other phone has booked: The booking appears on this phone within 10 seconds on S02 and S04, without a message. [Our package F07]
4. Other, The other phone has cancelled: M08 comes: “Your flat has cancelled: {day}, {slot}, {machine}.” The booking is gone from S02 and S04. [Our package F07, M08]
5. Too late, Cancelled on the other phone in the same moment: The booking is cancelled once; the second person reads “This booking no longer exists”. [Our package F07]
6. Full, The flat has 2 bookings: No phone of the flat can book a third slot, also not one that has never booked itself (what S03 shows then: F03). [Our package R03, F03]
7. No internet, One phone has no signal: It shows the bookings as they were loaded last, with “As of 14:05” above them, so what the other phone has just booked can be missing. When the connection is back, the list loads again without a touch. [Our package APP]
8. Not allowed, Signed out by a new code: S01 stands there. Proposed line above the field: “The code of your flat has changed. Ask the caretaker for the new one.” The bookings stay with the flat and are back as soon as the new code is typed. [Our advice, rests on R16, S01]

**Rules, limits, figures** `limits`

1. The number of phones of a flat is not limited, and the same code of 6 letters and digits works on all of them (a guess). [Our package R15, F07]
2. The 2 bookings are counted over all phones of the flat together, not for each phone. [Our package R03]
3. Names of the persons in a flat stand nowhere, nor who of them has booked; and one phone never shows two flats at the same time. [Our package F07]
4. Two of our apps can count for a household too: X06 per flat with a group, X05 per family with a combined number (2026-11-05). [Found K109, K132]

**Special cases** `special_cases`

1. Two people of the flat book on two phones at the same moment and only one more booking is allowed: the first one that arrives counts, the second one is refused as at the limit of 2 (F03), and S04 shows the booking of the other phone. [Our advice, rests on F07, R03]
2. Somebody has a new phone: the same code there brings all bookings, and the old phone stays in until the flat is taken off it (F16). [Our package F07, F16]
3. A phone is lost: the caretaker makes a new code on S11, all phones of the flat are signed out, and each one types the new code once (a guess). [Our package F07, R16]
4. In the caretaker's flat a phone with the caretaker code stays in when the flat gets a new code, while the other phones of this flat are out (a guess); for the caretaker code itself counts R27. [Our package R16, R27]
5. The flat gets a new code while one of its phones is booking: a booking that arrived before the change holds, because the bookings stay with the flat; one that arrives later is refused, and S01 opens. [Our advice, rests on R16, F07]
6. A phone of the flat has refused messages: M08 cannot appear there, so the missing row on S04 and on top of S02 is the only sign; nothing else in the app depends on the message. [Our advice, rests on M08, F07]

**What goes wrong** `goes_wrong`

1. Without a limit per flat a family of four would get four times the washing time of somebody who lives alone. [Found K109]
2. Two people of one flat book twice without knowing of each other (a guess). [Our package F07]
3. Against the double booking the other phone's booking must stand on S02 and S04 before one touches a slot: load both again each time the app comes to the front. [Our advice, rests on F07, S02, S04]
4. Somebody passes the code on outside the flat: the app cannot tell this phone from the others, so only a new code from the caretaker helps. [Our advice, rests on R15, R16]

**What the other side sees** `other_side`

1. The other phones of the flat get M08 when a booking is cancelled, not the phone that cancelled; when one is made they get nothing and see it on S02 and S04. [Our package F07, M08]
2. The caretaker does nothing when a phone is added; only for a lost phone the caretaker opens the flat on S11 and makes a new code. [Our advice, rests on F07, S11]

**Left open by the app's package** `left_open`

1. Which sentence counts when the other phone has already cancelled the booking: “This booking has been cancelled” as in F05, or “This booking no longer exists” as here? [Our advice, rests on F05, F07]
2. What does M08 look like on a phone that has the app open at that moment: a strip at the top, or does only the booking go away? [Our advice, rests on M08]
3. When the flat gets a new code while one of its phones has the app open, does S01 open at once by itself, or only at the next touch or start? [Our advice, rests on R16, S01]
4. Do the other phones of the flat learn that the dryer tick was changed, or do they see it only when they open the booking? [Our advice, rests on F07, R10]
5. Can the people of a flat see anywhere how many phones are in with their code, so that they notice a foreign one? [Our advice, rests on R15, S11]
6. When a second phone is refused because the first one has just booked, does it say that the booking was made on another phone of the flat? [Our advice, rests on R03, F07]

**Advice** `advice`

1. Give each of the two sentences its own moment: “This booking no longer exists” right after the touch on “Cancel booking”, when the other phone was faster; “This booking has been cancelled” on S05 when the page is already open. If one sentence shall do, take the second, because it says what has happened. [Our advice, rests on F05, F07, S05]
2. On a phone with the app open show M08 as a strip at the top in the same words and let it stay until it is touched or pushed away, while the booking leaves the list: a row that goes away without a word looks like a mistake of the app. [Our advice, rests on M08, F07]
3. Let S01 open by itself as soon as the phone learns of the new code, because the old one stops at once and every further touch would only fail. [Our advice, rests on R16, S01]
4. Send no message when the dryer tick is changed; show it on S04 and S05 within the same 10 seconds as a booking, because the washing time itself stays as it was. [Our advice, rests on F07, M08]
5. Leave out a PIN for the flat as in X01: there everybody picks a flat from a list with one key for the whole house, while our code opens one flat only and keeps the others out by itself. [Our advice, rests on K004, K003, R15]
6. Stay with typing the 6 signs on the second phone. An app for station crews lets it scan a QR code from the first phone, “with nothing to type” (2026-11-16), but this needs a page for inviting, and our package wants nothing to set up. [Our advice, rests on K160, F07, R15]
7. Store each booking with the flat and not with the phone, because the limit, the list and the right to cancel are all counted per flat; X06 has to build a group for each flat first, our code already is this group. [Our advice, rests on K109, K132, R03]
8. Leave out family roles and a choice of who is told, as X05 has them, because our app knows no persons and all phones of the flat count the same. [Our advice, rests on K217, F07]
9. Take over the live update of X01 for the phones of one flat, because two people in the same kitchen compare their screens and must see the same list. [Our advice, rests on K007, K074, F07]

**Open points** `open_points`

1. Which sentence counts when the other phone has already cancelled the booking: “This booking has been cancelled” as in F05, or “This booking no longer exists” as in F07, or does each belong to a moment of its own? (for spec)
2. What does M08 look like on another phone of the flat that has the app open at that moment: a strip at the top (for how many seconds), or does only the booking go away? (for spec)
3. When the flat gets a new code while one of its phones is in the middle of booking, does S01 open at once by itself, or only at the next touch or start? (for spec)
4. “This booking no longer exists” stands in F07.states.5, and our package says so itself at F07, for the second of two people of one flat who cancel the same booking at the same time. For the same moment our package says at F05 (F05.states.6, F05.special_cases.4) that S05 says “This booking has been cancelled” and has only the way to S04. Which sentence shall S05 show? We would take “This booking has been cancelled” from F05 for both cases, because it says what happened and the app cannot tell the two cases apart. (for user)

### F08 Block a broken machine

full sheet; next to F11, S06, S08.

**In short** `in_short`: On S08 the caretaker sees the machine, its open reports and its number of bookings and touches “Block”; one question names the bookings and flats that are hit, and after the yes the machine is “blocked” at once in every slot that has not ended, until the caretaker taps “Open again” on the same page. [Our advice, rests on F08, S08, R11, R12, K123, Y06]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The admin opens “Closures” with a button at the top right of the admin panel. [Found Y17]
2. The admin picks the “Closure Type”, a tag such as Weather or Maintenance, as the reason (2026-12-01). [Found K119]
3. The admin sets the exact date and time at which the closure begins and at which it ends (2026-12-01). [Found K120]
4. If wanted, the admin writes a text that explains the reason on the schedulers (2026-12-01). [Found K122]
5. After saving, the dialog “Confirm Closure” appears: it warns that the action cannot be undone, shows the number of bookings that will be canceled and asks to confirm or cancel (2026-12-01). [Found K123]
6. To end the closure, the admin clicks “Delete” on the right side of its row under “Closures” and confirms once more (2026-12-01). [Found K125, Y23, Y17]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Somebody reports the broken machine in two taps. [Found K022]
2. The admin marks the machine out of order. [Found K012, K022]
3. After that everyone is told. [Found K012]

**Details** `app_ways.2.details`

1. The page for one machine is a single column: the name, a short line with the status, a row of problems to choose from, a field for a note, cancel and send side by side, and apart from them a tinted button that puts the machine out of order, with its consequence written below. [Found Y06]
2. Marking a machine out of order brings “no penalty for anyone”. [Found K022]

**How X04 JoulesCloud does it** `app_ways.3`

**Details** `app_ways.3.details`

1. An instrument has one of four statuses: one page writes “Operational, Maintenance, Out of service or Disabled”, another writes “Enabled” in place of “Operational”. [Found K195, K034]
2. Each change of the status is recorded with its reason. [Found K196]
3. An incident can change the status of the instrument and block its use in the meantime. [Found K198]

**How X06 bookpoint does it** `app_ways.4`

**Details** `app_ways.4.details`

1. While a machine is out of order, the admin closes it for booking. [Found K192]

**How it usually goes** `steps`

1. The caretaker comes to S08 by touching the machine on House (S06) or the message “{Flat} reports: {machine} is broken.” (M05); the machine is already chosen with that. [Our package F08, S06, M05]
2. S08 shows the machine, its open reports, how many bookings it has, and the button “Block”. [Our package F08, S08]
3. “Block” stands below the reports as the main button of the page, filled blue with a white word; directly above it stands what it costs, for example “3 bookings of 3 flats”. [Our advice, rests on F08, S08]
4. A touch on “Block” opens a question with the true numbers: “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” [Our package F08]
5. After the yes the machine is “blocked” at once in every slot of the plan that has not ended, and the bookings on it fall away (a guess for the bookings). [Our package F08, R11, R12]
6. S08 stays open after the yes: the word “blocked” stands at the name of the machine, and “Open again” stands in the place of “Block”, so that a mistake can be put right without looking for the page. [Our advice, rests on F08, S08]
7. After the repair the caretaker taps “Open again”: all slots of the machine are free and can be booked again, and its open reports close (a guess for the reports). [Our package F08, R20]
8. On the way back House (S06) shows the machine as “blocked”, and the plan (S02) shows the same word in every slot; nothing has to be loaded by hand. [Our advice, rests on F08, S06, S02]

**States** `states`

1. Loading, S08 opens: The name of the machine stands there at once; grey shapes stand in the place of its reports and of the number of bookings, and the block button works only when the number is there. [Usual]
2. Empty, No open report: In the place of the reports stands “Nobody has reported anything”, and “Block” works all the same, because the caretaker may find the fault without a report. [Our advice, rests on F08, S08]
3. Other, A report comes in while S08 is open: The report appears on S08 by itself, and no strip with the message is shown. [Our package M05]
4. No internet, No connection: “Block” is grey, with “You need a connection to change this” (a guess). [Our package F08, S08, R24]
5. Failed, The connection breaks off after the yes: The machine is not shown as blocked before the block has really arrived. S08 shows “We do not know yet whether washing machine 1 is blocked.” with “Try again” until the state has been read again, because a caretaker who believes the machine is closed goes away while flats go on booking it. [Our advice, rests on F08, R24, S08]
6. Done, Machine blocked: In the plan the machine stands as “blocked” in every slot that has not ended; nobody can book it. [Our package F08, R11, S02]
7. Other, Machine opened again: The slots are free and can be booked by everybody; the old bookings are not back. Flats that had reported the machine read “{Machine} works again. You can use it.” (M07). [Our package F08, M07]
8. Full, Both washing machines blocked: The plan stays, but nothing can be booked; both machines stand as “blocked” in each slot that has not ended. [Our package F08]
9. Too late, Somebody books in the same second: The block wins: the new booking falls away like the others, and the flat gets M02 (a guess). [Our package F08, R12, M02]
10. Not allowed, A flat looks at a blocked machine: Phones without the caretaker code see the word “blocked” in the plan and on House, but neither “Block” nor “Open again”. [Our package R11, F08]

**Rules, limits, figures** `limits`

1. A block starts at once, has no end date and cannot be set for single slots; it lasts until the caretaker opens the machine. [Our package R11, F08]
2. Every flat that had a booking on the machine has its message within 1 minute after “Block”. [Our package F08, M02, M03]
3. A report that was closed by opening the machine stays readable for the flat that sent it for 7 days, then it is deleted (a guess). [Our package R20]
4. A closure in X05 always has an exact beginning and an exact end (2026-12-01, one source). [Found K120]

**Special cases** `special_cases`

1. The machine is running with laundry in it: it can be blocked all the same, and the flat of the running slot gets M02. [Our package F08, M02]
2. When the dryer is blocked, only the dryer ticks fall away; the flats keep their washing machine and read “The dryer is blocked. Your booking on {day}, {slot}, stays, but without the dryer.” (M03; a guess). [Our package F08, R13, M03]
3. A booking arrives while the question is open: the number in the question changes with it, because the caretaker agrees to a number that cannot be brought back. [Our advice, rests on F08, K123]
4. Two phones with the caretaker code have S08 open: when one blocks, the other one changes to “blocked” and “Open again”, so that nobody blocks a second time. [Our advice, rests on R11, S08]
5. The block has arrived, but the answer was lost, and the caretaker touches again: the app loads S08 anew and shows “blocked” with “Open again”. The question does not come a second time, because it would name no bookings and look as if nobody had been hit. [Our advice, rests on F08, R12]
6. One of the bookings that fall away belongs to the caretaker's own flat: it falls away like the others and M02 goes to every phone of this flat, because the caretaker is a flat like all others here. [Our advice, rests on R12, M02, W02]
7. A flat has reported the machine and also has a booking on it: it gets both messages, M06 for the report and M02 for the booking. [Our package M06, M02]

**What goes wrong** `goes_wrong`

1. Blocked by mistake: the caretaker opens the machine again at once, but the bookings do not come back and the flats have to book again; that is why the app asks first (a guess). [Our package F08, R12]
2. A help page for a shared laundry asks people to use another available machine and not to remove the warning signs from one that is marked as out of service. [Found K151]
3. LaundryView, a service that shows the state of laundry machines, has one word, “Unavailable”, for two things: the machine is offline for a while, or it needs to be repaired. [Found K146]

**What the other side sees** `other_side`

1. The flats with a booking on the machine read “{Machine} is blocked. Your booking on {day}, {slot}, has fallen away. Please pick a new time.”, one message for each booking, on every phone of the flat (what they do then: F11). [Our package F08, M02]
2. Flats that had reported the machine read “Thank you for your report. {Machine} is blocked now.” (M06) and, when it is opened again, M07. [Our package F08, M06, M07]
3. All others get no message; they see “blocked” in the plan and on House. [Our package F08, S06]
4. A flat that has lost its booking but had not reported the machine gets no message when it is opened again; it sees the free slots in the plan. [Our package F08, M07]

**Left open by the app's package** `left_open`

1. What does the button say with which the caretaker closes the reports of a machine that works and was never blocked, and does it stand there only while a report is open? [Our advice, rests on R20, S08]
2. How does the question before blocking the dryer read, since no booking falls away but only the dryer ticks? [Our advice, rests on R13, F08]
3. What does each open report on S08 show, and which one stands first when several flats have reported the same machine? [Our advice, rests on S08, M05]
4. Which words stand on the two answers of the question before blocking? [Our advice, rests on F08, K123]
5. What does the question say when the machine has no booking at all, and does the app then ask at all? [Our advice, rests on F08, K123]
6. Does anything remind the caretaker of a machine that is still blocked, since a block has no end date and could be forgotten after the repair? [Our advice, rests on R11, K120]
7. Does M02 also appear on the very phone on which the caretaker has just touched “Block”, when the own flat has lost a booking? [Our advice, rests on R12, M02, W02]

**Advice** `advice`

1. Take over from X05 the question with the number of bookings, because it is the last moment in which the caretaker can still save them. X02 names no such question in what we found. [Our advice, rests on K123, F08, R12]
2. Name the action again on the answer: “Block” in the warning colour and “Do not block” below it. A plain “Yes” and “No” has to be read together with the question, and X05 has “cancel” there, which here could be taken for cancelling the bookings. [Our advice, rests on F08, K123, Y06]
3. Ask also when no booking is hit, with other words: “Block washing machine 1? No booking falls away.” A touch by mistake closes the machine for all 14 flats. [Our advice, rests on F08, K123]
4. For the dryer ask: “Block the dryer? 3 bookings of 3 flats stay, but without the dryer, and the flats are told.” That is the same sentence the flats read in M03. [Our advice, rests on R13, F08, M03]
5. Show a second, quiet button “It works” on S08 only while a report is open and the machine is not blocked: it closes the reports without a question, and the flats that had reported read M07. [Our advice, rests on R20, M07, S08]
6. Show each report as one row with the flat, the day and the time, the newest first, because the newest one tells whether the machine is still broken. [Our advice, rests on S08, M05]
7. Write on House and on S08 since when a machine is blocked, for example “blocked since Monday”, because no end date brings it back by itself as in X05 and the caretaker sees there what was forgotten. [Our advice, rests on R11, K120, S06]
8. Leave out the reason tag, the beginning and the end of X05: our block starts at once and has no end date, so one touch and one yes do what takes a form there. [Our advice, rests on K119, K120, F08]
9. Build the word “blocked” without a reason beside it; the note why a machine is blocked is wanted later, so keep room for one line under the machine on S08. [Our advice, rests on K122, F08, S08]
10. Use one status only, “blocked” or not, and not the four of X04, because every further word would leave a flat asking whether it may wash. [Our advice, rests on K195, K146, R11]
11. Do not tell the whole house as X02 does, because a message to flats without a booking on the machine asks them to do nothing. [Our advice, rests on K012, F08]
12. Let the server check that “Block” and “Open again” come from a phone with the caretaker code; hiding the buttons on the other phones is not enough. [Our advice, rests on R11]

**Open points** `open_points`

1. What does the button on S08 say with which the caretaker closes the reports of a machine that works and was never blocked (R20: “taps that it works”), and does it stand there only while a report is open? (for spec)
2. How does the question before blocking the dryer read, since no booking falls away but only the dryer ticks? (for spec)
3. What does each open report on S08 show (flat, day and time, line), and which one stands first when several flats have reported the same machine? (for spec)
4. What happens when the answer to “Block” is lost on the way although the block has arrived, and the caretaker touches “Block” again: does S08 simply show “blocked”, or does the question come a second time with 0 bookings? (for spec)

### F09 Look after the 14 flats

full sheet; next to F06, S06, S10, S11, S01.

**In short** `in_short`: S10 lists the 14 flats with the number of phones at each; a touch opens S11 with the code of that flat, large and in capital letters, and two buttons: one sends the code, the other, “New code”, replaces it and signs out all phones that got in with the old one. [Our advice, rests on F09, S10, S11, R16, K333]

**How X03 Wash Flow does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The manager creates the property. [Found K042, K024, K292]
2. The manager adds the machines. [Found K042, K024, K292]
3. The manager shares the access code with the tenants. [Found K042, K024, K292]
4. The tenants join with that code, register themselves and can start booking right away. [Found K042, K024, K292, K043]

**Details** `app_ways.1.details`

1. The whole setup takes about 15 minutes per property; the German and the English page say the same. [Found K024, K042]
2. Tenants join with a code, and admins manage buildings and devices in one central place. [Found K043, K025]
3. Each machine is created with its own settings for duration and booking limits. [Found K179]

**How X06 bookpoint does it** `app_ways.2`

**Details** `app_ways.2.details`

1. An admin can always book over the limits, for example for a neighbour who doesn't use a smartphone. [Found K194]

**How X05 CourtReserve does it** `app_ways.3`

**Details** `app_ways.3.details`

1. In the admin panel the button 'Closures' stands at the top right, and each closure row has 'Delete' at its right side. [Found Y17]

**How it usually goes** `steps`

1. The caretaker touches “Flats and codes” on House (S06); the row is there only for the caretaker. [Our package F09, S06]
2. The app asks once which of the 14 flats is the caretaker's own one; the answer counts for all phones with the caretaker code and can be changed on S11 (a guess). [Our package R26]
3. Ask this question right after the first caretaker code has been typed, before the plan opens, because the places “Plan” and “My bookings” show the bookings of the own flat and have nothing to mark as own without the answer. [Our advice, rests on R26, APP]
4. S10 shows how many flats are in the app and the 14 flats, each with its phones, for example “1 phone”. [Our package F09, S10]
5. A touch on a flat opens S11 with its code. The code is there from the first day; nothing has to be set up before it is given away. [Our package F09, S11]
6. On S11 the code stands alone in one line, as the largest text of the page, in capital letters and with a gap in the middle, so that it can be read out in two halves with the phone in one hand. [Our advice, rests on R15, K333]
7. The caretaker reads the code out to the flat, or sends it. [Our package F09, S11]
8. “Send the code” opens the phone's own list of ways to send, and the caretaker picks one there; our app cannot offer an address itself, because it knows no phone number and no e-mail address of the people. [Our advice, rests on F09, S11]
9. Proposal for the text that is sent: “The code of {flat} for the laundry room is K7M 4RP. Type it on the first page of the app. You get the app here: {link to the store}”, with the name of the flat, its code and the link to the app in the store. The field on S01 must take the code with and without the gap and in small letters (see F06). [Our advice, rests on F09, S01, R15, P06]
10. When somebody has moved, the caretaker opens the flat on S11 and touches “New code”. [Our package F09, S11]
11. The app asks once before it does it: “Make a new code for Flat 9? 2 phones have to type it again. The bookings stay.”, with the name of the flat, the true number of its phones and the buttons “New code” and “Keep it”, because one touch puts out every phone of the flat and there is no way back to the old code. [Our package S11, F09]
12. The new code takes the place of the old one on S11, with the line “New code made. Now give it to the flat.” above “Send the code”, because the people get no message on the phone and only the caretaker can tell them. [Our advice, rests on R16, S11]
13. The people of the flat type the code on S01 (see F06), and shortly after S10 shows “1 phone” there. That is the sign that the code has arrived. [Our package F09, S01, S10]
14. When the caretaker goes back from S11 to S10 after “New code”, S10 loads the phones again: this flat stands without a phone, and the number of flats in the app at the top is one lower, until somebody has typed the new code. [Our advice, rests on S10, S11, R16]

**States** `states`

1. First time, Only the caretaker's own flat is in the app: S10 says “1 of 14 flats is in the app. Touch a flat to send its code.” The caretaker's own flat shows its phone and “my flat”, all others “no phone yet”. Each already has its code on S11, so the caretaker can start with any of them. [Our package F09, S10]
2. First time, Own flat not chosen yet: The caretaker is asked once which flat is the own one and picks it from the 14 (a guess). [Our package R26]
3. Loading, The list of flats opens: The names of the flats stand there at once, and grey shapes stand in the place of the number of phones until it has loaded. [Usual]
4. Waiting, Code given, nobody in yet: The flat stands on S10 without a phone until somebody types the code. The caretaker can open S11 and read out or send the same code again; it stays the same as long as “New code” is not touched. [Our advice, rests on F09, S10, S11]
5. Done, The flat is in: S10 shows “1 phone” at this flat, and the flat counts in the number of flats in the app. [Our package F09, S10]
6. Done, New code made: S11 shows the new code in the place of the old one with “New code made. Now give it to the flat.”; on S10 the flat has no phone until somebody has typed it. [Our advice, rests on R16, S11, S10]
7. No internet, No connection: “New code” is grey, and below it stands “You need a connection to …”. Nothing waits and is sent later; when the connection is back the button works again. [Our package APP]
8. No internet, The words under the grey button: The sentence of our package reads here “You need a connection to change this”. The code on the page stays valid, so “Send the code” is not grey when the code has been loaded. [Our advice, rests on APP, F09, S11]
9. Failed, The new code could not be made: The old code stays on the screen and stays valid, and a short line says that no new code was made; the button can be touched again. [Usual]
10. Failed, The answer was lost on the way: Nobody knows whether the old code still counts. S11 takes the code away, says “Checking which code counts …”, keeps “New code” grey and asks for the flat again by itself as soon as there is a connection; then it shows the code that is valid. A code that perhaps no longer works is never left standing there to be read out. [Our advice, rests on APP, R16]
11. Not allowed, A phone with the ordinary code: On House the row “Flats and codes” is missing, also on a phone of the caretaker's own flat that got in with the ordinary code (a guess). [Our package R17, S06]
12. Other, A flat with silent phones: A phone from which the app has not been opened for 30 days no longer counts on S10. It stays signed in and counts again as soon as the app is opened (a guess). [Our package R30]

**Rules, limits, figures** `limits`

1. The house has 14 flats. None can be added and none deleted, and all 14 have a code from the first day. [Our package F09]
2. A code has 6 letters and digits, without 0, O, 1, I and L (a guess). [Our package R15]
3. One code works on as many phones as the flat likes and has no end date; it ends only when the caretaker makes a new one (a guess). [Our package R15]
4. A phone counts on S10 for 30 days after the app was last opened on it (a guess). [Our package R30]
5. Exactly one caretaker code is valid at any time. A new one stops the old one at once on all other phones; the phone on which it was made stays signed in (a guess). [Our package R17, R27]
6. Signs that look alike in a code, from an answer on a programming questions site of 2012-03-25: O, 0, Q and D; I, L and 1; B and 8; Z and 2; S and 5; 7 and T; U, V and Y (1 source). [Found K333]
7. Letters that sound alike when they are read aloud in English, from the same answer of 2012-03-25: P, B, V, D, T and E; M and N; S, F and X (1 source). [Found K334, K335]
8. A residents list of another service has three quick filters above it: “Active” (has signed in), “Invited” (has an invite, not signed in yet) and “Created” (not invited) (1 source). [Found K218]
9. The same residents list has the columns Name, Email, Phone, Last Invited, Status, Channel and Last Active (1 source). [Found K219]

**Special cases** `special_cases`

1. A flat has lost its code: the caretaker opens the flat on S11 and reads it out; no new one is needed. “New code” would sign out the phones of the flat that still work. [Our package F09, S11]
2. New people move in while the flat still has bookings: the bookings stay with the flat, and the new people can cancel them (a guess). [Our package R16, F09]
3. The caretaker makes a new code for the own flat: phones with the caretaker code stay in, only the phones that got in with the ordinary code of that flat are out (a guess). [Our package R16, R27]
4. Two phones with the caretaker code have the same flat open and one makes a new code: S11 on the other phone must load again before the code is sent or read out, at the latest when the app comes back to the front, because the old code opens nothing any more. [Our advice, rests on R16, S11]
5. A phone of the flat has no connection while the new code is made: it still shows the plan as it was loaded last, but it cannot book or cancel; with the next connection it is signed out and shows S01. [Our advice, rests on R16, APP]
6. The caretaker makes a new code and closes the app before telling anybody: nothing is lost, S11 shows the new code whenever the flat is opened again. [Our advice, rests on R16, F09, S11]
7. The caretaker code is lost and no phone with it is signed in any more: only the person who set up the app can give out a new one (a guess). No button on our screens can help here. [Our package R27]

**What goes wrong** `goes_wrong`

1. The caretaker forgets the new code after a move: the people who have moved out can go on booking for the flat until “New code” is touched (a guess). [Our package F09, R16]
2. A code has got into wrong hands: “New code”, then tell the flat. [Our package F09]
3. A letter is misheard when the code is read out, because our code may hold B, D, E, P, T and V, or M and N, which sound alike in English. So “Send the code” is the filled button on S11, and somebody who reads out says a word with each letter (“M as in Monday”). [Our advice, rests on K334, K335, R15, S11]
4. “New code” while the flat has a wash running: its people cannot see or cancel their bookings on the phone until they have the new code. The question before “New code” therefore says how many phones have to type it again. [Our advice, rests on R16, F09, S11]

**What the other side sees** `other_side`

1. The people of the flat read on S01 “The code of your flat has changed. Ask the caretaker for the new one.” They get no message on the phone. [Our package F09, S01]
2. The other flats notice nothing of a new code. [Our package F09]
3. The bookings of the flat stay on the plan with the flat on them, also while none of its phones is signed in (a guess). [Our package R16]

**Left open by the app's package** `left_open`

1. On which page does the caretaker see the caretaker code and make a new one: S11 of the own flat, S10 or another page? [Our advice, rests on R27, S11]
2. How is the own flat changed on S11: with a button on the page of the new flat or with a list of the 14, and does the app ask before? [Our advice, rests on R26, S11]
3. Does the text that is sent also name the house? [Our advice, rests on F09]
4. Does S10 tell a flat that never got in from one whose phones have been silent for 30 days, as the residents list of another service tells “Created” from “Active”? [Our advice, rests on R30, K218]
5. Does a phone with the caretaker code count on S10 as a phone of the caretaker's own flat? [Our advice, rests on R26, R30, S10]
6. Can the caretaker read a code out in the cellar without a connection? Our package names the plan, the own bookings, the state of the machines and the closed days as readable without internet, but not the codes. [Our advice, rests on APP, F09]
7. How does a flat without a smartphone get a washing time? X06 lets the admin book for a neighbour who doesn't use one; our package says nothing about it. [Our advice, rests on K194, F09]
8. Do the codes also leave out the other signs that look alike (Q and D, B and 8, Z and 2, S and 5, 7 and T, U, V and Y)? R15 leaves out only 0, O, 1, I and L. [Our advice, rests on R15, K333]
9. What does another phone read that was signed in with the old caretaker code: the sentence on S01 about the code of the flat, or words of its own? [Our advice, rests on R27, S01]

**Advice** `advice`

1. Show the caretaker code on S11 of the own flat, below the ordinary code, as a block of its own with the heading “Caretaker code”, the line “Opens your flat and the pages for looking after the house. Keep it for yourself.” and its own button “New caretaker code”. S11 is already the page for codes, and side by side the two are not mixed up when one is passed on in the flat. [Our advice, rests on R27, R17, S11]
2. Change the own flat with a row “This is my flat” on S11 of the new flat, and ask once before it counts, because it changes for whom all phones with the caretaker code book. A list of the 14 is not needed: S10 already is that list. [Our advice, rests on R26, S11]
3. Write codes only in capital letters and in a typeface in which B and 8, S and 5, Z and 2 differ plainly, because these pairs are still possible in our codes. [Our advice, rests on K333, R15]
4. Show at each flat only the number of phones and no word like “Invited”, because our app cannot know whether the caretaker has already told somebody a code. [Our advice, rests on K218, F09]
5. Leave out columns such as “Name”, “Email” and “Phone”, because our house keeps no names and no addresses of the people; the flat is the only heading of a row. [Our advice, rests on K219, F09]
6. Leave out every step for creating a house, a machine or a flat that X03 has: the 14 flats and their codes are there from the first day, so our caretaker needs only the last of its steps, passing the code on. [Our advice, rests on K042, K179, F09]
7. Keep one code per flat. X03 hands the tenants of a property its access code, and X01 gives the whole house one shared key and lets each person pick the flat; with one code per flat nobody can pick a wrong flat, and a move signs out one flat and not the house. [Our advice, rests on K042, X01, R16]
8. Put no button into the rows of S10. X05 has 'Delete' at the right side of each closure row, but “New code” signs out a whole flat, and a slip in a list of 14 rows would hit the wrong one; it stands only on S11, below the code and apart from “Send the code”. [Our advice, rests on Y17, R16, S10, S11]

**Open points** `open_points`

1. On which page does the caretaker see the caretaker code and make a new one (R27): on S11 of the own flat beside its ordinary code, on S10, or in the settings? (for spec)
2. How does the caretaker change on S11 which flat is the own one: a button on the page of the new flat, or a list of the 14, and does the app ask before it counts for all phones with the caretaker code? (for spec)
3. What does the caretaker see on S11 when the new code was made but the answer was lost on the way, since the old code would then still stand there although it no longer works? (for spec)

### F10 Report a broken machine

full sheet; next to F08, S06, S07, S08.

**In short** `in_short`: A touch on the machine on House opens S07 with this machine already chosen, and a touch on “Send” is enough: two touches, as many as in X02. One line of up to 200 letters can be added, and the report then stands below with a word that changes from “sent” to “blocked” or “works again”. [Our advice, rests on F10, S06, S07, R19, K022]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The person opens a sheet for one washer. It is a single column: the name of the machine, below it a short status line. [Found Y06]
2. In a row of pills the person chooses the problem; below it stands a field for a note. [Found Y06]
3. Cancel and send stand side by side at the end of the form; the whole report takes two taps. [Found Y06, K022]
4. The admin can then mark the machine out of order. [Found K012, K022]
5. Once it is marked, everyone is told. [Found K012]

**Details** `app_ways.1.details`

1. Anyone can report a broken machine, not only the person who has booked it. [Found K012]
2. When an admin marks a machine out of order, there is “no penalty for anyone”. [Found K022]
3. On the same sheet stands a separate, tinted out-of-order button, with a sentence below it that says what follows from it. [Found Y06]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. A person reports the problem from a booking or from the own progress page. [Found K035]
2. A technician gives the incident a severity: Low, Medium, High or Critical. [Found K197]
3. The incident is assigned to a technician and then resolved. [Found K197]

**Details** `app_ways.2.details`

1. An incident can change the status of the instrument and block its use in the meantime. [Found K198]
2. Anyone can report; technicians sort the reports and resolve them. [Found K035]

**How it usually goes** `steps`

1. On House (S06) the person touches the machine that is broken, or the button “Report a machine”. [Our package F10, S06]
2. S07 opens with washing machine 1, washing machine 2 and the dryer to choose from; the machine touched on House is already chosen. [Our package F10, S07]
3. After the button “Report a machine” none of the three is chosen, and “Send” stays grey until one is; so nobody reports washing machine 1 only because it stands first. [Our advice, rests on F10, S07]
4. One can add one line of up to 200 letters, for example “The water stays in”; the report also goes without it (a guess). [Our package F10, R19]
5. The field starts one row high and grows with the text while one types, without a handle to pull. In React Native this needs “multiline”, which is off by default; “onContentSizeChange”, which tells the new height, comes only with it. The return key closes the keyboard and makes no new row, because the report has one line. [Our advice, rests on K339, K435, K436, R19]
6. At first no counter stands at the field; from 180 letters on it shows how many are left of 200, for example “12 left”. At 200 the field takes no more (React Native: “maxLength”), so no text for “too long” is needed. [Our advice, rests on S07, R19, K434]
7. A touch on “Send” sends the report, and it stands below on S07 as “sent”. [Our package F10]
8. After “Send” the page stays open, the field is empty again and the new report stands on top of the own reports. Back on House the machine carries “reported”, also for the flat that sent it. [Our advice, rests on F10, S07, S06]
9. The word at the report becomes “blocked” when the caretaker blocks the machine (see F08), and “works again” when the report is closed (a guess). [Our package F10, R20]

**States** `states`

1. Empty, No report sent yet: S07 shows only the form: the three machines, the line and “Send”. Nothing stands below it, no heading and no sentence, because the form itself says what can be done here. [Our advice, rests on F10, S07]
2. Loading, S07 opens: The machines stand there at once; grey shapes stand below in the place of the own reports until they have loaded. [Usual]
3. No internet, No internet: “Send” is grey, below it stands “You need a connection to …”, and what was typed stays. Nothing is sent later by itself: one touches “Send” when the connection is back (a guess). [Our package F10, R24, APP]
4. Failed, The connection breaks off while sending: The report does not appear below, the typed line stays in the field, and a short line says that it was not sent; the button can be touched again. [Usual]
5. Waiting, Report sent: The report stands below as “sent”. The machine can still be booked, and the flat has nothing more to do. [Our package F10]
6. Full, The 200 letters are used up: No letter is left, and further ones do not appear; there is no red field, because ordinary typing can never go over the limit. “Send” stays usable. [Our advice, rests on S07, K338, R19]
7. Not allowed, The machine is already blocked: The machine stands on S07 as “blocked” and cannot be chosen; the others can (a guess). [Our package F10, R28]
8. Too late, The flat has an open report about this machine: In place of the form stands “You have reported this machine on Tuesday” (a guess). [Our package F10, R19]
9. Done, The report is closed: The report reads “works again” and stays readable for this flat for 7 days. As it is closed, the flat can report the machine anew (a guess). [Our package F10, R20, R19]

**Rules, limits, figures** `limits`

1. A report names one machine and can have one line of at most 200 letters (a guess). [Our package R19]
2. A flat has at most one open report per machine; it counts for the flat, not for the phone (a guess). [Our package R19]
3. A closed report stays readable for the flat that sent it for 7 days, then it is deleted (a guess). [Our package R20]
4. Within 1 minute after “Send” the caretaker's phone shows M05. [Our package F10, M05]
5. A laundry operator's help page asks for four things in a report: the machine number, the laundry room, the time it happened and whether the clothes were affected (1 source). [Found K149]
6. In a government design system one setting for the maximum length turns on both the hard limit and a live counter below the field; ordinary typing can never exceed it (1 source, 2026-11-11). [Found K336, K338]
7. The same design system tells screen readers the rest in words, “9 characters remaining”, about a second after typing pauses and not on every keystroke; the visible counter is hidden from them (2026-11-11). [Found K340]

**Special cases** `special_cases`

1. Several phones in one flat: the sentence “You have reported this machine on Tuesday” and the own reports appear on all of them, not only on the phone that sent the report, because the open report belongs to the flat. [Our advice, rests on F10, R19]
2. Another flat has reported the machine already: one can report it all the same, and the caretaker sees both. [Our package F10]
3. The caretaker blocks the machine while somebody is typing: “Send” brings no report, S07 shows the machine as “blocked” and says under “Send”: “This machine is blocked already. The caretaker knows.” The typed line stays until the person leaves. [Our advice, rests on R28, F10, S07]
4. Two phones of one flat report the same machine in the same moment: the first report counts, the second phone gets no error but the sentence that the flat has already reported this machine. [Our advice, rests on R19]
5. The caretaker taps that the machine works, but it fails again: the flat sends a new report, because the old one is closed; the caretaker gets M05 again. [Our advice, rests on R19, R20]
6. The caretaker finds the fault alone: no report, the caretaker blocks at once on S08. Others in the caretaker's flat report from their phones with the code of the flat. [Our package F10, S08]

**What goes wrong** `goes_wrong`

1. Not every stop is a fault: with an unbalanced load a Samsung machine stops the spin for safety, and Samsung writes “This is not a fault” (2025-02-19). [Found K256]
2. Two faults people can look at themselves, from the same Samsung list: the door is not fully closed or something is trapped in it, and the water tap is not opened fully (2025-02-19). [Found K253, K255]
3. Two that come from washing: “Too much foam is detected”, and an “Overflow error” that can come from too much washing powder or liquid (Samsung, 2025-02-19). [Found K257, K258]
4. Two that need more: a “Water drainage issue”, where the drain pump filter is cleaned, and “Water heater not functioning”, where Samsung sends people to its service centre (2025-02-19). [Found K252, K254]
5. For washing that is stuck or a machine that stopped mid-cycle, a laundry operator asks people to stay nearby or speak to the reception straight away. [Found K152]
6. The caretaker does nothing: the report stays “sent”, and the machine can still be booked. [Our package F10]
7. So the next flat stands in front of a machine nobody has looked at. The word “reported” on House is its only warning; it must stand directly at the machine and not on a page below. [Our advice, rests on F10, S06]

**What the other side sees** `other_side`

1. The caretaker gets “{Flat} reports: {machine} is broken.” on every phone with the caretaker code; one touch opens the machine on S08, where the line of the flat stands (see F08 for what follows). [Our package M05, F10, S08]
2. If S08 is already open for this machine, the report appears there and no strip is shown. [Our package M05]
3. The other flats see on House only “reported” at the machine, not which flat it was and not the line. [Our package F10, S06]
4. A phone with the caretaker code is asked at the first opening of House whether the app may send messages, because reports arrive there (a guess). [Our package R29]

**Left open by the app's package** `left_open`

1. When the flat has an open report about washing machine 1, does the sentence take the place of the whole form, or can the other two machines still be chosen? [Our advice, rests on R19, F10]
2. What does a touch on a blocked machine on House open for a flat? [Our advice, rests on R28, S06]
3. Does “Report a machine” also stand on House on a phone with the caretaker code? [Our advice, rests on F10, S06, S08]
4. What does an own report show besides its word: the machine, the day, the time, the typed line? [Our advice, rests on F10, S07]
5. How is the day written in “You have reported this machine on Tuesday” when the report is older than a week? [Our advice, rests on F10, R19]
6. Can a flat take back a report that was sent for the wrong machine? Until the caretaker closes it, the flat cannot change it. [Our advice, rests on F10, R19]
7. Does S07 name, before sending, what is not a fault or can be checked at once: a door not fully closed, a tap not opened, an unbalanced load? [Our advice, rests on K253, K255, K256, S07]
8. Where does the caretaker notice a new report when the phone does not allow messages: only on House, or also on the plan? [Our advice, rests on R29, M05]
9. Is the typed line kept when somebody leaves the page before sending and comes back? Our package says it only for the missing connection. [Our advice, rests on F10, R24]

**Advice** `advice`

1. Keep the three machines choosable at the top of S07 at all times and let the sentence “You have reported this machine on Tuesday” take the place only of the line and “Send”. The limit is one open report per machine, so a flat that has reported washing machine 1 must still be able to report the dryer. [Our advice, rests on R19, S07, F10]
2. Let a touch on a blocked machine on House open S07 as every other machine does, with this one shown as “blocked” and none chosen. A row that does nothing looks broken, and the person may have come to report the machine beside it. [Our advice, rests on R28, S06, S07]
3. On a phone with the caretaker code leave out “Report a machine”, and let a touch on a machine on House open S08: the caretaker does not report but blocks there at once. [Our advice, rests on F10, S08, S06]
4. Show each own report in two rows: the machine in bold with its word (“sent”, “blocked”, “works again”) at the right edge, below it the day and the typed line, cut after two rows of text. The day is needed to know the report again, the line to see what the caretaker reads. [Our advice, rests on F10, S07, Y06]
5. Write only the weekday as long as it is clear, and the date as soon as the report is a week old: “You have reported this machine on {date}”. After a week “Tuesday” could mean two days. [Our advice, rests on F10, R19]
6. Start at the machine. A laundry service puts “Report A Problem” into its menu and has the machine named in a form; touching the machine on House saves this choice and keeps our way at the two taps of X02. [Our advice, rests on K022, K147, F10]
7. Do not start at a booking as X04 also allows: as in X02 anyone may find the fault, also somebody without a booking. [Our advice, rests on K035, K012, F10]
8. Leave out the row of problems to choose from that X02 has. Our report is a machine and at most one line, and “Send” works without the line, so a person with a basket in one arm need not decide what the fault is called. [Our advice, rests on Y06, R19]
9. Leave out the severity and the assigning of X04, because there is one caretaker, who looks at the machine and decides alone. [Our advice, rests on K197, R19]
10. Do not let a report block the machine as an incident can in X04, because our rule leaves this decision to the caretaker. [Our advice, rests on K198, R19]
11. Do not ask for the room or the time: there is one laundry room, and the report carries its own time. [Our advice, rests on K149, F10]
12. Show the example in plain words as grey text in the empty field, “The water stays in”, and not a name like “Water drainage issue”, because people write down what they see. [Our advice, rests on K252, F10]
13. Show at each machine on S07 whether it is “blocked” or already “reported”. A laundry operator has to ask people to look this up on another page before they report; ours can stand where the machine is chosen. [Our advice, rests on K150, S07, S06]
14. Do not let a screen reader read “12 left” after each letter; let it say how many letters are left once typing pauses, as the design system does. [Our advice, rests on K340, S07]

**Open points** `open_points`

1. When the flat has an open report about washing machine 1, does the sentence “You have reported this machine on Tuesday” take the place of the whole form, or can the other two machines still be chosen above it? (for spec)
2. What does a touch on a blocked machine on House open for a flat: S07 with another machine to choose, a line that says it is blocked, or nothing? (for spec)
3. Does the button “Report a machine” also stand on House on a phone with the caretaker code, and what does it open there, since the caretaker sends no reports? (for spec)
4. What does one own report on S07 show besides its word “sent”, “blocked” or “works again”: the machine, the day and the time, the typed line? (for spec)
5. How is the day written in “You have reported this machine on Tuesday” when the report is older than a week? (for spec)

### F11 Hear when my booking falls away

full sheet; next to F08, F15, F02, S04, S05, S02, S08, S09.

**In short** `in_short`: Within 1 minute a push message with the day and the slot (M02, M03 or M04) goes to every phone of the flat; a touch opens My bookings (S04), where the booking stands struck through with the reason and “Pick a new time” beside it, or the booking itself (S05) when only the dryer is missing. [Our advice, rests on F11, M02, M03, M04, R22, K170]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The admin cancels the booking of a member. [Found K124]
2. The booking disappears from the scheduler in the member portal (2026-12-01). [Found K124]
3. The member gets an email notification. [Found K124]
4. The reason of the cancellation stands in the email to each player, if the club has switched this on (2026-10-19). [Found K286]

**Details** `app_ways.1.details`

1. Clubs can reach members in three ways, for example about last-minute court changes: email, text message and push alerts of the app. The page about cancelling a booking names only the email. [Found K154, K039]
2. On the locked phone two alerts from a club stand stacked below the large clock. [Found Y10]
3. When an admin takes a member out of an event, the field “Reason” is optional, and a switch “Send Withdrawal Notice to Registrant” decides whether the member is told by email (2026-10-19). [Found K128]
4. The dates of an event that were taken away do not vanish: they move to the tab “Canceled” inside the member's “Events” tab (2026-10-19). [Found K129]
5. Family members get the cancellation email too; the admin picks which family roles receive it (2026-10-21). [Found K217]
6. For a closed court the admin can add an optional text that explains the reason on the schedulers (2026-12-01). [Found K122]
7. 'My Bookings' is reached from a bar at the bottom of the app; on the web portal from the top right. [Found Y16]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Anyone reports a broken machine. [Found K012]
2. The admin marks it out of order, and everyone is told, not only those who have booked it. [Found K012]

**How it usually goes** `steps`

1. The caretaker blocks a machine or the dryer on S08 (F08), or closes a day on S09 (F15). Every booking on it whose slot has not ended falls away; when the dryer is blocked only the dryer tick falls away (a guess). [Our package F11, S08, S09, R12, R14]
2. One message per booking goes to every phone of the flat within 1 minute. [Our package M02, M03, M04]
3. Washing machine blocked: “{Machine} is blocked. Your booking on {day}, {slot}, has fallen away. Please pick a new time.” [Our package M02]
4. Dryer blocked: “The dryer is blocked. Your booking on {day}, {slot}, stays, but without the dryer.” [Our package M03]
5. Day closed: “The laundry room is closed on {day}. Your booking {slot} has fallen away. Please pick a new time.” [Our package M04]
6. Send these three with the priority 'high'. Without a priority Expo treats a message as 'default'; 'high' makes it most likely that an Android phone shows it, and here somebody may already be on the way down with a full basket. [Our advice, rests on K295, K296, F11]
7. A touch on M02 or M04 opens My bookings (S04), a touch on M03 the booking itself (S05). [Our package F11, M02, M03, M04]
8. The message carries its target in its data (S04, or S05 with the number of the booking), and the app goes to it after the touch, also when it was closed before. The way back leads from S04 to the plan and from S05 to My bookings (S04). [Our advice, rests on K274, K170, F11, S05]
9. On S04 the booking is struck through, with the reason, and beside it stands “Pick a new time” (a guess). [Our package F11, R22]
10. “Pick a new time” leads to booking (F02). It works at once, because a booking that has fallen away no longer counts towards the 2 (a guess). [Our package F11, R04]
11. “Pick a new time” opens the plan on the day of the lost booking, or on the next open day when that day is closed, because the washing was planned for that day; from there it is the same way as each booking: a touch on a slot, S03, “Book”. [Our package S04, F11, S02]

**States** `states`

1. Done, The message arrives: The locked phone shows M02, M03 or M04 with the day and the slot. A touch opens S04, or S05 when only the dryer is missing. [Our package F11, M02, M03, M04]
2. Other, The app is open: The text appears for 5 seconds as a strip at the top, and the list is up to date. [Our package F11]
3. Not allowed, The phone does not allow messages: No message comes. The next time the app is opened, the short line “Your booking on Friday has fallen away” stands on top of the plan, and S04 shows the booking struck through with its reason. [Our package F11, S02, S04]
4. First time, A phone that was never asked: When My bookings is opened for the first time while the flat has a booking, the phone asks whether the app may send messages. Until then only the lines on S02 and S04 tell of the loss (a guess). [Our package R29, S04]
5. No internet, No signal in the cellar: No message arrives. It arrives when the connection is back, as long as the slot has not ended; until then the app shows the booking as it was loaded last, with “As of 14:05” above it. [Our package APP]
6. Loading, The app opens from the message: My bookings opens at once, and grey shapes stand in the place of the bookings until the list has loaded. [Usual]
7. Failed, The list cannot be loaded after the touch: A short line says that the list could not be loaded, with a button to load it again; the message on the phone has already told the loss. [Usual]
8. Too late, Touched after the end of the slot: S04 opens without the old booking; what else is booked stands there as usual (a guess). [Our package F11, R22]
9. Waiting, Fallen away, no new time chosen: The booking stays struck through on S04, with the reason and “Pick a new time”, until its slot would have ended. It does not count towards the 2 (a guess). [Our package F11, R22, R04]
10. Other, Only the dryer is missing: On S04 the booking is not struck through, because it holds. In the place of its dryer tick stands “without dryer, it is blocked”, and on S05 “The dryer is blocked” stands in place of the tick; there is no “Pick a new time”. [Our advice, rests on M03, F11, R13, S04, S05]

**Rules, limits, figures** `limits`

1. A message is on the phones of the flats concerned within 1 minute after the block or the closing. [Our package F11, M02, M03, M04]
2. With the app open the strip stands at the top for 5 seconds. [Our package F11]
3. A flat has at most 2 bookings that count, so one block or one closed day brings it at most two messages, one for each booking (a guess). [Our package R04, F11]
4. The struck-through booking stays on S04 until its slot would have ended, then it goes by itself (a guess). [Our package R22]
5. For public bookings in the US and Canada, X05 does not let people switch off the text messages about changes to a booking, because it calls them “essential” (2026-12-09, 1 source). [Found K086]

**Special cases** `special_cases`

1. Two bookings of one flat fall away, for example both machines on a closed day: two messages come, and both bookings stand struck through on S04 (a guess). [Our package F11, R04]
2. The slot is running and the laundry is in the machine: the message comes all the same, and the flat empties the machine as far as that is possible (a guess). [Our package F11, R12]
3. The caretaker opens the machine again a moment later: the booking stays fallen away and does not come back (a guess). [Our package R12]
4. After such an opening the booking stays struck through, its reason on S04 ends with “It is open again.”, and “Pick a new time” may well lead to the very same slot, now free again: the flat that is quickest gets it. [Our advice, rests on R12, F11, S04]
5. A second phone of the flat that has never booked has not been asked about messages: it shows none, only the lines on S02 and S04, until My bookings is opened there (a guess). [Our package F11, R29]
6. The caretaker's own booking falls away by the own block: the phones of this flat get M02 like all others, and on the phone in the caretaker's hand it comes as the strip. [Our advice, rests on F11, W02, M02]
7. Give each message an end, the end of its slot, when it is sent. Otherwise a phone that finds a signal only in the evening shows the loss of a slot that is long over. [Our advice, rests on APP, M02]

**What goes wrong** `goes_wrong`

1. Somebody stands with a full basket in front of a broken machine: this is what the message is there to prevent. [Our package F11]
2. A booking that simply disappears, as from the scheduler in X05, leaves the person searching for it. X05 itself keeps canceled event dates in a tab “Canceled”; ours stays in its place on S04, struck through and with its reason. [Our advice, rests on K124, K129, R22]
3. The message is swiped away unread, or the strip is gone after 5 seconds: so the line on S02 and the struck-through booking on S04 stand on every phone of the flat, not only on those that allow no messages. [Our advice, rests on F11, S02, S04]

**What the other side sees** `other_side`

1. Every phone of the flat gets the message, not only the one that booked. [Our package F11]
2. The other flats get no message; they see “blocked” or “closed” in the plan. [Our package F11]
3. The caretaker reads before the block which bookings and flats it hits (F08, F15), and afterwards need not ring at any door because of it. [Our advice, rests on F11, W02]

**Left open by the app's package** `left_open`

1. What becomes of “Pick a new time” and of the line on top of the plan once the flat has booked a new time? R22 settles only the struck-through booking itself: it stays until its slot would have ended. [Our advice, rests on F11, R22, S02]
2. Does the loss of the dryer alone also put a line on top of the plan and a mark on S04, and until when? [Our advice, rests on M03, S02, S04]
3. When two bookings have fallen away, do two lines stand on top of the plan or one? [Our advice, rests on F11, S02]
4. Does a touch on the strip open the same page as the message, and what happens to a booking on S03 that somebody has just begun? [Our advice, rests on F11, S03]
5. What does the strip show when two messages arrive in the same second in the open app? [Our advice, rests on F11]
6. Do “{Machine} is blocked” (M02), “The dryer is blocked” (M03) and “The laundry room is closed on {day}” (M04) stand as a bold heading above the rest of the message, or does the flat read each message as one text? [Our advice, rests on M02, M03, M04]
7. Does a flat still get M02 when it cancels the booking itself in the same second in which the machine is blocked? [Our advice, rests on R12, F11]
8. Does the caretaker see anywhere that a flat has no phone that allows messages? [Our advice, rests on F11, W02]

**Advice** `advice`

1. Let “Pick a new time” stand at the struck-through booking as long as the flat has fewer than 2 bookings that count, and take it away when it has 2. The app cannot know whether a new booking is meant to replace the lost one, but it knows whether another one is possible. [Our advice, rests on R22, R04, F11]
2. Let the line on top of the plan go on a phone as soon as S04 (for M03: S05) has been opened on it, and at the latest when the slot would have ended. It is there so that the loss is seen; after that S04 keeps it. [Our advice, rests on F11, S02, S04]
3. Give M03 its line on top of the plan too, with the same words as the message: a flat that finds out only in the cellar that it has no dryer stands there with wet washing. [Our advice, rests on M03, S02]
4. Put only one line on top of the plan. For one loss it is “Your booking on Friday has fallen away”, for two “Two of your bookings have fallen away.”; a touch opens S04, which names both with day, slot and reason. Two lines would push the plan itself down. [Our advice, rests on F11, S02, S04]
5. Let a touch on the strip open the same page as the message. Without a touch S03 stays as it is, and nothing chosen there is lost; only when the blocked machine is the one just chosen does it turn “blocked” there. After a touch the choice on S03 is dropped, because nothing is booked before “Book”. [Our advice, rests on F11, S03, S04, R12]
6. Show two strips one after the other, 5 seconds each, the earlier slot first; if the first is touched, the second does not come, because S04 shows both. On the locked phone the two messages stand stacked by themselves, as two alerts do in a picture of X05. [Our advice, rests on F11, Y10]
7. If the messages get a heading, take the first sentence (“{Machine} is blocked”, “The dryer is blocked”, “The laundry room is closed on {day}”) and leave the rest as the text, so that the reason is read at once and the day and the slot are not cut off. [Our advice, rests on M02, M03, M04]
8. Take over from X05 that the message itself names the reason, but always and not as a setting, and only that the machine is blocked or the day is closed; why the machine is broken is not told. [Our advice, rests on K286, F11]
9. Give the caretaker no switch for telling the flats or not, as X05 has, because a flat that is not told stands with a full basket in front of a broken machine. [Our advice, rests on K128, F11]
10. Leave out a choice of who in the flat is told, because our app knows no persons and all phones of the flat count the same. [Our advice, rests on K217, F11]
11. Do not tell everyone as X02 does, only the flats whose booking no longer holds, because for the others nothing has changed. [Our advice, rests on K012, F11]
12. Use push messages only, not the email and text message X05 also has: our app knows no address and no number of the people. What push cannot reach, the lines on S02 and S04 tell. [Our advice, rests on K154, F11]
13. Tie these messages to no switch of our app, as X05 allows none for its text messages, because they report a loss and are not a reminder; only the settings of the phone can stop them. [Our advice, rests on K086, F11]

**Open points** `open_points`

1. What becomes of the struck-through booking, its button “Pick a new time” and the line on top of the plan once the flat has booked a new time: do they go away, or stay until the old slot would have ended? (for spec)
2. Does the loss of the dryer alone (M03) also put a line on top of the plan and a mark on S04, although the booking still holds, and until when does it stand there? (for spec)
3. When two bookings of a flat have fallen away, do two lines stand on top of the plan, or one line that names both? (for spec)
4. Does a touch on the strip that appears at the top for 5 seconds open the same page as the message, and what happens to a booking on S03 that somebody has just begun? (for spec)
5. What does the strip show when two messages arrive in the same second in the open app: one after the other for 5 seconds each, or both at once? (for spec)

### F14 Take the dryer with it

full sheet; next to F02, S03, S05, S02, S04.

**In short** `in_short`: One tick “with dryer” on S03 before “Book” and on S05 afterwards; the first flat that sets it has the dryer in this slot, and for the other one the tick is grey with “Flat 3 has the dryer” beside it (a guess). [Our package F14, R05, R06]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. While booking, the player adds a ball machine or another resource to the same reservation, if the player's plan permits it (2026-10-19). [Found K054]
2. A sheet at the bottom sums up the booking over the dimmed page and ends in one wide reserve button. [Found Y11]
3. To change the reservation later, the player clicks “Edit Reservation” (2026-11-12). [Found K139]

**Details** `app_ways.1.details`

1. The admin decides what a member may change after booking: all fields (“Allow Reservation Edit”) or only single ones such as “Reservation Type” or “Date” (2026-10-19). [Found K181]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The person books a wash. [Found K075]
2. Right after that the person can book a dryer, so that washing and drying are done in one go. [Found K075]

**Details** `app_ways.2.details`

1. The dryer has its own column in the day plan beside the two washers, with the hours at the left; each booking is a coloured block with the name of the person who has it. [Found Y01, Y20]

**How X03 Wash Flow does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. The tenant sees all available time slots at a glance. [Found K176]
2. The tenant books a free slot for the washing machine and a free slot for the dryer in the app, and the app checks for conflicts. [Found K041, K026]

**How X01 WashWash does it** `app_ways.4`

**Details** `app_ways.4.details`

1. Each extra appliance, such as a tumble dryer or a drying room, has its own calendar with its own rules and quiet hours. [Found K002]

**How X06 bookpoint does it** `app_ways.5`

**Details** `app_ways.5.details`

1. A washer and a dryer are set up as a resource each, so that people book a wash and then a dry. [Found K184]

**How it usually goes** `steps`

1. S03, reached by a touch on a slot in the plan (F02), shows the tick “with dryer”; it is empty at the start. [Our package F14, S03]
2. Put it directly below the two machines, above the line “You have 1 of 2 bookings”, so that the thumb passes it on the way to “Book”. [Our advice, rests on F14, S03, Y11]
3. One touch sets the tick, and it counts with the touch on “Book”. [Our package F14, S03]
4. After booking, the same tick stands on S05. One sets or removes it there, and each touch counts at once. [Our package F14, S05]
5. On S05 the changed tick is the only sign after a touch: it stands or is gone, and no further sentence comes. [Our advice, rests on F14, S05]
6. S05, S04 and the plan show “with dryer”; in the plan the name of the flat stands at the dryer of that slot. [Our package F14, S05, S04, S02]

**States** `states`

1. First time, Tick empty: The tick “with dryer” is empty and can be touched; one can book without it. [Our package F14, S03]
2. Loading, S03 opens: The tick is a grey shape and cannot be touched until it is known who has the dryer in this slot. [Usual]
3. Full, Another flat has the dryer: The tick is grey, and beside it stands “Flat 3 has the dryer”. The washing machine can still be booked. [Our package F14]
4. Too late, Somebody was faster: The washing machine is booked all the same, and S05 says “Flat 3 was faster with the dryer”. [Our package F14, S05]
5. Not allowed, Dryer blocked: The tick is grey with “Dryer blocked”; washing can still be booked (a guess). [Our package F14, R13]
6. Other, Dryer on the other booking: The flat has both washing machines in the slot: on the booking without the tick stands “Dryer is on your other booking”. [Our package F14, R05]
7. Done, Dryer taken: S05 and S04 say “with dryer”, and the plan shows the name of the flat at the dryer of this slot. [Our package F14, S05, S04, S02]
8. No internet, No connection on S05: The tick shows what was loaded last and cannot be changed; it is grey, and below it stands “You need a connection to …”. [Our package APP]
9. No internet, The words below the grey tick: The sentence reads here “You need a connection to change this”. The tick keeps its position while it is grey, so that one still reads whether the dryer is one's own. [Our advice, rests on APP, F14, S05]
10. Failed, The change did not arrive: The tick goes back to its old position, and a short line says that nothing was changed. [Usual]

**Rules, limits, figures** `limits`

1. Per slot one flat has the dryer: the one that ticks “with dryer” first. The tick does not count as a booking. [Our package R05]
2. Without a washing machine in that slot nobody can tick the dryer. [Our package R05]
3. So a touch on the free dryer in the plan must not end at nothing: it opens S03 of this slot as everywhere in the line, also when both machines are taken; S03 then shows which flats have them. [Our advice, rests on R05, F14, S02, S03]
4. A flat can set or remove the tick on its own booking until the slot ends, as long as no other flat has the dryer in that slot (a guess). [Our package R06]
5. X04 has a cut-off before the start for changing a booking; how long it is, is not named (1 source). [Found K032]
6. A house rule for the laundry room of a flat outside our list gives the whole laundry room to one user for the time slot, even when that person does not use all the equipment (2016-12-06, 1 source). [Found K262]
7. Apple's guidelines: the iPhone has no tick box as a style of its own, only macOS has it. A switch stands only in a row of a list; outside a list a button is used that behaves like a switch (1 source). [Found K313, K314, K315]
8. An option that counts at once is mostly a switch; an option that counts only with a button below it is a tick box. [Usual]

**Special cases** `special_cases`

1. Both flats of a slot tick at the same moment: the first one has the dryer; the other flat's washing machine is booked all the same, without the dryer. [Our package F14, R05]
2. Another flat takes the dryer while S03 is open and the tick is set: the tick goes away and turns grey with “Flat 3 has the dryer”, because “Book” must not promise a dryer that is gone. “Book” itself stays usable. [Our advice, rests on F14, S03, R05]
3. The flat has both washing machines in the slot: one tick is enough. [Our package F14, R05]
4. The booking with the tick is cancelled: the dryer is free as well. [Our package F14]
5. This also holds when the flat keeps its second machine in the slot: the tick does not move there by itself. The line “Dryer is on your other booking” gives way to the empty tick, and the question before cancelling says “The dryer is given back too.” [Our advice, rests on F14, R05, S05]
6. The dryer is blocked after the tick was set: the tick falls away and the flat gets a message; the booking of the washing machine stays (a guess). [Our package R13]
7. A flat removes the tick and wants it back a moment later: it gets it only if no other flat has ticked meanwhile; if one has, the tick is grey with its name. [Our advice, rests on F14, R06, S05]

**What goes wrong** `goes_wrong`

1. A flat ticks the dryer to be safe and does not need it: the other flat of the slot has to do without. So the tick is empty at the start, and S05 gives the dryer back with one touch and without a question. [Our advice, rests on F14, R05, S05]
2. The washing is ready only near the end of the slot: our dryer goes with the same slot and not with the time after the wash as in X02, so little time is left for drying. The flat that needs the dryer must start its wash early. [Our advice, rests on K075, R05]

**What the other side sees** `other_side`

1. All flats see in the plan who has the dryer. [Our package F14]
2. When a tick is removed, the dryer is free there at once; nobody gets a message. [Our package F14]
3. The other flat of the slot therefore learns of a free dryer only by looking: on its S05 the grey tick with “Flat 3 has the dryer” turns into an empty one that can be touched. [Our advice, rests on F14, S05]
4. The slower flat reads who has the dryer and not only that it is taken, so it knows at which door to ring. [Our advice, rests on F14, S05]

**Left open by the app's package** `left_open`

1. When the caretaker opens the dryer again, do the ticks that had fallen away come back, or does the first flat that ticks anew get it? [Our advice, rests on R13, R05]
2. Can the tick on S03 be set while no washing machine is chosen yet? [Our advice, rests on R05, S03]
3. How long does “Flat 3 was faster with the dryer” stand on S05: until the page is left, or until the slot ends? [Our advice, rests on F14, S05]
4. Does S03 say that the dryer is only for the same slot, so that a flat starts its wash early enough to dry as well? [Our advice, rests on K075, R05]

**Advice** `advice`

1. Build “with dryer” as one row with a tick box that our app draws itself, the same on both kinds of phone and the same on S03 and S05. That is the button that behaves like a switch which Apple asks for outside a list, and it keeps the word tick of our package. A touch anywhere in the row counts. [Our advice, rests on K314, K315, F14]
2. Do not bring fallen ticks back when the dryer is opened again; the tick is empty everywhere and the first flat that sets it has the dryer. The flats have read that they are without it and may have planned otherwise, and R05 already says who gets it. [Our advice, rests on R13, R05]
3. Let the tick be set on S03 before a machine is chosen; it counts only with “Book”, and “Book” is grey until a machine is chosen. A grey tick already means that another flat has the dryer or that it is blocked, and should not get a third meaning. [Our advice, rests on R05, S03, F02]
4. Show “Flat 3 was faster with the dryer” until S05 is left; from the next opening on “Flat 3 has the dryer” says the same without the news. [Our advice, rests on F14, S05]
5. Write under the tick on S03 “In the same slot as your wash”, because in X01, X02 and X03 the dryer has a booking of its own and somebody may expect this here too. [Our advice, rests on K075, K002, K041, R05, S03]
6. Take over from X05 that the extra is part of the same booking: one touch more, instead of a second booking as in X02 and X03. [Our advice, rests on K054, F14]
7. Leave out an own calendar or an own booking for the dryer, as X01 and X06 have, because the user decided that the dryer goes only with a washing machine. [Our advice, rests on K002, K184, R05]
8. Leave the grey tick in its place with the name of the flat beside it instead of hiding it, because a missing row would look as if our app had no dryer. [Our advice, rests on F14, S03]
9. Leave out a page for editing as X05 has behind “Edit Reservation”: the tick is the only thing that can change on a booking, and it stands on S05 itself. [Our advice, rests on K139, F14]

**Open points** `open_points`

1. When the caretaker opens the dryer again, do the ticks that had fallen away come back, or does the first flat that ticks anew get it? (for spec)
2. What happens to the tick “with dryer” on S03 when no washing machine is chosen yet: can it be set already, or is it grey until a machine is chosen? (for spec)

### F15 Close a day

full sheet; next to F11, S06, S09, S02.

**In short** `in_short`: On S09 the caretaker touches “Close a day”, one day in a calendar from today up to 365 days ahead, and the button “Close”; when there are bookings on it, one question says how many fall away. The day then stands in the list and pale in the plan. [Our advice, rests on F15, S09, R14, K123]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The admin clicks the green button “Create Closure”. [Found K118]
2. The admin picks a “Closure Type” as the reason, for example Weather or Maintenance. [Found K119]
3. The admin sets “Start Date/Time” and “End Date/Time”, both exact. [Found K120]
4. The admin chooses whether the closure repeats, for example Daily, Weekly, Monthly or Custom. [Found K121]
5. If wanted, the admin writes a text that explains the reason on the schedulers. [Found K122]
6. After saving, “Confirm Closure” warns that the action cannot be undone, shows the number of bookings that will be canceled and asks to confirm or cancel. [Found K123]
7. To take the closure back, the admin clicks “Delete” on the right side of its row and confirms. [Found K125, Y17]

**Details** `app_ways.1.details`

1. A closed time shows the text “Closed Window.”; what the admin writes in the field “Notes” replaces it on the member portal. [Found K056]
2. A closed time window is removed with the red trash icon and then “Yes” in a small window. [Found K057]
3. Two pages say different things about the bookings that are hit: on the page of 2026-12-01 they are canceled with the yes to the closure; on that of 2026-10-19 they stand in a table “Affected Bookings” (“Closures” at the top right, then “Edit”) and leave it when they have been canceled. [Found K123, K288, K287]

**How X04 JoulesCloud does it** `app_ways.2`

**Details** `app_ways.2.details`

1. Non-working days and holidays are marked for the whole facility, next to the working hours of each instrument. [Found K046, K033]

**How X02 LaundryShare does it** `app_ways.3`

**Details** `app_ways.3.details`

1. The house can set rest days, for example no laundry on Sundays. [Found K013]

**How it usually goes** `steps`

1. The caretaker touches “Closed days” on House (S06), a row that only the caretaker has. [Our package F15, S06]
2. S09 shows the closed days as a list with “Open again” at each, and the button “Close a day”. [Our package F15, S09]
3. “Close a day” opens a calendar. Days from today up to 365 days ahead can be chosen, Sundays cannot, because they are closed anyway (a guess). [Our package F15, R14, R01]
4. The calendar shows one month. A swipe sideways or the arrows beside its name lead to the next one; a touch on the name opens a grid of months and years, so that a holiday far ahead does not take one swipe for each month. [Our advice, rests on K383, K405, K406, K445, K446]
5. A touch on a day only marks it. Below the calendar stands the button “Close”, grey until a day is marked. A slip in the small calendar closes nothing this way. [Our advice, rests on F15, S09, K123]
6. When there are bookings on the day, the app asks first: “Close Friday, 25 December? 2 bookings fall away, and the flats are told.” [Our package F15]
7. The two answers read “Close” and “Not now”. Do not call one “Cancel”: here it could mean the closing or the bookings. Without bookings no question comes. [Our advice, rests on F15, S09]
8. The day stands in the list on S09, and in the plan it is pale with “The laundry room is closed on this day”. [Our package F15, S09, S02]
9. A touch on “Open again” opens the day; bookings that fell away do not come back. [Our package F15, S09]
10. “Open again” asks nothing, unlike X05 after “Delete”: nobody loses anything by it, and a wrong touch is put right with “Close a day”. [Our advice, rests on F15, K125]

**States** `states`

1. Empty, No day closed: In the place of the list stands “No day is closed except Sundays.”, and below it the button “Close a day”. [Our advice, rests on F15, S09, R01]
2. Loading, S09 opens: “Sundays are always closed.” stands there at once; grey shapes stand in the place of the list, and “Close a day” waits until the list is there. [Usual]
3. Other, Bookings on the chosen day: “Close Friday, 25 December? 2 bookings fall away, and the flats are told.” Nothing is closed before the answer. [Our package F15]
4. Not allowed, A Sunday is touched: Nothing is chosen; the Sunday cannot be chosen, because it is closed anyway (a guess). [Our package F15, R01]
5. No internet, No connection: The list shows what was loaded last, with “As of 14:05” above it. “Close a day” and “Open again” are grey, and below stands “You need a connection to …”; the app loads again by itself when the connection is back. [Our package APP]
6. Failed, The closing did not arrive: The day does not appear in the list, and a short line says that it was not closed; the button can be touched again. [Usual]
7. Done, Day closed: The day stands in the list with “Open again”, and in the plan it is pale with “The laundry room is closed on this day”. [Our package F15, S09, S02]
8. Other, Day opened again: The day is gone from the list, and its slots can be booked again in the plan, also those whose bookings fell away. [Our package F15]
9. Too late, Slots of today that have ended: When today is closed in the middle of the day, the slots that have ended stay as they were; the running one and all later ones fall away. [Our package F15]

**Rules, limits, figures** `limits`

1. Any day except Sundays can be closed, from today up to 365 days ahead (a guess). [Our package R14]
2. A closing is always the whole day with its five slots from 7 to 22 o'clock; single hours cannot be closed (a guess). [Our package R01, F15]
3. A booking that has fallen away no longer counts towards the 2 of its flat, so the flat can book another day at once (a guess). [Our package R04, F15]
4. Each flat that had a booking on the day has M04 within 1 minute, one message for each booking. [Our package F15, M04]
5. One house rule forbids the laundry room on Sundays, on public holidays and between 20.00 and 08.00, without naming the holidays (2016-12-06, 1 source). [Found K260]
6. A calendar component for Expo takes the earliest and the latest day (“minDate”, “maxDate”), which also end the leafing through the months, and a function “isDateDisabled” that turns off single days, for example weekends (1 source). [Found K381, K382]
7. The same component can put up to three coloured dots under a day (“markedDates”) or fill the whole day with a colour (“highlightedDates”) (1 source). [Found K386, K387]
8. The date picker of the phone, included in Expo Go but perhaps not in its latest version, takes a smallest date (“minimumDate”); on iPhones its form “inline” works from iOS 14, before that it falls back to the “spinner”. [Found K391, K389, K396, K397]

**Special cases** `special_cases`

1. Today is closed in the middle of the day: the slots that have ended stay as they were, the running one and all later ones fall away. [Our package F15]
2. Somebody books on the day while the question stands there: the number is counted again at the yes. If it has grown, the question comes once more with the new number, because the caretaker agreed to another one. [Our advice, rests on F15, K123]
3. A flat is just about to book a slot of this day while it is closed: nothing is booked, and the page says “The laundry room is closed on this day” instead of a general error; the way back leads to the plan, where the day is pale now. [Our advice, rests on F15, S02]
4. A day that is closed already is a grey number in the calendar with a small “closed” under it and cannot be chosen again; the way to open it is its row on S09. [Our advice, rests on F15, S09]
5. Christmas has several closed days: each is closed for itself. After a day is closed the caretaker is back on S09, where “Close a day” is one touch away. [Our advice, rests on R14]
6. The caretaker's own flat has a booking on the day: it is counted in the question like the others, falls away and brings M04 to the phones of this flat. [Our advice, rests on F15, W02, M04]

**What goes wrong** `goes_wrong`

1. A public holiday is forgotten: it stays open and somebody books it, because no holiday closes by itself (a guess). [Our package R14, F15]
2. Closed by mistake: “Open again” opens the day, but the bookings that fell away do not come back. [Our package F15]
3. So the question is the last chance for the bookings, and it must name the weekday, the date and the number, not only “Are you sure?”. [Our advice, rests on F15, K123]

**What the other side sees** `other_side`

1. The flats with a booking on that day read “The laundry room is closed on {day}. Your booking {slot} has fallen away. Please pick a new time.” What they see after a touch: F11. [Our package F15, M04, F11]
2. All others get no message and see the day only in the plan. [Our package F15, S02]

**Left open by the app's package** `left_open`

1. What does the plan show of today after it was closed at noon: where does “The laundry room is closed on this day” stand beside the slots that have ended and still show their flats? [Our advice, rests on F15, S02]
2. Does the calendar close before the question comes, and where is one after the answer that leaves the day open? [Our advice, rests on F15, S09]
3. Can today still be closed after 22 o'clock, when its last slot has ended? [Our advice, rests on R14, R01]
4. In which order do the closed days stand in the list, and does a day leave the list when it is over? [Our advice, rests on F15, S09]
5. Does the calendar already show on which days there are bookings, so that the caretaker does not learn it only in the question? [Our advice, rests on K123, K386, F15]

**Advice** `advice`

1. Closed at noon: leave the ended slots of today in the plan as they are, and put the pale field with “The laundry room is closed on this day” in the place of the running slot and all later ones. A sentence over the whole day would be wrong for the morning. [Our advice, rests on F15, S02]
2. Lay the question over the calendar. “Not now” leads back to the calendar with the same month, because the caretaker then most likely wants another day; “Close” closes both, and S09 shows the day in its list. [Our advice, rests on K123, F15, S09]
3. Show today pale after 22 o'clock like a Sunday: no slot is left that could be closed, and the entry in the list would be over at midnight. [Our advice, rests on R14, R01]
4. Draw days that cannot be chosen (past, Sundays, beyond 365 days) in pale figures and a day already closed as a grey number with a small “closed” under it. Let the arrows stop at the first and the last month that holds a day to choose. [Our advice, rests on K442, R14, R01, S09]
5. Use a calendar component that can turn off single days, such as the one of ExpoKit, which runs in Expo Go, and not the date picker of the phone: for that one our finds name only a smallest date, no way to turn off Sundays or to mark a closed day. [Our advice, rests on K381, K382, K380, K391]
6. Put one dot under each day that has a booking. Then the caretaker sees before the touch where somebody will be hit, and can speak to the flat or take another day. [Our advice, rests on K386, F15]
7. Order the list by date, the next closed day first, and let a day go when it is over: the page answers which days are closed, not which were. [Our advice, rests on F15, S09]
8. Write the question also for a single booking: “Close Friday, 25 December? 1 booking falls away, and the flat is told.” [Our advice, rests on F15]
9. Take over from X05 the number of bookings in the question, because after the yes they cannot be brought back. [Our advice, rests on K123, F15]
10. Leave out the reason, the times, the repeating and the own text of X05. Our closing is one whole day, Sundays close by themselves, and one fixed sentence tells a flat all it needs; what remains is the button, the day and the yes. [Our advice, rests on K118, K119, K120, K121, K122, F15]
11. Leave out a table of bookings to be worked through one by one as in X05: in our app all of them fall away with one yes. [Our advice, rests on K288, K287, F15]
12. Do not fill in public holidays as X04 lets a facility do, because no country is known for the house; the caretaker closes them. [Our advice, rests on K046, K033, R14]
13. Do not call the way back “Delete” as X05 does, but “Open again”, because the caretaker thinks of the laundry room and not of an entry in a list. [Our advice, rests on K125, F15]

**Open points** `open_points`

1. What does the plan show of today after it was closed at noon: where does “The laundry room is closed on this day” stand beside the slots that have ended and still show their names? (for spec)
2. Does the calendar close after the caretaker has touched a day, so that the question stands on S09, or does the question lie over the calendar, and where is one after the answer that leaves the day open? (for spec)
3. Can today still be closed after 22 o'clock, when its last slot has ended, or is it pale in the calendar then? (for spec)

### F16 Take the flat off this phone

full sheet; next to F06, S12, S01.

**In short** `in_short`: “Take the flat off this phone” at the bottom of S12, one question, one touch on “Take it off”: the loaded plan and bookings are deleted from the phone, S01 stands there, and the server forgets the phone, at once or with the next connection, so that its messages stop. [Our advice, rests on F16, S12, S01, K167]

**How it usually goes** `steps`

1. One opens S12; “Take the flat off this phone” stands at the bottom of the page. [Our package F16, S12]
2. It stands there as a row of its own with a gap above it, because a touch by mistake costs time and typing the code again. [Our advice, rests on F16, S12]
3. The app asks once and says two things: the bookings of the flat stay, and the code is needed to get in again. [Our package F16]
4. Proposal for the words: the heading “Take {flat} off this phone?”, below it “The bookings of the flat stay. To get in again you need the code.”, and the two answers “Stay” and “Take it off”. [Our advice, rests on F16, K341, K453, S12]
5. One touch on “Take it off” ends it. [Our package F16]
6. Every other way out of the question, also the back gesture and a touch beside it, leaves everything as it was and shows S12 again. [Our advice, rests on F16]
7. The order behind the button: the phone deletes the code, the plan and the bookings that were loaded and shows S01 at once; the server is told right then, or with the next connection, to forget this phone, so that no message goes there any more. One maker of a push service builds its call for signing out with the end of the messages inside it. [Our advice, rests on F16, K167, K345, S12]
8. S01 opens with the empty field for a code and a strip “The flat is off this phone.” There is no way back from it to S12 or the plan, so the next owner of the phone sees nothing of the house. Whoever moves to another of our flats types its code right here (see F06). [Our advice, rests on F16, S01]

**States** `states`

1. Other, The question: It says that the bookings of the flat stay and that the code is needed to get in again. “Take it off” ends it; without this touch the flat stays on the phone. [Our package F16, S12]
2. Other, Phone of the caretaker: The question also says “You need the caretaker code to look after the house again.” [Our package F16]
3. Other, Last phone with the caretaker code: The question names the loss: “This is the last phone with the caretaker code. Write the code down first. Without it only the person who set up the app can give out a new one.” The answer then reads “Take it off anyway”, as a video library app writes “Sign out anyway” when something would be lost for good. [Our advice, rests on R27, F16, K342, K343]
4. Loading, After the touch on “Take it off”: Nothing to wait for: S01 opens at once, because the phone does not wait for the server. [Our advice, rests on S12]
5. No internet, No connection: The row “Take the flat off this phone” looks and works as always: S01 opens at once, and the server hears of it with the next connection. From then on the phone gets no more messages. [Our package S12, P08]
6. Failed, The server did not answer: Taking the flat off cannot fail, because it works without the server: S01 stands there all the same, and the server is told with the next connection. [Our advice, rests on S12]
7. Done, The flat is off: S01 stands there. No plan and no booking is left on the phone, and no message comes any more. [Our package F16, S01]

**Rules, limits, figures** `limits`

1. Without this step a phone counts on S10 until the app has not been opened on it for 30 days; it stays signed in all that time (a guess). [Our package R30, F16]
2. In the Noona HQ app “Log out” in the menu also stops push notifications to that phone (1 source). [Found K167]
3. A video library app asks “Sign out?” first, with the answers “Sign out” and “Cancel” to stay signed in (2026-12-12, 1 source). [Found K341]
4. When something would be lost there, the question changes to “Sign out now?”, says how many changes would be lost, and the answer reads “Sign out anyway” (2026-12-12, 1 source). [Found K342, K343]
5. Apple's guidelines: the confirming button gets the warning style only when people did not choose the deed deliberately; when they chose it themselves, as with Empty Trash, it does not get it (1 source). [Found K450]
6. Apple's guidelines: a button that calls off the action is always titled “Cancel” and stands on the leading side of a row or at the bottom of a stack; titles have one or two words, best a verb that fits the question (1 source). [Found K451, K452, K453]
7. On Android, data saved with \`expo-secure-store\` is not preserved when the app is uninstalled (1 source). [Found K239]

**Special cases** `special_cases`

1. It was the last phone of the flat: the bookings stay all the same and count until their slots end. Whoever does not want them cancels them before (F05). [Our package F16, F05]
2. Only the app is deleted from the phone: messages stop, and the phone no longer counts on S10 after 30 days without a sign from it (a guess). [Our package F16, R30]
3. The app is deleted and installed again on an Android phone: S01 asks for the code again if the sign-in was kept with \`expo-secure-store\`, so nobody should delete the app to repair something. [Our advice, rests on K239, F16]
4. The app is closed while the question stands there: nothing has happened, and at the next start the flat is still on the phone. [Our advice, rests on F16]
5. The app is closed after the touch, before the server has been told: at the next start S01 stands there, and the server is told then, or with the next connection. [Our advice, rests on F16, S12]
6. The flat gets a new code while the question stands there: the phone is signed out by that. The question goes away and S01 stands there; “Take it off” has nothing left to do and must not bring an error. [Our advice, rests on F16, R16]

**What goes wrong** `goes_wrong`

1. Somebody moves out and forgets it: the caretaker makes a new code, and all phones that got in with the old one are out (a guess). Until then this phone can go on booking for the flat. [Our package F16, R16]
2. A message still stands on the locked phone, or was planned on the phone itself, after the flat is off: so take the messages of our app that are already shown away, and delete every planned one together with the bookings. [Our advice, rests on F16]
3. Somebody takes the flat off in the belief that this cancels the bookings: they stay and block the slots for the others. That is why the question says first that they stay. [Our advice, rests on F16]

**What the other side sees** `other_side`

1. The caretaker sees one phone less at the flat on S10. [Our package F16, S10]
2. The other phones of the flat go on as before, keep all bookings and get no message. [Our package F16]

**Left open by the app's package** `left_open`

1. What does the question say on the last phone that holds the caretaker code, since afterwards nobody in the house can see or renew this code? [Our advice, rests on F16, R27]
2. Does S12 name the flat that is on this phone and whether it got in with the caretaker code? [Our advice, rests on F16, S12]
3. Does the question say that this is the last phone of the flat, since its bookings then stay and nobody can cancel them any more without the code? [Our advice, rests on F16, F05]
4. Is the flat still there on an iPhone when the app is deleted and installed again? The find about lost data speaks only of Android. [Our advice, rests on K239]

**Advice** `advice`

1. Show neither the row on S12 nor “Take it off” in the colour of a warning. The person has gone to the bottom of the settings and chosen it, which is the case where Apple leaves the warning style away; and nothing of the flat is lost, only this phone is out. [Our advice, rests on K450, F16]
2. Name the other answer “Stay” and put it where Apple puts “Cancel”: left in a row, or at the bottom of a stack. Apple and the video app write “Cancel”, but in our app one cancels bookings, and this question speaks of bookings; “Cancel” could be read as giving them back. [Our advice, rests on K451, K341, K452, F16, S12]
3. Let S12 name directly above the row what is on this phone: “This phone: {flat}”, and on a phone of the caretaker “This phone: {flat}, with the caretaker code”. Then one sees before the touch what is taken off. [Our advice, rests on F16, S12, R27]
4. On the last phone of a flat that still has bookings, add one sentence to the question: “This is the last phone of the flat. Cancel its bookings first if nobody will wash.” After it only somebody with the code can cancel them. [Our advice, rests on F16, F05, S04]
5. Take over from Noona HQ that one touch ends both, the sign-in and the messages, because a phone that is passed on must not show when the flat washes. [Our advice, rests on K167, K345, F16]
6. Do not write “Log out” or “Sign out” as the two other apps do, but “Take the flat off this phone”, because our app has no account, and the words say that only this phone changes. [Our advice, rests on K167, K341, F16]

**Open points** `open_points`

1. What does the question say on the last phone that holds the caretaker code, since afterwards nobody in the house can see or renew this code (R27)? (for spec)
2. Does S12 name the flat that is on this phone and whether it got in with the caretaker code, so that one sees what is taken off? (for spec)

### F12 Be reminded before my slot

short sheet; next to F02, F05, F13, S05, S12, S04.

**In short** `in_short`: One push message (M01), sent from the server 60 minutes before the slot, for the slot at 7 o'clock at 20 o'clock the evening before, reaches every phone of the flat with the switch on; a touch on it opens the booking (S05), where it can still be cancelled. [Our advice, rests on F12, R21, M01, S05, K170]

**How X03 Wash Flow does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The tenant books a free time slot for the washing machine or the dryer in the app. [Found K041]
2. 30 minutes before the start of the slot a reminder comes, by push and by email. [Found K142, K041, K178]
3. 30 minutes before the end of the slot a second reminder comes, so that the machine does not stay blocked. [Found K142]

**Details** `app_ways.1.details`

1. In the iOS and Android app the push reminder arrives even when the app is closed; in the browser it arrives only while Wash Flow is open. [Found K029]

**How X02 LaundryShare does it** `app_ways.2`

**Details** `app_ways.2.details`

1. The reminder comes when the slot starts and again when the washing is done. [Found K107]

**How X04 JoulesCloud does it** `app_ways.3`

**Details** `app_ways.3.details`

1. Every booking brings email notices and reminders. [Found K047]

**How X05 CourtReserve does it** `app_ways.4`

**Details** `app_ways.4.details`

1. The admin sets the time in the field “X Hours Prior to Reservation to Send Reminder”; “Send Reservation Reminders” is checked by default, and the reminder is an automated email (2026-10-21). [Found K215]

**How it usually goes** `steps`

1. A booking of the flat is enough: M01 is due 60 minutes before its slot starts, for the slot at 7 o'clock at 20 o'clock the evening before. Nobody sets anything (a guess). [Our package F12, R21]
2. Our phone's question about messages comes after the first booking made on the phone. Apple recommends just this moment, after the first planned task and not at the first opening. Put our own question before it, once for both kinds of messages: “Shall the phone remind you and tell you when a booking falls away?” [Our advice, rests on R29, K318, K348, S05]
3. The phone shows “Your washing time starts {today or tomorrow} at {start}: {machine}.” [Our package M01, F12]
4. M01 carries the address of its booking in the data of the message, so that a touch opens S05 of exactly this booking; there “Cancel booking” is one touch away (see F05). [Our advice, rests on K274, F12, S05]

**States** `states`

1. Done, The reminder comes: M01 stands on the phone at the moment named in R21. A touch opens S05; without a touch the booking stays as it is. [Our package F12, M01]
2. Other, The app is open: The text appears as a strip at the top for 5 seconds. [Our package M01]
3. Too late, Booked after the moment of the reminder: No message comes, and S05 says “No reminder” (a guess). [Our package F12, R21]
4. Not allowed, The phone does not allow messages: S05 and S12 say “Your phone does not allow messages”, with the way to the settings of the phone. [Our package F12, S05, S12]
5. No internet, No signal at the moment of the reminder: M01 does not come. It comes when the connection is back, as long as the slot has not ended, so also after the slot has begun. [Our package APP, M01]
6. Other, Booking cancelled or fallen away before: No reminder comes for this slot on any phone of the flat. [Our package F12, M01]

**Rules, limits, figures** `limits`

1. 60 minutes before the start, the same for every flat; nobody can choose another time (a guess). [Our package R21]
2. The apps lie closer to the start: X03 reminds 30 minutes before, X02 at the start itself. Our 60 minutes leave time to sort the washing, or to cancel so that another flat can use the slot. [Our advice, rests on K142, K107, R21]
3. On Android 12 and earlier messages are allowed by default and there is no question. On Android 13 a newly installed app is blocked until it asks, and the app decides when it asks (2 sources). [Found K350, K457, K458]
4. The permission to ask for on Android 13 is written “POST_NOTIFICATIONS” on one page (2026-11-11) and “POST_NOTIFICATION” on another (read 2026-12-25). [Found K350, K459]
5. On Android 13 the phone's question does not appear until the app has created at least one notification channel; \`setNotificationChannelAsync\` must be called before the push token is fetched (1 source). [Found K263]
6. An iPhone asks only at the first request and keeps the answer; later requests bring no question (1 source). [Found K317]
7. From Android 12 a message planned on the phone for an exact time needs the permission SCHEDULE_EXACT_ALARM, which Android 14 and later deny by default for newly installed apps; without it the message arrives at an approximate time (1 source). [Found K271, K272]

**Special cases** `special_cases`

1. Two bookings in the same slot bring one M01, which names “washing machines 1 and 2” and opens the booking on washing machine 1; the other one stands on S04. [Our package F12, M01, S04]
2. M01 is touched after another phone of the flat has cancelled the booking: S05 opens with “This booking no longer exists” and the button “My bookings”. After the slot has ended S05 opens with “This washing time is over”, without buttons. [Our package F12, M01, S05]

**What goes wrong** `goes_wrong`

1. X04 writes that many no-shows are simply forgotten bookings, and that an email notice or reminder before the session reduces them (2026-11-08). [Found K049]
2. In our house a forgotten slot costs the others a machine: it stays booked also when nobody comes, and no other flat can take it over. [Our package R08, F12]

**What the other side sees** `other_side`

1. All phones of the flat with the switch on get M01, not only the one that booked. The other flats notice nothing. [Our package F12]

**Left open by the app's package** `left_open`

1. Does S05 also say when the reminder will come, or does it speak only when there is none? [Our advice, rests on F12, R21, S05]
2. What stands in the bold first line of the message above the text of M01? [Our advice, rests on M01]

**Advice** `advice`

1. Send M01 from the server as a push message instead of planning it on each phone: it then needs no exact alarm permission, and a booking cancelled on another phone of the flat brings no wrong reminder. [Our advice, rests on K271, K272, F12]
2. Set a handler for messages that arrive while the app is open, and let it show only our strip. Without a handler, or when it answers too late, the phone shows its own banner with sound as well, and the same sentence would stand there twice. [Our advice, rests on K299, M01]
3. Do not use the quiet permission of the iPhone that needs no question (“provisional”): such messages make no sound, show no banner and do not stand on the locked screen, so the reminder would be found only by somebody who looks for it. [Our advice, rests on K319, K320, R29]
4. Let S05 always say it in one line: “Reminder at 12 o'clock”, for the slot at 7 o'clock “Reminder at 20 o'clock the evening before”, or “No reminder”. The evening before is an exception nobody would guess. [Our advice, rests on R21, S05]
5. Give M01 no heading of its own: it is one sentence, and the phone puts the name of the app above it. Leave the flat out, because the message can be read on the locked screen by anybody. [Our advice, rests on M01, Y10]
6. Send nothing at the end of the slot, unlike X03 and X02, because our package has no message when the slot ends or the machine has finished. [Our advice, rests on K142, K107, F12]
7. Send it only as a push message. X03, X04 and X05 also or only write emails; our app knows no address of the people. [Our advice, rests on K142, K047, K215, F12]

**Open points** `open_points`

1. Does S05 say when the reminder will come (for example “Reminder at 12 o'clock”), or does it speak only when there is none (“No reminder”)? (for spec)
2. What stands in the bold first line of the message above the text of M01: the name of the app, the flat, or a short title of its own? (for spec)

### F13 Switch reminders on or off

short sheet; next to F12, S12, S05, S06.

**In short** `in_short`: One switch, “Remind me before my slot”, on S12: it is on at the start, one touch turns it, and it counts for this phone only (a guess). [Our package F13, S12, R21]

**How X02 LaundryShare does it** `app_ways.1`

**Details** `app_ways.1.details`

1. Push notifications are sent only with the person's consent, which can be withdrawn at any time in the app or in the phone's settings. [Found K165]

**How X05 CourtReserve does it** `app_ways.2`

**Details** `app_ways.2.details`

1. For public bookings in the US and Canada, confirmations and changes to bookings come by text message, and these cannot be switched off (2026-12-09). [Found K086]

**How it usually goes** `steps`

1. From House (S06) one opens S12 and touches the switch once. There is nothing else to choose. [Our package F13, S06, S12]
2. The new position counts at once; there is no button to save. [Usual]
3. After switching off, no M01 comes to this phone any more, also not for bookings made earlier, and S05 says “No reminder”. [Our package F13, S05]
4. After switching on again, M01 comes for every booking of the flat whose moment has not passed yet, also for those made while the switch was off, and S05 no longer says “No reminder” there. [Our advice, rests on R21, F13]

**States** `states`

1. First time, Switch on at the start: The switch stands on, without anybody having touched it (a guess). [Our package R21, F13]
2. Done, Switched off: The switch stands off, and S05 says “No reminder” at every booking of the flat on this phone. [Our package F13, S05]
3. Not allowed, The phone does not allow messages: The switch can stand on, but above it stands “Your phone does not allow messages”, with the way to the settings of the phone. [Our package F13, F12, S12]
4. No internet, No connection: The switch works also without internet. [Our package APP]
5. Failed, The server has not heard of the change yet: The switch stays where the person has put it and does not jump back. The phone keeps the new position and passes it on at the next connection, without a message on the screen; there is nothing for the person to do. [Our advice, rests on APP, F13]

**Rules, limits, figures** `limits`

1. An iPhone shows its question about messages once; every later request returns the earlier answer without a question (2 sources). [Found K317, K349, K455]
2. On Android “don't allow” blocks all notification channels of the app, except for a few special cases (1 source). [Found K322]
3. The app can look up what the phone allows now: on iPhones with getNotificationSettings, on Android with areNotificationsEnabled(); on iPhones the person can change it at any time in the settings. [Found K456, K326]
4. An app outside our list, Noona HQ, has one tick “Push” for each kind of message, under Settings → Account → Notifications (1 source). [Found K171]
5. Apple's guidelines: a switch stands only in a row of a list, where the words of the row say what it is for; outside a list a button that behaves like a switch is used. [Found K313, K315]

**Special cases** `special_cases`

1. Switched on 30 minutes before a slot: no reminder comes for this slot, because its moment, 60 minutes before, has passed (a guess). [Our package F13, R21]
2. The flat is taken off this phone and put on again: the switch is on again, as at the start. [Our package F13, T03]
3. Switched off without a connection, shortly before a slot: the server does not know it yet, so one M01 may still arrive when the connection comes back. This comes from sending it from the server (see F12); do not promise “no reminder from now on” in words. [Our advice, rests on APP, F13, F12]

**What the other side sees** `other_side`

1. Nobody notices the change; the other phones of the flat keep their own setting and still get M01. [Our package F13]

**Left open by the app's package** `left_open`

1. How does the switch stand on a phone that was never asked whether the app may send messages, and does a touch on it bring the phone's question? [Our advice, rests on F13, R29, S12]
2. Which words stand under the switch to say when the reminder comes? [Our advice, rests on F13, R21, S12]
3. Does the line above the switch go away by itself when somebody comes back from the settings of the phone and has allowed messages there? [Our advice, rests on F13, S12]
4. S05 says “No reminder” both when the switch is off and when the booking came too late: does it also say which of the two it is? [Our advice, rests on F13, R21, S05]

**Advice** `advice`

1. Build it as one row of the list on S12: the words “Remind me before my slot” left, the switch at the right edge without a second label. On, it has the main colour of our app or the green of the iPhone; off, a grey that differs plainly from it. [Our advice, rests on K313, K316, K454, S12]
2. Write under the row: “60 minutes before your slot starts. For the slot at 7 o'clock: at 20 o'clock the evening before.” Without the second sentence somebody with an early slot waits in the morning for a reminder that came the evening before. [Our advice, rests on R21, S12]
3. Add there: “You are always told when a booking falls away.” Our switch does not cover those messages, and somebody who turns it off could expect silence. [Our advice, rests on F13, K086]
4. On a phone that was never asked let the switch stand on, with the line “Messages are not allowed on this phone yet” and the button “Allow messages” above it, which brings the phone's question. An iPhone asks only once, so the question must follow a touch that wants it; R29 would have to name this third occasion. [Our advice, rests on R29, K317, K455, F13]
5. Look up the permission each time S12 opens and each time the app comes back to the front, and take the line above the switch away by itself; both kinds of phone offer the call for it. The person has done the work in the settings and should see at once that it helped. [Our advice, rests on K456, K326, S12]
6. On Android make one channel for the reminder and another for the messages about lost bookings, so that somebody who silences the reminder in the phone still hears of a loss. After “don't allow” all channels are blocked, so the way to the settings must lead to the page of the whole app, not to that of one channel. [Our advice, rests on K322, K426, F13]
7. Let S05 say which it is: “No reminder: switched off on this phone” or “No reminder: booked too late for it”. Only the first can be changed, and a touch on it leads to S12. [Our advice, rests on F13, S05]
8. Do not build a list with one tick for each kind of message, because our app lets a phone choose only the reminder. [Our advice, rests on F13, K171]

**Open points** `open_points`

1. How does the switch stand on a phone that was never asked whether the app may send messages: on, with a line above it, and does a touch on it bring the phone's question? (for spec)
2. Which words stand under the switch to say when the reminder comes, since 60 minutes before does not hold for the slot at 7 o'clock? (for spec)
3. When somebody comes back to S12 from the settings of the phone and has allowed messages there, does the line above the switch go away by itself? (for spec)

## 5. Journey sheets

### P01 A new flat's first five minutes

full sheet; next to F01, F02, F03, F04, F05, F06, F07, F11, F12, F14, S01, S02, S03, S05, S04.

**In short** `in_short`: Somebody from a new flat types the flat's code, sees today's plan, books a washing machine with the dryer in three touches, allows messages and finds “1 of 2 bookings” under My bookings. [Our package P01, F02]

**Steps** `steps`

1. S01: The caretaker has given the flat its code. Somebody from the flat opens the app, types the 6 signs into the one field and touches “Get in”. [Our package P01, S01, F06] (wants: To get in with nothing but the code.; hesitates over: Will it want my e-mail address after all, and is this the app the caretaker means?)
2. S01: The field for the code is the first thing the app ever shows: no page to say hello, no choice between signing up and signing in, no name, no e-mail address, no password. In an app for station crews one first taps “Enter invite code” on a page “Get started”; in X05 one creates an account and then searches for the club. [Our advice, rests on F06, K156, K100, K003] (wants: To see at once where the code belongs.; hesitates over: How many pages will come before I see the laundry room?)
3. S02: The plan opens on today and shows for each of the five slots washing machine 1, washing machine 2 and the dryer: free, blocked or with the name of the flat. The person sees which slots are free and touches another day in the row above. [Our package P01, S02, F01] (wants: When is a machine free at a time that suits us?; hesitates over: Is an empty slot really free, or has somebody only not written it down?)
4. S02: Until the first booking the place for the next booking on top of the plan stays empty; after the first booking the line with the next booking stands there. [Our package F04, S02] (wants: Has it taken the right flat?; hesitates over: Did I type the code of a neighbour?)
5. S03: The person touches a free slot; S03 opens with this day and this slot. They choose a washing machine, or find it already chosen when only one is free, tick “with dryer” and tap “Book”. Nothing has to be typed. [Our package P01, S03, F02, F14] (wants: The right machine in this slot, and the dryer with it.; hesitates over: Do I take it away from somebody, and can I still change it?)
6. S05: The booking stands there with “Booked”. The app asks whether the phone may send messages, and the person says yes. [Our package P01, S05] (wants: To be sure that the slot is ours.; hesitates over: What will it send me, and how often?)
7. S05: Two questions, one after the other. First our own, on S05 below the booking, so that “Booked” stays readable: “Shall the phone remind you and tell you when a booking falls away?” with the answers “Yes” and “Not now”. Only after “Yes” comes the question of the phone itself. [Our advice, rests on K346, K347, K318, F11, F12, S05] (wants: To know what is sent before saying yes.; hesitates over: If I say no now, can I change my mind later?)
8. S05: While the person still reads “Booked”, the plan of all other flats already shows the name of this flat in the slot. Nobody has to agree and no flat gets a message about it. In X01 a booking is visible to everybody at once too. [Our advice, rests on K088, F01, S02] (wants: That the neighbours see it.; hesitates over: Does somebody still have to confirm it?)
9. S04: The person touches My bookings at the bottom and sees the washing time and “1 of 2 bookings”. [Our package P01, S04, F03, F04, APP] (wants: To know when we wash and how much we may still book.; hesitates over: Can somebody cross me out, as on the paper list?)
10. S02: At the end the plan shows the name of the flat in the chosen slot, and the next start of the app opens the plan without a code. [Our package P01, F06] (wants: A quick look at the own washing time.; hesitates over: Do I have to look for the code again?)
11. S01: A second phone of the flat types the same code and is in: no set-up, nobody has to agree. It shows the booking just made, and both phones share the one limit of 2. [Our package F07, F03] (wants: That the others at home see the washing time too.; hesitates over: Does the code still work when somebody has used it already?)

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. X01 WashWash: a neighbour shares the project key by WhatsApp, SMS or a link; one opens washwash.app, enters the key, chooses the flat and taps a free time in the week calendar. [Found K227, K091]

**Details** `app_ways.1.details`

1. X01 WashWash lets the person choose the flat from a list on the first visit; the device remembers it, and the next time opens directly on the week calendar. [Found K090]
2. X01 WashWash asks for no registration and no e-mail; with the shared key each person picks the flat and can book at once. [Found K003]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. X02 LaundryShare: neighbours are invited with a link, an invite code or a printed QR poster; one scans the poster in the laundry room or enters the code, then joins with the own e-mail. Nobody keeps a list of members by hand. [Found K015, K019, K020]
2. X02 LaundryShare, the first booking: every washer, dryer and drying room stands side by side. “Tap a free time on the calendar. Two taps, and the machine is yours.” [Found K021, K018]

**How X03 Wash Flow does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. X03 Wash Flow: the manager sets up the property, which takes about 15 minutes, and shares one access code; the tenants then register themselves and can book right away. [Found K292, K143, K024, K042]

**Details** `app_ways.3.details`

1. X03 Wash Flow shows two codes to scan on its page to get the app: “Scan for Android” and “Scan for iOS”. [Found K291]

**How X05 CourtReserve does it** `app_ways.4`

**Steps** `app_ways.4.steps`

1. X05 CourtReserve: open the app, tap “Account” at the bottom, tap “Create account”, follow the prompts, then search for the club by name and select it (2026-11-09). [Found K100]

**Details** `app_ways.4.details`

1. X05 CourtReserve asks for push messages the first time a player opens the app (2026-11-20). [Found K153]

**Where people give up** `gives_up`

1. A user of X05 CourtReserve is stuck on the screen “Waivers”, can go neither back nor on, and a new download does not help (2026-05-21). [Found K066]
2. A new user of X05 CourtReserve cannot sign up, because the app wants an organization to be added first and this step cannot be passed over (2025-12-05). [Found K199]
3. In X05 CourtReserve somebody with a new account cannot log in when the e-mail is not the one the club has on file (2026-11-09). [Found K101]
4. A user of X05 CourtReserve complains about having to log in every time the app is opened (2025-12-05). [Found K200]
5. A user of X05 CourtReserve sees only a white screen on start-up and no hint of what is wrong (2025-12-05). [Found K201]
6. At the calendar: a user of X05 CourtReserve calls it hard to navigate on the phone, also with its filters (2026-01-16). [Found K063]
7. At the choice of another day: when a later day does not show in X05 CourtReserve, its help says to close and open the app again (2026-11-09). [Found K103]
8. At the question about messages: the makers of a push service write that a question at the first start is easy to refuse, and that a refusal of the phone's own question is hard to undo (2026-11-11). [Found K348, K347]

**What if** `what_ifs`

1. The code is wrong. Way out: The person corrects the one sign and tries again. [Our package P01, S01]
2. The person has typed a wrong code 5 times. Way out: They wait 10 minutes before the next try (a guess). The words and the time that counts down: see S01. [Our package P01, R18]
3. The person says no to messages. Way out: Everything works, and My bookings shows what has changed. [Our package P01, S04]
4. The person answers “Not now” to our own question. Way out: The phone's own question does not come, so nothing is refused for good. The booking holds, the line with the question goes and does not come back at the next booking. Whoever turns on the switch for the reminder later (F12) gets the phone's question then. [Our advice, rests on K347, K346, F12, S05]
5. The person said yes to us and no to the phone. Way out: Everything works as after “Not now”. The app does not ask again, because a refusal of the phone's own question is hard to undo; where the switch for the reminder stands, one line says “Your phone does not allow messages”, with the way to the settings of the phone. [Our advice, rests on K347, F12, P01]
6. No slot is free on this day. Way out: The person touches the next day in the row. [Our package P01, S02]
7. The dryer of this slot belongs to another flat. Way out: The tick is grey with “Flat 3 has the dryer” beside it. The person books the washing machine without it, or goes back to the plan and takes another slot. [Our package F14, S03]
8. Another phone of the flat has already made 2 bookings. Way out: S03 has no “Book” but the line “You have 2 bookings. Cancel one, or wait until one is over.” and the button “My bookings”. [Our package F03, F07, S03]
9. Another flat books the same machine at the same moment. Way out: S03 stays open with the lines up to date and says that somebody was faster; the person takes the other machine if it is free, or another slot. Nothing is counted for this try. The words: see S03. [Our advice, rests on S03, F02]
10. The person has booked the wrong slot. Way out: On S05 stands “Cancel booking”; one question names the day and the slot, “Cancel Thursday, 13 to 16?”, and a second touch on “Cancel booking” ends it. The slot is free for all flats at once. [Our package F05, S05]
11. There is no connection while the code is typed or while the person wants to book. Way out: For the code the button is grey, and below it stands “You need a connection to …”; for booking “You need a connection to book” stands on S03 in place of “Book”. Nothing waits and is sent later, so the person touches the button again where there is a signal. [Our package APP, S03]
12. The plan cannot be loaded at the very first opening, for example in the cellar. Way out: This phone has no older plan to show. So S02 says in words that the plan is not there and offers a button to load it again, never a white screen; the phone stays in. When the connection is back, the plan loads by itself. A calendar app for salons also shows an error with a button, “Reload”. The words of ours: see S02. [Our advice, rests on APP, S02, K168, K201]
13. The person has lost the code before typing it. Way out: The person asks the caretaker, who gave out the code, for it again. One line on S01 names the caretaker, because the app knows no e-mail address to send a code to. [Our advice, rests on S01, F06, P01]
14. The app on the phone is too old to read the plan. Way out: A full screen in place of the plan (our words): “Update required. This version can no longer show the plan. Please update to keep booking.” One button, “Update”, opens the page of the app in the store of this phone; afterwards the app opens on the plan, without the code. The bookings of the flat stay as they are. X03 also says that an update is needed instead of showing a plan with gaps. [Our advice, rests on K351, K352, K353, K177, S02]

**Messages on the way** `messages`

1. 60 minutes before the slot; for the slot at 7 o'clock at 20 o'clock the evening before, to Every phone of the flat with the switch on: The reminder M01. A touch on it opens the booking (S05). Its words: see F12. [Our package F12]
2. Only when the caretaker blocks the machine or closes the day after this first booking: within 1 minute, to Every phone of the flat that may get messages: M02, M03 or M04, with the day and the slot. A touch on M02 or M04 opens My bookings (S04), a touch on M03 the booking itself (S05). The words: see F11. [Our package F11, M02, M03, M04]

**Proposed user stories** `stories`

1. As a flat that is new in the app, I want to get in with the code alone and book at once, so that I have a sure washing time without giving my name or e-mail address. [Our advice, rests on S01, S02, S03, S05, F06]
   - Done when: After the right code the plan opens on today, with no other screen in between.
   - Done when: No screen up to the first booking asks for a name, an e-mail address or a password.
   - Done when: After “Book” the booking stands there with “Booked”, and the plan shows the name of the flat in this slot.
   - Done when: After closing and opening the app the plan opens without asking for the code.
2. As a flat that has typed the code wrongly, I want to see that it was wrong and correct it, so that I get in without calling the caretaker. [Our advice, rests on S01, R18]
   - Done when: After a wrong code the typed signs still stand in the field.
   - Done when: A line on S01 says that the code is wrong.
   - Done when: After 5 wrong tries S01 says that the next try is possible in 10 minutes.
   - Done when: After these 10 minutes the right code opens the plan.
3. As a flat that does not want messages, I want to say no and still use everything, so that the phone stays quiet and I miss nothing. [Our advice, rests on S05, S04, F11, K346]
   - Done when: After “Not now” the phone's own question about messages does not appear.
   - Done when: After “Not now” the booking still stands there with “Booked”.
   - Done when: At the next booking the app does not ask again.
   - Done when: My bookings shows a booking that has fallen away without any message on the phone.
4. As a flat in the cellar with a weak signal, I want to be told that the connection is missing, so that I do not believe I have booked. [Our advice, rests on APP, S01, S03]
   - Done when: Without internet “You need a connection to book” stands in place of “Book”.
   - Done when: When the connection comes back, no booking has been made by itself.
   - Done when: At no moment is the screen only white.

**Left open by the app's package** `left_open`

1. How does a flat get the app before it types the code? Our package says nothing. X03 shows one code to scan for each kind of phone, X02 hangs a QR poster in the laundry room. [Our advice, rests on S01, K291, K019, K294]
2. Shall the caretaker be able to send the code as a link that fills it in? Our package knows only typing. In CrewTalk, an app for crews, a tapped link opens the installed app and joining begins; an app for station crews keeps a code that was tapped too early: “Invite code 769850 saved. Sign in and you'll join your station straight away.” [Our advice, rests on S01, K293, K163, K015]
3. Is a newcomer told the rules before the first booking? Our proposal: no page with rules. S04 shows “1 of 2 bookings” after the first one, and the grey tick says who has the dryer, each at the moment it matters. [Our advice, rests on S03, F03, F14]
4. When is a second phone asked about messages, if only the first phone ever books? With the question after “Booked” it is never asked. Our proposal: at the first opening of a booking (S05) on that phone. [Our advice, rests on F07, F12, S05]
5. Which words count the bookings on S04: “1 of 2 bookings” as in this journey, or “1 of 2” as in F03? Our proposal: “1 of 2 bookings”, because a newcomer does not know what the bare numbers count. [Our advice, rests on P01, F03, S04]

**Advice** `advice`

1. Keep the way as short as it is. X01 asks for the key and then for the flat, X02 for the code and an e-mail, X03 for the code and a registration, X05 for an account and the name of the club. Ours asks only for the code, then books in three touches; none of these four asks for less. [Our advice, rests on K091, K020, K143, K100, F06, F02]
2. Put no screen between the code on S01 and the plan on S02: no welcome, no tour, no page to agree to. X05 loses new users at steps in between that they cannot pass over. [Our advice, rests on S01, S02, K066, K199]
3. Do not ask on S01 which flat it is, because our code already belongs to one flat; X01 needs this extra choice only because all its neighbours share one key. [Our advice, rests on S01, S02, K091, K003]
4. X02 books in two taps, ours in three touches, because S03 asks for the machine and the dryer. Do not add a page to confirm; when only one machine is free it is already chosen, and that touch falls away. [Our advice, rests on K018, K021, F02, S03]
5. Ask about messages only after the first “Booked”, as our package says, because the person then has a booking to be reminded of. Apple's guide names the same moment, after a first task was planned, and Android's guide a moment after an action of the person, such as sending an order; X05 asks at the first opening of the app. [Our advice, rests on S05, K153, K318, K324, K348]
6. Show our own question on both kinds of phone. Android's guide asks for such a page, there with the title “Get notified!” and the button “I'm in”, only in some cases; the makers of a push service advise it always, because “not now” to the app costs nothing and a refusal of the phone's question is hard to undo. [Our advice, rests on K323, K346, K347]
7. Do not use the quiet permission of iOS that needs no question: such messages come without sound or banner and not on the lock screen, so nobody would notice a reminder 60 minutes before washing. [Our advice, rests on K319, F12]
8. Keep the flat on the phone after the first code, because X01 opens directly on the calendar the next time, while X05 gets complaints for asking again at every start. [Our advice, rests on F06, K090, K200]
9. If a poster is hung in the laundry room, let it hold only the way to the app in the store, one code to scan for each kind of phone as X03 has it, and never a flat's code: with X02 one poster lets everybody in, ours has one code per flat. A code that opens an address inside the app does nothing on a phone that does not have the app yet, as CrewTalk writes. [Our advice, rests on K294, K291, K019, F06]
10. Show nothing old behind “Update required”. In the recipe app CookEase the old content can then be read only on its website; we have none, and a plan that no longer changes would show slots as free that are booked. [Our advice, rests on K354, K351, K177]
11. A new version that is not needed must not disturb the first five minutes. The recipe app CookEase shows a sheet “Update available” with “Update” and “Not now”, once for each version; if ours gets one, show it only when a flat already has a booking. [Our advice, rests on K355, K356, S02]

**Open points** `open_points`

1. Which words count for the number of bookings on S04: “1 of 2 bookings” as in this journey, or “1 of 2” as in F03? (for spec)

### P02 Book and give back

full sheet; next to F01, F02, F03, F04, F05, F11, F12, F14, S02, S03, S05, S04.

**In short** `in_short`: The person books washing machine 2 on Friday with three touches and nothing to type; on Friday morning they open the booking under My bookings, tap “Cancel booking” and confirm, and another flat finds the slot free in the plan and books it. [Our package P02, F02, F05]

**Steps** `steps`

1. S02: The person looks at the plan, one day with its five slots one under the other, goes to Friday in the row of days at the top and touches a slot in which a machine is free. [Our package P02, F01] (wants: A free machine on Friday.; hesitates over: Is this still free, or has a neighbour just taken it?)
2. S03: S03 opens with the day and the slot already filled in. The person chooses washing machine 2 and taps “Book”. If only one washing machine is free, it is already chosen and only “Book” is left. [Our package P02, F02] (wants: This machine in this slot, with as few touches as possible.; hesitates over: Do I take it away from somebody?)
3. S03: Before “Book” they can tick “with dryer”. If another flat was first, the tick is grey and “Flat 3 has the dryer” stands beside it; washing machine 2 can be booked all the same. [Our package F14] (wants: The dryer for the same slot.; hesitates over: Do I have to look for a time for the dryer as well?)
4. S05: The booking stands there with “Booked”: Friday, the slot, washing machine 2, and the dryer if it was ticked. [Our package P02] (wants: Certainty that it holds.; hesitates over: Does the caretaker still have to agree?)
5. S02: At the same moment the plan shows the name of the flat in this slot to all flats; for the own flat the booking also stands as one line on top of the plan when it is its next one. Nobody confirms it, as in X01; so the word is “Booked” and never “requested”. [Our advice, rests on K088, F01, F04] (wants: To see it on the list, as on the door.; hesitates over: Do the neighbours see it too, or only I?)
6. S04: On Friday morning something comes up. The person opens My bookings: all bookings that have not ended, the earliest first, and above them how many of the 2 are used, “1 of 2”. They touch the booking of Friday. [Our package P02, F03, F04] (wants: To find the own booking without searching the plan.; hesitates over: Is it too late to give it back?)
7. S05: They tap “Cancel booking”. The app asks once more and names the day and the slot, in the form “Cancel Thursday, 13 to 16?”; a second touch on “Cancel booking” cancels it. [Our package P02, F05] (wants: To give the slot back so that it is not wasted.; hesitates over: Is this the right one, and can I get the slot back if I was wrong?)
8. S04: My bookings shows one booking less, and one booking less counts towards the 2. [Our package P02, F03] (wants: To see that it is really gone.; hesitates over: Does it still count against us?)
9. S02: The slot is free for all flats at once. Another flat opens the plan, sees washing machine 2 as free and books it in the same way. [Our package P02, F05] (wants: A free machine at short notice.; hesitates over: Is it really free, or did somebody only forget to come?)

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. One look at every washer, dryer and drying room side by side, a tap on a free time, two taps in all, and the machine is booked; the calendar changes at once for everyone. [Found K021, K018]

**Details** `app_ways.1.details`

1. The next free slot can be booked straight from the home screen, without looking at the calendar. [Found K011]
2. A slot that is taken can be waited for on a waitlist; when it is cancelled, the waiting person gets it automatically. [Found K076, K106]

**How X01 WashWash does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. A tap on a free time in the week calendar, then the duration (30 minutes to 12 hours), then confirm. [Found K087, K001]

**Details** `app_ways.2.details`

1. After confirming, the booking is visible to everyone at once, without waiting for a property manager. [Found K088]

**How X05 CourtReserve does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. Home screen, “Reservations”, “Book a Court”, a reservation type if asked, then day, time and court in the scheduler, then “Reserve”; on the way comes a page with the details, some of them filled in already (2026-10-19). [Found K051, K053]

**Details** `app_ways.3.details`

1. Before the booking a sheet over the page of the place sums it up and ends in one wide reserve button. [Found Y11]
2. A finished booking appears under “My Bookings” on the home screen of the app (2026-10-19). [Found K055]
3. A member who has more registrations for events than allowed may see an error when trying to register (2026-10-19). [Found K130]

**How X04 JoulesCloud does it** `app_ways.4`

**Steps** `app_ways.4.steps`

1. In a week or day plan with one lane for each instrument one drags over the wanted time. [Found K030, K045]

**How X06 bookpoint does it** `app_ways.5`

**Steps** `app_ways.5.steps`

1. Cancelling a booking takes one tap in the app. [Found K115]

**How X03 Wash Flow does it** `app_ways.6`

**Details** `app_ways.6.details`

1. The app says when an update is needed instead of showing an incomplete plan (2026-12-06). [Found K177]

**Where people give up** `gives_up`

1. A user of X05 CourtReserve gives up booking by hand, because all courts are taken within one second of becoming available (2026-01-27). [Found K064]
2. A user of X05 CourtReserve finds the calendar hard to navigate on a phone, even with its filters (2026-01-16). [Found K063]
3. In X05 CourtReserve the plan of a later day sometimes does not show; the advice is to close and open the app again (2026-11-09). [Found K103]
4. In our app people would stop at the row of days if they had to touch day after day to find a free machine; so Friday must be reached with one touch, and the row must not hide it. [Our advice, rests on K063, F01]

**What if** `what_ifs`

1. Another flat takes the machine in the same second. Way out: The booking that arrives first counts. The other person reads on the screen who was faster and that the slot has just been taken, and takes the other washing machine (a guess). [Our package P02, R02]
2. Another flat takes the machine in the same second: what S03 shows. Way out: S03 stays open with the same day and slot. Above the machines stands “Flat 9 was faster. Washing machine 1 is still free.” The taken machine now carries the name of the flat, the free one can be touched. A booking link of another service only says “This time is not available. Please return and select a new slot.” and sends people back; ours saves this way back. [Our advice, rests on R02, S03, K173, F02]
3. Both washing machines are gone in the same second. Way out: Our words: “Flat 9 was faster. This slot is full now.” with a button “Back to the plan”; the plan opens on Friday, freshly loaded. [Our advice, rests on R02, S03, S02, F02]
4. The flat has 2 bookings already. Way out: S03 has no “Book” but the line “You have 2 bookings. Cancel one, or wait until one is over.” and a button “My bookings”. There the person cancels one; it stops counting at once (a guess). [Our package P02, F03, R04]
5. The person forgets to cancel. Way out: The slot stays booked, and nobody else can use it, also when the machine stands empty. [Our package P02, R08]
6. The person nearly forgets to cancel. Way out: The reminder M01 comes 60 minutes before the slot, for the slot at 7 o'clock at 20 o'clock the evening before. A touch on it opens this booking (S05), where “Cancel booking” stands, so the way through My bookings is not needed. [Our package F12]
7. The slot has already begun when something comes up. Way out: It can still be cancelled, until the last minute of the slot, and is free for all flats at once. [Our package F05]
8. There is no internet. Way out: The plan and the own bookings can be read as they were loaded last, with “As of 14:05”. In the place of “Book” stands “You need a connection to book”; “Cancel booking” is grey, below it “You need a connection to …”. Nothing waits and is sent later. [Our package APP, S02, S03]
9. The connection breaks after the tap on “Book” or on the second “Cancel booking”. Way out: The app must not say “Booked” or show one booking less before the answer has come. After “Book” it says that it does not know yet, keeps the machine that was chosen and offers “Try again”, as the Noona HQ app offers “Reload”. After the second “Cancel booking” there is no “Try again”: the button stays grey with “Cancelling …”, “We are checking whether it is cancelled.” stands above it, and the check runs by itself. When the connection is back, the app loads the plan and shows what is true. A booking that did arrive is never made twice. [Our advice, rests on S03, S05, K168, APP]
10. The person cancelled by mistake. Way out: The slot is in the plan again as free: they touch it and book it once more, if no other flat has taken it in the meantime. The question with day and slot is the protection against it; there is no way to take the cancelling back. [Our advice, rests on S02, F02, F05]
11. Another person of the same flat cancels or books on their phone at the same time. Way out: All phones of a flat show the same bookings. My bookings fetches the list again each time it is opened; when the booking is already gone, the words are “This booking has been cancelled”. [Our advice, rests on W01, S04, F03, F05]

**Messages on the way** `messages`

1. 60 minutes before the slot; for the slot at 7 o'clock at 20 o'clock the evening before, to Every phone of the flat on which the reminder is on: M01, the reminder (its words: see F12). A touch on it opens the booking (S05). [Our package F12]

**Proposed user stories** `stories`

1. As a flat, I want to book a certain machine in a free slot, so that nobody else can take this time. [Our advice, rests on S02, S03, S05, F02]
   - Done when: After the touch on a free slot on Friday, S03 shows this day and this slot without anything being typed.
   - Done when: After “Book” the booking stands there with “Booked”.
   - Done when: The plan shows the name of the flat at washing machine 2 in this slot.
   - Done when: On a phone with another flat's code the same machine can no longer be booked in this slot.
2. As a flat that cannot wash after all, I want to give my booking back, so that a neighbour can use the machine. [Our advice, rests on S04, S05, F05]
   - Done when: The question after “Cancel booking” names the day and the slot.
   - Done when: After confirming, My bookings shows one booking less.
   - Done when: The plan shows the machine as free in this slot, on the phones of other flats as well.
3. As a flat that was a second too late, I want to read who was faster and what is still free, so that I can take the other machine at once. [Our advice, rests on R02, S03]
   - Done when: The screen names the flat that has the machine.
   - Done when: My bookings shows no booking for this slot.
   - Done when: If the other washing machine is free, it can be booked from the same screen without going back to the plan.
4. As a flat in the cellar with a weak signal, I want to know whether my booking has arrived, so that I do not start the machine in a slot that is not mine. [Our advice, rests on APP, S03, S05]
   - Done when: Without internet “You need a connection to book” stands in the place of “Book”.
   - Done when: “Booked” never stands there while the plan on a second phone shows the machine as free.
   - Done when: When the connection is back, the plan shows the true state without a touch.

**Left open by the app's package** `left_open`

1. Where does the person stand after cancelling? The package only says that My bookings shows one booking less. Our proposal: on My bookings, because they came from there and see the result at once; after a touch on the reminder, where no page lies behind, My bookings opens as well. [Our advice, rests on S05, S04, S02]
2. Nobody is told that a slot has become free again; other flats see it only when they look at the plan. A waiting list for a full slot, as X02 has it, is wanted later, not in the first version. [Our advice, rests on S02, F05, K076]

**Advice** `advice`

1. Keep our three touches. X02 needs two, X01 asks for a duration on top, X05 asks for the kind of booking before one sees a free time. Our third touch is the choice between two washing machines and the dryer, which the plan alone does not settle; ask for nothing else on S03. [Our advice, rests on K021, K087, K051, F02]
2. Keep the question after “Cancel booking”, although X06 cancels with one tap: the person often has only one hand free, the touch can be a slip, and another flat can take the slot in the next second. [Our advice, rests on K115, F05, APP]
3. Use the words of F05 in the question, “Cancel Thursday, 13 to 16?”, and not a general “Cancel this booking?”: with 2 bookings only the day and the slot tell which one it is. [Our advice, rests on F05, S05]
4. Say the limit before the tap, not after it: with 2 bookings S03 shows the line of F03 in the place of “Book”. X05 lets the member try and answers with an error. [Our advice, rests on F03, K130]
5. Show the new booking and the freed slot in the plan of all flats at once, as X01 and X02 do: the last step works only when the other flat sees the slot as free while it still can be used. [Our advice, rests on K088, K018, F01]
6. Say at each day in the row whether something is free, before it is touched; a ready-made row of days writes it so: “3 slots left · Thu is full”. Then nobody opens a full Friday. [Our advice, rests on K441, F01]
7. On paper plans people rub out their name, or hang up a sign that the room is free for the rest of the day, so that somebody else can take it. “Cancel booking” is our rubber: keep it on the first page of the booking and working until the last minute, because a slot that is not given back stays empty. [Our advice, rests on K283, K284, R08]

**Open points** `open_points`

1. Which text stands in the question before cancelling: “Cancel this booking? The slot is then free for everybody at once.” as in this journey, or “Cancel Thursday, 13 to 16?” as in F05? (for spec)
2. Does S03 have a button “Book” that answers with a message when the flat has 2 bookings, as this journey says, or does the line “You have 2 bookings. Cancel one, or wait until one is over.” stand in its place, as F03 says? (for spec)

### P03 My booking falls away

short sheet; next to F01, F02, F03, F04, F05, F11, F12, F14, S04, S02, S03, S05.

**In short** `in_short`: The caretaker blocks washing machine 1; the flat reads M02, finds its booking struck through with the reason, taps “Pick a new time” and books washing machine 2 on the same day. [Our package P03, M02, F11]

**Steps** `steps`

1. S04: The caretaker blocks washing machine 1. Within 1 minute M02 stands on every phone of the flat and names the machine, the day and the slot. A touch on it opens My bookings: the booking is struck through, beside it the reason and “Pick a new time”. [Our package P03, M02, F11] (wants: Is my washing time gone, and why?; hesitates over: Did a neighbour cross me out?)
2. S02: The person taps “Pick a new time” and sees the same day in the plan, the day of the lost booking and not today. [Our package P03] (wants: Another time on the same day.; hesitates over: Have the others already taken what was left?)
3. S02: In every slot of this day washing machine 1 now reads “blocked”, so only the fields of washing machine 2 are left to look at. The own lost slot looks like the others, not like an own booking. [Our advice, rests on F01, M02] (wants: Where is washing machine 2 still free?; hesitates over: Is the other machine broken too?)
4. S03: They touch a slot in which washing machine 2 is free. Day and slot are filled in, and because only one washing machine is free, it is already chosen; “Book” ends it. [Our package P03, F02] (wants: The same wash, only on the other machine.; hesitates over: Does the lost booking still count, so that I am not allowed a new one?)
5. S03: The tick “with dryer” went with the lost booking and is not carried over: whoever needs the dryer ticks it again before “Book”. If it is taken, “Flat 3 has the dryer” stands beside the grey tick. [Our advice, rests on F14] (wants: The dryer as well, as before.; hesitates over: Was the dryer still mine?)
6. S05: The new booking stands there with “Booked”. The struck-through one no longer counts towards the 2. [Our package P03, F03] (wants: Certainty that this one holds.; hesitates over: Will this one fall away as well?)

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The admin marks a reported machine out of order, then everyone is told, with no penalty for anyone. [Found K012, K078]

**How X05 CourtReserve does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. A booking the admin cancels is taken out of the members' plan, and the member gets an e-mail (2026-12-01). [Found K124]

**Details** `app_ways.2.details`

1. The reason stands in the e-mail to the players only when the club has switched this on; when a member is withdrawn from an event, the reason may be left out, and a switch decides whether the member is told (both 2026-10-19). [Found K286, K128]
2. Clubs can reach members by e-mail, text message and push alert, for example about a last-minute change of court (2026-11-20); who of a family gets the e-mail about a cancellation is chosen by the admin (2026-10-21). [Found K154, K217]

**What if** `what_ifs`

1. The phone does not allow messages. Way out: The person sees it on top of the plan the next time they open the app. [Our package P03]
2. The phone does not allow messages: the way on. Way out: The line stands below the next booking of the flat, or alone when the flat has no other one; a touch on it opens My bookings with the struck-through booking, so from there the way is the same as after M02. [Our advice, rests on P03, F04, S04, S02]
3. The phone has no internet when the machine is blocked. Way out: No message arrives without internet. M02 comes when the connection is back, as long as the slot has not ended. Until then the phone shows what was loaded last, with “As of 14:05”. [Our package APP]
4. Nothing is free on that day. Way out: They look at the next days in the plan. [Our package P03]
5. Only the dryer is blocked. Way out: The booking of the washing machine stays, only the dryer falls away from it (a guess). M03 says so and opens the booking itself (S05); nothing has to be booked again. [Our package P03, R13, M03]
6. The flat had 2 bookings when one of them fell away. Way out: It can make a new one at once and need not cancel the other: My bookings shows “1 of 2”, and S03 has its “Book” again. [Our advice, rests on P03, F03]
7. Both bookings of the flat were on the blocked machine. Way out: One message comes for each booking. Both stand struck through under My bookings, each with its own “Pick a new time”. [Our package M02, F11]
8. Another phone of the flat has already picked a new time. Way out: M02 goes to every phone of the flat, so two people can set out at once. My bookings shows the new booking directly beside the struck-through one, so the second person sees it before touching “Pick a new time”. [Our advice, rests on M02, APP, F03]
9. The plan cannot be fetched after the touch on “Pick a new time”. Way out: The plan stands there as it was loaded last, with “As of 14:05”, and “Book” is grey. No button like the “Reload” of the Noona HQ app is needed, because the app loads the plan by itself when the connection is back. [Our advice, rests on APP, K168]
10. The whole day of the lost booking is closed, so nothing can be booked there. Way out: Our proposal: “Pick a new time” opens the plan on today, because a pale day without anything to touch would look like a mistake. The struck-through booking keeps its day. [Our advice, rests on F11, F15, S02]

**Messages on the way** `messages`

1. Within 1 minute after the caretaker has blocked a washing machine on which the flat has a booking, to Every phone of the flat, one message for each booking: “{Machine} is blocked. Your booking on {day}, {slot}, has fallen away. Please pick a new time.” Opens S04. [Our package M02]
2. Within 1 minute after the caretaker has blocked the dryer, to The flat, for every booking on which it had ticked the dryer: “The dryer is blocked. Your booking on {day}, {slot}, stays, but without the dryer.” Opens S05. [Our package M03]

**Proposed user stories** `stories`

1. As a flat whose machine was blocked, I want to see why my booking is gone and pick a new time from there, so that I do not stand in front of a broken machine. [Our advice, rests on M02, S04, S02, S03]
   - Done when: A touch on M02 opens My bookings with the booking struck through and the reason beside it.
   - Done when: “Pick a new time” opens the plan on the day of the lost booking.
   - Done when: A flat with one struck-through and one valid booking can make a new booking.
   - Done when: A phone that allows no messages shows the lost booking on top of the plan when the app is opened.

**Advice** `advice`

1. Leave the lost booking standing, struck through and with the reason, until its slot is over. In X05 it disappears from the plan and the reason depends on a setting; whoever has missed the e-mail then thinks a neighbour was at work, the very trouble of the paper list. [Our advice, rests on K124, K286, F11]
2. One way for the message is enough: a push message to every phone of the flat. Nobody chooses who is told, because the flat books and all its phones count as the same flat. [Our advice, rests on K154, K217, M02, W01]
3. Tell only the flats whose booking fell away, not everyone as X02 does: the others see “blocked” in the plan when they next look, and a message that asks nothing of them would be switched off soon. [Our advice, rests on K012, M02]

**Open points** `open_points`

1. On which day does the plan open after “Pick a new time” when the whole day of the lost booking was closed, so that nothing can be booked there? (for spec)

### P04 Report a broken machine

short sheet; next to F01, F08, F10, F15, S02, S06, S07, S08.

**In short** `in_short`: The person touches House and then washing machine 2, types “Does not start” and taps “Send”; the caretaker gets M05, looks at the machine and blocks it, and the person gets M06 and reads “blocked” at the report. [Our package P04, M05, M06]

**Steps** `steps`

1. S02: The person stands in front of a washing machine that does not start, opens the app, which begins with the plan, and touches House. [Our package P04] (wants: To tell somebody without going upstairs first.; hesitates over: Will anybody read this?)
2. S06: They touch washing machine 2. [Our package P04] (wants: The right machine, quickly.; hesitates over: Which of the two is number 2?)
3. S06: Before the touch they read its state in the row on House: if it says “blocked” already, nothing has to be reported. A help page for shared laundry machines sends people to such a page first, too. [Our advice, rests on K150, S06] (wants: Does the caretaker know already?; hesitates over: Do I report something that somebody else has reported long ago?)
4. S07: The machine is already chosen. They type “Does not start” and tap “Send”; “Send” alone is enough, the line is free and holds up to 200 letters. The report stands below as “sent”. [Our package P04, F10] (wants: To be done in a few seconds, with one hand.; hesitates over: Will they think that I broke it?)
5. S08: The caretaker gets M05 at once, opens the machine from it (S08), looks at the machine and blocks it; one question before names the bookings that fall away. [Our package P04, M05, F08] (wants: Is it really broken, or was only the door open?; hesitates over: Whose washing time falls away when I block it?)
6. S07: The person gets M06; a touch on it opens S07, and the report now reads “blocked”. [Our package P04, M06] (wants: To know that somebody has taken care of it.; hesitates over: Do I have to do anything more?)
7. S07: Later the same report reads “works again”. [Our package P04] (wants: When can I wash there again?; hesitates over: Do I have to go down and try it out?)

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A broken machine is reported in two taps. [Found K022]

**Details** `app_ways.1.details`

1. The page for one washer has a row of ready-made problems to choose from and a field for an optional note; “cancel” and “send” stand side by side. [Found Y06]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Anyone reports a problem from a booking or from their progress page; technicians sort and resolve it, and a report can change the state of the instrument and block its use in the meantime. [Found K035, K198]

**What if** `what_ifs`

1. The caretaker has blocked the machine already. Way out: It is grey on S07 and needs no report; a blocked machine cannot be reported (a guess). [Our package P04, R28]
2. The caretaker does not react. Way out: The report stays “sent”, and the person can ring at the caretaker's door. [Our package P04]
3. There is no signal in the laundry room. Way out: “Send” is grey, below it “You need a connection to …”. The text stays, and the person sends it upstairs. Nothing is sent by itself later. [Our package P04, APP]
4. There is no signal, and the person closes the app on the way upstairs. Way out: The typed line and the chosen machine are kept on the phone when the app is put away or closed on S07, so that S07 stands there as it was left; sending or going back to House clears them. [Our advice, rests on P04, S07]
5. Another flat has already reported the same machine, and it is not blocked yet. Way out: The person can report it all the same; the caretaker then sees both at the same machine, as “2 reports” on House. A second report says that the fault is still there. [Our advice, rests on P05, S08, F10]
6. The machine is all right after all. Way out: The caretaker taps “It works”, and the report closes without a block. A closed report stays readable for the flat that sent it for 7 days (a guess). [Our package P05, R20]
7. The person who reports has booked this very machine. Way out: When the caretaker blocks it, the flat gets M02 as well as M06: the booking has fallen away, and a new time can be picked (P03). [Our package M06, M02]
8. The person has booked the broken machine for this very slot and wants to wash now. Way out: Our proposal: after “Send” touch Plan and the same slot, washing machine 1 is there if it is free. With one booking the flat can simply book it, because it may have 2; the lost one falls away by itself when the machine is blocked. Only with 2 bookings must the one on the broken machine be cancelled by hand first. [Our advice, rests on F02, F03, F05, M02]

**Messages on the way** `messages`

1. At once when a flat sends a report, to Every phone with the caretaker code: “{Flat} reports: {machine} is broken.” Opens S08. If S08 is open for this machine, the report appears there and no strip is shown. [Our package M05]
2. When the caretaker blocks a machine about which this flat has an open report, to The flat that reported; if it also has a booking on the machine, M02 as well: “Thank you for your report. {Machine} is blocked now.” Opens S07. [Our package M06]

**Proposed user stories** `stories`

1. As a flat in front of a broken machine, I want to report it in a few touches and see what became of it, so that the next flat does not stand there with a full basket. [Our advice, rests on S06, S07, M06]
   - Done when: After touching washing machine 2 on House, this machine is already chosen on S07.
   - Done when: “Send” works without a typed word, and the report stands below as “sent”.
   - Done when: After the caretaker has blocked the machine, the same report reads “blocked”.
   - Done when: Without a signal “Send” is grey, and the typed text is still there upstairs.

**Advice** `advice`

1. Keep to the row on House and “Send”: as short as the two taps of X02. The website of a laundry service sends people through a menu entry “Report A Problem” and a form in which they name the machine and what is wrong; ours knows the machine from the touch. [Our advice, rests on K022, K147, F10, Y06]
2. Ask for nothing the app knows. A help page for shared laundry machines wants the machine number, the room, the time and whether the clothes were affected; our report carries flat, machine, day and time by itself, so the one line is left for what one sees, for example “Does not start”. [Our advice, rests on K149, M05]
3. Leave blocking to the caretaker, although a report in X04 can block the instrument by itself: a block takes washing times away from other flats, and a machine whose door was only open would stand still for nothing. [Our advice, rests on K198, F08]
4. Send M06 to every phone of the flat, as M02 is sent, and not only to the phone that reported: all phones of one flat count as the same flat, and another person of the flat may be on the way down with the basket. [Our advice, rests on M06, M02, W01]

**Open points** `open_points`

1. The person who reports has booked the broken machine for this very slot: which steps lead to the other washing machine, and must the own booking be cancelled by hand before the caretaker has blocked the machine? (for spec)
2. Does M06 go to every phone of the flat that reported, or only to the phone from which the report was sent? (for spec)

### P05 The caretaker's morning

short sheet; next to F01, F08, F10, F15, S02, S06, S08.

**In short** `in_short`: The caretaker sees “2 reports” at washing machine 2 under House, reads them, checks the machine downstairs, blocks it after the app has named the bookings that fall away, and opens it again two days later. [Our package P05, F08]

**Steps** `steps`

1. S02: The caretaker opens the app and sees today's plan and the own next booking, on the same first page as every flat. [Our package P05, F04] (wants: What happens in the laundry room today, and when do I wash myself?; hesitates over: Have I missed something since yesterday?)
2. S06: House shows “2 reports” at washing machine 2. The caretaker touches the machine. [Our package P05] (wants: Which machine needs me?; hesitates over: Are these two faults or the same one twice?)
3. S08: The caretaker reads the reports, each with the flat that sent it, and checks the machine downstairs. [Our package P05] (wants: Is it really broken?; hesitates over: Do I still have the reports in front of me when I stand at the machine?)
4. S08: They tap “Block”. The app names the bookings and the flats that are hit, and only after the caretaker has confirmed is the machine blocked, in every slot that has not ended. [Our package P05, F08] (wants: To stop further bookings on a broken machine.; hesitates over: Whom do I take the washing time away from?)
5. The flats concerned get M02 within 1 minute, the ones that reported get M06. The caretaker writes to nobody. [Our package P05, M02, M06] (wants: That everybody concerned knows it.; hesitates over: Do I still have to ring at their doors?)
6. S06: Back on House the row of washing machine 2 reads “blocked”, so the caretaker sees that all is done without opening the machine again. [Our advice, rests on S06, P05] (wants: To put the phone away.; hesitates over: Has it really worked?)
7. S08: Two days later the machine is repaired, and the caretaker taps “Open again”. It can be booked at once, its open reports close, and the bookings that fell away do not come back (a guess). [Our package P05, R12, R20] (wants: That the machine can be used again at once.; hesitates over: Do the flats have to be told, or do they see it?)

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. Anyone reports, the admin marks the machine out of order, and everyone is told, with no penalty for anyone. [Found K012, K022]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In the morning a dashboard shows whoever runs the place what is broken, what is overdue and where reports are piling up; a report then gets a severity (Low, Medium, High, Critical), is assigned to a technician and resolved. [Found K036, K197, K035]

**Details** `app_ways.2.details`

1. People are told about decisions, incidents and approvals in the app, with a badge for what is unread and a page for all messages. [Found K037]

**How X05 CourtReserve does it** `app_ways.3`

**Details** `app_ways.3.details`

1. Admins use the same app as the members to look at today's schedule and to manage reservations from anywhere. [Found K040]

**How X06 bookpoint does it** `app_ways.4`

**Details** `app_ways.4.details`

1. While a machine is out of order, the admin closes it for booking. [Found K192]

**What if** `what_ifs`

1. The machine is all right. Way out: The caretaker taps “It works”, and the reports close (a guess); no booking falls away. [Our package P05, R20]
2. No report has come in. Way out: There is nothing to do, and the caretaker closes the app. [Our package P05]
3. The wrong machine was blocked. Way out: The caretaker opens it again at once; the bookings do not come back (a guess), and the flats have M02 already and book anew. [Our package P05, R12]
4. The caretaker sees too many bookings in the question before the block. Way out: They leave the question without confirming: the machine stays open, no booking falls away and nobody gets a message. The reports stay open and go on standing on House. [Our advice, rests on F08, S08]
5. There is no signal downstairs at the machine. Way out: “Block” is grey, below it “You need a connection to …”. Nothing is kept and sent later. [Our package APP]
6. There is no signal downstairs: what the caretaker does. Way out: The reports that were loaded upstairs can still be read. The caretaker goes up and blocks the machine there; until then flats can go on booking it, so the page must not look as if it were blocked. [Our advice, rests on APP, S08]
7. The caretaker's own booking is on the blocked machine. Way out: It falls away like all others, and M02 comes to the caretaker's phones too, because the same person is also a flat; from there the way is P03. [Our advice, rests on W02, M02, P03]
8. The caretaker reads the reports upstairs, puts the phone away and opens the app again at the machine. Way out: Our proposal: the page of the machine still stands there, as long as the phone has kept the app open. If the phone has closed it, the app begins with the plan, and House and the machine are two touches away. [Our advice, rests on S08, P05]
9. A new report comes in while the caretaker reads. Way out: It appears on S08 at once, and no strip is shown. [Our package M05]

**Messages on the way** `messages`

1. Within 1 minute after the block, to Every phone of a flat with a booking on the machine, one message for each booking: “{Machine} is blocked. Your booking on {day}, {slot}, has fallen away. Please pick a new time.” Opens S04. [Our package M02]
2. When the machine is blocked, to A flat with an open report about it: “Thank you for your report. {Machine} is blocked now.” Opens S07. [Our package M06]

**Proposed user stories** `stories`

1. As the caretaker, I want to see which bookings fall away before I block a machine, so that I block it only when it is needed and nobody is surprised. [Our advice, rests on S06, S08, M02, F08]
   - Done when: House shows the number of open reports at the machine.
   - Done when: After “Block” the app names the bookings that fall away and waits for a second tap.
   - Done when: After confirming, House shows the machine as blocked.
   - Done when: After “Open again” a flat can book the machine.

**Left open by the app's package** `left_open`

1. What makes a report “read”? The journey is done when no report is open that the caretaker has not read, but the package names no sign for it. [Our advice, rests on P05, S06]

**Advice** `advice`

1. Let “2 reports” on House count the open reports, not the unread ones as the badge in X04 does: the number goes only when the caretaker taps “It works” or “Open again”. A fault that was read and then forgotten must not vanish from House. The page S08 with the reports on it counts as read. [Our advice, rests on K037, R20, S06]
2. No dashboard of its own as in X04: three machines have room on House, and the number of reports in the row of the machine says the same without another page. [Our advice, rests on K036, P05, APP]
3. No severity and nobody to assign: one person looks after three machines and has two answers, “Block” or “It works”. [Our advice, rests on K197, W02]
4. Open the caretaker's app on the plan like everybody's, as X05 does with its admins; what is broken is one touch away under House, and M05 brings the caretaker straight to the machine. [Our advice, rests on K040, S02]

**Open points** `open_points`

1. What makes a report count as read by the caretaker, and does “2 reports” on House change once the caretaker has opened the machine but neither blocked it nor tapped “It works”? (for spec)
2. The caretaker reads the reports upstairs, puts the phone away and opens the app again in front of the machine: does the page of this machine still stand there, or does the app begin with the plan? (for spec)

### P06 The caretaker hands out codes

short sheet; next to F01, F06, F07, F09, F15, S01, S02, S06, S10, S11.

**In short** `in_short`: On the first day the caretaker gets in with the caretaker code, opens “Flats and codes” under House and gives each of the 14 flats its code, until the list says “All 14 flats are in the app. The paper list can go.” [Our package P06, F09, S10]

**Steps** `steps`

1. S01: The caretaker types the caretaker code into the one field, taps “Get in” and touches the own flat among the 14. [Our package P06, F06] (wants: To get in and be both, caretaker and neighbour.; hesitates over: Is this the caretaker code or the one of my flat?)
2. S02: The empty plan opens, and the caretaker touches House at the bottom. [Our package P06] (wants: The place where the codes are.; hesitates over: Have I done something wrong, because nothing stands here?)
3. S06: The caretaker touches “Flats and codes”. [Our package P06] (wants: All flats in one list.; hesitates over: Will the flats see what I do here?)
4. S10: The list shows 14 flats, and at most of them “no phone yet”. The caretaker touches Flat 1. [Our package P06, F09] (wants: Whom do I still have to give a code?; hesitates over: Have I given this flat its code already?)
5. S11: The page shows the code of Flat 1. The caretaker sends it or reads it out, goes back and takes the next flat. [Our package P06, F09] (wants: The right code to the right door.; hesitates over: What if I send a flat the code of another one?)
6. S11: With the code goes the way to the app itself, because a neighbour who has only the code has no field to type it into: the app sends only “Laundry Plan: the code of {flat} is {code}.”; the caretaker adds the way to the app by hand in the phone's own way of sending, or tells it at the door with two QR codes, one for iPhones and one for Android. [Our advice, rests on K015, K291, K294, S11] (wants: That the neighbour can begin at once.; hesitates over: Do they know where to find the app?)
7. S10: As soon as somebody in Flat 1 has typed the code, “no phone yet” is gone in this row and the number at the top is one higher; a second phone of the same flat types the same code and changes only the number in the row. [Our advice, rests on S10, F06, F07] (wants: To see that it has worked, still at the door.; hesitates over: Did they type it right?)
8. S11: Later, when somebody has moved, the caretaker taps “New code” here; it signs out all phones that got in with the old one (see P08). [Our package P06, F09] (wants: That only the new people are in.; hesitates over: Do I throw out the wrong flat?)

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. Create a project for the house, set the number of flats and the quiet hours, share the key by WhatsApp, SMS or a link; then everyone picks their flat and books. [Found K227]

**Details** `app_ways.1.details`

1. A flat that lost its PIN sets a new one with its saved recovery code; without it a neighbour adds a new apartment for it, and the old one can be archived. [Found K228]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Neighbours are invited with a link, an invite code or a printable QR poster; a new person scans the poster in the laundry room or types the code, and joins with their own e-mail. No list of members is kept by hand. [Found K015, K104, K020]

**How X03 Wash Flow does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. Create the property, add the machines, share one access code with all tenants, who register themselves and can book right away; about 15 minutes for each property. [Found K042, K024, K143, K292]

**Details** `app_ways.3.details`

1. Its page shows two codes for the way to the app: “Scan for Android” and “Scan for iOS”. [Found K291]

**How X05 CourtReserve does it** `app_ways.4`

**Details** `app_ways.4.details`

1. A user complains that the app keeps logging them out (2026-02-21). [Found K067]

**What if** `what_ifs`

1. A flat says that its code does not work. Way out: The caretaker compares it with the one on S11 and reads it out again. [Our package P06]
2. A flat has not come in after some days. Way out: “no phone yet” still stands there, and the caretaker rings at the door. [Our package P06]
3. A flat has lost its code. Way out: The caretaker opens the flat on S11 and gives the same code again, as often as needed; phones that are already in stay in. A property management service sets no limit on invites either. [Our advice, rests on F09, K224]
4. A code has got into the wrong hands. Way out: The caretaker taps “New code” and gives the new one to the flat; all phones that got in with the old one are signed out, the bookings stay (a guess). [Our package F09, R16]
5. The caretaker has sent a flat the code of another one. Way out: The phone then books for the wrong flat, because a code is all it needs. The caretaker makes a “New code” for the flat whose code went out, gives that to its own people, and sends the first flat its right code. So the text that is sent has to name the flat beside the code. [Our advice, rests on F09, F07, S11]
6. A neighbour without the app touches the link or scans the QR code. Way out: It must lead to the store. In CrewTalk, an app for crews, link and QR code hold an address of the app's own and work only when the app is installed already; whoever does not have it gets nowhere. [Our advice, rests on K293, K294]
7. The caretaker stands in the cellar without a signal. Way out: Getting in and everything the caretaker changes need a connection: only the buttons with which the caretaker changes something are grey, below them “You need a connection to …”; on S01 stands “You need a connection to get in” with the button “Try again”. [Our package APP, S01, F06]

**Proposed user stories** `stories`

1. As the caretaker, I want to see which flats have no phone in the app yet, so that I know at whose door I still have to ring. [Our advice, rests on S10, S11]
   - Done when: The list shows all 14 flats.
   - Done when: At a flat whose code nobody has typed stands “no phone yet”.
   - Done when: After somebody has typed the code of Flat 1, “no phone yet” is gone at Flat 1.
   - Done when: When every flat has come in, the list says “All 14 flats are in the app. The paper list can go.”

**Left open by the app's package** `left_open`

1. Where does the caretaker get the link to the app that is added by hand to the text with the code? Both stores give an address only when the app stands there; the package names none. [Our advice, rests on S11, K291, F09]

**Advice** `advice`

1. Our way is the longest for the caretaker, 14 codes where X01, X02 and X03 share one, and it cannot be shortened, because the code says which flat it is. So make each round short: list, flat, “Send the code”, back, and the list at the same place with the next flat below the last one. [Our advice, rests on K227, K020, K042, F09]
2. Hang a sheet with the two QR codes to the app beside the paper list on the laundry door, as X02 does with its poster: people who come with a basket meet it there. It holds no code of a flat, only the way to the app and the line “Your code comes from the caretaker”. [Our advice, rests on K104, K291, K015]
3. Do not write “code sent” into the list. A property management service can tell “Invited” from “Created”, because it sends the invite itself; here the phone's own way of sending is used or the code is read out, and the app learns of neither. “no phone yet” is the only sign that is always true; to know where one stopped, go through the list from Flat 1 downward. [Our advice, rests on K218, F09, S10]
4. No reminders by themselves: a property management service writes 2 days after the invite, 7 days later and then once a month, until the resident signs in, and its link ends after 7 days. Our app knows no address, and the code does not end; the caretaker lives in the house and can ring. [Our advice, rests on K220, K221, K222, K223, APP]
5. Say on S01 that the code comes from the caretaker or from somebody in the own flat. In X01 and in an app for station crews any member can pass it on; here a neighbour from another flat has only the wrong code. [Our advice, rests on K158, K006, F07, F09]
6. A phone that is in stays in until the caretaker changes the code; otherwise the round with the 14 codes begins again with every phone that was thrown out. [Our advice, rests on K067, F06]

**Open points** `open_points`

1. Which washing times already stand on the paper list for the first days, and who puts them into the app, since nobody can book for another flat? (for user)
2. How does the list of the flats show the difference between a flat whose code was already sent but not yet typed, and a flat that has not been given its code at all? (for spec)

### P07 Close a holiday

short sheet; next to F01, F03, F04, F05, F11, F15, S02, S06, S09, S04.

**In short** `in_short`: The caretaker opens “Closed days” under House, taps “Close a day”, chooses the date and confirms after the app has named 2 bookings that fall away; the two flats get M04 and pick a new time. [Our package P07, M04, F15]

**Steps** `steps`

1. S02: The caretaker sees that a holiday is coming, and touches House. [Our package P07] (wants: That nobody washes on this day.; hesitates over: Has somebody already booked it?)
2. S06: The caretaker touches “Closed days”. [Our package P07] (wants: The days that are closed already.; hesitates over: Is the day perhaps in the list already?)
3. S09: They tap “Close a day” and choose the date in a calendar that goes from today up to 365 days ahead; a Sunday cannot be closed (a guess). [Our package P07, F15, R14] (wants: To close the right day with one entry.; hesitates over: Is this really the date of the holiday?)
4. S09: The app names 2 bookings that fall away and asks. Only after the caretaker has confirmed is the day closed; it stands in the list and pale in the plan, where it says that the room is closed. [Our package P07, F15] (wants: To know whom it hits.; hesitates over: Whom do I take the washing time away from, and can I take it back?)
5. S04: Within 1 minute the two flats get M04. A touch on it opens My bookings: the booking is struck through, beside it the reason and “Pick a new time”. [Our package P07, M04, F11] (wants: Another washing time soon.; hesitates over: Is my second booking gone as well?)
6. S02: “Pick a new time” must not leave them on the closed day, where every slot is pale and nothing can be touched: the plan opens on today. From there the way is that of every booking. [Our advice, rests on F11, M04, F15] (wants: A free slot near the lost one.; hesitates over: Is the whole week closed?)

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A green button “Create Closure”; after saving, a dialog “Confirm Closure” warns that the action cannot be undone, shows the number of bookings that will be cancelled and asks to confirm or cancel (2026-12-01). [Found K118, K123]
2. A closure is removed with “Delete” at the right side of its row, followed by a confirmation (2026-12-01). [Found K125, Y17]

**Details** `app_ways.1.details`

1. A closed time shows the words “Closed Window.”; a note of the admin takes their place (2026-10-19). [Found K056]

**What if** `what_ifs`

1. The day is closed too late, on the same morning. Way out: The running slot falls away as well, and the flat hears it by M04; a slot that has ended is left alone (a guess). [Our package P07, R14]
2. Somebody is washing in the running slot when the day is closed. Way out: The booking is gone, but the washing is still in the machine. The question should say so before the caretaker confirms: that one of the bookings is running now. Then the caretaker can wait for the end of the slot or ring at the door. [Our advice, rests on R14, M04, S09]
3. The wrong day was closed. Way out: The caretaker opens it again; the flats have to book again (a guess). [Our package P07, R14]
4. The caretaker sees the bookings that would fall away and does not want this. Way out: They leave the question without confirming; the day stays open and no flat gets a message. [Our advice, rests on S09, K123]
5. There is no booking on this day. Way out: No question with a number comes; the day stands in the list and pale in the plan. [Our package F15]
6. The holiday falls on a Sunday. Way out: A Sunday cannot be chosen, so there is nothing to do (a guess). [Our package R14]
7. The caretaker forgets to close the holiday. Way out: The day stays open and can be booked like any other: public holidays are open unless the caretaker closes them (a guess). [Our package R14]
8. A flat books on this day while the question stands open. Way out: The app counts again when the caretaker confirms. When the number has grown, the question comes once more with the new number, so that nobody loses a booking the caretaker has not seen. [Our advice, rests on F15, S09]
9. There is no internet. Way out: The closed days can be read as they were loaded last, with “As of 14:05”; “Close a day” is grey, below it “You need a connection to …”. [Our package APP]

**Messages on the way** `messages`

1. Within 1 minute after the caretaker has closed a day, to A flat with a booking on this day, one message for each booking: “The laundry room is closed on {day}. Your booking {slot} has fallen away. Please pick a new time.” Opens S04. [Our package M04]

**Proposed user stories** `stories`

1. As the caretaker, I want to close a holiday and know beforehand which bookings fall away, so that nobody stands in front of a closed door. [Our advice, rests on S09, M04, S02]
   - Done when: Before the day is closed, the app names the bookings that fall away and waits for a second tap.
   - Done when: After confirming, the day stands in the list on S09.
   - Done when: The plan says on this day that the room is closed, and no slot can be booked.
   - Done when: The flats concerned have got M04.

**Advice** `advice`

1. Name the number of bookings as X05 does, but do not write that it cannot be undone: the day can be opened again here, only the flats have to book again. Our words after the question: “2 bookings fall away, and the flats are told. If you open the day again, they have to book anew.” [Our advice, rests on K123, R14]
2. Opening a day again needs no question, although X05 asks one: nobody loses anything by it. It stands in the row of the day on S09. [Our advice, rests on K125, R14]
3. One sentence for all closed days in the plan, for example “The laundry room is closed on this day.”, without a field for a note: X05 lets the admin write one, our package asks only for the date. [Our advice, rests on K056, P07]
4. Say on S09 that holidays do not close by themselves. The manual of an apartment let by a university (2016-12-06) forbids washing on Sundays and public holidays without a word about which days these are; our app does not know the country, so only the caretaker can tell it. [Our advice, rests on K260, R14]
5. If the calendar is built with the DateTimePicker of @expo/ui (page of 2026-04-30): the first day of the week cannot be set, and its language can be set only on iPhones. So write the chosen day in the question with its weekday, in the app's own words, so that a slip by a column is noticed. [Our advice, rests on K297, K298, F15]

### P08 Moving out

short sheet; next to F07, F09, F12, F13, F16, S05, S06, S12, S01, S11.

**In short** `in_short`: The person cancels the bookings that are no longer needed, takes the flat off the phone in Settings, and the caretaker makes a new code for the flat and gives it to the new people. [Our package P08, F16, F09]

**Steps** `steps`

1. S05: The person opens each booking of the flat that is no longer needed and cancels it. [Our package P08] (wants: To leave nothing behind that blocks a machine.; hesitates over: Does somebody else in the flat still need this one?)
2. S05: All phones of the flat show the change, because they share the same bookings; for the others in the house the slot is free again. [Our package F07, F05] (wants: That everybody in the flat sees the same.; hesitates over: Do the others think that a neighbour cancelled it?)
3. S06: They touch Settings under House. [Our package P08] (wants: The place where this phone is signed out.; hesitates over: Do I have to ask the caretaker for this?)
4. S12: They tap “Take the flat off this phone” at the very bottom; one question comes, and they touch “Take it off”. [Our package P08, F16] (wants: That this phone has nothing to do with the flat any longer.; hesitates over: Do I delete the bookings of the others with it?)
5. S01: The first screen stands there and asks for a code. The loaded plan and bookings are deleted from the phone, and its messages stop. [Our package P08, F16] (wants: To see that it has worked.; hesitates over: Do I still get the messages of the old flat?)
6. S11: The caretaker makes a new code for the flat and gives it to the new people. The old one stops at once, and every phone that got in with it is signed out (a guess). [Our package P08, F09, R16] (wants: That only the new people book for this flat.; hesitates over: Is somebody still in who has long moved out?)
7. S10: Back in the list the flat reads “no phone yet” until the new people have typed their code; so the caretaker sees that all old phones are out and when the new ones have come. [Our advice, rests on F09, S10] (wants: To be done with this move.; hesitates over: Have the new people understood what to do with the code?)

**How X05 CourtReserve does it** `app_ways.1`

**Details** `app_ways.1.details`

1. The way to cancel a booking stands at the bottom of the page with its details. [Found Y21]

**How X01 WashWash does it** `app_ways.2`

**Details** `app_ways.2.details`

1. The phone remembers which flat was picked and opens on the calendar the next time. [Found K090]

**What if** `what_ifs`

1. The person forgets to take the flat off the phone. Way out: With the new code all old phones are out (a guess), so nobody has to find the old phone. [Our package P08, R16]
2. Bookings were left over. Way out: They belong to the flat, and the new people can cancel or use them. [Our package P08]
3. Bookings were left over and the new people do not come in at once. Way out: The slots stay taken although nobody will wash, and nobody else can touch them, not even the caretaker. So the person who moves out cancels first and takes the flat off afterwards, in the order of this journey; once S01 stands there, the code has to be typed again before anything can be cancelled. [Our advice, rests on P08, APP]
4. Only one person moves out and the others stay. Way out: The person takes the flat off the own phone; the other phones and the bookings stay as they are. The person still knows the code: if it should no longer work, the caretaker makes a new one, and the others type it once more. [Our advice, rests on F16, F07, F09]
5. The person taps “Take the flat off this phone” by mistake. Way out: One question comes before. If it has happened, they type the code of the flat on S01 and are back with all bookings. [Our package F16, F07]
6. The phone has no connection when the flat is taken off. Way out: S01 stands there at once, and plan and bookings are gone from the phone. A push kit for iOS, Android and React Native unregisters the token of the phone even without a connection, only the state on its server may not show it. Ours should do the same on the phone and tell the server later, so that no message of the old flat comes. [Our advice, rests on F16, K344, K345]
7. The caretaker makes the new code before the person has cancelled the bookings. Way out: The phone of the person is signed out at once and can cancel nothing any more; the bookings stay with the flat for the new people. So the caretaker asks first whether the bookings are cancelled, and makes the new code then. [Our advice, rests on R16, P08]

**Proposed user stories** `stories`

1. As a person who moves out, I want to take the flat off my phone, so that the new people alone book for it. [Our advice, rests on S12, S01, S11]
   - Done when: “Take the flat off this phone” asks once more before it does it.
   - Done when: After confirming, the first screen asks for a code.
   - Done when: The bookings of the flat still stand in the plan on the phones of other flats.
   - Done when: After the caretaker has made a new code, the old one no longer lets anybody in.

**Advice** `advice`

1. One touch ends both: in the Noona HQ app “Log out” in the menu also stops the messages to that phone. Ours should say it too, because whoever moves out does not want M01 of the old flat: “This phone gets no more messages.” in the question or on S01. [Our advice, rests on K167, F16]
2. The answers repeat what happens, as in a video library app that asks “Sign out?” with “Sign out” and “Cancel”: ours is “Take it off”, never “OK” or “Yes”. [Our advice, rests on K341, F16]
3. No warning about lost changes, as that app gives it with “Sign out now?” and “Sign out anyway”: in our app nothing waits to be sent, and the bookings stay with the flat. [Our advice, rests on K342, K343, APP]
4. The new people need only the code: no registration as in X03 and no second phone to scan from, as in an app for station crews. So the caretaker can hand over the code with the key of the flat. [Our advice, rests on K160, K042, F07, F09]
5. A property management service keeps every single resident in its list, with name, e-mail, phone and state; ours keeps no persons, so for the caretaker moving out is only “New code” for the whole flat, and nothing about the old people has to be deleted. [Our advice, rests on K218, K219, F09]
6. Open reports should stay with the flat like the bookings: the new people see them as reports of the flat, and the caretaker still needs them, because a report speaks of a machine and not of a person. [Our advice, rests on R16, F09]

**Open points** `open_points`

1. Which steps hand the task of the caretaker to another person when the caretaker moves out: who makes the new caretaker code, when does the old phone lose the pages for looking after the house, and who sets the new own flat? (for spec)
2. What happens to the open reports of a flat, with the lines that were typed, when new people move in and get in with the new code: do they see them as their own? (for spec)

## 6. Screen sheets

### S02 Plan

full sheet; main screen; next to F01, F04, F03, F15, F02, F05, F06, F11, F14, S03, S05, S04, S06, S01.

**The first question here** `first_question`: “When is a machine free, and when is it my turn?” [Our package S02]

**Content, the most important first** `content`

1. At the very top the full name of the day shown, for example “Thursday, 14 May”. The tile in the row of days has only the short name and the number. [Our package S02]
2. Below it the next booking of the own flat in one line: “Your next time: today, 13 to 16, washing machine 1, with dryer” (a guess). It answers “when is it my turn?” without a search through the days. [Our package S02, F04]
3. Then one row of 14 days, today first, each with the short name of the day and its number (a guess). Sundays and closed days are pale. [Our package S02, R07, R14]
4. Then the five slots of the day, the earliest first, all on one screen: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 (a guess). Each shows its hours at the left and three fields side by side: washing machine 1, washing machine 2, dryer. [Our package S02, R01]
5. In each field stands one word: “free”, the name of the flat, for example “Flat 5”, or “blocked”. So everybody knows at which door to ring; names of persons appear nowhere. [Our package S02, R09]
6. The fields of the own flat are filled with blue, those of others are pale blue, free ones are white with a blue border. The word always stands there too. [Our package S02]
7. When both washing machines of a slot are booked and nobody has ticked the dryer, the dryer field shows “not used” in pale letters and not “free”, because the dryer goes only with a washing machine. [Our package S02, R05]
8. At the bottom the three places: Plan, My bookings, House. [Our package S02]
9. A blocked machine shows “blocked” in every slot of all 14 days that has not ended, also in one that had no booking, because a block has no end date and nobody can book the machine while it lasts. [Our advice, rests on R11, S02]
10. The eye meets first the filled blue field of the own flat, then the white fields with “free”, and last the pale fields of others: the hours and the names of flats are bold, everything else is one step smaller. [Our advice, rests on S02]
11. The caretaker sees the same plan without any further button, because blocking and closing a day start under House (S06). [Our advice, rests on S02, W02, S06]
12. When one washing machine is booked without the dryer and the other one is blocked, or when both are blocked, the dryer field shows “not used” to everybody but the flat with the booking: nobody else can get the dryer in this slot. That flat still reads “free”, because it can tick the dryer. [Our advice, rests on S02, R05, R11]

**Buttons** `buttons`

1. **A day in the row, for example “Thu 14”:** One tile for each of the 14 days in the row above the slots, the short name above the number; the whole tile can be touched, because the number alone is too small for a thumb. [Our advice, rests on S02, R07, R14, K444]
   - Looks: ready: white, letters in #14263A; chosen: blue frame, bold letters, a thick blue line below the tile; Sunday or closed: pale letters, can still be touched, because the sentence that explains it stands on that day; read aloud: the full date, whether it is today, and its state, for example “Thursday, 14 May, today, open”
   - Then: The name of the day at the top and the five lines change at once; the line with the next booking stays. The row stays where it was scrolled to.
2. **A slot in which the own flat has no booking:** The whole line from the hours to the dryer field, a fifth of the height of the list, because the person often has only one hand free; also a line in which everything is taken can be touched. [Our advice, rests on S02, R07, R24, APP, F02]
   - Looks: ready: white line, “free” in fields with a blue border; touched: the hours get a blue frame for the moment of the touch; running: a blue bar at the left edge, can be touched until the slot ends; not possible: a slot of today that is over is pale and does not react; without internet: opens too, but on S03 the button “Book” is then grey, with “You need a connection to book” below it
   - Then: S03 Book a slot opens for this day and this slot. The neighbours see nothing of it; nothing is held while the slot is open. After “Book” the person comes back to this day, and the field is filled blue.
3. **“free” beside the own field in the same slot:** The field of the other washing machine in a line in which the own flat already has one. The flat may take both machines in one slot; that counts as 2 bookings. [Our package S02, R03]
   - Looks: ready: white with a blue border, “free”; not possible: “blocked” or the name of another flat stands in it
   - Then: S03 Book a slot opens, so that the second machine can be booked too.
4. **A field of the own flat, for example “Flat 6”:** The filled blue field of the washing machine, and the dryer field too when it is ticked: both belong to the same booking. [Our package S02, S05]
   - Looks: ready: filled blue, white bold letters; touched: white frame inside the field; over: pale blue with the name, does not react
   - Then: S05 My booking opens. The way back leads to the plan on the day of this booking. When it was cancelled there, the field reads “free” again.
5. **The line “Your next time: …”:** Between the name of the day and the row of days, over the full width, only when the flat has a booking that has not ended. [Our package S02, F04, S05]
   - Looks: ready: white line with a blue bar at its left edge, bold letters; gone: without a booking the row of days moves up
   - Then: S05 My booking opens with this booking, whichever day is shown in the plan.
6. **The line “Your booking on Friday has fallen away”:** Directly below the next booking, or alone when there is no other, over the full width, until it has been touched on this phone, at the latest until the slot would have ended (a guess). [Our package S02, S04, R22]
   - Looks: ready: white line with a blue frame, bold letters, no drawing, because the reason may also be a closed day; gone: after the touch, also when the person comes back
   - Then: S04 My bookings opens with the reason. The line goes on this phone only; the other phones of the flat keep it until somebody touches it there.
7. **Pull the plan down:** Gesture on the five slots, at any time. [Our package S02]
   - Looks: ready: nothing is to be seen; working: a small turning ring above the first slot, the fields stay readable; done: the ring is gone, the fields are up to date; not possible, no internet: the old plan stays with “As of 14:05”
   - Then: The plan is loaded again. The chosen day stays.
8. **“Try again”:** In place of the five slots, under “The plan does not load”, over the width between the margins, only after 10 seconds without an answer. [Our package S02]
   - Looks: ready: filled blue, white letters; working: the five empty grey rows stand there again; done: the slots stand there
   - Then: The plan is loaded once more; after another 10 seconds the same sentence and the button come back.
9. **“Plan” (at the bottom):** Left of the three places at the bottom, always there, main place 1; a third of the width. [Our advice, rests on S02, S04, S06]
   - Looks: chosen: bold blue letters without a drawing and with a blue bar above, so that it is not told by colour alone
   - Then: A touch while the plan is open leads back to today.
10. **“My bookings” (at the bottom):** Middle of the three places at the bottom, always there; a third of the width. [Our package S02, S04]
   - Looks: ready: quiet letters, the word alone, because none of the four drawings belongs to it
   - Then: S04 My bookings opens with the list of the own bookings.
11. **“House” (at the bottom):** Right of the three places at the bottom, always there, for the caretaker too; a third of the width. [Our package S02, S06]
   - Looks: ready: quiet letters, the word alone
   - Then: S06 House opens with the state of the machines and the settings.

**States** `states`

1. Empty, A day without bookings: All washing machine and dryer fields of the five lines read “free” with a blue border; no sentence and no picture stands there, because every line can be touched and already says everything. [Our advice, rests on S02]
2. Loading, The plan is on its way: When it takes longer than 1 second, five empty grey rows stand in place of the slots. [Our package S02]
3. Loading, What stays while it loads: The name of the day, the row of days and the three places at the bottom stay and can be touched, because the dates are known without the server; which days are closed comes with the plan. When an older plan is on the phone, it stays readable instead of the grey rows. [Our advice, rests on S02]
4. Failed, The plan does not load: After 10 seconds “The plan does not load” and the button “Try again” stand in place of the slots. [Our package S02]
5. Failed, How another service does it: A calendar app for salons shows an error with a “Reload” button when it cannot load; the person checks the internet connection and selects it. [Found K168]
6. No internet, No internet: The last plan with “As of 14:05” above it (a guess). Days, slots and own fields can be opened, but on S03 the button “Book” is grey, with “You need a connection to book” below it. When the connection is back, the plan loads again by itself, without a touch. [Our package R24, S02, APP, F02]
7. No internet, A day that was never loaded on this phone: When the phone has been without internet since yesterday, the last tile of the row is a day nobody loaded. In place of its slots stands (our words) “You need a connection to see this day”, never five lines with “free”, which would be a wrong promise. [Our advice, rests on R24, R07, APP, S02]
8. Full, Nothing free on this day: Every field carries the name of a flat, “blocked” or “not used”; no sentence is added, and the person touches the next day in the row. A further line would push the slots off the screen. [Our advice, rests on S02, R09]
9. Full, The own flat has 2 bookings: The plan looks as always and “free” stays touchable, because the flat may still want to look. S03 then says “You have 2 bookings. Cancel one, or wait until one is over.” in place of “Book”. [Our advice, rests on R03, F03, S03]
10. Too late, Slots of today that are over: Pale, still with the names, and they cannot be touched. At midnight the bookings of the day are deleted; earlier days cannot be looked at (a guess). [Our package S02, R23]
11. First time, First opening after the flat code: Coming from S01 the plan stands there at once, without a tour. “Your next time” is missing until the flat has a booking; when another phone of the flat has booked, the line stands there from the start. [Our advice, rests on S02, S01, K090]
12. Done, Coming back after “Book” or “Cancel booking”: The plan stands on the day of that booking. After “Book” the field is filled blue with the own flat; after cancelling it reads “free”. “Your next time” changes when another booking is now the earliest, or goes when there is none. The phones of the neighbours show it within 10 seconds (R25). [Our advice, rests on S02, S03, S05, R25]
13. Other, The slot that is running: The line has a blue bar at its left edge and is not pale. A machine that is free in it can still be booked until the slot ends (a guess). [Our package S02, R07]
14. Not allowed, A machine is blocked: The field shows the drawing for blocked beside the word “blocked” in every slot that has not ended. The hours and the other fields can be touched as before, because only this machine is out. [Our advice, rests on R11, S02]
15. Not allowed, A Sunday: “No washing on Sundays” in place of the five slots. [Our package S02, R01]
16. Not allowed, A closed day: “The laundry room is closed on this day” in place of the five slots; its tile in the row is pale. When today is closed, the slots that have ended stay in the plan, pale and with their names, and the sentence stands only in place of the running slot and the later ones. [Our package S02, R14, P07]
17. Not allowed, Sunday or closed day: the headings: The headings “Washing machine 1”, “Washing machine 2” and “Dryer” are left out on such a day, because there is nothing below them; they stay when ended slots of today stay in the plan. The line with the next booking stays. [Our advice, rests on S02, P07]
18. Other, An own booking has fallen away: “Your booking on Friday has fallen away” stands as a second line below the next booking, or alone when there is no other. [Our package S02, R22]
19. Other, The field of the booking that has fallen away: The own field in the plan is no longer blue but reads “blocked”, or the day shows “The laundry room is closed on this day”, because the booking no longer holds. [Our advice, rests on S02, R11, R14]
20. Other, A neighbour books while the plan is open: The field changes from “free” to the name of the flat within 10 seconds, without a message and without moving the lines, so that nobody touches a field that is no longer free. X02 also updates its calendar live for everyone. [Our advice, rests on R25, K018]
21. Other, Midnight while the plan is open: The first tile goes, a new day comes at the end of the row, and if the day that went was shown, the plan goes to the next day that has a slot one can still book, because earlier days cannot be looked at. [Our advice, rests on R07, R23, F01]

**Filter and sort** `filter_sort`

1. At the start today is chosen, but when today has no slot any more that can be booked, the next day that has one; the days follow by date from left to right without a jump at the start of a week. [Our advice, rests on S02, R07, F01]
2. The slots always stand by their hours, never by “free first”, because the plan is read like the list on the door. [Our advice, rests on S02, R01]
3. There is no search and no filter: five lines and three fields fit on the screen, and a user of X05 calls its calendar hard to navigate on a phone although it has filters. [Our advice, rests on S02, R01, K063]

**Component options** `components`

1. **Slots of the day, Ruled table with equal lines:** Five lines of the same height between thin lines, the hours in the left column, three equal fields beside them, the headings of the machines once on top. [Our advice, rests on S02, R01] Fits when: All slots are equally long, as here, and the plan should look like the list on the door. Our choice.
2. **Slots of the day, Time axis with blocks:** X02 draws full hours from seven to nineteen at the left and one column for each machine; a booking is a block with the name of the holder, and its height follows its duration. [Found Y01] Fits when: Bookings begin at any time and last differently long.
3. **Slots of the day, Week calendar:** X01 has a weekly calendar in which one taps a free slot. [Found K001] Fits when: There is one machine for each calendar; with two machines and a dryer a week does not fit beside the names on a phone.
4. **Slots of the day, Lane for each machine, booked by dragging:** X04 has a scheduler for a week or a day with one lane for each instrument, grouped by type and colour-coded; one drags to reserve. [Found K030, K045] Fits when: People sit at a computer and choose the length themselves; with one free hand dragging does not work.
5. **Choice of the day, Row of tiles that moves sideways:** X02 has rounded tiles, each about 11% of the width and 6% of the height, a short weekday above a bold number, the chosen one light blue; a tile cut off at the right edge shows that the row goes on. [Found Y01] Fits when: A few days lie ahead, as our 14, and one touch should be enough. Our choice, with square corners.
6. **Choice of the day, Row of tiles with a word for how full the day is:** A booking page scrolls the next 14 days sideways; each day has dots for what is free and a label such as “6 left”, “Full” or “Closed” (published 2026-11-01). [Found K308] Fits when: Many days are full, so that people would otherwise open one day after the other.
7. **Choice of the day, Strip with marks and arrows:** A ready-made strip of days for booking marks an open day with a dot, a full one with a dash (it can still be picked) and a closed one with hatching and no mark; days outside the allowed time are hatched too. A line beside it says in words “3 slots left · Thu is full”. One pages with arrows beside the range or by a swipe. [Found K440, K441, K442, K443] Fits when: The screen is wide, or people look weeks ahead. A dot or a dash alone does not fit us: with us the word always stands there too.
8. **Choice of the day, Seven days in one row with arrows:** X05 shows seven days in one row, each about 12% of the width, the chosen one in a rounded outline, and above it “Today” with arrows; “Today” and the arrow back are grey when they cannot be used. [Found Y13] Fits when: People think in whole weeks; our 14 days would be exactly two steps.
9. **Choice of the day, Date that opens a calendar:** In X05 on the web a click on the date opens a calendar in which one picks the day. [Found K138] Fits when: Bookings lie many weeks ahead; for 14 days it is one touch too many.
10. **Mark of the own flat, Filled blue field with the flat in it:** The field is filled with #1D4ED8 and carries “Flat 6” in white bold letters, as every other field carries its flat. [Our package S02] Fits when: The word should be the same for all who look at the plan, and the filling alone makes it catch the eye.
11. **Mark of the own flat, “You” with a sign:** In X02 the own booking says “You” with a star and is blue, the others carry a first name. [Found Y01] Fits when: Names of persons stand in the plan; ours has flats, and a star is not one of the four drawings.

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In X01 the device remembers the flat, and from the second visit on the app opens directly on the week calendar of the laundry room. [Found K090]
2. In X01 one taps a free slot in the weekly calendar; the slots go in steps of 30 minutes, a booking lasts from 1 to 12 hours, and a booking can repeat every week. [Found K001]

**Details** `app_ways.1.details`

1. In X01 a booking is visible to everybody at once after confirming, without anybody having to approve it. [Found K088]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In X02 washers, dryers and drying rooms stand side by side; one taps a free time on the calendar, and with two taps the machine is booked. The calendar updates live for everyone. [Found K021, K018, K009]

**Details** `app_ways.2.details`

1. In X02 the next free slot can be booked straight from the home screen. [Found K011]
2. X02 shows times with a 24-hour clock and lets the week start on Monday. [Found K023]
3. X02 has an anonymous mode for a laundry room: other members then see a person only as “Neighbor”, while admins still see the real names. [Found K164]

**How X03 Wash Flow does it** `app_ways.3`

**Details** `app_ways.3.details`

1. In X03 tenants see all available time slots at a glance and book washers and dryers. [Found K176]

**How X04 JoulesCloud does it** `app_ways.4`

**Steps** `app_ways.4.steps`

1. In X04 one books by dragging in a weekly or daily planner with one row per instrument, grouped by type and colour-coded. [Found K045, K030]

**How X05 CourtReserve does it** `app_ways.5`

**Steps** `app_ways.5.steps`

1. In the web calendar of X05 the courts stand across the top and the start times in the left column; one may have to scroll right to see all courts, and books with “Reserve \[time\]” under the court (published 2026-11-12). [Found K136]
2. In X05 on the web “Today” goes to the current date, arrows move one day back or forward, and a click on the date opens a calendar. [Found K138]

**Details** `app_ways.5.details`

1. In X05 a completed reservation appears in the section “My Bookings” on the home screen of the app. [Found K055]
2. When the admin of X05 cancels a booking, it is removed from the calendar the members see, and the member gets an e-mail (published 2026-12-01). [Found K124]
3. In X05 a time that is greyed out or has no “Reserve” button cannot be booked. [Found K137]
4. X05 shows “Closed Window.” at a closed time, unless the admin has written a message of their own in its place. [Found K056]
5. A user of X05 writes (2026-01-16) that the calendar is hard to navigate on the phone. [Found K063]
6. Two users of X05 contradict each other: one calls the app slow and buggy (2026-09-28), another calls the new version “super fast” (2026-10-22). [Found K068, K073]
7. A third user of X05 writes (2026-11-27) that for the past few weeks the app has been a frozen blank white screen 80% of the time when opened. [Found K062]

#### Y01 LaundryShare, Day plan with two washers and a dryer, Seen, 2026-12-25

Helps S02, F01, F14. Read on page Q003.

A header and a sideways day strip stand above a day timeline with hour labels at the left and one column per machine, each booking drawn as a coloured block with the holder's name.

- **Status bar, 0 to 6% of the height:** phone status bar, top edge, full width, about 6% of the height, plain, holds: clock at left, signal, wifi and battery at right.
- **Header, 6 to 12% of the height:** round button, left, about 10% of the width, white circle with soft shadow, holds: back chevron; title, centred, about 27% of the width, bold text, holds: the house name; round button, right, about 10% of the width, white circle with soft shadow, holds: settings gear.
- **Day strip, 12 to 19% of the height:** row of day tiles, from left edge to beyond the right edge, each about 11% of the width, 6% of the height, rounded rectangles, white with soft shadow; the chosen one light blue, holds: short weekday above a bold day number.
- **Machine headings, 19 to 22% of the height:** three column labels, each centred over its column, each about 15 to 18% of the width, plain text with a small symbol, holds: first washer, second washer, dryer.
- **Timeline, 22 to 100% of the height:** hour labels, left margin, about 10% of the width, small grey text, holds: full hours from seven to nineteen, about 6% of the height apart; thin band, across all three columns at the top of the grid, about 86% of the width, 2% of the height, flat lilac strip, holds: no words; column grounds, three side by side, each about 29% of the width, very faint tints: near white, pale green, pale peach, holds: empty time; booking blocks, inside their column at their times, each about 28% of the width; height follows duration, about 6 to 13% of the height, rounded corners, pastel filling (mint, yellow, blue, lilac), no line, holds: a small animal or flower symbol and the holder's first name; own bookings say 'You' with a star; hour lines, across the grid, full grid width, thin grey lines, holds: none.

**Fixed:** Header, day strip and machine headings appear to stay above the timeline.  
**Scrolls:** The day strip scrolls sideways (a tile is cut off at the right edge); the timeline runs past the bottom edge, so it scrolls up and down.  
**Above what:** Booking blocks lie over the column tints and hour lines; round header buttons and day tiles cast soft shadows.  

**After a touch**

- On a free spot or a block: The page words say free times can be seen and booked in two taps.

**Colours**

- ground: warm off-white, about #FDFAF4
- chosen day and own booking: light blue, about #A9D8E9
- other bookings: mint #B8E6D2, yellow #FDE5A6, lilac #D7C8EF
- column tints: pale green #EAF3E8, pale peach #FBEDE2
- lines: light grey, about #D8D5D0
- secondary text: mid grey, about #7F7C78

**Text sizes:** Title medium-large bold; day numbers bold; machine headings and names medium semibold; weekday and hour labels small grey.  
**Density:** Well filled but calm: three narrow columns with small gaps between blocks and clear empty stretches.  

**States**

- selected day (blue tile)
- own booking marked 'You' and blue
- free time is bare column

**Good**

- All machines stand side by side, so a free slot is found at a glance.
- Block height shows duration without reading times.
- Own bookings are marked by word, symbol and colour.

**Not to take**

- the name symbols and emoji choices
- the house name and neighbours' names
- their machine symbols

#### Y04 JoulesCloud, Week calendar of one instrument (light theme, desktop web), Seen, 2026-12-25

Helps S02, F01, F15. Read on page Q010.

An equipment list fills the left fifth; to its right an instrument header, a toolbar and a seven-day time grid with bookings as blocks framed by striped preparation strips.

- **Instrument header, 0 to 12% of the height:** side panel (runs the full height), left edge, about 20% of the width, rounded card, holds: equipment grouped by type with foldable headings; each name has a colour bar and a status symbol; one is highlighted; header card, right of the panel, about 76% of the width, 10% of the height, rounded card with a green bar at its left, holds: instrument name, outlined 'enabled' pill, one line of description, three small symbols at the right.
- **Toolbar, 12 to 22% of the height:** button, left of the card, about 5% of the width, flat rounded, holds: plus and book; search field, beside it, about 15% of the width, outlined rounded, holds: magnifier and placeholder; row of symbol buttons, right half, each about 2% of the width, no frame, thin dividers; two tinted as active, holds: view and filter switches and a more menu.
- **Week switcher, 22 to 28% of the height:** arrows and date range, left, about 20% of the width, plain, holds: previous, next, the week's dates with a chevron; text button, right, about 3% of the width, no frame, teal, holds: today.
- **Day headings, 28 to 36% of the height:** seven column heads, equal columns after an hour gutter, each about 10% of the width, thin dividers, holds: weekday above date number; today in teal.
- **Time grid, 36 to 100% of the height:** hour gutter, left of the grid, about 6% of the width, shaded, holds: hours from seven to thirteen; booking blocks, in day columns, about 9% of the width; height follows duration, rounded, pale green with a dark green left edge; some diagonally striped, holds: instrument, time range, person, email, phone, cut short with dots; preparation strips, directly above and below blocks, same width, about 1.5% of the height, striped pale green strips, holds: initial or final preparation; non-working shading, Saturday morning and all of Sunday, one to two columns, flat red tint, holds: empty.

**Fixed:** Probably the side panel, header and toolbar; the picture does not prove it.  
**Scrolls:** The time grid scrolls down: blocks are cut off at the bottom edge.  
**Above what:** Booking blocks lie over the grid lines and shading; panel and cards lie on the page ground.  

**After a touch**

- On the arrows: Move to the previous or next week (shape shows it).
- On Today: Returns to the current week, as its label says.

**Colours**

- ground: very light grey, about #F6F8F8
- cards: white #FFFFFF
- action and today: teal, about #0F7C72
- text: near black, about #1F1F1F
- lines: light grey, about #DDE0E2
- non-working time: pale pink, about #F6E1E1
- status symbols: green tick, amber wrench, blue unplugged, red blocked

**Text sizes:** Instrument name medium-large bold; date numbers large regular; list entries medium; block text small with bold name; hour labels small grey.  
**Density:** Very dense: many blocks with several small lines each; narrow gaps.  

**States**

- selected instrument highlighted
- instrument enabled
- today marked teal
- non-working days tinted red
- some bookings striped
- status symbol per instrument

**Good**

- Buffer times are drawn as their own strips, so it is clear why a gap cannot be booked.
- Closed days are tinted over the whole column and seen at once.
- The list shows each instrument's condition without opening it.

**Not to take**

- their icons
- their texts, instrument names, names, emails and phone numbers

#### Y08 JoulesCloud, Week calendar of one instrument (dark theme, desktop web), Seen, 2026-12-25

Helps S02, F01, F15. Read on page Q010.

An equipment list fills the left fifth; to its right an instrument header, a toolbar and a seven-day time grid with bookings as blocks framed by striped preparation strips.

- **Instrument header, 0 to 12% of the height:** side panel (runs the full height), left edge, about 20% of the width, rounded card, holds: equipment grouped by type with foldable headings; each name has a colour bar and a status symbol; one is highlighted; header card, right of the panel, about 76% of the width, 10% of the height, rounded card with a green bar at its left, holds: instrument name, outlined 'enabled' pill, one line of description, three small symbols at the right.
- **Toolbar, 12 to 22% of the height:** button, left of the card, about 5% of the width, flat rounded, holds: plus and book; search field, beside it, about 15% of the width, outlined rounded, holds: magnifier and placeholder; row of symbol buttons, right half, each about 2% of the width, no frame, thin dividers; two tinted as active, holds: view and filter switches and a more menu.
- **Week switcher, 22 to 28% of the height:** arrows and date range, left, about 20% of the width, plain, holds: previous, next, the week's dates with a chevron; text button, right, about 3% of the width, no frame, teal, holds: today.
- **Day headings, 28 to 36% of the height:** seven column heads, equal columns after an hour gutter, each about 10% of the width, thin dividers, holds: weekday above date number; today in teal.
- **Time grid, 36 to 100% of the height:** hour gutter, left of the grid, about 6% of the width, shaded, holds: hours from seven to thirteen; booking blocks, in day columns, about 9% of the width; height follows duration, rounded, pale green with a dark green left edge; some diagonally striped, holds: instrument, time range, person, email, phone, cut short with dots; preparation strips, directly above and below blocks, same width, about 1.5% of the height, striped pale green strips, holds: initial or final preparation; non-working shading, Saturday morning and all of Sunday, one to two columns, flat red tint, holds: empty.

**Fixed:** Probably the side panel, header and toolbar; the picture does not prove it.  
**Scrolls:** The time grid scrolls down: blocks are cut off at the bottom edge.  
**Above what:** Booking blocks lie over the grid lines and shading; panel and cards lie on the page ground.  

**After a touch**

- On the arrows: Move to the previous or next week (shape shows it).
- On Today: Returns to the current week, as its label says.

**Colours**

- ground: near black, about #111714
- action and today: bright teal, about #5FD0C0
- text: light grey, about #E4E8E6
- lines: dim grey green, about #333D38
- status symbols: green tick, amber wrench, blue unplugged, red blocked

**Text sizes:** Instrument name medium-large bold; date numbers large regular; list entries medium; block text small with bold name; hour labels small grey.  
**Density:** Very dense: many blocks with several small lines each; narrow gaps.  

**States**

- selected instrument highlighted
- instrument enabled
- today marked teal
- non-working days tinted red
- some bookings striped
- status symbol per instrument

**Good**

- Buffer times are drawn as their own strips, so it is clear why a gap cannot be booked.
- Closed days are tinted over the whole column and seen at once.
- The list shows each instrument's condition without opening it.

**Not to take**

- their icons
- their texts, instrument names, names, emails and phone numbers

#### Y13 CourtReserve, Calendar of activities by day, Seen, 2026-12-25

Helps S02, F01.

A place selector, a month line with arrows and a seven-day strip stand above large activity cards of the chosen day, over a floating tab bar.

- **Place row, 0 to 7% of the height:** back button, left, about 9% of the width, outlined circle, holds: arrow; place selector, beside it, about 48% of the width, pin, bold text, chevron, holds: town; filter button, right, about 9% of the width, outlined circle, holds: sliders.
- **Month row, 7 to 16% of the height:** month and year, left, about 36% of the width, large bold, holds: month; previous, next, today, right, two squares and a small button, outlined rounded; previous and today greyed, holds: arrows and 'Today'.
- **Day strip, 16 to 27% of the height:** seven days, one row, each about 12% of the width, the chosen one in a dark rounded outline, holds: weekday over date number.
- **First card, 27 to 63% of the height:** nothing for us (not described, or something our app leaves out).
- **Second card, 63 to 90% of the height:** activity card, full width, about 92% of the width, same, holds: next activity, cut off.
- **Tab bar, 90 to 100% of the height:** floating bar, bottom, about 93% of the width, white rounded, shadow, holds: four symbols with words, calendar filled black.

**Fixed:** Tab bar; the date controls probably.  
**Scrolls:** The cards scroll down: the second one runs under the tab bar.  
**Above what:** The tab bar floats over the second card.  

**After a touch**

- On a day: Shows that day's activities.
- On next arrow: Goes forward in time.
- On bookmark: Saves the activity.

**Colours**

- ground: white #FFFFFF
- card head: navy charcoal #252830
- text: near black #111111
- quiet text: grey #9C9C9C
- waiting dot: light grey #BDBDBD
- lines: light grey #E6E6E6

**Text sizes:** Month and card date large bold; activity name bold; details small grey.  
**Density:** Roomy.  

**States**

- one day selected
- previous and today disabled
- an activity full, waiting list only
- Calendar tab active

**Good**

- A week of days is chosen with one tap.
- A full activity says so on the card before it is opened.
- Buttons that cannot be used are greyed.

**Not to take**

- caption and backdrop
- club and activity names, prices, symbols

**Layouts for our screen** `our_layouts`

**1. List on the door:** The day is a ruled table: hours left, three fields beside them, everything else in thin lines above it. [Our advice, rests on Y01, K136, Y13]

Good when: The person asks “is something free on this day?” and reads line by line as on paper.

- **Head, 0 to 12% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; name of the day, left below the status bar, 4% margin, letters 3.5% of the height, bold, #14263A, holds: “Thursday, 14 May”; without internet “As of 14:05” small at the right end of the line.
- **Next time, 12 to 19% of the height:** text line that can be touched, edge to edge, full width, 6% of the height, in two lines of letters if needed, white, thin line above and below, blue bar of 1.5% of the width at the left edge, holds: “Your next time: today, 13 to 16, washing machine 1, with dryer”; without a booking the zone goes and the slots share its height; second line, only after a booking has fallen away, directly below, edge to edge; the zone grows by it, and each of the five slot lines becomes 1% of the height lower, so that all five stay on the screen, full width, 5% of the height, white, thin blue frame, holds: “Your booking on Friday has fallen away”.
- **Days, 19 to 28% of the height:** row of 14 tiles, from the left edge to beyond the right edge, each 13% of the width, 8% of the height, white, square corners, a thin line between them; the chosen one with a blue frame and a thick blue line below, holds: “Thu” small above “14” bold, then “Fri 15”, “Sat 16” with a small “full” under the number, “Sun 17” in pale letters.
- **Machines, 28 to 34% of the height:** three headings, each above its column; the place above the hours stays empty, each 26% of the width, 5% of the height, no filling, letters #506478, blue line drawing left of the words, holds: “Washing machine 1”, “Washing machine 2”, “Dryer”, the first two in two lines.
- **Slots, 34 to 90% of the height:** five lines, one below the other, edge to edge, each full width, 11% of the height, white, thin line in between; the running slot with a blue bar at its left edge; slots that are over in pale letters, holds: “7 to 10”, “10 to 13”, “13 to 16”, “16 to 19”, “19 to 22”; hours, left column of each line, 22% of the width, no frame, letters bold #14263A, holds: “13 to 16”; fields, three beside the hours, a small gap between them, each 25% of the width, 9% of the height, square corners; own: filled #1D4ED8, white letters; others: pale blue; free: white with a thin blue border, holds: in the line “13 to 16”: “Flat 6” filled blue, “Flat 11” pale, “Flat 6” filled blue for the dryer; in the line “16 to 19”: “free”, “blocked” with its drawing, “free”.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, a thin line above and between them, each a third of the width, 7% of the height above the lower edge of the phone, white; the chosen one with a blue bar on its upper edge, holds: “Plan” bold and blue, without a drawing; “My bookings”; “House”.

**Fixed:** Everything except the row of days: name of the day, next booking, headings, slots and the places at the bottom fit on the screen.  
**Scrolls:** Only the row of days scrolls sideways; the last visible tile is cut off at the edge, so that one sees that it goes on. With large letters set on the phone the slots scroll up and down under the headings.  
**Above what:** Everything lies on one level; nothing floats and nothing covers the table.  
**Style:** Ground #F4F8FC, table #FFFFFF with thin straight lines, square corners. #1D4ED8 fills only the own fields; “free” has a thin blue border, hours and flats are bold in #14263A, headings quiet in #506478.  

**After a touch**

- On A day in the row: The five lines and the name of the day change to that day; the row stays where it was.
- On A line without a booking of the own flat: S03 Book a slot opens for this slot, whichever field was touched.
- On An own field or the line “Your next time”: S05 My booking opens.
- On The line “Your booking on Friday has fallen away”: S04 My bookings opens with the reason; the line is gone when one comes back.
- On “free” beside the own field: S03 Book a slot opens for the second machine.
- On A pale line of a slot that is over: Nothing happens.
- On Pull the slots down: The plan is loaded again, the chosen day stays.
- On Swipe the slots sideways: Nothing happens; the day is changed only in the row of days.
- On Long press on a field: Nothing happens; there is no hidden function.

**2. Days at the thumb:** Each day is a page that is turned sideways, and days and next booking lie at the bottom where the thumb is. [Our advice, rests on Y13, Y01, K443]

Good when: The person holds the phone in one hand and goes through several days until something is free.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; name of the day, centred below the status bar, letters 3% of the height, bold, #14263A, thin blue line below over the full width, holds: “Thursday, 14 May”; without internet “As of 14:05” small below it.
- **Slots, 11 to 68% of the height:** five lines, one below the other, edge to edge, each full width, 11% of the height, white, thin line in between; the running slot with a blue bar at its left edge, holds: hours left in 20% of the width, bold: “7 to 10” to “19 to 22”; fields with the machine in them, three beside the hours, each 26% of the width, 10% of the height, square corners; own filled #1D4ED8, others pale blue, free white with a thin blue border, holds: small on top “Machine 1”, “Machine 2” or “Dryer”; below it large “free”, “Flat 5” or “blocked”.
- **Next time, 68 to 76% of the height:** text line that can be touched, edge to edge, full width, 8% of the height, white, thin line above, blue bar at the left edge, holds: “Your next time: today, 13 to 16, washing machine 1, with dryer”; after a booking has fallen away “Your booking on Friday has fallen away” takes the lower half of the zone.
- **Days, 76 to 90% of the height:** row of tiles, from the left edge to beyond the right edge, each 15% of the width, 12% of the height, white, square corners, thin lines; the chosen one with a blue frame; Sundays and closed days with pale letters, holds: “Thu” above “14”, “Fri” above “15”; a third small line reads “full” or “closed” where it is so.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, each a third of the width, 7% of the height, white; the chosen one with a blue bar on its upper edge, holds: “Plan” bold and blue, without a drawing; “My bookings”; “House”.

**Fixed:** The name of the day at the top; next booking, row of days and the three places at the bottom.  
**Scrolls:** The page with the five slots moves sideways, one day for each swipe; the row of days below moves along and can also be scrolled by itself.  
**Above what:** Everything lies on one level; while turning, the next day comes in from the side like a sheet of paper, without a shadow.  
**Style:** The blue of the own fields is the strongest thing on the page; next booking and days at the bottom are white lines with thin blue strokes, so that they do not compete. No headings above the columns: the machine stands small in each field.  

**After a touch**

- On Swipe the page to the left: The next day comes in; on the last of the 14 days the page springs back.
- On Swipe the page to the right: The day before comes back; on today the page springs back, because earlier days do not exist.
- On A day in the row: The page turns to that day.
- On A line without a booking of the own flat: S03 Book a slot opens for this slot.
- On An own field or the line “Your next time”: S05 My booking opens.
- On Pull the page down: The plan is loaded again.

**3. Now is large:** On today the slots that are over shrink to thin lines, and the running and the coming ones share the height. [Our advice, rests on Y01, Y04]

Good when: Most people look at today, standing in front of the laundry room, and ask “is it free now?”.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; name of the day, left below the status bar, 4% margin, letters 3% of the height, bold, #14263A, holds: “Thursday, 14 May”; without internet “As of 14:05” small at the right end of the line.
- **Days, 11 to 20% of the height:** row of 14 tiles, from the left edge to beyond the right edge, each 13% of the width, 8% of the height, white, square corners, thin lines; the chosen one with a blue frame, holds: “Thu 14”, “Fri 15”, “Sat 16”, “Sun 17” pale.
- **Machines, 20 to 25% of the height:** three headings, each above its column, each 26% of the width, 4% of the height, no filling, letters #506478, blue drawing left of the word, holds: “Machine 1”, “Machine 2”, “Dryer”.
- **Slots that are over, 25 to 37% of the height:** two thin lines, one below the other, each full width, 6% of the height, ground #F4F8FC, thin line in between, letters #506478, fields without a border, holds: “7 to 10”: “Flat 2”, “Flat 9”, “Flat 2”; “10 to 13”: “Flat 14”, “free”, “Flat 14”.
- **Running slot, 37 to 52% of the height:** tall line, edge to edge, full width, 15% of the height, white, blue bar of 2% of the width at the left edge; own fields filled #1D4ED8, holds: “13 to 16” bold, small below it “until 16 o'clock”; “Flat 6” filled blue, “free” with a blue border, “Flat 6” filled blue.
- **Coming slots, 52 to 80% of the height:** two lines, one below the other, each full width, 14% of the height, white, thin line in between; free fields with a thin blue border, holds: “16 to 19”: “free”, “blocked” with its drawing, “free”; “19 to 22”: “Flat 3”, “blocked” with its drawing, “Flat 3”.
- **Next time, 80 to 90% of the height:** filled line that can be touched, edge to edge above the places at the bottom, full width, 9% of the height, filled #1D4ED8, square corners, letters #FFFFFF, holds: “Your next time: today, 13 to 16, washing machine 1, with dryer”; after a booking has fallen away a white line with a blue frame takes the upper half; without a booking the zone goes and the slots take its height.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, each a third of the width, 7% of the height, white; the chosen one with a blue bar on its upper edge, holds: “Plan” bold and blue, without a drawing; “My bookings”; “House”.

**Fixed:** Name of the day, row of days, headings, the line with the next booking and the three places at the bottom.  
**Scrolls:** Only the row of days scrolls sideways. The five lines never scroll: they share the height again when a slot ends.  
**Above what:** The filled blue line with the next booking stands above the places at the bottom on the same level; nothing covers the table.  
**Style:** Two things are filled #1D4ED8: the own fields and the line with the next booking, so that “my turn” is answered in the same blue twice. Over slots are quiet in #506478 on #F4F8FC, coming ones white with bold letters.  

**After a touch**

- On A thin line of a slot that is over: Nothing happens.
- On The running line or a coming line without an own booking: S03 Book a slot opens for this slot.
- On The filled line at the bottom or an own field: S05 My booking opens.
- On Another day in the row: All five lines get the same height, because nothing is over there yet.
- On Pull the slots down: The plan is loaded again.

**Left open by the app's package** `left_open`

1. Which code has the pale blue of other flats' fields? The package gives only #F4F8FC (ground) and #1D4ED8 (main); #F4F8FC is so near to white that only the word and the missing border tell it from “free”. Our proposal: #1D4ED8 thinned with much white, chosen once for the whole app. [Our advice, rests on S02]
2. The own flat has washing machine 1 without the dryer, and the dryer field says “free”: does a touch on it open S03 or S05? Our proposal: S05, because the booking exists already and the tick “with dryer” can be set there (F14). [Our advice, rests on S02, F14, S05]
3. What follows a touch on the field of another flat or on “blocked” in a slot in which the own flat has a booking? The package names only the touch on “free” and on the own field. Our proposal: S05, like the own field, so that no touch in the line stays without an answer. [Our advice, rests on S02]
4. How does the line “Your next time” read when the flat has both washing machines in the same slot? Our proposal: “Your next time: today, 13 to 16, washing machines 1 and 2, with dryer”. [Our advice, rests on S02, R03]
5. What does the plan show when the installed app is too old for the server? X03 says that an update is required instead of showing an incomplete schedule; the package says nothing. [Our advice, rests on K177]

**Advice** `advice`

1. Take layout a, because it is the list on the door: hours left, three fields beside them, all five slots at once and nothing that has to be scrolled sideways except the days. [Our advice, rests on S02, R01, Y01, K063]
2. Keep the three fields inside the width of the phone, two lines of letters in the heading if needed, because X05 lets people scroll right to see all courts and a user calls its calendar hard to navigate on the phone. [Our advice, rests on S02, K136, K063]
3. Show taken fields with the flat in them and do not hide them, as some calendars do, because the plan also has to say who washes when. [Our advice, rests on K205, K204, R09]
4. Build no switch that hides the names of the flats, although X02 has such a mode, because everybody in the house is meant to see which flat has booked. [Our advice, rests on R09, K164]
5. Put no legend for the colours on the screen, because the word in each field already says it. [Our advice, rests on S02, K206]
6. Write a small third word into the tile of a day: “full” when no washing machine is free in any slot that can still be booked, “closed” on a closed day. A booking page and a ready-made strip of days both mark full days, and it saves opening one day after the other. A full day can still be touched, because one may want to see who washes. With it no button for the next free slot is needed, which X02 has on its home screen. [Our advice, rests on K308, K440, K011, S02]
7. X02 promises a booking in two taps; ours takes three touches (F02), because S03 asks for the machine and the dryer in between. Add no fourth: a touch on a line leads straight to S03, without a small window before it. [Our advice, rests on K021, F02, S03]
8. Keep the own booking above the plan and not only behind My bookings: X05 shows it on the home screen too. When a booking falls away, X05 takes it out of the calendar and writes an e-mail; ours also says so in the plan, because we know no e-mail address. [Our advice, rests on K055, K124, S02]
9. Never leave the screen white while the plan loads: show the last plan or the five empty rows, because users of X05 took a white screen without a word for a broken app. [Our advice, rests on K062, K201, S02]
10. Change the fields in place while the plan is open, without a jump and without a touch, because a user of X05 had to leave the page and come back to see what had become free. [Our advice, rests on R25, K203]
11. Load the plan again whenever the app comes back to the front, because after midnight today is another day and the bookings of the old one are deleted. [Our advice, rests on R07, R23, K172]
12. When the app comes back to the front on the same day, keep the day that was chosen; go to today, or to the next day that has a slot one can still book, only after midnight or when the app was closed and opened anew. Whoever looks into another app for a moment then finds the same day again, and the rule needs no number of minutes. [Our advice, rests on S02, R07, R23, F01]
13. Let the time of the house decide which slot is running, which is over and which day is today, not the clock of the phone: take the time along with every loading of the plan and count on from there. Otherwise two phones show different slots as running, and one offers a slot that is over. [Our advice, rests on R01, R07, R25, APP]
14. When more than one booking has fallen away, write one line (our words): “2 of your bookings have fallen away”. S04 lists each with its reason, and a third line above the slots would push the five lines off the screen. [Our advice, rests on S02, R03, S04]
15. Let the line about a booking that has fallen away also go when S04 was opened on this phone in another way, by the push message (F11) or by My bookings at the bottom: the person has then read the reason, and the line would tell it a second time. [Our advice, rests on S02, S04, R22, F11]
16. Name the day in “Your next time” and in “Your booking on Friday has fallen away” with its date as soon as the same weekday stands twice in the row of 14 days ahead, for example “Friday, 22 May”, because “Friday” alone could then mean two days. [Our advice, rests on S02, R07]
17. For VoiceOver and TalkBack do not make the line of a slot one element: in React Native accessible={true} on the line melts hours and fields into one, and the own field could no longer be reached. Set accessible={false} on the line and make each of the three fields a button of its own, read (our words) “16 to 19, washing machine 2, free” or “13 to 16, washing machine 1, your flat, Flat 6”. [Our advice, rests on K304, K305, K438, K439, K306, S02]
18. Swipe through one line with the reader on an iPhone and on an Android phone and open every field once: a result on one of them says nothing about the other. [Our advice, rests on K307, S02]
19. Use the names “Washing machine 1”, “Washing machine 2” and “Dryer” in the headings exactly as on S03, S05 and in the messages. An app for laundry at home asks for names people say out loud, like “W1”; ours are already that. Only where a field is too narrow (layouts b and c) stands “Machine 1”. [Our advice, rests on K437, S02]
20. Leave out any choice of duration here, although X01 has one from 1 to 12 hours, because every slot is fixed and a touch on it leads straight to S03. [Our advice, rests on S02, K001, K021]
21. In the filled blue fields write only words in #FFFFFF without a drawing, because the drawings are blue and would not be seen on blue. [Our advice, rests on S02]

**Open points** `open_points`

1. Which clock decides which slot is running, which is over and which day is today: the clock of the phone, or the time of the house, when a phone is set to a wrong time or to another time zone? (for spec)
2. Without internet since yesterday: what stands in the five slots of a day at the end of the row that was never loaded on this phone? (for spec)
3. When the app comes back to the front after some hours on the same day, does the plan stay on the day that was chosen last or go to today, and after how long? (for spec)
4. How does the line “Your booking on Friday has fallen away” read when two bookings have fallen away, on the same day or on two days: one line for both or two lines? (for spec)
5. Does the line about a booking that has fallen away also go when the person has read it by another way, by a touch on the push message or on My bookings at the bottom? (for spec)
6. “S03 then has no button” stands in S02.buttons.2 (again in S02.states.6), and our package says so itself at S02: without internet a slot opens “but without the button “Book””. Our package also says in APP that without internet “The button is grey, and below it stands “You need a connection to …””, and S04.states.4 and P03.what_ifs.9 build on that. Which of the two holds for “Book”? We would take APP, the grey “Book” with the sentence below it, because the person then reads why nothing can be booked and all buttons behave alike. (for user)

### S04 My bookings

full sheet; main screen; next to F04, F11, F07, F03, F05, F14, F12, S05, S02, S06, S03.

**The first question here** `first_question`: When does my flat wash next? [Our package S04]

**Content, the most important first** `content`

1. On top stands the booking with the earliest start: day, slot, washing machine and “with dryer” or “without dryer”, for example “Thursday, 13 to 16, washing machine 1, with dryer” (a guess). This row answers the first question. [Our package S04, R22]
2. This first row is the only filled blue field on the screen (#1D4ED8, letters #FFFFFF), as the own field in the plan is the one that catches the eye. Day and hours are large and bold, the washing machine is bold, “with dryer” is one step smaller. [Our advice, rests on S04, R22, APP]
3. Below it stands the second booking, if there is one. More than 2 cannot stand here, because a flat may have at most 2 bookings at a time, counted over all its phones. [Our package S04, R03]
4. The second booking has the same build as the first, but on white (#FFFFFF) with a thin line and letters in #14263A. Both rows, the count and the name of the flat fit on the screen without scrolling, so that nobody has to move the list with a basket in one arm. [Our advice, rests on S04, R03]
5. Directly above the bookings stands how many of the 2 are used: “1 of 2 bookings” (a guess). With two it reads “2 of 2 bookings”. [Our package S04, R03]
6. While the slot is running, the row reads “Now, until 16 o'clock” in place of the day. The booking still counts towards the 2 until its slot ends (a guess). [Our package S04, R04]
7. Below the valid bookings stand, struck through, the bookings that have fallen away, each with the reason and until when it stays. It stays until its slot would have ended (a guess). [Our package S04, R22]
8. Only day, slot and washing machine are struck through, in #506478. Below them, not struck through, stand one after the other: the reason in #14263A, “Stays here until Friday, 13 o'clock” small in #506478, and the button “Pick a new time”. So the reason and the way on stand in one place. [Our advice, rests on S04, R22]
9. The reason reads “This machine was blocked” or “Closed on this day”. Which machine and which day it was stands in the struck-through line above it. [Our package F04, R12, R14]
10. A booking that has fallen away does not come back when the washing machine is opened again (a guess). The line stays struck through. [Our package R12]
11. When the caretaker has opened the machine or the day again, change the reason to “This machine was blocked. It is open again.” or “Closed on this day. It is open again.” Without the second sentence the person would not know that the same slot can be booked anew. [Our advice, rests on F04, R12, R14]
12. The reason says that the machine was blocked or the day closed, and names no cause. A note why a machine is blocked is wanted later and is not in the first version. [Our advice, rests on R12, S04]
13. When the dryer was blocked after the tick, “without dryer, it is blocked” stands at the booking in place of “with dryer” (a guess). The washing machine booking stays valid. [Our package S04, R13]
14. When the flat has both washing machines in the same slot, “with dryer” stands only at the booking on which the tick was set, and “without dryer” at the other, because the dryer is a tick on the booking of one washing machine. Who cancels the other booking then sees that the dryer stays. [Our advice, rests on APP, F14]
15. At the very top stands the name of the flat, for example “Flat 6”, because all its phones share this list. A booking may have been made on another phone of the flat. [Our package S04, F07]
16. The three places at the bottom stand in words only, “Plan”, “My bookings”, “House”, alike on S02 and S06. Of the four line drawings the user allows only the calendar would fit a place, and one word with a drawing beside two without looks like a mistake. [Our advice, rests on S04, APP]
17. The caretaker sees the same screen with the bookings of the own flat only. Of the three places at the bottom only House (S06) has more in it for the caretaker. [Our package APP, W02]
18. The messages “{Machine} is blocked …”, “The laundry room is closed on {day} …” and “Your flat has cancelled …” open this list. [Our package M02, M04, M08]
19. A help page of another booking service says that a touch on a message on the phone opens the app at what it is about, such as the booking. [Found K170]
20. Our three messages open the list and not S05, because the booking they speak of no longer holds. When the list opens from M02 or M04, it stands at the struck-through line the message speaks of, with its reason and “Pick a new time” in view. [Our advice, rests on K170, M02, M04, M08]
21. After M08 the cancelled booking is missing and the count is lower by one. There is no struck-through line, because only a booking that has fallen away stays marked. [Our advice, rests on M08, R04, R22]
22. On a phone that has not been asked yet, while the flat has a booking, the question “Shall the phone remind you and tell you when a booking falls away?” stands here with “Yes” and “Not now”, in the same words as on S05 (a guess). [Our package S04, R29]

**Buttons** `buttons`

1. **The row of a booking, for example “Thursday, 13 to 16, washing machine 1, with dryer”:** Full width of the screen; the whole row can be touched, not only a word in it, because the person often has only one hand free. One row for each booking that has not ended, also while its slot is running. [Our advice, rests on S04, S05]
   - Looks: ready: the first one filled blue with white letters, the second one white with a thin line; touched: a frame around the row for the moment of the touch, white inside the blue row, blue inside the white row; not possible: does not occur, without internet the row opens too; done: S05 is open
   - Then: S05 My booking opens with this booking. The way back leads to this list at the same place. After a cancellation on S05 the row is gone and the count is lower by one; after a change of the dryer tick the row says “with dryer” or “without dryer”. Other flats see nothing of the touch itself.
2. **“Pick a new time”:** Inside each struck-through line, below the reason, over the inner width of the line, because the new time belongs to exactly this lost booking. It is there as long as the line is there. [Our advice, rests on S04, R14, R22]
   - Looks: ready: white, blue frame, blue letters, square corners; touched: filled blue, white letters; not possible: when the flat has 2 valid bookings again, the button is left out and “You have 2 bookings again.” stands in its place; without internet: the button works, the plan opens as it was loaded last; done: S02 is open
   - Then: S02 Plan opens on the day of the lost booking, or on the next open day if that day is closed. Nothing is booked yet and no other flat sees anything. After a booking on S03 the new row stands here above; the struck-through line stays until its slot would have ended.
3. **“To the plan”:** Directly under “Your flat has no booking”, over the full width between the margins, because it is then the one useful step. With a booking it is absent in layout a, stands above the places at the bottom in b and in the empty field in c. [Our advice, rests on S04]
   - Looks: ready: filled blue, white letters, square corners; touched: white, blue frame, blue letters; not possible: does not occur, the plan opens without internet too; done: S02 is open
   - Then: S02 Plan opens on today. The way back is “My bookings” at the bottom. After a booking the sentence “Your flat has no booking” is gone and the new row stands there.
4. **“Yes” (question about messages):** Right half of the block with the question, below its text. Only there while this phone has not answered and the flat has a booking. [Our advice, rests on R29, S05, K346, K350, K455, K458]
   - Looks: ready: filled blue, white letters, square corners; working: on an iPhone and on Android 13 or later the phone's own question lies over the screen; done: the block is gone and the list moves up; refused in the phone's own question: the block is gone too, no warning, the bookings stay
   - Then: On an iPhone and on Android 13 or later the phone now asks its own question. On Android 12 and earlier it shows none, because messages are allowed there by default; the block goes at once. The block does not come again on this phone; the other phones of the flat are asked for themselves.
5. **“Not now” (question about messages):** Left half of the same block, as large as “Yes”, so that neither answer is hidden. [Our advice, rests on R29, S05, K347]
   - Looks: ready: white, blue frame, blue letters, square corners; touched: filled blue, white letters; done: the block is gone and the list moves up
   - Then: The phone's own question is not called up, so it is not used up and can still come later. On Android 12 and earlier the app itself must remember the “Not now” and send nothing to this phone, because the phone would let the messages through. The bookings stay as they are.
6. **“Try again”:** Under the line that says the bookings do not load, over the full width between the margins; only in that state. [Usual]
   - Looks: ready: filled blue, white letters; working: grey, the letters stay, a second touch does nothing; done: the bookings stand in its place; failed again: the same line and the same button
   - Then: The bookings are loaded again.
7. **Pull the list down:** Gesture on the list, at any time while the list stands at its upper end. [Usual]
   - Looks: ready: nothing is to be seen; working: a small turning line above the first row; done: the line is gone, the rows are up to date; without internet: the line goes, the rows and “As of 14:05” stay
   - Then: The bookings are loaded again; the rows stay readable meanwhile.
8. **“Plan” (at the bottom):** First of the three places at the bottom, a third of the width, always there. [Our package APP, S04]
   - Looks: ready: quiet letters in #506478, the word alone; chosen: not on this screen
   - Then: S02 Plan opens on today.
9. **“My bookings” (at the bottom):** Second of the three places at the bottom, a third of the width, always there. [Our package APP, S04]
   - Looks: chosen: bold blue letters with a blue bar above the word, so that it is not told by colour alone
   - Then: The screen is already open: a touch moves the list to its upper end.
10. **“House” (at the bottom):** Third of the three places at the bottom, a third of the width, always there. [Our package APP, S04, S06]
   - Looks: ready: quiet letters in #506478, the word alone; chosen: not on this screen
   - Then: S06 House opens with the state of the machines and the settings.

**States** `states`

1. Empty, No booking: Under the name of the flat stands “Your flat has no booking” and below it the button “To the plan”. The line with the count is left out, because the sentence already says it. [Our package S04]
2. Loading, Bookings are on their way: The name of the flat and the three places at the bottom stand at once. In the place of the bookings lie two grey rows of the same height, without words. The places at the bottom can already be touched. [Usual]
3. Failed, Bookings do not load: The phone has internet, but no answer comes. When bookings were loaded before, they stay with “As of 14:05” above them and “Try again” below that line. When nothing was ever loaded, “Your bookings do not load.” and “Try again” stand in the place of the list. The sentence is our proposal, the package has none. [Our advice, rests on S04, R24]
4. No internet, No internet: The bookings loaded last stay, with “As of 14:05” above them (a guess). The rows, “Pick a new time” and the three places at the bottom still work; what needs a connection is grey on S05 and S03. When the connection is back, the app loads again by itself, without a touch. [Our package R24, S04, APP]
5. Full, Both bookings used: The count reads “2 of 2 bookings” and both rows stand below it. The screen gives no warning, because two bookings are allowed. To book anew the person opens a row and cancels on S05, or waits until its slot ends; the sentence about it stands on S03 (“You have 2 bookings. Cancel one, or wait until one is over.”). [Our advice, rests on R03, R04, S04, F03]
6. Too late, The slot has ended: At the end of its slot a booking leaves the list by itself and the count goes down; the second booking moves up and becomes the blue row. A struck-through line goes when its slot would have ended. [Our advice, rests on R04, R22]
7. Too late, Message touched after the slot: When somebody touches M02 or M04 after the slot would have ended, the struck-through line is gone. Proposal: one line under the count, “The time of this booking is over.”, and “To the plan” below it, so that the person does not look for a line that no longer exists. The line goes when the person leaves the screen. [Our advice, rests on M02, M04, R22, R23]
8. First time, First opening with a booking: The block asks “Shall the phone remind you and tell you when a booking falls away?” with “Yes” and “Not now”, the first time My bookings opens while the flat has a booking, unless this phone was already asked after its first booking (a guess). [Our package R29, S04]
9. First time, The question on Android 13 and later: For an app newly installed on Android 13 that is built for Android 13 or later, messages are blocked until the app asks, and the app decides when it asks. Before it can send, it must request the permission POST_NOTIFICATIONS. [Found K458, K459, K457]
10. First time, The question on Android 12 and earlier: On Android 12 and earlier messages are allowed by default and the phone shows no question of its own. [Found K350, K457]
11. First time, Phone upgraded to Android 13: One Android page says that an app already on the phone gets the permission by itself with the upgrade and its users see no question (no date, read 2026-12-25). Another Android page says that this only holds until the first time the person opens the app after the upgrade (no date, read 2026-12-25). [Found K321, K460]
12. First time, The question on the iPhone: The iPhone shows its own question only the first time the app asks for it and keeps the answer; every later call shows nothing. [Found K455]
13. First time, Refused in the phone's own question: The block goes and the bookings stay. Do not show the block again on this phone, because on the iPhone a second “Yes” would call up nothing. The next message about a lost booking is then only to be read here, in the struck-through line. [Our advice, rests on K455, K347, R29]
14. Not allowed, Only the dryer is blocked: The booking stays in its place and is not struck through; “without dryer, it is blocked” stands in place of “with dryer” (a guess). [Our package R13, S04]
15. Other, A booking has fallen away: The row leaves the upper list and stands below it, struck through, with its reason and “Pick a new time”. The count goes down at once, because the booking stops counting at once. [Our advice, rests on R12, R14, R22, R04, S04]
16. Other, A message arrives while the list is open: Proposal: no strip over the list. The row itself changes in front of the eyes: struck through with its reason after M02 and M04, gone after M08. On every other screen a white strip with a blue frame stands under the head, with the words of the message, for 5 seconds or until it is touched; a touch opens this list. [Our advice, rests on F11, R25, M02, M04, M08]
17. Other, Only fallen-away bookings are left: “Your flat has no booking” stands on top, the struck-through lines with “Pick a new time” below it. “To the plan” is left out here, because “Pick a new time” already leads to the right day. [Our advice, rests on S04, R22]
18. Other, The slot is running: The first row reads “Now, until 16 o'clock” in place of the day and still counts as one of the 2 bookings (a guess). [Our package S04, R04]
19. Done, Cancelled by the own flat: Who comes back from S05 after cancelling, or from the message “Your flat has cancelled: {day}, {slot}, {machine}.”, sees the list without this booking and the lower count, because a cancelled booking stops counting at once. Coming from S05, one reads “Cancelled” above the count for 3 seconds. [Our advice, rests on F05, M08, R04, S05]

**Filter and sort** `filter_sort`

1. The booking with the earliest start stands first (a guess). [Our package R22]
2. When both bookings lie in the same slot, washing machine 1 stands before washing machine 2, because their start is the same and the order must not jump. The upper one is then the blue row; “Now, until 16 o'clock” stands at both. [Our advice, rests on R22, R04]
3. The struck-through lines always stand below all valid bookings and begin among themselves with the earliest slot. A line that no longer holds must not be read as the next washing time. [Our advice, rests on R22]
4. No search field, no filter and no choice of order, because at most 2 valid bookings stand here. [Our advice, rests on R03]

**Component options** `components`

1. **List of the bookings, Ruled rows as on a paper list:** Each booking is a row over the full width between two straight lines: day and hours left in bold, washing machine and dryer right; the whole row is the button. [Our advice, rests on S04, R03, APP] Fits when: The list has to look like the list on the door and to hold a struck-through line in the same form. This is the case here.
2. **List of the bookings, One card for each booking:** In X05 each separately registered date is its own booking card on the page “My Bookings”, under the tab “Active”. [Found K127] Fits when: Every booking carries its own buttons and texts. In our look the card would need square corners and no shadow, and it must not float.
3. **List of the bookings, Wide rows with the time at the right:** X04 stacks the sessions of today as row cards ordered by start time: name of the instrument in bold at the left, start and end time at the right, a chip with a clock at the far right. [Found Y07] Fits when: The machine matters more than the time. Here the time is the question, so it belongs to the left.
4. **List of the bookings, Large field for the next one, small line for the second:** The booking with the earliest start fills a blue field over the width with the hours as the largest letters; the second one is a single white line below it. [Our advice, rests on S04, R22] Fits when: The person holds the phone at arm's length beside a full basket and wants only the next time.
5. **Fallen-away booking, Struck-through line in the same list:** The line stands below the valid bookings: day, slot and machine struck through, the reason in plain letters under it, “Pick a new time” inside. [Our advice, rests on R22, S04] Fits when: Few lines stand on the screen and the reason must not be missed. This is the case here.
6. **Fallen-away booking, Sub-tab for what was cancelled:** In X05 the dates from which an admin has withdrawn a member move to the sub-tab “Canceled” in the tab “Events” of the member. [Found K129] Fits when: Many bookings stand in the list and the cancelled ones would push the valid ones out of sight.
7. **Question about messages, Block above the first row:** A white block with a blue line around it holds the question and two equally large buttons. It pushes the list down and covers nothing. [Our advice, rests on R29, S04, K346] Fits when: The answer to the first question has to stay readable while the app asks. This is the case here.
8. **Question about messages, Own short screen or sheet before the phone's question:** A help page for a message service advises: show a short screen or sheet that says what will be sent and how often, with buttons for yes and not now, and show the phone's own question only after yes. [Found K346] Fits when: The app has nothing else to show at that moment, for example right after the first booking.

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In the member portal of X05 a person clicks the own name at the top right and then “My Bookings” (published 2026-11-12). [Found K140]
2. In the app of X05 the menu “Account” in the bar at the bottom opens a list with “My Account”, “Notifications”, “My Family”, “My Guests” and “My Bookings” (published 2026-11-19). [Found K275]
3. To change a booking in X05, a member opens “Reservations” in the header, then “My Reservations”, then “Edit Reservation”, and lands on the Reservation Details page. [Found K180]

**Details** `app_ways.1.details`

1. X05 promises “Your upcoming reservations at a glance”; a completed reservation appears in the section “My Bookings” on the Home screen of its mobile app. [Found K038, K055]
2. In X05 the screen “My Clubs” has a tab “Bookings” that shows every reservation, lesson and registration across the clubs of the player (published 2026-11-19). [Found K276]
3. A user of X05 with several clubs complained (2025-12-05) that no home screen shows all current reservations, so one has to switch between the clubs to see when the next booking is. The tab “Bookings” across all clubs is described on a page of 2026-11-19. [Found K202, K276]
4. When the admin of X05 cancels a booking, X05 removes it from the scheduler of the member portal and sends the member a notification by email. [Found K124]
5. When an admin of X05 withdraws a member from an event, the admin can enter an optional reason and switch on a notice by email. [Found K128]
6. X05 sends notifications for schedule changes, waitlists and openings. [Found K039]

**How X02 LaundryShare does it** `app_ways.2`

**Details** `app_ways.2.details`

1. In X02 anyone can report a broken machine; the admin marks it out of order, and then everyone is told. [Found K012]
2. X02 has a widget for the Home Screen of the phone that shows the next wash. [Found K017]

**How X04 JoulesCloud does it** `app_ways.3`

**Details** `app_ways.3.details`

1. X04 has cut-off times before the start, after which a booking can no longer be cancelled or changed. [Found K032]

#### Y07 JoulesCloud, Booking check-in list for today (light theme, desktop web), Seen, 2026-12-25

Helps S04, F04. Read on page Q010.

A title card with a link to own bookings, then one card holding today's sessions as wide stacked rows ordered by start time.

- **Title card, 0 to 11% of the height:** card, top, about 98% of the width, 9% of the height, rounded, thin line, soft shadow, holds: page title and one explaining line; text button with symbol, right, about 8% of the width, no frame, holds: calendar symbol and own bookings.
- **List heading, 11 to 21% of the height:** heading inside the list card, top left, about 33% of the width, plain text, holds: 'to check in' and a line saying check-in opens shortly before each start.
- **Session rows, 21 to 100% of the height:** row cards, seven visible, stacked with small gaps, each about 95% of the width, 10% of the height, rounded corners, thin line, holds: instrument name bold, person, instrument type; colour bar, left edge inside each row, very narrow, about 7% of the height, upright rounded bar, one colour per row, holds: marks the instrument; time range, right, before the chip, about 6% of the width, plain text, holds: start and end time; chip, far right of each row, about 8.5% of the width, outlined pill, holds: clock symbol and the time check-in opens.

**Fixed:** Cannot be seen.  
**Scrolls:** The list scrolls down: the last row touches the bottom edge and the outer card runs on.  
**Above what:** Row cards lie inside the list card, which lies on the page ground.  

**After a touch**

- On My bookings: Would lead to own bookings, as its label says.

**Colours**

- ground: very light grey, about #F6F8F8
- cards: white #FFFFFF
- lines: light grey, about #D5D9D9
- text: near black, about #1F1F1F
- secondary text: grey, about #667070
- row markers: purple, green, blue, red and orange bars

**Text sizes:** Card headings medium-large semibold teal; instrument names medium bold; times medium; person, type and explanations smaller grey.  
**Density:** Regular and calm: tall three-line rows, small gaps, much empty width between name and time.  

**States**

- check-in not yet open: each chip states when it opens

**Good**

- Each row says when its action becomes possible, so nobody tries too early.
- A colour bar identifies the instrument before the words are read.
- Time and opening time stand in one right-hand column, easy to scan.

**Not to take**

- their icons
- their texts, instrument names and people's names

#### Y09 JoulesCloud, Booking check-in list for today (dark theme, desktop web), Seen, 2026-12-25

Helps S04, F04. Read on page Q010.

A title card with a link to own bookings, then one card holding today's sessions as wide stacked rows ordered by start time.

- **Title card, 0 to 11% of the height:** card, top, about 98% of the width, 9% of the height, rounded, thin line, soft shadow, holds: page title and one explaining line; text button with symbol, right, about 8% of the width, no frame, holds: calendar symbol and own bookings.
- **List heading, 11 to 21% of the height:** heading inside the list card, top left, about 33% of the width, plain text, holds: 'to check in' and a line saying check-in opens shortly before each start.
- **Session rows, 21 to 100% of the height:** row cards, seven visible, stacked with small gaps, each about 95% of the width, 10% of the height, rounded corners, thin line, holds: instrument name bold, person, instrument type; colour bar, left edge inside each row, very narrow, about 7% of the height, upright rounded bar, one colour per row, holds: marks the instrument; time range, right, before the chip, about 6% of the width, plain text, holds: start and end time; chip, far right of each row, about 8.5% of the width, outlined pill, holds: clock symbol and the time check-in opens.

**Fixed:** Cannot be seen.  
**Scrolls:** The list scrolls down: the last row touches the bottom edge and the outer card runs on.  
**Above what:** Row cards lie inside the list card, which lies on the page ground.  

**After a touch**

- On My bookings: Would lead to own bookings, as its label says.

**Colours**

- ground: near-black green, about #0F1613
- lines: dim green grey, about #33423C
- headings: bright teal, about #5FD0C0
- text: light grey, about #E4E8E6
- secondary text: grey, about #9AA6A1
- row markers: purple, green, blue, red and orange bars

**Text sizes:** Card headings medium-large semibold teal; instrument names medium bold; times medium; person, type and explanations smaller grey.  
**Density:** Regular and calm: tall three-line rows, small gaps, much empty width between name and time.  

**States**

- check-in not yet open: each chip states when it opens

**Good**

- Each row says when its action becomes possible, so nobody tries too early.
- A colour bar identifies the instrument before the words are read.
- Time and opening time stand in one right-hand column, easy to scan.

**Not to take**

- their icons
- their texts, instrument names and people's names

#### Y16 CourtReserve, 'My Bookings' and the ways to it, Described, 2026-12-25

Helps S04. Read on page Q015. Finds: K055, K127, K140, K275, K276, K289.

The account is reached from the top right on the web portal or from a bar at the bottom of the app.

- **Top bar (web portal), 0 to 10% of the height:** name or profile link, top right, holds: the member's name or 'MY PROFILE', leading to 'My Bookings'.
- **Navigation bar (mobile app), 90 to 100% of the height:** 'Account' menu entry, in the bottom navigation bar, holds: Account, opening a menu with 'My Bookings'.

**After a touch**

- On 'Account' in the bottom bar: The account menu opens, with 'My Bookings'
- On Booking card, 'Edit Registration', then 'Withdraw': An optional reason, then 'Withdraw' again to confirm
- On 'DETAILS' on an upcoming reservation, then 'CANCEL RESERVATION': 'CANCEL RESERVATION' is tapped again to confirm

**Colours**

- cancel a reservation (button, web): red

**States**

- 'Active' tab
- 'Canceled' sub-tab holding the cancelled dates

**Good**

- Each registered date is its own booking card
- One 'Bookings' tab shows every reservation across the player's clubs

**Not to take**

- The texts of their menus

**Layouts for our screen** `our_layouts`

**1. Ruled list:** The bookings are lines on a paper list, the next one filled blue, the fallen-away ones struck through below. [Our advice, rests on Y07, K127]

Good when: The flat has two bookings or a fallen-away one, and the person knows the list on the door.

- **Head, 0 to 14% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, the ground shows through, holds: time, signal and battery of the phone in #14263A; name of the flat, left, 5% of the width from the edge, below the status bar, letters 3.5% of the height, bold, #14263A, no frame, holds: “Flat 6”; line under the head, lower edge of the zone, edge to edge, full width, one hair thick, straight line in #1D4ED8, holds: empty.
- **Count, 14 to 20% of the height:** text line, left, 5% of the width from the edge, centred in the height, letters 2% of the height, plain, #506478, holds: “1 of 2 bookings”; without internet “As of 14:05” stands at the right end of the same line.
- **Bookings, 20 to 52% of the height:** block with the question about messages, above the first row, 5% margin left and right; only on a phone that has not been asked, 90% of the width, 20% of the height, white, blue frame, square corners; the rows move down by its height, holds: “Shall the phone remind you and tell you when a booking falls away?” on two lines; below it two buttons of equal width, 6% of the height: left “Not now” framed, right “Yes” filled blue; row of the next booking, directly under the count, edge to edge, full width, 16% of the height, filled #1D4ED8, square corners, no shadow, letters #FFFFFF, holds: left third: “Thursday”, below it “13 to 16”, both bold and large, while the slot is running “Now, until 16 o'clock”; right two thirds: “Washing machine 1” bold, below it “with dryer” one step smaller; row of the second booking, directly below the first row, edge to edge, full width, 16% of the height, white, thin line in #506478 above and below, letters #14263A, holds: only with two bookings: left “Monday”, “7 to 10”; right the blue drawing of a washing machine with “Washing machine 2”, below it “without dryer”; words and button without a booking, in place of the two rows, 5% margin left and right, text 3% of the height, button 90% of the width and 7% of the height, text bold in #14263A; button filled blue, square corners, white letters, holds: “Your flat has no booking”; below it “To the plan”.
- **Fallen away, 52 to 90% of the height:** heading, left, 5% of the width from the edge, with a gap of 3% of the height above, letters 2% of the height, plain, #506478, holds: “Fallen away”; without a lost booking the whole zone is empty ground; struck-through line with reason, below the heading, edge to edge, full width, 24% of the height, white, thin line above and below; only the first line of text is struck through, holds: “Friday, 10 to 13, washing machine 2” struck through; below it the blue drawing for blocked with “This machine was blocked”; below that small “Stays here until Friday, 13 o'clock”; framed button, at the lower end of this line, 5% margin left and right, 90% of the width, 6% of the height, white, thin blue frame, square corners, blue bold letters, holds: “Pick a new time”.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, a thin line between them and one above, each a third of the width, 7% of the height, above the lower edge of the phone, white, square; the chosen one with a blue bar on its upper edge, holds: “Plan”; “My bookings” bold and blue; “House”; words only.

**Fixed:** The head with “Flat 6” and the three places at the bottom.  
**Scrolls:** Everything between the head and the places at the bottom scrolls up and down as one list. With one or two bookings and no lost one nothing needs to scroll.  
**Above what:** Everything lies on one level. Only the phone's own question about messages lies over the screen.  
**Style:** Ground #F4F8FC, rows #FFFFFF, straight thin lines, square corners, no shadow. The strongest colour #1D4ED8 fills only the row of the next booking. Struck-through words are quiet in #506478, the reason under them stands in #14263A.  

**After a touch**

- On A row of a booking: S05 My booking opens; the way back leads to the same place in the list.
- On “Pick a new time”: S02 Plan opens on the same day, or on the next open day if that day is closed.
- On “To the plan” (only without a booking): S02 Plan opens on today.
- On The struck-through text itself: Nothing happens; only the button inside the line can be touched, because the booking no longer exists.
- On “Yes” or “Not now” in the block: The block goes and the rows move up; after “Yes” the phone asks its own question where it has one.
- On Pull the list down: The bookings are loaded again, the rows stay readable meanwhile.
- On Swipe on a row to the side: Nothing happens; cancelling stands only on S05, so that no booking is lost by a slip of the thumb.
- On “Plan” or “House” at the bottom: S02 opens on today, or S06 opens.

**2. Next time large:** The next washing time fills the upper half as one blue field, everything else is a single line below it. [Our advice, rests on K038, K055, K017]

Good when: The flat mostly has one booking and the person only wants to read one time from a distance.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; name of the flat and count, one line below the status bar: the name left, the count right, 5% margin on both sides, letters of the name 2.5% of the height, of the count 2%, name bold #14263A, count plain #506478, holds: left “Flat 6”, right “1 of 2 bookings”; without internet “As of 14:05” stands small under the count.
- **Next time, 11 to 45% of the height:** filled field, edge to edge, fills the zone, full width, 34% of the height, filled #1D4ED8, square corners, no shadow, letters #FFFFFF, all left with 5% margin, holds: from top to bottom: “Thursday”; “13 to 16” as the largest letters, 8% of the height; “Washing machine 1”; “with dryer”. Without a booking the field is white with a thin line and reads “Your flat has no booking”.
- **Second booking, 45 to 55% of the height:** row, edge to edge, full width, 10% of the height, white, thin line below, letters #14263A, holds: “Monday, 7 to 10” bold at the left, “Washing machine 2, without dryer” one step smaller below it; without a second booking the zone is empty ground.
- **Fallen away, 55 to 81% of the height:** struck-through row, edge to edge, full width, 18% of the height, white, thin line above and below, holds: “Friday, 10 to 13, washing machine 2” struck through; below it the drawing for blocked with “This machine was blocked”; below that small “Stays here until Friday, 13 o'clock”; framed button, below the reason, 5% margin left and right, 90% of the width, 6% of the height, white, thin blue frame, square corners, blue bold letters, holds: “Pick a new time”.
- **Way to the plan, 81 to 90% of the height:** framed button, centred, 5% margin left and right, 90% of the width, 7% of the height, white, blue frame, square corners, blue bold letters; filled blue with white letters only when the flat has no booking, holds: “To the plan”.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, thin lines between them, each a third of the width, 7% of the height, white; the chosen one with a blue bar on its upper edge, holds: “Plan”; “My bookings” bold and blue; “House”; words only.

**Fixed:** The head, the button “To the plan” and the three places at the bottom.  
**Scrolls:** The blue field, the second booking and the fallen-away line scroll up and down between the head and the button.  
**Above what:** Everything lies on one level. The question about messages stands as a ruled block under the blue field, so that the next time stays on top.  
**Style:** The field in #1D4ED8 is the only filled surface; the hours in white on it are the largest letters of the screen. The button above the places is only framed, so that it stays quieter than the field. Ground #F4F8FC, rows #FFFFFF, square corners.  

**After a touch**

- On The blue field: S05 My booking opens with this booking.
- On The row of the second booking: S05 My booking opens with the second booking.
- On “Pick a new time”: S02 Plan opens on the same day, or on the next open day if that day is closed.
- On “To the plan”: S02 Plan opens on today.
- On Pull down on the blue field: The bookings are loaded again, the field keeps its words meanwhile.
- On “Plan” or “House” at the bottom: S02 opens on today, or S06 opens.

**3. Two places to fill:** The two bookings a flat may have are two fields side by side, and an unused one is an empty field with the way to the plan. [Our advice, rests on Y07, K127]

Good when: The flat asks as often “may we still book?” as “when is our turn?”, because the free place is seen without reading the count.

- **Head, 0 to 12% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; name of the flat, centred below the status bar, letters 3% of the height, bold, #14263A, holds: “Flat 6”.
- **Count, 12 to 18% of the height:** text line, left, 5% margin, letters 2% of the height, plain, #506478, holds: “1 of 2 bookings”; without internet “As of 14:05” at the right end.
- **Two places, 18 to 56% of the height:** left field, the next booking, left half, 5% margin outside, 2% gap to the right field, 44% of the width, 36% of the height, filled #1D4ED8, square corners, letters #FFFFFF, one thing in each line, holds: “Thursday”, “13 to 16” large and bold, “Washing machine 1”, “with dryer”; right field, the unused place, right half, 5% margin outside, 44% of the width, 36% of the height, white, thin blue frame, square corners, holds: in the upper half “still free for you” in quiet letters; with a second booking its day, hours, machine and dryer stand here in #14263A instead; button in the unused place, at the lower edge of the right field, over the width of the field, 44% of the width, 7% of the height, white, blue line above it, blue bold letters, holds: “To the plan”; absent when the field holds a booking.
- **Fallen away, 56 to 90% of the height:** struck-through line with reason, edge to edge below the two fields, full width, 18% of the height each, white, thin line above and below, holds: “Friday, 10 to 13, washing machine 2” struck through; the drawing for blocked with “This machine was blocked”; small “Stays here until Friday, 13 o'clock”; framed button, below the reason, 5% margin left and right, 90% of the width, 6% of the height, white, thin blue frame, square corners, blue bold letters, holds: “Pick a new time”.
- **Places at the bottom, 90 to 100% of the height:** row of three fields, at the lower edge, equal parts, thin lines between them, each a third of the width, 7% of the height, white; the chosen one with a blue bar on its upper edge, holds: “Plan”; “My bookings” bold and blue; “House”; words only.

**Fixed:** The head, the count, the two fields and the three places at the bottom.  
**Scrolls:** Only the struck-through lines below the two fields scroll up and down.  
**Above what:** Everything lies on one level. The question about messages takes the place of the struck-through lines until it is answered.  
**Style:** The left field is filled #1D4ED8, the right one is white with a thin blue frame. Words in the empty field are quiet in #506478, only its button is blue. Ground #F4F8FC, square corners, no shadow.  

**After a touch**

- On The filled field: S05 My booking opens with this booking.
- On The empty field or “To the plan” in it: S02 Plan opens on today.
- On “Pick a new time”: S02 Plan opens on the same day, or on the next open day if that day is closed.
- On Pull down on the two fields: The bookings are loaded again, both fields keep their words meanwhile.
- On “Plan” or “House” at the bottom: S02 opens on today, or S06 opens.

**Left open by the app's package** `left_open`

1. R25 lets the plan, a booking and a slot follow a change within 10 seconds, but does not name this list (a guess). Does an open My bookings follow as fast? The sheet above assumes yes. [Our advice, rests on R25]
2. The package writes only “{day}”. Does the date stand beside the name of the day? Without it a booking on this Thursday and one on the next look the same. [Our advice, rests on S04, M08]
3. In which words does a fallen-away line say until when it stays? “Stays here until Friday, 13 o'clock” is our proposal. [Our advice, rests on S04, R22]
4. Does “Pick a new time” stay at a fallen-away booking when the flat already has 2 new ones? Our proposal is “You have 2 bookings again.” in its place, because the plan could not book anything for this flat. [Our advice, rests on R03, R22]
5. The question about messages comes once on each phone (a guess): where does somebody who touched “Not now” switch the messages on later? House (S06) holds the settings, but the package names no switch for them here. [Our advice, rests on R29]
6. After how long does loading count as failed, and in which words? The package gives neither for this screen. [Our advice, rests on S04, R24]
7. What does the reason say after the caretaker has opened the machine or the day again? “This machine was blocked. It is open again.” is our proposal. [Our advice, rests on R12, R14]
8. Does the question about messages count as asked when the person leaves the screen without touching “Yes” or “Not now”? Our proposal is no. [Our advice, rests on R29]
9. Both washing machines in the same slot, one dryer tick: at which booking does “with dryer” stand? Our proposal is only at the one on which it was set. [Our advice, rests on F14, APP]

**Advice** `advice`

1. Take layout a. Its lines carry the hours on the left as on the list on the door, and it holds two bookings and a fallen-away one with its reason in one and the same form. Layout b gives half the screen to one time and squeezes the reason; layout c cuts the lines to half the width. [Our advice, rests on S04, R22, Y07]
2. Keep the list one touch away, at the bottom of every main screen. X05 needs two touches in its app (“Account”, then “My Bookings”) and two in its portal; our person has half a minute and one hand. [Our advice, rests on K140, K275, S04]
3. The complaint about X05 is about our first question, “when is my next booking”. Ours is answered twice: as one line on top of the plan (S02) and as the blue row here. Both must show the same booking, so take both from the same order (R22). [Our advice, rests on K202, F04, S02]
4. Do not let a fallen-away booking vanish as X05 does in its scheduler. The person who has missed the message would otherwise stand in front of a blocked machine with a full basket. [Our advice, rests on K124, R22]
5. Do not copy the tabs “Active” and “Canceled” of X05. With at most 2 bookings a tab would hide exactly the line that explains why a booking is missing. [Our advice, rests on K129, K127, Y16, R03]
6. Put no “cancel” into the row, although the page of one booking service has it in its “upcoming appointments”. A touch with a full basket in one arm would hit it by mistake; cancelling stands on S05. [Our advice, rests on K207, S05]
7. X04 closes cancelling some time before the start. With us the row stays touchable until the last minute of the slot, because the flat may cancel that long; do not grey it out while “Now, until 16 o'clock” stands there. [Our advice, rests on K032, F05]
8. In the blue row write only words, in #FFFFFF, and leave out the drawing of the washing machine. The drawings are blue and would not be seen on blue. [Our advice, rests on S04, APP]
9. Ask for messages only here or after the first booking, never at the start of the app. Apple advises the moment that shows why (a task app asks after the first task is planned), Android advises a moment that follows from a touch of the person. A flat with a booking has something it wants to hear about. [Our advice, rests on K318, K324, R29]
10. Count the question as asked only after a touch on “Yes” or “Not now”. Who leaves the screen without a touch sees the block again at the next opening, because leaving is not an answer. “Not now” costs nothing, a refusal in the phone's own question is hard to undo. [Our advice, rests on K347, R29]
11. For the build on Android: let the app be built for Android 13 or later. Built for an older one, the phone shows its question by itself at the first opening after a channel exists, before our block. Create the notification channel (\`setNotificationChannelAsync\`) before the token is fetched and before “Yes” calls up the question, otherwise the question does not appear. [Our advice, rests on K325, K263, K459]

**Open points** `open_points`

1. What appears when M02, M04 or M08 arrives while the app is open: a strip with the text over the screen, for how long, or only the changed list? (for spec)
2. The person leaves My bookings without touching “Yes” or “Not now”: does the question about messages stand there again at the next opening, or does it count as asked? (for spec)
3. The flat has both washing machines in the same slot and one tick for the dryer: does “with dryer” stand at both bookings, or “without dryer” at one of them? (for spec)
4. What does somebody read who touches the message about a booking that has fallen away only after its slot would have ended, when its struck-through line is already gone from the list? (for spec)

### S06 House

full sheet; main screen; next to F08, F10, F09, F15, F13, S07, S08, S09, S10, S12, S02, S04.

**The first question here** `first_question`: “Do the machines work?”, and right after it: “Where do I find everything else?” [Our package S06]

**Content, the most important first** `content`

1. At the top the three machines, always in this order: washing machine 1, washing machine 2, dryer. Each says “works” or “blocked since Tuesday” (a guess). This answers the first question at the first glance. [Our package S06]
2. Each machine is one line of the list: its line drawing left, the name bold, the state in words one step smaller. At a blocked machine the drawing “blocked” stands in place of the drawing of the machine, always together with the word, so that nothing is said by the picture or the colour alone. [Our advice, rests on S06, APP]
3. A machine with an open report also carries “reported” (a guess), so that the next flat sees that the caretaker knows already. A report does not take away “works”: the caretaker decides, not the report. [Our package S06, F10, R11]
4. On the caretaker's phone the number of open reports stands at the machine, for example “2 reports”. [Our package S06, W02]
5. Under the machines stands the button “Report a machine”, only on the phones of the flats. On the caretaker's phone it is missing, because the caretaker blocks at once. [Our package S06, W01]
6. Then the closed days of the next 14 days, for example “Closed: Friday, 25 December”; nothing when there is none. [Our package S06]
7. The line drawing “calendar” stands beside the words “Closed: …”. With no closed day neither the line nor a gap stands there, and “Settings” moves up. [Our advice, rests on S06, APP]
8. Several closed days in a row stand in one line from the first to the last: “Closed: Friday, 25 December, to {last day}”. A Sunday in between does not cut the line, because the caretaker cannot close Sundays one by one. Ten lines for ten days would push “Settings” out of the screen. [Our advice, rests on S06, R14]
9. Only on phones with the caretaker code stands the heading “Looking after the house” with “Closed days” and “Flats and codes”, the second one with “11 of 14 flats are in the app”. [Our package S06]
10. A flat sees neither this heading nor anything below it, also not in grey. [Our package S06, W01]
11. “Settings” is the last line above the three places, on every phone; it leads to S12. [Our package S06]
12. The three places at the bottom stand in words only, “Plan”, “My bookings”, “House”, with “House” marked by a thick blue line above it. The user allows four line drawings, and only one of them (calendar) would fit a place; one word with a drawing and two without look like a mistake. Do it alike on S02 and S04. [Our advice, rests on S06, APP]
13. A help page of a laundry display for shared houses explains its word “Unavailable”: a problem was detected, and the machine is either temporarily offline or needs repair. [Found K146]
14. A help page for residents of a house with a shared laundry asks people to look first whether the machine is already marked as out of service, and to report it only when it is not. [Found K150]

**Buttons** `buttons`

1. **Row of a machine, on a flat's phone:** The first three rows of the page, full width; the whole row can be touched. A touch on a machine opens the report with this machine already chosen; at a blocked one nothing opens (a guess). [Our package S06, S07, R28]
   - Looks: works: drawing, name in bold, “works”, arrow at the right edge; reported: the same with the bold word “reported”; touched: a blue frame around the row for the moment of the touch; blocked: drawing “blocked”, “blocked since Tuesday”, no arrow, a touch does nothing
   - Then: S07 Report a machine opens with this machine already chosen. The caretaker hears nothing yet; that happens only when the report is sent there. The way back leads to House; after sending, the row carries “reported”.
2. **Row of a machine, on the caretaker's phone:** The same three rows in the same place, full width. All three open, the blocked one too, because the caretaker opens it again on S08. [Our package S06, S08, W02]
   - Looks: works: “works”, arrow; with open reports: also “2 reports” in bold, left of the arrow; blocked: drawing “blocked”, “blocked since Tuesday”, arrow
   - Then: S08 One machine opens. Nothing changes for the flats by looking. Coming back after “Block” or “Open again”, the row shows the new state at once.
3. **“Report a machine”:** Directly under the three machines, full width between the margins; only on the phones of the flats. [Our package S06, S07, W01]
   - Looks: ready: filled blue #1D4ED8, white words, square corners; touched: white, blue frame, blue words; without internet: the same look, it still opens; what can be done there then: see S07
   - Then: S07 Report a machine opens with no machine chosen. The way back leads to House.
4. **“Closed days”:** First row under the heading “Looking after the house”, full width, arrow at the right; only with the caretaker code. [Our package S06, S09]
   - Looks: ready: words in #14263A, arrow in blue; touched: a blue frame around the row
   - Then: S09 Closed days opens. When the caretaker comes back after closing or opening a day, the line “Closed: …” here has changed, as far as the day lies in the next 14 days; it changes on the phones of all flats too.
5. **“Flats and codes”:** Second row under the same heading, full width; below its name in smaller letters “11 of 14 flats are in the app”; only with the caretaker code. [Our package S06, S10]
   - Looks: ready: words in #14263A, arrow in blue; number not loaded yet: a grey line in its place, the row opens all the same
   - Then: S10 Flats opens with the 14 flats. The way back leads to House with the new number.
6. **“Settings”:** Last row of the page above the three places, full width, arrow at the right; on every phone. [Our package S06, S12]
   - Looks: ready: always, also without internet
   - Then: S12 Settings opens. The way back leads to House.
7. **“Plan”, “My bookings”, “House” (at the bottom):** Three fields of the same width in a bar at the lower edge, always visible. [Our package APP, S06, S02, S04]
   - Looks: here: “House” bold in blue #1D4ED8 with a thick blue line above it; the two others: words in #506478; touched: the line jumps to the touched word at once
   - Then: “Plan” opens S02, “My bookings” opens S04. A touch on “House” while House is open moves the page to its upper end.
8. **Pull the page down:** Gesture at the upper end of the page. [Usual]
   - Looks: pulled: a small ring turns under the title; done: the ring is gone; without internet: the ring goes, the old state and its time stay
   - Then: The states, the closed days and, for the caretaker, the numbers are fetched again.

**States** `states`

1. Empty, Nothing to show: Cannot happen here: the machines belong to the house, so their rows are always there. Only the line of the closed days is missing when no day is closed. [Usual]
2. Loading, The page is being fetched: Drawings and names of the machines stand there at once, grey lines take the place of their states. “Settings” and the places at the bottom can be touched already. [Usual]
3. Failed, Does not load although there is a connection: Under the title: “The state of the machines did not load. Pull down to try again.” The old states stay below it with their time, “As of 14:05”, and “Settings” still opens. The sentence is our proposal, the package has none. [Our advice, rests on S06, APP]
4. No internet, No internet: The state loaded last stays, with “As of 14:05” above it. The rows still open, “Settings” too. When the connection is back, the app loads again by itself. [Our package S06, APP]
5. No internet, No internet and nothing loaded before: Names and drawings of the machines stand there, in place of each state “not known yet”, and under the title “You need a connection to see the state of the machines”. Never write “works” without having asked: somebody would carry the basket down for nothing. [Our advice, rests on S06, APP]
6. Not allowed, A machine is blocked: Its row reads “blocked since Tuesday” and keeps its place. A flat touches it and nothing opens; the caretaker comes to S08. A block starts at once and has no end date, so no day is named on which the machine works again. [Our package S06, R11]
7. Full, Everything taken: Cannot happen here: nothing is booked on this page. Whether a slot is still free stands in the plan (S02). [Usual]
8. Too late, The caretaker has blocked it a moment ago: A flat's phone still shows “works” and the row is touched. Do not let House ask first and make the person wait: S07 opens at once, and as soon as the present state has arrived, the machine can no longer be chosen there. When no answer comes, S07 stays open with what this phone knows; what can be sent then: see S07. Back on House the row reads “blocked since …”. [Our advice, rests on S06, R28, S07]
9. First time, First opening on the caretaker's phone: The phone's question whether the app may send messages comes here, once on each phone with the caretaker code, because the reports arrive there (a guess). On a flat's phone it does not come on this page. [Our package R29, S06]
10. First time, A sentence of ours before the phone's question: Put a block above the machines first: “Shall the phone tell you when a flat reports a machine?” with “Yes” and “Not now”; the phone's own question follows only after “Yes”. The phone's question does not say what will arrive, and the caretaker would answer it blind. [Our advice, rests on R29, APP]
11. Done, A report was sent: Back from S07 the row of the machine carries “reported”, on the phones of all flats; on the caretaker's phone the number of reports has grown. No other sentence stands on this page, because S07 has already said it. [Our advice, rests on S06, S07, F10]
12. Other, All flats are in: The line reads “14 of 14 flats are in the app”. The row “Flats and codes” stays, because codes are needed again when somebody moves. [Our advice, rests on S06, S10, F09]
13. Other, A machine works again: “blocked since Tuesday” changes to “works”, the drawing of the machine comes back, and on a flat's phone the arrow too, because the row opens again. No sentence announces it here. [Our advice, rests on S06, R11]

**Filter and sort** `filter_sort`

1. The order of the machines is fixed: washing machine 1, washing machine 2, dryer. [Our package S06]
2. The order does not change when one is blocked or reported, because people know the machines by their place. Closed days stand with the earliest first. There is nothing to search or to filter. [Our advice, rests on S06]

**Component options** `components`

1. **The three machines, Ruled rows:** One row for each machine over the full width: drawing left, name in bold, below it the state in words, arrow at the right edge when the row opens something; a thin line between the rows. [Our advice, rests on S06, S07] Fits when: The state is a sentence such as “blocked since Tuesday”, and “reported” or “2 reports” must fit beside it. This is the case here.
2. **The three machines, Three fields side by side:** Three fields with square corners and the same width, in the order of the plan: drawing above, name, then the state on lines of its own; the whole field is the button. [Our advice, rests on S06, S02] Fits when: House shall look like a line of the plan, where three fields stand beside the hours, and the states stay as short as “works”.
3. **The three machines, A sentence that sums up:** Large words over the machines say the answer, “All three machines work.” or “Dryer blocked since Tuesday.”; the machines follow below as small lines. X04 does something like it for the one who runs the place: a dashboard that says in the morning what is broken. [Our advice, rests on S06, K036] Fits when: People only want to know whether anything is broken. The sentence must be written newly for every mixture of states.
4. **“Looking after the house”, Rows on the same page:** A heading and two ruled rows between the closed days and “Settings”, built like all other rows. [Our advice, rests on S06, W02] Fits when: The caretaker uses the same three places as everybody and has only two pages more. This is the case here.
5. **“Looking after the house”, Button at the top right:** X05 has a button “Closures” at the top right of its admin panel, and the closures open behind it. [Found Y17] Fits when: The pages for looking after are used by people who do nothing else. Here the caretaker would lose the line with the number of flats.

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In X02 a broken machine is reported in two taps, and the admins can mark it out of order, “with no penalty for anyone”. [Found K022]

**Details** `app_ways.1.details`

1. In X02, when the admin marks a machine out of order, everyone is told. [Found K012]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In X04 anyone reports a problem from a booking or from the own progress page; technicians give it a severity (Low, Medium, High, Critical), assign it and resolve it. [Found K035, K197]

**Details** `app_ways.2.details`

1. In X04 whoever runs the facility opens a dashboard in the morning and sees what is broken, what is overdue, who is active and where incidents are piling up. [Found K036]
2. In X04 users hear of decisions, incidents and approvals in the app, by an unread badge and a notification centre. [Found K037]
3. X04 names the states of an instrument “Enabled, Maintenance, Out of service, Disabled” on one page (read 2026-12-25) and “Operational, Maintenance, Out of service or Disabled” on another (read 2026-12-25). Both pages say that every change is kept with its reason. [Found K034, K195]

#### Y17 CourtReserve, The admin panel with closures and booking windows, Described, 2026-12-25

Helps S06. Read on page Q032. Finds: K125, K057, K118, K288.

A 'Closures' button stands at the top right of the admin panel, and each closure row has 'Delete' at its right side.

- **Top of the admin panel, 0 to 10% of the height:** button 'Closures', top right, holds: Closures.
- **Closure row in the Closures tab (height not given by the lines), 30 to 40% of the height:** action 'Delete', right side of the row, holds: Delete.

**Above what:** A confirmation popup lies over the page when a window is removed  

**After a touch**

- On 'Closures' at the top right, then 'Edit' on a closure: The reservations hit by the closure can be worked on
- On 'Delete' on a closure row: Confirmation, then the closure is removed
- On Red trash icon on a time window: A popup asks; 'Yes' removes the window
- On Green 'Create Closure' button: A closure is created

**Colours**

- remove a time window (trash icon): red
- create a closure (button): green

**Not to take**

- Their trash icon

#### Y18 Overview (basic structure), Basic structure

Helps S06. Our own thinking, not a screen of any app.

What needs doing now stands on top, the rest follows in short blocks.

- **Now, 0 to 30% of the height:** card, top, full width, holds: the next thing to do.
- **Blocks, 30 to 90% of the height:** block with a heading, one under the other.
- **Menu, 90 to 100% of the height:** tabs with symbol and word, bottom.

**Fixed:** The bottom menu.  
**Scrolls:** The blocks, up and down.  

**Good**

- The most urgent thing is seen without a touch.

**Layouts for our screen** `our_layouts`

**1. List from top to bottom:** A single ruled list in the order of importance; the caretaker's rows slide in between the closed days and the settings. [Our advice, rests on Y17, Y18, K036]

Good when: Always, and best for the caretaker, whose rows look like all others.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; title, left, 5% margin, lower edge of the zone, letters 3.5% of the height, bold, #14263A, holds: “House”; without internet beside it at the right in small letters “As of 14:05”.
- **Machines, 11 to 44% of the height:** row, three rows, one under the other, edge to edge, full width, each 11% of the height, white, thin line below, square, holds: line drawing at the left, 12% of the width: washing machine, washing machine, dryer; at a blocked one the drawing “blocked”; text in the row, right of the drawing, two lines, name 2.6% of the height, state 2.2%, name bold #14263A, state normal, holds: “Washing machine 1” / “works”; “Washing machine 2” / “works, reported”; “Dryer” / “blocked since Tuesday”; arrow, right edge of the row, centred in the height, 4% of the width, thin line, #1D4ED8; only where the row opens something, holds: for the caretaker left of it in bold “2 reports”.
- **Report, 44 to 54% of the height:** filled button, centred in the zone, 5% margin left and right, 90% of the width, 7.5% of the height, \#1D4ED8, white words, square corners, holds: “Report a machine”; on the caretaker's phone the zone is missing and all below moves up.
- **Closed days, 54 to 61% of the height:** text line with drawing, left margin, one line for each closed day or for days in a row, full width, 7% of the height each, no ground of its own, thin line below, holds: drawing calendar, “Closed: Friday, 25 December”; without a closed day the zone is missing.
- **Looking after the house, 61 to 81% of the height:** heading, left margin, upper edge of the zone, one line, 4% of the height, bold, #14263A, holds: “Looking after the house”, only with the caretaker code; a flat does not see this zone, “Settings” follows directly; two rows, under the heading, edge to edge, full width, each 8% of the height, white, thin line below, arrow at the right, holds: “Closed days”; “Flats and codes” and under it in small letters “11 of 14 flats are in the app”.
- **Settings, 81 to 90% of the height:** row, edge to edge, full width, 8% of the height, white, thin line above and below, arrow at the right, holds: “Settings”.
- **Places, 90 to 100% of the height:** bar with three fields, lower edge, full width, each a third of the width, 7% of the height, above the lower edge of the phone, white, thin line above; “House” with a thick blue line above it, holds: “Plan” \| “My bookings” \| “House”, words only.

**Fixed:** The title and the bar with the three places.  
**Scrolls:** Everything between them, up and down. On a flat's phone it all fits without scrolling, as long as one closed line stands there.  
**Above what:** The bar lies above the list. Nothing else covers anything; only the phone's question about messages comes once over the page.  
**Style:** Like the paper list on the door: thin straight lines, square corners, no shadow, ground #F4F8FC, rows #FFFFFF. On a flat's phone the button “Report a machine” carries the strong blue #1D4ED8; on the caretaker's phone only arrows, drawings and the mark at “House” are blue. Names bold in #14263A, small words in #506478.  

**After a touch**

- On a machine: Flat: S07 with this machine chosen; blocked: nothing. Caretaker: S08.
- On “Report a machine”: S07 without a chosen machine.
- On pull the page down: A ring under the title, then the new state.
- On a line “Closed: …”: Nothing; it only tells.
- On the rows below: “Closed days” opens S09, “Flats and codes” S10, “Settings” S12.
- On “Plan” or “My bookings” at the bottom: S02 or S04 opens.

**2. Three fields side by side:** House looks like one line of the plan: three machines in three fields of the same width, and the action lies fixed above the places. [Our advice, rests on Y18]

Good when: People come from the plan (S02) and look for the same three columns, and reporting shall always be under the thumb.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; title, left, 5% margin, lower edge, letters 3.5% of the height, bold, #14263A, holds: “House”; without internet at the right “As of 14:05”.
- **Machines, 11 to 42% of the height:** three fields, side by side, touching each other, 5% margin left and right, each 30% of the width, 29% of the height, white, thin lines around, square corners, holds: in the order washing machine 1, washing machine 2, dryer; drawing in each field, upper third, centred, 16% of the width, thin blue lines, holds: washing machine, washing machine, dryer; when blocked the drawing “blocked”; words in each field, below the drawing, centred, up to four lines, name 2.2% of the height, state 2%, name bold, state normal, #14263A, holds: “Washing machine 1” / “works”; “Washing machine 2” / “works” / “reported”; “Dryer” / “blocked since Tuesday”.
- **Closed days, 42 to 49% of the height:** text line with drawing, left margin, full width, 7% of the height each, thin line below, holds: drawing calendar, “Closed: Friday, 25 December”; missing when no day is closed.
- **Looking after the house, 49 to 69% of the height:** heading and two rows, edge to edge, heading 4%, rows 8% of the height each, rows white, thin line below, arrow at the right, holds: “Looking after the house”; “Closed days”; “Flats and codes” with “11 of 14 flats are in the app”; only with the caretaker code.
- **Settings, 69 to 79% of the height:** row, edge to edge, full width, 9% of the height, white, thin lines, arrow, holds: “Settings”.
- **Report, 79 to 90% of the height:** filled button, centred on a white strip, 90% of the width, 8% of the height, \#1D4ED8, white words, square corners, holds: “Report a machine”; missing on the caretaker's phone, the list then reaches down to the places.
- **Places, 90 to 100% of the height:** bar with three fields, lower edge, full width, each a third of the width, 7% of the height, white, thin line above, “House” marked by a thick blue line, holds: “Plan” \| “My bookings” \| “House”, words only.

**Fixed:** Title, the button “Report a machine” and the bar with the three places.  
**Scrolls:** What stands between the title and the button, up and down; the three fields scroll with it.  
**Above what:** The button lies on a white strip above the list, the bar with the places below it.  
**Style:** Thin straight lines, square corners, no shadow, ground #F4F8FC, fields #FFFFFF. Thin upright lines part the three fields as in the plan. The strong blue stands in the fixed button; on the caretaker's phone, where the button is missing, in a thick blue line around a field with an open report, with the words “2 reports”.  

**After a touch**

- On a field: Flat: S07 with this machine; blocked: nothing. Caretaker: S08.
- On the fixed button: S07 without a chosen machine, from every position of the page.
- On a swipe up: Fields and rows move under the title; button and places stay.
- On the rows below: “Closed days” opens S09, “Flats and codes” S10, “Settings” S12.

**3. The answer as a sentence:** The first question is answered in one large sentence; the machines are a small table below it, and “Report a machine” stands at the top right. [Our advice, rests on K036, Y17]

Good when: Nearly everybody only wants to know whether anything is broken, and reports are rare.

- **Head, 0 to 12% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; title, left, 5% margin, lower edge, letters 3% of the height, bold, #14263A, holds: “House”; button with line, right margin, on the height of the title, 44% of the width, 6% of the height, white, blue line, blue words, square corners, holds: “Report a machine”; missing on the caretaker's phone.
- **Sentence, 12 to 27% of the height:** text, left, 5% margin, up to two lines, full width between the margins, letters 4.5% of the height, bold, #14263A, no ground, holds: our words: “All three machines work.”, or “Dryer blocked since Tuesday.”; without internet below it small “As of 14:05”.
- **Machines, 27 to 51% of the height:** table with three lines, edge to edge, full width, each line 8% of the height; drawing 9%, name 45%, state 40% of the width, white, thin lines between, holds: “Washing machine 1” \| “works”; “Washing machine 2” \| “works, reported”; “Dryer” \| “blocked since Tuesday”; for the caretaker also “2 reports”.
- **Closed days, 51 to 58% of the height:** text line with drawing, left margin, full width, 7% of the height each, thin line below, holds: drawing calendar, “Closed: Friday, 25 December”; missing when no day is closed.
- **Looking after the house, 58 to 78% of the height:** heading and two rows, edge to edge, heading 4%, rows 8% of the height each, rows white, thin line below, arrow, holds: “Looking after the house”; “Closed days”; “Flats and codes” with “11 of 14 flats are in the app”; only with the caretaker code.
- **Settings, 78 to 90% of the height:** row, edge to edge, upper edge of the zone, full width, 9% of the height, white, thin lines, arrow, holds: “Settings”.
- **Places, 90 to 100% of the height:** bar with three fields, lower edge, full width, each a third of the width, 7% of the height, white, thin line above, “House” marked by a thick blue line, holds: “Plan” \| “My bookings” \| “House”, words only.

**Fixed:** Title with the button at the right, and the bar with the places.  
**Scrolls:** Everything below the title, up and down.  
**Above what:** The bar lies above the list; nothing else covers anything.  
**Style:** Thin straight lines, square corners, no shadow, ground #F4F8FC, rows #FFFFFF. The sentence is the largest thing on the page, bold in #14263A. Blue are only the frame and the words of the small button at the top right, the arrows and the mark at “House”.  

**After a touch**

- On the sentence: Nothing; it only tells.
- On a line of the table: Flat: S07 with this machine; blocked: nothing. Caretaker: S08.
- On the button at the top right: S07 without a chosen machine.
- On pull the page down: The sentence and the table are fetched again.
- On the rows below: “Closed days” opens S09, “Flats and codes” S10, “Settings” S12.

**Left open by the app's package** `left_open`

1. Does “reported” still stand at a machine that is blocked, when the reports from before the block are still open? The package does not say it. Our proposal: on a flat's phone only “blocked since Tuesday”, on the caretaker's phone also “2 reports”. [Our advice, rests on S06, R28]
2. How does “blocked since Tuesday” read when the block is older than a week? A block has no end date. Our proposal: the date in place of the weekday, “blocked since 8 December”. [Our advice, rests on S06, R11]
3. Does the word “House” at the bottom carry a mark on the caretaker's phone while a report is open? The package does not say so; without it only the message on the phone tells of a new report until House is opened. [Our advice, rests on S06]
4. How fast does an open House show, without being pulled down, that a machine was blocked, opened again or reported on another phone? The rules named for this sheet give no time. Our proposal: as fast as the plan (S02) follows a change. [Our advice, rests on S06]
5. What stands here without internet when nothing has ever been loaded, for example right after a new phone got in? There is then no “As of 14:05”; our proposal stands under the states. [Our advice, rests on S06]
6. One line for each closed day, or one line from the first to the last? The package shows only one single day; our proposal is one line for days in a row. [Our advice, rests on S06, R14]

**Advice** `advice`

1. Take layout a. It keeps the user's order, looks like the list on the door, and what is wrong now stands on top. Layout b breaks “blocked since Tuesday” into three short lines in a narrow field; layout c needs a new sentence for every mixture of states. [Our advice, rests on S06, Y18]
2. Leave the state above “Report a machine”, as in the package. People should see that a machine is already reported or blocked before they report it; a house with a shared laundry has to ask for this in words, here the order of the page does it. [Our advice, rests on K150, S06]
3. Keep the way to a report as short as in X02, two taps: a touch on the machine opens S07 with this machine already chosen, and “Send” is the second. X04 leads there from a booking; with us somebody without a booking must be able to report too, so the way starts at the machine. [Our advice, rests on K022, S06, S07, F10]
4. Put the caretaker's two rows on the same page and not behind a button at the top right as in X05. The caretaker is a neighbour with one more task and sees broken machines and missing flats in the same glance, as the dashboard of X04 shows it in the morning. [Our advice, rests on K036, Y17, S06, W02]
5. Stay with the two words “works” and “blocked since Tuesday”. “Unavailable” of the laundry display means two different things, and X04 has four states that only a technician tells apart. Our word says who did it (the caretaker) and since when. [Our advice, rests on K146, K034, S06]
6. Proposal for the caretaker's phone: a small filled blue field with the number of open reports beside the word “House” at the bottom, square, as X04 uses an unread badge. It goes when no report is open. Who has refused messages on the phone would otherwise learn of a report only by chance. [Our advice, rests on K037, S06]
7. Give the row of a blocked machine on a flat's phone no arrow at the right edge, because nothing opens there. Every row with an arrow opens something; the rule then holds for the whole page. [Our advice, rests on S06, R28]
8. Where “works” and “reported” stand together, write “works, reported” with “reported” in bold. A reader who sees only “works” would carry the basket down for nothing. [Our advice, rests on S06, F10]

**Open points** `open_points`

1. A flat touches a machine and the app first asks for its present state: what is shown during this time, and does the report open or not when no answer comes? (for spec)
2. Within how many seconds does an open House show, without being pulled down, that a machine was blocked, opened again or reported on another phone? (for spec)
3. How does House show many closed days in the next 14, for example ten days in a row: one line for each day, or one line from the first to the last? (for spec)

Not found: Z06 (see what was not found).

### S01 Flat code

full sheet; main screen; next to F06, F07, F09, F16, S02, S12.

**The first question here** `first_question`: “How do I get in?” [Our package S01]

**Content, the most important first** `content`

1. First at the top: the name of the app and one line under it: “Book your time in the laundry room.” [Our package S01]
2. Then a field for 6 signs, already open for typing, with the keyboard for letters and digits. The code of a flat has 6 letters and digits, without 0, O, 1, I and L (a guess). [Our package S01, R15]
3. Under the field: “The code of your flat comes from the caretaker.” It answers the question of everybody who holds no code yet. [Our package S01]
4. Then the button “Get in”. It becomes blue after the sixth sign. [Our package S01]
5. Last, below the button and in small letters: “Caretaker code lost? Ask \[name and phone number of the person who set up the app\].” [Our package S01]
6. Sizes: the 6 signs are the largest thing on the screen, then the name of the app in bold; every other line stands one step smaller in the quiet colour #506478, because the code is all one needs to get in. [Our advice, rests on S01, APP]
7. A message about a changed code stands above the field, in its own place, and stays until somebody has got in: the phone was signed out without the person touching anything, so the reason must not disappear. [Our advice, rests on S01, R16, R27]
8. The message about a wrong code takes the place of the line “The code of your flat comes from the caretaker.”: it names the caretaker too, and nothing on the screen jumps. [Our advice, rests on S01]
9. The message about a wrong code goes away at the first sign that is changed or deleted, and the line about the caretaker comes back: from then on the message speaks of a code that no longer stands in the field. [Our advice, rests on S01, R18]
10. The field writes every letter as a capital and does not take 0, O, 1, I and L, because no code holds them. Whoever types one reads under the field (our words): “Codes never hold 0, O, 1, I or L.” [Our advice, rests on R15]
11. An answer on a site for programmers names the signs that people mix up in codes: O, 0, Q and D; I, L and 1; B and 8; Z and 2; S and 5; 7 and T; U, V and Y (published 2012-03-25). [Found K333]
12. The field carries a name of its own for people who have the screen read aloud (our words): “Code of your flat, 6 letters and digits, from the caretaker”. It says how long the code is and where it comes from; without a name the field is read out only as a field to edit. [Our advice, rests on K332, K330, S01, R15]
13. After the caretaker code, typed for the first time: the question “Which flat is yours?” and the 14 flats. One touch chooses, then the plan opens (S02). The answer counts for all phones with the caretaker code (a guess). [Our package S01, R26]
14. The screen asks for nothing besides the code. In X05 a login fails when the e-mail address is not the one the club has on file; with one code per flat that cannot happen. [Our advice, rests on S01, K101]

**Buttons** `buttons`

1. **Field for the code:** Between the line at the top and “Get in”, over the full width between the margins; there from the first moment, except under “Which flat is yours?”. It reads from left to right and holds 6 signs, not more. [Our advice, rests on S01, R15, K331]
   - Looks: empty: white, thin line, the cursor blinks in the first place; being filled: signs in bold capitals, the next place has a blue line; full: all 6 signs stand there, the cursor is gone; being checked: the signs stay readable and cannot be changed; closed after 5 wrong codes: grey ground, no cursor, no keyboard, the remaining time counts down below it
   - Then: A touch opens the keyboard. The sixth sign turns “Get in” blue; deleting one turns it grey again. Nothing is sent before “Get in” is touched. A long press brings the phone's own “Paste”.
2. **“Get in”:** Below the field and always above the open keyboard, so nobody has to close the keyboard first; full width between the margins. [Our advice, rests on S01, R15, R18, F07, F06]
   - Looks: not possible: fewer than 6 signs; white, thin line, words in #757575; ready: after the sixth sign; blue #1D4ED8, words white; working: blue, a turning ring in place of the words, a second touch does nothing; closed for 10 minutes after 5 wrong codes: looks like not possible, the remaining time stands above it; done: the plan opens
   - Then: Code of a flat: the plan (S02) opens, and this phone shows and changes the same bookings as the other phones of the flat (F07). Caretaker code for the first time: “Which flat is yours?”. Caretaker code when the flat is known: the plan at once. Unknown code: the message stands under the field, the typed signs stay so that they can be compared with the paper. From then on this phone opens on the plan (F06).
3. **Key at the lower corner of the keyboard (“Done” or “Next”):** In the phone's own keyboard, bottom corner, on Android; it is only there when the field takes a single line, so the field for the code must not be one for several lines. [Our advice, rests on K327, S01]
   - Looks: fewer than 6 signs: a touch does nothing, the keyboard stays open; 6 signs: does the same as “Get in”
   - Then: The same as a touch on “Get in”: the ring turns in the button, then the plan, the question or the message comes. Whoever has only one hand free need not lift the thumb from the keyboard.
4. **One of the 14 flats under “Which flat is yours?”:** A row over the full width with the name of the flat, for example “Flat 2”; only there after the caretaker code, and only as long as the caretaker's flat is not known. [Our advice, rests on S01, R26, R17, F09]
   - Looks: ready: white row, thin line below, name in bold; working: the touched row is blue with a white name and a turning ring at the right, the other rows do not react; failed: the row is white again, the message stands under the question; done: the plan opens
   - Then: One touch chooses, without a second question. The plan (S02) opens, and House has the caretaker's part in it. The question does not come on a second phone (R26). A wrong choice is changed on S11.
5. **“Try again”:** Stands in the place of “Get in”, same size, only while there is no internet. Directly below it stands “You need a connection to get in”, the same place as on all other screens. [Our advice, rests on S01, APP]
   - Looks: ready: white, blue line, blue words; working: a turning ring in place of the words
   - Then: The phone looks for a connection. Found: the line below goes, “Get in” is back, and the signs typed before are still in the field. Not found: button and line stay as they are. When the connection comes back by itself, the same happens without a touch.
6. **Phone number in “Caretaker code lost? …”:** Inside the smallest line below “Get in”; the number is underlined in blue, the rest of the line cannot be touched. [Our advice, rests on S01, R27]
   - Looks: ready: underlined, #1D4ED8
   - Then: The phone opens its own page for calls with this number filled in; it does not dial by itself. Only this person can give out a new caretaker code when no phone with it is signed in any more (R27).
7. **Way back (gesture or key of the phone):** No arrow and no word on the screen, because this is the first one. [Our advice, rests on S01, R26]
   - Looks: on the field: closes the app; on “Which flat is yours?”: back to the field, empty
   - Then: Nothing is signed in and nothing is lost except the typed signs. Before a flat is chosen under “Which flat is yours?” the phone is not in yet. From the plan no way back leads to this screen.

**States** `states`

1. Empty, Opened, nothing typed: The name of the app, “Book your time in the laundry room.”, the empty field with a blinking cursor, “The code of your flat comes from the caretaker.” and “Get in”, not yet blue. The keyboard is already open. One can type or paste. [Our package S01]
2. Other, Coming from S12, flat taken off this phone: After “Take it off” on S12 this screen stands there like at the first opening: the loaded plan and bookings are deleted from the phone and its messages have stopped. The same code gets in again. [Our package F16]
3. Loading, The code is being checked: A turning ring stands in the button in place of “Get in”; the typed code stays readable but cannot be changed until the answer is there. The screen itself loads nothing, it opens at once. [Usual]
4. Failed, Wrong code: “We do not know this code. Please check it, or ask the caretaker.” The signs stay. One corrects them and touches “Get in” again. Every wrong code in a row counts; after 5 the field closes (a guess). [Our package S01, R18]
5. Failed, No answer although there is a connection: Under the field, our words in the tone of the app: “We could not check the code. Please try again.” The signs stay, “Get in” is blue again, and it does not count as one of the 5 wrong codes. [Our advice, rests on S01, R18]
6. Failed, The touch on one of the 14 flats got no answer: The question stays, the touched row is white again, and under “Which flat is yours?” stands (our words): “We could not keep your choice. Please touch your flat again.” Without internet stands there “You need a connection to get in” with “Try again”. The plan does not open before the choice is kept, because without it nobody knows for which flat the phone books. [Our advice, rests on S01, R26, R17]
7. No internet, No internet: “You need a connection to get in” and the button “Try again”. Nobody gets in without internet. [Our package S01]
8. No internet, Typing without internet: The code can already be typed and stays in the field; it is not checked and not counted as wrong. So somebody in the cellar can type it there and touch “Get in” when the signal is back. [Our advice, rests on S01, R18]
9. Not allowed, 5 wrong codes in a row: The field is grey and closed, the keyboard goes down. Under the field stands “Try again in 10 minutes”, and in these words the time that is left counts down every second. When it has run out the field opens by itself, empty, with the keyboard. [Our advice, rests on S01, R18, F06]
10. Too late, The code of the flat was changed: Every phone that got in with the old code lands here (a guess). Above the field: “The code of your flat has changed. Ask the caretaker for the new one.” The old code no longer works. The bookings stay with the flat and are there again after getting in. [Our package S01, R16]
11. Too late, The caretaker code was changed on another phone: Above the field: “The caretaker code has changed. Type the new one, or the code of your flat.” (a guess) With the code of the flat one gets in as an ordinary flat, without the pages for looking after the house (R17). [Our package S01, R27, R17]
12. Full, Too many phones: Cannot happen here: one code works on as many phones as the flat likes (a guess), so there is no limit to reach and no message for it. [Our package R15]
13. First time, Caretaker, first time: The keyboard is gone. Large at the top “Which flat is yours?”, below it, our words: “You can change this later.” (it is done on S11), then the 14 flats as rows. One touch on a row and the plan opens. [Our advice, rests on S01, R26]
14. Done, In: No message of its own: the plan (S02) is the proof. The next time the app opens directly on the plan, without this screen. [Our advice, rests on S01, F06]
15. Other, The app on this phone is too old: Our package has no message for it. The recipe app CookEase shows a full screen: “Update required” and “This version of CookEase is no longer supported. Please update to keep cooking.” Do it so here too, before the field for the code is shown. Our words: “Update required. This version is no longer supported. Please update to keep booking.” [Our advice, rests on K351]

**Filter and sort** `filter_sort`

1. The 14 flats under “Which flat is yours?” stand in the order of the house, flat 1 first; none is chosen at the start, because a wrong choice would book for the wrong flat. No search: the list is short. [Our advice, rests on S01, R26]

**Component options** `components`

1. **Field for the code, Six boxes in two groups of three, with one real text field over them:** Six square boxes side by side, a wider gap after the third; the next box has a blue line. The boxes are only drawn. One single invisible text field lies over all of them, takes the typing, fills all six when something is pasted and goes back one box with the delete key. Six real fields are wrong: a library for code fields warns that a screen reader then meets six fields without a name and does not know how many signs are left. [Our advice, rests on K328, K329, K331, K155, R15, S01] Fits when: When the code is copied from paper or read out by the caretaker sign by sign: one sees which place one has reached.
2. **Field for the code, One wide field:** One white field with a thin line; the 6 signs stand in it in large bold capitals with wide gaps, and before typing pale strokes show where they will stand. A long press brings the phone's own “Paste”. It is one field from the start, so a screen reader needs no extra care. [Our advice, rests on S01, R15, K329] Fits when: When most people paste the code out of a message.
3. **Field for the code, Field that gets in by itself:** An app for station crews joins as soon as the last of the six numbers is in; one may also tap “Join”. [Found K157] Fits when: When a wrong code costs nothing. Here 5 wrong codes close the field for 10 minutes (R18) and our package wants the touch on “Get in”, so not for us.
4. **“Which flat is yours?”, Rows under each other:** A list as in X01, where the flat is chosen from a list: one row for each flat over the full width, name in bold at the left, thin line below; the list scrolls up and down. [Our advice, rests on K090, S01] Fits when: When a thumb must not hit the neighbour, and because it looks like the list on the door. Our choice.
5. **“Which flat is yours?”, Fields in two columns:** White fields with square corners side by side, flat 1 at the top left, the order running row by row; each holds only the name of the flat in the middle. [Our advice, rests on S01] Fits when: When all 14 flats shall be seen without scrolling and their names stay as short as “Flat 9”.

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. X01: somebody creates a project for the building, sets the number of flats and the quiet hours and shares the key by WhatsApp, SMS or a link; everybody else opens washwash.app, enters the project key, chooses the flat and taps a free time in the week calendar. [Found K227, K091]
2. X01: on the first visit one chooses the flat from a list; the device remembers it and opens directly on the week calendar the next time. [Found K090]

**Details** `app_ways.1.details`

1. X01: who has lost the project key asks a neighbour, who finds it in the apartment settings and sends it again by WhatsApp or link. [Found K006]
2. X01: a flat also has a PIN. Who lost it sets a new one in Settings with the saved recovery code; otherwise a neighbour adds a new apartment for them, and the old locked one can be archived. [Found K228]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. X02: one scans the QR poster in the laundry room or enters the invite code; one can also set up a new laundry room for the building there. [Found K019]

**How X03 Wash Flow does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. X03: the manager shares one property code, and the tenants then register themselves and can book at once. [Found K143, K024, K292]

**How X05 CourtReserve does it** `app_ways.4`

**Details** `app_ways.4.details`

1. X05: a new user complains (published 2025-12-05) that signing up asks to add an organization and that this step cannot be bypassed, although they only want to book a drop-in court. [Found K199]
2. X05: one user has to log in every time the app is opened (published 2025-12-05), another writes “Keeps logging me out.” (published 2026-02-21). [Found K200, K067]

#### Y19 Form (basic structure), Basic structure

Helps S01. Our own thinking, not a screen of any app.

A title, the fields one under the other, one main button at the bottom.

- **Head, 0 to 12% of the height:** back arrow, top left; title, top, holds: what this step is for.
- **Fields, 12 to 86% of the height:** labelled field, full width, holds: one per value; hint line, under a field, holds: what is wrong or wanted.
- **Action, 86 to 100% of the height:** main button, bottom, full width, holds: the verb of the step.

**Fixed:** The title and the main button.  
**Scrolls:** The fields, up and down.  

**Good**

- One main action that is always in reach.

**Layouts for our screen** `our_layouts`

**1. Six boxes:** Like a form with a single value: six large boxes in the middle, the button directly above the keyboard, everything else is small. [Our advice, rests on Y19, K155, K157, K329]

Good when: When the code comes on paper or is read out; it shows best how many signs are missing.

- **Head, 0 to 18% of the height:** text, left margin 7% of the width, lower half of the zone, letters about 4% of the height, bold, #14263A, no ground of its own, holds: the name of the app (still to be given, see left_open); text, directly under the name, letters about 2.2% of the height, one line, normal letters, #14263A, holds: “Book your time in the laundry room.”.
- **Message, 18 to 27% of the height:** message line, full width between the margins, upper edge of the zone, up to 8% of the height, at most three lines of text, white ground, thin blue line on all sides; the zone is empty when there is nothing to say, holds: “The code of your flat has changed. Ask the caretaker for the new one.”.
- **Code, 27 to 43% of the height:** six boxes, side by side in the middle, the third and the fourth further apart than the others, each 12% of the width and 7% of the height; gaps 2%, in the middle 6%, white, thin line in #506478, square corners; the next box has a thicker line in #1D4ED8, holds: one capital or digit in each, bold, centred; for example K 7 M and 4 P 9; text, under the boxes, left margin, letters about 2% of the height, up to three lines, normal letters, #506478; messages bold in #14263A, holds: “The code of your flat comes from the caretaker.”; after a wrong code in the same place “We do not know this code. Please check it, or ask the caretaker.”; after 5 wrong codes the remaining time.
- **Action, 43 to 54% of the height:** filled button, full width between the margins, upper edge of the zone, 86% of the width, 7% of the height, square corners, no shadow; before the sixth sign white with a thin line and words in #757575, after it #1D4ED8 with white words, holds: “Get in”; without internet “Try again” in blue words on white; text, directly under the button, left margin, letters about 2% of the height, one line, normal letters, #14263A; empty while there is internet, holds: “You need a connection to get in”.
- **Small print, 54 to 60% of the height:** text, left margin, one or two lines, letters about 1.8% of the height, normal letters, #506478, the number underlined in #1D4ED8, holds: “Caretaker code lost? Ask \[name and phone number of the person who set up the app\].”.
- **Keyboard, 60 to 100% of the height:** keyboard of the phone, full width, at the lower edge, its height is set by the phone; 40% is reckoned here, as the phone draws it, in its bright form, holds: letters and digits, capitals switched on.

**Fixed:** Everything; the screen is as high as the space above the keyboard. When a phone draws its keyboard higher than reckoned here, the head gives way first, then the small print; boxes and button never do.  
**Scrolls:** Nothing on the field. Under “Which flat is yours?” the keyboard is gone, the question stands fixed in the place of the head (0 to 18%), and the 14 rows, each 8% of the height, scroll up and down below it.  
**Above what:** The phone's keyboard lies over the lower part of the ground. Messages take a place that is kept free for them; nothing opens over the boxes.  
**Style:** Straight thin lines, square corners, no shadow, on the ground #F4F8FC. Only the ready button carries the strong blue #1D4ED8; before the sixth sign only the line of the next box is blue. Signs and name bold in #14263A, all other words one step smaller in #506478.  

**After a touch**

- On a touch on any of the boxes: The keyboard opens, the cursor stands in the first empty box.
- On a long press on the boxes: The phone's own “Paste” appears; pasting fills all boxes at once, without spaces and hyphens.
- On a touch on “Get in”: Ring in the button, then the plan (S02), the question “Which flat is yours?”, or the message under the boxes.
- On a touch on the phone number: The phone's own page for calls opens with the number filled in.
- On a touch beside field and button: Nothing; the keyboard stays open, because one cannot do anything here without it.

**2. Sign on the line:** Like the list on the door: one writes the code on a ruled line, and the button stands at the right end of the same line. [Our advice, rests on Y19]

Good when: When most codes are pasted from a message: one field, one button beside it, read in one movement from left to right.

- **Head, 0 to 18% of the height:** text, left margin 5%, lower half of the zone, letters about 4% of the height, bold, #14263A, holds: the name of the app (still to be given, see left_open); text, under the name, letters about 2.2% of the height, normal letters, #14263A, holds: “Book your time in the laundry room.”.
- **Message, 18 to 26% of the height:** message line, left margin, directly above the entry row, up to three lines of text, no ground, bold letters in #14263A; empty when there is nothing to say, holds: “The caretaker code has changed. Type the new one, or the code of your flat.”.
- **Entry row, 26 to 38% of the height:** text field, left part of the row, from the left edge of the screen, 64% of the width, 12% of the height, white, thin line above and below, no line at the sides; the lower line is blue while one types, holds: 6 capitals and digits, letters about 5% of the height, bold, wide gaps; before typing six short pale strokes; filled button, right end of the same row, touching field and edge, 36% of the width, 12% of the height, square corners; first white with a thin line at the left and words in #757575, after the sixth sign #1D4ED8 with white words, holds: “Get in”; without internet “Try again”.
- **Help lines, 38 to 60% of the height:** ruled line, first line under the entry row, full width, 9% of the height, up to three lines of text, thin line below, no ground, holds: “The code of your flat comes from the caretaker.”; after a wrong code “We do not know this code. Please check it, or ask the caretaker.”; after 5 wrong codes the remaining time; without internet “You need a connection to get in”; ruled line, second line, full width, 10% of the height, thin line below, smaller letters in #506478, the number underlined in #1D4ED8, holds: “Caretaker code lost? Ask \[name and phone number of the person who set up the app\].”.
- **Keyboard, 60 to 100% of the height:** keyboard of the phone, full width, at the lower edge, height set by the phone, 40% reckoned, as the phone draws it, in its bright form, holds: letters and digits, capitals switched on.

**Fixed:** Everything stays in place. When the keyboard is higher than reckoned, the head gives way first.  
**Scrolls:** Nothing on the field. Under “Which flat is yours?” the question stands fixed at the top and the 14 rows scroll up and down.  
**Above what:** The keyboard lies over the lower part. Below the entry row the help lines lie on the ground; a message takes the place of the first help line.  
**Style:** Straight thin lines, square corners, no shadow, on the ground #F4F8FC. The entry row is the only white strip on the ground; the button at its end is the only thing in the strong blue. Lines run over the full width like on ruled paper.  

**After a touch**

- On a touch on the field: Keyboard opens, cursor behind the last sign.
- On a long press on the field: The phone's own “Paste”; spaces and hyphens fall out.
- On a touch on “Get in” at the end of the row: The words become a turning ring; then the plan (S02), “Which flat is yours?”, or the message in the first help line.
- On a touch on the phone number: The phone's own page for calls opens with the number.

**3. Three steps:** The way in as a list of three ruled lines with large figures at the left, where the plan has its hours: fetch the code, type it, get in. [Our advice, rests on K019, K091, Y19]

Good when: When many people stand in front of the screen without a code: it answers first where the code comes from.

- **Head, 0 to 15% of the height:** text, left margin 5%, name above, line below it, name about 3.5% of the height, line about 2%, name bold, line normal, #14263A, holds: the name of the app (still to be given), below it “Book your time in the laundry room.”.
- **Message, 15 to 22% of the height:** message line, full width between the margins, up to 6% of the height, white ground, thin blue line; empty when there is nothing to say, holds: “The code of your flat has changed. Ask the caretaker for the new one.”.
- **Step 1, 22 to 31% of the height:** ruled line, full width, 9% of the height; the figure takes 14% of the width, white, thin line below, holds: “1” bold at the left; beside it “The code of your flat comes from the caretaker.”.
- **Step 2, 31 to 43% of the height:** ruled line with field, full width, 12% of the height; the field 78% of the width, white, thin line below; six short strokes, the next one in #1D4ED8, holds: “2” bold at the left; beside it the 6 signs in bold capitals, each on its stroke; after a wrong code below them “We do not know this code. Please check it, or ask the caretaker.”.
- **Step 3, 43 to 53% of the height:** line as button, full width, from edge to edge, 10% of the height, first white with a thin line, figure and words in #757575; after the sixth sign #1D4ED8 with white figure and words, holds: “3” at the left, “Get in” beside it in bold; without internet “Try again” and small below it “You need a connection to get in”.
- **Small print, 53 to 60% of the height:** text, left margin, up to two lines, letters about 1.8% of the height, normal letters, #506478, the number underlined in #1D4ED8, holds: “Caretaker code lost? Ask \[name and phone number of the person who set up the app\].”.
- **Keyboard, 60 to 100% of the height:** keyboard of the phone, full width, at the lower edge, height set by the phone, 40% reckoned, as the phone draws it, in its bright form, holds: letters and digits, capitals switched on.

**Fixed:** Everything stays in place. When the keyboard is higher than reckoned, the head gives way first.  
**Scrolls:** Nothing on the steps. Under “Which flat is yours?” the question stands fixed at the top and the 14 rows scroll up and down.  
**Above what:** The keyboard lies over the lower part. A message lies above the first step, never over a step.  
**Style:** Straight thin lines, square corners, no shadow, on the ground #F4F8FC. The figures 1, 2, 3 are large and bold in #14263A like the hours in the plan. Only the third line turns into a full field in #1D4ED8 after the sixth sign.  

**After a touch**

- On a touch on line 1: Nothing; it only tells.
- On a touch on line 2: Cursor on the first empty stroke, keyboard open; a long press brings the phone's own “Paste”.
- On a touch on line 3: Grey: nothing. Blue: ring in place of the words, then the plan (S02), “Which flat is yours?”, or the message in line 2.
- On a touch on the phone number: The phone's own page for calls opens with the number.

**Left open by the app's package** `left_open`

1. What is the app called? The first line of this screen shows its name, and our package for this screen does not give it. [Our advice, rests on S01]
2. Who enters the name and the phone number behind “Caretaker code lost?”, and where can they be changed when that person moves? Until this is known the line cannot be filled. [Our advice, rests on S01, R27]
3. Does the caretaker code also have 6 signs without 0, O, 1, I and L? R15 says it only for the code of a flat; both are typed into the same field, so it limits what the field may take. [Our advice, rests on R15, R17]
4. After the 10 minutes, does a phone have 5 new tries, or does the next wrong code close the field again at once? [Our advice, rests on R18]
5. Shall the message with the code also hold a link that opens the app with the code filled in, as in the app for station crews? Our package knows only typing and pasting. That app also lets one scan a code from another phone, shows a web page with “App Store”, “Google Play” and “Copy code” to those who do not have the app yet, and has words for a link touched too early: “Invite code 769850 saved. Sign in and you'll join your station straight away.” [Our advice, rests on K161, K163, K160, K162, S01]
6. Shall new codes also leave out one of B and 8, one of S and 5 and one of Z and 2? Our package leaves out only 0, O, 1, I and L, and these pairs are mixed up just as easily when a code is read from paper. [Our advice, rests on K333, R15]
7. Do letters and digits stand on one and the same page of the keyboard with “visible-password” on Android and “ascii-capable” on iPhones? No find says it; it has to be tried on one phone of each kind before the choice is fixed. [Our advice, rests on K430, K431, S01]

**Advice** `advice`

1. Take layout a: six boxes show at a glance how many signs are wanted and which one is missing, and the button lies right above the keyboard, within reach of the one free hand. [Our advice, rests on S01, Y19, K155]
2. Keep the touch on “Get in”, although the app for station crews joins by itself after the last sign: with us 5 wrong codes close the field for 10 minutes, so a mistyped sign must be correctable before it counts. [Our advice, rests on K157, R18, S01]
3. Open directly on the field. X01 asks for the key and then for the flat, and the app for station crews has a “Get started” screen on which one first taps “Enter invite code”. With us the code already names the flat, so one entry and one touch are enough, and nobody can pick a neighbour's flat by mistake. [Our advice, rests on K091, K156, S01]
4. When a code is pasted, throw away spaces and hyphens and keep the signs, because people pass codes on in groups: the app for station crews has to tell its users that 769-850 is typed as the numbers only. Do this in the app's own code and set no length limit on the text field, or the last sign of a pasted code with a hyphen is cut off. [Our advice, rests on K155, S01]
5. When the pasted text holds more than 6 signs after that, for example the whole message, take nothing and write under the field (our words): “Please paste only the 6 signs of the code.” Guessing the code out of a sentence could cost one of the 5 tries. [Our advice, rests on S01, R18, R15]
6. Set on the one text field in React Native: autoCapitalize “characters”, autoCorrect false, spellCheck false (it exists only on iOS) and autoComplete “off”, so that the phone neither changes nor underlines a code. Turn letters into capitals in the app's own code as well, because some keyboard types do not support autoCapitalize. [Our advice, rests on K427, K428, K429, K433, K432]
7. keyboardType differs by phone: “ascii-capable” exists only on iOS, “visible-password” only on Android. Choose one value for each of the two. [Our advice, rests on K430, K431]
8. For people who have the screen read aloud: name only the one real field and hide the six drawn boxes from the reader, or it meets controls that do nothing. A library for code fields on web pages reports that the reader then finds one field with one name, one value and one cursor. Test it with the reader of an iPhone and of an Android phone, because the find speaks of web pages. [Our advice, rests on K329, K330, K331, K328]
9. Keep the phone signed in for good and show this screen again only after a new code (R16, R27) or after the flat was taken off the phone (F16), because being asked again and again is what users of X05 complain about. [Our advice, rests on K200, K067, R16, R27, F16]
10. When the caretaker makes a new code while a phone of the flat is in use: put this screen in the place of whatever is open as soon as the phone hears of it, at the latest at its next touch that needs the internet, with the message above the field. R16 says the old code stops at once, so nothing can be booked from there any more. A phone without internet hears of it only when the connection is back. [Our advice, rests on R16, S01, APP]
11. When only the last try before the pause is left, add under the message (our words) “After the next wrong code the field closes for 10 minutes.”, so that nobody is locked out by surprise in front of the laundry room. [Our advice, rests on R18]
12. Store the moment at which the 10 minutes end, not the remaining seconds, so that closing and opening the app neither shortens nor restarts the pause. [Our advice, rests on R18]
13. Put the name and phone number of the person who set up the app into the phone's own storage together with the app, because the line must be readable without a connection and before anybody is signed in. [Our advice, rests on S01]
14. Send people without a code only to the caretaker, as our line says. X01 sends them to a neighbour and the app for station crews to an admin or any crew mate, because there everybody holds the same key; with us every flat has its own code, and a neighbour's code would open the neighbour's flat. [Our advice, rests on K006, K158, R17, S01]

**Open points** `open_points`

1. The caretaker changes the code while a phone of this flat has the app open on another screen: does the screen for the code appear at once, at the next touch, or only at the next opening of the app? (for spec)
2. What does the field take when somebody pastes the whole message with the code in it, and not only the 6 signs? (for spec)
3. What does the caretaker see when the touch on one of the 14 flats under “Which flat is yours?” gets no answer or the connection goes at that moment? (for spec)
4. Which keyboard do iPhone and Android offer for a code that mixes letters and digits, so that both can be typed without switching and nothing is corrected automatically? (for research)
5. When does the message about a wrong code go away and the line about the caretaker come back: at the first sign that is changed, or only after the next touch on “Get in”? (for spec)

Not found: Z07, Z08 (see what was not found).

### S03 Book a slot

full sheet; main screen; next to F02, F03, F14, S05, S04, S02.

**The first question here** `first_question`: “Which machine do I take in this slot, and do I need the dryer?” [Our package S03]

**Content, the most important first** `content`

1. At the top day and slot in large letters: “Thursday, 13 to 16”. A touch on the wrong line of the plan is noticed here, before booking. [Our package S03]
2. Below it washing machine 1 and washing machine 2, each on a line of its own (a guess): “free” and can be chosen, or the name of the flat that has it, for example “Flat 5”, or “blocked”. [Our package S03, R09, R11]
3. The chosen washing machine gets a blue dot. Only one can be chosen at a time. [Our package S03]
4. Then the tick “with dryer”, empty at the start. When another flat has the dryer in this slot, the tick is grey and beside it stands “Flat 3 has the dryer”. [Our package S03, R05, F14]
5. As long as no washing machine is chosen, the tick is grey, with “The dryer goes only with a washing machine in the same slot”. [Our package S03, R05]
6. Then one line with the bookings of the flat: “You have 1 of 2 bookings” (a guess). [Our package S03, R03]
7. Last the button “Book” across the whole width at the bottom, easy to reach with a thumb. [Our package S03]
8. When the slot has begun, “Already running, until 16 o'clock” stands directly under the hours, and booking still works (a guess). [Our package S03, R07]
9. Add the date in small letters to the day, “14 May”: the 14 days of the plan hold every weekday twice, and “Thursday” alone can be the wrong one. [Our advice, rests on S03, R07]
10. No choice of duration and no field for a name stands here, although X01 asks for a duration, because the hours of every slot are fixed and the flat books, not a person. [Our advice, rests on S03, F02, K087]
11. X06 can be set so that a slot that has already started can still be booked and a neighbour takes the rest of an empty slot. [Found K114]
12. In another booking tool a time can still look free, and the error comes only after confirming, because somebody else took it after the page had loaded (published 2026-12-21). [Found K174, K173]
13. A page with questions and answers about shared washing says that at most 5 appointments a week can be booked and that one sees how many are left. [Found K209]

**Buttons** `buttons`

1. **The line of a washing machine, for example “Washing machine 2 … free”:** Full width, one below the other under day and hours; the whole line can be touched, because the person often has only one hand free. Both lines are always there, also when a machine is taken. [Our advice, rests on S03, R02, R11]
   - Looks: ready: empty ring at the left, drawing and name, “free” at the right; chosen: blue dot in the ring, thin blue frame around the line, name in bold; not possible, taken: no ring, the name of the flat in place of “free”, for example “Flat 5”; not possible, own machine: no ring, “your flat”; not possible, blocked: no ring, the drawing for blocked beside “blocked”; while “Booking …” stands below: looks as before, does not react
   - Then: The blue dot moves to this line, the dot of the other line goes, and the tick “with dryer” can be touched from now on. Nothing is booked yet, and no other flat sees the choice.
2. **“with dryer” (tick):** Full width directly below the two machines, a square for the tick at the left; the whole line can be touched. It behaves like a button that is on or off. [Our advice, rests on S03, R05, F14, K315]
   - Looks: ready: empty square with a blue frame; set: blue square with a white tick mark, words in bold; not possible, no machine chosen: grey, below it “The dryer goes only with a washing machine in the same slot”; not possible, dryer taken: grey, beside it “Flat 3 has the dryer”
   - Then: The tick is remembered on this screen and counts only with the booking. Until then another flat can take the dryer. After the booking it can be set or removed on S05.
3. **“Book”:** At the lower edge across the whole width between the margins, always visible; it is there as long as a machine is free and the flat has fewer than 2 bookings. [Our advice, rests on S03, R02, R25, F02]
   - Looks: ready: filled blue #1D4ED8, white bold letters; not possible, nothing chosen: “Book” in grey, without further words; working: “Booking …”, pale blue, cannot be touched twice; done: S05 is open with “Booked”; replaced: with 2 bookings, without internet or with nothing free a sentence stands in its place
   - Then: The booking is made and S05 My booking opens with the word “Booked”. The machine shows the name of the flat on the phones of all others within 10 seconds (R25). The way back from S05 leads to the plan (S02) on this day, not to this screen.
4. **“My bookings”:** Directly below “You have 2 bookings. Cancel one, or wait until one is over.”, in the place and size of “Book”, only when the flat has 2 bookings. [Our package S03, R03, S04]
   - Looks: ready: white, blue frame, blue letters, so that it is not taken for “Book”
   - Then: S04 My bookings opens, to cancel one there. Afterwards the person comes to this slot again through the plan.
5. **Back (top left):** Top left below the status bar, the word “Plan” in blue, always there, because one often opens a slot only to look. [Our advice, rests on S03, S02]
   - Looks: ready: blue letters without a frame; not possible: grey while “Booking …” stands at the bottom, so that nobody leaves without knowing the result
   - Then: S02 Plan stands there as before, on the same day. Nothing is booked, choice and tick are forgotten. The way back of the phone does the same.

**States** `states`

1. Empty, Both machines are free: Both lines read “free”, the tick is grey and empty, and “Book” waits for a choice; no sentence explains it, because the two lines can be chosen as they stand. [Our advice, rests on S03, R05]
2. Other, Only one machine is free: The free washing machine is already chosen when the screen opens: the blue dot stands on its line, the tick can be touched, and “Book” is ready. [Our package F02]
3. Loading, The slot opens: The lines stand at once with the words the plan already knows; a change that comes from the server a moment later replaces the word in its line without moving anything. [Usual]
4. Waiting, The booking is on its way: The button shows “Booking …” and cannot be touched twice. [Our package S03]
5. Waiting, The other parts while it is on its way: Both lines, the tick and the way back do not react until the answer is there, because a second touch must not make a second booking. [Our advice, rests on S03, R02]
6. Failed, No answer to “Book”: “Booking …” goes, choice and tick stay. The app first looks up the bookings of the flat. The booking is there: S05 opens with “Booked”. It is not there: above the button stands “Not booked yet”, and “Try again” stands in place of “Book”. [Our advice, rests on F02, R02, R03, R25]
7. No internet, No internet: “You need a connection to book” in place of the button. Day, slot, names and tick stay readable as they were loaded last (a guess). [Our package S03, R24, APP]
8. No internet, The connection comes back: The lines are loaded again and “Book” comes back by itself, with the same choice when that machine is still free, because the person should not have to open the slot again. [Our advice, rests on R24, APP, S03]
9. Full, Nothing free in this slot: Both lines carry a flat or “blocked”. No button “Book”, the line “Nothing is free in this slot”. A booked slot stays booked, also when the machine stands empty; the way on is back to the plan. [Our package S03, R08]
10. Full, The flat has 2 bookings: In place of “Book” stands “You have 2 bookings. Cancel one, or wait until one is over.” and the button “My bookings”. [Our package S03, R03]
11. Full, The lines while the flat has 2 bookings: The lines still show who has which machine, but without rings, and the tick is grey, because nothing can be chosen. The line “You have 1 of 2 bookings” goes, because the sentence already names the number. [Our advice, rests on R03, R04, S03]
12. Too late, The slot has ended meanwhile: Rings and tick go. The button stays, with the words “This slot is over”; a touch on it opens the plan (S02). [Our advice, rests on F02, R07, S03]
13. Other, Another flat was faster: “Flat 5 was faster. Washing machine 2 is still free.” The lines are up to date, and the tick stays as it was (a guess). [Our package S03, R02]
14. Other, What is left to do after a lost race: The sentence stands directly above the line with the count. The first line now reads “Flat 5” and has lost its dot. The tick still shows its mark but is grey, with “The dryer goes only with a washing machine in the same slot”; a touch on washing machine 2 turns it blue again. Then “Book”. [Our advice, rests on S03, R02, R05]
15. Other, Another flat was faster and nothing is left: “Flat 5 was faster.” stands above “Nothing is free in this slot”, and the button is missing, because otherwise the person would try again. [Our advice, rests on R02, S03]
16. Other, Another flat took the dryer before “Book”: The mark goes, the tick turns grey with “Flat 3 has the dryer” beside it, and above the line with the count stands (our words) “Flat 3 was faster with the dryer. You can still book the washing machine.” Without the sentence somebody would book and count on a dryer that is gone. [Our advice, rests on S03, R05, R25, F14]
17. Other, The flat has one machine already: The line of that machine reads “your flat”; the other one can be booked if it is free. Both bookings may lie in the same slot (a guess). [Our package S03, R04]
18. Other, The slot is running: “Already running, until 16 o'clock” stands under the hours; everything else works as before, until the slot ends (a guess). [Our package R07, S03]
19. Not allowed, A washing machine is blocked: Its line reads “blocked”, and nobody can book it while the block lasts. The other machine can be chosen as always. [Our package R11, S03]
20. Not allowed, Blocked or closed after the slot was opened: When the caretaker was faster than “Book”, nothing is booked. A blocked machine: its line reads “blocked”, and above the count stands (our words) “Washing machine 1 has just been blocked. Washing machine 2 is still free.” A closed day: in place of the button (our words) “The laundry room has just been closed on this day”, with the way back to the plan. [Our advice, rests on R11, S03, S02, K173]
21. Done, Booked: The booking opens with the word “Booked”. What stands there: see S05. [Our package S03, S05]

**Filter and sort** `filter_sort`

1. Washing machine 1 always stands above washing machine 2, also when only the second one is free, because the order is the same as in the plan. [Our advice, rests on S03]
2. When only one washing machine is free, it is already chosen at the start; when both are free, the person chooses. [Our package F02]
3. The tick “with dryer” is empty at the start. [Our package S03]

**Component options** `components`

1. **Choice of the washing machine, Two lines with a ring:** Each machine is a line over the full width: ring, drawing, name, and at the right the word for its state; the chosen one has a blue dot in the ring. [Our advice, rests on S03, R09] Fits when: The words differ in length, from “free” to “your flat”, and have to stand beside the name; this is the case here. Our choice.
2. **Choice of the washing machine, Two fields side by side:** X02 shows every washer, dryer and drying room side by side with what is free. [Found K009, K079, Y20] Fits when: The person comes from the plan and should find the same picture; the words must then be short.
3. **Choice of the washing machine, Preset field that can be changed:** In X05 the court from the scheduler stands in a field, and a tap on it picks another court. [Found K052] Fits when: There are many things to choose from; with two machines it hides the second one behind a touch.
4. **Choice of the washing machine, Own button under each machine:** In the web calendar of X05 one clicks “Reserve \[time\]” under the court one wants. [Found K136] Fits when: Nothing else has to be chosen; here the tick for the dryer comes between choice and booking.
5. **Choice of the washing machine, One entry for both machines:** X06 advises one entry “Washing machines” with 2 places in each slot when the machines are the same: two people can book, the third sees that it is full. [Found K183] Fits when: Nobody needs to know which machine is whose. With us the plan names the flat on each machine (R09) and a single machine can be blocked (R11), so it does not fit.
6. **Dryer, Tick on the booking:** A line with a square and “with dryer”; it counts with the booking, as X05 adds a ball machine to the same reservation. The square is drawn by us: Apple's guidelines know a ready checkbox only on macOS and advise on iOS, outside of a list, a button that behaves like a toggle. [Our advice, rests on S03, R05, K054, K314, K315] Fits when: The extra belongs to the same time as the main thing, as here. Our choice.
7. **Dryer, Switch in the line:** Apple's guidelines: on iOS the switch stands only in a row of a list and needs no label of its own, because the row says what it is for. [Found K313, K314] Fits when: Something takes effect at the moment of the touch, as on a page with settings. Here the tick counts only after “Book”, and our package says tick.
8. **Dryer, Booking of its own afterwards:** In X02 one books the dryer right after the wash; X01 gives a tumble dryer a calendar of its own, and X06 advises an own entry for washer and dryer. [Found K075, K002, K184] Fits when: The dryer runs after the slot of the washing machine; here both lie in the same slot, so it does not fit.
9. **Place to finish, Fixed field at the lower edge:** White field with a thin line above it, holding the count of the bookings and “Book”; every sentence that replaces the button stands in the same field. [Our advice, rests on S03, K065] Fits when: The button must never be pushed off the screen by longer texts; this is the case here. Our choice.
10. **Place to finish, End of a sheet that sums up the booking:** X05 dims the page, slides up a white sheet with a title, a cross and a summary, and ends it with one wide button. [Found Y11] Fits when: Many things were chosen before and have to be read once more; here it is one machine and one tick.

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In X01 one taps a free time in the calendar, chooses the duration from 30 minutes to 12 hours, and confirms. [Found K087]

**Details** `app_ways.1.details`

1. Another page of X01 gives the duration as 1 to 12 hours in steps of 30 minutes, and a booking can repeat every week (both pages read 2026-12-25). [Found K001, K226]
2. In X01 a booking is visible to everybody at once after confirming, without anybody having to approve it. [Found K088]
3. In X01 every further appliance, such as a tumble dryer, gets a calendar of its own with its own rules. [Found K002]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In X02 one taps a free time on the calendar, two taps in all, and the machine is booked. [Found K105]
2. In X02 one books a dryer right after the wash, as a booking of its own. [Found K075]

**How X05 CourtReserve does it** `app_ways.3`

**Steps** `app_ways.3.steps`

1. In X05 on the phone one taps “Reservations”, “Book a Court”, chooses a reservation type if asked, finds day, time and court in the scheduler and taps “Reserve” (published 2026-10-19). [Found K051]
2. In X05 the next screen shows the details of the reservation, some already filled in, to be checked and changed before finishing. [Found K053]

**Details** `app_ways.3.details`

1. In X05 the court chosen in the scheduler is preset; a tap on the field picks another one. [Found K052]
2. In X05 ball machines and other resources can be added to the same reservation, if the plan of the player permits it. [Found K054]
3. In X05 a player can try to book over the allowed limit, then gets a warning message, and the booking is prevented. [Found K095]
4. X05 says over the limit for one day: “Validation Error: You have reached the max number of courts allowed to reserve per day.” [Found K102]
5. A user of X05 reports (2026-04-24) that the “Save” button was hidden on an iPhone 13 mini when coming from a waitlist notification, so the booking could not be completed. [Found K065]
6. A user of X05 writes (2026-01-27) that all courts are reserved within one second of opening, so that nobody can book by hand. [Found K064]

**How X06 bookpoint does it** `app_ways.4`

**Details** `app_ways.4.details`

1. In X06 the reasons for a limit stand in “House rules”, which everyone sees when they book. [Found K117]

#### Y11 CourtReserve, Review booking sheet over a venue page, Seen, 2026-12-25

Helps S03, F02.

A venue page with photo, facts and tabs is dimmed behind a bottom sheet that sums up the booking and ends in one wide reserve button.

- **Venue photo, 0 to 22% of the height:** photo, top, edge to edge, full width, about 22% of the height, plain, holds: courts in a hall; back button, top left over the photo, about 11% of the width, translucent rounded square, holds: chevron; share and save, top right over the photo, about 23% of the width, translucent rounded pill, holds: two symbols.
- **Venue facts, 22 to 37% of the height:** nothing for us (not described, or something our app leaves out).
- **Tabs, 37 to 43% of the height:** row of five text tabs, full width, about 88% of the width, chosen one bold with underline, holds: booking, activities, instructors, join, info.
- **Sheet head, 43 to 52% of the height:** bottom sheet, lower part, full width and a little beyond the page, about 57% of the height, white, large rounded top corners, holds: holds the rest; title and close, one row, title about 30% of the width, bold; cross at right, holds: review booking.
- **Choice, 52 to 67% of the height:** summary line, left, about 72% of the width, small grey, holds: sport, day, time, length, players; label, below, small, grey capitals, holds: reservation type; drop-down, full width, about 93% of the width, 6% of the height, outlined rounded, holds: people symbol, singles, player range, chevron.
- **Summary, 67 to 87% of the height:** nothing for us (not described, or something our app leaves out).
- **Action, 87 to 100% of the height:** nothing for us (not described, or something our app leaves out).

**Above what:** The sheet lies over the dimmed venue page.  

**After a touch**

- On cross: Closes the sheet.
- On drop-down: Changes the reservation type.

**Colours**

- sheet: white #FFFFFF
- action: black #000000
- text: near black #111111
- labels: grey #9A9A9A
- lines: light grey #E5E5E5
- dimmed page: grey veil over the venue page

**Text sizes:** Total price largest bold; venue name and sheet title bold; values semibold; labels and summary small grey.  
**Density:** Roomy sheet with clear blocks.  

**States**

- first tab active
- sheet open, page dimmed

**Good**

- Everything chosen is repeated once before the booking is made.
- Labels left and values right are read in one sweep.

**Not to take**

- their caption, photo and symbols
- venue name and texts
- prices and payment, which belong to them

#### Y20 LaundryShare, The calendar for booking a slot, Described, 2026-12-25

Helps S03. Read on page Q002. Finds: K009, K075, K105, K021, K079.

The calendar shows every washer, dryer and drying room side by side.

- **Calendar (height not given by the lines), 20 to 80% of the height:** calendar columns, side by side, holds: every washer, dryer and drying room, with what is free.

**After a touch**

- On A free time on the calendar: Two taps and the machine is booked
- On After booking a wash: A dryer can be booked right away

**States**

- Free time

**Good**

- All machines are seen side by side, so one sees what is free
- Booking takes two taps

**Layouts for our screen** `our_layouts`

**1. Lines to choose from:** A page like a slip to fill in: day and hours, two machines as lines, the dryer as a third line with a tick, the button below. [Our advice, rests on K009, K065]

Good when: Somebody has to compare names, states and the note about the dryer without anything being cut short.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; way back, left below the status bar, 5% margin, letters 2% of the height, touch area 25% of the width, blue letters, no frame, holds: “Plan”.
- **Day and slot, 11 to 27% of the height:** two lines of text, left, 5% margin, “Thursday” 3.5% of the height, “13 to 16” 6% of the height, bold, #14263A, holds: “Thursday” with “14 May” small beside it, and below it “13 to 16”; when the slot has begun, small below it “Already running, until 16 o'clock”.
- **Washing machines, 27 to 53% of the height:** line of washing machine 1, edge to edge, full width, 13% of the height, white, thin line above and below, no ring, holds: blue drawing of a washing machine, “Washing machine 1” in quiet letters; at the right end “Flat 5” bold; line of washing machine 2, edge to edge directly below, full width, 13% of the height, white, thin blue frame because it is chosen; ring of 3% of the height at the left edge with a blue dot, holds: drawing, “Washing machine 2” bold; at the right end “free”.
- **Dryer, 53 to 70% of the height:** line with a tick, edge to edge, 3% gap above, full width, 10% of the height, white, thin line above and below; square of 4% of the height with a blue frame at the left, grey when it cannot be set, holds: drawing of a dryer, “with dryer”; if another flat has it, at the right end “Flat 3 has the dryer”; note line, below the line, 5% margin, letters 1.8% of the height, plain, #506478; empty when a machine is chosen, holds: “The dryer goes only with a washing machine in the same slot”.
- **Free ground, 70 to 80% of the height:** sentence after a lost race, 5% margin, directly above the booking field, otherwise the zone is empty, 90% of the width, 8% of the height, white, thin blue frame, square corners, bold letters, holds: “Flat 5 was faster. Washing machine 2 is still free.”.
- **Booking, 80 to 100% of the height:** text line, above the button, 5% margin, letters 2% of the height, plain, #506478, holds: “You have 1 of 2 bookings”; filled button, centred, 5% margin, above the lower edge of the phone, 90% of the width, 8% of the height, filled #1D4ED8, square corners, no shadow, bold letters #FFFFFF, holds: “Book”; after the touch “Booking …” on pale blue; with 2 bookings the sentence takes the place of the count in two lines and “My bookings” that of the button, white with a blue frame.

**Fixed:** The way back at the top and the field with the count and “Book” at the lower edge.  
**Scrolls:** Hours, machines and tick scroll up and down between them when large letters are set on the phone; otherwise nothing scrolls.  
**Above what:** Everything lies on one level; after a lost race the sentence pushes in above the count and covers nothing.  
**Style:** Ground #F4F8FC, lines #FFFFFF with thin straight strokes, square corners. #1D4ED8 fills only “Book”, the dot and the set tick; words of machines that are taken stand in #506478.  

**After a touch**

- On A line with a free machine: The blue dot moves there, and the tick can be touched.
- On A line with the name of a flat or “blocked”: Nothing happens; the word at the right end is the reason.
- On “with dryer”: The tick is set or removed; it counts with the booking.
- On “Book”: “Booking …”, then S05 My booking with “Booked”.
- On “Plan” at the top left: The plan stands there on the same day, nothing is booked.

**2. Sheet over the plan:** The slot slides up as a sheet from below, and the line of the plan it belongs to stays visible above it. [Our advice, rests on Y11, K053]

Good when: The person tries several slots one after the other and wants to be back in the plan with one touch.

- **Plan behind, 0 to 36% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; part of the plan, below the status bar, edge to edge, moved so that the touched slot is visible, full width, 31% of the height, pale; the line of the touched slot in full colour with a blue frame, holds: the lines “10 to 13” and “13 to 16” with their fields.
- **Sheet head, 36 to 48% of the height:** title, left, 5% margin, letters 4% of the height, bold, #14263A, holds: “Thursday, 13 to 16”; small below it “14 May”, and when the slot has begun “Already running, until 16 o'clock”; word to close, right, 5% margin, letters 2% of the height, touch area 20% of the width, blue letters, no frame, holds: “Close”.
- **Machines, 48 to 68% of the height:** two lines with a ring, one below the other, edge to edge, each full width, 10% of the height, white, thin line in between; ring at the left, with a blue dot when chosen; no ring on a machine that is taken, holds: “Washing machine 1 … Flat 5” and “Washing machine 2 … free”.
- **Dryer, 68 to 79% of the height:** line with a tick, edge to edge, full width, 10% of the height, white, thin line above; square with a blue frame at the left, grey when it cannot be set, holds: “with dryer”; beside it, if somebody has it, “Flat 3 has the dryer”; without a chosen machine small below “The dryer goes only with a washing machine in the same slot”.
- **Booking, 79 to 100% of the height:** text line, above the button, 5% margin, letters 2% of the height, up to two lines, plain, #506478; a sentence after a lost race in bold #14263A, holds: “You have 1 of 2 bookings”; after a lost race “Flat 5 was faster. Washing machine 2 is still free.” above it; filled button, centred, 5% margin, at the lower edge of the sheet, 90% of the width, 8% of the height, filled #1D4ED8, square corners, white bold letters, holds: “Book”.

**Fixed:** The sheet with all its parts; the plan behind it stands still.  
**Scrolls:** Nothing scrolls with normal letters; with large letters the lines inside the sheet scroll above the button.  
**Above what:** The white sheet with square corners and a thick blue line at its upper edge lies over the plan; the plan behind it turns pale, only the touched line keeps its full colour.  
**Style:** Pale blue plan above, white sheet below; #1D4ED8 fills only “Book”, the dot and the set tick. No round corners and no shadow: the blue line alone separates sheet and plan.  

**After a touch**

- On The pale plan or “Close”: The sheet slides down, the plan stands there as before, nothing is booked.
- On Swipe the sheet down: The same as “Close”; while “Booking …” stands there, the sheet does not move.
- On A line with a free machine: The blue dot moves there.
- On “with dryer”: The tick is set or removed; it counts with the booking.
- On “Book”: “Booking …”, then S05 My booking with “Booked”.

**3. Two large fields:** The two washing machines stand side by side as large fields as in the plan, the dryer lies as one wide field under both. [Our advice, rests on Y20, K009, K079]

Good when: The person stands with a basket in the arm and hits only large areas with the thumb.

- **Head, 0 to 10% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, signs in #14263A, holds: time, signal and battery of the phone; way back, left below the status bar, 5% margin, letters 2% of the height, blue letters, no frame, holds: “Plan”.
- **Day and slot, 10 to 22% of the height:** text line, centred, letters 4.5% of the height, bold, #14263A, holds: “Thursday, 13 to 16”; small below it “14 May”, and when the slot has begun “Already running, until 16 o'clock”.
- **Two machines, 22 to 56% of the height:** field of washing machine 1, left half, 5% margin outside, 2% gap to the right field, 44% of the width, 32% of the height, filled with the pale #F4F8FC, thin line, square corners, holds: on top the blue drawing with “Washing machine 1”; large in the middle “Flat 5”; field of washing machine 2, right half, 5% margin outside, 44% of the width, 32% of the height, white, thick blue frame because it is chosen, square corners; ring with a blue dot at the lower edge, holds: on top the blue drawing with “Washing machine 2” bold; large in the middle “free”.
- **Dryer, 56 to 72% of the height:** wide field with a tick, under both fields, 5% margin, 90% of the width, 13% of the height, white, thin blue frame, square corners; grey line instead of the frame while it cannot be set, holds: drawing of a dryer, a square to tick, “with dryer”; if another flat has it, the square is grey and beside it stands “Flat 3 has the dryer”; without a chosen machine “The dryer goes only with a washing machine in the same slot”.
- **Booking, 72 to 100% of the height:** text line, above the button, centred, letters 2% of the height, up to two lines, plain, #506478, holds: “You have 1 of 2 bookings”; after a lost race “Flat 5 was faster. Washing machine 2 is still free.” in bold; filled button, centred, 5% margin, above the lower edge of the phone, 90% of the width, 11% of the height, filled #1D4ED8, square corners, white bold letters, holds: “Book”.

**Fixed:** The way back at the top, the count and “Book” at the lower edge.  
**Scrolls:** Nothing scrolls; with large letters the fields grow and the middle scrolls up and down.  
**Above what:** Everything lies on one level; the sentence after a lost race takes the place of the count.  
**Style:** The chosen field has a thick blue frame and the blue dot, not a blue filling, because a filled blue field means “booked by my flat” in the plan. “Book” is the only large filled surface.  

**After a touch**

- On The field of a free machine: It gets the thick blue frame and the dot, the other one loses them.
- On The field of a machine that is taken or blocked: Nothing happens.
- On The wide field of the dryer: The tick is set or removed.
- On “Book”: “Booking …”, then S05 My booking with “Booked”.
- On “Plan” at the top left: The plan stands there on the same day, nothing is booked.

**Left open by the app's package** `left_open`

1. How does “Book” look and what does it say while no washing machine is chosen? Our proposal: “Book” in grey, without further words. [Our advice, rests on S03]
2. Two flats book different machines at the same moment, both with the dryer: is the later booking made without the dryer, or not made at all? The rules name only the race for the same machine. Our proposal: it is made without the dryer, and S05 says so beside “Booked”, because the washing machine is what the flat came for. [Our advice, rests on R02, R05, S05]
3. The flat already has one machine in this slot with the dryer and now books the second one: what stands at the tick? One tick is enough for both. Our proposal: a grey tick with the mark in it, and beside it “Your flat has the dryer”. [Our advice, rests on R05, S03]
4. What does the line “with dryer” say when only the dryer is blocked? Our proposal: a grey tick and beside it the drawing and “blocked”, as with a washing machine; the washing machine can be booked without it. [Our advice, rests on S03, R11]

**Advice** `advice`

1. Take layout a, because each machine has a whole line there, wide enough for “free”, “Flat 5”, “your flat” or “blocked” and for the note about the dryer, and the button lies under the thumb. [Our advice, rests on S03, K009, R09]
2. Fix “Book” and the line above it at the lower edge outside the part that scrolls, because on a small phone the button of X05 was hidden and the booking could not be finished. [Our advice, rests on K065, S03]
3. X02 needs two taps, X05 goes through the home screen, “Book a Court”, the scheduler and a page with details. Ours has three touches (F02): slot, machine, “Book”. With a machine already chosen (only one is free) the second one falls away. Add no page to check the booking: day, machine and tick stand on this one. [Our advice, rests on K105, K051, F02, K052]
4. Say before the touch that a third booking is not possible, by putting the sentence in place of “Book”, and not after the try as X05 does, because the person stands there with a full basket. [Our advice, rests on R03, K095, K102, K134]
5. After a lost race stay on this screen and name what is still free, “Flat 5 was faster. Washing machine 2 is still free.”, because the message of another tool, “This time is not available. Please return and select a new slot.”, sends the person back to search. [Our advice, rests on R02, K173, K175]
6. When several reasons stand against “Book” at once, show only one, in this order: the slot is over; no internet; “Nothing is free in this slot”; “You have 2 bookings. …”. Cancelling a booking does not help when nothing is free, so nobody should be sent to do it. [Our advice, rests on S03, R24, R07, R03]
7. When another phone of the same flat makes the second booking while this slot is open, put the screen into the state with 2 bookings within 10 seconds and write above it (our words) “Another phone of your flat has just booked.” The same stands there when “Book” was touched a moment before; nothing is booked then. [Our advice, rests on R03, R25, S03]
8. Give “Booking …” 10 seconds, the time in which a change has to be seen on every other phone (R25). Then look up the bookings of the flat before “Try again” can be touched, because a second try could otherwise use up the second booking by mistake. [Our advice, rests on R03, R02, R25, F02]
9. When the phone was locked or the app was closed while “Booking …” stood there, look up the bookings first at the next opening. This screen still open: S05 with “Booked”, or “Not booked yet” with the button “Try again”. The app started anew: the plan (S02) opens, and the blue field with the own flat is the answer. [Our advice, rests on S03, S02, S05, F02]
10. While the slot is open, change the words in the lines in place within 10 seconds, and take the blue dot away when the chosen machine is taken meanwhile, because “Book” must not promise a machine that is gone. A user of X05 complains (2025-12-05) that a page does not update and has to be left and opened again. [Our advice, rests on R25, S03, K203]
11. Leave the lines of taken and blocked machines on the screen with their word. Some calendars hide what is taken, and X05 only greys it out; here the name of the flat says at which door to ring. [Our advice, rests on K204, K137, R09]
12. Do not give the dryer a line that can be booked like the machines, although X01 and X02 book it separately, because here it is a tick on the booking of a washing machine. [Our advice, rests on R05, K002, K075]
13. Write no list of house rules on this screen, although X06 shows one at booking: each rule stands here as one sentence at the moment it stops somebody, for example at the grey tick. [Our advice, rests on K117, S03]
14. Let “Book” work until the slot ends, without a limit before it, although X06 speaks of 30 minutes before the end as an example, because the rule allows it until the slot ends. [Our advice, rests on R07, K190]
15. End a full slot with “Nothing is free in this slot”; a waiting list, as X02 has it, is wanted later and not in the first version. [Our advice, rests on K106, S03]

**Open points** `open_points`

1. What does the person read after “Book” when no other flat was faster, but the caretaker has blocked the chosen machine or closed the day in the meantime? (for spec)
2. The app is closed or the phone is locked while “Booking …” stands there: what does the person find when the app is opened again, and how do they learn whether the booking was made? (for spec)
3. What does the person read when another phone of the same flat has made the second booking while this slot was open, and “Book” is touched then? (for spec)
4. After a lost race no washing machine is chosen any more but the tick “with dryer” stays: does it look set and grey, with the line “The dryer goes only with a washing machine in the same slot”, or set and blue? (for spec)
5. The tick “with dryer” is set but not booked yet, and another flat gets the dryer: does the tick vanish without a word, or which sentence says it, and where does it stand? (for spec)
6. After how many seconds without an answer does “Booking …” end and the app look up whether the booking was made? (for spec)

### S05 My booking

full sheet; main screen; next to F05, F04, F14, F12, F02, F11, F13, S04, S02, S03.

**The first question here** `first_question`: What exactly have I booked, and can I still change it? [Our package S05]

**Content, the most important first** `content`

1. On top stand day and slot in large letters, and the washing machine: “Thursday, 13 to 16, washing machine 1”. This answers “what have I booked”. [Our package S05]
2. The hours are the largest letters of the screen, the name of the day and “Washing machine 1” are bold and one step smaller. They stand in the blue of the own flat (#1D4ED8, letters #FFFFFF), so that the booking looks here as it does in the plan. [Our advice, rests on S05, APP]
3. Write the date beside the name of the day, one step smaller, for example “Thursday, 14 January”. A booking on this Thursday and one on the next would otherwise read the same. The question may keep the short words “Cancel Thursday, 13 to 16?” as long as the date stays readable above it. [Our advice, rests on S05]
4. Below the booking stands the tick “with dryer”, set or empty as the flat left it. It can be set and removed until the slot ends, as long as no other flat has the dryer in that slot (a guess). [Our package S05, R06]
5. When another flat has the dryer in this slot, the tick is grey and “Flat 3 has the dryer” stands beside it. So the person knows at which door to ring. [Our package F14, S05]
6. One line says what this phone will do: “Reminder at 12 o'clock on this phone”, or “No reminder” when it is off or too late. The reminder comes 60 minutes before the slot starts, for the slot at 7 o'clock at 20 o'clock the evening before (a guess). [Our package S05, R21]
7. For the slot at 7 o'clock write “Reminder at 20 o'clock the evening before, on this phone”. With the hour alone the person would read it as the evening after the washing. [Our advice, rests on R21, S05]
8. Above the button stands “Other time? Cancel and book again.”, because another machine or another time is only possible by cancelling and booking again. [Our package S05]
9. At the bottom stands “Cancel booking” in blue letters on white. Only the flat itself can cancel, from any of its phones, until the slot ends. [Our package S05, R10]
10. Small below “Cancel booking” stands until when it goes: “until 16 o'clock”. “Can I still change it?” is half of the first question, and a button that can be touched does not say how long. [Our advice, rests on R10, S05]
11. Directly after booking, “Booked” with a tick mark stands on top, above the day. [Our package S05]
12. While the slot is running, “Now, until 16 o'clock” stands in place of day and hours; cancelling and the dryer tick still work. [Our package S05]
13. The caretaker sees nothing more here than any other flat: the caretaker cannot cancel the single booking of another flat. To cancel for another flat is wanted later and is not in the first version. [Our package R10, APP]
14. M01 “Your washing time starts {today or tomorrow} at {start}: {machine}.” and M03 “The dryer is blocked. Your booking on {day}, {slot}, stays, but without the dryer.” open this screen with the booking they speak of. With two bookings in the same slot M01 comes once and opens the one on washing machine 1. [Our package M01, M03]
15. A help page of another booking service says that a touch on a message on the phone opens the app at what it is about, such as the booking. [Found K170]
16. For the build: a help page about messages shows how the app reads a url from the data of the touched message and pushes that route, “router.push(url)”. [Found K274]
17. Give M01 and M03 the number of the booking in that url, not the day and the slot. The booking may have fallen away or been cancelled since, and then the screen can say “This booking no longer exists” instead of opening someone else's slot. [Our advice, rests on K274, M01, M03, R12]

**Buttons** `buttons`

1. **“with dryer” (tick):** A row over the full width below the booking, the square for the tick at the left, the words beside it. The whole row can be touched, because one hand holds the basket. It is there until the slot ends. [Our advice, rests on S05, R05, R06, F14]
   - Looks: ready, not set: empty square with a blue frame, “with dryer”; ready, set: blue square with a white tick mark, “with dryer” in bold; not possible, another flat has it: grey square, “Flat 3 has the dryer” beside it; not possible, dryer blocked: grey square, “Dryer blocked” beside it; not possible, no internet: square and words grey, below them “You need a connection to change this”; working: the new state stands at once and cannot be touched until the answer is there; done: the tick stands or is gone, no further sentence
   - Then: The change counts at once and the plan (S02) shows it on every phone within 10 seconds. After removing it another flat can take the dryer in this slot, and then this flat cannot set the tick again. The row on My bookings (S04) changes to “with dryer” or “without dryer”.
2. **“Cancel booking” (at the bottom):** At the bottom, over the full width between the margins, in reach of the thumb and outside the part that scrolls. It is there until the slot ends. [Our advice, rests on S05, R10, R24, APP, F05]
   - Looks: ready: white, blue frame, blue letters, square corners; small below it “until 16 o'clock”; not possible, no internet: grey letters and frame, below it “You need a connection to change this” in the place of the small “until 16 o'clock”; not there: when the washing time is over or the booking no longer exists; working: does not occur here, the question comes first
   - Then: The question “Cancel Thursday, 13 to 16?” opens. Nothing is cancelled yet, and nobody else sees anything.
3. **“Cancel booking” (in the question):** In the question “Cancel Thursday, 13 to 16?”, upper one of the two buttons, over the full width of the question; only while it is open. This touch is the one that counts. [Our advice, rests on S05, R10, R04, R25, K311, K453]
   - Looks: ready: filled blue, white letters; working: grey, “Cancelling …”, neither button can be touched; done: the question is closed and My bookings stands there; not possible: when the connection has gone meanwhile, grey with “You need a connection to change this”
   - Then: The slot is free again at once, a dryer tick set on this booking goes with it, and the booking stops counting towards the 2. S04 My bookings opens without this row. Within 10 seconds the neighbours see the machine free in the plan, and another phone of the flat that has this booking open reads “This booking no longer exists”.
4. **“Keep it”:** In the same question, lower one of the two buttons, as large as “Cancel booking”, nearest to the thumb, so that a touch by mistake costs nothing. [Our advice, rests on S05, K312, K452]
   - Looks: ready: white, blue frame, blue letters; touched: filled blue, white letters
   - Then: The question closes, the booking stays exactly as it was. A touch on the pale screen beside the question does the same.
5. **“My bookings” (in the screen):** Only in the state “This booking no longer exists”, below the reason, over the full width between the margins. [Our package S05, S04]
   - Looks: ready: filled blue, white letters; not possible: does not occur, the list opens without internet too
   - Then: S04 My bookings opens. What stands there about a booking that has fallen away: see S04.
6. **“Yes” (question about messages):** Right half of the block “Shall the phone remind you and tell you when a booking falls away?”, only after the first booking made on this phone (a guess). [Our package R29, S05]
   - Looks: ready: filled blue, white letters; working: the phone's own question lies over the screen; done: the block is gone, the reminder line stands as before
   - Then: Only now does the phone itself ask for its permission. The block does not come again on this phone; the other phones of the flat are asked for themselves.
7. **“Not now” (question about messages):** Left half of the same block, equally large (a guess). [Our package R29, S05]
   - Looks: ready: white, blue frame, blue letters; done: the block is gone, the reminder line reads “No reminder”
   - Then: The phone does not ask for its permission. The booking stays as it is.
8. **Back (top left):** Top left below the status bar, as a word with the place it leads to: “Plan” or “My bookings”. Always there, because the way back differs with the way in. [Our advice, rests on S05, S02, S04]
   - Looks: ready: blue letters without a frame
   - Then: “Plan” opens S02 on the day of this booking, also directly after “Booked”. “My bookings” opens the list S04. Who came by a message goes back to My bookings. The booking stays as it is.
9. **The strip with M01:** At the top, over the full width, for 5 seconds, when the reminder arrives while the app is open. [Our advice, rests on M01]
   - Looks: ready: white with a blue frame, the words of M01 in #14263A; done: gone after 5 seconds or after a touch
   - Then: A touch opens this screen with the booking M01 speaks of. When exactly this booking is already open, the strip comes too, and a touch on it only closes it, because there is nothing further to open.

**States** `states`

1. Empty, No booking to show: Cannot happen by itself: the screen opens only from a booking or from a message about one. When that booking is gone, “This booking no longer exists” stands there. [Usual]
2. Loading, Booking opens from a message: Coming from the plan or the list, the words are there at once. Coming from a message, grey empty fields stand in the place of the day, the machine and the tick until the booking is loaded, and the button at the bottom is grey. [Usual]
3. Failed, A change did not go through: An answer comes, but it says no: the tick goes back to its old state, or the question closes, and “That did not work. Your booking is unchanged.” stands above the button. The sentence is our proposal, the package has none for this case. [Our advice, rests on S05, R24]
4. Failed, Sent, but no answer comes: After “Cancel booking” the button stays grey with “Cancelling …”. When no answer comes, the app asks for the booking anew before it claims anything, and “We are checking whether it is cancelled.” stands above the button. Booking gone: S04 opens. Booking still there: “That did not work. Your booking is unchanged.” No connection at all: “You need a connection to change this”, and the check runs by itself when the connection is back. [Our advice, rests on S05, R10, R24]
5. No internet, No internet: Day, slot, machine and tick stay readable as loaded last, with the time of loading, “As of 14:05”. Tick and button are grey, and “You need a connection to change this” stands with them (a guess). Nothing is kept and sent later. [Our package R24, S05]
6. Full, Everything taken: Cannot happen for the washing machine: it already belongs to this flat. Only the dryer can be taken by another flat; see “Another flat has the dryer”. [Usual]
7. Too late, The slot is over: “This washing time is over” stands there, without buttons. The same is shown to whoever touches a reminder too late. [Our package S05, R10]
8. Too late, The slot ends while the screen is open: The screen changes by itself to “This washing time is over”: tick, button and “Other time? Cancel and book again.” go. An open question “Cancel Thursday, 13 to 16?” closes too, because there is nothing left to give back. [Our advice, rests on S05, R10, R06]
9. First time, First booking on this phone: After the first booking on this phone the screen asks “Shall the phone remind you and tell you when a booking falls away?” with “Yes” and “Not now”. Only after “Yes” does the phone itself ask (a guess). [Our package R29, S05]
10. First time, Where the question about messages stands: As a block below the booking and the reminder line, never as a window: “Booked” and the day stay visible above it, because the person first wants to know that the booking holds. [Our advice, rests on R29, S05]
11. Done, Just booked: “Booked” with a tick mark stands at the very top, below it the booking as always. No button confirms it, because nothing is left to do. [Our package S05]
12. Done, Cancelled: My bookings (S04) opens without the row and with the lower count (a guess for the counting). “Cancelled” stands there for 3 seconds. [Our package F05, S05, S04, R04]
13. Not allowed, The dryer is blocked: The tick has fallen away; day, slot and washing machine stay (a guess). [Our package R13, M03, S05]
14. Not allowed, What stands at the tick: The tick stays there, grey, with “Dryer blocked” beside it. The same words stand there when the booking never had the dryer, because in both cases nobody can tick it now. When the dryer is open again, the empty tick “with dryer” comes back; it is not set by itself. [Our advice, rests on F14, R13, S05]
15. Other, Another flat has the dryer: The tick is grey with “Flat 3 has the dryer” beside it. When that flat gives it back, this flat can set the tick (a guess). [Our package F14, R05, R06]
16. Other, Two flats set the tick at once: The later flat sees its tick go again and reads “Flat 3 was faster with the dryer. Your washing machine is still booked.”, because the first tick counts and the person must not fear for the booking. [Our advice, rests on R05, R06, APP]
17. Other, Both washing machines in the same slot: One tick is enough. On the booking without it stands “Dryer is on your other booking” in place of the tick, so that nobody looks for a second dryer. When the booking with the tick is cancelled, the question adds “The dryer is given back too.”, and afterwards the tick can be set on the other booking as long as no other flat has taken it. [Our advice, rests on R05, R04, APP, F14]
18. Other, Cancelled elsewhere or fallen away: “This booking no longer exists” stands in place of the details, below it the reason and the button “My bookings”. [Our package S05]
19. Other, The words of the reason: Three cases, one sentence each: “Washing machine 1 is blocked.”, “The laundry room is closed on Thursday.”, and after a cancellation on another phone “Your flat has cancelled it on another phone.” Then nobody suspects a neighbour, because only the flat itself can cancel. [Our advice, rests on S05, R10, R12, R14]
20. Other, The slot is running: “Now, until 16 o'clock” stands in place of day and hours; “with dryer” and “Cancel booking” can still be touched until the slot ends. [Our package S05, R10]

**Component options** `components`

1. **Booking (main part), Filled blue field with day, hours and machine:** One field over the full width in the blue of the own flat, the hours as the largest letters, day and washing machine bold; nothing in it can be touched. [Our advice, rests on S05, APP] Fits when: The person looks for one second, with a basket in the arm. The same blue as in the plan says “yours”. This is the case here.
2. **Booking (main part), List with label left and value right:** Ruled lines “Day”, “Hours”, “Machine”, “Dryer”, “Reminder”, the label quiet at the left, the value bold at the right. [Our advice, rests on S05] Fits when: All five facts are equally important, or a further line is added later.
3. **Booking (main part), Details page behind “Details”:** In X05 the booking stands on the court calendar, and a click on “Details” shows it. [Found K141] Fits when: The calendar has no room for the facts. In our plan the field itself opens the booking, so no extra word is needed.
4. **Dryer, Row with a square to tick:** A square at the left and “with dryer” beside it; the touch counts at once, without a button to save. [Our advice, rests on S05, R06] Fits when: There is one yes or no and it counts at once. This is the case here.
5. **Dryer, Second booking for the dryer:** In X02 the dryer is booked as a step of its own right after the wash. [Found K075] Fits when: The dryer has its own times. In our app it belongs to the slot of the washing machine, so this does not fit.
6. **Way to cancel, Button at the end of the page, always visible:** In X05 the cancel option stands at the bottom of the confirmation page: “Cancel Reservation” is active inside the allowed time, outside it a disabled “Cancellation Closed” stands there. [Found Y21, K060, K061, K085] Fits when: The person has to see at every moment whether cancelling is possible. This is the case here.
7. **Question before cancelling, Sheet from the lower edge:** Apple describes it for confirming an operation that destroys something, and for choices about an action the person has started on purpose: on small screens the sheet slides up from the bottom, the destroying choice stands at the top in red, the button to go back at the bottom. [Found K309, K310, K311, K312, K449] Fits when: The person has just touched “Cancel booking” and holds the phone in one hand; both answers lie near the thumb. This is the case here, with blue in place of red.
8. **Question before cancelling, Window in the middle:** Apple describes an alert for an uncommon action that destroys something and cannot be undone, in case it was started by accident. The button to go back stands at the leading side of a row or at the bottom of a stack; when the person chose the action on purpose, the confirming button does not get the destructive look. [Found K448, K450, K452] Fits when: The touch often happens by accident. The window lies further from the thumb and covers more of the booking.
9. **Question before cancelling, Question in place of the button:** The button field at the bottom turns into the question with its two buttons; nothing opens, and day and hours stay readable above. [Our advice, rests on S05] Fits when: The person should compare the question with the booking and keep the thumb where it is.

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. To cancel in X05 on the web, one clicks “MY PROFILE” at the top right, finds the reservation by date and time, clicks “DETAILS”, then the red button “CANCEL RESERVATION” at the upper left, then “CANCEL RESERVATION” once more. [Found K289]
2. To cancel one date of an event in X05, one opens the booking card in “My Bookings” with “Edit Registration”, taps “Withdraw”, may write into “Withdraw Reason” and taps “Withdraw” again (published 2026-10-19). [Found K126]
3. To change a reservation in X05, a member opens “Reservations”, “My Reservations”, clicks “Edit Reservation” and lands on the Reservation Details page, where the booking can be edited. [Found K139, K180]

**Details** `app_ways.1.details`

1. X05 writes the time limit in words where cancelling is allowed, for example “Players can cancel up to 24 hours in advance” (published 2026-12-09). [Found K058]
2. Where cancelling is not allowed, X05 says so in a message and shows “Cancel Reservation” disabled; when only the time is over, it shows “Cancellation Closed” disabled. [Found K060, K059]
3. X05 has a setting that stops members from editing a reservation when less than a chosen number of hours remain until it starts. [Found K182]
4. In X05 the admins decide whether members may change all fields after booking or only single ones such as “Reservation Type” or “Date”. [Found K181]
5. A user of X05 reports (2026-04-24) that the “Save” button was hidden on an iPhone 13 mini after a waitlist notification, so the booking could not be completed. [Found K065]

**How X02 LaundryShare does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In X02 a person books a dryer right after booking the wash, “Wash and dry in one go”. [Found K075]

**Details** `app_ways.2.details`

1. X02 shows the next wash in a widget on the Home Screen of the phone. [Found K017]

**How X04 JoulesCloud does it** `app_ways.3`

**Details** `app_ways.3.details`

1. X04 has a cut-off time before the start for cancelling and for changing a booking. [Found K032]
2. X04 opens dialogs with the details for reserving, cancelling and changing a reservation. [Found K084]

**How X06 bookpoint does it** `app_ways.4`

**Steps** `app_ways.4.steps`

1. In X06 cancelling takes one tap in the app; its page advises asking people to cancel what they will not use. [Found K115]

**Details** `app_ways.4.details`

1. X06 shows “Access details”, such as the door code or where the key is, only to people with a confirmed booking on that day. [Found K193]

#### Y21 CourtReserve, The booking confirmation and reservation details page, Described, 2026-12-25

Helps S05. Read on page Q020. Finds: K059, K060, K061, K085, K289, K126, K127, K055, K141.

The cancellation information and the cancel option stand at the bottom of the confirmation page.

- **Bottom of the confirmation page, 80 to 100% of the height:** cancellation information, at the bottom of the page, holds: when and whether the booking can be cancelled; option 'Cancel Reservation' or 'Cancellation Closed', with the cancellation information, holds: active inside the allowed window; disabled outside it.

**After a touch**

- On Active 'Cancel Reservation': The booking is cancelled; on one web system it is tapped a second time to confirm
- On 'Edit Reservation': The Reservation Details page opens for changes
- On 'Details' on a reservation in the calendar: The reservation is shown

**Colours**

- cancel a reservation (button, on one web system, upper left of the details): red

**States**

- 'Cancel Reservation' active
- 'Cancellation Closed' disabled
- Message that the reservation cannot be canceled, 'Cancel Reservation' disabled

**Good**

- When cancelling is not allowed, the option stays visible but disabled, with a message

**Not to take**

- The texts of their buttons

#### Y22 LaundryShare, The booking calendar, Described, 2026-12-25

Helps S05. Read on page Q002. Finds: K017, K075, K021, K079, K105, K012.

The calendar shows every washer, dryer and drying room side by side.

- **Calendar (height not given by the lines), 20 to 80% of the height:** calendar columns, side by side, holds: every washer, dryer and drying room, with what is free.

**After a touch**

- On A free time on the calendar: Two taps and the machine is booked
- On After booking a wash: A dryer can be booked right away

**States**

- Free time
- Machine out of order

**Good**

- All machines are compared side by side
- Booking takes two taps
- A Home Screen widget shows the next wash

**Layouts for our screen** `our_layouts`

**1. Blue field on top:** The booking is one blue field at the top, the dryer a line below it, cancelling the last thing at the bottom. [Our advice, rests on Y21, K061, K309, K312]

Good when: The person wants to read the booking at a glance and changes only the dryer.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; way back, left below the status bar, 5% margin, letters 2% of the height, touch area 30% of the width and 6% of the height, blue letters, no frame, holds: “Plan” or “My bookings”, the place one came from.
- **Booking, 11 to 42% of the height:** filled field, edge to edge, fills the zone, full width, 31% of the height, filled #1D4ED8, square corners, no shadow, letters #FFFFFF, left with 5% margin, holds: “Thursday” bold with “14 January” one step smaller beside it; below it “13 to 16” as the largest letters, 7% of the height; below it “Washing machine 1” bold; line “Booked”, top of the blue field, 5% margin, only directly after booking, letters 2.5% of the height, white letters on blue, a white tick mark before the word, holds: “Booked”.
- **Dryer, 42 to 56% of the height:** row with a tick, edge to edge directly below the field, full width, 9% of the height, white, thin line above and below; left a square of 4% of the height with a blue frame, filled blue with a white tick mark when set, holds: the square, beside it the blue drawing of a dryer and “with dryer”; when another flat has it, the square grey and “Flat 3 has the dryer”; note line, below the row, 5% margin, letters 1.8% of the height, one line, plain, #506478, holds: empty when all is well; without internet “You need a connection to change this”.
- **Reminder, 56 to 64% of the height:** text line, 5% margin, centred in the height of the zone, letters 2% of the height, plain, #506478, thin line below, holds: “Reminder at 12 o'clock on this phone”.
- **Free ground, 64 to 80% of the height:** block with the question about messages, 5% margin left and right, only after the first booking on this phone; otherwise the ground is empty, 90% of the width, 15% of the height, white, thin blue frame, square corners, holds: “Shall the phone remind you and tell you when a booking falls away?”; below it side by side “Not now” framed and “Yes” filled blue.
- **Cancelling, 80 to 100% of the height:** text line, above the button, 5% margin, letters 1.8% of the height, plain, #506478, holds: “Other time? Cancel and book again.”; framed button, centred, 5% margin, above the lower edge of the phone, 90% of the width, 7% of the height, white, blue frame, square corners, blue bold letters, holds: “Cancel booking”; small below it “until 16 o'clock”; sheet with the question, only after the touch, slides up from the lower edge and covers the lower part of the screen, full width, 32% of the height, white, straight blue line at its upper edge, square corners, no shadow, holds: “Cancel Thursday, 13 to 16?” bold; below it “Cancel booking” filled blue, 90% of the width, 7% of the height; below that “Keep it” framed, equally large.

**Fixed:** The way back at the top, and the button “Cancel booking” with the line above it at the bottom.  
**Scrolls:** Tick, reminder line and the question about messages scroll up and down between the blue field and the button when large letters are set on the phone; otherwise nothing scrolls.  
**Above what:** The question “Cancel Thursday, 13 to 16?” lies as a white sheet at the lower edge over the screen, which turns pale behind it; the blue field stays readable above it. Everything else is one level.  
**Style:** \#1D4ED8 fills only the field of the booking. Rows #FFFFFF on ground #F4F8FC, thin straight lines, square corners, also on the sheet. “Cancel booking” is only framed, so that it stays quieter than the booking.  

**After a touch**

- On The row “with dryer”: The tick is set or removed at once; the dryer field in the plan follows on every phone.
- On “Cancel booking” at the bottom: The sheet “Cancel Thursday, 13 to 16?” slides up with “Cancel booking” and “Keep it”.
- On “Cancel booking” on the sheet: The slot is free, S04 My bookings opens.
- On The pale screen above the sheet, or a swipe of the sheet down: The same as “Keep it”: the sheet goes, nothing is cancelled.
- On The blue field: Nothing happens; day, hours and machine cannot be changed here.
- On The way back: S02 Plan on the day of this booking, or S04 My bookings.

**2. Slip with labels:** The booking is a slip of ruled lines, label left and value right, and the question to cancel takes the place of the button. [Our advice, rests on Y21]

Good when: Several people of one flat read the slip together and want each fact in its own line, the reminder included.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; way back, left below the status bar, 5% margin, letters 2% of the height, touch area 30% of the width and 6% of the height, blue letters, no frame, holds: “Plan” or “My bookings”.
- **Title, 11 to 20% of the height:** text line, left, 5% margin, letters 3% of the height, bold, #14263A, holds: “Your booking”; directly after booking “Booked” with a tick mark in its place.
- **Slip, 20 to 75% of the height:** blue bar, left edge of the slip, over its whole height, 1.5% of the width, filled #1D4ED8, square, holds: empty; line “Day”, first line, edge to edge, full width, 11% of the height, white, thin line below, holds: label “Day” left, “Thursday” bold and large right, “14 January” one step smaller below it; line “Hours”, second line, full width, 11% of the height, white, thin line below, holds: label “Hours” left, “13 to 16” bold and large right; line “Machine”, third line, full width, 11% of the height, white, thin line below, holds: label “Machine” left, the blue drawing of a washing machine and “Washing machine 1” right; line “Dryer” with a tick, fourth line, the whole line can be touched, full width, 11% of the height, white, thin line below; square with a blue frame at the right edge, holds: label “Dryer” left, “with dryer” and the square right; when another flat has it, “Flat 3 has the dryer” with the square grey; line “Reminder”, fifth line, full width, 11% of the height, white, thin line below, holds: label “Reminder” left, “12 o'clock on this phone” right, or “No reminder”.
- **Cancelling, 75 to 100% of the height:** field with button, at the lower edge, 5% margin, 90% of the width, 22% of the height, white, thin line above; the button in it framed blue, 7% of the height, holds: “Other time? Cancel and book again.” and below it “Cancel booking”; after the touch “Cancel Thursday, 13 to 16?” with “Cancel booking” filled blue and “Keep it” framed below it.

**Fixed:** The way back at the top; the field with “Cancel booking” at the bottom.  
**Scrolls:** The five lines scroll up and down when large letters are set on the phone; otherwise nothing scrolls.  
**Above what:** Nothing lies over anything: the question “Cancel Thursday, 13 to 16?” takes the place of the button field and pushes nothing.  
**Style:** The strongest blue stands in a bar at the left edge of the slip and in the set tick. The slip is white with thin lines like a printed form, values bold in #14263A, labels in #506478.  

**After a touch**

- On The line “Dryer”: The tick is set or removed at once and the plan shows it.
- On “Cancel booking” at the bottom: The same field shows “Cancel Thursday, 13 to 16?” with the two answers; the slip above stays readable.
- On “Keep it”: The field shows “Cancel booking” again; nothing is cancelled.
- On “Cancel booking” in the question: The slot is free, S04 My bookings opens.
- On The lines “Day”, “Hours” and “Machine”: Nothing happens; to have another time one cancels and books again.
- On The way back: S02 Plan on the day of this booking, or S04 My bookings.

**3. Line from the plan:** The booking looks like its own line in the plan: the hours left, beside them the field of the washing machine and the field of the dryer, and the dryer field is the button. [Our advice, rests on Y22, K448]

Good when: The person comes from the plan and should recognise the same line without reading labels.

- **Head, 0 to 11% of the height:** status bar of the phone, at the very top, over the full width, 5% of the height, no filling of its own, holds: time, signal and battery of the phone in #14263A; way back, left below the status bar, 5% margin, letters 2% of the height, touch area 30% of the width and 6% of the height, blue letters, no frame, holds: “Plan” or “My bookings”.
- **Day, 11 to 24% of the height:** text line, left, 5% margin, letters 5% of the height, bold, #14263A, holds: “Thursday”, beside it “14 January” one step smaller; directly after booking “Booked” with a tick mark small above it.
- **Line from the plan, 24 to 52% of the height:** hours, left column, from top to bottom of the zone, 22% of the width, white, thin line around, letters bold #14263A, holds: “13 to 16” in two lines, “13” above “to 16”; field of the washing machine, middle column, 39% of the width, 28% of the height, filled #1D4ED8, square corners, white letters, holds: “Washing machine 1” small on top, “Flat 6” large and bold below; field of the dryer, right column, 39% of the width, 28% of the height, not set: white with blue frame; set: filled #1D4ED8, white letters, holds: small on top “Dryer”; below it a square to tick and “with dryer”; when another flat has it, the square grey and “Flat 3 has the dryer”.
- **Notes, 52 to 80% of the height:** two text lines, 5% margin, one below the other from the top of the zone, letters 2% of the height, plain, #506478, holds: “Reminder at 12 o'clock on this phone” and “Other time? Cancel and book again.”; block with the question about messages, below the two lines, only after the first booking on this phone, 90% of the width, 15% of the height, white, thin blue frame, square corners, holds: “Shall the phone remind you and tell you when a booking falls away?”; “Not now” framed, “Yes” filled blue.
- **Cancelling, 80 to 100% of the height:** framed button, centred, 5% margin, 90% of the width, 7% of the height, white, blue frame, square corners, blue bold letters, holds: “Cancel booking”; small below it “until 16 o'clock”.

**Fixed:** The way back at the top and “Cancel booking” at the bottom.  
**Scrolls:** Nothing scrolls with normal letters; with large letters the middle scrolls up and down.  
**Above what:** The question to cancel lies as a white window with square corners in the lower half over the notes; the line from the plan stays free above it, the rest turns pale.  
**Style:** Both fields of the own flat are filled #1D4ED8 with white letters. A dryer that can be taken is white with a blue frame, one that belongs to another flat has the ground colour #F4F8FC and a thin line. In every field a word stands, never the colour alone.  

**After a touch**

- On The field of the dryer: The tick is set or removed at once; the field turns blue or white and the plan follows.
- On The field of the washing machine: Nothing happens; the machine cannot be changed here.
- On “Cancel booking”: The window opens: “Cancel Thursday, 13 to 16?”, “Cancel booking”, “Keep it”.
- On The pale screen beside the window: The same as “Keep it”: the window closes, nothing is cancelled.
- On The way back: S02 Plan on the day of this booking, or S04 My bookings.

**Left open by the app's package** `left_open`

1. The flat has both washing machines in one slot and one tick is enough: what becomes of the dryer when only the booking with the tick is cancelled? Our proposal stands under “Both washing machines in the same slot”. [Our advice, rests on R05]
2. How does the reminder line read for the slot at 7 o'clock? The package has words only for a reminder on the same day; our proposal is “Reminder at 20 o'clock the evening before, on this phone”. [Our advice, rests on R21]
3. Can the reminder line be touched? The package names no touch. Our proposal: text only, because the one switch “Remind me before my slot” stands on S12. [Our advice, rests on R21, F13]
4. What does the reminder line say when the person touched “Not now” or refused the phone's own question? “No reminder” would be true; does it also say where it can be switched on? [Our advice, rests on R29, R21]
5. How often can the app bring up the phone's own question, and what happens at a further try after a refusal? No find says it here. Build as if there were one try on each phone, as R29 has it (a guess). [Our advice, rests on R29]
6. F11 says that a touch on M02, M03 or M04 opens My bookings (S04); M03 itself and this sheet say that M03 opens S05. This sheet follows M03, because the booking still stands. Is that right? [Our advice, rests on F11, M03, S05]
7. Where does the way back lead when the screen was opened by a message on the phone? Our proposal is My bookings (S04), as after cancelling. [Our advice, rests on M01, M03, S05]
8. Does the date stand beside the name of the day, on the screen and in the question? The package writes only “Thursday, 13 to 16”. [Our advice, rests on S05]
9. What is shown when “Cancel booking” was sent and no answer comes, and after how long? Our proposal is to check the booking before saying anything; the time is not named. [Our advice, rests on S05, R10]

**Advice** `advice`

1. Take layout a. Its blue field answers “what have I booked” before anything is read, and dryer and cancelling below it answer “can I still change it”, each in a line of its own. Layout b makes the person read five lines; layout c hides the dryer tick in a field that looks like the plan. [Our advice, rests on S05, Y21, R06]
2. Ask “Cancel Thursday, 13 to 16?” in a sheet from the lower edge, “Cancel booking” on top and “Keep it” at the bottom. The person has started it on purpose, and Apple wants a sheet and not an alert for that; both answers lie where the thumb already is. [Our advice, rests on K449, K309, K312, K310, S05]
3. Do not make “Cancel booking” red. Apple shows a destroying choice red in a sheet, but leaves the destructive look away in an alert when the person has chosen the action on purpose. Our look is blue and white: the filled blue button counts, the framed one goes back. [Our advice, rests on K311, K450, APP]
4. Keep the words “Keep it”, although Apple wants “Cancel” on the button that goes back. Beside “Cancel booking” a second “Cancel” would say the opposite of what it does. Both our buttons have two words, as Apple advises. [Our advice, rests on K451, K453, S05]
5. Build no time limit before the start, although X04 and X05 have one: the flat itself can cancel until its slot ends. [Our advice, rests on R10, K032, K058, K182]
6. Take from X05 that the button is never missing while the booking stands: without internet it stays in its place, grey, with the reason below it. It goes only when the washing time is over or the booking no longer exists. [Our advice, rests on K059, K060, R24]
7. Keep “Cancel booking” and the line above it outside the part that scrolls. On a small phone the button of X05 was hidden and the booking could not be finished. [Our advice, rests on K065, S05]
8. Do not ask for a reason when a flat cancels, although X05 offers a field for it. The package asks only one question, “Cancel Thursday, 13 to 16?”. [Our advice, rests on K126, S05]
9. Ask exactly once. X06 cancels with one tap, X05 on the web takes four clicks with a second “CANCEL RESERVATION”; ours takes two touches from this screen. One touch would be too few, because a neighbour can take the freed slot at once and it cannot be called back. [Our advice, rests on K115, K289, S05]
10. Do not lock a cancelled slot for the flat, as one self-service page for appointments does (“Once cancelled, the same appointment cannot be booked again”). With us the slot is free again at once for everybody, also for the flat that gave it back. [Our advice, rests on K208, R10]
11. Let the open screen follow a change made on another phone of the flat within 10 seconds, tick and cancellation included. Two people of one flat may look at the same booking, and the second must not cancel what is already gone. [Our advice, rests on R25, S05]

**Open points** `open_points`

1. “Cancel booking” was sent, but the answer never comes: how does the app find out whether the booking still stands before it says “Your booking is unchanged”, and what is shown until then? (for spec)
2. Does the date stand beside the name of the day, on the screen and in the question “Cancel Thursday, 13 to 16?”, so that this Thursday cannot be mistaken for the one of next week? (for spec)
3. What on My bookings tells the person directly after cancelling that it has worked: only the missing row, or a sentence, and how long does it stay? (for spec)
4. What follows a touch on the strip with M01 during its 5 seconds, and does the strip also appear when exactly this booking is already open? (for spec)
5. How often can an app bring up the phone's own question about messages on iPhone and on Android, and what happens at a further try after the person has refused? (for research)
6. Which words stand as the reason under “This booking no longer exists” when the booking was cancelled on another phone of the same flat? (for spec)
7. “The dryer is blocked” stands in S05.states.14 and S05.buttons.1 in place of the tick, with the drawing for blocked and no square. The package in F14 (F14.states.5) keeps the tick there, grey, with the words “Dryer blocked”. Here should stand the grey tick with “Dryer blocked” beside it, in both lines. (for spec)

Not found: Z09 (see what was not found).

### S08 One machine

full sheet; main screen; next to F08, F10, F11, S06.

**The first question here** `first_question`: “Is this machine broken, and shall I block it?” [Our package S08]

**Content, the most important first** `content`

1. At the top stand the name of the machine, for example “Washing machine 1”, and its state in words: “works”, or “blocked since Tuesday, 9:20”. This answers the first half of the question. [Our package S08]
2. The name is the largest thing on the page, bold, #14263A, with the line drawing of the washing machine or of the dryer at its left; the state stands directly under the name, one step smaller, so that both are read in one look. [Our advice, rests on S08, APP]
3. Then the open reports, the newest first, each with the flat, day and time, and the line the flat wrote, or “no text”. A line has at most 200 letters, and each flat has at most one open report about this machine (a guess). [Our package S08, R19]
4. A report is a ruled row: “Flat 9” bold at the left, “Tuesday, 8:40” at the right, below it the whole line, for example “It stopped mid-cycle, my washing is stuck.” The row grows with the text and opens nothing when touched, because everything stands in it already. [Our advice, rests on S08, R19, K152]
5. Then how many bookings a block takes away: “3 bookings of 3 flats”. Every slot that has not ended counts, so the slot that is running now counts too (a guess). [Our package S08, R12]
6. At the dryer this line reads “2 flats have ticked it”, because a block of the dryer takes away only the ticks; the bookings of the washing machines stay (a guess). [Our package S08, R13]
7. The line with the bookings stands directly at the button “Block”, as X02 writes the consequence directly under its out-of-order button: what the touch takes away is read before the touch. [Our advice, rests on S08, Y06]
8. When the machine is blocked, the line drawing “blocked” stands beside the words “blocked since Tuesday, 9:20”. The drawing never stands alone, and the state is never told by colour alone. [Our package APP, S08]
9. Right after blocking, “Blocked. 3 flats have been told.” stands at the very top until one leaves the screen, so the caretaker need not ring at any door. [Our package S08]
10. The page opens with the machine already chosen: by a touch on it on House (S06), or by a touch on the message M05. Only the caretaker sees this page; for a flat the same touch on House opens S07. [Our package S08, M05, F10]
11. A help page for shared laundry machines sends people first to a page that shows whether the machine is already marked “out of service”; only if it is not yet flagged do they report it. [Found K150]
12. The same help page asks people to use another machine when one is marked as out of service, and to leave the warning signs on it. [Found K151]

**Buttons** `buttons`

1. **“Block”:** There only while the machine is not blocked; the main button of the page. Our proposal: full width between the margins in the lower part, directly under the line with the bookings (layout a). [Our package S08, R11, F08]
   - Looks: ready: filled #1D4ED8, word #FFFFFF; not possible without internet: no filling, thin line, grey word; below it “You need a connection to change this”; working (after the yes in the question): a turning ring in place of the word, a second touch does nothing; done: “Open again” stands in its place
   - Then: Nothing is blocked yet. The app asks “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” with “Block” and “Not now”. Without bookings the sentence about the flats is left out: “Block washing machine 1?”
2. **“Block” in the question:** In the question that lies over the page; our proposal: at the right of “Not now”, half of the width of the question, filled. [Our package S08, R11, R12, R13]
   - Looks: ready: filled #1D4ED8, word #FFFFFF; working: a turning ring in place of the word; “Not now” no longer reacts
   - Then: Here, at once: the state reads “blocked since …” with day and time, “Blocked. 3 flats have been told.” stands at the top, “Open again” takes the place of “Block”, “It works” is gone, the open reports stay in the list. The other side: nobody can book the machine any more; its bookings in slots that have not ended fall away, and every flat concerned gets a message; at the dryer only the ticks fall away (a guess).
3. **“Not now”:** In the question beside “Block”; our proposal: at the left, half of the width of the question. [Our package S08]
   - Looks: ready: white, blue line, blue words
   - Then: Nothing happens: the question goes, the page is as before, nobody is told. The back gesture or key of the phone and a touch beside the question do the same.
4. **“Open again”:** There only while the machine is blocked; our proposal: in the place and the size of “Block”. [Our package S08, R11, R20, M07]
   - Looks: ready: filled #1D4ED8, words #FFFFFF; not possible without internet: no filling, thin line, grey words; below it “You need a connection to change this”; working: a turning ring in place of the words; done: “Block” stands in its place
   - Then: There is no question before. The state reads “works”, all open reports close and leave the list (a guess), “Nobody has reported anything” stands there. The other side: every flat can book the machine at once, the flats whose reports closed get M07 “{Machine} works again. You can use it.”, and the bookings that fell away do not come back (R12, a guess).
5. **“It works”:** There only when a report is open and the machine is not blocked; our proposal: directly under “Block”, same size, but with a line only. [Our package S08, R20, M07]
   - Looks: ready: white, blue line, blue words, so it stays quieter than “Block”; not possible without internet: grey words, thin line; the one line “You need a connection to change this” stands for both buttons; working: a turning ring in place of the words; done: the button is gone
   - Then: All open reports about this machine close (a guess), “Nobody has reported anything” takes their place, and the flats that sent them get M07. No booking changes.
6. **“Try again”:** Only when the page or a change did not come through; directly under the sentence that says so, half of the width. [Our advice, rests on S08]
   - Looks: ready: white, blue line, blue words; working: a turning ring in place of the words
   - Then: State, reports and number of bookings are fetched once more; when they come, the sentence and this button are gone and “Block” or “Open again” stands there.
7. **Way back to House:** Our proposal: top left, the word “House” with the arrow the phone's own navigation draws; also the back gesture or key. [Our package S08, S06]
   - Looks: ready: blue word, always there, also without internet
   - Then: House (S06) opens, and the row of this machine shows the new state. “Blocked. 3 flats have been told.” is gone when one comes again. After the message M05 the way back also leads to House, not out of the app.
8. **Pull the page down:** The usual gesture at the upper end of the part that scrolls. [Usual]
   - Looks: pulled: a turning ring above the state; without internet: the ring goes, what was loaded last stays
   - Then: State, reports and number of bookings are fetched again.

**States** `states`

1. Empty, No open report: In place of the list stands “Nobody has reported anything”; “It works” is missing. Name, state and number of bookings stand as always, and “Block” works, because the caretaker may have seen the fault with their own eyes. [Our package S08]
2. Other, Reported, not blocked: State “works”, below it the open reports, then the bookings, then “Block” and “It works”. A report does not block the machine (a guess): the flats can go on booking until the caretaker decides. [Our package S08, R19]
3. Not allowed, Blocked: The drawing “blocked” and “blocked since Tuesday, 9:20”. The open reports stay in the list, because they close only with “Open again” or “It works” (a guess). The only button is “Open again”. The block has no end date. [Our package S08, R11, R20]
4. Done, Just blocked: “Blocked. 3 flats have been told.” at the very top until one leaves the screen. [Our package S08]
5. Done, Just blocked, dryer or no booking: At the dryer the number is that of the flats that had ticked it: “Blocked. 2 flats have been told.” Without a booking or a tick only “Blocked.”, because nobody was told. [Our advice, rests on S08, R13]
6. Loading, The page is being fetched: The name of the machine stands there at once, grey lines take the place of state, reports and bookings. There is no button yet, so nobody blocks a machine that is blocked already. [Usual]
7. Failed, The page does not come: Under the name of the machine, our words: “This page did not load. Please try again.” with “Try again”. No “Block”, because the number of bookings it would take away is unknown. [Our advice, rests on S08]
8. Failed, Blocking or opening was refused: Our words, directly above the button: “That did not work. Washing machine 1 is not blocked yet. Please try again.” The button is ready again, the state has not changed, no flat was told. After “Open again” it reads “… is still blocked. …”. [Our advice, rests on S08]
9. Waiting, The answer does not come: “Block” was sent, the connection breaks, nobody knows whether it arrived. The app must not say “not blocked yet”. Our words: “We do not know yet whether washing machine 1 is blocked.” with “Try again”; the buttons stay away until the state has been read again, by itself when the connection is back. Then the page shows what is true: “blocked since …” or “works”. [Our advice, rests on S08, R24]
10. No internet, No internet: “Block”, “Open again” and “It works” are grey, below them “You need a connection to change this”. The state can be read as it was loaded last, with “As of 14:05” above it (a guess). A block is never kept and sent later. [Our package S08, APP, R24]
11. Full, A full list of reports: Cannot happen: nobody books on this page, and a flat with an open report cannot send a second one about the same machine, so the list ends by itself. [Usual]
12. Too late, M05 is touched after the report was closed: The machine opens as always; in place of the reports stands “Nobody has reported anything”. No extra message: the state above says whether it “works” or is blocked. [Our package S08]
13. Too late, Another phone was faster: Another phone with the caretaker code has blocked the machine while this page or its question is open. The question closes by itself, the page shows “blocked since …” and “Open again”. A “Block” that arrives second changes nothing: the time of the first block stays, and no flat is told twice. [Our advice, rests on S08, R11]

**Filter and sort** `filter_sort`

1. The open reports stand newest first. [Our package S08]
2. There is no filter and no search: each of the 14 flats has at most one open report about a machine, so the list never holds more than 14 rows. [Our advice, rests on S08, R19, APP]
3. When a report about this machine arrives while the page is open, it appears here at once, and no strip with the message is shown. [Our package M05]
4. The new row comes in at the top of the list; the buttons keep their place, so that no finger on its way to “It works” lands on “Block”. [Our advice, rests on M05, S08]

**Component options** `components`

1. **Open reports, Ruled rows, all open:** One row below the other over the full width, a thin line between: flat bold at the left, day and time at the right, below it the whole text or “no text”. No arrow at the edge, because nothing opens. [Our advice, rests on S08, R19] Fits when: Here: every word counts for the decision, and a report has at most 200 letters.
2. **Open reports, Newest report open, the others folded:** Only the newest report shows its text; the others are one line each with flat and time, and a touch unfolds the text. [Our advice, rests on S08] Fits when: When long texts of many flats push the buttons out of sight. It costs one touch more for each older report.
3. **The question before blocking, Dialog in the middle:** X05 opens a dialog “Confirm Closure” after saving: it warns that the action cannot be undone, shows the number of bookings that will be cancelled and asks to confirm or cancel (2026-12-01). [Found K123] Fits when: When nothing else may be touched until it is decided. It fits here, because the bookings do not come back.
4. **The question before blocking, Panel from the lower edge:** A white panel with square corners slides up over the buttons: the question bold, then “Block” over the full width, below it “Not now”; a pale blue veil covers the rest of the page. [Our advice, rests on S08, APP] Fits when: When the other arm holds the basket: both answers lie under the thumb.
5. **State of the machine, Words and one button:** The state is a line of text; the button names what it does, “Block” or “Open again”, and changes its words after the touch. [Our advice, rests on S08, R11] Fits when: Here: a question stands between the touch and the effect, and the word must never be replaced by a colour.
6. **State of the machine, Two fields side by side, “works” and “blocked”:** The valid field is filled; a touch on the other one changes the state. [Our advice, rests on S08, R12] Fits when: Only when a change harms nobody. Here it takes bookings away, and behind an open question the fields would show a state that is not true yet.

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A broken machine is reported in two taps by anyone; the admin can then mark it out of order, and everyone is told, with no penalty for anyone. [Found K012, K022]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Anyone reports a problem from a booking or from their progress page; technicians give it a severity (Low, Medium, High, Critical), assign it and resolve it. [Found K035, K197]

**Details** `app_ways.2.details`

1. An instrument has four states, and the pages of X04 name the first one differently: “Enabled, Maintenance, Out of service, Disabled” on one page, “Operational, Maintenance, Out of service or Disabled” on another (both read 2026-12-25). [Found K034, K195]
2. Every change of an instrument's state is kept together with its reason. [Found K196]

**How X05 CourtReserve does it** `app_ways.3`

**Details** `app_ways.3.details`

1. A booking the admin cancels disappears from the members' schedule, and the member is told by e-mail. [Found K124]
2. When an admin withdraws a member from an event, a switch “Send Withdrawal Notice to Registrant” decides whether the member is told, and a reason can be entered or left out. [Found K128]

**How X06 bookpoint does it** `app_ways.4`

**Details** `app_ways.4.details`

1. While a machine is out of order, the admin closes it for booking. [Found K192]

**How X03 Wash Flow does it** `app_ways.5`

**Details** `app_ways.5.details`

1. Each machine is created with its own settings for duration and booking limits. [Found K179]

#### Y06 LaundryShare, Report a problem with one washer (sheet), Seen, 2026-12-25

Helps S07, S08, F10, F08. Read on page Q003.

A single column for one machine: its name, a short status line, a row of choosable problem pills, a note field, cancel and send side by side, and a separate tinted out-of-order button with its consequence below.

- **Machine name, 0 to 11% of the height:** heading with small symbol, top left, about 22% of the width, plain bold text, holds: a basket symbol and the machine's name.
- **Status line, 11 to 20% of the height:** grey text line, left aligned, about 86% of the width, plain text, holds: says nothing is reported yet and invites to tell the admins.
- **Question, 20 to 27% of the height:** label, left aligned, about 20% of the width, plain semibold text, holds: asks what is wrong.
- **Problem choices, 27 to 47% of the height:** pill, first row, four side by side, each about 20 to 23% of the width, 8% of the height, fully rounded, white with soft shadow, holds: one problem type each; selected pill, third in the first row, about 20% of the width, fully rounded, light blue filling, no shadow, holds: a problem name followed by a tick; pill, second row, left, about 27% of the width, fully rounded, white, holds: an 'other' choice.
- **Note, 47 to 61% of the height:** text field, full column, about 90% of the width, 10% of the height, large rounded corners, white, soft shadow, holds: grey placeholder for an optional note.
- **Answer buttons, 61 to 73% of the height:** pill button, left half, about 44% of the width, 10% of the height, fully rounded, white, soft shadow, holds: cancel; pill button, right half, about 44% of the width, 10% of the height, fully rounded, light blue filling, holds: send the report.
- **Out of order, 73 to 89% of the height:** wide pill button, full column, about 90% of the width, 12.5% of the height, fully rounded, pale red filling, holds: a no-entry symbol and a label that marks the machine as broken.
- **Consequence, 89 to 100% of the height:** nothing for us (not described, or something our app leaves out).

**Fixed:** Cannot be seen; nothing is cut off.  
**Scrolls:** Cannot be seen.  
**Above what:** Pills, field and buttons lie on the cream ground with soft shadows; the rounded top left corner suggests a sheet.  

**After a touch**

- On a problem pill: It becomes selected: light blue with a tick (seen on one pill).
- On Send report button: The problem is reported to the admins (text on the screen and words around it).

**Colours**

- ground: warm cream, about #FEFBF4
- choices and fields: white #FFFFFF
- chosen and main action: light blue, about #A9D8E9
- destructive action ground: pale pink red, about #FDE2DD
- secondary text: mid grey, about #85827E

**Text sizes:** Machine name largest and bold; button, pill and question text medium semibold; status line and placeholder regular grey; consequence note smallest grey.  
**Density:** Comfortable: large touch targets, even gaps, one column.  

**States**

- one problem selected (blue with tick)
- note field empty, marked optional
- no problems reported so far

**Good**

- Common problems are one tap each, so a report needs no typing.
- The chosen pill shows both a colour and a tick, so it does not rely on colour alone.
- The destructive action is set apart below, tinted red, with its consequence written under it.

**Not to take**

- the basket and no-entry symbols as their styling
- all their texts
- the machine's name

#### Y23 CourtReserve, The Closures tab of an admin view; a separate Withdraw Registrant window, Described, 2026-12-25

Helps S08. Read on page Q032. Finds: K125, K128.

A closure stands as a row with 'Delete' at its right side.

- **Closure row in the Closures tab (height not given by the lines), 30 to 40% of the height:** action 'Delete', right side of the row, holds: Delete.

**After a touch**

- On 'Delete' on a closure row: A confirmation is asked, then the closure is removed
- On Toggle 'Send Withdrawal Notice to Registrant': The withdrawn member is told by email; an optional reason can be entered

**Not to take**

- The texts 'Send Withdrawal Notice to Registrant' and 'Withdraw Registrant'

**Layouts for our screen** `our_layouts`

**1. Reports first, buttons below:** Read from top to bottom, decide at the bottom: state, reports, consequence, buttons. [Our advice, rests on Y06, K123]

Good when: For the usual case: a report has come in, one reads it, looks at the machine and decides with the thumb of the free hand.

- **Head, 0 to 10% of the height:** back link, left, at the lower edge of the zone, letters about 2.2% of the height, no field, #1D4ED8, holds: the phone's own arrow and “House”.
- **State, 10 to 24% of the height:** line drawing, left margin, 12% of the width, thin blue lines, no filling, holds: washing machine; when blocked the drawing “blocked”; two lines of text, right of the drawing, name about 3.5% of the height, state about 2.5%, name bold, state normal, #14263A, holds: “Washing machine 1”, below it “works” or “blocked since Tuesday, 9:20”.
- **Reports, 24 to 58% of the height:** row, full width, one below the other, at least 9% of the height, higher with a long text, white, thin line below, no arrow, holds: “Flat 9” bold at the left, “Tuesday, 8:40” at the right; below it “It stopped mid-cycle.” or “no text”; text in place of the rows, left margin, upper edge of the zone, one line, normal letters, #506478, holds: “Nobody has reported anything”.
- **Consequence, 58 to 64% of the height:** text line, left margin, a thin line above it over the full width, letters about 2.2% of the height, \#14263A, the numbers bold, holds: “3 bookings of 3 flats”; at the dryer “2 flats have ticked it”.
- **Buttons, 64 to 92% of the height:** filled button, full width between the margins, upper half of the zone, 90% of the width, 9% of the height, square corners, #1D4ED8, word #FFFFFF, holds: “Block”; when blocked “Open again”; button with a line, directly below, gap about 2% of the height, 90% of the width, 9% of the height, square corners, white, blue line, blue words, holds: “It works”; only with an open report and when not blocked; text, below the buttons, one line, small letters, #506478, holds: only without internet: “You need a connection to change this”.
- **Places, 92 to 100% of the height:** bar with three places, full width, at the lower edge of the screen, each a third of the width, white, thin line above; the word “House” blue and bold, the others #506478, holds: “Plan”, “My bookings”, “House”.

**Fixed:** Head, state, the line with the bookings, the buttons and the three places at the bottom.  
**Scrolls:** Only the reports, up and down, between state and bookings.  
**Above what:** The question lies as a dialog in the middle over a pale blue veil. “Blocked. 3 flats have been told.” stands as a line under the head and pushes the rest down; it covers nothing.  
**Style:** Straight lines and square corners like a printed list, no shadow, ground #F4F8FC, rows #FFFFFF. “Block” is the only field filled with the strong blue #1D4ED8; “It works” has only a blue line. The name of the machine and the flats are bold in #14263A, times and small words in #506478.  

**After a touch**

- On a touch on “Block”: The dialog comes: “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” with “Not now” at the left and “Block” at the right. It stands higher than the button, so the second “Block” does not lie where “Open again” appears afterwards.
- On a touch on “Open again” or “It works”: Works at once, without a question; the ring turns in the button until it is done.
- On a pull down on the reports: State, reports and number of bookings are fetched again.
- On a touch or a long press on a report: Nothing opens; the whole text stands there already.

**2. State field with its button:** State and button belong together: one large white field at the top says how the machine is and what a block takes away, and holds the button; the reports follow as the reason. [Our advice, rests on Y23, K192]

Good when: When the caretaker comes knowing the answer already, for example straight from the cellar.

- **Head, 0 to 10% of the height:** back link, left, at the lower edge of the zone, letters about 2.2% of the height, no field, #1D4ED8, holds: the phone's own arrow and “House”.
- **State field, 10 to 43% of the height:** framed field, a margin left and right, 90% of the width, 31% of the height, white, blue line, square corners, no shadow, holds: holds the four parts below; drawing and name, upper part of the field, drawing 12% of the width; name about 3.5% of the height, name bold, #14263A, holds: drawing of a washing machine, “Washing machine 1”; state, under the name, about 3% of the height, bold, #14263A; when blocked the drawing “blocked” before it, holds: “works” or “blocked since Tuesday, 9:20”; text, under the state, about 2.2% of the height, normal letters, #506478, holds: “3 bookings of 3 flats”; filled button, lower edge of the field, full width inside it, 82% of the width, 8% of the height, \#1D4ED8, word #FFFFFF, square corners, holds: “Block”, or “Open again”; without internet grey, below it “You need a connection to change this”.
- **Heading, 43 to 51% of the height:** heading with a button, heading left, button at the right edge, one line, 8% of the height; the button 30% of the width, thin line below; the button white with a blue line and blue words, square corners, holds: “Reports” and “It works”; the button only with an open report and when not blocked.
- **Reports, 51 to 92% of the height:** row, full width, at least 9% of the height, white, thin line below, holds: “Flat 9”, “Tuesday, 8:40”, below it the text or “no text”; without reports “Nobody has reported anything”.
- **Places, 92 to 100% of the height:** bar with three places, full width, at the lower edge of the screen, each a third of the width, white, thin line above; “House” blue and bold, holds: “Plan”, “My bookings”, “House”.

**Fixed:** The head and the three places at the bottom.  
**Scrolls:** The whole page between them, up and down, the state field too.  
**Above what:** The question comes as a panel from the lower edge and covers about the lower third; the page behind it lies under a pale blue veil. “Blocked. 3 flats have been told.” is the first line inside the state field.  
**Style:** Straight lines and square corners like a printed list, no shadow, ground #F4F8FC, rows #FFFFFF. The state field has a thicker blue line than anything else and holds the only filled blue button. The heading “Reports” is bold; “It works” beside it has a line only.  

**After a touch**

- On a touch on “Block”: The panel slides up: the question bold, “Block” over the full width, “Not now” below it.
- On a swipe down on the panel or a touch on the veil: The same as “Not now”.
- On a touch on “It works”: The rows leave the list, “Nobody has reported anything” stands there, the button is gone.
- On a pull down on the page: State, bookings and reports are fetched again.

**3. Table with three lines:** The page as a small printed table: a word at the left, its value in the middle, what one can do at the right; state, bookings, reports. [Our advice, rests on K123, K197]

Good when: When the caretaker compares facts first and touches rarely; it shows most at one glance.

- **Head, 0 to 16% of the height:** back link and name, link left above, name below it, name about 3.5% of the height, name bold, #14263A; link #1D4ED8, holds: “House”; below it the drawing of a washing machine and “Washing machine 1”.
- **State, 16 to 30% of the height:** table line, full width, word at the left 24% of the width, value 46%, field at the right 30%; 14% of the height, white, thin lines above and below, thin upright lines between the three parts, holds: “State” \| “works” or “blocked since Tuesday, 9:20” \| “Block” or “Open again” in a filled blue field with square corners.
- **Bookings, 30 to 40% of the height:** table line, full width, the same three parts, 10% of the height, white, thin line below; the right part is empty, holds: “Bookings” \| “3 bookings of 3 flats”.
- **Reports, 40 to 86% of the height:** table line, full width, the same three parts; the right part 30% of the width, white, thin line below; the field at the right with a blue line only, holds: “Reports” \| “Flat 9, Tuesday, 8:40”, below it the text or “no text”, then the next report \| “It works”; without reports “Nobody has reported anything” and no field.
- **Note, 86 to 92% of the height:** text line, left margin, letters about 2% of the height, normal letters, #506478, holds: empty in the normal case; without internet “You need a connection to change this”.
- **Places, 92 to 100% of the height:** bar with three places, full width, at the lower edge of the screen, each a third of the width, white, thin line above; “House” blue and bold, holds: “Plan”, “My bookings”, “House”.

**Fixed:** Head, the lines “State” and “Bookings”, the note and the three places at the bottom.  
**Scrolls:** The line “Reports” with its entries, up and down.  
**Above what:** Nothing covers anything: the question unfolds under the line “State” and pushes the lines below it down. “Blocked. 3 flats have been told.” stands in the same place.  
**Style:** Straight lines and square corners like a printed list, no shadow, ground #F4F8FC, rows #FFFFFF. The words at the left are large and bold like the hours of the plan. The strong blue stands only in the field at the right end of the line “State”.  

**After a touch**

- On a touch on “Block”: Under the line “State” a new part unfolds: “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” and two fields side by side, “Not now” and “Block”.
- On a touch on “It works”: The reports go, “Nobody has reported anything” stands in the middle part.
- On a touch anywhere else on a line: Nothing; only the fields at the right react.

**Left open by the app's package** `left_open`

1. What does the question say at the dryer? The package has words only for a washing machine. Our proposal: “Block the dryer? 2 flats have ticked it. The ticks fall away, and the flats are told. Their washing times stay.” [Our advice, rests on S08, R13]
2. Do the flats whose bookings fell away hear that the machine is open again? M07 goes only to flats that had reported it. [Our advice, rests on S08, R12]
3. How does the state read when a block is older than a week? A block has no end date, and “since Tuesday” is then no longer clear. Our proposal: the date in place of the weekday. [Our advice, rests on S08, R11]
4. What stands in the line of the bookings when there is none, or when a block has just taken all of them away? The package only shortens the question. Our proposal: “No bookings”, so that the line keeps its place and does not look forgotten. [Our advice, rests on S08]
5. Which grey has a button that is not possible? The package gives #757575 for letters on white buttons and also calls a button without connection grey. Our proposal: #757575 only for what cannot be touched, #1D4ED8 for the words of white buttons that work. [Our advice, rests on APP, S08]

**Advice** `advice`

1. Take layout a: the caretaker reads state and reports from top to bottom and has “Block” in the lower part, where the thumb of the one free hand is, with its consequence directly above it. Layout b is quicker only for somebody who has read the reports already. [Our advice, rests on S08, Y06, APP]
2. Between the short and the long way of the others: X02 marks a machine with one button, X05 asks first and names the number of bookings, X04 wants a severity and a technician. Ours is one touch and one question with the number, because the bookings do not come back, and there is only one person who decides. [Our advice, rests on K012, K123, K197, Y06, F08]
3. Do not tint “Block” red as X02 tints its out-of-order button: the user's colours are blue and white, so the number of bookings above the button and in the question carries the warning. [Our advice, rests on Y06, APP]
4. Leave “Open again” without a question, although X05 asks before a closure is removed: opening takes nothing away from anybody. [Our advice, rests on K125, S08, R12]
5. “works” means only that the caretaker has not blocked the machine. LaundryView, a service that reads the machines itself, shows “Available”, “In Use”, “Idle” and “Unavailable”; our app measures nothing, so never word the state as a check of the machine or as “free”. [Our advice, rests on K145, K146, R11]
6. Keep the place under the state free: a note why the machine is blocked is wanted later, and X04 keeps the reason with the change of the state, while X05 asks for it in the window in which the change is made. [Our advice, rests on K196, K128, APP]
7. No switch “tell the flats” in the question, as X05 has one: every flat whose booking falls away is always told, and the question already says so. [Our advice, rests on K128, R12]
8. Count the bookings again at the moment of the second “Block” and write the number really told into “Blocked. 3 flats have been told.”, because a flat can book or cancel while the question stands open. [Our advice, rests on S08, R12]
9. Count in “3 flats have been told” only the flats whose bookings fell away: it is the same number the question named, so the caretaker sees that both agree. A flat that had only reported the machine is not in it. [Our advice, rests on S08, R12]
10. Against a hasty second touch: place the “Block” of the question away from the place where “Open again” appears, and let “Open again” react only after the finger has left the glass and the new state stands there. This needs no waiting time. [Our advice, rests on S08]
11. Change the state on House and in the plan in the same moment as here: people look there first whether a fault is known already, and each one who sees “blocked” sends no report. [Our advice, rests on K150, S06, S08]

**Open points** `open_points`

1. “Block” was sent, but the answer never comes: how does the app find out whether the machine is blocked and the flats have been told, before it says “Washing machine 1 is not blocked yet”? (for spec)
2. What happens on this page, or in the open question before blocking, when another phone with the caretaker code blocks the machine or opens it again at the same time? (for spec)
3. “Open again” appears in the place of “Block” and asks nothing: for how long does it not react after a block, so that a hasty second touch does not open the machine while the bookings are already gone? (for spec)
4. Does the number in “Blocked. 3 flats have been told.” count only the flats whose bookings fell away, or also a flat that had only reported the machine and gets M06? (for spec)

### S07 Report a machine

short sheet; next to F10, S06.

**The first question here** `first_question`: “How do I tell the caretaker, and what became of it?” [Our package S07]

**Content, the most important first** `content`

1. At the top the three machines to choose from: washing machine 1, washing machine 2, dryer. The chosen one has a blue dot; a blocked one is grey with “blocked” and cannot be reported (a guess). [Our package S07, R28]
2. The machines are ruled rows over the full width, in the same order as on House (S06): an empty ring at the left, the line drawing, the name. The blue dot fills the ring and the name turns bold, so that the choice is not told by colour alone. [Our advice, rests on S07, S06, APP]
3. Who touched a machine on House comes here with this machine already chosen, and “Send” is blue at once. Who touched “Report a machine” comes with none chosen. [Our package F10, S06]
4. Below the machines the field for one line, empty, with the pale example “What is wrong? For example: the water stays in”. It holds at most 200 letters (a guess) and may stay empty. [Our package S07, R19]
5. From 180 letters on the field shows how many are left of 200 (a guess). [Our package S07, R19]
6. The field is white with a thin line and square corners, from margin to margin as in X02 (there about 90% of the width and 10% of the height), and grows downwards while one types, so that the whole text stays readable. The letters left stand small at its lower right corner, for example “12 left”. [Our advice, rests on S07, R19, Y06, K339]
7. Under the field stands “Only the caretaker reads this.” [Our package S07]
8. Below the button “Send” stand the reports of the own flat, the newest first: machine, day, the line, and “sent”, “blocked” or “works again”. A closed one stays 7 days, then it is deleted (a guess). [Our package S07, R20]
9. Each report is a ruled row: the machine bold and the day at the left, the state word at the right edge, the typed line below in #506478. A report without a line has only the first row and no empty space under it. [Our advice, rests on S07, R20]
10. “Thank you for your report. {Machine} is blocked now.” (M06) and “{Machine} works again. You can use it.” (M07) open this screen. What they say stands in the list below as “blocked” or “works again”. [Our package M06, M07]
11. For the build in React Native: \`maxLength\` on TextInput holds the limit without flicker; \`multiline\` is false unless it is set; \`onContentSizeChange\`, which reports the height of the text, is called only for a multiline input. [Found K434, K435, K436]
12. On Android the key at the lower corner of the keyboard is “Next” or “Done” by default; in a field for several lines it makes a line break instead. [Found K327]
13. The text field of a government design system for web pages stops at the limit, shows a counter below the field such as “11 / 20”, and tells a screen reader the rest in words (“9 characters remaining”) a second after typing pauses, not at every letter (published 2026-11-11). [Found K336, K337, K338, K340]
14. A laundry display for shared houses has “Report A Problem” in its menu on the phone; one names the machine and its symptoms in a form there. [Found K147]
15. A help page of a house with a shared laundry asks for the machine number, the place of the laundry room, the time it happened and whether the clothes were affected. [Found K149]
16. Faults that pages name: the washing is stuck, the machine has stopped mid-cycle (a residents' help page); water drainage, door, water heater, water supply, too much foam, overflow (Samsung UK, 2025-02-19). A stopped spin with an unbalanced load is no fault there. [Found K152, K252, K253, K254, K255, K257, K258, K256]

**Buttons** `buttons`

1. **Row of a machine:** The first three rows, full width; the whole row can be touched. [Our package S07]
   - Looks: free to choose: white, empty ring at the left; chosen: blue dot in the ring, name in bold; blocked: grey with “blocked”, no ring, does not react; already reported by this flat: can be chosen, then “You have reported this machine on Tuesday” stands in place of field and button
   - Then: The row gets the blue dot, the dot of another row goes, “Send” becomes blue. The typed line stays. The caretaker notices nothing yet.
2. **Field for one line:** Between the machines and “Only the caretaker reads this.”, full width between the margins; may stay empty. [Our package S07, R19]
   - Looks: empty: the pale example; typing: blue frame, the keyboard is open; from 180 letters on: the number of letters left (a guess); at 200: takes no more letters (a guess); without internet: can be typed in, the text stays
   - Then: What is typed is kept while one chooses another machine. Leaving the screen loses it without a question.
3. **“Send”:** Under “Only the caretaker reads this.”, full width between the margins. [Our package S07]
   - Looks: not possible, no machine chosen: white with a thin line, grey word; ready: filled blue #1D4ED8, white word; working: grey, a small ring in place of the word, a second touch does nothing; done: grey again, because the form is empty; not possible, no internet: grey, below it “You need a connection to send”
   - Then: The report stands at the top of the list below as “sent”, the form is empty again, and “The caretaker has been told” appears for 3 seconds. A report does not block the machine: other flats can book it until the caretaker decides. What House then shows at this machine: see S06.
4. **Back to “House” (top left):** Top left below the status bar, the word “House” with the arrow of the phone's own navigation; the phone's own gesture or key for going back does the same. [Our package S07, S06]
   - Looks: ready: always, blue letters without a frame
   - Then: House (S06) opens. A line that was typed and not sent is lost without a question.

**States** `states`

1. Empty, No report so far: The lower part is missing: no heading, no sentence. The page ends with “Send”. [Our package S07]
2. Loading, The page is being fetched: The names of the machines stand there at once, grey lines take the place of the own reports. The field can be typed in already. [Usual]
3. Waiting, This flat has reported the machine already: In place of the field and the button stands “You have reported this machine on Tuesday”, with the day of the report. A flat has at most one open report per machine (a guess). When another machine is chosen, field and button are back. [Our package S07, R19]
4. Done, Sent: “The caretaker has been told” stands for 3 seconds; below, the new report with “sent”. When the caretaker blocks the machine, the word changes to “blocked”; when it is opened again or the caretaker taps that it works, to “works again” (a guess). [Our package S07, R20]
5. Done, Where the sentence stands: “The caretaker has been told” stands directly under “Send”, in the one line that is kept free there for “You need a connection to send” too. So nothing below moves and nothing is covered; after 3 seconds the line is empty again, and the row “sent” remains as the lasting proof. [Our advice, rests on S07]
6. Other, The keyboard is open: Field, “Only the caretaker reads this.” and “Send” move up together until “Send” stands directly above the keyboard; the machines may move out at the top. The field grows with the text, but the return key closes the keyboard and makes no line break, because the report has one line. “Send” is in reach without closing the keyboard first. [Our advice, rests on S07, F10, R19]
7. Too late, The machine was blocked while one was typing: After “Send” no report is made. The row turns grey with “blocked”, the choice is gone, and in the line under “Send” stands, in our words, “This machine is blocked already. The caretaker knows.” The typed line stays until the person leaves. [Our advice, rests on S07, R28]
8. Failed, Sending did not work: Our words, in the tone of the app: “Your report has not gone out yet. Please try again.” under the button; machine and text stay, “Send” is blue again. A second touch can do no harm: if the first report arrived after all, the flat already has its one open report, and “You have reported this machine on Tuesday” appears with today's weekday. [Our advice, rests on S07, R19]
9. No internet, No internet: “You need a connection to send” under the grey button. The text stays and the machines can be chosen; nothing waits and is sent later by itself. [Our package S07, APP]
10. No internet, Typed in the cellar, sent upstairs: When the app is only put away or closed by the phone, keep the machine and the line on this phone and show both again when the app is opened, on this screen. In the cellar the signal is weak, and the person can only send upstairs. Only going back to House or sending clears them. [Our advice, rests on S07, R24, APP]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In X02 a broken machine is reported in two taps, “with no penalty for anyone”. [Found K022]

**Details** `app_ways.1.details`

1. On the sheet of X02 for one washer the common problems are fields to touch, the chosen one light blue with a tick; below them an optional note, then cancel and send side by side, each about 44% of the width. A report needs no typing there. [Found Y06]
2. In X02 everyone is told when the admin marks the machine out of order. [Found K012]

**How X04 JoulesCloud does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. In X04 a problem is reported from a booking or from the own progress page; technicians give it a severity (Low, Medium, High, Critical), assign it and resolve it. [Found K035, K197]

Also see the layout references Y06 (under S08).

**Left open by the app's package** `left_open`

1. Shall ready-made faults stand above the field, to be touched instead of typed, as X02 has them (Y06)? Our package knows only the typed line. Names could be: “Water stays in”, “Door”, “Does not heat”, “No water”, “Too much foam”, “Has stopped”. [Our advice, rests on S07, R19]
2. Is a machine chosen when the screen opens from M06 or M07? Our proposal is no: after M06 the machine is blocked and cannot be chosen, after M07 it works and nobody wants to report it. [Our advice, rests on M06, M07]
3. What can a flat do that has reported the wrong machine? The package has no way to take a report back. Our proposal for the first version: nothing new. The flat reports the right machine at once, because the limit of one open report counts per machine, and the caretaker closes the wrong one by tapping that it works. [Our advice, rests on R19, R20]
4. How long is a line kept that was typed but not sent, when the app is put away? The package only says that it is lost on going back. [Our advice, rests on S07]
5. How does “You have reported this machine on Tuesday” read when the open report is older than a week? Our proposal: the date, “on 8 December”. [Our advice, rests on S07, R19]

**Advice** `advice`

1. Do not ask for more than machine and line. The help page wants the machine number, the place and the time; here the choice gives the machine, the house has one laundry room, and the phone adds day and time by itself. [Our advice, rests on K149, S07]
2. Let “Send” work without a text. With the machine chosen on House a report is then two touches, as short as in X02, and somebody with a full basket in one arm need not type. [Our advice, rests on K022, F10, S07]
3. Without ready-made faults the pale example carries the help: it shows that a few words are enough. Keep it a fault everybody can see, as in the package, and no error code; a flat knows “the water stays in”, not “5C”. [Our advice, rests on Y06, K152, K252, S07]
4. Show only what is left and only from 180 letters on, not a counter such as “11 / 20” from the first letter: almost nobody writes 200 letters, and a running number looks like a demand. Give it to a screen reader in words, “12 letters left”, after a pause in typing. [Our advice, rests on K337, K340, S07, R19]
5. The grey row with “blocked” does here what a residents' help page must ask for in words: look first whether the machine is already out of service. So never hide a blocked machine from the choice; it is the answer to “do they know already?”. [Our advice, rests on K150, S07, R28]

**Open points** `open_points`

1. A line was typed without a signal and the app is put away, or closed by the phone, on the way upstairs: is the text with the chosen machine still there when the app is opened again, and for how long? (for spec)
2. What can a flat do when it has sent a report about the wrong machine: take it back, change it, or only wait until the caretaker closes it? (for spec)
3. Where does “Send” stand while the keyboard is open: directly above the keyboard, or below it, so that the keyboard must be closed first? (for spec)
4. At which place on the screen does “The caretaker has been told” appear for its 3 seconds, and does it push the reports below down or lie over them? (for spec)

### S09 Closed days

short sheet; next to F15, F11, S06.

**The first question here** `first_question`: “On which days is the laundry room closed?” [Our package S09]

**Content, the most important first** `content`

1. At the top the closed days from today on, the earliest first, each with weekday, date and year, for example “Friday, 25 December 2026”. A day that is over disappears from the list. [Our package S09]
2. Each day is one ruled row over the full width: weekday and date bold at the left, the year one step smaller behind them, “Open again” at the right edge. [Our advice, rests on S09, APP]
3. Under the last row stands “Sundays are always closed.” On Sundays there is no slot (a guess), so nobody has to look for them in the list. [Our package S09, R01]
4. “Close a day” opens a calendar over the list, from today up to 365 days ahead (a guess). Sundays and days that are already closed cannot be chosen. [Our package S09, R14]
5. In the calendar a day that can be chosen is a number in #14263A on white, the chosen one a filled blue field with a white number. Sundays and closed days are grey; under the number of a closed day stands small “closed”, because the user wants no state shown by colour alone. “Close” stands below the days. [Our advice, rests on S09, APP, R01]
6. One month fills the calendar. Above it stands its name with the year, “December 2026”, between two arrows; an arrow or a swipe sideways brings the next month. In the first month the arrow to the left is grey, in the month of the last day the one to the right, because there is nothing to choose beyond. [Our advice, rests on K383, K445, K446, K382, K442, S09]
7. How others change the month: ExpoKit's calendar by a swipe sideways or by arrows, a touch on the title opens a grid of months and years; Android's Material date picker by a swipe sideways, and it has month buttons; the team calendar Teamup by a swipe left or right (2023-03-29). [Found K383, K445, K446, K405, K406]
8. Android's Material picker for a span from one day to another works differently: there one scrolls through the months from top to bottom. [Found K447]
9. For the build: the Calendar of ExpoKit locks single days with \`isDateDisabled\`, a function that gets a date and answers yes or no; \`minDate\` and \`maxDate\` set the first and the last day and also stop the turning of months. It runs in Expo Go on iOS and Android without a development build. [Found K381, K382, K380]
10. The system's own date picker (\`@react-native-community/datetimepicker\`, part of Expo Go, perhaps not in its latest version) shows a calendar by default and takes a \`minimumDate\`, but can only do what the pickers of iOS and Android can; what they do not support, the library will not be able to do. Expo offers a \`DateTimePicker\` from \`@expo/ui/datetimepicker\` that can stand in its place. [Found K390, K391, K389, K396, K398, K243, K388]
11. The system picker has further limits: the first day of the week can be set on Android and Windows, not on iOS, and not at all in the one from \`@expo/ui\`. On Android its month names follow the language of the phone; on iOS they need the language declared in \`project.pbxproj\`, and forcing one with \`locale\` is discouraged because names can be mixed. The month that stays open in the page (“inline”) exists only from iOS 14 on. [Found K392, K297, K393, K394, K298, K395, K397]
12. Another way to show days: a booking page has a strip of the next 14 days that scrolls sideways, each with a label such as “6 left”, “Full” or “Closed” (2026-11-01); a strip from a component library hatches closed days and gives them no mark. [Found K308, K440]
13. ExpoKit's Calendar takes \`weekStartsOn\` (0 Sunday, 1 Monday, 0 when nothing is set) and a \`locale\` for the names. A date strip from another library gives a screen reader each day with full date and state, “Wednesday, Nov 18, open”, so that marks are not the only sign. [Found K384, K385, K444]

**Buttons** `buttons`

1. **“Close a day”:** Under “Sundays are always closed.”, full width between the margins. [Our package S09]
   - Looks: ready: filled blue #1D4ED8, white words; not possible, no internet: white with a thin line, grey words
   - Then: The calendar opens over the list with the current month and no day chosen. The way back closes it, and nothing has changed.
2. **A day in the calendar:** One field in the grid of the month, seven beside each other, as high as wide. [Our advice, rests on S09, R14]
   - Looks: can be chosen: number in #14263A on white; chosen: filled blue field, white number; Sunday: grey number; already closed: grey number, small “closed” under it; before today or after the last day: grey number
   - Then: The field turns blue, the one chosen before turns white, and “Close” becomes blue. A touch on a grey day does nothing. Nobody else sees anything yet.
3. **Arrows beside the name of the month:** Left and right of “December 2026”, at the edges of the calendar; there while the calendar is open. [Our advice, rests on K383, K446, S09]
   - Looks: ready: blue arrow; not possible: grey, in the first and in the last month
   - Then: The next or the previous month stands there. A chosen day stays chosen while one turns.
4. **“Close” (in the calendar):** Below the days of the calendar, full width between the margins; there from the beginning. [Our package S09, R14, R07]
   - Looks: not possible: no day chosen, white with a thin line, grey word; ready: a day is chosen, filled blue, white word; working: grey, a small ring in place of the word, a second touch does nothing
   - Then: Without bookings on that day, and always when it lies more than 13 days ahead, the calendar goes and the day stands in the list. With bookings the question with their number comes first. Then every booking of this day whose slot has not ended falls away, the flats concerned get a message within 1 minute (F11), and nobody can book the day (a guess).
5. **“Open again”:** At the right edge of each row, blue words with a thin blue line around. [Our package S09]
   - Looks: ready: blue words; not possible, no internet: grey words; working: a small ring in place of the words
   - Then: The day leaves the list and can be booked again at once by all flats. No question comes before it.
6. **Back to “House” (top left):** Top left below the status bar, the word “House” with the arrow of the phone's own navigation; the phone's own gesture or key for going back does the same. [Our package S09, S06]
   - Looks: on the list: House opens; with the calendar open: only the calendar goes
   - Then: House (S06) opens; its line about the closed days has followed the change.

**States** `states`

1. Empty, No closed day: In place of the list stands “No day is closed except Sundays.” [Our package S09]
2. Empty, What goes with it: “Sundays are always closed.” is left out here, because the sentence already says it; “Close a day” stands directly below. [Our advice, rests on S09]
3. Loading, The list is being fetched: Grey lines stand in the place of the rows, “Sundays are always closed.” is there at once, and the button waits until the list is there. [Usual]
4. No internet, No internet: The list can be read as loaded last; “Close a day” and every “Open again” are grey. Below the grey button stands “You need a connection to …” (APP), here “You need a connection to close a day”. [Our package S09, APP]
5. Waiting, The question about the bookings: Before a day with bookings is closed, one question lies over the calendar. Proposal: “Close Friday, 25 December? 3 bookings fall away, and the flats are told.” with “Close” filled blue and “Not now” framed. The number counts only bookings whose slot has not ended. [Our advice, rests on F15, K123, S09, R14]
6. Other, The caretaker answers “Not now”: Only the question goes; the calendar stays open with the day still chosen and “Close” blue. Nothing has been closed. The caretaker often wants another day then, and one touch on it is enough; the way back closes the calendar. [Our advice, rests on S09, F15]
7. Too late, A flat books while the question stands open: At the yes the number is counted again. When it has grown, the question comes once more with the new number, and the day is closed only after the second yes. This booking then falls away too, because on a closed day nothing can be booked. Its flat gets the same message as the others. [Our advice, rests on S09, R14, F15]
8. Failed, Closing did not work: Our words: “This day is not closed yet. Please try again.” in the open calendar above “Close”. The day stays chosen, no booking has fallen away. [Our advice, rests on S09]
9. Failed, Opening again did not work: The row stays in the list, “Open again” is blue again, and under the date stands, in our words, “This day is still closed. Please try again.” The row must not vanish before the answer has come, or the caretaker believes a day open that nobody can book. [Our advice, rests on S09]
10. Done, A day was closed: The calendar is gone and the day stands at its place in the list with “Open again” beside it. When it lies further down, the list moves to it. This row is the proof, no other sentence comes. [Our advice, rests on S09]

**Filter and sort** `filter_sort`

1. The earliest closed day stands first. [Our package S09]
2. A newly closed day goes to its place in this order and not to the end, because the next closed day is the one that matters. There is no search and no filter. [Our advice, rests on S09]

**How X05 CourtReserve does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. In X05 the admin clicks the green “Create Closure”; after saving, the dialog “Confirm Closure” warns that it cannot be undone, shows how many bookings will be cancelled and asks to confirm or cancel (published 2026-12-01). [Found K118, K123]
2. To remove a closure in X05, the admin clicks “Delete” at the right side of its row and confirms; a time window goes with a red trash icon and “Yes” in a popup. [Found K125, K057]
3. In X05 the admin works on the bookings hit by a closure by “Closures” at the top right, then “Edit”: a table “Affected Bookings” lists them, and each one cancelled leaves the table. [Found K288, K287]

**Details** `app_ways.1.details`

1. In X05 a closure can repeat, for example Daily, Weekly, Monthly or Custom. [Found K121]
2. In X05 a closed time shows its members “Closed Window.”; a note of the admin replaces these words. [Found K056]

**How X04 JoulesCloud does it** `app_ways.2`

**Details** `app_ways.2.details`

1. X04 sets non-working days and holidays for the whole facility, next to the working hours of each instrument. [Found K033, K046]

**Left open by the app's package** `left_open`

1. With which words does the app ask when there are bookings? The package only says that it names their number; our proposal stands under “The question about the bookings”. [Our advice, rests on S09, F15]
2. Do the flats whose bookings fell away hear when the day is opened again, and do their bookings come back? For days the package says nothing. Our proposal: neither, because every flat can book the day again at once and the old slot may be taken by then. [Our advice, rests on S09, R14]
3. What does the caretaker do to close a whole week? The package closes one day at a time. Our proposal for the first version: leave it so, but let “Close a day” open again with the month last looked at, so that each further day needs three touches. [Our advice, rests on S09]

**Advice** `advice`

1. Do not use the system's date picker here: no find names a way to lock every Sunday and single dates in it, and its own page says that it cannot do more than the phones offer. Take ExpoKit's Calendar with \`isDateDisabled\` (Sundays and closed days), \`minDate\` today and \`maxDate\` the last day that can be closed, or draw the month as a grid of our own fields. [Our advice, rests on K381, K382, K390, K391, S09]
2. Check one thing before deciding between the two: ExpoKit's Calendar marks a day with coloured dots or a filled colour, but no find says that a word can stand under the number. The user wants the word “closed” there. If it cannot be done, draw our own grid; it is one month with square fields. [Our advice, rests on K386, K387, K381, APP]
3. Let the week begin with Monday (\`weekStartsOn\` 1). Our slots run from Monday to Saturday, so the grey Sundays then stand as one column at the right edge. Set the names of days and months to English, as the rest of the app, whatever language the phone has. [Our advice, rests on K384, K385, R01, APP]
4. Build both ways to turn the month, swipe and arrows: the swipe is what both phones know, the arrows are seen and work with one thumb. Do not put all months one below the other; that is the way for choosing a span, and here one single day is chosen. [Our advice, rests on K383, K445, K447, S09]
5. Take a month and no strip of days: the strip of the booking page ends after 14 days, here one reaches up to 365 days ahead. Its label “Closed” is worth taking: the word stands at the day itself. [Our advice, rests on K308, R14, S09]
6. “Open again” asks nothing, although X05 asks before it removes a closure or a time window: opening a day takes nothing away from any flat, and “Close a day” brings it back. [Our advice, rests on K125, K057, S09]
7. Take from X05 that the question names the number of bookings lost, but not its warning that the action cannot be undone: with us a day can be opened again. Only the lost bookings do not come back by themselves, and that is what the question has to say. [Our advice, rests on K123, S09]
8. Keep “Close a day” fixed above the lower edge when the list is longer than the screen, with “Sundays are always closed.” at the end of the list. Otherwise the caretaker scrolls past every closed day to reach the one thing one can do here. [Our advice, rests on S09]

**Open points** `open_points`

1. The caretaker answers the question about the bookings with no: does the calendar stay open with the day still chosen, or does the list stand there again? (for spec)
2. What is shown when “Open again” at a closed day gets no answer although there is a connection? (for spec)

### S10 Flats

short sheet; next to F09, S11, S06.

**The first question here** `first_question`: “Which flats are in the app already?” [Our package S10]

**Content, the most important first** `content`

1. At the top: “11 of 14 flats are in the app”. A flat counts with at least one phone; a phone from which the app has not been opened for 30 days no longer counts (a guess). [Our package S10, R30]
2. This line is the heading of the page, large and bold, because it answers the first question before one looks at a single row. [Our advice, rests on S10, APP]
3. Below it all 14 flats in the order of the house, from flat 1 to flat 14, each with its name and “2 phones” or “no phone yet”; the own one also with “my flat”. [Our package S10]
4. Each flat is a ruled row over the full width: the name bold at the left, the number of phones at the right, an arrow at the right edge because every row opens a page. “my flat” stands in small letters under the name. With one phone the row reads “1 phone”. [Our advice, rests on S10, APP]
5. “no phone yet” is bold in #14263A, “2 phones” quiet in #506478, because the caretaker looks for the flats that are missing; the words differ too, so nothing hangs on the colour. [Our advice, rests on S10, APP]
6. The caretaker's own flat counts with the phones that got in with the caretaker code too; that is why the first day already begins with “1 of 14 flats is in the app”. [Our advice, rests on R17, R30, S10]
7. A property management service shows far more in its list of residents: name, e-mail, phone, “Last Invited”, status, channel and “Last Active”, with the quick filters “Active”, “Invited” and “Created” above it. [Found K218, K219]
8. The three places at the bottom stay visible here and on the page of a flat (S11), with House marked, because both pages belong to House. [Our advice, rests on APP]

**Buttons** `buttons`

1. **Row of a flat:** Full width, one for each of the 14 flats; the whole row can be touched, not only the arrow. [Our package S10, S11]
   - Looks: with phones: “2 phones” in quiet letters, arrow; without: “no phone yet” in bold, arrow; own flat: also “my flat” under the name; without internet: looks and works the same
   - Then: The page of this flat with its code opens (S11). The flat itself notices nothing. On the way back the list stands at the same place, with a changed name or a changed number of phones in this row.
2. **Way back to House:** Our proposal: top left, the word “House” with the arrow the phone's own navigation draws; also the back gesture or key. [Our package S10, S06]
   - Looks: ready: always
   - Then: House (S06) opens.
3. **Pull the list down:** The usual gesture at the upper end of the list. [Usual]
   - Looks: pulled: a ring turns above the rows; without internet: the ring goes, the old list stays
   - Then: The numbers of phones and the line at the top are fetched again.

**States** `states`

1. First time, First day, only the own flat is in: At the top: “1 of 14 flats is in the app. Touch a flat to send its code.” The own row says “my flat” and its number of phones, all others “no phone yet”. [Our package S10]
2. Done, All flats are in: At the top: “All 14 flats are in the app. The paper list can go.” [Our package S10]
3. Done, All flats are in: what stays: The 14 rows stay below this line and still open, because a code is needed again when somebody has moved or a phone is new. [Our advice, rests on S10, F09]
4. No internet, No internet: The list last loaded, with “As of 14:05” (a guess). [Our package S10, R24]
5. No internet, No internet: the rows: “As of 14:05” stands directly under the line at the top. The rows still open, because the code on S11 can be read without a connection. [Our advice, rests on S10, S11]
6. Loading, The list is being fetched: The names of the flats stand there at once, grey lines take the place of the numbers of phones and of the line at the top. [Usual]
7. Failed, Does not load although there is a connection: Our words under the line at the top: “The list did not load. Pull down to try again.” The old numbers stay, with their time, “As of 14:05”. On the very first opening the names stand there without numbers. [Our advice, rests on S10, R24]

**Filter and sort** `filter_sort`

1. The rows stand in the order of the house, from flat 1 to flat 14. [Our package S10]
2. A flat keeps its place when it gets another name on S11. No search and no filters such as “Active” and “Invited”: the line at the top gives the number, the bold “no phone yet” shows which ones, and there are never more than 14 rows. [Our advice, rests on S10, S11, K218]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. The admin puts up one QR poster or shares one invite code, neighbours join with their own e-mail, and no list of members is kept by hand. [Found K020]

**How X03 Wash Flow does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. The manager creates the property, adds the machines and shares one access code with all tenants, who register themselves and can book right away; about 15 minutes for each property. [Found K042, K024, K292]

**Left open by the app's package** `left_open`

1. What stands at a flat whose only phone has not opened the app for 30 days? It no longer counts, but “no phone yet” would be wrong, because it was in and stays signed in. Our proposal: “no phone in the last 30 days”, so that the caretaker does not hand out a code nobody needs. [Our advice, rests on S10, R30]

**Advice** `advice`

1. X02 keeps no list of members, and X03 gives the same code to all tenants; one code for the whole house cannot tell which door is missing. Ours has a code for each flat, so the list can name the missing ones: keep “no phone yet” at every single flat and not only the number at the top. [Our advice, rests on K020, K042, R15, S10]
2. From the list to a code sent again our way is a touch on the row and one on “Send the code” (S11); a property management service needs the filter “Invited”, a menu at the end of the row and “Re-invite”. So put no menu and no second button into the row. [Our advice, rests on K220, S10, S11]
3. No automatic reminder to flats that are missing. A property management service writes again by e-mail 2 days and then 7 days later, then once a month, until the resident signs in; our app knows no address of anybody, so “no phone yet” is the reminder, and the caretaker rings at the door. [Our advice, rests on K222, K223, APP]
4. Let the open list change by itself when somebody types a code: the caretaker reads it out at the door and wants to see “no phone yet” go before walking on. At the least fetch the list again each time it is opened, also on the way back from S11, and when the app comes to the front. [Our advice, rests on S10, F09]

**Open points** `open_points`

1. How soon does “no phone yet” change on the open list after somebody has typed the code of this flat, without the list being pulled down? (for spec)

### S11 One flat

short sheet; next to F09, F07, S10.

**The first question here** `first_question`: “What is the code of this flat, and is it still the right one?” [Our package S11]

**Content, the most important first** `content`

1. At the top the name of the flat as it stands in the plan, for example “Flat 9”. [Our package S11]
2. The name is bold, with a blue line under it as a sign that a touch changes it. [Our advice, rests on S11, APP]
3. Below it its code in large letters, in two groups of three signs, made to be read out: 6 letters and digits without 0, O, 1, I and L (a guess). [Our package S11, R15]
4. The code is the largest thing on the page, bold capitals and digits with a clear gap between the two groups, so that it can be read out at the door in two breaths. [Our advice, rests on S11, R15]
5. Under the code how many phones use it now: “2 phones”, or “no phone yet”; a phone from which the app has not been opened for 30 days is not counted (a guess). [Our package S11, R30]
6. Only at the caretaker's own flat: “My flat”, and below it the caretaker code with the line “Keep this code to yourself and write it down.” This code also opens the pages for looking after the house (a guess). [Our package S11, R17]
7. The caretaker code stands below everything about the flat, parted by a line, under a heading of its own, “Caretaker code”, in the same two groups but smaller than the code of the flat, so that nobody reads out the wrong one. [Our advice, rests on S11, R17]
8. Signs that look alike, from an answer on a programming question page (2012-03-25): O, 0, Q and D; I, L and 1; B and 8; Z and 2; S and 5; 7 and T; U, V and Y. [Found K333]
9. Letters that sound alike when they are read aloud in English, from the same answer (2012-03-25): P, B, V, D, T and E; M and N; S, F and X. [Found K334, K335]

**Buttons** `buttons`

1. **“Send the code”:** The first button of the page. Our proposal: under the number of phones, full width between the margins. [Our package S11]
   - Looks: ready: filled #1D4ED8, words #FFFFFF; code not loaded yet: grey, does not react
   - Then: The phone opens its own way of sending with the text “Laundry Plan: the code of {flat} is {code}.”, and one chooses to whom it goes. Back in the app the page is as before; it does not say “sent”, because the app does not learn whether the text went out.
2. **“New code”:** Our proposal: directly under “Send the code”, same size, with a line only. [Our package S11, R16, R24]
   - Looks: ready: white, blue line, blue words; not possible without internet: grey words; below it “You need a connection to …”, our words for the end: “change this”; working, after the question: a turning ring in place of the code
   - Then: The app asks “Make a new code for Flat 9? 2 phones have to type it again. The bookings stay.” With “New code” the new one stands there at once, and all phones that got in with the old one are signed out; phones with the caretaker code stay in (a guess). With “Keep it” nothing happens.
3. **Name of the flat:** At the top; a touch on the name turns it into a field in the same place with the old name in it. 1 to 20 letters, no two flats with the same name. [Our package S11, R24]
   - Looks: at rest: bold, a blue line under it; typing: white field, blue line, keyboard open; without internet it cannot be opened (a guess); name taken: “Another flat is already called that.” under the field; not possible without internet: no blue line, does not react
   - Then: The new name stands in the plan at once, for all flats, and in the row on S10. Our proposal: the key “Done” of the keyboard saves; an empty field or the way back keeps the old name.
4. **“This is my flat”:** At every flat except the caretaker's own. Our proposal: last line of the page, blue words without a line around. [Our package S11, R26, R24]
   - Looks: ready: blue words; not possible without internet: grey words; done: gone, “My flat” stands at the name
   - Then: The app asks “Is Flat 9 your flat now?”. After “Yes” the caretaker books for this flat; this counts for all phones with the caretaker code (a guess). The caretaker code now stands on this page and no longer on that of the old flat.
5. **“New code” under the caretaker code:** Only at the own flat, directly under “Keep this code to yourself and write it down.” Our proposal: half of the width, with a line only. [Our package S11, R27, R24]
   - Looks: ready: white, blue line, blue words; not possible without internet: grey words; working: a turning ring in place of the caretaker code
   - Then: The app asks first. Then the new caretaker code stands there, the old one stops at once on all other phones, and this phone stays in (a guess). The code of the flat does not change.
6. **Way back to the flats:** Our proposal: top left, the word “Flats” with the arrow the phone's own navigation draws; also the back gesture or key. [Our package S11, S10]
   - Looks: ready: always
   - Then: The list of the flats (S10) opens at the same place, with the changed name and number of phones in this row.

**States** `states`

1. Empty, No phone yet: “no phone yet” under the code, and “Send the code” is the first button. [Our package S11]
2. Loading, Loading takes longer than 1 second: An empty grey line stands in place of the code. [Our package S11]
3. Loading, While the code is missing: The name of the flat is there already; the buttons for sending and for a new code are grey until the code stands there. [Usual]
4. Failed, The code does not come: Our words in place of the code: “The code did not load. Please try again.” with a button “Try again”. No old code is shown without saying so, because the caretaker reads it out at once. [Our advice, rests on S11]
5. No internet, No internet: The code can be read, but nothing can be changed (a guess): the name, both “New code” and “This is my flat” do not react. [Our package S11, R24]
6. Other, The name is taken: “Another flat is already called that.” The old name stays until a free one is typed. [Our package S11]
7. Other, The name is taken: the field: The line stands under the field, the keyboard stays open and the typed name stays in the field, so that one letter more is enough. [Our advice, rests on S11]
8. Done, A new code was made: The new code stands in the place of the old one, and the number under it becomes “no phone yet” until somebody types it; at the caretaker's own flat the phones with the caretaker code stay counted. “Send the code” is the next step. [Our advice, rests on R16, R30, S11]
9. Failed, Making a new code did not work: Our words: “There is no new code yet, the old one still counts. Please try again.” The old code stands there again, and no phone has been signed out. [Our advice, rests on S11, R16]
10. Not allowed, A flat instead of the caretaker: Cannot happen: a flat never sees this page, the way to it is missing on House. [Our package S11, S06]

**How X01 WashWash does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. A flat that lost its PIN sets a new one itself in Settings with its saved recovery code; without that code a neighbour adds a new apartment for it, and the old locked one can be archived. [Found K228]
2. Whoever lost the project key asks a neighbour, who finds it in the apartment settings and sends it again by WhatsApp or link. [Found K006]

**Details** `app_ways.1.details`

1. The person picks the flat from a list on the first visit; the phone remembers it and opens on the week calendar the next time. [Found K090]

**How X03 Wash Flow does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. One access code goes from the property manager to all tenants, who then register themselves and book. [Found K042, K292]

**Left open by the app's package** `left_open`

1. With which words does the app ask before a new caretaker code? Our proposal: “Make a new caretaker code? All other phones with the old one have to type it again. This phone stays in.” with “New code” and “Keep it”. [Our advice, rests on S11, R27]
2. Can “Send the code” be touched without internet? The package only says that nothing can be changed then. Our proposal: yes, because sending changes nothing and the code stands on the page. [Our advice, rests on S11, R24, APP]
3. What does the second answer to “Is Flat 9 your flat now?” say, and what does the question before “New code” say when no phone uses the old one? Our proposal: “No”, and “Make a new code for Flat 9? The bookings stay.” [Our advice, rests on S11, R26]
4. Shall new codes leave out more signs than 0, O, 1, I and L? B and 8, Z and 2, S and 5, 7 and T, U, V and Y can still be mixed up by the eye, and B, D, E, P, T and V by the ear. Our proposal: of each pair of a letter and a digit use only the digit; it costs nobody a touch. [Our advice, rests on R15, K333, K334]

**Advice** `advice`

1. Show the codes in letters in which B and 8, S and 5, Z and 2 can be told apart at arm's length, and always as capitals: the caretaker compares this page with what a flat has typed. [Our advice, rests on K333, S11]
2. Let “Send the code” be touched as often as one likes, and put no end date into the text: a property management service sets no limit on invites either, but its link works only for 7 days, while our code stays valid until the caretaker makes a new one. [Our advice, rests on K224, K221, R15, S11]
3. No button for sending at the caretaker code: it opens the pages for looking after the house and must not go to a flat by mistake. “Write it down” is the way the package wants. [Our advice, rests on R17, S11]
4. In X01 the neighbours help each other when a key is lost; in our app only this page gives a code out again. So the caretaker must reach it fast: House, the list, the row, and the code is on the page, no further touch to make it visible. [Our advice, rests on K006, K228, R16, S11]
5. An app for station crews lets the second person scan a QR code from the first phone, with nothing to type. Ours stays with 6 signs, because they can also be read out through a door or on the phone; no QR code is needed on this page. [Our advice, rests on K160, F07]
6. For a name of up to 20 letters: in the plan let it run over two lines in smaller letters before anything is cut, because the plan has to say at which door to ring. Show under the field while typing how the name will look in the plan. [Our advice, rests on S11, APP]
7. After “Yes” to “Is Flat 9 your flat now?” leave the bookings with the old flat, as they stay there with a new code too; the caretaker's phones then get the messages of the new flat only. Say it in the question when the old flat has bookings, so that they can be cancelled before. [Our advice, rests on R26, R16, F07]

**Open points** `open_points`

1. How does a name of 20 letters stand in the narrow field of the plan, where otherwise “Flat 9” stands: cut off, in smaller letters, or in two lines? (for spec)
2. After “Yes” to “Is Flat 9 your flat now?”: what becomes of the bookings the caretaker has made for the flat before, and does the caretaker's phone still get the messages about them? (for spec)

### S12 Settings

short sheet; next to F13, F12, F16, S01, S06.

**The first question here** `first_question`: “What does this phone do for me, and how do I end it?” [Our package S12]

**Content, the most important first** `content`

1. At the top: “This phone books for Flat 6”. On the caretaker's phone: “This phone books for Flat 2 and looks after the house”. [Our package S12]
2. This line is the heading of the page, large and bold, because everything below counts only for this phone and this flat. [Our advice, rests on S12, APP]
3. Then the switch “Remind me before my slot”, on at the start, with the line “60 minutes before; for 7 o'clock the evening before at 20 o'clock” (a guess). [Our package S12, R21]
4. Below it the line “You always hear when a booking falls away.” [Our package S12]
5. It is plain text without a switch. The Noona HQ app has a tick “Push” for every single message; ours has one switch only, for the reminder, because the message about a lost booking cannot be switched off. [Our advice, rests on S12, K171]
6. Then “How it works” in five lines: “Touch a slot, choose a machine, book.” \| “Your flat can have 2 bookings at a time.” \| “The dryer goes to the flat that ticks it first.” \| “Cancel when you do not need your slot.” \| “Something broken? Report it under House.” [Our package S12]
7. “How it works” is a bold heading; the five lines are ruled rows without arrows, all open at once, because a help page behind a touch is not found with a basket in one arm. [Our advice, rests on S12, APP]
8. Then what the app keeps: “The app knows your flat, its bookings and its reports, no names. Bookings are deleted at the end of the day, reports 7 days after they are closed.” [Our package S12]
9. At the very bottom “Take the flat off this phone”. [Our package S12, F16]
10. The three places at the bottom stay visible, with House marked, because Settings is opened from there; the page scrolls between its head and them. [Our advice, rests on APP, S06]
11. Apple's guidelines: on an iPhone a switch stands only in a row of a list and needs no label of its own, because the row says what it is for. [Found K313]
12. Apple's guidelines: the switch is green at the start; the app's own accent colour may take its place when it stands out enough from the look of the switch when it is off. [Found K316, K454]

**Buttons** `buttons`

1. **Switch “Remind me before my slot”:** Our proposal: at the right edge of its row, the words at the left, the line with the times in small letters below them; a touch anywhere in the row moves it. [Our package S12, R21, F13]
   - Looks: on (at the start): filled #1D4ED8, the knob at the right; off: white with a grey line, the knob at the left; without internet: works in the same way
   - Then: It changes at once and only for this phone (a guess); there is no button for saving. The other phones of the flat keep their own setting. Whoever books after the moment of the reminder gets none for this slot.
2. **“Allow messages”:** Above the switch, under the line that says what is missing; only there when the phone does not allow messages or has not been asked yet. Our proposal: half of the width, with a line only. [Our package S12, R29]
   - Looks: ready: white, blue line, blue words; gone: as soon as the phone allows messages
   - Then: Not asked yet: the phone's own question comes, once on each phone (a guess). Not allowed: the settings of the phone open at this app. Back from there, line and button are gone when messages are allowed now.
3. **“Take the flat off this phone”:** At the very bottom. Our proposal: a row over the full width after an empty strip as high as a row, so that no thumb meets it while it looks for the switch. [Our package S12, F16]
   - Looks: ready: white row, blue words, no arrow; without internet: works in the same way
   - Then: The app asks “Take Flat 6 off this phone? The bookings of the flat stay. To get in again you need the code.” with “Take it off” and “Stay”. Nothing has happened yet.
4. **“Take it off”:** In the question. Our proposal: at the right or above “Stay”, filled. [Our package S12, S01, F16]
   - Looks: ready: filled #1D4ED8, words #FFFFFF; working: a turning ring for a moment, both answers no longer react
   - Then: The first screen (S01) opens and asks for a code; no way back leads into the plan. The loaded plan and bookings are deleted from this phone, and its messages stop. The other phones of the flat and the bookings stay as they are.
5. **“Stay”:** In the question. Our proposal: at the left or below “Take it off”. [Our package S12]
   - Looks: ready: white, blue line, blue words
   - Then: Nothing happens. A touch beside the question and the back gesture or key do the same.
6. **Way back to House:** Our proposal: top left, the word “House” with the arrow the phone's own navigation draws; also the back gesture or key. [Our package S12, S06]
   - Looks: ready: always
   - Then: House (S06) opens. The switch has kept its new place, nothing has to be saved.

**States** `states`

1. Not allowed, The phone does not allow messages: Above the switch: “Your phone does not allow messages. You will not hear when a booking falls away.” with “Allow messages”. [Our package S12]
2. Not allowed, The same on Android: When the person has chosen “don't allow” on Android, the app cannot send any message; every kind is blocked, apart from a few exemptions. [Found K322]
3. First time, The phone has not been asked yet: Above the switch: “This phone has not been asked yet” and “Allow messages”. A touch on it brings the question of the phone (a guess). [Our package S12, R29]
4. First time, iPhone: only one question: On an iPhone the question comes only the first time the app asks for it; the answer is kept, and every later call returns it without a question. [Found K317, K349, K455]
5. First time, Android before 13: Android before version 13 has no such question: messages are on until the person switches them off. From Android 13 on, every app has to ask. [Found K457]
6. No internet, No internet: The switch works. Taking the flat off works too: S01 opens, and the phone gets no more messages as soon as it has a connection again. [Our package S12, APP]
7. No internet, Signing out without a connection, how it is built: A push kit for iOS, Android and React Native does it so: at the sign-out one calls “reset()”, which includes “unsubscribe()”; without a connection the token of the phone is unregistered all the same, only the state on the server of the push kit may not show it. [Found K344, K345]
8. Loading, Opening the page: Nothing has to be fetched: flat, switch and texts are on the phone, so the page stands there at once. [Usual]
9. Failed, Something does not work: Cannot happen on this page: the switch and taking the flat off work without the server. [Usual]

**How X02 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. Under Settings → Delete account the account can be deleted at any time, and with it at once the personal data tied to it. [Found K166]

**How X01 WashWash does it** `app_ways.2`

**Details** `app_ways.2.details`

1. The project key stands in the apartment settings; whoever lost it asks a neighbour, who sends it from there by WhatsApp or link. [Found K006]

**Left open by the app's package** `left_open`

1. What does the question say on the caretaker's phone? The words of the package fit a flat only. When this is the last phone with the caretaker code and the code is lost, only the person who set up the app can give out a new one (R27). Our proposal: “Take Flat 2 off this phone? You can then no longer look after the house here. To get in again you need the caretaker code.” [Our advice, rests on S12, R16, R27]
2. Shall the code of the flat stand here, so that a second phone of the flat can get in without asking the caretaker? X01 shows its key in the settings; our package does not list it. [Our advice, rests on K006, F16]
3. Can the switch still be moved while the phone does not allow messages? The package only puts a line above it. Our proposal: yes, it keeps its place and counts as soon as messages are allowed. [Our advice, rests on S12, R21]

**Advice** `advice`

1. Read the phone's permission again each time the app comes back to the front, not only at the start: on Android with “areNotificationsEnabled()”, on an iPhone with “getNotificationSettings(completionHandler:)”. People allow messages in the settings of the phone and then open the app again; the line “Your phone does not allow messages. …” must be gone by then. [Our advice, rests on K169, K326, K456, S12]
2. Let the app remember whether this phone has been asked: after a “no” on an iPhone a second call shows nothing, so “Allow messages” has to open the settings of the phone then, or the touch seems dead. [Our advice, rests on K317, K455, R29, S12]
3. On Android before 13 never show “This phone has not been asked yet”: there is no question there. Show either nothing, or “Your phone does not allow messages. …” when they have been switched off. [Our advice, rests on K457, R29, S12]
4. On Android open the settings of the whole app, not those of one channel (“ACTION_CHANNEL_NOTIFICATION_SETTINGS”): the package wants the settings at this app, and one channel is only one kind of message. [Our advice, rests on K426, S12]
5. Without a connection drop the push token on the phone itself in the same moment as the flat, and let the server take the phone out of its list the first time a message to it cannot be delivered. So no message comes, even if the app is never opened again. [Our advice, rests on K344, K345, S12, APP]
6. This page never brings the phone's question by itself, only after a touch on “Allow messages”. The question by itself comes after the first booking; a push kit advises the same, because a question at the first start, before one knows the app, is soon refused. [Our advice, rests on K348, R29, S12]
7. Hide “You always hear when a booking falls away.” as long as the phone does not allow messages or has not been asked, because it would contradict “You will not hear when a booking falls away.” right above it. [Our advice, rests on S12]
8. Use the phone's own switch, coloured #1D4ED8 when on, with a visible grey line when off; and because colour alone must not tell the state, the knob changes its side as well. [Our advice, rests on K316, K454, K313, APP]
9. Keep “Stay” as the package has it, although Apple's guidelines always call this answer “Cancel” and a video library app offers “Sign out” and “Cancel”: in our app “cancel” already means giving a booking back, and the question speaks of bookings. [Our advice, rests on K451, K341, S12]
10. Place “Stay” at the left of the row, or at the bottom when the answers stand one below the other, as Apple's guidelines do with the harmless answer. “Take it off” is longer than the one or two words they advise, but it repeats the words of the button that was touched. [Our advice, rests on K452, K453, S12]
11. No second wording such as “Sign out now?” and “Sign out anyway”, which a video library app uses when changes have not been sent yet: in our app nothing ever waits to be sent, so taking the flat off never loses anything. [Our advice, rests on K342, K343, APP]
12. Do not call the last row “Delete account” as X02 does: there is no account of a person here, and the bookings of the flat stay. The words “off this phone” say exactly how far it goes. [Our advice, rests on K166, S12, F16]

### Other layout references

#### Y02 JoulesCloud, Profitability report by instrument (desktop web), Seen, 2026-12-25

Read on page Q005.

A desktop report page of stacked white cards: period and instrument filters, a row of report tabs, a title with export, five figure tiles, a folded chart card and a table per instrument.

- **Filter card, 0 to 20% of the height:** card, top, about 98% of the width, rounded corners, white, thin grey line, soft shadow, holds: page title and one explaining line; date range field, left, about 31% of the width, outlined rounded field with floating label, holds: from and to date, calendar symbol; drop-down, middle, about 31% of the width, outlined rounded field, holds: which equipment; filled button, right of the drop-down, about 7% of the width, rounded, teal filling, holds: play symbol and apply; text buttons, far right, three, about 19% of the width together, no frame, holds: quick periods.
- **Report tabs, 20 to 30% of the height:** row of chips in a card, left, card 98% of the width; chips about 6 to 8% each, pill chips; the chosen one filled teal, others pale, holds: symbol and report name, eight of them.
- **Section title, 30 to 42% of the height:** card, full width, 98% of the width, white rounded card, holds: section name and the formula in one line; outlined button, right, about 11% of the width, rounded, teal line, holds: download symbol and export.
- **Figure tiles, 42 to 53% of the height:** five tiles in one row, equal spread, each about 18.5% of the width, 10% of the height, rounded, white with shadow; the last tinted pale green, holds: small label above a large monospaced money amount.
- **Charts folded, 53 to 64% of the height:** card, full width, 98% of the width, white rounded card, holds: heading and short line; outlined button, right, about 10% of the width, rounded, teal line, holds: chevron and show charts.
- **Table heading, 64 to 75% of the height:** card, full width, 98% of the width, white rounded card, holds: heading and short line.
- **Table, 75 to 100% of the height:** column header row, top, full width, plain bold text, thin line below, holds: eight column names, sort arrow on the last; table rows, below, each about 6.5% of the height, thin dividers; a short coloured bar at the left, holds: instrument name with type below, counts and money, profit in green.

**Fixed:** Cannot be seen.  
**Scrolls:** The page scrolls down: the table is cut off at the bottom edge.  
**Above what:** Cards lie on a very light grey ground with soft shadows.  

**After a touch**

- On Apply: Loads the report for the chosen period (text on the screen).
- On Show charts: Unfolds the charts, shown by the chevron and label.

**Colours**

- ground: very light grey, about #F6F8F8
- cards: white #FFFFFF
- good figure: green #1F8A3B on pale green #E6F3E9
- row markers: slate, purple and orange
- text: near black #212121
- secondary text: grey, about #667070

**Text sizes:** Money figures largest, bold, monospaced; section headings medium-large teal; table and body text medium; labels and explanations small grey.  
**Density:** Spacious cards with even gaps; a fairly dense table.  

**States**

- chosen report tab filled
- charts folded
- table sorted by profit, downwards

**Good**

- The formula is written beside the figure it produces.
- The result tile is tinted, so the bottom line stands out.
- Charts are folded away until wanted.

**Not to take**

- their icons
- their texts, instrument names and figures

#### Y03 LaundryShare, Reminder card about laundry left in a machine, Seen, 2026-12-25

Read on page Q003.

One tinted notice card: a small mascot at the left, a one-line message at the right and a single white pill button under the message.

- **Notice card, 0 to 100% of the height:** card, fills the picture, small cream margin around it, about 95% of the width, nearly the full height, large rounded corners (about 30 px on a 700 px wide picture), flat peach filling, no line, holds: holds mascot, message and button; drawing, left, vertically centred, about 11% of the width, 55% of the height, outlined cartoon figure, holds: a washing machine with a sad face; message text, upper right of the mascot, left aligned, about 66% of the width, one line, plain text on the card, holds: says that a named neighbour's laundry has not been taken out; pill button, below the message, left aligned with it, about 42% of the width, 33% of the card height, fully rounded, white filling, soft shadow, holds: bold label offering to send a kind reminder.

**Fixed:** Cannot be seen.  
**Scrolls:** Cannot be seen.  
**Above what:** The white button lies on the tinted card, with a soft shadow.  

**After a touch**

- On the white button: Sends a kind reminder in one tap (the page words say so).

**Colours**

- ground: warm cream, about #FEFAF2
- notice card: light peach, about #F9E4D6
- button: white #FFFFFF

**Text sizes:** Button label bold, message regular; both about the same medium-large size.  
**Density:** Airy: one message and one action, generous padding inside the card.  

**States**

- Shown when laundry is still in the machine at the start of the next slot (from the page words).

**Good**

- The problem and the one thing to do about it sit in the same card, so nobody has to search.
- The message names who it concerns, so the reminder is clear before it is sent.
- A soft tint and a friendly drawing keep a touchy subject from reading as a warning.

**Not to take**

- the washing-machine mascot
- the message and button texts
- the person's name

#### Y05 LaundryShare, Detail of a slot booked by someone else, with waitlist, Seen, 2026-12-25

Helps F01. Read on page Q003.

A short left-aligned stack of machine name, time with the holder, status, one full-width button and a small explanation under it.

- **Machine, 0 to 23% of the height:** heading, top left, about 16% of the width, plain bold text, holds: the machine's name.
- **Time and holder, 23 to 37% of the height:** text line, left aligned, about 30% of the width, plain grey text, holds: start and end time, a dot, the holder's first name.
- **Status, 37 to 52% of the height:** label, left aligned, about 10% of the width, plain semibold grey text, holds: the word for booked.
- **Action, 52 to 80% of the height:** wide pill button, full column, about 90% of the width, 23% of the height of the picture, fully rounded, light blue, soft shadow, holds: an hourglass symbol and a label to join the waiting list.
- **Explanation, 80 to 100% of the height:** small grey text, two lines, centred under the button, about 90% of the width, plain text, holds: says a cancellation books the waiting person automatically, first come first served.

**Fixed:** Cannot be seen.  
**Scrolls:** Cannot be seen.  
**Above what:** The button lies on the cream ground; the rounded top corners suggest a sheet.  

**After a touch**

- On the waitlist button: Puts you on the waiting list; if the slot is cancelled it is booked for you automatically (text on the screen).

**Colours**

- ground: warm cream, about #FEFBF4
- action: light blue, about #A9D8E9
- secondary text: mid grey, about #85827E

**Text sizes:** Machine name large bold; button label large semibold; time line medium regular; status medium semibold grey; explanation small grey.  
**Density:** Very light, with wide gaps between the few lines.  

**States**

- slot is booked by another person

**Good**

- A taken slot still offers something to do instead of ending in a dead end.
- The rule of the waiting list is written right under the button.
- Who holds the slot and when is read in one line.

**Not to take**

- the hourglass symbol as their styling
- their texts
- the neighbour's name

#### Y10 CourtReserve, Phone lock screen with two alerts from the app, Seen, 2026-12-25

Helps F11, F12.

A lock screen with a large clock, two stacked notifications from a club and two round system buttons at the bottom.

- **Clock, 0 to 32% of the height:** camera cut-out, top centre, about 30% of the width, black pill, holds: nothing; large time, centred, about 60% of the width, very large pale serif digits, holds: the time.
- **Notifications, 32 to 62% of the height:** two notification cards, stacked, full width, each about 88% of the width, 12% of the height, translucent rounded, holds: app icon at left, club name bold, two or three lines saying a place has opened, age at top right.
- **Wallpaper, 62 to 84% of the height:** blurred wallpaper, whole area, full width, green blur, holds: nothing.
- **System buttons, 84 to 100% of the height:** two round buttons, bottom left and right, each about 14% of the width, translucent circles, holds: torch and camera; home bar, bottom centre, about 35% of the width, thin white line, holds: none.

**Above what:** Notifications and buttons lie over the wallpaper.  

**Colours**

- notification ground: translucent pale green grey
- text: white
- app icon: black with green ring and white tick

**Text sizes:** Clock very large; sender bold small; message small; age smallest.  
**Density:** Very light.  

**States**

- two unread alerts, a few minutes old

**Good**

- Each alert names the club, what opened and when, so it can be judged without opening the app.

**Not to take**

- their app icon, caption and hand photo
- message texts and club name
- the lock screen itself is the phone's, not the app's

#### Y12 CourtReserve, Map search for clubs with a result card, Seen, 2026-12-25

A cut-out map with filter pills and a search bar on top, and a result card with a club overlapping its lower right.

- **Filters and search, 0 to 33% of the height:** status bar, top, over the map, full width of the map, plain, holds: time, signal, battery; back, two pills, settings, one row, pills about 24 and 36% of the width, white rounded, holds: people, day and length; place; search bar, below, about 94% of the width, translucent rounded, holds: magnifier, placeholder, place at right.
- **Map, 33 to 52% of the height:** map, behind everything, full width, flat map, holds: towns, roads, sea and green dot markers.
- **Result card, 52 to 100% of the height:** rest of the map, left of the card, about 40% of the width, map with green dots, holds: more places.

**Above what:** The search controls lie over the map; the result card lies over the map.  

**Colours**

- sea: light blue #A8DCFB
- land: pale green and cream
- markers and availability: green #4C9A52
- controls and card: white #FFFFFF
- text: near black #111111
- quiet text: grey #9A9A9A

**Text sizes:** Club name and price bold; pill text medium; details very small grey.  
**Density:** Map open; controls compact.  

**States**

- 79 matches
- courts available shown by a green dot

**Good**

- The current search terms stay readable as pills.

**Not to take**

- caption, the player photo and backdrop
- club name, photo and map styling

#### Y14 CourtReserve, Home with places and activities nearby, Seen, 2026-12-25

Filter pills on top, then two headed rows of large cards that scroll sideways, above a floating four-tab bar.

- **Filter row, 0 to 8% of the height:** two pills, left, about 28 and 41% of the width, outlined fully rounded, holds: people, date and length; place; two round buttons, right, about 9% of the width each, outlined circles, holds: search and filter.
- **Clear filters, 8 to 17% of the height:** text link, right, about 22% of the width, plain, holds: clear all filters.
- **Places heading, 17 to 20% of the height:** heading and link, one row, heading about 67% of the width, bold; link at right, holds: places near the town, view all.
- **Place cards, 20 to 53% of the height:** nothing for us (not described, or something our app leaves out).
- **Activities heading, 53 to 60% of the height:** heading and link, one row, heading about 58% of the width, bold, holds: activities nearby, view all.
- **Activity cards, 60 to 90% of the height:** card, left, next one cut off, about 73% of the width, outlined rounded; top half dark, holds: distance tag, large date, time and length, bookmark; below, type, name, club and town.
- **Tab bar, 90 to 100% of the height:** floating bar, bottom, about 93% of the width, 8% of the height, white rounded, shadow, holds: four symbols with words, first filled black: home, calendar, clubs, account.

**Fixed:** The tab bar lies over the content.  
**Scrolls:** Card rows scroll sideways (cut-off cards); the page scrolls down under the tab bar.  
**Above what:** The tab bar floats over the activity cards.  

**After a touch**

- On View all: Would show the whole list (label).
- On bookmark: Saves the card.

**Colours**

- ground: white #FFFFFF
- text: near black #111111
- quiet text: grey #9C9C9C
- available: green #4C9A52
- lines: light grey #E6E6E6

**Text sizes:** Section headings and card names bold, date very large bold; details small grey.  
**Density:** Roomy, large cards.  

**States**

- Home tab active
- filters set
- availability dot green

**Good**

- The cut-off next card shows that the row goes on.
- Availability is stated with a date on the card.

**Not to take**

- caption and backdrop
- photos, names, prices and symbols

#### Y15 JoulesCloud, Computer web app: edit sheet of one instrument, Seen, 2026-12-25

Read on page Q049.

A breadcrumb over one large card that stacks the instrument's header with actions, a row of section chips, a section heading and a form in two columns.

- **Breadcrumb, 0 to 7% of the height:** back arrow and path, top left, about 36% of the width, plain text; current parts grey, holds: three levels.
- **Instrument header, 7 to 20% of the height:** card inside the large card, full width, about 95% of the width, 9% of the height, rounded, thin line, blue bar at left, holds: name, outlined 'enabled' pill, one description line; actions, right side of the header, about 29% of the width together, red text button, two outlined buttons, one filled teal, holds: delete, check-in QR, duplicate, save.
- **Section chips, 20 to 29% of the height:** row of chips, one card, full width, chips about 5 to 9% each, pills; chosen filled teal, others pale; orange dot on two, holds: symbol and section name, thirteen of them.
- **Section heading, 29 to 39% of the height:** card, full width, about 95% of the width, rounded, thin line, holds: teal heading and one grey line.
- **Fields, 39 to 66% of the height:** two wide fields, left column: name; right column: type drop-down, each about 47% of the width, 7% of the height, outlined, rounded, floating label, holds: name and type; four fields, two in the left column, two in the right, each about 23% of the width, same outline, holds: brand, model, serial, location; two wide fields, left: status drop-down; right: colour, each about 47% of the width, same outline; colour square at right, holds: status and colour code.
- **Text areas and footer, 66 to 89% of the height:** two text areas, left column: description; right column: notes, each about 47% of the width, 13% of the height, outlined, rounded, holds: filled description, empty notes; creation line, bottom left, small, grey text, holds: when and by whom created.
- **Ground, 89 to 100% of the height:** empty page, under the card, full width, plain, holds: nothing.

**Above what:** Small cards lie inside the large card, which lies on a pale ground with a soft shadow.  

**After a touch**

- On back arrow: Returns to equipment management (path text).
- On Save: Stores the changes (label).

**Colours**

- ground: very pale grey #F6F8F8
- cards: white #FFFFFF
- destructive: red #D32F2F
- dot on a chip: amber #C68A10
- lines: light grey #D0D4D4
- text: near black #212121
- the instrument's own colour: blue #1E88E5

**Text sizes:** Instrument name largest bold; path and field values medium; headings medium teal; labels and help lines small grey.  
**Density:** Regular and roomy, even gaps between fields.  

**States**

- Equipment section chosen
- instrument enabled
- two sections marked with a dot
- notes empty
- required fields marked with a star

**Good**

- The status is readable beside the name.
- All sections of one instrument are one tap apart.
- The destructive action is red text, apart in weight from the filled save.

**Not to take**

- their symbols
- their texts, names and serial numbers

## 7. The look

**What all do** `look.all_do`

1. The ground is almost white: in LaundryShare a warm off-white (about #FDFAF4), in JoulesCloud a very light grey (about #F6F8F8), in CourtReserve white. In JoulesCloud white cards lie on it. [Found Y01, Y05, Y04, Y07, Y13, Y14]
2. One colour stands for what one can touch: light blue in LaundryShare, teal in JoulesCloud, black on the booking sheet of CourtReserve. [Found Y05, Y06, Y04, Y11]
3. Each machine has its own lane: side by side as columns in LaundryShare, as lanes or rows per instrument in JoulesCloud. [Found K009, Y01, K030, K045]
4. A booking is a coloured block in the time grid, and several colours stand beside each other: mint, yellow and lilac in LaundryShare, colours by type of instrument in JoulesCloud. [Found Y01, Y04, K030]
5. The name of the machine, the activity or the place is bold and medium to large; hour labels, details and explanations are small and grey. [Found Y01, Y04, Y07, Y13, Y14]
6. Lines are thin and light grey, between #D8D5D0 and #E6E6E6; they part things but do not draw a table. [Found Y01, Y04, Y11, Y13]
7. Time that cannot be booked gets another ground: pale pink in JoulesCloud, grey in CourtReserve. [Found Y04, K137]
8. Red belongs to cancelling, removing and putting out of order: a pale red ground in LaundryShare, red buttons or icons in JoulesCloud and CourtReserve. [Found Y06, Y15, Y16, Y17, Y21]
9. A taken time names the person who has it: name and emoji in LaundryShare, the member's name in bookpoint when the setting is on. [Found K016, K191, Y01]

**What nobody does** `look.nobody_does`

1. None of the plans we have seen is drawn as a list: they set blocks with gaps into a grid of faint lines. Draw ours with straight lines that run through from edge to edge, so that each slot is a line on the paper that hung on the door. [Our advice, rests on Y01, Y04, APP]
2. None makes the hour large: hour labels are small and grey there. Set the start of the slot as large and bold as the flats, because our people ask first when, and have half a minute and one hand. [Our advice, rests on Y01, Y04, APP]
3. None writes into an empty time that it is free: LaundryShare leaves an empty stretch, CourtReserve shows a button or none. Write “Free” into each free field, so that nobody has to guess whether an empty field is free, blocked or not loaded. [Our advice, rests on Y01, K137, APP]
4. None keeps its strongest colour for one's own booking: in LaundryShare the light blue is the chosen day, the own booking and the buttons at once. On our plan only the field of the own flat is filled with blue; the chosen day gets a thick line instead. [Our advice, rests on Y01, Y06, APP]
5. None shows a door instead of a person. Write “Flat 5” large in the field, without a picture or an own colour for each flat, because the reader wants to know at which door to ring. [Our advice, rests on K016, K191, APP]

Each direction is complete. Never mix parts of two.

### D01 Door list

The app is the ruled list from the door of the laundry room, with each flat written into its own field, because everybody in the house already knows how to read that list and only the crossing out has to go. [Our advice, rests on APP, Y01, K009, K137, K442]

| Role | Light |
| --- | --- |
| ground | \#F4F8FC |
| card | \#FFFFFF |
| text | \#14263A |
| quiet text | \#506478 |
| main | \#1D4ED8 |
| text on main | \#FFFFFF |
| second | \#FFFFFF |
| text on second | \#757575 |
| line | \#6B84A0 |
| good | \#1B6B3A |
| warning | \#B3261E |

**Typefaces**

- Public Sans: For everything. Hours and flats 20 in weight 700; the title of a page 24 in 700; buttons 18 in 600; “Free”, machine names and text 16 in 400; “As of 14:05”, “Yours” and explanations 14 in 400. Hours are set right-aligned in their column, so that they stand exactly below each other. (SIL Open Font Licence, Latin)

**Shapes:** Every corner is square (0). The plan is one table without gaps: lines of 1 between the columns, lines of 1 between the slots, a frame of 2 around the whole table, all in the line colour. No shadow anywhere; what lies above something else (a question, a message) has a frame of 2 in the text colour.  
**Density:** The five slots stand on one screen without scrolling: each line is 72 high, the hours take a column 72 wide at the left, the three fields share the rest in equal parts. The table begins 16 from the edges. Inside a field 8 of space on each side. With very large letters set in the phone the lines grow and the page scrolls; the three fields stay beside each other.  
**Pictures:** No photos. Only the four line drawings washing machine, dryer, blocked and calendar, in the main blue on white, uncut. The three machines stand 24 high at the left of their words in the head of the table. As flats and people have no picture, no place for a missing one exists.  
**Icons:** Line, 2 thick, with square ends and no filling, 24 by 24. The word always stands at the right of the drawing. All other signs are words: “Back”, “Close”. The bar at the bottom has only words.  
**Components:** Head of the plan: a row of days 56 high, weekday above, date below; the chosen day has a line of 4 in the text colour under it, no filled field. Fields: free = white with “Free” in the main blue; another flat = the pale ground colour with “Flat 5” bold in the text colour; own flat = filled with the main blue, “Flat 5” bold and white, below it “Yours”; blocked = the drawing and “Blocked” in quiet text on the pale ground; closed day = one pale field over all lines with the sentence in it. Rows on My bookings and House: 64 high, a line below, the word for the state at the right. Main button: blue, full width, 56 high, at the bottom above the bar. Second button: always filled white with a frame of 1, its grey letters never directly on the pale ground. Tick “with dryer”: a square of 28 with a line of 2; a blue tick in it when set. Field for the code: white, frame of 2, 64 high. Bar: white, line of 1 above, three equal parts; the chosen word is bold with a line of 4 above it. Grey button without a connection: pale ground, frame of 1, quiet text, and the reason below it.  
**Motion:** Only one movement: after booking the blue runs through the field from left to right in 240 ms, then the name of the flat stands in it. A message strip slides down from the top edge in 160 ms. With motion switched off in the phone the filled field and the strip stand there at once.  
**The one thing to remember:** One sees the own flat being written into the list: the empty field fills with blue from left to right like a line under a pen, and “Flat 5” stands on the list for everybody.  
**How it keeps to the user's choice:** It is the paper list itself: hours at the left, three fields beside them, straight lines, square corners, blue and white. The blue area on the plan is only the own flat. Each state has its word. The look stays the same at every setting of the phone.  

**Contrast**

- text on ground, light: 14.3 to 1, ok
- text on card, light: 15.3 to 1, ok
- quiet text on ground, light: 5.7 to 1, ok
- quiet text on card, light: 6.1 to 1, ok
- text on main on main, light: 6.7 to 1, ok
- text on second on second, light: 4.6 to 1, ok
- good on card, light: 6.5 to 1, ok
- warning on card, light: 6.5 to 1, ok

### D02 Timetable

The app reads like the timetable at a stop: the hour is the largest thing on the page and everything else hangs on it, because the first question in front of the laundry room is when. [Our advice, rests on APP, Y01, Y04, K108, K137]

| Role | Light |
| --- | --- |
| ground | \#F4F8FC |
| card | \#FFFFFF |
| text | \#14263A |
| quiet text | \#506478 |
| main | \#1D4ED8 |
| text on main | \#FFFFFF |
| second | \#FFFFFF |
| text on second | \#757575 |
| line | \#4F6E93 |
| good | \#0B6660 |
| warning | \#A33A0C |

**Typefaces**

- Barlow: For everything, because its narrow, even letters leave room for “Machine 1” in a small column. Start of a slot 34 in weight 700, end of the slot 18 in 500; flats 20 in 700; page title 24 in 700; buttons 18 in 600; words in fields and text 17 in 500; “As of 14:05” and explanations 15 in 500. (SIL Open Font Licence, Latin)

**Shapes:** Square corners (0) and only lines from left to right: 2 thick above each slot, in the line colour, from edge to edge of the screen. No upright lines; the three columns are held by their left edges alone. No frames around fields, except the own one, which is filled. No shadow.  
**Density:** The five slots fill the screen: 76 high each, hours in a column 88 wide, three columns with 8 of space between them. Few words: one in each field, two rows at most. Below the last slot nothing follows, so the page ends where the day ends.  
**Pictures:** No photos. The four line drawings in the main blue: washing machine and dryer in the head of the columns, 20 high beside their words; blocked in the field; calendar beside the word “Plan” in the bar. Flats have only their name, so no picture can be missing.  
**Icons:** Line, 1.5 thick, no filling, 20 by 20, the word at the right of it at the same height. No other signs; “Back” is a word at the top left.  
**Components:** Hour: the start very large, the end smaller behind it and quiet. Fields: free = “Free” in the main blue on the ground of the page; another flat = “Flat 5” bold in the text colour; own flat = a blue area from line to line with “Flat 5” in white and “Yours” below it, and the hour at the left in the main blue instead of the text colour; blocked = drawing and “Blocked”, quiet. Head: one line with the day (“Today”, the weekday, the date) at the left, and the words “Earlier” and “Later” at the right to leaf by one day, each with a touch area of 48. My bookings: the same rows, the day above the hour. House: the machines as rows with a large name and the state as a word below. Main button: blue, full width, 56 high, straight on the bottom edge above the bar. Second button: filled white, line of 2 above and below, grey letters. Tick “with dryer”: a row 56 high with a square of 24 at the left. Code field: only a thick line of 2 below six wide-set signs. Bar: white, line of 2 above, words; the chosen one in the text colour and bold, the others quiet.  
**Motion:** Leafing to another day moves only the fields sideways by one screen width in 200 ms; the hours at the left stand still, because each day has the same five lines. After booking the hour turns blue in 150 ms and the field right after it. With motion switched off, the new day and the blue stand there at once.  
**The one thing to remember:** The own hour turns blue: from an arm's length away, with the basket in front of one's body, one reads the large blue figure and knows when it is one's turn.  
**How it keeps to the user's choice:** A timetable is a printed list: plain upright letters, straight lines, hours at the left and three fields beside them. Blue as an area belongs only to the field of the own flat; the hour takes the colour only as a letter. No round shapes and no cards.  

**Contrast**

- text on ground, light: 14.3 to 1, ok
- text on card, light: 15.3 to 1, ok
- quiet text on ground, light: 5.7 to 1, ok
- quiet text on card, light: 6.1 to 1, ok
- text on main on main, light: 6.7 to 1, ok
- text on second on second, light: 4.6 to 1, ok
- good on card, light: 6.8 to 1, ok
- warning on card, light: 6.6 to 1, ok

### D03 Key board

The app looks like the key board in the hall of a house, one square for each machine and slot and the number of the flat large in it, because here neighbours look for a door number and not for a name. [Our advice, rests on APP, K016, K191, Y01]

| Role | Light |
| --- | --- |
| ground | \#F4F8FC |
| card | \#FFFFFF |
| text | \#14263A |
| quiet text | \#506478 |
| main | \#1D4ED8 |
| text on main | \#FFFFFF |
| second | \#FFFFFF |
| text on second | \#757575 |
| line | \#5F7A99 |
| good | \#17694F |
| warning | \#9C2F4B |

**Typefaces**

- Archivo: For numbers and headings: the number of a flat 32 in weight 800, hours 20 in 700, page title 24 in 700, the signs of the code 28 in 700. (SIL Open Font Licence, Latin)
- IBM Plex Sans: For everything one reads: “Flat”, “Free”, “Yours” and “Blocked” 14 in weight 500, text and rows 16 in 400, buttons 18 in 600, “As of 14:05” 14 in 400. (SIL Open Font Licence, Latin, Greek, Cyrillic)

**Shapes:** Square corners (0). Each field is a box of its own with a frame of 2 in the line colour and 6 of space to the next one, so the board shows three boxes in each of the five rows. The own box has no frame but is filled. No shadow, no box above another.  
**Density:** Boxes 72 high with 6 between them; the hours at the left in a column 64 wide. All five rows stand on one screen. The number fills about half of its box, nothing else is in it but one small word above. Everything outside the board stays small and short.  
**Pictures:** No photos. The four line drawings in the main blue, 28 high, stand in the head of the three columns beside the words, and “blocked” in the box of a blocked machine. The number of the flat takes the place other apps give to a face; if a flat has a name instead of a number, the name stands there in 18.  
**Icons:** Line, 2.5 thick, square ends, no filling, 28 by 28, so that they hold their own beside the heavy numbers. The word stands at the right of the drawing, never below it.  
**Components:** Boxes: free = white, a small square of 8 with a line of 2 in the middle like an empty hook, and “Free” below it; another flat = white, “Flat” small above, “5” large in the text colour; own flat = filled with the main blue, both in white, and a white line of 3 along its lower edge with “Yours” above it; blocked = pale ground, drawing and “Blocked”. Days: a row of square boxes of 48, the chosen one with a frame of 3 in the text colour. My bookings: one wide box for each booking, the own number at the left, day and hours at the right; only the next one is filled. House: three boxes for the machines, one below the other, with the state as a word. Main button: blue, square, 56 high, 16 from the edges. Second button: filled white, frame of 2, grey letters. Tick “with dryer”: the box of the dryer itself; a touch puts the own number in. Code field: six boxes of 48 in one row, one sign in each. Bar: white, three boxes without frames, the chosen word bold with a line of 4 below it.  
**Motion:** On Book a slot the own number stands in a blue box at the bottom edge. After “Book” it moves in a straight line up into its place on the board in 220 ms and stops without swinging. When a booking is given back, the number fades from the box in 120 ms and the empty hook stands there. With motion switched off, the number stands in its new place at once.  
**The one thing to remember:** One hangs the own number on the board: the blue box with the number of one's own door goes to its place, and all neighbours see it hanging there.  
**How it keeps to the user's choice:** The board is a table of straight lines and square corners with the hours at the left and three fields beside them; the boxes lie flat in the page and do not float. Flats are the largest and boldest thing, as the user wants for names of flats. Blue as an area is the own flat, and “Free”, “Flat” and “Blocked” stand as words in each box.  

**Contrast**

- text on ground, light: 14.3 to 1, ok
- text on card, light: 15.3 to 1, ok
- quiet text on ground, light: 5.7 to 1, ok
- quiet text on card, light: 6.1 to 1, ok
- text on main on main, light: 6.7 to 1, ok
- text on second on second, light: 4.6 to 1, ok
- good on card, light: 6.6 to 1, ok
- warning on card, light: 7.1 to 1, ok

### D04 Day pad

The app is the tear-off pad beside the door, one leaf for each day with its five lines, because one plans washing by the day and wants to know at the first look how many leaves away the own time is. [Our advice, rests on APP, Y13, K308, K440, K108]

| Role | Light |
| --- | --- |
| ground | \#F4F8FC |
| card | \#FFFFFF |
| text | \#14263A |
| quiet text | \#506478 |
| main | \#1D4ED8 |
| text on main | \#FFFFFF |
| second | \#FFFFFF |
| text on second | \#757575 |
| line | \#758DA7 |
| good | \#2B6A2B |
| warning | \#A8321A |

**Typefaces**

- Libre Franklin: For everything, like the print on a pad: the figure of the date 56 in weight 800, weekday 22 in 700, hours and flats 20 in 700, the sentence at the head 17 in 500, buttons 18 in 600, words in fields and text 16 in 400, tabs and “As of 14:05” 14 in 500. (SIL Open Font Licence, Latin, Cyrillic)

**Shapes:** Square corners (0). A leaf is white and goes from edge to edge; at its head a band of 8 in the ground colour with a line of 1 below it, the place where the pad is held. The five lines are 1 thick in the line colour; between the columns stand short strokes of 1 that do not touch the lines. Along the right edge a margin of 20 holds the tabs. No shadow: the leaves below show only as three lines of 1 at the foot, 4 apart.  
**Density:** Airier than a list: the date takes the top fifth of the leaf, below it one sentence, then the five lines of 64 each. Hours in a column 72 wide. On one leaf stands one day and nothing of another. All five lines are seen without scrolling.  
**Pictures:** No photos. The four line drawings in the main blue: washing machine and dryer beside their words above the columns, blocked in its line, calendar beside the sentence at the head of the leaf. No drawing fills an empty leaf; there “Free” stands in each field and is enough.  
**Icons:** Line, 1.5 thick, 24 by 24, no filling, the word at the right. No arrow for leafing: the edges of the leaves at the foot and the tabs at the side show that there is more, and “Next day” stands there as a word.  
**Components:** Head: the figure of the date very large, beside it weekday and month in two rows. Sentence below: “Your next wash: Thursday, washing machine 1”, or “Nothing booked. Both washing machines are free today.”, short and friendly like a note from a neighbour. Fields: free = “Free” in the main blue; another flat = “Flat 5” bold in the text colour; own flat = filled with the main blue from line to line, white letters, “Yours” below; blocked = drawing and “Blocked” in quiet text. Tabs: at the right edge one tab 20 wide and 48 high for each day of the coming week with its first letters; a day on which the own flat washes has a frame of 2 in the main blue, the others only a line. My bookings: one leaf for each booking, only the head and the own line. House: one leaf with a line for each machine and its state as a word. Main button: blue, full width of the leaf, 56 high. Second button: filled white, frame of 1, grey letters. Tick “with dryer”: a square of 26 at the end of a line. Code field: one line of 2 on an empty leaf. Closed day: the whole leaf in the ground colour with its sentence in place of the five lines. Bar: white, line of 1 above, three words, the chosen one bold.  
**Motion:** Leafing on: the leaf moves up by its full height in 260 ms and the next one lies there already; leafing back lets it come down again. After booking, the tab of that day comes out of the right edge by 8 in 180 ms. With motion switched off, the leaves change at once and the tab stands there.  
**The one thing to remember:** The own washing day sticks out of the pad: a tab with a blue frame stands out at the side, and from every other day one sees how many leaves it is away and gets there with one touch.  
**How it keeps to the user's choice:** A pad is paper with printed lines: hours at the left, three fields beside them, straight lines, square corners, blue and white. The leaf goes from edge to edge and does not float. The filled blue field of the own flat stays the strongest thing; the tab has only a frame. Free, booked and blocked stand there as words.  

**Contrast**

- text on ground, light: 14.3 to 1, ok
- text on card, light: 15.3 to 1, ok
- quiet text on ground, light: 5.7 to 1, ok
- quiet text on card, light: 6.1 to 1, ok
- text on main on main, light: 6.7 to 1, ok
- text on second on second, light: 4.6 to 1, ok
- good on card, light: 6.5 to 1, ok
- warning on card, light: 6.6 to 1, ok

## 8. Real content

### J01 House

full sheet; about T01.

**Values** `values`

1. **Machines set up before the start, list (en):** washing machine 1, washing machine 2, dryer [Our package APP, F01]
2. **Machines set up before the start, hard case (en):** dryer (it is set up like the washing machines and has its own place in every slot, but it cannot be booked alone: a list of “machines to book” holds only two) [Our advice, rests on APP, F01]
3. **14 flats, set up before the start, usual value (en):** Flat 1 to Flat 14 (all values: see J02) [Our package J02, APP]
4. **The five slots of a day, list (en):** 7 to 10, 10 to 13, 13 to 16, 16 to 19, 19 to 22 (a guess) [Our package R01]
5. **The five slots of a day, hard case (en):** 10 to 13, opened on Thursday at 12 o'clock (this slot is running, neither past nor still to come) [Our advice, rests on R01]
6. **The five slots of a day, hard case (en):** 13 o'clock exactly (10 to 13 ends and 13 to 16 begins in the same moment: one booking is over, the next is running, and no minute may count for both) [Our advice, rests on R01]
7. **The five slots of a day, hard case (en):** none, on a Sunday (the day stands in the row of days but has no slot; a page that always draws five rows breaks) (a guess) [Our package R01]
8. **The five slots of a day, hard case (en):** 7 to 10 above 10 to 13 (one digit above two: right-align the first number or keep one width for the column, otherwise the lines jump) [Our advice, rests on R01]
9. **The caretaker code, usual value:** KEYS22 (a guess) [Our package R17, J01]
10. **The caretaker code, usual value:** HR7M4C [Usual]
11. **The caretaker code, hard case:** B8S5Z2 (B and 8, S and 5, Z and 2 look alike on paper) [Usual]
12. **The caretaker code, hard case (en):** KEYS22, typed on another phone after a new caretaker code was made (only one is valid at a time: the old one gets the same answer as a wrong code) [Our advice, rests on R17, R27]
13. **The caretaker code, hard case (en):** KEYS22 and the ordinary code of Flat 2 (two codes lead to the same flat; only the first also opens the pages for looking after the house) [Our advice, rests on R17, R15]
14. **Which flat is the caretaker's own, usual value (en):** Flat 2 (a guess) [Our package J01]
15. **Which flat is the caretaker's own, usual value (en):** Flat 13 [Usual]
16. **Which flat is the caretaker's own, hard case (en):** Flat 2 after it was renamed “Ground floor left” (the house has to remember the flat itself, not its name) [Our advice, rests on J02]
17. **The Thursday on which the preview starts, usual value (en):** Thursday, 8 October 2026, 12 o'clock (proposal, still to be decided: one fixed date, so that the preview looks the same at every start; the closed Saturday of next week is then 17 October, the last of the 13 days after it Wednesday, 21 October) [Our advice, rests on J01]
18. **The Thursday on which the preview starts, hard case (en):** the preview is opened on a real Monday (the clock of the preview must not mix with the clock of the phone: “today”, the slot that is running and “As of …” all follow the Thursday) [Our advice, rests on J01]

**Open points** `open_points`

1. In which time zone does the house lie, so that the five slots, “today” and midnight mean the same moment on every phone? (for user)
2. Which date does the Thursday carry on which the preview starts, so that the days in the plan and the closed Saturday of next week can be written with their dates? (for spec)

Not found: Z01 (see what was not found).

### J02 Flat

full sheet; about T02; next to F01, F06, F07, F09, S02, S01, S04, S06.

**Values** `values`

1. **Name, list (en):** Flat 1, Flat 2, Flat 3, Flat 4, Flat 5, Flat 6, Flat 7, Flat 8, Flat 9, Flat 10, Flat 11, Flat 12, Flat 13, Flat 14 [Our package J02]
2. **Name, usual value (en):** Flat 6 [Our package J02]
3. **Name, usual value (en):** Flat 12 [Our package J02]
4. **Name, usual value (en):** Ground floor left [Usual]
5. **Name, longest (en):** Attic flat back left (20 letters with the spaces) [Usual]
6. **Name, hard case (en):** Groundfloorleftfront (20 letters without a gap: the name has no place where a narrow column could break it) [Usual]
7. **Name, hard case (en):** B (one letter only: too narrow to touch if the touch field is only as wide as the name) [Usual]
8. **Name, hard case (en):** Flat 7 & studio (a special character) [Usual]
9. **Name, hard case (en):** “Flat 6 ” with a gap at the end (looks like “Flat 6” but is not the same text: cut gaps at both ends before saving) [Usual]
10. **Name, hard case (en):** Top floor, given to Flat 13 and to Flat 14 (the same name twice in the plan, and nobody knows at which door to ring; proposal, still to be decided: refuse the second one with “Another flat already has this name.”) [Our advice, rests on J02, R03]
11. **Name, hard case (en):** Flat 1, Garden flat, Flat 3 (Flat 2 was renamed; proposal, still to be decided: the 14 flats keep the order of the start on S10, because sorted by name “Garden flat” would move behind Flat 14 and the caretaker looks for it between Flat 1 and Flat 3) [Our advice, rests on J02, F09]
12. **Name, hard case (en):** Flat 1 and Flat 11 below each other (sorted as text, Flat 10 would stand before Flat 2; order by the number of the start) [Our advice, rests on J02]
13. **Name, hard case (en):** Ground floor left, typed over “Flat 2” while other phones have the plan open (the new name takes the place of the old one within 10 seconds, without loading by hand; proposal, still to be decided: only the caretaker changes a name, on S11, where the code of the flat stands too) [Our advice, rests on J02, F09, S02, R25]
14. **Code, usual value:** WASH66 (a guess) [Our package R15, J02]
15. **Code, usual value:** RT4KX9 [Usual]
16. **Code, usual value:** 7HMB3W [Usual]
17. **Code, hard case:** wash66 (typed in small letters: it has to count as WASH66) [Our advice, rests on R15, F06]
18. **Code, hard case:** WASH 66 (typed or pasted with a gap: seven signs in a field for 6) [Our advice, rests on R15, F06]
19. **Code, hard case:** WASHO6 (the letter O stands in no code, like 0, 1, I and L: the app can say so without asking the backend and without counting a wrong code) [Our advice, rests on R15, R18]
20. **Code, hard case (en):** WASH66 after the caretaker has made a new code for Flat 6 (it was right yesterday and is wrong today: all phones that got in with it stand on S01 again) [Our advice, rests on R16]
21. **How many phones use it, usual value:** 1 [Usual]
22. **How many phones use it, usual value:** 3 [Usual]
23. **How many phones use it, longest:** 12 (two digits, because there is no upper limit for a flat) [Our advice, rests on R15]
24. **How many phones use it, hard case (en):** 0 (Flat 4, Flat 11 and Flat 14 in the preview) (a guess) [Our package J02]
25. **How many phones use it, hard case (en):** 1 phone, 3 phones, and “no phone yet” in place of the zero (one word in the singular: “1 phones” is the usual mistake on S10) [Our advice, rests on F09, S10]
26. **Its bookings, at most 2 that count, usual value (en):** 1 booking: today, 13 to 16, washing machine 1 with dryer (Flat 6 in the preview) (a guess) [Our package J02, R03]
27. **Its bookings, at most 2 that count, longest (en):** 2 bookings: Wednesday, 10 to 13, washing machine 2 with dryer; Saturday, 16 to 19, washing machine 1 with dryer [Our advice, rests on R03, R01]
28. **Its bookings, at most 2 that count, hard case (en):** 1 that counts and 1 that has fallen away because the Saturday of next week is closed (Flat 6 in the preview: two lines on S04, but only 1 of 2 is used) (a guess) [Our package J02, R03]
29. **Its bookings, at most 2 that count, hard case (en):** 2 bookings made on two phones of the flat in the same minute, while 1 was already there (the limit counts for the flat: only one of the two may be saved, and the other phone has to say why) [Our advice, rests on R03, F07]
30. **Its bookings, at most 2 that count, hard case (en):** none (S04 has no line to show and needs a sentence instead) [Usual]

**Words people use** `words`

1. **residents** (en, all people who live in one flat): A BookPoint page calls the people of a flat this way: “each flat's residents” are put in a group so that limits count per flat. [Found K109]
2. **Limits per group** (en, one limit shared by all people of a flat; in our app this is always so (R03) and needs no switch and no group): The switch in BookPoint that makes the limits count for the whole flat; its page gives the reason that “a family of four shouldn't get four times the washing time of someone who lives alone”. [Found K109]

**Open points** `open_points`

1. Who changes the name of a flat from “Flat 6” to another one, and on which page, since the name may have 1 to 20 letters but no sheet says where it is typed? (for spec)
2. May two flats carry the same name, or does the app refuse the second one, and with which words? (for spec)
3. In which order do the 14 flats stand in a list after some of them have been renamed: in the order from 1 to 14 as at the start, or sorted by the new names? (for spec)

### J03 Phone

full sheet; about T03; next to F06, F07, F09, F11, F16, S01, S02, S04.

**Values** `values`

1. **To which flat it belongs, usual value (en):** Flat 6 [Our package J03]
2. **To which flat it belongs, usual value (en):** Flat 9 [Usual]
3. **To which flat it belongs, hard case (en):** none (the flat was taken off this phone: the app stands on S01 and must not show the old plan for a moment first) [Our advice, rests on F16, S01]
4. **To which flat it belongs, hard case (en):** Flat 6, then Flat 2 (the same phone after the flat was changed on S12: plan, bookings and own marks of Flat 6 must be gone before those of Flat 2 are drawn) [Our advice, rests on J03, F16]
5. **Whether it got in with the caretaker code, list (en):** yes, no [Usual]
6. **Whether it got in with the caretaker code, hard case (en):** two phones of Flat 2: one got in with KEYS22 (yes), the other with the ordinary code of Flat 2 (no) (a new code for Flat 2 signs out only the second one) [Our advice, rests on R27, R17, R16]
7. **Whether it got in with the caretaker code, hard case (en):** “2 phones” at Flat 2 on S10 (proposal, still to be decided: the phone with the caretaker code counts too, because it belongs to Flat 2 and shows and changes the same bookings) [Our advice, rests on J03, R17, F09]
8. **The switch for the reminder, list (en):** on, off (on at the start) (a guess) [Our package R21]
9. **The switch for the reminder, hard case (en):** on, while the phone itself does not allow messages (the switch says yes and nothing arrives: a line beside it has to say so) [Our advice, rests on R21]
10. **The switch for the reminder, hard case (en):** on at one phone of Flat 6, off at the other (each phone switches it for itself: only the first one gets the reminder) (a guess) [Our package R21]
11. **The switch for the reminder, hard case (en):** switched off in the cellar without a connection (the switch moves at once, but whoever sends the reminder learns of it only with the next connection) [Our advice, rests on APP, R21]
12. **Whether the phone allows messages, list (en):** allowed, not allowed, not asked yet [Usual]
13. **Whether the phone allows messages, hard case (en):** the app was uninstalled (Expo's servers answer \`DeviceNotRegistered\`, and sending to this phone should stop; page of 2026-11-02) [Found K235]
14. **Whether the phone allows messages, hard case (en):** allowed yesterday, not allowed today (the person changed it in the phone's settings while the app was closed: read it anew at every opening) [Our advice, rests on J03, R21]
15. **The plan loaded last, with the time, usual value (en):** As of 14:05 (a guess) [Our package APP, R24]
16. **The plan loaded last, with the time, usual value (en):** As of 12:04 [Our advice, rests on R24]
17. **The plan loaded last, with the time, usual value (en):** As of yesterday, 21:37 [Our advice, rests on R24]
18. **The plan loaded last, with the time, longest (en):** As of Wednesday, 30 September, 21:37 [Our advice, rests on R24]
19. **The plan loaded last, with the time, hard case (en):** As of Monday, 18:40, opened on Thursday in the cellar without a signal (a time alone would look like today; proposal, still to be decided: show the stored plan with its day as long as it holds today or a later day, because a booking made on Monday may still stand) [Our advice, rests on R24, APP]
20. **The plan loaded last, with the time, hard case (en):** stored two weeks ago, opened without a signal (no stored day is left to show: “You need a connection to see this day” stands in the place of the slots) [Our advice, rests on R24, APP, S02]
21. **The plan loaded last, with the time, hard case (en):** none (the code was typed, and the signal went before the first plan had arrived: there is nothing to show and no time to name) [Our advice, rests on R24]
22. **Wrong codes in a row, list:** 0, 1, 2, 3, 4, 5 (a guess) [Our package R18]
23. **Wrong codes in a row, hard case (en):** 4, and then the app is closed and opened again (the count has to stay) [Our advice, rests on R18]
24. **Wrong codes in a row, hard case (en):** 5, and the clock of the phone is set 10 minutes ahead (the wait must not end by this: count it in the backend) [Our advice, rests on R18]
25. **Wrong codes in a row, hard case (en):** 3, then the right code (the count goes back to 0, because only wrong codes in a row count) [Our advice, rests on R18]
26. **State, list (en):** signed in, signed out [Our package J03]
27. **State, hard case (en):** signed out by a new code while the phone was switched off (it learns this only at its next opening with a connection; proposal, still to be decided: then delete the stored plan and bookings as when the flat is taken off, because people who moved out should not go on reading them) [Our advice, rests on R16, F16]
28. **State, hard case (en):** signed in with the caretaker code on the phone on which the new caretaker code was made (all other phones with the old one are out, this one stays in with a code that is no longer valid for typing) [Our advice, rests on R27]

**Open points** `open_points`

1. Are the plan and the bookings that were loaded last deleted from a phone that is signed out by a new code, as they are when the flat is taken off it? (for spec)
2. Does a phone that got in with the caretaker code count among the phones of the caretaker's own flat, so that this flat shows for example “2 phones”? (for spec)
3. From which age is a stored plan no longer shown without a connection, for example one that was loaded on Monday and is opened on Thursday, and what stands there instead? (for spec)

### J04 Machine

full sheet; about T04; next to F01, F08, F10, F14, S02, S06, S08, S03.

**Values** `values`

1. **Name, list (en):** washing machine 1, washing machine 2, dryer [Our package J04]
2. **Name, longest (en):** washing machine 2 [Our package J04]
3. **Name, list (en):** Washing machine 1, Washing machine 2, Dryer (the full names also as headings of the three narrow columns on S02, no short form, because the name cannot be changed) [Our package J04, S02]
4. **Name, hard case (en):** washing machine 1 and washing machine 2 (they differ only in the last sign: if the name is cut off at the end, both read the same) [Our advice, rests on J04]
5. **Works or blocked, list (en):** works, blocked [Our package J04, R11]
6. **Works or blocked, hard case (en):** both washing machines blocked and only the dryer works (no slot can be booked, and the dryer can be ticked nowhere) [Our advice, rests on R12, S02, S08]
7. **Works or blocked, hard case (en):** the dryer is blocked, both washing machines work (every slot can still be booked, only without the dryer) (a guess) [Our package R13, F14]
8. **Works or blocked, hard case (en):** washing machine 1 is blocked at 12 o'clock while Flat 9 is washing on it (the booking 10 to 13 falls away although the drum is turning: the plan says “blocked” in a slot that is running) [Our advice, rests on R12, J04]
9. **Works or blocked, hard case (en):** blocked, with an open report of Flat 9 (two states at one machine; proposal, still to be decided: S06 shows only “blocked”, because the report has reached its aim, and the caretaker still finds the report on S08) [Our advice, rests on J04, S06, S08]
10. **Since when it has been blocked, usual value (en):** today, 8:15 [Usual]
11. **Since when it has been blocked, usual value (en):** Tuesday, 18:40 [Usual]
12. **Since when it has been blocked, longest (en):** Wednesday, 30 September, 10:45 [Usual]
13. **Since when it has been blocked, hard case (en):** 30 December, seen on 4 January (the block has lasted over the turn of the year, because it does not end by itself: without the year it looks like a day still to come) [Our advice, rests on R11]
14. **Since when it has been blocked, hard case (en):** empty, because the machine works (no “since” may stand there without a time behind it) [Usual]
15. **Since when it has been blocked, usual value (en):** blocked since Tuesday, 18:40 (proposal, still to be decided: this line stands for everybody on S06 and for the caretaker on S08, because a flat then knows whether the fault is new) [Our advice, rests on J04, S06, S08]
16. **Its open reports, for the caretaker, usual value (en):** Flat 9: “The water stays in” (a guess) [Our package J04]
17. **Its open reports, for the caretaker, usual value (en):** Flat 3: “The door does not open any more” [Usual]
18. **Its open reports, for the caretaker, longest (en):** Flat 12: “It stopped in the middle of the wash, the drum is full of water and the door stays shut. My washing is still inside.” (a line may have up to 200 letters) [Our advice, rests on F10]
19. **Its open reports, for the caretaker, hard case (en):** Flat 5, “no text” (“Send” is enough: S08 then shows these words in place of the line, beside the flat, the day and the time) [Our advice, rests on F10, S08]
20. **Its open reports, for the caretaker, hard case (en):** none (S08 shows no heading for reports then) [Usual]
21. **Its open reports, for the caretaker, hard case (en):** 3 reports from three flats about the same machine (one block answers all of them) [Usual]
22. **Its open reports, for the flats, usual value (en):** reported [Our package J04, S06]
23. **Its open reports, for the flats, hard case (en):** reported and works at the same time (a report alone does not block the machine: it can still be booked, and “reported” must not look like “blocked”) [Our advice, rests on J04, S06, R11]
24. **Its open reports, for the flats, hard case (en):** reported, and 3 flats have done so (the flats read the word once, without a number, without the flats and without their lines) [Our advice, rests on J04, S06]

**Words people use** `words`

1. **Available** (en, free to use at this moment; it says nothing about a booking, so it is not our “free” in the plan): LaundryView shows it at a machine that is not running a cycle. [Found K145]
2. **In Use** (en, the drum is turning; our app does not know this, it knows only the slot that is running): LaundryView shows it at a machine that is running. [Found K145]
3. **Idle** (en, done, but the washing is still inside): LaundryView shows it when the cycle has finished but the door has not yet been opened. [Found K145]
4. **Unavailable** (en, temporarily offline or in need of repair; the nearest word to our “blocked”): LaundryView shows it when it has detected a problem with the machine. [Found K146]
5. **Operational** (en, the instrument works; our word is “works”): JoulesCloud shows it as one of four statuses of an instrument. [Found K195]
6. **Out of service** (en, the instrument cannot be used; our word is “blocked”, and our app keeps only since when; a note why comes later): JoulesCloud shows it as one of four statuses of an instrument, next to “Operational”, “Maintenance” and “Disabled”, and keeps every change with its reason. [Found K195, K196]
7. **washer** (en, washing machine; in our app the dryer is a tick on the washing machine and is not booked on its own): A help page of BookPoint uses it beside “dryer” when it sets up the two machines, each as something to book of its own. [Found K184]
8. **W1** (en, the first washing machine; W stands for washer): A household laundry app gives it as an example of a machine name that people will say out loud (page of 2026-10-26). [Found K437]
9. **Dryer left** (en, the dryer on the left; a place helps where two machines look the same): The second example of the same page: a machine named by its place in the room. [Found K437]

**Open points** `open_points`

1. What stands at a machine on House when it is blocked and also has open reports: only “blocked”, or “blocked” and “reported”? (for spec)
2. Who sees since when a machine has been blocked, and on which pages does it stand: only the caretaker on S08, or everybody on House? (for spec)
3. By what do people in the laundry room see which one is washing machine 1 and which one is 2: a number on the machine, or its place on the left and on the right? (for user)

### J05 Booking

full sheet; about T05; next to F01, F02, F03, F04, F05, F07, F08, F11.

**Values** `values`

1. **The flat, usual value (en):** Flat 6 (a guess) [Our package J05, R09]
2. **The flat, usual value (en):** Flat 9 (a guess) [Our package J05, R09]
3. **The flat, longest (en):** Flat 12 (a guess) [Our package J05, R09]
4. **The flat, hard case (en):** Flat 12 twice in the slot 10 to 13 today, at washing machine 2 and at the dryer (one booking with a tick, not two bookings: a touch on either place has to lead to the same one) [Our advice, rests on R09, R05]
5. **Day and slot, usual value (en):** Thursday, 13 to 16 (a guess) [Our package J05, R01]
6. **Day and slot, usual value (en):** Friday, 7 to 10 [Our advice, rests on R01]
7. **Day and slot, usual value (en):** Saturday, 19 to 22 [Our advice, rests on R01]
8. **Day and slot, longest (en):** Wednesday, 30 September, 10 to 13 [Usual]
9. **Day and slot, hard case (en):** Thursday, 10 to 13, seen at 12 o'clock (the slot is running) [Our advice, rests on R01]
10. **Day and slot, hard case (en):** Thursday, 8 October, 13 to 16, and Thursday, 15 October, 13 to 16 (both bookings of one flat: only the date tells them apart, so the weekday alone is not enough on S04) [Our advice, rests on R03, R01]
11. **Day and slot, hard case (en):** Friday, 16 to 19, on washing machine 1 and on washing machine 2 (both bookings of one flat in the same slot: they count as 2, and one tick for the dryer is enough for both) [Our advice, rests on R04, R05]
12. **Day and slot, hard case (en):** Friday, 1 January, 7 to 10, booked on 21 December (the day lies in the next year) [Usual]
13. **Day and slot, hard case (en):** Thursday, 13 to 16, on the plan of a phone set to another time zone (the slot is a time of the house: it must not turn into 12 to 15) [Our advice, rests on R01, APP]
14. **Slot, list (en):** 7 to 10, 10 to 13, 13 to 16, 16 to 19, 19 to 22 (a guess) [Our package R01]
15. **Washing machine 1 or 2, list (en):** washing machine 1, washing machine 2 [Our package J05, R09]
16. **With or without dryer, list (en):** with dryer, without dryer [Our package R05]
17. **With or without dryer, hard case (en):** 10 to 13 today: Flat 12 on washing machine 2 has the dryer, so Flat 9 on washing machine 1 in the same slot is without it (a guess) [Our package R05, J05]
18. **With or without dryer, hard case (en):** with dryer, and then the booking is cancelled (the dryer is free again together with the slot, and the flat on the other washing machine can tick it now) [Our advice, rests on R05, R10]
19. **When it was made, usual value (en):** Tuesday, 18:42:07 [Usual]
20. **When it was made, hard case (en):** Flat 3 at 18:42:07.120 and Flat 5 at 18:42:07.480 for the same machine and slot (a time in whole seconds cannot say who was first) [Our advice, rests on R02]
21. **When it was made, hard case (en):** Flat 3 taps first, Flat 5 is first at the backend (a weak signal in the cellar: what counts is when the booking arrives, so the time is set by the backend and never by the phone) [Our advice, rests on R02, R03]
22. **State, list (en):** booked, running, ended, cancelled, fallen away [Our package J05]
23. **State, usual value (en):** Now (proposal, still to be decided: this word stands beside “10 to 13” in the plan while the slot is running, with a frame in the accent colour, because a colour alone is not seen by everybody and not read out) [Our advice, rests on J05, F01, R01]
24. **State, hard case (en):** ended, but still pale in the plan: Flat 3, 7 to 10 on washing machine 1 with dryer, seen at 12 o'clock on the same day (it looks like a booking, but a touch on it may change nothing) [Our advice, rests on R23, J05]
25. **State, hard case (en):** running, 13 to 16, cancelled by Flat 6 shortly before 16 o'clock (allowed until the slot ends: the place is free at once, and another flat may book the rest of the slot) [Our advice, rests on R10, R08, R04]
26. **State, hard case (en):** ended, 19 to 22, with the app left open over midnight (before midnight it is still pale in the plan, after midnight the whole day is gone and “today” is another day) [Our advice, rests on R23, R22]
27. **When it has fallen away: the reason, list (en):** This machine was blocked, Closed on this day (a guess) [Our package J05, R12, R14]
28. **When it has fallen away: the reason, longest (en):** This machine was blocked [Our package J05]
29. **When it has fallen away: the reason, hard case (en):** This machine was blocked, although the machine works again in the meantime (the booking stays struck through and does not come back; “Pick a new time” may lead to the same slot if it is still free) [Our advice, rests on R12, R22]
30. **When it has fallen away: the reason, hard case (en):** This machine was blocked, and the day is closed afterwards too (one booking, two reasons: the first one stays, because the booking was already gone) [Our advice, rests on R12, R14]
31. **How many, longest (en):** 10 bookings in the house on one day (both washing machines in all five slots: no slot is free) (a guess) [Our package J05, R01, R02]
32. **How many, hard case (en):** 2 that count and 1 that has fallen away (three lines on S04, while “2 of 2” stands above them: the struck-through one is not counted) [Our advice, rests on R03, R04, R22, F03]
33. **How many, hard case (en):** none (no line on top of the plan and none on S04) [Usual]
34. **Bookings of other flats in the preview (proposal), usual value (en):** Friday, 7 to 10, washing machine 1 with dryer, Flat 2 (the caretaker's own flat, so that the caretaker's phone has a booking on S04 too) [Our advice, rests on J05, R01, R03, R05]
35. **Bookings of other flats in the preview (proposal), usual value (en):** Friday, 19 to 22, washing machine 2 without dryer, Flat 8 [Our advice, rests on J05, R01, R03, R05]
36. **Bookings of other flats in the preview (proposal), usual value (en):** Saturday, 10 to 13, washing machine 1 with dryer, Flat 13 [Our advice, rests on J05, R01, R03, R05]
37. **Bookings of other flats in the preview (proposal), usual value (en):** Saturday, 10 to 13, washing machine 2 without dryer, Flat 1 (together with Flat 13 the one full slot to come) [Our advice, rests on J05, R01, R03, R05]
38. **Bookings of other flats in the preview (proposal), usual value (en):** Monday, 16 to 19, washing machine 2 with dryer, Flat 10 [Our advice, rests on J05, R01, R03, R05]
39. **Bookings of other flats in the preview (proposal), usual value (en):** Tuesday, 7 to 10, washing machine 1 without dryer, Flat 7 [Our advice, rests on J05, R01, R03, R05]
40. **Bookings of other flats in the preview (proposal), usual value (en):** Thursday in a week, 13 to 16, washing machine 2 with dryer, Flat 3 [Our advice, rests on J05, R01, R03, R05]
41. **Bookings of other flats in the preview (proposal), usual value (en):** Wednesday, 13 days after the start, 19 to 22, washing machine 1 without dryer, Flat 9 (with its running booking of today Flat 9 has 2; Flat 4, Flat 11 and Flat 14 have no phone and so no booking) [Our advice, rests on J05, R01, R03, R05]
42. **Fallen-away booking of Flat 6 in the preview (proposal), hard case (en):** Saturday of next week, 10 to 13, washing machine 2 with dryer, “Closed on this day” (struck through on S04 below the booking of today, which starts earlier; “1 of 2” stands above, not “2 of 2”) [Our advice, rests on J05, R14, R22]

**Figures** `figures`

1. **Length of one washing slot:** 90 minutes for a washer, advised by one source (BookPoint) for most buildings; the length of our slots is fixed in R01. (lowest 90 minutes, highest 90 minutes) [Found K185]
2. **Length of one dryer slot:** 60 minutes for a dryer, advised by the same source; in our app the dryer is a tick on the washing slot and has no length of its own. (lowest 60 minutes, highest 60 minutes) [Found K185]

**Words people use** `words`

1. **washer** (en, washing machine): A page of BookPoint with advice on slot lengths uses it beside “dryer”. [Found K185]

**Open points** `open_points`

1. On which days, in which slots and on which machines do the 8 further bookings of other flats lie in the preview, and which slot did the booking of Flat 6 have that has fallen away? (for spec)
2. How does the plan mark the slot that is running: with a word such as “Now”, a frame or a colour? (for spec)

### J06 Report

full sheet; about T06; next to F08, F10, S06, S08, S07.

**Values** `values`

1. **Which flat sent it, usual value (en):** Flat 9 (a guess) [Our package J06]
2. **Which flat sent it, hard case (en):** Flat 3 and Flat 9 with one open report each, both about washing machine 2 (two reports, one fault: S08 lists both, and one tap of the caretaker closes both) [Our advice, rests on R19]
3. **Which flat sent it, hard case (en):** Flat 9, whose phones got a new code because other people moved in (proposal, still to be decided: the open report stays for the caretaker, because the machine is still broken, but its line is no longer shown on S07, because the new people did not write it) [Our advice, rests on J06, R19]
4. **Which machine, list (en):** washing machine 1, washing machine 2, dryer [Our package J06, R19]
5. **Which machine, hard case (en):** Flat 6 with an open report about each of the three machines (3 is the most one flat can have open) (a guess) [Our package J06, R19]
6. **A line of at most 200 letters, usual value (en):** The water stays in (a guess) [Our package J06]
7. **A line of at most 200 letters, usual value (en):** Stopped in the middle, my washing is stuck inside [Our advice, rests on K152]
8. **A line of at most 200 letters, usual value (en):** The door does not close [Our advice, rests on K253]
9. **A line of at most 200 letters, usual value (en):** No water comes in [Our advice, rests on K255]
10. **A line of at most 200 letters, usual value (en):** The water stays cold [Our advice, rests on K254]
11. **A line of at most 200 letters, usual value (en):** There are black stains on my washing after the last wash [Our advice, rests on K149]
12. **A line of at most 200 letters, longest (en):** It stopped in the middle of the wash, the drum is full of water and the door stays shut. My washing is still inside. It made a loud noise first, then the lights went out. I am at home until ten today. [Usual]
13. **A line of at most 200 letters, hard case (en):** none: the report holds only the flat, the machine and the time (S08 must not show empty quotation marks) (a guess) [Our package J06, R19, F10]
14. **A line of at most 200 letters, hard case (en):** only gaps or line breaks typed (counts as none, otherwise the caretaker sees an empty line) [Our advice, rests on R19]
15. **A line of at most 200 letters, hard case:** 5C (only the code that stands on the machine; two signs are a full report) [Our advice, rests on K252]
16. **A line of at most 200 letters, hard case (en):** Door won't open – it says "dE" (apostrophe, dash and quotation marks inside a line that S08 itself puts in quotation marks) [Our advice, rests on K253]
17. **A line of at most 200 letters, hard case (es):** La puerta no se abre (a neighbour writes in another language: the line is shown as it was typed, and an accent counts as part of its letter) [Usual]
18. **Day and time of sending, usual value (en):** today, 8:52 [Usual]
19. **Day and time of sending, usual value (en):** Wednesday, 21:30 [Usual]
20. **Day and time of sending, hard case (en):** Tuesday, 15 September, 21:30, seen on 8 October and still open (a report has no time limit: a weekday without a date would look like this week) [Our advice, rests on J06]
21. **State, list (en):** open, closed [Our package J06, R20]
22. **State, hard case (en):** closed two days ago, and the same flat reports the same fault again (the old one reads “works again”, the new one “sent”; proposal, still to be decided: the open one stands on top on S07, because it is the one that still matters) [Our advice, rests on R20]
23. **State, hard case (en):** closed on Thursday morning, looked at on the Thursday after (the 7 days run out while S07 is open: the line may vanish at the next opening, not under the finger) (R20 is a guess) [Our advice, rests on R20, J06]
24. **State, hard case (en):** closed by “it works” although the fault is still there (the flat may send a new report at once, because the old one no longer counts as open) [Our advice, rests on R20, R19]
25. **What the flat that sent it reads on S07, list (en):** sent, blocked, works again (a guess) [Our package S07, J06]
26. **What the flat that sent it reads on S07, hard case (en):** blocked, although nobody has read the line (another flat reported the same machine, and the caretaker blocked it: all open reports about it change together) [Our advice, rests on S07, J06]
27. **What all flats read at the machine on S06, usual value (en):** reported (a guess) [Our package S06, J06]
28. **What all flats read at the machine on S06, hard case (en):** reported, read by Flat 6 (Flat 6 did not send it: it sees the word, but neither Flat 9 nor “The water stays in”) [Our advice, rests on S06, J06]

**Words people use** `words`

1. **stopped mid-cycle** (en, the machine stood still before the wash was finished): A help page for shared laundry machines names this fault: “the machine has stopped mid-cycle”. [Found K152]
2. **stuck** (en, the washing cannot be taken out of the machine): The same help page says “your washing is stuck”. [Found K152]
3. **machine number** (en, which of the machines it is; in our app the machine is chosen by a touch and the time is set by the app, so only the clothes are left for the line): A help page asks people to name it in a report, together with the laundry room location, the time and whether the clothes were affected. [Found K149]
4. **Water drainage issue** (en, the water does not run out of the drum; in the preview Flat 9 writes “The water stays in”): Samsung names a fault this way, with the codes 5C and 5E (page of 2025-02-19). [Found K252]
5. **Water supply issue** (en, no water or too little water comes into the machine): Samsung names a fault this way, with the codes 4C and 4E (page of 2025-02-19). [Found K255]
6. **Door issues** (en, the door is not fully closed or something is trapped in it): Samsung heads the door faults with it, with codes such as dC and dE (page of 2025-02-19). [Found K253]
7. **Water heater not functioning** (en, the water stays cold): Samsung names a fault this way, with the codes E5 and E6 (page of 2025-02-19). [Found K254]
8. **resolve** (en, to end a report; our caretaker does it with one tap, by opening the machine again or by saying that it works, and there is no severity): JoulesCloud: technicians give an incident a severity (Low, Medium, High, Critical), assign it and “resolve it”. [Found K197]

**Open points** `open_points`

1. In which order do the own reports stand on S07 when an open one and a closed one about the same machine are there at the same time: the newest first, or the open ones first? (for spec)
2. What happens to the open reports of a flat when it gets a new code because other people move in: do they stay with their line for the new people, or are they closed? (for spec)

### J07 Closed day

full sheet; about T07; next to F01, F15, S02, S06, S09.

**Values** `values`

1. **The date, usual value (en):** Saturday of next week (the closed day in the preview) (a guess) [Our package J07]
2. **The date, usual value (en):** Saturday, 17 October (the same day with its date, if the preview starts on Thursday, 8 October 2026; proposal, still to be decided: one fixed date, so that the preview looks the same at every start and the words in the plan and in the list always fit) [Our advice, rests on J07]
3. **The date, usual value (en):** Friday, 25 December [Usual]
4. **The date, usual value (en):** Friday, 1 January [Usual]
5. **The date, longest (en):** Wednesday, 29 September 2027 [Usual]
6. **The date, hard case (en):** Friday, 25 December 2026 and Saturday, 25 December 2027 in one list (without the year they look like the same day; proposal, still to be decided: the year stands only behind days of another year than today's, so the usual line stays short) [Our advice, rests on R14]
7. **The date, hard case (en):** today, closed at 12 o'clock while the slot 10 to 13 is running (the running booking and all later ones fall away, the one from 7 to 10 has ended and stays pale) [Our advice, rests on R14]
8. **The date, hard case (en):** Friday, 8 October 2027, chosen on 8 October 2026 (exactly 365 days ahead, the last day that can be touched; the 9th is pale) [Our advice, rests on R14]
9. **The date, hard case (en):** Sunday, 27 December (it cannot be chosen, because Sundays are always closed, and it never stands in the list of closed days) [Our advice, rests on R01, R14]
10. **The date, hard case (en):** Thursday, 24 December, Friday, 25 December, Saturday, 26 December (three days in a row are three entries, closed and opened one by one) [Our advice, rests on R14, F15]
11. **The date, hard case (en):** a day chosen that is already closed (it is pale in the calendar; if it was closed on another phone with the caretaker code a moment ago, there is still only one entry) [Our advice, rests on R14, F15]
12. **The date, hard case (en):** a closed day that is over (from midnight on it has no use in the list: only today and later days stand on S09) [Our advice, rests on R14]
13. **The date, hard case (en):** a closed day that was opened again (it disappears from the list and is free in the plan, but the bookings that fell away do not come back) [Our advice, rests on R14]
14. **The date, hard case (en):** no closed day at all (the list on S09 is empty and needs a sentence) [Usual]

**Words people use** `words`

1. **Rest days** (en, days on which nobody may wash; in our app Sundays are that by themselves (R01), all others are closed one by one): LaundryShare uses it for days without laundry, with Sundays as its example. [Found K013]
2. **Non-working days** (en, days on which nothing can be booked; it is one mark for the whole house, as our closed day is): JoulesCloud marks them, together with holidays, for the whole facility. [Found K046]
3. **closure** (en, the time during which something is closed; our closed day has neither a reason nor hours): CourtReserve uses it for a closed time (page of 2026-12-01); it has a “Closure Type” as its reason, for example Weather or Maintenance, and an exact start and end. [Found K119, K120]
4. **Recurrence** (en, a closure that comes back by itself; our closed day is always one single date): CourtReserve: whether a closure repeats, for example Daily, Weekly, Monthly or Custom (page of 2026-12-01). [Found K121]
5. **Display Message for the Schedulers** (en, the reason shown to all; our plan shows only that the day is closed): CourtReserve: an optional text of the admin that explains on the plan why it is closed (page of 2026-12-01). [Found K122]
6. **quiet hours** (en, a daily time without washing; we need no such setting, because our slots begin at 7 and end at 22 o'clock (R01)): WashWash: hours in which nobody may wash, for example “10 pm – 7 am or weekends only”; the app keeps to them by itself. [Found K005]

**Open points** `open_points`

1. Which date does the Thursday carry on which the preview starts: the real date of the next Thursday, or a fixed one, since the plan and the closed Saturday show dates? (for spec)
2. When is the year written behind a closed day in the list: always, or only when the day lies in the next year? (for spec)

## 9. Build hints

### H01 Messages to the phone

full sheet; next to S05, S04, S08, S07.

A hint, not a fixed version: needs a development build; official page Q061; read on 2026-12-25; helps S05, S04, S08, S07.

**What is offered** `offers`

1. On Android 13 the phone itself asks the person whether the app may send messages, but only after the app has created at least one notification channel; \`setNotificationChannelAsync\` must be called before the push token is fetched. [Found K263]
2. On Android 13 and higher the app decides when this question appears, if it targets Android 13 or higher; after a new install its messages are blocked until it has asked. If it targets 12L (API level 32) or lower, the system asks by itself the first time an activity starts after a channel exists. [Found K325, K458]
3. On Android 12 and earlier there is no question: messages are allowed from the start (page of 2026-11-11), and the person can only turn them off afterwards. [Found K350, K457]
4. When a phone is upgraded to Android 13, an app that is already on it may go on sending. The two Android pages differ on what follows: one says the permission is given in advance and the person sees no question, the other says it holds only until the person opens the app for the first time (both read 2026-12-25, neither has a date). [Found K321, K460]
5. iOS asks once: the first request shows the system's question and stores the answer; every later request returns that answer without asking again. [Found K317, K349, K455]
6. On iOS read the person's answer from the field \`ios.status\` of \`NotificationPermissionsStatus\`, not from the root field \`status\`. [Found K264]
7. Whether messages are allowed at this moment can be read at any time, because the person can change it in the phone's settings: \`areNotificationsEnabled()\` on Android, \`getNotificationSettings(completionHandler:)\` on iOS. [Found K326, K456]
8. Apple and Android both advise asking out of something the person has just done and not at the first start: Apple names a task app that asks after the first task is planned, Android a touch on a bell button, an order just sent, or the third or fourth launch. [Found K318, K324]
9. The documentation of the push service Herald (page of 2026-11-11) puts an own short screen or sheet before the system's question: it says what will be sent and how often, with one button for yes and one for not now, and the system's question follows only after yes. “Not now” on the own screen costs nothing, a no to the system is hard to undo. [Found K346, K347]
10. Android's recommended flow has such an own screen too, with the title “Get notified!” and the button “I'm in”; it is needed only when \`shouldShowRequestPermissionRationale()\` returns true. [Found K323]
11. iOS can also permit messages without a question (option \`provisional\`): they then arrive without sound or banner, not on the lock screen, only in the notification center, and carry buttons to keep them or turn them off. [Found K319, K320]
12. \`getExpoPushTokenAsync\` needs the project ID in the app config or as \`options.projectId\`; without it, it rejects with \`ERR_NOTIFICATIONS_NO_EXPERIENCE_ID\`. [Found K265]
13. Expo's backend sends the messages only after the app has been given push notification keys (credentials). [Found K266]
14. Settings that cannot be changed while the app runs are made in the \`expo-notifications\` config plugin and need a new app binary. [Found K269]
15. Push can be tested on real phones, on Android emulators with Google Play services and on iOS simulators with Xcode 14 or later (macOS 13+, iOS 16+). [Found K268]
16. A message sent through Expo has the field \`priority\` with “default”, “normal” or “high”. Left out, it counts as “default”, and that means “normal” on Android and “high” on iOS. [Found K359, K295]
17. On Android a message with priority “normal” opens no network connection on a sleeping phone and can wait until the phone leaves Doze; one with priority “high” is tried at once and may wake the phone. [Found K360, K366, K367]
18. Expo says that “high” gives the greatest likelihood that Android shows the message (page of 2026-11-02), and Google's page recommends “high” for most messages that a person sees. [Found K296, K368]
19. A message gets its end through one of two fields: \`ttl\`, the number of seconds it may be kept for a new try, or \`expiration\`, the moment as a Unix timestamp. When both are set, \`ttl\` wins; when both are missing, it is kept for 4 weeks. [Found K357, K358, K362]
20. A message for a phone without a connection is stored by Apple (APNs) and Google (FCM) and delivered when the phone connects again. If its end has passed by then, APNs throws it away. [Found K409, K410, K416]
21. Sent straight through Firebase instead of Expo, the end can lie between 0 and 2,419,200 seconds (28 days), and without a value it is four weeks; 0 throws away whatever cannot be delivered at once; for iOS it is set with the header \`apns-expiration\` in the \`ApnsConfig\` object. [Found K412, K413, K414, K415]
22. With the same \`collapseId\` on several messages, an Android phone that was offline gets only the latest of them. [Found K363]
23. From Android 8.0 (API level 26) on every message belongs to a channel. A message whose \`channelId\` names a channel that the app has not yet created on the phone is not shown. Without a \`channelId\` Expo creates a channel named “Default”, which the person sees and the app may not be able to delete fully. [Found K425, K364, K365]
24. The importance of an Android channel decides how loud it is: \`IMPORTANCE_HIGH\` makes a sound and drops down as a heads-up (the person reads “Urgent” for it), \`IMPORTANCE_DEFAULT\` only makes a sound (“High”), \`IMPORTANCE_LOW\` makes no sound (“Medium”). [Found K421, K422]
25. In Expo the importance is given when the channel is created; the examples of the docs use \`Notifications.AndroidImportance.MAX\` for the channel that brings up the permission question and \`Notifications.AndroidImportance.HIGH\` for a channel with its own sound. [Found K302]
26. An Android app can open the phone's settings page of one of its channels directly, with an Intent and the action \`ACTION_CHANNEL_NOTIFICATION_SETTINGS\`. [Found K426]
27. What happens while the app is open depends on the Expo SDK: up to SDK 57 a message is not shown at all by default, from SDK 58 on it comes with sound, banner, an entry in the notification list and a badge (page of 2026-08-19). The undated “Notifications” page describes only the second behaviour. [Found K370, K371, K299]
28. The app decides this itself with \`Notifications.setNotificationHandler\`: \`handleNotification\` returns \`shouldShowBanner\`, \`shouldShowList\`, \`shouldPlaySound\` and \`shouldSetBadge\`, each true or false. [Found K300, K372]
29. From SDK 58 on \`Notifications.setNotificationHandler(null)\` keeps a message from being shown on Android while the app is in front. [Found K374]
30. While the app is open and in front, \`addNotificationReceivedListener\` hands it the message: the title in \`notification.request.content.title\`, the text in \`notification.request.content.body\`, own data in \`notification.request.content.data\`. [Found K375, K301, K376]
31. The documentation of the push service Xtremepush (page of 2026-06-09) says the same of iOS itself: by default nothing is shown while the app is in front. It names three ways to handle such a message: show the system's notification, show an own dialog, or ignore it. [Found K419, K420]
32. A touch on a message can open a certain screen: the app reads \`url\` from \`notification.request.content.data\` and calls \`router.push(url)\`. [Found K274]
33. A message planned on the phone for an exact time needs the permission SCHEDULE_EXACT_ALARM from Android 12 on; Android 14 and later deny it by default for newly installed apps. [Found K271]
34. How long a text should be, by the reference of a push service: at most 160 characters for a text alone on the iOS lock screen, 80 in an iOS banner, 49 on the Android lock screen. These are its recommendations; the exact place where a phone cuts is not in the finds. [Found K377, K378, K379]
35. Wash Flow says of its own push reminders that in the app for iOS and Android they arrive even when the app is closed; in the browser they arrive only while Wash Flow is open. [Found K029]

**Known problems and ways out** `problems`

1. In SDK 53 and later Expo Go does not support push notifications (page of 2026-11-02); the way out is a development build. [Found K230]
2. For a phone that cannot be reached Apple keeps only one message per app. If several are sent meanwhile, mostly the last one survives, and even that is not certain. [Found K407, K408]
3. Apple's way out for messages that were thrown away, ran out or were overwritten: the app itself fetches from its server what it has missed. [Found K411]
4. A very short \`ttl\` (for example zero) together with priority “normal” can keep a message from ever reaching an Android phone in Doze, because such a message is stored until the phone leaves Doze; the end must lie late enough for the phone to wake. [Found K361, K417]
5. If an Android phone has had no connection to Google's service (FCM) for more than one month, the service accepts a message and throws it away at once. [Found K418]
6. When the person says no on Android, all channels are blocked at once and no message is shown; Google then also treats the app's messages as less urgent. [Found K322, K369]
7. Once an Android channel is created, the app can change only its name and description, no longer its importance or its behaviour; from then on only the person decides on sound and look. [Found K423, K424, K303]
8. A slow handler has two outcomes: up to SDK 57 a handler that does not answer within 3 seconds drops the message (page of 2026-08-19); by the undated “Notifications” page the message is then shown with banner, list entry, sound and badge. [Found K373, K299]
9. Without the exact alarm permission, messages planned on the phone arrive at an approximate time on Android. [Found K272]
10. Fetching the push token fails offline or when the network times out; the way out is to catch the error and try again when the phone is online. [Found K267]
11. The push token can change while the app is in use, and the old one stops working; the way out is a listener that registers the new token with the backend right away. [Found K273]
12. After the app has been uninstalled, Expo's servers answer \`DeviceNotRegistered\` (page of 2026-11-02); the way out is to stop sending to this token. [Found K235]
13. Messages that work in development but not in release mode point to credentials that are wrong or missing in the production app (page of 2026-11-02). [Found K232]
14. On iOS “No valid aps-environment entitlement string found” means that no push key is set up; when the push key was revoked, messages fail too, and a new one is added with \`eas credentials\` (page of 2026-11-02). [Found K233, K231]
15. On Android a wrong image shows as a grey or white square in place of the message icon; the image must be all white with a transparent background (page of 2026-11-02). [Found K234]
16. In Android development builds the splash screen may fail about 70% of the time when a message opens the app; release builds are not affected. [Found K270]
17. The Android permission stands in the sources under two names: \`POST_NOTIFICATIONS\` (Herald, page of 2026-11-11) and \`android.permission.POST_NOTIFICATION\` (Android's own page, no date). Look the name up before you write it into the app config. [Found K350, K459]

**Advice** `advice`

1. Set up a development build before the first message is programmed, because none of M01 to M06 can be tried in Expo Go. [Our advice, rests on K230, M01, M02, M03, M04, M05, M06]
2. Send M02 to M06 from the backend, because each of them is caused on one phone and has to appear on others within the time the package names. [Our advice, rests on M02, M03, M04, M05, M06]
3. Send M01 from the backend too, not as a message planned on the phone: the backend knows at that moment whether the booking still holds and which phones have the switch on, and two bookings in one slot become one message. [Our advice, rests on M01, R21]
4. A reminder planned on the phone would be the second choice for M01 also for another reason: without the exact alarm permission, which Android 14 denies by default, it can come late. [Our advice, rests on M01, K271, K272]
5. With each push token the backend keeps three things: the flat, whether this phone has the caretaker code, and whether the reminder is switched on there. M02 to M04 and M06 go to every phone of the flat, M05 to every phone with the caretaker code, M01 only to phones whose switch is on. [Our advice, rests on M01, M02, M05, R21]
6. The switch for the reminder also works without internet, but M01 comes from the backend: keep the new position on the phone and hand it to the backend by itself with the next connection. It is the one thing that is sent later, and without it a phone switched off in the cellar would still be reminded. [Our advice, rests on APP, R21, M01]
7. Set \`priority\` to “high” on all six messages. Without it Android gets “normal”, and a sleeping phone may then show M02, M03 and M04 far later than 1 minute after the caretaker's touch, and M01 after the wash should have started. [Our advice, rests on K360, K367, K368, M01, M02, M03, M04, M05]
8. Give M01 an \`expiration\` at the end of the booked slot and no \`ttl\`, because our package wants the reminder to arrive after a gap in the connection only as long as the slot has not ended, and \`ttl\` would win over the timestamp. [Our advice, rests on APP, M01, K358, K362, K409]
9. Give M02, M03 and M04 the same end, the end of the slot they speak of: without one they are kept for 4 weeks, and a phone switched on after a holiday would then ask for a new time for a washing day long past. [Our advice, rests on M02, M03, M04, K357, K358]
10. Send M02 and M04 without a \`collapseId\`, one per booking as the package says, or Android shows only the latest. On an iPhone that was out of reach several can still shrink to one, so the message must never be the only place where a lost booking is told. [Our advice, rests on M02, M04, K363, K407, K408, K416]
11. Let S04 say by itself which bookings have fallen away and why, loaded from the backend each time the app opens, because a message may be refused, overwritten or run out. [Our advice, rests on S04, M02, M04, K411]
12. Push is our only way to reach a flat that has closed the app: CourtReserve's clubs can also use e-mail and text message, but we ask for no name and no address. Whoever refuses messages learns of a lost booking only in the app, on S04. [Our advice, rests on APP, K154, S04]
13. Ask for permission after the first booking of this phone has been saved, not at the first opening as CourtReserve does: Apple and Android both advise a moment with a visible reason, iOS asks only once, and a no at the start would also cost M02, M03 and M04. [Our advice, rests on K153, K317, K318, K324, M01]
14. Show an own sheet from below first, in these words: “Shall we remind you before your washing time? We also tell you if a booking falls away.”, with the buttons “Yes, please” and “Not now”. Only “Yes, please” brings up the system's question; after “Not now” show the sheet again after a later booking. [Our advice, rests on K346, K347, K348, M01, M02, M04]
15. On a phone with the caretaker code ask right after the code has been entered, because M05 can come before the caretaker has booked anything. Words: “Shall we tell you when a flat reports a broken machine?” [Our advice, rests on M05, K318]
16. Show the own sheet only as long as the system has not asked yet. Leave it out on Android 12 and earlier, where messages are allowed from the start, and after a no to the system on an iPhone, because “Yes, please” would then bring up nothing; there only the way to the phone's settings is left. [Our advice, rests on K350, K457, K317, K349]
17. Do not use the quiet permission of iOS (\`provisional\`): without sound, banner and lock screen nobody would notice in time that the washing time starts or that the booking is gone. [Our advice, rests on K319, M01, M02]
18. When the person has said no, show the changes on S04 and one line there that leads to the phone's settings: “Messages are turned off for this app. Turn them on in the phone's settings.” In Noona HQ, too, somebody who declined turns them on there and opens the app again. Read the state anew each time the app comes to the front, and show the same line at the reminder switch, which could otherwise stand on “on” while nothing arrives. [Our advice, rests on K169, K326, K456, S04, R21]
19. Proposal for the Android settings, still to be decided: three channels, “Reminders” (M01), “Changes to your bookings” (M02, M03, M04) and “Reports” (M05, M06). With one channel for all, somebody who silences the reminder there would also silence the loss of a booking. The names can be changed later. [Our advice, rests on M01, M02, M03, M04, M05, M06, K424, K303, K322]
20. Fix the importance before the first version goes out, because it cannot be changed afterwards: \`IMPORTANCE_HIGH\` for “Changes to your bookings” and “Reports”, so that they drop down over whatever is open, and \`IMPORTANCE_DEFAULT\`, sound only, for “Reminders”. [Our advice, rests on K421, K422, K423, M01, M02, M05]
21. Create all three channels at the start of the app, before the token is fetched, and send every message with its \`channelId\`: a missing channel swallows the message, and a missing \`channelId\` puts a fourth entry “Default” into the settings. [Our advice, rests on K263, K364, K365]
22. Build no more than these six messages and only one switch in the app, the one for M01: CourtReserve and LaundryShare also announce slots that become free, and Noona HQ has a tick for each kind of message, but our package has neither. Everything else is switched off in the phone's settings, as LaundryShare says of its own messages. [Our advice, rests on K039, K077, K171, K165, M01, M02, M03, M04, M05, M06]
23. When the app is open, the text of M01 appears as a strip at the top for 5 seconds. When S08 is open for the reported machine, M05 appears there and no strip is shown. [Our package M01, M05]
24. Build this strip with an own handler that returns \`shouldShowBanner\` false, \`shouldPlaySound\` false and \`shouldSetBadge\` false, so that the phone's banner does not lie over our strip. Set the handler in any case, because without it SDK 57 and SDK 58 behave in opposite ways. [Our advice, rests on K300, K370, K371, M01]
25. Return \`shouldShowList\` true, because the strip is gone after 5 seconds and the text can then still be read in the phone's list. Try on Android whether it really stays without a banner. [Our advice, rests on K372, M01]
26. Draw the strip from \`addNotificationReceivedListener\`: title and text of the message, a touch opens the same screen as the message itself. In the same moment load the bookings again, because after M02 or M04 the open screen still shows a booking that no longer exists; for M05 on the open S08 only load. [Our advice, rests on K375, K301, M01, M02, M05, S08]
27. Let the handler answer at once from what the message carries (kind and machine) and never wait for the backend in it, because an answer after 3 seconds costs the message or brings back the phone's banner. [Our advice, rests on K373, K299]
28. Put the first sentence of a message into \`title\` and the rest into \`body\`, without changing a word: M02 “{Machine} is blocked.”, M03 “The dryer is blocked.”, M04 “The laundry room is closed on {day}.”, M06 “Thank you for your report.” Most of our texts are longer than the 49 characters recommended for an Android lock screen, and so what has happened is still read there. [Our advice, rests on K378, K301, M02, M03, M04, M06]
29. Write {day}, {start} and {slot} in their shortest form, the weekday cut to “Thu”, because M02 and M04 name the day before “has fallen away”: the longer the day is written, the more of the end is lost on a locked Android phone. [Our advice, rests on K378, M01, M02, M04]
30. Put the address of the screen into the data of each message, as Noona HQ opens the app at what the message is about: M01 and M03 to the booking on S05, M02 and M04 to S04, M05 to the machine on S08, M06 to the report on S07. For two bookings in one slot M01 leads to the one on washing machine 1. [Our advice, rests on K274, K170, M01, M02, M03, M04, M05, M06, S04, S05, S07, S08]
31. Check on opening whether the booking still exists: if it was cancelled on another phone of the flat after the message came, open S04 instead of an empty S05. [Our advice, rests on M01, M03, S05, S04]
32. Remove the push token from the flat when the flat is taken off the phone, because otherwise a phone that no longer belongs to the flat goes on getting its messages; Noona HQ stops them on logging out as well. [Our advice, rests on K167, M02]
33. Try these cases on real phones before the release: the screen locked for a while on Android, flight mode during two M02 in a row on an iPhone, and flight mode until after the end of the slot for M01, which must then not appear. [Our advice, rests on K360, K361, K408, M01, M02]

**Open points** `open_points`

1. Under which names do the kinds of messages stand in the Android settings of the app: one channel for all, or reminders, lost bookings and reports each on their own, so that one can be switched off there alone? (for spec)

### H02 Choosing a day or a time slot

full sheet; next to S02, S03, S04, S05, S08, F01, F02, F03.

A hint, not a fixed version: runs in Expo Go; official page Q090; read on 2026-12-25; helps S02, S03, S04, S05, S08, S09, S12, F01.

**What is offered** `offers`

1. The Calendar of ExpoKit, a month calendar for React Native, can switch off single days: \`isDateDisabled\` is a function that gets a date and answers true or false. It runs in Expo Go on iOS and Android without a development build, because the package it needs, \`react-native-svg\`, is included there. [Found K380, K381]
2. In this calendar \`minDate\` and \`maxDate\` set the earliest and the latest day that can be chosen, and the person cannot page beyond them. [Found K382]
3. Its week begins on Sunday unless \`weekStartsOn\` is set to 1 for Monday. The names of months and weekdays follow the phone unless \`locale\` is given a language (BCP 47). [Found K384, K385]
4. It can mark days: up to three coloured dots under a day with \`markedDates\`, whose keys are dates written YYYY-MM-DD, or a whole day filled with a colour with \`highlightedDates\`; the text on it then changes to a readable colour. [Found K386, K387]
5. The month is changed by swiping sideways or with the chevrons; a touch on the title opens a grid of months and years. [Found K383]
6. \`@react-native-community/datetimepicker\` opens the date picker of the phone's own system and is included in Expo Go, though perhaps not in its latest version. [Found K389, K396]
7. Expo has a \`DateTimePicker\` in \`@expo/ui/datetimepicker\`, with the same API as \`@react-native-community/datetimepicker\`; it is installed with \`npx expo install @expo/ui\` (page of 2026-04-30). Whether it runs in Expo Go stands in no find. [Found K243, K245, K388]
8. \`minimumDate\` sets the earliest and \`maximumDate\` the latest day that can be chosen, on Android and iOS (page of 2026-04-30); \`minimumDate\` also exists in the community picker. [Found K246, K247, K391]
9. On Android \`presentation="dialog"\`, the default, opens the picker of \`@expo/ui\` as a dialog as soon as it is mounted; the app takes it away on \`onValueChange\` or \`onDismiss\`. In Android's Material dialog months are changed by swiping sideways, and a touch on the year opens the list of years. [Found K248, K445]
10. On iOS \`presentation\` is ignored: the picker of \`@expo/ui\` always stands inside the screen. [Found K249]
11. The \`display\` styles of the \`@expo/ui\` picker are 'default' and 'spinner' on Android, and 'default', 'spinner', 'compact' and 'inline' on iOS. In the community picker 'default' shows a date as a calendar, and 'inline' needs iOS 14 or later, before that it becomes 'spinner'. [Found K250, K398, K397]
12. A row of days across the top is known from a booking page (page of 2026-11-01): a strip of the next 14 days that scrolls sideways, under each day dots for what is free and a label such as “6 left”, “Full” or “Closed”. [Found K308]
13. A date strip of the UI library UI Stacks marks the days so: open with a dot in the success colour, full with a dash and still to be chosen, closed hatched and without a mark. Days before the first or after the last allowed day are hatched too, and there the arrows stop; it is paged with arrows beside the range or by swiping. [Found K440, K442, K443]
14. The same strip writes the state in words below it, “3 slots left · Thu is full”, and names each day for the screen reader with its full date, today and its state, for example “Wednesday, Nov 18, open”. [Found K441, K444]
15. For the screen reader React Native has \`accessible={true}\` on a container when all its contents are one thing, and \`accessible={false}\` on a wrapper when the controls inside need to be reached one by one. [Found K305, K304]

**Known problems and ways out** `problems`

1. The first day of the week cannot be set everywhere: the \`@expo/ui\` picker does not support \`firstDayOfWeek\` at all (page of 2026-04-30), the community picker only on Android and Windows, not on iOS. [Found K297, K392]
2. The language of the system pickers cannot be forced safely: on Android it follows the phone, \`locale\` exists on iOS only, and the community picker's own page advises against it because month and day names can come out mixed; it is said to be reliable only in the 'spinner' style. [Found K393, K298, K394]
3. On iOS the system picker shows the names of a language only when this language is entered in \`project.pbxproj\`. [Found K395]
4. The community picker can do only what the pickers of iOS and Android can do themselves; a wish they do not support cannot be added. [Found K390]
5. The \`@expo/ui\` picker does not look the same on both phones: it uses Jetpack Compose (Material 3) on Android and SwiftUI on iOS. [Found K244]
6. On Android 'spinner' shows a field to type in, not a wheel, because Material 3 has no wheel. [Found K250]
7. \`disabled\`, which switches off the whole \`@expo/ui\` picker, is listed for iOS only. [Found K251]

**Advice** `advice`

1. On S02 the day is chosen in a row of days at the top, with the five slots of that day below; a touch on a slot opens S03 with the day and the slot already set. No other date or time is asked for when booking. [Our package F01, F02]
2. Draw the days and slots of S02 ourselves and use no picker there, because each slot has to show both washing machines, the dryer and the flat, and a picker gives back only a date or a time. A picker for times is not needed at all: WashWash works in steps of 30 minutes and with lengths from 1 to 12 hours, we have five fixed slots, and like the “RESERVE” button of CourtReserve the slot itself is the thing to touch. [Our advice, rests on S02, S03, F01, K243, K226, K290]
3. Give each day in the row of S02 a sign besides its weekday and date: a dot when a machine is still free, a dash when nothing is free, hatched when the day is closed. A full day stays open to the touch, because our plan also shows who has booked. So the flat finds a free day without opening one after the other. [Our advice, rests on S02, K308, K440, K441]
4. Give each day a spoken name with the full date and the state, for example “Thursday, today, all booked”, because a screen reader says nothing about a dot, a dash or a hatching. [Our advice, rests on S02, K444]
5. Make a slot on S02 one single element for the screen reader (\`accessible={true}\`) as long as the whole slot is one touch, with a name such as “Washing machine 1 free, washing machine 2 booked by Flat 7, dryer free”. If the own booking inside a slot opens something else than the rest, set \`accessible={false}\` on the slot and name each field on its own. [Our advice, rests on F02, K304, K305, S02]
6. Give S02 one touch that leads back to the current day and shows only when another day is open: CourtReserve has “Today” for this beside its arrows for one day back or forward, Teamup (a team calendar, page of 2023-03-29) a blue arrow at the bottom left. Use the word “Today”, it needs no explaining. [Our advice, rests on S02, K138, K406]
7. Leave out a calendar that opens over S02: CourtReserve and Teamup have one, but in our package the row of days (F01) is the way to every day of the plan, and a second way would only add a touch. A sideways swipe on the plan can change the day as well, but the row stays, because with a basket in the arm one touch is easier than several swipes. [Our advice, rests on S02, F01, K138, K405]
8. Keep the chosen day while S03 is open and when the person changes to S04 and back: after booking or closing S03 the same day of S02 stands there again, loaded anew, with the own flat in the slot. [Our advice, rests on S02, S03, S04, F02]
9. Try the Calendar of ExpoKit first for S09, where the caretaker chooses the day to close: \`minDate\` today, \`maxDate\` the last day S09 allows, and \`isDateDisabled\` true for each day that cannot be closed or already is. Days that cannot be touched need no message afterwards. [Our advice, rests on S09, K381, K382, K380]
10. Set \`weekStartsOn\` to 1 and \`locale\` to English there and do not leave either to the phone, because the default is Sunday and the language of the phone, and the calendar has to look like the row of days on S02. [Our advice, rests on S09, K384, K385, K108]
11. Before you build it in, look up the licence, what it costs and the last change of ExpoKit's Calendar; its page has no date and the finds do not say. If it does not fit, draw a month grid of seven columns yourself with the same rule for each day. [Our advice, rests on K380, K381]
12. Second way for S09: the community picker, which is included in Expo Go, with \`minimumDate\` and \`maximumDate\`. The finds name no way to switch off single days in it, so check the day after the touch and say in words why it cannot be closed. Names and first day of the week then follow the phone. [Our advice, rests on S09, K246, K247, K389, K390, K251]
13. If the picker of \`@expo/ui\` is used on S09, plan both forms: a dialog over the screen on Android, a calendar inside the screen on iOS, because it cannot be made to open as a dialog there. [Our advice, rests on S09, K248, K249]
14. Do not begin with the picker of \`@expo/ui\`: no find says whether it runs in Expo Go, while the finds say so of the two others. Whoever wants it tries it in the preview app on the first day and moves to a development build if it does not appear. [Our advice, rests on K243, K380, K389]
15. Write times with the 24-hour clock and begin weeks on Monday on every phone, as LaundryShare does, because no country is known and two neighbours must read the same slot in the same way. [Our advice, rests on K108, S02, S03, S04, S05]
16. Proposal, still to be decided: slots, “today” and the end of a slot count in the time of the house, also on a phone set to another time zone, because the machines stand in the house and all flats must see the same “today”. The time zone of the house is then one fixed setting in the backend, since no country is known; show no second time. [Our advice, rests on APP, S02, S09]
17. Keep a day everywhere as the text YYYY-MM-DD of the house and turn it into a date only for the calendar, because a stored moment can jump to the day before on a phone in another time zone, and the wrong day would be closed. [Our advice, rests on K386, K381, S09, APP]
18. Without internet the row of days on S02 goes on working for all days that were loaded; on S09 a day can be looked at, but the button is grey with “You need a connection to …” below it. [Our advice, rests on APP, S02, S09]

**Open points** `open_points`

1. Does the \`DateTimePicker\` of \`@expo/ui\` run in Expo Go, or does it need a development build? (for research)
2. Which time counts for the slots and for “today” when the phone is set to another time zone than the house: the time of the house or the time of the phone? (for spec)

Not found: Z10 (see what was not found).

### H03 Keeping data on the phone

full sheet; next to S01, S02, S03, S04, S05, S06, S08, F01.

A hint, not a fixed version: runs in Expo Go; official page Q057; read on 2026-12-25; helps S01, S02, S03, S04, S05, S06, S07, S08.

**What is offered** `offers`

1. \`expo-secure-store\` keeps pairs of key and value encrypted on the phone, is included in Expo Go and is installed with \`npx expo install expo-secure-store\`. [Found K236, K241]
2. \`getItemAsync\` gives the stored value, or \`null\` when there is no entry for the key or the key is no longer valid; it rejects when reading fails. [Found K242]
3. The store is made to keep data when the app is started again or updated, but it should not be the only place for data that cannot be replaced. [Found K237]
4. \`expo-network\` tells the app about the connection; it is included in Expo Go and runs on Android and iOS. \`addNetworkStateListener\` calls the app each time the state of the network changes. [Found K400, K401]
5. Inside a screen the hook \`useNetworkState()\` does the same: it gives the current state with the kind of connection, follows every change and stops by itself when the screen is taken away. [Found K402]

**Known problems and ways out** `problems`

1. \`isConnected\` only says that there is a network, not that the internet can be reached; on iOS \`isInternetReachable\` always has the same value as \`isConnected\` and so tells nothing more. [Found K403, K404]
2. Large values can be refused: some iOS releases refused values above roughly 2048 bytes; Expo sets no limit itself, so the app has to handle the error. [Found K238]
3. AsyncStorage, another store, can run full on Android with the error “database or disk is full (code 13 SQLITE_FULL)”; the way out named is \`AsyncStorage_db_size_in_MB = 10\` in gradle.properties (page of 2020-08-25). The find does not say how much it holds without this. [Found K399]
4. On Android the data stored with \`expo-secure-store\` is gone after the app has been uninstalled. [Found K239]
5. On iOS that data can still be there after uninstalling and installing again with the same bundle ID; this is not guaranteed and must not be relied on. [Found K240]
6. A user of CourtReserve sees only a white screen on start-up, with no hint of what is wrong (2025-12-05). [Found K201]
7. Messages to an iPhone can be thrown away, run out or be overwritten; Apple says the app may have to fetch from its server what it has missed. [Found K411]

**Advice** `advice`

1. Four things must be readable without internet, as they were loaded last: the plan, the own bookings, the state of the machines and the closed days. Above them stands “As of 14:05”. [Our package APP]
2. Store these four together in one go with the moment of loading, and only after the whole answer has arrived, so that “As of …” is true for S02, S04 and S06 alike and a break in the cellar never leaves half a plan. [Our advice, rests on APP, S02, S04, S06]
3. Keep in \`expo-secure-store\` only what lets the phone in again without S01, because it is short and secret, and long values can be refused. [Our advice, rests on S01, K236, K238]
4. Keep the plan loaded last in another store, because a plan of several days can be longer than roughly 2048 bytes. No find says which store for larger data is included in Expo Go; look that up first in the Expo documentation, for AsyncStorage together with its size on Android and iOS. [Our advice, rests on S02, K238, K399]
5. Store only the days the row on S02 shows and overwrite the old plan each time instead of adding to it, so that the store does not grow; when storing fails, go on with the plan in memory and show no error, because with a connection nothing is missing. [Our advice, rests on K399, S02]
6. Treat the plan and the bookings on the phone as a copy that the backend replaces at the next connection, because another phone, also one of the same flat, may have changed them in the meantime. [Our advice, rests on S02, S04, K237]
7. Proposal, still to be decided: at a start with a connection show the stored plan at once with its “As of …” and exchange it in place when the new one has arrived; grey shapes only when nothing is stored yet. The person has half a minute, and the stored plan already shows most of it. [Our advice, rests on APP, S02, F01, K172]
8. While only the stored plan is there, a slot can look free that is already gone: let the backend decide at “Book” on S03, and if it says no, load the plan again and say which flat has the slot now. [Our advice, rests on S02, S03, F02, APP]
9. Load the plan by itself, without a touch, each time the listener of \`expo-network\` reports a connection. Take away “As of …” only when the new plan has really arrived, because \`isConnected\` does not mean that the internet can be reached. [Our advice, rests on APP, K401, K402, K403, S02]
10. Decide “no internet” by two signs: the listener reports no connection, or a request to the backend got no answer. In both cases the buttons turn grey with “You need a connection to …” below; on an iPhone in a network without internet only the second sign helps. [Our advice, rests on APP, K403, K404, S03, S05]
11. Load again each time the app comes back to the front, not only after a long break: Noona HQ reloads after more than two hours in the background, but here another flat can book at any minute, and a message about a blocked machine may never have arrived. [Our advice, rests on K172, K411, S02, S04, S06]
12. Booking, cancelling, the dryer tick, reporting and all changes by the caretaker are never stored on the phone to be sent later; without internet their button is grey. [Our package APP]
13. The switch for the reminder is the one thing changed without internet: store its position on the phone and hand it to the backend with the next connection, so that the place that sends the reminder knows it. [Our advice, rests on APP]
14. Open S01 when \`getItemAsync\` gives \`null\`, but show an error with a button “Reload”, as Noona HQ has it, when it rejects, because in the second case the code may still be there and nobody should have to type it again. [Our advice, rests on S01, K242, K168]
15. Never leave the screen white at the start: first the background of the app with its three places at the bottom, then the stored plan or grey shapes, and if neither the store nor the backend answers, a sentence and the button “Reload”. [Our advice, rests on K201, K168, S02]
16. Check a stored code with the backend at the first start after an installation, because on an iPhone an old one can come back after the app was removed and installed again. [Our advice, rests on S01, K240]
17. Delete the stored plan and bookings together with the code when the flat is taken off the phone or the backend says the code is no longer valid, because the plan shows which flat washes when and is meant only for the house. [Our advice, rests on S01, S02, APP]

**Open points** `open_points`

1. Which storage for larger data is included in Expo Go and can keep a plan of 14 days, and how much can it hold on Android and on iOS? (for research)
2. What does the plan show at a start with a connection while the new plan is still loading: the stored one with its time, which is then replaced, or grey shapes? (for spec)

Not found: Z11 (see what was not found).

### H04 Getting in with a code

full sheet; next to S01.

A hint, not a fixed version: runs in Expo Go; official page Q100; read on 2026-12-25; helps S01.

**What is offered** `offers`

1. A \`TextInput\` in React Native writes every letter as a capital with \`autoCapitalize="characters"\`; \`autoCorrect={false}\` switches correcting off, \`autoComplete="off"\` the filling in by the phone (page of 2026-12-17). Without them it writes a capital at the start of a sentence and corrects. [Found K427, K428, K433]
2. Some settings exist on one system only: \`spellCheck={false}\` takes away the red lines on iOS and otherwise follows \`autoCorrect\`; \`keyboardType\` knows \`ascii-capable\` only on iOS and \`visible-password\` only on Android (page of 2026-12-17). [Found K429, K430, K431]
3. \`maxLength\` limits how many signs can be typed, without the flicker that an own check in the code brings (page of 2026-12-17). [Found K434]
4. After the first entry \`expo-secure-store\` can keep the code encrypted on the phone; it is included in Expo Go. [Found K236]
5. At the next start \`getItemAsync\` gives the stored code back, or \`null\` when there is none; it rejects when reading fails. [Found K242]
6. An app for stations goes in as soon as the last of six numbers is typed, or after a touch on “Join” (page of 2026-11-16). [Found K157]
7. In the same app a touch on an invite link opens the installed app with the code already filled in; before signing in it says “Invite code 769850 saved. Sign in and you'll join your station straight away.” (page of 2026-11-16). [Found K161, K163]
8. CrewTalk, an app for crews, makes a link \`crewtalk://join/{hubId}/{code}\` out of every code and puts the same link into its QR code. Both work only when the app is already installed; they do not lead to the store. [Found K293, K294]
9. LaundryShare offers two ways in: scan the QR poster in the laundry room, or enter the invite code. In Wash Flow tenants sign in with a code. [Found K104, K025]
10. A code can be shown in boxes and still be one field: a library for the web puts one real input under the drawn boxes, so that a screen reader meets one control with one name and one value; the boxes themselves get no role and no name. [Found K329, K331]

**Known problems and ways out** `problems`

1. With one field per sign a screen reader meets as many fields without a name, starts anew after every sign, and the person does not know how many are left (documentation of a code field for the web, with six fields). [Found K328]
2. A code field without a name is read out as “edit text”. The same documentation asks for a name and for a hint that says how long the code is and where it comes from, and that hint and error are both tied to the field. [Found K330, K332]
3. \`autoCapitalize\` does not work with every keyboard; \`name-phone-pad\` is named as one that does not support it (page of 2026-12-17). [Found K432]
4. People get codes written with a gap or a dash, 769 850 or 769-850; the page tells them to type just the numbers (2026-11-16). [Found K155]
5. On Android the stored code is gone after the app has been uninstalled, so it has to be typed again. [Found K239]
6. On iOS a stored code can still be there after uninstalling and installing again; this is not guaranteed. [Found K240]
7. If the way in is a QR code or barcode, Google Play wants a static URL for its checkers, uploaded to Play Console. [Found K214]

**Advice** `advice`

1. One code belongs to one flat; there is no name and no password, and all phones of the flat use the same code. Getting in does not work without internet: the button is grey, and below it stands “You need a connection to …”. [Our package APP]
2. Set the field on S01 to \`autoCapitalize="characters"\`, \`autoCorrect={false}\`, \`spellCheck={false}\` and \`autoComplete="off"\`, because a code is no word and the phone would otherwise exchange it for one. Turn small letters into capitals in the app as well, for pasted codes. [Our advice, rests on S01, K427, K428, K429, K433]
3. Leave \`keyboardType\` at its default at first, and try \`ascii-capable\` on iOS and \`visible-password\` on Android on real phones only if suggestions still appear; check there whether capitals still come by themselves, because some keyboards ignore \`autoCapitalize\`. [Our advice, rests on S01, K430, K431, K432]
4. Take spaces and dashes out of the code on S01 by the app itself, because the caretaker may write it with a gap and the person should not have to know that. [Our advice, rests on S01, K155]
5. Do not set \`maxLength\` to the exact length of the code: a pasted code with a gap or a dash would lose its last sign. Take the gaps out first, then count. [Our advice, rests on S01, K434, K155]
6. Check the code on S01 as soon as its last sign is typed and keep a button as well, because the person often has only one hand free. Without internet check nothing by itself and leave the code standing, so that it need not be typed again when the connection is back. [Our advice, rests on S01, K157, APP]
7. Build one single \`TextInput\` on S01, not one field per sign. If boxes are wanted, draw them over it and keep them out of the screen reader, so that pasting and deleting also work as in any field. [Our advice, rests on S01, K328, K329, K331]
8. Name the field “Flat code” with a line below it that says how many signs the code has and that the caretaker gives it out; when the code is wrong, the error stands in the place of this line and is read out with the field. [Our advice, rests on S01, K330, K332]
9. Ask for nothing but the code: in WashWash people enter a shared key and then pick their flat, two steps in which one can take the wrong flat; our code already says which flat it is. Show the flat once after getting in, so that a mistyped code of a neighbour is noticed. [Our advice, rests on X01, K104, K025, S01]
10. After the right code store it, load the plan and open S02; at every later start S01 is left out. [Our advice, rests on S01, S02, K236]
11. Ask for the code on S01 only when nothing is stored or the backend says that the code is no longer valid, and not when the phone just has no signal, because in the cellar a flat would otherwise be locked out. [Our advice, rests on S01, K242, K237]
12. Build typing first and a link or a QR code that fills in the code later, if at all: S01 needs only typing, such a link works only on a phone that already has the app, and no find says what it needs in Expo. For a new flat a sheet of paper with the code and, as on Wash Flow's page, one QR code each for Android and iOS that leads to the store helps more. [Our advice, rests on S01, K161, K293, K294, K291]
13. Give Google Play a code to type for its check, because our code is typed on S01 and only a way in such as a QR code needs a static URL. [Our advice, rests on S01, K214]
14. Proposal, still to be decided: give the checkers of both stores the code of a made-up house with its own flats, bookings and one phone with caretaker rights, kept apart from the real house in the backend. A code of the real house would show strangers when neighbours wash and let them take a slot. [Our advice, rests on APP, S01, S02, K214]

**Open points** `open_points`

1. Which code do the checkers of the app stores get, since every code opens a real flat and shows the bookings of real neighbours? (for spec)

### H05 Working while the app is closed

full sheet; next to F10, F11, F12.

A hint, not a fixed version: needs a development build; official page Q061; read on 2026-12-25; helps V02, F10, F11, F12.

**What is offered** `offers`

1. Push reminders reach the iOS and Android app of Wash Flow even when the app is closed; in a browser they arrive only while Wash Flow is open. [Found K029]
2. Expo's own backend can send the messages to the app; for that the app must be given push notification keys (credentials). [Found K266]
3. \`getExpoPushTokenAsync\` gives the address of one phone, the push token; it needs the project ID in the app config or as \`options.projectId\`, otherwise it rejects with \`ERR_NOTIFICATIONS_NO_EXPERIENCE_ID\`. [Found K265]
4. A message sent through Expo gets its end in one of two fields: \`ttl\`, the number of seconds it may be kept for a new try, or \`expiration\`, the moment as a Unix timestamp. When both are set, \`ttl\` wins; when both are missing, it is kept for 4 weeks. [Found K357, K358, K362]
5. iPhone: a message for a phone without a connection is stored by Apple (APNs) and delivered at the next connection. If its end has passed by then, Apple throws it away. [Found K409, K410]
6. Android: Google (FCM) stores the messages for a phone without a connection and delivers all of them when it connects again; of several with the same \`collapseId\` only the latest arrives. [Found K416, K363]
7. Sent straight through Firebase instead of Expo, the end lies between 0 and 2,419,200 seconds (28 days), and without a value it is four weeks; 0 throws away whatever cannot be delivered at once; for iOS it is set with the header \`apns-expiration\` in the \`ApnsConfig\` object. [Found K412, K413, K414, K415]
8. On Android a message with priority “normal” opens no network connection on a sleeping phone and can wait until the phone leaves Doze; one with priority “high” is tried at once and may wake the phone. [Found K360, K366, K367]
9. Expo says that “high” gives the greatest likelihood that Android shows the message (page of 2026-11-02); Google's page recommends “high” for most messages that a person sees. [Found K296, K368]
10. On Android the importance of the channel decides whether a message is heard and seen: \`IMPORTANCE_HIGH\` makes a sound and drops down over the screen (the person reads “Urgent” for it), \`IMPORTANCE_DEFAULT\` only makes a sound (“High”), \`IMPORTANCE_LOW\` makes none (“Medium”). [Found K421, K422]
11. From Android 8.0 (API level 26) on every message belongs to a channel. The examples of the Expo docs give it its importance when it is created: \`Notifications.AndroidImportance.MAX\` for the channel that brings up the permission question, \`Notifications.AndroidImportance.HIGH\` for one with its own sound. [Found K425, K302]
12. What a phone shows by itself while the app is open is described in two ways: by the Expo page “Notifications” (no date) a message comes with banner, list entry, sound and badge as long as the app has set no handler; by the page of the push service Xtremepush (2026-06-09) iOS shows nothing by default. [Found K299, K419]
13. The app decides this itself with \`setNotificationHandler\`: \`handleNotification\` returns \`shouldShowBanner\`, \`shouldShowList\`, \`shouldPlaySound\` and \`shouldSetBadge\`, each true or false. Three ways are open to it: the system's message, an own one, or none. [Found K300, K420]
14. An own message in the open app takes its words from \`notification.request.content.title\` and \`notification.request.content.body\`. [Found K301]

**Known problems and ways out** `problems`

1. In SDK 53 and later the preview app Expo Go does not support push notifications (page of 2026-11-02); the way out is a development build. [Found K230]
2. For an iPhone that cannot be reached Apple keeps only one message per app. If several are sent meanwhile, mostly the last one survives, and even that is not certain. [Found K407, K408]
3. Apple's way out for messages that were thrown away, ran out or were overwritten: the app itself fetches from its server what it has missed. [Found K411]
4. A very short \`ttl\` (for example zero) together with priority “normal” can keep a message from ever reaching an Android phone in Doze, because it is stored until the phone leaves Doze; the end must lie late enough for the phone to wake. [Found K361, K417]
5. If an Android phone has had no connection to Google's service (FCM) for more than one month, the service accepts a message and throws it away at once. [Found K418]
6. When the person has turned off the messages of the app on Android, none is shown, and Google treats the app's messages as less urgent. [Found K369]
7. Once an Android channel is created, the app can change only its name and description, no longer its importance or its behaviour; from then on only the person decides on sound and look. [Found K423, K424, K303]
8. On Android a message whose \`channelId\` names a channel that the app has not yet created on the phone is not shown. Without a \`channelId\` Expo creates a channel named “Default”, which the person sees and the app may not be able to delete fully. [Found K364, K365]
9. Fetching the push token fails when the phone is offline or the network times out; the way out is to catch the error and try again once the phone is online. [Found K267]
10. A push token can change while the app is in use, and sending to the old one then fails; the way out is a push token listener that registers the new token with the backend right away. [Found K273]
11. In Android development builds the splash screen may be shown wrongly about 70% of the time when the app is opened from a push notification; release builds are not affected. [Found K270]

**Advice** `advice`

1. Two things have to arrive while the app is closed: within 1 minute the message that a booking has fallen away (M02, M03 or M04), on every phone of the flat; and the reminder M01, 60 minutes before the slot, for the slot at 7 o'clock at 20 o'clock the evening before, on every phone of the flat whose switch is on. [Our package F11, F12]
2. Send all of them as push from the backend, also the report of F10 to the caretaker: they are caused by somebody else's phone or by the clock while the app of the person concerned is closed, and push arrives then. [Our advice, rests on F10, F11, F12, K029]
3. Plan nothing on code that runs inside the closed app: no find says that iPhone or Android allow it. If it is wanted later, look up “background tasks” in the Expo documentation first. [Our advice, rests on K029, F12]
4. Make the development build before F10, F11 and F12 are programmed, because none of their messages can be tried in Expo Go. [Our advice, rests on K230, F10, F11, F12]
5. Keep one push token for each phone and store with it the flat and the position of the reminder switch, because all phones of a flat share the same bookings and each has to hear that one has fallen away, but each has its own switch. [Our advice, rests on F11, F12, K273]
6. Ask for the push token again every time the app is opened with a connection as long as the backend has none for this phone, because the first try may happen in the cellar with a weak signal and fail. [Our advice, rests on K267]
7. Proposal, still to be decided: the backend decides in the minute of sending, not when the booking is made. It then looks which bookings have their reminder due, whether each still stands and which phones of the flat have the switch on. So a booking cancelled shortly before does not ring, and a phone that joined the flat later is reminded too. [Our advice, rests on F12]
8. Proposal, still to be decided: a phone that switches the reminder off without internet stores this and tells the backend with its next connection. Until then it gets no message anyway; only a reminder that was sent in between can still arrive when the connection returns, once. Accept this one and explain nothing. [Our advice, rests on APP, F12, K410, K416]
9. Let the handler look at the switch on the phone itself: if it is off and M01 arrives while the app is open, return false for all four values, and the late reminder stays unseen at least there. [Our advice, rests on F12, K300, APP]
10. Give M01 an \`expiration\` at the end of the booked slot and no \`ttl\`: our package wants a late reminder only as long as the slot has not ended, and \`ttl\` would win over the timestamp. [Our advice, rests on APP, F12, K358, K362, K409]
11. Give M02, M03 and M04 the end of the slot they speak of as well. Without it they are kept for 4 weeks, and a phone that was off for long would report a washing day that is over. [Our advice, rests on F11, K357, K358]
12. Set the priority to “high” on M01 to M04, because with “normal” a sleeping Android phone may get them only when it wakes, and then neither the 1 minute of F11 nor the hour of F12 holds. [Our advice, rests on F11, F12, K360, K367, K368]
13. Send one message for each booking that has fallen away, without a \`collapseId\`, or Android shows only the latest. On an iPhone without a connection two of them can still become one, so never rely on their number. [Our advice, rests on F11, K363, K416, K407, K408]
14. Load the bookings from the backend each time the app is opened or a message is touched, and let S04 show every booking that has fallen away struck through, with the reason and “Pick a new time”. So a flat learns of it even when its iPhone kept only one message or none arrived. [Our advice, rests on F11, K411, S04]
15. When the person says no to messages, F11 still has to reach the flat: S04 shows the struck-through booking at the next opening. The reminder of F12 is then simply not sent; say so beside its switch, because otherwise it stands on “on” and nothing comes. [Our advice, rests on F11, F12, K369]
16. Create the channel for F11 with \`IMPORTANCE_HIGH\` before the first version goes out, so that it makes a sound and drops down over the screen; this cannot be changed afterwards. Give F12 a channel of its own, so that somebody who silences the reminder in the phone does not lose the news of F11. [Our advice, rests on K421, K422, K423, F11, F12]
17. Create the channels at every start of the app, before a token goes to the backend, and send each message with its \`channelId\`, because a missing channel swallows the message and a missing \`channelId\` brings the entry “Default”. [Our advice, rests on K364, K365]
18. Set a handler in any case, because the sources differ on what happens without one: \`shouldShowBanner\` true when the phone's own banner is to appear over the open app, false when the app draws the text itself. Which of the two is wanted stands at the messages M01 to M04 of our package. [Our advice, rests on K299, K419, K300, K301]
19. Let the handler answer at once and wait for nothing from the backend in it, because after a late answer the phone shows banner, sound and badge all the same. [Our advice, rests on K299]
20. Bring the person to the place the message is about, also when the app starts from closed: M02, M03 and M04 to S04, M01 to the booking on S05. Load first, then show: if the booking has been cancelled meanwhile on another phone of the flat, open S04 instead of S05. [Our advice, rests on F11, F12, S04, S05]
21. Try on real phones with the app closed: flight mode during two lost bookings on an iPhone, a sleeping Android phone, and flight mode until after the end of the slot for M01, which must then not appear. Judge the start from a message on Android only in a release build, because the splash screen fails in development builds. [Our advice, rests on K407, K361, K270, F11, F12]

**Open points** `open_points`

1. The switch for the reminder can be turned without internet, but the reminder is sent from outside the phone: what happens with a reminder that goes out before the backend has heard that this phone has switched it off? (for spec)
2. At which moment is it decided which phones get the reminder of a booking: when the booking is made, or in the minute of sending, so that a booking cancelled shortly before no longer rings? (for spec)

## 10. Offers, checks and what was not found

### Offers, guesses that look wrong, contradictions

- **E01 Waiting list for a full slot** (feature) (about F02, F05, S03): LaundryShare gives a cancelled slot automatically to the person who waits for it, and CourtReserve sends notices about waiting lists and openings; you have planned this for later. A flat that finds its day full would not have to open the plan again and again to see whether somebody has cancelled. The user wants it later, not in the first version. [Our advice, rests on K076, K082, K039]
- **E02 Booking for a flat without a smartphone** (feature) (about F02, F09, S11): In BookPoint the admin can book for a neighbour who does not use a smartphone, and in CourtReserve admins manage all reservations in the app; with us nobody can act for another flat, and only cancelling another flat's booking is planned for later. When the paper list goes, such a flat would still get a sure time to wash through the caretaker. [Our advice, rests on K194, K040, APP]
- **E03 Reminder 60 minutes before the slot** (guess) (about R21): We guessed 60 minutes before the slot (for the slot at 7 o'clock: 20 o'clock the evening before), but three apps give three other answers: Wash Flow 30 minutes before, LaundryShare when the slot starts, and CourtReserve lets the admin set the hours, with 24 hours and two hours as its examples for events (2026-10-21). A reminder the day before would leave another flat time to take a slot that is given back, one after 30 minutes would come closer to the walk down with the basket: which of them suits your house? [Our advice, rests on R21, K142, K081, K215, K216, K050]
- **E04 Red or plain “Cancel booking” button** (contradiction) (about F05, S05): Apple's page on action sheets wants red for a button that destroys something (read 2026-12-25), while its page on alerts leaves the warning style away when the person has chosen the action on purpose (read 2026-12-25); neither page shows a date of publication, so it is not known which one is newer. It matters because F05 follows the first and S05 the second for the same button; our question is a sheet, not an alert. [Found K311, K450]

### Guessed figures against what was found

#### R01 From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock: mixed

Ours: Our guess: From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock. On Sundays there is no slot. Figures: 3 hours for one slot; 5 slots for one open day Features: F01 See who washes when; F02 Book a time to wash; F15 Close a day Screens: S02 Plan; S03 Book a slot; S09 Closed days

**Found** `lines`

1. X01 WashWash has no fixed slots: a person taps a free time and chooses a duration from 30 minutes to 12 hours. [Found K087]
2. A page outside the five apps advises 90 minutes for a washer and 60 minutes for a dryer. [Found K185]
3. In one house (page of 2026-02-15) each flat got one slot of 5 hours a week, and no laundry was allowed on Sunday. [Found K277]
4. In a smaller building (page of 2026-02-15) every unit gets a full day; who is done puts up a sign that the room is free for the rest of the day. [Found K284]
5. For the opening hours, a page outside the five apps gives 07:00 to 22:00 as its example, following the quiet hours of the building. [Found K186]
6. The rules of one house (published 2016-12-06) open the laundry room Monday to Saturday between 08.00 and 20.00 and forbid it on Sundays and public holidays. [Found K259, K260]
7. A house rule published 2016-12-06 gives each housing unit up to 2 time-units, altogether 3 hours, per week; these 3 hours are for a week, not for one slot. [Found K261]
8. X01 WashWash lets a house set quiet times that cannot be booked, for example 22:00 to 7:00 or all of Sunday. [Found K089]
9. X02 LaundryShare lets a house set rest days, with no laundry on Sundays as its example. [Found K013]

#### R02 In one slot a washing machine belongs to at most one flat. When two flats tap at the same moment, the booking: fits

Ours: Our guess: In one slot a washing machine belongs to at most one flat. When two flats tap at the same moment, the booking that arrives first counts, and the other flat reads on the screen that the slot has just been taken. Figures: 1 flat for one washing machine in one slot Features: F02 Book a time to wash Screens: S03 Book a slot

**Found** `lines`

1. X03 Wash Flow checks bookings for conflicts automatically and prevents double bookings, for the washing machine and for the dryer. [Found K027, K041]
2. For identical machines a page outside the five apps makes one entry “Washing machines” with “Places per slot” set to 2: two people can book the same slot, the third sees that it is full. [Found K183]
3. A house rule published 2016-12-06 goes further: the user of a time slot is the sole user of the whole laundry room, even when not using all the equipment. [Found K262]
4. When somebody else has taken the slot after the page was loaded, a Chili Piper scheduling link (page of 2026-12-21) shows “Couldn't book the meeting. This time is not available. Please return and select a new slot.” [Found K173]
5. The same can happen late: a slot can still look open on the booking page, and the error comes only after the person tries to confirm (page of 2026-12-21). [Found K174]

#### R04 A booking counts towards the 2 until its slot ends. One that is cancelled or has fallen away stops counting at: mixed

Ours: Our guess: A booking counts towards the 2 until its slot ends. One that is cancelled or has fallen away stops counting at once. Both bookings may lie in the same slot, one on each washing machine. Figures: 2 bookings for one flat at a time, as in R03 Features: F03 Keep to 2 bookings per flat; F05 Cancel my own booking; F04 See my flat's bookings; F11 Hear when my booking falls away; F15 Close a day Screens: S03 Book a slot; S04 My bookings; S05 My booking

**Found** `lines`

1. A page outside the five apps names a limit of 2 upcoming bookings per member or per flat; as soon as a booking has passed, there is room for the next. [Found K110]
2. Advice for the number of upcoming bookings held at once: “2 is a good start”, so that the next wash can be booked as soon as one is done. [Found K188]
3. X05 CourtReserve counts every future booking on the calendar; in its example the limit is three, and a fourth is possible only after one of them has been played or cancelled (2026-11-05). [Found K092, K131]
4. In X05 CourtReserve cancelled drop-in registrations do not count towards the limit for overlapping bookings, so cancelling frees the time (2026-11-05). [Found K097]
5. Another way to count, per week: a cap such as 3 bookings or 4 hours per calendar week, where a booking counts in the week it starts in. [Found K189]
6. One booking page allows at most 5 washing appointments per week and shows how many are left. [Found K209]
7. X03 Wash Flow has weekly limits and a maximum duration per user; the find gives no figure. [Found K028]

#### R07 The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be b: fits

Ours: Our guess: The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be booked in a slot that has already begun, until that slot ends. Figures: 14 days for shown and open for booking, today included Features: F01 See who washes when; F02 Book a time to wash; F05 Cancel my own booking Screens: S02 Plan; S03 Book a slot

**Found** `lines`

1. A page outside the five apps says that 7 to 14 days ahead is plenty for a laundry room. [Found K112]
2. A second find of the same kind names two values for “Book ahead” in the laundry: 7 or 14 days. [Found K187]
3. The rule of one house (page of 2026-02-15) allowed reserving at most 2 weeks in advance. [Found K278]
4. X02 LaundryShare lets each house set how far ahead people can book; the find gives no number of days. [Found K014]
5. A slot that has already begun: with “Can be booked until” turned on, a neighbour can still take the rest of an empty slot. [Found K114]
6. The example for “Can be booked until” stops 30 minutes before the end of the slot, not at its end. [Found K190]

#### R14 The caretaker can close any day except Sundays, from today up to 365 days ahead, and open it again. On a close: not found

Ours: Our guess: The caretaker can close any day except Sundays, from today up to 365 days ahead, and open it again. On a closed day nothing can be booked. Bookings on it whose slot has not ended fall away, and the flats concerned get a message. Public holidays are open unless the caretaker closes them. Figures: 365 days for how far ahead a day can be closed Features: F15 Close a day; F11 Hear when my booking falls away Screens: S09 Closed days; S02 Plan; S04 My bookings; S05 My booking; S06 House

#### R15 Every flat has one code of 6 letters and digits, without 0, O, 1, I and L. It works on as many phones as the f: not found

Ours: Our guess: Every flat has one code of 6 letters and digits, without 0, O, 1, I and L. It works on as many phones as the flat likes and stays valid until the caretaker makes a new one. Figures: 6 letters and digits for one code Features: F06 Get in with my flat's code; F07 Share one flat between phones; F09 Look after the 14 flats Screens: S01 Flat code; S11 One flat; S10 Flats

#### R17 At any time exactly one caretaker code is valid. The caretaker gets the first one when the app is handed over,: not found

Ours: Our guess: At any time exactly one caretaker code is valid. The caretaker gets the first one when the app is handed over, and makes a new one as in R27. It opens the caretaker's flat and the pages for looking after the house. The ordinary code of the same flat opens only the flat. Figures: 1 code for for looking after the house Features: F06 Get in with my flat's code; F09 Look after the 14 flats Screens: S01 Flat code; S11 One flat; S06 House; S10 Flats

#### R18 After 5 wrong codes in a row a phone has to wait 10 minutes before the next try.: not found

Ours: Our guess: After 5 wrong codes in a row a phone has to wait 10 minutes before the next try. Figures: 5 wrong tries for in a row on one phone; 10 minutes for waiting time Features: F06 Get in with my flat's code Screens: S01 Flat code

Not found: Z02 (see what was not found).

#### R19 A report names one machine and can have one line of at most 200 letters. A flat has at most one open report pe: not found

Ours: Our guess: A report names one machine and can have one line of at most 200 letters. A flat has at most one open report per machine. A report does not block the machine; the caretaker decides. Figures: 200 letters for the line in a report; 1 open report for one flat and one machine Features: F10 Report a broken machine Screens: S07 Report a machine; S08 One machine

#### R20 All open reports about a machine close when the caretaker opens the machine again, or taps that it works. A cl: not found

Ours: Our guess: All open reports about a machine close when the caretaker opens the machine again, or taps that it works. A closed report stays readable for the flat that sent it for 7 days, then it is deleted. Figures: 7 days for a closed report is kept Features: F10 Report a broken machine; F08 Block a broken machine Screens: S07 Report a machine; S08 One machine

Not found: Z03 (see what was not found).

#### R21 The reminder comes 60 minutes before the slot starts. For the slot at 7 o'clock it comes at 20 o'clock the eve: differs

Ours: Our guess: The reminder comes 60 minutes before the slot starts. For the slot at 7 o'clock it comes at 20 o'clock the evening before. Whoever books after that moment gets no reminder. It is switched on at the start, and each phone switches it for itself. Figures: 60 minutes for before the slot; 20 o'clock for the evening before a slot at 7 Features: F12 Be reminded before my slot; F13 Switch reminders on or off Screens: S12 Settings; S05 My booking

**Found** `lines`

1. X03 Wash Flow reminds 30 minutes before the start of a slot and again before its end, by push and email. [Found K142]
2. X05 CourtReserve has no fixed time for a court: the admin enters it in the field “X Hours Prior to Reservation to Send Reminder”; the reminder is an email and is switched on by default (2026-10-21). [Found K215]
3. For events the page of X05 CourtReserve gives two examples: 24 hours for a reminder the day before, two hours for a same-day nudge (2026-10-21). [Found K216]

#### R23 The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at.: not found

Ours: Our guess: The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at. Figures: 0 o'clock for deletion of the day that ended Features: F01 See who washes when; F04 See my flat's bookings Screens: S02 Plan; S04 My bookings

Not found: Z04 (see what was not found).

#### R25 A change made on one phone shows on every other phone that has the plan, a booking or a slot open within 10 se: not found

Ours: Our guess: A change made on one phone shows on every other phone that has the plan, a booking or a slot open within 10 seconds. Figures: 10 seconds for until a change shows on other phones Features: F01 See who washes when; F02 Book a time to wash; F04 See my flat's bookings Screens: S02 Plan; S03 Book a slot; S04 My bookings; S05 My booking

#### R26 The caretaker says once which flat is the own one; this counts for all phones with the caretaker code. It can: not found

Ours: Our guess: The caretaker says once which flat is the own one; this counts for all phones with the caretaker code. It can be changed on S11. Figures: 1 flat for that belongs to the caretaker Features: F06 Get in with my flat's code; F09 Look after the 14 flats Screens: S01 Flat code; S11 One flat

Not found: Z05 (see what was not found).

#### R29 The phone's question whether the app may send messages comes once on each phone: after the first booking made: mixed

Ours: Our guess: The phone's question whether the app may send messages comes once on each phone: after the first booking made on it, or when My bookings (S04) is opened for the first time while the flat has a booking, whichever comes first. On a phone with the caretaker code it comes at the first opening of House, because reports arrive there. Figures: 1 time for the app asks on each phone Features: F11 Hear when my booking falls away; F12 Be reminded before my slot; F10 Report a broken machine Screens: S05 My booking; S06 House; S12 Settings; S04 My bookings

**Found** `lines`

1. X05 CourtReserve asks the first time a player opens the mobile app, so before anything has been booked (2026-11-20). [Found K153]
2. Noona HQ sends somebody who did not allow messages when the phone asked to the phone's settings; after turning them on there, the person opens the app again. [Found K169]

#### R30 A phone from which the app has not been opened for 30 days no longer counts on S10. It stays signed in and cou: not found

Ours: Our guess: A phone from which the app has not been opened for 30 days no longer counts on S10. It stays signed in and counts again as soon as the app is opened. Figures: 30 days for without opening the app Features: F16 Take the flat off this phone; F09 Look after the 14 flats Screens: S10 Flats; S11 One flat

### Answers to the look-ups

#### L01 How do 3 to 5 known apps for shared laundry rooms show free and booked times and how do they

Question: Please look up: How do 3 to 5 known apps for shared laundry rooms show free and booked times, and how do they handle a dryer? A good answer names each app, its main view and how many touches a booking takes. Where: any country, apps with an English version Helps: S02 Plan; S03 Book a slot; F14 Take the dryer with it

**In short** `in_short`: All three laundry apps show the free times in a calendar or an overview and let people book the dryer as a machine of its own; only one of them, X02 LaundryShare, names the touches for a booking: two taps. [Found K001, K018, K002, K010, K026, K176]

**Lines** `lines`

1. X01 WashWash: the main view is a weekly calendar; a person taps a free slot in it and books in steps of 30 minutes, from 1 to 12 hours. The find does not count the touches. [Found K001]
2. X01 WashWash, dryer: each extra appliance, such as a tumble dryer, gets its own calendar with its own rules and quiet hours. [Found K002]
3. X02 LaundryShare: every washer, dryer and drying room stands side by side, and day by day one sees who has which one and when. [Found K008, K018]
4. X02 LaundryShare, dryer: a dryer can be booked for right after the wash. [Found K010]
5. X03 Wash Flow: tenants see all available time slots at a glance and book both the washing machine and the tumble dryer in the app. The finds do not count the touches. [Found K026, K176]
6. How a taken slot looks depends on a setting in one more service: with “Show who booked” on, members see each other's names on taken slots; with it off, only admins see who booked. [Found K116, K191]

Helps S02, S03, F14.

#### L02 How many days ahead and up to how long before the start do laundry rooms in shared houses usually allow

Question: Please look up: How many days ahead, and up to how long before the start, do laundry rooms in shared houses usually allow booking and cancelling? A good answer gives the figures of at least 5 houses or apps. Where: Europe Helps: R07 The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be booked in a slot that has already begun, until that; R10 Only the flat itself can cancel its booking, from any of its phones, until the slot ends. The slot is free again at once. The caretaker cannot cancel the single

**In short** `in_short`: For booking ahead the finds name 7 to 14 days: two finds advise 7 to 14 or 7 or 14 days for a laundry room, and one house allowed at most 2 weeks; none of them gives a last moment for cancelling. [Found K112, K187, K278]

**Lines** `lines`

1. A page outside the five apps: for things people use every week, such as the laundry room, “7 to 14 days ahead is plenty”. [Found K112]
2. A second find of the same kind gives two values for “Book ahead”: 7 or 14 days for laundry. [Found K187]
3. One house allowed reserving at most 2 weeks in advance, on paper; a neighbour took the book in January and reserved every Wednesday of the year (page of 2026-02-15, no country named). [Found K278]
4. X02 LaundryShare leaves it to each house how far ahead people can book; the find gives no number of days. [Found K014]
5. Keep the 14 days of R07 and let the app itself refuse every later day, because 14 days is the upper end of what is advised and a rule of 2 weeks on paper was broken by one neighbour. [Our advice, rests on R07, K112, K278]
6. Keep cancelling open until the slot ends, as R10 says: X04 and X05 let somebody set a cut-off time for cancelling, but no find gives its length, so there is no figure to compare with. [Our advice, rests on R10, X04, X05]

Helps R07, R10.

#### L03 What must an app say and do about personal data when it shows neighbours which flat washes when without names

Question: Please look up: What must an app say and do about personal data when it shows neighbours which flat washes when, without names? A good answer names the duty, the text needed and how long data may be kept. Where: \[country of the house\] Helps: R09 Everybody in the house sees which flat has booked which washing machine and which flat has the dryer. Names of persons appear nowhere.; R23 The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at.; S12 Settings

**In short** `in_short`: Do not write a legal text from this sheet: the finds name no duty, no required wording and no time for keeping data, and the country of the house is still open; they only show what two services let neighbours see. [Our advice, rests on K016, K164, K116]

**Lines** `lines`

1. X02 LaundryShare tells its users in one sentence what others see: “Your neighbors see your name, your emoji and your bookings, nothing more.” [Found K016]
2. X02 LaundryShare has an anonymous mode for a laundry room: other members see a person only as “Neighbor”, while admins still see the real names. [Found K164]
3. A service outside the five apps has the setting “Show who booked”: on, members see each other's names on taken slots; off, only admins see who booked. It advises to leave it off in a large building where people prefer privacy. [Found K116, K191]
4. Put one sentence like that of X02 on S12: “Your neighbours see your flat and its bookings, nothing more. The bookings of a day are deleted at midnight.”, because R09 and R23 already fix both facts and a person can read them there without a legal text. [Our advice, rests on K016, R09, R23, S12]
5. Look up the data protection rule of the country as soon as the country of the house is known, and ask it one thing first: whether the number of a flat with its washing times counts as personal data, because R09 shows exactly this to all neighbours. [Our advice, rests on R09, R23]

Helps R09, R23, S12.

#### L04 What do the app stores of iPhone and Android ask of an app that one can only open with a

Question: Please look up: What do the app stores of iPhone and Android ask of an app that one can only open with a code, for example a test code for the people who check it, and deleting one's data? A good answer quotes the rules and gives the steps. Where: App Store and Google Play Helps: S01 Flat code; F16 Take the flat off this phone

**In short** `in_short`: Google Play wants sign-in details with which its checkers reach the whole app: given in Play Console, in English, reusable and valid at all times and from every place; all finds are from Google Play, none is from the App Store. [Found K210, K211, K212, K213]

**Lines** `lines`

1. Google Play accepts “standard sign-in details for testing purposes”, “an active demo account”, or “other access resources such as QR codes or specific instructions for accessing restricted areas of your app”. [Found K210]
2. The details are entered in Play Console and “must be accessible at all times, reusable, and valid regardless of user location”. [Found K211, K212]
3. “Your sign-in details must be provided in English.” [Found K213]
4. Only when the sign-in details are not numeric or alphanumeric, for example a QR code or barcode, does one have to generate a static URL and upload it to Play Console. [Found K214]
5. Deleting data: X02 LaundryShare offers it in the app under Settings → Delete account, which immediately deletes the account and the personal data tied to it; the rule of the stores about this was not found. [Found K166]
6. Prepare a sample house for the checkers with one code that opens a flat and one that opens the caretaker's side, never replace these two codes, and enter both in Play Console, because S01 lets nobody in without a code and the details must stay valid at all times. [Our advice, rests on K210, K212, S01, W01, W02]

Helps S01, F16.

#### L05 Which moment before a booked time is best for a reminder in booking apps

Question: Please look up: Which moment before a booked time is best for a reminder in booking apps? A good answer gives the usual times of at least 4 apps. Where: any country Helps: R21 The reminder comes 60 minutes before the slot starts. For the slot at 7 o'clock it comes at 20 o'clock the evening before. Whoever books after that moment gets ; M01 Your washing time starts {today or tomorrow} at {start}: {machine}.

**In short** `in_short`: No single best moment was found: three apps, three answers: X03 reminds 30 minutes before the start, X02 when the slot starts, and X05 lets the admin choose, with 24 hours and two hours as its examples. [Found K081, K142, K216]

**Lines** `lines`

1. X03 Wash Flow: 30 minutes before the start and before the end of a slot, by push and email, so that machines do not stay blocked. [Found K142]
2. X02 LaundryShare: a reminder when the slot starts and one when the washing is done. [Found K081]
3. X05 CourtReserve, court bookings: the admin sets the hours in “X Hours Prior to Reservation to Send Reminder”; members get an email. No usual value is given (2026-10-21). [Found K215]
4. X05 CourtReserve, events: 24 hours before for a reminder the day before, two hours before for a same-day nudge (2026-10-21). [Found K216]
5. On Android the moment is only kept exactly with the exact alarm permission; without it a scheduled notification arrives at an approximate time. [Found K272]

Helps R21, M01.

### Not found

- **Z01** (J01): Nothing was found for: House.
- **Z02** (R18): Nothing was found for: After 5 wrong codes in a row a phone has to wait 10 minutes before the next try.. Searches tried: too many wrong codes try again in minutes.
- **Z03** (R20): Nothing was found for: All open reports about a machine close when the caretaker opens the machine again, or taps that it works. A cl. Searches tried: JoulesCloud resolve incident instrument back in service.
- **Z04** (R23): Nothing was found for: The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at..
- **Z05** (R26): Nothing was found for: The caretaker says once which flat is the own one; this counts for all phones with the caretaker code. It can.
- **Z06** (S06): Two apps that show how they lay out a screen like “House”. One of the apps looked at: no other picture and no page that describes one was found. Searches tried: LaundryShare mark machine out of order; laundry room app washer status working out of order; LaundryShare report a broken washing machine; laundry booking machine out of order existing bookings cancelled.
- **Z07** (S01): Two apps that show how they lay out a screen like “Flat code”. None of the apps looked at: no other picture and no page that describes one was found. Searches tried: invite code not working laundry app; LaundryShare laundry join with invite code screen; Specify the input method type keyboard letters digits suggestions; verification code input separate boxes screen reader accessibility.
- **Z08** (S01): Which keyboard do iPhone and Android offer for a code that mixes letters and digits, so that both can be typed without switching and nothing is corrected automatically? Searches tried: invite code not working laundry app; LaundryShare laundry join with invite code screen; Specify the input method type keyboard letters digits suggestions; verification code input separate boxes screen reader accessibility.
- **Z09** (S05): How often can an app bring up the phone's own question about messages on iPhone and on Android, and what happens at a further try after the person has refused? Searches tried: CourtReserve edit reservation details after booking; CourtReserve active reservations limit cancelled reservation counts; Asking permission to use notifications Apple Developer Documentation.
- **Z10** (H02): Does the \`DateTimePicker\` of \`@expo/ui\` run in Expo Go, or does it need a development build? Searches tried: Expo DateTimePicker minimum date maximum date calendar; React Native calendar component disable specific dates Expo Go; Expo UI DateTimePicker Expo Go development build; date picker locale first day of week Monday Expo; Expo date picker minimum maximum date disable weekdays.
- **Z11** (H03): Which storage for larger data is included in Expo Go and can keep a plan of 14 days, and how much can it hold on Android and on iOS? Searches tried: Expo store data SQLite AsyncStorage size limit.

## 11. Finds

| No. | Fact | Quote | App | Page | Date |
| --- | --- | --- | --- | --- | --- |
| K001 | Booking works by tapping a free slot in the weekly calendar; slots are in 30-minute steps with a duration from 1 to 12 hours, and weekly repeating bookings exist. | "Tap a free slot in the weekly calendar and book your laundry time. 30-minute intervals, flexible duration from 1 to 12 hours. Recurring weekly bookings are also available." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K002 | Each extra appliance, such as a tumble dryer or a drying room, gets its own calendar with its own rules and quiet hours. | "add as many appliances as you need – tumble dryers, drying rooms or extra washers. Each one gets its own calendar with its own rules and quiet hours." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K003 | Joining needs no registration or email: with the shared access key, each person picks their flat and can book at once. | "share the access key via WhatsApp or link with your neighbours. Everyone picks their flat and can book immediately – no registration, no email" | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K004 | A flat can optionally set a 4-digit PIN so that nobody else books or cancels its laundry time. | "Optionally, each flat can set a 4-digit PIN so that no one books or cancels someone else's laundry time." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K005 | A maximum number of bookings per week and quiet hours (for example 10 pm to 7 am, or weekends only) can be set, and the app enforces them. | "Set quiet hours (e.g. 10 pm – 7 am or weekends only) and maximum bookings per week. WashWash automatically enforces the rules." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K006 | Someone who lost the project key asks a neighbour, who finds it in the apartment settings and shares it again by WhatsApp or link. | "Ask a neighbour who already has access. They can find the project key in their apartment settings and share it with you again via WhatsApp or link." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K007 | The building's calendar is used from the phone by all neighbours, is synchronised in real time and needs no app installation. | "gibt es einen digitalen Kalender, den alle Nachbarn oder Mitbewohner vom Handy aus nutzen können – in Echtzeit synchronisiert, keine App-Installation nötig." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K008 | The plan shows day by day who has the washer or dryer and when. | "See who has the washer or dryer and when, day by day" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K009 | Washers, dryers and drying rooms are shown side by side. | "Washers, dryers and drying rooms side by side" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K010 | A dryer can be booked for right after the wash. | "Wash and dry in one go: book a dryer right after your wash" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K011 | The home screen has a way to book the next free slot directly. | "Book the next free slot straight from the home screen" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K012 | Anyone can report a broken machine; the admin can mark it out of order and then everyone is told. | "Report a broken machine. The admin can mark it out of order and everyone is told" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K013 | The house sets rest days (for example no laundry on Sundays). | "Rest days (no laundry on Sundays? Easy)" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K014 | The house rules set how far ahead people can book, the longest slot and weekly limits. | "How far ahead people can book, the longest slot and weekly limits" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K015 | Neighbours are invited with a link, an invite code or a printable QR poster. | "Invite with a link, an invite code or a printable QR poster" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K016 | Neighbours see a person's name, emoji and bookings and nothing more. | "Your neighbors see your name, your emoji and your bookings, nothing more." | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K017 | A Home Screen widget shows the next wash. | "Home Screen widget with your next wash" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K018 | The shared calendar shows every washer, dryer and drying room side by side; a free one is booked in two taps, and the calendar updates live for everyone. | "Every washer, dryer and drying room side by side. See what's free and book it in two taps. It updates live for everyone." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K019 | Joining goes by scanning the QR poster in the laundry room or entering the invite code; a new laundry room can also be set up. | "Scan the QR poster in the laundry room, or enter the invite code. Or set one up for your building." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K020 | The admin only puts up one QR poster or shares an invite code; neighbours join with their own email, and no member list is kept by hand. | "The admin puts up one QR poster or shares an invite code, and neighbours join in seconds with their own email. There's no member list to keep by hand." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K021 | Booking is a tap on a free time on the calendar; two taps and the machine is booked. | "Tap a free time on the calendar. Two taps, and the machine is yours." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K022 | A broken machine is reported in two taps, and admins can mark it out of order, with no penalty for anyone. | "Report it in two taps. Admins can mark it out of order, with no penalty for anyone." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K023 | Times are shown with a 24-hour clock and weeks start on Monday. | "With a proper 24-hour clock and weeks that start on Monday." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K024 | Setting up a property takes about 15 minutes: create the property, enter the machines, pass the access code to the tenants, who then register themselves and can book at once. | "Rund 15 Minuten pro Liegenschaft: Liegenschaft anlegen, Maschinen erfassen und den Zugangscode an die Mieterinnen und Mieter weitergeben. Danach registrieren sich diese selbst und können sofort reservieren." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K025 | Tenants sign in with a code; admins manage buildings and devices centrally. | "Mieter:innen melden sich mit Code an; Admins verwalten Gebäude und Geräte zentral." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K026 | Tenants book free time windows for the washing machine and the tumble dryer (Tumbler) directly in the app. | "Mieterinnen und Mieter buchen freie Zeitfenster für Waschmaschine und Tumbler direkt per App." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K027 | The app checks bookings for conflicts automatically and prevents double bookings. | "Wash Flow prüft automatisch auf Konflikte, verhindert Doppelbuchungen und erinnert per Push-Benachrichtigung rechtzeitig vor dem Waschtermin." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K028 | Single or series bookings are offered, with conflict check, weekly limits and a maximum duration per user. | "Einzel- oder Serienbuchungen, Konfliktprüfung, Wochenlimits, maximale Dauer pro Nutzer:in." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K029 | Push reminders in the iOS and Android app arrive even when the app is closed; in the browser they arrive only while Wash Flow is open. | "Zuverlässige Push-Erinnerungen bietet die App für iOS und Android – auch wenn sie geschlossen ist. Im Browser kommen Push-Erinnerungen nur an, solange Wash Flow geöffnet ist." | Wash Flow | [Q004](<https://washflow.ch/>) | 2026-12-25 |
| K030 | Booking is by dragging in a week or day scheduler with one lane per instrument, grouped by type and colour-coded. | "A drag-to-reserve week/day scheduler with one lane per instrument, grouped by type and colour-coded." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K031 | A limit can be set as a maximum number of reservations per day per user. | "QUOTA\*\*Maximum reservations per day\*\* per user." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K032 | Cancelling and changing a booking have a cut-off time before the start. | "LEAD TIME\*\*Cancellation & modification\*\* cut-offs before start." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K033 | Non-working days and holidays are set for the whole facility. | "Facility-wide non-working days & holidays" | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K034 | An instrument has one of the statuses Enabled, Maintenance, Out of service or Disabled, with a status history that gives reasons. | "Status workflow: Enabled, Maintenance, Out of service, Disabled - Status history with reasons" | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K035 | Anyone can report a problem from a booking or their progress page, and technicians triage and resolve it. | "Anyone can report a problem from a booking or their progress page; technicians triage and resolve." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K036 | The dashboard for whoever runs the facility shows in the morning what is broken, what is overdue and where reports are piling up. | "Open the dashboard and see whether today is going to be a good day: what's broken, what's overdue, who's active and where incidents are piling up." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K037 | Users are notified about decisions, incidents and approvals in the app, with an unread badge and a notification centre. | "Users are notified about session decisions, incidents and approvals, with an unread badge and a notification centre." | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K038 | The app shows a person's upcoming reservations at a glance. | "Your upcoming reservations at a glance" | CourtReserve | [Q006](<https://apps.apple.com/us/app/courtreserve/id1392556575?uo=4>) | 2026-12-25 |
| K039 | The app sends notifications for schedule changes, waitlists and openings. | "Notifications for schedule changes, waitlists, and openings" | CourtReserve | [Q006](<https://apps.apple.com/us/app/courtreserve/id1392556575?uo=4>) | 2026-12-25 |
| K040 | Admins use the same app to check today's schedule and manage reservations from anywhere. | "Owners, admins, and coaches use the app too — check today's schedule, manage court reservations, and keep an eye on the club from anywhere." | CourtReserve | [Q006](<https://apps.apple.com/us/app/courtreserve/id1392556575?uo=4>) | 2026-12-25 |
| K041 | Tenants book free time slots for the washing machine and the dryer in the app; it checks for conflicts, prevents double bookings and sends a push reminder before the slot. | "Tenants book free time slots for the washing machine and dryer directly in the app. Wash Flow automatically checks for conflicts, prevents double bookings and sends a push reminder ahead of the laundry slot." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K042 | Setup: create the property, add the machines, share the access code with the tenants; they then register themselves and can book right away. It takes about 15 minutes per property. | "About 15 minutes per property: create the property, add the machines and share the access code with your tenants. They then register themselves and can start booking right away." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K043 | Tenants get into the app by joining with a code, while admins manage the buildings and devices in one central place. | "Tenants join with a code; admins manage buildings and devices centrally." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K044 | Booking supports single or recurring bookings, conflict checks, a weekly limit and a maximum duration per user. | "Single or recurring bookings, conflict checks, weekly limits, max duration per user." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K045 | The planner is weekly or daily, has one row per instrument grouped by type and colour-coded, and a booking is made by dragging. | "A weekly or daily planner where you book by dragging, with one row per instrument, grouped by type and colour-coded." | JoulesCloud | [Q010](<https://joulescloud.com/en/lab-booking-system/>) | 2026-12-25 |
| K046 | Non-working days and holidays are marked for the whole facility, next to the working hours of each instrument. | "Each instrument has its working hours, and each competency level has its own. Non-working days and holidays are marked for the whole facility." | JoulesCloud | [Q010](<https://joulescloud.com/en/lab-booking-system/>) | 2026-12-25 |
| K047 | Every booking produces email notices and reminders. | "Every booking generates email notices and reminders" | JoulesCloud | [Q010](<https://joulescloud.com/en/lab-booking-system/>) | 2026-12-25 |
| K048 | Usage quotas per instrument limit use with an explicit rule, so that one group cannot take all the best slots. | "one group can take all the best slots. \*\*Usage quotas\*\* per instrument help share it with an explicit rule" | JoulesCloud | [Q012](<https://joulescloud.com/en/blog/reduce-no-shows-improve-instrument-utilization/>) | 2026-11-08 |
| K049 | An email notice or reminder before the session reduces forgotten bookings. | "Many no-shows are simply forgotten bookings. An email notice or reminder before the session reduces those" | JoulesCloud | [Q012](<https://joulescloud.com/en/blog/reduce-no-shows-improve-instrument-utilization/>) | 2026-11-08 |
| K050 | Cancelling is made easy so the slot becomes free for another group; the earlier it is released, the more likely someone uses it. | "making cancellation easy frees the slot for another group. The earlier it is released, the more likely someone will use it." | JoulesCloud | [Q012](<https://joulescloud.com/en/blog/reduce-no-shows-improve-instrument-utilization/>) | 2026-11-08 |
| K051 | Booking on the phone goes: open the app, on the Home screen tap 'Reservations' then 'Book a Court', select a reservation type if prompted, find a free day, time and court in the scheduler, tap 'Reserve'. | "1\. Open the \*\*CourtReserve\*\* app. 2. On the \*\*Home\*\* screen, tap \*\*Reservations\*\*, then \*\*Book a Court\*\*. 3. If prompted, select a \*\*Reservation Type\*\*. 4. Browse the scheduler to find an available \*\*day, time, and court\*\*. 5. Tap \*\*Reserve" | CourtReserve | [Q015](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) | 2026-10-19 |
| K052 | On the booking screen the court is preset to the one chosen on the scheduler, and tapping the field picks a different one. | "Court\*\*: The app defaults to the court selected on the scheduler, but players can tap the field to choose a different court." | CourtReserve | [Q015](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) | 2026-10-19 |
| K053 | The next screen shows the booking details, some filled in automatically, for the player to review and change before finishing. | "On the next screen, players can review and update the reservation details (some fields are auto-filled by CourtReserve):" | CourtReserve | [Q015](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) | 2026-10-19 |
| K054 | Extra resources such as ball machines can be added to the same reservation, if the player's plan permits. | "Players can add ball machines and other resources to the reservation (if their plan permits)." | CourtReserve | [Q015](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) | 2026-10-19 |
| K055 | A completed reservation appears in the 'My Bookings' section on the Home screen of the mobile app. | "It will then appear in the player's \*\*My Bookings\*\* section on the Home screen of the mobile app." | CourtReserve | [Q015](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) | 2026-10-19 |
| K056 | A closed time shows the default text "Closed Window."; the admin's note in the field "Notes" replaces it with a message of their own on the member portal. | "Notes\*\* - Add a message to display on the member portal. This text replaces the default text, "Closed Window."" | CourtReserve | [Q018](<http://help.courtreserve.com/en/articles/8099478-membership-type-booking-windows>) | 2026-10-19 |
| K057 | To remove a closed or open time window, the admin clicks the red trash icon and then "Yes" in a confirmation popup. | "To remove a booking window, click the red trash icon and click \*\*Yes\*\* in the confirmation popup." | CourtReserve | [Q018](<http://help.courtreserve.com/en/articles/8099478-membership-type-booking-windows>) | 2026-10-19 |
| K058 | When cancelling within a time frame is allowed, the confirmation page shows a message with the window, for example 'Players can cancel up to 24 hours in advance'. | "A message displays the cancellation window (for example, \*Players can cancel up to 24 hours in advance\*)." | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K059 | Once the player is outside the allowed cancellation window, a disabled option labelled 'Cancellation Closed' is shown. | "If the player is outside the allowed window, a \*\*Cancellation Closed\*\* option appears disabled." | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K060 | Where cancelling is not allowed, a message says the reservation cannot be canceled and the 'Cancel Reservation' option appears disabled. | "A message indicates that the reservation cannot be canceled, and the \*\*Cancel Reservation\*\* option appears disabled." | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K061 | The cancellation information, with the cancel option, stands at the bottom of the booking confirmation page. | "Below is an example showing where the player sees cancellation information at the bottom of the confirmation page for a booking they can cancel." | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K062 | The app often freezes or stays on a blank or logo screen when opened, and reinstalling does not reliably help. | "App keeps failing. For the past few weeks, 80% of the time when I open the app it’s just a blank white screen and it’s frozen. I have to then delete the app and reinstall it. It’s very frustrating" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-11-27 |
| K063 | The calendar is hard to navigate on a phone. | "Calendar. The calendar feature is hard to navigate on your phone. While you can use filters, it is not user experience friendly" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-01-16 |
| K064 | All courts are taken within one second of becoming available, so booking by hand is impossible. | "Impossible to reserve manually. In a second, just one second, all courts are reserved. It is impossible to reserve without using scripts. Fix it, or return this process to manual in-person reservations with paper and pen. It will definitely make it fairer than using this app" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-01-27 |
| K065 | After a waitlist notification the Save button is hidden on a small phone, so the booking cannot be completed. | "Missing or obscured save button for waitlist reservations. Unable to complete court reservations from the waitlist notification since the Save button is hidden/obscured by the app UI. Observed multiple times in the IOS app on iPhone 13 mini. Save button visible and usable in the same flow in the web app on desktop OS" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-04-24 |
| K066 | The app gets stuck on the waiver screen, with no way back or forward. | "Frustrating. I open the app. It’s stuck on “Waivers.” I can’t back out of it. Neither will it allow me to complete it and move on. Even when I delete the app and download it again the problem persists" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-05-21 |
| K067 | The app keeps logging the user out. | "Keeps logging me out. and Login button is under cellular signal icon" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-02-21 |
| K068 | Loading and switching between menus is very slow. | "App gets worse every year - SLOW - BUGGY. If you travel and join clubs so you can book courts, it works fine while you are there. Once you leave that area and don’t want to see the club anymore, you are kind of screwed. Hide all organizations except the ones you want to see and then close and delete the app. Once you reinstall the app, it will remember the club or clubs you want to view. At least that works today, September 28, 2026. Irritating if you’re a member of more than one club. Doesn’t remember filter settings. Performance is frequently so slow as to be unusable. If you’re looking for club software, look also at OpenCourt. No affiliation" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-09-28 |
| K069 | Booking a court is easy. | "Love this app!. CourtReserve is awesome! Super easy to use and get setup. I check what's open, book a court, pay, done. No calling the front desk. If I want a game, I just pop in and see what leagues, lessons, events, or open play are happening that week in my area. When I get there, I scan my QR code and I'm on court. Super easy, and it's free whether you play tennis, pickleball, or padel" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-10-06 |
| K070 | One can find clubs, games and events nearby, also while travelling. | "New look and super fast. Wow! My club and UI got super clean. And I love being able to see other clubs in my area or when I’m traveling so I can play anywhere!" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-10-22 |
| K071 | Activities, bookings and club information are all followed in one place. | "So Convenient. I love how simple it is to find activities, book reservations, and keep track of everything in one place. Makes playing and staying organized so much easier!" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-09-30 |
| K072 | On arrival one checks in with the app, for example by scanning a QR code. | "Love this app!. CourtReserve is awesome! Super easy to use and get setup. I check what's open, book a court, pay, done. No calling the front desk. If I want a game, I just pop in and see what leagues, lessons, events, or open play are happening that week in my area. When I get there, I scan my QR code and I'm on court. Super easy, and it's free whether you play tennis, pickleball, or padel" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-10-06 |
| K073 | The new version of the app is fast. | "New look and super fast. Wow! My club and UI got super clean. And I love being able to see other clubs in my area or when I’m traveling so I can play anywhere!" | CourtReserve | [Q024](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) | 2026-10-22 |
| K074 | The calendar is used by all neighbours from their phones and is synchronised in real time (stated in the German text). | "einen digitalen Kalender, den alle Nachbarn oder Mitbewohner vom Handy aus nutzen können – in Echtzeit synchronisiert" | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K075 | Right after booking a wash, you can book a dryer, so washing and drying are done in one go. | "Wash and dry in one go: book a dryer right after your wash" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K076 | If a slot is taken you can join a waitlist, and you get the slot automatically if it frees up. | "Slot taken? Join the waitlist and get it automatically if it frees up" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K077 | The app gives a heads-up when a slot opens up soon. | "Get a heads-up when a slot opens up soon" | LaundryShare | [Q002](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K078 | Admins can mark a reported machine out of order, with no penalty for anyone. | "Admins can mark it out of order, with no penalty for anyone." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K079 | The calendar shows every washer, dryer and drying room side by side; you see what is free and book it in two taps. | "Every washer, dryer and drying room side by side. See what's free and book it in two taps." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K080 | The calendar updates live for everyone. | "It updates live for everyone." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K081 | You get a reminder when your slot starts and when the washing is done. | "You get a reminder when it starts and when it's done." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K082 | If a booked slot is cancelled, it goes automatically to the person on the waitlist. | "Slot taken? Join the waitlist. If it gets cancelled, it's yours automatically." | LaundryShare | [Q003](<https://laundryshare.fyi>) | 2026-12-25 |
| K083 | An instrument's status is one of Enabled, Maintenance, Out of service or Disabled. | "Status workflow: Enabled, Maintenance, Out of service, Disabled" | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K084 | The booking calendar has detail dialogs for reserving, cancelling and changing a reservation. | "Reservation, cancellation & modification detail dialogs" | JoulesCloud | [Q005](<https://joulescloud.com/en>) | 2026-12-25 |
| K085 | When a booking is inside the allowed cancellation window the 'Cancel Reservation' option is active; outside it a 'Cancellation Closed' option appears disabled. | "If the player is within the allowed window, the \*\*Cancel Reservation\*\* option is active. - If the player is outside the allowed window, a \*\*Cancellation Closed\*\* option appears disabled." | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K086 | For public bookings in the US and Canada, text messages (SMS) send confirmations and updates or changes to bookings, and they cannot be switched off. | "reservation and registration confirmations and updates or changes to bookings. Because these notifications are essential to the Public Booking experience, text alerts cannot be disabled" | CourtReserve | [Q020](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) | 2026-12-09 |
| K087 | A booking is made by tapping a free time in the calendar, choosing the duration (30 minutes to 12 hours) and confirming. | "Tippe im Kalender auf eine freie Zeit. Wähle die Dauer (30 Minuten bis 12 Stunden) und bestätige." | WashWash | [Q026](<https://washwash.app/waschkueche-online-buchen>) | 2026-12-25 |
| K088 | After confirming, the booking is visible to everyone at once, without waiting and without confirmation from a property manager. | "Deine Buchung ist sofort für alle sichtbar – keine Wartezeit, keine Bestätigung durch eine Hausverwaltung." | WashWash | [Q026](<https://washwash.app/waschkueche-online-buchen>) | 2026-12-25 |
| K089 | Quiet times can be defined, for example 22:00 to 7:00 or all of Sunday; these times cannot be booked at all. | "Definiere Ruhezeiten (z. B. 22:00–7:00 Uhr oder Sonntag ganztägig). Diese Zeiten lassen sich gar nicht erst buchen" | WashWash | [Q026](<https://washwash.app/waschkueche-online-buchen>) | 2026-12-25 |
| K090 | On the first visit the person chooses their flat from a list; the device remembers it and the next time opens directly on the week calendar of the laundry room. | "Beim ersten Aufrufen wählst du deine Wohnung aus der Liste. WashWash merkt sich das auf deinem Gerät – beim nächsten Mal landest du direkt im Wochenkalender deiner Waschküche." | WashWash | [Q026](<https://washwash.app/waschkueche-online-buchen>) | 2026-12-25 |
| K091 | Entry order: open washwash.app, enter the project key, choose your flat, then tap a free time in the week calendar. | "Öffne washwash.app, gib den Projekt-Schlüssel ein, wähle deine Wohnung. Im Wochenkalender tippst du auf eine freie Zeit – fertig." | WashWash | [Q026](<https://washwash.app/waschkueche-online-buchen>) | 2026-12-25 |
| K092 | Outstanding reservations are all future bookings on the calendar; a fourth booking with a limit of three is possible again only after one of them has been played or cancelled. | "a player can have up to three future bookings on the calendar—such as one for Monday, one for Wednesday, and one for Friday. If they try to make a fourth reservation before one of those is played or canceled, CourtReserve will display an error message." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K093 | A limit on outstanding reservations can be set per member and as a combined total for a family. | "Number of Total Outstanding Reservations Allowed per Family\*\* - Limit the combined total number of active reservations a family membership can have in any time period." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K094 | For family limits, only reservations booked by a member of that family count. | "For family limits, only reservations booked by a member of that family count." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K095 | Booking over an allowed limit is not hidden: the player can attempt it, gets a warning message and the booking is prevented. | "If a player attempts to book outside the established rules, CourtReserve displays a warning message and prevents the booking." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K096 | A member who hits the overlapping-booking limit when registering reads 'You have reached your max registrations allowed during this time period.' | "A member who hits the limit sees “You have reached your max registrations allowed during this time period.” when registering in the member portal or app." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K097 | Cancelled drop-in registrations do not count toward the overlapping-booking limit, so cancelling frees the time. | "Registrations waiting for approval count. Cancelled ones don’t, so cancelling frees the time." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K098 | Weekly limit windows reset on the day set as Start of the Week; with Monday the window runs Monday through Sunday. | "if the start day is set to \*\*Monday\*\*, the weekly restriction window runs from \*\*Monday through Sunday\*\*." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K099 | Optionally, limits are lifted shortly before the start: if set to 2 hours, members can book any free court within 2 hours of the start even if they have reached other booking limits. | "If set to 2 hours, members can book any available court within 2 hours of the start time, even if they’ve reached other booking limits." | CourtReserve | [Q027](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) | 2026-11-05 |
| K100 | Sign-up in the mobile app: open it, tap 'Account' in the bottom navigation, tap 'Create account' next to 'Don't have an account?', follow the prompts, then search for the club by name and select it. | "tap \*\*Account\*\* in the navigation footer, and then tap \*\*Create account\*\* next to “Don’t have an account?” Follow the prompts to create your account, then search for your club by name and select it." | CourtReserve | [Q028](<http://help.courtreserve.com/en/articles/4900932-player-faq>) | 2026-11-09 |
| K101 | A user who created an account but cannot log in may have an email that does not match the one the club has on file; they should ask the club for the correct address or use 'Forgot Password'. | "Your login email must match the one your club has on file. If there's a mismatch, the system won't recognize your account." | CourtReserve | [Q028](<http://help.courtreserve.com/en/articles/4900932-player-faq>) | 2026-11-09 |
| K102 | Booking more than allowed per day gives the message 'Validation Error: You have reached the max number of courts allowed to reserve per day.' | ""Validation Error: You have reached the max number of courts allowed to reserve per day."" | CourtReserve | [Q028](<http://help.courtreserve.com/en/articles/4900932-player-faq>) | 2026-11-09 |
| K103 | If the schedule for a later day is not showing, the advice is to close and reopen the app or refresh the browser; availability also depends on the booking policy. | "Try closing and reopening the app, or refreshing your browser but court availability depends on your club's booking policy." | CourtReserve | [Q028](<http://help.courtreserve.com/en/articles/4900932-player-faq>) | 2026-11-09 |
| K104 | A new person scans the QR poster in the laundry room or enters the invite code to join. | "Scan the QR poster in the laundry room, or enter the invite code. Or set one up for your building." | LaundryShare | [Q029](<http://laundryshare.fyi>) | 2026-12-25 |
| K105 | Booking a slot is tapping a free time on the calendar, two taps in total. | "Tap a free time on the calendar. Two taps, and the machine is yours." | LaundryShare | [Q029](<http://laundryshare.fyi>) | 2026-12-25 |
| K106 | A booked slot can be waited for on a waitlist; if the booking is cancelled, the slot becomes yours automatically. | "Slot taken? Join the waitlist. If it gets cancelled, it's yours automatically." | LaundryShare | [Q029](<http://laundryshare.fyi>) | 2026-12-25 |
| K107 | A reminder is sent when the slot starts and when it is done; after collecting the laundry the machine is free for the next person. | "You get a reminder when it starts and when it's done. Collect your laundry, and the machine is free for the next person." | LaundryShare | [Q029](<http://laundryshare.fyi>) | 2026-12-25 |
| K108 | The calendar uses a 24-hour clock and weeks that start on Monday. | "With a proper 24-hour clock and weeks that start on Monday." | LaundryShare | [Q029](<http://laundryshare.fyi>) | 2026-12-25 |
| K109 | BookPoint counts limits per flat, not per person: each flat's residents are put in a group and "Limits per group" is turned on. | "A family of four shouldn't get four times the washing time of someone who lives alone. Agree that limits count per flat. In BookPoint you put each flat's residents in a group and turn on \*\*Limits per group" | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K110 | A limit of 2 upcoming bookings per member or flat stops anyone claiming every Saturday morning at once; as soon as a booking has passed there is room for the next. | "A limit of \*\*2 upcoming bookings per member\*\* (or per flat) means nobody can claim every Saturday morning in one go. As soon as a booking has passed, there's room for the next." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K111 | For the busiest rooms a cap per week or month is added, for example 3 washes a week. | "Add a cap \*\*per week or month\*\* for the busiest rooms, such as 3 washes a week or 7 guest room days a month." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K112 | For the laundry room a booking window of 7 to 14 days ahead is advised, set per resource with "Book ahead". | "For things people use every week, such as the laundry room or the gym, 7 to 14 days ahead is plenty." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K113 | The complaint behind arguments about shared rooms is the feeling that someone else always gets the good times. | "Arguments about shared rooms are rarely about the room itself. They're about the feeling that someone else always gets the good times." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K114 | With "Can be booked until" turned on, a slot that has already started can still be booked, so a neighbour can grab the rest of an empty slot. | "Turn on \*\*Can be booked until\*\* for slots that have already started, so a neighbour can still grab the rest of an empty slot." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K115 | Cancelling a booking takes one tap in the app. | "Ask people to cancel what they won't use, and make it easy: cancelling takes one tap in the app." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K116 | With "Show who booked" turned on under Settings, neighbours see names on the board; when off, only admins see who booked. | "Turn on \*\*Show who booked\*\* under \*\*Settings\*\*. In a large building where people prefer privacy, leave it off; admins always see who booked." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K117 | The reasons for a limit are put in the resource's "House rules", which everyone sees when they book. | "Put the reasons in the resource's \*\*House rules\*\*: everyone sees them when they book." | bookpoint | [Q030](<https://bookpoint.app/en/help/share-common-rooms-fairly>) | 2026-12-25 |
| K118 | A closure is created with the green 'Create Closure' button. | "Click the green \*\*Create Closure\*\* button." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K119 | For a closure the admin picks a closure type as the reason, a category tag such as Weather or Maintenance. | "Closure Type:\*\* Select the category tag (e.g., \*Weather, Maintenance, etc.\*) to identify the reason for the closure." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K120 | A closure has an exact start date and time and an exact end date and time. | "Start Date/Time:\*\* The exact date and time when the closure begins. 4. \*\*End Date/Time:\*\* The exact date and time when the closure ends." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K121 | A closure can repeat, for example Daily, Weekly, Monthly or Custom. | "Recurrence:\*\* Choose whether the closure repeats (e.g., \*Daily, Weekly, Monthly, or Custom\*)." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K122 | The admin can add an optional text that explains the reason for the closure on the schedulers. | "Display Message for the Schedulers:\*\* Optional text that explains the reason for the closure on the schedulers." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K123 | After saving, a 'Confirm Closure' dialog warns that the action cannot be undone, shows the number of bookings that will be cancelled and asks to confirm or cancel. | "a \*\*Confirm Closure\*\* dialog appears, warning that the action cannot be undone. The message displays the number of bookings that will be canceled and prompts the user to confirm or cancel before proceeding." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K124 | When the admin cancels a member's booking, it is removed from the member portal scheduler and the member gets an email notification. | "CourtReserve removes the booking from the member portal scheduler and sends members an email notification when a reservation is canceled." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K125 | A closure is removed with 'Delete' on the right side of its row in the Closures tab, followed by a confirmation. | "Click \*\*Delete\*\* on the right side of the closure row. 3. Confirm the deletion when prompted." | CourtReserve | [Q032](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) | 2026-12-01 |
| K126 | To cancel an event date: open the booking card in 'My Bookings', tap 'Edit Registration', tap 'Withdraw', optionally enter a reason in the 'Withdraw Reason' field, and tap 'Withdraw' again to confirm. | "1\. Open the booking card for the date to cancel by clicking \*\*Edit Registration\*\*. 2. Click or tap \*\*Withdraw\*\*. 3. Enter an optional reason in the \*\*Withdraw Reason\*\* field. 4. Click or tap \*\*Withdraw\*\* to confirm." | CourtReserve | [Q034](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) | 2026-10-19 |
| K127 | In 'My Bookings', each separately registered date is its own booking card under the 'Active' tab. | "each selected date appears as a separate booking card in the member's \*\*My Bookings\*\* page under the \*\*Active\*\* tab." | CourtReserve | [Q034](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) | 2026-10-19 |
| K128 | When an admin withdraws a member from an event, a 'Send Withdrawal Notice to Registrant' toggle notifies the member by email, and the admin can enter an optional reason. | "2\. In the \*\*Withdraw Registrant\*\* window, enter an optional \*\*Reason\*\*. 3. Toggle \*\*Send Withdrawal Notice to Registrant\*\* to notify the member by email." | CourtReserve | [Q034](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) | 2026-10-19 |
| K129 | After an admin withdraws a member, the canceled dates move to the 'Canceled' sub-tab in the member's 'Events' tab. | "After withdrawal, canceled dates move to the \*\*Canceled\*\* sub-tab in the member's \*\*Events\*\* tab." | CourtReserve | [Q034](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) | 2026-10-19 |
| K130 | A member who has exceeded the allowed number of event registrations may see an error when trying to register. | "a member may see an error when attempting to register if they have exceeded the allowed number of registrations." | CourtReserve | [Q034](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) | 2026-10-19 |
| K131 | An "outstanding" reservation, the kind the limit counts, is any future booking recorded on the calendar. | "An\*\* outstanding\*\* reservation includes any future booking that is recorded on the calendar." | CourtReserve | [Q035](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) | 2026-11-05 |
| K132 | A limit per family counts all members together: with a limit of 5, three reservations of one member and two of another reach it and every further attempt by anyone in the family is blocked. | "Number of Total Outstanding Reservations Allowed per Family\*\* to \*\*5\*\*. If one family member has three future reservations and another family member has two, the family has reached the limit." | CourtReserve | [Q035](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) | 2026-11-05 |
| K133 | With "Apply Limits to the Booking Member Only" on, limits count only reservations the member books; players added to someone else's reservation are not held to them. | "Apply Limits to the Booking Member Onl\*\*y - Enable this setting to count a membership type’s limits only against reservations the member books. Players added to someone else’s reservation are not held to these limits" | CourtReserve | [Q035](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) | 2026-11-05 |
| K134 | With one concurrent reservation allowed, an attempt to book a second court in the same hour shows an error message and the booking is prevented. | "If they attempt to book a second court during that same hour, CourtReserve will display an error message and prevent the booking." | CourtReserve | [Q035](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) | 2026-11-05 |
| K135 | Bookings that overlap even partly count as concurrent; back-to-back bookings do not. | "These reservations are back-to-back but do not overlap, so they are not concurrent." | CourtReserve | [Q035](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) | 2026-11-05 |
| K136 | In the court calendar, courts are listed across the top and start times in the left column; you click the 'Reserve \[time\]' button under the court you want. | "Courts are listed across the top. You may need to scroll right to see all courts. 3. Find your start time in the column on the left. Scroll down to see later times. 4. Click \*\*Reserve \[time\]\*\* under the court you want." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K137 | A time that is greyed out or has no 'Reserve' button cannot be booked. | "If a time is greyed out or has no \*\*Reserve\*\* button, you can’t book it." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K138 | To change the day: 'Today' goes to the current date, the arrows move one day back or forward, and clicking the date opens a calendar. | "Click \*\*Today\*\* to go to the current date. - Use the arrows to move back or forward one day. - Click the date to open a calendar and pick a date." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K139 | To change an existing reservation you click 'Edit Reservation'. | "To make changes to a reservation, click \*\*Edit Reservation\*\*." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K140 | On the member portal, 'My Bookings' is opened by clicking your name at the top right and then 'My Bookings'. | "1\. Click your name in the top right corner. 2. Click \*\*My Bookings\*\*." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K141 | A booking appears on the court calendar, and clicking 'Details' on it shows it. | "Your reservation now shows on the court calendar. Click \*\*Details\*\* on the reservation to view it." | CourtReserve | [Q036](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) | 2026-11-12 |
| K142 | Reminders come 30 minutes before the start and before the end of a slot, by push and email, so machines do not stay blocked. | "30-minute reminders before start and end so machines don’t stay blocked." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K143 | Tenants register themselves with the property code that the manager shares; there is no manual onboarding. | "You share the property code — the rest is automatic. Zero manual onboarding." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K144 | A property can have several admins; the page gives no number. | "Multi-admin & recurring bookings" | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K145 | LaundryView shows a machine as "Available" when it is not running a cycle, "In Use" when running, and "Idle" when the cycle is finished but the door has not been opened yet. | "A machine is "Available" if it is not currently running a cycle. "In Use" means it is running. "Idle" means that it has finished a cycle but the door has not yet been opened." | - | [Q037](<https://laundryview.com/faqs>) | 2026-12-25 |
| K146 | LaundryView shows "Unavailable" when it has detected a problem and the machine is temporarily offline or needs repair. | ""Unavailable" means that LaundryView has detected a problem with the machine, and it is either temporarily offline or needs to be repaired." | - | [Q037](<https://laundryview.com/faqs>) | 2026-12-25 |
| K147 | To report a problem, one goes to the laundry room, clicks "Report A Problem" (in the menu on mobile, upper right corner on a computer) and fills a form naming the machine and its symptoms. | "In the menu (mobile) or upper right hand corner of the page (computer), click on Report A Problem and navigate the form, identifying the problematic machine and its symptoms." | - | [Q037](<https://laundryview.com/faqs>) | 2026-12-25 |
| K148 | Machines report their status several times per minute and the page refreshes itself at short intervals. | "Each machine reports its status to LaundryView several times per minute. Your browser display is automatically refreshed at short intervals to update machine status." | - | [Q037](<https://laundryview.com/faqs>) | 2026-12-25 |
| K149 | A fault report should name the machine number, the laundry room location, the time it happened and whether the clothes were affected. | "When reporting a problem, include the machine number, the laundry room location, the time it happened and whether your clothes" | - | [Q038](<https://help.scape.com/what-should-i-do-if-a-machine-isnt-working>) | 2026-12-25 |
| K150 | Before reporting, the person checks on the laundry view web page whether the machine is already marked "out of service"; it is reported to reception only if it is not yet flagged. | "Check machine status: visit circuit.co.uk/laundry-view to see whether the machine is already marked as out of service. Report it to reception: if it is not already flagged" | - | [Q038](<https://help.scape.com/what-should-i-do-if-a-machine-isnt-working>) | 2026-12-25 |
| K151 | A broken machine is marked as out of service; people then use another available machine and leave the warning signs on it. | "If a machine is marked as out of service, please use another available machine and avoid removing any warning signs." | - | [Q038](<https://help.scape.com/what-should-i-do-if-a-machine-isnt-working>) | 2026-12-25 |
| K152 | Faults named for shared laundry machines: the washing is stuck, or the machine has stopped mid-cycle. | "if your washing is stuck or the machine has stopped mid-cycle, stay nearby or speak to reception straight away." | - | [Q038](<https://help.scape.com/what-should-i-do-if-a-machine-isnt-working>) | 2026-12-25 |
| K153 | The app asks a player to allow push notifications the first time the player opens the mobile app. | "The first time a player opens the CourtReserve mobile app, they’ll be prompted to allow push notifications." | CourtReserve | [Q039](<http://help.courtreserve.com/en/articles/7250851-push-notifications>) | 2026-11-20 |
| K154 | Clubs can reach members by email, text message and app push alerts, for example about last-minute court changes or weather cancellations. | "clubs can send notifications across three channels: email, text message, and mobile app push alerts" | CourtReserve | [Q039](<http://help.courtreserve.com/en/articles/7250851-push-notifications>) | 2026-11-20 |
| K155 | The join code is six digits; a code written as 769 850 or 769-850 is typed as the numbers only. | "Codes are six numbers. If you've been sent one written as \*769 850\* or \*769-850\*, type just the numbers." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K156 | On the "Get started" screen, shown to someone with no station yet, one taps "Enter invite code". | "On the \*\*Get started\*\* screen, tap \*\*Enter invite code\*\*." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K157 | After the six numbers are typed, the app joins as soon as the last one is in, or one taps "Join". | "Type the six numbers. The app joins as soon as the last one is in, or tap \*\*Join\*\*." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K158 | Somebody without a code asks the station admin or a crew mate; anyone already on the station can make a code in the app. | "Anyone already on your station can make a code in the app. Ask your station admin or a crew mate for one." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K159 | A person invited by email signs in with that address and joins automatically; if they signed in before the invite was sent, they tap "Check again". | "Sign in with the email address the invite went to, and you join the station automatically. If you signed in before the invite was sent, tap \*\*Check again\*\*." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K160 | The inviter opens "Invite Crew"; the other person taps "Scan invite QR", points the camera at the code and joins straight away without typing. | "ask them to open \*\*Invite Crew\*\* on their phone. Tap \*\*Scan invite QR\*\* and point your camera at the QR code on their screen. You join straight away, with nothing to type." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K161 | With the app installed, tapping an invite link opens the app with the code filled in. | "App installed:\*\* tap the link and the app opens with the code filled in." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K162 | Without the app, the invite link opens a web page with the code, "App Store" and "Google Play" buttons and "Copy code". | "App not installed yet:\*\* the link opens a web page with the code, \*\*App Store\*\* and \*\*Google Play\*\* buttons, and \*\*Copy code\*\*." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K163 | If the link is tapped before signing in, the app says "Invite code 769850 saved. Sign in and you'll join your station straight away." | "If you tap the link before you've signed in, the app says \*Invite code 769850 saved. Sign in and you'll join your station straight away." | - | [Q041](<https://ioncall.app/kb/article/joining-your-station>) | 2026-11-16 |
| K164 | If a laundry room turns on anonymous mode, other members see a person only as 'Neighbor', while admins still see real names. | "If a laundry room turns on anonymous mode, other members see you only as "Neighbor"; admins can still see real names to moderate the room." | LaundryShare | [Q042](<https://laundryshare.fyi/privacy>) | 2026-12-25 |
| K165 | Push notifications are only sent with permission, which can be withdrawn at any time in the app or the phone's settings. | "Personalized ads, tracking and push notifications only happen with your consent, which you can withdraw at any time in the app or your phone's settings." | LaundryShare | [Q042](<https://laundryshare.fyi/privacy>) | 2026-12-25 |
| K166 | The account can be deleted in the app under Settings → Delete account, which immediately deletes it and the personal data tied to it. | "You can delete your account at any time in the app under Settings → Delete account, which immediately deletes it and the personal data tied to it." | LaundryShare | [Q042](<https://laundryshare.fyi/privacy>) | 2026-12-25 |
| K167 | In the Noona HQ app, logging out through the menu's "Log out" also stops push notifications to that phone. | "To log out, open the menu and select \*\*Log out\*\*. Logging out also stops push notifications to that phone." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K168 | If the app cannot load, it shows an error with a "Reload" button; the person checks the internet connection and selects it. | "If the app can’t load Noona HQ, it shows an error with a \*\*Reload\*\* button. Check your internet connection and select \*\*Reload\*\*." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K169 | Somebody who declined notifications when the phone asked turns them on for the app in the phone's settings and then opens the app again. | "If you didn’t allow notifications when your phone asked, turn them on for Noona HQ in your phone’s settings, then open the app again." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K170 | Tapping a push notification opens the app at what it is about, such as the booking. | "Selecting a push notification opens the app at what it is about, such as the booking." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K171 | Which notifications arrive is each person's choice: "Push" is ticked per notification under Settings → Account → Notifications. | "In Settings → Account → \*\*Notifications\*\*, tick \*\*Push\*\* for each notification you want on your phone." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K172 | If the app has been in the background for more than two hours, it reloads when opened and starts again as if just opened. | "If the app has been in the background for more than two hours, it reloads when you open it and starts again as if you had just opened it." | - | [Q043](<https://noona.app/hq/help/noona-hq-app>) | 2026-12-25 |
| K173 | When the chosen slot has been taken by someone else after the page loaded, the booking attempt on a Chili Piper scheduling link shows "Couldn't book the meeting. This time is not available. Please return and select a new slot." | ""Couldn't book the meeting. This time is not available. Please return and select a new slot."" | - | [Q045](<https://help.chilipiper.com/hc/en-us/articles/49828032117011-Why-Do-I-Get-This-Time-Is-Not-Available-When-Booking-a-Meeting>) | 2026-12-21 |
| K174 | A slot can still look open on the booking page and the error only appears after the user tries to confirm, because availability changed after the page loaded. | "In some cases, the time slot appears available on the booking page, but the error occurs after the user attempts to confirm the meeting." | - | [Q045](<https://help.chilipiper.com/hc/en-us/articles/49828032117011-Why-Do-I-Get-This-Time-Is-Not-Available-When-Booking-a-Meeting>) | 2026-12-21 |
| K175 | The way on after the error is to refresh the scheduling page and pick another free slot, which loads the current availability. | "Simply refresh the scheduling page and select a new available time slot. This ensures the page loads the most up-to-date availability." | - | [Q045](<https://help.chilipiper.com/hc/en-us/articles/49828032117011-Why-Do-I-Get-This-Time-Is-Not-Available-When-Booking-a-Meeting>) | 2026-12-21 |
| K176 | Tenants see all available time slots at a glance and book both washers and dryers in the app. | "See all available time slots at a glance - Book washers and dryers in seconds" | Wash Flow | [Q046](<https://apps.apple.com/us/app/wash-flow/id6773864974>) | 2026-12-06 |
| K177 | The app tells the user when an update is required instead of showing an incomplete schedule. | "The app now tells you when an update is required instead of showing an incomplete schedule." | Wash Flow | [Q046](<https://apps.apple.com/us/app/wash-flow/id6773864974>) | 2026-12-06 |
| K178 | Tenants can set up recurring reservations (for example every Thursday at 6 PM) and cancel single bookings or entire series with one tap. | "Set up recurring reservations (e.g. every Thursday at 6 PM) - Get push notifications before your slot starts - Cancel single bookings or entire series with one tap" | Wash Flow | [Q046](<https://apps.apple.com/us/app/wash-flow/id6773864974>) | 2026-12-06 |
| K179 | Each machine is created with its own settings for duration and booking limits. | "Create machines with individual settings (duration, booking limits)" | Wash Flow | [Q046](<https://apps.apple.com/us/app/wash-flow/id6773864974>) | 2026-12-06 |
| K180 | To change a booking, a member opens 'Reservations' in the header, clicks 'My Reservations', then 'Edit Reservation', which opens the Reservation Details page where the booking can be edited. | "they can go to the Reservations on the header, and click My Reservations. Once a member clicks Edit Reservation, they will be brought to the Reservation Details page" | CourtReserve | [Q047](<http://help.courtreserve.com/en/articles/5100127-how-players-can-edit-or-update-their-reservations>) | 2026-10-19 |
| K181 | Admins decide what a member may change after booking: all fields ('Allow Reservation Edit') or only single ones such as Reservation Type or Date. | "Allow Reservation Edit\*\* can be enabled if members should be able to edit all fields under a reservations, or specific fields (like \*\*Reservation Type, Date\*\*, etc.) can be enabled." | CourtReserve | [Q047](<http://help.courtreserve.com/en/articles/5100127-how-players-can-edit-or-update-their-reservations>) | 2026-10-19 |
| K182 | A setting stops members from editing a reservation when less than a chosen number of hours remain until it starts. | "Don't allow reservation edit if less than X hours till Reservation Start\*\* is a great setting to prevent potential last-minute edits" | CourtReserve | [Q047](<http://help.courtreserve.com/en/articles/5100127-how-players-can-edit-or-update-their-reservations>) | 2026-10-19 |
| K183 | For identical machines one resource with "Places per slot" set to 2 lets two people book the same slot and the third sees it is full. | "make one resource called "Washing machines" and set \*\*Places per slot\*\* to 2. Two people can book the same slot; the third sees it's full." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K184 | A washer and a dryer are set up as a resource each, so people can book a wash and then a dry. | "Different machines\*\* (a washer and a dryer): make a resource for each, so people can book a wash and then a dry." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K185 | The advised slot length is 90 minutes for a washer and 60 minutes for a dryer. | "90 minutes\*\* for a washer and \*\*60 minutes\*\* for a dryer work for most buildings." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K186 | Opening hours follow the agreed quiet hours, for example 07:00 to 22:00. | "Set the opening hours to the quiet hours your building agreed on, for example 07:00 to 22:00." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K187 | "Book ahead" of 7 or 14 days is advised for laundry. | "Book ahead\*\*: 7 or 14 days is plenty for laundry." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K188 | The limit of upcoming bookings held at once is advised as 2, so the next wash can be booked as soon as one is done. | "how many upcoming bookings someone can hold at once. 2 is a good start: they can book the next wash as soon as one is done." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K189 | A cap per week can be set, such as 3 bookings or 4 hours per calendar week; a booking counts in the week it starts in. | "a cap such as 3 bookings or 4 hours per calendar week. Bookings count in the week they start in." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K190 | "Can be booked until" lets someone take a slot that has already started if enough of it is left, for example until 30 minutes before the end. | "Can be booked until\*\*: lets people grab a slot that has already started, as long as enough of it is left, for example until 30 minutes before the end." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K191 | With "Show who booked" under Settings, members see each other's names on taken slots. | "Under \*\*Settings\*\*, \*\*Show who booked\*\* lets members see each other's names on taken slots." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K192 | While a machine is out of order, the admin closes it for booking. | "While the machine is out of order, close it for booking" | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K193 | "Access details", such as the door code, are shown only to people with a confirmed booking on that day. | "Access details\*\* are only shown to people with a confirmed booking, that day: the door code or where the key is." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K194 | As an admin one can always book over the limits, for example for a neighbour without a smartphone. | "As an admin you can always book over these limits, for example for a neighbour who doesn't use a smartphone." | bookpoint | [Q048](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K195 | An instrument has one of the statuses 'Operational', 'Maintenance', 'Out of service' or 'Disabled'. | "Operational, Maintenance, Out of service or Disabled, with a history of every change and its reason." | JoulesCloud | [Q049](<https://joulescloud.com/en/lab-equipment-maintenance-software>) | 2026-12-25 |
| K196 | Every change of an instrument's status is recorded with its reason. | "Operational, Maintenance, Out of service and Disabled, with a history of statuses and the reason for each change." | JoulesCloud | [Q049](<https://joulescloud.com/en/lab-equipment-maintenance-software>) | 2026-12-25 |
| K197 | At triage an incident gets a severity (Low, Medium, High or Critical), is assigned to a technician and is then resolved. | "Technicians triage it by severity (Low, Medium, High, Critical), assign it and resolve it." | JoulesCloud | [Q049](<https://joulescloud.com/en/lab-equipment-maintenance-software>) | 2026-12-25 |
| K198 | An incident can change the instrument's status and block its use in the meantime. | "An incident can change the instrument's status and block its use in the meantime." | JoulesCloud | [Q049](<https://joulescloud.com/en/lab-equipment-maintenance-software>) | 2026-12-25 |
| K199 | A new user complains of being unable to sign up because the app asks to add an organization and that step cannot be bypassed, although they only want to book a drop-in court. | "I am unable to sign up as it is asking for me to add an organization? But I am trying to book a drop in court, and I cannot bypass that part." | CourtReserve | [Q050](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) | 2025-12-05 |
| K200 | A user complains that the app asks them to log in every time they open it. | "Every time I open the app I need to log in please fix it!!!" | CourtReserve | [Q050](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) | 2025-12-05 |
| K201 | A user complains that the app shows only a white screen on start-up, even after following all recommended fixes, with no hint of what is wrong. | "App goes to white screen on start-up, even after following all recommended fixes.I probably have a setting wrong, but how do you know?Very frustrating!!" | CourtReserve | [Q050](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) | 2025-12-05 |
| K202 | A user with several venues complains there is no home screen showing all current reservations, so they must switch between clubs to see when the next booking is. | "why can’t there be a Home Screen which shows all my current reservations so I don’t have to switch between pickleball clubs to see when my next booking is." | CourtReserve | [Q050](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) | 2025-12-05 |
| K203 | A user complains that the event registration page does not update live and cannot be refreshed, so when booking opens they must leave the page and come back. | "the timer and the page don’t live update and you can’t refresh on the page. So when the clock strikes nine the page will still be showing the exact same info" | CourtReserve | [Q050](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) | 2025-12-05 |
| K204 | Some calendar layouts (such as 'Modern') show only available times and hide unavailable slots. | "Only available times are displayed, unavailable slots are hidden." | - | [Q051](<https://help.simplybook.me/wiki/How_to_change_the_way_time_slots_are_shown>) | 2026-12-25 |
| K205 | Other layouts (such as 'Slots Weekly') show both available and unavailable time slots. | "Both available and unavailable timeslots are displayed." | - | [Q051](<https://help.simplybook.me/wiki/How_to_change_the_way_time_slots_are_shown>) | 2026-12-25 |
| K206 | The colours for busy times and available times can be set separately ('Busy time color' and 'Available time color'), with a legend on the client side. | "Please navigate to Settings -\> Design settings -\> Color settings -\> Busy time color / Available time color. And here is the example of Slots Weekly calendar layout colors and legend on the client side" | - | [Q051](<https://help.simplybook.me/wiki/How_to_change_the_way_time_slots_are_shown>) | 2026-12-25 |
| K207 | To cancel, click 'cancel' in the 'upcoming appointments' section of the SelfService. | "Simply click on "cancel" in the "upcoming appointments" section." | - | [Q052](<https://kawo1.de/en/faq>) | 2026-12-25 |
| K208 | Once an appointment is cancelled, the same appointment cannot be booked again. | "Please note: Once cancelled, the same appointment cannot be booked again." | - | [Q052](<https://kawo1.de/en/faq>) | 2026-12-25 |
| K209 | At most 5 washing appointments can be booked per week, and you can see how many you have left. | "You can book a maximum of 5 appointments per week. You are able to see how many remaining appointments you have left." | - | [Q052](<https://kawo1.de/en/faq>) | 2026-12-25 |
| K210 | Google Play requires the maker to give what is needed to log in and reach all app functionality, such as test sign-in details, an active demo account, QR codes or instructions for restricted areas. | "This may include standard sign-in details for testing purposes, an active demo account details such as a username and password for a pre-configured account, or any other access resources such as QR codes or specific instructions for accessing restricted areas of your app." | - | [Q053](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) | 2026-12-25 |
| K211 | The sign-in details for review are provided in Play Console. | "You can provide these details in Play Console." | - | [Q053](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) | 2026-12-25 |
| K212 | The sign-in details must be accessible at all times, reusable and valid regardless of the user's location. | "Your sign-in details must be accessible at all times, reusable, and valid regardless of user location." | - | [Q053](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) | 2026-12-25 |
| K213 | The sign-in details must be provided in English. | "Your sign-in details must be provided in English." | - | [Q053](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) | 2026-12-25 |
| K214 | If sign-in details are not numeric or alphanumeric, for example a QR code, a static URL has to be generated and uploaded to Play Console. | "If your sign-in details are not numeric or alphanumeric (for example, a QR code or barcode), generate a static URL and upload it to Play Console." | - | [Q053](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) | 2026-12-25 |
| K215 | The admin sets how long before a court reservation the reminder is sent, in the field "X Hours Prior to Reservation to Send Reminder" under "Send Reservation Reminders"; members get an automated email. | "Send Reservation Reminders\*\* - When checked, members will receive an automated reminder email before upcoming court reservations. - The default setting is checked. - Use the \*\*X Hours Prior to Reservation to Send Reminder\*\* field" | CourtReserve | [Q054](<http://help.courtreserve.com/en/articles/15035649-organization-settings-email-settings>) | 2026-10-21 |
| K216 | For event reminders the admin enters the hours in advance; the page gives as examples 24 hours for a reminder the day before and two hours for a same-day nudge. | "Set this to 24 hours to send a reminder the day before an event, or two hours for a same-day nudge." | CourtReserve | [Q054](<http://help.courtreserve.com/en/articles/15035649-organization-settings-email-settings>) | 2026-10-21 |
| K217 | When a reservation or event is cancelled, cancellation notification emails go to family members; the admin picks which family roles receive them. | "Controls which family members receive cancellation notification emails when a reservation or event is cancelled." | CourtReserve | [Q054](<http://help.courtreserve.com/en/articles/15035649-organization-settings-email-settings>) | 2026-10-21 |
| K218 | Above the Residents list there are quick filters: "Active" (the resident has signed in), "Invited" (invited but not signed in yet) and "Created" (not invited). | "Active\*\*: the resident has signed in. - \*\*Invited\*\*: the resident has an invite but has not signed in yet. - \*\*Created\*\*: the resident has not been invited." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K219 | The residents list has the columns Name, Email, Phone, Last Invited, Status, Channel and Last Active; "Last Invited" shows when each resident last got an invite. | "The list shows \*\*Name\*\*, \*\*Email\*\*, \*\*Phone\*\*, \*\*Last Invited\*\*, \*\*Status\*\*, \*\*Channel\*\* and \*\*Last Active\*\*. \*\*Last Invited\*\* shows when each resident last got an invite." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K220 | To resend an invite, the admin clicks "Invited", opens the menu at the end of the resident's row and clicks "Re-invite". | "1\. Click \*\*Residents\*\* in the left menu, then click \*\*Invited\*\*, or click the \*\*Invited\*\* quick filter. 2. Open the menu at the end of the resident's row and click \*\*Re-invite\*\*." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K221 | The resent invite is an email "Welcome to Property Meld!" with a sign-in link that works for 7 days. | "The resident gets a new "Welcome to Property Meld!" email with a sign in link. The link works for 7 days." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K222 | Invites are resent automatically by email 2 days after the latest invite, then 7 days after that, then once a month. | "2 days after the latest invite, - then 7 days after that, - then once a month." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K223 | The automatic reminders stop when the resident signs in, the invite is canceled, the resident is deactivated or is no longer on a unit. | "The reminders stop when the resident signs in, the invite is canceled, the resident is deactivated, or the resident is no longer on a unit." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K224 | There is no limit on how often the admin can resend an invite. | "There is no limit on how often you can resend an invite." | - | [Q055](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) | 2026-12-25 |
| K225 | One books by tapping a free slot in the weekly calendar. | "Tap a free slot in the weekly calendar and book your laundry time." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K226 | Times run in 30-minute intervals, a booking can last from 1 to 12 hours, and recurring weekly bookings are possible. | "30-minute intervals, flexible duration from 1 to 12 hours. Recurring weekly bookings are also available." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K227 | The setup is: create a project for the building, set the number of flats and quiet hours, share the key with neighbours by WhatsApp, SMS or a link, then everyone picks their flat and books in the calendar. | "Step 2:\*\* Set the number of flats and quiet hours. \*\*Step 3:\*\* Share the key with your neighbours via WhatsApp, SMS or a link. \*\*Step 4:\*\* Everyone picks their flat and books laundry slots in the calendar. Done!" | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K228 | A flat that lost its PIN sets a new one in Settings with its saved recovery code; otherwise a neighbour adds a new apartment for them and the old locked one can be archived. | "If you saved your recovery code, you can use it in Settings to set a new PIN. Otherwise, ask a neighbour to add a new apartment for you in the settings — your old locked apartment can be archived there." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K229 | The calendar is a web app synchronised in real time between the neighbours' phones, with no app installation. | "in Echtzeit synchronisiert, keine App-Installation nötig." | WashWash | [Q001](<https://washwash.app/en>) | 2026-12-25 |
| K230 | In SDK 53 and later, Expo Go does not support push notifications; a development build is needed to test push. | "In SDK 53 and later, Expo Go does not support push notifications functionality, so to test push you should use a development build." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K231 | Revoking the iOS push key of the app makes notifications fail to be delivered; the fix is to add a new push key with 'eas credentials'. | "revoking the push key associated with your app results in your notifications failing to be delivered. To fix that, add a new push key with \`eas credentials" | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K232 | Notifications that work in development but not in release mode point to misconfigured or missing credentials in the production app. | "Notifications work in development, but not in release mode This indicates that you have either misconfigured your credentials or didn't configure them at all in your production app." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K233 | The iOS error 'No valid aps-environment entitlement string found' means no push notification key is set up for the iOS project. | "No valid aps-environment entitlement string found error for iOS This error occurs if you haven't set up a push notification key for your iOS project." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K234 | The Android notification icon shows as a gray or white square if the image is wrong; it must be all white with a transparent background. | "The image should be all white with a transparent background (this is required and enforced by Google, not Expo)." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K235 | If a user uninstalls the app, Expo's servers return a 'DeviceNotRegistered' error and sending to that token should stop. | "if one of your users uninstalls the app, you'll receive a \`DeviceNotRegistered\` error back from Expo's servers. This means you should stop sending notifications to this token." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K236 | expo-secure-store stores key-value pairs locally on the device, encrypted, and is included in Expo Go (Android, iOS, tvOS). | "Android, iOS, tvOS, Included in Expo Go \`expo-secure-store\` provides a way to encrypt and securely store key-value pairs locally on the device." | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K237 | SecureStore is built to keep data across app restarts and updates, but should not be the only source of truth for irreplaceable data. | "expo-secure-store\` is designed to provide a persistent data storage solution across app restarts and updates. However, it is important not to rely on it as a single source of truth" | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K238 | Large values can be rejected by the platform: some iOS releases refused values above roughly 2048 bytes. Expo itself enforces no limit, so native errors have to be handled. | "Historically, some iOS releases refused values above roughly 2048 bytes. Expo does not enforce a limit, so make sure to handle native errors" | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K239 | On Android, data saved with expo-secure-store is not preserved when the app is uninstalled. | "Data saved using \`expo-secure-store\` \*\*will not be preserved upon app uninstallation\*\*." | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K240 | On iOS, data saved with expo-secure-store persists across uninstall and reinstall with the same bundle ID; this is not guaranteed and must not be relied on. | "will persist across app uninstallations\*\* if the app is reinstalled with the same bundle ID. This is due to how the iOS Keychain manages stored credentials. Keep in mind that this is not guaranteed" | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K241 | The library is installed with 'npx expo install expo-secure-store'. | "npx expo install expo-secure-store" | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K242 | getItemAsync resolves with the stored value, or with null when there is no entry for the key or the key has been invalidated; it rejects if reading fails. | "It resolves with \`null\` if there is no entry for the given key or if the key has been invalidated. It rejects if an error occurs while retrieving the value." | - | [Q057](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) | 2026-12-25 |
| K243 | Expo offers a \`DateTimePicker\` component from '@expo/ui/datetimepicker' whose API is compatible with \`@react-native-community/datetimepicker\`. | "A date and time picker compatible with @react-native-community/datetimepicker." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K244 | The picker uses Jetpack Compose on Android (Material 3 look) and SwiftUI on iOS. | "It uses Jetpack Compose on Android and SwiftUI on iOS, providing a modern Material 3 and SwiftUI appearance by default" | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K245 | It is installed with \`npx expo install @expo/ui\`; in an existing React Native app the \`expo\` package must also be installed. | "-\`\`npx expo install @expo/ui" | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K246 | \`minimumDate\` sets the earliest day that can be selected. | "minimumDate\` Android iOS The earliest selectable date." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K247 | \`maximumDate\` sets the latest day that can be selected. | "maximumDate\` Android iOS The latest selectable date." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K248 | On Android, presentation="dialog" (the default) shows the picker as a modal dialog that opens when mounted; the app unmounts it on \`onValueChange\` or \`onDismiss\`. | "On Android, you can use \`presentation="dialog"\` to show the picker as a modal dialog. The dialog opens when the component mounts. Unmount it in response to \`onValueChange\` or \`onDismiss\`." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K249 | On iOS the presentation prop is ignored and the picker is always shown inline in the screen. | "On iOS, this prop is ignored and the picker always renders inline." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K250 | The \`display\` styles are 'default' or 'spinner' on Android, where 'spinner' shows a text input instead of a scroll wheel; iOS supports 'default', 'spinner', 'compact' and 'inline'. | "Android supports \`'default' \| 'spinner'\` — \`'spinner'\` shows a text input rather than a scroll wheel (Material 3 does not have a wheel-style picker). iOS supports \`'default' \| 'spinner' \| 'compact' \| 'inline'\`." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K251 | The \`disabled\` prop, which disables the whole picker, is listed for iOS only. | "disabled\` iOS Optional • Type: \`boolean\` Whether the picker is disabled." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K252 | A washing machine fault Samsung names "Water drainage issue" (code 5C, 5E); the steps include draining excess water from the drum and cleaning the drain pump filter. | "5C, 5E Water drainage issue - Use the emergency hose to drain excess water from the drum. - Clean the drain pump filter." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K253 | Door faults are listed as "Door issues": check that the door is fully closed and nothing is trapped in it. | "dC, DC, DC1, dE, dE1 \| Door issues \| - Check that the door is fully closed and that nothing is trapped in the door." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K254 | A heating fault is named "Water heater not functioning" and needs the service centre. | "E5, E6 Water heater not functioning - Please contact the Samsung Service Centre." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K255 | A "Water supply issue" (no or too little water) is checked by opening the tap fully and making sure water is flowing. | "4C, 4E \| Water supply issue \| - Make sure that the water tap is opened fully and water is flowing." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K256 | When the load is unbalanced the machine stops the spin for safety; this is not a fault. | "The load in the drum is unbalanced \| - This is not a fault. The appliance has detected an unbalanced load and has stopped the spin for safety reasons." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K257 | Too much foam is a named fault (code Sud). | "Sud \| Too much foam is detected" | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K258 | An "Overflow error" can come from too much washing powder or liquid. | "E3 \| Overflow error \| - Too much washing powder/liquid may have been added." | - | [Q059](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) | 2025-02-19 |
| K259 | In this house the laundry room may be used Monday to Saturday between 08.00 and 20.00. | "You are free to use the laundry room Monday through Saturday between 08.00 and 20.00 o’clock." | - | [Q060](<https://uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-room.pdf>) | 2016-12-06 |
| K260 | Use of the laundry room is forbidden on Sundays, on public holidays and between 20.00 and 08.00; the holidays are not named one by one. | "Use of the laundry room is forbidden on Sundays, public holidays and between 20.00 and 08.00 o’clock." | - | [Q060](<https://uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-room.pdf>) | 2016-12-06 |
| K261 | Each housing unit may use the laundry room up to 2 time-units per week, altogether 3 hours per week. | "Every housing unit is free to use the laundry room up to 2 time-units per week; altogether 3 hours per week." | - | [Q060](<https://uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-room.pdf>) | 2016-12-06 |
| K262 | The person using the laundry room is its sole user for the whole time slot, even when not using all the equipment or the whole time. | "The user of the laundry room is the sole user, regardless of whether he/she is using all the equipment or not. This includes if they are not actively using the whole time slot." | - | [Q060](<https://uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-room.pdf>) | 2016-12-06 |
| K263 | On Android 13 the system's permission prompt for notifications does not appear until at least one notification channel is created; \`setNotificationChannelAsync\` must be called before the push token is fetched. | "On Android 13, app users must opt-in to receive notifications via a permissions prompt automatically triggered by the operating system. This prompt will not appear until at least one notification channel is created. The \`setNotificationChannelAsync\` must be called before \`getDevicePushTokenAsync" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K264 | On iOS the app should read the permission from the \`ios.status\` field rather than the root \`status\` field. | "On iOS, permissions for sending notifications are a little more granular than they are on Android. This is why you should rely on the \`NotificationPermissionsStatus\`'s \`ios.status\` field, instead of the root \`status\` field." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K265 | \`getExpoPushTokenAsync\` needs the project ID; without it in the app config or options it rejects with \`ERR_NOTIFICATIONS_NO_EXPERIENCE_ID\`. | "If the app config has no project ID and options.projectId is not set, this method rejects with the ERR_NOTIFICATIONS_NO_EXPERIENCE_ID error." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K266 | For Expo's backend to send notifications to the app, the app must provide it with push notification keys (credentials). | "For Expo's backend to be able to send notifications to your app, you will need to provide it with push notification keys." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K267 | Fetching the Expo push token fails offline or on network timeout; the app should catch the error and retry once the device is online. | "It can get rejected in cases where the request itself fails (for example, due to the device being offline, experiencing a network timeout, or other HTTPS request failures)." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K268 | Push notifications work on physical devices, Android emulators with Google Play services, and iOS simulators on Xcode 14 or later (macOS 13+, iOS 16+). | "Push notifications work on physical devices, Android emulators with Google Play services, and iOS simulators on Xcode 14 or later (macOS 13+, iOS 16+)." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K269 | The notification settings that cannot be set at runtime are configured through the \`expo-notifications\` config plugin and require building a new app binary. | "The plugin allows you to configure the following properties that cannot be set at runtime and require building a new app binary to take effect:" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K270 | In Android development builds, launching the app from a push notification may show a faulty splash screen about 70% of the time; release builds are not affected. | "When launching the app from a push notification in Android development builds, the splash screen may fail to display correctly about 70% of the time." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K271 | From Android 12 an exact-time scheduled notification needs the SCHEDULE_EXACT_ALARM permission, which Android 14 and later deny by default for newly installed apps. | "Starting from Android 12 (API level 31), to schedule a notification that triggers at an exact time, you need to add to AndroidManifest.xml. Read more about the exact alarm permission. Android 14 (API level 34) and later deny it by default" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K272 | Without the exact alarm permission, scheduled notifications on Android arrive at an approximate time. | "Without this permission, scheduled notifications arrive at an approximate time" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K273 | The push token can change while the app runs; the old one then stops working, so a listener should register the new token with the backend right away. | "When a token is rolled, the old one becomes invalid and sending notifications to it will fail. A push token listener will let you handle this situation gracefully by registering the new token with your backend right away." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K274 | A tapped notification can open a screen: the app reads a url from the notification data and pushes that route. | "const url = notification.request.content.data?.url; if (typeof url === 'string') { router.push(url);" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K275 | 'My Bookings' can also be opened from the 'Account' menu in the navigation bar at the bottom of the app. | "Account\*\* - Logged in, opens the account menu: \*\*My Account\*\*, \*\*Notifications\*\*, \*\*My Family\*\*, \*\*My Guests\*\*, \*\*My Bookings" | CourtReserve | [Q063](<http://help.courtreserve.com/en/articles/10605640-overview-courtreserve-app-navigation-footer>) | 2026-11-19 |
| K276 | The 'My Clubs' screen has a 'Bookings' tab that shows every reservation, lesson and registration across the player's clubs. | "Bookings\*\*, showing every reservation, lesson, and registration across those clubs." | CourtReserve | [Q063](<http://help.courtreserve.com/en/articles/10605640-overview-courtreserve-app-navigation-footer>) | 2026-11-19 |
| K277 | In one house each flat got one 5-hour slot per week (before that one full day every 3 weeks, which people complained about), and no laundry was allowed on Sunday. | "it used to be 1 full day every 3 weeks and then enough complained that it was ridiculous to only be able to do laundry every 3 weeks so then we each got 1x 5 hour slot per week - no Sunday laundry allowed" | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K278 | One house rule allowed reserving at most 2 weeks in advance; a neighbour still took the book in January and reserved every Wednesday of the year. | "Rule was you could only reserve up to 2 weeks in advance. Neighbour took the book in January and reserved every Wednesday of the year." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K279 | Against a neighbour who over-books, a limit set by the management of 1 day per week is named, with complaints to the agency each time it is broken. | "If there is a limit (set by the regie) of 1 day per week, just take a picture of the neighbours over-booking and complain to the agency." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K280 | A proposed rule: only one day per week may be booked, and if more are booked only the first is valid and the others are free. | "You just put a sign next to the calendar stating only one day can be booked per week and if more than one is booked then only the first day is valid and all subsequent days are free." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K281 | In one building a slot not used 10 minutes after its start counts as free and others wash. | "Our laundry rooms remain open 24/7, so when someone after 10 minutes hasn't used their slot we just go ahead and wash." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K282 | People cross out the name of an over-booker who is not using the machines on the paper calendar, write their own and wash. | "I would just put my wash in when the person overbooked and isn’t using the machines. I would cross the person’s name out, write mine in and wash." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K283 | On one paper plan names were penciled in for the whole year; a person could delete their name and someone else could take the slot. | "Our names were penciled onto the paper for the whole year and there was a pencil/eraser attached. We could delete our name and someone could take that slot." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K284 | In a smaller building every unit gets a full day, and someone who is done puts up a sign that the room is free for the rest of the day. | "My current building is smaller and every unit gets a full day. If you are done for the day, you put the sign up that it is free the rest of the day." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K285 | A fixed slot every week is criticised as completely dysfunctional for anyone without a consistent work schedule. | "Fair but completely dysfunctional for anyone that doesn’t work a consistent schedule." | - | [Q065](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) | 2026-02-15 |
| K286 | The cancellation reason is added to the email each player receives when a court booking is canceled, if this feature is enabled. | "CourtReserve adds the reason to the email notification that each player receives when a court booking is canceled (if the system user enables this feature)." | CourtReserve | [Q067](<http://help.courtreserve.com/en/articles/8258556-issue-refunds-for-closures>) | 2026-10-19 |
| K287 | After the cancellation the booking is removed from the Affected Bookings table of the closure. | "CourtReserve returns to the Affected Bookings table and removes the canceled court booking." | CourtReserve | [Q067](<http://help.courtreserve.com/en/articles/8258556-issue-refunds-for-closures>) | 2026-10-19 |
| K288 | To work on the reservations hit by an existing closure, the admin clicks 'Closures' at the top right of the admin panel and then 'Edit' on that closure. | "Click the Closures button at the top-right of the admin panel. ​ 3. Locate the closure with the affected reservations and click Edit." | CourtReserve | [Q067](<http://help.courtreserve.com/en/articles/8258556-issue-refunds-for-closures>) | 2026-10-19 |
| K289 | To cancel: click 'MY PROFILE' at the top right, find the upcoming reservation by date and time and click 'DETAILS', click the red 'CANCEL RESERVATION' button at the upper left, then click 'CANCEL RESERVATION' again. | "1\. Click MY PROFILE at the top-right portion of your screen. 2. Find date & time of upcoming reservation you wish to cancel. Click DETAILS button on the right. 3. Click red CANCEL RESERVATION button in upper left. 4. Click CANCEL RESERVATION." | CourtReserve | [Q069](<https://maplewoodnj.gov/government/community-services/recreation/court-reserve>) | 2026-12-25 |
| K290 | To book a time, you choose the date with the arrows or the date at the top left of the page, then click the 'RESERVE' button at that time slot. | "3\. Choose date by using the arrows (top left) or by clicking the date at the top-left portion of the page. 4. Choose by clicking the RESERVE button at that time slot." | CourtReserve | [Q069](<https://maplewoodnj.gov/government/community-services/recreation/court-reserve>) | 2026-12-25 |
| K291 | Wash Flow's page shows 'Scan for Android' and 'Scan for iOS' to get the app. | "Scan for Android Scan for iOS" | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K292 | In Wash Flow the property manager shares the access code with tenants, who then register themselves and book. | "create the property, add the machines and share the access code with your tenants. They then register themselves and can start booking right away." | Wash Flow | [Q009](<https://washflow.ch/landing/en>) | 2026-12-25 |
| K293 | In CrewTalk (a crew team app), every invite code makes a deep link crewtalk://join/{hubId}/{code} shared by SMS or email; tapped on a phone with the app installed, the app opens and the join flow begins. | "crewtalk://join/{hubId}/{code}\` When tapped on a mobile device with CrewTalk installed: 1. The app opens automatically 2. The hub ID and code are extracted from the URL 3. The join flow begins" | - | [Q044](<https://crewtalk.app/support/invite-codes-and-qr>) | 2026-12-25 |
| K294 | In CrewTalk the QR code holds the same custom-scheme deep link, so it only works if the app is already installed; it does not bring people to the store. | "Any QR scanner can read it, but it requires the CrewTalk app to be installed to process the deep link." | - | [Q044](<https://crewtalk.app/support/invite-codes-and-qr>) | 2026-12-25 |
| K295 | Expo push accepts the priorities 'default', 'high' and 'normal'; an omitted priority is treated exactly as 'default', which maps to the default priority of Apple and Google. | "(priority omitted): treated exactly as if \`default\` were specified" | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K296 | Setting the priority to 'high' gives a notification the greatest likelihood that Android will display it. | "Setting the priority to \`high\` gives your notification the greatest likelihood that Android will display the notification." | - | [Q056](<https://docs.expo.dev/push-notifications/faq>) | 2026-11-02 |
| K297 | The @expo/ui DateTimePicker does not support the firstDayOfWeek prop (nor minuteInterval, textColor, title and some others). | "minuteInterval\`, \`textColor\`, \`firstDayOfWeek\`, \`neutralButton\`, \`onNeutralButtonPress\`, \`fullscreen\`, \`title\` and \`startOnYearSelection\` props are not supported." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K298 | The @expo/ui DateTimePicker's 'locale' prop, a locale identifier such as 'en_US' or 'fr_FR', exists on iOS only. | "locale\` iOS Optional • Type: \`string\` Locale identifier (e.g. 'en_US', 'fr_FR') for the picker display." | - | [Q058](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) | 2026-04-30 |
| K299 | Until the app sets a handler with setNotificationHandler, or when it does not answer in time, a notification is shown with banner, notification-list entry, sound and badge. | "Until the app sets a handler, and when the handler it sets does not respond in time, the notification is shown with a banner, in the notification list, with a sound, and with the badge from the notification." | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K300 | What shows for an incoming notification is set in setNotificationHandler's handleNotification by returning shouldShowBanner, shouldShowList, shouldPlaySound and shouldSetBadge. | "Notifications.setNotificationHandler({ handleNotification: async () =\> ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false, }), });" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K301 | The text of a received notification is read from notification.request.content.title and notification.request.content.body. | "Title: {notification && notification.request.content.title} \</Text\> \<Text\>Body: {notification && notification.request.content.body}" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K302 | The docs' Android channel examples use importance Notifications.AndroidImportance.MAX for the permission channel and HIGH for a channel with a custom sound. | "importance: Notifications.AndroidImportance.HIGH, sound: 'email_sound.wav'," | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K303 | A channel's settings decide the sound and look of all its Android notifications, and users can change these settings afterwards. | "For each channel, you can set the visual and auditory behavior that is applied to all notifications in that channel. Then, users can change these settings" | - | [Q061](<https://docs.expo.dev/versions/latest/sdk/notifications>) | 2026-12-25 |
| K304 | React Native: set accessible={false} on a wrapper when its child controls need their own focus, and keep each child action accessible. | "Set \`accessible={false}\` on a wrapper when its child controls need independent focus, and keep each child action accessible." | - | [Q082](<https://whatworks.dev/t/react-native-expo-make-app-accessible-screen-readers-dynamic-type>) | 2026-12-25 |
| K305 | React Native: use accessible={true} on a container only when its contents represent one logical element. | "Use \`accessible={true}\` on a container only when its contents represent one logical element." | - | [Q082](<https://whatworks.dev/t/react-native-expo-make-app-accessible-screen-readers-dynamic-type>) | 2026-12-25 |
| K306 | VoiceOver does not allow nested accessibility elements in the same way as ordinary layout nesting. | "VoiceOver does not allow nested accessibility elements in the same way as ordinary layout nesting." | - | [Q082](<https://whatworks.dev/t/react-native-expo-make-app-accessible-screen-readers-dynamic-type>) | 2026-12-25 |
| K307 | Grouping behaviour must be checked separately on iOS and Android by swiping through the row, since a result on one platform does not establish the other's. | "Check: swipe through the row separately on iOS and Android, confirm every independent action receives focus, and activate each one. A result on one platform does not establish the other platform's grouping behaviour." | - | [Q082](<https://whatworks.dev/t/react-native-expo-make-app-accessible-screen-readers-dynamic-type>) | 2026-12-25 |
| K308 | A booking page shows a sideways-scrolling strip of the next 14 days, each with availability dots and a label such as "6 left", "Full" or "Closed". | "a day from a sideways-scrolling strip of the next 14 days, each with availability dots and a label such as "6 left", "Full" or "Closed"." | - | [Q071](<https://codecrew.co.za/assets/booking-slot-picker>) | 2026-11-01 |
| K309 | Apple: on smaller screens an action sheet slides up from the bottom; on larger screens it appears as a popover. | "On smaller screens, an action sheet slides up from the bottom of the screen. On larger screens, an action sheet appears all at once as a popover." | - | [Q073](<https://developer.apple.com/design/human-interface-guidelines/ios/views/action-sheets>) | 2026-12-25 |
| K310 | Apple: use an action sheet to ask for confirmation before a possibly destructive operation. | "Use an action sheet to let people initiate tasks, or to request confirmation before performing a potentially destructive operation." | - | [Q073](<https://developer.apple.com/design/human-interface-guidelines/ios/views/action-sheets>) | 2026-12-25 |
| K311 | Apple: in an action sheet, destructive choices are shown in red and stand at the top. | "Use red for buttons that perform destructive or dangerous actions, and display these buttons at the top of an action sheet." | - | [Q073](<https://developer.apple.com/design/human-interface-guidelines/ios/views/action-sheets>) | 2026-12-25 |
| K312 | Apple: the Cancel button of an action sheet always stands at the bottom of the screen. | "Cancel buttons should always be included in action sheets at the bottom of the screen." | - | [Q073](<https://developer.apple.com/design/human-interface-guidelines/ios/views/action-sheets>) | 2026-12-25 |
| K313 | Apple's guidelines: on iOS and iPadOS the switch style is used only in a list row, without its own label, because the row gives the context. | "Use the switch toggle style only in a list row.\*\* You don’t need to supply a label in this situation because the content in the row provides the context for the state the switch controls." | - | [Q074](<https://developers.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) | 2026-12-25 |
| K314 | Apple's guidelines: the checkbox toggle style is supported only on macOS; iOS, iPadOS and watchOS support the switch style. | "iOS, iPadOS, macOS, and watchOS support the switch toggle style, whereas only macOS supports the checkbox style." | - | [Q074](<https://developers.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) | 2026-12-25 |
| K315 | Apple's guidelines: outside of a list on iOS, use a button that behaves like a toggle, not a switch. | "Outside of a list, use a button that behaves like a toggle, not a switch." | - | [Q074](<https://developers.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) | 2026-12-25 |
| K316 | Apple's guidelines: the iOS switch is green by default; an accent color may be used instead if it contrasts enough with the off appearance. | "The default green color tends to work well in most cases, but you might want to use your app’s accent color instead. Be sure to use a color that provides enough contrast with the uncolored appearance" | - | [Q074](<https://developers.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) | 2026-12-25 |
| K317 | iOS: the first authorization request makes the system ask the person to allow or deny and records the answer; later requests do not prompt. | "The first time your app makes this authorization request, the system prompts the person to grant or deny the request and records that response. Subsequent authorization requests don’t prompt the person." | - | [Q075](<https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications>) | 2026-12-25 |
| K318 | Apple: ask for notification permission in a context that shows why, for example in a task app after the person schedules a first task, not at first launch. | "In a task-tracking app that sends reminder notifications, you might make the request after the person schedules a first task. Sending the request in context provides a better experience than automatically requesting authorization on first launch" | - | [Q075](<https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications>) | 2026-12-25 |
| K319 | iOS: with the 'provisional' option the app gets authorization without a prompt; the notifications arrive quietly, with no sound or banner and not on the lock screen, only in the notification history. | "The system delivers provisional notifications quietly — they don’t interrupt the person with a sound or banner, or appear on the lock screen. Instead, they only appear in the notification center’s history." | - | [Q075](<https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications>) | 2026-12-25 |
| K320 | iOS: provisional notifications carry buttons that let the person keep or turn off the notification. | "These notifications also include buttons that prompt the person to keep or turn off the notification." | - | [Q075](<https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications>) | 2026-12-25 |
| K321 | Android: when a device is upgraded to Android 13 or higher, eligible apps are pre-granted the permission and their users see no runtime prompt. | "the system automatically pre-grants the permission to all eligible apps when the user upgrades their device to Android 13 or higher. In other words, these apps can continue to send notifications to users, and users don't see a runtime permission prompt." | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K322 | Android: if the user picks 'don't allow', the app cannot send notifications (all channels are blocked, apart from exemptions). | "If the user selects the \*\*don't allow\*\* option, your app can't send notifications unless it qualifies for an exemption. All notification channels are blocked, except for a few specific roles." | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K323 | Android's recommended flow shows an own screen titled 'Get notified!' with the button 'I'm in' before the system dialog; that middle screen is needed only if shouldShowRequestPermissionRationale() returns true. | "Unless shouldShowRequestPermissionRationale() returns true, your app doesn't need to display the middle screen—the one that has the title text "Get notified!"." | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K324 | Android advises asking for the notification permission from a user action, e.g. after a tap on an alert bell button or after submitting an order, or for instance only at the third or fourth launch. | "you might wait until the third or fourth time the user launches your app." | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K325 | Android 13 or higher, app targeting it: the app decides when the permission dialog appears and should use this to explain why it needs the permission. With a target of 12L or lower the system shows it at first activity start after a channel exists. | "If your app targets 12L (API level 32) or lower, the system shows the permission dialog the first time your app starts an activity after you create a \[notification channel" | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K326 | Android: before sending, an app should check with areNotificationsEnabled() whether the user has notifications switched on. | "Before your app sends a notification, confirm whether the user has enabled notifications for your app. To do so, call areNotificationsEnabled()." | - | [Q076](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) | 2026-12-25 |
| K327 | Android shows an action button in the keyboard's bottom corner, by default 'Next' or 'Done'; with 'textMultiLine' it is a carriage return instead. | "By default, the system uses this button for either a \*\*Next\*\* or \*\*Done\*\* action unless your text field supports multi-line text—such as with \`android:inputType="textMultiLine"\`—in which case the action button is a carriage return." | - | [Q077](<https://developer.android.com/develop/ui/views/touch-and-input/keyboard-input/style>) | 2026-12-25 |
| K328 | Web code-field library: with six separate inputs a screen reader meets six unlabelled text fields and re-announces a new control mid-word; the user does not know how many characters are left. | "With six inputs, a screen reader encounters six separate unlabelled text fields. Focus jumps between them programmatically after every keystroke, so the reader re-announces a new control mid-word, the user has no idea how many characters are left" | - | [Q078](<https://input-otp.rodz.dev/docs/accessibility>) | 2026-12-25 |
| K329 | Web code-field library: with one real input under the drawn boxes, the screen reader meets one control with one accessible name, one value and one caret; left and right arrows read out the characters and select-all reads the whole code. | "With one input there is one control, one accessible name, one value and one caret. ← and → read out the characters. Select-all reads the whole code." | - | [Q078](<https://input-otp.rodz.dev/docs/accessibility>) | 2026-12-25 |
| K330 | Web code-field library: the one field must be labelled (a visible label, or aria-label such as "Verification code"), otherwise it is announced as "edit text". | "The one thing you must do. An unlabelled field is announced as "edit text" with no indication of what it wants." | - | [Q078](<https://input-otp.rodz.dev/docs/accessibility>) | 2026-12-25 |
| K331 | Web code-field library: the drawn boxes must get no role, label or tabIndex; they are decoration and the input is the control, otherwise phantom controls appear. | "The slots are presentational; the input is the control. Giving a slot a role, a label or a \`tabIndex\` creates phantom controls" | - | [Q078](<https://input-otp.rodz.dev/docs/accessibility>) | 2026-12-25 |
| K332 | Web code-field library: the hint should say how long the code is and where it came from, and aria-describedby should point at both hint and error. | "Say how long the code is and where it came from. Point \`aria-describedby\` at both the hint and the error" | - | [Q078](<https://input-otp.rodz.dev/docs/accessibility>) | 2026-12-25 |
| K333 | For codes (answer on a programming Q&A site): characters that look alike form the groups O/0/Q/D, I/L/1, B/8, Z/2, S/5, 7/T and U/V/Y. | "{ \*\*O\*\*, \*\*0\*\*, \*\*Q\*\*, \*\*D\*\* } - { \*\*I\*\*, \*\*L\*\*, \*\*1\*\* } - { \*\*B\*\*, \*\*8\*\* } - { \*\*Z\*\*, \*\*2\*\* } - { \*\*S\*\*, \*\*5\*\* } - { \*\*7\*\*, \*\*T\*\* } - { \*\*U\*\*, \*\*V\*\*, \*\*Y\*\* }" | - | [Q079](<https://softwareengineering.stackexchange.com/questions/141458/visually-and-audibly-unambiguous-subset-of-the-latin-alphabet/141664>) | 2012-03-25 |
| K334 | Same Q&A answer: the letters P, B, V, D, T and E sound alike when their English names are read aloud. | "{ \*\*P\*\* \[pi:\], \*\*B\*\* \[bi:\], \*\*V\*\* \[vi:\], \*\*D\*\* \[di:\], \*\*T\*\* \[ti:\], \*\*E\*\* \[ʔi:\] }" | - | [Q079](<https://softwareengineering.stackexchange.com/questions/141458/visually-and-audibly-unambiguous-subset-of-the-latin-alphabet/141664>) | 2012-03-25 |
| K335 | Same Q&A answer: M and N sound alike, and S, F and X sound alike, when read aloud in English. | "{ \*\*M\*\* \[ɛm\], \*\*N\*\* \[ɛn\] } = \[ɛ\] + nasal - { \*\*S\*\* \[ɛs\], \*\*F\*\* \[ɛf\], \*\*X\*\* \[ɛks\] }" | - | [Q079](<https://softwareengineering.stackexchange.com/questions/141458/visually-and-audibly-unambiguous-subset-of-the-latin-alphabet/141664>) | 2012-03-25 |
| K336 | In the UAE government design system's web textarea, setting a maximum length turns on both the hard limit and a live counter below the field. | "Set \`maxlength\` to an integer to enable both the native character limit and a live counter rendered below the field." | - | [Q080](<https://designsystem.gov.ae/docs/components/textarea>) | 2026-11-11 |
| K337 | Its visible counter shows used and maximum, for example '11 / 20'. | "The visible "11 / 20" count is hidden from assistive technology" | - | [Q080](<https://designsystem.gov.ae/docs/components/textarea>) | 2026-11-11 |
| K338 | Typing stops at the limit; the over-limit style of the counter only appears when a longer value is set by code. | "ordinary typing can never exceed it, since the native \`maxlength\` attribute blocks further input at the browser level." | - | [Q080](<https://designsystem.gov.ae/docs/components/textarea>) | 2026-11-11 |
| K339 | The field can be set to grow with its content as the user types ('auto' resize), without a drag handle; the design system recommends this for short, conversational fields. | "Use \`resize="auto"\` for short, conversational fields; keep manual \`resize="vertical"\` for longer-form content" | - | [Q080](<https://designsystem.gov.ae/docs/components/textarea>) | 2026-11-11 |
| K340 | Screen readers get the remaining count in words, such as '9 characters remaining', announced about a second after typing pauses rather than on every keystroke. | "the field's description includes the remaining count in words ("9 characters remaining"), and a polite status announces it about a second after typing pauses, rather than on every keystroke." | - | [Q080](<https://designsystem.gov.ae/docs/components/textarea>) | 2026-11-11 |
| K341 | In a video library app, a message asks 'Sign out?' first, with the answers 'Sign out' or 'Cancel' to stay signed in. | "A message asks \*\*Sign out?\*\* first: choose \*\*Sign out\*\*, or \*\*Cancel\*\* to stay signed in." | - | [Q081](<https://spekto.app/help/sign-out>) | 2026-12-12 |
| K342 | In a video library app with unsynced changes, the message asks 'Sign out now?' instead and says how many changes would be lost. | "If some changes haven't reached the cloud yet, the message asks \*\*Sign out now?\*\* instead and says how many would be lost." | - | [Q081](<https://spekto.app/help/sign-out>) | 2026-12-12 |
| K343 | In that case the answer that removes the unsynced changes from the device for good is labelled 'Sign out anyway'. | "Sign out anyway\*\* removes them from this device for good." | - | [Q081](<https://spekto.app/help/sign-out>) | 2026-12-12 |
| K344 | DashX push SDK (iOS, Android, React Native): if the user is offline when unsubscribe() is called, the device token will still be unregistered, but the contact status on the DashX server may not reflect it correctly. | "If your user is offline, note that the device token will be unregistered, but the contact status may not reflect correctly on DashX." | - | [Q083](<https://docs.dashx.com/apps/messaging/device-management>) | 2026-12-25 |
| K345 | DashX push SDK: on logout one calls reset(), which implicitly calls unsubscribe(), so that no more push messages go to the device. | "you can just call \`reset()\` which implicitly calls \`unsubscribe()\`. This ensures that you do \*\*NOT\*\* continue sending push notifications to a device once the user has logged out" | - | [Q083](<https://docs.dashx.com/apps/messaging/device-management>) | 2026-12-25 |
| K346 | Push SDK docs (Herald): before the system prompt show your own short screen or sheet saying what you will send and how often, with buttons for yes and not now; show the system prompt only after yes. | "Explain first, in your own UI.\*\* Show a short screen or sheet that says what you will send and how often, with buttons for yes and not now. Show the system prompt only after yes." | - | [Q084](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) | 2026-11-11 |
| K347 | Saying 'not now' to the app's own screen costs nothing, while a refusal of the system prompt is hard to undo. | "Saying not now to your screen costs nothing; refusing the system prompt is hard to undo." | - | [Q084](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) | 2026-11-11 |
| K348 | Push SDK docs: ask after the user has seen the value, e.g. after the first completed workout, with a line like "Want a reminder before tomorrow's session?" (a fitness app); a prompt at first launch is easy to refuse. | "Ask after the user sees the value.\*\* For Lumen, that is after the first \`workout_completed\`, with a line like "Want a reminder before tomorrow's session?". A prompt at first launch, before the user knows the app, is easy to refuse." | - | [Q084](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) | 2026-11-11 |
| K349 | iOS shows the system notification prompt once; later calls return the earlier answer without a prompt. | "iOS shows the system prompt once. Later calls return the user's earlier answer without a prompt." | - | [Q084](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) | 2026-11-11 |
| K350 | On Android 12 and earlier notifications are allowed by default and there is no prompt; Android 13 (API level 33) added the POST_NOTIFICATIONS runtime permission. | "Android 13 (API level 33) added the \`POST_NOTIFICATIONS\` runtime permission. \`herald-core\` declares it in its manifest, so you do not add it yourself. On Android 12 and earlier, notifications are allowed by default and there is no prompt." | - | [Q084](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) | 2026-11-11 |
| K351 | Recipe app CookEase: a version too old to work shows a full screen 'Update required' with the text 'This version of CookEase is no longer supported. Please update to keep cooking.' | "A full screen that says Update required and This version of CookEase is no longer supported. Please update to keep cooking." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K352 | Recipe app CookEase: on the Update required screen one taps 'Update CookEase', installs the new version from the App Store or Google Play and opens the app again. | "Update required means your version is too old to keep working. Tap Update CookEase and install the new version from the App Store or Google Play." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K353 | Recipe app CookEase: tapping 'Update' or 'Update CookEase' in the message opens the App Store on CookEase's page, where one taps 'Update'. | "Tap Update or Update CookEase. The App Store opens on CookEase. Tap \*\*Update\*\*." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K354 | Recipe app CookEase: while the app is blocked by the update screen, the old content (recipes) can still be seen only on the website, cookeaseapp.com. | "Until then you can still see your recipes on the website at cookeaseapp.com." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K355 | Recipe app CookEase: for a new version that is not forced, a sheet says 'Update available' and 'A new version of CookEase is ready with improvements and fixes.', with 'Update' (to the store) and 'Not now'. | "A sheet that says Update available and A new version of CookEase is ready with improvements and fixes. Tap Update to go to the store, or Not now to keep cooking." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K356 | Recipe app CookEase: the optional update sheet appears once per new version; after 'Not now' it stays quiet until the next version. | "It appears once per new version: after Not now, CookEase stays quiet until the next one comes out." | - | [Q085](<https://cookeaseapp.com/help/article/update-the-app>) | 2026-11-09 |
| K357 | Expo push messages have the field 'ttl': the number of seconds the message may be kept for redelivery if not yet delivered; when omitted, each provider's default is used, stated as 4 weeks. | "Time to Live: the number of seconds for which the message may be kept around for redelivery if it hasn't been delivered yet. Omit this field to use each provider's own default - 4 weeks." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K358 | Expo push messages also accept 'expiration', a Unix-epoch timestamp when the message expires, with the same effect as 'ttl'. | "Timestamp since the Unix epoch specifying when the message expires. Same effect as \`ttl" | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K359 | Expo's push priority is 'default', 'normal' or 'high'; 'default' or leaving it out means 'normal' on Android and 'high' on iOS. | "Specify \`default\` or omit this field to use the default priority on each platform ("normal" on Android and "high" on iOS)." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K360 | On Android, normal-priority messages open no network connection on sleeping devices and may be delayed; high-priority messages are more likely to be delivered at once and may wake the device. | "On Android, normal-priority messages won't open network connections on sleeping devices and their delivery may be delayed to conserve the battery. High-priority messages are more likely to be delivered immediately and may wake sleeping devices" | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K361 | A low 'ttl' such as zero can keep normal-priority messages from ever reaching Android devices in doze mode; 'ttl' must be long enough for the device to wake. | "setting TTL to a low value (for example, zero) can prevent normal-priority notifications from ever reaching Android devices that are in doze mode. To guarantee that a notification is delivered, TTL must be long enough for the device to wake from doze mode." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K362 | 'ttl' takes precedence over 'expiration' when both are set. | "This field takes precedence over \`expiration\` when both are specified." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K363 | With 'collapseId', an offline Android device gets only the latest message with that id. | "On Android, this only coalesces messages in transit (if the device is offline, only the latest one with a given collapseId is delivered) and maps to the FCM collapse_key." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K364 | On Android, a message whose 'channelId' names a channel the app has not yet created on the device is not shown. | "If an ID is specified but the corresponding channel does not exist on the device (that has not yet been created by your app), the notification will not be displayed to the user." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K365 | Without a 'channelId' a channel named 'Default' is used, created by Expo if missing; users see it and the app may not be able to fully delete it. | "If left null, a "Default" channel is used, and Expo creates the channel on the device if it does not yet exist. However, use caution, as the "Default" channel is user-facing and you may not be able to fully delete it." | - | [Q086](<https://docs.expo.dev/push-notifications/sending-notifications.md>) | 2026-12-25 |
| K366 | FCM: on Android normal is the default priority; such messages arrive at once when the device is awake, but in Doze delivery may be delayed until the device leaves Doze. | "Normal priority. This is the default priority for data and notification messages. Normal priority messages are delivered immediately when the device is not sleeping. When the device is inDoze mode, delivery may be delayed" | - | [Q087](<https://firebase.google.com/docs/cloud-messaging/android/message-priority.md>) | 2026-12-25 |
| K367 | FCM: high priority messages are attempted to be delivered immediately and may wake a sleeping device. | "High priority.\*\* FCMattempts to deliver high priority messages immediately, allowingFCMto wake a sleeping device when necessary" | - | [Q087](<https://firebase.google.com/docs/cloud-messaging/android/message-priority.md>) | 2026-12-25 |
| K368 | FCM recommends setting most user-visible notifications to high priority so that they arrive promptly despite Doze. | "setting most of your user visible notifications to high priority will ensure they are delivered promptly." | - | [Q087](<https://firebase.google.com/docs/cloud-messaging/android/message-priority.md>) | 2026-12-25 |
| K369 | If the user has turned off the app's notification permission, no notifications are posted and the app's messages get deprioritized. | "If the user has disabled the notification permission for your app, none of your notifications will be posted, as a result, your messages will be deprioritized." | - | [Q087](<https://firebase.google.com/docs/cloud-messaging/android/message-priority.md>) | 2026-12-25 |
| K370 | In Expo SDK 57 and earlier, a push message that arrives while the app is in front is not shown at all by default; to show it, a handler must be set with Notifications.setNotificationHandler. | "In SDK 57 and earlier, a foreground notification is not shown at all by default. To show it, you have to set a handler that asks for it using Notifications.setNotificationHandler." | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K371 | In Expo SDK 58 and later, a message arriving while the app is in front is shown by default: it plays a sound, shows a banner, appears in the notification list and sets the app badge. | "In SDK 58 and later, a notification that arrives while your app is foregrounded is shown by default. It plays a sound, shows a banner, appears in the notification list, and sets the app badge." | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K372 | Expo's handleNotification() callback in Notifications.setNotificationHandler sets shouldPlaySound, shouldSetBadge, shouldShowBanner and shouldShowList. | "use Notifications.setNotificationHandler with the handleNotification() callback to set the following options: shouldPlaySound shouldSetBadge shouldShowBanner shouldShowList" | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K373 | Expo notification handler: in SDK 57 and earlier a handler that does not respond within 3 seconds drops the notification. | "A handler that does not respond within 3 seconds drops the notification." | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K374 | Expo SDK 58 and later: with Notifications.setNotificationHandler(null), Android does not show the notification while the app is in the foreground. | "On Android, the notification is then not shown while your app is in the foreground." | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K375 | Expo's addNotificationReceivedListener receives the notification object while the app is open and in front. | "These listeners allow you to add behavior when notifications are received while your app is open and foregrounded" | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K376 | In Expo, the custom data of a received message is read from notification.request.content.data. | "You can directly access the notification custom data by logging the \`notification.request.content.data\` object" | - | [Q088](<https://docs.expo.dev/push-notifications/receiving-notifications>) | 2026-08-19 |
| K377 | A push service's reference recommends for a text-only message on the iOS lock screen at most 160 characters (130 for rich messages with image). | "(iOS) Lock Screen 160 characters 130 characters" | - | [Q089](<https://braze.com/docs/user_guide/message_building_by_channel/push/best_practices/message_format>) | 2026-12-25 |
| K378 | The same reference recommends 49 characters for a text message on the Android lock screen. | "(Android) Lock Screen 49 characters N/A" | - | [Q089](<https://braze.com/docs/user_guide/message_building_by_channel/push/best_practices/message_format>) | 2026-12-25 |
| K379 | The same reference recommends 80 characters for an iOS banner alert with text only. | "(iOS) Banner Alert 80 characters 65 characters" | - | [Q089](<https://braze.com/docs/user_guide/message_building_by_channel/push/best_practices/message_format>) | 2026-12-25 |
| K380 | ExpoKit's Calendar, a React Native month calendar, runs in Expo Go on iOS and Android without a development build; its package react-native-svg is included in Expo Go. | "Calendar runs in Expo Go on iOS and Android with no development build — its packages (react-native-svg) are all included in Expo Go." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K381 | ExpoKit's Calendar has a prop isDateDisabled, a function (date: Date) =\> boolean, that disables individual days. | "isDateDisabled\` \| \`(date: Date) =\> boolean\` \| — \| Disable individual days (booked, holidays, weekends)." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K382 | In ExpoKit's Calendar, minDate and maxDate set the earliest and latest selectable day and also limit navigation. | "minDate\` \| \`Date\` \| — \| Earliest selectable day; also limits navigation. \| \| \`maxDate\` \| \`Date\` \| — \| Latest selectable day; also limits navigation." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K383 | In ExpoKit's Calendar one changes month by swiping sideways or with the chevrons, and tapping the title opens a month and year grid. | "Swipe sideways or use the chevrons to change month, and tap the title for a month and year grid." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K384 | ExpoKit's Calendar takes weekStartsOn (0 = Sunday, 1 = Monday); the default is 0. | "weekStartsOn\` \| \`0 \\\| 1\` \| \`0\` \| 0 = Sunday, 1 = Monday." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K385 | ExpoKit's Calendar takes a locale prop (BCP 47) for month and weekday names; the default is the device's locale. | "locale\` \| \`string\` \| \`device\` \| BCP 47 locale for month and weekday names." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K386 | ExpoKit's Calendar can show up to three coloured dots under each day, set with markedDates keyed by date as YYYY-MM-DD. | "Up to three coloured dots under each day, keyed by toDateKey(date) (YYYY-MM-DD)." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K387 | ExpoKit's Calendar can fill a whole day with a colour (highlightedDates); the text then switches to a readable colour on top. | "Fills whole days with a colour (birthdays, shifts, people), keyed by toDateKey(date). Text switches to a readable colour on top." | - | [Q090](<https://expokit.in/docs/components/calendar>) | 2026-12-25 |
| K388 | @expo/ui offers a drop-in replacement for @react-native-community/datetimepicker, built with Jetpack Compose on Android and SwiftUI on iOS. | "@expo/ui provides a drop-in replacement\](https://docs.expo.dev/versions/latest/sdk/ui/drop-in-replacements/datetimepicker/) for @react-native-community/datetimepicker, powered by Jetpack Compose on Android and SwiftUI on iOS." | - | [Q091](<https://docs.expo.dev/versions/latest/sdk/date-time-picker>) | 2026-12-25 |
| K389 | The Expo documentation marks @react-native-community/datetimepicker, which gives access to the system date and time picker on Android and iOS, as included in Expo Go. | "A component that provides access to the system UI for date and time selection. Android iOS Included in Expo Go" | - | [Q091](<https://docs.expo.dev/versions/latest/sdk/date-time-picker>) | 2026-12-25 |
| K390 | The system date picker library (@react-native-community/datetimepicker) offers only what the native pickers of iOS and Android offer; a requirement they do not support, the library will not be able to do. | "These native classes offer only limited configuration, while there are dozens of possible options you as a developer may need. It follows that if your requirement is not supported by the backing native views, this library will \*not\* be able to implement your requirement." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K391 | The system date picker takes minimumDate, the minimum date that can be selected. | "Defines the minimum date that can be selected. Note that on Android, this only works for date mode because TimePicker does not support this." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K392 | In the React Native date picker, firstDayOfWeek (which day is shown first in the week) works on Android and Windows only, not on iOS. | "firstDayOfWeek\` (\`optional\`, \`Android and Windows only\`) Indicates which day is shown as the first day of the week." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K393 | On Android the language of the system date picker (names of months and days) is controlled by the system locale. | "On Android, the picker will be controlled by the system locale." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K394 | The iOS-only locale prop of the date picker can force a language, but its use is discouraged because it does not work reliably in all modes (month and day names can be mixed); it is said to work reliably in spinner mode. | "There is also the iOS-only locale prop that can be used to force locale in some cases but its usage is discouraged due to not working robustly in all picker modes (note the mixed month and day names)." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K395 | On iOS the date picker shows localized names when the target language is declared as a supported localization in project.pbxproj. | "iOS will automatically display the correct localized strings as long as the target language is contained in \`project.pbxproj\`." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K396 | The library @react-native-community/datetimepicker is part of Expo Go, though Expo Go may not contain its latest version. | "This module is part of Expo Go - see docs. However, Expo Go may not contain the latest version of the module" | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K397 | The iOS date picker's inline display style affects only iOS 14 and later and otherwise falls back to spinner. | ""inline"\` - Affects only iOS 14 and later. Will fall back to "spinner" if not supported." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K398 | Date pickers show the calendar view by default. | ""default"\` - Recommended. Date pickers will show the calendar view by default, and time pickers will show the clock view by default." | - | [Q092](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) | 2026-12-25 |
| K399 | Raising the AsyncStorage size on Android needs AsyncStorage_db_size_in_MB set in gradle.properties. | "If you need to increase the space, you need to set AsyncStorage_db_size_in_MB = 10 in Gradle.properties" | - | [Q093](<https://github.com/react-native-async-storage/async-storage/issues/427>) | 2020-08-25 |
| K400 | The library expo-network is included in Expo Go and runs on Android, iOS, tvOS and web. | "A library that provides access to the device's network such as its IP address, MAC address, and airplane mode status. Android iOS tvOS Web Included in Expo Go" | - | [Q094](<https://docs.expo.dev/versions/latest/sdk/network>) | 2026-12-25 |
| K401 | expo-network's addNetworkStateListener adds a listener that fires whenever the network state changes. | "Adds a listener that will fire whenever the network state changes." | - | [Q094](<https://docs.expo.dev/versions/latest/sdk/network>) | 2026-12-25 |
| K402 | expo-network has a hook useNetworkState() that returns the current network state, including connectivity and type, and listens for changes until unmounting. | "Returns the current network state of the device. This method initiates a listener for network state changes and cleans up before unmounting." | - | [Q094](<https://docs.expo.dev/versions/latest/sdk/network>) | 2026-12-25 |
| K403 | In expo-network, isConnected only says that there is an active network connection, not that the internet is reachable. | "If there is an active network connection. Note that this does not mean that internet is reachable." | - | [Q094](<https://docs.expo.dev/versions/latest/sdk/network>) | 2026-12-25 |
| K404 | In expo-network, isInternetReachable on iOS is always the same as isConnected. | "On iOS, this value will always be the same as \`isConnected\`." | - | [Q094](<https://docs.expo.dev/versions/latest/sdk/network>) | 2026-12-25 |
| K405 | In the Teamup calendar app, a swipe down or a tap on '▾' opens a date picker; there you swipe to move between months, and tapping a date scrolls there at once. | "Swipe down or tap ▾ to open the date picker.\*\* Swipe to move between months. Tap any date to scroll there immediately." | - | [Q095](<https://calendar.teamup.com/kb/how-to-use-calendar-views-on-teamup-mobile-apps>) | 2023-03-29 |
| K406 | In Teamup's month view (team calendar app), swiping left or right moves between months; off the current month a blue arrow at the bottom left leads back. | "Swipe left or right to move between months\*\*. If you swipe off the current month, a blue arrow will appear in the bottom left." | - | [Q095](<https://calendar.teamup.com/kb/how-to-use-calendar-views-on-teamup-mobile-apps>) | 2023-03-29 |
| K407 | APNs persistent storage keeps only one notification per app per device for a device that cannot be reached. | "APNs persistent storage only stores one notification per application per device." | - | [Q096](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) | 2026-12-25 |
| K408 | If several notifications for the same bundle ID are sent while APNs cannot deliver, only one is preserved; mostly the last one sent, but this is not guaranteed. | "APNs preserves only one of the accepted push notifications. Most of the time, it’s the last notification sent, but because APNs doesn’t have any ordering guarantees, this isn’t always the case." | - | [Q096](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) | 2026-12-25 |
| K409 | If a notification expires before the device connects to APNs, APNs discards it. | "If your push notification expires before the destination device connects to APNs and removes power state restrictions, APNs discards the notification." | - | [Q096](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) | 2026-12-25 |
| K410 | APNs saves a notification for an unconnected device and tries to deliver it, if not expired, when the device next connects. | "APNs attempts to deliver an unexpired, stored push notification when the destination device connects to the APNs server the next time." | - | [Q096](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) | 2026-12-25 |
| K411 | Apple says the app may need to sync with its own server for information missed through discarded, expired or overwritten notifications. | "Your app may need to synchronize with your application server about the information missed due to discarded, expired, or overwritten notification." | - | [Q096](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) | 2026-12-25 |
| K412 | FCM: the maximum lifespan of a message can be set from 0 to 2,419,200 seconds (28 days), the longest time FCM stores and tries to deliver it. | "The value must be a duration from 0 to 2,419,200 seconds (28 days), and it corresponds to the maximum period of time that FCM stores and attempts to deliver the message." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K413 | FCM: a message without a lifespan field lasts at most four weeks. | "By default, requests that don't contain this field, last for a maximum period of four weeks." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K414 | FCM: for iOS the end time of a message is set with the 'apns-expiration' header in the ApnsConfig object. | "On iOS, you can set the apns-expiration header in the ApnsConfig object." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K415 | FCM: a 'ttl' of 0 means a message that cannot be delivered at once is discarded. | "a \`ttl\` value of 0 means messages that can't be delivered immediately are discarded." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K416 | FCM: while a device is not connected, messages are stored, and when it connects FCM delivers all pending messages. | "If the device isn't connected to FCM, the message is stored until a connection is established. When a connection is established, FCM delivers all pending messages to the device." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K417 | FCM: a low priority message for a device in Doze is stored until the device leaves Doze. | "If the device is connected but in Doze, a low priority message is stored by FCM until the device is out of Doze." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K418 | FCM: if an Android device has not connected for more than one month, FCM accepts a message but discards it at once. | "For Android devices, if the device hasn't connected to FCM for more than one month, FCM still accepts the message but immediately discards it." | - | [Q097](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) | 2026-12-25 |
| K419 | A push service's SDK documentation (Xtremepush): by default iOS does not show a notification with alert, sound or badge while the app is in the foreground. | "The default behavior in iOS is to not show notifications in the foreground with alert, sound and badge." | - | [Q098](<https://docs.xtremepush.com/docs/mobile-foreground-notifications-handling>) | 2026-06-09 |
| K420 | A message received in the foreground can be handled in three ways: show the system notification, show a custom dialog, or ignore it. | "Normally you have 3 options on how to handle a push notification received in the foreground: - Show the OS style notification - Show a custom dialog - Ignore the notification" | - | [Q098](<https://docs.xtremepush.com/docs/mobile-foreground-notifications-handling>) | 2026-06-09 |
| K421 | Android notification channel: importance IMPORTANCE_HIGH (shown to the user as 'Urgent') makes a sound and appears as a heads-up notification. | "Urgent\*\* Makes a sound and appears as a heads-up notification. \| \[\`IMPORTANCE_HIGH" | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K422 | Android: IMPORTANCE_DEFAULT (shown to the user as 'High') makes a sound; IMPORTANCE_LOW ('Medium') makes no sound. | "High Makes a sound. IMPORTANCE_DEFAULT PRIORITY_DEFAULT Medium Makes no sound. \[IMPORTANCE_LOW" | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K423 | Android: once a channel has been submitted to the NotificationManager, the app cannot change its importance level; the user can change the channel's preferences at any time. | "Once you submit the channel to the NotificationManager, you can't change the importance level. However, the user can change their preferences for your app's channels at any time." | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K424 | Android: after a channel is created, the app can still change only its name and description, not its notification behaviours. | "After you create a notification channel, you can't change the notification behaviors. The user has complete control at that point. However, you can still change a channel's name and description." | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K425 | Starting in Android 8.0 (API level 26), all notifications must be assigned to a channel. | "Starting in Android 8.0 (API level 26), all notifications must be assigned to a channel." | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K426 | Android: an app can open the system settings of one of its channels with an Intent using ACTION_CHANNEL_NOTIFICATION_SETTINGS, so the user can change its behaviour. | "You can open the system settings for notification channels with an Intent that uses the ACTION_CHANNEL_NOTIFICATION_SETTINGS action." | - | [Q099](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) | 2026-12-25 |
| K427 | React Native TextInput: autoCapitalize takes 'characters' (all characters), 'words', 'sentences' (default) or 'none'. | "characters\`: all characters. - \`words\`: first letter of each word. - \`sentences\`: first letter of each sentence (\*default\*). - \`none\`: don't auto capitalize anything." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K428 | React Native TextInput: autoCorrect={false} switches auto-correct off; the default is true. | "If \`false\`, disables auto-correct. The default value is \`true\`." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K429 | React Native TextInput: spellCheck={false} (iOS only) switches off the red spell-check underlines; by default it follows autoCorrect. | "If \`false\`, disables spell-check style (i.e. red underlines). The default value is inherited from \`autoCorrect\`." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K430 | React Native TextInput: keyboardType 'visible-password' exists on Android only. | "The following values work on Android only: - \`visible-password" | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K431 | React Native TextInput: keyboardType 'ascii-capable' is one of the iOS-only values. | "The following values work on iOS only: - \`ascii-capable" | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K432 | React Native TextInput: autoCapitalize is not supported by some keyboard types such as 'name-phone-pad'. | "This property is not supported by some keyboard types such as \`name-phone-pad\`." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K433 | React Native TextInput: autoComplete can be set to 'off' to disable autocomplete. | "To disable autocomplete, set \`autoComplete\` to \`off\`." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K434 | React Native TextInput: maxLength limits the number of characters that can be entered. | "Limits the maximum number of characters that can be entered. Use this instead of implementing the logic in JS to avoid flicker." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K435 | React Native TextInput: multiline defaults to false; if true the input can be several lines. | "If \`true\`, the text input can be multiple lines. The default value is \`false\`." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K436 | React Native TextInput: onContentSizeChange reports the content's width and height and is called only for multiline inputs. | "Callback that is called when the text input's content size changes. Only called for multiline text inputs." | - | [Q100](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) | 2026-12-17 |
| K437 | In a household laundry app, each machine gets a name people say out loud, for example 'W1' or 'Dryer left'. | "In \*\*Add a machine\*\*, type a \*\*Name\*\* people will say out loud, like W1 or Dryer left." | - | [Q101](<https://hausync.com/help/add-a-laundry-machine>) | 2026-10-26 |
| K438 | A community answer on React Native: with accessible={true} on a parent view, iOS and Android merge the child views into one accessibility node, and the parent's accessibilityRole applies to it. | "iOS and Android both flatten the child hierarchy into a single accessibility node. - The \`accessibilityRole\` supplied on the parent is applied to that node on both platforms." | - | [Q102](<https://readmefeed.com/community/topic/accessibilityrole-mapping-limits-for-custom-components-across-ios-and-android-a0434913>) | 2026-12-25 |
| K439 | The same answer: without accessible={true} each child keeps its own node and its role is announced separately. | "Without \`accessible={true}\`, each child retains its own node and its role is announced independently." | - | [Q102](<https://readmefeed.com/community/topic/accessibilityrole-mapping-limits-for-custom-components-across-ios-and-android-a0434913>) | 2026-12-25 |
| K440 | A date strip component for booking (a UI library demo) marks each day: open with a dot in the success colour, full with a dash (still pickable), closed hatched with no mark. | "Open: a dot in success. Full: a dash, still pickable. Closed: hatched, no mark, skipped by the keys. Days left out show no mark." | - | [Q103](<https://uistacks.dev/components/date-strip>) | 2026-12-25 |
| K441 | The date strip shows a line with free places: '3 slots left · Thu is full'. | "3 slots left · Thu is full" | - | [Q103](<https://uistacks.dev/components/date-strip>) | 2026-12-25 |
| K442 | In the date strip, days before the first or after the last allowed day are hatched like closed ones and the arrows stop there. | "The first and last day that can be picked or paged to; days outside sit hatched like closed ones and the arrows stop there." | - | [Q103](<https://uistacks.dev/components/date-strip>) | 2026-12-25 |
| K443 | The date strip pages with previous and next arrows beside the range, or by swipe. | "header shows the range with the previous and next arrows (on by default); off hides both, so paging is by swipe or keys only." | - | [Q103](<https://uistacks.dev/components/date-strip>) | 2026-12-25 |
| K444 | The date strip names each day with its full date, today and its state, for example 'Wednesday, Nov 18, open', so the dot, the dash and the hatching are not the only cues. | "Each day is named with its full date, today and its state (Wednesday, Nov 18, open), so the dot, the dash and the hatching are not the only cues." | - | [Q103](<https://uistacks.dev/components/date-strip>) | 2026-12-25 |
| K445 | Android Material modal date picker: swipe horizontally to move across months; tap the year to open the year picker. | "To navigate across months, swipe horizontally \* To navigate across years, scroll vertically \* To access the year picker, tap the year" | - | [Q104](<https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/DatePicker.md>) | 2026-12-25 |
| K446 | The Material date picker for Android also has month navigation buttons (style materialCalendarMonthNavigationButton). | "Style\*\* \| \`app:materialCalendarMonthNavigationButton" | - | [Q104](<https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/DatePicker.md>) | 2026-12-25 |
| K447 | In the Material modal date range picker on Android, the months are scrolled vertically. | "To navigate across months, scroll vertically" | - | [Q104](<https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/DatePicker.md>) | 2026-12-25 |
| K448 | Apple: when people take an uncommon destructive action that cannot be undone, show an alert, in case they started it by accident. | "when people take an uncommon destructive action that they can’t undo, it’s important to display an alert in case they initiated the action accidentally." | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K449 | Apple: on iOS use an action sheet, not an alert, to offer choices related to an intentional action. | "Use an action sheet — not an alert — to offer choices related to an intentional action." | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K450 | Apple: an alert button for a destructive action the person did not deliberately choose gets the destructive style; when the person chose the action deliberately, the confirming button does not get it. | "Use the destructive style to identify a button that performs a destructive action people didn’t deliberately choose.\*\* For example, when people deliberately choose a destructive action — such as Empty Trash — the resulting alert doesn’t apply the destructive style" | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K451 | Apple: a button that cancels an alert's action is always titled 'Cancel', and a destructive action needs such a Cancel button. | "If there’s a destructive action, include a Cancel button to give people a clear, safe way to avoid the action.\*\* Always use the title “Cancel” for a button that cancels an alert’s action." | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K452 | Apple: Cancel buttons typically stand on the leading side of a row or at the bottom of a stack. | "Cancel buttons are typically on the leading side of a row or at the bottom of a stack." | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K453 | Apple: button titles should be one or two words, preferably verbs that fit the alert text. | "Aim for a one- or two-word title that describes the result of selecting the button. Prefer verbs and verb phrases that relate directly to the alert text" | - | [Q105](<https://developer.apple.com/design/human-interface-guidelines/alerts>) | 2026-12-25 |
| K454 | Apple's guidelines: a switch keeps the default green, or the app's accent colour with enough contrast against the off appearance. | "The default green color tends to work well in most cases, but you might want to use your app’s accent color instead. Be sure to use a color that provides enough contrast with the uncolored appearance to be perceptible." | - | [Q106](<https://developer.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) | 2026-12-25 |
| K455 | iOS: the system's permission question for notifications appears the first time the app calls requestAuthorization; the answer is stored and later calls do not prompt again. | "The first time your app calls the method, the system prompts the person to authorize the requested interactions. The person may grant or deny authorization, and the system stores the person’s response. Subsequent calls to this method don’t prompt the person again." | - | [Q107](<https://developer.apple.com/documentation/usernotifications/unusernotificationcenter/requestauthorization(options:completionhandler:)>) | 2026-12-25 |
| K456 | iOS: the person can change the allowed interactions at any time in system settings, and the app can check them with getNotificationSettings(completionHandler:). | "The person may change the interactions they allow at any time in system settings. Use the getNotificationSettings(completionHandler:) method to determine what interactions are allowed for your app." | - | [Q107](<https://developer.apple.com/documentation/usernotifications/unusernotificationcenter/requestauthorization(options:completionhandler:)>) | 2026-12-25 |
| K457 | Android before 13 uses an opt-out model for notifications (no permission question); Android 13 uses opt-in, where apps must ask the user for permission. | "Notifications in Android 13 use an opt-in model, which is a change from previous Android versions, which use an opt-out model. In Android 13, all apps must ask users for permission before sending notification prompts." | - | [Q108](<https://source.android.com/docs/core/display/notification-perm>) | 2026-12-25 |
| K458 | On a new install on Android 13, an app targeting Android 13 or higher has its notifications blocked until it asks, and the app controls when to ask for permission. | "New install \| Notifications are blocked until prompted by the app. Apps control when to ask for permission." | - | [Q108](<https://source.android.com/docs/core/display/notification-perm>) | 2026-12-25 |
| K459 | Starting with Android 13, an app must request the runtime permission android.permission.POST_NOTIFICATION before it can send notifications. | "Starting with Android 13, apps must declare their intent to send notifications by requesting the android.permission.POST_NOTIFICATION runtime permission from the system before they can send notifications." | - | [Q108](<https://source.android.com/docs/core/display/notification-perm>) | 2026-12-25 |
| K460 | An app already installed before an upgrade to Android 13 is allowed to send notifications (temporary grant) until the user first launches an activity of it. | "Any app that existed on the device prior to an upgrade to Android 13, or any app that was restored through backup and restore, must be allowed to send notifications until the first time the user launches an activity from that app." | - | [Q108](<https://source.android.com/docs/core/display/notification-perm>) | 2026-12-25 |

## 12. Sources

- Q001 [WashWash – The Free Laundry Room Scheduler for Your Apartment Building](<https://washwash.app/en>) (maker, WashWash, read 2026-12-25)
- Q002 [LaundryShare: Laundry Room](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) (store, LaundryShare, read 2026-12-25)
- Q003 [LaundryShare](<https://laundryshare.fyi>) (maker, LaundryShare, read 2026-12-25)
- Q004 [Wash Flow – Digitale Waschraum-Reservierung](<https://washflow.ch/>) (maker, Wash Flow, read 2026-12-25)
- Q005 [JoulesCloud — Lab booking & core facility management](<https://joulescloud.com/en>) (maker, JoulesCloud, read 2026-12-25)
- Q006 [CourtReserve](<https://apps.apple.com/us/app/courtreserve/id1392556575?uo=4>) (store, CourtReserve, read 2026-12-25)
- Q007 [Home \| CourtReserve Help Center](<https://help.courtreserve.com/>) (help, CourtReserve, read 2026-12-25)
- Q009 [Wash Flow – Digital laundry room booking](<https://washflow.ch/landing/en>) (maker, Wash Flow, read 2026-12-25)
- Q010 [Lab booking system for shared instruments \| JoulesCloud](<https://joulescloud.com/en/lab-booking-system/>) (maker, JoulesCloud, read 2026-12-25)
- Q011 [How to organise user training and accreditation in a shared-instrument facility \| JoulesCloud](<https://joulescloud.com/en/blog/user-training-and-accreditation-shared-instruments/>) (maker, JoulesCloud, read 2026-12-25, published 2026-11-08)
- Q012 [How to reduce no-shows and make better use of a shared instrument \| JoulesCloud](<https://joulescloud.com/en/blog/reduce-no-shows-improve-instrument-utilization/>) (maker, JoulesCloud, read 2026-12-25, published 2026-11-08)
- Q013 [Memberships \| CourtReserve Help Center](<http://help.courtreserve.com/en/collections/319034-memberships>) (help, CourtReserve, read 2026-12-25)
- Q014 [Public Booking \| CourtReserve Help Center](<http://help.courtreserve.com/en/collections/18572944-public-booking>) (help, CourtReserve, read 2026-12-25)
- Q015 [Booking Reservations on the Mobile App](<http://help.courtreserve.com/en/articles/8695059-booking-reservations-on-the-mobile-app>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q016 [Public Booking: Leads Report](<http://help.courtreserve.com/en/articles/13286571-public-booking-leads-report>) (help, CourtReserve, read 2026-12-25, published 2026-11-16)
- Q017 [Public Booking: Text Verification Code Not Received](<http://help.courtreserve.com/en/articles/13251331-public-booking-text-verification-code-not-received>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q018 [Membership Type - Booking Windows](<http://help.courtreserve.com/en/articles/8099478-membership-type-booking-windows>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q019 [Introducing CourtReserve Public Booking](<http://help.courtreserve.com/en/articles/13286613-introducing-courtreserve-public-booking>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q020 [Public Booking: Setup Guide and Overview](<http://help.courtreserve.com/en/articles/11787240-public-booking-setup-guide-and-overview>) (help, CourtReserve, read 2026-12-25, published 2026-12-09)
- Q021 [Public Booking: Reserve with Google](<http://help.courtreserve.com/en/articles/14091959-public-booking-reserve-with-google>) (help, CourtReserve, read 2026-12-25)
- Q022 [Public Booking: FAQ](<http://help.courtreserve.com/en/articles/13251605-public-booking-faq>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q023 [Pickleball & Tennis Club Management Software \| CourtReserve](<https://www.courtreserve.com/>) (maker, CourtReserve, read 2026-12-25)
- Q024 [Reviews](<https://itunes.apple.com/rss/customerreviews/id=1392556575/sortBy=mostRecent/json>) (review, CourtReserve, read 2026-12-25)
- Q025 [Schedule viewing modes](<https://reviewmonster.com/help/schedule-viewing-modes>) (help, read 2026-12-25, published 2026-10-22)
- Q026 [Waschküche online buchen – kostenlos in 30 Sekunden \| WashWash](<https://washwash.app/waschkueche-online-buchen>) (maker, WashWash, read 2026-12-25)
- Q027 [Booking Settings: Restrictions](<http://help.courtreserve.com/en/articles/8071325-booking-settings-restrictions>) (help, CourtReserve, read 2026-12-25, published 2026-11-05)
- Q028 [Player - FAQ](<http://help.courtreserve.com/en/articles/4900932-player-faq>) (help, CourtReserve, read 2026-12-25, published 2026-11-09)
- Q029 [LaundryShare](<http://laundryshare.fyi>) (maker, LaundryShare, read 2026-12-25)
- Q030 [Sharing common rooms fairly in your building](<https://bookpoint.app/en/help/share-common-rooms-fairly>) (help, bookpoint, read 2026-12-25)
- Q031 [Reservations Not Showing in App Fix](<https://help.marriott.com/s/article/Article-22191>) (help, read 2026-12-25)
- Q032 [How to Close Courts](<http://help.courtreserve.com/en/articles/4444359-how-to-close-courts>) (help, CourtReserve, read 2026-12-25, published 2026-12-01)
- Q033 [How do I cancel a booking and refund the customer?](<https://help.resovu.com/en/how-do-i-cancel-a-booking-and-refund-the-customer>) (help, read 2026-12-25, published 2026-11-04)
- Q034 [Event Withdrawal - Member vs. Admin Experience](<http://help.courtreserve.com/en/articles/15520114-event-withdrawal-member-vs-admin-experience>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q035 [Booking Settings: Outstanding and Concurrent Reservations](<http://help.courtreserve.com/en/articles/4739471-booking-settings-outstanding-and-concurrent-reservations>) (help, CourtReserve, read 2026-12-25, published 2026-11-05)
- Q036 [Players - How to Book a Court: Member Portal](<http://help.courtreserve.com/en/articles/10909907-players-how-to-book-a-court-member-portal>) (help, CourtReserve, read 2026-12-25, published 2026-11-12)
- Q037 [Frequently Asked Questions](<https://laundryview.com/faqs>) (help, read 2026-12-25)
- Q038 [What should I do if a machine isn’t working?](<https://help.scape.com/what-should-i-do-if-a-machine-isnt-working>) (help, read 2026-12-25)
- Q039 [Push Notifications](<http://help.courtreserve.com/en/articles/7250851-push-notifications>) (help, CourtReserve, read 2026-12-25, published 2026-11-20)
- Q040 [Troubleshooting](<https://help.rinsebase.com/troubleshooting>) (help, read 2026-12-25, published 2026-12-09)
- Q041 [Joining your station with an invite code or link](<https://ioncall.app/kb/article/joining-your-station>) (help, read 2026-12-25, published 2026-11-16)
- Q042 [Privacy Policy](<https://laundryshare.fyi/privacy>) (maker, LaundryShare, read 2026-12-25)
- Q043 [Noona HQ app \| Noona HQ help](<https://noona.app/hq/help/noona-hq-app>) (help, read 2026-12-25)
- Q044 [Invite Codes and QR — CrewTalk Support](<https://crewtalk.app/support/invite-codes-and-qr>) (help, read 2026-12-25)
- Q045 [Why Do I Get "This Time Is Not Available" When Booking a Meeting?](<https://help.chilipiper.com/hc/en-us/articles/49828032117011-Why-Do-I-Get-This-Time-Is-Not-Available-When-Booking-a-Meeting>) (help, read 2026-12-25, published 2026-12-21)
- Q046 [Wash Flow App - App Store](<https://apps.apple.com/us/app/wash-flow/id6773864974>) (store, read 2026-12-25, published 2026-12-06)
- Q047 [How Players Can Edit or Update Their Reservations](<http://help.courtreserve.com/en/articles/5100127-how-players-can-edit-or-update-their-reservations>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q048 [Fair rules for a shared laundry room](<https://bookpoint.app/en/help/laundry-room-rules>) (help, bookpoint, read 2026-12-25)
- Q049 [Lab equipment maintenance and incident software \| JoulesCloud](<https://joulescloud.com/en/lab-equipment-maintenance-software>) (maker, JoulesCloud, read 2026-12-25)
- Q050 [CourtReserve - Ratings & Reviews - App Store](<https://apps.apple.com/ca/app/1392556575?platform=iphone&see-all=reviews>) (store, CourtReserve, read 2026-12-25, published 2025-12-05)
- Q051 [How to change the way time slots are shown - How to change the way time slots are shown - SimplyBook.me](<https://help.simplybook.me/wiki/How_to_change_the_way_time_slots_are_shown>) (help, read 2026-12-25)
- Q052 [FAQs – KaWo1](<https://kawo1.de/en/faq>) (help, read 2026-12-25)
- Q053 [Requirements for providing sign in details for review](<https://support.google.com/googleplay/android-developer/answer/15748846?hl=en>) (help, read 2026-12-25)
- Q054 [Organization Settings: Email Settings](<http://help.courtreserve.com/en/articles/15035649-organization-settings-email-settings>) (help, CourtReserve, read 2026-12-25, published 2026-10-21)
- Q055 [Get more residents to register](<https://help.propertymeld.com/hc/en-us/articles/45926015894803-Best-Practice-Increasing-Resident-Registration>) (help, read 2026-12-25)
- Q056 [Push notifications troubleshooting and FAQ](<https://docs.expo.dev/push-notifications/faq>) (docs, read 2026-12-25, published 2026-11-02)
- Q057 [SecureStore](<https://docs.expo.dev/versions/unversioned/sdk/securestore.md>) (docs, read 2026-12-25)
- Q058 [DateTimePicker](<https://docs.expo.dev/versions/v55.0.0/sdk/ui/datetimepicker>) (docs, read 2026-12-25, published 2026-04-30)
- Q059 [What do the codes on my washing machine mean? \| Samsung UK](<https://samsung.com/uk/support/home-appliances/what-do-the-codes-on-my-washing-machine-mean>) (help, read 2026-12-25, published 2025-02-19)
- Q060 [uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-r...](<https://uio.no/english/about/vacancies/ismo/before-arrival/accommodation/apartment/fb41/user-manuals/fb41-52-use-of-laundry-room.pdf>) (other, read 2026-12-25, published 2016-12-06)
- Q061 [Notifications](<https://docs.expo.dev/versions/latest/sdk/notifications>) (docs, read 2026-12-25)
- Q062 [My two-factor authentication code isn't working](<https://help.hunter.io/en/articles/18464481-my-two-factor-authentication-code-isn-t-working>) (help, read 2026-12-25, published 2026-11-17)
- Q063 [Overview: CourtReserve App Navigation Footer](<http://help.courtreserve.com/en/articles/10605640-overview-courtreserve-app-navigation-footer>) (help, CourtReserve, read 2026-12-25, published 2026-11-19)
- Q065 [\[deleted by user\]](<https://reddit.com/r/askswitzerland/comments/1r5ngly/neighbor_from_hell_overbooking_the_shared_washing>) (people, read 2026-12-25, published 2026-02-15)
- Q066 [Why is my booking not shown in the app? \| Strawberry](<https://strawberryhotels.com/customer-service/faq/app/why-is-my-booking-not-shown>) (help, read 2026-12-25)
- Q067 [Issue Refunds for Closures](<http://help.courtreserve.com/en/articles/8258556-issue-refunds-for-closures>) (help, CourtReserve, read 2026-12-25, published 2026-10-19)
- Q068 [Managing Cancelled Bookings](<https://help.hosthub.com/en/article/managing-cancelled-bookings-17xx33m>) (help, read 2026-12-25)
- Q069 [Court Reserve \| Maplewood, NJ](<https://maplewoodnj.gov/government/community-services/recreation/court-reserve>) (public, read 2026-12-25)
- Q082 [React Native / Expo: make my app accessible](<https://whatworks.dev/t/react-native-expo-make-app-accessible-screen-readers-dynamic-type>) (people, read 2026-12-25)
- Q071 [Booking Slot Picker](<https://codecrew.co.za/assets/booking-slot-picker>) (other, read 2026-12-25, published 2026-11-01)
- Q072 [Date pickers API and examples – Material Design 3](<https://md3.io/docs/components/datepicker>) (docs, read 2026-12-25, published 2026-11-19)
- Q073 [Action sheets \| Apple Developer Documentation](<https://developer.apple.com/design/human-interface-guidelines/ios/views/action-sheets>) (docs, read 2026-12-25)
- Q074 [Toggles - Selection and input - Components - Human Interface Guidelines - Design](<https://developers.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) (docs, read 2026-12-25)
- Q075 [Asking permission to use notifications \| Apple Developer Documentation](<https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications>) (docs, read 2026-12-25)
- Q076 [Notification runtime permission](<https://developer.android.com/develop/ui/views/notifications/notification-permission?hl=en>) (docs, read 2026-12-25)
- Q077 [Specify the input method type](<https://developer.android.com/develop/ui/views/touch-and-input/keyboard-input/style>) (docs, read 2026-12-25)
- Q078 [Accessibility](<https://input-otp.rodz.dev/docs/accessibility>) (docs, read 2026-12-25)
- Q079 [Visually and audibly unambiguous subset of the Latin alphabet?](<https://softwareengineering.stackexchange.com/questions/141458/visually-and-audibly-unambiguous-subset-of-the-latin-alphabet/141664>) (people, read 2026-12-25, published 2012-03-25)
- Q080 [Textarea component \| UAE Design System](<https://designsystem.gov.ae/docs/components/textarea>) (docs, read 2026-12-25, published 2026-11-11)
- Q081 [Sign out](<https://spekto.app/help/sign-out>) (help, read 2026-12-25, published 2026-12-12)
- Q083 [Device Management \| DashX Documentation](<https://docs.dashx.com/apps/messaging/device-management>) (docs, read 2026-12-25)
- Q084 [Permission prompts · Herald SDK docs](<https://heraldsdk.com/docs/push-notifications/permission-prompts>) (docs, read 2026-12-25, published 2026-11-11)
- Q085 [Update the CookEase app](<https://cookeaseapp.com/help/article/update-the-app>) (help, read 2026-12-25, published 2026-11-09)
- Q086 [Send notifications with the Expo Push Service](<https://docs.expo.dev/push-notifications/sending-notifications.md>) (docs, read 2026-12-25)
- Q087 [firebase.google.com/docs/cloud-messaging/android/message-priority.md](<https://firebase.google.com/docs/cloud-messaging/android/message-priority.md>) (docs, read 2026-12-25)
- Q088 [Handle incoming notifications](<https://docs.expo.dev/push-notifications/receiving-notifications>) (docs, read 2026-12-25, published 2026-08-19)
- Q089 [Push Message and Image Formats](<https://braze.com/docs/user_guide/message_building_by_channel/push/best_practices/message_format>) (docs, read 2026-12-25)
- Q090 [expokit.in/docs/components/calendar](<https://expokit.in/docs/components/calendar>) (docs, read 2026-12-25)
- Q091 [@react-native-community/datetimepicker - Expo documentation](<https://docs.expo.dev/versions/latest/sdk/date-time-picker>) (docs, read 2026-12-25)
- Q092 [datetimepicker/README.md at master · react-native-datetimepicker/datetimepicker](<https://github.com/react-native-datetimepicker/datetimepicker/blob/master/README.md>) (docs, read 2026-12-25)
- Q093 [database or disk is full (code 13 SQLITE_FULL)](<https://github.com/react-native-async-storage/async-storage/issues/427>) (docs, read 2026-12-25, published 2020-08-25)
- Q094 [Network](<https://docs.expo.dev/versions/latest/sdk/network>) (docs, read 2026-12-25)
- Q095 [Calendar Views on the Teamup App: List, Day, Week, Month, Tiles](<https://calendar.teamup.com/kb/how-to-use-calendar-views-on-teamup-mobile-apps>) (help, read 2026-12-25, published 2023-03-29)
- Q096 [Viewing the status of push notifications using Metrics and APNs \| Apple Developer Documentation](<https://developer.apple.com/documentation/usernotifications/viewing-the-status-of-push-notifications-using-metrics-and-apns>) (docs, read 2026-12-25)
- Q097 [Set the lifespan of a message \| Firebase Cloud Messaging](<https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan>) (docs, read 2026-12-25)
- Q098 [Handling foreground push notifications](<https://docs.xtremepush.com/docs/mobile-foreground-notifications-handling>) (docs, read 2026-12-25, published 2026-06-09)
- Q099 [Create and manage notification channels](<https://developer.android.com/develop/ui/views/notifications/channels?authuser=112>) (docs, read 2026-12-25)
- Q100 [React Native · Learn once, write anywhere](<https://reactnative.dev/docs/textinput?:~:text=cursorColor%20When%20provided%20it%20will%20set%20the%20the%20color%20of%20the%20text%20selection%20box.>) (docs, read 2026-12-25, published 2026-12-17)
- Q101 [How to add a washer or dryer](<https://hausync.com/help/add-a-laundry-machine>) (help, read 2026-12-25, published 2026-10-26)
- Q102 [React Native accessibilityRole mapping limits](<https://readmefeed.com/community/topic/accessibilityrole-mapping-limits-for-custom-components-across-ios-and-android-a0434913>) (people, read 2026-12-25)
- Q103 [Date strip · Animated React component · UI Stacks](<https://uistacks.dev/components/date-strip>) (other, read 2026-12-25)
- Q104 [raw.githubusercontent.com/material-components/material-components-android/master/docs/components/DatePicker.md](<https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/DatePicker.md>) (docs, read 2026-12-25)
- Q105 [Alerts \| Apple Developer Documentation](<https://developer.apple.com/design/human-interface-guidelines/alerts>) (docs, read 2026-12-25)
- Q106 [Toggles \| Apple Developer Documentation](<https://developer.apple.com/design/human-interface-guidelines/components/selection-and-input/toggles>) (docs, read 2026-12-25)
- Q107 [requestAuthorization(options:completionHandler:) \| Apple Developer Documentation](<https://developer.apple.com/documentation/usernotifications/unusernotificationcenter/requestauthorization(options:completionhandler:)>) (docs, read 2026-12-25)
- Q108 [Permission for opt-in notifications](<https://source.android.com/docs/core/display/notification-perm>) (docs, read 2026-12-25)
