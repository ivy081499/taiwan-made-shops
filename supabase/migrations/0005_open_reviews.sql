-- 0005 免登入評論（12/15 決策，取代「登入才能評、一帳號一店一評、說不是台灣製必附證據」）
-- 評論改存 community_reviews：不用登入、沒有星等；店名自由填，對得上站上的店才連到 shop_id。
-- 只有伺服器（service role）寫入：server action 先過 Turnstile 與 IP 限速，再寫這張表與 review-media 桶。
-- 舊的 reviews／review_media 資料表保留不用（沒有正式資料），檢舉與店家回覆改指向新表。

create table public.community_reviews (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid references public.shops (id) on delete set null,   -- 店名對得上站上的店才有
  shop_name       text not null check (char_length(btrim(shop_name)) between 1 and 80),
  category        text not null references public.categories (slug) on update cascade,  -- 商品種類（小類）
  reported_origin public.reported_origin not null,                         -- 台灣製造等級，含「不確定」
  body            text not null check (char_length(body) between 10 and 2000),
  media_paths     text[] not null default '{}' check (cardinality(media_paths) <= 3),  -- review-media 私人桶
  ip_hash         text check (char_length(ip_hash) between 16 and 128),   -- 只存雜湊，不公開
  status          public.content_status not null default 'published',
  status_reason   text,
  created_at      timestamptz not null default now()
);
create index community_reviews_shop_idx on public.community_reviews (shop_id, status, created_at desc);
create index community_reviews_recent_idx on public.community_reviews (status, created_at desc);

alter table public.community_reviews enable row level security;
create policy "讀取公開評論" on public.community_reviews
  for select using (status = 'published' or public.is_admin());
revoke insert, update, delete on public.community_reviews from anon, authenticated;
-- ip_hash 不給前端讀
revoke select on public.community_reviews from anon, authenticated;
grant select (id, shop_id, shop_name, category, reported_origin, body, media_paths, status, status_reason, created_at)
  on public.community_reviews to anon, authenticated;

-- 評論照片影片：私人桶，只有伺服器寫入；頁面用伺服器簽的短效網址顯示
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-media', 'review-media', false, 4194304,
        array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm', 'video/quicktime']);

-- 店家頁摘要：評論數、回報「和標示一樣」的比例（不確定的不算）
create view public.shop_review_stats with (security_invoker = true) as
select s.id as shop_id,
       count(r.id) as review_count,
       case when count(r.id) filter (where r.reported_origin <> 'unsure') = 0 then null
            else round(100.0 * count(r.id) filter (where r.reported_origin::text = any (s.origin_levels::text[]))
                       / count(r.id) filter (where r.reported_origin <> 'unsure'))
       end as origin_confirmed_pct
  from public.shops s
  left join public.community_reviews r on r.shop_id = s.id and r.status = 'published'
 group by s.id;
grant select on public.shop_review_stats to anon, authenticated;

-- 檢舉「評論」與店家回覆改指向新表
alter table public.reports drop constraint reports_review_id_fkey;
alter table public.reports add constraint reports_review_id_fkey
  foreign key (review_id) references public.community_reviews (id) on delete cascade;
alter table public.shop_replies drop constraint shop_replies_review_id_fkey;
alter table public.shop_replies add constraint shop_replies_review_id_fkey
  foreign key (review_id) references public.community_reviews (id) on delete cascade;
drop policy "認證店家回覆自己店的評論" on public.shop_replies;
create policy "認證店家回覆自己店的評論" on public.shop_replies
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published' and public.is_shop_owner(shop_id)
    and exists (select 1 from public.community_reviews r where r.id = review_id and r.shop_id = shop_id));

-- 管理員動作：評論的隱藏、恢復、移除改到新表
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
    -- 12/15 起評論在 community_reviews；不再要求補證據（不強制附證據）
    when 'hide_review'   then update community_reviews set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'community_reviews';
    when 'unhide_review' then update community_reviews set status = 'published', status_reason = null where id = p_target_id; v_table := 'community_reviews';
    when 'remove_review' then update community_reviews set status = 'removed',   status_reason = p_note where id = p_target_id; v_table := 'community_reviews';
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

-- 搜尋店家：加資料來源篩選（gov＝政府匯入、user＝使用者留下）；可信度排序的回報比例改讀新表，沒有星等
drop function public.search_shops(text, text[], text, public.origin_level[], public.origin_verification, text, numeric, numeric, int, int, public.shop_role[]);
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
  p_roles      public.shop_role[] default null,
  p_source     text default null
) returns table (shop_id uuid, distance_km numeric, total_count bigint)
language sql stable security invoker set search_path = public as $$
  select s.id, public.distance_km(p_lat, p_lng, s.latitude, s.longitude), count(*) over ()
    from public.shops s
    left join lateral (select avg(case when r.reported_origin = 'unsure' then null
                                       when r.reported_origin::text = any (s.origin_levels::text[]) then 1.0
                                       else 0.0 end) as yes_share
                         from public.community_reviews r
                        where r.shop_id = s.id and r.status = 'published') st on p_sort = 'credibility'
   where s.status = 'published'
     and (p_q is null or s.search_text ilike '%' || public.like_escape(p_q) || '%')
     and (p_cats is null or s.categories && p_cats)
     and (p_county is null or s.county = p_county)
     and (p_roles is null or s.roles && p_roles)
     and (p_origins is null or s.origin_levels && p_origins)
     and (p_min_verify is null or public.verify_rank(s.origin_verification) >= public.verify_rank(p_min_verify))
     and (p_source is null
          or (p_source = 'gov'  and 'gov_mit' = any (s.data_sources))
          or (p_source = 'user' and 'user'    = any (s.data_sources)))
   order by
     case when p_sort = 'distance' then public.distance_km(p_lat, p_lng, s.latitude, s.longitude) end asc nulls last,
     case when p_sort = 'credibility' then public.verify_rank(s.origin_verification) end desc,
     case when p_sort = 'credibility' then st.yes_share end desc nulls last,
     s.created_at desc, s.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

-- 搜尋使用者留下的評論（搜尋頁「使用者留下」）：關鍵字比店名與內容，類別、產地等級可篩
create or replace function public.search_community_reviews(
  p_q       text default null,
  p_cats    text[] default null,
  p_origins public.reported_origin[] default null,
  p_limit   int default 12,
  p_offset  int default 0
) returns table (id uuid, shop_id uuid, shop_name text, category text, reported_origin public.reported_origin,
                 body text, created_at timestamptz, total_count bigint)
language sql stable security invoker set search_path = public as $$
  select r.id, r.shop_id, r.shop_name, r.category, r.reported_origin, r.body, r.created_at, count(*) over ()
    from public.community_reviews r
   where r.status = 'published'
     and (p_q is null or (r.shop_name || ' ' || r.body) ilike '%' || public.like_escape(p_q) || '%')
     and (p_cats is null or r.category = any (p_cats))
     and (p_origins is null or r.reported_origin = any (p_origins))
   order by r.created_at desc, r.id
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;
