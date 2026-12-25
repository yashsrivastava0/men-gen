# Tests

## SCR-001 Welcome

**T-001** (SCR-001.t1, RUL-027)
- Given A code went out at 18:00:00, one has come back here.
- When “Send me the code” with the same address at 18:00:29, or at 18:00:30.
- Then 18:00:29: no email, SCR-002 with “in 1 second”, the first code works. 18:00:30: a new code, the first one is dead.

**T-002** (SCR-001.t2, RUL-027, RUL-025)
- Given Codes for one address at 17:40, 17:50, 18:00, 18:10 and 18:20.
- When A sixth is asked for here at 18:25.
- Then SCR-002 opens: “No more codes for now. Try again at 18:40.” No email; the code of 18:20 works until 18:35.

**T-003** (SCR-001.t3, RUL-909, RUL-027)
- Given The code went out at 18:00:00, the answer got lost.
- When 18:00:10 passes, then a touch at 18:00:14.
- Then First “We do not know yet whether the code was sent. Touch “Send me the code” again.”; then SCR-002 with 16 seconds left, one email in all.

**T-004** (SCR-001.t4, RUL-029, RUL-906)
- Given The parent anna@example.com has a plan.
- When “ Anna@Example.com ” is typed on a second phone.
- Then The code goes to anna@example.com; after it the same tasks, no second parent.

**T-005** (SCR-001.t5, RUL-906)
- Given One address is known, one is not.
- When Each asks for a code.
- Then The same page, the same words, one email each.

**T-006** (SCR-001.t6, RUL-906)
- Given Typed: “anna@example”, “anna example.org”, only spaces.
- When “Send me the code” after each.
- Then Nothing is sent. Twice “Please look at the address again.”, then “Please write your email address.”; what was typed stays.

**T-007** (SCR-001.t7, RUL-027)
- Given Code sent at 18:00:00 to ana@example.org by mistake.
- When Back, corrected to anna@example.org, touched at 18:00:12.
- Then A code goes out at once; SCR-002 names anna@example.org.

**T-008** (SCR-001.t8, RUL-903, RUL-025)
- Given Code sent at 18:00, app closed.
- When Opened at 18:14, at 18:16 and, closed once more, at 18:17.
- Then 18:14: SCR-002. 18:16: this page, the address in the field, “The code has run out. Ask for a new one.” 18:17: empty, no sentence.

**T-009** (SCR-001.t9, RUL-904)
- Given An invitation link is touched signed out, then the app is closed and opened.
- When One comes in.
- Then The sentence stood here only the first time; SCR-005 opens all the same.

**T-010** (SCR-001.t10)
- Given The server cannot hand the email over.
- When “Send me the code”, then again 3 seconds later.
- Then “No code was sent. Please try again.”; the second touch works and sends a code.

**T-011** (SCR-001.t11)
- Given An address is typed, the internet goes.
- When The grey button is touched; a minute later the phone is connected.
- Then Only the no-internet line; the address is still there, no code goes out until one touches again.

**T-012** (SCR-001.t12, RUL-028, RUL-903)
- Given Signed in since three months, in a move.
- When The app opens.
- Then SCR-006, never this page.

**T-013** (SCR-001.t13, RUL-909)
- Given ana@example.org was sent at 18:00:00, no answer by 18:00:10; one is changing it to anna@example.org.
- When The answer arrives at 18:00:12.
- Then Nothing happens: page and typed letters stay, sign_in_code as before. Had nothing been changed: SCR-002 opens.

**T-014** (SCR-001.t14, RUL-904, RUL-903)
- Given Back from SCR-002 at 18:05, its code counts until 18:15; the new address is half typed.
- When An invitation link is touched.
- Then This page stays with the half address and says “Come in first. Then your invitation opens.”; after coming in SCR-005 opens.

**T-015** (SCR-001.t15, RUL-027)
- Given The clock of the phone is 2 hours behind, known from an earlier code; it is 18:25.
- When A 6th code is asked for, for another address; codes are possible again at 18:40.
- Then SCR-002: “No more codes for now. Try again at 16:40.”, as this phone will show it; the button works in 15 minutes, not in 2 hours and 15 minutes.

**T-016** (SCR-001.t16, RUL-922)
- Given A begun task lies on the phone, getMe answers signed_out.
- When refreshSession answers account_deleted, or wrong_sign_in, or not at all.
- Then account_deleted: this page without a sentence, the task is gone. wrong_sign_in: “Please sign in again.”, the task waits. No answer: the open page stays, nothing is deleted.

## SCR-002 The code

**T-017** (SCR-002.t1, RUL-025)
- Given Code sent at 18:00:00.
- When The right digits arrive at 18:15:00, or at 18:15:01.
- Then 18:15:00: in. 18:15:01: “This code no longer works.”

**T-018** (SCR-002.t2, RUL-026)
- Given 4 wrong tries.
- When The right code; or a 5th wrong one, then the right one.
- Then First case: in. Second: twice “This code no longer works.”

**T-019** (SCR-002.t3, RUL-027)
- Given Last code at 18:00:00.
- When “Send a new code” at 18:00:29 and 18:00:30.
- Then First “You can send a new code in 1 second.”, no email; then a new code.

**T-020** (SCR-002.t4, RUL-027, RUL-025)
- Given Codes at 17:40, 17:50, 18:00, 18:10 and 18:20.
- When A sixth is wanted at 18:25.
- Then “No more codes for now. Try again at 18:40.” The code of 18:20 lets one in until 18:35.

**T-021** (SCR-002.t5, RUL-909)
- Given “Come in” has counted, the answer got lost.
- When 10 seconds pass, then a second touch.
- Then “We do not know yet whether you are in. Touch “Come in” again.”, digits still there; then in, one parent.

**T-022** (SCR-002.t6, RUL-909, RUL-027)
- Given A new code went out at 18:10:00, the answer got lost.
- When Touched again at 18:10:20.
- Then No second email, 10 seconds left, the code of 18:10:00 works.

**T-023** (SCR-002.t7, RUL-025)
- Given The code is 004817.
- When Typed as 04817, then as 004817.
- Then First nothing is sent, “The code has 6 digits.”; then in.

**T-024** (SCR-002.t8, RUL-025)
- Given “Your code: 482 913” is copied.
- When Pasted.
- Then 482913 stands there, nothing is sent.

**T-025** (SCR-002.t9, RUL-025, RUL-027)
- Given The phone's clock is 20 minutes ahead, a code was just sent.
- When The page opens.
- Then 30 seconds of wait, mode code_counts, the code lets one in.

**T-026** (SCR-002.t10, RUL-903, RUL-025)
- Given Code sent at 18:00, app closed.
- When Opened at 18:09 and at 18:16.
- Then 18:09: this page. 18:16: SCR-001, “The code has run out. Ask for a new one.”

**T-027** (SCR-002.t11, RUL-026)
- Given The right digits are typed; the server answers “Come in” with a failure without a name.
- When Touched again.
- Then First “You are not in yet. Please touch “Come in” again.”, digits still there; then in, no try lost, no new code.

**T-028** (SCR-002.t13, RUL-025, RUL-909)
- Given Code of 18:00. “Send a new code” at 18:14:50, the answer got lost, the app is closed.
- When Opened at 18:17, or at 18:31.
- Then 18:17: this page, the new code from the email lets one in. 18:31: SCR-001, “The code has run out. Ask for a new one.”

**T-029** (SCR-002.t14, RUL-025)
- Given “Box by Box, 18:20. Your code: 482913. It works for 15 minutes.” is copied.
- When Pasted.
- Then 482913 stands there, nothing is sent.

**T-030** (SCR-002.t15)
- Given On a tablet refreshSession answered wrong_sign_in while Anna had a task and a box half written.
- When Jonas comes in there; or Anna does, in the same move.
- Then Jonas: both are deleted before the next page opens. Anna: they stand on SCR-008 and SCR-012 again.

## SCR-003 No move yet

**T-031** (SCR-003.t1, RUL-903, RUL-012)
- Given Sofia comes in for the first time, no link on her phone.
- When The page opens.
- Then “You are in no move yet.”, “Start our move” is the main action, her address stands there with “Is your plan missing? Sign out under Me and come in with your other address.”

**T-032** (SCR-003.t2, RUL-903, RUL-904)
- Given Jonas went back from SCR-005 without an answer and closed the app.
- When He opens it the next day and touches “I have an invitation”.
- Then “An invitation is waiting for you.” stands there; SCR-005 opens with the same link.

**T-033** (SCR-003.t3, RUL-904, RUL-013)
- Given Sofia was removed from the move to Leipzig and has a new link, which has run out.
- When She opens the page, touches “I have an invitation” and goes back.
- Then First only “An invitation is waiting for you.”, then “You are no longer in the move to Leipzig.”

**T-034** (SCR-003.t4, RUL-060, RUL-922)
- Given Sofia has a task open; or her phone was offline for 2 hours.
- When Anna removes her; or the phone is connected again.
- Then Within 5 seconds this page stands there with Leipzig, without Anna's name. Back shows no page of the move.

**T-035** (SCR-003.t5, RUL-917, RUL-002)
- Given Removed from Leipzig on 5 May, joined Hamburg on 7 May.
- When The message of 5 May is touched on 8 May.
- Then SCR-006 with the move to Hamburg.

**T-036** (SCR-003.t6, RUL-904)
- Given Jonas once left the move to Leipzig and now says no to another link.
- When This page opens; he opens “Me” and goes back.
- Then First “You said no. The other parent sees that in the app.”, then “You are no longer in the move to Leipzig.”

**T-037** (SCR-003.t7, RUL-902, RUL-903)
- Given Anna has this page open on a second phone.
- When She touches “Make our plan” on the first.
- Then Within 5 seconds the second shows SCR-006; back there leaves the app.

**T-038** (SCR-003.t8, RUL-904)
- Given No internet, a link is waiting.
- When “Start our move”, then “I have an invitation”.
- Then The first opens nothing and says “No internet. You can start your move when you are connected.” The second opens SCR-005, the link stays.

**T-039** (SCR-003.t9)
- Given City of 60 letters, address of 254 characters, largest text.
- When The page opens in was_in_move.
- Then Both can be read in full, all three buttons reached.

**T-040** (SCR-003.t10, RUL-904)
- Given Mode plain, no link on this phone.
- When “I have an invitation” is touched, then back.
- Then SCR-005 says “Open the message from the other parent and touch the link in it.” Back here “You are in no move yet.” stands as before.

**T-041** (SCR-003.t11, RUL-922, RUL-904)
- Given This page is open on Sofia's second phone, and a link is waiting there.
- When She deletes her account on the first; or the server refuses her sign-in for another reason.
- Then Deleted: SCR-001 without a sentence. Refused: SCR-001 says “Please sign in again.” The link is still remembered in both cases.

**T-042** (SCR-003.t12, RUL-922)
- Given Sofia was removed from the move to Leipzig and touches “Done” on SCR-006.
- When The answer is not_in_move, and getMe answers only after 12 seconds.
- Then The tasks are gone at once, after 10 seconds “Could not load. Please try again.” stands there. “You are in no move yet.” never appears. Then this page opens with “You are no longer in the move to Leipzig.”

**T-043** (SCR-003.t13, RUL-903)
- Given Anna has touched “Make our plan” and gone back here. A getMe asked before the touch is still open.
- When It names no move after 1 second; “Make our plan” is answered after 4 seconds.
- Then The first answer changes nothing. Then SCR-006 opens with her plan, without a sentence. Back there leaves the app.

**T-044** (SCR-003.t14, RUL-904)
- Given Jonas has typed his name, touched “Join this move” and gone back here.
- When The answer is that the invitation is over.
- Then SCR-005 comes back in front with “This invitation no longer works. Ask for a new link.” and his name. Back leads here, and “An invitation is waiting for you.” is gone.

**T-045** (SCR-003.t15, RUL-917)
- Given Sofia was removed from the move to Leipzig and has typed “Hamburg” on New move.
- When She touches the message about the removal, then back.
- Then This page says “You are no longer in the move to Leipzig.” Back shows New move with “Hamburg”.

## SCR-004 New move

**T-046** (SCR-004.t1, RUL-045)
- Given Today is 5 May 2027.
- When One tries 4 May 2027, 5 May 2027, 5 May 2029 and 6 May 2029.
- Then Only the two in the middle can be taken; they read “5 May” and “5 May 2029”.

**T-047** (SCR-004.t2, RUL-006, RUL-039)
- Given Today is 5 May 2027, weeks_from_moving_day is -8.
- When 30 June is chosen, then 29 June, then “Day not known yet”.
- Then 30 June, 56 days away: no early_note. 29 June: “Some things are usually done earlier. They stand on top of your list.” Then “Not known yet”, no early_note.

**T-048** (SCR-004.t3, RUL-045, RUL-901)
- Given 5 May chosen on 5 May at 23:58, name and cities filled.
- When “Make our plan” at 00:01.
- Then Nothing is sent; “This day is over. Please choose another one.”; name and cities still stand there.

**T-049** (SCR-004.t4, RUL-033, RUL-908)
- Given Name of three spaces, “From” empty, “To” Leipzig.
- When “Make our plan”.
- Then Nothing is sent; “Please write your name.” and “Please write the city you leave.” together, the reader stands at the name, Leipzig stays.

**T-050** (SCR-004.t5, RUL-032, RUL-908)
- Given A name of 30 letters, a city of 60.
- When One letter more in each.
- Then Neither is taken; “A name has at most 30 letters.”, “A city has at most 60 letters.”; the plan can be made.

**T-051** (SCR-004.t6, RUL-909, RUL-023)
- Given Everything filled in.
- When Three touches within one second at “Make our plan”.
- Then One call, one move, 24 tasks, SCR-006; back leaves the app.

**T-052** (SCR-004.t7, RUL-033, RUL-017)
- Given Anna, Hamburg, Leipzig, no day chosen, “Day not known yet” not touched.
- When “Make our plan”.
- Then The plan is made with an open day; SCR-006 asks “When do you move?”, 24 tasks without a date.

**T-053** (SCR-004.t9, RUL-909)
- Given The touch never reached the server.
- When 10 seconds, then connected; getMe gives no move_id.
- Then “Your plan is not made yet. Touch “Make our plan” again.”, everything typed is there and open; the touch makes one move.

**T-054** (SCR-004.t10, RUL-902)
- Given The form is half filled on the phone.
- When The same parent makes a plan on a tablet.
- Then Within 5 seconds SCR-006 on the phone with the tablet's plan and “You already have a plan.”; no second move.

**T-055** (SCR-004.t11, RUL-902, RUL-901)
- Given The same parent, two phones, two filled forms.
- When “Make our plan” on both at the same moment.
- Then One move with the cities of the first; the other phone stands in it and says “You already have a plan.”.

**T-056** (SCR-004.t12, RUL-045, RUL-901)
- Given The clock of the phone is one day behind: it says 4 May, it is 5 May.
- When 4 May is chosen and sent.
- Then No move; “Please look at “Moving day” again.”, the rest stays.

**T-057** (SCR-004.t13)
- Given me.name is Anna from an earlier move; changed to Anna B., “From” is Hamburg.
- When Back, “No, keep it”; back, “Yes, throw it away”; the page is opened again.
- Then First all of it stands there; then SCR-003; then the name is Anna, both cities empty.

**T-058** (SCR-004.t14)
- Given Only “Day not known yet” was touched.
- When Back.
- Then SCR-003 at once, no question.

**T-059** (SCR-004.t15, RUL-007, RUL-039, RUL-040)
- Given Moving day in 3 weeks, getEarliestReadyTask fails.
- When “Make our plan”.
- Then No early_note and no word about it; the plan is made, 12 tasks stand under “Do this now”.

**T-060** (SCR-004.t16, RUL-909)
- Given The answer to “Make our plan” takes 4 seconds.
- When One goes back after 1 second.
- Then SCR-003 without a question; 3 seconds later SCR-006 with the new plan.

**T-061** (SCR-004.t17, RUL-909)
- Given Hamburg, Leipzig and 14 June were sent; the move was made at 18:20:00, the answer got lost.
- When 18:20:10; then getMe names a move, getMove gives this parent as starter, the same cities and day.
- Then “We do not know yet whether your plan was made.”, fields locked; then SCR-006 without a sentence, one move, 24 tasks.

**T-062** (SCR-004.t18, RUL-902, RUL-909)
- Given The touch for Hamburg and Leipzig never arrived; meanwhile the same parent joined a move from Kiel to Leipzig on a tablet.
- When 10 seconds, then getMe names a move.
- Then SCR-006 of the joined move with “You already have a plan.”; me.name as getMe gives it, not as typed.

**T-063** (SCR-004.t19, RUL-909)
- Given getMe is asked at 18:20:00, “Make our plan” touched at 18:20:01 and answered with a move_id at 18:20:02.
- When The answer of that getMe comes at 18:20:03 and names no move.
- Then Nothing happens: SCR-006 stays with its 24 tasks, no SCR-003, no “You are in no move yet.”

**T-064** (SCR-004.t20, RUL-901)
- Given “Make our plan” waits, an invitation link is touched, SCR-005 is in front.
- When makeMove answers with a move_id.
- Then SCR-005 stays and now warns about the own plan; back leads to SCR-006, never into this form.

**T-065** (SCR-004.t21, RUL-032)
- Given A name of 29 letters and one emoji.
- When “Make our plan”, then one letter more.
- Then 30 letters: phone and server take it. The next one is not taken: “A name has at most 30 letters.”

**T-066** (SCR-004.t22)
- Given Name and “From” are typed; an old message about the move to Leipzig is touched.
- When Back from the page that opened.
- Then SCR-003 had opened without a question; the form stands there with both.

**T-067** (SCR-004.t23, RUL-901)
- Given Hamburg is typed, a link touched, “Join this move” touched on SCR-005, then back here.
- When The answer: joined, or the invitation is over.
- Then Joined: SCR-006, no “You already have a plan.”. Over: SCR-005 comes in front by itself and says it; back leads here, Hamburg still stands.

## SCR-005 Invitation

**T-068** (SCR-005.t1, RUL-001)
- Given In no move; link from Anna open.
- When Types “Jonas”, joins.
- Then No question. SCR-006: “You are in the move to Leipzig now.” Anna sees “Jonas” within 5 seconds.

**T-069** (SCR-005.t2, RUL-013)
- Given Shared 5 May in Hamburg; Jonas is in Lisbon.
- When Joins at 22:59 or 23:01 on 12 May, Lisbon time.
- Then 22:59: in. 23:01: “This invitation no longer works. Ask for a new link.”

**T-070** (SCR-005.t3, RUL-031, RUL-032, RUL-908)
- Given Anna invites.
- When Joins as 3 spaces, as “anna ”, with 31 letters.
- Then “Please write your name.”; “The other parent already uses that name. Which other one fits?”; 30 letters stand there.

**T-071** (SCR-005.t4, RUL-002)
- Given Alone in Cologne, 24 tasks.
- When “No, keep my plan”; then yes.
- Then 24 tasks and the typed name are there; then only Leipzig.

**T-072** (SCR-005.t5, RUL-001, RUL-901)
- Given Alone in Cologne, question open; a third person joined 1 second ago.
- When Yes.
- Then “This invitation no longer works. Ask for a new link.” The Cologne plan is whole.

**T-073** (SCR-005.t6, RUL-901)
- Given Alone in Cologne, question open; Sofia joins there.
- When Yes.
- Then Nothing deleted. “Your own move has changed meanwhile. You have not joined yet.” Then “Join and leave your move to Cologne?”

**T-074** (SCR-005.t7, RUL-909)
- Given Joined, answer lost.
- When Connected again.
- Then SCR-006, not “You are already in this move.” One message to Anna.

**T-075** (SCR-005.t8, RUL-909)
- Given The yes never arrived.
- When Connected again.
- Then “You have not joined yet. Touch “Join this move” again.” Name still there, nothing sent by itself.

**T-076** (SCR-005.t11, RUL-909)
- Given Said no, answer lost.
- When Connected; the server says invitation_over.
- Then “This invitation no longer works. There is nothing more to do.” At most one message to Anna.

**T-077** (SCR-005.t14, RUL-031)
- Given “Join this move” touched as “anna”, then back to SCR-003.
- When The server says name_taken.
- Then This page is in front again, “anna” in the field: “The other parent already uses that name. Which other one fits?”

**T-078** (SCR-005.t16, RUL-904)
- Given “This invitation no longer works. Ask for a new link.”
- When Pastes “See you tomorrow!”; then “Paste” with Anna's new message copied.
- Then “There is no invitation link in this. Please copy the whole message.”; then the new invitation.

**T-079** (SCR-005.t17, RUL-002)
- Given Anna's link touched while “Make our plan” waits; the plan to Cologne is made.
- When “Join this move”.
- Then No plan is lost yet: “Join and delete your plan for the move to Cologne for good?”

**T-080** (SCR-005.t18, RUL-029, RUL-904)
- Given Own link on Anna's address; a task begun and not saved.
- When Signs out, comes in with another address.
- Then The invitation opens without touching the link again; the begun task is gone.

## SCR-006 Tasks

**T-081** (SCR-006.t1, RUL-006, RUL-007, RUL-039, RUL-040)
- Given 24 May 2027, moving day 14 June 2027, no children.
- When The plan was just made.
- Then “21 days to moving day”; 12 tasks under “Do this now”, giving notice for the flat stands out; no “Late”, no “This week”; “Later: 12 tasks”.

**T-082** (SCR-006.t2, RUL-038)
- Given Today is 10 May, open tasks for 17 and 18 May.
- When The page opens.
- Then 17 May under “This week”, 18 May in “Later: 1 task”.

**T-083** (SCR-006.t3, RUL-008, RUL-009)
- Given An open task for 14 May; another one came under “Do this now” on 7 May.
- When Midnight at the end of 14 May.
- Then 5 seconds later both say “Late since 14 May”: the first under “Late”, the second still under “Do this now”, before without a date.

**T-084** (SCR-006.t4, RUL-019)
- Given Moving day is 14 June.
- When The page is read on 13, 14, 15 and 19 June.
- Then “1 day to moving day”, “Today is moving day.”, “Day 1 in the new home”, “Day 5 in the new home”.

**T-085** (SCR-006.t5, RUL-017)
- Given 1 May, no moving day; own task 5 May, van booked 20 May, 23 usual ones without a date.
- When The page opens.
- Then “When do you move?”, the task of 5 May stands out, “Later: 1 task”, then the 23.

**T-086** (SCR-006.t6, RUL-038)
- Given 25 April, first three groups empty, cellar on 3 May.
- When The page opens.
- Then “Nothing more this week. Next: clear out the cellar, 3 May.”; no task stands out.

**T-087** (SCR-006.t7, RUL-915)
- Given Two rows, one below the other.
- When Three touches within one second at the first “Done”.
- Then Only the first task is done.

**T-088** (SCR-006.t8, RUL-915)
- Given Five rows.
- When “Done” at rows 1, 2 and 3, half a second apart.
- Then Three calls; no row moves until a second after the third touch; two are left.

**T-089** (SCR-006.t9, RUL-910)
- Given Jonas's “Done” arrives at 18:20:01, Anna's at 18:20:02.
- When Both answers are there.
- Then Done once, by Jonas, on both phones; no error for Anna.

**T-090** (SCR-006.t10, RUL-909)
- Given “Done” was counted, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then as success; one call. Had it not arrived: “Not saved yet. Touch “Done” again.”

**T-091** (SCR-006.t11, RUL-004, RUL-005, RUL-021)
- Given 15 May, moving day 14 June, electricity open for 17 May, van booked for 12 June.
- When Jonas sets 28 June.
- Then Within 5 seconds “44 days to moving day” in place of 30; electricity 31 May under “Later”; van still “12 June”.

**T-092** (SCR-006.t12, RUL-022)
- Given Loaded on 22 May with “23 days to moving day” and an open task for 22 May.
- When Opened on 23 May without internet.
- Then “22 days to moving day”, the task says “Late since 22 May”, “Done” is grey.

**T-093** (SCR-006.t13)
- Given “Later” is open.
- When A task and back; then the app closed and opened.
- Then First still open at the same place, then closed.

**T-094** (SCR-006.t14)
- Given 14 May: one own task of Jonas, one own task of nobody, two usual ones of Anna.
- When Both phones open.
- Then Nobody's first, then the usual ones, then Jonas's; the same on both.

**T-095** (SCR-006.t15, RUL-034, RUL-915)
- Given One task open, 26 done.
- When “Done” at the last one.
- Then A second later “Everything is done.”; the way, “Add task” and “27 tasks done” stay.

**T-096** (SCR-006.t17, RUL-066)
- Given Anna said no to messages on her first phone and signs in on a second one.
- When The list opens there today and tomorrow.
- Then The question comes once, today; on the first phone never again.

**T-097** (SCR-006.t18, RUL-902)
- Given Anna joins another move on her second phone; the first one shows the old plan.
- When 5 seconds pass.
- Then The first one shows the new tasks and “You are in another move now.”; a late “Done” crosses nothing off there.

**T-098** (SCR-006.t19, RUL-015, RUL-021)
- Given Jonas has the list open.
- When Anna removes him.
- Then Within 5 seconds SCR-003 on his phone and no plan left on it; on hers his open tasks say “Nobody has it yet”.

**T-099** (SCR-006.t20)
- Given Anna is in a move and turns down an invitation of Sofia to another one.
- When The list opens; then a task and back.
- Then First “You have said no. Sofia sees that in the app.” and her own plan as before; after coming back the sentence is gone.

**T-100** (SCR-006.t21, RUL-015, RUL-022)
- Given Jonas was removed while his phone had no internet; the plan is still on it.
- When He opens the app, 10 minutes later the phone is connected.
- Then First the loaded list with “Done” in grey; within 5 seconds after connecting SCR-003 with “You are no longer in the move to Leipzig.”, and no plan on the phone.

**T-101** (SCR-006.t22)
- Given The round of 18:20 is complete; at 18:25 listBoxes fails, the other five answer.
- When The internet goes at 18:26; Tasks, then Boxes.
- Then Both say that the plan was loaded at 18:20, though the tasks are from 18:26.

**T-102** (SCR-006.t23, RUL-022)
- Given 3 May, 18:20: Anna's “Done” at the electricity has counted, the internet goes before listTasks answers.
- When She closes the app and opens it at 19:00, still without internet.
- Then The task is not among the open ones, nor late; under “Show done tasks” it says “Anna, 3 May”.

**T-103** (SCR-006.t24)
- Given The task that stands out has a note of 500 letters.
- When It is read in the list, then opened.
- Then In the list its beginning, and one sees that it goes on; on its page all 500 letters.

**T-104** (SCR-006.t25, RUL-912)
- Given Jonas has deleted a task 2 seconds ago; “Later” is closed.
- When Anna touches its “Done”, waits a minute, then opens “Later”.
- Then For the whole minute the row stays with “This task is no longer there.” in place of “Done”, the numbers are right at once; with the touch on “Later” the row is gone, and it is not among the done ones.

**T-105** (SCR-006.t26, RUL-015)
- Given Jonas was removed; his “Done” is answered with not_in_move, getMe does not answer.
- When 12 seconds pass, then getMe answers.
- Then First no task, no button of the move and no sentence about it, after 10 seconds “Could not load. Please try again.” with “Try again”; then SCR-003 with “You are no longer in the move to Leipzig.”

**T-106** (SCR-006.t27)
- Given getMe was asked at 18:20:01; “Make our plan” is answered at 18:20:03 and opens this page.
- When The old answer “no move” arrives at 18:20:04.
- Then This page stays with the new plan; SCR-003 does not open.

**T-107** (SCR-006.t28)
- Given Anna is writing a task, half a sentence typed.
- When She touches the message about a new moving day, then back.
- Then The list from its beginning, no question; then the form with the half sentence.

## SCR-007 Task

**T-108** (SCR-007.t1, RUL-020, RUL-021, RUL-061)
- Given Monday, 3 May, 18:20, open task of Anna.
- When She touches twice within half a second at “Done”.
- Then “Done by Anna, 3 May” and “Ticked off by Anna, Monday 18:20”; not opened again; Jonas sees it within 5 seconds, no message.

**T-109** (SCR-007.t2, RUL-009)
- Given An open task for 14 May.
- When Read on 5, 13, 14 and 15 May.
- Then “14 May, 9 days left”, “14 May, 1 day left”, “14 May, today”, “Late since 14 May. Either of you can do it.” with “14 May”.

**T-110** (SCR-007.t3, RUL-007, RUL-008, RUL-044)
- Given Under “Do this now” since 1 May.
- When Read on 8 and 9 May; “Booked” is touched.
- Then Both days “Do this now. Usually done earlier.”, on 9 May also “Late since 8 May. Either of you can do it.” “Choose the day first, under Change task.”

**T-111** (SCR-007.t4, RUL-009)
- Given Anna is alone in the move, task of 3 May open.
- When 4 May.
- Then “Late since 3 May.” and no second sentence.

**T-112** (SCR-007.t5, RUL-048, RUL-061)
- Given Nobody has it; Jonas's “I take it” arrives just before Anna's.
- When Both answers are there.
- Then Anna: “Jonas has just taken this task. Touch “I take it” again to take it over.” Her next touch counts; Jonas gets no message.

**T-113** (SCR-007.t6, RUL-901, RUL-044)
- Given The page shows 3 May; Sofia has just moved the task to 17 May.
- When Anna touches “Booked”.
- Then No mark; “Sofia has just changed the date to 17 May. Touch “Booked” again if this day is fixed.” The next touch marks 17 May.

**T-114** (SCR-007.t7, RUL-004, RUL-005)
- Given Tuesday, 4 May, moving day 14 June; two tasks for 7 June, one booked.
- When Sofia sets 28 June at 18:20.
- Then Booked: “7 June, 34 days left”. The other: “21 June, 48 days left”, “New date with moving day, Sofia, Tuesday 18:20”.

**T-115** (SCR-007.t8, RUL-005, RUL-913)
- Given Booked for 7 June, moving day 14 June.
- When The mark is taken away, then moving day becomes 21 June.
- Then 7 June at first, then 14 June.

**T-116** (SCR-007.t9, RUL-024, RUL-049, RUL-064, RUL-061)
- Given Jonas ticked it off on 3 May, its date was 5 May; it is 7 May, 22:10.
- When Sofia touches “Open again”.
- Then Late since 5 May at once; Jonas gets one message on 8 May at 8 o'clock. Had Sofia ticked it off herself: none.

**T-117** (SCR-007.t10, RUL-909, RUL-910)
- Given “Booked” was counted, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then the mark with its date; it is not taken away.

**T-118** (SCR-007.t11, RUL-909)
- Given “I take it” never arrived.
- When 10 seconds, then connected.
- Then “Not saved yet. Touch “I take it” again.”, still “Nobody has it yet”.

**T-119** (SCR-007.t12, RUL-912, RUL-901)
- Given Jonas has deleted the task 2 seconds ago.
- When Anna touches “Done”.
- Then “This task is no longer there.”, only “Go to Tasks”; after it, back does not lead here.

**T-120** (SCR-007.t13, RUL-022)
- Given Loaded on 5 May with “14 May, 9 days left”, no internet on 6 May.
- When “I take it”.
- Then “14 May, 8 days left”; grey, nothing is sent later.

**T-121** (SCR-007.t14, RUL-015)
- Given Jonas had an open task and had done one on 3 May; he leaves the move.
- When Anna opens both.
- Then “Nobody has it yet”; “Done by a parent who left our move, 3 May”.

**T-122** (SCR-007.t15, RUL-054)
- Given A done task of Mia, who was taken out of the plan, says “For Mia”.
- When “Open again”.
- Then Open, without a child; before, a touch on the name did nothing.

**T-123** (SCR-007.t16, RUL-917)
- Given Message “Late and not done yet: cancel the electricity. Either of you can do it.” of 4 May; Jonas did it on 5 May.
- When Anna touches it on 6 May.
- Then “Done by Jonas, 5 May”, no late_line, no word about the message.

**T-124** (SCR-007.t17)
- Given A usual task; Jonas has replaced its words by “Customer number is on the bill in the blue folder.”
- When Anna opens it.
- Then Only the words of Jonas; what to think of before stands nowhere.

**T-125** (SCR-007.t18, RUL-044)
- Given Anna's page says 3 May for “Order the van”; Jonas has just moved it to 17 May.
- When “Booked”, and back before the answer is there.
- Then In Tasks “Jonas has just changed “Order the van”. Your touch did not count. Open the task to see what holds now.”; the row says 17 May without “Booked”.

**T-126** (SCR-007.t19)
- Given Nobody has “Cancel the electricity”; “I take it” never arrived, Anna went back at once.
- When 10 seconds, then connected.
- Then In Tasks first “We do not know yet whether this was saved: Cancel the electricity.”, then “Not saved yet: Cancel the electricity. Open the task and touch again.”; the row says “Nobody has it yet”.

**T-127** (SCR-007.t20, RUL-020, RUL-021)
- Given 3 May: Jonas's “Done” arrives at 18:20:01, Anna's at 18:20:02; her getTask takes 4 seconds.
- When Anna has the yes of markTaskDone.
- Then At once “Done by Anna, 3 May” and “Open again”, no “Done” any more; 4 seconds later “Done by Jonas, 3 May”.

**T-128** (SCR-007.t21, RUL-912)
- Given Anna has joined another move on her second phone; the first one shows a task of the old move.
- When getTask answers not_found, getMe a second later.
- Then Until getMe answers the page as it was, never “This task is no longer there.”; then SCR-006 with the new tasks and “You are in another move now.”

**T-129** (SCR-007.t22, RUL-044)
- Given Anna is writing a task and touches the message about “Order the van”; Jonas has just moved it from 3 to 17 May.
- When “Booked”, and back before the answer is there.
- Then First her form; then the page of the van in front with “Jonas has just changed the date to 17 May. Touch “Booked” again if this day is fixed.”; back leads to the form, every word still there.

**T-130** (SCR-007.t23)
- Given Anna has changed the words of a task, “Save task” has counted, the internet goes before getTask answers.
- When The page of the task opens.
- Then The new words and the date; no last_change, above all not “Last changed by a parent who left our move”.

**T-131** (SCR-007.t24, RUL-015)
- Given Jonas was removed; his “I take it” is answered with not_in_move, getMe does not answer.
- When 12 seconds pass.
- Then Nothing of the task and no sentence about the move; after 10 seconds “Could not load. Please try again.” with “Try again”.

## SCR-008 Write a task

**T-132** (SCR-008.t1, RUL-035, RUL-908)
- Given 120 letters, 14 May, “Nobody yet”.
- When A 121st letter, then “Save task”.
- Then Not taken; saved with 120 and nobody.

**T-133** (SCR-008.t2, RUL-908, RUL-035)
- Given New task, three spaces, no day.
- When “Save task”.
- Then No call; “Write what is to do.” and “Choose a day.”

**T-134** (SCR-008.t3, RUL-036)
- Given 5 May, an open task for 3 May.
- When New words are saved.
- Then 3 May stays. 5 May can be chosen, 4 May cannot.

**T-135** (SCR-008.t5, RUL-018)
- Given 299 tasks, 40 of them done.
- When Two new ones are saved.
- Then The second: “Your plan is full: 300 tasks. Delete one, then save again.” Back without a question, one deleted, “Add task”: all there, it saves.

**T-136** (SCR-008.t6, RUL-909)
- Given Three touches on “Save task” made one task; the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then its page. Had none arrived: “Not saved yet. Touch “Save task” again.”

**T-137** (SCR-008.t8, RUL-911)
- Given Anna changes the words, Jonas the day to 17 May.
- When Both save at 18:20.
- Then New words and 17 May on both phones.

**T-138** (SCR-008.t9, RUL-912)
- Given Jonas has deleted the task 2 seconds ago.
- When Anna saves new words.
- Then “This task is no longer there.”, only “Go to Tasks”.

**T-139** (SCR-008.t10, RUL-901)
- Given Jonas and Mia are chosen; he leaves the move, or she is taken out.
- When “Save task”, twice.
- Then First the sentence with the name; then saved with “Nobody yet” or “No child”.

**T-140** (SCR-008.t11, RUL-036)
- Given Words, 7 May, Jonas, Mia; app closed on 7 May.
- When “Add task” on 8 May; back, “Yes, throw it away”; “Add task”.
- Then “You had started this.”, all but the day; then an empty page.

**T-141** (SCR-008.t12, RUL-913)
- Given Booked for 7 June.
- When 9 June is saved.
- Then “9 June”, still “Booked”.

**T-142** (SCR-008.t13, RUL-007)
- Given A task came under “Do this now” today, 5 May.
- When 5 May is chosen and saved.
- Then First “No day chosen yet”; the day is sent, the task leaves the group.

**T-143** (SCR-008.t14, RUL-909, RUL-901)
- Given The yes to deleting arrived, the answer got lost.
- When Connected again.
- Then Tasks without it, no second question. Both delete at once: the same.

**T-144** (SCR-008.t15, RUL-036, RUL-901)
- Given 5 May, 23:59: today is chosen, in a new task or for one of 14 May.
- When “Save task” at 00:01.
- Then “This day has passed. Choose a day from today on.”, nothing sent; words, parent and child stay, the old task keeps 14 May.

**T-145** (SCR-008.t16, RUL-909)
- Given New task for 14 May, “Not saved yet. Touch “Save box” again.”; then the first touch arrives.
- When 15 May is chosen, “Save task”.
- Then One task, for 15 May.

**T-146** (SCR-008.t17, RUL-909)
- Given A new task arrived, the app was closed before the answer.
- When “Add task”.
- Then An empty page; the task stands once in Tasks.

**T-147** (SCR-008.t18)
- Given 40 letters typed.
- When A message is touched, its task opens, back.
- Then The form with all 40 letters.

**T-148** (SCR-008.t19, RUL-909, RUL-037)
- Given Anna's new words arrived, the answer got lost or the app was closed; Jonas has changed them since.
- When “Save task” again.
- Then Same save_key: nothing is written, Jonas's words stay.

## SCR-009 Change our move

**T-149** (SCR-009.t1, RUL-004, RUL-005)
- Given Moving day 14 June; 9 open tasks not booked, 3 booked, one of them the van on 12 June.
- When 28 June is chosen, then “Save changes”.
- Then “9 tasks get a new date, 3 booked ones stay.” with the 3 and their dates; after saving a task of 7 June stands at 21 June, the van at 12 June.

**T-150** (SCR-009.t2, RUL-045)
- Given 5 May 2027.
- When A day is to be chosen.
- Then 5 May 2027 and 5 May 2029 can be chosen, 4 May 2027 and 6 May 2029 cannot.

**T-151** (SCR-009.t3, RUL-007)
- Given 5 May; 1 task stands under “Do this now”, 3 more would get a day before 5 May with 20 May.
- When 20 May is chosen.
- Then “4 tasks then have to be done now.”

**T-152** (SCR-009.t4, RUL-017)
- Given 14 June was taken out and saved; a task the parents wrote, not booked, is for 1 June.
- When 21 June is chosen and saved.
- Then Not the words of a first day; the task stands at 8 June.

**T-153** (SCR-009.t5, RUL-017)
- Given There never was a day; a task the parents wrote is for 20 May.
- When 14 June is chosen and saved.
- Then “The usual tasks get their dates now. What you wrote yourselves keeps its date.”; 20 May stays.

**T-154** (SCR-009.t6, RUL-017)
- Given 14 June counts, 3 booked tasks.
- When “Day not known yet”, then back and “Yes, leave”.
- Then “The usual tasks that are not booked lose their dates. 3 booked ones stay.”; 14 June still counts, no message.

**T-155** (SCR-009.t7, RUL-043, RUL-005)
- Given 14 June counts, Anna has chosen 28 June; Sofia saved 21 June one second ago.
- When Anna touches “Save changes”, then once more.
- Then First nothing is saved: “Sofia has just changed moving day to 21 June.”, “Until now: 21 June”, new numbers. Then 28 June; a task of 7 June stands at 21 June, not at 28.

**T-156** (SCR-009.t8, RUL-911)
- Given Anna has typed a new city, Sofia has saved 21 June one second ago.
- When “Save changes”.
- Then New city and 21 June both hold; no message about the city.

**T-157** (SCR-009.t9, RUL-045, RUL-034)
- Given 20 June, moving day was 14 June.
- When Only the new city is changed and saved.
- Then Saved, 14 June stays.

**T-158** (SCR-009.t11, RUL-909)
- Given 21 June is chosen, a second later 28 June.
- When The numbers for 21 June arrive last.
- Then They never stand there; “Save changes” waits for those of 28 June.

**T-159** (SCR-009.t12, RUL-909)
- Given 28 June was saved, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then Tasks; every task moved once by 14 days, one message. Had it not arrived: “Not saved yet. Touch “Save changes” again.”

**T-160** (SCR-009.t13, RUL-909, RUL-043)
- Given Moving day 14 June; 28 June was sent, “Not saved yet. Touch “Save box” again.”; then it arrives.
- When 21 June is chosen, “Save changes”, then once more.
- Then First “Moving day is now 28 June.”, nothing saved; then 21 June counts.

**T-161** (SCR-009.t14, RUL-043)
- Given loaded_plan says 14 June; Sofia saved 21 June a week ago.
- When The page opens; once more, and 28 June is chosen before getMove answers.
- Then First 21 June, no line. The second time “Until now: 21 June” and “Moving day is now 21 June.”, never “just”.

**T-162** (SCR-009.t15, RUL-908)
- Given 28 June is chosen, the new city holds three spaces.
- When “Save changes”.
- Then No call; “Please write the city you move to.”; 28 June stays chosen.

## SCR-010 Boxes

**T-163** (SCR-010.t1, RUL-058)
- Given 48 boxes, 31 packed; 5 (Kitchen) and 12 (Bedroom) have the mark.
- When The page opens.
- Then “31 of 48 boxes still packed”; “Open first” with 5, “Kitchen” and 12, “Bedroom”; then the rooms, without 5 and 12.

**T-164** (SCR-010.t2, RUL-052, RUL-058)
- Given Packed, no mark: 12 and 3 kitchen, 7 study, 9 “Garage”, 2 “Attic”; “Garage” was added first.
- When The page opens.
- Then No “Open first”. Kitchen 3, 12; Study 7; Garage 9; Attic 2. The other 6 rooms are not there.

**T-165** (SCR-010.t3, RUL-050)
- Given Boxes 1, 2 and 3 were saved, 3 was deleted, one more was saved.
- When The page opens.
- Then Boxes 1, 2 and 4; “3 of 3 boxes still packed”.

**T-166** (SCR-010.t4, RUL-915)
- Given Box 3 stands before box 12, both packed.
- When Three touches within one second at “Unpacked” of box 3.
- Then One call; only 3 is unpacked, 12 moves up after a second and is still packed.

**T-167** (SCR-010.t7, RUL-909)
- Given 31 of 48 packed; the tick of box 12 arrived, the answer got lost.
- When 10 seconds pass, then connected.
- Then First 12 still stands there: “We do not know yet whether this was saved.” Then it leaves: “30 of 48 boxes still packed”; one call.

**T-168** (SCR-010.t8, RUL-909)
- Given The same, but the tick never arrived.
- When Connected again.
- Then “Not saved yet. Touch “Unpacked” again.” at box 12; still 31. Nothing is sent by itself.

**T-169** (SCR-010.t10, RUL-059)
- Given “1 of 48 boxes still packed”.
- When “Unpacked” at this box.
- Then After a second “All boxes are unpacked.”, “Show unpacked boxes”, “Add box”, no number. Tasks are as before.

**T-170** (SCR-010.t11, RUL-059, RUL-058)
- Given Box 12 with the mark was ticked by mistake.
- When “Show unpacked boxes”, box 12, “Still packed”, back.
- Then Before: the first of the unpacked ones. After: in “Open first” again, with its words; the number is up by 1.

**T-171** (SCR-010.t13, RUL-021, RUL-058)
- Given Anna has the page open, box 20 stands under “Study”.
- When Jonas marks it “Open first”.
- Then Within 5 seconds 20 stands in “Open first” by its number and no longer under “Study”.

**T-172** (SCR-010.t14, RUL-022)
- Given Loaded on 10 May at 18:20, no internet since then.
- When On 11 May “Unpacked”, “Add box”, then box 12 is touched.
- Then The first two only say the no-internet line, all numbers stay; box 12 opens.

**T-173** (SCR-010.t15, RUL-058)
- Given 300 packed boxes, all with the mark.
- When The page opens.
- Then All 300 in “Open first”, by number; no room group, no warning, “Add box” is still there.

**T-174** (SCR-010.t16)
- Given First opening on a new phone, listBoxes does not answer.
- When 10 seconds pass.
- Then “Could not load. Please try again.”, “Try again”, “Add box”; nowhere “All boxes are unpacked.” or “Tape on the first box?”.

**T-175** (SCR-010.t17)
- Given Unpacked boxes are open, the 40th is in sight.
- When It is opened and one goes back; later the app is closed and Boxes opened again.
- Then First the same place, still open; then the beginning, closed.

**T-176** (SCR-010.t18)
- Given Largest text; box 212 with 100 letters, typed room with 30, in “Open first”.
- When The page opens.
- Then Number, words, room and “Unpacked” are complete, one below the other.

**T-177** (SCR-010.t19, RUL-912, RUL-915)
- Given Jonas has deleted box 12 two seconds ago; “31 of 48 boxes still packed” stands there.
- When Anna touches “Unpacked” of 12, waits 20 seconds, then touches “Unpacked” of 14.
- Then “This box is no longer in the list.” stands at 12 for all 20 seconds, with “30 of 47 boxes still packed”. The second touch counts for 14; then 12 and 14 go: “29 of 47 boxes still packed”. 12 is not among the unpacked ones.

**T-178** (SCR-010.t21, RUL-909)
- Given The same, but no yes came.
- When The app is closed and opened without internet.
- Then 12 stands among the packed ones, “31 of 48 boxes still packed”; once connected the list shows what holds.

**T-179** (SCR-010.t22, RUL-915)
- Given 5 packed boxes of 5; every yes comes half a second after its touch.
- When “Unpacked” at the first, second and third, half a second apart.
- Then Three calls; none moves until one second after the last touch, the third until one second after its yes; then two are left and “2 of 5 boxes still packed”.

**T-180** (SCR-010.t23, RUL-915)
- Given Box 3 stands before box 12, the yes for 3 comes after 4 seconds.
- When “Unpacked” of 3, and once more at the same spot half a second after the yes.
- Then The second touch does nothing; 12 moves up one second after the yes and is still packed.

**T-181** (SCR-010.t24, RUL-059)
- Given Unpacked: 4 on 3 May by Jonas, who has left the move, 9 on 4 May by Anna.
- When A double touch on “Show unpacked boxes”; later “Hide unpacked boxes”.
- Then 9 “Anna, 4 May”, then 4 “left our move, 3 May”, still shown after the double touch; then both hidden.

**T-182** (SCR-010.t25, RUL-022, RUL-909, RUL-910)
- Given “31 of 48 boxes still packed”, the whole plan loaded on 3 May at 18:19. Anna ticks box 12 at 18:20, the yes comes, then the internet goes.
- When The app is closed and opened without internet; later it is connected.
- Then “30 of 48 boxes still packed”; 12 is the first unpacked one, “Anna, 3 May”; loaded at 18:19. Connected: the same, or “Jonas, 3 May” when his tick was first.

**T-183** (SCR-010.t26)
- Given Anna has Boxes open; the other parent has removed her, getMe does not answer.
- When “Unpacked” of box 12; 10 seconds pass; then getMe answers without a move.
- Then The list and “Add box” go at once, nothing is said about the move; “Could not load. Please try again.” with “Try again”; then SCR-003 with the city.

**T-184** (SCR-010.t27, RUL-910)
- Given Jonas's “Unpacked” for box 12 arrives on 3 May at 18:20:01, Anna's at 18:20:02.
- When Both have their yes, then the list loads again.
- Then Unpacked once, the number falls by 1. Anna's phone first says “Anna, 3 May”, after the loading “Jonas, 3 May” as his does; she reads no error.

## SCR-011 Box

**T-185** (SCR-011.t1, RUL-050)
- Given Boxes 1, 2 and 3 were saved, box 3 was deleted.
- When Anna saves a new box for the kitchen.
- Then “4” with “Write this on the box.” and “Kitchen”; opened again from Boxes: “4” without the line.

**T-186** (SCR-011.t2, RUL-052, RUL-050)
- Given Box 14, just saved for “Guest room”.
- When “Next box”, saved there, then back.
- Then The new page began with “Guest room” chosen, no words, no mark; then “15”; back leads to Boxes, not to box 14.

**T-187** (SCR-011.t3, RUL-050)
- Given Box 14 for the kitchen.
- When Changed to the hall under “Change box” and saved.
- Then “14”, “Hall”, no “Write this on the box.”

**T-188** (SCR-011.t5, RUL-021, RUL-910)
- Given 3 July, box 14 packed.
- When Sofia touches twice within half a second at “Unpacked”.
- Then One call; “Unpacked by Sofia, 3 July”; not put back. Anna sees it within 5 seconds, no message.

**T-189** (SCR-011.t6, RUL-910)
- Given Sofia's “Unpacked” arrives at 18:20:01, Anna's at 18:20:02.
- When Both answers are there.
- Then “Unpacked by Sofia, 3 July” on both phones, no error for Anna.

**T-190** (SCR-011.t7, RUL-059)
- Given Box 7, kitchen, “Pots”, marked Open first, unpacked on 3 July.
- When “Still packed”.
- Then “Kitchen”, “Pots”, “Open first”; no “Unpacked by”. Before it neither the mark nor its button was there.

**T-191** (SCR-011.t8, RUL-910)
- Given Sofia unpacked box 7 (no mark) 2 seconds ago, the page still shows it packed.
- When Anna touches “Open first”.
- Then “Sofia has already unpacked this box.”, mode unpacked; after “Still packed” there is no mark.

**T-192** (SCR-011.t9, RUL-910, RUL-021)
- Given Anna sets the mark at 18:20:01, Jonas takes it off at 18:20:02.
- When 5 seconds later.
- Then No mark on both phones.

**T-193** (SCR-011.t10, RUL-909, RUL-910)
- Given “Open first” was counted, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then the mark; it is not taken off, one call.

**T-194** (SCR-011.t11, RUL-909)
- Given “Unpacked” never arrived.
- When 10 seconds, then connected.
- Then “Not saved yet. Touch “Unpacked” again.”, still packed; nothing is sent by itself.

**T-195** (SCR-011.t12, RUL-912)
- Given Jonas has deleted the box 2 seconds ago.
- When Anna touches “Unpacked”.
- Then “This box is no longer in the list.”, only “Go to Boxes”; after it, back does not lead here.

**T-196** (SCR-011.t13, RUL-022)
- Given Box 14 loaded, no internet.
- When “Next box”.
- Then Grey, only the no-internet line; “14”, room and words can still be read and copied.

**T-197** (SCR-011.t14)
- Given Written down on Tuesday, 29 June, 18:20 by Anna.
- When Read on 5 and on 6 July.
- Then “Written down by Anna, Tuesday 18:20”, then “Written down by Anna, 29 June, 18:20”.

**T-198** (SCR-011.t15, RUL-059)
- Given Jonas unpacked box 14 on 3 July and has left the move.
- When Anna opens it.
- Then “Unpacked by a parent who left our move, 3 July”; “Still packed” works.

**T-199** (SCR-011.t16, RUL-909)
- Given The server has given a new box the number 15, the internet goes before getBox answers.
- When The page opens.
- Then “15” with “Write this on the box.”, room and words at once, no “Written down by”; it comes when connected. One box in the list.

**T-200** (SCR-011.t18)
- Given “Still packed” stands at another spot than “Unpacked”.
- When It is touched half a second after the yes to “Unpacked”.
- Then It works: the box is packed again. A second touch at the old spot had done nothing.

**T-201** (SCR-011.t19, RUL-910)
- Given Sofia's “Unpacked” of 3 July was a second faster than Anna's; Anna has her yes, getBox has not answered.
- When Anna looks, then getBox answers.
- Then At once “Still packed” and “Unpacked by Anna, 3 July”; then “Unpacked by Sofia, 3 July”. Without internet after the yes Anna's name stays until the next loading.

**T-202** (SCR-011.t20)
- Given Anna joins another move on her second phone; the first one shows box 14 of the old one.
- When getBox answers not_found there.
- Then Never “This box is no longer in the list.”: Tasks of the new move with “You are in another move now.”

**T-203** (SCR-011.t21)
- Given Anna was removed; “Unpacked” answers not_in_move, getMe does not answer.
- When 3 seconds, 10 seconds, then getMe names no move.
- Then Heading, way back and bottom row only; then “Could not load. Please try again.” with “Try again”; then SCR-003 with the city.

## SCR-012 Write a box

**T-204** (SCR-012.t1, RUL-051)
- Given Kitchen chosen.
- When Saved with no words, with 100 letters, with 101 letters.
- Then Saved, saved; at 101 “100 letters at most. 1 too many.”, nothing sent, all 101 still there.

**T-205** (SCR-012.t2, RUL-051)
- Given “Pots” typed, no room.
- When “Save box”.
- Then “Choose a room.”, no call, “Pots” still there.

**T-206** (SCR-012.t3, RUL-052)
- Given First box of the move, 8 rooms on offer.
- When “Another room”, “Attic”, saved; at the next box “attic” typed, saved.
- Then 9 rooms on offer at the second box and at the third one; both boxes in “Attic”.

**T-207** (SCR-012.t4, RUL-052, RUL-050)
- Given Box 14 is the only one in “Attic”.
- When Changed to the kitchen, saved.
- Then Still box 14; “Attic” is not on offer at the next box.

**T-208** (SCR-012.t5, RUL-018, RUL-050)
- Given 299 boxes, numbers 1 to 299.
- When “Save box” for two more; then box 12 is deleted and “Add box” touched.
- Then Number 300. Then “Your list is full: 300 boxes. Delete one, then save again.” At “Add box” the typed words stand there; saved, it gets 301.

**T-209** (SCR-012.t6, RUL-050, RUL-909)
- Given Boxes 1, 2, 3 saved, 3 deleted.
- When Three touches at “Save box” within one second.
- Then One call, one box, number 4.

**T-210** (SCR-012.t7, RUL-050)
- Given Anna and Jonas each fill in a new box; the last number is 14.
- When Both touch “Save box” at the same moment.
- Then 15 and 16, one each, both boxes on both phones within 5 seconds.

**T-211** (SCR-012.t8, RUL-909)
- Given The box was saved as 15, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, fields locked; then the page of box 15; one box in the list.

**T-212** (SCR-012.t9, RUL-909)
- Given “Save box” never arrived.
- When 10 seconds, then connected, touched again.
- Then “Not saved yet. Touch “Save box” again.”, everything typed is there; then number 15.

**T-213** (SCR-012.t11, RUL-911)
- Given Box 14, kitchen, “Pots”.
- When Anna saves the words “Pans”, Jonas the hall, at the same moment.
- Then Hall and “Pans” on both phones.

**T-214** (SCR-012.t12, RUL-053)
- Given Box 14, kitchen.
- When Jonas saves the hall at 18:20:01, Anna the cellar at 18:20:02.
- Then Cellar on both phones, no notice.

**T-215** (SCR-012.t14, RUL-909)
- Given The yes to deleting box 14 never arrived.
- When 10 seconds, then connected.
- Then “We do not know yet whether box 14 is deleted.”, then “Box 14 is still in the list. Touch “Delete box” again.”

**T-216** (SCR-012.t15, RUL-912)
- Given Jonas has deleted box 14 2 seconds ago.
- When Anna touches “Save box”.
- Then “This box is no longer in the list.”, only “Go to Boxes”; no new box.

**T-217** (SCR-012.t17, RUL-022)
- Given “Coats” typed, the internet goes.
- When “Save box”, then connected again.
- Then Grey, only the no-internet line, no number; connected: works without typing again.

**T-218** (SCR-012.t18, RUL-909)
- Given “Save box” touched, the app closed before the answer, saved as 15.
- When “Add box” an hour later.
- Then First “We do not know yet whether this was saved.”, no field can be changed; then an empty page with “Your last box is saved as box 15. Write this on the box.”; box 15 is there once.

**T-219** (SCR-012.t19)
- Given New box, hall chosen, “Coats” typed.
- When The app closed; “Add box” the next day; back, “No, keep it”; back, “Yes, throw it away”; “Add box”.
- Then Hall, “Coats” and draft_line; “Throw away what you wrote?”; all still there; Boxes; then an empty page.

**T-220** (SCR-012.t20)
- Given A draft waits with kitchen and “Pots”; box 14 goes to “Guest room”.
- When “Next box” on the page of box 14.
- Then Kitchen and “Pots” with “The room is Kitchen, not Guest room. Choose another one if that is wrong.” Without a draft: “Guest room” chosen, nothing else.

**T-221** (SCR-012.t22, RUL-909)
- Given New box, kitchen sent, “Not saved yet. Touch “Save box” again.” came, that try arrives late as 15.
- When The hall is chosen, “Save box”.
- Then One box, 15, hall.

**T-222** (SCR-012.t23)
- Given Anna is alone in the move.
- When “Delete box” at box 14.
- Then “Delete box 14?”; once Jonas has joined “Delete box 14 for both of you?”

**T-223** (SCR-012.t24, RUL-912)
- Given Box 14, “Pans” typed and not saved.
- When “Delete box”, “No, keep it”; then “Delete box”, “Yes, delete it”.
- Then “Delete box 14 for both of you?”; “Pans” still there. Then Boxes without 14; back leads neither here nor to box 14.

**T-224** (SCR-012.t25, RUL-909, RUL-053)
- Given Box 14, kitchen. The hall was sent, “Not saved yet. Touch “Save box” again.” came, that try arrives late.
- When The cellar is chosen, “Save box” once.
- Then Two calls: the known save_key changes nothing, then the cellar goes out with a new one. Cellar on both phones, SCR-011 opens once.

**T-225** (SCR-012.t26, RUL-909)
- Given New box, kitchen sent, “Not saved yet. Touch “Save box” again.” came, hall chosen, the app closed; the first try arrives late as 15.
- When “Add box”, then “Save box”.
- Then Hall is chosen, “Box 15 is already saved, but without your last changes. Touch “Save box” to save them.” Then one box, 15, hall.

**T-226** (SCR-012.t27, RUL-051)
- Given Words of 99 letters, then one emoji, then one more letter.
- When “Save box” after the emoji; the same with the further letter.
- Then Saved with 100; with 101 “100 letters at most. 1 too many.”

**T-227** (SCR-012.t28)
- Given Hall and “Coats” typed for a new box.
- When A message is touched, Tasks opens, back; then “Boxes” in the bottom row, “Add box”.
- Then No question both times; hall and “Coats” are there, the second time with “You had started this.”

## SCR-013 Children

**T-228** (SCR-013.t1, RUL-023, RUL-057)
- Given 10 April 2027, moving day 14 June 2027, no child.
- When Mia is added and one comes back.
- Then empty_words is gone; “Mia”, the task for the new school, “19 April”, “6 tasks open”.

**T-229** (SCR-013.t2, RUL-006, RUL-007, RUL-057)
- Given 24 May 2027, moving day 14 June 2027, no child.
- When Mia is added.
- Then “Do this now” before the first task, no date with it, “6 tasks open”.

**T-230** (SCR-013.t3, RUL-006)
- Given 10 May. Open for Mia: one task under “Do this now”, one for 3 May, one for 20 May.
- When They are crossed off one after the other on her page, each time one comes back.
- Then “Do this now”, then “Late since 3 May”, then “20 May”, then “All done”; numbers 3, 2, 1.

**T-231** (SCR-013.t4)
- Given The next task of Mia is for 14 May.
- When Midnight at the end of 14 May passes with the page open.
- Then “14 May” becomes “Late since 14 May” within 5 seconds; it is still the next task.

**T-232** (SCR-013.t6, RUL-017)
- Given Never a moving day. Mia has 6 usual tasks and one booked for 5 June.
- When The page opens; then the booked one is crossed off.
- Then The booked one with “5 June” and “7 tasks open”; then the first usual one with “Date follows when you know moving day” and “6 tasks open”.

**T-233** (SCR-013.t7, RUL-017, RUL-021)
- Given Moving day was 14 June and was taken out; the only open task of Mia is an own one for 1 June, not booked.
- When Jonas sets 21 June while Anna has the page open.
- Then Within 5 seconds “8 June” in place of “1 June”.

**T-234** (SCR-013.t8, RUL-056)
- Given Anna deletes all 6 tasks of the baby Ben; Mia has 6 done ones and none open.
- When The page opens.
- Then Ben “No tasks”, Mia “All done”.

**T-235** (SCR-013.t9, RUL-021)
- Given Anna has the page open with Mia.
- When Jonas adds Ben.
- Then Within 5 seconds Ben stands after Mia with “6 tasks open”; Mia has not moved, the reader says nothing.

**T-236** (SCR-013.t10, RUL-023, RUL-054)
- Given Two children called Mia, the second added with yes; 2 tasks of the first are done.
- When The page opens; then the first one is taken out.
- Then “4 tasks open” and “6 tasks open”; then only the Mia with 6.

**T-237** (SCR-013.t11)
- Given One task of Mia was just crossed off under Tasks, 4 were open.
- When Children is opened and listChildren takes 3 seconds.
- Then “3 tasks open” from the first moment, never 4.

**T-238** (SCR-013.t12, RUL-022)
- Given Loaded on 14 May, next task for 14 May, no internet.
- When Opened on 15 May; “Add child” and then Mia are touched.
- Then “Late since 14 May”; only the no-internet line, no empty page; Mia opens.

**T-239** (SCR-013.t13)
- Given Nothing was ever loaded on this phone.
- When listChildren does not answer for 10 seconds.
- Then “Could not load. Please try again.” with “Try again”; “Is a child coming along?” is not there.

**T-240** (SCR-013.t14, RUL-018, RUL-055)
- Given 8 children, names with 30 letters, next tasks with 120, largest text.
- When The page opens.
- Then All 8 are there without a further touch, nothing is cut off; “Add child” can be reached and still opens SCR-015.

**T-241** (SCR-013.t15, RUL-021)
- Given Jonas has the page open.
- When Anna removes him from the move.
- Then Within 5 seconds SCR-003 with “You are no longer in the move to Leipzig.”; no name of a child is left on his phone.

**T-242** (SCR-013.t16)
- Given Anna joins another move on her second phone; the first one shows Mia.
- When listChildren answers with the other move_id.
- Then No child of the new move under this page; SCR-006 opens with “You are in another move now.”

**T-243** (SCR-013.t17, RUL-007)
- Given Next task under “Do this now” since 1 May.
- When Read on 8 and on 9 May.
- Then “Do this now”; then “Do this now” and “Late since 8 May”.

**T-244** (SCR-013.t18, RUL-021, RUL-022)
- Given Mia “4 tasks open”; Jonas crosses off 2 of them.
- When 6 seconds later Anna's internet goes and she opens Mia.
- Then “2 tasks open” before and after it went; SCR-014 shows these 2 as open and the other 2 as done.

**T-245** (SCR-013.t19)
- Given Mia “4 tasks open”, 2 are done meanwhile.
- When listChildren answers, listTasks gives no answer for 10 seconds; the next round brings both.
- Then “4 tasks open” and “Could not load. Please try again.”; then “2 tasks open” without the line.

**T-246** (SCR-013.t20, RUL-021)
- Given Jonas looks at Mia; Anna removes him; getMe answers only 12 seconds after it was asked.
- When Read after 5, 15 and 17 seconds.
- Then Mia is gone, no “Is a child coming along?”, no “Add child”; then “Could not load. Please try again.” with “Try again”; then SCR-003 with “You are no longer in the move to Leipzig.”

**T-247** (SCR-013.t21)
- Given Anna has joined another move on her second phone; on the first one getMe is silent for 12 seconds.
- When The first one learns it.
- Then Never SCR-003; after the answer SCR-006 with “You are in another move now.”

**T-248** (SCR-013.t22, RUL-022, RUL-023)
- Given Mia was just added, the internet goes before her tasks are loaded.
- When One goes to Children; later the phone is connected.
- Then “Mia” without a number, neither “No tasks” nor “All done”; then “6 tasks open”.

**T-249** (SCR-013.t23, RUL-022)
- Given Mia has one open task, for 20 May; an own one for 7 May is saved, then the internet goes.
- When Children is opened.
- Then The new one with “7 May” is the next task; “2 tasks open”.

**T-250** (SCR-013.t24, RUL-021)
- Given “4 tasks open”; “Done” at “Tell the old doctor” on the page of Mia, back after 1 second; the touch never arrives.
- When 10 seconds pass here, connected.
- Then “Not saved: “Tell the old doctor” for Mia is still open. Open the child and touch “Done” again.”, read at once; still “4 tasks open”. Had it counted: “3 tasks open”, no sentence.

**T-251** (SCR-013.t25)
- Given The whole plan was loaded at 18:00; Children is open until 18:03, then the internet goes.
- When One reads when the plan was loaded.
- Then 18:00, although the children are from 18:03.

## SCR-014 Child

**T-252** (SCR-014.t1, RUL-023, RUL-057)
- Given 10 April 2027, moving day 14 June 2027, Mia just added.
- When The page opens.
- Then “6 tasks open”; to leave: three with “3 May”; to find: the school “19 April”, then doctor and clubs “28 June”; all “Nobody has it yet”; no “More”, no “Done”.

**T-253** (SCR-014.t2, RUL-006, RUL-007)
- Given Same moving day, Mia added on 24 May 2027.
- When Read on 24 May, 31 May and 1 June.
- Then The three to leave and the new school: twice “Do this now” without a date, on 1 June also “Late since 31 May”.

**T-254** (SCR-014.t3, RUL-017)
- Given Never a moving day; the new doctor is booked for 5 June.
- When The page opens.
- Then To find: the doctor first with “5 June”, “Booked”; then two without a date.

**T-255** (SCR-014.t4, RUL-017)
- Given Moving day 14 June was taken out; own task for 1 June.
- When 21 June is set.
- Then “8 June” under “More”.

**T-256** (SCR-014.t5)
- Given Two own tasks for 20 May: first written one of Jonas, then one of nobody.
- When Both phones open the page.
- Then Nobody's first, on both.

**T-257** (SCR-014.t7, RUL-910, RUL-021)
- Given Jonas's “Done” arrives at 18:20:01, Anna's at 18:20:02.
- When Both answers are there.
- Then Once, with “Jonas”, on both phones; no error for Anna.

**T-258** (SCR-014.t8, RUL-909)
- Given “Done” was counted, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then as success; one call. Had it not arrived: “Not saved yet. Touch “Done” again.”

**T-259** (SCR-014.t9)
- Given One open, 5 done.
- When “Done” at the last one.
- Then “Everything for Mia is done.”; 6 under “Done”; both ways to add and change stay.

**T-260** (SCR-014.t10, RUL-056)
- Given The parents have deleted all 6 of Ben.
- When The page opens.
- Then “There is nothing to do for Ben.”, not “Everything … is done.”

**T-261** (SCR-014.t11, RUL-054)
- Given Jonas took Mia out 2 seconds ago.
- When Anna touches “Done”.
- Then “Mia was taken out of the plan.”, only “Go to Children”; after it, back does not lead here.

**T-262** (SCR-014.t13, RUL-054, RUL-056)
- Given Mia was taken out with 2 done tasks and added again.
- When Her new page opens.
- Then “6 tasks open”, no “Done”.

**T-263** (SCR-014.t14, RUL-022)
- Given Loaded on 14 May with a task for that day; no internet on 15 May.
- When “Done” is touched, then the task.
- Then “Late since 14 May”; the no-internet line, nothing sent later; the task opens.

**T-264** (SCR-014.t15)
- Given Nothing loaded.
- When getChild gives no answer for 10 seconds.
- Then “Could not load. Please try again.”; neither “nothing to do” nor “taken out”.

**T-265** (SCR-014.t16, RUL-023)
- Given Mia was just added; getChild takes 3 seconds.
- When SCR-015 leads here.
- Then “Mia” at once, no number, not “There is nothing to do for Mia.”; then “6 tasks open”.

**T-266** (SCR-014.t18, RUL-909)
- Given “Done” at “Tell the old doctor” never arrives.
- When Back after 1 second, connected.
- Then SCR-013: “Not saved: “Tell the old doctor” for Mia is still open. Open the child and touch “Done” again.” Had it counted: nothing.

**T-267** (SCR-014.t19, RUL-912)
- Given Jonas deleted only this task 2 seconds ago.
- When Anna touches its “Done”, then a minute later another row.
- Then “This task is no longer there.” for that minute, the number one less at once; then no row, also not under “Done”.

**T-268** (SCR-014.t20)
- Given Anna has joined another move on her second phone.
- When getChild answers not_found here.
- Then SCR-006 with “You are in another move now.”, never “Mia was taken out of the plan.”

**T-269** (SCR-014.t21, RUL-020, RUL-915)
- Given 3 May, 6 open.
- When Anna touches the first “Done” three times within one second.
- Then One call; “5 tasks open”; a second after the yes it is on top of “Done” with “Anna, 3 May”, and the next ones have moved up.

**T-270** (SCR-014.t22, RUL-020)
- Given 6 open; the yes to “Done” takes 4 seconds.
- When Read after 2 and 6 seconds; the same place is touched after 4.5.
- Then Row open, “6 tasks open”; then under “Done”, “5 tasks open”; the touch does nothing.

## SCR-015 Write a child

**T-271** (SCR-015.t1, RUL-056, RUL-057, RUL-006)
- Given 24 May 2027, moving day 14 June 2027, no children.
- When “Mia” is saved.
- Then SCR-014 with 6 tasks: 4 under “Do this now” (new school, leaving school, doctor and clubs), 2 for 28 June. Back leads to Children, not to the form.

**T-272** (SCR-015.t2, RUL-055)
- Given The field holds three spaces.
- When “Save child”.
- Then “Please type the first name.”, no call, one can type at once.

**T-273** (SCR-015.t3, RUL-055)
- Given 30 letters stand in the field.
- When A 31st is typed; then 45 letters are pasted into the empty field.
- Then Both times 30 stand there and “A name can have up to 30 letters.”; they can be saved.

**T-274** (SCR-015.t4, RUL-055)
- Given “ Mia ” is typed with a space on both sides.
- When “Save child”.
- Then “Mia” is saved; a Mia already there is found.

**T-275** (SCR-015.t5, RUL-018)
- Given 7 children, 100 tasks.
- When An 8th child is saved, then a 9th is tried.
- Then The 8th has 6 tasks; at the 9th “A plan holds up to 8 children.”, its name stays in the field.

**T-276** (SCR-015.t6, RUL-018, RUL-056)
- Given 294 tasks, done ones included; another plan with 295.
- When “Mia” is saved in both.
- Then First: 300 tasks. Second: “A plan holds up to 300 tasks, and there is no room for the 6 of Mia. Delete some, then save again.”; no child, still 295 tasks.

**T-277** (SCR-015.t7, RUL-056)
- Given Jonas's “Mia” arrives at 18:20:01, Anna's “mia” at 18:20:02.
- When Anna's answer is there.
- Then “Mia is already there. Add a second mia?” No: Jonas's Mia, 6 tasks in all. Yes: two children, 12 tasks.

**T-278** (SCR-015.t8, RUL-909)
- Given “Mia” is typed.
- When Three touches at “Save child” within one second.
- Then One child, 6 tasks, no question about the name.

**T-279** (SCR-015.t9, RUL-909)
- Given “Save child” in new was saved, the answer got lost.
- When 10 seconds pass, then the phone is connected.
- Then “We do not know yet whether this was saved.”, then SCR-014 with Mia; one child, nothing was sent again.

**T-280** (SCR-015.t10, RUL-909)
- Given “Save child” in new never arrived.
- When Connected again, then one more touch.
- Then “Not saved yet. Touch “Save child” again.”, “Mia” still stands there; then one child.

**T-281** (SCR-015.t11, RUL-021)
- Given Anna has typed “Mila” over “Mia”; Jonas saves “Mia-Sophie”.
- When 5 seconds pass, then Anna saves.
- Then “Mila” stays in the field with “The name is “Mia-Sophie” now. What you typed is not saved yet.”; then Mila on both phones, also at done tasks.

**T-282** (SCR-015.t12)
- Given Anna has typed “Mila” over “Mia”; Jonas took Mia out 2 seconds ago.
- When Anna touches “Save child”.
- Then “Mia was taken out of the plan.”, no field; “Go to Children” leads to a list without Mia and Mila.

**T-283** (SCR-015.t13, RUL-054, RUL-056)
- Given Mia has 4 open tasks, one of them written by Anna, and 2 done.
- When “Take child out” and yes; then Mia is added again.
- Then Children without Mia; 4 tasks gone, 2 done ones say “for Mia” and open no child. The new Mia has 6 tasks, Anna's is not among them.

**T-284** (SCR-015.t14)
- Given “Mila” is typed over “Mia”, then “Take child out”.
- When The question is answered with no.
- Then It asked “Take Mia out?”; “Mila” still stands in the field, nothing was sent.

**T-285** (SCR-015.t16, RUL-056)
- Given Mia has 4 of her 6 usual tasks, 2 were deleted.
- When She is renamed to “Mila”.
- Then 4 tasks, all “for Mila”; the 2 do not come back.

**T-286** (SCR-015.t17)
- Given Mila and Mia come along.
- When Mila is renamed to “Mia”.
- Then Saved without a question; two children called Mia.

**T-287** (SCR-015.t18)
- Given “Mi” is typed in new; in change nothing is typed.
- When Back, on both forms.
- Then New: “Throw away what you wrote?”, and after no “Mi” stands there. Change: SCR-014 at once.

**T-288** (SCR-015.t19, RUL-022)
- Given “Mia” is typed, then the internet goes.
- When The grey “Save child” is touched; a minute later the phone is connected.
- Then Only the no-internet line; “Mia” stays, nothing is sent by itself, the button works again.

**T-289** (SCR-015.t20)
- Given Largest text, a name of 30 letters, the letters are open.
- When “Take child out” is touched.
- Then The question with both names and both answers can be read and reached in full.

**T-290** (SCR-015.t21, RUL-909)
- Given Anna's “Mia” never arrived; Jonas's own “Mia” was saved in the same seconds.
- When Anna's phone is connected again, then she touches “Save child”.
- Then “Not saved yet. Touch “Save child” again.”, not Jonas's child; then “Mia is already there. Add a second Mia?”

**T-291** (SCR-015.t23, RUL-021, RUL-054)
- Given Mia and Ben come along. Anna has “Take Mia out?” open; Jonas renames Mia to “Mila”.
- When 5 seconds pass, then Anna says yes.
- Then “The name is “Mila” now.” and “Take Mila out?”; after the yes Ben is left.

**T-292** (SCR-015.t24, RUL-909)
- Given The yes to taking Mia out arrived, its answer got lost.
- When getChild answers not_found, getMe names the same move.
- Then Children without Mia, no question again. Had the yes not arrived: “Mia is still in the plan. Touch “Take child out” again.”

**T-293** (SCR-015.t25, RUL-055)
- Given A name of 28 letters and 2 emojis, each made of several characters inside.
- When “Save child”; on another try a 31st sign is typed.
- Then 30 signs are saved, the server refuses nothing; the 31st is not taken, “A name can have up to 30 letters.”

**T-294** (SCR-015.t26, RUL-909)
- Given “Mia” had “Not saved yet. Touch “Save box” again.”, then arrives after all; meanwhile it was corrected to “Mila”.
- When One touch at “Save child”.
- Then One child called Mila with 6 tasks, no Mia, no question.

**T-295** (SCR-015.t27)
- Given “Mi” is typed in new; a message about a task comes.
- When It is touched, then back.
- Then The task opens without a question; then the form with “Mi”. The bottom row instead: “Throw away what you wrote?”

**T-296** (SCR-015.t28)
- Given Anna has “Change child” of Mia open and joins another move on her second phone.
- When getChild answers not_found here, getMe names the new move.
- Then SCR-006 with “You are in another move now.”; nowhere “Mia was taken out of the plan.”

**T-297** (SCR-015.t29)
- Given “Save child” is answered with not_in_move; getMe answers only after 12 seconds, with no move.
- When Read after 1, 10 and 12 seconds.
- Then Heading, way back and bottom row, no field; then also “Could not load. Please try again.” with “Try again”; then SCR-003.

## SCR-016 Our move

**T-298** (SCR-016.t1, RUL-034)
- Given Hamburg to Leipzig, moving day 14 June.
- When Read on 22 May, 13, 14, 15 and 19 June.
- Then “23 days to moving day”, “1 day to moving day”, “Today is moving day.”, “Day 1 in the new home”, “Day 5 in the new home”; on the last two “Moving day was 14 June”.

**T-299** (SCR-016.t2)
- Given Loaded on 22 May with “23 days to moving day”, no internet on 23 May.
- When The page opens; “Remove the other parent” is touched.
- Then “22 days to moving day”; only the no-internet line, no question. “Invite the other parent” and “Me” open.

**T-300** (SCR-016.t3, RUL-013, RUL-046)
- Given An invitation was made on 3 May and first shared on 5 May.
- When The page is read on 4 May, on 5 May after sharing, and just after midnight at the end of 12 May.
- Then “Nobody here yet”, “Invited, no answer yet”, 5 seconds after midnight “Nobody here yet”.

**T-301** (SCR-016.t5)
- Given The place turns from invited to Jonas half a second before Anna touches “Invite the other parent”.
- When The touch lands where “Remove the other parent” stands now.
- Then Nothing opens; a second later the button works.

**T-302** (SCR-016.t6, RUL-015, RUL-060, RUL-064)
- Given 23:10. Jonas has 5 open and 3 done tasks and looks at one.
- When Anna touches “Yes, remove Jonas” three times within one second.
- Then One removal. Within 5 seconds SCR-003 on his phone, the message at once. At Anna 5 tasks without a name, 3 with “left our move”, “Nobody here yet”.

**T-303** (SCR-016.t7, RUL-920)
- Given “Remove Jonas?” is open; Jonas left 2 seconds ago.
- When Anna touches the yes.
- Then “Jonas is no longer in your move.”; only his message of leaving goes out. Had Sofia joined by then, she would stay.

**T-304** (SCR-016.t8, RUL-909)
- Given The yes to removing Jonas arrived, its answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether Jonas was removed.”, then “Jonas is no longer in your move. The place is empty again.” Had it not arrived: “Jonas is still in your move. Touch “Remove the other parent” again.”

**T-305** (SCR-016.t9, RUL-921, RUL-016)
- Given Both have the question open. Anna's yes arrives at 18:20:01, Jonas's at 18:20:02.
- When Both answers are there.
- Then Anna: SCR-003. Jonas is still in: “Anna is no longer in your move. You are the last one here. All tasks, boxes and children are deleted for good.” Nothing is deleted before his second yes.

**T-306** (SCR-016.t10, RUL-921)
- Given Anna is alone, “You are the last one here.” is open; Sofia has joined 2 seconds ago.
- When Anna touches “Yes, leave and delete everything”.
- Then Nothing is deleted; “Sofia has just joined your move.” with the question for two.

**T-307** (SCR-016.t11, RUL-016, RUL-067, RUL-068)
- Given Anna is alone with 30 tasks, 4 boxes, 2 children and a link until 12 May.
- When She says yes to leaving on 8 May.
- Then One question, then SCR-003 with “You are no longer in the move to Leipzig.”; back leaves the app. The link says “This invitation no longer works. Ask for a new link.”

**T-308** (SCR-016.t12, RUL-014, RUL-064)
- Given Anna, the starter, leaves at 21:30; Jonas has the page open.
- When 5 seconds; then Sofia joins the next day.
- Then “Jonas, started this move” and “Nobody here yet”; the message comes at 8 o'clock. Then he has “Remove the other parent” for Sofia.

**T-309** (SCR-016.t13, RUL-909)
- Given The yes to leaving never arrived.
- When 10 seconds, then connected.
- Then “We do not know yet whether you have left.”, then “You are still in our move. Touch “Leave our move” again.” Nothing is sent by itself.

**T-310** (SCR-016.t14, RUL-921)
- Given Anna has left on her second phone; on the first one the question is open.
- When She touches the yes there.
- Then SCR-003, no second question.

**T-311** (SCR-016.t15, RUL-921, RUL-002)
- Given Anna joined another move on her second phone 2 seconds ago.
- When On the first one she says yes to leaving the old move.
- Then She stays in the new move: SCR-006 with “You are in another move now.”

**T-312** (SCR-016.t16, RUL-017)
- Given Jonas takes moving day out while Anna reads “23 days to moving day”.
- When 5 seconds pass.
- Then “Moving day not known yet”, no date and no days.

**T-313** (SCR-016.t17, RUL-001)
- Given Both cities with 60 letters, both names with 30, 8 children with 30, largest text.
- When The page is read, then “Remove the other parent” is touched.
- Then Every name in full, every button can be reached, the question stands there in full with both answers.

**T-314** (SCR-016.t18, RUL-001, RUL-014, RUL-047)
- Given Anna started and is alone, Jonas touches “Join this move”.
- When 5 seconds pass on both phones.
- Then Anna: “Jonas”, no invite, “Remove the other parent”. Jonas: “Anna, started this move”, no such button, but “Only the parent who started this move can remove the other one.”

**T-315** (SCR-016.t19, RUL-921, RUL-016)
- Given Jonas said yes to leaving, Anna had left a second before; the question of the last one has just come.
- When He touches the same spot again 0.3 seconds later.
- Then Nothing happens: the question is still open, all tasks are there.

**T-316** (SCR-016.t20, RUL-921)
- Given Jonas says yes to leaving and goes to Tasks after 1 second; Anna's leaving had arrived first.
- When The answer comes.
- Then “Our move” in front with “Anna is no longer in your move. You are the last one here. All tasks, boxes and children are deleted for good.” After “No, stay” back leads to Tasks.

**T-317** (SCR-016.t21, RUL-909)
- Given Anna says yes to leaving and goes to Tasks; no answer comes.
- When 10 seconds pass.
- Then “Our move” in front with “We do not know yet whether you have left.”; nothing is sent again.

**T-318** (SCR-016.t22)
- Given The whole plan was loaded at 10:00; this page asked getMove last at 10:03.
- When The internet goes at 10:04.
- Then What came at 10:03 stands there; on top the plan was loaded at 10:00.

**T-319** (SCR-016.t23, RUL-917)
- Given Jonas had joined and has left again.
- When Anna touches the old message “Jonas has joined your move. You both see the same plan now.”, then back.
- Then SCR-017, then here “Nobody here yet”.

**T-320** (SCR-016.t24, RUL-060)
- Given Anna was removed; getMove answers not_in_move, getMe only after 12 seconds.
- When Read after 1, 10 and 12 seconds.
- Then “Our move” and “Me” without cities, names and buttons of the move; then also “Could not load. Please try again.” with “Try again”; then SCR-003 with “You are no longer in the move to Leipzig.”

## SCR-017 Invite the other parent

**T-321** (SCR-017.t1, RUL-013, RUL-046, RUL-909)
- Given Never an invitation. 5 May, 18:20.
- When “Share the link” is touched three times within one second.
- Then One call, one invitation, the choice for sending opens once with the words and the link. Behind it: “No answer yet. The link counts until 12 May.”

**T-322** (SCR-017.t2, RUL-046)
- Given First touch on 5 May, sending broken off.
- When Shared again on 9 May.
- Then Same link, still “until 12 May”. Nowhere does it say “sent”.

**T-323** (SCR-017.t3, RUL-013)
- Given Counts until 12 May. The page is open on the phone that shared it and on one 6 hours behind.
- When Midnight at the end of 12 May passes on the first phone.
- Then Within 5 seconds both say “This link no longer works.” and “It counted until 12 May.” On the second phone it is 18:00.

**T-324** (SCR-017.t4, RUL-013)
- Given First shared on 28 December 2026.
- When Read that day and on 2 January 2027.
- Then “until 4 January 2027”, then “until 4 January”.

**T-325** (SCR-017.t5, RUL-013, RUL-046)
- Given Run out on 12 May.
- When New invitation on 15 May, first shared on 20 May.
- Then “Not shared yet.” until 20 May, then “until 27 May”. The old link lets nobody in.

**T-326** (SCR-017.t6, RUL-914, RUL-001)
- Given Sofia's “Join this move” arrives just before Anna's yes to taking back.
- When The yes arrives.
- Then Nothing taken back; “Sofia has already joined and is in your move. If this is the wrong person, you can remove them in “Our move”.”

**T-327** (SCR-017.t7, RUL-914)
- Given Anna's yes arrives first.
- When Sofia touches “Join this move”.
- Then She reads “This invitation no longer works. Ask for a new link.” and is not in. Anna's page is in over.

**T-328** (SCR-017.t8, RUL-001, RUL-047)
- Given Sofia joined 3 seconds ago, the page still says “No answer yet.”
- When “Share the link” is touched.
- Then The choice stays shut; “Sofia is in your move. There is nothing more to send.”; no button left.

**T-329** (SCR-017.t9, RUL-013)
- Given Turned down 2 seconds ago, not shown yet.
- When “Share the link” is touched.
- Then The choice stays shut, no new link; the words of turned_down and “Make a new invitation”.

**T-330** (SCR-017.t10, RUL-909, RUL-046)
- Given First touch on 5 May reached the server, its answer got lost.
- When 10 seconds pass, then the phone is connected.
- Then First “We do not know yet whether the link is ready. Nothing was sent.”, then “The link is ready. Touch “Share the link” to send it.” The choice does not open by itself. The next touch: same link, 12 May.

**T-331** (SCR-017.t11, RUL-909)
- Given No answer to the yes to taking back; it never reached the server.
- When The phone is connected again.
- Then First “The link may still work.”, then “The invitation is still open. Touch “Take the invitation back” again.” Nothing is sent by itself.

**T-332** (SCR-017.t12, RUL-909)
- Given The yes to taking back arrived, its answer got lost.
- When getMyInvitation gives taken_back.
- Then “This link no longer works.” and “You have taken the invitation back.”; no question again.

**T-333** (SCR-017.t13, RUL-909, RUL-013)
- Given “Make a new invitation” arrived, its answer got lost.
- When The phone is connected again.
- Then “Not shared yet.” with “Share the link”; one open invitation, one link.

**T-334** (SCR-017.t14)
- Given Name with 30 letters, both cities with 60, largest text, not_shared.
- When The page opens.
- Then What the other parent will read, the warning and “Share the link” are complete and can be reached.

**T-335** (SCR-017.t15, RUL-909, RUL-013)
- Given Turned down; the page is open on two phones of Anna.
- When “Make a new invitation” on both at the same moment.
- Then One open invitation, the same link on both, both “Not shared yet.”

**T-336** (SCR-017.t16)
- Given No internet since 10 May, loaded in waiting with 12 May.
- When On 14 May the grey “Share the link” is touched.
- Then Only the no-internet line; “until 12 May” still stands there.

**T-337** (SCR-017.t17, RUL-917, RUL-047)
- Given Jonas had joined and has left again.
- When The old message “Jonas has joined your move.” is touched.
- Then “The place of the other parent is free again.”, no name, “Make a new invitation”.

**T-338** (SCR-017.t18, RUL-046)
- Given The answer to “Share the link” takes 4 seconds.
- When One goes back after 1 second.
- Then Nothing opens over “Our move”. Back here: “The link is ready. Touch “Share the link” to send it.”

**T-339** (SCR-017.t20, RUL-013)
- Given Phone A shows “until 12 May” and the open question. On 10 May phone B takes that invitation back and shares a new one.
- When The yes on phone A arrives before its next look.
- Then Phone A: “No answer yet. The link counts until 17 May.” and “You have made a newer invitation on another phone. It is open, and its link works.” Not “You have taken the invitation back.” The new link still lets one in.

**T-340** (SCR-017.t21, RUL-046)
- Given The answer to “Share the link” takes 4 seconds.
- When One goes back after 1 second and opens this page again after 2.
- Then At 4 seconds the choice for sending stays shut; “The link is ready. Touch “Share the link” to send it.” The next touch opens it.

**T-341** (SCR-017.t22)
- Given The page is open in waiting. On a second phone the same parent joins another move.
- When The next getMyInvitation gives the new move_id without an error; getMe answers 2 seconds later.
- Then For these 2 seconds no status, no cities, no button and no sentence. Then SCR-006 with “You are in another move now.” Nothing of the new move's invitation ever stood here.

**T-342** (SCR-017.t23)
- Given The parent has left the move to Leipzig on a second phone. Here “Share the link” is answered with not_in_move.
- When getMe gives no answer for 12 seconds, then it names no move.
- Then The choice for sending stays shut, status, cities and buttons are gone at once, SCR-003 does not open yet. At 10 seconds “Could not load. Please try again.” with “Try again”. After the answer SCR-003 with “You are no longer in the move to Leipzig.”

**T-343** (SCR-017.t24)
- Given The whole plan was loaded at 18:00. At 18:03 this page loads “until 12 May”, at 18:04 the internet goes.
- When The page is read without internet.
- Then “No answer yet. The link counts until 12 May.” stands there; the time on top is 18:00, not 18:03.

## SCR-018 Me

**T-344** (SCR-018.t1, RUL-065)
- Given 3 switches on, two phones.
- When “Late tasks” off on one.
- Then 2 on, on both within 5 seconds.

**T-345** (SCR-018.t2, RUL-065)
- Given “Reminders” off.
- When A task of Anna's is due, another becomes late.
- Then Only the late one is told.

**T-346** (SCR-018.t3, RUL-061)
- Given “Changes by the other parent” off.
- When Sofia gives a task, then leaves.
- Then Only the leaving is told.

**T-347** (SCR-018.t4, RUL-924)
- Given “Late tasks” off for Anna, on for Sofia.
- When A task becomes late.
- Then Sofia is told, Anna is not; both see it as late in the list.

**T-348** (SCR-018.t5, RUL-924)
- Given “Reminders” to off on one phone, 2 seconds later to on on the other.
- When Both have arrived.
- Then On, on both within 5 seconds.

**T-349** (SCR-018.t6, RUL-924)
- Given “Changes by the other parent” off at 10:00, moving day changed at 11:00.
- When On at 12:00.
- Then No message about 11:00.

**T-350** (SCR-018.t8, RUL-909)
- Given “Reminders” on, answer takes 3 seconds.
- When 3 touches in 1 second.
- Then One call; off.

**T-351** (SCR-018.t10, RUL-066)
- Given This phone was told no, the second one yes.
- When Page open on both; allowed in the settings of the first.
- Then Only the first says “Your phone does not let our messages through.”; after coming back it is gone. No switch moved.

**T-352** (SCR-018.t11, RUL-065, RUL-066)
- Given Just come in, no move.
- When Page opens.
- Then “No name yet”, “Messages come once you are in a move.”, 3 switches on, nothing about the phone.

**T-353** (SCR-018.t12, RUL-071)
- Given No help address.
- When “Write to us”.
- Then No email app; “Help address missing” and 2 lines.

**T-354** (SCR-018.t13, RUL-073, RUL-926)
- Given Address named; 24 tasks, 2 children; no internet.
- When “Write to us”.
- Then The email holds our address and 2 lines, no name, task or child.

**T-355** (SCR-018.t14, RUL-926)
- Given Address named, no email app.
- When “Write to us”, then “Copy our address”.
- Then “No email app opened. You can copy our address.”, then “Copied”.

**T-356** (SCR-018.t15, RUL-068, RUL-069, RUL-923)
- Given Signed in on two phones.
- When “Sign out” on one.
- Then 0 questions; SCR-001; back shows no plan. The other gets messages.

**T-357** (SCR-018.t17, RUL-924)
- Given Opened from “Our move”; Sofia removes Anna.
- When 5 seconds, then back.
- Then “Messages come once you are in a move.”; back leads to SCR-003.

**T-358** (SCR-018.t18, RUL-032)
- Given Name 30 letters, email 254, largest text.
- When Page opens.
- Then Both readable in full, “Delete my account” can be reached.

**T-359** (SCR-018.t19, RUL-923)
- Given No internet.
- When “Sign out”.
- Then Nobody is signed out; the plan can still be read.

**T-360** (SCR-018.t20, RUL-065)
- Given Both on. “Reminders” touched, “Late tasks” 1 second later; each answer takes 3 seconds.
- When 2, 3.5 and 5 seconds after the first touch.
- Then Both on; “Reminders” off, “Late tasks” on; both off.

**T-361** (SCR-018.t21, RUL-909)
- Given “Reminders” on, touched, answer lost.
- When 10 seconds; then connected, getMe says off, or on.
- Then On, with “We do not know yet whether this was saved.” Then off and the line goes; or on with “Not saved yet”, nothing sent by itself.

**T-362** (SCR-018.t22, RUL-909, RUL-923)
- Given “Sign out” done, answer lost.
- When Connected; getMe: signed_out, refreshSession: wrong_sign_in.
- Then SCR-001 without “Please sign in again.”; no plan on the phone.

**T-363** (SCR-018.t23, RUL-923)
- Given The access has run out, the sign-in still counts.
- When “Sign out”.
- Then signOut goes out twice, one touch; SCR-001. A late task the next day sends nothing to this phone.

**T-364** (SCR-018.t24, RUL-909)
- Given “Sign out” touched, back to SCR-016, answer lost.
- When 10 seconds.
- Then This page is in front: “We do not know yet whether you are signed out. The plan can still be read on this phone.” Once connected: SCR-001, or “You are still signed in. Touch “Sign out” again.”

## SCR-019 My name

**T-365** (SCR-019.t1, RUL-032, RUL-908)
- Given 30 letters are typed.
- When A 31st is typed, then “Save my name”.
- Then The 31st is not taken; saved with 30, all readable in Me.

**T-366** (SCR-019.t2, RUL-908)
- Given The field holds three spaces.
- When “Save my name”.
- Then No call; “Please write your name.”; the old name still holds. “ Jo ” is saved as “Jo”.

**T-367** (SCR-019.t3, RUL-031)
- Given The other parent is called Sofia.
- When “SOFIA” is saved.
- Then “The other parent already uses that name. Which other one fits?”; “SOFIA” still stands in the field.

**T-368** (SCR-019.t4, RUL-901, RUL-031)
- Given Anna and Jonas both type “Sam”.
- When Hers arrives at 18:20:01, his at 18:20:02.
- Then She is Sam; he reads that the other parent is already called that.

**T-369** (SCR-019.t5, RUL-907, RUL-021)
- Given Anna has one task done on 3 May and one open; Jonas has Tasks open.
- When She saves “Annika”.
- Then Within 5 seconds both say “Annika” on his phone; no message.

**T-370** (SCR-019.t6, RUL-909)
- Given “Annika” was saved, the answer got lost.
- When 10 seconds, then connected.
- Then “We do not know yet whether this was saved.”, then Me with “Annika”. Had it not arrived: “Not saved yet. Touch “Save my name” again.”

**T-371** (SCR-019.t7)
- Given “Annika” is typed, not saved.
- When Back and “Yes, keep it”; or the app is closed and opened.
- Then Me and the field say “Anna” again.

**T-372** (SCR-019.t8)
- Given Never in a move, “Anna” is typed.
- When Back; “No, go on writing”; “Save my name”.
- Then “Throw away what you wrote?”, then Me with “Anna”; New move has “Anna” filled in.

**T-373** (SCR-019.t9, RUL-032)
- Given Jonas has “Jo” typed; Anna removes him from the move.
- When 5 seconds pass, he touches “Save my name”.
- Then The page is still there; saved, Me shows “Jo”.

**T-374** (SCR-019.t10, RUL-909)
- Given “Annika” was sent, no answer, “We do not know yet whether this was saved.”
- When One tries to delete two letters; then connected, getMe says “Annika”.
- Then The field stays “Annika”; then Me with “Annika”, never “Not saved yet”.

**T-375** (SCR-019.t11)
- Given Anna has typed “Annika”, not saved.
- When She touches Tasks in the bottom row, “Yes, keep it”. Another time she touches a message about a task, then back.
- Then “Keep the old name?”, then Tasks, still “Anna”. The other time no question, the task, then the field with “Annika”.

**T-376** (SCR-019.t12, RUL-032, RUL-908)
- Given 29 letters and an emoji, one of the letters with an accent.
- When A 31st sign is typed, then “Save my name”.
- Then Not taken; saved with all 30, no “Please write your name.”

## SCR-020 Delete my account

**T-377** (SCR-020.t2, RUL-016, RUL-067)
- Given Anna is alone, 24 tasks, a shared link is open.
- When She reads the page and deletes.
- Then First “You are the last one in this move. All tasks, boxes and children are deleted, too.” Then the plan is gone, and the link says “This invitation no longer works. Ask for a new link.”

**T-378** (SCR-020.t3, RUL-070)
- Given In no move.
- When Deletes, then comes in with the same address.
- Then Before: only “This cannot be undone.” and “Your name and your email address are deleted.” After: SCR-003, no name, no move.

**T-379** (SCR-020.t4, RUL-921, RUL-016)
- Given Sofia's “Delete for good” arrives 1 second before Anna's.
- When Anna's arrives.
- Then Nothing of hers is deleted. “Your move has changed meanwhile. Nothing is deleted yet. Please read again what goes.” and “You are the last one in this move. All tasks, boxes and children are deleted, too.” Her next touch deletes the plan.

**T-380** (SCR-020.t5, RUL-921)
- Given Anna is alone, the page open. Jonas joins, 1 second later she touches.
- When The touch arrives.
- Then Nothing is deleted. “Your move has changed meanwhile. Nothing is deleted yet. Please read again what goes.” and “What stays with Jonas: all tasks, boxes and children.”

**T-381** (SCR-020.t6, RUL-909)
- Given No internet.
- When “Delete for good”; then the phone is connected.
- Then “Not deleted yet. Try again when you are connected.” Nothing is sent, also not later by itself.

**T-382** (SCR-020.t8, RUL-909)
- Given The touch never arrived.
- When 10 seconds, then connected; getMe gives the parent.
- Then “We cannot say yet whether your account is deleted. The app checks as soon as you are connected.”, then “Not deleted yet”; both buttons work, nothing is sent by itself.

**T-383** (SCR-020.t9, RUL-909)
- Given The access has only run out while an answer was lost.
- When getMe says signed_out, refreshSession gives a new access.
- Then Not taken for deleted: getMe is asked again.

**T-384** (SCR-020.t10, RUL-068)
- Given “Delete my account” on SCR-018.
- When Two touches within half a second.
- Then The page opens, nothing is deleted.

**T-385** (SCR-020.t11, RUL-068, RUL-909)
- Given The answer takes 3 seconds.
- When “Delete for good” three times in 1 second.
- Then One call, SCR-001, no further question.

**T-386** (SCR-020.t12, RUL-921)
- Given Opened in a move; Sofia removes Anna.
- When 5 seconds.
- Then The page stays: “Your name and your email address are deleted.”

**T-387** (SCR-020.t13, RUL-015)
- Given Sofia's name has 30 letters, largest text.
- When The page opens.
- Then All lines stand complete before “Delete for good”; “Keep my account” can be reached.

**T-388** (SCR-020.t14, RUL-921)
- Given “Delete for good” touched, then back to SCR-018; Sofia has left 1 second before.
- When The answer comes.
- Then This page is in front again: “Your move has changed meanwhile. Nothing is deleted yet. Please read again what goes.” The account is there.

**T-389** (SCR-020.t15, RUL-921)
- Given As t4, but getMove gives no answer after changed_meanwhile.
- When 10 seconds.
- Then “Your move has changed meanwhile. Nothing is deleted yet. Please read again what goes.”, “Could not load. Please try again.”, “Try again”, “Keep my account”. No line about Sofia, no “Delete for good”.

**T-390** (SCR-020.t16, RUL-015, RUL-061, RUL-070)
- Given Anna and Sofia; 24 tasks, 3 boxes, 2 children; 5 open tasks are Anna's; Sofia's switch for such messages is off.
- When Anna deletes.
- Then SCR-001 as at the very first opening, no sentence. Sofia has 24 tasks, 3 boxes, 2 children, 5 tasks with nobody within 5 seconds, and gets the message without a name.

**T-391** (SCR-020.t17, RUL-909)
- Given The server has deleted, the answer got lost.
- When 10 seconds, then connected; getMe: signed_out, refreshSession: account_deleted.
- Then “We cannot say yet whether your account is deleted. The app checks as soon as you are connected.”, then SCR-001 without a sentence.

**T-392** (SCR-020.t18, RUL-909)
- Given The touch never arrived, and the sign-in no longer holds.
- When Connected; getMe: signed_out, refreshSession: wrong_sign_in.
- Then SCR-001: “Please sign in again.” After “Come in” with the same address name and plan are there.

## FLW-001 Coming in for the first time and making our plan

**T-393** (FLW-001.d1)
- Given The family is going to move, and one of the two parents opens the app for the first time to get the preparations in order. Nobody is signed in on this phone, so the app opens at Welcome (SCR-001).
- When the path is walked: SCR-001 Writes the own email address into the field. Capital letters and spaces before or after it make no difference.; SCR-001 SCR-001.send_code; SCR-002 Changes to the email app, reads the six digits, comes back and types them in.; SCR-002 SCR-002.come_in; SCR-003 SCR-003.start_move; SCR-004 Writes the own name, 1 to 30 letters.; SCR-004 Writes the old city and the new city, each in its own field, 1 to 60 letters. They are free words and are not checked.; SCR-004 Chooses moving day in the calendar: today at the earliest, 24 months ahead at the latest. When the first usual tasks would already be past for this day (getEarliestReadyTask), “Some things are usually done earlier. They stand on top of your list.” stands below it.; SCR-004 SCR-004.make_plan; SCR-006 Sees the days to moving day first, then reads the tasks under “Do this now”: those whose worked-out date is already past. The phone's own question whether messages may come appears here once.
- Then Somebody new stands in Tasks and sees the days to moving day, or that the day is not known yet, and the 24 usual tasks, all open and all “Nobody has it yet”.

**T-394** (FLW-001.d2)
- Given The family is going to move, and one of the two parents opens the app for the first time to get the preparations in order. Nobody is signed in on this phone, so the app opens at Welcome (SCR-001).
- When the path is walked: SCR-001 Writes the own email address into the field. Capital letters and spaces before or after it make no difference.; SCR-001 SCR-001.send_code; SCR-002 Changes to the email app, reads the six digits, comes back and types them in.; SCR-002 SCR-002.come_in; SCR-003 SCR-003.start_move; SCR-004 Writes the own name, 1 to 30 letters.; SCR-004 Writes the old city and the new city, each in its own field, 1 to 60 letters. They are free words and are not checked.; SCR-004 Chooses moving day in the calendar: today at the earliest, 24 months ahead at the latest. When the first usual tasks would already be past for this day (getEarliestReadyTask), “Some things are usually done earlier. They stand on top of your list.” stands below it.; SCR-004 SCR-004.make_plan; SCR-006 Sees the days to moving day first, then reads the tasks under “Do this now”: those whose worked-out date is already past. The phone's own question whether messages may come appears here once.
- Then Every task whose worked-out date is already past stands under “Do this now” with today's date; none is left out.

**T-395** (FLW-001.d3)
- Given The family is going to move, and one of the two parents opens the app for the first time to get the preparations in order. Nobody is signed in on this phone, so the app opens at Welcome (SCR-001).
- When the path is walked: SCR-001 Writes the own email address into the field. Capital letters and spaces before or after it make no difference.; SCR-001 SCR-001.send_code; SCR-002 Changes to the email app, reads the six digits, comes back and types them in.; SCR-002 SCR-002.come_in; SCR-003 SCR-003.start_move; SCR-004 Writes the own name, 1 to 30 letters.; SCR-004 Writes the old city and the new city, each in its own field, 1 to 60 letters. They are free words and are not checked.; SCR-004 Chooses moving day in the calendar: today at the earliest, 24 months ahead at the latest. When the first usual tasks would already be past for this day (getEarliestReadyTask), “Some things are usually done earlier. They stand on top of your list.” stands below it.; SCR-004 SCR-004.make_plan; SCR-006 Sees the days to moving day first, then reads the tasks under “Do this now”: those whose worked-out date is already past. The phone's own question whether messages may come appears here once.
- Then After closing and opening the app, Tasks stands there at once, without a new code.

**T-396** (FLW-001.b1)
- Given the path FLW-001 is being walked
- When The email with the code does not come.
- Then One stays at The code and touches “Send a new code”, 30 seconds after the last one at the earliest and at most 5 codes an hour for one address. The newest code counts, the older one ends. When nothing comes at all, “Still nothing? Write to us” opens the prepared email; until the help address is named, “Help address missing” stands there.

**T-397** (FLW-001.b2)
- Given the path FLW-001 is being walked
- When One stops after “Come in” and before “Make our plan”: the app is closed on No move yet or on New move.
- Then There is no move and no task. At the next opening No move yet stands there, still signed in. “Start our move” opens an empty New move; what was typed before has to be typed again.

**T-398** (FLW-001.b3)
- Given the path FLW-001 is being walked
- When The address cannot be right, for example the @ is missing.
- Then No code goes out. Below the field stands “Please look at the address again.” What was typed stays and can be mended.

**T-399** (FLW-001.b4)
- Given the path FLW-001 is being walked
- When No internet, or no answer comes, at the touch on “Send me the code”.
- Then The page stays with the address in its field and says that it did not work or that it is not known yet. Nothing is sent later by itself. One touches the button again when connected. When the first touch had counted after all, no second email goes out within 30 seconds, and The code opens.

**T-400** (FLW-001.b5)
- Given the path FLW-001 is being walked
- When It is the 6th code within an hour for this address.
- Then No email goes out. The page keeps the address and says from what time a new code can be asked for (try_again_from). One waits until then.

**T-401** (FLW-001.b6)
- Given the path FLW-001 is being walked
- When One notices that the code went to a mistyped address.
- Then One goes back. Welcome shows the address in its field; one mends it and touches “Send me the code”. The code for the new address takes the place of the old one.

**T-402** (FLW-001.b7)
- Given the path FLW-001 is being walked
- When A wrong code is typed, the 1st to 4th time.
- Then The page says that the code is not right and stays open. One looks at the email again and corrects the digits; the right code still lets one in.

**T-403** (FLW-001.b8)
- Given the path FLW-001 is being walked
- When Too late: the code is older than 15 minutes, was typed wrong 5 times, or a newer one was sent.
- Then The page says “This code no longer works.” and “Send a new code” is the main button. The digits of the new email let one in.

**T-404** (FLW-001.b9)
- Given the path FLW-001 is being walked
- When “Come in” is touched twice, or its answer gets lost on the way.
- Then The first touch counts. The same code lets this same phone in again, and no second parent is made. One lands at No move yet as after a single touch.

**T-405** (FLW-001.b10)
- Given the path FLW-001 is being walked
- When The address is not new: this parent already has a move.
- Then No second plan is started. Tasks of the existing move opens; from here on it is the path of coming back (FLW-002).

**T-406** (FLW-001.b11)
- Given the path FLW-001 is being walked
- When An invitation link was touched on this phone before coming in.
- Then Invitation opens in place of No move yet. There one joins the move of the other parent, which is another path. Going back leads to No move yet, where “Start our move” still works.

**T-407** (FLW-001.b12)
- Given the path FLW-001 is being walked
- When The other parent has already started a plan, and one knows it.
- Then One does not start a second one: “I have an invitation” opens the page where the link is opened or pasted. Without a link one asks the other parent to send it.

**T-408** (FLW-001.b13)
- Given the path FLW-001 is being walked
- When Both parents start a move at about the same time, each on the own phone.
- Then Nobody is stopped and nobody is told: there are two plans, and this path goes on to its end. Later one of the two invites and the other one joins. The app asks first, because the plan of the one who joins is then deleted.

**T-409** (FLW-001.b14)
- Given the path FLW-001 is being walked
- When One changes one's mind on New move and goes back after typing something.
- Then The app asks “Throw away what you wrote?” Yes leads to No move yet and nothing was made. No stays on the page with everything typed.

**T-410** (FLW-001.b15)
- Given the path FLW-001 is being walked
- When Moving day is not known yet.
- Then One touches “Day not known yet”; “Not known yet” stands in place of the day. “Make our plan” works all the same. In Tasks the 24 usual tasks stand without dates in their usual order; there is no number of days and no “Do this now” until a day is set under “Change moving day”.

**T-411** (FLW-001.b16)
- Given the path FLW-001 is being walked
- When The name or a city is missing, or holds only spaces.
- Then Nothing is made. Below each empty field stands what is missing, everything else stays as typed. One fills it in and touches “Make our plan” again.

**T-412** (FLW-001.b17)
- Given the path FLW-001 is being walked
- When There is no internet at the touch on “Make our plan”.
- Then No move is made and nothing is sent later by itself. The page says that there is no internet and keeps everything typed as long as the app stays open. One touches the button again when connected.

**T-413** (FLW-001.b18)
- Given the path FLW-001 is being walked
- When “Make our plan” is touched twice, or its answer gets lost.
- Then While the answer is missing, the page says that it does not know yet whether the plan was made, and keeps what was typed. As soon as it is connected it asks the server. When the move is there, Tasks opens with it; a second touch gives the same move, never a second set of tasks.

**T-414** (FLW-001.b19)
- Given the path FLW-001 is being walked
- When This parent has meanwhile made or joined a move on another phone.
- Then No second move is made. Tasks of the existing move opens and says “You already have a plan.”.

**T-415** (FLW-001.b20)
- Given the path FLW-001 is being walked
- When Nothing stands under “Do this now”, because moving day is 8 weeks away or more and no usual task is past yet.
- Then The group is not shown. One reads the days to moving day and the one task that comes next; tasks due within 7 days stand under “This week”, all others under “Later”, which one touch opens. The path is done all the same.

**T-416** (FLW-001.b21)
- Given the path FLW-001 is being walked
- When The phone asks whether messages may come, and one says no.
- Then The plan stands there and works in full, only no messages reach this phone. The phone does not ask a second time.

**T-417** (FLW-001.b22)
- Given the path FLW-001 is being walked
- When The move was made, but the tasks do not load because the connection breaks off.
- Then Tasks shows no groups and never “Everything is done.”; it offers to try again. The move is safe on the server, and the tasks appear as soon as the phone is connected.

## FLW-002 Coming back on a new phone

**T-418** (FLW-002.d1)
- Given A parent who is already in a move has a new phone, has put the app on it and wants the plan back. Nobody is signed in on the new phone, so it opens at Welcome (SCR-001). The old phone may still be there and signed in.
- When the path is walked: SCR-001 Writes the same email address as on the old phone. There is no separate way for known addresses.; SCR-001 SCR-001.send_code; SCR-002 Reads the six digits in the email, on the new phone, the old one or a computer, and types them in on the new phone.; SCR-002 SCR-002.come_in; SCR-006 SCR-006.done
- Then The new phone shows the same open and done tasks as the old one, once both are connected.

**T-419** (FLW-002.d2)
- Given A parent who is already in a move has a new phone, has put the app on it and wants the plan back. Nobody is signed in on the new phone, so it opens at Welcome (SCR-001). The old phone may still be there and signed in.
- When the path is walked: SCR-001 Writes the same email address as on the old phone. There is no separate way for known addresses.; SCR-001 SCR-001.send_code; SCR-002 Reads the six digits in the email, on the new phone, the old one or a computer, and types them in on the new phone.; SCR-002 SCR-002.come_in; SCR-006 SCR-006.done
- Then There is still one parent and one move for this address; the name and the tasks of this parent are unchanged.

**T-420** (FLW-002.b1)
- Given the path FLW-002 is being walked
- When Another address was typed than the one used on the old phone.
- Then No move yet stands there and shows the address one came in with. One touches “Me”, signs out and comes in with the right address. Nothing of the plan is touched; the other address just stays a parent without a move.

**T-421** (FLW-002.b2)
- Given the path FLW-002 is being walked
- When The old phone is still signed in.
- Then Both phones work and show the same plan; a change on one stands on the other within 5 seconds, and messages come on both. Whoever gives the old phone away signs out there first, under Me; that deletes the loaded plan from it.

**T-422** (FLW-002.b3)
- Given the path FLW-002 is being walked
- When The old phone is lost or was sold while it was still signed in.
- Then The new phone works in full. The app cannot sign the old one out from here: it goes on showing the plan until somebody signs out on it. One relies on the screen lock of the old phone or erases it with the phone maker's own means.

**T-423** (FLW-002.b4)
- Given the path FLW-002 is being walked
- When The email does not come.
- Then “Send a new code” works 30 seconds after the last one, at most 5 times an hour. When the address was mistyped, one step back shows it in its field to be mended.

**T-424** (FLW-002.b5)
- Given the path FLW-002 is being walked
- When One can no longer open the mailbox of the old address, but the old phone is still signed in.
- Then One comes in on the new phone with an address one can read and then joins the own move with an invitation. Alone in the move: the old phone sends the link, the new one joins, then the old one touches “Leave our move”. With the other parent in the move: the old phone touches “Leave our move” first, then the other parent sends the link. The plan stays whole; the open tasks one had belong to nobody and have to be taken again.

**T-425** (FLW-002.b6)
- Given the path FLW-002 is being walked
- When The code is wrong or too old.
- Then Wrong: the page says so and the digits can be corrected, up to 4 times. After 15 minutes or the 5th wrong try it says “This code no longer works.” and “Send a new code” is the main button.

**T-426** (FLW-002.b7)
- Given the path FLW-002 is being walked
- When No internet at “Come in”, the answer gets lost, or the button is touched twice.
- Then The digits stay and nothing is sent by itself. One touches “Come in” again when connected; when the first touch had counted, the same code still lets this phone in.

**T-427** (FLW-002.b8)
- Given the path FLW-002 is being walked
- When Somebody else acted first: the other parent has removed this one from the move since the old phone was last connected.
- Then No move yet opens and says “You are no longer in the move to Leipzig. You can start a move of your own.” One can start a move or join with a new invitation. The old phone drops the plan as soon as it is connected.

**T-428** (FLW-002.b9)
- Given the path FLW-002 is being walked
- When An invitation link was touched on the new phone before coming in.
- Then Invitation opens before Tasks. When it is the link of the own move, the page says that one is already in it and the phone forgets the link. When it is another move, joining asks first, because one leaves the present one. Nothing changes without that yes.

**T-429** (FLW-002.b10)
- Given the path FLW-002 is being walked
- When The plan does not load, because the connection breaks off right after “Come in”.
- Then Tasks shows no groups, never “Everything is done.” and no empty plan as if it were lost. It offers to try again and fills as soon as the phone is connected.

**T-430** (FLW-002.b11)
- Given the path FLW-002 is being walked
- When The two phones show different tasks, because the old one has no internet.
- Then The new phone is right: it shows what holds on the server. The old one says on top that there is no internet and from when its plan is; it catches up as soon as it is connected.

## FLW-003 Bringing in the other parent

**T-431** (FLW-003.d1)
- Given One parent has made the plan and wants the other one to see it and tick off tasks too. This parent stands in Our move (SCR-016), the fourth place in the bottom row, where “Nobody here yet” stands in the second place and “Invite the other parent” is the green button.
- When the path is walked: SCR-016 SCR-016.invite; SCR-017 SCR-017.share_link; SCR-017 Picks the app and the person in the phone's own choice and sends the link there. Comes back to SCR-017, which now shows the open invitation and its last day.; SCR-016 Opens Our move again, days later, and reads the name of the other parent in the second place, where “Invited, no answer yet” stood.
- Then Both names stand in Our move, on both phones.

**T-432** (FLW-003.d2)
- Given One parent has made the plan and wants the other one to see it and tick off tasks too. This parent stands in Our move (SCR-016), the fourth place in the bottom row, where “Nobody here yet” stands in the second place and “Invite the other parent” is the green button.
- When the path is walked: SCR-016 SCR-016.invite; SCR-017 SCR-017.share_link; SCR-017 Picks the app and the person in the phone's own choice and sends the link there. Comes back to SCR-017, which now shows the open invitation and its last day.; SCR-016 Opens Our move again, days later, and reads the name of the other parent in the second place, where “Invited, no answer yet” stood.
- Then The invitation is accepted, its link lets nobody else in, and no further invitation is offered.

**T-433** (FLW-003.b1)
- Given the path FLW-003 is being walked
- When One closes the phone's choice without sending.
- Then One stands at Invite the other parent again and touches “Share the link” once more. It is the same link with the same last day: the 7 days have run since the first touch.

**T-434** (FLW-003.b2)
- Given the path FLW-003 is being walked
- When No answer comes within the 7 days.
- Then The invitation runs out at the end of the last day. No message tells one so; Our move no longer says “Invited, no answer yet”. “Invite the other parent” opens the page, which says that the invitation has run out. “Make a new invitation” makes a new link, and “Share the link” sends it and begins new 7 days.

**T-435** (FLW-003.b3)
- Given the path FLW-003 is being walked
- When The other parent has joined just before the touch on “Invite the other parent”.
- Then The page says who has joined and offers no link. Back leads to Our move, where both names stand.

**T-436** (FLW-003.b4)
- Given the path FLW-003 is being walked
- When There is no internet at “Share the link”.
- Then No link is given out, the choice for sending does not open, and no days begin. The page says that there is no internet. One touches the button again when connected.

**T-437** (FLW-003.b5)
- Given the path FLW-003 is being walked
- When “Share the link” is touched twice, on one or on two phones, or its answer gets lost.
- Then There is one invitation, one link and one last day. When the answer was lost, the page asks the server, shows the open invitation, and a further touch opens the choice for sending with the same link.

**T-438** (FLW-003.b6)
- Given the path FLW-003 is being walked
- When The phone cannot open its choice for sending.
- Then The page says so. The invitation is open and its days have begun. One touches “Share the link” again; the same link comes.

**T-439** (FLW-003.b7)
- Given the path FLW-003 is being walked
- When One has sent the link to the wrong person, or does not want to invite any more.
- Then One touches “Take the invitation back”; from then on the link works for nobody. To invite the right person, “Make a new invitation” and then “Share the link” send a new one.

**T-440** (FLW-003.b8)
- Given the path FLW-003 is being walked
- When Somebody joins at the same moment as one takes the invitation back.
- Then What reached the server first counts. The joining was first: nothing is taken back, and the page says who is in the move now. The taking back was first: the other person reads “This invitation no longer works. Ask for a new link.”

**T-441** (FLW-003.b9)
- Given the path FLW-003 is being walked
- When The other parent touches “No, not our move” and confirms it.
- Then A message says that the invitation was turned down and opens Invite the other parent. There one can touch “Make a new invitation” and “Share the link”, for example after a word with the other parent.

**T-442** (FLW-003.b10)
- Given the path FLW-003 is being walked
- When The message that the other parent has joined arrives before one opens Our move.
- Then A touch on it opens Invite the other parent, which says who has joined. Back leads to Our move with both names. Without messages on this phone one sees the name there within 5 seconds, or at the next opening.

**T-443** (FLW-003.b11)
- Given the path FLW-003 is being walked
- When The name in Our move is not that of the other parent: the link was passed on and somebody else has used it.
- Then The parent who started the move touches “Remove the other parent” and says yes; the place is empty at once and that person sees nothing any more. Then “Invite the other parent” makes a new link.

**T-444** (FLW-003.b12)
- Given the path FLW-003 is being walked
- When Both parents have made a plan of their own, and each has sent the other one a link.
- Then The first one to touch “Join this move” and say yes decides which plan stays. The plan this parent leaves is deleted and its open invitation ends, so the second link says “This invitation no longer works. Ask for a new link.” Both then stand in one move.

**T-445** (FLW-003.b13)
- Given the path FLW-003 is being walked
- When This parent has left the move, or joined another one, on another phone meanwhile.
- Then Within 5 seconds the page closes. In no move: No move yet stands there. In another move: Tasks of that move opens and says “You are in another move now.” No link for the old move can be sent any more.

## FLW-004 Joining as the other parent

**T-446** (FLW-004.d1)
- Given The other parent has got a link by message or email from the parent who made the plan, and wants to see the plan and help. Nobody is signed in on this phone. A touch on the link opens the app at Welcome (SCR-001), where “You have an invitation. Come in first, then you can open it.” stands on top; whoever opens the app without the link sees the usual Welcome.
- When the path is walked: SCR-001 Writes the own email address, not the one of the parent who invites.; SCR-001 SCR-001.send_code; SCR-002 Reads the six digits in the email and types them in.; SCR-002 SCR-002.come_in; SCR-003 SCR-003.have_invitation; SCR-005 Only when no link is remembered on this phone: copies the link from the message and pastes it on this page. The app remembers it and loads the invitation.; SCR-005 Reads who invites, from which city to which, moving day, and until when the invitation counts (getInvitationByLink). Tasks, boxes and children are not shown yet.; SCR-005 Writes the own name, 1 to 30 letters, different from the name of the parent who invites.; SCR-005 SCR-005.join; SCR-006 SCR-006.done
- Then Both phones show the same tasks, and both names stand in Our move.

**T-447** (FLW-004.d2)
- Given The other parent has got a link by message or email from the parent who made the plan, and wants to see the plan and help. Nobody is signed in on this phone. A touch on the link opens the app at Welcome (SCR-001), where “You have an invitation. Come in first, then you can open it.” stands on top; whoever opens the app without the link sees the usual Welcome.
- When the path is walked: SCR-001 Writes the own email address, not the one of the parent who invites.; SCR-001 SCR-001.send_code; SCR-002 Reads the six digits in the email and types them in.; SCR-002 SCR-002.come_in; SCR-003 SCR-003.have_invitation; SCR-005 Only when no link is remembered on this phone: copies the link from the message and pastes it on this page. The app remembers it and loads the invitation.; SCR-005 Reads who invites, from which city to which, moving day, and until when the invitation counts (getInvitationByLink). Tasks, boxes and children are not shown yet.; SCR-005 Writes the own name, 1 to 30 letters, different from the name of the parent who invites.; SCR-005 SCR-005.join; SCR-006 SCR-006.done
- Then The link is used up: a third person who touches it reads “This invitation no longer works. Ask for a new link.”

**T-448** (FLW-004.b1)
- Given the path FLW-004 is being walked
- When The invitation no longer works: the last day is over, it was taken back or turned down, somebody else has used it, or its move is deleted.
- Then Invitation says “This invitation no longer works. Ask for a new link.” and shows nothing of the move. One goes back to No move yet and asks the other parent for a new link, outside the app. A touch on the new link opens Invitation again.

**T-449** (FLW-004.b2)
- Given the path FLW-004 is being walked
- When It is the move of somebody else: neither the name nor the cities are known.
- Then One touches “No, not our move”; the app asks once. After the yes No move yet stands there and says “You said no. The other parent sees that in the app.” The link then works for nobody. After a no to the question one stays on Invitation.

**T-450** (FLW-004.b3)
- Given the path FLW-004 is being walked
- When The link was touched on this phone before coming in, which is the usual case.
- Then After “Come in” Invitation opens by itself with the move of the other parent. No move yet and “I have an invitation” are skipped, and nothing has to be pasted; one goes on with step 6.

**T-451** (FLW-004.b4)
- Given the path FLW-004 is being walked
- When The link was touched before the app was on this phone.
- Then The app does not know the link after it was put on the phone, and Welcome says nothing of an invitation. One touches the link in the message once more: now the app opens with it. Or one comes in first and pastes it under “I have an invitation”.

**T-452** (FLW-004.b5)
- Given the path FLW-004 is being walked
- When The email with the code does not come, or went to a mistyped address.
- Then “Send a new code” works 30 seconds after the last one, at most 5 times an hour. For a mistyped address one goes back, mends it in the field and asks again. The invitation stays remembered.

**T-453** (FLW-004.b6)
- Given the path FLW-004 is being walked
- When The code is wrong, older than 15 minutes or no longer the newest.
- Then Wrong: the digits can be corrected, up to 4 times. Too old, replaced or wrong for the 5th time: “This code no longer works.” stands there, and “Send a new code” is the main button.

**T-454** (FLW-004.b7)
- Given the path FLW-004 is being walked
- When There is no internet when Invitation opens.
- Then The page says “No internet. The invitation opens when you are connected.” The link stays remembered, and the invitation opens by itself once connected.

**T-455** (FLW-004.b8)
- Given the path FLW-004 is being walked
- When One came in with the wrong address, or the phone is signed in as somebody else.
- Then One touches “Sign out” on Invitation and comes in with the right address. The link stays remembered, and Invitation opens again after “Come in”.

**T-456** (FLW-004.b9)
- Given the path FLW-004 is being walked
- When The name is missing, or it is the name of the parent who invites.
- Then “Join this move” joins nothing. Missing: below the field stands what is missing. Same name: “The other parent already uses that name. Which other one fits?” What was typed stays; one changes it and touches the button again.

**T-457** (FLW-004.b10)
- Given the path FLW-004 is being walked
- When This parent already has a plan of the own, for example because both started one.
- Then Before joining the app asks and says what happens: one leaves the old move, and when nobody else is in it, all of it is deleted. Yes: Tasks of the joined move opens. No: one stays on Invitation and keeps the own plan. When something has changed in the old move meanwhile, nothing happens and the question comes again as it is true now.

**T-458** (FLW-004.b11)
- Given the path FLW-004 is being walked
- When Somebody else was faster: the invitation is taken back or used by a third person while one types the name.
- Then What reached the server first counts. The page says “This invitation no longer works. Ask for a new link.”, at the latest at the touch on “Join this move”. Nothing was joined; an own plan is as it was.

**T-459** (FLW-004.b12)
- Given the path FLW-004 is being walked
- When “Join this move” is touched twice, or its answer gets lost or never comes.
- Then The page says that it does not know yet whether it worked and keeps the name. As soon as it is connected it asks the server. When the joining counted, Tasks opens; else one touches the button again. One joins once, and one message goes out.

**T-460** (FLW-004.b13)
- Given the path FLW-004 is being walked
- When One is already in this move, because one has joined on another phone or touches the old link again.
- Then Invitation says that one is already in this move and forgets the link. “To our tasks” leads to Tasks.

**T-461** (FLW-004.b14)
- Given the path FLW-004 is being walked
- When The tasks do not load right after joining.
- Then Tasks shows no groups, never “Everything is done.”, and offers to try again. One is in the move already; the list fills as soon as the phone is connected.

## FLW-005 A task of our own, from writing it down to crossing it off

**T-462** (FLW-005.d1)
- Given Something comes to mind that the ready-made list does not hold, for example an appointment for this one flat. The parent stands in Tasks (SCR-006), is in a move and is connected.
- When the path is walked: SCR-006 SCR-006.add_task; SCR-008 Writes what is to do in a few words, up to 120 letters, and under “Anything else?” what else to think of, if anything.; SCR-008 Chooses the date, today at the earliest. A task of one's own must have one.; SCR-008 Chooses “me”, the other parent by name, or leaves “nobody yet”.; SCR-008 SCR-008.save_new; SCR-007 SCR-007.book; SCR-007 Touches the reminder on the phone, which comes 2 days before the date at 9 o'clock to the parent who has the task, to both when nobody has it. It opens this task as it is now; one reads words, date and “Anything else?”.; SCR-007 SCR-007.done
- Then The task is crossed off on both phones, with the name and time of whoever touched “Done”.

**T-463** (FLW-005.d2)
- Given Something comes to mind that the ready-made list does not hold, for example an appointment for this one flat. The parent stands in Tasks (SCR-006), is in a move and is connected.
- When the path is walked: SCR-006 SCR-006.add_task; SCR-008 Writes what is to do in a few words, up to 120 letters, and under “Anything else?” what else to think of, if anything.; SCR-008 Chooses the date, today at the earliest. A task of one's own must have one.; SCR-008 Chooses “me”, the other parent by name, or leaves “nobody yet”.; SCR-008 SCR-008.save_new; SCR-007 SCR-007.book; SCR-007 Touches the reminder on the phone, which comes 2 days before the date at 9 o'clock to the parent who has the task, to both when nobody has it. It opens this task as it is now; one reads words, date and “Anything else?”.; SCR-007 SCR-007.done
- Then From then on neither a reminder nor a message about a late task comes for it.

**T-464** (FLW-005.b1)
- Given the path FLW-005 is being walked
- When One goes back before “Save task”.
- Then The app asks “Throw away what you wrote?” “Yes, throw it away”: Tasks stands there, there is no new task, and the draft is gone too. No: one stays on the form with everything typed.

**T-465** (FLW-005.b2)
- Given the path FLW-005 is being walked
- When The date with the firm falls through.
- Then One touches “Booked” at the task once more; the mark goes. “Change task” opens the form, one chooses the new date and touches “Save task”. The page of the task shows the new date; once the firm confirms it, “Booked” is touched again. Changing only the date would leave the mark.

**T-466** (FLW-005.b3)
- Given the path FLW-005 is being walked
- When The words or the date are missing.
- Then Nothing is saved. Below the empty field stands what is missing, everything typed stays, and one touches “Save task” again.

**T-467** (FLW-005.b4)
- Given the path FLW-005 is being walked
- When The other parent is not in the move yet.
- Then Only “me” and “nobody yet” can be chosen. One saves the task all the same and can give it to the other parent with “Change task” once they have joined.

**T-468** (FLW-005.b5)
- Given the path FLW-005 is being walked
- When The task is given to the other parent.
- Then The other parent gets a message after 10 minutes and later the reminder, not the one who wrote the task. Steps 6 to 8 can be walked by either of the two; whoever touches “Done” stands there as the one who did it.

**T-469** (FLW-005.b6)
- Given the path FLW-005 is being walked
- When The chosen parent has left the move while one was writing.
- Then Nothing is saved yet. The page says that this parent is no longer in the move and chooses “nobody yet”; words and date stay. One touches “Save task” again.

**T-470** (FLW-005.b7)
- Given the path FLW-005 is being walked
- When The plan already holds 300 tasks.
- Then The page says “Your plan is full: 300 tasks. Delete one, then save again.” Going back now leads to Tasks without the question whether to throw the words away. One opens a task that is not needed, deletes it under “Change task”, and touches “Add task”: the words stand there again.

**T-471** (FLW-005.b8)
- Given the path FLW-005 is being walked
- When There is no internet at “Save task”.
- Then Nothing is saved, and nothing is sent later by itself. The page says so and keeps everything; it also stands there again after the app was closed. One touches “Save task” when connected.

**T-472** (FLW-005.b9)
- Given the path FLW-005 is being walked
- When “Save task” is touched twice, or its answer gets lost.
- Then The same save_key gives the same task: it stands in the list once, and at most one message goes out. As soon as the server has answered, the page of the task opens.

**T-473** (FLW-005.b10)
- Given the path FLW-005 is being walked
- When There is nobody to fix the date with, because the parents do the task themselves, for example “put up the curtain rods”.
- Then One leaves “Booked” alone and goes on with step 7. When moving day changes, this task moves with it.

**T-474** (FLW-005.b11)
- Given the path FLW-005 is being walked
- When The other parent has changed the date just before one touches “Booked”.
- Then The mark is not set. The page shows the date that holds now and who changed it. When it is the right one, one touches “Booked” again.

**T-475** (FLW-005.b12)
- Given the path FLW-005 is being walked
- When No reminder comes: the task was written less than 2 days before its date, the other parent has it, or this phone lets no messages through.
- Then Nothing is lost. Within its last 7 days the task stands under “This week” in Tasks; “Look at task” opens it, and one goes on with step 8.

**T-476** (FLW-005.b13)
- Given the path FLW-005 is being walked
- When Several tasks have the same date, so one reminder names them all.
- Then The message opens Tasks, not one task. One finds the task under “This week”, opens it with “Look at task”, or crosses it off right there.

**T-477** (FLW-005.b14)
- Given the path FLW-005 is being walked
- When The reminder is touched late: the other parent has done or deleted the task by then.
- Then Done: the page shows who crossed it off and when; nothing more is to do. Deleted: “This task is no longer there.” stands there, and “Go to Tasks” leads to the list.

**T-478** (FLW-005.b15)
- Given the path FLW-005 is being walked
- When The date passes and nobody has touched “Done”.
- Then The task counts as late, and both parents get a message at 9 o'clock on the next morning. It opens the task; “Done” still works, or one gives it a new date under “Change task”.

**T-479** (FLW-005.b16)
- Given the path FLW-005 is being walked
- When There is no internet at “Done”.
- Then The task stays open and the page says so. The touch is not sent later by itself; one touches “Done” again when connected.

**T-480** (FLW-005.b17)
- Given the path FLW-005 is being walked
- When Both parents touch “Done” at the same moment, or one touches it twice.
- Then The task is crossed off once. Name and time of the first touch stand there on both phones.

**T-481** (FLW-005.b18)
- Given the path FLW-005 is being walked
- When “Done” was touched by mistake.
- Then One touches “Open again” on the same page. The task is open as before, with its date, its parent and the mark “Booked”.

**T-482** (FLW-005.b19)
- Given the path FLW-005 is being walked
- When One is no longer in this move: removed by the other parent, or left on another phone.
- Then Within 5 seconds the loaded plan is deleted from this phone and No move yet opens; it says which move one is no longer in. A draft is deleted, a saved task stays with the other parent. When one is in another move by now, Tasks of that move opens.

## FLW-006 Moving day slips

**T-483** (FLW-006.d1)
- Given The new flat is ready later, or the movers cannot come, so moving day is another one. One of the two parents stands in Tasks (SCR-006) and wants the plan to fit again.
- When the path is walked: SCR-006 SCR-006.change_moving_day; SCR-009 Chooses the new day in the calendar, today at the earliest, 24 months ahead at the latest. The page asks the server at once what that would do (previewMovingDay).; SCR-009 Reads how many tasks get a new date, how many booked ones stay and which they are, each with its date. Notes the booked ones that no longer fit the new day.; SCR-009 SCR-009.save_changes; SCR-006 SCR-006.done
- Then Tasks counts the days to the new moving day, on both phones.

**T-484** (FLW-006.d2)
- Given The new flat is ready later, or the movers cannot come, so moving day is another one. One of the two parents stands in Tasks (SCR-006) and wants the plan to fit again.
- When the path is walked: SCR-006 SCR-006.change_moving_day; SCR-009 Chooses the new day in the calendar, today at the earliest, 24 months ahead at the latest. The page asks the server at once what that would do (previewMovingDay).; SCR-009 Reads how many tasks get a new date, how many booked ones stay and which they are, each with its date. Notes the booked ones that no longer fit the new day.; SCR-009 SCR-009.save_changes; SCR-006 SCR-006.done
- Then Open tasks that are not booked stand at their new dates, those with a new date in the past under “Do this now”; booked and done ones stand where they were.

**T-485** (FLW-006.b1)
- Given the path FLW-006 is being walked
- When The internet goes before “Save changes”.
- Then Day and dates stay as they were for both parents. The page says that there is no internet and keeps the chosen day as long as it is open; “Save changes” works only when the numbers for that day have come from the server. One waits there, or goes back and does it later; nothing is saved by itself.

**T-486** (FLW-006.b2)
- Given the path FLW-006 is being walked
- When A booked date does not fit the new day, for example the van is still ordered for the old one.
- Then The task keeps its date and its mark. One calls the firm, opens the task from Tasks with “Look at task”, touches “Change task”, chooses the new date and touches “Save task”. “Booked” stays at the new date. When the firm has no date yet, one takes “Booked” away first.

**T-487** (FLW-006.b3)
- Given the path FLW-006 is being walked
- When The old day no longer holds, but nobody knows the new one.
- Then One touches “Day not known yet” and then “Save changes”. The usual tasks that are not booked lose their dates and their messages; booked ones stay. In place of the days Tasks says that the day is not known. When a new day is set later, the tasks move by the days since the last known one.

**T-488** (FLW-006.b4)
- Given the path FLW-006 is being walked
- When Too late: the old moving day has already passed when one comes to change it.
- Then It still works: the plan is kept after moving day. The new day can be today at the earliest and 24 months ahead at the latest; an earlier or later one cannot be chosen.

**T-489** (FLW-006.b5)
- Given the path FLW-006 is being walked
- When Some dates lie in the past with the new day, because it comes earlier or is still close.
- Then The page also says how many, for example “4 tasks then have to be done now.” After saving, they stand on top under “Do this now” with today's date. Tasks that stood there only because the old day was so close go back to a later group when their new date lies ahead.

**T-490** (FLW-006.b6)
- Given the path FLW-006 is being walked
- When Somebody else acted first: the other parent has changed moving day while one was choosing.
- Then Nothing is saved over it unseen. The page says, for example, “Sofia has just changed moving day to 14 June.” and counts anew. When that day is right, one goes back without saving; else one touches “Save changes” again, and the day saved last counts for both.

**T-491** (FLW-006.b7)
- Given the path FLW-006 is being walked
- When “Save changes” is touched twice, or its answer gets lost.
- Then No task moves twice, and no second message goes out. While the answer is missing the page says that it does not know yet whether it was saved; once connected it asks the server and shows the day that holds. When it was saved, Tasks opens.

**T-492** (FLW-006.b8)
- Given the path FLW-006 is being walked
- When One changes one's mind after reading the numbers.
- Then One goes back. The app asks “Leave without saving?” Yes leads to Tasks, and day and dates are as before. No stays on the page.

**T-493** (FLW-006.b9)
- Given the path FLW-006 is being walked
- When One has saved the wrong day, or the day slips once more.
- Then One touches “Change moving day” again and walks the same path. All open tasks that are not booked are counted from the newest day, so nothing is lost by the detour. The other parent gets a message for this change as well.

**T-494** (FLW-006.b10)
- Given the path FLW-006 is being walked
- When One is no longer in this move, because of a removal or a yes on another phone.
- Then The page closes within 5 seconds, nothing is saved, and No move yet stands there. When one is in another move by now, Tasks of that move opens; the new day is never written into it.

## FLW-007 A task was forgotten

**T-495** (FLW-007.d1)
- Given The date of a task has passed and nobody has touched “Done”. At 9 o'clock on the next morning both parents get the same message on their phones. One of them stands anywhere, with the app closed or open, and touches it; Task (SCR-007) opens as it is now.
- When the path is walked: SCR-007 Touches the message on the phone. The page of this one task opens; one reads what is to do, since when it is late and who has it.; SCR-007 SCR-007.take_it; SCR-007 SCR-007.done
- Then The task is crossed off and no longer late, on both phones, with the name of whoever touched “Done”.

**T-496** (FLW-007.d2)
- Given The date of a task has passed and nobody has touched “Done”. At 9 o'clock on the next morning both parents get the same message on their phones. One of them stands anywhere, with the app closed or open, and touches it; Task (SCR-007) opens as it is now.
- When the path is walked: SCR-007 Touches the message on the phone. The page of this one task opens; one reads what is to do, since when it is late and who has it.; SCR-007 SCR-007.take_it; SCR-007 SCR-007.done
- Then No further message about this task comes to either parent.

**T-497** (FLW-007.b1)
- Given the path FLW-007 is being walked
- When The other parent was faster: the task is done when one opens the message, or while one looks at it.
- Then Task shows who ticked it off and when. Nothing is left to do; one goes back to Tasks, where it no longer stands among the open ones.

**T-498** (FLW-007.b2)
- Given the path FLW-007 is being walked
- When Neither of the two can do it now.
- Then One touches “Change task”, chooses a new date from today on and touches “Save task”. The page of the task shows the new date, and it is no longer late. When this date passes too, both get the message again.

**T-499** (FLW-007.b3)
- Given the path FLW-007 is being walked
- When Several tasks became late on the same day, so one message names them all.
- Then The message opens Tasks, not one task. The late ones stand there in their own group; one opens each with “Look at task” and goes on with step 2, or crosses it off right in the list.

**T-500** (FLW-007.b4)
- Given the path FLW-007 is being walked
- When One has this task already and has forgotten it oneself.
- Then One's own name stands at the task, so there is nothing to take; step 2 falls away. One does it and touches “Done”.

**T-501** (FLW-007.b5)
- Given the path FLW-007 is being walked
- When Both parents touch “I take it” at the same moment, or the other one has taken it just before.
- Then The first touch counts. The second phone shows the name of the one who has it now and says so; nobody has to do it twice. Whoever wants it all the same touches “I take it” again.

**T-502** (FLW-007.b6)
- Given the path FLW-007 is being walked
- When One has taken the task and cannot do it after all.
- Then One touches “Change task”, chooses the other parent or “nobody yet” and saves. The other parent gets a message only when the task is given to them.

**T-503** (FLW-007.b7)
- Given the path FLW-007 is being walked
- When The thing was done in time, only nobody had ticked it off.
- Then One touches “Done” at once; “I take it” is not needed. The task is crossed off and no longer late.

**T-504** (FLW-007.b8)
- Given the path FLW-007 is being walked
- When The task was deleted before one touches the message.
- Then “This task is no longer there.” stands on the page, without who deleted it. “Go to Tasks” leads to the list.

**T-505** (FLW-007.b9)
- Given the path FLW-007 is being walked
- When The message is touched days later, and by then the task has a new date because moving day or the date was changed.
- Then The page shows what holds now: the new date, not late. There is no line about the difference. One goes back to Tasks or leaves the app.

**T-506** (FLW-007.b10)
- Given the path FLW-007 is being walked
- When One is signed out on this phone when the old message is touched.
- Then Welcome opens, or The code while a code still counts. After “Come in” Tasks opens, not the task; it stands there among the late ones.

**T-507** (FLW-007.b11)
- Given the path FLW-007 is being walked
- When There is no internet when one opens the message or touches a button.
- Then The task as it was loaded last can be read. “I take it” and “Done” change nothing, the page says so, and nothing is sent later by itself. One touches again when connected. On a phone that never loaded the task only the heading and the way back stand there.

**T-508** (FLW-007.b12)
- Given the path FLW-007 is being walked
- When “Done” is touched twice, or its answer gets lost.
- Then The task is crossed off once, with the time of the first touch. When no answer comes, the page says that it does not know yet, asks the server once connected and shows what holds.

**T-509** (FLW-007.b13)
- Given the path FLW-007 is being walked
- When No message comes on this phone, because it lets none through.
- Then Nothing is lost: at the next opening the task stands in Tasks among the late ones, above “This week”. One opens it with “Look at task” and goes on with step 2.

**T-510** (FLW-007.b14)
- Given the path FLW-007 is being walked
- When One is no longer in this move when the message is touched or while the page is open.
- Then No move yet opens and says so; nothing of the task is shown any more. When one is in another move by now, Tasks of that move opens.

## FLW-008 A task was ticked off too early

**T-511** (FLW-008.d1)
- Given One of the parents notices that a task in the plan is crossed off although it is not really finished, for example because the office wants one more paper. This parent stands in Tasks (SCR-006); it does not matter who had crossed it off.
- When the path is walked: SCR-006 SCR-006.show_done; SCR-006 SCR-006.look_at_task; SCR-007 Reads what the task was and who ticked it off when.; SCR-007 SCR-007.open_again; SCR-006 SCR-006.later
- Then The task is open on both phones, and the other parent sees who opened it.

**T-512** (FLW-008.d2)
- Given One of the parents notices that a task in the plan is crossed off although it is not really finished, for example because the office wants one more paper. This parent stands in Tasks (SCR-006); it does not matter who had crossed it off.
- When the path is walked: SCR-006 SCR-006.show_done; SCR-006 SCR-006.look_at_task; SCR-007 Reads what the task was and who ticked it off when.; SCR-007 SCR-007.open_again; SCR-006 SCR-006.later
- Then It has the same date, the same parent and the same mark “Booked” as before it was ticked off.

**T-513** (FLW-008.b1)
- Given the path FLW-008 is being walked
- When The wrong done task was opened again.
- Then One touches “Done” on the same page, and it is crossed off again, now with one's own name and the present time. Then one goes back and looks for the right one under “Show done tasks”. When the other parent had ticked it off, they may already have got the message that it was opened.

**T-514** (FLW-008.b2)
- Given the path FLW-008 is being walked
- When The other parent ticks the task off once more.
- Then The last touch counts: the task is done again, and Task shows who did it last and when. The app does not decide who is right and does not block anything; the two talk about it, and either can touch “Open again”.

**T-515** (FLW-008.b3)
- Given the path FLW-008 is being walked
- When One changes one's mind: the page shows that the task was finished after all.
- Then One goes back without touching anything. Tasks stands at the same place with the done tasks still open; nothing has changed and nobody is told.

**T-516** (FLW-008.b4)
- Given the path FLW-008 is being walked
- When The task has a date more than 7 days ahead, so it is not in sight among the open ones.
- Then It stands under “Later”, which is closed; only the number there has grown by one. One touch on “Later” shows it.

**T-517** (FLW-008.b5)
- Given the path FLW-008 is being walked
- When The date of the task has already passed.
- Then The task is late at once and stands among the late ones. When no message about this date has gone out yet, both parents get it at 9 o'clock on the next morning. One can give the task a new date under “Change task”; then it is no longer late.

**T-518** (FLW-008.b6)
- Given the path FLW-008 is being walked
- When The other parent has opened the task again a moment before.
- Then Nothing changes and no second message goes out. The page shows the task open, with the name of the one who was first.

**T-519** (FLW-008.b7)
- Given the path FLW-008 is being walked
- When “Open again” is touched twice.
- Then The first touch counts. The button “Done”, which comes in its place, takes no touch for one second, so the second touch does not cross the task off again.

**T-520** (FLW-008.b8)
- Given the path FLW-008 is being walked
- When There is no internet, or no answer comes, at “Open again”.
- Then The page says that it did not work, or that it does not know yet. Nothing is sent again by itself. Once connected the page shows what holds; when the task is still done, one touches the button again.

**T-521** (FLW-008.b9)
- Given the path FLW-008 is being walked
- When The task was deleted by the other parent while one looks at it.
- Then “This task is no longer there.” stands there, and “Go to Tasks” leads to the list. It cannot be opened again; when it is still needed, one writes it anew with “Add task”.

**T-522** (FLW-008.b10)
- Given the path FLW-008 is being walked
- When The done task belonged to a child that was taken out of the plan.
- Then The task opens again as one for no child; its date and words stay, the child does not come back. It stands in Tasks like any other.

**T-523** (FLW-008.b11)
- Given the path FLW-008 is being walked
- When One is no longer in this move, because of a removal or a yes on another phone.
- Then The page closes within 5 seconds and nothing is opened again. No move yet stands there, or Tasks of the move one is in by now.

## FLW-009 A box, from the old kitchen to the new one

**T-524** (FLW-009.d1)
- Given One stands in the old flat with a full box and the tape in hand and wants to know later what is in it and where it goes. The way begins in Boxes (SCR-010), the second place in the bottom row. The second half begins weeks later, on the first evening in the new flat, in Boxes again.
- When the path is walked: SCR-010 SCR-010.add_box; SCR-012 Chooses the room in the new flat the box goes to, out of the rooms on offer.; SCR-012 Writes a few words about what is in it, for example “kettle, cups, coffee”, up to 100 letters. The field can stay empty.; SCR-012 Sets the mark, because the box is needed on the first evening. For all other boxes one leaves it alone.; SCR-012 SCR-012.save_new; SCR-011 SCR-011.next_box; SCR-010 Opens Boxes on the first evening in the new flat and reads the group “Open first” on top, the lowest number first.; SCR-010 SCR-010.look_at_box; SCR-011 SCR-011.unpack
- Then Number, room and words in the app fit the real box, and the number stands on the carton.

**T-525** (FLW-009.d2)
- Given One stands in the old flat with a full box and the tape in hand and wants to know later what is in it and where it goes. The way begins in Boxes (SCR-010), the second place in the bottom row. The second half begins weeks later, on the first evening in the new flat, in Boxes again.
- When the path is walked: SCR-010 SCR-010.add_box; SCR-012 Chooses the room in the new flat the box goes to, out of the rooms on offer.; SCR-012 Writes a few words about what is in it, for example “kettle, cups, coffee”, up to 100 letters. The field can stay empty.; SCR-012 Sets the mark, because the box is needed on the first evening. For all other boxes one leaves it alone.; SCR-012 SCR-012.save_new; SCR-011 SCR-011.next_box; SCR-010 Opens Boxes on the first evening in the new flat and reads the group “Open first” on top, the lowest number first.; SCR-010 SCR-010.look_at_box; SCR-011 SCR-011.unpack
- Then After unpacking, the box is gone from the packed ones on both phones and stands under “Show unpacked boxes” with name and day.

**T-526** (FLW-009.b1)
- Given the path FLW-009 is being walked
- When The app is closed before “Save box”.
- Then The box has no number yet and is not in the list. One goes to Boxes and touches “Add box” again; room, words and mark typed before stand there again on this phone, and “Save box” gives the number.

**T-527** (FLW-009.b2)
- Given the path FLW-009 is being walked
- When The wrong box was ticked as unpacked.
- Then Noticed at once: “Still packed” stands on the same page. Noticed later: in Boxes one touches “Show unpacked boxes”, opens the box and touches “Still packed” there. It is among the packed ones again, with its room, words and mark.

**T-528** (FLW-009.b3)
- Given the path FLW-009 is being walked
- When No room is chosen.
- Then Nothing is saved and no number is given. The page says that the room is missing; words and mark stay. One chooses a room and touches “Save box” again.

**T-529** (FLW-009.b4)
- Given the path FLW-009 is being walked
- When The right room is not among the 8 on offer.
- Then One types the name of the room oneself, up to 30 letters. From the next box on it is offered to both parents.

**T-530** (FLW-009.b5)
- Given the path FLW-009 is being walked
- When One changes one's mind and goes back before “Save box”.
- Then The app asks “Throw away what you wrote?” Yes: Boxes stands there, there is no new box, no number is used up, and the draft is gone. No: one stays with everything typed.

**T-531** (FLW-009.b6)
- Given the path FLW-009 is being walked
- When There is no internet at “Save box”.
- Then Nothing is saved and no number stands there, so one writes nothing on the carton yet. Room, words and mark stay on this phone. One touches “Save box” when connected and writes the number then; until then the carton is put aside.

**T-532** (FLW-009.b7)
- Given the path FLW-009 is being walked
- When “Save box” is touched twice, or its answer gets lost.
- Then There is one box with one number. While the answer is missing the page says that it does not know yet whether the box was saved. A second touch gives the same box, and its page opens with the number.

**T-533** (FLW-009.b8)
- Given the path FLW-009 is being walked
- When Both parents save a box at the same moment, each at another carton.
- Then Each gets an own number, one after the other. Each writes the number that stands on the own phone; no number comes twice.

**T-534** (FLW-009.b9)
- Given the path FLW-009 is being walked
- When The list already holds 300 boxes, unpacked ones included.
- Then The page says “Your list is full: 300 boxes. Delete one, then save again.” Going back now leads to Boxes without the question whether to throw the words away. One opens an unpacked box, deletes it under “Change box”, and touches “Add box”: what was typed stands there again.

**T-535** (FLW-009.b10)
- Given the path FLW-009 is being walked
- When The page was closed before the number was written on the carton.
- Then One opens Boxes, finds the box in the group of its room, where the highest number is the newest, and opens it. The large number stands there and can be copied at any time.

**T-536** (FLW-009.b11)
- Given the path FLW-009 is being walked
- When No packed box has the mark “Open first”, because one forgot it.
- Then The group is not there; the list begins with the first room. One reads the words of the boxes for the kitchen. Whoever remembers earlier opens the box and touches “Open first” there.

**T-537** (FLW-009.b12)
- Given the path FLW-009 is being walked
- When The box is already empty, and one only wants to tick it.
- Then One touches “Unpacked” in its row and does not open the page. The next rows move up only after a second, so a second touch does not hit another box.

**T-538** (FLW-009.b13)
- Given the path FLW-009 is being walked
- When The new flat has no internet yet on the first evening.
- Then All boxes loaded last can be read, with number, room and words, so the kettle is found. “Unpacked” changes nothing and the page says so; it is not sent later by itself. One ticks the box when connected.

**T-539** (FLW-009.b14)
- Given the path FLW-009 is being walked
- When The other parent has ticked the box as unpacked before.
- Then Nothing changes. The page shows the name and day of the first touch, and one goes back to Boxes.

**T-540** (FLW-009.b15)
- Given the path FLW-009 is being walked
- When The other parent has deleted the box while its row is still in sight.
- Then The page says “This box is no longer in the list.” and leads to Boxes. Its number is not given again; when the carton is still there, one writes it down as a new box with “Add box”.

**T-541** (FLW-009.b16)
- Given the path FLW-009 is being walked
- When One is no longer in this move, because of a removal or a yes on another phone.
- Then The page closes within 5 seconds, a box not saved yet is dropped, and No move yet stands there, or Tasks of the move one is in by now. Saved boxes stay with the other parent.

## FLW-010 A child changes school

**T-542** (FLW-010.d1)
- Given A child is coming along, and one of the parents wants to know what has to be done about school, doctor and clubs, above all the new school. This parent opens Children (SCR-013), the third place in the bottom row. Without any child “Is a child coming along? Add the name, and the tasks for school, doctor and clubs are there.” stands there.
- When the path is walked: SCR-013 SCR-013.add_child; SCR-015 Writes the first name, 1 to 30 letters. Nothing else is asked.; SCR-015 SCR-015.save_new; SCR-014 Reads the 3 things to leave in the old city (school, doctor, clubs) and the 3 to find in the new one, each with its date and who has it.; SCR-014 SCR-014.look_at_task; SCR-007 SCR-007.take_it
- Then The child stands under Children, and the task about the new school has my name, on both phones.

**T-543** (FLW-010.d2)
- Given A child is coming along, and one of the parents wants to know what has to be done about school, doctor and clubs, above all the new school. This parent opens Children (SCR-013), the third place in the bottom row. Without any child “Is a child coming along? Add the name, and the tasks for school, doctor and clubs are there.” stands there.
- When the path is walked: SCR-013 SCR-013.add_child; SCR-015 Writes the first name, 1 to 30 letters. Nothing else is asked.; SCR-015 SCR-015.save_new; SCR-014 Reads the 3 things to leave in the old city (school, doctor, clubs) and the 3 to find in the new one, each with its date and who has it.; SCR-014 SCR-014.look_at_task; SCR-007 SCR-007.take_it
- Then The child has exactly its 6 usual tasks: 3 to leave in the old city and 3 to find in the new one.

**T-544** (FLW-010.b1)
- Given the path FLW-010 is being walked
- When The child was added twice, because both parents had the same thought.
- Then Under Children the child stands twice. One opens the one whose tasks nobody has begun, touches “Change child” and then “Take child out”. The app asks “Take Mia out? The open tasks for Mia are deleted.” After the yes Children stands there with one of the two; its tasks are untouched.

**T-545** (FLW-010.b2)
- Given the path FLW-010 is being walked
- When The new school is not known yet.
- Then One takes the task all the same and leaves it open. It stays at Child with its date and one's name until somebody touches “Done”. When the date passes first, it counts as late and both parents get a message; one can give it a later date under “Change task”.

**T-546** (FLW-010.b3)
- Given the path FLW-010 is being walked
- When A child with this name is already there, added by oneself or a moment ago by the other parent.
- Then Nothing is saved yet. The page asks “Mia is already there. Add a second Mia?” No opens the page of the child that is there, and one goes on with step 4. Yes adds a second child with the same name and its own 6 tasks.

**T-547** (FLW-010.b4)
- Given the path FLW-010 is being walked
- When The name is missing or holds only spaces.
- Then Nothing is saved. Below the field stands what is missing; one writes the name and touches “Save child” again.

**T-548** (FLW-010.b5)
- Given the path FLW-010 is being walked
- When One changes one's mind and goes back after typing the name.
- Then The app asks “Throw away what you wrote?” Yes leads to Children, and no child was added. No stays on the page.

**T-549** (FLW-010.b6)
- Given the path FLW-010 is being walked
- When The plan is full: it has 8 children already, or fewer than 6 of the 300 task places are free.
- Then Nothing is saved. With 8 children the page says “A plan holds up to 8 children.” With too many tasks it says “Your plan is full: 300 tasks. Delete one, then save again.”; one deletes tasks until 6 places are free and adds the child again. The name has to be typed again then.

**T-550** (FLW-010.b7)
- Given the path FLW-010 is being walked
- When There is no internet at “Save child”, or no answer comes, or the button is touched twice.
- Then The name stays on the page, which says that it did not work or that it does not know yet. Nothing is sent again by itself. Once connected one touches “Save child” again: the same touch never makes a second child and does not ask about the name.

**T-551** (FLW-010.b8)
- Given the path FLW-010 is being walked
- When Too late: moving day is less than 8 weeks away, so the date for the new school is already past.
- Then The task stands first in its group with “Do this now” and today's date. It counts as late only when it is still open after 7 days. One opens it and takes it as usual.

**T-552** (FLW-010.b9)
- Given the path FLW-010 is being walked
- When Moving day is not known yet.
- Then The 6 tasks stand there without dates, in their usual order. One can take the task about the new school all the same; the dates and the messages come as soon as moving day is set.

**T-553** (FLW-010.b10)
- Given the path FLW-010 is being walked
- When One of the tasks does not fit the child, for example a small child has no old school to leave.
- Then One opens the task, touches “Change task” and there “Delete task”, and says yes to the question. It is gone for both parents and does not come back by itself. The other tasks stay.

**T-554** (FLW-010.b11)
- Given the path FLW-010 is being walked
- When The other parent was faster and has taken the task, or both touch “I take it” at the same moment.
- Then The first touch counts, and the page shows the name of the other parent. Nothing more is to do. Whoever wants it all the same talks to the other one and touches “I take it” again.

**T-555** (FLW-010.b12)
- Given the path FLW-010 is being walked
- When There is no internet at “I take it”.
- Then The task stays as it was, and the page says so. Nothing is sent later by itself; one touches the button again when connected.

**T-556** (FLW-010.b13)
- Given the path FLW-010 is being walked
- When The other parent takes the child out while one looks at it or at one of its tasks.
- Then The page of the child says “Mia was taken out of the plan.”, the page of an open task “This task is no longer there.” One goes back to Children or to Tasks. When it was a mistake, one adds the child again; it then is a new one with 6 new tasks.

**T-557** (FLW-010.b14)
- Given the path FLW-010 is being walked
- When The name is misspelt.
- Then One touches “Change child”, mends the name and touches “Save child”. The child and its tasks stay the same and carry the new name on both phones.

**T-558** (FLW-010.b15)
- Given the path FLW-010 is being walked
- When One is no longer in this move, because of a removal or a yes on another phone.
- Then The page closes within 5 seconds, and what was not saved is gone. No move yet stands there, or Tasks of the move one is in by now. A saved child stays with the other parent.

## FLW-011 The wrong person is in our move

**T-559** (FLW-011.d1)
- Given In the second place of Our move (SCR-016) stands the name of somebody who does not belong there, for example because the link reached the wrong person. The parent who counts as the one who started the move stands on this page.
- When the path is walked: SCR-016 SCR-016.remove_other; SCR-016 Says yes to the question. The server takes exactly this person out of the move (removeOtherParent); their open tasks belong to nobody.; SCR-016 SCR-016.invite
- Then The removed phone shows No move yet as soon as it is connected; in Our move the second place is empty.

**T-560** (FLW-011.d2)
- Given In the second place of Our move (SCR-016) stands the name of somebody who does not belong there, for example because the link reached the wrong person. The parent who counts as the one who started the move stands on this page.
- When the path is walked: SCR-016 SCR-016.remove_other; SCR-016 Says yes to the question. The server takes exactly this person out of the move (removeOtherParent); their open tasks belong to nobody.; SCR-016 SCR-016.invite
- Then All tasks, boxes and children are still there; no open task carries the name of the removed person.

**T-561** (FLW-011.b1)
- Given the path FLW-011 is being walked
- When One says no to the question, or closes it.
- Then Nothing changes, the person stays in the move and is not told anything. One stands at Our move as before.

**T-562** (FLW-011.b2)
- Given the path FLW-011 is being walked
- When One did not start the move, because one has joined with a link and the wrong person is the one who started it.
- Then In place of the button stands the sentence that only the parent who started the move can remove the other one. The way out is “Leave our move”: the app asks once, and after the yes No move yet stands there. The plan stays with the other person; one starts a move of one's own or joins the right one.

**T-563** (FLW-011.b3)
- Given the path FLW-011 is being walked
- When The person has left by themselves while the question stood there.
- Then The app says “Jonas is no longer in your move.” and removes nobody. The second place is empty, or shows who has joined since; that person needs a new touch and a new question.

**T-564** (FLW-011.b4)
- Given the path FLW-011 is being walked
- When There is no internet at the yes.
- Then Nobody is removed, and the page says so. It is not done later by itself: the person goes on seeing the plan until one touches the button again when connected.

**T-565** (FLW-011.b5)
- Given the path FLW-011 is being walked
- When The yes is touched twice, or its answer gets lost.
- Then The person is removed once and gets one message. When no answer comes, the page says that it does not know yet, asks the server once connected and shows who is in the move.

**T-566** (FLW-011.b6)
- Given the path FLW-011 is being walked
- When One has removed the right parent by mistake.
- Then There is no way to take it back. One touches “Invite the other parent” and sends a new link; after “Join this move” the parent sees the whole plan again. The open tasks they had belong to nobody and have to be taken again.

**T-567** (FLW-011.b7)
- Given the path FLW-011 is being walked
- When The wrong person has ticked off, changed or deleted things while being in the move.
- Then Removing the person does not undo that. One looks through “Show done tasks” in Tasks and touches “Open again” at each task that is not done; every task shows when it was changed last. What was deleted does not come back and has to be written anew.

**T-568** (FLW-011.b8)
- Given the path FLW-011 is being walked
- When The link went to the wrong person, but nobody has joined yet.
- Then There is nobody to remove; “Invited, no answer yet” stands in the second place. One touches “Invite the other parent” and takes the invitation back there; from then on the link works for nobody.

**T-569** (FLW-011.b9)
- Given the path FLW-011 is being walked
- When The phone of the removed person has no internet.
- Then In Our move the place is empty all the same, and nothing that phone sends counts any more. What it loaded last can still be read there until it is connected; then it is deleted. One can do nothing more from here.

## FLW-012 Being removed and starting again

**T-570** (FLW-012.d1)
- Given The other parent has removed this one from the move. A message comes on the phone at once: “You are no longer in the move to Leipzig. You can start a move of your own.” The removed parent touches it, or opens the app without having seen it, and stands at No move yet (SCR-003), still signed in.
- When the path is walked: SCR-003 Touches the message and reads on No move yet that one is no longer in the move to that city. The page does not say who removed one.; SCR-003 SCR-003.start_move; SCR-004 SCR-004.day_not_known; SCR-004 SCR-004.make_plan; SCR-006 Sees the days to the own moving day and the 24 usual tasks, all “Nobody has it yet”. Children and boxes have to be written down anew.
- Then My own new plan stands in Tasks, and nothing of the old one can be seen on any of my phones.

**T-571** (FLW-012.d2)
- Given The other parent has removed this one from the move. A message comes on the phone at once: “You are no longer in the move to Leipzig. You can start a move of your own.” The removed parent touches it, or opens the app without having seen it, and stands at No move yet (SCR-003), still signed in.
- When the path is walked: SCR-003 Touches the message and reads on No move yet that one is no longer in the move to that city. The page does not say who removed one.; SCR-003 SCR-003.start_move; SCR-004 SCR-004.day_not_known; SCR-004 SCR-004.make_plan; SCR-006 Sees the days to the own moving day and the 24 usual tasks, all “Nobody has it yet”. Children and boxes have to be written down anew.
- Then I count as the one who started the new move and can invite the other parent into it.

**T-572** (FLW-012.b1)
- Given the path FLW-012 is being walked
- When One was removed by mistake.
- Then One asks the other parent, outside the app, for a new link. A touch on it opens Invitation; when the link was closed or has to be pasted, “I have an invitation” leads there. After “Join this move” Tasks of the old plan stands there, whole. The open tasks one had belong to nobody and have to be taken again.

**T-573** (FLW-012.b2)
- Given the path FLW-012 is being walked
- When One never saw the message, because messages are switched off or the phone was away.
- Then At the next opening No move yet stands there and says the same sentence with the city. One goes on with step 2.

**T-574** (FLW-012.b3)
- Given the path FLW-012 is being walked
- When The removal comes while one has a page of the old move open.
- Then Within 5 seconds the page closes, the loaded plan is deleted, and No move yet says why. What was typed there and not saved is gone, and a button touched at that moment changes nothing in the old plan.

**T-575** (FLW-012.b4)
- Given the path FLW-012 is being walked
- When The phone has no internet when one touches the message.
- Then Tasks still shows the old plan as it was loaded last; nothing in it can be changed. As soon as the phone is connected, the plan is deleted and No move yet stands there. A new move can be made only then.

**T-576** (FLW-012.b5)
- Given the path FLW-012 is being walked
- When Too late: the message is touched days later, when one already has a new move.
- Then Tasks of the new move opens. The old sentence is not shown any more.

**T-577** (FLW-012.b6)
- Given the path FLW-012 is being walked
- When One changes one's mind on New move and goes back.
- Then When something was typed, the app asks “Throw away what you wrote?” Yes leads to No move yet, which still says which move one is no longer in. No stays on the page.

**T-578** (FLW-012.b7)
- Given the path FLW-012 is being walked
- When The name or a city is missing.
- Then No move is made. Below each empty field stands what is missing; everything else stays. Moving day may stay open with “Day not known yet”.

**T-579** (FLW-012.b8)
- Given the path FLW-012 is being walked
- When There is no internet at “Make our plan”, or its answer gets lost, or it is touched twice.
- Then Without internet nothing is made, and what was typed stays while the page is open. When the answer got lost, the page says that it does not know yet and asks the server once connected. There is never more than one new move; when it is there, Tasks opens with it.

**T-580** (FLW-012.b9)
- Given the path FLW-012 is being walked
- When One has already started or joined a move on another phone.
- Then No second one is made. Tasks of that move opens and says “You already have a plan.”.

**T-581** (FLW-012.b10)
- Given the path FLW-012 is being walked
- When The new link of the other parent arrives when one has already made a plan of one's own.
- Then Invitation opens and says, before one joins, that the own plan is left and, with nobody else in it, deleted for good. Yes: Tasks of the old plan opens. No: one keeps the new plan, and the link stays open until its last day.

## FLW-013 Setting up what comes to my phone

**T-582** (FLW-013.d1)
- Given One wants to be called something else in the plan, gets too many messages, has a question to the makers, or gives this phone away. One stands in Our move (SCR-016), the fourth place in the bottom row. Without a move the same “Me” stands on No move yet (SCR-003).
- When the path is walked: SCR-016 SCR-016.me; SCR-018 SCR-018.change_name; SCR-019 Writes the new name, 1 to 30 letters, different from the name of the other parent.; SCR-019 SCR-019.save_name; SCR-018 SCR-018.set_reminders; SCR-018 SCR-018.write_to_us; SCR-018 SCR-018.sign_out; SCR-001 Stands at Welcome. Back leads out of the app, not to a page of before.
- Then The phone of the other parent shows the new name everywhere, and Welcome stands on this phone.

**T-583** (FLW-013.d2)
- Given One wants to be called something else in the plan, gets too many messages, has a question to the makers, or gives this phone away. One stands in Our move (SCR-016), the fourth place in the bottom row. Without a move the same “Me” stands on No move yet (SCR-003).
- When the path is walked: SCR-016 SCR-016.me; SCR-018 SCR-018.change_name; SCR-019 Writes the new name, 1 to 30 letters, different from the name of the other parent.; SCR-019 SCR-019.save_name; SCR-018 SCR-018.set_reminders; SCR-018 SCR-018.write_to_us; SCR-018 SCR-018.sign_out; SCR-001 Stands at Welcome. Back leads out of the app, not to a page of before.
- Then No reminder comes any more, on none of this parent's phones; messages about late tasks still come on phones that are signed in.

**T-584** (FLW-013.b1)
- Given the path FLW-013 is being walked
- When One goes back before “Save my name”.
- Then When the name was changed, the app asks “Keep the old name?” Yes leads to Me, and the old name stays. No stays on the page with what was typed. Without a change one stands at Me at once.

**T-585** (FLW-013.b2)
- Given the path FLW-013 is being walked
- When One signs out by mistake.
- Then One comes in again at Welcome with the same address and a new code. Tasks opens with the whole plan, name and switches are as before. Messages that went out meanwhile do not come later. With another address one would stand at No move yet.

**T-586** (FLW-013.b3)
- Given the path FLW-013 is being walked
- When One wants only one of these things, for example only the new name.
- Then The steps do not hang together: name, switch, writing and signing out each work alone and in any order. One goes back after the one that was wanted and stands at Our move, or at No move yet when one came from there.

**T-587** (FLW-013.b4)
- Given the path FLW-013 is being walked
- When The other parent already has this name.
- Then Nothing is saved. “The other parent already uses that name. Which other one fits?” stands there, also when only capital letters differ. What was typed stays; one changes it and saves again.

**T-588** (FLW-013.b5)
- Given the path FLW-013 is being walked
- When The field is empty or holds only spaces.
- Then Nothing is saved, the old name still counts, and below the field stands that a name is missing. A 31st letter is not taken at all.

**T-589** (FLW-013.b6)
- Given the path FLW-013 is being walked
- When There is no internet at “Save my name”, no answer comes, or the button is touched twice.
- Then The typed name stays on the page, which says that it was not saved or that it does not know yet. Nothing is sent again by itself. Once connected the page asks the server; one touches the button again when the old name still stands there. A second touch changes nothing more.

**T-590** (FLW-013.b7)
- Given the path FLW-013 is being walked
- When The switch is touched without internet, or the change does not reach the server.
- Then The switch goes back to where it stood, and the page says that nothing was changed. Until one touches it again when connected, reminders go on coming.

**T-591** (FLW-013.b8)
- Given the path FLW-013 is being walked
- When One switched “Reminders” off and wants them back.
- Then One touches the switch again; it counts at once for all phones. Reminders that would have come meanwhile are not sent later.

**T-592** (FLW-013.b9)
- Given the path FLW-013 is being walked
- When The phone itself lets no messages through.
- Then “Your phone does not let our messages through.” stands on the page; a touch on it opens the settings of the phone. The switches still work, because they count for all phones. Coming back after allowing messages, the sentence is gone.

**T-593** (FLW-013.b10)
- Given the path FLW-013 is being walked
- When The same switch is touched on two phones of this parent.
- Then The touch that reaches the server last counts. The other phone shows it within 5 seconds.

**T-594** (FLW-013.b11)
- Given the path FLW-013 is being walked
- When Nobody has named the help address yet.
- Then The prepared email is shown, and “Help address missing” stands where the address belongs. There is nothing to send and nothing to copy. One closes it and stands at Me; the other steps work as usual.

**T-595** (FLW-013.b12)
- Given the path FLW-013 is being walked
- When The phone has no email app, or there is no internet.
- Then Without an email app one stays on Me, touches “Copy our address” and writes from somewhere else. Without internet the email app opens all the same and sends the email later by itself. The app never says that the email was sent, because it does not know.

**T-596** (FLW-013.b13)
- Given the path FLW-013 is being walked
- When There is no internet at “Sign out”.
- Then One stays signed in, and the page says so. The plan is still on this phone, and messages can still come. One touches “Sign out” again when connected, before giving the phone away.

**T-597** (FLW-013.b14)
- Given the path FLW-013 is being walked
- When One is signed in on a second phone too.
- Then Only this phone is signed out. The other one stays signed in and goes on getting the messages that are switched on. To sign it out as well one touches “Sign out” there.

**T-598** (FLW-013.b15)
- Given the path FLW-013 is being walked
- When The other parent removes one from the move while one stands at Me.
- Then The page stays, and name, switches, writing and signing out go on working. Back leads to No move yet, which says which move one is no longer in.

## FLW-014 Leaving the move and leaving for good

**T-599** (FLW-014.d1)
- Given One no longer wants to take part in this move and wants nothing of oneself to stay in the app. One stands in Our move (SCR-016) and is connected.
- When the path is walked: SCR-016 SCR-016.leave_shared; SCR-016 Says yes to the question (leaveMove). The open tasks one had belong to nobody, the other parent counts from now on as the one who started the move, and SCR-003 opens with the line which move one is no longer in.; SCR-003 SCR-003.me; SCR-018 SCR-018.delete_account; SCR-020 Reads “Your name and your email address are deleted.” That is all that stands there, because one is in no move any more and nothing of the plan hangs on this account.; SCR-020 SCR-020.delete_for_good; SCR-001 Stands at Welcome like somebody who opens the app for the first time. No sentence and no page of before is left.
- Then The same address starts as somebody new: after “Come in” No move yet stands there, without a name and without a line about an old move.

**T-600** (FLW-014.d2)
- Given One no longer wants to take part in this move and wants nothing of oneself to stay in the app. One stands in Our move (SCR-016) and is connected.
- When the path is walked: SCR-016 SCR-016.leave_shared; SCR-016 Says yes to the question (leaveMove). The open tasks one had belong to nobody, the other parent counts from now on as the one who started the move, and SCR-003 opens with the line which move one is no longer in.; SCR-003 SCR-003.me; SCR-018 SCR-018.delete_account; SCR-020 Reads “Your name and your email address are deleted.” That is all that stands there, because one is in no move any more and nothing of the plan hangs on this account.; SCR-020 SCR-020.delete_for_good; SCR-001 Stands at Welcome like somebody who opens the app for the first time. No sentence and no page of before is left.
- Then The other parent still has the whole plan, with “left our move” in place of the name; when there was no other parent, the plan is deleted.

**T-601** (FLW-014.b1)
- Given the path FLW-014 is being walked
- When One is the last parent in the move.
- Then The question says “You are the last one here. All tasks, boxes and children are deleted for good.” No: nothing changes, and one stays at Our move. Yes: the whole plan is deleted at once, an open invitation ends, and No move yet stands there; nobody can bring the plan back.

**T-602** (FLW-014.b2)
- Given the path FLW-014 is being walked
- When One thinks better of it on the last page.
- Then One touches “Keep my account” and stands at Me; name, address and switches stay. The move is already left: back leads to No move yet, and into the plan leads only a new invitation from the other parent.

**T-603** (FLW-014.b3)
- Given the path FLW-014 is being walked
- When One says no to the question about leaving.
- Then Nothing changes, nobody is told, and one stays at Our move.

**T-604** (FLW-014.b4)
- Given the path FLW-014 is being walked
- When One wants to delete the account at once, without leaving the move first.
- Then One touches “Me” in Our move and goes on with step 4. The page then says what goes and what stays with the other parent. “Delete for good” leaves the move and deletes the account in one step; the other parent sees “left our move” and gets one message.

**T-605** (FLW-014.b5)
- Given the path FLW-014 is being walked
- When Somebody else acted first: the other parent has left, or somebody has just joined, while the question stood there.
- Then Nothing happens at the yes. The question comes again with the text that is true now, for example that one is the last one and the whole plan goes. Only a yes to this text counts.

**T-606** (FLW-014.b6)
- Given the path FLW-014 is being walked
- When The other parent removes one at the same moment as one says yes.
- Then What arrives first counts, and only one message goes out. Either way No move yet stands there without a second question, and one goes on with step 3.

**T-607** (FLW-014.b7)
- Given the path FLW-014 is being walked
- When There is no internet at the yes to leaving, no answer comes, or it is touched twice.
- Then Without internet one is still in the move, and the page says so; one touches “Leave our move” again when connected. When only the answer got lost, the app asks the server once connected and shows No move yet. One leaves once, and one message goes out.

**T-608** (FLW-014.b8)
- Given the path FLW-014 is being walked
- When The internet goes before or after the touch on “Delete for good”.
- Then “Not deleted yet. Try again when you are connected.” stands there, and both buttons stay. When the deletion had reached the server after all, Welcome opens as soon as the phone is connected.

**T-609** (FLW-014.b9)
- Given the path FLW-014 is being walked
- When One has joined or started a move on another phone while this page is open.
- Then Nothing is deleted. The page stands there again with the text that is true now: what stays with the other parent, or that the whole plan goes when one is the last one. One decides anew.

**T-610** (FLW-014.b10)
- Given the path FLW-014 is being walked
- When Too late: one regrets having deleted the account.
- Then It cannot be brought back. One comes in with the same address as somebody new and stands at No move yet. The other parent can send an invitation into the old plan; the tasks one had carry no name of one's own any more.

**T-611** (FLW-014.b11)
- Given the path FLW-014 is being walked
- When One is signed in on other phones too.
- Then All of them are signed out by the deletion. A connected one shows Welcome within 5 seconds, one without internet as soon as it is connected; until then it shows no plan, because that was deleted there after leaving.

## Rules

**T-612** (RUL-001)
- Given the rule: A move is used by just the two parents: at most two people are in it.
- When Anna and Jonas are in the move: two people are allowed. A third person who touches "Join this move" does not get in and reads "This invitation no longer works. Ask for a new link."
- Then Anna and Jonas are in the move: two people are allowed. A third person who touches "Join this move" does not get in and reads "This invitation no longer works. Ask for a new link."

**T-613** (RUL-002)
- Given the rule: A parent is in one move at a time. Whoever joins another move leaves the one before; the app asks first.
- When Anna is in the move to Leipzig: one move is allowed. A second one at the same time is not: when she joins the move to Hamburg and says yes, she is out of the one to Leipzig at that same moment.
- Then Anna is in the move to Leipzig: one move is allowed. A second one at the same time is not: when she joins the move to Hamburg and says yes, she is out of the one to Leipzig at that same moment.

**T-614** (RUL-005)
- Given the rule: Each open task that is not booked keeps its distance to moving day, a usual one its weeks before or after, an own one that of the date it was given; its date is always counted from the new day. If this date still lies in the past, the task stays under "Do this now". Booked and done tasks keep their date.
- When A task lies 7 days before moving day. Moving day changes to 21 June, so its new date is 14 June. When it is booked, it keeps the old date.
- Then the result is 14

**T-615** (RUL-007)
- Given the rule: Whenever the app itself works out a date that already lies in the past, the task comes under "Do this now" with the date of that day, whether it is a usual one or one the parents wrote. This happens when the plan is made, when moving day is set or changed, and when a child is added. It leaves the group only when it is done, when a parent gives it a date, or when the newly counted date lies ahead.
- When On 5 May the app works out 1 May for a task. That lies in the past, so it comes under "Do this now" with the date 5 May.
- Then the result is 5

**T-616** (RUL-008)
- Given the rule: A task that came under "Do this now" counts as late only when it is still open 7 days later.
- When A task comes under "Do this now" on 1 May. It may be done until the end of 8 May. When it is still open on 9 May, it is late.
- Then the result is 8

**T-617** (RUL-009)
- Given the rule: When the date of a task has passed and it is not done, both parents get a message.
- When A task has the date 14 May and is still open when the day ends. Both parents get the message on 15 May at 9 o'clock.
- Then the result is 15

**T-618** (RUL-010)
- Given the rule: The message about late tasks comes at 9 o'clock on the morning after the date, by the time of the parent's own phone, 1 time for each date of a task. When a late task gets a new date, by hand or because moving day changed, and this date passes too, both get the message again. Tasks that become late on the same day stand in 1 message.
- When Three tasks had the date 14 May and are all still open. On 15 May at 9 o'clock each of the 2 parents gets 1 message that names all three, so 2 messages go out and not 6.
- Then the result is 2

**T-619** (RUL-011)
- Given the rule: The reminder comes 2 days before the date at 9 o'clock in the morning to the parent who has the task. When nobody has it, both get it.
- When A task has the date 14 May. The reminder comes on 12 May at 9 o'clock. When the task is written on 12 May at 15 o'clock, this moment is over and no reminder comes.
- Then the result is 12

**T-620** (RUL-013)
- Given the rule: A move has 1 open invitation at a time, and it counts for 7 days. Opening the link changes nothing, as often as anybody does it: only "Join this move" or a confirmed "No, not our move" uses the invitation up. Without an answer it runs out, and the one who sent it can make a new one.
- When The link is shared for the first time on 5 May. The invitation counts until the end of 12 May. "Join this move" on 13 May no longer works.
- Then the result is 12

**T-621** (RUL-017)
- Given the rule: Moving day can stay open or be taken out again; then the usual tasks that are not booked stand without date and messages, in the order in which they are usually done. Booked and done tasks keep date and mark, booked ones also their messages. The app remembers the last known day: when a new day is set, every open task that is not booked, also one the parents wrote, moves by the days between the two.
- When The last known moving day was 14 June, then it was taken out. Now 21 June is set. A task the parents wrote for 1 June, open and not booked, lies 13 days before the old day and so 13 days before the new one: it moves by 7 days to 8 June.
- Then the result is 8

**T-622** (RUL-018)
- Given the rule: A move holds up to 300 tasks, 300 boxes and 8 children. A task has at most one parent who does it and belongs to at most one child. A box goes to one room.
- When The 300th task, the 300th box and the 8th child can still be saved. The 301st task, the 301st box and the 9th child cannot. A task with 1 doer and 1 child is allowed, one with 2 doers or 2 children is not.
- Then The 300th task, the 300th box and the 8th child can still be saved. The 301st task, the 301st box and the 9th child cannot. A task with 1 doer and 1 child is allowed, one with 2 doers or 2 children is not.

**T-623** (RUL-021)
- Given the rule: What one parent changes stands on the other one's phone within 5 seconds when the app is open there, and else at the next opening.
- When Anna ticks a task off while Jonas has the app open. It may stand crossed off on his phone after 5 seconds at the latest. After 6 seconds is too late.
- Then Anna ticks a task off while Jonas has the app open. It may stand crossed off on his phone after 5 seconds at the latest. After 6 seconds is too late.

**T-624** (RUL-023)
- Given the rule: The ready-made list holds 24 usual tasks for every move and 6 more for each child: 3 to leave in the old city and 3 to find in the new one. Parents can change and delete each of them.
- When A family with 2 children gets 24 usual tasks for the move and 6 for each child: 36.
- Then the result is 36

**T-625** (RUL-025)
- Given the rule: A sign-in code has 6 digits and works 1 time within 15 minutes.
- When A code was sent at 18:00:00. Typed at 18:15:00 it still works, at 18:15:01 it does not. Used once, it does not work a second time. Six digits are taken, five or seven are not.
- Then A code was sent at 18:00:00. Typed at 18:15:00 it still works, at 18:15:01 it does not. Used once, it does not work a second time. Six digits are taken, five or seven are not.

**T-626** (RUL-026)
- Given the rule: After 5 wrong tries a code no longer works. A newer code ends the older one.
- When After 4 wrong tries the right code still lets the parent in. After the 5th wrong try even the right code no longer works.
- Then After 4 wrong tries the right code still lets the parent in. After the 5th wrong try even the right code no longer works.

**T-627** (RUL-027)
- Given the rule: A new code can be asked for 30 seconds after the last one, and at most 5 times an hour for one address.
- When The last code went out at 18:00:00. At 18:00:30 a new one can be asked for, at 18:00:29 it cannot. The 5th code within an hour for one address still goes out, the 6th does not.
- Then The last code went out at 18:00:00. At 18:00:30 a new one can be asked for, at 18:00:29 it cannot. The 5th code within an hour for one address still goes out, the 6th does not.

**T-628** (RUL-029)
- Given the rule: Each email address stands for 1 parent.
- When The address anna@example.com stands for 1 parent. Whoever comes in with "Anna@Example.com" on a second phone is the same parent; a second parent with this address cannot come into being.
- Then The address anna@example.com stands for 1 parent. Whoever comes in with "Anna@Example.com" on a second phone is the same parent; a second parent with this address cannot come into being.

**T-629** (RUL-032)
- Given the rule: A name has 1 to 30 letters. Each parent can change only their own, as often as they like.
- When A name with 30 letters can be saved. A 31st letter is not taken, and an empty name cannot be saved.
- Then A name with 30 letters can be saved. A 31st letter is not taken, and an empty name cannot be saved.

**T-630** (RUL-035)
- Given the rule: A task needs a few words, up to 120 letters, and a task the parents write needs a date. Who does it can stay open.
- When A task with 120 letters and a date can be saved, also when nobody does it. A 121st letter is not taken, and a task without words or a new one without a date cannot be saved.
- Then A task with 120 letters and a date can be saved, also when nobody does it. A 121st letter is not taken, and a task without words or a new one without a date cannot be saved.

**T-631** (RUL-038)
- Given the rule: "This week" holds the open tasks with a date within the next 7 days that are neither late nor under "Do this now".
- When Today is 10 May. A task for 17 May still stands under "This week". A task for 18 May stands under "Later".
- Then the result is 17

**T-632** (RUL-039)
- Given the rule: 8 weeks before moving day 6 usual tasks are due: give notice for the old flat, book a van or movers, ask for free days at work, clear out the cellar, measure the new rooms, collect all papers in one folder.
- When Moving day is 14 June 2027. The 6 tasks that are due 8 weeks before lie 56 days earlier, on 19 April.
- Then the result is 56

**T-633** (RUL-040)
- Given the rule: 4 weeks before moving day 6 usual tasks are due: cancel the electricity, move the internet, have the mail sent on and tell everybody the new address, get boxes and tape, give away what stays behind, find somebody to mind the children.
- When Moving day is 14 June 2027. The 6 tasks that are due 4 weeks before lie 28 days earlier, on 17 May.
- Then the result is 28

**T-634** (RUL-041)
- Given the rule: 1 week before moving day 6 usual tasks are due: pack what is opened first, use up what is in the freezer, take the furniture apart, keep a parking space free, ask the movers for the time, pack a bag for the first night.
- When Moving day is 14 June. The 6 tasks that are due 1 week before have the date 7 June.
- Then the result is 7

**T-635** (RUL-042)
- Given the rule: 6 usual tasks belong to moving day and after: on the day read the meters in both flats, hand over the old keys, look for damage in the new flat; 1 week later find out who has to know that you live in the new city now, and tell them, put the name on the door, return the empty boxes.
- When Moving day is 14 June. 3 tasks have the date 14 June itself. The 3 tasks for 1 week later have the date 21 June.
- Then the result is 21

**T-636** (RUL-045)
- Given the rule: Moving day can be any day from today up to 24 months ahead.
- When Today is 5 May 2027. Moving day can be 5 May 2027 and at the latest 5 May 2029. It can be neither 4 May 2027 nor 6 May 2029.
- Then Today is 5 May 2027. Moving day can be 5 May 2027 and at the latest 5 May 2029. It can be neither 4 May 2027 nor 6 May 2029.

**T-637** (RUL-050)
- Given the rule: Boxes get the numbers 1, 2, 3 and so on in the order of saving. A number is never given a second time in the same move.
- When Boxes 1, 2 and 3 were saved, then box 3 was deleted. The next box gets the number 4, and 3 stays unused.
- Then the result is 4

**T-638** (RUL-051)
- Given the rule: A box needs a room; the words, up to 100 letters, can stay empty.
- When A box with a room and no words can be saved, and so can one with 100 letters. One with 101 letters cannot, and neither can one without a room.
- Then A box with a room and no words can be saved, and so can one with 100 letters. One with 101 letters cannot, and neither can one without a room.

**T-639** (RUL-052)
- Given the rule: The app offers 8 rooms: kitchen, living room, bedroom, child's room, bathroom, hall, study, cellar. A room the parents type themselves is offered from the next box on.
- When At the first box 8 rooms are offered. A parent types "Attic" and saves. From the next box on 9 rooms are offered.
- Then the result is 9

**T-640** (RUL-055)
- Given the rule: Of a child the app keeps only a first name of up to 30 letters.
- When A first name with 30 letters can be saved. A 31st letter is not taken. Nothing else about the child is asked.
- Then A first name with 30 letters can be saved. A 31st letter is not taken. Nothing else about the child is asked.

**T-641** (RUL-056)
- Given the rule: A child gets its 6 usual tasks 1 time, when it is added. A deleted one does not come back.
- When Mia is added and gets 6 usual tasks. A parent deletes 2 of them. 4 are left, and no later change brings the 2 back.
- Then the result is 4

**T-642** (RUL-057)
- Given the rule: Leaving the old school, doctor and clubs is due 6 weeks before moving day; the new school 8 weeks before, the new doctor and clubs 2 weeks after.
- When Moving day is 14 June 2027. Leaving the old school, doctor and clubs is due 42 days before, on 3 May. The new school is due 56 days before, on 19 April, the new doctor and clubs 14 days after, on 28 June.
- Then the result is 42

**T-643** (RUL-061)
- Given the rule: Messages about the other parent come for 6 things only: a task given to me, a task I gave given back, a task I ticked off opened again, moving day changed, my invitation answered, the other parent gone by leaving the move or deleting the account. The sixth always comes, whatever the switch says.
- When The 6th kind of message, that the other parent has left the move, comes even with the switch off. There is no 7th kind: when the other parent changes a city or deletes a task, no message comes.
- Then The 6th kind of message, that the other parent has left the move, comes even with the switch off. There is no 7th kind: when the other parent changes a city or deletes a task, no message comes.

**T-644** (RUL-062)
- Given the rule: The first task given starts a wait of 10 minutes; then 1 message goes out with every task given in that time that is still open and still belongs to this parent. When none is left, no message comes.
- When Anna gives Jonas the first task at 18:02 and two more by 18:09. At 18:12 he gets 1 message with all three. A task given at 18:13 starts a new wait.
- Then the result is 12

**T-645** (RUL-063)
- Given the rule: Reminders for tasks with the same date stand in 1 message for each parent.
- When Jonas has three tasks for 14 May and one for 15 May. He gets 1 message for each date, so 2 messages and not 4.
- Then the result is 2

**T-646** (RUL-064)
- Given the rule: Between 21 and 8 o'clock no message about the other parent's changes comes; it comes at 8 o'clock if it is still true then.
- When A message that is due at 20:59 goes out at once. One that is due at 21:00 waits until 8:00. One that is due at 7:59 waits as well; one that is due at 8:00 goes out at once.
- Then A message that is due at 20:59 goes out at once. One that is due at 21:00 waits until 8:00. One that is due at 7:59 waits as well; one that is due at 8:00 goes out at once.

**T-647** (RUL-065)
- Given the rule: All 3 switches are on at the beginning. A switch counts for all phones of the parent.
- When At the beginning 3 switches are on. Anna switches "Late tasks" off on one phone. Now 2 are on, on all her phones.
- Then the result is 2

**T-648** (RUL-066)
- Given the rule: The phone asks 1 time whether messages may come: when one has made or joined a move.
- When Anna has 2 phones. Each one asks 1 time whether messages may come, so she is asked 2 times in all. After a no, that phone does not ask a second time.
- Then the result is 2

**T-649** (RUL-068)
- Given the rule: Leaving the move and deleting the account each ask 1 time before anything happens; signing out does not ask.
- When Leaving the move asks 1 time and then happens; a second question does not come. For deleting the account the page "Delete my account" is this 1 question. Signing out asks 0 times.
- Then Leaving the move asks 1 time and then happens; a second question does not come. For deleting the account the page "Delete my account" is this 1 question. Signing out asks 0 times.

**T-650** (RUL-908)
- Given the rule: When something needed is missing, a touch on the button saves nothing: below the field stands what is missing, and everything typed stays. Only spaces count as empty; spaces before and after are dropped. A field takes no more letters than allowed: a name 30, the words of a task 120, "Anything else?" 500, a city 60. The cities are free words; the app does not check whether they exist or are different.
- When The last letters that are taken: the 30th of a name, the 120th of the words of a task, the 500th of "Anything else?", the 60th of a city. The 31st, the 121st, the 501st and the 61st are not. A name of 1 letter can be saved, one of 3 spaces cannot, because only spaces count as empty.
- Then The last letters that are taken: the 30th of a name, the 120th of the words of a task, the 500th of "Anything else?", the 60th of a city. The 31st, the 121st, the 501st and the 61st are not. A name of 1 letter can be saved, one of 3 spaces cannot, because only spaces count as empty.

**T-651** (RUL-918)
- Given the rule: What the messages say: the reminder names the task and its date. The one about late tasks names the task, says "Either of you can do it." and is the same for both, without the name of the one who has it. The one about a change says what has changed and who did it; for a task given back that nobody has now also "It needs a name again." With more than 3 tasks, 3 are named and then "and 4 more". Reminder and late tasks are always two separate messages.
- When 7 tasks have become late on the same day. The message names 3 of them and then says "and 4 more". With 3 tasks all three are named and nothing follows.
- Then the result is 4

**T-652** (RUL-919)
- Given the rule: For each date of a task there is 1 reminder, to whoever has the task at that moment. When the task changes hands afterwards, no second one comes. When the date changes, by hand or because moving day changed, the reminder comes 2 days before the new date, also when one had already come for the old date.
- When The reminder for 14 May came on 12 May. On 13 May a parent gives the task the date 20 May. A new reminder comes on 18 May at 9 o'clock.
- Then the result is 18
