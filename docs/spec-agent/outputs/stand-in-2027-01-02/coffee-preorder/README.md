# Kadak Coffee: a coffee pre-order book, written by hand (STAND-IN)

The proof book of Phase 6: the first app a real model builds from start to end. The Spec agent did not write it.

**The app.** Order a coffee ahead from a small café chain in Pune (rupees, English) and pick it up at the counter.
A menu with search and kinds; a drink with size, milk, extras and a price that changes as you choose; a form for café,
time and name; an order that moves on by itself and can be cancelled while it is only placed; the list of orders; favourites.
One customer, no sign-in, no payment in the app, no messages, no photos (every drink is drawn).
Six screens, three kinds of data, ten server calls, five rules, four journeys, three places in the bar.
Demo data: 12 drinks (Espresso tonic is sold out), 3 cafés (Baner is closed), 6 orders (every state).

## The journeys, as a person taps them

1. **Order a coffee.** Menu: touch Cappuccino. Choose Large, Oat, Extra shot, 2 cups: the price says ₹680. Choose pickup.
   FC Road is chosen already; type a name; Place order. The order opens as Placed with ₹680.
   Wait: after one minute it says Being made, two minutes later Ready.
2. **Change of mind.** Orders: touch the order that is Placed. Cancel order, Yes, cancel it. It says it was cancelled.
3. **Pick it up.** Orders: touch the order that is Ready. I have my drink. Collected is the current step; the order is now under Past.
4. **Keep a favourite.** Menu: touch a drink. Touch the heart. Favourites: the drink is there; touch it to open it again.

## It counts as built when all of this was seen

- [ ] Six screens published, none a placeholder; each opened in light and in dark.
- [ ] The four journeys above, tapped to their end.
- [ ] Menu: 12 drinks with prices in rupees; the kind Cold coffee with "latte" in the search leaves only Iced latte; "xyz" says No drink like that.
- [ ] Drink: every choice changes the price at once, and the price is right (RUL-001).
- [ ] Espresso tonic: Sold out on the menu and on its screen; Choose pickup cannot be used.
- [ ] Form: without a name Place order cannot be used and says why; Baner says it is closed and cannot be ordered from.
- [ ] Form with the server failing: Your order was not placed.
- [ ] Order: the total is the same as on the form; Cancel order is there only while Placed, I have my drink only while Ready.
- [ ] Orders: Now shows three, Past shows three; after cancelling and collecting until none is left under Now, its empty line shows.
- [ ] Favourites with no heart left: its empty line and the way to the menu.
- [ ] Every screen has a way back or the bar.

## Files

- `make_book.py`: the compact definitions. `python3 make_book.py` writes the two files below and nothing else.
- `book/records.json`: the book the harness reads (schema `spec.book.v1`).
- `book/START.md`: the short start page the harness needs beside the records.

## Check and build

From `harness/`, with Node 24 on the path:

    node src/cli/main.ts check ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash
    node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash --answers yes

The check says Ready. What it still lists, and why it stays: B2, the book is a stand-in (true); B3, it has no `run.json`,
so no approved hash to compare (allowed by the flag); B21, no report of the Verify agent lies beside it (did not run);
M8, no phone build was looked for (this computer's matter, not the book's).
