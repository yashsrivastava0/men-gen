# Rules

## RUL-001

Ordering for tomorrow is closed at 8 in the evening. (S)
- **Figures:** 8 o'clock in the evening
- **Example:** An order for Saturday that reaches the bakery on Friday at 19:59:59 is taken. At 20:00:00 ordering for Saturday is closed, and the same order is not taken.
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-026, SCR-014
- **Server calls:** sendOrder, changeOrder, cancelOrder, listBreads, takeBreadOff, offerBreadAgain, saveBakeryDetails

## RUL-002

The owner starts the dough at 9 in the evening. (S)
- **Figures:** 9 o'clock in the evening
- **Example:** Ordering closes at 20:00 and the dough is started at 21:00, so the owner has the final list 60 minutes before.
- **Formula:** (dough_hour - closing_hour) * 60 = 60
- **Screens:** SCR-014

## RUL-003

At every moment exactly one morning can be ordered: the next open one whose closing hour has not passed. From 8 in the evening on that is the morning after tomorrow. (A)
- **Exceptions:** Closed days are skipped.
- **Figures:** 1 morning at a time; 8
- **Example:** On Friday at 19:59 Saturday can be ordered and Sunday cannot. From 20:00 on Sunday can be ordered and Saturday cannot. When Sunday is a closed day, it is Monday.
- **Screens:** SCR-001, SCR-003, SCR-002
- **Server calls:** checkOrder, sendOrder, listBreads, listMyBreads, closeDays, openAgain, saveBakeryDetails

## RUL-004

Until ordering closes the customer changes or cancels the order for the next morning as often as they like; after that the order is being baked and nobody changes it. (A)
- **Exceptions:** Only a failed bread or a closed day still changes an order that is being baked.
- **Screens:** SCR-007, SCR-014
- **Server calls:** changeOrder, cancelOrder, getMyOrder, listBreads

## RUL-005

One customer has one order for one morning. Sending again replaces it. (A)
- **Figures:** 1 order per customer and morning
- **Example:** A customer sends 2 rye loaves for Saturday and later sends 3: there is 1 order with 3 loaves. A second order for Saturday beside it, 5 loaves in all, is not possible. An order for Sunday is another order and is allowed.
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-015
- **Server calls:** checkOrder, sendOrder, changeOrder, getSending, listBreads

## RUL-006

Each bread has a most that can be baked for one morning. (S)
- **Screens:** SCR-022, SCR-001, SCR-020, SCR-021
- **Server calls:** listMyBreads, getMyBread, saveBread

## RUL-007

When the most is reached, the bread is sold out for that morning. If two people want the last loaf, the order that is sent first gets it. Loaves of a changed or cancelled order can be ordered by others as soon as the change or the cancellation is sent. (A)
- **Exceptions:** Whoever changes an order keeps their own loaves until then, also when the bread is sold out.
- **Example:** The most is 20 and 20 are ordered: 0 are free, and the bread is sold out. With 19 ordered 1 is free, and the order that arrives first gets it.
- **Formula:** max(most - ordered_count, 0) = 0
- **Screens:** SCR-001, SCR-003
- **Server calls:** checkOrder, sendOrder, changeOrder, cancelOrder, listBreads, getBread

## RUL-008

The customer pays in the morning, when they get the bread. (S)
- **Screens:** SCR-007, SCR-015, SCR-016

## RUL-009

The app itself takes no money. The tick Collected means handed over and paid, and it can be taken back until midnight of the same day. Before 12 noon the order then waits again, after 12 noon it becomes Not collected. (A)
- **Figures:** 12 o'clock at night; 12 o'clock noon
- **Example:** A tick from Saturday can be taken back until 23:59:59 on Saturday, at 00:00:00 no longer. Taken back at 11:59 the order waits again; taken back at 12:00 it is Not collected.
- **Screens:** SCR-015, SCR-016
- **Server calls:** getCustomerOrder, collectOrder, takeBackOrder, getMyPickup

## RUL-010

From 12 noon on, bread that was not collected is sold. (S)
- **Figures:** 12 o'clock noon
- **Example:** At 11:59 on Saturday an uncollected loaf still waits for its customer. From 12:00 on it may be sold.
- **Screens:** SCR-015, SCR-007, SCR-013, SCR-026
- **Server calls:** getMyOrder, listMyOrders, getBakeryDetails, getMyPickup, saveBakeryDetails

## RUL-011

At 12 noon every order of that morning that is not ticked off becomes Not collected by itself. Nobody owes anything for it. (A)
- **Exceptions:** Until midnight it can still be ticked off as collected when the customer comes late and bread is left.
- **Figures:** 12 o'clock noon
- **Example:** An order ticked off at 11:59:59 is Collected. One that is not ticked off at 12:00:00 becomes Not collected by itself. It can still be ticked off at 23:59:59, at 00:00:00 no longer.
- **Screens:** SCR-015, SCR-016, SCR-007
- **Server calls:** getMyOrder, listMyOrders, listMorningOrders, getCustomerOrder, collectOrder, takeBackOrder

## RUL-012

The owner sees customers who did not collect 2 orders or more within the last 90 days. (A)
- **Exceptions:** An order in which a bread failed is not counted.
- **Figures:** 2 orders; 90 days
- **Example:** A customer missed orders 12 and 40 days ago: that is 2, so the owner sees them in the list. With 1 they are not in it. A missed order 90 days ago counts, one 91 days ago does not, and one with a missing bread never counts.
- **Formula:** count(missed_orders) = 2
- **Screens:** SCR-029
- **Server calls:** collectOrder, takeBackOrder, listMissedCustomers

## RUL-013

The helper may tell customers that a bread failed. (S)
- **Screens:** SCR-017, SCR-018
- **Server calls:** listWaitingBreads, previewMissingBread, tellCustomers, listNotices, markAsCalled

## RUL-014

The helper reads both lists, ticks off orders and calls customers. Breads, prices, closed days, hours, helpers and the list of who does not collect belong to the owner alone. (A)
- **Screens:** SCR-014, SCR-015, SCR-016, SCR-020, SCR-023, SCR-029, SCR-026, SCR-024, SCR-025, SCR-027, SCR-028, SCR-019
- **Server calls:** getBakingList, listMorningOrders, getCustomerOrder, collectOrder, takeBackOrder, listWaitingBreads, listMissedCustomers, previewMissingBread, tellCustomers, listMyBreads, getMyBread, takeBreadOff, offerBreadAgain, removeBread, saveBread, uploadFile, getMyBakery, listHelpers, checkNewHelper, addHelper, endHelperAccess, listNotices, markAsCalled, listClosedPeriods, checkClosing, closeDays, openAgain, saveBakeryDetails

## RUL-015

When fewer loaves come out than were ordered, the orders that were sent last lose their loaves first. The time of the first sending counts; a later change does not move an order back. (A)
- **Exceptions:** When all loaves of a bread are missing, everybody who still waits for it loses them. Orders that are Collected lose no loaf and get no message. Whoever cancels and orders anew gets the new time.
- **Screens:** SCR-017, SCR-018
- **Server calls:** changeOrder, previewMissingBread, tellCustomers

## RUL-016

When a bread fails or is taken off, its missing loaves are struck from the orders and the total falls by their price; the rest of the order stays. When nothing is left, the order is Failed. (A)
- **Example:** From the order with 2 rye loaves at 4.20 and 4 rolls at 0.90 one rye loaf is struck: the total falls from 12.00 to 7.80.
- **Formula:** total - missing_count * price = 780
- **Screens:** SCR-007, SCR-015, SCR-016, SCR-018, SCR-021
- **Server calls:** getMyOrder, getCustomerOrder, previewMissingBread, tellCustomers

## RUL-017

The price at the moment of sending counts for that order, also when the owner changes it afterwards. (A)
- **Exceptions:** Sending the order again takes the prices of that moment.
- **Screens:** SCR-003, SCR-007, SCR-016, SCR-022
- **Server calls:** checkOrder, sendOrder, changeOrder, getMyOrder, listMyOrders, removeBread, saveBread, saveBakeryDetails

## RUL-018

Until 12 noon the baking list and the morning list show this morning; from 12 noon on they show the next open morning. A morning that already has sent orders counts as open. (A)
- **Exceptions:** From 12 noon until midnight two groups of this morning stay on the morning list: Not collected on top, and those handed over this morning below the orders of the next morning.
- **Figures:** 12 o'clock noon; 12 o'clock at night
- **Example:** On Saturday at 11:59 both lists show Saturday. From 12:00 on they show Sunday, or the next open morning after it.
- **Screens:** SCR-014, SCR-015
- **Server calls:** getBakingList, listMorningOrders, listWaitingBreads

## RUL-019

For a closed day nobody can order. Orders that were already sent for it and still wait are cancelled at once and their customers are told. (A)
- **Exceptions:** Orders that are Collected are not cancelled and get no message.
- **Example:** The owner reads that 6 orders will be cancelled, and a seventh arrives before the yes. All 7 orders that still wait are cancelled, and Closed days shows 7. An order that is Collected before the yes stays and is not counted.
- **Formula:** count(cancelled_orders) = 7
- **Screens:** SCR-001, SCR-024, SCR-025, SCR-007
- **Server calls:** checkOrder, sendOrder, collectOrder, listBreads, checkClosing, closeDays

## RUL-020

When a customer deletes their account, an order that can still be changed is cancelled and its loaves are free again. With an order that is being baked, the account is deleted at 12 noon of that morning. Earlier orders stay in the numbers, without name and phone number. (A)
- **Figures:** 12 o'clock noon
- **Example:** An account deleted on Friday at 19:59 is gone at once, and its order for Saturday is cancelled. Deleted at 20:00, the order is being baked, and the account is deleted on Saturday at 12:00.
- **Screens:** SCR-012, SCR-015, SCR-016
- **Server calls:** listMorningOrders, getCustomerOrder, listMissedCustomers, getMe, deleteAccount

## RUL-021

When a helper's access ends, the helper sees no list, no name and no phone number from that moment on. What they ticked off and whom they told stays. (A)
- **Screens:** SCR-027, SCR-030, SCR-012, SCR-014, SCR-015, SCR-016
- **Server calls:** getBakingList, listMorningOrders, getCustomerOrder, collectOrder, takeBackOrder, listWaitingBreads, deleteAccount, endHelperAccess, markAccessEndShown

## RUL-022

One phone number belongs to one person, and that person is a customer, a helper or the owner. (A)
- **Exceptions:** A customer who is added as a helper is signed out as a customer at the next touch and signs in once more. An order that was sent stays on the list and is handed over like any other.
- **Figures:** 1 person per phone number
- **Example:** One phone number belongs to 1 person. A second person with the same number is not possible: whoever types it as a new number is told that it is taken.
- **Screens:** SCR-004, SCR-028, SCR-005, SCR-010
- **Server calls:** sendOrder, changeOrder, cancelOrder, verifyCode, getMe, saveMyName, changeMyNumber, deleteAccount, checkNewHelper, addHelper

## RUL-023

The bakery has one helper. (S)
- **Figures:** 1 helper
- **Example:** The bakery has 1 helper today, so 1 helper access is the normal case. A second one is not planned, but the app takes it, up to the 5 of RUL-024.
- **Screens:** SCR-027
- **Server calls:** listHelpers, addHelper

## RUL-024

The owner can add up to 5 helpers, each with a phone number of their own. (A)
- **Figures:** 5 helpers
- **Example:** With 4 helpers that are Added or Active, a fifth can be added. With 5 a sixth cannot. A helper whose access has ended does not count.
- **Screens:** SCR-027, SCR-028
- **Server calls:** listHelpers, checkNewHelper, addHelper

## RUL-025

Only the owner and the helper see names and phone numbers of customers. No customer sees anything of another customer. (A)
- **Screens:** SCR-015, SCR-016, SCR-019, SCR-029, SCR-004, SCR-006
- **Server calls:** checkOrder, getMyOrder, listMyOrders, getBakingList, listMorningOrders, getCustomerOrder, listMissedCustomers, getMe, listNotices

## RUL-026

No text is smaller than 18 points, it grows with the letter size set on the phone, and every button is at least 48 points high. (A)
- **Figures:** 18 points; 48 points
- **Example:** A text of 18 points is allowed, one of 17 is not. A button 48 points high is allowed, one of 47 is not.
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-014, SCR-015, SCR-026, SCR-023, SCR-024, SCR-025, SCR-027, SCR-028, SCR-020, SCR-021, SCR-022, SCR-009, SCR-011, SCR-012, SCR-030, SCR-029, SCR-016, SCR-019, SCR-013, SCR-017, SCR-018, SCR-008, SCR-002, SCR-010, SCR-004, SCR-005, SCR-006

## RUL-027

The code has 6 digits and is valid for 10 minutes. (A)
- **Figures:** 6 digits; 10 minutes
- **Example:** A code has 6 digits; 5 or 7 are not taken. A code sent at 10:00:00 still works at 10:09:59 and no longer at 10:10:00.
- **Screens:** SCR-005
- **Server calls:** requestCode, verifyCode, changeMyNumber

## RUL-028

A new code can be sent 60 seconds after the last one, and at most 5 codes go to one number within 1 hour. (A)
- **Figures:** 60 seconds; 5 codes to one number; 1 hour
- **Example:** A code went out at 10:00:00. At 10:00:59 no new one can be sent, at 10:01:00 it can. The fifth code within 1 hour still goes out, the sixth does not.
- **Screens:** SCR-004, SCR-005
- **Server calls:** requestCode

## RUL-029

After 5 wrong tries a code no longer counts, and a new one is needed. (A)
- **Figures:** 5 wrong tries
- **Example:** After 4 wrong tries the right code still gets the person in. After the fifth wrong try even the right code no longer counts, and a new one is needed.
- **Screens:** SCR-005
- **Server calls:** verifyCode, changeMyNumber

## RUL-030

One phone number is signed in on one phone at a time; signing in on another phone signs the first one out. (A)
- **Figures:** 1 phone at a time
- **Example:** A number is signed in on 1 phone. When it signs in on a second phone, the first one is signed out; 2 at the same time are not possible.
- **Screens:** SCR-005
- **Server calls:** collectOrder, takeBackOrder, verifyCode, refreshSession, getMe, registerDevice

## RUL-031

Breads chosen for a new order stay chosen on this phone, also while signing in. When ordering closes, they count for the next morning that can be ordered, and what is not baked or sold out then is marked. (A)
- **Exceptions:** Numbers of a change that was not sent are dropped when ordering closes or the customer leaves.
- **Screens:** SCR-001, SCR-003, SCR-004, SCR-005, SCR-006

## RUL-032

Exactly 1 phone number opens the app as the owner: the one set up for the bakery, or the one the owner has changed it to. (A)
- **Figures:** 1 phone number for the owner
- **Example:** Exactly 1 number opens the app as the owner. A second number never does; after the owner has changed the number, only the new one does.
- **Screens:** SCR-004, SCR-005, SCR-010
- **Server calls:** verifyCode, changeMyNumber

## RUL-033

A name has 2 to 40 letters. (A)
- **Figures:** 2 letters at least; 40 letters at most
- **Example:** A name with 2 letters, such as Al, is taken; one with 1 letter is not. A name with 40 letters is taken; one with 41 is not.
- **Screens:** SCR-006, SCR-010
- **Server calls:** saveMyName, checkNewHelper, addHelper

## RUL-034

A changed name counts at once for an order that can still be changed; an order that is being baked keeps the name it had. (A)
- **Screens:** SCR-010, SCR-015, SCR-016
- **Server calls:** listMorningOrders, getCustomerOrder, saveMyName

## RUL-035

A new phone number counts only when the code sent to it is confirmed, and from then on for every order. (A)
- **Screens:** SCR-010, SCR-005, SCR-016
- **Server calls:** changeMyNumber, listNotices

## RUL-036

One customer can order as many of a bread as are still left; there is no smaller limit for one person. (A)
- **Screens:** SCR-001, SCR-003
- **Server calls:** checkOrder, sendOrder, changeOrder, listBreads, getBread

## RUL-037

Chosen breads are not kept for anybody; only an order that was sent takes loaves away from the others. (A)
- **Screens:** SCR-001, SCR-002, SCR-003
- **Server calls:** checkOrder, sendOrder, listBreads

## RUL-038

An order needs at least 1 piece of bread. (A)
- **Figures:** 1 piece at least
- **Example:** An order with 1 roll can be sent. With 0 pieces nothing can be sent.
- **Screens:** SCR-001, SCR-003
- **Server calls:** sendOrder, changeOrder

## RUL-039

While somebody changes an order, the order that was sent counts until the changed one is sent. When ordering closes or the customer leaves before that, the changed numbers are dropped. (A)
- **Screens:** SCR-001, SCR-003, SCR-007
- **Server calls:** changeOrder, listBreads

## RUL-040

An order, a change or a cancellation counts only when it has reached the bakery before 8 in the evening by the time at the bakery. (A)
- **Figures:** 8 o'clock in the evening
- **Example:** A change that arrives at the server at 19:59:59 counts. One touched at 19:59:58 that arrives at 20:00:00 does not count, and the order stays as it was.
- **Screens:** SCR-003, SCR-007, SCR-026
- **Server calls:** sendOrder, changeOrder, cancelOrder, getMyOrder

## RUL-041

My orders shows the orders of the last 12 months. (A)
- **Figures:** 12 months
- **Example:** On 15 March 2027 My orders still shows the order for 15 March 2026. The one for 14 March 2026 is no longer shown.
- **Screens:** SCR-008
- **Server calls:** getMyOrder, listMyOrders

## RUL-042

A bread can be reported as failed from 8 in the evening, when ordering closes, until 12 noon of the morning it was ordered for. (A)
- **Figures:** 8 o'clock in the evening; 12 o'clock noon
- **Example:** For Saturday's bread A bread failed can be used from Friday 20:00:00 until Saturday 11:59:59. On Friday at 19:59:59 it is too early, and on Saturday at 12:00:00 too late.
- **Screens:** SCR-014, SCR-015, SCR-017
- **Server calls:** listWaitingBreads, previewMissingBread, tellCustomers

## RUL-043

Loaves that were struck from an order do not come back; a sent message cannot be taken back. (A)
- **Screens:** SCR-017, SCR-018, SCR-007
- **Server calls:** changeOrder, tellCustomers, offerBreadAgain, openAgain

## RUL-044

A message is on its way until the phone reports that it has arrived. When it has not arrived 10 minutes after it was sent, the customer counts as not reached. (A)
- **Exceptions:** A customer who has switched off Changes to my order counts as not reached at once.
- **Figures:** 10 minutes
- **Example:** A message is sent at 05:10:00. When the phone reports it at 05:19:59, the customer is told. When nothing has come by 05:20:00, the customer counts as not reached.
- **Screens:** SCR-019
- **Server calls:** getCustomerOrder, tellCustomers, listMyBreads, listNotices, reportMessageArrived, listClosedPeriods, closeDays

## RUL-045

Who was told can be opened until the end of the last day it is about. (A)
- **Screens:** SCR-019, SCR-017, SCR-024
- **Server calls:** listNotices, markAsCalled, listClosedPeriods

## RUL-046

The helper sees who was told about a failed bread; who was told about a closed day only the owner sees. (A)
- **Screens:** SCR-019, SCR-024
- **Server calls:** getBakingList, listMorningOrders, getCustomerOrder, listNotices, markAsCalled, listClosedPeriods, closeDays

## RUL-047

When two customers of one morning have the same name, the last 3 digits of the phone number stand behind both names. (A)
- **Figures:** 3 digits of the phone number
- **Example:** Two customers called Anna order for Saturday: the lists show Anna 123 and Anna 456, the last 3 digits of their numbers. With only 1 Anna no digits stand there.
- **Screens:** SCR-015, SCR-016
- **Server calls:** listMorningOrders, getCustomerOrder

## RUL-048

An order can be ticked off as collected only on the day it was ordered for. (A)
- **Screens:** SCR-015, SCR-016
- **Server calls:** listMorningOrders, getCustomerOrder, collectOrder

## RUL-049

Ticks made without internet are kept on the phone and count from the moment they were touched. (A)
- **Exceptions:** When the other one has ticked off the same order first, the first tick stays.
- **Screens:** SCR-015, SCR-016
- **Server calls:** collectOrder, takeBackOrder, listMissedCustomers

## RUL-050

A bread can be ordered only for mornings on the days of the week that the owner has set for it. (A)
- **Screens:** SCR-001, SCR-002, SCR-022
- **Server calls:** checkOrder, sendOrder, listBreads, getBread, offerBreadAgain, saveBread

## RUL-051

When the owner takes a day away from a bread or lowers its most, orders that were already sent stay as they are. (A)
- **Screens:** SCR-022, SCR-021, SCR-014
- **Server calls:** changeOrder, saveBread

## RUL-052

A morning for which no bread is baked is skipped like a closed day. (A)
- **Exceptions:** A morning that already has sent orders stays open for them: it takes no new orders, stands on both lists, and its customers can still change or cancel until ordering closes.
- **Screens:** SCR-001, SCR-003, SCR-014, SCR-015
- **Server calls:** checkOrder, sendOrder, changeOrder, cancelOrder, getBakingList, listMorningOrders, listBreads, listMyBreads, getMyPickup

## RUL-053

Sliced or whole is chosen for each loaf by itself, and every loaf is whole until somebody chooses sliced. (A)
- **Exceptions:** A bread the owner has marked as not to be sliced has no choice.
- **Screens:** SCR-003, SCR-007, SCR-014, SCR-016
- **Server calls:** checkOrder, sendOrder, changeOrder, listBreads, saveBread

## RUL-054

Sliced bread costs the same as whole bread. (O: this counts until it is answered)
- **Screens:** SCR-003, SCR-007
- **Server calls:** checkOrder, sendOrder, saveBread

## RUL-055

When 5 or fewer of a bread are left for a morning, customers see how many. (A)
- **Figures:** 5 pieces left
- **Example:** Of 20 loaves 15 are ordered, so 5 are left and customers read that number. With 14 ordered 6 are left, and customers read no number.
- **Formula:** max(most - ordered_count, 0) = 5
- **Screens:** SCR-001, SCR-002, SCR-003
- **Server calls:** checkOrder, listBreads, getBread

## RUL-056

The message that the baking list is final comes at 8 in the evening before every open morning, also when nobody has ordered. (A)
- **Exceptions:** A morning that already has sent orders counts as open, also when its day of the week was set to closed or has lost its last bread.
- **Figures:** 8 o'clock in the evening
- **Example:** On Friday at 20:00 the message for Saturday comes, with 1 order as well as with 0 orders. When Saturday is a closed day and has 0 orders, no message for Saturday comes.
- **Screens:** SCR-014, SCR-011

## RUL-057

Order confirmed comes only when the order has arrived at the bakery, and again each time it is sent anew. (A)
- **Screens:** SCR-007, SCR-003
- **Server calls:** sendOrder, changeOrder

## RUL-058

Every kind of message is switched on until the person switches it off, and the choice moves along to a new phone. (A)
- **Screens:** SCR-011
- **Server calls:** getMessageSettings, saveMessageSettings, tellCustomers, verifyCode, saveMyName

## RUL-059

A customer who has switched off Changes to my order counts as not reached when a bread fails or a day is closed. (A)
- **Screens:** SCR-011, SCR-018, SCR-019
- **Server calls:** saveMessageSettings, previewMissingBread, tellCustomers, listNotices, closeDays

## RUL-060

The app asks for the phone's permission to show messages 1 time: customers after their first sent order, owner and helper at their first Baking list. (A)
- **Figures:** 1 time
- **Example:** After the first order sent from a phone it asks 1 time whether messages may come. After the second order it does not ask again, also when the answer was no.
- **Screens:** SCR-007, SCR-014, SCR-011

## RUL-061

The total is the number of each bread times its price, added up; nothing else is added. (A)
- **Example:** 2 rye loaves at 4.20 and 4 rolls at 0.90 cost 12.00.
- **Formula:** sum(count * price) = 1200
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-015, SCR-016
- **Server calls:** checkOrder, sendOrder, changeOrder, getMyOrder, tellCustomers

## RUL-062

Whoever signs in again before the account is deleted at 12 noon keeps the account and all orders. (A)
- **Figures:** 12 o'clock noon
- **Example:** Somebody who is leaving signs in on Saturday at 11:59 and keeps the account. At 12:00 the account is deleted, and the same number starts anew.
- **Screens:** SCR-012, SCR-005
- **Server calls:** verifyCode, deleteAccount

## RUL-063

After signing out no name, no order, no list and no chosen bread of this person is left on the phone. (A)
- **Screens:** SCR-009, SCR-023, SCR-001
- **Server calls:** signOut

## RUL-064

Signing out changes no order: what was sent is baked and waits at the bakery. (A)
- **Screens:** SCR-009
- **Server calls:** signOut

## RUL-065

Take off for tomorrow and Offer again for tomorrow always count for the morning that can be ordered at that moment, and the button names that day, such as “Take off for Sunday”. (A)
- **Screens:** SCR-021, SCR-020
- **Server calls:** getMyBread, takeBreadOff, offerBreadAgain

## RUL-066

A bread can be saved only with a name, its contents, a price above 0, at least 1 baking day and a most of at least 1. (A)
- **Exceptions:** The picture may be missing; the first letter of the name then stands large in its place, in the row and on One bread.
- **Figures:** 0 the price must be higher; 1 baking day at least; 1 piece at least as the most
- **Example:** A price of 1 in the smallest unit can be saved, 0 cannot. 1 baking day is enough, 0 are not. A most of 1 can be saved, 0 cannot.
- **Screens:** SCR-022, SCR-001, SCR-002, SCR-020, SCR-021
- **Server calls:** saveBread, uploadFile

## RUL-067

A removed bread can no longer be ordered from the next open morning on; what is already being baked is still handed over. (A)
- **Screens:** SCR-021, SCR-001, SCR-002
- **Server calls:** sendOrder, previewMissingBread, tellCustomers, removeBread

## RUL-068

The owner can close any morning up to 12 months ahead, and the morning of today until 12 noon. (A)
- **Figures:** 12 months ahead; 12 o'clock noon
- **Example:** On 15 March 2027 the owner can close days up to and including 15 March 2028, but not 16 March 2028. The morning of today can be closed at 11:59, and no longer at 12:00.
- **Screens:** SCR-024, SCR-025
- **Server calls:** listClosedPeriods, checkClosing, closeDays

## RUL-069

When a closed day is opened again, it can be ordered at once; orders that were cancelled for it stay cancelled. (A)
- **Exceptions:** When ordering for that morning has already closed, opening it again brings no ordering back, and the list stays empty.
- **Screens:** SCR-024, SCR-001, SCR-007
- **Server calls:** sendOrder, getMyOrder, listBreads, listClosedPeriods, openAgain

## RUL-070

An access that was added waits without an end until the helper signs in or the owner takes it away. (A)
- **Screens:** SCR-027, SCR-004
- **Server calls:** verifyCode, listHelpers, addHelper, endHelperAccess

## RUL-071

No order can be sent before the owner has saved the address, the phone number, the money and the hours of at least 1 day of the week. (A)
- **Figures:** 1 day of the week at least
- **Example:** With address, phone number, money and the hours of 1 day saved, orders can be sent. With the hours of 0 days, or with 3 of the 4 details, none can be sent.
- **Screens:** SCR-026, SCR-001, SCR-003
- **Server calls:** checkOrder, sendOrder, listBreads, getBakeryDetails, saveBakeryDetails

## RUL-072

A day of the week that is set to closed or has no hours is skipped in ordering like a closed day. (A)
- **Exceptions:** A morning that already has sent orders stays open for them: it takes no new orders, stands on both lists, and its customers can change or cancel until 8 in the evening. The day is closed from the following week on.
- **Figures:** 8 o'clock in the evening
- **Example:** On Monday the owner sets Wednesday to closed. With 1 order already sent for this Wednesday, the morning stays for that order and takes no new one. With 0 orders it is skipped, and Thursday comes after Tuesday.
- **Screens:** SCR-026, SCR-001, SCR-003, SCR-014, SCR-015, SCR-013
- **Server calls:** checkOrder, sendOrder, changeOrder, cancelOrder, getBakingList, listMorningOrders, listBreads, listMyBreads, getBakeryDetails, getMyPickup, saveBakeryDetails

## RUL-073

As long as a customer is not reached, a line on top of Baking list, Morning list and My breads says how many still have to be called. (A)
- **Exceptions:** For a closed day only the owner sees this line.
- **Screens:** SCR-014, SCR-015, SCR-020, SCR-019
- **Server calls:** getBakingList, listMorningOrders, takeBackOrder, listMyBreads, listNotices, markAsCalled, listClosedPeriods

## RUL-074

All closing hours, messages, noon and midnight follow the time at the bakery. It is taken from the owner's phone when the details are saved for the first time, and the owner can correct it. (A)
- **Screens:** SCR-026, SCR-001, SCR-003, SCR-007, SCR-014, SCR-015
- **Server calls:** checkOrder, sendOrder, changeOrder, cancelOrder, getMyOrder, getBakingList, listMorningOrders, collectOrder, takeBackOrder, listWaitingBreads, listBreads, previewMissingBread, tellCustomers, listMyBreads, getMyBread, takeBreadOff, offerBreadAgain, getBakeryDetails, saveBakeryDetails

## RUL-901

At the first opening the app asks for nothing: no question, no sign-in and no permission of the phone. The breads and prices are there at once. (A)
- **Screens:** SCR-001
- **Server calls:** listBreads, getBread

## RUL-902

Looking and choosing leave no trace at the bakery: no screen, no count and no list says who looked at which bread or chose something without sending it. (A)
- **Server calls:** listBreads, getBread

## RUL-903

The bakery gets no message when somebody signs in, comes back on a new phone or changes name or number. It sees a new customer only with their first order. Nothing in the app tells customers or the helper who the owner is. (A)
- **Server calls:** verifyCode, saveMyName, changeMyNumber

## RUL-904

A phone stays signed in without any time limit. It is signed out only by Sign out, by a sign-in with the same number on another phone, by deleting the account, or when the number changes sides between customer and helper. (D: Old customers should not have to look for a code again each week.)
- **Server calls:** verifyCode, refreshSession, signOut, getMe, deleteAccount, addHelper, endHelperAccess

## RUL-905

The app opens on the Baking list for the owner and the helper, and on Bread for tomorrow for everybody else, signed in or not. Without internet too it opens on the same screen, with what was loaded last. (D: The package says it for the owner and for the first opening; the helper works with the same lists.)
- **Exceptions:** Whoever has confirmed a code but saved no name yet comes to Name on the bag first.
- **Screens:** SCR-001, SCR-006, SCR-014
- **Server calls:** getMe

## RUL-906

Until the right code has been typed, nothing is stored about a person for this number, and nobody gets in. The code goes only to the phone with that number. (A)
- **Screens:** SCR-004, SCR-005
- **Server calls:** requestCode, verifyCode, changeMyNumber

## RUL-907

In a name, letters of every language, spaces, hyphens, dots and apostrophes are allowed, and all of them count towards the 2 to 40. Spaces at the beginning and the end are dropped. As long as a name is too short, saving is grey, and a touch says so. (D: Names like O'Neill or Anna-Maria K. must fit, and both screens have to accept the same names.)
- **Figures:** 2; 40
- **Example:** “ Al ” is typed with 4 characters; the spaces at both ends are dropped, 2 are left, and it can be saved. “ A ” leaves 1, so saving is grey. “Anna-Maria O'Neil” counts as 17, with the hyphen, the space and the apostrophe. 40 characters can be saved, 41 cannot.
- **Formula:** typed - outer_spaces = 2
- **Screens:** SCR-006, SCR-010
- **Server calls:** saveMyName, checkNewHelper, addHelper

## RUL-908

Breads, prices and what is still free are loaded anew each time a screen with breads is opened or the app comes back to the front. What was chosen stays chosen. (D: “At the next look” needs one meaning, and a price that changes under the finger would confuse people.)
- **Screens:** SCR-001, SCR-002, SCR-003
- **Server calls:** checkOrder, listBreads, getBread

## RUL-909

The server checks every touch against what stands at the bakery at that moment, not against what the phone last showed. Ticks made without internet count from the moment they were touched. The same touch that arrives twice counts once: one bread, one closing, one access, one message. When owner and helper do the same, the first one counts, and the other phone shows by itself who did it and when. (U)
- **Screens:** SCR-007, SCR-018, SCR-019, SCR-021, SCR-022, SCR-024, SCR-025, SCR-026, SCR-027, SCR-028
- **Server calls:** sendOrder, changeOrder, getSending, cancelOrder, collectOrder, takeBackOrder, tellCustomers, takeBreadOff, offerBreadAgain, removeBread, saveBread, saveMyName, changeMyNumber, deleteAccount, addHelper, endHelperAccess, listNotices, markAsCalled, closeDays, openAgain, saveBakeryDetails

## RUL-910

Owner and helper get no message when an order is sent, changed or cancelled. My breads counts anew at once, the two lists as soon as they show that morning. (A)
- **Screens:** SCR-014, SCR-015, SCR-020
- **Server calls:** sendOrder, changeOrder, cancelOrder, listMyBreads

## RUL-911

A bread failed can be opened from the Baking list and from the Morning list, by owner and helper alike, and leads to the same choice of bread. (S)
- **Screens:** SCR-014, SCR-015
- **Server calls:** listWaitingBreads, previewMissingBread

## RUL-912

Collected and Take back count in the order in which they were touched, also when they come from two phones, and the last touch holds. A touch without an answer from the server is kept like one without internet and sent again until the server confirms it. It counts only once. (D: What happened last at the counter is what is true, no matter which phone found a connection first.)
- **Exceptions:** Two ticks one after the other count as the first one.
- **Screens:** SCR-015, SCR-016
- **Server calls:** collectOrder, takeBackOrder

## RUL-913

An open Baking list, Morning list, Order of a customer and My order renew themselves within 10 seconds, and at once when they are opened; nobody has to touch anything for that. The server gives both lists only to the owner and the helper. (D: “At the same time” needs a number, and two people at one counter can live with 10 seconds.)
- **Exceptions:** Without internet what was loaded last stands there, with the time it was loaded.
- **Figures:** 10
- **Example:** The helper ticks off an order at 08:00:00. The open Morning list of the owner shows it by 08:00:10 at the latest; at 08:00:11 it would be too late.
- **Screens:** SCR-007, SCR-014, SCR-015, SCR-016
- **Server calls:** getMyOrder, listMyOrders, getBakingList, listMorningOrders, getCustomerOrder, collectOrder

## RUL-914

Calls go through the phone's own calling, not through the internet. The app does not tell the other side who calls or about which order. A call changes no order and marks nobody as called, and the app keeps nothing about it: no recording, no note, no list of missed calls. (A)
- **Screens:** SCR-007, SCR-013, SCR-016, SCR-019, SCR-029

## RUL-915

When a device cannot make calls, a touch on Call the bakery or Call customer shows the number in large figures, so that it can be typed on another phone. (D: The package says it only for the bakery's number, but owner and helper can use a tablet just as well.)
- **Screens:** SCR-007, SCR-013, SCR-016, SCR-019, SCR-029

## RUL-916

Wherever a customer's number stands, it is the one confirmed last, also for orders sent before. The older number is not kept. (A)
- **Screens:** SCR-016, SCR-019, SCR-029
- **Server calls:** listMorningOrders, getCustomerOrder, listMissedCustomers, getMe, changeMyNumber, listNotices

## RUL-917

The day a customer reads as the next time for a bread is the next morning on which this bread is baked and the bakery is open. A closed day is skipped, also when it is the only baking day of that week. (A)
- **Screens:** SCR-001, SCR-002
- **Server calls:** getBread

## RUL-918

No message goes out when the days or the most of a bread change, when a bread is sold out, or when it can be ordered again. (A)
- **Server calls:** changeOrder, takeBreadOff, offerBreadAgain, saveBread

## RUL-919

For rolls and every other bread that cannot be sliced, no screen writes sliced or whole; only the number stands there. (D: “40 rolls, whole” would make people wonder whether they forgot to choose something.)
- **Exceptions:** Loaves that were ordered as sliced before the owner changed this keep the word.
- **Screens:** SCR-003, SCR-007, SCR-014, SCR-015, SCR-016
- **Server calls:** checkOrder, getMyOrder, listMyOrders, getBakingList, listMorningOrders, getCustomerOrder

## RUL-920

Every message to a phone goes out once and is not repeated; whether it goes out is settled by the switch as the server has it at that moment. What it says also stands on a screen of the app, so nobody depends on it. No screen says that a message was read. (U)
- **Exceptions:** Order confirmed comes again each time the order is sent anew.
- **Screens:** SCR-007, SCR-011, SCR-014
- **Server calls:** saveMessageSettings, addHelper

## RUL-921

No message goes out in these cases: a customer cancels or does not collect an order; a single order arrives at the bakery; the final baking list changes later; a helper's access ends; somebody deletes their account. Customers hear nothing when ordering closes. There are no e-mails, receipts, reminders or advertising. (A)
- **Server calls:** cancelOrder, deleteAccount, endHelperAccess

## RUL-922

Order confirmed names the morning and every bread with its number. When the same order is sent again, the new message takes the place of the older one for that morning on the phone. (D: Two messages with different breads for the same morning would leave the customer unsure which one counts.)
- **Server calls:** sendOrder, changeOrder

## RUL-923

Baking list is ready says that the list is final, for which morning, and how many pieces for how many orders. The server closes ordering first, then counts, then sends, so the message and the list have the same number. When nobody has ordered, it says that instead. It names no customer. (D: The dough is made from this number, and the message can be read on a locked phone.)

## RUL-924

Touching Baking list is ready opens the Baking list as it is at that moment, also when the message is older. Touching Order confirmed opens My order. (D: A touch on a message always opens something, and nobody should bake from an old number.)
- **Exceptions:** Somebody whose access has ended never gets to a list this way, but to Access ended or, once that was shown, to the breads. Somebody who is signed out signs in first.
- **Screens:** SCR-007, SCR-014, SCR-030
- **Server calls:** getBakingList, getMe, markAccessEndShown

## RUL-925

Leaving bread behind has no consequence in the app: no warning, no limit on ordering, no amount to pay. (A)
- **Screens:** SCR-029

## RUL-926

Collected always ticks off the whole order. When somebody takes only a part, it is settled at the counter, and the total in the app stays as it is. (A)
- **Screens:** SCR-015, SCR-016
- **Server calls:** collectOrder

## RUL-927

The server works out the total from the prices saved with the order, exactly and in the smallest unit of the money. Customer, helper and owner see this same total everywhere. Where the breads of a sent order stand, each has the price for one piece and the price for all its pieces. (D: When each screen adds up by itself, two totals differ by a cent, and without both prices nobody can check the total at the counter.)
- **Exceptions:** Before sending, the total on the phone follows Plus and Minus and the prices loaded last.
- **Example:** A row with 2 rye loaves at 4.20 each shows 4.20 for one piece and 8.40 for all.
- **Formula:** count * price = 840
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-015, SCR-016
- **Server calls:** checkOrder, sendOrder, changeOrder, getMyOrder, listMyOrders, listMorningOrders, getCustomerOrder, tellCustomers

## RUL-928

The owner's account cannot be deleted in the app: no screen offers it to the owner, and the server refuses it. An account cannot be paused either. (A)
- **Screens:** SCR-012
- **Server calls:** deleteAccount

## RUL-929

Address, phone number, hours and the hour from which bread is ready are shown everywhere as they were saved last, also with orders that were already sent. A change of them sends no message to anybody; the owner calls customers who have to know. (A)
- **Exceptions:** The money of an order that was already sent stays as it was.
- **Screens:** SCR-013, SCR-026
- **Server calls:** getBakeryDetails, saveBakeryDetails

## RUL-930

What the owner saves about a bread counts for all customers from that moment on. A screen that is open loads it by itself when there is internet, without losing breads already chosen. (A)
- **Exceptions:** Orders that were already sent stay as they are.
- **Screens:** SCR-001, SCR-020, SCR-021
- **Server calls:** checkOrder, sendOrder, listBreads, saveBread

## RUL-931

Send code, Confirm, Save name, Save, Change number, Take away access, Delete for good and the switches for messages need the internet. Without it they are grey, what was typed stays in the field, and nothing is sent later. As long as the answer to a touch that needs the internet is missing, the screen stays, keeps what was typed and says that it is not known yet whether it has arrived or was saved. It shows neither the old nor the new state as certain. As soon as there is internet the app asks the bakery what stands there and shows that. It never repeats such a touch by itself. The same touch a second time changes nothing more. (D: An owner who wrongly believes a day is closed lets customers come to a closed door.)
- **Screens:** SCR-021, SCR-022, SCR-024, SCR-025, SCR-026, SCR-027, SCR-028, SCR-004, SCR-005, SCR-006, SCR-010, SCR-011, SCR-012, SCR-007, SCR-018, SCR-019
- **Server calls:** saveMessageSettings, requestCode, verifyCode, saveMyName, changeMyNumber, deleteAccount, endHelperAccess, saveBakeryDetails
