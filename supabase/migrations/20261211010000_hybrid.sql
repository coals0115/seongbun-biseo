-- 하이브리드 근거 검색: 벡터 순위와 낱말 순위를 RRF(1/(60+순위))로 합친다. 더하기만 하며 match_documents 는 그대로 둔다.
--   벡터 순위: 코사인 거리 상위 20 (match_documents 와 같다)
--   낱말 순위: 질문 낱말이 제목·본문·PMID 에 들어 있는 조각. 드문 낱말일수록 점수가 크다(ln(1 + 조각 수/그 낱말이 든 조각 수))
--     한국어는 낱말 끝의 흔한 조사를 한 번 뗀다. 부분 문자열(strpos)로 찾아 %, _, 따옴표는 보통 글자다
--   조각이 수백 개라 낱말 검색은 색인 없이 훑는다
--   similarity 는 합친 점수가 아니라 코사인 값이다(match_documents 와 같은 뜻)
-- hnsw.iterative_scan 설정은 vector 확장이 이 세션에 올라와 있어야 안다(20261207020000_harden.sql 와 같다)
select extensions.vector_dims('[1,2]'::extensions.vector);

create or replace function public.hybrid_documents(
  query_text text,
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
  with vec_hits as materialized (
    select d.id, d.embedding <=> query_embedding as distance
    from public.documents d
    where d.embedding is not null
      and (kinds is null or d.kind = any(kinds))
    order by d.embedding <=> query_embedding
    limit 20
  ),
  vec as (
    select h.id, row_number() over (order by h.distance, h.id) as rnk from vec_hits h
  ),
  words as (
    -- 질문 앞 500자에서 낱말 20개까지
    select distinct regexp_replace(
      t.w, '^(.{2,}?)(이랑|이에요|예요|이야|에서|에게|한테|으로|까지|부터|처럼|보다|이나|은|는|이|가|을|를|에|의|도|로|와|과|랑|만|야)$', '\1'
    ) as word
    from regexp_split_to_table(
      lower(normalize(left(coalesce(query_text, ''), 500), NFC)), '[^0-9a-z가-힣α-ω.%_-]+'
    ) as s(raw)
    cross join lateral (select btrim(s.raw, '.-') as w) t
    where length(t.w) >= 2
    limit 20
  ),
  pool as materialized (
    select d.id, lower(d.title || ' ' || d.content || ' ' || coalesce(d.pmid, '')) as hay,
           d.embedding <=> query_embedding as distance
    from public.documents d
    where d.embedding is not null
      and (kinds is null or d.kind = any(kinds))
  ),
  word_df as (
    select w.word, count(*) as df
    from words w join pool p on strpos(p.hay, w.word) > 0
    group by w.word
  ),
  kw_scores as (
    select p.id, p.distance, sum(ln(1 + (select count(*) from pool)::float / f.df)) as score
    from word_df f join pool p on strpos(p.hay, f.word) > 0
    group by p.id, p.distance
  ),
  kw as (
    -- 점수가 같으면 같은 순위. 20개를 자를 때만 벡터가 가까운 것을 먼저 남긴다
    select s.id, rank() over (order by s.score desc) as rnk
    from kw_scores s
    order by s.score desc, s.distance, s.id
    limit 20
  ),
  fused as (
    select coalesce(v.id, w.id) as id,
           coalesce(1.0 / (60 + v.rnk), 0) + coalesce(1.0 / (60 + w.rnk), 0) as rrf
    from vec v full outer join kw w on v.id = w.id
  )
  select d.id, d.doc_id, d.kind, d.title, d.url, d.content,
         (1 - (d.embedding <=> query_embedding))::float as similarity
  from fused f join public.documents d on d.id = f.id
  order by f.rrf desc, d.embedding <=> query_embedding, d.id
  limit least(greatest(k, 1), 20);
$$;

grant execute on function public.hybrid_documents(text, extensions.halfvec, int, text[]) to anon, authenticated;
