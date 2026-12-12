# Sync and email inbox (optional)

The app works without any of this. Setting it up adds two things:

- **Shared expenses sync through Supabase**, so both phones see the same list within seconds.
- **Forward a booking email, and it shows up in the app.** Resend receives the email, the
  `resend-inbound` function reads it with Claude, and the app shows it on Today under
  "From your email". Nothing in the trip changes until you tap Save to booking or Add as task.

No key or password lives in this repo. Keys go into the app (stored on the phone only) or into
Supabase's secret store.

## 1. Supabase (expenses sync)

1. Make a free project at supabase.com.
2. Open **SQL Editor > New query**, paste all of `supabase/schema.sql`, press **Run**.
3. Open **Project Settings > API**. Copy the **Project URL** and the **publishable (anon) key**.
4. In the app: **Info > Sync**, paste both, tap **Make one** for the trip key, then **Connect**.
5. Tap **Copy setup code** and send it privately to the other phone. There, paste it into
   **Use setup code**.

The publishable key alone can't read anything: every call needs the trip key, and the database
stores only a hash of it.

## 2. Resend (forward booking emails)

1. Make a Resend account. Under **Receiving**, note your receiving address (`anything@<id>.resend.app`).
2. Under **API Keys**, make a key with full access.
3. Install the Supabase CLI, then from this `backend` folder:
   ```
   supabase login
   supabase link --project-ref <your project ref>
   supabase functions deploy resend-inbound --no-verify-jwt
   ```
4. In Supabase **Edge Functions > Secrets**, add:
   - `RESEND_API_KEY`: the Resend key
   - `ANTHROPIC_API_KEY`: a Claude API key (console.anthropic.com)
   - `TRIP_KEY`: the trip key from the app (**Info > Sync > Copy trip key**)
   - `ALLOWED_FROM`: the email addresses you forward from, comma separated
5. In Resend **Webhooks**, add the function URL
   `https://<project ref>.supabase.co/functions/v1/resend-inbound` for the event
   `email.received`. Copy its signing secret into the Supabase secret `RESEND_WEBHOOK_SECRET`.
6. Forward a booking email to the receiving address. Pull down on Today to see it.

Mail from any address not in `ALLOWED_FROM` is ignored.

## For whoever builds the app

These features were added straight to `app.js` and `index.html` in this repo in December 2026.
If the app is rebuilt from the separate `trip-app/src` source, copy these changes there first,
or the build will overwrite them.
