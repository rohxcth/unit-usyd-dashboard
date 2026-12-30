-- Moves the daily sponsor check to 6pm Sydney time, with a second try at 6:20pm. Safe to run twice.
-- The timer runs on UTC, so it fires at both possible hours and only acts when it is 6pm in Sydney, summer or winter.
DO $evening$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('sponsor-updates', '0,20 7,8 * * *', $job$
      SELECT net.http_get(
        url := 'https://unit-usyd-dashboard.vercel.app/api/cron/sync',
        headers := jsonb_build_object('Authorization', 'Bearer ' || secret),
        timeout_milliseconds := 290000)
      FROM public.auto_connections
      WHERE source = 'timer' AND extract(hour FROM now() AT TIME ZONE 'Australia/Sydney') = 18
    $job$);
  END IF;
END $evening$;
