# Laundry Plan: the complete package

> Every line says where it comes from: U03 = you said it (part 14), usual = apps of this kind do it, guess = we decided and you can change it, open = only you can know. F = feature, R = rule, S = screen, P = path, M = message, T = thing the app keeps, V = outside service, N = not included, L = please look up. Words on buttons and in messages are written here in the language of this document; the app shows them in the languages named in part 1.

## 1. The app

|  |  |
| --- | --- |
| Name | Laundry Plan (*guess*) |
| One sentence | An app for the 14 flats of one house, in which a flat books a time to wash in the shared laundry room (U02) |
| The problem | A paper list hangs on the door of the laundry room, and people cross each other out (U02) |
| What it must achieve | The paper list can come off the door. It works when 12 of the 14 flats have at least one phone in the app 4 weeks after the start (*guess*) |
| Where it starts | One house with one laundry room in [town and country of the house]. All times are the local time of the house, in the 24-hour form (13 to 16) (*open*) |
| Languages | English only (*guess*) |
| Money | Nobody pays anything, neither for washing nor for the app (U02) |
| Devices | iPhones and Android phones, held upright. No version for tablets or computers (*guess*) |
| How many apps | One app for everybody. The code somebody types in decides whether the pages for looking after the house are there (*guess*) |
| Size | 16 features, 12 screens: small |

## 2. The niche

|  |  |
| --- | --- |
| Who exactly | The people of 14 flats in one house who share two washing machines and one dryer, and the one person who looks after the house and lives in one of the flats (U02, U08) |
| Their situation | They stand in the flat or in front of the laundry room, often with a full basket in one arm and one hand free. They have about half a minute, and in a cellar the signal can be weak (*guess*) |
| What usual apps do wrong for them | Usual booking apps are made for a business and its customers: they ask for a name, an e-mail address and a password, and they hide who has booked. Here neighbours share a room and want to see each other's bookings (*guess*) |

What follows from it, and would fall away without these people:

1. The plan shows the flat on every booked slot, not only “taken”. That way everybody knows at which door to ring (F01, R09, S02; U01).
2. The flat books, not the person: one code per flat, no name, no password, and all phones of a flat share the same bookings (F06, F07, R15, S01; U01, U02).
3. The one dryer is not a third machine to book. It is a tick on the booking of a washing machine, and per slot only one flat has it (F14, R05, S03; U06).
4. The caretaker is a neighbour with one more task: the same three places at the bottom, and only the place House has more in it (F08, F09, S06, R17; *guess* from U08).
5. Nobody can touch the booking of another flat, not even when the machine stands empty (R08, R10, F05; U09, U02).

## 3. The people

|  | W01 Flat | W02 Caretaker |
| --- | --- | --- |
| Who | Everybody who lives in one of the 14 flats. All phones of one flat count as the same flat (U02, U01) | The one person who looks after the house. The caretaker lives in one of the 14 flats, so the same person is also a Flat and books like all others (U02, U08) |
| Wants | A sure time to wash without being crossed out, and to see at a glance when a machine is free (U02) | To block a broken machine at once, to keep order without paper, and to book washing times for the own flat (U02, U08) |
| Signs in with | With the code of the flat, typed in once on each phone (U01) | With the caretaker code. It opens the caretaker's own flat and the pages for looking after the house (*guess*) |
| First screen | S02 Plan | S02 Plan |
| May see | The plan with the flat on every booking, the state of the three machines, the closed days, and the bookings of the own flat (*guess* from U01) | Everything a Flat sees, and also all codes, the number of phones per flat, and all reports with their text (*guess*) |
| May change | The bookings of the own flat with the dryer tick, own reports about a machine, and the reminder switch on this phone (*guess*) | The same as a Flat for the own flat, and also: block and open machines, close and open days, make new codes, change how a flat is called (U02, U07, U01) |
| Never sees | The codes of the flats, how many phones a flat has, and what another flat wrote in a report (*guess*) | Which person in a flat made a booking (*guess*) |

## 4. All features of the first version

### Booking a time to wash

**F01 See who washes when** · Flat, Caretaker · S02 · U01
The plan of the laundry room, day by day: every slot with both washing machines and the dryer, and the flat that has booked (U01, U05). Why: On the paper list people cross each other out, and nobody can look from the flat whether a machine is free (U02).
Starts: The place Plan (S02) at the bottom left. It is also the first thing after getting in (*usual*). One sees and does: One sees today and its five slots, one below the other. A touch on another day in the row of days shows that day. Per slot stand washing machine 1, washing machine 2 and the dryer, each free, booked with the name of the flat, or blocked. A touch on a slot opens it on S03 (*usual*). Then: Nothing changes by looking. The plan brings itself up to date: a booking made on another phone appears within 10 seconds while the plan is open (*usual*). The other side: All flats see the same plan with the same names. Nobody learns who has looked at it.
Rules: R01, R07, R09, R11, R23, R24, R25. What if: Nothing is booked on a day: all five slots stand there as free, with no extra text (*usual*); No internet: the last loaded plan stays, with “As of 14:05” above it (R24). Slots cannot be booked then (*usual*); All slots of today are over or closed: the plan opens on the next day that has a slot one can still book (*usual*); A machine is blocked: it stands as “blocked” in every slot that has not ended, on every day, until the caretaker opens it (R11) (*usual*). Not part of it: Looking at past days (R23) (*usual*); A view of a whole month (*usual*); Names or pictures of persons (R09) (*guess* from U01). Remembers: T02, T04, T05, T07. Leads to: F02, F04.
Done when: Two phones of different flats show the same day with the same names, and a booking on one appears on the other within 10 seconds (*usual*).

**F02 Book a time to wash** · Flat, Caretaker · S02, S03, S05 · U02, U01
A flat takes one washing machine for one slot of 3 hours (U02). Why: Without a booking that holds, people stand in front of a full machine or cross each other out (U02).
Starts: A touch on a slot in the plan (S02) (*usual*). One sees and does: S03 opens with the day and the slot. One chooses a washing machine that is free; when only one is free, it is already chosen. One can tick “with dryer” (F14). Then one taps “Book”. Nothing has to be typed (*usual*). Then: The booking stands on S05 with the word “Booked”, in the plan with the name of the flat, and in My bookings (S04). It counts towards the 2 bookings (R04) (*usual*). The other side: The other flats see the name of the flat in that slot of the plan. They get no message (U01).
Rules: R01, R02, R03, R05, R07, R08, R24, R25. What if: Two flats tap “Book” at the same moment: the later one reads “Flat 5 was faster. Washing machine 2 is still free.” and can choose again on the same screen (R02) (*usual*); The connection breaks off after the touch on “Book”: the app shows “Not booked yet” and a button “Try again”. It never shows “Booked” before the booking has really arrived (*usual*); Both washing machines are taken or blocked: S03 shows by which flat and has no button “Book”, only the way back to the plan (*usual*); The slot ends while S03 is open: the button turns into “This slot is over” and leads back to the plan (*usual*). Not part of it: Booking the same time every week (*usual*); Shorter or longer times than one slot (R01) (*usual*); Asking another flat for its slot (U09). Remembers: T05. Needs: F01, F06. Leads to: F04, F05, F12.
Done when: A flat books a free slot with three touches from the plan, and after that no other flat can book the same machine in the same slot (*usual*).

**F03 Keep to 2 bookings per flat** · Flat, Caretaker · S03, S04, S02 · U02, U01
A flat with 2 bookings cannot make a third one (U02). Why: Otherwise one flat could take the good slots of a whole week (*guess*).
Starts: On S03, when the flat already has 2 bookings (*usual*). One sees and does: My bookings (S04) shows how many of the 2 are used, for example “1 of 2”. With 2 bookings the button on S03 is replaced by the line “You have 2 bookings. Cancel one, or wait until one is over.” and a button “My bookings” (*usual*). Then: As soon as a booking ends, is cancelled or falls away, the flat can book again (R04). S04 then shows “1 of 2” (*usual*). The other side: The other flats do not notice that a flat has reached its limit (*usual*).
Rules: R03, R04. What if: Two people of one flat book at the same moment on two phones, and it would be the third booking: the later one is refused with the same line as above (*usual*); The second booking ends at 13 o'clock while S03 is open: the button “Book” appears by itself within 10 seconds (*usual*). Not part of it: More bookings for large families (U02); An exception made by the caretaker for one flat (*usual*). Remembers: T05. Needs: F02. Leads to: F05.
Done when: With 2 bookings no phone of the flat can book a third slot; 10 seconds after the end of a slot it can again (R25) (*usual*).

**F04 See my flat's bookings** · Flat, Caretaker · S02, S04, S05 · U01
The next washing time of the own flat, on top of the plan and in a list of its own. Why: Otherwise a flat has to search the whole plan for its own time and misses it (*guess*).
Starts: The line on top of the plan (S02) and the place My bookings (S04) (*usual*). One sees and does: On S02 the next booking stands above the slots: day, slot, machine, with or without dryer. S04 shows all bookings of the flat that have not ended, the earliest first (R22). A touch on one opens S05 (*usual*). Then: Nothing changes by looking (*usual*). The other side: All phones of the flat show the same bookings (F07) (*usual*).
Rules: R04, R22, R23, R24, R25. What if: No booking yet: on S02 the line is missing, and S04 says “Your flat has no booking” with the button “To the plan” (*usual*); A booking has fallen away: it stays on S04, struck through, with its machine and the reason “This machine was blocked” or “Closed on this day” (R22). On S02 a line says so too (*usual*); The slot is running: “Now, until 16 o'clock” stands in place of the day (*usual*). Not part of it: A list of earlier washing times (R23) (*usual*); A copy into the calendar of the phone (*usual*). Remembers: T05. Needs: F02. Leads to: F05.
Done when: After a booking both places show it at once, also on the second phone of the flat within 10 seconds (*usual*).

**F05 Cancel my own booking** · Flat, Caretaker · S05, S04, S02 · U01
A flat gives back its own booking, and the slot is free again. Why: Without it a machine stands empty although a neighbour would like to wash (*usual*).
Starts: The button “Cancel booking” on S05 (*usual*). One sees and does: The app asks “Cancel Thursday, 13 to 16?” with the answers “Cancel booking” and “Keep it”. Only the first one cancels (*usual*). Then: The booking is gone from S04 and from the plan, the dryer tick with it. It no longer counts (R04). One is back on S04 and reads “Cancelled” for 3 seconds (*usual*). The other side: The slot is free in the plan for all flats at once; they get no message. The other phones of the same flat get M08 (*usual*).
Rules: R04, R07, R10, R24, R08. What if: Another phone of the flat has cancelled it already: S05 says “This booking has been cancelled” and has only the way to S04 (*usual*); The slot is running: cancelling still works until it ends (R10), and another flat can take the rest of the slot (R07) (*usual*); No internet: the button is grey, with “You need a connection to cancel” below it (R24). The booking stays (*usual*). Not part of it: Taking back a cancellation. One books again, if the slot is still free (*usual*); A last moment for cancelling before the start, or a penalty (*usual*); Cancelling the booking of another flat (R10) (*guess* from U01). Remembers: T05. Needs: F02. Leads to: F02.
Done when: After cancelling, another flat can book exactly this slot at once (*usual*).

**F14 Take the dryer with it** · Flat, Caretaker · S03, S05, S02, S04 · *guess* from U06
With the booking of a washing machine a flat can tick the one dryer for the same slot (U06). Why: There is one dryer for two washing machines, so two flats can want it in the same slot (U02, U06).
Starts: The tick “with dryer” on S03 before booking, and on S05 afterwards (*usual*). One sees and does: The tick is empty at the start. On S03 one sets it before “Book”; on S05 one sets or removes it, and that counts at once. When another flat has the dryer, the tick is grey and beside it stands “Flat 3 has the dryer” (*usual*). Then: S05, S04 and the plan show “with dryer”; in the plan the name of the flat stands at the dryer of that slot (*usual*). The other side: All flats see in the plan who has the dryer. When a tick is removed, the dryer is free there at once; nobody gets a message (U01).
Rules: R05, R06, R13. What if: Both flats of a slot tick at the same moment: the first one has it. The other flat's washing machine is booked all the same, without the dryer, and S05 says “Flat 3 was faster with the dryer” (*usual*); The dryer is blocked: the tick is grey with “Dryer blocked”. Washing can still be booked (R13) (*usual*); The flat has both washing machines in the slot and ticked the dryer on one: on the other booking stands “Dryer is on your other booking” (R05) (*usual*); The booking with the tick is cancelled: the dryer is free as well (*usual*). Not part of it: Booking the dryer alone, without a washing machine (U06); A place in a queue for the dryer (*usual*). Remembers: T04, T05. Needs: F02.
Done when: Of two flats in the same slot only one can have the tick, and the plan names it (*usual*).

### The flats and their phones

**F06 Get in with my flat's code** · Flat, Caretaker · S01, S02 · U01
A flat gets into the app by typing its code once. Why: Without a code strangers could book, and nobody could trust the name in the plan (*guess*).
Starts: The first start of the app on a phone (S01) (*usual*). One sees and does: One types the 6 letters and digits of the code (R15). Small letters become capital letters; spaces are ignored. A code can also be pasted. The button “Get in” works as soon as 6 signs are there. With the caretaker code the app also asks once which of the 14 flats is the own one (*usual*). Then: The plan (S02) opens, and the phone stays signed in, also after the app is closed or the phone is switched off. The app never asks for the code again on this phone unless the code changes (R16) (*usual*). The other side: The caretaker sees one phone more at this flat on S10. The other flats notice nothing (*usual*).
Rules: R15, R16, R17, R18, R26. What if: The code is wrong: “We do not know this code. Please check it, or ask the caretaker.” What was typed stays, so one sign can be corrected (*usual*); 5 wrong codes in a row: the field is closed and counts down “Try again in 10 minutes” (R18) (*usual*); The code is lost: another phone of the flat cannot show it, so one asks the caretaker, who reads it out from S11 (*usual*); No internet: “You need a connection to get in” and the button “Try again”; the code stays in the field (*usual*). Not part of it: A password, an e-mail address or a phone number; Looking around without a code (*usual*); Asking for a code in the app (*usual*). Remembers: T02, T03. Leads to: F01, F07.
Done when: With the right code one is on the plan within one minute after installing, and the next start opens the plan at once (*usual*).

**F07 Share one flat between phones** · Flat, Caretaker · S01, S04, S11 · U01
Everybody who lives in a flat uses the same code, and all their phones show and change the same bookings. Why: Otherwise only one person per flat could book, or two people would book twice without knowing (*guess*).
Starts: S01 on the second phone, with the same code (*usual*). One sees and does: A second person installs the app and types the same code. There is nothing to set up and nobody has to agree. The number of phones is not limited (R15) (*usual*). Then: Both phones show the same list on S04. Every phone can book, cancel and change the dryer tick, and it counts for the whole flat. The limit of 2 counts over all phones (R03) (*usual*). The other side: When one phone cancels, the others get M08. When one phone books, the others get no message, but see it on S02 and S04 (*usual*).
Rules: R03, R10, R15, R16. What if: A new phone: one types the same code there, and all bookings are there. The old phone stays in until the flat is taken off it (F16) (*usual*); Two people cancel the same booking at the same time: it is cancelled once, and the second one reads “This booking no longer exists” (*usual*); A phone is lost: the caretaker makes a new code on S11; all phones of the flat type it once more (R16) (*usual*). Not part of it: Names of the persons in a flat, or who of them has booked; One phone that shows two flats at the same time (*usual*). Remembers: T02, T03, T05. Needs: F06.
Done when: A booking made on one phone stands on the second phone of the same flat within 10 seconds (*usual*).

### Looking after the laundry room

**F08 Block a broken machine** · Caretaker · S06, S08 · U02, U01
The caretaker blocks a broken washing machine or the dryer, and opens it again after the repair (U02). Why: Otherwise flats go on booking a machine that does not work (U02).
Starts: The machine on House (S06), or the message M05 (*usual*). One sees and does: S08 shows the machine, its open reports and how many bookings it has. The caretaker taps “Block”. The app asks and names the number: “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” After the repair the caretaker taps “Open again” (*usual*). Then: The machine is “blocked” at once in every slot of the plan that has not ended (R11). The bookings on it fall away (R12); with the dryer only the ticks do (R13). After opening, all these slots are free and can be booked again (*usual*). The other side: The flats concerned get M02 or M03. Flats that had reported the machine get M06, and M07 when it is opened again. All others see it in the plan and on House, without a message (*usual*).
Rules: R11, R12, R13, R20. What if: Somebody books the machine in the same second: the block wins, and that booking falls away like the others (*usual*); The machine is running with laundry in it: it can be blocked all the same; the flat gets M02 (*usual*); Both washing machines are blocked: the plan stays, but nothing can be booked (*usual*); Blocked by mistake: the caretaker opens it again at once. The bookings do not come back; the flats have to book again (R12). That is why the app asks first (*usual*); No internet: “Block” is grey, with “You need a connection to block” (R24) (*usual*). Not part of it: A text for the flats why the machine is blocked (U01); An end date of the block (*usual*); Blocking only single slots (*usual*); Adding or removing machines (*usual*). Remembers: T04, T05, T06. Leads to: F11.
Done when: After “Block” no flat can book the machine, and every flat that had a booking on it has got its message within 1 minute (*usual*).

**F09 Look after the 14 flats** · Caretaker · S06, S10, S11, S01 · U01
The caretaker gives each of the 14 flats its code, and a new one when somebody moves. Why: Without it no flat gets in, and people who have moved out could go on booking (*guess*).
Starts: “Flats and codes” on House (S06), only there for the caretaker (*usual*). One sees and does: S10 shows the 14 flats. A touch on one opens S11 with its code. The caretaker reads it out, sends it, or makes a new one. All 14 flats have a code from the first day; none has to be set up (*usual*). Then: S10 shows how many flats are in the app. After a new code all phones that got in with the old one are out (R16) (*usual*). The other side: The people of the flat read on S01 “The code of your flat has changed. Ask the caretaker for the new one.” They get no message on the phone. The other flats notice nothing (*usual*).
Rules: R15, R16, R17, R26, R27, R30. What if: A flat has lost its code: the caretaker opens the flat on S11 and reads it out; no new one is needed (*usual*); New people move in while the flat still has bookings: the bookings stay with the flat, and the new people can cancel them (R16) (*usual*); A code has got into wrong hands: “New code”, then tell the flat (*usual*). Not part of it: Adding a fifteenth flat or deleting one; the house has 14 (*usual*); Names, phone numbers or e-mail addresses of the people (*usual*); Cancelling single bookings of a flat. Remembers: T02, T03. Leads to: F06.
Done when: The caretaker gives a flat its code, and shortly after S10 shows “1 phone” there (*usual*).

**F15 Close a day** · Caretaker · S06, S09, S02 · *guess* from U07
The caretaker closes the laundry room for a single day, for example Christmas Day (U07). Why: Only Sundays are closed by themselves; on other days somebody could book although the room is closed (U07).
Starts: “Closed days” on House (S06), only there for the caretaker (*usual*). One sees and does: On S09 the caretaker taps “Close a day”, chooses the day in a calendar (today up to 365 days ahead, R14) and confirms. When there are bookings on it, the app asks first: “Close Friday, 25 December? 2 bookings fall away, and the flats are told.” (*usual*). Then: The day stands in the list on S09, and pale in the plan with “The laundry room is closed on this day”. Bookings on it fall away and stop counting (R04) (*usual*). The other side: The flats with a booking on that day get M04. The others see it only in the plan (*usual*).
Rules: R01, R04, R14. What if: The day is closed today, in the middle of the day: the slots that have ended stay as they were, the running one and all later ones fall away (*usual*); Closed by mistake: a touch on “Open again” opens the day; bookings that fell away do not come back (*usual*); The day is a Sunday: it cannot be chosen, it is closed anyway (R01) (*usual*). Not part of it: Closing single hours (*usual*); Public holidays that close by themselves (U07); Opening a Sunday (*usual*). Remembers: T05, T07. Leads to: F11.
Done when: A closed day cannot be booked by any flat, and a flat that had a booking on it has got M04 within 1 minute (*usual*).

### When something is wrong

**F10 Report a broken machine** · Flat · S06, S07, S08 · U01
A flat tells the caretaker that a machine is broken. Why: Otherwise the next flat finds the broken machine as well, and the caretaker hears of it by chance (*guess*).
Starts: On House (S06): a touch on a machine, or the button “Report a machine” (*usual*). One sees and does: S07 opens. One chooses washing machine 1, washing machine 2 or the dryer; it is already chosen when one came by touching the machine. One can add one line of up to 200 letters, for example “The water stays in” (R19). Then “Send” (*usual*). Then: The report stands below on S07 as “sent”. It becomes “blocked” when the caretaker blocks the machine, and “works again” when the report is closed (R20) (*usual*). The other side: The caretaker gets M05 and reads the line on S08. The other flats see on S06 only “reported” at the machine, not who and not the line (*usual*).
Rules: R19, R20, R28, R29. What if: The flat has an open report about this machine: in place of the form stands “You have reported this machine on Tuesday” (R19) (*usual*); Another flat has reported it already: one can report it all the same; the caretaker sees both (*usual*); The machine is blocked already: it stands there as “blocked” and cannot be chosen (R28) (*usual*); The caretaker does nothing: the report stays “sent”, and the machine can still be booked (*usual*); No internet: “Send” is grey, and what was typed stays (R24) (*usual*). Not part of it: A picture of the damage (*usual*); An answer in words, or writing back and forth (*guess* from U02); Blocking a machine as a flat (*usual*); A report by the caretaker, who blocks at once on S08. Others in the caretaker's flat report from their phones with the code of the flat (*usual*). Remembers: T04, T06. Leads to: F08.
Done when: A flat sends a report, and within 1 minute the caretaker's phone shows M05 and opens the machine with one touch (*usual*).

### Messages on the phone

**F11 Hear when my booking falls away** · Flat, Caretaker · S04, S05, S02, S08, S09 · U01
A flat hears at once when one of its bookings no longer holds. Why: Otherwise somebody stands with a full basket in front of a broken machine (U02).
Starts: The caretaker blocks a machine or the dryer (S08), or closes a day (S09) (*usual*). One sees and does: The phone shows M02, M03 or M04 with the day and the slot. For two bookings that fall away there are two messages. A touch opens My bookings (S04), or the booking itself (S05) when only the dryer is missing (*usual*). Then: S04 shows the booking struck through, with the reason, and beside it “Pick a new time”. It no longer counts, so a new one can be booked at once (R04) (*usual*). The other side: Every phone of the flat gets the message. The other flats get none; they see “blocked” or “closed” in the plan (*usual*).
Rules: R04, R12, R13, R14, R22, R29. What if: The phone does not allow messages: the same stands on S04 and on top of the plan (S02), so it is seen the next time the app is opened (*usual*); The app is open at that moment: the text appears for 5 seconds as a strip at the top, and the list is up to date (*usual*); The slot is running and the laundry is in the machine: the message comes all the same. The flat empties the machine as far as that is possible (*usual*); The message is touched after the slot has ended: S04 opens without the old booking (R22) (*usual*); A second phone of the flat that has never booked: it is asked when My bookings is opened (R29). Until then it shows no messages, only the lines on S02 and S04 (*usual*). Not part of it: A new slot chosen by the app (*usual*); The reason why the machine is broken; A message when a slot gets free. Remembers: T03, T05. Needs: F08, F15. Leads to: F02.
Done when: The caretaker blocks a machine, and the phones of all flats with a booking on it show M02 within 1 minute (*usual*).

**F12 Be reminded before my slot** · Flat, Caretaker · S05, S12, S04 · U01
A short message before the washing time of the flat begins. Why: Whoever forgets the slot leaves a machine empty that nobody else may use (R08) (*guess*).
Starts: A booking of the flat, and the switch “Remind me before my slot” (S12) being on (*usual*). One sees and does: At the time named in R21 the phone shows M01. A touch opens the booking (S05), where it can still be cancelled (*usual*). Then: Nothing changes; the booking stays as it is (*usual*). The other side: Every phone of the flat that has the switch on gets the reminder. The other flats notice nothing (*usual*).
Rules: R21, R29. What if: The booking was made after the moment of the reminder: there is none, and S05 says “No reminder” (R21) (*usual*); The booking was cancelled or fell away before: no reminder comes (*usual*); Two bookings in the same slot: one reminder that names both machines (M01). It opens the booking on washing machine 1; the other one stands on S04 (*usual*); The phone does not allow messages: S05 and S12 say “Your phone does not allow messages” with the way to the settings of the phone (*usual*). Not part of it: A choice of how many minutes before (*usual*); A message when the slot ends or the machine has finished (*usual*). Remembers: T03, T05. Needs: F02. Leads to: F05, F13.
Done when: A slot booked for tomorrow at 13 o'clock brings M01 at 12 o'clock on every phone with the switch on (*usual*).

### Settings

**F13 Switch reminders on or off** · Flat, Caretaker · S12, S05, S06 · U01
Each phone decides for itself whether it is reminded before a slot. Why: In a flat with several phones only one person may want the reminder (*usual*).
Starts: The switch “Remind me before my slot” on S12, reached from House (S06) (*usual*). One sees and does: One touch switches it on or off. It is on at the start (R21). There is nothing else to choose (*usual*). Then: Off: no M01 comes to this phone any more, also not for bookings made earlier. S05 then says “No reminder” (*usual*). The other side: Nobody notices. The other phones of the flat keep their own setting (*usual*).
Rules: R21. What if: The phone itself does not allow messages: the switch can be on, but above it stands that nothing will arrive, with the way to the settings of the phone (*usual*); It is switched on 30 minutes before a slot: no reminder comes for this slot, because its moment has passed (R21) (*usual*); The flat is taken off this phone and put on again: the switch is on again, as at the start (*usual*). Not part of it: Switching off the messages about a booking that has fallen away (*usual*); Quiet hours of the app; the phone has its own (*usual*). Remembers: T03. Needs: F12.
Done when: With the switch off, a slot begins without M01 on this phone, while another phone of the flat with the switch on still gets it (*usual*).

**F16 Take the flat off this phone** · Flat, Caretaker · S12, S01 · *guess*
Whoever moves out or passes on the phone takes the flat off it. Why: Otherwise somebody who no longer lives here could go on booking for the flat and would keep getting its messages.
Starts: “Take the flat off this phone” at the bottom of S12 (*usual*). One sees and does: The app asks once, and says that the bookings of the flat stay and that the code is needed to get in again. One touch on “Take it off” ends it (*usual*). Then: S01 opens. The phone gets no more messages. The plan and the bookings that were loaded on this phone are deleted from it (*usual*). The other side: The caretaker sees one phone less at the flat on S10. The other phones of the flat go on as before and get no message (*usual*).
Rules: R16, R30. What if: It was the last phone of the flat: the bookings stay all the same and count until their slots end. Whoever does not want them cancels them before (F05) (*usual*); Somebody moves out and forgets it: the caretaker makes a new code, and all phones that got in with the old one are out (R16) (*usual*); On the caretaker's phone: the question also says “You need the caretaker code to look after the house again.” (*usual*); Only the app is deleted from the phone: messages stop, and the phone no longer counts on S10 after 30 days without a sign from it (R30) (*usual*). Not part of it: Deleting the flat itself; the house always has its 14 flats (*usual*); Throwing single phones out from another phone (*usual*). Remembers: T03. Needs: F06. Leads to: F06.
Done when: After taking it off, the phone shows S01, gets no message any more, and the bookings of the flat stand unchanged on the other phones (*usual*).

## 5. Not included

| # | What | Kind | Why | Instead | What falls away with it |
| --- | --- | --- | --- | --- | --- |
| N01 | Cancel another flat's booking | later | (U01) | The caretaker rings at the flat and asks it to cancel. | a delete button on bookings of other flats |
| N02 | Note why a machine is blocked | later | (U01) | The flats see that a machine is blocked; whoever wants to know more asks the caretaker. | a date when the repair is expected |
| N03 | Waiting list for a full slot | later | (U01) | A cancelled slot is free in the plan at once; whoever needs it looks again. | a message when a slot gets free; asking another flat to swap |
| N04 | Statistics about the washing | offered, not picked | (*usual*) | The plan shows who has booked in the next 14 days; nothing is counted. | a history of past bookings; a comparison of the flats |
| N05 | Chat | **refused** | (U02) | The plan shows the flat, so neighbours can ring at the door. | answers to a report in words; a notice board |
| N06 | Payment | **refused** | (U02) | Washing costs nothing, so there is nothing to show. | prices; receipts |
| N07 | Dark look | **refused** | (U04) | The app stays blue and white, also when the phone is set to dark. | a switch for light and dark |

Areas every app has, and why they are not here:

- My profile: not needed (A flat is only its name in the plan, and the caretaker keeps that name. Nobody describes themselves.)
- Money: not needed (Nobody pays anything (U02).)

## 6. The main paths

**P01 A new flat's first five minutes** (Flat, *guess* from U01) · S01 → S02 → S03 → S05 → S04
1. The caretaker has given the flat its code. Somebody from the flat opens the app and types it. (S01) 2. The plan opens on today. The person sees which slots are free and touches another day. (S02) 3. The person touches a free slot, chooses a washing machine, ticks “with dryer” and taps “Book”. (S03) 4. The booking stands there with “Booked”. The app asks whether the phone may send messages, and the person says yes. (S05) 5. Under My bookings the person sees “1 of 2 bookings”. (S04)
What if: The code is wrong: the person corrects the one sign and tries again; after 5 wrong tries they wait 10 minutes (R18) (*usual*); The person says no to messages: everything works, and My bookings shows what has changed (*usual*); No slot is free on this day: the person touches the next day in the row (*usual*).
Done when: The plan shows the name of the flat in the chosen slot, and the next start of the app opens the plan without a code (*usual*).

**P02 Book and give back** (Flat, Caretaker, U02, U01) · S02 → S03 → S05 → S04
1. The person looks at the plan and touches a free slot on Friday. (S02) 2. They choose washing machine 2 and tap “Book”. (S03) 3. The booking stands there with “Booked”. (S05) 4. On Friday morning something comes up: the person opens My bookings and touches the booking. (S04) 5. They tap “Cancel booking” and confirm. (S05) 6. Another flat sees the slot as free in the plan and books it. (S02)
What if: Another flat takes the machine in the same second: the person reads who was faster and takes the other machine (R02) (*usual*); The flat has 2 bookings already: the person cancels one, or waits until one has ended (R03, R04) (*usual*); The person forgets to cancel: the slot stays booked, and nobody else can use it (R08) (*usual*).
Done when: After cancelling, the slot stands as free in the plan, and My bookings shows one booking less (*usual*).

**P03 My booking falls away** (Flat, U01) · S04 → S02 → S03 → S05
1. The caretaker blocks washing machine 1. The phone shows M02, and a touch on it shows the booking struck through, with the reason. (S04) 2. The person taps “Pick a new time” and sees the same day in the plan. (S02) 3. They touch a slot in which washing machine 2 is free, and book it. (S03) 4. The new booking stands there with “Booked”. (S05)
What if: The phone does not allow messages: the person sees it on top of the plan the next time they open the app (*usual*); Nothing is free on that day: they look at the next days (*usual*); Only the dryer is blocked: the booking stays, and M03 says so (R13) (*usual*).
Done when: The flat has a new booking on a machine that works, and the struck-through one no longer counts (*usual*).

**P04 Report a broken machine** (Flat, U01) · S02 → S06 → S07 → S08
1. The person stands in front of a washing machine that does not start, opens the app and touches House. (S02) 2. They touch washing machine 2. (S06) 3. The machine is already chosen. They type “Does not start” and tap “Send”. It stands below as “sent”. (S07) 4. The caretaker gets M05, looks at the machine and blocks it. (S08) 5. The person gets M06 and reads “blocked” at the report. (S07)
What if: The caretaker has blocked the machine already: it is grey on S07 and needs no report (R28) (*usual*); The caretaker does not react: the report stays “sent”, and the person can ring at the caretaker's door (*usual*); No signal in the laundry room: the text stays, and the person sends it upstairs (*usual*).
Done when: The report stands on S07 as “blocked”, and later as “works again” (*usual*).

**P05 The caretaker's morning** (Caretaker, *guess* from U02, U08) · S02 → S06 → S08
1. The caretaker opens the app and sees today's plan and the own next booking. (S02) 2. House shows “2 reports” at washing machine 2. The caretaker touches the machine. (S06) 3. The caretaker reads the reports, checks the machine downstairs and taps “Block”. The app names the bookings that fall away, and the caretaker confirms. (S08) 4. The flats concerned get M02, the ones that reported get M06. 5. Two days later the machine is repaired, and the caretaker taps “Open again”. (S08)
What if: The machine is all right: the caretaker taps “It works”, and the reports close (R20) (*usual*); No report has come in: there is nothing to do, and the caretaker closes the app (*usual*); The wrong machine was blocked: the caretaker opens it again at once; the bookings do not come back (R12) (*usual*).
Done when: House shows the true state of all three machines, and no report is open that the caretaker has not read (*usual*).

**P06 The caretaker hands out codes** (Caretaker, U01) · S01 → S02 → S06 → S10 → S11
1. On the first day the caretaker types the caretaker code and touches the own flat among the 14. (S01) 2. The empty plan opens, and the caretaker touches House. (S02) 3. The caretaker touches “Flats and codes”. (S06) 4. The list shows 14 flats, and at most of them “no phone yet”. The caretaker touches Flat 1. (S10) 5. The caretaker sends or reads out the code, goes back and takes the next flat. Later, when somebody has moved, the caretaker taps “New code” here. (S11)
What if: A flat says its code does not work: the caretaker compares it with the one on S11 and reads it out again (*usual*); A flat has not come in after some days: “no phone yet” still stands there, and the caretaker rings at the door (*usual*).
Done when: The list says “14 of 14 flats are in the app”, and the paper list can come off the door (*usual*).

**P07 Close a holiday** (Caretaker, U07) · S02 → S06 → S09 → S04
1. The caretaker sees that a holiday is coming, and touches House. (S02) 2. The caretaker touches “Closed days”. (S06) 3. They tap “Close a day”, choose the date and confirm. The app names 2 bookings that fall away. (S09) 4. The two flats get M04 and pick a new time. (S04)
What if: The day is closed too late, on the same morning: the running slot falls away as well, and the flat hears it by M04 (*usual*); The wrong day was closed: the caretaker opens it again; the flats have to book again (R14) (*usual*).
Done when: The day stands in the list, and in the plan it says that the room is closed (*usual*).

**P08 Moving out** (Flat, *guess*) · S05 → S06 → S12 → S01 → S11
1. The person cancels the bookings of the flat that are no longer needed. (S05) 2. They touch Settings under House. (S06) 3. They tap “Take the flat off this phone” and confirm. (S12) 4. The first screen stands there and asks for a code. (S01) 5. The caretaker makes a new code for the flat and gives it to the new people. (S11)
What if: The person forgets it: with the new code all old phones are out (R16) (*usual*); Bookings were left over: they belong to the flat, and the new people can cancel or use them (*usual*).
Done when: The old phone asks for a code, and only the new people can book for the flat (*usual*).

## 7. Rules and figures

| # | Rule | From | Counts on |
| --- | --- | --- | --- |
| R01 | From Monday to Saturday there are five slots a day: 7 to 10, 10 to 13, 13 to 16, 16 to 19 and 19 to 22 o'clock. On Sundays there is no slot. (Flat, Caretaker) | *guess* from U02 | F01, F02, F15, S02, S03, S09 |
| R02 | In one slot a washing machine belongs to at most one flat. When two flats tap at the same moment, the booking that arrives first counts, and the other flat reads on the screen that the slot has just been taken. (Flat, Caretaker) | *usual* | F02, S03 |
| R03 | A flat may have at most 2 bookings at a time, counted over all its phones. (Flat, Caretaker) | U02 | F03, F02, F07, S02, S03, S04 |
| R04 | A booking counts towards the 2 until its slot ends. One that is cancelled or has fallen away stops counting at once. Both bookings may lie in the same slot, one on each washing machine. (Flat, Caretaker) | *guess* | F03, F05, F04, F11, F15, S03, S04, S05 |
| R05 | The dryer goes with the booking of a washing machine and per slot to one flat only: the one that ticks “with dryer” first. The tick does not count as a booking. Without a washing machine in that slot nobody can tick it; with both machines in the slot one tick is enough. (Flat, Caretaker) | U06 | F14, F02, S02, S03, S05 |
| R06 | A flat can set or remove the dryer tick on its own booking until the slot ends, as long as no other flat has the dryer in that slot. (Flat, Caretaker) | *guess* | F14, S05 |
| R07 | The plan shows today and the 13 days after it, and only these days can be booked. A free machine can also be booked in a slot that has already begun, until that slot ends. (Flat, Caretaker) | *guess* | F01, F02, F05, S02, S03 |
| R08 | A booked slot stays booked, also when nobody comes and the machine stands empty. No other flat can take it over. (Flat, Caretaker) | U09 | F02, F05, S02, S03 |
| R09 | Everybody in the house sees which flat has booked which washing machine and which flat has the dryer. Names of persons appear nowhere. (Flat, Caretaker) | U01 | F01, S02, S03 |
| R10 | Only the flat itself can cancel its booking, from any of its phones, until the slot ends. The slot is free again at once. The caretaker cannot cancel the single booking of another flat. (Flat, Caretaker) | U01, U09 | F05, F07, S05 |
| R11 | Only the caretaker blocks a machine and opens it again. A block starts at once and has no end date. While it lasts, nobody can book the machine. (Caretaker) | U02, U01 | F08, F01, S08, S02, S03, S06 |
| R12 | When a washing machine is blocked, all its bookings whose slot has not ended fall away, and every flat concerned gets a message. They do not come back when the machine is opened again. (Flat, Caretaker) | *guess* | F08, F11, S08, S04, S05 |
| R13 | When the dryer is blocked, the dryer ticks of all slots that have not ended fall away, and the flats concerned get a message. Their washing machine bookings stay. (Flat, Caretaker) | *guess* | F08, F11, F14, S08, S04, S05 |
| R14 | The caretaker can close any day except Sundays, from today up to 365 days ahead, and open it again. On a closed day nothing can be booked. Bookings on it whose slot has not ended fall away, and the flats concerned get a message. Public holidays are open unless the caretaker closes them. (Flat, Caretaker) | *guess* from U07 | F15, F11, S09, S02, S04, S05, S06 |
| R15 | Every flat has one code of 6 letters and digits, without 0, O, 1, I and L. It works on as many phones as the flat likes and stays valid until the caretaker makes a new one. (Flat, Caretaker) | *guess* | F06, F07, F09, S01, S11, S10 |
| R16 | When the caretaker makes a new code for a flat, the old one stops at once and all phones that got in with the old code are signed out. Phones with the caretaker code stay in, also when it is the caretaker's own flat; for them R27 counts. The bookings stay with the flat. (Flat, Caretaker) | *guess* | F09, F06, F07, F16, S11, S01, S12 |
| R17 | At any time exactly one caretaker code is valid. The caretaker gets the first one when the app is handed over, and makes a new one as in R27. It opens the caretaker's flat and the pages for looking after the house. The ordinary code of the same flat opens only the flat. (Caretaker) | *guess* | F06, F09, S01, S11, S06, S10 |
| R18 | After 5 wrong codes in a row a phone has to wait 10 minutes before the next try. (Flat, Caretaker) | *guess* | F06, S01 |
| R19 | A report names one machine and can have one line of at most 200 letters. A flat has at most one open report per machine. A report does not block the machine; the caretaker decides. (Flat, Caretaker) | *guess* | F10, S07, S08 |
| R20 | All open reports about a machine close when the caretaker opens the machine again, or taps that it works. A closed report stays readable for the flat that sent it for 7 days, then it is deleted. (Flat, Caretaker) | *guess* | F10, F08, S07, S08 |
| R21 | The reminder comes 60 minutes before the slot starts. For the slot at 7 o'clock it comes at 20 o'clock the evening before. Whoever books after that moment gets no reminder. It is switched on at the start, and each phone switches it for itself. (Flat, Caretaker) | *guess* | F12, F13, S12, S05 |
| R22 | My bookings shows the booking with the earliest start first. A booking that has fallen away stays there, marked, until its slot would have ended. (Flat, Caretaker) | *guess* | F04, F11, S04 |
| R23 | The bookings of a day are deleted at midnight at the end of that day. Earlier days cannot be looked at. (Flat, Caretaker) | *guess* | F01, F04, S02, S04 |
| R24 | Without a connection the plan and the own bookings show what was loaded last, with the time of loading. Booking, cancelling, reporting and everything the caretaker changes need a connection. (Flat, Caretaker) | *guess* | F01, F02, F04, F05, S02, S03, S04, S05 |
| R25 | A change made on one phone shows on every other phone that has the plan, a booking or a slot open within 10 seconds. (Flat, Caretaker) | *guess* | F01, F02, F04, S02, S03, S04, S05 |
| R26 | The caretaker says once which flat is the own one; this counts for all phones with the caretaker code. It can be changed on S11. (Caretaker) | *guess* | F06, F09, S01, S11 |
| R27 | The caretaker can make a new caretaker code. The old one stops at once on all other phones; the phone on which it was made stays signed in. When the code is lost and no phone with it is signed in any more, only the person who set up the app can give out a new one. (Caretaker) | *guess* | F09, S11, S01 |
| R28 | A blocked machine cannot be reported. (Flat) | *guess* | F10, S06, S07 |
| R29 | The phone's question whether the app may send messages comes once on each phone: after the first booking made on it, or when My bookings (S04) is opened for the first time while the flat has a booking, whichever comes first. On a phone with the caretaker code it comes at the first opening of House, because reports arrive there. (Flat, Caretaker) | *guess* | F11, F12, F10, S05, S06, S12, S04 |
| R30 | A phone from which the app has not been opened for 30 days no longer counts on S10. It stays signed in and counts again as soon as the app is opened. (Flat, Caretaker) | *guess* | F16, F09, S10, S11 |

## 8. Messages to the phone

| # | When | To | Text | Opens | Switch in the settings | From |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | At the moment named in R21, if the booking still holds and the switch is on. If the app is open, the text appears as a strip at the top for 5 seconds. With two bookings in the same slot there is one message; {machine} then reads “washing machines 1 and 2”, and it opens the booking on washing machine 1. | W01 | "Your washing time starts {today or tomorrow} at {start}: {machine}." | S05 | Remind me before my slot | U01 |
| M02 | Within 1 minute after the caretaker has blocked a washing machine on which this flat has a booking (R12). One message per booking, to every phone of the flat. | W01 | "{Machine} is blocked. Your booking on {day}, {slot}, has fallen away. Please pick a new time." | S04 | always comes | U01 |
| M03 | Within 1 minute after the caretaker has blocked the dryer, for every booking on which this flat had ticked it (R13). | W01 | "The dryer is blocked. Your booking on {day}, {slot}, stays, but without the dryer." | S05 | always comes | *guess* |
| M04 | Within 1 minute after the caretaker has closed a day on which this flat has a booking (R14). One message per booking. | W01 | "The laundry room is closed on {day}. Your booking {slot} has fallen away. Please pick a new time." | S04 | always comes | *guess* |
| M05 | At once when a flat sends a report, to every phone with the caretaker code. If S08 is open for this machine, the report appears there and no strip is shown. | W02 | "{Flat} reports: {machine} is broken." | S08 | always comes | U01 |
| M06 | When the caretaker blocks a machine about which this flat has an open report. A flat that also has a booking on it gets M02 as well. | W01 | "Thank you for your report. {Machine} is blocked now." | S07 | always comes | *guess* |
| M07 | When a report of this flat closes, because the caretaker has opened the machine again or tapped that it works (R20). | W01 | "{Machine} works again. You can use it." | S07 | always comes | *guess* |
| M08 | When a booking is cancelled on one phone of the flat, to all its other phones, not to the one that cancelled. | W01 | "Your flat has cancelled: {day}, {slot}, {machine}." | S04 | always comes | *guess* |

## 9. What the app must remember

| # | Thing | Details | How many |
| --- | --- | --- | --- |
| T01 | House | Two washing machines, one dryer and 14 flats, set up before the start; The five slots of a day (R01); The caretaker code (R17); only the caretaker sees it; Which flat is the caretaker's own; only the caretaker sees it | Exactly one (*guess* from U02) |
| T02 | Flat | Name: 1 to 20 letters, “Flat 1” to “Flat 14” at the start; everybody sees it; Code (R15); only the caretaker sees it; How many phones use it; only the caretaker sees it; Its bookings, at most 2 that count (R03); everybody sees them in the plan | 14. None can be added or deleted (*guess* from U02) |
| T03 | Phone | To which flat it belongs; Whether it got in with the caretaker code; The switch for the reminder, on or off (R21); only this phone; Whether the phone allows messages; only this phone; The plan loaded last, with the time (R24); Wrong codes in a row, 0 to 5 (R18) | As many per flat as the flat likes (R15). One phone belongs to one flat at a time (*guess*) |
| T04 | Machine | Name: washing machine 1, washing machine 2 or dryer; it cannot be changed; Works or blocked; everybody sees it; Since when it has been blocked; Its open reports; the caretaker sees them with text, the flats see only “reported” | Two washing machines and one dryer (U02) |
| T05 | Booking | The flat; Day and slot (R01); Washing machine 1 or 2; With or without dryer (R05); When it was made; nobody sees this, it decides who was first (R02); When it has fallen away: the reason, “This machine was blocked” or “Closed on this day”; only the own flat sees it | At most 2 per flat at a time (R03). In the whole house at most 10 a day (*guess* from U02) |
| T06 | Report | Which flat sent it; only the caretaker and this flat see it; Which machine; A line of at most 200 letters, or none; only the caretaker and this flat see it; Day and time of sending | One open report per flat and machine (R19), so at most 3 open ones per flat (*guess*) |
| T07 | Closed day | The date; Nothing else: no reason and no hours | As many as the caretaker likes, from today up to 365 days ahead (R14). Sundays are not among them, they are always closed (R01) (*guess*) |

**The life of things.** Every state, who changes it, and what the others see.

| Thing | State | How it gets there | What it means for the others |
| --- | --- | --- | --- |
| Phone | signed in | Somebody types the code of a flat or the caretaker code on S01. (*guess*) | The caretaker sees one phone more at this flat on S10. The other phones of the flat go on as before |
|  | signed out | Somebody takes the flat off the phone on S12, or the caretaker makes a new code for the flat (R16) or a new caretaker code (R27). It comes back by typing the code that is valid now. (*guess*) | The caretaker sees one phone less. The bookings of the flat stay |
| Machine | works | This is how it starts. The caretaker opens it again on S08 after a block. (*guess*) | A washing machine can be booked, the dryer can be ticked; M07 |
|  | blocked | The caretaker taps “Block” on S08. It does not end by itself (R11). (*guess*) | Everybody sees “blocked” on S02, S03 and S06. Nobody can book it; its bookings or dryer ticks fall away (R12, R13); M02 |
| Booking | booked | A flat taps “Book” on S03. (*guess*) | Everybody sees the flat in the plan (R09). Nobody else can take the slot (R08). The flat can cancel it and change the dryer tick |
|  | running | The slot begins, by itself. (*guess*) | The plan marks the slot that is running. The flat can still cancel (R10); others can only wait (R08) |
|  | ended | The slot ends, by itself. The booking no longer counts (R04) and is deleted at the end of the day (R23). (*guess*) | It stands pale in the plan until midnight. Nobody can change it any more |
|  | cancelled | The flat cancels it on S05 (R10). It does not come back; the flat can book again if the slot is still free. (*guess*) | The slot is free for everybody at once; M08 |
|  | fallen away | The caretaker blocks the machine (R12) or closes the day (R14). It does not come back when the machine or the day is opened again. (*guess*) | The plan shows “blocked” or the closed day. The own flat sees the booking struck through on S04 until its slot would have ended (R22); M02 |
| Report | open | A flat taps “Send” on S07. It stays open until the caretaker acts; there is no time limit. (*guess*) | The caretaker sees it on S08 and blocks the machine or taps that it works. The flats see “reported” at the machine on S06. The flat that sent it reads “sent” on S07 while the machine works, and “blocked” while it is blocked; M05 |
|  | closed | The caretaker opens the machine again or taps that it works (R20). It is deleted after 7 days. If the fault comes back, the flat sends a new report. (*guess*) | “Reported” disappears from S06. The flat that sent it reads “works again” on S07; M07 |

**The pretend world for the preview:** The preview starts on S01. Its clock starts on a Thursday at 12 o'clock and then runs on. The code WASH66 gets in as Flat 6, the code KEYS22 as the caretaker, whose own flat is Flat 2. To change the role, take the flat off the phone on S12 and type the other code; everything that was changed stays, so one sees the other side of the own action. 11 of the 14 flats have 1 to 3 phones; Flat 4, Flat 11 and Flat 14 have none. Today: 7 to 10 Flat 3 on washing machine 1 with dryer; 10 to 13 Flat 9 on washing machine 1 and Flat 12 on washing machine 2 with dryer; 13 to 16 Flat 6 on washing machine 1 with dryer; 16 to 19 free; 19 to 22 Flat 5 on washing machine 2. Over the next 13 days there are 8 more bookings of other flats, and 1 of Flat 6 has fallen away, because the Saturday of next week is closed. Both washing machines and the dryer work. Flat 9 has an open report about washing machine 2: “The water stays in”. The other flats do not act by themselves and do not answer. A button “Preview: start again” on S12 puts everything back (*guess*).

## 10. Outside services, and without internet

| Service | For | Features | In the preview |
| --- | --- | --- | --- |
| V01 A shared store on the internet | It keeps flats, codes, bookings, machines, reports and closed days for all phones, decides who was first (R02), and deletes what is over (R20, R23). | F01, F02, F05, F06, F07, F08, F09, F10, F14, F15 | Everything is kept on the one phone that shows the preview. |
| V02 The message services of iPhone and Android | They bring M01 to M08 to the phones while the app is closed. | F10, F11, F12 | The text appears as a strip at the top of the app; a touch opens the same screen as the real message. |

**Without internet:** What works: reading the plan, the own bookings, the state of the machines and the closed days, as they were loaded last, with “As of 14:05” above them (R24) (*guess*). The switch for the reminder works. No message arrives without internet, not even the reminder M01. It arrives when the connection is back, as long as the slot has not ended (*guess*). What does not work: getting in, booking, cancelling, the dryer tick, reporting, and everything the caretaker changes. The button is grey, and below it stands “You need a connection to …”. Nothing waits and is sent later (*guess*). When the connection is back, the app loads the plan again by itself, without a touch (*usual*).

## 11. The look

|  |  |
| --- | --- |
| Style | Paper list (U03, a wish) |
| Colours | Your colours: "blue and white, nothing dark" (U04, a wish) |
| Main screen | Day by day (U05, a wish) |
| The set of colours | ground #F4F8FC, cards #FFFFFF, text #14263A, quiet text #506478, main colour #1D4ED8, text on the main colour #FFFFFF, second colour #FFFFFF, text on the second colour #757575 |
| What catches the eye first | The five slots of the day, clear as lines on a paper list: hours on the left, three fields beside them. The filled blue field of the own flat catches the eye first (*guess* from U05, U03) |
| Letters | Plain, upright letters without ornament, like a well-printed list. Hours and names of flats are large and bold, everything else is one step smaller. Straight lines and square corners (U03) |
| Words | Short and friendly, like a note from a neighbour. It says what has happened and what one can do now, and never blames. Example: “Flat 5 was faster. Washing machine 2 is still free.” (*guess*) |
| Where pictures stand | No photos. Only four simple line drawings in blue: washing machine, dryer, blocked, calendar. Each stands beside its word and never alone. There are no pictures of flats or people, so nothing can be missing (*guess*) |
| Must not look like | No dark ground, also not when the phone is set to dark (U04); No round, colourful bubbles and no cards that float: it should look like the list on the door, only tidier (U03); Never show free, booked or blocked by colour alone; the word always stands there too (*guess*); Nothing that looks like a shop: no prices, no offers, no stars (U02) |

## 12. The screens

Main places at the bottom: **Plan** (S02), **My bookings** (S04), **House** (S06). "Shows" is in the order of importance. How it is arranged is free.

### Booking a time to wash

**S02 Plan** · main place 1 · from S01, S03, S04, S05, S06 · Flat, Caretaker · F01, F04, F03, F15, F02, F05, F06, F11, F14 · R01, R07, R09, R11, R14, R23, R24, R03, R05, R08, R25 · *guess* from U05
When is a machine free, and when is it my turn? (*usual*).
Shows: The name of the day shown, for example “Thursday, 14 May” (*usual*); The next booking of the own flat: “Your next time: today, 13 to 16, washing machine 1, with dryer” (*guess* from U01); A row of 14 days, today first: short name of the day and its number (R07). Sundays and closed days are pale (*usual*); The five slots of the day, earliest first, all on one screen (R01). Each shows its hours and three fields side by side: washing machine 1, washing machine 2, dryer (*guess* from U02); In a field stands “free”, the name of the flat, or “blocked”. The fields of the own flat are filled with blue, those of others are pale blue, free ones are white with a blue border (U01); The three places at the bottom: Plan, My bookings, House (*usual*).
One can: Touch a day in the row: The slots of that day appear; Touch a slot in which the own flat has no booking: The slot opens with its machines, → S03; Touch a field of the own flat, or the line with the next booking: The own booking opens, → S05; Touch “free” in a slot in which the own flat has the other machine: The slot opens, so the second machine can be booked too, → S03; Touch My bookings at the bottom: The list of the own bookings opens, → S04; Touch House at the bottom: The state of the machines and the settings open, → S06; Pull the plan down: The plan is loaded again; Touch the line “Your booking on Friday has fallen away”: My bookings opens, with the reason, → S04.
Special: A Sunday: “No washing on Sundays” in place of the slots (*usual*); A closed day: “The laundry room is closed on this day” in place of the slots (R14) (*usual*); Slots of today that are over: pale, still with the names, and they cannot be touched (*usual*); The slot that is running now has a blue bar at its left edge (*usual*); Loading takes longer than 1 second: five empty grey rows. After 10 seconds: “The plan does not load” and the button “Try again” (*usual*); No internet: the last plan with “As of 14:05” above it; a touch on a slot opens it, but without the button “Book” (R24) (*usual*); Both washing machines of a slot are booked and nobody has ticked the dryer: the dryer field shows “not used” in pale letters, because the dryer goes only with a washing machine (R05) (*usual*); A booking has fallen away: “Your booking on Friday has fallen away” stands as a second line below the next booking, or alone when there is no other. A touch opens S04. The line goes when it has been touched on this phone, at the latest when the slot would have ended (R22) (*usual*).

**S03 Book a slot** · from S02 · Flat, Caretaker · F02, F03, F14 · R01, R02, R03, R04, R05, R07, R08, R09, R11, R24, R25 · U02
Which machine do I take in this slot, and do I need the dryer? (*usual*).
Shows: Day and slot in large letters: “Thursday, 13 to 16” (*usual*); Washing machine 1 and washing machine 2, each on a line of its own: “free” and can be chosen, or the name of the flat that has it, or “blocked” (*guess* from U02); The tick “with dryer”, empty at the start; beside it who has the dryer, if somebody has it (U06); One line with the bookings of the flat: “You have 1 of 2 bookings” (*guess* from U02); The button “Book” across the whole width at the bottom, easy to reach with a thumb (*usual*).
One can: Choose a washing machine: It gets a blue dot. Only one can be chosen at a time; Set or remove the tick “with dryer”: It counts with the booking; Touch “Book”: The booking is made and opens with the word “Booked”, → S05; Touch “My bookings” (only with 2 bookings): The own bookings open, to cancel one, → S04; Go back: Nothing is booked, → S02.
Special: The flat has 2 bookings: in place of “Book” stands “You have 2 bookings. Cancel one, or wait until one is over.” and the button “My bookings” (R03); Another flat was faster: “Flat 5 was faster. Washing machine 2 is still free.”; the lines are up to date, and the tick stays as it was (R02) (*usual*); The flat has one machine in this slot already: that line says “your flat”, the other one can be booked if it is free (*usual*); Both machines are taken or blocked: no button “Book”, the line “Nothing is free in this slot” (*usual*); The slot has begun: “Already running, until 16 o'clock” stands under the hours, and booking still works (R07) (*usual*); The booking is on its way: the button shows “Booking …” and cannot be touched twice (*usual*); No internet: “You need a connection to book” in place of the button (R24) (*usual*); One washing machine is the choice for the dryer: without a chosen washing machine the tick is grey, with “The dryer goes only with a washing machine in the same slot” (R05) (*usual*).

**S04 My bookings** · main place 2 · from S02, S03, S05, S06, M02, M04, M08 · Flat, Caretaker · F04, F11, F07, F03, F05, F14, F12 · R03, R04, R12, R13, R14, R22, R23, R24, R25, R29 · U01
When does my flat wash next? (*usual*).
Shows: The bookings of the flat that have not ended, the earliest first, at most 2 (R03, R22). Each shows the day, the slot, the washing machine and “with dryer” or “without dryer” (*guess* from U01); Above them: “1 of 2 bookings” (*guess* from U02); Below them, struck through: bookings that have fallen away, each with the reason and until when it stays (R22) (*usual*); The name of the flat at the top, for example “Flat 6”, because all its phones share this list (*usual*); The three places at the bottom (*usual*).
One can: Touch a booking: It opens, → S05; Touch “Pick a new time” at a booking that has fallen away: The plan opens on the same day, or on the next open day if that day is closed, → S02; Touch “To the plan” or Plan at the bottom: The plan opens on today, → S02; Touch House at the bottom: The state of the machines and the settings open, → S06.
Special: No booking: “Your flat has no booking” and the button “To the plan” (*usual*); The slot is running: “Now, until 16 o'clock” in place of the day (*usual*); The dryer was blocked after the tick: “without dryer, it is blocked” stands at the booking (R13) (*usual*); No internet: the last loaded bookings with “As of 14:05” (R24) (*usual*); This phone has not been asked yet and the flat has a booking, for example made on another phone: “Shall the phone remind you and tell you when a booking falls away?” with “Yes” and “Not now”, as on S05 (R29) (*guess*).

**S05 My booking** · from S02, S03, S04, M01, M03 · Flat, Caretaker · F05, F04, F14, F12, F02, F11, F13 · R04, R05, R06, R10, R12, R13, R14, R21, R24, R25, R29 · U01
What exactly have I booked, and can I still change it? (*usual*).
Shows: Day and slot in large letters, and the washing machine: “Thursday, 13 to 16, washing machine 1” (*usual*); The tick “with dryer”, or who has the dryer in this slot (U06); One line about the reminder: “Reminder at 12 o'clock on this phone”, or “No reminder” when it is off or too late (R21) (*usual*); The button “Cancel booking” at the bottom, in blue letters on white (*usual*).
One can: Set or remove the tick “with dryer”: It counts at once, and the plan shows it (R06); Touch “Cancel booking”: The app asks “Cancel Thursday, 13 to 16?”. With “Cancel booking” the slot is free again; with “Keep it” nothing happens, → S04; Go back to the plan: The plan opens on the day of this booking, → S02; Go back to My bookings: The list opens, → S04.
Special: Just booked: “Booked” with a tick mark on top (*usual*); After the first booking on this phone: “Shall the phone remind you and tell you when a booking falls away?” with “Yes” and “Not now”. Only after “Yes” does the phone itself ask for its permission (*guess*); The slot is running: “Now, until 16 o'clock”; cancelling and the dryer tick still work (*usual*); The slot is over: “This washing time is over”, without buttons. This is also what one sees when a reminder is touched too late (*usual*); Cancelled on another phone, or fallen away: “This booking no longer exists”, the reason, and the button “My bookings” (*usual*); To use another machine or another time, one cancels and books again; the line “Other time? Cancel and book again.” says so (*usual*); No internet: tick and button are grey, with “You need a connection to change this” (R24) (*usual*).

### The flats and their phones

**S01 Flat code** · from S12 · Flat, Caretaker · F06, F07, F09, F16 · R15, R16, R17, R18, R26, R27 · U01
How do I get in? (*usual*).
Shows: The name of the app and one line: “Book your time in the laundry room.” (*usual*); A field for 6 signs, already open for typing, with the keyboard for letters and digits (*usual*); The line “The code of your flat comes from the caretaker.” (*usual*); The button “Get in” (*usual*).
One can: Type or paste the code: The button “Get in” becomes blue after the sixth sign; Touch “Get in” with the code of a flat: The plan opens, → S02; Touch “Get in” with the caretaker code for the first time: The 14 flats appear under the question “Which flat is yours?”. One touch chooses, then the plan opens, → S02.
Special: The code is wrong: “We do not know this code. Please check it, or ask the caretaker.” (*usual*); 5 wrong codes: the field is closed, and the remaining time counts down (R18) (*usual*); The code of the flat has been changed: “The code of your flat has changed. Ask the caretaker for the new one.” stands above the field on every phone that was signed in (R16) (*usual*); The caretaker code has been changed on another phone: “The caretaker code has changed. Type the new one, or the code of your flat.” (R27) (*usual*); Below the button, in small letters: “Caretaker code lost? Ask [name and phone number of the person who set up the app].” (*open*); The caretaker's flat is known already, for example on a second phone: the question “Which flat is yours?” does not come again (R26) (*usual*); No internet: “You need a connection to get in” and the button “Try again” (*usual*); The way back from here only closes the app (*usual*).

**S10 Flats** · from S06, S11 · Caretaker · F09 · R15, R17, R30 · U01
Which flats are in the app already? (*usual*).
Shows: “11 of 14 flats are in the app”; a flat counts with at least one phone (*usual*); All 14 flats in the order of the house, from flat 1 to flat 14. Each with its name and “2 phones” or “no phone yet”; the own one also with “my flat” (*usual*).
One can: Touch a flat: Its page with the code opens, → S11; Go back: House opens, → S06.
Special: On the first day only the own flat is in: “1 of 14 flats is in the app. Touch a flat to send its code.” (*usual*); All flats are in: “All 14 flats are in the app. The paper list can go.” (*usual*); No internet: the last loaded list with “As of 14:05” (R24) (*usual*).

**S11 One flat** · from S10 · Caretaker · F09, F07 · R15, R16, R17, R26, R27, R30 · U01
What is the code of this flat, and is it still the right one? (*usual*).
Shows: The name of the flat in the plan, for example “Flat 9” (*usual*); Its code in large letters, in two groups of three signs, easy to read out (*guess* from U01); How many phones use it now: “2 phones”, or “no phone yet” (*usual*); At the caretaker's own flat also: “My flat”, and below it the caretaker code with the line “Keep this code to yourself and write it down.” (R17) (*usual*).
One can: Touch “Send the code”: The phone opens its own way of sending, with the text “Laundry Plan: the code of {flat} is {code}.” One chooses to whom it goes; Touch “New code”: The app asks “Make a new code for Flat 9? 2 phones have to type it again. The bookings stay.” With “New code” the new one stands there at once; with “Keep it” nothing happens (R16); Touch the name: It can be changed: 1 to 20 letters, no two flats with the same name. The new name stands in the plan at once; Touch “This is my flat” (at any other flat): The app asks “Is Flat 9 your flat now?”. After “Yes” the caretaker books for this flat (R26); Touch “New code” under the caretaker code: The app asks first; then the old caretaker code stops on all other phones, and this phone stays in (R27); Go back: The list of the flats opens, → S10.
Special: No phone yet: “no phone yet” and “Send the code” as the first button (*usual*); The name is taken: “Another flat is already called that.” The old name stays until a free one is typed (*usual*); Loading takes longer than 1 second: an empty grey line in place of the code (*usual*); No internet: the code can be read, but nothing can be changed (R24) (*usual*); A flat never sees this screen; the way to it is missing on S06 (*usual*).

### Looking after the laundry room

**S06 House** · main place 3 · from S02, S04, S07, S08, S09, S10, S12 · Flat, Caretaker · F08, F10, F09, F15, F13 · R11, R14, R17, R28, R29 · U02
Do the machines work, and where do I find everything else? (*usual*).
Shows: The three machines, in this order: washing machine 1, washing machine 2, dryer. Each with “works” or “blocked since Tuesday”, and “reported” when there is an open report (*guess* from U02); The button “Report a machine” (*usual*); The closed days of the next 14 days, for example “Closed: Friday, 25 December”; nothing when there is none (*usual*); Only for the caretaker, under the heading “Looking after the house”: “Closed days”, and “Flats and codes” with “11 of 14 flats are in the app”. At each machine also the number of open reports, for example “2 reports” (*usual*); “Settings” as the last line (*usual*); The three places at the bottom (*usual*).
One can: A flat touches a machine, or “Report a machine”: The report opens; with a touch on a machine it is already chosen, → S07; The caretaker touches a machine: The page of this machine opens, → S08; The caretaker touches “Closed days”: The list of the closed days opens, → S09; The caretaker touches “Flats and codes”: The 14 flats open, → S10; Touch “Settings”: The settings open, → S12; Touch Plan at the bottom: The plan opens, → S02; Touch My bookings at the bottom: The own bookings open, → S04.
Special: A flat sees no heading “Looking after the house” and nothing below it, also not in grey (*usual*); A flat touches a machine that is blocked: nothing opens, because it cannot be reported (R28) (*usual*); On the caretaker's phone the button “Report a machine” is missing; the caretaker blocks at once (*usual*); No internet: the last loaded state with “As of 14:05”; the settings still open (*usual*).

**S08 One machine** · from S06, M05 · Caretaker · F08, F10, F11 · R11, R12, R13, R19, R20 · U02
Is this machine broken, and shall I block it? (*usual*).
Shows: The name of the machine and its state: “works”, or “blocked since Tuesday, 9:20” (*usual*); The open reports, the newest first: the flat, day and time, and the line, or “no text” (*usual*); How many bookings it has in slots that have not ended: “3 bookings of 3 flats”; at the dryer “2 flats have ticked it” (*usual*); The button “Block”, or “Open again” when it is blocked; The button “It works”, only when there is an open report and the machine is not blocked (*usual*).
One can: Touch “Block”: The app asks “Block washing machine 1? 3 bookings of 3 flats fall away, and the flats are told.” With “Block” it is blocked at once; with “Not now” nothing happens; Touch “Open again”: The machine can be booked again at once, and its open reports close (R20). There is no question before; Touch “It works”: All open reports about it close, and the flats that sent them get M07; Go back: House opens, → S06.
Special: No open report: “Nobody has reported anything” (*usual*); No booking: the question before blocking leaves out the sentence about the flats (*usual*); Just blocked: “Blocked. 3 flats have been told.” stands at the top until one leaves the screen (*usual*); M05 is touched after the report was closed: the machine opens with “Nobody has reported anything” (*usual*); No internet: the buttons are grey, with “You need a connection to change this” (R24) (*usual*).

**S09 Closed days** · from S06 · Caretaker · F15, F11 · R01, R14 · U07
On which days is the laundry room closed? (*usual*).
Shows: The closed days from today on, the earliest first: weekday, date and year. A day that is over disappears from the list; The line “Sundays are always closed.” (*usual*); The button “Close a day” (*usual*).
One can: Touch “Close a day”: A calendar opens over the list, from today up to 365 days ahead. Sundays and days that are already closed cannot be chosen; Choose a day and touch “Close”: With bookings on that day the app asks first and names their number. Then the day stands in the list; Touch “Open again” at a day: The day leaves the list and can be booked again at once; Go back: House opens, → S06.
Special: No closed day: “No day is closed except Sundays.” (*usual*); The day lies more than 13 days ahead: nobody can have booked it yet (R07), so there is no question (*usual*); No internet: the list can be read, the buttons are grey (R24) (*usual*).

### When something is wrong

**S07 Report a machine** · from S06, M06, M07 · Flat · F10 · R19, R20, R28 · U01
How do I tell the caretaker, and what became of it? (*usual*).
Shows: The three machines to choose from; blocked ones are grey with “blocked” (*usual*); A field for one line, empty, with the pale example “What is wrong? For example: the water stays in”. From 180 letters on it shows how many are left of 200 (R19) (*usual*); The line “Only the caretaker reads this.” (*usual*); The button “Send” (*usual*); Below: the reports of the own flat, the newest first: machine, day, the line, and “sent”, “blocked” or “works again”. Closed ones stay 7 days (R20) (*usual*).
One can: Choose a machine: It gets a blue dot, and “Send” becomes blue; Type a line: It is not needed for sending; Touch “Send”: The report stands below as “sent”, the form is empty again, and “The caretaker has been told” appears for 3 seconds; Go back: House opens. A line that was typed and not sent is lost without a question, → S06.
Special: No machine chosen: “Send” is grey (*usual*); The flat has an open report about the chosen machine: “You have reported this machine on Tuesday” in place of the field and the button (R19) (*usual*); No report so far: the lower part is missing (*usual*); No internet: “You need a connection to send”, and the text stays (R24) (*usual*).

### Settings

**S12 Settings** · from S06 · Flat, Caretaker · F13, F12, F16 · R16, R21, R29 · *guess* from U01
What does this phone do for me, and how do I end it? (*usual*).
Shows: Which flat this phone belongs to: “This phone books for Flat 6” (*usual*); The switch “Remind me before my slot”, on at the start, with the line “60 minutes before; for 7 o'clock the evening before at 20 o'clock” (R21); The line “You always hear when a booking falls away.” (*usual*); “How it works” in five lines: “Touch a slot, choose a machine, book.” “Your flat can have 2 bookings at a time.” “The dryer goes to the flat that ticks it first.” “Cancel when you do not need your slot.” “Something broken? Report it under House.” (*usual*); What the app keeps: “The app knows your flat, its bookings and its reports, no names. Bookings are deleted at the end of the day, reports 7 days after they are closed.” (*usual*); “Take the flat off this phone” at the very bottom (*usual*).
One can: Touch the switch: It changes at once, only for this phone. There is no button for saving; Touch “Allow messages” (only when the phone does not allow them): The settings of the phone open at this app; Touch “Take the flat off this phone”: The app asks “Take Flat 6 off this phone? The bookings of the flat stay. To get in again you need the code.” With “Take it off” the first screen opens; with “Stay” nothing happens, → S01; Go back: House opens, → S06.
Special: The phone does not allow messages: above the switch stands “Your phone does not allow messages. You will not hear when a booking falls away.” with “Allow messages” (*usual*); The phone has not been asked yet: “This phone has not been asked yet” and “Allow messages” stand above the switch. A touch on “Allow messages” brings the question of the phone (R29) (*usual*); On the caretaker's phone the first line says “This phone books for Flat 2 and looks after the house” (*usual*); No internet: the switch works. Taking the flat off works too; the phone gets no more messages as soon as it has a connection again (*usual*).

## 13. Guesses, open points, please look up

**Please check these**

- C01 You block a washing machine, and flats have booked it for up to two weeks ahead. Which of these bookings fall away? (R12, F08, S08) It decides how many flats have to pick a new time when a repair takes only two days. Answers: All of them, at once (our proposal); Only those of the next 3 days, the later ones wait; Only the ones I tick in a list

**We assumed this, figures first**

- The rules of part 7 that are marked as a guess: R01, R04, R06, R07, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30
- A16 The letters are at least 16 points high and grow with the size set on the phone. (S02)
- A17 Every flat has at least one smartphone. A flat without one asks a neighbour or the caretaker to look at the plan. (W01, F02)
- A18 The laundry room itself is open to everybody; the app locks no door and switches no machine. (F02)

**Open, you tell us**

- O01 In which town and country does the house stand? (R01, W01) [town and country of the house]
- O02 How are the 14 flats called, for example by number or by floor? (T02, S11) Flat 1 to Flat 14; the caretaker can change each name on S11
- O03 Who sets up the house at the start, hands over the caretaker code, and gives out a new one when it is lost? (R17, S01) [name and phone number of the person who set up the app]
- O05 Only you can know this: "One house with one laundry room in [town and country of the house]. All times are the local time of the house, in the 24-hour form (13 to 16)."

**Please look up**

| # | Question | Where it helps | About which place |
| --- | --- | --- | --- |
| L01 | How do 3 to 5 known apps for shared laundry rooms show free and booked times, and how do they handle a dryer? A good answer names each app, its main view and how many touches a booking takes. | S02, S03, F14 | any country, apps with an English version |
| L02 | How many days ahead, and up to how long before the start, do laundry rooms in shared houses usually allow booking and cancelling? A good answer gives the figures of at least 5 houses or apps. | R07, R10 | Europe |
| L03 | What must an app say and do about personal data when it shows neighbours which flat washes when, without names? A good answer names the duty, the text needed and how long data may be kept. | R09, R23, S12 | [country of the house] |
| L04 | What do the app stores of iPhone and Android ask of an app that one can only open with a code, for example a test code for the people who check it, and deleting one's data? A good answer quotes the rules and gives the steps. | S01, F16 | App Store and Google Play |
| L05 | Which moment before a booked time is best for a reminder in booking apps? A good answer gives the usual times of at least 4 apps. | R21, M01 | any country |

## 14. The user's own words

| # | Asked | Answer |
| --- | --- | --- |
| U01 | What should your laundry app do for the 14 flats? | "First version: See who washes when, Book a time to wash, Keep to 2 bookings per flat, See my flat's bookings, Cancel my own booking, Get in with my flat's code, Share one flat between phones, Block a broken machine, Look after the 14 flats, Report a broken machine, Hear when my booking falls away, Be reminded before my slot, Switch reminders on or off. Later: Cancel another flat's booking, Note why a machine is blocked, Waiting list for a full slot. No: Statistics about the washing. Keep it small, please. Everybody can see which flat has booked." |
| U02 | (own message) | "Our house has one laundry room with two washing machines and one dryer, for 14 flats. Today there is a paper list on the door and people cross each other out. I want a small app where a flat books a time to wash. A slot is 3 hours, between 7 and 22 o'clock, not on Sundays. A flat may have at most 2 bookings at a time. Nobody pays anything. No chat. I look after the house and want to block a machine when it is broken." |
| U03 | Which style fits your app? | "Paper list" |
| U04 | Which colours should it have? | "blue and white, nothing dark" |
| U05 | How should the main screen show things? | "Day by day" |
| U06 | Two flats wash in the same slot, one on each washing machine. Both want the one dryer afterwards. Who gets it? | "The flat that ticked “with dryer” first" |
| U07 | Sundays are closed. Christmas Day falls on a Wednesday. Can a flat book the washing machine that day? | "Only if I have not closed that day" |
| U08 | You look after the house and block a broken machine. Do you also book a time to wash yourself? | "Yes, my flat is one of the 14" |
| U09 | A flat has booked a washing machine, but nobody comes and the machine stands empty. A neighbour is waiting with laundry. What may the neighbour do? | "Nothing, the slot stays booked" |
