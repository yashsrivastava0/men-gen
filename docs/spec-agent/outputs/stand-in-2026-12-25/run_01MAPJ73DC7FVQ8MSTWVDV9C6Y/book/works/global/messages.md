# Messages

## MSG-001 (A)

- **When:** directly after Send code or Send a new code, as a text message
- **To:** ROL-004, ROL-001, ROL-005; the one who typed the number
- **Channel:** text message
- **Text:** “{code} is your code for Morning Bread. Please do not pass it on to anybody.” (key `message.msg_001`)
- **Opens:** SCR-005
- **If messages are refused:** A text message needs no permission in the app. If the code does not arrive, Send a new code sends another one.

## MSG-002 (A)

- **When:** directly after Tell them now, when some bread is left in the order
- **To:** ROL-004; each one who loses loaves but keeps a part of the order
- **Channel:** push
- **Text:** “Sorry, {name}: {missing_count} × {bread_name} missing from your order for {day}. We have the rest for you, and you pay less. Your bakery” (key `message.msg_002`)
- **Opens:** SCR-007
- **With:** order_id=Order.id
- **Switch:** Changes to my order
- **If messages are refused:** No message comes. My order shows the missing loaves crossed out and the lower total when it is opened, and the customer stands under Who was told as not reached, so the owner or helper calls them.

## MSG-003 (A)

- **When:** directly after Tell them now, when nothing is left in the order and ordering for that morning has closed
- **To:** ROL-004; each one whose whole order falls away after ordering has closed
- **Channel:** push
- **Text:** “Sorry, {name}: there is no {bread_name} for you on {day}. Nothing else was in your order, so please do not come for it. Your bakery” (key `message.msg_003`)
- **Opens:** SCR-007
- **With:** order_id=Order.id
- **Switch:** Changes to my order
- **If messages are refused:** No message comes. My order shows that nothing is left in the order when it is opened, and the customer stands under Who was told as not reached, so the owner or helper calls them.

## MSG-004 (A)

- **When:** directly after Close these days, to everybody with an order for one of these days
- **To:** ROL-004; each one whose order is cancelled by the closing
- **Channel:** push
- **Text:** “Sorry, {name}: the bakery is closed on {day}. Your order for that morning is cancelled, you pay nothing. {reason} Your bakery” (key `message.msg_004`)
- **Opens:** SCR-007
- **With:** order_id=Order.id
- **Switch:** Changes to my order
- **If messages are refused:** No message comes. My order shows the order as cancelled when it is opened, and the customer stands under Who was told as not reached, so the owner or helper calls them.

## MSG-005 (A)

- **When:** directly after an order has arrived, also when it was changed and sent again
- **To:** ROL-004; the one who sent the order
- **Channel:** push
- **Text:** “Thank you, {name}. Your order for {day} has arrived: {bread_list}. Your bakery” (key `message.msg_005`)
- **Opens:** SCR-007
- **With:** order_id=Order.id
- **Switch:** Order confirmed
- **If messages are refused:** My order opens as soon as the order has arrived and shows it, so nothing is lost.

## MSG-006 (A)

- **When:** in the evening when ordering closes, when there is at least one order for the next morning
- **To:** ROL-001, ROL-005; owner and helper
- **Channel:** push
- **Text:** “The baking list for {day} is final: {pieces} for {orders}.” (key `message.msg_006`)
- **Opens:** SCR-014
- **Switch:** Baking list is ready
- **If messages are refused:** No message comes. The final numbers stand on the Baking list whenever it is opened after 8 in the evening.

## MSG-007 (A)

- **When:** in the evening when ordering closes, when there is no order for the next open morning
- **To:** ROL-001, ROL-005; owner and helper
- **Channel:** push
- **Text:** “Nobody has ordered bread for {day}. The baking list is empty.” (key `message.msg_007`)
- **Opens:** SCR-014
- **Switch:** Baking list is ready
- **If messages are refused:** No message comes. The empty Baking list says the same when it is opened.

## MSG-008 (A)

- **When:** directly after the owner touches Add helper, as a text message; its link opens My phone number, or the page of the app in the app shop when the phone does not have it
- **To:** ROL-001; the one whose number was added as helper
- **Channel:** text message
- **Text:** “Hello {helper_name}, you can now see the lists of the bakery in the app Morning Bread. Sign in with this phone number: {app_link}” (key `message.msg_008`)
- **Opens:** SCR-004
- **If messages are refused:** A text message needs no permission in the app. If it does not arrive, the owner tells the helper to install Morning Bread and sign in with that number.

## MSG-009 (A)

- **When:** directly after Tell them now, when nothing is left in the order and that morning can still be ordered
- **To:** ROL-004; each one whose whole order falls away while ordering is still open
- **Channel:** push
- **Text:** “Sorry, {name}: there is no {bread_name} for you on {day}, and nothing else was in your order. You can still order another bread in the app. Your bakery” (key `message.msg_009`)
- **Opens:** SCR-007
- **With:** order_id=Order.id
- **Switch:** Changes to my order
- **If messages are refused:** No message comes. My order shows that nothing is left, with the button Order bread, when it is opened, and the customer stands under Who was told as not reached, so the owner or helper calls them.
