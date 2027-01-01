# Green Corner: the golden input (STAND-IN)

A 10-screen plant shop with care reminders, written by hand to test the harness end to end. The Spec agent did not
write it. Screens: welcome, sign in by code, shop, plant, cart, checkout with a pretend payment, order status with a
map, my plants with a care ring and a chart, me, and orders to pack for shop staff. What must work is in
[golden-pass-list.md](golden-pass-list.md).

## Files

- `make_book.py`: the compact definitions (screens, calls, rules, demo rows). Edit this, not the JSON.
- `book/records.json` and `book/START.md`: the book the harness reads, written by `make_book.py`.

## Check and build

From `harness/` (Node 24 on the path):

    LLM_MODE=practice node src/cli/main.ts check ../docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book \
      --country IN --currency INR --allow-unverified-hash

`--allow-unverified-hash` is needed because a hand-written book has no `run.json`. `build` takes the same book and
flags.

## Copy it and make another app

1. Copy this folder: `cp -R plant-shop my-shop`.
2. In `my-shop/make_book.py` change what you need. One `screen(...)` block is one screen: its texts (`part`), fields
   (`inp`), buttons (`act`, with `call=` for a server call), test lines and who may see it. Server calls are the
   `op(...)` list, kinds of data the `thing(...)` list, demo rows are at `row(...)`.
3. `python3 my-shop/make_book.py`, then run `check` on `my-shop/book`. `check` names each place that does not fit.

Rules that `check` enforces and that are easy to trip over:

- every button that calls the server sends each value the call needs, and has a line for each error of the call;
- a value comes from `typed.<field>`, `route.<name>`, `me.<field>`, `fixed.<value>` or `<call>.<answer>`; a value of a
  list row is `<call>.<list>.<name>`;
- a button that opens a screen with a value hands it over (`hands=[...]`);
- one ID stands for one thing on a screen: a text and a button never share a key.

## What this book asks of the harness

- Sign in by code: the two calls `requestCode` and `signIn`; the server keeps the codes (123456 in tests).
- Two roles: customers and staff; the account thing `Person` holds the role.
- A pretend payment that can be refused: the checkout's choice of card decides.
- `MapView`, `BarChart` and `ProgressRing` of the ready kit parts; one local notification permission.
- Plant photos: a book cannot ship picture files. The rows have none; in a live build the data worker finds them with
  the picture service (needs `PEXELS_API_KEY`), and without it every plant shows the leaf stand-in.
