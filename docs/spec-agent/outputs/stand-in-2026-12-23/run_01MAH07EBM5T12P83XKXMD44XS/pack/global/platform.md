# Platform
stack: Expo SDK 58.0.0 (package 58.0.25), React Native 0.88; read on 2026-11-14 from https://docs.expo.dev/versions/latest/ and https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json
at project creation: check the current Expo SDK and the React Native it pins. If they differ from the line above, use the current ones and the module versions that SDK pins, and record the change in your notes. Never pin a bundled module to another version by hand.
capability tiers: A works in the standard Expo flow; B needs a development build, a config plugin, a library outside the SDK's bundled set or a store review step; C is not supported by this stack.
capabilities this program needs:
- maps Maps with markers (FTR-002, FTR-004): tier A; preview client: yes; for production: yes; Included in Expo Go; no key needed to test there. A release build using Google as the map provider needs a platform key restricted to the app, set through the config plugin, and a rebuild. Not on web.
store rules this pack cites:
- POL-APPLE-DELETION (apple, checked 2026-11-14): An app that supports account creation must let people start deletion of the whole account and its personal data from inside the app; deactivation alone is not enough, and the option must be easy to find.
- POL-APPLE-PURPOSE-STRINGS (apple, checked 2026-11-14): Apps that collect user or usage data need the person's consent, the purpose strings must clearly and completely describe the use of the data, and there must be an easy way to withdraw consent.
