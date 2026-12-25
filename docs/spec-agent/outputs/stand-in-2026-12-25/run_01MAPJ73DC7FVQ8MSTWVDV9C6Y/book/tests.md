# Tests

## SCR-001 Bread for tomorrow

**T-001** (SCR-001.t1, RUL-901, RUL-905)
- Given Fresh phone, nobody signed in, 12 breads.
- When First opening.
- Then 12 names and prices, no question, no permission asked, all numbers 0.

**T-002** (SCR-001.t2, RUL-061, RUL-927)
- Given Rye loaf 4.20, roll 0.90, pounds.
- When Plus twice at Rye loaf, 4 times at the roll.
- Then “Pieces: 6”, “£12.00”, server not asked.

**T-003** (SCR-001.t3, RUL-055, RUL-006)
- Given Most 20 for Rye loaf.
- When 15 ordered; other run 14.
- Then “Only 5 left”; other run no number.

**T-004** (SCR-001.t4, RUL-036, RUL-055)
- Given 3 free, no order.
- When Plus 4 times.
- Then 3, and “Only 3 left for Saturday, and you have them. …” with the phone number.

**T-005** (SCR-001.t5, RUL-007, RUL-051)
- Given 20 of 20 ordered, 2 of them own.
- When Minus once, Plus twice.
- Then 1, 2, 2: “No more of Rye loaf can be had for Saturday. You keep the 2 you ordered.”

**T-006** (SCR-001.t6, RUL-001, RUL-003, RUL-031, RUL-050)
- Given Friday 7:59:59 pm; 3 Rye loaf (daily, 4.20) and 1 Seed loaf (Saturday only) chosen.
- When 8:00:00 pm.
- Then “Bread for Sunday”, Rye loaf 3, “Seed loaf is not baked on Sunday. You had chosen 1.”, 3 pieces, 12.60.

**T-007** (SCR-001.t7, RUL-003, RUL-019)
- Given Friday, Sunday closed.
- When 8 pm.
- Then “Bread for Monday”, “Closed from Sunday until Monday”, “You can order until Sunday, 8 in the evening.”

**T-008** (SCR-001.t8, RUL-072, RUL-052)
- Given Monday 8:40 pm: the owner sets Wednesday to closed; one order of 2 for it.
- When Its customer touches Change order; somebody else opens the app.
- Then “Bread for Wednesday”, 0 to 2 possible, others “Nothing new for Wednesday”. The other sees Thursday.

**T-009** (SCR-001.t9, RUL-039)
- Given Order of 2 for Saturday, changed to 3, not sent.
- When Friday 8 pm.
- Then SCR-007 with 2 and the sentence. Back: “Bread for Sunday”, all 0.

**T-010** (SCR-001.t10, RUL-005)
- Given Order of 2 for Saturday.
- When Order for Saturday touched at once; then Plus, touched again.
- Then First: “You have already ordered these breads for Saturday. …” Then SCR-003 with 3; still 1 order.

**T-011** (SCR-001.t11, RUL-038, RUL-039)
- Given Order of 2 and 4, all taken away.
- When Order for Saturday, No, keep the order.
- Then 2 and 4 again, still “Bread for Saturday”, nothing sent.

**T-012** (SCR-001.t17, RUL-908)
- Given Loaded at 3:12 pm, internet gone, 1 chosen.
- When Plus; internet back 20 minutes later.
- Then 2, “This was loaded today at 3:12 pm.” Then the line goes, 2 stays, nothing sent.

**T-013** (SCR-001.t20, RUL-074)
- Given Phone shows 9:30 pm, bakery 7:30 pm, Friday.
- When Opening.
- Then “Bread for Saturday”, “until today”.

**T-014** (SCR-001.t21, RUL-917, RUL-050)
- Given Tuesday, 12 January 2027; Seed loaf Saturday only, 16 January closed.
- When Plus at Seed loaf.
- Then “Seed loaf is not baked on Wednesday. The next time is Saturday, 23 January.”

**T-015** (SCR-001.t22, RUL-930, RUL-908)
- Given 2 chosen at 4.20.
- When The price becomes 4.50.
- Then Total 9.00 within 10 seconds; chosen_breads still holds 4.20, SCR-003 names the change.

**T-016** (SCR-001.t23, RUL-017)
- Given Order of 2 sent at 4.20, now 4.50.
- When Opening, then Plus.
- Then £8.40 with prices_since_order; then £13.50.

**T-017** (SCR-001.t24, RUL-005)
- Given 3 chosen signed out; the number has an order of 1.
- When Back from SCR-003, Minus 3 times.
- Then 3, then 1 with “Your order for Saturday stands here again.”

**T-018** (SCR-001.t25, RUL-039)
- Given A change from 2 to 3.
- When 9 minutes out of sight; other run 11.
- Then 3; other run 2 and “Your change was not sent. …”

**T-019** (SCR-001.t27, RUL-069)
- Given Friday noon, Saturday closed, 2 chosen for Monday.
- When Saturday is opened again.
- Then “Bread for Saturday”, “These are now the breads for Saturday.”, 2 chosen, old order stays Cancelled.

**T-020** (SCR-001.t28, RUL-053)
- Given 2 Rye loaf, 1 sliced.
- When Minus.
- Then The sliced one is left.

**T-021** (SCR-001.t30, RUL-016, RUL-019)
- Given Order of 2 Rye loaf and 4 rolls, loaded 3:00:00 pm, all taken away. Rye loaf is struck at 3:00:04; second run: at 2:50; third: the day is closed at 3:00:04.
- When cancel_yes at 3:00:06, before the next loading.
- Then SCR-007 with 4 rolls, “… It is not cancelled.” Second run: cancelled. Third: Cancelled by the bakery, “… This is how it stands now.”

**T-022** (SCR-001.t31, RUL-063)
- Given Order of 2, changed to 3, not sent.
- When The number signs in elsewhere; other run: Sign out.
- Then Within 10 seconds “Your number is now signed in on another phone.” once, all 0, sign_in there, no word about the order. Other run: the same without the sentence.

**T-023** (SCR-001.t32, RUL-039)
- Given Change from 2 to 4 sent, no answer.
- When 11 minutes out of sight; other run: app closed.
- Then getSending is asked first. Arrived: SCR-007 with 4. Not arrived: 2, “Your change was not sent. …”

**T-024** (SCR-001.t33, RUL-005, RUL-016)
- Given No internet; orders_copy holds 2 Rye loaf for Saturday, loaded 3:00 pm; the bakery strikes 1 at 3:05.
- When Plus at 3:06; internet back at 3:10.
- Then order_change with 3, started_at 3:00, chosen_breads empty. Then SCR-007 with 1, “… Your new numbers were not sent.”

**T-025** (SCR-001.t34, RUL-001)
- Given No internet, order of 2 for Saturday, unchanged.
- When Friday 8 pm; then Plus.
- Then “Bread for the next morning”, all 0, My order stays closed. Then 1 in chosen_breads, order_change empty.

**T-026** (SCR-001.t35, RUL-001, RUL-040)
- Given Cancelled at 7:59:58 pm, arrives 8:00:00.
- When The answer comes.
- Then SCR-007, Being baked, “Ordering for Saturday has just closed. Your order stays as it was.”

**T-027** (SCR-001.t36, RUL-007)
- Given cancel_yes at 3:00:00 pm, answer lost; it had arrived, other run not.
- When App closed, opened again with internet at 3:00:05.
- Then “We cannot see yet …” until getMyOrder is asked at 3:00:10. Then SCR-007 with Cancelled; other run “Your order was not cancelled. …” Never sent twice.

**T-028** (SCR-001.t37, RUL-007)
- Given Cancelled on SCR-007 at 3:00:00 pm, no answer, no internet; other run: by cancel_yes here.
- When Plus here at 3:02; other run: “Add to my order” on SCR-002.
- Then Nothing added, “We cannot see yet whether your order is cancelled. …”

## SCR-002 One bread

**T-029** (SCR-002.t1, RUL-037)
- Given Nobody signed in, more than 5 free for Saturday.
- When Add touched twice quickly.
- Then SCR-001 with 1, whole. Nothing sent.

**T-030** (SCR-002.t3, RUL-055)
- Given 14 of 20 ordered, then 1 more.
- When The bread is open.
- Then First no number; within 10 seconds “5 left for Saturday.”

**T-031** (SCR-002.t5, RUL-050, RUL-917)
- Given Baked Tuesday and Thursday; morning Saturday; Tuesday closed.
- When Opened.
- Then “Not baked on Saturday. The next time is Thursday.”

**T-032** (SCR-002.t6, RUL-003, RUL-031)
- Given Friday 19:59, 1 chosen, phone clock 5 minutes slow.
- When 20:00 at the bakery.
- Then “Ordering for Saturday closed at 8 in the evening. This is how it stands for Sunday.” 1 still chosen, Add counts for Sunday.

**T-033** (SCR-002.t7, RUL-007, RUL-039, RUL-051)
- Given 2 in the sent order, change down to 1; now sold out, or Saturday taken from the bread.
- When Add twice.
- Then First 2; then grey: “You already have all 2 that you can have for Saturday.”

**T-034** (SCR-002.t10, RUL-066)
- Given No word on allergies, “rye, milk” in the contents.
- When Opened.
- Then The sentence “Please ask”; nothing from the contents.

**T-035** (SCR-002.t11, RUL-005, RUL-039)
- Given Sent: 2 of A at 4.20, 1 of B. A costs 4.50 today.
- When Add on C.
- Then order_change: 2 A at 4.50, 1 B, 1 C; chosen_breads empty; at the bakery still 2 A, 1 B.

**T-036** (SCR-002.t12, RUL-031, RUL-039)
- Given Sent 2, change to 4 not sent.
- When 20:00; or back after 11 minutes.
- Then “Your change was not sent.” here; 2 are ordered.

**T-037** (SCR-002.t13, RUL-005)
- Given Send order touched, answer lost.
- When Add; the server says no; or yes.
- Then Nothing added; “Your order did not arrive. Nothing is ordered yet.”, all still chosen; or SCR-007 without a sentence, nothing chosen.

**T-038** (SCR-002.t14, RUL-067)
- Given Change of 2 rye, 1 spelt; or nothing chosen.
- When Spelt is open and removed.
- Then SCR-001, one sentence: “The bakery no longer has Spelt bread. It was taken out of your breads.”, still 2 rye; or “The bakery no longer has this bread.”

## SCR-003 Check my order

**T-039** (SCR-003.t1, RUL-061, RUL-057)
- Given Friday 18:00, 2 rye loaves at 4.20 and 4 rolls at 0.90 for Saturday.
- When Send order.
- Then It showed “Total 12.00”. One order, SCR-007; back leads to SCR-008.

**T-040** (SCR-003.t2, RUL-001, RUL-040, RUL-003)
- Given Touched Friday 19:59:58; arrives 19:59:59, another time 20:00:00.
- When The answer comes.
- Then First: ordered. Second: nothing ordered, the question about Sunday.

**T-041** (SCR-003.t3, RUL-007, RUL-037)
- Given The same 12.00; 1 rye loaf is left.
- When Send order.
- Then Nothing taken, no rolls either. “Rye loaf: you chose 2, only 1 left. Nothing is ordered yet.”, total 7.80; ordered only by another touch.

**T-042** (SCR-003.t4, RUL-053)
- Given Rye loaf, one sliced, one whole; 1 is left.
- When Send order, twice.
- Then The order has 1 sliced rye loaf.

**T-043** (SCR-003.t5, RUL-017)
- Given The same 12.00; the owner raises rye loaf to 4.50.
- When Send order.
- Then Nothing taken. “Now 4.50, before 4.20.”, total 12.60.

**T-044** (SCR-003.t6, RUL-005)
- Given The order arrives, the answer is lost.
- When 10 seconds pass.
- Then getSending says yes, SCR-007 opens; one order, never “Nothing is ordered”.

**T-045** (SCR-003.t8, RUL-001, RUL-005)
- Given Order arrives at 19:59:57, no internet until 20:03.
- When It becomes 20:00.
- Then No question about Sunday. “We cannot see yet whether your order arrived. …”; at 20:03 SCR-007 opens.

**T-046** (SCR-003.t10, RUL-005)
- Given 3 rolls at 0.90 chosen, not signed in; the number has 2 rye loaves for Saturday, 8.40.
- When Sign in, Send order.
- Then “New total 2.70”, “Old total 8.40”, both lists. Then one order: 3 rolls. Going back instead keeps the 2 rye loaves.

**T-047** (SCR-003.t11, RUL-005, RUL-039)
- Given A change from 2 to 3 rye loaves at 4.20.
- When Send order; another run: not touched until 20:00.
- Then “Old total 8.40”, “New total 12.60”; one order with 3. Other run: SCR-007 with 2, no question about Sunday.

**T-048** (SCR-003.t12, RUL-031, RUL-050)
- Given Signing in from here takes from 19:58 to 20:03; 2 rye loaves, one sliced, 4 rolls; no rolls on Sundays.
- When “Yes, for Sunday”.
- Then Before: the question. After: “For Sunday morning”, one loaf still sliced, “Roll: not baked for Sunday.”, total 8.40, nothing ordered.

**T-049** (SCR-003.t13, RUL-007, RUL-051)
- Given The order has 2 rye loaves, then none is free. The change adds 1 roll; another run a third rye loaf.
- When Send order.
- Then First: taken. Second: “Rye loaf: only 2 of your 3 are left. …”

**T-050** (SCR-003.t14, RUL-016, RUL-039)
- Given The change has 1 rye loaf and 4 rolls; the owner takes rye loaf off.
- When Send order.
- Then Not taken; SCR-007 with rye loaf crossed out and the old rolls.

**T-051** (SCR-003.t15, RUL-031, RUL-039)
- Given A change here, other breads chosen for another morning.
- When Out of sight for 9 minutes; another run 11.
- Then 9: all as before. 11: SCR-001 says “Your change was not sent. …”; the other breads do not appear here.

**T-052** (SCR-003.t19, RUL-074)
- Given The phone is 20 minutes fast; at the bakery it is 19:45.
- When Send order.
- Then Ordered for Saturday.

**T-053** (SCR-003.t20, RUL-057)
- Given New customer, 3 rolls chosen.
- When Save name opens SCR-003.
- Then “Nothing is ordered yet. Please touch Send order.” No order exists.

**T-054** (SCR-003.t21, RUL-005)
- Given App closed after Send order; the number has an earlier order, another run none.
- When getSending says no.
- Then After checkOrder “Your change did not arrive. …”; other run “Your order did not arrive. …” Next touch: same send_key.

**T-055** (SCR-003.t22, RUL-030)
- Given The number signs in on another phone during a change.
- When The app comes to the front.
- Then SCR-001 says so, nothing about the bakery.

**T-056** (SCR-003.t23, RUL-039, RUL-040)
- Given A change from 2 to 3 rye loaves for Saturday, touched Friday 19:59; app closed at once, opened 20:05.
- When getSending answers, asked with the same send_key.
- Then Arrived: SCR-007 with 3, no sentence. Not arrived: SCR-007 with 2 and “Ordering for Saturday has just closed. Your order stays as it was.”

## SCR-004 My phone number

**T-057** (SCR-004.t1, RUL-028, RUL-906)
- Given +44 in front.
- When 07700 900123, Send code at 10:00:00.
- Then requestCode gets +447700900123, SCR-005 opens, next_code_at 10:01:00, nobody signed in or stored.

**T-058** (SCR-004.t2)
- Given +44 in front.
- When Pasted: “+44 (0) 7700 900-123”; “0044 7700 900123”.
- Then Both: +447700900123.

**T-059** (SCR-004.t3)
- Given +44 and 07700 9; +49 and 14 digits (16 in all); no country and 7700 900123.
- When Send code.
- Then Too short; too long (15 pass); country missing. Nothing sent, all stays.

**T-060** (SCR-004.t4, RUL-028)
- Given Code at 10:00:00, back from SCR-005.
- When Send code at 10:00:59; at 10:01:00.
- Then No message, 1 second left, first code counts; new message, only its code counts.

**T-061** (SCR-004.t5, RUL-027, RUL-028)
- Given Codes at 10:00, 10:05, 10:10, 10:15, 10:20.
- When Send code at 10:25, 10:28 and 10:31.
- Then Never a message. First two: SCR-005, the code of 10:20 works until 10:30. 10:31: “today from 11:00”; at 11:00 it works by itself.

**T-062** (SCR-004.t6, RUL-028, RUL-931)
- Given Send code at 10:00:00, answer lost; the message went out, or never did.
- When Send code again at 10:00:30.
- Then From 10:00:10 the sentence of answer_lost, nothing sent by itself. Then one message in all; 30 or 60 seconds left.

**T-063** (SCR-004.t7, RUL-035)
- Given change_number, own number +447700900123.
- When Types 07700 900123; then 07700 900456, Send code, closes the app.
- Then “This is already your number. Please type the new one.”; the old number still signs in.

**T-064** (SCR-004.t8, RUL-029, RUL-035)
- Given change_number, 5 wrong codes on SCR-005, back here.
- When Send code, right code.
- Then Same person, new number; nobody new.

**T-065** (SCR-004.t9, RUL-022)
- Given Signed-in customer with a sent order is added as helper.
- When Any touch.
- Then Here with the sentence, then SCR-014; the order still stands on the list.

**T-066** (SCR-004.t10, RUL-070)
- Given Access added 3 months ago, taken away yesterday, never used.
- When Old link, number, code.
- Then A customer; no list, no SCR-030.

**T-067** (SCR-004.t11, RUL-031)
- Given 3 loaves chosen, Send code 7:58 in the evening, right code 8:03.
- When SCR-003 opens.
- Then 3 still chosen, nothing ordered.

**T-068** (SCR-004.t12, RUL-027)
- Given Phone clock 20 minutes fast, code at 10:00:00, app closed.
- When Sign in again at 10:04; at 10:12.
- Then SCR-005, no message; here with the number.

**T-069** (SCR-004.t13)
- Given Phone set to the United States.
- When Picks Canada, types 10 digits, Send code, back.
- Then “+1 Canada” all the time.

**T-070** (SCR-004.t14, RUL-028)
- Given No details saved, phone in London, summer; sixth code asked for at 10:20, wait 40 minutes.
- When Reads the sentence.
- Then “today from 11:00”, as on the wall.

## SCR-005 Type the code

**T-071** (SCR-005.t1, RUL-027, RUL-031)
- Given New customer, 3 loaves chosen, code 048 213.
- When Pastes the whole message, Confirm.
- Then verifyCode gets 048213; SCR-006, 3 loaves chosen.

**T-072** (SCR-005.t2, RUL-022)
- Given Access taken away while signed out.
- When Right code; again a week later.
- Then SCR-030; SCR-008.

**T-073** (SCR-005.t3, RUL-027, RUL-906)
- Given Code at 10:00:00.
- When Confirm 10:09:59; 10:10:00.
- Then In; too old, not in.

**T-074** (SCR-005.t4, RUL-028, RUL-029)
- Given Code at 10:00:00, wrong 4 times; 5 times by 10:00:40.
- When Right code; Send a new code 10:00:59, 10:01:00.
- Then After 4 in, after 5 not. 10:00:59 grey, 10:01:00 new code, 5 tries.

**T-075** (SCR-005.t5, RUL-027, RUL-028)
- Given Codes at 10:00, 10:05, 10:10, 10:15, 10:20.
- When Send a new code 10:25.
- Then None goes; “today from 11:00”. The code of 10:20 works until 10:30.

**T-076** (SCR-005.t6, RUL-027)
- Given Codes at 10:00 and 10:02.
- When At 10:03 the first, then the second.
- Then “Please look for a newer message”; in, without a third.

**T-077** (SCR-005.t7, RUL-931)
- Given Right code 10:03:00, server signs in, answer lost.
- When Connection back 10:04.
- Then Sentence from 10:03:10; 10:04 asked by itself, right screen.

**T-078** (SCR-005.t8, RUL-027)
- Given Code of 10:00, Send a new code 10:08, message comes, answer lost.
- When New code at 10:12.
- Then In: the phone does not call it too old.

**T-079** (SCR-005.t9, RUL-022, RUL-035)
- Given Changes to a helper's number, Anna typed on SCR-010.
- When Right code.
- Then Taken, not whose. Old number signs in; SCR-004 in change_number, Anna kept.

**T-080** (SCR-005.t10, RUL-062)
- Given Account goes 12 noon Saturday.
- When Confirm 11:59; 12:00.
- Then Name and order there; SCR-006, no orders.

**T-081** (SCR-005.t11, RUL-027)
- Given Pasted: “Counts 10 minutes: 048 213”; “12345”.
- When Confirm.
- Then 048213; nothing filled in.

**T-082** (SCR-005.t12, RUL-030)
- Given Signed in, app closed overnight, or signed out and in again.
- When refreshSession, verifyCode.
- Then The same signed_in_phone each time.

## SCR-006 Name on the bag

**T-083** (SCR-006.t1, RUL-031)
- Given New customer, 3 loaves chosen.
- When Anna, Save name.
- Then SCR-003 with the 3 loaves; me.name Anna, me.id filled. Back: SCR-001.

**T-084** (SCR-006.t2)
- Given New customer, nothing chosen.
- When Save name.
- Then SCR-001; back leaves the app.

**T-085** (SCR-006.t3, RUL-905)
- Given Owner's first sign-in; 2 loaves were chosen before.
- When Marie, Save name.
- Then “What is your name?”, nowhere bag or “Only the bakery sees this name.”; SCR-014, no bread chosen.

**T-086** (SCR-006.t4, RUL-033, RUL-907)
- Given “ Al ”; “ A ”.
- When Save name.
- Then Al is saved; “This name is too short. It needs at least 2 letters.”

**T-087** (SCR-006.t5, RUL-033, RUL-907)
- Given 40 characters, one with an accent; 41.
- When Save name.
- Then All 40 in me.name; 41: nothing sent, all still there, too long.

**T-088** (SCR-006.t6, RUL-907)
- Given “Anna-Maria O'Neil”; “Anna 2”.
- When Save name.
- Then Saved exactly so, 17; nothing sent, “Please use only letters, spaces, hyphens, dots and apostrophes.”

**T-089** (SCR-006.t7, RUL-025)
- Given A customer Anna Berg exists.
- When Another saves Anna Berg.
- Then Saved; no word about the other.

**T-090** (SCR-006.t8, RUL-931)
- Given Save name 10:00:00, name kept at the server, answer lost.
- When Connection back 10:05.
- Then From 10:00:10 the sentence of answer_lost; 10:05 getMe finds it, SCR-003 opens. One person.

**T-091** (SCR-006.t9, RUL-931)
- Given The same, but it never reached the server.
- When Connection back 10:05.
- Then “Your name has not been saved yet. Please touch “Save name” again.”; name still there, not sent by itself.

**T-092** (SCR-006.t10, RUL-905, RUL-031)
- Given 3 loaves chosen, Ann typed, not saved.
- When App closed, opened next day without internet.
- Then This screen first, name empty, 3 loaves chosen, signed in.

**T-093** (SCR-006.t11, RUL-031)
- Given Signed in with the wrong one of two numbers, +447700900456; 3 loaves chosen.
- When Goes back, with and without internet.
- Then SCR-004 at once, only the country there, nobody signed in, 3 loaves chosen, no person for this number. Right number: SCR-003, no question for a name.

**T-094** (SCR-006.t12, RUL-030)
- Given No name yet; the number signs in on another phone.
- When Save name here.
- Then Not saved; SCR-001 says it once.

**T-095** (SCR-006.t13, RUL-905)
- Given Signed in, no name saved.
- When A link to a bread is opened.
- Then This screen, no bottom row; after Save name SCR-001.

**T-096** (SCR-006.t14, RUL-031)
- Given me.name is Anna, the server has no name; 3 loaves chosen.
- When Send order.
- Then This screen stays, not back and forth; Anna saved, SCR-003 with the 3 loaves, nothing ordered yet.

## SCR-007 My order

**T-097** (SCR-007.t1, RUL-060, RUL-061, RUL-919, RUL-927, RUL-057, RUL-008)
- Given First order from this phone, Friday 15:00, for Saturday: 2 rye loaves at 4.20, 1 sliced; 4 rolls at 0.90.
- When SCR-003 opens it.
- Then “Ordered for Saturday morning”, 1 sliced, 1 whole, 8.40; rolls 3.60 without sliced or whole; “Total 12.00”. The phone asks 2 seconds later; after the second order never.

**T-098** (SCR-007.t2, RUL-016, RUL-913, RUL-043)
- Given The same order, being baked, open.
- When 1 rye loaf is struck at 06:30:00.
- Then By 06:30:10: “Sorry, Rye loaf is missing from your order.”, 1 sliced left, total 7.80. Both struck: “Sorry, Rye loaf: 2 are missing.”, 3.60.

**T-099** (SCR-007.t3, RUL-016)
- Given The only loaf is struck on Friday at 16:00, or on Saturday at 05:00.
- When The message is touched.
- Then Friday: “Nothing is left …” with Order bread. Saturday: “Your bread failed. Please do not come.” without. No total.

**T-100** (SCR-007.t4, RUL-001, RUL-004, RUL-074)
- Given Open on Friday, order for Saturday.
- When 19:59:59 becomes 20:00:00.
- Then Both buttons turn grey untouched; “Your bread is being baked.”; a touch says that ordering closed.

**T-101** (SCR-007.t5, RUL-040)
- Given Yes to cancelling is touched at 19:59:58.
- When It arrives at 19:59:59, or at 20:00:00.
- Then “Cancelled by you. You pay nothing.”, or ordering_closed and the order stays.

**T-102** (SCR-007.t6, RUL-007, RUL-004)
- Given An order holds the last 2 rye loaves; sold out for everybody else.
- When Cancel order, no; again, yes.
- Then After no all is as before. After yes it is cancelled without a total, Order bread is there, another customer can have 2, and nobody gets a message.

**T-103** (SCR-007.t7, RUL-909, RUL-016)
- Given The only bread is taken off at 16:00:00.
- When Yes to cancelling at 16:00:03.
- Then changed_meanwhile: “Nothing is left of your order, so there is nothing to cancel. You pay nothing.”, failed, Order bread.

**T-104** (SCR-007.t9, RUL-019, RUL-069)
- Given The owner closes Saturday 1 second before the cancellation arrives.
- When The answer comes.
- Then “Cancelled. The bakery is closed on Saturday, you pay nothing.”, no error. Opened again at 15:00: “Cancelled by the bakery. …” with Order bread; at 21:00 without.

**T-105** (SCR-007.t10, RUL-010, RUL-074)
- Given Ready from 7; second run without an hour.
- When Saturday 00:00:00.
- Then “Collect today, until 12 noon”, “Your bread waits from 7 until 12 noon.”; second run “… in the morning, until 12 noon.”

**T-106** (SCR-007.t11, RUL-010, RUL-011)
- Given The bakery closes at 11 on Saturday.
- When 10:59, 11:20, 12:00, and Collected at 14:00.
- Then “Collect today, until 11”; “The bakery closed at 11 today. …”; “Not collected. …” without a total; “Collected” with it.

**T-107** (SCR-007.t12, RUL-913, RUL-074)
- Given Loaded on Friday at 18:40, no internet since.
- When Opened on Saturday at 08:00 and 12:30.
- Then 08:00: “Collect today …” and “on Friday at 18:40”. 12:30: “Your order was for Saturday, until 12 noon. …”

**T-108** (SCR-007.t13, RUL-039, RUL-043)
- Given server_time 15:59:58 shows 2 loaves; 1 is struck at 16:00:00.
- When Change order at 16:00:02, or after the next answer.
- Then started_at is 15:59:58, so the server refuses the change; or it starts with 1 loaf.

**T-109** (SCR-007.t14, RUL-039)
- Given 4 rolls were set to 6 on SCR-001, not sent.
- When Back here; the app out of sight for 9 minutes, or 11.
- Then 4 rolls, old total, change_begun. 9: Change order opens with 6. 11: with 4.

**T-110** (SCR-007.t15, RUL-017, RUL-919)
- Given Sent at 4.20, sliced. Since then another price, money, name, and no slicing.
- When It is opened.
- Then Old name, “1 sliced”, 4.20, old money.

**T-111** (SCR-007.t16, RUL-017, RUL-074)
- Given Today is Friday, 18 December 2026. Collected orders for 12 December, 5 December and 27 December 2025; the bread of the last is removed.
- When Each is opened.
- Then “For Saturday morning”; “…, 5 December”; “…, 27 December 2025” with “The bakery no longer has this bread.”

**T-112** (SCR-007.t18, RUL-909, RUL-043)
- Given Collected was touched without internet at 08:00; the only rye loaf is reported failed at 08:05; the tick arrives at 08:20.
- When It is read at 08:10 and 08:21.
- Then 08:10: the loaf is missing. 08:21: “Collected”, nothing missing, the old total.

**T-113** (SCR-007.t19, RUL-913)
- Given The question about cancelling is open; the number signs in on another phone.
- When 10 seconds pass.
- Then SCR-001 says so once; the order is not cancelled.

**T-114** (SCR-007.t21, RUL-025, RUL-924)
- Given Anna's message; another customer, the helper, or nobody is signed in.
- When It is touched.
- Then SCR-008 with “This order cannot be shown.”; SCR-014; SCR-004.

**T-115** (SCR-007.t24, RUL-914, RUL-915)
- Given Cannot call; or no number saved.
- When Call the bakery.
- Then Number in large figures; or grey with its sentence.

**T-116** (SCR-007.t25, RUL-026)
- Given Largest letters, a name of 40 characters.
- When Cancel order.
- Then Nothing cut off; text at least 18, buttons 48 points.

**T-117** (SCR-007.t26, RUL-039, RUL-931)
- Given 4 rolls set to 6, Send order touched at 17:00, no answer, back here.
- When Internet at 17:03; getSending says yes, or no.
- Then Before: “We cannot see yet whether your change arrived. …”, Change order grey. Yes: 6 rolls, order_change empty. No: “Your change did not arrive. …”, 4 rolls, Change order opens with 6.

**T-118** (SCR-007.t27, RUL-909, RUL-931)
- Given Yes to cancelling at 17:00, no answer; back. In a second run the app is closed.
- When Opened again at 17:05 without internet.
- Then “We cannot see yet whether your order is cancelled.”, “For Saturday morning”; neither “Ordered …” nor “… has arrived …”.

**T-119** (SCR-007.t28, RUL-016, RUL-913)
- Given Failed on Friday at 16:00, loaded only by My orders, no internet.
- When Opened at 17:00 and at 20:30.
- Then 17:00: “Nothing is left of your order. Whether you can still order …”, no Order bread. 20:30: “Your bread failed. Please do not come.”

**T-120** (SCR-007.t30, RUL-060)
- Given First order from this phone; the screen reader needs 7 seconds to the end of has_arrived.
- When The order stands there.
- Then The question about messages comes after 7 seconds, not after 2.

**T-121** (SCR-007.t31, RUL-011, RUL-913)
- Given Two orders wait on Saturday; one is ticked off at 11:59:59.
- When 12:00:00, both open.
- Then By 12:00:10: “Collected” with its total; “Not collected. The bread may have been sold. You owe nothing.” and “If you still want your bread today, please call the bakery first.”

**T-122** (SCR-007.t32, RUL-005, RUL-017, RUL-061)
- Given 2 rye loaves at 4.20, 4 rolls at 0.90; the rolls were changed to 6 and the change was taken.
- When SCR-003 opens it.
- Then Never 4 rolls or 12.00: empty places, then 6 rolls, “Total 13.80”, “Your order has arrived at the bakery.”

**T-123** (SCR-007.t33, RUL-040, RUL-039)
- Given A change is sent at 19:59:58 and arrives at 20:00:00.
- When SCR-003 opens it.
- Then “Ordering for Saturday has just closed. Your order stays as it was.”, the old numbers, “Your bread is being baked.”; the sentence is gone at the next opening.

**T-124** (SCR-007.t35, RUL-019, RUL-913)
- Given The question about cancelling is open; the owner closes Saturday.
- When The next answer comes.
- Then The question is gone, no cancellation is sent: “Cancelled. The bakery is closed on Saturday, you pay nothing.”

**T-125** (SCR-007.t36, RUL-040, RUL-914)
- Given No internet, Friday 19:00, order loaded at 18:40.
- When Cancel order, then Call the bakery.
- Then “There is no internet. Your order still counts. You can cancel it when the internet is back, until today, 8 in the evening.” The phone opens with the number; no call has started.

**T-126** (SCR-007.t37, RUL-004)
- Given Yes, cancel the order was touched on SCR-001 and taken.
- When It opens this screen.
- Then “Cancelled by you. You pay nothing.” from the first moment, never “Ordered …”; back leads to SCR-001.

**T-127** (SCR-007.t38, RUL-060)
- Given New phone, asked_at empty; the order was sent from the old phone.
- When It is opened from My orders; then an order is sent from here.
- Then No question about messages at first; after the sent order it comes once.

**T-128** (SCR-007.t39, RUL-001, RUL-039, RUL-040)
- Given A change without an answer; 8 in the evening passes.
- When getSending says no at 20:01.
- Then Until 20:01 change_unknown, then “Ordering for Saturday has just closed. Your order stays as it was.”, order_change empty.

**T-129** (SCR-007.t40, RUL-016, RUL-052)
- Given The only bread baked for Saturday is taken off on Friday at 16:00; nothing else can be ordered.
- When It is opened at 16:05.
- Then can_order_again is no: “Your bread failed. Please do not come.”, no Order bread, although it is before 8.

**T-130** (SCR-007.t41, RUL-909, RUL-016)
- Given Answer of 16:00:00: 2 rye loaves, 4 rolls. Both rye loaves are struck at 16:00:03.
- When Yes to cancelling at 16:00:05; again after the next answer.
- Then seen_at 16:00:00: nothing is cancelled, “The bakery has changed your order for Saturday in the meantime. It is not cancelled.”, “Sorry, Rye loaf: 2 are missing.”, total 3.60. Again: cancelled.

**T-131** (SCR-007.t42, RUL-909)
- Given Yes to cancelling at 17:00:00, back, opened again at 17:00:04; no answer of cancelOrder.
- When 17:00:10.
- Then From 17:00:04 “We cannot see yet whether your order is cancelled.” getMyOrder is asked first at 17:00:10; ordered: “Your order was not cancelled. It still counts.”

**T-132** (SCR-007.t43, RUL-039, RUL-931)
- Given 4 rolls set to 6, not sent; then yes to cancelling, no answer; the app is closed.
- When Opened after 11 minutes; then getMyOrder says ordered.
- Then First cancel_unknown, order_change still there. Then “Your order was not cancelled. It still counts.”; Change order opens with 4.

**T-133** (SCR-007.t44, RUL-913)
- Given Sunday, no internet; an order last loaded as collected.
- When It is opened.
- Then “Collected” with its total.

**T-134** (SCR-007.t45, RUL-913)
- Given Sunday, no internet. Saturday's order was last loaded as being_baked.
- When It is opened.
- Then “Your order was for Saturday, until 12 noon. …”

## FLW-001 The owner sets up the bakery

## FLW-002 The first order

**T-135** (FLW-002.d1)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then My order reads Ordered, with the morning and the total.

**T-136** (FLW-002.d2)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then The Baking list for this morning counts the breads of this order within 10 seconds, the sliced loaf among the sliced ones.

**T-137** (FLW-002.d3)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then There is exactly 1 order of this customer for this morning, also when Send order was touched twice or its first answer was lost.

**T-138** (FLW-002.d4)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then On My order exactly the loaf that was set to sliced says sliced, and all others are whole.

**T-139** (FLW-002.d5)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then The total on My order is the number of each bread times the price seen on Check my order, added up, and nothing else.

**T-140** (FLW-002.d6)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then The person is signed in on this phone with number and name, and this name stands on the order.

**T-141** (FLW-002.d7)
- Given Somebody wants bread for the next morning and opens the app for the first time, at home on the day before, perhaps shortly before 8 in the evening. Nobody is signed in on this phone: me, chosen_breads and order_change are empty. The app asks nothing and opens on Bread for tomorrow with breads and prices.
- When the path is walked: SCR-001 SCR-001.open_bread; SCR-002 SCR-002.add_to_my_order; SCR-001 SCR-001.plus; SCR-001 SCR-001.order_for_day; SCR-003 Finds each loaf by itself, whole until somebody chooses otherwise, and sets one to Sliced. sliced_count of this bread goes up by 1, the drawing of this loaf changes, and all other loaves stay whole.; SCR-003 SCR-003.sign_in_to_order; SCR-004 Reads why the number is wanted, touches the field and types the phone number. The country already stands in front and can be changed.; SCR-004 SCR-004.send_code; SCR-005 Opens the text message, reads the 6 digits, comes back to the app and types them. The app may be out of sight meanwhile; this screen stays as it was.; SCR-005 SCR-005.confirm_sign_in; SCR-006 Types the name that will stand on the bag, 2 to 40 letters.; SCR-006 SCR-006.save_name; SCR-003 SCR-003.send_order; SCR-007 Reads Ordered, the morning, the breads with sliced and whole, the name on the bag and the total to pay at the counter. 2 seconds after the order stands there complete, the phone asks once whether messages may come; asked_at is written, and registerDevice reports the answer.
- Then chosen_breads is empty, and going back from My order leads to My orders.

**T-142** (FLW-002.b1)
- Given the path FLW-002 is being walked
- When the app is opened for the very first time and there is no internet
- Then Bread for tomorrow opens all the same and says that it needs the internet once. No bread and no price stands there. As soon as there is a connection the breads come by themselves, and they go on with step 1.

**T-143** (FLW-002.b2)
- Given the path FLW-002 is being walked
- When the bread they are reading about is sold out, taken off or not baked for this morning
- Then The sentence about the morning says so and names the next day on which one can have it, if there is one. Add to my order is grey. Going back leads to the list at the same place, with all chosen numbers, for another bread.

**T-144** (FLW-002.b3)
- Given the path FLW-002 is being walked
- When the owner removes the bread while they are reading about it
- Then Bread for tomorrow opens and says once on top “The bakery no longer has this bread.” The other breads and all numbers stand there, and they choose another one.

**T-145** (FLW-002.b4)
- Given the path FLW-002 is being walked
- When they want more pieces of a bread than are left
- Then When 5 or fewer are left, the bread says how many, and Plus goes no further than that number. When more than 5 are left, Plus does not stop on the phone, and Check my order names the number that can be had. All other breads can still be chosen.

**T-146** (FLW-002.b5)
- Given the path FLW-002 is being walked
- When Plus is touched at a bread that is not baked for this morning
- Then The number stays at none. The bread says that it cannot be had on this morning and names the next morning on which it is baked, if one is known. They choose another bread.

**T-147** (FLW-002.b6)
- Given the path FLW-002 is being walked
- When they change their mind before anything is sent
- Then Minus takes every number back to none, and chosen_breads is empty. With 0 pieces nothing can be sent. The bakery never knew of these breads, so nothing has to be cancelled; they simply leave the app.

**T-148** (FLW-002.b7)
- Given the path FLW-002 is being walked
- When 8 in the evening passes while they are still choosing on Bread for tomorrow
- Then The list loads at once and shows the next morning that can be ordered, with its prices and marks. All chosen numbers stay and nobody is asked. Order for {day} names the new day. A chosen bread that cannot be had on that morning is marked.

**T-149** (FLW-002.b8)
- Given the path FLW-002 is being walked
- When a chosen bread cannot be sliced, rolls for example
- Then At this bread stand only its number and its price, no choice and neither of the two words. If they chose only such breads, step 5 drops out and they go on with Sign in to order.

**T-150** (FLW-002.b9)
- Given the path FLW-002 is being walked
- When they have already signed in on this phone, with Sign in on Bread for tomorrow
- Then Check my order shows the name for the bag, and Send order stands in place of Sign in to order. Steps 6 to 12 are already done, and they go on with step 13.

**T-151** (FLW-002.b10)
- Given the path FLW-002 is being walked
- When they do not want to give their phone number and go back
- Then No question comes. Check my order stands there as before, each loaf sliced or whole as chosen. The typed number is gone and nothing was stored about them. Without signing in nothing can be sent; the breads stay chosen on this phone in case they come back to it.

**T-152** (FLW-002.b11)
- Given the path FLW-002 is being walked
- When the number belongs to another country than the one that stands in front
- Then They type the number with + or 00, and the country changes by itself, or they open the list of countries and find theirs with the first letters. Digits already typed stay.

**T-153** (FLW-002.b12)
- Given the path FLW-002 is being walked
- When the number is too short, too long or cannot be a phone number
- Then No code goes out. A sentence at the number says which of the three it is. The number stays, each digit can be changed, and Send code is touched again.

**T-154** (FLW-002.b13)
- Given the path FLW-002 is being walked
- When one digit is wrong, but the number exists and belongs to a stranger
- Then The code goes to the stranger, and nothing is stored about anybody. On Type the code the customer waits in vain. Going back shows the typed number; they correct the digit and touch Send code. It goes out at once, because the wait of 60 seconds counts for each number by itself.

**T-155** (FLW-002.b14)
- Given the path FLW-002 is being walked
- When there is no internet when they want to touch Send code
- Then Send code is grey and a line says that there is no internet. The typed number stays. When the connection is back, Send code works again. No code goes out by itself; they touch it.

**T-156** (FLW-002.b15)
- Given the path FLW-002 is being walked
- When they touch Send code twice
- Then One message goes out. The second touch within 60 seconds only brings the rest of the wait, and the code already sent counts. Type the code opens once.

**T-157** (FLW-002.b16)
- Given the path FLW-002 is being walked
- When the connection breaks after Send code and no answer comes
- Then My phone number stays, keeps the number and says that it is not known yet whether it has arrived. With internet they touch Send code again. If the first touch had arrived, no second message goes out and the code already on the phone counts; if not, the code goes out now. Then Type the code opens.

**T-158** (FLW-002.b17)
- Given the path FLW-002 is being walked
- When the code does not arrive
- Then 60 seconds after the last code Send a new code brings another one to the same number, and only the newest counts. Going back shows the typed number, so that it can be compared and corrected. The chosen breads stay.

**T-159** (FLW-002.b18)
- Given the path FLW-002 is being walked
- When 5 codes have gone to this number within 1 hour and they ask for a sixth
- Then No sixth message goes out. The screen says how long it takes until the next code can be sent. The breads stay chosen on this phone, also when the app is closed, and signing in goes on after the wait.

**T-160** (FLW-002.b19)
- Given the path FLW-002 is being walked
- When a digit of the code is typed wrong
- Then “This code is not right. Please compare it with the message.” The field is empty again and they type the code once more. The right code still works after 4 wrong tries.

**T-161** (FLW-002.b20)
- Given the path FLW-002 is being walked
- When the code is 10 minutes old or older, or it was typed wrong 5 times
- Then “This code is too old.” Even the right digits no longer help. Send a new code brings another one to the same number, which does not have to be typed again. The breads stay chosen.

**T-162** (FLW-002.b21)
- Given the path FLW-002 is being walked
- When two messages have come and they type the code from the older one
- Then “This code is too old.” They look for the newest message and type its code, or touch Send a new code. Nobody was signed in and nothing is lost.

**T-163** (FLW-002.b22)
- Given the path FLW-002 is being walked
- When the connection breaks after Confirm and no answer comes
- Then Type the code stays, keeps the digits and says that it is not known yet whether they arrived. As soon as there is internet the app asks the server with the same number and the same code. If the code is right, they are signed in, once and on this phone, and Name on the bag opens.

**T-164** (FLW-002.b23)
- Given the path FLW-002 is being walked
- When the number already belongs to a customer with a saved name, for example on a new phone
- Then No name is asked for; steps 11 and 12 drop out. Check my order opens with the breads chosen here and the saved name for the bag. The phone that was signed in with this number before is signed out.

**T-165** (FLW-002.b24)
- Given the path FLW-002 is being walked
- When this customer has already sent an order for the same morning from another phone
- Then Check my order shows the sent order and says that the breads chosen here would take its place. Send order replaces it, so that one order is left for this morning. Whoever goes back leaves the sent order as it is.

**T-166** (FLW-002.b25)
- Given the path FLW-002 is being walked
- When the number is that of a helper or of the owner
- Then Baking list opens; an owner without a name comes to Name on the bag first. The breads chosen on this phone are emptied and nothing is ordered, because this number opens the lists of the bakery and not the order.

**T-167** (FLW-002.b26)
- Given the path FLW-002 is being walked
- When they go back from Name on the bag without saving a name
- Then The number is signed out again and nothing of it is kept. My phone number opens with an empty field. The breads stay chosen. To go on they type the number again and get a new code.

**T-168** (FLW-002.b27)
- Given the path FLW-002 is being walked
- When the name has fewer than 2 letters, more than 40, or a sign that is not allowed
- Then With fewer than 2 letters Save name is grey, and a touch says that the name is too short. A name that is too long or holds a digit is not saved, and a sentence at the field says why. What was typed stays and can be changed.

**T-169** (FLW-002.b28)
- Given the path FLW-002 is being walked
- When the connection breaks after Save name and no answer comes
- Then Name on the bag stays, keeps the name and says that it is not known yet whether it was saved. As soon as there is internet the app asks by itself. If the name is there, Check my order opens. If not, the typed name still stands in the field and they touch Save name again.

**T-170** (FLW-002.b29)
- Given the path FLW-002 is being walked
- When a chosen bread is sold out while they sign in
- Then Back on Check my order the bread is marked as gone, and the total is lower. If only some of its loaves are gone, it says how many are left. The other breads keep their number and their choice of sliced or whole. They touch Send order for the rest, or go back to Bread for tomorrow for another bread.

**T-171** (FLW-002.b30)
- Given the path FLW-002 is being walked
- When every chosen bread is sold out when they come back from signing in
- Then Check my order stays open and names each bread that is gone. The total is 0.00 and Send order is grey. They go back to Bread for tomorrow, choose what is still there, and are already signed in for it.

**T-172** (FLW-002.b31)
- Given the path FLW-002 is being walked
- When 8 in the evening passes while they sign in, and they still want the breads
- Then Signing in goes on undisturbed. Check my order then says that ordering for this morning is closed and asks whether the breads are wanted for the next one that can be ordered. After “Yes, for {next_day}” the breads are checked for that morning, what cannot be had then is named with the new total, and they go on with Send order.

**T-173** (FLW-002.b32)
- Given the path FLW-002 is being walked
- When 8 in the evening passes while they sign in, and the next morning is of no use to them
- Then They answer the question on Check my order with “No”. chosen_breads is emptied and Bread for tomorrow opens with all numbers at none. Nothing is ordered. They stay signed in, so the next order needs neither code nor name.

**T-174** (FLW-002.b33)
- Given the path FLW-002 is being walked
- When they take Save name for the end of the order and put the phone away
- Then Check my order, which opens after Save name, says “Nothing is ordered yet. Please touch Send order.” until the order is sent. If they close the app all the same, nothing is ordered. At the next opening Bread for tomorrow shows the chosen numbers with the total, and Order for {day} leads back to Check my order, where Send order stands without another code.

**T-175** (FLW-002.b34)
- Given the path FLW-002 is being walked
- When there is no internet when they want to touch Send order
- Then Send order is grey. Breads, choices and total can be read, with the time they were loaded. When the connection is back the breads are checked by themselves and Send order works again. The order never goes out by itself.

**T-176** (FLW-002.b35)
- Given the path FLW-002 is being walked
- When there is internet, but the bakery does not answer the check within 10 seconds
- Then Everything stays readable with the time it was loaded, and Send order stays grey, because the phone cannot know whether an order for this morning already exists. Going back and touching Order for {day} asks again, and so does leaving the app and coming back. The breads stay chosen.

**T-177** (FLW-002.b36)
- Given the path FLW-002 is being walked
- When somebody else sends an order for the last loaf a moment before them
- Then Nothing of their order is taken, not even the other breads. Check my order names the bread and how many are left, such as “1 of your 2 is left”, and shows the new total. They touch Send order again for what is left, or go back for another bread.

**T-178** (FLW-002.b37)
- Given the path FLW-002 is being walked
- When the owner has changed the price of a chosen bread since they saw it
- Then Nothing is ordered at a price they have not seen. Check my order names the bread and its new price and shows the new total. They touch Send order again, or go back and change the numbers.

**T-179** (FLW-002.b38)
- Given the path FLW-002 is being walked
- When the loaf they set to sliced now comes only whole
- Then Nothing is ordered yet. Check my order says that this bread now comes only whole, and its choice is gone. They touch Send order again for a whole loaf, or go back and choose another bread.

**T-180** (FLW-002.b39)
- Given the path FLW-002 is being walked
- When Send order is touched at 19:59:58 and reaches the bakery at 20:00:00
- Then The order is not taken. Check my order says at once that ordering for this morning is closed and asks whether the breads are wanted for the next one that can be ordered. “Yes, for {next_day}” keeps them for that morning, and Send order has to be touched again. “No” leads to Bread for tomorrow with all numbers at none.

**T-181** (FLW-002.b40)
- Given the path FLW-002 is being walked
- When the owner closes the bakery for this day before the order arrives
- Then Nothing is ordered. Check my order says that the bakery is closed on that day and asks whether the breads are wanted for the next open morning. After “Yes, for {next_day}” they are checked anew and Send order is touched again; after “No” Bread for tomorrow opens with all numbers at none.

**T-182** (FLW-002.b41)
- Given the path FLW-002 is being walked
- When the owner opens an earlier day again, so that another morning comes first
- Then Nothing is ordered. Check my order names the earlier morning and asks whether the breads are wanted for it. After yes they are checked for that morning and Send order is touched again; after “No” Bread for tomorrow opens with all numbers at none.

**T-183** (FLW-002.b42)
- Given the path FLW-002 is being walked
- When the owner has not yet saved address, phone number, money and hours of the bakery
- Then Nothing is ordered. They read that ordering starts as soon as the bakery is ready. The breads stay chosen on this phone, and Send order works once the details are saved and the breads are checked again.

**T-184** (FLW-002.b43)
- Given the path FLW-002 is being walked
- When they touch Send order twice
- Then Both touches carry the same send_key, so there is one order, one total and one Order confirmed. My order opens once.

**T-185** (FLW-002.b44)
- Given the path FLW-002 is being walked
- When the connection breaks after Send order, and the order had arrived
- Then Check my order says that it cannot see yet whether the order arrived, and Send order waits. As soon as there is a connection the app asks with the same send_key. The answer is yes, chosen_breads is emptied and My order opens.

**T-186** (FLW-002.b45)
- Given the path FLW-002 is being walked
- When the connection breaks after Send order, and the order had not arrived
- Then First Check my order says that it cannot see yet whether the order arrived. With a connection the app asks and learns that nothing was ordered. The screen says so, all breads are still chosen, and Send order can be touched again. If 8 in the evening has passed, the question about the next morning comes first.

**T-187** (FLW-002.b46)
- Given the path FLW-002 is being walked
- When they go back while it is not known whether the order arrived
- Then Bread for tomorrow says on top that this is not known yet. Plus, Minus and Order for {day} wait, so that nothing is ordered twice, and the app asks every 10 seconds. If the order arrived, My order opens. If not, it says “Your order did not arrive. Nothing is ordered yet.” and the breads can be changed and sent again.

**T-188** (FLW-002.b47)
- Given the path FLW-002 is being walked
- When the same number signs in on another phone before the order is sent here
- Then The touch on Send order does not count. This phone is signed out and forgets name and chosen breads. Bread for tomorrow opens and says once that the number has signed in on another phone. They order on that phone, or sign in here again.

**T-189** (FLW-002.b48)
- Given the path FLW-002 is being walked
- When the server has no name for this person when the order arrives
- Then Nothing is ordered, because nothing could stand on the bag. Name on the bag opens and the breads stay chosen. After Save name Check my order is there again for Send order.

**T-190** (FLW-002.b49)
- Given the path FLW-002 is being walked
- When the phone asks whether messages may come and they say no
- Then My order stays as it is, and the order counts. No Order confirmed comes, nothing is said about it, and the app does not ask again on this phone. If a bread of this order fails, the bakery sees at once that no message can come and calls them.

**T-191** (FLW-002.b50)
- Given the path FLW-002 is being walked
- When they see on My order that they chose the wrong number of a bread
- Then Until 8 in the evening Change order opens Bread for tomorrow with the numbers of the sent order. The sent order counts until the changed one is sent. Afterwards nobody can change it any more, and both buttons are grey.

**T-192** (FLW-002.b51)
- Given the path FLW-002 is being walked
- When they no longer want the bread after it was ordered
- Then Until 8 in the evening Cancel order asks first and then cancels. My order reads Cancelled, there is nothing to pay, and the loaves are free for others. Order bread stands there as long as this morning can still be ordered.

**T-193** (FLW-002.b52)
- Given the path FLW-002 is being walked
- When they go back from My order, unsure whether they have to send once more
- Then My orders opens with the order on it, never Check my order, so the same breads cannot be sent a second time by going back.

## FLW-003 Change tomorrow's order in time

## FLW-004 Cancel tomorrow's order in time

## FLW-005 From the closed list to the dough

## FLW-006 Collect the bread

## FLW-007 Hand out the bread

## FLW-008 A bread fails in the night

## FLW-009 The customer hears that a bread failed

**T-194** (FLW-009.d1)
- Given The bakery has touched Tell them now, because a bread failed after ordering closed or was taken off before. The customer has an order with this bread, is signed in on this phone and is at home or on the way to the bakery when the message appears on the phone, also while the app is open.
- When the path is walked: SCR-007 Touches the message on the phone. My order opens for exactly this order and loads it as it stands now. Reads which loaf is missing: it stands crossed out with “1 missing”. Below stand the breads that are left and the new, lower total to pay at the counter.; SCR-007 SCR-007.call_bakery
- Then My order shows the missing loaf crossed out and a lower total.

**T-195** (FLW-009.d2)
- Given The bakery has touched Tell them now, because a bread failed after ordering closed or was taken off before. The customer has an order with this bread, is signed in on this phone and is at home or on the way to the bakery when the message appears on the phone, also while the app is open.
- When the path is walked: SCR-007 Touches the message on the phone. My order opens for exactly this order and loads it as it stands now. Reads which loaf is missing: it stands crossed out with “1 missing”. Below stand the breads that are left and the new, lower total to pay at the counter.; SCR-007 SCR-007.call_bakery
- Then The total has fallen by exactly the saved price of the missing loaves, and every other bread of the order is unchanged.

**T-196** (FLW-009.d3)
- Given The bakery has touched Tell them now, because a bread failed after ordering closed or was taken off before. The customer has an order with this bread, is signed in on this phone and is at home or on the way to the bakery when the message appears on the phone, also while the app is open.
- When the path is walked: SCR-007 Touches the message on the phone. My order opens for exactly this order and loads it as it stands now. Reads which loaf is missing: it stands crossed out with “1 missing”. Below stand the breads that are left and the new, lower total to pay at the counter.; SCR-007 SCR-007.call_bakery
- Then When nothing is left, My order reads Failed and the amount to pay is 0.

**T-197** (FLW-009.d4)
- Given The bakery has touched Tell them now, because a bread failed after ordering closed or was taken off before. The customer has an order with this bread, is signed in on this phone and is at home or on the way to the bakery when the message appears on the phone, also while the app is open.
- When the path is walked: SCR-007 Touches the message on the phone. My order opens for exactly this order and loads it as it stands now. Reads which loaf is missing: it stands crossed out with “1 missing”. Below stand the breads that are left and the new, lower total to pay at the counter.; SCR-007 SCR-007.call_bakery
- Then After the call the order stands exactly as before it, and the app has kept nothing about the call.

**T-198** (FLW-009.b1)
- Given the path FLW-009 is being walked
- When nothing is left in the order and ordering for this morning has closed
- Then My order reads Failed, with every loaf crossed out, and says that they need not come. There is nothing to pay. Call the bakery is there if they want to ask something.

**T-199** (FLW-009.b2)
- Given the path FLW-009 is being walked
- When nothing is left in the order, but this morning can still be ordered
- Then My order reads Failed and says that there is nothing to pay. Order bread stands below and opens Bread for tomorrow, where they choose other breads for the same morning and send a new order until 8 in the evening. If they do nothing, they need not come.

**T-200** (FLW-009.b3)
- Given the path FLW-009 is being walked
- When the bread was taken off before 8 in the evening, and they want another one in its place
- Then Change order still works. It opens Bread for tomorrow with what is left of the order; they add another bread and send the order again. Until then the rest of the sent order counts.

**T-201** (FLW-009.b4)
- Given the path FLW-009 is being walked
- When the bread failed after 8 in the evening, and they want another one in its place
- Then The order can no longer be changed, and My order offers no change. The rest waits as it stands. With Call the bakery they can ask what else there is in the shop that morning.

**T-202** (FLW-009.b5)
- Given the path FLW-009 is being walked
- When without the missing loaf they no longer want the rest, and it is still before 8 in the evening
- Then Cancel order asks first and then cancels what is left. My order reads Cancelled and there is nothing to pay.

**T-203** (FLW-009.b6)
- Given the path FLW-009 is being walked
- When without the missing loaf they no longer want the rest, and ordering has closed
- Then The order cannot be cancelled any more. They can tell the bakery with Call the bakery. If they simply do not come, the order becomes Not collected at 12 noon and they owe nothing. Because a loaf was missing, it does not count among the orders they did not collect.

**T-204** (FLW-009.b7)
- Given the path FLW-009 is being walked
- When no message comes, because messages are switched off or the phone holds them back
- Then The bakery sees Not reached and calls them. Whoever opens the app without having been called finds the order under My orders; My order shows the same crossed-out loaf and the same total as after a message.

**T-205** (FLW-009.b8)
- Given the path FLW-009 is being walked
- When the message is touched while the phone has no internet
- Then My order shows the order as it was loaded last, with the time, so the missing loaf may not be crossed out yet and the total may still be the old one. It loads by itself when the connection is back. If this order was never loaded on this phone, none is shown until then. Call the bakery works without internet.

**T-206** (FLW-009.b9)
- Given the path FLW-009 is being walked
- When there is internet, but the order does not load within 10 seconds
- Then What was loaded before stays, with Try again; the app also asks again by itself every 8 seconds. If nothing was loaded before, it says “Your order could not be loaded.” with Try again and Call the bakery.

**T-207** (FLW-009.b10)
- Given the path FLW-009 is being walked
- When nobody is signed in on this phone any more when the message is touched
- Then My phone number opens, and nothing of the order is shown before. After the code My orders opens with this order on it; a touch shows the missing loaf and the new total.

**T-208** (FLW-009.b11)
- Given the path FLW-009 is being walked
- When they read the message only after 12 noon or days later
- Then My order opens as it stands now, not as in the message: Collected or Not collected, with the missing loaf still crossed out. On the day itself an order that was not collected also says “If you still want your bread today, please call the bakery first.”

**T-209** (FLW-009.b12)
- Given the path FLW-009 is being walked
- When they are just changing this order when the loaf is struck
- Then The begun change is dropped, because it still counted the struck loaf. My order shows the loaf crossed out, what is left and the new total. Before 8 in the evening Change order starts again from there.

**T-210** (FLW-009.b13)
- Given the path FLW-009 is being walked
- When a second bread of the same order fails while they are reading
- Then Within 10 seconds My order crosses out this loaf too and lowers the total again, without a touch. A message of its own comes for it. Loaves that were struck do not come back.

**T-211** (FLW-009.b14)
- Given the path FLW-009 is being walked
- When they touch the message although My order is already open
- Then There is still only one My order: the one of this message takes the place of the open one and loads anew. Going back leads to My orders.

**T-212** (FLW-009.b15)
- Given the path FLW-009 is being walked
- When they do not look at the phone and come to the bakery for the whole order
- Then Helper and owner have the same struck loaf and the same lower total on their screens, so the customer hears it at the counter and pays only for what is in the bag. My order shows the same when they open it there.

**T-213** (FLW-009.b16)
- Given the path FLW-009 is being walked
- When nobody picks up at the bakery
- Then They hang up, are back on My order and can touch Call the bakery again. Where to collect shows when the shop is open. The rest of the order waits for them as before, until 12 noon.

**T-214** (FLW-009.b17)
- Given the path FLW-009 is being walked
- When they touched Call the bakery by mistake
- Then Nobody has been called yet: the iPhone asks first, and Android only fills in the number. They say no or go back and are on My order again. The order is unchanged.

**T-215** (FLW-009.b18)
- Given the path FLW-009 is being walked
- When the device cannot make calls, a tablet for example
- Then The touch shows the number of the bakery in large figures on My order, broken only between groups, so that they can type it on another phone.

## FLW-010 Bread nobody collected

## FLW-011 A bread is taken off for tomorrow

## FLW-012 Closed on a day with orders

## FLW-013 The helper gets access and loses it

## FLW-014 The helper comes in for the first time

## FLW-015 The helper's access has ended

## FLW-016 The customer has a new phone

## FLW-017 Fewer messages, then a break

## FLW-018 Leave for good

## Rules

**T-216** (RUL-001)
- Given the rule: Ordering for tomorrow is closed at 8 in the evening.
- When An order for Saturday that reaches the bakery on Friday at 19:59:59 is taken. At 20:00:00 ordering for Saturday is closed, and the same order is not taken.
- Then An order for Saturday that reaches the bakery on Friday at 19:59:59 is taken. At 20:00:00 ordering for Saturday is closed, and the same order is not taken.

**T-217** (RUL-002)
- Given the rule: The owner starts the dough at 9 in the evening.
- When Ordering closes at 20:00 and the dough is started at 21:00, so the owner has the final list 60 minutes before.
- Then the result is 60

**T-218** (RUL-003)
- Given the rule: At every moment exactly one morning can be ordered: the next open one whose closing hour has not passed. From 8 in the evening on that is the morning after tomorrow.
- When On Friday at 19:59 Saturday can be ordered and Sunday cannot. From 20:00 on Sunday can be ordered and Saturday cannot. When Sunday is a closed day, it is Monday.
- Then On Friday at 19:59 Saturday can be ordered and Sunday cannot. From 20:00 on Sunday can be ordered and Saturday cannot. When Sunday is a closed day, it is Monday.

**T-219** (RUL-005)
- Given the rule: One customer has one order for one morning. Sending again replaces it.
- When A customer sends 2 rye loaves for Saturday and later sends 3: there is 1 order with 3 loaves. A second order for Saturday beside it, 5 loaves in all, is not possible. An order for Sunday is another order and is allowed.
- Then A customer sends 2 rye loaves for Saturday and later sends 3: there is 1 order with 3 loaves. A second order for Saturday beside it, 5 loaves in all, is not possible. An order for Sunday is another order and is allowed.

**T-220** (RUL-007)
- Given the rule: When the most is reached, the bread is sold out for that morning. If two people want the last loaf, the order that is sent first gets it. Loaves of a changed or cancelled order can be ordered by others as soon as the change or the cancellation is sent.
- When The most is 20 and 20 are ordered: 0 are free, and the bread is sold out. With 19 ordered 1 is free, and the order that arrives first gets it.
- Then the result is 0

**T-221** (RUL-009)
- Given the rule: The app itself takes no money. The tick Collected means handed over and paid, and it can be taken back until midnight of the same day. Before 12 noon the order then waits again, after 12 noon it becomes Not collected.
- When A tick from Saturday can be taken back until 23:59:59 on Saturday, at 00:00:00 no longer. Taken back at 11:59 the order waits again; taken back at 12:00 it is Not collected.
- Then A tick from Saturday can be taken back until 23:59:59 on Saturday, at 00:00:00 no longer. Taken back at 11:59 the order waits again; taken back at 12:00 it is Not collected.

**T-222** (RUL-010)
- Given the rule: From 12 noon on, bread that was not collected is sold.
- When At 11:59 on Saturday an uncollected loaf still waits for its customer. From 12:00 on it may be sold.
- Then At 11:59 on Saturday an uncollected loaf still waits for its customer. From 12:00 on it may be sold.

**T-223** (RUL-011)
- Given the rule: At 12 noon every order of that morning that is not ticked off becomes Not collected by itself. Nobody owes anything for it.
- When An order ticked off at 11:59:59 is Collected. One that is not ticked off at 12:00:00 becomes Not collected by itself. It can still be ticked off at 23:59:59, at 00:00:00 no longer.
- Then An order ticked off at 11:59:59 is Collected. One that is not ticked off at 12:00:00 becomes Not collected by itself. It can still be ticked off at 23:59:59, at 00:00:00 no longer.

**T-224** (RUL-012)
- Given the rule: The owner sees customers who did not collect 2 orders or more within the last 90 days.
- When A customer missed orders 12 and 40 days ago: that is 2, so the owner sees them in the list. With 1 they are not in it. A missed order 90 days ago counts, one 91 days ago does not, and one with a missing bread never counts.
- Then the result is 2

**T-225** (RUL-016)
- Given the rule: When a bread fails or is taken off, its missing loaves are struck from the orders and the total falls by their price; the rest of the order stays. When nothing is left, the order is Failed.
- When From the order with 2 rye loaves at 4.20 and 4 rolls at 0.90 one rye loaf is struck: the total falls from 12.00 to 7.80.
- Then the result is 780

**T-226** (RUL-018)
- Given the rule: Until 12 noon the baking list and the morning list show this morning; from 12 noon on they show the next open morning. A morning that already has sent orders counts as open.
- When On Saturday at 11:59 both lists show Saturday. From 12:00 on they show Sunday, or the next open morning after it.
- Then On Saturday at 11:59 both lists show Saturday. From 12:00 on they show Sunday, or the next open morning after it.

**T-227** (RUL-019)
- Given the rule: For a closed day nobody can order. Orders that were already sent for it and still wait are cancelled at once and their customers are told.
- When The owner reads that 6 orders will be cancelled, and a seventh arrives before the yes. All 7 orders that still wait are cancelled, and Closed days shows 7. An order that is Collected before the yes stays and is not counted.
- Then the result is 7

**T-228** (RUL-020)
- Given the rule: When a customer deletes their account, an order that can still be changed is cancelled and its loaves are free again. With an order that is being baked, the account is deleted at 12 noon of that morning. Earlier orders stay in the numbers, without name and phone number.
- When An account deleted on Friday at 19:59 is gone at once, and its order for Saturday is cancelled. Deleted at 20:00, the order is being baked, and the account is deleted on Saturday at 12:00.
- Then An account deleted on Friday at 19:59 is gone at once, and its order for Saturday is cancelled. Deleted at 20:00, the order is being baked, and the account is deleted on Saturday at 12:00.

**T-229** (RUL-022)
- Given the rule: One phone number belongs to one person, and that person is a customer, a helper or the owner.
- When One phone number belongs to 1 person. A second person with the same number is not possible: whoever types it as a new number is told that it is taken.
- Then One phone number belongs to 1 person. A second person with the same number is not possible: whoever types it as a new number is told that it is taken.

**T-230** (RUL-023)
- Given the rule: The bakery has one helper.
- When The bakery has 1 helper today, so 1 helper access is the normal case. A second one is not planned, but the app takes it, up to the 5 of RUL-024.
- Then The bakery has 1 helper today, so 1 helper access is the normal case. A second one is not planned, but the app takes it, up to the 5 of RUL-024.

**T-231** (RUL-024)
- Given the rule: The owner can add up to 5 helpers, each with a phone number of their own.
- When With 4 helpers that are Added or Active, a fifth can be added. With 5 a sixth cannot. A helper whose access has ended does not count.
- Then With 4 helpers that are Added or Active, a fifth can be added. With 5 a sixth cannot. A helper whose access has ended does not count.

**T-232** (RUL-026)
- Given the rule: No text is smaller than 18 points, it grows with the letter size set on the phone, and every button is at least 48 points high.
- When A text of 18 points is allowed, one of 17 is not. A button 48 points high is allowed, one of 47 is not.
- Then A text of 18 points is allowed, one of 17 is not. A button 48 points high is allowed, one of 47 is not.

**T-233** (RUL-027)
- Given the rule: The code has 6 digits and is valid for 10 minutes.
- When A code has 6 digits; 5 or 7 are not taken. A code sent at 10:00:00 still works at 10:09:59 and no longer at 10:10:00.
- Then A code has 6 digits; 5 or 7 are not taken. A code sent at 10:00:00 still works at 10:09:59 and no longer at 10:10:00.

**T-234** (RUL-028)
- Given the rule: A new code can be sent 60 seconds after the last one, and at most 5 codes go to one number within 1 hour.
- When A code went out at 10:00:00. At 10:00:59 no new one can be sent, at 10:01:00 it can. The fifth code within 1 hour still goes out, the sixth does not.
- Then A code went out at 10:00:00. At 10:00:59 no new one can be sent, at 10:01:00 it can. The fifth code within 1 hour still goes out, the sixth does not.

**T-235** (RUL-029)
- Given the rule: After 5 wrong tries a code no longer counts, and a new one is needed.
- When After 4 wrong tries the right code still gets the person in. After the fifth wrong try even the right code no longer counts, and a new one is needed.
- Then After 4 wrong tries the right code still gets the person in. After the fifth wrong try even the right code no longer counts, and a new one is needed.

**T-236** (RUL-030)
- Given the rule: One phone number is signed in on one phone at a time; signing in on another phone signs the first one out.
- When A number is signed in on 1 phone. When it signs in on a second phone, the first one is signed out; 2 at the same time are not possible.
- Then A number is signed in on 1 phone. When it signs in on a second phone, the first one is signed out; 2 at the same time are not possible.

**T-237** (RUL-032)
- Given the rule: Exactly 1 phone number opens the app as the owner: the one set up for the bakery, or the one the owner has changed it to.
- When Exactly 1 number opens the app as the owner. A second number never does; after the owner has changed the number, only the new one does.
- Then Exactly 1 number opens the app as the owner. A second number never does; after the owner has changed the number, only the new one does.

**T-238** (RUL-033)
- Given the rule: A name has 2 to 40 letters.
- When A name with 2 letters, such as Al, is taken; one with 1 letter is not. A name with 40 letters is taken; one with 41 is not.
- Then A name with 2 letters, such as Al, is taken; one with 1 letter is not. A name with 40 letters is taken; one with 41 is not.

**T-239** (RUL-038)
- Given the rule: An order needs at least 1 piece of bread.
- When An order with 1 roll can be sent. With 0 pieces nothing can be sent.
- Then An order with 1 roll can be sent. With 0 pieces nothing can be sent.

**T-240** (RUL-040)
- Given the rule: An order, a change or a cancellation counts only when it has reached the bakery before 8 in the evening by the time at the bakery.
- When A change that arrives at the server at 19:59:59 counts. One touched at 19:59:58 that arrives at 20:00:00 does not count, and the order stays as it was.
- Then A change that arrives at the server at 19:59:59 counts. One touched at 19:59:58 that arrives at 20:00:00 does not count, and the order stays as it was.

**T-241** (RUL-041)
- Given the rule: My orders shows the orders of the last 12 months.
- When On 15 March 2027 My orders still shows the order for 15 March 2026. The one for 14 March 2026 is no longer shown.
- Then On 15 March 2027 My orders still shows the order for 15 March 2026. The one for 14 March 2026 is no longer shown.

**T-242** (RUL-042)
- Given the rule: A bread can be reported as failed from 8 in the evening, when ordering closes, until 12 noon of the morning it was ordered for.
- When For Saturday's bread A bread failed can be used from Friday 20:00:00 until Saturday 11:59:59. On Friday at 19:59:59 it is too early, and on Saturday at 12:00:00 too late.
- Then For Saturday's bread A bread failed can be used from Friday 20:00:00 until Saturday 11:59:59. On Friday at 19:59:59 it is too early, and on Saturday at 12:00:00 too late.

**T-243** (RUL-044)
- Given the rule: A message is on its way until the phone reports that it has arrived. When it has not arrived 10 minutes after it was sent, the customer counts as not reached.
- When A message is sent at 05:10:00. When the phone reports it at 05:19:59, the customer is told. When nothing has come by 05:20:00, the customer counts as not reached.
- Then A message is sent at 05:10:00. When the phone reports it at 05:19:59, the customer is told. When nothing has come by 05:20:00, the customer counts as not reached.

**T-244** (RUL-047)
- Given the rule: When two customers of one morning have the same name, the last 3 digits of the phone number stand behind both names.
- When Two customers called Anna order for Saturday: the lists show Anna 123 and Anna 456, the last 3 digits of their numbers. With only 1 Anna no digits stand there.
- Then Two customers called Anna order for Saturday: the lists show Anna 123 and Anna 456, the last 3 digits of their numbers. With only 1 Anna no digits stand there.

**T-245** (RUL-055)
- Given the rule: When 5 or fewer of a bread are left for a morning, customers see how many.
- When Of 20 loaves 15 are ordered, so 5 are left and customers read that number. With 14 ordered 6 are left, and customers read no number.
- Then the result is 5

**T-246** (RUL-056)
- Given the rule: The message that the baking list is final comes at 8 in the evening before every open morning, also when nobody has ordered.
- When On Friday at 20:00 the message for Saturday comes, with 1 order as well as with 0 orders. When Saturday is a closed day and has 0 orders, no message for Saturday comes.
- Then On Friday at 20:00 the message for Saturday comes, with 1 order as well as with 0 orders. When Saturday is a closed day and has 0 orders, no message for Saturday comes.

**T-247** (RUL-060)
- Given the rule: The app asks for the phone's permission to show messages 1 time: customers after their first sent order, owner and helper at their first Baking list.
- When After the first order sent from a phone it asks 1 time whether messages may come. After the second order it does not ask again, also when the answer was no.
- Then After the first order sent from a phone it asks 1 time whether messages may come. After the second order it does not ask again, also when the answer was no.

**T-248** (RUL-061)
- Given the rule: The total is the number of each bread times its price, added up; nothing else is added.
- When 2 rye loaves at 4.20 and 4 rolls at 0.90 cost 12.00.
- Then the result is 1200

**T-249** (RUL-062)
- Given the rule: Whoever signs in again before the account is deleted at 12 noon keeps the account and all orders.
- When Somebody who is leaving signs in on Saturday at 11:59 and keeps the account. At 12:00 the account is deleted, and the same number starts anew.
- Then Somebody who is leaving signs in on Saturday at 11:59 and keeps the account. At 12:00 the account is deleted, and the same number starts anew.

**T-250** (RUL-066)
- Given the rule: A bread can be saved only with a name, its contents, a price above 0, at least 1 baking day and a most of at least 1.
- When A price of 1 in the smallest unit can be saved, 0 cannot. 1 baking day is enough, 0 are not. A most of 1 can be saved, 0 cannot.
- Then A price of 1 in the smallest unit can be saved, 0 cannot. 1 baking day is enough, 0 are not. A most of 1 can be saved, 0 cannot.

**T-251** (RUL-068)
- Given the rule: The owner can close any morning up to 12 months ahead, and the morning of today until 12 noon.
- When On 15 March 2027 the owner can close days up to and including 15 March 2028, but not 16 March 2028. The morning of today can be closed at 11:59, and no longer at 12:00.
- Then On 15 March 2027 the owner can close days up to and including 15 March 2028, but not 16 March 2028. The morning of today can be closed at 11:59, and no longer at 12:00.

**T-252** (RUL-071)
- Given the rule: No order can be sent before the owner has saved the address, the phone number, the money and the hours of at least 1 day of the week.
- When With address, phone number, money and the hours of 1 day saved, orders can be sent. With the hours of 0 days, or with 3 of the 4 details, none can be sent.
- Then With address, phone number, money and the hours of 1 day saved, orders can be sent. With the hours of 0 days, or with 3 of the 4 details, none can be sent.

**T-253** (RUL-072)
- Given the rule: A day of the week that is set to closed or has no hours is skipped in ordering like a closed day.
- When On Monday the owner sets Wednesday to closed. With 1 order already sent for this Wednesday, the morning stays for that order and takes no new one. With 0 orders it is skipped, and Thursday comes after Tuesday.
- Then On Monday the owner sets Wednesday to closed. With 1 order already sent for this Wednesday, the morning stays for that order and takes no new one. With 0 orders it is skipped, and Thursday comes after Tuesday.

**T-254** (RUL-907)
- Given the rule: In a name, letters of every language, spaces, hyphens, dots and apostrophes are allowed, and all of them count towards the 2 to 40. Spaces at the beginning and the end are dropped. As long as a name is too short, saving is grey, and a touch says so.
- When “ Al ” is typed with 4 characters; the spaces at both ends are dropped, 2 are left, and it can be saved. “ A ” leaves 1, so saving is grey. “Anna-Maria O'Neil” counts as 17, with the hyphen, the space and the apostrophe. 40 characters can be saved, 41 cannot.
- Then the result is 2

**T-255** (RUL-913)
- Given the rule: An open Baking list, Morning list, Order of a customer and My order renew themselves within 10 seconds, and at once when they are opened; nobody has to touch anything for that. The server gives both lists only to the owner and the helper.
- When The helper ticks off an order at 08:00:00. The open Morning list of the owner shows it by 08:00:10 at the latest; at 08:00:11 it would be too late.
- Then The helper ticks off an order at 08:00:00. The open Morning list of the owner shows it by 08:00:10 at the latest; at 08:00:11 it would be too late.

**T-256** (RUL-927)
- Given the rule: The server works out the total from the prices saved with the order, exactly and in the smallest unit of the money. Customer, helper and owner see this same total everywhere. Where the breads of a sent order stand, each has the price for one piece and the price for all its pieces.
- When A row with 2 rye loaves at 4.20 each shows 4.20 for one piece and 8.40 for all.
- Then the result is 840
