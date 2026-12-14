-- 階段 2：同意紀錄、評論、照片與影片、路人新增店家、檢舉、處理紀錄
create type public.reported_origin  as enum ('made_in_taiwan', 'processed_in_taiwan', 'taiwan_brand', 'not_taiwan', 'unsure');
-- 評論者回報自己買到的那件商品是哪個產地等級
create type public.content_status   as enum ('published', 'hidden', 'removed');
create type public.report_target    as enum ('shop', 'review', 'reply');
create type public.report_status    as enum ('open', 'hidden_pending', 'awaiting_evidence', 'removed', 'kept', 'rejected');

-- 產地等級排序：數字越大越「台灣製」
create or replace function public.origin_rank(v text)
returns int language sql immutable as $$
  select case v when 'made_in_taiwan' then 3 when 'processed_in_taiwan' then 2
                when 'taiwan_brand' then 1 when 'not_taiwan' then 0 end;
$$;

-- 同意條款紀錄（時間、版本）
create table public.terms_acceptances (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  terms_version   text not null,
  privacy_version text not null,
  accepted_at     timestamptz not null default now(),
  unique (user_id, terms_version, privacy_version)
);

-- 能不能發文：沒被停權、同意過條款
create or replace function public.can_post()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and not p.is_banned)
     and exists (select 1 from public.terms_acceptances t where t.user_id = auth.uid());
$$;

create table public.reviews (
  id                   uuid primary key default gen_random_uuid(),
  shop_id              uuid not null references public.shops (id) on delete cascade,
  user_id              uuid not null references public.profiles (id) on delete cascade,
  product_id           uuid references public.products (id) on delete set null,  -- 評的是這家店的哪個商品，選填
  quality_score        smallint not null check (quality_score between 1 and 5),  -- 星等；好評區或負評區由 review_bad_max_stars() 決定
  reported_origin      public.reported_origin not null default 'unsure',
  body                 text not null check (char_length(body) between 10 and 2000),
  purchase_note        text check (char_length(purchase_note) <= 200),          -- 在哪買、何時買
  conflict_of_interest text check (char_length(conflict_of_interest) <= 200),   -- 利害關係揭露
  status               public.content_status not null default 'published',
  status_reason        text,
  evidence_due_at      timestamptz,                                            -- 被要求補證據的期限
  edited_at            timestamptz,                                            -- 作者改過就有值，畫面顯示「已編輯」
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index reviews_shop_idx on public.reviews (shop_id, status, quality_score, created_at desc);
create index reviews_user_idx on public.reviews (user_id, created_at desc);
create index reviews_product_idx on public.reviews (product_id, status);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- 好評或負評：不存欄位，用門檻算，改 site_settings 就全站一起變
-- PostgREST 可以 select=*,zone 直接拿到
create or replace function public.zone(r public.reviews)
returns text language sql stable set search_path = public as $$
  select case when r.quality_score <= public.review_bad_max_stars() then 'bad' else 'good' end;
$$;

-- 評論附的照片與影片
create table public.review_media (
  id               uuid primary key default gen_random_uuid(),
  review_id        uuid not null references public.reviews (id) on delete cascade,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  bucket           text not null check (bucket in ('review-photos', 'review-videos')),
  storage_path     text not null,               -- R2 key 去掉第一段：<user_id>/<uuid>.webp 或 .mp4
  media_type       text not null check (media_type in ('image', 'video')),
  kind             text not null check (kind in ('evidence', 'product')),
  duration_seconds smallint check (duration_seconds between 1 and 60),  -- 影片長度，前端量好傳進來
  created_at       timestamptz not null default now(),
  unique (bucket, storage_path),
  check ((media_type = 'image') = (bucket = 'review-photos'))
);
create index review_media_review_idx on public.review_media (review_id);

-- 照片影片放 Cloudflare R2。伺服器發預簽網址時用 service role 寫一筆 issued，
-- 上傳後伺服器對 R2 做 HEAD 檢查（大小、類型）才改成 uploaded。前端不能寫這張表。
create table public.media_uploads (
  key          text primary key check (key ~ '^(review-photos|review-videos|product-images)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg|mp4|webm|mov)$'),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  content_type text not null check (content_type in ('image/webp', 'image/jpeg', 'video/mp4', 'video/webm', 'video/quicktime')),
  bytes        integer not null check (bytes between 1 and 52428800),
  status       text not null default 'issued' check (status in ('issued', 'uploaded')),
  created_at   timestamptz not null default now(),
  uploaded_at  timestamptz,
  check (split_part(key, '/', 2) = user_id::text)
);
create index media_uploads_user_day_idx on public.media_uploads (user_id, created_at);  -- 每人每日配額用
alter table public.media_uploads enable row level security;
create policy "本人讀取自己的上傳紀錄" on public.media_uploads for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.media_uploads from anon, authenticated;

-- 檔案真的已上傳到自己的資料夾（只貼文字或網址不算證據）
create or replace function public.media_uploaded(p_bucket text, p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.media_uploads m
                  where m.key = p_bucket || '/' || p_name
                    and m.user_id = auth.uid() and m.status = 'uploaded');
$$;

-- 發文頻率限制：每人每天最多 10 則評論、5 家新店；新帳號冷卻期內不能評論
create or replace function public.limit_review_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select created_at from public.profiles where id = new.user_id)
     > now() - make_interval(hours => coalesce((select (value #>> '{}')::int from public.site_settings
                                                 where key = 'new_account_review_hours'), 24)) then
    raise exception 'new_account_cooldown';
  end if;
  if (select count(*) from public.reviews
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger reviews_rate_limit before insert on public.reviews
  for each row execute function public.limit_review_rate();

create or replace function public.limit_shop_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null and (select count(*) from public.shops
      where created_by = new.created_by and created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger shops_rate_limit before insert on public.shops
  for each row execute function public.limit_shop_rate();

-- 評論的證據規則：回報非台灣製造，或回報的等級不在店家（或商品）標示的等級裡，至少一個證據照片或影片
create or replace function public.check_review_evidence(
  p_shop_id uuid, p_product_id uuid, p_reported_origin public.reported_origin, p_n_evidence int
) returns void language plpgsql stable security invoker set search_path = public as $$
declare v_claim public.origin_level[];
begin
  select origin_levels into v_claim from public.shops
   where id = p_shop_id and status = 'published';
  if v_claim is null then raise exception 'shop_not_found'; end if;
  if p_product_id is not null then
    select array[origin_level] into v_claim from public.products
     where id = p_product_id and shop_id = p_shop_id and status = 'published';
    if v_claim is null then raise exception 'product_not_found'; end if;
  end if;
  if (p_reported_origin = 'not_taiwan'
      or (p_reported_origin <> 'unsure'
          and not (p_reported_origin::text = any (v_claim::text[]))))
     and p_n_evidence = 0 then
    raise exception 'evidence_required';
  end if;
end;
$$;

-- 把照片影片接到評論上（送出和編輯共用）
-- 路徑格式：'review-photos/<user_id>/<uuid>.webp' 或 'review-videos/<user_id>/<uuid>.mp4'
create or replace function public.attach_review_media(
  p_review_id uuid, p_evidence_paths text[], p_product_paths text[], p_video_seconds smallint
) returns void language plpgsql security invoker set search_path = public as $$
declare
  v_path   text;
  v_bucket text;
  v_name   text;
  v_kind   text;
  v_n_vid  int := 0;
begin
  if coalesce(array_length(p_evidence_paths, 1), 0) + coalesce(array_length(p_product_paths, 1), 0) > 5 then
    raise exception 'too_many_files';
  end if;
  for v_path, v_kind in
    select e, 'evidence' from unnest(coalesce(p_evidence_paths, '{}')) e
    union all
    select p, 'product'  from unnest(coalesce(p_product_paths, '{}')) p
  loop
    v_bucket := split_part(v_path, '/', 1);
    v_name   := substr(v_path, char_length(v_bucket) + 2);
    if v_bucket not in ('review-photos', 'review-videos')
       or split_part(v_name, '/', 1) <> auth.uid()::text then
      raise exception 'bad_media_path';
    end if;
    if not public.media_uploaded(v_bucket, v_name) then raise exception 'media_not_uploaded'; end if;
    if v_bucket = 'review-videos' then
      v_n_vid := v_n_vid + 1;
      if v_n_vid > 1 then raise exception 'too_many_videos'; end if;
      if p_video_seconds is null or p_video_seconds not between 1 and 60 then
        raise exception 'video_too_long';
      end if;
    end if;
    insert into public.review_media (review_id, user_id, bucket, storage_path, media_type, kind, duration_seconds)
    values (p_review_id, auth.uid(), v_bucket, v_name,
            case when v_bucket = 'review-videos' then 'video' else 'image' end, v_kind,
            case when v_bucket = 'review-videos' then p_video_seconds end);
  end loop;
end;
$$;

-- 送出評論：一次寫入評論與照片影片，並檢查證據規則
create or replace function public.submit_review(
  p_shop_id         uuid,
  p_quality         smallint,
  p_reported_origin public.reported_origin,
  p_body            text,
  p_purchase_note   text default null,
  p_conflict        text default null,
  p_evidence_paths  text[] default '{}',
  p_product_paths   text[] default '{}',
  p_video_seconds   smallint default null,      -- 有影片時必填
  p_product_id      uuid default null           -- 評的是哪個商品；有選時，證據規則改看商品的產地等級
) returns uuid language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform public.check_review_evidence(p_shop_id, p_product_id, p_reported_origin,
                                       coalesce(array_length(p_evidence_paths, 1), 0));
  insert into public.reviews (shop_id, user_id, product_id, quality_score,
                              reported_origin, body, purchase_note, conflict_of_interest)
  values (p_shop_id, auth.uid(), p_product_id, p_quality,
          p_reported_origin, p_body, p_purchase_note, p_conflict)
  returning id into v_id;
  perform public.attach_review_media(v_id, p_evidence_paths, p_product_paths, p_video_seconds);
  return v_id;
end;
$$;

-- 編輯評論（像 Google 地圖，隨時可改）：整則重送，照片影片用新的清單取代，證據規則重新檢查
-- 被要求補證據而隱藏的評論也可以改，改完仍要等管理員恢復
-- 舊檔案從 storage 刪掉由前端做（本人可刪自己資料夾的檔）
create or replace function public.edit_review(
  p_review_id       uuid,
  p_quality         smallint,
  p_reported_origin public.reported_origin,
  p_body            text,
  p_purchase_note   text default null,
  p_conflict        text default null,
  p_evidence_paths  text[] default '{}',
  p_product_paths   text[] default '{}',
  p_video_seconds   smallint default null,
  p_product_id      uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_r public.reviews;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into v_r from reviews where id = p_review_id and user_id = auth.uid()
     and (status = 'published' or (status = 'hidden' and evidence_due_at is not null));
  if not found then raise exception 'target_not_found'; end if;
  if not public.can_post() then raise exception 'forbidden'; end if;
  perform public.check_review_evidence(v_r.shop_id, p_product_id, p_reported_origin,
                                       coalesce(array_length(p_evidence_paths, 1), 0));
  update reviews set quality_score = p_quality,
         reported_origin = p_reported_origin, body = p_body, purchase_note = p_purchase_note,
         conflict_of_interest = p_conflict, product_id = p_product_id, edited_at = now()
   where id = p_review_id;
  delete from review_media where review_id = p_review_id;
  perform public.attach_review_media(p_review_id, p_evidence_paths, p_product_paths, p_video_seconds);
end;
$$;
revoke execute on function public.edit_review(uuid, smallint, public.reported_origin, text, text, text, text[], text[], smallint, uuid) from anon;

-- 店家分數（店家頁、列表都讀這個）：好評／負評數、每個星等各幾則、平均星等、路人回報「和標示一樣」的比例
-- 評論只有一個星等（品質）；產地靠 reported_origin 的回報比例與可信度等級，不另外打產地分數
create view public.shop_stats with (security_invoker = true) as
select
  s.id as shop_id,
  count(r.id) filter (where r.quality_score >  m.bad_max)                 as good_count,
  count(r.id) filter (where r.quality_score <= m.bad_max)                 as bad_count,
  count(r.id) filter (where r.quality_score = 5)                          as star_5,
  count(r.id) filter (where r.quality_score = 4)                          as star_4,
  count(r.id) filter (where r.quality_score = 3)                          as star_3,
  count(r.id) filter (where r.quality_score = 2)                          as star_2,
  count(r.id) filter (where r.quality_score = 1)                          as star_1,
  m.bad_max                                                               as bad_max_stars,
  round(avg(r.quality_score), 1)                                          as avg_quality,
  case when count(r.id) filter (where r.reported_origin <> 'unsure') = 0 then null
       else round(100.0
         * count(r.id) filter (where r.reported_origin <> 'unsure'
             and r.reported_origin::text = any (s.origin_levels::text[]))
         / count(r.id) filter (where r.reported_origin <> 'unsure'))
  end                                                                     as origin_confirmed_pct
from public.shops s
cross join (select public.review_bad_max_stars() as bad_max) m
left join public.reviews r on r.shop_id = s.id and r.status = 'published'
group by s.id, m.bad_max;

-- 商品分數（商品頁讀這個）
create view public.product_stats with (security_invoker = true) as
select
  p.id as product_id,
  count(r.id) filter (where r.quality_score >  m.bad_max) as good_count,
  count(r.id) filter (where r.quality_score <= m.bad_max) as bad_count,
  count(r.id)                                              as review_count,
  round(avg(r.quality_score), 1)                           as avg_quality,
  case when count(r.id) filter (where r.reported_origin <> 'unsure') = 0 then null
       else round(100.0
         * count(r.id) filter (where r.reported_origin::text = p.origin_level::text)
         / count(r.id) filter (where r.reported_origin <> 'unsure'))
  end                                                      as origin_confirmed_pct
from public.products p
cross join (select public.review_bad_max_stars() as bad_max) m
left join public.reviews r on r.product_id = p.id and r.status = 'published'
group by p.id, m.bad_max;

-- 有評論之後：
--   「評價」排序：平均星等高的在前，同分看評論數；沒評論的排最後
--   「可信度」排序：可信度等級 → 路人回報「和標示一樣」的比例 → 平均星等（Ivy 12/11 確認）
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
    left join lateral (select avg(r.quality_score) as avg_q, count(*) as n,
                              avg(case when r.reported_origin = 'unsure' then null
                                       when r.reported_origin::text = any (s.origin_levels::text[]) then 1.0
                                       else 0.0 end) as yes_share
                         from public.reviews r
                        where r.shop_id = s.id and r.status = 'published') st on p_sort in ('rating', 'credibility')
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
     case when p_sort = 'credibility' then st.yes_share end desc nulls last,
     case when p_sort in ('rating', 'credibility') then st.avg_q end desc nulls last,
     case when p_sort = 'rating' then st.n end desc,
     s.created_at desc, s.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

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
    from public.products p
    join public.shops s on s.id = p.shop_id and s.status = 'published'
    left join lateral (select avg(r.quality_score) as avg_q, count(*) as n,
                              avg(case when r.reported_origin = 'unsure' then null
                                       when r.reported_origin::text = p.origin_level::text then 1.0
                                       else 0.0 end) as yes_share
                         from public.reviews r
                        where r.product_id = p.id and r.status = 'published') st on p_sort in ('rating', 'credibility')
   where p.status = 'published'
     and (p_q is null or p.search_text ilike '%' || public.like_escape(p_q) || '%')
     and (p_cats is null or p.category = any (p_cats))
     and (p_origins is null or p.origin_level = any (p_origins))
     and (p_min_verify is null or public.verify_rank(p.origin_verification) >= public.verify_rank(p_min_verify))
     and (p_shop_id is null or p.shop_id = p_shop_id)
   order by
     case when p_sort = 'distance' then public.distance_km(p_lat, p_lng, s.latitude, s.longitude) end asc nulls last,
     case when p_sort = 'credibility' then public.verify_rank(p.origin_verification) end desc,
     case when p_sort = 'credibility' then st.yes_share end desc nulls last,
     case when p_sort in ('rating', 'credibility') then st.avg_q end desc nulls last,
     case when p_sort = 'rating' then st.n end desc,
     p.created_at desc, p.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

create table public.reports (
  id                     uuid primary key default gen_random_uuid(),
  target_type            public.report_target not null,
  shop_id                uuid references public.shops (id) on delete cascade,
  review_id              uuid references public.reviews (id) on delete cascade,
  reply_id               uuid,                                   -- 階段 3 加外鍵
  reporter_id            uuid references public.profiles (id) on delete set null,
  reporter_name          text check (char_length(reporter_name) <= 60),
  reporter_email         text check (reporter_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  reporter_is_shop_owner boolean not null default false,
  reason                 text not null check (reason in
                           ('false_origin', 'defamation', 'personal_data', 'fake_review',
                            'spam', 'copyright', 'other')),
  details                text not null check (char_length(details) between 10 and 2000),
  evidence_paths         text[] not null default '{}',           -- report-evidence 私人桶
  status                 public.report_status not null default 'open',
  due_at                 timestamptz not null,                    -- 7 個工作天，由程式計算
  resolution_note        text,
  handled_by             uuid references public.profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  resolved_at            timestamptz,
  check ((target_type = 'shop'   and shop_id   is not null)
      or (target_type = 'review' and review_id is not null)
      or (target_type = 'reply'  and reply_id  is not null)),
  check (reporter_id is not null or reporter_email is not null)
);
create index reports_status_idx on public.reports (status, due_at);

-- 處理紀錄：只能新增，不能改不能刪
create table public.moderation_actions (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (action in
                 ('approve_shop', 'reject_shop', 'hide_shop', 'unhide_shop', 'edit_shop',
                  'confirm_shop', 'unconfirm_shop', 'auto_hide_shop',
                  'hide_review', 'unhide_review', 'remove_review', 'request_evidence',
                  'hide_reply', 'remove_reply', 'ban_user', 'unban_user',
                  'hide_product', 'unhide_product', 'edit_product', 'confirm_link', 'remove_link',
                  'reveal_email', 'resolve_report', 'approve_claim', 'reject_claim', 'revoke_claim')),
  target_table text not null,
  target_id    uuid not null,
  report_id    uuid references public.reports (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);

-- 檢舉多了自動隱藏店家：不同檢舉人（帳號或 email）未處理的店家檢舉達到門檻，就先隱藏等管理員看
-- 評論不自動隱藏（Ivy：負評公開不審核）
create or replace function public.auto_hide_reported_shop()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_n int; v_max int;
begin
  if new.target_type <> 'shop' then return new; end if;
  v_max := coalesce((select (value #>> '{}')::int from site_settings where key = 'report_hide_threshold'), 3);
  select count(distinct coalesce(reporter_id::text, lower(reporter_email))) into v_n
    from reports where shop_id = new.shop_id and target_type = 'shop' and status = 'open';
  if v_n >= v_max then
    update shops set status = 'hidden', status_reason = '多人檢舉，待管理員確認'
     where id = new.shop_id and status = 'published';
    if found then
      insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
      values (null, 'auto_hide_shop', 'shops', new.shop_id, new.id, v_n || ' 人檢舉');
    end if;
  end if;
  return new;
end;
$$;
create trigger reports_auto_hide after insert on public.reports
  for each row execute function public.auto_hide_reported_shop();

-- 權限
alter table public.terms_acceptances  enable row level security;
alter table public.reviews            enable row level security;
alter table public.review_media       enable row level security;
alter table public.reports            enable row level security;
alter table public.moderation_actions enable row level security;

create policy "本人新增同意紀錄" on public.terms_acceptances
  for insert to authenticated with check (user_id = auth.uid());
create policy "本人或管理員讀取同意紀錄" on public.terms_acceptances
  for select using (user_id = auth.uid() or public.is_admin());

-- 路人新增店家：馬上上架但是「未確認」，不能自稱已認證或已確認
create policy "會員新增未確認店家" on public.shops
  for insert to authenticated with check (
    created_by = auth.uid() and status = 'published' and is_verified = false
    and confirmed_via is null
    and verified_owner_id is null and origin_verification = 'self_declared'
    and data_sources = array['user'] and gov_synced_at is null
    and public.can_post());

create policy "讀取公開評論" on public.reviews
  for select using (status = 'published' or user_id = auth.uid() or public.is_admin());
create policy "會員新增自己的評論" on public.reviews
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'published' and public.can_post());
create policy "管理員修改評論" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());
create policy "本人或管理員刪除評論" on public.reviews
  for delete using (user_id = auth.uid() or public.is_admin());
-- 作者改評論一律走 edit_review()（會重新檢查證據、記下 edited_at）；管理員改狀態一律走 moderate()
-- 評論只有違反規則才會被隱藏或移除，負評本身不是理由
revoke update on public.reviews from anon, authenticated;

create policy "讀取公開評論的照片影片" on public.review_media
  for select using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.reviews r where r.id = review_id and r.status = 'published'));
create policy "本人替自己的評論加照片影片" on public.review_media
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid()));
create policy "本人或管理員刪除照片影片" on public.review_media
  for delete using (user_id = auth.uid() or public.is_admin());

-- 已登入者可直接檢舉；未登入者由檢舉表單的 server action 驗 Turnstile 與 IP 限速後用 service role 寫入
create policy "會員檢舉" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy "本人或管理員讀取檢舉" on public.reports
  for select using (reporter_id = auth.uid() or public.is_admin());
create policy "管理員處理檢舉" on public.reports
  for update using (public.is_admin()) with check (public.is_admin());

create policy "管理員讀取處理紀錄" on public.moderation_actions
  for select using (public.is_admin());
create policy "管理員寫入處理紀錄" on public.moderation_actions
  for insert with check (public.is_admin() and actor_id = auth.uid());
revoke update, delete on public.moderation_actions from anon, authenticated;

-- 評論照片影片放 Cloudflare R2（見 media_uploads）。這裡只留檢舉證據的私人桶。
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-evidence', 'report-evidence', false, 5242880,  array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "管理員讀取檢舉證據" on storage.objects
  for select to authenticated using (bucket_id = 'report-evidence' and public.is_admin());
-- report-evidence 只由伺服器用 service role 寫入

-- 管理員處理動作：改狀態與寫處理紀錄在同一個交易裡完成
create or replace function public.moderate(
  p_action    text,
  p_target_id uuid,
  p_note      text default null,
  p_report_id uuid default null,
  p_due_at    timestamptz default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_table text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  case p_action
    when 'approve_shop'  then update shops set status = 'published', status_reason = null where id = p_target_id; v_table := 'shops';
    when 'reject_shop'   then update shops set status = 'rejected',  status_reason = p_note where id = p_target_id; v_table := 'shops';
    when 'hide_shop'     then update shops set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'shops';
    when 'unhide_shop'   then update shops set status = 'published', status_reason = null where id = p_target_id; v_table := 'shops';
    when 'confirm_shop'  then update shops set confirmed_via = 'admin', confirmed_at = now() where id = p_target_id; v_table := 'shops';
    when 'unconfirm_shop' then update shops set confirmed_via = null, confirmed_at = null where id = p_target_id; v_table := 'shops';
    when 'hide_review'   then update reviews set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'unhide_review' then update reviews set status = 'published', status_reason = null, evidence_due_at = null where id = p_target_id; v_table := 'reviews';
    when 'remove_review' then update reviews set status = 'removed',   status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'request_evidence' then
      update reviews set status = 'hidden', status_reason = p_note,
             evidence_due_at = coalesce(p_due_at, now() + interval '7 days') where id = p_target_id;
      v_table := 'reviews';
    when 'hide_product'   then update products set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'products';
    when 'unhide_product' then update products set status = 'published', status_reason = null where id = p_target_id; v_table := 'products';
    -- 路人提供的連結：確認後改成管理員來源（官網類才會公開），或直接刪掉
    when 'confirm_link'  then update shop_links set source = 'admin' where id = p_target_id and source = 'suggested'; v_table := 'shop_links';
    when 'remove_link'   then delete from shop_links where id = p_target_id; v_table := 'shop_links';
    when 'ban_user'      then update profiles set is_banned = true  where id = p_target_id; v_table := 'profiles';
    when 'unban_user'    then update profiles set is_banned = false where id = p_target_id; v_table := 'profiles';
    else raise exception 'unknown_action';
  end case;
  if not found then raise exception 'target_not_found'; end if;

  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), p_action, v_table, p_target_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.moderate(text, uuid, text, uuid, timestamptz) from anon;

-- 結案檢舉（下架或保留後呼叫）
create or replace function public.resolve_report(
  p_report_id uuid, p_status public.report_status, p_note text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update reports set status = p_status, resolution_note = p_note, handled_by = auth.uid(),
         resolved_at = case when p_status in ('removed', 'kept', 'rejected') then now() end
   where id = p_report_id;
  if not found then raise exception 'target_not_found'; end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), 'resolve_report', 'reports', p_report_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.resolve_report(uuid, public.report_status, text) from anon;

-- 依 IP 限速（匿名檢舉每小時 5 次等）：Vercel 沒有共用記憶體，次數記在資料庫。
-- 只存 IP 的雜湊；只有伺服器（service role）能呼叫，管理員只能讀（後台總覽「被限速次數」）。
create table public.rate_limit_hits (
  id         bigint generated always as identity primary key,
  bucket     text not null check (char_length(bucket) between 1 and 40),
  key_hash   text not null check (char_length(key_hash) between 16 and 128),
  blocked    boolean not null default false,
  created_at timestamptz not null default now()
);
create index rate_limit_hits_idx on public.rate_limit_hits (bucket, key_hash, created_at);
alter table public.rate_limit_hits enable row level security;
create policy "管理員讀取限速紀錄" on public.rate_limit_hits for select using (public.is_admin());

-- 回傳 true＝放行；超過就記一筆 blocked 並回傳 false。順手清掉 2 天前的紀錄。
create or replace function public.hit_rate_limit(
  p_bucket text, p_key_hash text, p_max int, p_window interval
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  delete from rate_limit_hits where created_at < now() - interval '2 days';
  select count(*) into v_n from rate_limit_hits
   where bucket = p_bucket and key_hash = p_key_hash and not blocked and created_at > now() - p_window;
  insert into rate_limit_hits (bucket, key_hash, blocked) values (p_bucket, p_key_hash, v_n >= p_max);
  return v_n < p_max;
end;
$$;
revoke execute on function public.hit_rate_limit(text, text, int, interval) from public, anon, authenticated;
