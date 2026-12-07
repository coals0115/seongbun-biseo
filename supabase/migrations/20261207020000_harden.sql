-- 권한·크기 조이기. 2026-12-07 점검에서 나온 것:
--   1) anon·authenticated 가 모든 public 표에 INSERT·UPDATE·DELETE·TRUNCATE 권한을 갖고 있었다(행은 RLS 가 막지만 TRUNCATE 는 RLS 대상이 아니다)
--   2) 개인 표에 크기·개수 제한이 없어 익명 사용자가 자기 행으로 얼마든지 넣을 수 있었다
--   3) match_documents 의 k 에 상한이 없었다(k=100000 에 331KB 가 왔다)

-- 1) 권한: 다 거두고 필요한 것만 다시 준다
revoke all on all tables in schema public from anon, authenticated;
grant select on public.products, public.drugs, public.documents, public.ingredients to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.shelf_items, public.conversations, public.messages to authenticated;
grant select, insert on public.ask_log to authenticated;
-- 앞으로 만드는 표도 기본으로는 열지 않는다
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- 2) 개인 표 크기 제한(이미 있는 행은 검사하지 않는다: not valid)
alter table public.profiles
  add constraint profiles_rules_max check (cardinality(rules) <= 300) not valid,
  add constraint profiles_concerns_max check (cardinality(concerns) <= 20) not valid,
  add constraint profiles_skin_len check (skin is null or char_length(skin) <= 20) not valid,
  add constraint profiles_answers_size check (pg_column_size(answers) <= 8000) not valid;
alter table public.messages
  add constraint messages_role_known check (role in ('user', 'assistant')) not valid,
  add constraint messages_parts_size check (pg_column_size(parts) <= 400000) not valid,
  add constraint messages_id_len check (char_length(id) <= 100) not valid;
alter table public.conversations
  add constraint conversations_title_len check (title is null or char_length(title) <= 200) not valid;

-- 한 사람이 가질 수 있는 행 수: 화장대 300, 대화 300, 대화 하나의 메시지 200
create or replace function public.enforce_row_cap()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  n int;
begin
  if tg_table_name = 'shelf_items' then
    select count(*) into n from public.shelf_items where user_id = new.user_id;
    if n >= 300 then raise exception '화장대에는 300개까지 담을 수 있어요' using errcode = 'check_violation'; end if;
  elsif tg_table_name = 'conversations' then
    select count(*) into n from public.conversations where user_id = new.user_id;
    if n >= 300 then raise exception '대화는 300개까지 저장할 수 있어요' using errcode = 'check_violation'; end if;
  elsif tg_table_name = 'messages' then
    select count(*) into n from public.messages where conversation_id = new.conversation_id;
    if n >= 200 then raise exception '대화 하나에는 메시지를 200개까지 저장할 수 있어요' using errcode = 'check_violation'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists shelf_items_cap on public.shelf_items;
create trigger shelf_items_cap before insert on public.shelf_items for each row execute function public.enforce_row_cap();
drop trigger if exists conversations_cap on public.conversations;
create trigger conversations_cap before insert on public.conversations for each row execute function public.enforce_row_cap();
drop trigger if exists messages_cap on public.messages;
create trigger messages_cap before insert on public.messages for each row execute function public.enforce_row_cap();

-- 3) 근거 검색: 한 번에 20개까지만
-- hnsw.iterative_scan 은 vector 확장이 이 세션에 올라와 있어야 아는 설정이다. 함수를 만들기 전에 확장 함수를 한 번 불러 올린다
-- (안 그러면 「permission denied to set parameter "hnsw.iterative_scan"」)
select extensions.vector_dims('[1,2]'::extensions.vector);
create or replace function public.match_documents(
  query_embedding extensions.halfvec(2048),
  k int,
  kinds text[] default null
)
returns table (id text, doc_id text, kind text, title text, url text, content text, similarity float)
language sql
stable
security invoker
set search_path = public, extensions
set hnsw.iterative_scan = relaxed_order
as $$
  with hits as materialized (
    select d.id, d.doc_id, d.kind, d.title, d.url, d.content,
           d.embedding <=> query_embedding as distance
    from public.documents d
    where d.embedding is not null
      and (kinds is null or d.kind = any(kinds))
    order by d.embedding <=> query_embedding
    limit least(greatest(k, 1), 20)
  )
  select h.id, h.doc_id, h.kind, h.title, h.url, h.content, (1 - h.distance)::float as similarity
  from hits h
  order by h.distance;
$$;

-- 물어보기 기록은 이틀 지난 것을 지울 수 있게 색인만 둔다(지우는 일은 운영에서 따로 돌린다)
create index if not exists ask_log_at_idx on public.ask_log (at);
