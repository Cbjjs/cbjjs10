select cron.schedule(
  'email-campaign-send',
  '* * * * *',
  $job$select net.http_post(
    url := 'https://sbrswtbtcsfomnggeugr.supabase.co/functions/v1/email-campaign-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-worker-token', coalesce((select value from public.app_secrets where key = 'email_worker_token'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );$job$
);