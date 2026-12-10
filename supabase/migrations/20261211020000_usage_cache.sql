-- 응답 캐시 · 사용량 기록 · 운영 현황(13·14주차). 더하기만 한다(있던 표·함수는 그대로).
-- 새 표는 RLS 를 켜고 정책을 두지 않는다. 함수(Edge Function)만 서비스 키로 읽고 쓰고, 질문·답 글은 기록 표에 넣지 않는다

-- 물어보기·사진 읽기 요청 하나에 한 행
create table public.ask_requests (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  fn text not null,
  route text,
  status text not null check (status in ('ok', 'error', 'limited', 'aborted')),
  ms_total int not null default 0,
  llm_calls int not null default 0,
  cache_hits int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  created_at timestamptz not null default now()
);
create index ask_requests_user_idx on public.ask_requests (user_id, created_at);
create index ask_requests_at_idx on public.ask_requests (created_at);

-- 모델·임베딩·도구 호출 하나에 한 행(트레이스). 도구 인자는 길이만
create table public.llm_usage (
  id bigint generated always as identity primary key,
  request_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('llm', 'embed', 'tool')),
  name text not null,
  purpose text not null default '',
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cached boolean not null default false,
  usage_source text,
  ms int not null default 0,
  error text,
  args_len int,
  created_at timestamptz not null default now()
);
create index llm_usage_at_idx on public.llm_usage (created_at);

create table public.llm_cache (
  key text primary key,
  kind text not null check (kind in ('chat', 'embed', 'label')),
  value jsonb not null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  hits int not null default 0,
  last_hit_at timestamptz
);
create index llm_cache_user_idx on public.llm_cache (created_by);

-- NVIDIA Build 는 무료라 실제 요금은 0 이다. 아래는 「같은 모델을 상용 공급사에서 쓰면」의 가정값
create table public.model_prices (
  model text primary key,
  input_per_m_usd numeric not null,
  output_per_m_usd numeric not null,
  source_url text not null,
  checked_on date not null
);
insert into public.model_prices values
  ('nvidia/nemotron-3.5-super-vl-120b-a12b', 0.15, 0.50, 'https://deepinfra.com/nvidia/NVIDIA-Nemotron-3.5-Super-VL', '2026-12-11'),
  ('nvidia/nemotron-3.5-embed-1b', 0.015, 0, 'https://deepinfra.com/nvidia/Nemotron-3.5-Embed-1B-BF16/api', '2026-12-11');

create table public.app_admins (user_id uuid primary key references auth.users (id) on delete cascade);

alter table public.ask_requests enable row level security;
alter table public.llm_usage enable row level security;
alter table public.llm_cache enable row level security;
alter table public.model_prices enable row level security;
alter table public.app_admins enable row level security;
revoke all on public.ask_requests, public.llm_usage, public.llm_cache, public.model_prices, public.app_admins
  from public, anon, authenticated;
grant select, insert, update, delete on public.ask_requests, public.llm_usage, public.llm_cache, public.model_prices, public.app_admins
  to service_role;

-- 캐시 읽기: 만료되지 않은 값을 돌려주면서 적중 수를 올린다(왕복 한 번). 서비스 키 전용
create function public.llm_cache_get(p_key text) returns jsonb
language sql security invoker set search_path = public
as $$
  update public.llm_cache set hits = hits + 1, last_hit_at = now()
  where key = p_key and expires_at > now()
  returning value;
$$;
revoke all on function public.llm_cache_get(text) from public, anon, authenticated;
grant execute on function public.llm_cache_get(text) to service_role;

-- 사용자별 하루 토큰 예산: 지난 24시간 내 물어보기가 쓴 토큰. 사진 읽기는 넣지 않는다
create function public.my_chat_tokens() returns bigint
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(input_tokens + output_tokens), 0)::bigint from public.ask_requests
  where user_id = (select auth.uid()) and fn = 'chat' and created_at > now() - interval '24 hours';
$$;
revoke all on function public.my_chat_tokens() from public, anon;
grant execute on function public.my_chat_tokens() to authenticated;

-- 「내 기록 모두 지우기」: 캐시 값에는 답 글이 있어서 내가 만든 행을 지운다
create function public.erase_my_cache() returns void
language sql security definer set search_path = public
as $$
  delete from public.llm_cache where created_by = (select auth.uid());
$$;
revoke all on function public.erase_my_cache() from public, anon;
grant execute on function public.erase_my_cache() to authenticated;

-- 정리: pg_cron 없이, 요청을 적을 때 100번에 한 번 만료 캐시와 90일 지난 기록을 지운다
create function public.prune_usage() returns trigger
language plpgsql security invoker set search_path = public
as $$
begin
  if random() < 0.01 then
    delete from public.llm_cache where expires_at < now();
    delete from public.llm_usage where created_at < now() - interval '90 days';
    delete from public.ask_requests where created_at < now() - interval '90 days';
  end if;
  return null;
end;
$$;
create trigger ask_requests_prune after insert on public.ask_requests for each statement execute function public.prune_usage();

-- 운영 현황(/ops). 운영자(app_admins)만. 날짜는 한국 시간
create function public.ops_summary(days int default 7) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  n int := least(greatest(coalesce(ops_summary.days, 7), 1), 90);
  today date := (now() at time zone 'Asia/Seoul')::date;
  since timestamptz := (today - (n - 1))::timestamp at time zone 'Asia/Seoul';
  result jsonb;
begin
  if not exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())) then
    raise exception '운영자만 볼 수 있어요' using errcode = '42501';
  end if;
  with r as (
    select *, (created_at at time zone 'Asia/Seoul')::date as d from public.ask_requests where created_at >= since
  ), u as (
    select l.*, (l.created_at at time zone 'Asia/Seoul')::date as d,
      coalesce(l.input_tokens * p.input_per_m_usd + l.output_tokens * p.output_per_m_usd, 0) / 1000000 as cost
    from public.llm_usage l left join public.model_prices p on p.model = l.model
    where l.created_at >= since
  ), req as (
    select d, count(*) as requests,
      count(*) filter (where status = 'error') as errors,
      count(*) filter (where status = 'limited') as limited,
      percentile_cont(0.5) within group (order by ms_total) filter (where status <> 'limited') as ms_p50,
      percentile_cont(0.95) within group (order by ms_total) filter (where status <> 'limited') as ms_p95
    from r group by d
  ), calls as (
    select d, sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
      count(*) as calls, count(*) filter (where cached) as cache_hits, sum(cost) as cost_usd
    from u where kind <> 'tool' group by d
  ), daily as (
    select g.d::date as d,
      coalesce(req.requests, 0) as requests, coalesce(req.errors, 0) as errors, coalesce(req.limited, 0) as limited,
      coalesce(round(req.ms_p50), 0) as ms_p50, coalesce(round(req.ms_p95), 0) as ms_p95,
      coalesce(calls.input_tokens, 0) as input_tokens, coalesce(calls.output_tokens, 0) as output_tokens,
      coalesce(calls.calls, 0) as calls, coalesce(calls.cache_hits, 0) as cache_hits,
      coalesce(round(calls.cost_usd, 6), 0)::float as cost_usd
    from generate_series(today - (n - 1), today, interval '1 day') as g (d)
    left join req on req.d = g.d::date
    left join calls on calls.d = g.d::date
  )
  select jsonb_build_object(
    'days', (select jsonb_agg((to_jsonb(daily) - 'd') || jsonb_build_object('date', to_char(daily.d, 'YYYY-MM-DD')) order by daily.d) from daily),
    'total', (select jsonb_build_object(
      'requests', sum(requests), 'errors', sum(errors), 'limited', sum(limited),
      'input_tokens', sum(input_tokens), 'output_tokens', sum(output_tokens),
      'calls', sum(calls), 'cache_hits', sum(cache_hits), 'cost_usd', sum(cost_usd)) from daily),
    'purposes', coalesce((select jsonb_agg(to_jsonb(x) order by x.tokens desc, x.purpose) from (
      select purpose, sum(input_tokens + output_tokens) as tokens, count(*) as calls from u where kind <> 'tool' group by purpose) x), '[]'),
    'tools', coalesce((select jsonb_agg(to_jsonb(x) order by x.calls desc, x.name) from (
      select name, count(*) as calls, count(*) filter (where error is not null) as errors,
        round(percentile_cont(0.5) within group (order by ms)) as ms_p50
      from u where kind = 'tool' group by name) x), '[]'),
    'recent_errors', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (
      select created_at as at, coalesce(route, fn) as route, status from r where status = 'error'
      order by created_at desc limit 10) x), '[]')
  ) into result;
  return result;
end;
$$;
revoke all on function public.ops_summary(int) from public, anon;
grant execute on function public.ops_summary(int) to authenticated;
