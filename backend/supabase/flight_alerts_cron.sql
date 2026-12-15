-- EOY Trip app: run the flight-alerts function every 10 minutes (2.19, Dec 2026)
-- Before running this, store two values in Supabase Vault (SQL Editor, once, with your own values):
--   select vault.create_secret('https://<project ref>.supabase.co/functions/v1/flight-alerts', 'flight_alerts_url');
--   select vault.create_secret('<the same random text as the ALERTS_CRON_SECRET function secret>', 'flight_alerts_secret');
-- Then paste this whole file into the SQL Editor and press Run. Safe to run again (it replaces the schedule).
-- To stop the job: select cron.unschedule('flight-alerts');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('flight-alerts') where exists (select 1 from cron.job where jobname = 'flight-alerts');

select cron.schedule('flight-alerts', '*/10 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'flight_alerts_url'),
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-alerts-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'flight_alerts_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$job$);

-- old alerts and finished flights are cleared once a day
select cron.unschedule('flight-alerts-tidy') where exists (select 1 from cron.job where jobname = 'flight-alerts-tidy');
select cron.schedule('flight-alerts-tidy', '17 3 * * *', $job$
  delete from public.flight_alert_log where at < now() - interval '14 days';
  delete from public.flight_track where date < current_date - 3;
  delete from public.flight_watch where date < current_date - 3;
$job$);
