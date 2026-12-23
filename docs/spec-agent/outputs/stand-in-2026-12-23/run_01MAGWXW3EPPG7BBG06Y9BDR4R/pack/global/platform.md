# Platform
stack: Expo SDK 58.0.0 (package 58.0.25), React Native 0.88; read on 2026-11-14 from https://docs.expo.dev/versions/latest/ and https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json
at project creation: check the current Expo SDK and the React Native it pins. If they differ from the line above, use the current ones and the module versions that SDK pins, and record the change in your notes. Never pin a bundled module to another version by hand.
capability tiers: A works in the standard Expo flow; B needs a development build, a config plugin, a library outside the SDK's bundled set or a store review step; C is not supported by this stack.
store rules this pack cites:
- POL-ANDROID-NOTIFICATION-PERMISSION (google, checked 2026-11-14): On Android 13 and higher a new install has notifications off until the app asks for the POST_NOTIFICATIONS permission and the person allows it; an app that targets Android 13 or higher controls when the prompt appears.
- POL-APPLE-DELETION (apple, checked 2026-11-14): An app that supports account creation must let people start deletion of the whole account and its personal data from inside the app; deactivation alone is not enough, and the option must be easy to find.
- POL-APPLE-PRIVACY-POLICY (apple, checked 2026-11-14): Every app needs a link to its privacy policy in the store metadata and inside the app in an easily accessible place; the policy must say what data is collected, how, and for what, and explain retention, deletion and revoking consent.
