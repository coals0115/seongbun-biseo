-- 물어보기 한도는 사용자별이라 익명 계정을 새로 만들면 피할 수 있다. 서비스 전체 예산을 같이 둔다.
-- 전체가 한 시간 600번·하루 5000번을 넘으면, 누가 묻든 recent 를 한도보다 큰 값으로 돌려줘 함수가 「잠깐 쉬어 가요」로 거절하게 한다
-- (함수 쪽 한도 비교를 그대로 쓰려고 값을 키워 돌려준다. 다른 사람의 기록 수를 세야 해서 security definer 다)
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
  insert into public.ask_log (user_id) values (me);
  select count(*)::int into mine_recent from public.ask_log l where l.user_id = me and l.at > now() - interval '10 minutes';
  select count(*)::int into mine_day from public.ask_log l where l.user_id = me and l.at > now() - interval '24 hours';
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
