# Sync and email inbox (optional)

The app works without any of this. Setting it up adds two things:

- **Shared expenses sync through Supabase**, so both phones see the same list within seconds.
- **Forward a booking email, and it shows up in the app.** Resend receives the email, the
  `resend-inbound` function reads it with Claude, and the app shows it on Today under
  "From your email". Nothing in the trip changes until you tap Save to booking or Add as task.

No key or password lives in this repo. Keys go into the app (stored on the phone only) or into
Supabase's secret store.

## 1. Supabase (expenses sync)

Built in since 12 Dec 2026: the app knows the project URL and its publishable key, and each phone
works out the same trip key from the shared ledger inside its own encrypted trip file, so the trip
key is never in this public repo. Both profiles link up by themselves once `supabase/schema.sql`
has been run. **Info > About this app** shows a trip code that should match on both phones.

If the ledger in the trip files ever changes in a rebuild, the trip key changes with it: both
phones move to the new key and send their entries again by themselves, but update the
`TRIP_KEY` secret below (**Copy trip key** in the app) so emails keep arriving.

Receipt photos on shared expenses need one more step: run `supabase/receipts.sql` in the SQL
Editor the same way. Until then a photo stays on the phone that took it and uploads by itself
once the SQL has run.

Spending that belongs to one person only (My budget, "Estimated and spent") is kept in its own table, see
`supabase/own_spend.sql`. Each phone asks for its own profile only, so these lines never reach the other phone.

To use another project instead, tap **Use another project** in Info and enter its URL, public key
and a trip key (or a setup code from the other phone). That wins over the built-in one.

## 2. Resend (forward booking emails)

1. Make a Resend account. Under **Receiving**, note your receiving address (`anything@<id>.resend.app`).
2. Under **API Keys**, make a key with full access.
3. Put the function in Supabase. From a browser (works on a phone): **Edge Functions > Deploy a
   new function > Via editor**, name it `resend-inbound`, paste all of
   `supabase/functions/resend-inbound/index.ts`, deploy, then turn **Enforce JWT verification** off
   in its settings. Or with the Supabase CLI, from this `backend` folder:
   ```
   supabase login
   supabase link --project-ref <your project ref>
   supabase functions deploy resend-inbound --no-verify-jwt
   ```
4. In Supabase **Edge Functions > Secrets**, add:
   - `RESEND_API_KEY`: the Resend key
   - `ANTHROPIC_API_KEY`: a Claude API key (console.anthropic.com)
   - `TRIP_KEY`: the trip key from the app (**Info > About this app > Copy trip key**)
   - `ALLOWED_FROM`: the email addresses you forward from, comma separated
5. In Resend **Webhooks**, add the function URL
   `https://<project ref>.supabase.co/functions/v1/resend-inbound` for the event
   `email.received`. Copy its signing secret into the Supabase secret `RESEND_WEBHOOK_SECRET`.
6. Forward a booking email to the receiving address. Pull down on Today to see it.

Mail from any address not in `ALLOWED_FROM` is ignored.

## 3. Built-in Claude and live flight status (no keys on the phones)

Since 14 Dec 2026 the app asks Claude and the flight service through two functions in the same
Supabase project, so nobody has to paste an API key into their phone:

- `ai-proxy` adds the `ANTHROPIC_API_KEY` secret (the same one `resend-inbound` uses) and passes
  the guide, taxi card and receipt questions on to Claude, streaming the answer back.
  If an `OPENROUTER_API_KEY` secret is set (since 17 Dec 2026), the questions go to OpenRouter
  instead, by default to `openai/gpt-6-luna` (secrets `AI_MODEL` and `AI_EFFORT` change it). Delete
  that secret to go back to Claude.
- `flight-status` adds the `AERODATABOX_KEY` secret (an api.market key for AeroDataBox) and keeps
  each answer for 4 minutes, so both phones looking at one flight cost one lookup.

Only the trip's phones get in: each request is signed with the trip key, checked against the
`TRIP_KEY` secret. Use is capped: Claude 20 a minute and 400 a day, flights 10 a minute and 60 a
day (change with the optional secrets `AI_PER_MINUTE`, `AI_PER_DAY`, `AI_PER_MONTH`,
`FLIGHT_PER_MINUTE`, `FLIGHT_PER_DAY`, `FLIGHT_PER_MONTH`; 0 means no limit).

Setup: run `supabase/proxy.sql`, deploy both functions with JWT verification off
(`supabase functions deploy ai-proxy --no-verify-jwt`, same for `flight-status`), and add the
secret `AERODATABOX_KEY`. A key saved on a phone in Tools, Settings is still used instead, if any.

## 4. Google day maps for Japan (no keys on the phones)

Japan days in Day by day show a Google map of the whole day: every stop pinned with a photo,
arrows in the order of the day, the hotel, and a tap on a pin for its details. The phones get the
browser key from the `maps-key` function, signed with the trip key like the functions above.

1. In Google Cloud, make a project with billing on, and enable **Maps JavaScript API** and
   **Places API (New)**.
2. Create an API key. Under its restrictions, set Websites to `https://watson3975-maker.github.io/*`
   and limit it to those two APIs. The key is seen by the browser, so these limits are what keep it safe.
3. Add the Supabase secret `GOOGLE_MAPS_KEY` (Edge Functions, Secrets).
4. Deploy `supabase functions deploy maps-key --no-verify-jwt`. It hands out the key at most 30
   times a minute and 300 a day (optional secrets `MAPS_PER_MINUTE`, `MAPS_PER_DAY`, `MAPS_PER_MONTH`).

Check it in Tools, Settings, Google Maps, Check the map. Without the key, stop and stay details
still work, with photos from Wikipedia. Place answers are kept on each phone for 3 weeks, so a
day is looked up once.

## 5. Flight alerts (2.19, pushes to the iPhone app)

The server watches every coming flight and pushes to the iPhone app when the gate or terminal changes, the
departure time moves (it says by how much) or the flight is cancelled, "Boarding in ~40 min, gate X", and a
"leave for the airport" nudge 3 hours before an international flight (2 before a domestic one). A tap on an alert
opens that flight's ticket. The same changes show as a **Flight changes** banner on Today whenever the app is
opened, so it still helps before pushes are set up and in the browser. Each profile has its own switch in
**Tools > Settings > Flight alerts** (on by default).

A phone sends the server only what it needs: flight number and date of each flight to watch, the profile
(`main` or `sam`) and, in the iPhone app, its push token. Nothing else leaves the encrypted trip file.

### What runs where

- `supabase/flight_alerts.sql`: tables `push_devices`, `flight_watch`, `flight_track` (last status seen and what was
  last told, so an alert fires only on a change and never twice), `flight_alert_log` (for the banner) and
  `flight_alert_job`, plus the two functions the phones call, `flight_alerts_register` and `flight_alerts_pull`.
- `supabase/functions/flight-alerts/`: the job. `logic.ts` decides what is news, `job.ts` runs one round,
  `apns.ts` sends to Apple, `index.ts` wires it to the database.
- `supabase/flight_alerts_cron.sql`: pg_cron calls the job every 10 minutes.

How often the flight service is asked (one lookup serves both phones, and shares flight-status's 4 minute cache):
every 10 minutes from 24 hours before departure until it leaves, every 6 hours one to two days out, never earlier,
and never again once it has left or is cancelled. About 145 lookups for each flight, capped at 300 a day for the
whole trip (`WATCH_PER_DAY`). These are counted apart from the phones' own flight-status lookups.

### Setup, once

1. **Apple push key.** On developer.apple.com, **Certificates, IDs & Profiles > Keys > +**, name it "Trip push",
   tick **Apple Push Notifications service (APNs)**, Continue, Register, and **Download** the `AuthKey_XXXXXXXXXX.p8`
   file (it can be downloaded only once). Note the **Key ID** (10 characters) and your **Team ID** (top right, or
   Membership details). Keep the file out of this repo.
2. **Tables.** In Supabase **SQL Editor**, run `supabase/flight_alerts.sql` (after `schema.sql` and `proxy.sql`,
   which already ran). Safe to run again.
3. **Secrets.** In Supabase **Edge Functions > Secrets** (or with the CLI below), add:
   - `APNS_KEY`: the whole text of the `.p8` file, including the BEGIN and END lines
   - `APNS_KEY_ID`: the Key ID
   - `APNS_TEAM_ID`: the Team ID
   - `ALERTS_CRON_SECRET`: any long random text, for example from `openssl rand -hex 32`
   - `AERODATABOX_KEY` is already there for flight-status and is used again.

   Optional: `APNS_TOPIC` (default `com.contracapital.eoytrip`), `APNS_SANDBOX=1` (try Apple's sandbox first, only
   for an app installed straight from Xcode), `WATCH_PER_DAY` (default 300), `WATCH_PER_MONTH` (default 0, no
   limit), `WATCH_NEAR_MIN` (default 10), `WATCH_FAR_HOURS` (default 6).

   With the CLI, from this `backend` folder:
   ```
   supabase secrets set APNS_KEY="$(cat ~/Downloads/AuthKey_XXXXXXXXXX.p8)" APNS_KEY_ID=XXXXXXXXXX APNS_TEAM_ID=YYYYYYYYYY
   supabase secrets set ALERTS_CRON_SECRET="$(openssl rand -hex 32)"
   ```
4. **Deploy** the function with JWT verification off (it checks `ALERTS_CRON_SECRET` itself):
   ```
   supabase functions deploy flight-alerts --no-verify-jwt
   ```
   Or in the browser: **Edge Functions > Deploy a new function > Via editor**, name it `flight-alerts`, add the four
   files `index.ts`, `job.ts`, `logic.ts` and `apns.ts` from `supabase/functions/flight-alerts/` (not the
   `.test.ts` files), deploy, then turn **Enforce JWT verification** off.
5. **Schedule it.** In the SQL Editor, store the function's address and the same secret text in Vault, once:
   ```
   select vault.create_secret('https://ftlqfttgxlspsjipcttj.supabase.co/functions/v1/flight-alerts', 'flight_alerts_url');
   select vault.create_secret('<the ALERTS_CRON_SECRET text>', 'flight_alerts_secret');
   ```
   then run `supabase/flight_alerts_cron.sql`. It turns on pg_cron and pg_net (also under **Database >
   Extensions**) and calls the job every 10 minutes. Check it under **Integrations > Cron**; stop it with
   `select cron.unschedule('flight-alerts');`.
6. **iPhone app.** A new TestFlight build is needed for pushes (see `native/README.md`): open the app, allow
   notifications, and **Tools > Settings > Flight alerts** shows "Notifications on this iPhone are on".
7. **Test.** Send a test push to every phone with alerts on:
   ```
   curl -X POST https://ftlqfttgxlspsjipcttj.supabase.co/functions/v1/flight-alerts \
     -H "x-alerts-secret: <the ALERTS_CRON_SECRET text>" -H "content-type: application/json" -d '{"test": true}'
   ```
   The answer lists each phone with `ok: true`, or Apple's reason. A run without `test` does one round and reports
   how many flights it looked at and what it sent; the function's **Logs** show any errors.

Until the APNs secrets are set, the job still runs and logs changes, so the banner on Today works; it sends no
pushes. While the job is running and pushes work, the phone's own "leave for the airport" reminders for flights
step aside for the server's, which know about delays.

### Tests

The decision logic (what is news, when to look again), one job round and the APNs token have tests:
```
node --test backend/supabase/functions/flight-alerts/*.test.ts
```
(Node 22.18 or newer; `deno test backend/supabase/functions/flight-alerts/` works too.)

## For whoever builds the app

These features were added straight to `app.js` and `index.html` in this repo in December 2026.
If the app is rebuilt from the separate `trip-app/src` source, copy these changes there first,
or the build will overwrite them.
