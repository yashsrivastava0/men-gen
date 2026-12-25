# Phone

## PHN-01 push_remote (A)

- **Asked when:** Right after the parent has touched "Join this move" or, for the parent who invites, "Share the link" and the phone's sharing choice is closed; also when a parent switches on one of the three message switches in Me and the phone was not asked yet.
- **Asks with:** May we send you a message when a task is coming up or late, and when the other parent changes something?
- **If refused:** Everything works; reminders, late tasks and changes are seen when the app is opened. Messages can be allowed later in the phone's settings.
- **iPhone:** The system asks only once; after a no it can only be changed in the phone's settings. Needs an own build and Apple push credentials.
- **Android:** Android 13 and later asks; older versions allow messages without a question. A notification channel is made before asking. Needs an own build and push credentials; it does not work in Expo Go.
- **Expo part (a hint, not a version):** expo-notifications
- **Read more:** https://docs.expo.dev/versions/latest/sdk/notifications/, read 2026-11-14
- **Screens:** SCR-005, SCR-017, SCR-018

## PHN-02 time_zone (S)

- **Expo part (a hint, not a version):** expo-localization

## PHN-03 secure_storage (A)

- **Expo part (a hint, not a version):** expo-secure-store
- **Read more:** https://docs.expo.dev/versions/latest/sdk/securestore/, read 2026-11-14
- **Screens:** SCR-002, SCR-018

## PHN-04 offline_storage (A)

- **Expo part (a hint, not a version):** expo-sqlite
- **Read more:** https://docs.expo.dev/versions/latest/sdk/sqlite/, read 2026-11-14
- **Screens:** SCR-006, SCR-010, SCR-013

## PHN-05 connection_state (A)

- **Expo part (a hint, not a version):** expo-network
- **Screens:** SCR-006, SCR-010, SCR-013

## PHN-06 invitation_link (A)

- **iPhone:** Universal links need the associated domain of the app's web address and an own build.
- **Android:** App links need an intent filter for the web address, a verification file on that domain and an own build.
- **Expo part (a hint, not a version):** expo-linking
- **Screens:** SCR-005, SCR-017

## PHN-07 share_sheet (A)

- **Expo part (a hint, not a version):** React Native Share
- **Screens:** SCR-017

## PHN-08 open_email_app (A)

- **Expo part (a hint, not a version):** expo-linking
- **Screens:** SCR-002, SCR-018

## PHN-09 copy_text (A)

- **Expo part (a hint, not a version):** expo-clipboard
- **Screens:** SCR-002
