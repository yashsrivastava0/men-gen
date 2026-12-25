# Research book

> **PARTIAL: the run did not finish everything. The notes below say what is missing.**

This is a research book: how the best existing apps solve the features, paths and screens of one app. It is written for whoever specifies, checks and builds that app. What it says about other apps is material to improve on, never an order.

**App:** An app for the 14 flats of one house, in which a flat books a time to wash in the shared laundry room.  
**Size:** small; **place:** open; **languages:** en  
**Run:** rrn_01MANZGTFDXWE3WV5VEGSKPT4D, live, partial, made on 2026-12-25  
**Work:** 53 searches, 57 pages, 20 pictures, 78 model calls, 30 finds kept, 8 dropped

## Notes

- Only a part of the package was researched: S02, S03, F01, F02, P02. The rest of the app is known by its words, and has no sheets.
- Stopped early: the free tier's 500 requests of the day for the small model were used up on 2026-12-25 at 09:35 UTC. What was found stays; sheets after that point were put together by plain code.
- 1 of 54 searches got no answer from any search service. This book rests on the others, and what is missing is named as not found.
- 19 sheets were put together by plain code from the finds, because the model gave no usable answer: S02, S03, F01, F02, P02, L01, L02, L03, H02, J01, J02, J03, J04, R02, R04, R07, R14, R23, R25.
- The look was not written: the model gave no usable answer.

## How to read it

- [Found K001]: read on a page; the numbers are the finds in the last part.
- [Usual]: well known for this kind of app; no page was found.
- [Our advice, rests on K001, F02]: our own conclusion, and what it rests on.
- [Our package F02]: the user's own package says it, under that number; it is decided.
- Layouts are Seen (read from a picture), Described (from text) or Basic structure (our own thinking, not a picture of any app).

Every line has an address: the number of the sheet, the word in `code` above its list, and its place in that list, for example `S03.states.2`. `why <run folder> <address>` shows the pages and searches behind it. Numbers: F, P, S, L, R are the app's own; X app, K find, Y layout, D look direction, J content, H build hint, E offer, Z not found, Q page.

## Contents

1. Summary (lines: 3)
2. App profiles (apps: 4)
3. Must-have table (features: 5)
4. Feature sheets (sheets: 2)
5. Journey sheets (sheets: 1)
6. Screen sheets (sheets: 2, layout references: 21)
7. Real content (sheets: 4)
8. Build hints (hints: 3)
9. Offers, checks and what was not found (offers: 0, figure checks: 7, answers: 3, not found: 19)
10. Finds (finds: 30)
11. Sources (pages: 57)

## 1. Summary

**The first things to know** `summary`

1. See who washes when: Pull down on the Amenities page or an amenity's calendar on a phone to refresh it. [Found K007]
2. Book a time to wash: Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. [Found K023]
3. Book and give back: For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]

## 2. App profiles

### X01 LaundryShare

**Kind:** rival  
**Why chosen:** It provides a simple booking calendar for shared laundry rooms using a QR poster and allows users to see washer or dryer status day by day.  
**Category:** Lifestyle  
**Links:** [store page](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>)  
**Pages:** Q001, Q002  

**Main path, step by step** `main_path`

1. Book in two taps by seeing who has the washer or dryer and when, day by day, tapping a free slot, adjusting the time if you like, and you are done. [Found K001]

**Features seen** `features`

1. Wash and dry in one go by booking a dryer right after your wash. [Found K002]

### X02 WashWash

**Kind:** rival  
**Why chosen:** It features a no-registration scheduler where users pick their flat and book laundry slots in seconds via a shared key.  
**Pages:** Q003  

**Main path, step by step** `main_path`

1. Step 1 open washwash.app and create a new project, Step 2 set number of flats and quiet hours, Step 3 share the key via WhatsApp, SMS or a link, Step 4 everyone picks their flat and books. [Found K004]

**Features seen** `features`

1. Appliances such as tumble dryers, drying rooms or extra washers can be added, each getting its own calendar with its own rules and quiet hours. [Found K003]

### X03 Harmony Household

**Kind:** neighbour  
**Why chosen:** It organizes shared household calendars and schedules using a simple invite code for members, demonstrating how to align a group effortlessly.  
**Pages:** Q004, Q008  

### X04 Parkade

**Kind:** neighbour  
**Why chosen:** It digitizes shared building amenities and makes booking self-serve for tenants, offering a strong model for managing shared physical assets.  
**Category:** Utilities  
**Rating:** 4.0 of 5, 612 ratings  
**Links:** [store page](<https://apps.apple.com/us/app/parkade-park-at-your-building/id1450330924?uo=4>), [help](<https://help.parkade.com/>)  
**Pages:** Q005, Q011, Q013, Q014, Q016, Q017, Q006, Q009, Q010  

## 3. Must-have table

"Not seen" never means "not there".
"Perhaps": a fact on the same number of our package speaks of this app; read it before you count the app out.

| Feature | Level | Seen in | Perhaps in | Not seen in | In our app | Finds |
| --- | --- | --- | --- | --- | --- | --- |
| Book washer and dryer together | Special | 1 of 2 (X01) | - | X02 | there (F14) | K002, K001 |
| View day by day schedule | Special | 1 of 2 (X01) | - | X02 | there (F01) | K001 |
| Add extra appliances and calendars | Special | 1 of 2 (X02) | - | X01 | missing | K003 |
| Share access key or link | Special | 1 of 2 (X02) | - | X01 | there (F09, P06) | K004 |
| Book a free time slot | Special | 1 of 2 (X01) | - | X02 | there (F02) | K001 |

## 4. Feature sheets

### F01 See who washes when

full sheet; next to F02, S02.

**In short** `in_short`: Pull down on the Amenities page or an amenity's calendar on a phone to refresh it. [Found K007]

**How X01 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. Book in two taps: see who has the washer or dryer and when, day by day, tap a free slot, adjust the time if you like, and you are done. [Found K001]

**Details** `app_ways.1.details`

1. Users can wash and dry in one go by booking a dryer right after the wash. [Found K002]

**How X02 WashWash does it** `app_ways.2`

**Steps** `app_ways.2.steps`

1. Set up steps: Step 1 open washwash.app and create a new project, Step 2 set number of flats and quiet hours, Step 3 share the key via WhatsApp, SMS or a link, Step 4 everyone picks their flat and books. [Found K004]

**States** `states`

1. Full: Grayed-out slots can't be booked because the slot is taken, an event has blocked it, or your household has reached its limit. [Found K009]
2. Other: When a slot is booked by someone, it shows as booked for other tenants before they try to reserve it. [Found K010]
3. Full: Time slots that are already full will be disabled and greyed out. [Found K014]
4. Other: Other residents only see that a time slot is unavailable and do not see the name or unit number of the resident who booked it. [Found K021]

**Rules, limits, figures** `limits`

1. The default booking limit is 60 days in advance. [Found K015]
2. Laundry apps allow booking 7 or 14 days ahead according to the rules. [Found K020]
3. The task to automatically anonymise past booking data runs every night at approximately midnight. [Found K022]
4. Slots already booked at capacity are disabled, and availability is re-checked immediately before confirming so two members cannot grab the same slot. [Found K029]

**Special cases** `special_cases`

1. On the booking page a day is grey and cannot be picked when it has no bookable times. [Found K028]

### F02 Book a time to wash

full sheet; next to F01, S02, S03.

**In short** `in_short`: Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. [Found K023]

**How X01 LaundryShare does it** `app_ways.1`

**Steps** `app_ways.1.steps`

1. Book in two taps: see who has the washer or dryer and when, day by day, tap a free slot, adjust the time if you like, and you are done. [Found K001]

**Rules, limits, figures** `limits`

1. The default booking limit is 60 days in advance. [Found K015]
2. Laundry apps allow booking 7 or 14 days ahead according to the rules. [Found K020]
3. Slots already booked at capacity are disabled, and availability is re-checked immediately before confirming so two members cannot grab the same slot. [Found K029]

**Special cases** `special_cases`

1. If something goes wrong when you click Reserve, a Reservation Not Completed dialog explains why, such as someone booked the slot first. [Found K008]
2. For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]
3. The booking form shows a warning “This overlaps another booking (…). Pick another time or specialist.” before saving, and the booking won’t save with the message: “This time is already booked. Pick another time or specialist.” [Found K017]

**What goes wrong** `goes_wrong`

1. When you drag a booking onto a taken time, the frame turns red with “Time conflict” and “this slot is already booked”, and the booking goes back when you let go. [Found K016]

## 5. Journey sheets

### P02 Book and give back

full sheet; next to F01, F02, S02, S03.

**In short** `in_short`: For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]

**Where people give up** `gives_up`

1. The check and save happen together, so even two saves for the same time at the same moment can’t both go through. [Found K018]

## 6. Screen sheets

### S02 Plan

full sheet; main screen; next to F01, F02, S03.

**The first question here** `first_question`: What the pages say about “Plan” stands below. [Usual]

**Content, the most important first** `content`

1. For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]
2. The default booking limit is 60 days in advance. [Found K015]
3. The check and save happen together, so even two saves for the same time at the same moment can’t both go through. [Found K018]
4. Laundry apps allow booking 7 or 14 days ahead according to the rules. [Found K020]
5. The task to automatically anonymise past booking data runs every night at approximately midnight. [Found K022]
6. On the booking page a day is grey and cannot be picked when it has no bookable times. [Found K028]
7. Slots already booked at capacity are disabled, and availability is re-checked immediately before confirming so two members cannot grab the same slot. [Found K029]

**States** `states`

1. Full: Grayed-out slots can't be booked because the slot is taken, an event has blocked it, or your household has reached its limit. [Found K009]
2. Other: When a slot is booked by someone, it shows as booked for other tenants before they try to reserve it. [Found K010]
3. Full: Time slots that are already full will be disabled and greyed out. [Found K014]
4. Other: Other residents only see that a time slot is unavailable and do not see the name or unit number of the resident who booked it. [Found K021]

#### Y01 LaundryShare, Laundry room schedule and booking screen, Seen, 2026-12-25

Helps S02, F01. Read on page Q001.

A laundry room schedule view showing daily time slots, machine filters, and resident bookings.

- **Header, 0 to 12% of the height:** back arrow icon, top left, about 8% of the width, round white button, holds: back navigation; title text, top center, about 40% of the width, text line, holds: building name; settings icon, top right, about 8% of the width, round white button, holds: settings gear.
- **Date Picker, 12 to 25% of the height:** date cards, horizontal row across the zone, spanning full width, rounded pill shapes for days of the week, holds: day names and dates, with one selected date highlighted.
- **Machine Filters, 25 to 32% of the height:** filter pills, centered horizontal row, spanning mid-width, outlined rounded pills with icons, holds: Washer 1, Washer 2, and Dryer options.
- **Schedule Grid, 32 to 100% of the height:** time labels, left column, about 15% of the width, text labels stacked vertically, holds: hours from 07:00 to 16:00; booking cards, grid columns for machines, spanning remaining width, colored rounded rectangles with name labels and small icons, holds: resident names and reservation time blocks.

**Fixed:** Header, date picker, and machine filters stay fixed at the top.  
**Scrolls:** The schedule grid scrolls vertically.  
**Above what:** Booking cards lie on top of the schedule grid background.  

**After a touch**

- On date pills: switches the schedule view to the selected day.
- On machine filters: filters the schedule by the selected machine type.

**Colours**

- ground: white background
- action: pastel yellow, green, orange, blue, and purple for booking cards
- line: light grey grid lines

**Text sizes:** Titles and dates are medium-bold, time labels and names are regular and smaller.  
**Density:** Moderately crowded with clear separation between time slots and color-coded bookings.  

**States**

- tomorrow's date selected with an indicator dot
- active booking slots filled with user names and icons

**Good**

- Color-coded booking cards make it instantly clear who has reserved which machine.
- Horizontal date picker allows quick navigation between days.

**Not to take**

- LaundryShare branding and texts
- Resident names
- Specific building name

#### Y02 LaundryShare, Laundry schedule with reminder popup, Seen, 2026-12-25

Helps S02, F01. Read on page Q001.

A phone screen showing a laundry calendar schedule with a floating reminder card over it, set against a peach background with a marketing headline.

- **Headline, 0 to 14% of the height:** heading, centered in the top section, about 80% of the width, bold text, holds: Headline text about laundry left in the machine.
- **Phone Header, 14 to 36% of the height:** status bar, top of phone frame, full width, slim line with time and icons, holds: Time and status icons; navigation bar, below status bar, full width, plain white background with back arrow and title, holds: Back button and location title; horizontal date picker, below navigation bar, full width, row of rounded date cards, holds: Days of the week with dates, today selected.
- **Floating Reminder Card, 36 to 54% of the height:** dialog card, overlapping the center of the screen, about 90% of the width, rounded rectangle with soft shadow, peach filling, holds: Mascot icon, reminder text, and white action button.
- **Schedule Grid, 54 to 82% of the height:** time table grid, occupying the main lower screen area, full width, grid with time labels on left and colored booking slots, holds: Times from 13:00 to 17:00 with colored user reservation blocks.
- **Footer Decoration, 82 to 100% of the height:** mascot and bubbles, bottom left over soap graphics, about 30% of width, rounded character overlay, holds: Sad washing machine mascot and soap bubbles.

**Fixed:** Phone status bar, navigation bar, and date picker stay fixed while scrolling.  
**Scrolls:** Schedule grid scrolls vertically.  
**Above what:** The floating reminder card and bottom mascot lie over the phone screen content.  

**After a touch**

- On Send a friendly reminder button: Sends a notification to the person who left their laundry.

**Colours**

- ground: peach background outside phone, white inside phone
- action: white button on peach card, green checkmarks
- line: light grey grid lines

**Text sizes:** Large bold headline, medium headers, small time labels and dates.  
**Density:** Moderately dense layout with structured calendar grid and a prominent overlay card.  

**States**

- Today date selected
- Active reminder dialog popup

**Good**

- Clear reminder action available directly when a machine is blocked
- Color-coded schedule makes it easy to see who booked which slot

**Not to take**

- App logo
- Mascot character graphics
- Specific names like Jonas, Marco, Emma, Sofia, Luca, Mia
- Specific location title

#### Y08 LaundryShare, Laundry room schedule and booking calendar, Seen, 2026-12-25

Helps S02, S03, F01, F02. Read on page Q002.

A calendar schedule showing laundry machine bookings across multiple columns for a selected day.

- **Top bar, 0 to 8% of the height:** back button, top left, about 10% of the width, round, white filling, holds: arrow symbol; title, top center, about 40% of the width, text, holds: Location name; settings button, top right, about 10% of the width, round, white filling, holds: gear icon.
- **Date selector row, 8 to 18% of the height:** horizontal list of date pills, spanning width, 100% of the width, rounded rectangular cards, one highlighted, holds: Days of the week and dates, with Friday 25 selected in blue.
- **Machine headers, 18 to 22% of the height:** column header labels, across three columns, 100% of the width, text with icons, holds: Washer 1, Washer 2, and Dryer.
- **Calendar grid, 22 to 100% of the height:** time scale and reservation blocks, full grid area, 100% of the width and height, grid lines with colorful rounded booking blocks, holds: Hours from 07:00 to 19:00 on the left, with colored blocks representing bookings showing names and icons.

**Fixed:** Top bar and date selector row  
**Scrolls:** Calendar grid vertically up and down  
**Above what:** Top bars and date headers float above the scrolling calendar grid  

**After a touch**

- On date pills: switches the calendar view to the selected day
- On empty time slots or booking blocks: opens booking details or options to book

**Colours**

- ground: light cream background
- action: light blue for selected date and slots
- line: light grey grid lines

**Text sizes:** Medium bold for title and times, regular for dates and names  
**Density:** Moderate, clearly separated columns and time rows  

**States**

- Friday 25 is selected
- Some slots show 'You' indicating user bookings
- Various colored blocks indicate different users' bookings

**Good**

- Clear multi-column layout makes it easy to compare machine availability at the same time.
- Color-coded booking cards with icons make identifying reservations quick.

**Not to take**

- Specific names like Marco, Emma, Noah, Sofia, Jonas, Aylin, Mia, Luca
- Location name Maple Court 12
- App specific icons and styling

#### Y11 Harmony Household, Calendar screen, Seen, 2026-12-25

Helps S02, F01. Read on page Q004.

A monthly calendar screen featuring member filters, view toggles, and a detailed list for the selected date.

- **Top Bar, 0 to 8% of the height:** app icon and title, top left, about 35% of the width, rounded square icon with a checkmark, bold text next to it, holds: app logo and app name; rounded icon buttons, top right, about 20% of the width combined, rounded rectangular buttons with thin borders, holds: search icon and notification icon with a red dot.
- **Header and Controls, 8 to 20% of the height:** screen title, top left of the zone, about 40% of the width, large bold text, holds: Calendar; action button, top right of the zone, about 30% of the width, rounded pill with an icon and text, holds: AI import; view switcher and navigation, bottom of the zone, full width, segmented picker control and date navigation arrows, holds: Month, Week, Day tabs and previous/today/next controls.
- **Month and Filters, 20 to 30% of the height:** month title, top left, about 50% of the width, medium bold text, holds: November 2026; sync button, top left below month, about 40% of the width, outlined pill with sync icon, holds: Sync & birthdays; member filter pills, bottom row, full width scrolling, rounded pills with colored dots and names, holds: Alex, Sam, Jordan, Mia, Leo.
- **Calendar Grid, 30 to 82% of the height:** calendar month matrix, centered inside card, 95% of the width, rounded white container card with soft shadow, containing weekdays and date numbers with color-coded event dots, holds: Days of the week M-S and numbered dates with indicator dots.
- **Selected Date Summary, 82 to 90% of the height:** date summary text, left, 60% of the width, regular text with item count, holds: Today, November 24, 11 items; floating action button, right, about 15% of the width, round filled button with plus symbol, holds: plus icon.
- **Bottom Navigation, 90 to 100% of the height:** tab bar, bottom, full width, horizontal bar with icons and text labels, holds: Home, Chores, Calendar, Kitchen, Hub.

**Fixed:** Top header and bottom navigation bar remain fixed while the calendar and items list scroll.  
**Scrolls:** The calendar grid and daily item details scroll vertically.  
**Above what:** The floating action button lies above the date summary card and lower sections. The bottom navigation bar overlays the page content at the base.  

**After a touch**

- On Member filter pills: Filters the calendar events by the selected member.
- On Date cells on the calendar grid: Selects the specific date and updates the summary view below.
- On Bottom navigation tabs: Switches between main app sections.

**Colours**

- ground: light cream / off-white
- card ground: white
- action: deep brown for selected states and primary buttons
- indicator: various member colors like green, orange, blue

**Text sizes:** Large bold text for headers and titles, medium regular text for dates and navigation, small text for weekday labels and metadata.  
**Density:** Well-organized with generous spacing, clear visual hierarchy, and distinct grouping in cards.  

**States**

- Active member filters with colored icons
- Notification badge on the top right icon

**Good**

- Color-coded dots make it easy to see multiple members' schedules at a glance.
- Quick view toggles (Month, Week, Day) allow flexible planning.

**Not to take**

- App logo
- Specific member names (Alex, Sam, Jordan, etc.)
- Exact dates and event contents
- App brand name

Not found: Z08, Z09, Z10, Z11, Z12, Z13 (see what was not found).

### S03 Book a slot

full sheet; main screen; next to F02, S02.

**The first question here** `first_question`: What the pages say about “Book a slot” stands below. [Usual]

**Content, the most important first** `content`

1. If something goes wrong when you click Reserve, a Reservation Not Completed dialog explains why, such as someone booked the slot first. [Found K008]
2. For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]
3. When a flat reaches its maximum bookings for the year, the booking button shows 'Reached Max Bookings for the Year'. [Found K012]
4. When active bookings reach the limit, the button shows 'Reached Max Booking Limit.'. [Found K013]
5. When you drag a booking onto a taken time, the frame turns red with “Time conflict” and “this slot is already booked”, and the booking goes back when you let go. [Found K016]
6. The booking form shows a warning “This overlaps another booking (…). Pick another time or specialist.” before saving, and the booking won’t save with the message: “This time is already booked. Pick another time or specialist.” [Found K017]
7. Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. [Found K023]
8. Slots already booked at capacity are disabled, and availability is re-checked immediately before confirming so two members cannot grab the same slot. [Found K029]

**States** `states`

1. Full: Grayed-out slots can't be booked because the slot is taken, an event has blocked it, or your household has reached its limit. [Found K009]
2. Full: When a user reaches the active booking limit without the reschedule option, they see an error and cannot create another booking. [Found K026]
3. Full: When a maximum limit is reached, the screen displays 'You have reached the maximum number of booking allowed. No further bookings can be made at this time'. [Found K030]

#### Y03 LaundryShare, Booking a washing machine time slot, Seen, 2026-12-25

Helps S03, F02. Read on page Q001.

A yellow marketing header above a phone screen showing a laundry calendar and a floating booking dialog.

- **Header, 0 to 18% of the height:** title text, centered in the header, about 80% of the width, bold sans-serif font, holds: Book the washing machine in two taps.
- **Phone and Dialog, 18 to 100% of the height:** phone screen, centered inside the yellow background, about 75% of the width, rounded phone frame, holds: calendar view with dates, machine tabs, and time slots; floating dialog card, centered over the phone screen, about 85% of the screen width, rounded white card with soft shadow, holds: Book Washer 1, time range, start time controls, duration controls, and a Book button.

**Fixed:** Phone status bar and top navigation in the background  
**Scrolls:** Calendar grid scrolls vertically  
**Above what:** The white booking dialog floats above the phone screen, which floats above the yellow background.  

**After a touch**

- On Book button: Saves the booking and closes the dialog

**Colours**

- ground: yellow background and white card
- action: light blue for buttons and selection highlights

**Text sizes:** Large bold heading, medium labels for time and controls, small auxiliary text  
**Density:** Comfortable spacing with clear card separation  

**States**

- dialog open
- selected date

**Good**

- The floating dialog clearly focuses the user on the booking action.
- Plus and minus buttons make adjusting time ranges quick and intuitive.

**Not to take**

- App name
- Specific mascot and illustrations

#### Y12 LaundryShare, Washer slot booking and waitlist status, Seen, 2026-12-25

Helps S03, F02. Read on page Q002.

A card showing a booked washer slot with a prominent waitlist action button and explanation.

- **Header, 0 to 20% of the height:** text, top left, large width, plain, holds: Washer 1 title.
- **Details, 20 to 50% of the height:** text, left, medium width, plain, holds: Time range, name, and booked status.
- **Action, 50 to 80% of the height:** pill button, center, about 90% of width, fully rounded pill, light blue filling, holds: Hourglass icon and Join the waitlist text.
- **Footer, 80 to 100% of the height:** text, center, small, plain, holds: Explanatory text about automatic booking if cancelled.

**After a touch**

- On Join the waitlist button: Enters the user into the waitlist for this slot

**Colours**

- ground: off-white
- action: light blue

**Text sizes:** Title large and bold, details medium, button text medium bold, footer small and regular.  
**Density:** Spacious and clean with clear separation.  

**States**

- booked slot
- waitlist available

**Good**

- Clear alternative action when a slot is already taken.
- Helpful explanatory text explains how the waitlist works.

**Not to take**

- Washer 1
- Noah
- LaundryShare texts

#### Y21 Calendar (basic structure), Basic structure

Helps S03. Our own thinking, not a screen of any app.

A strip or grid of days at the top, what happens on the chosen day below.

- **Days, 0 to 22% of the height:** day cell, in a row, holds: weekday and number; marker, under a day with entries.
- **Entries, 22 to 100% of the height:** entry row, full width, holds: time, name, state.

**Fixed:** The days.  
**Scrolls:** The entries of the day, up and down.  

**Good**

- The chosen day is always visible.

Also see the layout references Y08 (under S02).

Not found: Z06, Z14, Z15, Z16, Z17, Z18, Z19 (see what was not found).

### Other layout references

#### Y04 Parkade, Parking spot selection map, Seen, 2026-12-25

Read on page Q005.

A parking map screen showing available spots on a level and a bottom card with details for the selected spot.

- **Header, 0 to 12% of the height:** status bar, top edge, 100% of width, about 4% of height, flat line, holds: time, wifi, battery icons; navigation bar, below status bar, 100% of width, about 8% of height, white background, straight line below, holds: back arrow, title text, subtitle with icon, filter icon.
- **Map view, 12 to 70% of the height:** map canvas, filling the zone, 100% of width, 58% of height, light grey background with floor outline and grid of parking slots, holds: parking layout with grey and green marked spots; dropdown pill, top right over map, about 30% of width, about 7% of height, white pill with rounded corners, subtle shadow, holds: level selector with dropdown arrow.
- **Bottom sheet, 70 to 100% of the height:** drag handle, top center of sheet, about 10% of width, small dark rounded line, holds: none; results counter, top center below handle, about 30% of width, text line, holds: result count text; spot details, bottom section, 100% of width, white card background, holds: (what stands on it is left out: our app does not have it).

**Fixed:** Header and bottom card stay fixed while the map area is viewed.  
**Scrolls:** Map can be panned in multiple directions.  
**Above what:** The level dropdown lies over the map; the bottom sheet lies over the lower part of the map.  

**After a touch**

- On level dropdown: opens a menu to select different parking levels
- On filter icon: opens filtering options for parking spots
- On parking spots on map: updates the bottom card with details for the selected spot

**Colours**

- action: green for available spots and promotional tag
- line: light grey outlines

**Text sizes:** Titles are medium-bold and clear, metadata and tags are small and regular.  
**Density:** Clean and spacious layout with clear distinction between map and details.  

**States**

- selected spot
- available spots highlighted in green

**Good**

- Visual map makes it very easy to locate and choose a specific parking spot.

**Not to take**

- Parkade brand name
- Specific spot numbers and pricing texts

#### Y05 Parkade, Find parking booking form, Seen, 2026-12-25

Read on page Q005.

A parking booking form with location, duration toggle, start/end times, and a promotional notice.

- **Status bar, 0 to 7% of the height:** time and status icons, top edge across the screen, about 5% of height, flat line, holds: time, cellular, wifi, and battery indicators.
- **Header, 7 to 18% of the height:** back link, left, about 15% of width, text link, holds: back navigation text; title, center, about 40% of width, bold text, holds: page title.
- **Parking lot section, 18 to 30% of the height:** section label, top left of the zone, about 30% of width, small text, holds: parking lot label; input box, centered below label, about 90% of width, rounded rectangle with white fill and subtle shadow, holds: location name.
- **Duration section, 30 to 42% of the height:** section label, top left of the zone, about 25% of width, small text, holds: duration label; segmented control, centered below label, about 90% of width, rounded pill container with two options, holds: short-term selected, monthly unselected.
- **Date and time inputs, 42 to 65% of the height:** card container, centered in zone, about 90% of width, rounded white card with horizontal divider line, holds: starting and ending date/time fields.
- **Promo notice, 65 to 85% of the height:** notice card, centered in zone, about 90% of width, rounded rectangle with light green fill, holds: icon, promotion title, description text, and text link.
- **Bottom space, 85 to 100% of the height:** blank space, bottom, 100% of width, white background, holds: cut-off area.

**Fixed:** Status bar and header remain fixed at the top.  
**Scrolls:** Form content fields scroll vertically up and down.  
**Above what:** Cards lie on top of the plain white app background.  

**After a touch**

- On back button: returns to the previous screen
- On segmented control pills: switches between short-term and monthly duration modes
- On learn more link: opens additional discount details

**Colours**

- ground: white for screen background, pale green for notice card background
- action: black for selected pill text, white for selected pill background
- line: light grey for card borders and dividers

**Text sizes:** Medium-sized bold title, small bold section labels, regular text for input values and descriptions.  
**Density:** Comfortable spacing with clear grouping of form controls inside rounded white cards.  

**States**

- Short-term duration option is selected

**Good**

- Form fields are clearly grouped into distinct white cards against the background.
- Segmented control makes duration switching clear and direct.

**Not to take**

- Parkade brand name and specific parking location
- Specific date values and discount terms

#### Y06 Parkade, Support issue selection screen, Seen, 2026-12-25

Read on page Q005.

A support options list with a back link at the top and one selected item.

- **Top bar, 0 to 15% of the height:** status bar, top edge, 100% of width, flat, holds: time, cellular, wifi, and battery icons; text link, left, below status bar, about 15% of width, plain text, holds: Back.
- **Header, 15 to 30% of the height:** heading, center, about 60% of width, plain text, holds: How can we help?.
- **Options list, 30 to 75% of the height:** list row with checkmark, top of the list, 100% of width, row height, white background with thin bottom border and a round green checkmark icon on the right, holds: Someone's in my spot; list row, second in list, 100% of width, row height, white background with thin bottom border, holds: I have a general parking problem; list row, third in list, 100% of width, row height, white background with thin bottom border, holds: I need to cancel a reservation; list row, fourth in list, 100% of width, row height, white background with thin bottom border, holds: I need something else.
- **Blank space, 75 to 100% of the height:** empty background, bottom of screen, 100% width, 25% height, plain white filling, holds: blank space.

**Fixed:** Top bar and header remain fixed.  
**Scrolls:** The options list can scroll vertically if content exceeds height.  
**Above what:** The green checkmark icon lies over the first list row.  

**After a touch**

- On Back link: returns to the previous screen
- On list option: selects the issue and proceeds

**Colours**

- ground: white
- text: black
- action: green for the checkmark icon
- line: light grey for row dividers

**Text sizes:** Heading medium-large and regular, list items medium and regular, Back link small and regular.  
**Density:** Spacious and clean with clear separating lines between options.  

**States**

- selected state on the first option indicated by a green checkmark

**Good**

- Clear choices presented as a list.
- Selected item is immediately obvious with a checkmark icon.

**Not to take**

- Parkade branding
- Specific parking issue option texts

#### Y07 Parkade, Parking reservation and gate control, Seen, 2026-12-25

Read on page Q005.

A parking app screen showing an active reservation with gate opening buttons and upcoming reservations below.

- **Header, 0 to 12% of the height:** status bar, top edge, 100% of width, about 4% of height, flat line, holds: time 9:41, connectivity and battery icons; navigation bar, below status bar, 100% of width, about 8% of height, flat bar, holds: Back link, Park title, Help link.
- **Active reservation section, 12 to 62% of the height:** section title, top left of zone, about 40% of width, plain text, holds: Your reservations; card, center of zone, about 90% of width, about 45% of screen height, rounded rectangle with soft shadow, white filling, holds: Spot name, location details, right arrow, and two green action buttons for opening gates.
- **Upcoming reservations section, 62 to 100% of the height:** section title, top left of zone, about 45% of width, plain text, holds: Upcoming reservations; list rows, below section title, 100% of width, flat rows separated by thin lines, holds: (what stands on it is left out: our app does not have it).

**Fixed:** Status bar and navigation bar stay fixed at the top.  
**Scrolls:** The list of reservations scrolls vertically.  
**Above what:** The active reservation card floats above the background with a shadow.  

**After a touch**

- On Open north gate button: Triggers the opening of the north gate.
- On Open south gate button: Triggers the opening of the south gate.

**Colours**

- ground: white background for screen, light green for buttons
- action: light green

**Text sizes:** Titles are bold and large, secondary text is medium grey, body text is small and regular.  
**Density:** Clean and spacious layout with clear card groupings.  

**Good**

- Active reservation is prominently featured with direct action buttons.
- Clear hierarchy separating current and upcoming reservations.

**Not to take**

- Parkade brand and logo
- Specific spot numbers like Spot 190 and Spot 45
- Garage A and Parkade Apartments names

#### Y09 Harmony Household, Main dashboard home screen, Seen, 2026-12-25

Read on page Q004.

A household management dashboard app screen displaying home health status, active trip, weekly summary, and today's chores.

- **Header, 0 to 9% of the height:** app icon, top left, about 10% of width, rounded square, green gradient, white check icon inside, holds: app logo; household selector, top center, about 40% of width, pill-shaped with icon, text, and dropdown arrow, holds: The Okafor home; search button, top right, about 10% of width, round white button with thin border, holds: magnifying glass icon; notifications button, far top right, about 10% of width, round white button with thin border, holds: bell with dot icon.
- **Greeting, 9 to 17% of the height:** date and greeting text, left side, about 60% of width, plain text, holds: TUESDAY, NOVEMBER 24 and Good evening, Alex; user avatars, right side, about 35% of width, overlapping round colored badges with initials, holds: A, S, J, and +2 indicator.
- **Home Health Card, 17 to 32% of the height:** card container, full width, about 90% width, rounded rectangle, dark brown solid filling, holds: Circular progress ring (79), HOME HEALTH, Holding steady, 4 rooms due soon, and a right arrow.
- **Quick Info Pills, 32 to 40% of the height:** horizontal scrolling pill cards, full width, side by side, variable width per pill, rounded rectangles with light green tint and borders, holds: You're owed CA$220.00 and Tonight: Jollof rice.
- **Trip Status Card, 40 to 50% of the height:** card container, full width, about 90% width, rounded rectangle with light green border and filling, holds: Lake weekend, Day 2 of 4, Today: 10:00 Canoe to the is....
- **This Week Section, 50 to 74% of the height:** section title and badge info, top of section, full width, plain text and pill badge, holds: This week and Next badge: Little helpers 36%; 2x2 grid of metric cards, below title, full width, four rounded white rectangles with thin borders, holds: 5 chores done, 1-day streak, $63 spent on shopping, 2 to use soon.
- **Today Section, 74 to 89% of the height:** section header and toggle, top of section, full width, text, filter buttons and segmented control (Mine/Everyone), holds: (what stands on it is left out: our app does not have it); chore item card, below header, full width, white rounded rectangle card with floating plus button over it, holds: Checkbox icon, Mop the bathroom, CLEANING, Today, floating brown plus button.
- **Bottom Navigation Bar, 89 to 100% of the height:** navigation bar, bottom pinned, full width, white rectangle with top line, holds: Home (selected), Chores, Calendar, Kitchen, Hub with icons and labels.

**Fixed:** Bottom navigation bar and top header  
**Scrolls:** Vertical scrolling for the content area between header and bottom bar  
**Above what:** Floating plus action button sits above the chore cards; top header and bottom nav bar sit above the scrolling content  

**After a touch**

- On Bottom navigation icons: switches main app tab view
- On Mine / Everyone toggle: filters chore list view

**Colours**

- line: very light grey for borders and separators

**Text sizes:** Headings are large and bold, section titles are medium bold, body text is small and regular  
**Density:** Well-spaced with clear padding between distinct widget cards  

**States**

- Home health status ring showing 79
- Trip day progress indicator showing Day 2 of 4
- Streak counter showing 1-day
- Selected tab indicator on Home bottom nav

**Good**

- Clear visual hierarchy using different card background styles for key metrics
- Important health score and active trip are prominently featured at the top
- Quick stats grid gives an immediate overview of weekly performance

**Not to take**

- The Okafor home text and logo
- Specific user names and avatars
- Specific monetary amounts and chores

#### Y10 LaundryShare, Reminder card, Seen, 2026-12-25

Read on page Q002.

A horizontal card featuring a cartoon washing machine icon, a text message, and a rounded action button.

- **Card body, 0 to 100% of the height:** cartoon icon, left side, about 20% of the width, square with rounded corners, holds: a sad-faced washing machine character; text message, top right of the icon, about 70% of the width, regular text line, holds: a notification about laundry still in the machine; pill-shaped button, below the text message, about 55% of the width, fully rounded rectangle, white filling with subtle shadow, holds: call to action to send a friendly reminder.

**Above what:** The white button lies above the card background.  

**After a touch**

- On the white action button: sends a friendly reminder

**Colours**

- ground: light peach
- action: white

**Text sizes:** Medium-sized bold text for the message, medium text for the button.  
**Density:** Spacious and clean layout with ample padding.  

**Good**

- The friendly tone and playful icon reduce friction for a potentially annoying situation.
- Clear, prominent button makes the action obvious.

**Not to take**

- The specific cartoon character
- The exact brand and character name

#### Y13 Harmony Household, Harmony household desktop dashboard home screen, Seen, 2026-12-25

Read on page Q004.

A wide dashboard layout on a computer screen featuring a sidebar navigation, top header, status cards, and a multi-column content area for household management.

- **Top bar, 0 to 9% of the height:** title, left, about 10% of width, plain text, holds: Home; status indicator, center-left, about 5% of width, dot and text, holds: Synced status; search bar, center-right, about 25% of width, rounded pill with border, holds: Search or type a command...; primary action button, right, about 8% of width, rounded rectangle with dark filling, holds: \+ New.
- **Greeting and quick info banner, 9 to 30% of the height:** text greeting, top left, about 30% of width, plain text, holds: Date and good evening greeting with user name; banner card, top right, about 40% of width, rounded rectangle with dark gradient filling, holds: Home health status with score and warning; status chips, bottom left, about 50% of width, small rounded pills with icons, holds: Financial balance, dinner plan, check in.
- **Main content area - upper section, 30 to 40% of the height:** wide feature card, full width, about 95% of width, rounded rectangle with light green tint, holds: Event banner with date and schedule details.
- **Main content area - middle metrics, 40 to 52% of the height:** metrics row, full width, about 95% of width, four separate white rounded cards side by side, holds: Chores done, streak, spending, and items to use soon.
- **Main content area - lower multi-column layout, 52 to 100% of the height:** left column, left, about 32% of width, stacked white cards, holds: (what stands on it is left out: our app does not have it); middle column, center, about 32% of width, stacked white cards with calendar row, holds: Coming up agenda with date selector, chores, and events; right column, right, about 32% of width, stacked white cards with progress bars, holds: Streak stats, weekly report, and member completion bars.

**Fixed:** Sidebar navigation and top header stay fixed while the main content area scrolls.  
**Scrolls:** Main content area scrolls vertically.  
**Above what:** Dropdowns and modals float above the base dashboard layout.  

**After a touch**

- On Sidebar links: Navigates to the selected section
- On \+ New button: Opens creation menu
- On Date chips in Coming up: Switches the agenda view to that day

**Colours**

- ground: light off-white and cream background
- sidebar ground: very light cream with subtle warm tint
- card ground: pure white with soft shadow
- accent: green, orange, blue for indicators and avatars

**Text sizes:** Various sizes from large bold headers to small secondary metadata text, clean sans-serif typeface.  
**Density:** Compact desktop dashboard layout with moderate padding and clean grid alignment.  

**States**

- Synced state indicator
- Active selection in sidebar
- Notification badges on sidebar items
- Paid bill status tag

**Good**

- Clear multi-column grid groups related household information effectively.
- Prominent status cards highlight important household health metrics immediately.

**Not to take**

- Harmony logo
- Specific names like Alex, Sam, Jordan, Mia
- Specific financial amounts and room names
- App-specific icons and color schemes

#### Y14 LaundryShare, QR code invite poster, Seen, 2026-12-25

Read on page Q002.

A centered card showing a mascot, a location title, a prominent QR code, and an alternative text code for joining.

- **Header and mascot, 0 to 35% of the height:** light blue decorative circle, top left corner, about 25% of the width, round shape, flat filling, holds: abstract blue circle shape; mascot illustration, centered, about 25% of the width, cute cartoon washing machine character with arms, legs, and a smiling face, holds: mascot icon.
- **Title, 35 to 45% of the height:** location heading, centered, medium, bold text, holds: place name.
- **QR Code, 45 to 75% of the height:** QR code, centered, about 40% of the width, square black and white grid, holds: scannable QR code.
- **Footer code and instruction, 75 to 100% of the height:** instruction text, centered, small, regular text, holds: instruction to scan; alternative text label, centered below instruction, very small, uppercase spaced out text, holds: alternative text label; join code, centered at bottom, medium, bold spaced out alphanumeric string with dashes, holds: alphanumeric code.

**Above what:** The blue decorative circle and the mascot illustration lie on top of the white card background.  

**Colours**

- ground: white card background on a light cream outer background
- secondary ground: light blue for the mascot and background circle

**Text sizes:** Location title is medium-large and bold; join code is bold with wide letter spacing; instructions are small.  
**Density:** Clean with generous white space and a centered layout.  

**Good**

- Clear visual hierarchy featuring a friendly mascot, bold title, and prominent QR code.
- Provides a text code alternative alongside the QR code for users who cannot scan.

**Not to take**

- The specific mascot illustration
- The QR code image
- The specific text 'Maple Court 12' and 'WASH-L83R'

#### Y15 Harmony Household, Recipe box screen, Seen, 2026-12-25

Read on page Q004.

A recipe box screen featuring tabs, a search header, an import box, filter pills, and a list of recipe cards.

- **Top bar, 0 to 8% of the height:** back arrow, left, about 8% of the width, simple line, holds: back navigation icon; title, left-center, about 30% of the width, text, holds: Recipe box; round button with icon, right, about 10% of the width, round, outlined, holds: search icon; round button with icon, far right, about 10% of the width, round, outlined, holds: notification/profile icon.
- **Sub-navigation tabs, 8 to 16% of the height:** horizontal pill tabs, centered across width, 100% of the width, rounded pill container with one selected dark pill, holds: Meals, Menu, Recipes (selected), Shopping, Pantry.
- **Description text, 16 to 23% of the height:** paragraph, centered, about 90% of the width, text lines, holds: Explanation of what the recipe box is and does.
- **Import section, 23 to 35% of the height:** card container, centered, 90% of the width, rounded rectangle with subtle border and shadow, holds: Paste a recipe link input, Import button, and type family recipe option.
- **Filter chips, 35 to 47% of the height:** horizontal scrolling filter pills, left aligned, running off right, overflowing width, pill shaped outline chips, one filled, holds: All, Suits everyone, Under 500 kcal, High protein, Meat-free.
- **Recipe list, 47 to 88% of the height:** recipe cards, stacked vertically, 90% of the width each, rounded white cards with subtle shadow, holds: Two recipe items with title, ingredients count, time, calories, and thumbnail.
- **Bottom navigation, 88 to 100% of the height:** tab bar, bottom, 100% of the width, rounded floating bar with 5 icons and labels, holds: Home, Chores, Calendar, Kitchen, Hub.

**Fixed:** Top bar, sub-navigation tabs, and bottom navigation bar.  
**Scrolls:** Content between sub-navigation and bottom bar scrolls vertically.  
**Above what:** Floating plus action button lies above the recipe list and bottom bar.  

**After a touch**

- On Tab buttons: Switches between app sections
- On Import button: Imports recipe from pasted link
- On Filter pills: Filters recipe list by selected criteria
- On Recipe cards: Opens individual recipe details

**Colours**

- ground: off-white pale cream background
- action: warm brown for selected elements and buttons
- line: light grey/brown borders

**Text sizes:** Title large and bold, section headers medium bold, body text small regular.  
**Density:** Clean layout with generous whitespace and clear card grouping.  

**States**

- Selected recipe tab
- Active filters
- Floating action button present

**Good**

- Clear categorical tab structure at the top
- Prominent import section makes adding recipes straightforward
- Filter pills allow quick narrowing of recipe lists

**Not to take**

- Harmony Household branding and specific app icons
- Specific recipe titles and images
- Exact brand color palette

#### Y16 LaundryShare, Report machine problem screen, Seen, 2026-12-25

Read on page Q002.

A reporting screen with selectable issue pills, an optional text input, action buttons, and an out-of-order option.

- **Header, 0 to 15% of the height:** title, top left, about 40% of width, plain text with an icon, holds: Washing machine title with basket icon; description, below title, about 90% of width, plain text, holds: Status message regarding reports.
- **Issue selection, 15 to 45% of the height:** section title, top left, about 30% of width, plain text, holds: Question heading; selectable pills, grid layout below heading, variable width per pill, rounded pill shapes, one selected with blue fill and checkmark, holds: Problem categories like won't start, leaking, etc..
- **Optional note, 45 to 60% of the height:** text input field, full width, about 90% of width, rounded rectangle with light border, holds: Placeholder text for adding a note.
- **Actions, 60 to 75% of the height:** cancel button, left side, about 42% of width, rounded pill with outline, holds: Cancel action; submit button, right side, about 42% of width, solid light blue rounded pill, holds: Send report action.
- **Admin action, 75 to 100% of the height:** danger button, centered, about 90% of width, solid light red rounded pill with icon, holds: Mark out of order action; helper text, bottom, about 90% of width, small centered text, holds: Explanation of marking out of order.

**Scrolls:** vertical scrolling if content overflows  
**Above what:** flat components with rounded containers  

**After a touch**

- On issue pill: selects the specific problem category
- On send report button: submits the problem report
- On mark out of order button: flags the machine as out of order

**Colours**

- ground: off-white
- action selected: light blue
- warning action: light red

**Text sizes:** Medium bold titles, regular body text, small helper text  
**Density:** Well-spaced with clear grouping and generous padding  

**States**

- selected state on leaking pill
- empty text input field

**Good**

- Common issues are provided as quick-tap pills to speed up reporting.
- Clear distinction between regular reporting and admin-level out-of-order action.

**Not to take**

- Washer 1
- LaundryShare specific branding and text

#### Y17 Harmony Household, Kid mode dashboard showing points, streak, active jobs, weekly progress, and savings goal, Seen, 2026-12-25

Read on page Q004.

A kid dashboard with a blue header profile section, an encouraging progress card, a job list, weekly star tracker, a savings goal card, and a bottom navigation bar.

- **Header, 0 to 22% of the height:** avatar profile block, top left, about 20% of width, round frame with level indicator, holds: fox character and level number 4; points and greeting, top center, about 40% of width, text block, holds: greeting, total points, streak count, and progress bar; action buttons, top right, about 30% of width, three rounded rectangular buttons stacked vertically, holds: (what stands on it is left out: our app does not have it).
- **Encouragement card, 22 to 33% of the height:** white card, centered, about 90% of width, rounded rectangle with subtle shadow, holds: flexed arm icon, encouraging text, and a circular progress indicator 1/3.
- **My jobs section, 33 to 58% of the height:** section header, top of zone, left and right aligned, about 90% of width, text labels, holds: title 'My jobs' and counter '2 to do'; job card one, below header, about 90% of width, rounded white card with green checkmark action button, holds: job icon, title, reward points, due time, and sub-action; job card two, below job card one, about 90% of width, rounded white card with dashed border, status warning, and green checkmark button, holds: job icon, title, points, status text 'DECLINED - WAITING FOR A GROWN-UP'; completed job label, bottom of zone, about 60% of width, centered text, holds: Done today: Walk the dog.
- **My week section, 58 to 74% of the height:** white card container, centered, about 90% of width, rounded white card, holds: section title 'MY WEEK', star count '2 stars', and a row of day circles from M to S with stars for completed days.
- **Saving for section, 74 to 90% of the height:** saving goal card, centered, about 90% of width, rounded white card, holds: saving title, goal name 'Extra game time', progress bar, and points remaining.
- **Navigation bar, 90 to 100% of the height:** bottom bar, bottom edge, 100% of width, white bar with four tab items, holds: (what stands on it is left out: our app does not have it).

**Fixed:** Bottom navigation bar and blue header background  
**Scrolls:** Content cards between header and navigation bar move up and down vertically  
**Above what:** Header is at the back, cards scroll over the neutral background, bottom navigation floats at the very front  

**Colours**

- ground: rich blue for header, light grey/off-white for main background, pure white for cards
- action: green for completion checkmarks, yellow-orange for saving progress bar
- warning: light orange/tan for declined status background

**Text sizes:** Large bold headers for section titles and points, medium weight for job titles, small regular text for dates and captions  
**Density:** Well-spaced layout with distinct white cards providing clear visual separation  

**States**

- Selected tab (My jobs)
- Level 4 badge indicator
- Declined job warning state
- Completed daily stars

**Good**

- Points and streak status are prominently displayed at the top for immediate motivation
- Clear separation of tasks and rewards using card containers
- Status indicators clearly show when a task requires adult attention

**Not to take**

- App brand name Harmony Household
- Specific fox avatar and character illustrations
- Specific chore titles like 'Feed the dog' and 'Tidy your room'
- Specific reward 'Extra game time'

#### Y18 Harmony Household, Trip planning and itinerary screen, Seen, 2026-12-25

Read on page Q004.

A two-column layout with a left navigation sidebar, a trip list on the left, and a detailed trip view with an itinerary on the right.

- **Top bar, 0 to 8% of the height:** breadcrumb and title, left, about 20% of width, plain text, holds: Hub \> Trips; action buttons, right, about 30% of width, rounded pills and icons, holds: (what stands on it is left out: our app does not have it).
- **Header and Action, 8 to 18% of the height:** title and description, top left, about 40% of width, plain text, holds: Trips heading and subtitle; action button, top right, about 15% of width, dark rounded pill, holds: \+ Plan a trip button.
- **Trip list and Trip details, 18 to 100% of the height:** trip cards, left column, about 35% of width, rounded white cards with borders, holds: List of trips with progress bars and member avatars; trip details and itinerary, right column, about 60% of width, rounded white card containers, holds: Selected trip summary, tabs, add plan form, and daily itinerary list.

**Fixed:** The left navigation sidebar and the top navigation bar stay fixed.  
**Scrolls:** The trip list and trip details scroll vertically.  
**Above what:** Sidebar and top bar lie above the main content area.  

**After a touch**

- On \+ Plan a trip button: Opens the trip creation flow
- On Itinerary tab: Displays the itinerary view for the selected trip

**Colours**

- ground: off-white and white
- action: terracotta brown
- line: light grey

**Text sizes:** Page titles are large and bold, section headers are medium bold, body text is small and regular.  
**Density:** Spacious and cleanly organized with clear white space and cards.  

**States**

- Active day highlighted with green badge
- Selected trip card
- Notification badge with count

**Good**

- Clear division between trip list and active trip details.
- Visual progress indicators for days and tasks.

**Not to take**

- Brand logo
- Specific trip names and dates
- User avatars

#### Y19 Harmony Household, Kid bank management screen, Seen, 2026-12-25

Read on page Q004.

A sidebar navigation on the left and a detailed kid bank dashboard on the right with child balance cards and a transaction history table.

- **Top bar, 0 to 8% of the height:** breadcrumb and sync status, left and center, about 40% of the width, flat white bar, holds: Hub \> Kid bank and synced indicator; search bar and action buttons, right, about 40% of the width, rounded input field and buttons, holds: search input, new button, and profile menu.
- **Header and Kid Cards, 8 to 32% of the height:** page title and description, top left, about 50% of the width, plain text, holds: Kid bank title and points conversion rule; allowance button, top right, about 12% of the width, outlined pill button, holds: Allowance action; kid profile cards, below the title, side by side, about 70% of the width combined, rounded rectangle cards with soft shadow and colored borders, holds: Child name, avatar, points balance, cash value, and held points.
- **Statement and Table Header, 32 to 43% of the height:** statement summary, left, about 50% of the width, plain text with avatar, holds: Child statement overview and statistics; table column headers, bottom of the zone, 100% of the content width, thin dividing line and uppercase text, holds: Description, Date, Points, Balance.
- **Transactions list, 43 to 100% of the height:** transaction rows, stacked vertically, 100% of the content width, list items separated by thin lines, holds: Icon, chore or reward description, status, date, points, and running balance.

**Fixed:** The left sidebar and top navigation bar stay fixed while the main content area scrolls.  
**Scrolls:** The transaction history list scrolls vertically.  
**Above what:** Top navigation bar and left sidebar lie above the scrolling main content area.  

**After a touch**

- On sidebar menu items: navigates to the corresponding app section
- On kid cards: switches the displayed statement to that child

**Colours**

- ground: white and very light off-white
- sidebar ground: very light beige
- line: light grey

**Text sizes:** Large bold headers, medium subheadings and table labels, small regular text for dates and descriptions.  
**Density:** Generous spacing and padding with a clean, structured table layout.  

**States**

- selected sidebar item
- held points badge
- waiting for approval status

**Good**

- Kid balances and held points are clearly highlighted at the top.
- The transaction table provides a clean history of earnings and payouts.

**Not to take**

- Harmony logo and app name
- Specific children names and avatars
- Specific transaction texts and dates

#### Y20 Harmony Household, Household dashboard / tablet view, Seen, 2026-12-25

Read on page Q004.

A tablet dashboard divided into multiple cards showing household progress, next events, chores, and shopping lists across columns.

- **Header, 0 to 12% of the height:** text, top left, about 20% of width, plain text, holds: Greeting, large time display, and date; buttons, top right, about 15% of width, round outlined icons, holds: Display, view, and close control icons.
- **Progress, 12 to 30% of the height:** card, full width, 100% of width, rounded rectangle, white filling, soft shadow, holds: Today's progress section with member avatars, initials, names, and completion counter.
- **Overview Cards, 30 to 45% of the height:** cards, three side-by-side columns, divided across width, rounded rectangles, white and yellow-tinted fillings, holds: Next up event, star of the week, and upcoming reminder.
- **Main Content, 45 to 100% of the height:** cards and lists, three columns layout, 100% height of lower section, rounded rectangular cards with internal list items, holds: Today schedule, coming up events, chores list with checkboxes and assignees, meals today, and things to buy tags.

**Fixed:** Top header and progress bar stay fixed.  
**Scrolls:** Content columns scroll vertically if needed.  
**Above what:** Cards float on top of the off-white background.  

**Colours**

- ground: off-white / cream
- card ground: white and pale yellow
- accent: blue, brown, red, orange

**Text sizes:** Time is very large and bold, section headers are medium uppercase, list items are regular size.  
**Density:** Clean and spacious, structured into well-defined cards.  

**States**

- overdue tag on a chore
- avatar progress rings

**Good**

- Information is categorized cleanly into distinct cards, making it easy to see schedules and chores at a glance.

**Not to take**

- Specific family name 'The Okafor home'
- Member names (Alex, Sam, Jordan, Mia, Leo)
- Specific chore and meal items
- App icons and logo

## 7. Real content

### J01 Flat

full sheet; about T02; next to F01, S02.

Not found: Z03 (see what was not found).

### J02 Machine

full sheet; about T04; next to F01, S02.

Not found: Z04 (see what was not found).

### J03 Booking

full sheet; about T05; next to F01, F02, S02, S03.

**Values** `values`

1. **Booking, usual value:** To cancel a reservation, tap on the Park tab, tap the reservation, tap Manage Reservation, and tap Cancel Reservation. [Found K006]
2. **Booking, usual value:** Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. [Found K023]

### J04 Closed day

full sheet; about T07; next to F01, S02.

**Figures** `figures`

1. **Closed day:** Bookings from the app are refused on a closed day, and the reason is shown. [Found K024]

## 8. Build hints

### H01 Messages to the phone

full sheet.

A hint, not a fixed version: whether it runs in Expo Go is not stated.

Not found: Z01 (see what was not found).

### H02 Choosing a day or a time slot

full sheet; next to S02, S03, F01, F02, P02.

A hint, not a fixed version: whether it runs in Expo Go is not stated; helps S02, S03, F01, F02, P02, M01, M02, M03.

**What is offered** `offers`

1. To cancel a reservation, tap on the Park tab, tap the reservation, tap Manage Reservation, and tap Cancel Reservation. [Found K006]
2. Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. [Found K023]

### H03 Keeping data on the phone

full sheet; next to S02, S03, F01.

A hint, not a fixed version: whether it runs in Expo Go is not stated; helps S02, S03, F01.

Not found: Z02 (see what was not found).

## 9. Offers, checks and what was not found

### Guessed figures against what was found

#### R01 From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock: not found

Ours: Our guess: From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock. On Sundays there is no slot. Figures: 3 hours for one slot; 5 slots for one open day Features: F01 See who washes when; F02 Book a time to wash Screens: S02 Plan; S03 Book a slot

Not found: Z05 (see what was not found).

#### R02 In one slot a washing machine belongs to at most one flat. When two flats tap at the same moment, the booking: not found

Ours: Our guess: In one slot a washing machine belongs to at most one flat. When two flats tap at the same moment, the booking that arrives first counts, and the other flat reads on the screen that the slot has just been taken. Figures: 1 flat for one washing machine in one slot Features: F02 Book a time to wash Screens: S03 Book a slot

**Found** `lines`

1. For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." [Found K011]
2. When you drag a booking onto a taken time, the frame turns red with “Time conflict” and “this slot is already booked”, and the booking goes back when you let go. [Found K016]
3. The booking form shows a warning “This overlaps another booking (…). Pick another time or specialist.” before saving, and the booking won’t save with the message: “This time is already booked. Pick another time or specialist.” [Found K017]

#### R04 A booking counts towards the 2 until its slot ends. One that is cancelled or has fallen away stops counting at: not found

Ours: Our guess: A booking counts towards the 2 until its slot ends. One that is cancelled or has fallen away stops counting at once. Both bookings may lie in the same slot, one on each washing machine. Figures: 2 bookings for one flat at a time, as in R03 Screens: S03 Book a slot

**Found** `lines`

1. Canceled, rejected, pending and past bookings do not count toward the active booking limit. [Found K025]

#### R07 The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be b: mixed

Ours: Our guess: The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be booked in a slot that has already begun, until that slot ends. Figures: 14 days for shown and open for booking, today included Features: F01 See who washes when; F02 Book a time to wash Screens: S02 Plan; S03 Book a slot

**Found** `lines`

1. The default booking limit is 60 days in advance. [Found K015]
2. Laundry apps allow booking 7 or 14 days ahead according to the rules. [Found K020]

#### R14 The caretaker can close any day except Sundays, from today up to 365 days ahead, and open it again. On a close: not found

Ours: Our guess: The caretaker can close any day except Sundays, from today up to 365 days ahead, and open it again. On a closed day nothing can be booked. Bookings on it whose slot has not ended fall away, and the flats concerned get a message. Public holidays are open unless the caretaker closes them. Figures: 365 days for how far ahead a day can be closed Screens: S02 Plan

**Found** `lines`

1. Bookings from the app are refused on a closed day, and the reason is shown. [Found K024]

#### R23 The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at.: not found

Ours: Our guess: The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at. Figures: 0 o'clock for deletion of the day that ended Features: F01 See who washes when Screens: S02 Plan

**Found** `lines`

1. Other residents only see that a time slot is unavailable and do not see the name or unit number of the resident who booked it. [Found K021]
2. The task to automatically anonymise past booking data runs every night at approximately midnight. [Found K022]

#### R25 A change made on one phone shows on every other phone that has the plan, a booking or a slot open within 10 se: fits

Ours: Our guess: A change made on one phone shows on every other phone that has the plan, a booking or a slot open within 10 seconds. Figures: 10 seconds for until a change shows on other phones Features: F01 See who washes when; F02 Book a time to wash Screens: S02 Plan; S03 Book a slot

**Found** `lines`

1. Tasks, lists, meals, and alerts update live for everyone. [Found K005]
2. The check and save happen together, so even two saves for the same time at the same moment can’t both go through. [Found K018]
3. Schedule changes mirror to destination calendars within seconds, typically completing within a few seconds of the original change. [Found K027]

### Answers to the look-ups

#### L01 How do 3 to 5 known apps for shared laundry rooms show free and booked times and how do they

Question: Please look up: How do 3 to 5 known apps for shared laundry rooms show free and booked times, and how do they handle a dryer? A good answer names each app, its main view and how many touches a booking takes. Where: any country, apps with an English version Helps: S02 Plan; S03 Book a slot

**In short** `in_short`: Users can wash and dry in one go by booking a dryer right after the wash. [Found K002]

**Lines** `lines`

1. Appliances such as tumble dryers, drying rooms or extra washers can be added, each getting its own calendar with its own rules and quiet hours. [Found K003]

Helps S02, S03.

#### L02 How many days ahead and up to how long before the start do laundry rooms in shared houses usually allow

Question: Please look up: How many days ahead, and up to how long before the start, do laundry rooms in shared houses usually allow booking and cancelling? A good answer gives the figures of at least 5 houses or apps. Where: Europe Helps: R07 The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be booked in a slot that has already begun, until that

**In short** `in_short`: The default booking limit is 60 days in advance. [Found K015]

**Lines** `lines`

1. Laundry apps allow booking 7 or 14 days ahead according to the rules. [Found K020]

Helps R07, R10.

#### L03 What must an app say and do about personal data when it shows neighbours which flat washes when without names

Question: Please look up: What must an app say and do about personal data when it shows neighbours which flat washes when, without names? A good answer names the duty, the text needed and how long data may be kept. Where: \[country of the house\] Helps: R09 Everybody in the house sees which flat has booked which washing machine and which flat has the dryer. Names of persons appear nowhere.; R23 The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at.

**In short** `in_short`: Other residents only see that a time slot is unavailable and do not see the name or unit number of the resident who booked it. [Found K021]

Helps R09, R23.

### Not found

- **Z01** (H01): Nothing was found for: Messages to the phone. Searches tried: react native push notification background handler; react native async storage offline data.
- **Z02** (H03): Nothing was found for: Keeping data on the phone. Searches tried: react native push notification background handler; react native async storage offline data.
- **Z03** (J01): Nothing was found for: Flat. Searches tried: tenant list and equipment status data fields.
- **Z04** (J02): Nothing was found for: Machine. Searches tried: tenant list and equipment status data fields.
- **Z05** (R01): Nothing was found for: From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock. Searches tried: daily time slots schedule hours.
- **Z06** (S03): Two apps that show how they lay out a screen like “Book a slot”. One of the apps looked at: no other picture and no page that describes one was found. Searches tried: booking conflict slot already taken message; selected amenity item visual indicator; maximum booking limit reached message; daily time slots schedule hours; how to cancel laundry booking; shared laundry room booking app dryer status.
- **Z07** (LOOK): Everything about “The look”
- **Z08** (S02): The screen when it is: empty
- **Z09** (S02): The screen when it is: loading
- **Z10** (S02): The screen when it is: loading has failed
- **Z11** (S02): The screen when it is: without internet
- **Z12** (S02): The screen when it is: too late, or somebody was faster
- **Z13** (S02): Two layouts of our own for this screen
- **Z14** (S03): The screen when it is: empty
- **Z15** (S03): The screen when it is: loading
- **Z16** (S03): The screen when it is: loading has failed
- **Z17** (S03): The screen when it is: without internet
- **Z18** (S03): The screen when it is: too late, or somebody was faster
- **Z19** (S03): Two layouts of our own for this screen

## 10. Finds

| No. | Fact | Quote | App | Page | Date |
| --- | --- | --- | --- | --- | --- |
| K001 | Book in two taps: see who has the washer or dryer and when, day by day, tap a free slot, adjust the time if you like, and you are done. | "BOOK IN TWO TAPS • See who has the washer or dryer and when, day by day • Tap a free slot, adjust the time if you like, done" | LaundryShare | [Q001](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K002 | Users can wash and dry in one go by booking a dryer right after the wash. | "Wash and dry in one go: book a dryer right after your wash" | LaundryShare | [Q001](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) | 2026-12-25 |
| K003 | Appliances such as tumble dryers, drying rooms or extra washers can be added, each getting its own calendar with its own rules and quiet hours. | "add as many appliances as you need – tumble dryers, drying rooms or extra washers. Each one gets its own calendar with its own rules and quiet hours." | WashWash | [Q003](<https://washwash.app/en>) | 2026-12-25 |
| K004 | Set up steps: Step 1 open washwash.app and create a new project, Step 2 set number of flats and quiet hours, Step 3 share the key via WhatsApp, SMS or a link, Step 4 everyone picks their flat and books. | "Step 1:\*\* Open washwash.app and create a new project for your building. \*\*Step 2:\*\* Set the number of flats and quiet hours. \*\*Step 3:\*\* Share the key with your neighbours via WhatsApp, SMS or a link. \*\*Step 4:\*\* Everyone picks their flat and books laundry slots in the calendar. Done!" | WashWash | [Q003](<https://washwash.app/en>) | 2026-12-25 |
| K005 | Tasks, lists, meals, and alerts update live for everyone. | "Tasks, lists, meals, and alerts update live for everyone." | Harmony Household | [Q004](<https://harmonyhousehold.app/>) | 2026-12-25 |
| K006 | To cancel a reservation, tap on the Park tab, tap the reservation, tap Manage Reservation, and tap Cancel Reservation. | "1\. Tap on the Park tab. 2. Tap the reservation. 3. Tap \*\*Manage Reservation.\*\* 4. Tap \*\*Cancel Reservation\*\*." | Parkade | [Q011](<https://help.parkade.com/en/articles/17314011-new-to-parkade-start-here>) | 2026-12-10 |
| K007 | Pull down on the Amenities page or an amenity's calendar on a phone to refresh it. | "Pull down on the Amenities page or an amenity's calendar on a phone to refresh it." | - | [Q019](<https://support.communitrak.com/en/articles/16-browsing-and-reserving-amenities>) | 2026-05-27 |
| K008 | If something goes wrong when you click Reserve, a Reservation Not Completed dialog explains why, such as someone booked the slot first. | "If something goes wrong when you click Reserve, a \*\*Reservation Not Completed\*\* dialog explains why. For example, your card was declined, someone booked the slot first, or there aren't enough spots left for your party." | - | [Q019](<https://support.communitrak.com/en/articles/16-browsing-and-reserving-amenities>) | 2026-05-27 |
| K009 | Grayed-out slots can't be booked because the slot is taken, an event has blocked it, or your household has reached its limit. | "Grayed-out slots can't be booked. The slot is taken, an event has blocked it, or your household has reached its limit." | - | [Q019](<https://support.communitrak.com/en/articles/16-browsing-and-reserving-amenities>) | 2026-05-27 |
| K010 | When a slot is booked by someone, it shows as booked for other tenants before they try to reserve it. | "if a tenant from Building A is reserving an amenity for 1:00 pm, it will show this slot as booked for the tenants from Building B even before they attempt to make a reservation." | - | [Q021](<https://managego.com/help/concierge/how-to-use-shared-calendars-for-amenity-bookings>) | 2026-12-25 |
| K011 | For free meetings, the second client sees an error message saying "Sorry! The slot that you've selected already got booked by someone else. Please book another slot." | "The error message will say: “Sorry! The slot that you've selected already got booked by someone else. Please book another slot.”" | - | [Q023](<https://help.neetocal.com/articles/slot-taken-error>) | 2026-12-25 |
| K012 | When a flat reaches its maximum bookings for the year, the booking button shows 'Reached Max Bookings for the Year'. | "“Reached Max Bookings for the Year”" | - | [Q026](<https://myurbi.co/help/urbi-app-and-portal/understanding-amenity-booking-rules-in-the-urbi-app-265>) | 2026-08-13 |
| K013 | When active bookings reach the limit, the button shows 'Reached Max Booking Limit.'. | "“Reached Max Booking Limit.”" | - | [Q026](<https://myurbi.co/help/urbi-app-and-portal/understanding-amenity-booking-rules-in-the-urbi-app-265>) | 2026-08-13 |
| K014 | Time slots that are already full will be disabled and greyed out. | "Time slots that are already full will be \*\*disabled\*\* (greyed out)." | - | [Q026](<https://myurbi.co/help/urbi-app-and-portal/understanding-amenity-booking-rules-in-the-urbi-app-265>) | 2026-08-13 |
| K015 | The default booking limit is 60 days in advance. | "The default is 60 days." | - | [Q028](<https://help.tidycal.com/article/766-how-far-in-advance-can-clients-book-me>) | 2026-11-26 |
| K016 | When you drag a booking onto a taken time, the frame turns red with “Time conflict” and “this slot is already booked”, and the booking goes back when you let go. | "When you drag a booking onto a taken time, the frame turns red with “Time conflict” and “this slot is already booked”, and the booking goes back when you let go." | - | [Q029](<https://bookly.me/help/calendar/booking-conflicts-and-warnings>) | 2026-11-11 |
| K017 | The booking form shows a warning “This overlaps another booking (…). Pick another time or specialist.” before saving, and the booking won’t save with the message: “This time is already booked. Pick another time or specialist.” | "In the booking form, a warning “This overlaps another booking (…). Pick another time or specialist.” appears before saving, and the booking won’t save: “This time is already booked. Pick another time or specialist.”" | - | [Q029](<https://bookly.me/help/calendar/booking-conflicts-and-warnings>) | 2026-11-11 |
| K018 | The check and save happen together, so even two saves for the same time at the same moment can’t both go through. | "The check and the save happen together, so even two saves for the same time at the same moment can’t both go through." | - | [Q029](<https://bookly.me/help/calendar/booking-conflicts-and-warnings>) | 2026-11-11 |
| K019 | The typography style uses an oversized serif display with monospaced labels for a paper list appearance. | "oversized serif display with monospaced labels, hairline grids, indexed sections, strict asymmetric composition." | - | [Q031](<https://github.com/madebymustafa/design-taste/blob/main/skills/editorial-minimal/SKILL.md>) | 2026-12-25 |
| K020 | Laundry apps allow booking 7 or 14 days ahead according to the rules. | "Book ahead\*\*: 7 or 14 days is plenty for laundry." | - | [Q032](<https://bookpoint.app/en/help/laundry-room-rules>) | 2026-12-25 |
| K021 | Other residents only see that a time slot is unavailable and do not see the name or unit number of the resident who booked it. | "other residents only see that a time slot is unavailable, while authorized staff and management see the unit and contact details needed for operations." | - | [Q033](<https://mycondobase.com/features/amenity-booking>) | 2026-12-25 |
| K022 | The task to automatically anonymise past booking data runs every night at approximately midnight. | "When enabled, the system runs a task every night at approximately midnight." | - | [Q034](<https://help.mypcbooking.com/en/article/what-is-data-anonymisation>) | 2026-12-25 |
| K023 | Step 4: Choose a time slot under Available Times. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted. | "Choose a time slot under \*\*Available Times\*\*. Each slot is shown as a start and end time, such as 12:00-13:00. The slot you pick is highlighted." | - | [Q036](<https://support.mybos.com/knowledge-base/resident-web-portal-creating-amenity-booking>) | 2026-12-25 |
| K024 | Bookings from the app are refused on a closed day, and the reason is shown. | "Bookings from the app are refused on a closed day, and the reason is shown." | - | [Q038](<https://myurbi.co/help/amenities/how-to-edit-amenity-settings-208>) | 2026-08-13 |
| K025 | Canceled, rejected, pending and past bookings do not count toward the active booking limit. | "Canceled, rejected, pending and past bookings do not count." | - | [Q039](<https://cal.com/help/event-types/booker-active-booking-limit>) | 2026-11-10 |
| K026 | When a user reaches the active booking limit without the reschedule option, they see an error and cannot create another booking. | "Without the reschedule option, someone who reaches the limit sees an error and cannot create another booking for that Link." | - | [Q039](<https://cal.com/help/event-types/booker-active-booking-limit>) | 2026-11-10 |
| K027 | Schedule changes mirror to destination calendars within seconds, typically completing within a few seconds of the original change. | "When you create, update, or delete an event on a source calendar, the corresponding change appears on the destination calendar almost immediately. How it works 1. You create or modify an event on a connected Google Calendar. 2. Google notifies 2calendars that a change occurred. 3. 2calendars reads the updated event details from the source calendar. 4. A mirrored block is created, updated, or removed on the destination calendar. This process typically completes within a few seconds of the original change." | - | [Q040](<https://2calendars.app/support/real-time-sync>) | 2026-12-25 |
| K028 | On the booking page a day is grey and cannot be picked when it has no bookable times. | "On the booking page a day is grey and cannot be picked when it has no bookable times: a weekday without a shift, a day outside the shift's season, an exception that closes every shift, or a special period that closes the day or online booking." | - | [Q041](<https://vendion.com/en/support/knowledge-base/table-booking/exceptions-closed-days>) | 2026-12-02 |
| K029 | Slots already booked at capacity are disabled, and availability is re-checked immediately before confirming so two members cannot grab the same slot. | "Slots already booked at capacity (based on \`max_colliding_bookings\`) are disabled. URBI re-checks availability immediately before confirming so two members cannot grab the same slot." | - | [Q044](<https://myurbi.co/help/amenities/amenity-bookings-on-urbi-mobile-269>) | 2026-08-13 |
| K030 | When a maximum limit is reached, the screen displays 'You have reached the maximum number of booking allowed. No further bookings can be made at this time'. | "Once you reach the maximum limit, no additional bookings can be made online and "\*You have reached the maximum number of booking allowed. No further bookings can be made at this time\*" is displayed." | - | [Q047](<https://patientservices.helpscoutdocs.com/article/129-why-do-i-have-a-message-about-maximum-booking-allowed>) | 2017-11-14 |

## 11. Sources

- Q001 [LaundryShare: Laundry Room](<https://apps.apple.com/us/app/laundryshare-laundry-room/id6814963900?uo=4>) (store, LaundryShare, read 2026-12-25)
- Q005 [Parkade: Park at your building](<https://apps.apple.com/us/app/parkade-park-at-your-building/id1450330924?uo=4>) (store, Parkade, read 2026-12-25)
- Q002 [LaundryShare](<https://laundryshare.fyi>) (maker, LaundryShare, read 2026-12-25)
- Q003 [WashWash – The Free Laundry Room Scheduler for Your Apartment Building](<https://washwash.app/en>) (maker, WashWash, read 2026-12-25)
- Q004 [Harmony Household \| Shared Household & Chore App](<https://harmonyhousehold.app/>) (maker, Harmony Household, read 2026-12-25)
- Q006 [Home \| ParkadeHQ Help Center](<https://help.parkade.com/>) (help, Parkade, read 2026-12-25)
- Q008 [Free Chore Split Calculator: See Who Does More (No Sign-up)](<https://harmonyhousehold.app/fair-effort-chore-calculator>) (maker, Harmony Household, read 2026-12-25)
- Q009 [Hosting \| ParkadeHQ Help Center](<https://help.parkade.com/en/collections/19769920-hosting>) (help, Parkade, read 2026-12-25)
- Q010 [Getting Started \| ParkadeHQ Help Center](<https://help.parkade.com/en/collections/19769917-getting-started>) (help, Parkade, read 2026-12-25)
- Q011 [New to Parkade? Start here!](<https://help.parkade.com/en/articles/17314011-new-to-parkade-start-here>) (help, Parkade, read 2026-12-25, published 2026-12-10)
- Q014 [Using Parkade without a smartphone](<https://help.parkade.com/en/articles/17316433-using-parkade-without-a-smartphone>) (help, Parkade, read 2026-12-25, published 2026-11-17)
- Q013 [Requiring FaceID to open Parkade \| ParkadeHQ Help Center](<https://help.parkade.com/en/articles/17331903-requiring-faceid-to-open-parkade>) (help, Parkade, read 2026-12-25, published 2026-10-04)
- Q016 [Parkade \| #1 Multifamily Parking Management Software](<https://parkade.com>) (maker, Parkade, read 2026-12-25)
- Q017 [hellotonic.com/assets/case-studies/parkade.pdf](<https://hellotonic.com/assets/case-studies/parkade.pdf>) (story, Parkade, read 2026-12-25)
- Q019 [Browsing and Reserving Amenities](<https://support.communitrak.com/en/articles/16-browsing-and-reserving-amenities>) (help, read 2026-12-25, published 2026-05-27)
- Q020 [When the wifi drops — offline mode](<https://thezi.app/help/offline>) (help, read 2026-12-25)
- Q021 [How to use shared calendars for amenity bookings – ManageGo](<https://managego.com/help/concierge/how-to-use-shared-calendars-for-amenity-bookings>) (help, read 2026-12-25)
- Q022 [Booking Amenities When Scheduling Activities](<https://support-community.cubigo.com/hc/en-us/articles/32290868171932-Booking-Amenities-When-Scheduling-Activities>) (help, read 2026-12-25, published 2026-12-03)
- Q023 [What is slot taken error? \| NeetoCal](<https://help.neetocal.com/articles/slot-taken-error>) (help, read 2026-12-25)
- Q024 [Wander \| Find your happy place](<https://wander.com/help/collections/wander-cave-creek/how-to-use-the-washer-and-dryer-at-wander-cave-creek>) (help, read 2026-12-25)
- Q025 [How to select select amenities and display them on your website?](<https://manual.bookingsync.com/hc/en-us/articles/360005323573-How-to-select-select-amenities-and-display-them-on-your-website>) (help, read 2026-12-25, published 2022-12-14)
- Q026 [Understanding Amenity Booking Rules in the URBI App](<https://myurbi.co/help/urbi-app-and-portal/understanding-amenity-booking-rules-in-the-urbi-app-265>) (help, read 2026-12-25, published 2026-08-13)
- Q027 [Setting and editing your basic availability](<https://help.acuityscheduling.com/hc/en-us/articles/27016341585421-Setting-and-editing-your-basic-availability>) (help, read 2026-12-25, published 2025-12-22)
- Q028 [How far in advance can clients book me?](<https://help.tidycal.com/article/766-how-far-in-advance-can-clients-book-me>) (help, read 2026-12-25, published 2026-11-26)
- Q029 [Time conflicts, breaks and time off in the calendar \| Bookly](<https://bookly.me/help/calendar/booking-conflicts-and-warnings>) (help, read 2026-12-25, published 2026-11-11)
- Q030 [How do I cancel an upcoming pickup?](<https://support.2ulaundry.com/hc/en-us/articles/20110363169421-How-do-I-cancel-an-upcoming-pickup>) (help, read 2026-12-25, published 2026-12-01)
- Q031 [design-taste/skills/editorial-minimal/SKILL.md at main · madebymustafa/design-taste](<https://github.com/madebymustafa/design-taste/blob/main/skills/editorial-minimal/SKILL.md>) (docs, read 2026-12-25)
- Q032 [Fair rules for a shared laundry room](<https://bookpoint.app/en/help/laundry-room-rules>) (help, read 2026-12-25)
- Q033 [Condo Amenity, Party Room & Elevator Booking Software \| MyCondoBase](<https://mycondobase.com/features/amenity-booking>) (other, read 2026-12-25)
- Q034 [What is Data Anonymisation](<https://help.mypcbooking.com/en/article/what-is-data-anonymisation>) (help, read 2026-12-25)
- Q035 [Offline Transactions](<https://tanstack.com/db/latest/docs/guides/offline-transactions>) (docs, read 2026-12-25)
- Q036 [Resident Web Portal - Creating an Amenity Booking](<https://support.mybos.com/knowledge-base/resident-web-portal-creating-amenity-booking>) (help, read 2026-12-25)
- Q037 [How do I add equipment? \| TenantCloud Help Center](<https://support.tenantcloud.com/en/articles/11934026-how-do-i-add-equipment>) (help, read 2026-12-25)
- Q038 [How to edit bookable resource settings](<https://myurbi.co/help/amenities/how-to-edit-amenity-settings-208>) (help, read 2026-12-25, published 2026-08-13)
- Q039 [Booker Active Booking Limit](<https://cal.com/help/event-types/booker-active-booking-limit>) (help, read 2026-12-25, published 2026-11-10)
- Q040 [How real-time sync works](<https://2calendars.app/support/real-time-sync>) (help, read 2026-12-25)
- Q041 [Manage Exceptions & Closed Days \| Vendion](<https://vendion.com/en/support/knowledge-base/table-booking/exceptions-closed-days>) (help, read 2026-12-25, published 2026-12-02)
- Q042 [ResDiary Plus IOS - Switching to Offline Mode](<https://resdiary.freshdesk.com/en/support/solutions/articles/4000124027-resdiary-plus-ios-offline-mode>) (help, read 2026-12-25)
- Q043 [How do I use shared calendars for amenities? – ManageGo](<https://managego.com/help/amenities/how-to-use-shared-calendars>) (help, read 2026-12-25)
- Q044 [Amenity bookings on URBI mobile](<https://myurbi.co/help/amenities/amenity-bookings-on-urbi-mobile-269>) (help, read 2026-12-25, published 2026-08-13)
- Q045 [Install a stacking kit on your Samsung washer and dryer](<https://samsung.com/us/support/answer/ANS10001027>) (help, read 2026-12-25, published 2024-04-10)
- Q046 [Guest App](<https://support.holidayhero.com/the-basics/amenities/guest-app>) (help, read 2026-12-25, published 2025-02-25)
- Q047 [Why do I have a message about Maximum Booking Allowed?](<https://patientservices.helpscoutdocs.com/article/129-why-do-i-have-a-message-about-maximum-booking-allowed>) (help, read 2026-12-25, published 2017-11-14)
- Q048 [Multiple time slots per day](<https://cal.com/help/availabilities/multiple-slots>) (help, read 2026-12-25, published 2026-11-05)
- Q049 [Limit future bookings](<https://cal.com/help/event-types/limit-future-bookings>) (help, read 2026-12-25, published 2026-11-05)
- Q050 [A facility booking conflicts with another booking](<https://nizamos.ca/help/facility-booking-conflict>) (help, read 2026-12-25, published 2026-10-16)
- Q051 [Can I Change or Cancel My Booking? \| Easy Day Laundry Help](<https://easydaylaundry.com/help/booking-scheduling/change-cancel>) (help, read 2026-12-25)
- Q052 [hallmark/skills/hallmark/references/themes/newsprint.md at main · Nutlope/hallmark](<https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/references/themes/newsprint.md>) (docs, read 2026-12-25)
- Q053 [Sharing common rooms fairly in your building](<https://bookpoint.app/en/help/share-common-rooms-fairly>) (help, read 2026-12-25)
- Q054 [ping-services.ams3.cdn.digitaloceanspaces.com/Uploads/AmenityBookingApp/PrivacyPolicy.pdf](<https://ping-services.ams3.cdn.digitaloceanspaces.com/Uploads/AmenityBookingApp/PrivacyPolicy.pdf>) (other, read 2026-12-25, published 2024-11-07)
- Q055 [Clean History custom feature - Clean History custom feature - SimplyBook.me](<https://help.simplybook.me/wiki/Clean_History_custom_feature/en>) (help, read 2026-12-25)
- Q056 [React Native · Learn once, write anywhere](<https://reactnative.dev/docs/pushnotificationios.html>) (docs, read 2026-12-25, published 2026-12-09)
- Q057 [Cancel an amenity booking](<https://maxcondoclub.com/help/resident-portal/cancel-an-amenity-booking>) (help, read 2026-12-25, published 2026-11-19)
- Q058 [Business Intelligence Facility Tenant Lifecycle Data Model Best Practices](<https://help.storedge.com/storable-edge/edge-product-guides/business-intelligence/business-intelligence-facility-tenant-lifecycle-data-model-best-practices~7618304661636511795>) (help, read 2026-12-25)
- Q059 [Configure Your Space's Closed Days](<https://help.officernd.com/en/articles/248514-flex-configure-your-space-s-closed-days>) (help, read 2026-12-25, published 2026-08-06)
- Q060 [How to Set Booking Limits (Per Day, Week, Month or Total)](<https://help.tidycal.com/article/937-how-to-set-booking-limits-daily-weekly-monthly-caps>) (help, read 2026-12-25, published 2026-11-26)
- Q061 [Real-Time Calendar Synchronization Explained - 2025 Guide](<https://calendhub.com/blog/real-time-calendar-synchronization-explained-2025>) (other, read 2026-12-25, published 2025-02-10)
