# Trip iPhone app (TestFlight)

A thin native wrapper (Capacitor 9) around the web app at https://watson3975-maker.github.io/trip/.
The app opens that page, so every web update reaches the iPhone app too, with no new TestFlight build.

- **Offline:** `WKAppBoundDomains` (Info.plist) + `ios.limitsNavigationsToAppBoundDomains` turn on service workers
  inside the app, so the existing sw.js keeps it working offline after the first online launch.
  If the very first launch has no internet, `www/offline.html` (bundled) shows a "Try again" page.
- **Face ID:** passkeys don't work inside an app's web view, so shell.js uses the NativeBiometric plugin when it runs
  in the app: the vault key is stored in the iPhone keychain behind Face ID. The password always still works.
- **Opening (Dec 26):** the icon, the launch screen and the page's first frame are one picture: a white plane over
  coral with a soft shadow (night blue with a peach plane in dark mode). `AppIcon` has light, dark and tinted looks,
  `Splash` light and dark. `CapacitorView.swift` keeps the picture over the web view until the page has drawn its own
  copy of it (the page posts `launch`), then the page's opening moves it (`flyOver()` in `shell.js`, sizes in
  `index.html` under OPENING). The build sets `window.__launchPicture`, so the page knows it can start from the full
  picture; older builds have a plain dark launch screen, and there the page fades the picture in first.
- **Reminders:** the page sends its list (check in, leave for the airport, 8am summary) to `CapacitorView.swift`,
  which sets local notifications on the phone. Nothing leaves the phone.
- **Flight alerts (2.19):** pushes from the trip's server (`backend/README.md`, section 5). The page sends `push`
  ({on}) to `CapacitorView.swift`, which asks iOS for permission and registers for remote notifications;
  `AppDelegate.swift` hands the device token back to the page (`window.__pushToken`), which sends it to the server with
  the flights to watch. A tap on an alert calls `window.__pushOpen({no, date})` and the page opens that ticket (a tap
  that starts the app is kept until the page has loaded). `App.entitlements` has `aps-environment`.
  This is done in Swift in the existing files rather than with `@capacitor/push-notifications`: that plugin would need
  vendoring into `ios/vendor/` and takes over the notification delegate that the local reminders already use, so taps
  and in-app banners for both would clash. `App-NoWidget.xcodeproj` signs with `App-NoWidget.entitlements`,
  which has `aps-environment` only (no App Group), so a build without the widget gets pushes too.
- **Phrases out loud (Dec 15):** the page's read-aloud buttons (phrases, interpreter, Show staff) send `say`
  ({text, lang, rate, id} or {stop}) to `CapacitorView.swift`. `Speaker` reads it with AVSpeechSynthesizer under a
  `.playback` / `.spokenAudio` sound session with `.duckOthers`, so it plays with the silent switch on, at full media
  volume, and music only dips while it talks. It calls `window.__sayDone(id)` when done. Builds before Dec 15 fall back
  to the web voice. Built-in AI answers are never read aloud.
- **Trip guide voice typing and keyboard (Dec 16):** the page sends `dictate` ({start, lang, words} / {stop} /
  {cancel}) to `CapacitorView.swift`. `Dictation` uses SFSpeechRecognizer (same engine as keyboard dictation) with the
  trip's names as `contextualStrings`, punctuation on, one session for as long as the mic is on (a new round starts
  when iOS ends one), and sends words back with `window.__dictate(text, final)` / `window.__dictateEnd(reason)`.
  `hideFormAccessoryBar()` removes the up, down and tick bar above the keyboard. Builds before Dec 16 keep the web
  recogniser; the page's Haiku word check after talking works in both.
- **Widget:** `TripWidget/` is a WidgetKit extension (home screen small and medium, lock screen). The page writes a
  short summary to the App Group `group.com.contracapital.eoytrip`, and the widget reads it from there.
  If Xcode can't set up the App Group, `testflight.sh` builds `App-NoWidget.xcodeproj` instead (same app, no widget).
- **Links** to other sites (check-in, claude.ai, maps) open in Safari.
- **No Node needed on the Mac:** Capacitor's iOS sources and the biometric plugin are copied into `ios/vendor/`,
  and `ios/App/App/public`, `capacitor.config.json` and `config.xml` are committed. Just open `ios/App/App.xcodeproj`
  or run `./testflight.sh TEAM_ID`.
- To regenerate with the Capacitor CLI (Node 24+): `npm i && npx cap sync ios`, then put the two vendor paths back in
  `ios/App/CapApp-SPM/Package.swift`.

Bundle ID: `com.contracapital.eoytrip`. iPhone only, portrait.
