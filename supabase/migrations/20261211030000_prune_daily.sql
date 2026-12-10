-- 개인정보 안내가 약속한 보관 기간(저장 답 7일, 사용 기록 90일)을 지킨다.
-- 요청이 적으면 trigger 의 1% 정리만으로는 지난 행이 남아서, 매일 04:00(KST = 19:00 UTC)에 한 번 더 지운다
create extension if not exists pg_cron;

select cron.schedule(
  'prune-usage-daily',
  '0 19 * * *',
  $$
    delete from public.llm_cache where expires_at < now();
    delete from public.llm_usage where created_at < now() - interval '90 days';
    delete from public.ask_requests where created_at < now() - interval '90 days';
  $$
);
