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

-- 店家不能改自己的狀態、認證、網址代稱
create or replace function public.protect_shop_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null and (
       new.status is distinct from old.status
    or new.is_verified is distinct from old.is_verified
    or new.verified_owner_id is distinct from old.verified_owner_id
    or new.slug is distinct from old.slug
    or new.created_by is distinct from old.created_by) then
    raise exception 'forbidden_column';
  end if;
  return new;
end;
$$;
create trigger shops_protect_columns before update on public.shops
  for each row execute function public.protect_shop_columns();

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

-- 審核認領：通過就把店家設為已認證並綁定帳號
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
    update shops set is_verified = true, verified_owner_id = v_claim.user_id where id = v_claim.shop_id;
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
