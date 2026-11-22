-- 성분 비서 스키마: 공개 표 3개(제품·의약품·근거), 개인 표 4개, 근거 검색 RPC
create extension if not exists vector with schema extensions;

create table public.products (
  id text primary key,
  name text not null,
  display_name text not null,
  brand text not null,
  price int not null,
  ml numeric,
  cat text not null,
  kind text not null,
  fn_any boolean not null,
  fn text,
  pa text,
  pct numeric,
  inci text[] not null,
  inci_pct jsonb not null,
  tags text[] not null,
  url text not null,
  image_url text,
  collected_at timestamptz not null
);
create index products_cat_idx on public.products (cat);

create table public.drugs (
  id text primary key,
  name text not null,
  company text not null,
  ingredients text not null,
  efficacy text not null,
  class text not null check (class in ('일반의약품','의약외품','의료기기')),
  updated_at timestamptz not null
);

create table public.documents (
  id text primary key,
  kind text not null check (kind in ('paper','law','service')),
  title text not null,
  url text not null,
  pmid text,
  chunk int not null,
  content text not null,
  embedding extensions.halfvec(2048)
);
create index documents_embedding_hnsw_idx on public.documents
  using hnsw (embedding extensions.halfvec_cosine_ops);

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  skin text,
  concerns text[] not null default '{}',
  rules text[] not null default '{}',
  answers jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.shelf_items (
  user_id uuid not null references auth.users on delete cascade,
  product_id text not null references public.products,
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

create table public.messages (
  id text primary key,
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null,
  parts jsonb not null,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.products enable row level security;
alter table public.drugs enable row level security;
alter table public.documents enable row level security;
alter table public.profiles enable row level security;
alter table public.shelf_items enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- 공개 표: 읽기만. 쓰기 정책은 없다(service role 은 RLS 를 건너뛴다)
create policy products_read on public.products for select to anon, authenticated using (true);
create policy drugs_read on public.drugs for select to anon, authenticated using (true);
create policy documents_read on public.documents for select to anon, authenticated using (true);

-- 개인 표: 본인 행만
create policy profiles_own on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy shelf_items_own on public.shelf_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy conversations_own on public.conversations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- FK 검사는 RLS 를 건너뛰므로 대화 소유까지 정책에서 확인한다
create policy messages_own on public.messages for all to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid()))
  );

-- 근거 검색 RPC: 벡터 검색만(키워드 검색을 섞지 않는다)
create function public.match_documents(
  query_embedding extensions.halfvec(2048),
  k int,
  kinds text[] default null
)
returns table (id text, kind text, title text, url text, content text, similarity float)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select d.id, d.kind, d.title, d.url, d.content,
         (1 - (d.embedding <=> query_embedding))::float as similarity
  from public.documents d
  where d.embedding is not null
    and (kinds is null or d.kind = any(kinds))
  order by d.embedding <=> query_embedding
  limit k;
$$;
