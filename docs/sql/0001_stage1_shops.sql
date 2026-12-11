-- 階段 1：會員資料骨架、網站設定、商品類別、店家、商品、政府標章資料、搜尋、管理員判斷
create extension if not exists pg_trgm;

create type public.origin_level as enum ('made_in_taiwan', 'processed_in_taiwan', 'taiwan_brand', 'not_taiwan');
-- made_in_taiwan = 台灣製造（在台完全生產或完成實質轉型，原料可進口）
-- processed_in_taiwan = 台灣加工（在台加工、組裝、分裝，但未達實質轉型或拿不出證據）
-- taiwan_brand = 台灣品牌、國外製造
-- not_taiwan = 非台灣製造
create type public.origin_verification as enum ('official', 'evidence', 'self_declared');
-- official = 官方驗證（有效 MIT 微笑標章），evidence = 有證據，self_declared = 店家自述
create type public.shop_status as enum ('pending', 'published', 'hidden', 'rejected');
-- 店家角色可多選：門市或網店（store）、製造商（maker），同一家可以兩個都是
create type public.shop_role as enum ('store', 'maker');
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

-- 網站設定：會改的門檻集中在這裡（後台可改）
create table public.site_settings (
  key        text primary key,
  value      jsonb not null,
  note       text,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (key, value, note) values
  ('review_bad_max_stars', '2', '幾星以下算負評（含）。2 = 1～2 星負評、3～5 星好評'),
  ('report_hide_threshold', '3', '同一家店有幾個不同的人檢舉還沒處理，就先自動隱藏等管理員看'),
  ('new_account_review_hours', '24', '新帳號建立後幾小時內不能寫評論（防洗評）');

create or replace function public.review_bad_max_stars()
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from public.site_settings where key = 'review_bad_max_stars'), 2);
$$;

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
  roles             public.shop_role[] not null default '{store}'
                    check (cardinality(roles) between 1 and 2),         -- 店家、製造商，可多選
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
  origin_levels     public.origin_level[] not null        -- 可多選：同一家店可能賣不同產地等級的商品
                    check (cardinality(origin_levels) between 1 and 4)
                    check (origin_levels && array['made_in_taiwan', 'processed_in_taiwan', 'taiwan_brand']::public.origin_level[]),
  origin_verification public.origin_verification not null default 'self_declared',  -- 可信度，只有管理員能改
  tax_id            text unique check (tax_id ~ '^[0-9]{8}$'),  -- 統一編號，選填，用來對 MIT 標章清單
  company_name      text check (char_length(company_name) <= 100),  -- 公司登記名稱，選填
  registered_address text check (char_length(registered_address) <= 200),  -- 公司登記地址（政府資料），不一定是門市
  factory_reg_no    text check (char_length(factory_reg_no) <= 20),      -- 工廠登記編號，選填，「有證據」的依據之一
  data_sources      text[] not null default '{manual}'                  -- 資料從哪來，可多個
                    check (data_sources <@ array['manual', 'seed_sheet', 'gov_mit', 'user', 'shop_owner']
                           and cardinality(data_sources) >= 1),
  gov_synced_at     timestamptz,                                         -- 最後一次和政府資料比對的時間
  origin_note       text check (char_length(origin_note) <= 500),
  evidence_url      text check (evidence_url ~ '^https?://'),
  is_verified       boolean not null default false,
  verified_owner_id uuid references public.profiles (id) on delete set null,
  created_by        uuid references public.profiles (id) on delete set null,
  confirmed_via     text check (confirmed_via in ('admin', 'claim', 'gov_data')),  -- 空的 = 未確認
  confirmed_at      timestamptz,
  status            public.shop_status not null default 'published',  -- 新增就上架，檢舉多了才隱藏
  status_reason     text,                                 -- 退回或隱藏的原因，給新增者看
  search_text       text generated always as (name || ' ' || coalesce(company_name, '') || ' ' || coalesce(description, '')) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check ((confirmed_via is null) = (confirmed_at is null))
);

create index shops_status_idx   on public.shops (status);
create index shops_roles_gin    on public.shops using gin (roles);
create index shops_categories_gin on public.shops using gin (categories);
create index shops_county_idx   on public.shops (county);
create index shops_origin_gin   on public.shops using gin (origin_levels);
create index shops_verification_idx on public.shops (origin_verification);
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

-- 類別只能選啟用中的小類；類別與產地等級都去重排序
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
  new.origin_levels := (select array_agg(distinct o order by o) from unnest(new.origin_levels) as o);
  return new;
end;
$$;
create trigger shops_check_categories
  before insert or update of categories, origin_levels on public.shops
  for each row execute function public.check_shop_categories();

-- 商品：屬於一家店或製造商（政府 MIT 資料的商品掛在製造商下），每個商品有自己的產地等級（單選）
create table public.products (
  id                  uuid primary key default gen_random_uuid(),
  shop_id             uuid not null references public.shops (id) on delete cascade,
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                text not null check (char_length(name) between 1 and 100),
  brand               text check (char_length(brand) <= 60),
  model               text check (char_length(model) <= 60),
  category            text not null references public.categories (slug) on update cascade,  -- 小類
  description         text check (char_length(description) <= 1000),
  origin_level        public.origin_level not null,
  origin_verification public.origin_verification not null default 'self_declared',
  origin_note         text check (char_length(origin_note) <= 500),
  evidence_url        text check (evidence_url ~ '^https?://'),
  product_url         text check (product_url ~ '^https?://'),     -- 店家的商品頁或購買頁
  price_twd           int check (price_twd >= 0),                   -- 參考價，選填
  image_path          text,                                         -- Cloudflare R2 物件 key：product-images/<user_id>/<uuid>.webp
  data_sources        text[] not null default '{manual}'
                      check (data_sources <@ array['manual', 'seed_sheet', 'gov_mit', 'user', 'shop_owner']
                             and cardinality(data_sources) >= 1),
  created_by          uuid references public.profiles (id) on delete set null,
  status              public.shop_status not null default 'published',
  status_reason       text,
  search_text         text generated always as
                      (name || ' ' || coalesce(brand, '') || ' ' || coalesce(model, '') || ' ' || coalesce(description, '')) stored,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index products_shop_idx     on public.products (shop_id, status);
create index products_category_idx on public.products (category);
create index products_origin_idx   on public.products (origin_level);
create index products_search_trgm  on public.products using gin (search_text gin_trgm_ops);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- 商品類別要是啟用中的小類
create or replace function public.check_product_category()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from categories k
                  where k.slug = new.category and k.is_active and k.parent_slug is not null) then
    raise exception 'bad_category';
  end if;
  return new;
end;
$$;
create trigger products_check_category
  before insert or update of category on public.products
  for each row execute function public.check_product_category();

-- 政府標章資料：一筆是一個通過驗證的產品，用統編對到店家（一家店可有很多筆）
create type public.cert_scheme as enum ('mit_smile', 'mit_gold');
create table public.certifications (
  id               uuid primary key default gen_random_uuid(),
  shop_id          uuid references public.shops (id) on delete set null,  -- 對不到店家時先留空
  product_id       uuid references public.products (id) on delete set null,  -- 對到站上的商品時填
  scheme           public.cert_scheme not null,
  cert_no          text not null,                      -- 標章編號
  tax_id           text check (tax_id ~ '^[0-9]{8}$'), -- 獲證業者統編
  company_name     text,                               -- 獲證業者
  industry         text,                               -- 產業別，原文保留
  product_name     text,
  product_model    text,
  brand            text,
  valid_until      date,                               -- 產品效期，過期就不算官方驗證
  source_dataset   text not null,                      -- 例：data.gov.tw/dataset/6027
  source_record_id text,                               -- 原始資料的序號
  fetched_at       timestamptz not null default now(),
  raw              jsonb not null default '{}'::jsonb  -- 原始那一列，欄位改版也不掉資料
);
create unique index certifications_uniq on public.certifications (scheme, cert_no, coalesce(product_model, ''));
create index certifications_shop_idx on public.certifications (shop_id);
create index certifications_tax_idx  on public.certifications (tax_id);
create index certifications_product_idx on public.certifications (product_id);

-- 依政府資料更新可信度：有有效標章就設官方驗證、補上「台灣製造」，還沒確認的店標成「已確認（政府資料）」；
-- 原本是官方驗證但標章都過期了，就降回店家自述，等管理員再看。
-- 由匯入腳本（service role）或管理員呼叫；不傳參數就全部重算。
create or replace function public.sync_shop_verification(p_shop_id uuid default null)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  -- 先用統編把還沒對到店家的標章接上
  update public.certifications c set shop_id = s.id
    from public.shops s
   where c.shop_id is null and c.tax_id is not null and c.tax_id = s.tax_id
     and (p_shop_id is null or s.id = p_shop_id);

  update public.shops s set
    origin_verification = case
      when v.has_valid then 'official'::public.origin_verification
      when s.origin_verification = 'official' then 'self_declared'::public.origin_verification
      else s.origin_verification end,
    origin_levels = case
      when v.has_valid and not ('made_in_taiwan' = any (s.origin_levels))
        then s.origin_levels || 'made_in_taiwan'::public.origin_level
      else s.origin_levels end,
    confirmed_via = case when v.has_valid and s.confirmed_via is null then 'gov_data' else s.confirmed_via end,
    confirmed_at  = case when v.has_valid and s.confirmed_via is null then now() else s.confirmed_at end,
    gov_synced_at = now()
  from (select s2.id,
               exists (select 1 from public.certifications c
                        where c.shop_id = s2.id and c.valid_until >= current_date) as has_valid
          from public.shops s2
         where (p_shop_id is null or s2.id = p_shop_id)
           and (s2.tax_id is not null or s2.origin_verification = 'official'
                or exists (select 1 from public.certifications c where c.shop_id = s2.id))) v
  where s.id = v.id;
  get diagnostics n = row_count;

  -- 商品：對到有效標章就是官方驗證、台灣製造；過期就降回店家自述
  update public.products p set
    origin_verification = case
      when exists (select 1 from public.certifications c
                    where c.product_id = p.id and c.valid_until >= current_date) then 'official'::public.origin_verification
      when p.origin_verification = 'official' then 'self_declared'::public.origin_verification
      else p.origin_verification end,
    origin_level = case
      when exists (select 1 from public.certifications c
                    where c.product_id = p.id and c.valid_until >= current_date) then 'made_in_taiwan'::public.origin_level
      else p.origin_level end
   where (p_shop_id is null or p.shop_id = p_shop_id)
     and (p.origin_verification = 'official'
          or exists (select 1 from public.certifications c where c.product_id = p.id));
  return n;
end;
$$;
revoke execute on function public.sync_shop_verification(uuid) from anon;

-- 可信度排序用：官方驗證 3、有證據 2、店家自述 1
create or replace function public.verify_rank(v public.origin_verification)
returns int language sql immutable as $$
  select case v when 'official' then 3 when 'evidence' then 2 else 1 end;
$$;

-- 兩點距離（公里）
create or replace function public.distance_km(lat1 numeric, lng1 numeric, lat2 numeric, lng2 numeric)
returns numeric language sql immutable as $$
  select case when lat1 is null or lng1 is null or lat2 is null or lng2 is null then null
    else round((6371 * 2 * asin(sqrt(
           power(sin(radians((lat2 - lat1)::float8) / 2), 2)
           + cos(radians(lat1::float8)) * cos(radians(lat2::float8))
             * power(sin(radians((lng2 - lng1)::float8) / 2), 2))))::numeric, 1) end;
$$;

-- 關鍵字裡的 % _ \ 當一般字
create or replace function public.like_escape(p text)
returns text language sql immutable as $$
  select replace(replace(replace(p, '\', '\\'), '%', '\%'), '_', '\_');
$$;

-- 搜尋店家：回傳符合的店家 id（照排序）、距離、總筆數；店家內容再用 id 去 shops 和 shop_stats 拿
-- p_sort：newest 最新、credibility 可信度（階段 2 起同級再看路人回報確認比例、評價）、distance 距離（要傳 p_lat、p_lng）、rating 評價（階段 2 起才有作用）
-- p_roles：只看店家或製造商
-- 預設排序由前端 src/lib/site.ts 的 DEFAULT_SORT 決定，這裡的預設值只是備援
create or replace function public.search_shops(
  p_q          text default null,
  p_cats       text[] default null,
  p_county     text default null,
  p_origins    public.origin_level[] default null,
  p_min_verify public.origin_verification default null,
  p_sort       text default 'newest',
  p_lat        numeric default null,
  p_lng        numeric default null,
  p_limit      int default 24,
  p_offset     int default 0,
  p_roles      public.shop_role[] default null
) returns table (shop_id uuid, distance_km numeric, total_count bigint)
language sql stable security invoker set search_path = public as $$
  select s.id, public.distance_km(p_lat, p_lng, s.latitude, s.longitude), count(*) over ()
    from public.shops s
   where s.status = 'published'
     and (p_q is null or s.search_text ilike '%' || public.like_escape(p_q) || '%')
     and (p_cats is null or s.categories && p_cats)
     and (p_county is null or s.county = p_county)
     and (p_roles is null or s.roles && p_roles)
     and (p_origins is null or s.origin_levels && p_origins)
     and (p_min_verify is null or public.verify_rank(s.origin_verification) >= public.verify_rank(p_min_verify))
   order by
     case when p_sort = 'distance' then public.distance_km(p_lat, p_lng, s.latitude, s.longitude) end asc nulls last,
     case when p_sort = 'credibility' then public.verify_rank(s.origin_verification) end desc,
     s.created_at desc, s.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

-- 搜尋商品：距離用所屬店家的座標
create or replace function public.search_products(
  p_q          text default null,
  p_cats       text[] default null,
  p_origins    public.origin_level[] default null,
  p_min_verify public.origin_verification default null,
  p_shop_id    uuid default null,
  p_sort       text default 'newest',
  p_lat        numeric default null,
  p_lng        numeric default null,
  p_limit      int default 24,
  p_offset     int default 0
) returns table (product_id uuid, distance_km numeric, total_count bigint)
language sql stable security invoker set search_path = public as $$
  select p.id, public.distance_km(p_lat, p_lng, s.latitude, s.longitude), count(*) over ()
    from public.products p join public.shops s on s.id = p.shop_id and s.status = 'published'
   where p.status = 'published'
     and (p_q is null or p.search_text ilike '%' || public.like_escape(p_q) || '%')
     and (p_cats is null or p.category = any (p_cats))
     and (p_origins is null or p.origin_level = any (p_origins))
     and (p_min_verify is null or public.verify_rank(p.origin_verification) >= public.verify_rank(p_min_verify))
     and (p_shop_id is null or p.shop_id = p_shop_id)
   order by
     case when p_sort = 'distance' then public.distance_km(p_lat, p_lng, s.latitude, s.longitude) end asc nulls last,
     case when p_sort = 'credibility' then public.verify_rank(p.origin_verification) end desc,
     p.created_at desc, p.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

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

alter table public.products enable row level security;
create policy "公開讀取已上架商品" on public.products
  for select using (
    (status = 'published' and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'published'))
    or created_by = auth.uid() or public.is_admin());
create policy "管理員管理商品" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- 商品圖放 Cloudflare R2（見 HANDOFF「照片與影片」），不用 Supabase Storage

alter table public.site_settings  enable row level security;
alter table public.certifications enable row level security;
create policy "公開讀取設定" on public.site_settings for select using (true);
create policy "管理員改設定" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());
create policy "公開讀取標章資料" on public.certifications for select using (true);
create policy "管理員管理標章資料" on public.certifications
  for all using (public.is_admin()) with check (public.is_admin());
-- 匯入腳本用 service role 寫入 certifications，不受 RLS 限制

-- ===== 店家社群與網路商店連結（店家自己填；路人可提供，標未確認）=====
create type public.link_kind as enum (
  'instagram', 'facebook', 'threads', 'line_oa', 'youtube', 'tiktok',
  'website', 'shopee', 'pinkoi', 'momo', 'yahoo_store', 'other_store');

-- 只收 https、不收帳密與連接埠；社群與平台類型要對上官方網域
create or replace function public.link_host_ok(p_kind public.link_kind, p_url text)
returns boolean language plpgsql immutable set search_path = public as $$
declare v_host text;
begin
  if p_url !~ '^https://[A-Za-z0-9.-]+(/[^[:space:]]*)?$' or char_length(p_url) > 500 then return false; end if;
  v_host := lower(substring(p_url from '^https://([A-Za-z0-9.-]+)'));
  return case p_kind
    when 'instagram'   then v_host in ('instagram.com', 'www.instagram.com')
    when 'facebook'    then v_host in ('facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com')
    when 'threads'     then v_host in ('threads.net', 'www.threads.net', 'threads.com', 'www.threads.com')
    when 'line_oa'     then v_host in ('line.me', 'page.line.me', 'lin.ee')
    when 'youtube'     then v_host in ('youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be')
    when 'tiktok'      then v_host in ('tiktok.com', 'www.tiktok.com')
    when 'shopee'      then v_host in ('shopee.tw')
    when 'pinkoi'      then v_host in ('pinkoi.com', 'www.pinkoi.com')
    when 'momo'        then v_host in ('momoshop.com.tw', 'www.momoshop.com.tw')
    when 'yahoo_store' then v_host in ('tw.bid.yahoo.com', 'tw.mall.yahoo.com', 'tw.buy.yahoo.com')
    else v_host ~ '^([a-z0-9-]+\.)+[a-z]{2,}$'   -- website、other_store：任何正常網域
  end;
end;
$$;

create table public.shop_links (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops (id) on delete cascade,
  kind       public.link_kind not null,
  url        text not null check (public.link_host_ok(kind, url)),
  label      text check (char_length(label) <= 40),          -- 例如「蝦皮旗艦店」
  source     text not null default 'suggested' check (source in ('owner', 'admin', 'suggested')),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (shop_id, url)
);
create index shop_links_shop_idx on public.shop_links (shop_id);

-- 每家店最多 20 個連結；每人每天最多提供 10 個
create or replace function public.limit_shop_links()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from shop_links where shop_id = new.shop_id) >= 20 then raise exception 'too_many_links'; end if;
  if new.source = 'suggested' and (select count(*) from shop_links
      where created_by = new.created_by and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger shop_links_limit before insert on public.shop_links
  for each row execute function public.limit_shop_links();

alter table public.shop_links enable row level security;
-- 路人提供的「官網」「其他商店」可能是釣魚網站，店家或管理員確認前不公開
create policy "讀取公開連結" on public.shop_links for select using (
  (exists (select 1 from public.shops s where s.id = shop_id and s.status = 'published')
   and (source <> 'suggested' or kind not in ('website', 'other_store')))
  or created_by = auth.uid() or public.is_admin());
create policy "會員提供連結（未確認）" on public.shop_links for insert to authenticated with check (
  source = 'suggested' and created_by = auth.uid()
  and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'published'));
create policy "本人刪除自己提供的連結" on public.shop_links for delete to authenticated
  using (source = 'suggested' and created_by = auth.uid());
create policy "管理員管理連結" on public.shop_links
  for all using (public.is_admin()) with check (public.is_admin());
