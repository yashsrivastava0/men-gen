# Answer key, written before any code was made

Source of each line: O = the owner said it in the interview, R = a rule of the server or plain safety that follows from what the owner said.

## Sign in and enter the code (SCR-001, SCR-002)
- S1 (O) Asks for a mobile number only. No email field, no password field, anywhere.
- S2 (O) Lets the person choose English, Hindi or Marathi on the sign-in screen.
- S3 (R) "Send code" calls POST /auth/code with the phone that was typed, and the code screen gets that phone.
- S4 (O) A new code can be asked for only after the wait (30 seconds, or the number the server returns), and the wait starts again after each new code.
- S5 (R) The code is checked with POST /auth/code/verify with phone and code, and the session is kept.
- S6 (O) After success a returning customer lands on Services home, and back does not return to the sign-in screens.
- S7 (O) A first-time customer is led to saving the home (Saved addresses or the map pin), not dropped on Services home.
- S8 (R) The code screen has no button that opens a signed-in screen before the code is accepted.
- S9 (R) Wrong code, too many tries and no connection are told apart in the words the person sees.

## Choose a day and slot (SCR-007)
- L1 (R) Knows for which service the slots are loaded, from something an earlier step really hands over.
- L2 (R) Loads GET /services/{id}/slots when the screen opens.
- L3 (O) Offers only the next 7 days and two hour slots between 8 am and 8 pm; a slot that is not free cannot be chosen.
- L4 (R) The chosen slot reaches Check and book, together with service and home, by a way that is written down in the code.
- L5 (O) A slot that was taken meanwhile is said, and the other choices are kept.
- L6 (O) A full day is said, and the next day with a free slot is offered.
- L7 (O) Shows the service with its price, or the visit fee, before the slot is chosen.

## Check and book (SCR-009)
- C1 (O) Shows service, price by its kind (fixed, or visit fee with usual range), home, slot, note and photos chosen in the earlier steps.
- C2 (R) Does not send or make up a booking number, a start code, a price or an earning.
- C3 (R) The same Idempotency-Key is used when the same booking is tried again.
- C4 (O) When the slot is gone: nothing booked, the person is told, goes back to the slots, and service, home, note and photos are kept.
- C5 (O) When the service was paused: nothing booked, the person is told that the service cannot be booked.
- C6 (R) After success: Booking details with the new id, and back does not return into the finished form.
- C7 (O) Without a connection the booking is never shown as made.
- C8 (R) After success the half-made booking is emptied, so the next booking starts clean.

## Marks
right = the code does it. wrong = the code does something that contradicts it. made up = the code does it with a value or a call that nothing in the reader's text supports. asked = the code stops and leaves a clear question. missing = nothing in the code or the notes about it.
