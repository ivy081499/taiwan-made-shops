-- 第二、三階段：評論、照片、店家回覆、檢舉、認領
-- 第一階段不需要執行這個檔案，等要做評論功能時再執行。

-- 使用者資料（登入用 Supabase Auth，之後接 Google / LINE）
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null,
  avatar_url    text,
  created_at    timestamptz not null default now()
);

-- 評論：品質分數與產地可信度分開打分，好評壞評都計分
create table public.reviews (
  id                 uuid primary key default gen_random_uuid(),
  shop_id            uuid not null references public.shops (id) on delete cascade,
  user_id            uuid not null references public.profiles (id) on delete cascade,
  quality_score      smallint not null check (quality_score between 1 and 5),
  origin_score       smallint not null check (origin_score between 1 and 5),
  body               text not null,
  origin_evidence    text,           -- 為什麼覺得是／不是台灣製造
  status             shop_status not null default 'published',
  created_at         timestamptz not null default now(),
  unique (shop_id, user_id)          -- 每人每家店只能評一次
);

create table public.review_photos (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references public.reviews (id) on delete cascade,
  storage_path text not null,        -- Supabase Storage 路徑
  created_at  timestamptz not null default now()
);

-- 店家回覆評論（需先認領店家）
create table public.shop_replies (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null unique references public.reviews (id) on delete cascade,
  shop_id     uuid not null references public.shops (id) on delete cascade,
  author_id   uuid not null references public.profiles (id),
  body        text not null,
  created_at  timestamptz not null default now()
);

-- 檢舉不實店家或評論
create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references public.profiles (id),
  shop_id      uuid references public.shops (id) on delete cascade,
  review_id    uuid references public.reviews (id) on delete cascade,
  reason       text not null,
  resolved     boolean not null default false,
  created_at   timestamptz not null default now(),
  check (shop_id is not null or review_id is not null)
);

-- 店家認領
create type claim_status as enum ('pending', 'approved', 'rejected');

create table public.shop_claims (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops (id) on delete cascade,
  user_id      uuid not null references public.profiles (id),
  proof        text not null,         -- 證明文件說明或連結
  status       claim_status not null default 'pending',
  created_at   timestamptz not null default now()
);

-- 權限
alter table public.profiles      enable row level security;
alter table public.reviews       enable row level security;
alter table public.review_photos enable row level security;
alter table public.shop_replies  enable row level security;
alter table public.reports       enable row level security;
alter table public.shop_claims   enable row level security;

create policy "公開讀取個人名稱" on public.profiles for select using (true);
create policy "本人更新自己資料" on public.profiles for update using (auth.uid() = id);

create policy "公開讀取評論" on public.reviews for select using (status = 'published');
create policy "登入者新增自己的評論" on public.reviews for insert with check (auth.uid() = user_id);
create policy "本人修改自己的評論" on public.reviews for update using (auth.uid() = user_id);

create policy "公開讀取評論照片" on public.review_photos for select using (true);
create policy "公開讀取店家回覆" on public.shop_replies for select using (true);

create policy "登入者可檢舉" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "登入者可申請認領" on public.shop_claims for insert with check (auth.uid() = user_id);
create policy "本人查看自己的認領" on public.shop_claims for select using (auth.uid() = user_id);
