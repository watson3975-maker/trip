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

## For whoever builds the app

These features were added straight to `app.js` and `index.html` in this repo in December 2026.
If the app is rebuilt from the separate `trip-app/src` source, copy these changes there first,
or the build will overwrite them.
