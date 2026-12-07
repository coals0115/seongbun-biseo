-- 제품 수천 개·성분 사전: 인기순 자리, 전성분 검색 인덱스, 성분 사전 표, 서버 쪽 제품 검색
create extension if not exists pg_trgm with schema extensions;

-- 올리브영 인기순 자리(작을수록 인기)와 올리브영 카테고리 이름
alter table public.products add column if not exists rank int;
alter table public.products add column if not exists source_cat text;

-- 「이 성분이 든 제품」: inci && array[...] 를 인덱스로
create index if not exists products_inci_gin on public.products using gin (inci);
create index if not exists products_rank_idx on public.products (rank);
create index if not exists products_name_trgm on public.products
  using gin ((lower(brand || ' ' || display_name)) extensions.gin_trgm_ops);

-- 성분 사전: 전성분 한글 표기 → 영문 이름·배합 목적·정의
create table if not exists public.ingredients (
  name text primary key,
  en text,
  purpose text,
  definition text,
  cas text,
  source text
);
alter table public.ingredients enable row level security;
drop policy if exists ingredients_read on public.ingredients;
create policy ingredients_read on public.ingredients for select to anon, authenticated using (true);
grant select on public.ingredients to anon, authenticated;

-- 제품 이름 검색(물어보기 도구용). 검색어를 띄어쓰기로 나눠 모든 낱말이 브랜드·이름에 있어야 한다. 인기순
create or replace function public.search_products(q text, lim int default 20)
returns setof public.products
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select p.*
  from public.products p
  where coalesce(btrim(q), '') <> ''
    and (
      select bool_and(replace(lower(p.brand || p.display_name), ' ', '') like '%' || replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_') || '%')
      from unnest(string_to_array(lower(btrim(q)), ' ')) as t
      where t <> ''
    )
  order by p.rank nulls last, p.id
  limit least(greatest(lim, 1), 100);
$$;
grant execute on function public.search_products(text, int) to anon, authenticated;
