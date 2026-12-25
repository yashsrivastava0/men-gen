# Phone

## PHN-01 push_remote (A)

- **Asked when:** Customer: right after their first order has arrived, on My order. Owner and helper: the first time they open the Baking list. The app shows its own sentence first and then the phone's question.
- **Asks with:** Customer: "May we send you a message when your order has arrived, when a bread is missing or when the bakery is closed?" Owner and helper: "May we send you a message in the evening when the baking list is ready?"
- **If refused:** Ordering and the lists work as before. The customer sees changes on My order and is called by the bakery; owner and helper open the Baking list themselves.
- **iPhone:** The phone asks only once. After a no, it can be switched on only in the phone's settings. Needs an own build with push credentials.
- **Android:** From Android 13 the question is needed, and a message channel must be set up before it is asked. Needs an own build with push credentials; it does not work in Expo Go.
- **Expo part (a hint, not a version):** expo-notifications
- **Read more:** https://docs.expo.dev/versions/latest/sdk/notifications/, read 2026-11-14
- **Screens:** SCR-007, SCR-014

## PHN-02 camera (A)

- **Asked when:** When the owner chooses to take a new photo while adding or changing a bread.
- **Asks with:** To photograph the bread, the app needs the camera.
- **If refused:** A photo already on the phone can be chosen, or the bread is saved without one and shows the first letter of its name.
- **iPhone:** The question text is set in the app configuration.
- **Android:** The phone's own camera question is shown.
- **Expo part (a hint, not a version):** expo-image-picker
- **Read more:** https://docs.expo.dev/versions/latest/sdk/camera/, read 2026-11-14
- **Screens:** SCR-022

## PHN-03 photos (A)

- **iPhone:** The system's photo picker hands over only the chosen picture, so no permission is asked.
- **Android:** The system photo picker is used; no permission is asked for one chosen picture.
- **Expo part (a hint, not a version):** expo-image-picker
- **Screens:** SCR-022

## PHN-04 phone_call (A)

- **iPhone:** The phone asks once more before it dials.
- **Android:** The dialer opens with the number filled in and the person presses call.
- **Expo part (a hint, not a version):** expo-linking
- **Screens:** SCR-007

## PHN-05 link_to_the_app (A)

- **iPhone:** Opening the app from the link needs a web address of the app and its page in the app shop; neither is known yet.
- **Android:** The same as on iPhone, with the Android shop page.
- **Expo part (a hint, not a version):** expo-linking
- **Screens:** SCR-004

## PHN-06 offline_storage (A)

- **Expo part (a hint, not a version):** expo-sqlite
- **Read more:** https://docs.expo.dev/versions/latest/sdk/sqlite/, read 2026-11-14
- **Screens:** SCR-001, SCR-007

## PHN-07 secure_storage (U)

- **Expo part (a hint, not a version):** expo-secure-store
- **Read more:** https://docs.expo.dev/versions/latest/sdk/securestore/, read 2026-11-14
- **Screens:** SCR-005

## PHN-08 network_state (A)

- **Expo part (a hint, not a version):** expo-network
- **Screens:** SCR-001, SCR-003

## PHN-09 dynamic_type (S)

- **iPhone:** Text follows the size set in the phone; layouts must still fit at the largest sizes.
- **Android:** Text follows the font size set in the phone; layouts must still fit at the largest sizes.
- **Read more:** https://reactnative.dev/docs/text, read 2026-11-14
- **Screens:** SCR-001, SCR-007
