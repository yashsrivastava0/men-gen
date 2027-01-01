# The app on a phone

Written 2027-01-01 (Phase 5). **A design; nothing here was run on a phone.** Prices and rules were read on the vendors' pages that day.

## Verdict

1. **One preview app can load every generated app.** All apps are built from one fixed template, so they share the same
   native code. Only the JavaScript differs.
2. **Your own phone first.** Android costs nothing. iPhone needs Apple's USD 99 a year for an install that lasts.
3. **Do not plan on a public App Store preview app.** Apple's rule against apps that download code stands in the way
   (2.5.2). For customers on iPhone, ask Apple before building anything.

## Today, with no account

The browser preview works on a phone in the same Wi-Fi: `node src/cli/main.ts phone <app>` prints the address. It is the
web version of the app, not the native one.

## The preview app

| Part | Choice |
| --- | --- |
| What it is | an Expo development build (`expo-dev-client`) of the template with **every** native library it pins |
| Built | once in Expo's cloud; again only when the template's native part changes |
| How an app reaches it | the harness publishes the generated app's JavaScript as an update (`eas update`) in the preview app's own Expo project, one branch for each app |
| How a person opens it | a QR code: `<scheme>://expo-development-client/?url=<update address>` |
| Kept in step | the runtime version follows the template (the `fingerprint` policy), so an app that needs other native code is not loaded |
| Rule it puts on the harness | a library added by settings must be JavaScript only, or the preview app is built again |
| The app's server | a phone away from your Wi-Fi needs the app's server on the internet. **Not designed here**: it needs a host and its cost |

No page read says that a development build can load another project's update, which is why every app is published into
the preview app's own project.

Expo Go is not the way for customers: on a real iPhone it opens a development server's project only for the same Expo
account. It may do for your own first look, if the app uses no library Expo Go lacks (not tried).

## Who can get it

| Who | Android | iPhone |
| --- | --- | --- |
| You | install the APK file | a development build on your own phone (Apple membership) |
| A few testers | send them the APK | TestFlight: up to 10,000 testers, each build lasts 90 days, Apple reviews the first |
| Your customers | a download link to the APK, or Google Play | **open question.** TestFlight's terms allow testing your own pre-release app, not passing demos around, and its builds must follow the App Store rules |

The Apple rules that matter: **2.5.2** (no downloaded code that changes what the app does), **4.7** (some HTML5 and
JavaScript "mini apps" are allowed, with an index, consent and moderation; no page says a React Native bundle counts),
**3.2.2(i)** (no store-like collection of apps) and **4.2.6** (template-made apps are rejected unless the content's
owner submits them, or one "picker" app holds all of them). The last line leaves a door; only Apple can say.

## Accounts and costs

| Account | Cost | Needed for |
| --- | --- | --- |
| Expo | free: 15 Android and 15 iOS builds, updates for 1,000 monthly users. Starter USD 19 a month | building the preview app, publishing apps to it |
| Apple Developer | USD 99 a year | any install on an iPhone other than through Expo Go; TestFlight |
| Google Play | USD 25 once | only for the Play Store. A direct APK needs no account today; Google is making developer verification global during 2027, and an unverified APK will then take extra steps to install |

## Your steps, when you want it

1. Open a free Expo account. For iPhone also join the Apple Developer Program.
2. In `harness/template/`: `npx eas-cli@latest login`, then `npx eas-cli@latest build --profile development --platform android` (or `ios`).
3. Install the build on your phone from the link Expo shows.
4. Publish a generated app to it: the step the harness does not have yet.

## Not done

- Nothing was built in Expo's cloud or run on a phone or a simulator (no Xcode on this Mac).
- Publishing a generated app as an update is not written.
- The server for a phone outside your Wi-Fi is not designed.
