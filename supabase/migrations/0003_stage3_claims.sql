-- 階段 3：店家認領、店家回覆、店家自己編輯資料
create type public.claim_status as enum ('pending', 'approved', 'rejected');

create table public.shop_claims (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  contact_name  text not null check (char_length(contact_name) <= 60),
  contact_email text not null,
  proof_paths   text[] not null default '{}',   -- claim-docs 私人桶：<user_id>/<uuid>.pdf
  proof_note    text check (char_length(proof_note) <= 1000),
  status        public.claim_status not null default 'pending',
  review_note   text,
  reviewed_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);
create unique index shop_claims_one_pending on public.shop_claims (shop_id, user_id) where status = 'pending';

create table public.shop_replies (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null unique references public.reviews (id) on delete cascade,  -- 一則評論只能回一次
  shop_id    uuid not null references public.shops (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  status     public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger shop_replies_set_updated_at
  before update on public.shop_replies
  for each row execute function public.set_updated_at();

alter table public.reports
  add constraint reports_reply_fk foreign key (reply_id) references public.shop_replies (id) on delete cascade;

create or replace function public.is_shop_owner(p_shop_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shops s join public.profiles p on p.id = auth.uid()
    where s.id = p_shop_id and s.is_verified and s.verified_owner_id = auth.uid() and not p.is_banned);
$$;

-- 店家不能改自己的狀態、認證、網址代稱、可信度、統編與政府資料欄位（要改請管理員）
create or replace function public.protect_shop_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- pg_trigger_depth() > 1：是系統觸發的更新（例如檢舉多了自動隱藏），不是使用者直接改
  if not public.is_admin() and auth.uid() is not null and pg_trigger_depth() = 1 and (
       new.status is distinct from old.status
    or new.is_verified is distinct from old.is_verified
    or new.verified_owner_id is distinct from old.verified_owner_id
    or new.slug is distinct from old.slug
    or new.created_by is distinct from old.created_by
    or new.origin_verification is distinct from old.origin_verification
    or new.tax_id is distinct from old.tax_id
    or new.registered_address is distinct from old.registered_address
    or new.data_sources is distinct from old.data_sources
    or new.gov_synced_at is distinct from old.gov_synced_at
    or new.confirmed_via is distinct from old.confirmed_via
    or new.confirmed_at is distinct from old.confirmed_at) then
    raise exception 'forbidden_column';
  end if;
  return new;
end;
$$;
create trigger shops_protect_columns before update on public.shops
  for each row execute function public.protect_shop_columns();

-- 店家不能改自己商品的狀態、可信度、網址代稱、所屬店家、資料來源
create or replace function public.protect_product_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null and (
       new.status is distinct from old.status
    or new.origin_verification is distinct from old.origin_verification
    or new.slug is distinct from old.slug
    or new.shop_id is distinct from old.shop_id
    or new.created_by is distinct from old.created_by
    or new.data_sources is distinct from old.data_sources) then
    raise exception 'forbidden_column';
  end if;
  return new;
end;
$$;
create trigger products_protect_columns before update on public.products
  for each row execute function public.protect_product_columns();

alter table public.shop_claims  enable row level security;
alter table public.shop_replies enable row level security;

create policy "會員申請認領" on public.shop_claims
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "本人或管理員讀取認領" on public.shop_claims
  for select using (user_id = auth.uid() or public.is_admin());
create policy "管理員審核認領" on public.shop_claims
  for update using (public.is_admin()) with check (public.is_admin());

create policy "認證店家修改自己的店" on public.shops
  for update to authenticated
  using (public.is_shop_owner(id)) with check (public.is_shop_owner(id));

-- 認證店家管理自己店的商品：新增就上架，管理員可隱藏
create policy "認證店家看自己店的全部商品" on public.products
  for select to authenticated using (public.is_shop_owner(shop_id));
create policy "認證店家新增商品" on public.products
  for insert to authenticated with check (
    public.is_shop_owner(shop_id) and created_by = auth.uid() and status = 'published'
    and origin_verification = 'self_declared' and data_sources = array['shop_owner']);
create policy "認證店家修改自己的商品" on public.products
  for update to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));
create policy "認證店家刪除自己的商品" on public.products
  for delete to authenticated using (public.is_shop_owner(shop_id));

-- 商品圖放 Cloudflare R2，上傳紀錄在 media_uploads

create policy "讀取公開回覆" on public.shop_replies
  for select using (status = 'published' or author_id = auth.uid() or public.is_admin());
create policy "認證店家回覆自己店的評論" on public.shop_replies
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published' and public.is_shop_owner(shop_id)
    and exists (select 1 from public.reviews r where r.id = review_id and r.shop_id = shop_id));
create policy "店家修改自己的回覆" on public.shop_replies
  for update to authenticated
  using (author_id = auth.uid() and public.is_shop_owner(shop_id))
  with check (author_id = auth.uid() and status = 'published');
create policy "管理員管理回覆" on public.shop_replies
  for all using (public.is_admin()) with check (public.is_admin());
revoke update on public.shop_replies from anon, authenticated;
grant update (body) on public.shop_replies to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('claim-docs', 'claim-docs', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "會員上傳認領文件" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'claim-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員讀取認領文件" on storage.objects
  for select to authenticated using (
    bucket_id = 'claim-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 審核認領：通過就把店家設為已認證、已確認，並綁定帳號
create or replace function public.review_claim(p_claim_id uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_claim public.shop_claims;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into v_claim from shop_claims where id = p_claim_id and status = 'pending';
  if not found then raise exception 'target_not_found'; end if;

  update shop_claims set status = case when p_approve then 'approved'::claim_status else 'rejected'::claim_status end,
         review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_claim_id;
  if p_approve then
    update shops set is_verified = true, verified_owner_id = v_claim.user_id,
           confirmed_via = coalesce(confirmed_via, 'claim'),
           confirmed_at  = coalesce(confirmed_at, now())
     where id = v_claim.shop_id;
    update profiles set role = 'shop' where id = v_claim.user_id and role = 'user';
    -- 同一家店其他待審申請一併退回
    update shop_claims set status = 'rejected', review_note = '已由其他帳號認領', reviewed_by = auth.uid(), reviewed_at = now()
     where shop_id = v_claim.shop_id and status = 'pending' and id <> p_claim_id;
  end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, note)
  values (auth.uid(), case when p_approve then 'approve_claim' else 'reject_claim' end, 'shop_claims', p_claim_id, p_note);
end;
$$;
revoke execute on function public.review_claim(uuid, boolean, text) from anon;

-- 撤銷認領（帳號換人經營，或別人證明才是真正的店家）：取消認證與綁定；確認方式是認領的一併取消
create or replace function public.revoke_claim(p_shop_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'note_required'; end if;
  select verified_owner_id into v_owner from shops where id = p_shop_id and is_verified;
  if not found then raise exception 'target_not_found'; end if;
  update shops set is_verified = false, verified_owner_id = null,
         confirmed_via = case when confirmed_via = 'claim' then null else confirmed_via end,
         confirmed_at  = case when confirmed_via = 'claim' then null else confirmed_at end
   where id = p_shop_id;
  -- 這個帳號沒有其他認證中的店，就改回一般會員
  update profiles set role = 'user'
   where id = v_owner and role = 'shop'
     and not exists (select 1 from shops where verified_owner_id = v_owner and is_verified);
  insert into moderation_actions (actor_id, action, target_table, target_id, note)
  values (auth.uid(), 'revoke_claim', 'shops', p_shop_id, p_note);
end;
$$;
revoke execute on function public.revoke_claim(uuid, text) from anon;

-- 回覆的隱藏與移除
create or replace function public.moderate_reply(p_action text, p_reply_id uuid, p_note text, p_report_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_action not in ('hide_reply', 'remove_reply') then raise exception 'unknown_action'; end if;
  update shop_replies set status = case when p_action = 'hide_reply' then 'hidden'::content_status else 'removed'::content_status end
   where id = p_reply_id;
  if not found then raise exception 'target_not_found'; end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), p_action, 'shop_replies', p_reply_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.moderate_reply(text, uuid, text, uuid) from anon;

-- 驗證徽章（像 IG 藍勾勾）：先預留，種類和要驗哪些資料等研究結果再定
-- 例：mit_certified（政府 MIT 標章）、owner_identity（老闆身分）；type 用文字，定案後再加檢查
create type public.badge_status as enum ('pending', 'active', 'rejected', 'revoked');
create table public.shop_badges (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references public.shops (id) on delete cascade,
  type           text not null check (type ~ '^[a-z_]{2,40}$'),
  status         public.badge_status not null default 'pending',
  evidence_paths text[] not null default '{}',   -- badge-evidence 私人桶：<user_id>/<uuid>.pdf
  evidence_note  text check (char_length(evidence_note) <= 1000),
  requested_by   uuid references public.profiles (id) on delete set null,
  verified_by    uuid references public.profiles (id) on delete set null,
  verified_at    timestamptz,
  expires_at     timestamptz,
  revoked_at     timestamptz,
  revoke_reason  text,
  created_at     timestamptz not null default now()
);
create unique index shop_badges_one_live on public.shop_badges (shop_id, type) where status in ('pending', 'active');
alter table public.shop_badges enable row level security;
create policy "公開讀取有效徽章" on public.shop_badges
  for select using (status = 'active' or public.is_shop_owner(shop_id) or public.is_admin());
create policy "認證店家申請徽章" on public.shop_badges
  for insert to authenticated with check (
    public.is_shop_owner(shop_id) and requested_by = auth.uid() and status = 'pending'
    and verified_by is null and verified_at is null and revoked_at is null);
create policy "管理員管理徽章" on public.shop_badges
  for all using (public.is_admin()) with check (public.is_admin());
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('badge-evidence', 'badge-evidence', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);
create policy "會員上傳徽章證明" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'badge-evidence' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員讀取徽章證明" on storage.objects
  for select to authenticated using (
    bucket_id = 'badge-evidence'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ===== 店家自己管理社群與商店連結 =====
create policy "認證店家管理自己的連結" on public.shop_links
  for all to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id) and source = 'owner');

-- ===== 用社群貼文認領（沒有統編的小店也能用）=====
-- 伺服器（service role）發驗證碼：一次性、7 天到期。店家把碼貼在已列出的帳號上，
-- 伺服器去抓那篇貼文；抓得到就存下網址、文字與截圖（R2 私人 key）當證明，交管理員核准。
-- 之後刪文不影響已通過的認領。
alter table public.shop_claims
  add column method          text not null default 'documents' check (method in ('documents', 'social_post')),
  add column verify_code     text check (verify_code ~ '^[A-Z0-9]{8}$'),
  add column code_expires_at timestamptz,
  add column code_used_at    timestamptz,
  add column verify_link_id  uuid references public.shop_links (id) on delete set null,
  add column found_url       text check (found_url ~ '^https://'),
  add column found_text      text check (char_length(found_text) <= 2000),
  add column snapshot_key    text,                      -- R2 私人桶：claim-snapshots/<claim_id>.webp
  add column found_at        timestamptz,
  add constraint shop_claims_social_needs_code check (method <> 'social_post' or (verify_code is not null and code_expires_at is not null));
create unique index shop_claims_code_unique on public.shop_claims (verify_code) where verify_code is not null;
-- 會員不能自己寫驗證欄位
create or replace function public.protect_claim_verify_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('role', true) in ('authenticated', 'anon') and (
     new.verify_code is not null or new.code_used_at is not null or new.found_url is not null
     or new.found_text is not null or new.snapshot_key is not null or new.found_at is not null) then
    raise exception 'forbidden_column';
  end if;
  return new;
end;
$$;
create trigger shop_claims_protect_verify before insert on public.shop_claims
  for each row execute function public.protect_claim_verify_columns();
