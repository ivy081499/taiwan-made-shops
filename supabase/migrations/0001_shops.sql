-- 第一階段：店家資料表（只瀏覽與搜尋）
-- 在 Supabase 後台 SQL Editor 貼上執行，或用 supabase CLI：supabase db push

create extension if not exists pg_trgm;

create type origin_level as enum ('full', 'partial', 'brand_only');
-- full       = 全台灣製造
-- partial    = 部分台灣製造
-- brand_only = 台灣品牌、國外製造

create type shop_status as enum ('published', 'pending', 'hidden');

create table public.shops (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  description   text,
  category      text not null default '日用品',
  county        text,
  address       text,
  website       text,
  social_links  jsonb not null default '{}'::jsonb,
  origin_level  origin_level not null,
  origin_note   text,                -- 產地說明，例如官網或包裝上的標示
  evidence_url  text,                -- 產地證據來源網址
  is_verified   boolean not null default false,
  status        shop_status not null default 'pending',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index shops_category_idx on public.shops (category);
create index shops_county_idx   on public.shops (county);
create index shops_origin_idx   on public.shops (origin_level);
create index shops_name_trgm    on public.shops using gin (name gin_trgm_ops);

-- 自動更新 updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger shops_set_updated_at
before update on public.shops
for each row execute function public.set_updated_at();

-- 權限：所有人只能讀已上架的店家；新增與修改先只開放給後台（service role）
alter table public.shops enable row level security;

create policy "公開讀取已上架店家"
  on public.shops for select
  using (status = 'published');
