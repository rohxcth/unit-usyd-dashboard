-- Runs the daily check again 20 minutes later, in case the first request is lost on the network.
-- Emails already read are skipped, so a second run repeats nothing. Safe to run twice.
DO $second$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.alter_job(job_id := jobid, schedule := '0,20 20 * * *') FROM cron.job WHERE jobname = 'sponsor-updates';
  END IF;
END $second$;
