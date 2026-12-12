# Trip iPhone app (TestFlight)

A thin native wrapper (Capacitor 9) around the web app at https://watson3975-maker.github.io/trip/.
The app opens that page, so every web update reaches the iPhone app too, with no new TestFlight build.

- **Offline:** `WKAppBoundDomains` (Info.plist) + `ios.limitsNavigationsToAppBoundDomains` turn on service workers
  inside the app, so the existing sw.js keeps it working offline after the first online launch.
  If the very first launch has no internet, `www/offline.html` (bundled) shows a "Try again" page.
- **Face ID:** passkeys don't work inside an app's web view, so shell.js uses the NativeBiometric plugin when it runs
  in the app: the vault key is stored in the iPhone keychain behind Face ID. The password always still works.
- **Opening:** `CapacitorView.swift` keeps the launch picture over the web view until the page has drawn its own copy
  of it (the page posts `launch`), so the logo never blinks out between the launch screen and the page.
- **Links** to other sites (check-in, claude.ai, maps) open in Safari.
- **No Node needed on the Mac:** Capacitor's iOS sources and the biometric plugin are copied into `ios/vendor/`,
  and `ios/App/App/public`, `capacitor.config.json` and `config.xml` are committed. Just open `ios/App/App.xcodeproj`
  or run `./testflight.sh TEAM_ID`.
- To regenerate with the Capacitor CLI (Node 24+): `npm i && npx cap sync ios`, then put the two vendor paths back in
  `ios/App/CapApp-SPM/Package.swift`.

Bundle ID: `com.contracapital.eoytrip`. iPhone only, portrait.
