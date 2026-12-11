-- 階段 1：會員資料骨架、店家、管理員判斷
create extension if not exists pg_trgm;

create type public.origin_level as enum ('full', 'partial', 'brand_only');
-- full = 全台灣製造，partial = 部分台灣製造，brand_only = 台灣品牌、國外製造
create type public.shop_status as enum ('pending', 'published', 'hidden', 'rejected');
create type public.user_role as enum ('user', 'shop', 'admin');

-- 會員（Supabase Auth 建帳號時自動建一筆）
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  avatar_url   text,
  role         public.user_role not null default 'user',
  is_banned    boolean not null default false,
  onboarded_at timestamptz,
  created_at   timestamptz not null default now()
);

-- 公開只露出暱稱與頭像
create view public.public_profiles as
  select id, display_name, avatar_url from public.profiles;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_banned
  );
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 不自動用 Google／LINE 的真名，預設暱稱「會員」加 6 碼
  insert into public.profiles (id, display_name)
  values (new.id, '會員' || substr(replace(new.id::text, '-', ''), 1, 6));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 商品類別：兩層（大類／小類），店家可多選小類
create table public.categories (
  slug        text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null unique check (char_length(name) between 1 and 20),
  parent_slug text references public.categories (slug) on update cascade,
  sort        int not null default 0,
  is_active   boolean not null default true
);

insert into public.categories (slug, name, parent_slug, sort) values
  ('daily-goods',         '日用品',         null,          1),
  ('towels',              '毛巾',           'daily-goods', 10),
  ('socks',               '襪子',           'daily-goods', 20),
  ('functional-wear',     '機能衣物與護具', 'daily-goods', 30),
  ('shoes',               '鞋子',           'daily-goods', 40),
  ('bags',                '包袋',           'daily-goods', 50),
  ('hats-scarves',        '帽子與圍巾',     'daily-goods', 60),
  ('umbrellas',           '雨傘',           'daily-goods', 70),
  ('bedding',             '寢具',           'daily-goods', 80),
  ('tableware',           '餐具與器皿',     'daily-goods', 90),
  ('tea-ware',            '茶具',           'daily-goods', 100),
  ('drinkware',           '保溫杯與水壺',   'daily-goods', 110),
  ('cookware',            '鍋具與刀具',     'daily-goods', 120),
  ('small-appliances',    '小家電',         'daily-goods', 130),
  ('large-appliances',    '大家電',         'daily-goods', 140),
  ('personal-care',       '洗沐與個人清潔', 'daily-goods', 150),
  ('household-cleaning',  '居家清潔',       'daily-goods', 160),
  ('pest-fragrance',      '防蟲與芳香',     'daily-goods', 170),
  ('storage-tools',       '收納與工具',     'daily-goods', 180),
  ('stationery',          '文具',           'daily-goods', 190),
  ('baby',                '嬰幼兒用品',     'daily-goods', 200),
  ('other',               '其他日用品',     'daily-goods', 999);

create table public.shops (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name              text not null check (char_length(name) between 1 and 80),
  description       text check (char_length(description) <= 1000),
  categories        text[] not null check (cardinality(categories) between 1 and 8),  -- 可多選，值是 categories.slug（小類）
  county            text,
  address           text check (char_length(address) <= 200),
  google_maps_url   text check (google_maps_url ~ '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|(www\.)?google\.com(\.tw)?/maps|maps\.google\.com(\.tw)?/)'),
  latitude          numeric(8,6) check (latitude between 21 and 27),       -- 台澎金馬範圍，選填
  longitude         numeric(9,6) check (longitude between 118 and 123),
  website           text check (website ~ '^https?://'),
  social_links      jsonb not null default '{}'::jsonb,   -- {"instagram": "...", "facebook": "...", "line": "..."}
  is_online_only    boolean not null default false,
  origin_level      public.origin_level not null,         -- 店家自述（階段 1 由 Ivy 依官網判斷）
  origin_note       text check (char_length(origin_note) <= 500),
  evidence_url      text check (evidence_url ~ '^https?://'),
  is_verified       boolean not null default false,
  verified_owner_id uuid references public.profiles (id) on delete set null,
  created_by        uuid references public.profiles (id) on delete set null,
  status            public.shop_status not null default 'pending',
  status_reason     text,                                 -- 退回或隱藏的原因，給新增者看
  search_text       text generated always as (name || ' ' || coalesce(description, '')) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);

create index shops_status_idx   on public.shops (status);
create index shops_categories_gin on public.shops using gin (categories);
create index shops_county_idx   on public.shops (county);
create index shops_origin_idx   on public.shops (origin_level);
create index shops_search_trgm  on public.shops using gin (search_text gin_trgm_ops);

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

-- 類別只能選啟用中的小類，並去重排序
create or replace function public.check_shop_categories()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from unnest(new.categories) as c(slug)
    where not exists (select 1 from categories k
                      where k.slug = c.slug and k.is_active and k.parent_slug is not null)) then
    raise exception 'bad_category';
  end if;
  new.categories := (select array_agg(distinct c order by c) from unnest(new.categories) as c);
  return new;
end;
$$;
create trigger shops_check_categories
  before insert or update of categories on public.shops
  for each row execute function public.check_shop_categories();

-- 權限
alter table public.profiles enable row level security;
alter table public.shops    enable row level security;
alter table public.categories enable row level security;

create policy "公開讀取類別" on public.categories for select using (true);
create policy "管理員管理類別" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "本人或管理員讀取會員資料" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "管理員修改會員" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "本人修改自己的暱稱" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
-- 一般會員只能改暱稱、頭像、onboarded_at，不能改 role 或 is_banned
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url, onboarded_at) on public.profiles to authenticated;

create policy "公開讀取已上架店家" on public.shops
  for select using (status = 'published' or created_by = auth.uid() or public.is_admin());
create policy "管理員新增店家" on public.shops
  for insert with check (public.is_admin());
create policy "管理員修改店家" on public.shops
  for update using (public.is_admin()) with check (public.is_admin());
create policy "管理員刪除店家" on public.shops
  for delete using (public.is_admin());
