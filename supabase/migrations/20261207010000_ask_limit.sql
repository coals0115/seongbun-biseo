-- 물어보기 사용량 기록: 한 사람이 짧은 시간에 너무 많이 물으면 함수가 거절한다(LLM 키 남용 막기)
create table if not exists public.ask_log (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  at timestamptz not null default now()
);
create index if not exists ask_log_user_at_idx on public.ask_log (user_id, at desc);
alter table public.ask_log enable row level security;

-- 본인 행을 넣고 읽기만 한다. 고치기·지우기 정책이 없어서 기록을 지워 한도를 피할 수 없다
drop policy if exists ask_log_insert on public.ask_log;
create policy ask_log_insert on public.ask_log for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists ask_log_read on public.ask_log;
create policy ask_log_read on public.ask_log for select to authenticated using (user_id = (select auth.uid()));
grant select, insert on public.ask_log to authenticated;

-- 질문 하나를 기록하고, 방금 것까지 포함한 최근 10분·24시간 질문 수를 돌려준다
create or replace function public.ask_tick()
returns table (recent int, day int)
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.ask_log default values;
  return query
    select
      (select count(*)::int from public.ask_log l where l.user_id = (select auth.uid()) and l.at > now() - interval '10 minutes'),
      (select count(*)::int from public.ask_log l where l.user_id = (select auth.uid()) and l.at > now() - interval '24 hours');
end;
$$;
grant execute on function public.ask_tick() to authenticated;
