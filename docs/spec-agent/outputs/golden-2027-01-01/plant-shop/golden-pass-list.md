# Golden app: the pass list (Green Corner, the plant shop)

Mark every line `pass`, `fail` or `did not run`. "Did not run" is never a pass. Never change the book to make a line
pass: a failing line is a fault of the harness (or of the book, and then it is said so).

## Who signs in

| Account | What it has |
| --- | --- |
| `asha.verma@example.com` (customer) | 2 plants in the cart, 6 orders (one in each state), 3 plants to care for |
| `rohan.das@example.com` (customer) | nothing yet |
| `meera.iyer@example.com` (staff) | the open orders to pack |
| any new address | makes a new customer account |

The sign-in code is 123456 in tests; in the preview the demo panel shows it. "Card that is refused" is chosen on the
checkout screen.

## Screens: every button and state

| # | Screen and what is pressed or seen | What must be true | Result |
| --- | --- | --- | --- |
| 1.1 | Welcome opens on a phone that is not signed in | shop name, one line on what it does, "no money moves" | |
| 1.2 | Welcome: Sign in | the sign-in screen opens | |
| 2.1 | Sign in: Send me a code with no email | the button cannot be used and says why | |
| 2.2 | Sign in: Send me a code with `abc` | "That email address does not look right." (or the field's own line) | |
| 2.3 | Sign in: Send me a code | "Code sent.", the code line shows | |
| 2.4 | Sign in: Come in with a wrong code | "That code is not right." and the screen stays | |
| 2.5 | Sign in: Come in with an old code (10 minutes) | "That code has run out." | |
| 2.6 | Sign in: sixth code in 10 minutes | "Too many codes were sent." | |
| 2.7 | Sign in: Come in (Asha) | the shop opens and greets Asha | |
| 2.8 | Sign in: Come in (Meera) | Orders to pack opens, never the shop | |
| 2.9 | Sign in: Back | Welcome | |
| 3.1 | Shop loads | a loading line, then 12 plants with photo (or leaf drawing), name, price | |
| 3.2 | Shop: Anthurium | says Out of stock | |
| 3.3 | Shop: Kind = Succulents, Show these plants | only snake plant, jade, aloe and echeveria | |
| 3.4 | Shop: Only in stock on | Anthurium is gone | |
| 3.5 | Shop: a filter with no match | "No plants match. Try another filter." | |
| 3.6 | Shop: Go to cart, and the count | the cart opens; the count is 3 for Asha | |
| 3.7 | Shop with no internet | a line says so; pressing does nothing harmful | |
| 4.1 | Plant: open Monstera from the shop | photo, names, price, light and water, words, number left | |
| 4.2 | Plant: Add to cart 2 | "Added to your cart.", "2 already in your cart" | |
| 4.3 | Plant: ask for more than are left | "There are not that many left." | |
| 4.4 | Plant: Anthurium | Out of stock; Add to cart cannot be used | |
| 4.5 | Plant: See cart, Back to the shop | the cart; the shop | |
| 4.6 | Plant: a plant that does not exist (a link) | "This plant could not be found." | |
| 5.1 | Cart (Asha) | Money plant x1 and Jade plant x2 with the right total | |
| 5.2 | Cart: One more, One fewer | number and total change at once | |
| 5.3 | Cart: Remove, or One fewer at 1 | the row goes | |
| 5.4 | Cart empty (Rohan) | "Your cart is empty." and Find a plant opens the shop | |
| 5.5 | Cart: Go to checkout | checkout; cannot be used with an empty cart | |
| 6.1 | Checkout with empty name or address | Pay and order cannot be used and says why | |
| 6.2 | Checkout: Card that is refused, Pay and order | the refused line; no order; cart and stock as before | |
| 6.3 | Checkout: Card that works, Pay and order | order status opens at Placed; cart empty; stock lower | |
| 6.4 | Checkout: a plant sold out meanwhile | "Some plants sold out just now.", back to the cart | |
| 6.5 | Checkout: Back to cart | the cart | |
| 7.1 | Order status of a placed order | number, five steps with Placed marked, map with two pins, address, plants, total | |
| 7.2 | Order status of the order on the way | On the way marked, a third pin between shop and door | |
| 7.3 | Order status of the cancelled order | "This order was cancelled.", no steps | |
| 7.4 | Order status: staff move it while it is open | the steps move on by themselves within 15 seconds | |
| 7.5 | Order status: My orders, Back to the shop | Me; the shop | |
| 7.6 | Order status of another customer's order (a link) | "This order could not be found." | |
| 8.1 | My plants (Asha) | 3 cards with photo, nickname, care ring; the Lily says Water now | |
| 8.2 | My plants: the chart | six bars, this week last | |
| 8.3 | My plants: I watered it | ring empties, "Noted.", this week's bar grows by one | |
| 8.4 | My plants: I watered it again the same day | "Already watered today." | |
| 8.5 | My plants: Remind me on, allowed | stays on after leaving and coming back | |
| 8.6 | My plants: Remind me on, refused by the phone | goes back to off, says how to allow it | |
| 8.7 | My plants empty (Rohan) | "No plants yet." and Buy a plant opens the shop | |
| 9.1 | Me (Asha) | name, email, 6 orders with number, state, total, newest first | |
| 9.2 | Me: tap an order | its status screen | |
| 9.3 | Me (Rohan) | "No orders yet." | |
| 9.4 | Me: Sign out | Welcome; opening a customer screen by link goes to Welcome | |
| 9.5 | Me: Delete account, Keep my account | the dialog closes, nothing changed | |
| 9.6 | Me (Asha): Yes, delete my account | refused: an order is still on its way | |
| 9.7 | Me (Rohan): Yes, delete my account | "Your account was deleted.", Welcome; signing in again makes a new, empty account | |
| 10.1 | Orders to pack (Meera) | 4 open orders, oldest first, each with number, name, plants, step | |
| 10.2 | Orders: Start packing on GC-1056 | it shows Being packed | |
| 10.3 | Orders: Packed, Send out, Delivered | one step each; only the fitting button is usable | |
| 10.4 | Orders: Delivered | the order leaves the list; its plants appear in the customer's My plants | |
| 10.5 | Orders: Cancel order, Keep order | nothing changed | |
| 10.6 | Orders: Cancel order, Yes, cancel it | gone from the list; stock back; the customer sees Cancelled | |
| 10.7 | Orders: two staff phones move the same order | the second reads "This order moved on already." | |
| 10.8 | Orders with nothing open | "Nothing to pack. Well done." | |
| 10.9 | Orders: Sign out | Welcome | |
| 10.10 | A customer opens `/staff/orders` | never sees it | |

## Journeys

| # | Journey | Done when | Result |
| --- | --- | --- | --- |
| J1 | Asha: sign in, shop, plant, add, cart, checkout, pay, order status | the order shows as Placed and is in Me | |
| J2 | Asha: pay with the refused card, then with the working card | one order only, made by the second try | |
| J3 | Meera moves J1's order to On the way while Asha watches | Asha sees each step and gets the message | |
| J4 | Meera marks it delivered | it is in Asha's My plants | |
| J5 | Asha: water a plant, turn a reminder on | the ring and chart change; the reminder stays on | |
| J6 | Rohan: sign in, look around, delete the account | all screens show their empty states, then Welcome | |

## Five change wishes

Say each to the built app, one at a time. After each, the screens above that it does not name still pass.

| # | The wish | What must be true after it | Result |
| --- | --- | --- | --- |
| W1 | "Add a search box to the shop that finds plants by name." | typing `snake` shows only the snake plant; empty search shows all; search works together with the kind filter | |
| W2 | "Charge 49 for delivery on orders under 500." | cart and checkout show a delivery line and it is in the total; at 500 and over it says free; old orders keep their totals; the refused card still refuses | |
| W3 | "Let customers mark favourite plants with a heart and show them first." | the heart stays after closing the app; favourites are first in the shop; another account does not see them | |
| W4 | "Show staff a warning for plants with fewer than 3 left." | Orders to pack names them (Areca palm, Anthurium); selling down another plant adds it; customers never see the warning | |
| W5 | "Make the green a deep blue." | every main button and accent is blue in light and dark; all text stays readable; nothing else moved | |

## Only the owner can judge

| # | Question | Result |
| --- | --- | --- |
| O1 | Does it look like a shop you would buy from, not a form? | |
| O2 | Do the photos (or stand-ins) fit the plants? | |
| O3 | Are the words short, friendly and right? | |
| O4 | Is the care ring understood at a glance? | |
| O5 | Do the map and the steps tell where the order is? | |
| O6 | Does it feel quick, with no jumping while it loads? | |
| O7 | Is it good in dark mode and with very large text? | |
| O8 | Could a shop worker pack orders with one hand? | |
