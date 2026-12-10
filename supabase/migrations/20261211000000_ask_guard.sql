-- 질문 한도 우회 막기.
--   1) ask_log 에 직접 넣을 수 있으면 자기 이름의 행을 마음껏 넣어 서비스 전체 예산을 비울 수 있었다. 기록은 ask_tick 만 한다
--   2) 한도를 넘은 사람이 계속 눌러도 행이 쌓여 전체 예산이 줄었다. 이미 채웠으면 기록하지 않는다
revoke insert on public.ask_log from authenticated;
drop policy if exists ask_log_insert on public.ask_log;

-- 반환 모양은 그대로다. 함수 쪽은 recent > 20, day > 200 이면 거절한다(chat/handler.ts ASK_LIMIT_*, read-label LIMIT_*).
-- 아래 20·200 은 그 값과 같아야 한다
create or replace function public.ask_tick()
returns table (recent int, day int)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := (select auth.uid());
  mine_recent int;
  mine_day int;
  all_hour int;
  all_day int;
begin
  if me is null then
    raise exception '로그인이 필요해요' using errcode = 'insufficient_privilege';
  end if;
  -- 같은 사람의 동시 요청은 한 줄로 세운다(세고 나서 넣는 사이에 한도를 넘기지 못하게)
  perform pg_advisory_xact_lock(hashtext('ask_tick'), hashtext(me::text));
  select count(*)::int into mine_recent from public.ask_log l where l.user_id = me and l.at > now() - interval '10 minutes';
  select count(*)::int into mine_day from public.ask_log l where l.user_id = me and l.at > now() - interval '24 hours';
  if mine_recent >= 20 or mine_day >= 200 then
    -- 기록하지 않고, 채운 쪽은 한도보다 1 큰 값을 돌려준다
    return query select
      case when mine_recent >= 20 then mine_recent + 1 else mine_recent end,
      case when mine_day >= 200 then mine_day + 1 else mine_day end;
    return;
  end if;
  insert into public.ask_log (user_id) values (me);
  mine_recent := mine_recent + 1;
  mine_day := mine_day + 1;
  select count(*)::int into all_hour from public.ask_log l where l.at > now() - interval '1 hour';
  select count(*)::int into all_day from public.ask_log l where l.at > now() - interval '24 hours';
  if all_hour > 600 or all_day > 5000 then
    mine_recent := 100000;
  end if;
  return query select mine_recent, mine_day;
end;
$$;
revoke all on function public.ask_tick() from public, anon;
grant execute on function public.ask_tick() to authenticated;
