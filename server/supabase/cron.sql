-- يتشغل مرة وحدة عقب النشر، وبدّل REF برقم المشروع. كل 15 ثانية، والمصدر اللي يتحدث أبطأ نسأله على مهله (every في source.ts)
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('goals-tick', '15 seconds', $$
  select net.http_post(url := 'https://REF.supabase.co/functions/v1/jadwal/tick', timeout_milliseconds := 30000,
    headers := jsonb_build_object('x-tick', (select v #>> '{}' from goals.kv where k = 'tick')), body := '{}'::jsonb)
$$);
select cron.schedule('goals-clean', '10 0 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '1 day';
  delete from goals.live where day < current_date - 3;
  delete from goals.tickets where at < now() - interval '1 day';
  delete from goals.devices where seen < now() - interval '90 days';
  delete from goals.kv where (k like 'used:%' or k like 'hl:%') and at < now() - interval '3 days';
$$);
