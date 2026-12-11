-- 階段 2：同意紀錄、評論、照片、路人新增店家、檢舉、處理紀錄
create type public.review_sentiment as enum ('good', 'bad');
create type public.reported_origin  as enum ('full', 'partial', 'brand_only', 'not_taiwan', 'unsure');
create type public.content_status   as enum ('published', 'hidden', 'removed');
create type public.report_target    as enum ('shop', 'review', 'reply');
create type public.report_status    as enum ('open', 'hidden_pending', 'awaiting_evidence', 'removed', 'kept', 'rejected');

-- 產地等級排序：數字越大越「台灣製」
create or replace function public.origin_rank(v text)
returns int language sql immutable as $$
  select case v when 'full' then 3 when 'partial' then 2
                when 'brand_only' then 1 when 'not_taiwan' then 0 end;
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
  sentiment            public.review_sentiment not null,                       -- 好評區／負評區
  quality_score        smallint not null check (quality_score between 1 and 5),
  origin_score         smallint not null check (origin_score between 1 and 5),
  reported_origin      public.reported_origin not null default 'unsure',
  body                 text not null check (char_length(body) between 10 and 2000),
  purchase_note        text check (char_length(purchase_note) <= 200),          -- 在哪買、何時買
  conflict_of_interest text check (char_length(conflict_of_interest) <= 200),   -- 利害關係揭露
  status               public.content_status not null default 'published',
  status_reason        text,
  evidence_due_at      timestamptz,                                            -- 被要求補證據的期限
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index reviews_shop_idx on public.reviews (shop_id, status, sentiment, created_at desc);
create index reviews_user_idx on public.reviews (user_id, created_at desc);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.review_photos (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.reviews (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,          -- review-photos 桶內路徑：<user_id>/<uuid>.webp
  kind         text not null check (kind in ('evidence', 'product')),
  created_at   timestamptz not null default now()
);
create index review_photos_review_idx on public.review_photos (review_id);

-- 發文頻率限制：每人每天最多 10 則評論、5 家新店
create or replace function public.limit_review_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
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

-- 送出評論：一次寫入評論與照片，並檢查證據規則
create or replace function public.submit_review(
  p_shop_id         uuid,
  p_sentiment       public.review_sentiment,
  p_quality         smallint,
  p_origin_score    smallint,
  p_reported_origin public.reported_origin,
  p_body            text,
  p_purchase_note   text default null,
  p_conflict        text default null,
  p_evidence_paths  text[] default '{}',
  p_product_paths   text[] default '{}'
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_claim public.origin_level;
  v_id    uuid;
  v_path  text;
  v_n_ev  int := coalesce(array_length(p_evidence_paths, 1), 0);
  v_n_pr  int := coalesce(array_length(p_product_paths, 1), 0);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  select origin_level into v_claim from public.shops
   where id = p_shop_id and status = 'published';
  if v_claim is null then raise exception 'shop_not_found'; end if;

  -- 回報國外製造，或回報等級低於店家自述，至少一張證據照片
  if (p_reported_origin in ('brand_only', 'not_taiwan')
      or (p_reported_origin <> 'unsure'
          and public.origin_rank(p_reported_origin::text) < public.origin_rank(v_claim::text)))
     and v_n_ev = 0 then
    raise exception 'evidence_required';
  end if;
  if v_n_ev + v_n_pr > 5 then raise exception 'too_many_photos'; end if;

  insert into public.reviews (shop_id, user_id, sentiment, quality_score, origin_score,
                              reported_origin, body, purchase_note, conflict_of_interest)
  values (p_shop_id, auth.uid(), p_sentiment, p_quality, p_origin_score,
          p_reported_origin, p_body, p_purchase_note, p_conflict)
  returning id into v_id;

  foreach v_path in array coalesce(p_evidence_paths, '{}') loop
    if split_part(v_path, '/', 1) <> auth.uid()::text then raise exception 'bad_photo_path'; end if;
    insert into public.review_photos (review_id, user_id, storage_path, kind)
    values (v_id, auth.uid(), v_path, 'evidence');
  end loop;
  foreach v_path in array coalesce(p_product_paths, '{}') loop
    if split_part(v_path, '/', 1) <> auth.uid()::text then raise exception 'bad_photo_path'; end if;
    insert into public.review_photos (review_id, user_id, storage_path, kind)
    values (v_id, auth.uid(), v_path, 'product');
  end loop;

  return v_id;
end;
$$;

-- 店家分數（店家頁、列表都讀這個）
create view public.shop_stats with (security_invoker = true) as
select
  s.id as shop_id,
  count(r.id) filter (where r.sentiment = 'good')                         as good_count,
  count(r.id) filter (where r.sentiment = 'bad')                          as bad_count,
  round(avg(r.quality_score), 1)                                          as avg_quality,
  round(avg(r.quality_score) filter (where r.sentiment = 'good'), 1)      as avg_quality_good,
  round(avg(r.origin_score), 1)                                           as avg_origin,
  case when count(r.id) filter (where r.reported_origin <> 'unsure') = 0 then null
       else round(100.0
         * count(r.id) filter (where r.reported_origin <> 'unsure'
             and public.origin_rank(r.reported_origin::text) >= public.origin_rank(s.origin_level::text))
         / count(r.id) filter (where r.reported_origin <> 'unsure'))
  end                                                                     as origin_confirmed_pct
from public.shops s
left join public.reviews r on r.shop_id = s.id and r.status = 'published'
group by s.id;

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
                  'hide_review', 'unhide_review', 'remove_review', 'request_evidence',
                  'hide_reply', 'remove_reply', 'ban_user', 'unban_user',
                  'resolve_report', 'approve_claim', 'reject_claim')),
  target_table text not null,
  target_id    uuid not null,
  report_id    uuid references public.reports (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);

-- 權限
alter table public.terms_acceptances  enable row level security;
alter table public.reviews            enable row level security;
alter table public.review_photos      enable row level security;
alter table public.reports            enable row level security;
alter table public.moderation_actions enable row level security;

create policy "本人新增同意紀錄" on public.terms_acceptances
  for insert to authenticated with check (user_id = auth.uid());
create policy "本人或管理員讀取同意紀錄" on public.terms_acceptances
  for select using (user_id = auth.uid() or public.is_admin());

-- 路人新增店家：一定是待審、不能自稱已認證
create policy "會員新增待審店家" on public.shops
  for insert to authenticated with check (
    created_by = auth.uid() and status = 'pending' and is_verified = false
    and verified_owner_id is null and public.can_post());

create policy "讀取公開評論" on public.reviews
  for select using (status = 'published' or user_id = auth.uid() or public.is_admin());
create policy "會員新增自己的評論" on public.reviews
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'published' and public.can_post());
create policy "本人修改自己的評論" on public.reviews
  for update to authenticated
  using (user_id = auth.uid() and status = 'published')
  with check (user_id = auth.uid() and status = 'published');
create policy "管理員修改評論" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());
create policy "本人或管理員刪除評論" on public.reviews
  for delete using (user_id = auth.uid() or public.is_admin());
-- 一般會員只能改內容與分數；改回報產地等級要刪掉重寫，才會再檢查證據
-- 管理員改狀態一律走下面的 moderate()
revoke update on public.reviews from anon, authenticated;
grant update (sentiment, quality_score, origin_score, body, purchase_note, conflict_of_interest)
  on public.reviews to authenticated;

create policy "讀取公開評論的照片" on public.review_photos
  for select using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.reviews r where r.id = review_id and r.status = 'published'));
create policy "本人替自己的評論加照片" on public.review_photos
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid()));
create policy "本人或管理員刪除照片" on public.review_photos
  for delete using (user_id = auth.uid() or public.is_admin());

-- 已登入者可直接檢舉；未登入者走 /api/report（伺服器驗 Turnstile 後用 service role 寫入）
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

-- 圖片桶
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos',   'review-photos',   true,  2097152, array['image/webp', 'image/jpeg']),
       ('report-evidence', 'report-evidence', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "會員上傳到自己的資料夾" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員刪除評論照片" on storage.objects
  for delete to authenticated using (
    bucket_id = 'review-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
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
    when 'hide_review'   then update reviews set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'unhide_review' then update reviews set status = 'published', status_reason = null, evidence_due_at = null where id = p_target_id; v_table := 'reviews';
    when 'remove_review' then update reviews set status = 'removed',   status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'request_evidence' then
      update reviews set status = 'hidden', status_reason = p_note,
             evidence_due_at = coalesce(p_due_at, now() + interval '7 days') where id = p_target_id;
      v_table := 'reviews';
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
