-- 0007 網站建議（12/16，spec/02-pages.md「網站建議 /feedback」、07-security.md「網站建議灌爆」）
-- 登入或沒登入都能送；只有伺服器（service role）寫入，server action 先過 Turnstile、honeypot、IP 與全站限速。
-- 只有管理員讀得到、能改狀態、能刪除；附件放私人桶 feedback-media，後台用短效簽名網址看。

create table public.site_feedback (
  id            uuid primary key default gen_random_uuid(),
  body          text not null check (char_length(body) between 10 and 2000),
  page_path     text check (page_path ~ '^/' and char_length(page_path) <= 200),   -- 從哪一頁來
  contact_email text check (char_length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  media_paths   text[] not null default '{}' check (cardinality(media_paths) <= 3),
  ip_hash       text check (char_length(ip_hash) between 16 and 128),             -- 只存雜湊
  user_agent    text check (char_length(user_agent) <= 300),
  status        text not null default 'new' check (status in ('new', 'done')),
  created_at    timestamptz not null default now()
);
create index site_feedback_recent_idx on public.site_feedback (status, created_at desc);

alter table public.site_feedback enable row level security;
revoke all on public.site_feedback from anon, authenticated;
grant select, delete on public.site_feedback to authenticated;
grant update (status) on public.site_feedback to authenticated;
create policy "管理員讀取網站建議" on public.site_feedback
  for select to authenticated using ((select public.is_admin()));
create policy "管理員改網站建議狀態" on public.site_feedback
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "管理員刪除網站建議" on public.site_feedback
  for delete to authenticated using ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-media', 'feedback-media', false, 4194304,
        array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']);
create policy "管理員讀取網站建議附件" on storage.objects
  for select to authenticated using (bucket_id = 'feedback-media' and (select public.is_admin()));
create policy "管理員刪除網站建議附件" on storage.objects
  for delete to authenticated using (bucket_id = 'feedback-media' and (select public.is_admin()));

-- 退回（down）：先在後台或用 service role 刪掉 feedback-media 桶內檔案，再執行
--   drop policy "管理員刪除網站建議附件" on storage.objects;
--   drop policy "管理員讀取網站建議附件" on storage.objects;
--   delete from storage.buckets where id = 'feedback-media';
--   drop table public.site_feedback;
