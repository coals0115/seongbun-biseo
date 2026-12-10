begin;
select plan(37);
select has_table('public','products','products 표');
select has_table('public','documents','documents 표');
select col_type_is('public','documents','embedding','halfvec(2048)','embedding 은 halfvec(2048)');
select has_function('public','match_documents', array['halfvec','integer','text[]'], '근거 검색 RPC');
select is((select count(*)::int from pg_indexes where tablename='documents' and indexdef ilike '%hnsw%halfvec_cosine_ops%'), 1, 'HNSW 인덱스');
-- 두 사용자
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000a','a@t'),('00000000-0000-0000-0000-00000000000b','b@t');
insert into products(id,name,display_name,brand,price,cat,kind,fn_any,inci,inci_pct,tags,url,collected_at) values ('T1','n','n','b',1000,'세럼','k',false,'{}','{}','{}','u',now());
insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000b','T1');
insert into profiles(user_id, skin) values ('00000000-0000-0000-0000-00000000000b','건성');
insert into conversations(id,user_id,title) values ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-00000000000b','b 대화');
create function pg_temp.v(n int, x real) returns extensions.halfvec as $f$
  select (array_agg(case when i = n then x else 1 end order by i)::real[])::extensions.halfvec(2048) from generate_series(1,2048) i
$f$ language sql;
insert into documents(id,doc_id,kind,title,url,chunk,content,embedding) values
  ('D1#0','D1','paper','t1','u',0,'c1',pg_temp.v(1,1)),
  ('D2#0','D2','paper','t2','u',0,'c2',pg_temp.v(1,0)),
  ('D3#0','D3','law','t3','u',0,'c3',pg_temp.v(1,-1)),
  ('D4#0','D4','paper','t4','u',0,'c4',null);
select col_not_null('public','documents','doc_id','documents.doc_id 는 not null');
select ok((select proconfig @> array['hnsw.iterative_scan=relaxed_order'] from pg_proc where proname='match_documents'), 'match_documents 는 HNSW 반복 탐색을 켠다');
select ok(has_table_privilege('anon','public.products','select') and has_table_privilege('anon','public.drugs','select') and has_table_privilege('anon','public.documents','select'), 'anon 은 공개 표 select 권한');
select ok(has_table_privilege('authenticated','public.messages','select,insert,update,delete') and has_table_privilege('authenticated','public.shelf_items','select,insert,update,delete'), 'authenticated 는 개인 표 쓰기 권한(RLS 가 행을 거른다)');
select ok(has_function_privilege('anon','public.match_documents(extensions.halfvec,int,text[])','execute'), 'anon 은 match_documents 실행 권한');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from products where id = 'T1'), 1, '로그인 사용자는 제품을 읽는다');
select is((select count(*)::int from shelf_items), 0, 'A 는 B 의 화장대를 못 본다');
select throws_ok($$insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000b','T1')$$, '42501', null, 'A 는 B 이름으로 못 담는다');
select lives_ok($$insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000a','T1')$$, 'A 는 자기 화장대에 담는다');
select throws_ok($$insert into products(id,name,display_name,brand,price,cat,kind,fn_any,inci,inci_pct,tags,url,collected_at) values ('T2','n','n','b',1,'세럼','k',false,'{}','{}','{}','u',now())$$, '42501', null, '로그인 사용자는 제품을 못 쓴다');
select throws_ok($$insert into messages(id,conversation_id,user_id,role,parts) values ('M1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-00000000000a','user','[]')$$, '42501', null, 'A 는 B 의 대화에 메시지를 못 넣는다');
select is((select count(*)::int from profiles), 0, 'A 는 B 의 프로필을 못 본다');
select is((select count(*)::int from conversations), 0, 'A 는 B 의 대화를 못 본다');
update profiles set skin='지성' where user_id='00000000-0000-0000-0000-00000000000b';
select is((select array_agg(id order by similarity desc) from match_documents(pg_temp.v(1,1), 10)), array['D1#0','D2#0','D3#0'], '유사도 순, 임베딩 없는 행 제외');
select is((select array_agg(id) from match_documents(pg_temp.v(1,1), 10)), array['D1#0','D2#0','D3#0'], '바깥 쿼리도 거리 순으로 돌려준다');
select is((select array_agg(doc_id order by similarity desc) from match_documents(pg_temp.v(1,1), 10)), array['D1','D2','D3'], '문서 단위 id(doc_id)도 돌려준다');
select is((select array_agg(id) from match_documents(pg_temp.v(1,1), 10, array['law'])), array['D3#0'], 'kinds 필터');
select is((select count(*)::int from match_documents(pg_temp.v(1,1), 2)), 2, 'k 개만');
select is((select round(similarity::numeric,3) from match_documents(pg_temp.v(1,1), 1)), 1.000, '가장 가까운 행의 유사도');
reset role;
select is((select skin from profiles where user_id='00000000-0000-0000-0000-00000000000b'), '건성', 'A 는 B 의 프로필을 못 고친다');
set local role anon;
select is((select count(*)::int from products where id = 'T1'), 1, 'anon 은 제품을 읽는다');
select throws_ok($$insert into profiles(user_id) values ('00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'anon 은 profiles 에 못 쓴다');
-- 질문 한도(ask_tick): 직접 못 넣고, 한도를 채운 뒤에는 기록이 늘지 않는다
reset role;
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000c','c@t'),('00000000-0000-0000-0000-00000000000d','d@t');
insert into ask_log(user_id, at) select '00000000-0000-0000-0000-00000000000a', now() from generate_series(1,19);
insert into ask_log(user_id, at) select '00000000-0000-0000-0000-00000000000c', now() - interval '1 hour' from generate_series(1,200);
select is(pg_get_function_result('public.ask_tick()'::regprocedure), 'TABLE(recent integer, day integer)', 'ask_tick 반환 모양 유지');
select is((select count(*)::int from pg_policies where tablename='ask_log' and cmd='INSERT'), 0, 'ask_log insert 정책 없음');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$insert into ask_log default values$$, '42501', null, '로그인 사용자는 ask_log 에 직접 못 넣는다');
select is((select recent from ask_tick()), 20, '10분 20번째까지는 기록하고 통과 값');
select is((select recent from ask_tick()), 21, '20번을 채운 뒤에는 초과 값');
select is((select recent from ask_tick()), 21, '계속 눌러도 같은 값');
select is((select count(*)::int from ask_log), 20, '초과 요청은 기록하지 않는다');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select array[recent, day] from ask_tick()), array[0, 201], '하루 200번을 채우면 하루 초과 값');
select is((select count(*)::int from ask_log), 200, '하루 초과 요청도 기록하지 않는다');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select array[recent, day] from ask_tick()), array[1, 1], '다른 사용자는 그대로 기록한다');
reset role;
select * from finish();
rollback;
