-- Lets the President do the whole setup in Settings, and runs the daily check from the database. Safe to run twice.
ALTER TABLE auto_connections DROP CONSTRAINT IF EXISTS auto_connections_source_check;
ALTER TABLE auto_connections ADD CONSTRAINT auto_connections_source_check CHECK (source IN ('email', 'sheet', 'ai', 'google', 'timer'));

-- The timer's password is made here and never shown to anyone.
INSERT INTO auto_connections (source, secret, label)
  VALUES ('timer', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'Daily check')
  ON CONFLICT (source) DO NOTHING;

DO $setup$
BEGIN
  IF (SELECT count(*) FROM pg_available_extensions WHERE name IN ('pg_cron', 'pg_net')) < 2 THEN
    RAISE NOTICE 'No timer available here, so none was set.'; RETURN;
  END IF;
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
  -- 20:00 UTC is 7am in Sydney during daylight saving and 6am otherwise.
  PERFORM cron.schedule('sponsor-updates', '0 20 * * *', $job$
    SELECT net.http_get(
      url := 'https://unit-usyd-dashboard.vercel.app/api/cron/sync',
      headers := jsonb_build_object('Authorization', 'Bearer ' || secret),
      timeout_milliseconds := 290000)
    FROM public.auto_connections WHERE source = 'timer'
  $job$);
END $setup$;
