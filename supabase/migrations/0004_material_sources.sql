-- 原料與製造來源（階段 3 認領之後才開放）：認證店家標示原料或成品來自哪裡，系統內另一家店（製造商）或系統外供應商
-- 需要先跑 0001～0003（用到 is_shop_owner、is_admin、certifications）
create type public.material_link_status as enum ('pending', 'confirmed', 'rejected');
-- material：原料來自這家（畫面「原料來自」）；product：整件商品由這家製造（畫面「製造商」）
create type public.supply_kind as enum ('material', 'product');

create table public.material_sources (
  id                   uuid primary key default gen_random_uuid(),
  shop_id              uuid not null references public.shops (id) on delete cascade,      -- 用這個原料的店家
  kind                 public.supply_kind not null default 'material',
  product_label        text check (char_length(product_label) between 1 and 80),         -- 哪個商品；空白代表全店
  material             text not null check (char_length(material) between 1 and 80),     -- 原料名稱，例如「棉紗」；kind = product 時填商品名
  supplier_shop_id     uuid references public.shops (id) on delete set null,             -- 系統內的供應店家
  supplier_name        text check (char_length(supplier_name) between 1 and 100),        -- 系統外的供應商
  supplier_tax_id      text check (supplier_tax_id ~ '^[0-9]{8}$'),
  supplier_mit_cert_no text check (char_length(supplier_mit_cert_no) <= 40),
  evidence_path        text,                     -- material-evidence 桶內路徑：<user_id>/<uuid>.webp 或 .pdf
  status               public.material_link_status not null default 'pending',
  responded_by         uuid references public.profiles (id),   -- 確認或拒絕的人（供應店家或管理員）
  responded_at         timestamptz,
  response_note        text check (char_length(response_note) <= 300),
  created_by           uuid not null default auth.uid() references public.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- 供應商二選一：系統內店家，或系統外名稱（系統內的店家被刪除後兩個都會是空的，畫面顯示「供應商已下架」）
  check (not (supplier_shop_id is not null and supplier_name is not null)),
  check (supplier_shop_id is distinct from shop_id)
);
create unique index material_sources_unique_idx on public.material_sources
  (shop_id, coalesce(product_label, ''), material, coalesce(supplier_shop_id::text, supplier_name, ''));
create index material_sources_supplier_idx on public.material_sources (supplier_shop_id, status);

create trigger material_sources_set_updated_at
  before update on public.material_sources
  for each row execute function public.set_updated_at();

-- 新增時一定要有供應商；店家改了內容就要重新確認
create or replace function public.guard_material_source()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.supplier_shop_id is null and new.supplier_name is null then
      raise exception 'supplier_required';
    end if;
    if (select count(*) from public.material_sources where shop_id = new.shop_id) >= 50 then
      raise exception 'too_many_material_sources';
    end if;
  elsif not public.is_admin()
        and (new.product_label, new.material, new.evidence_path)
            is distinct from (old.product_label, old.material, old.evidence_path) then
    new.status := 'pending'; new.responded_by := null; new.responded_at := null; new.response_note := null;
  end if;
  return new;
end;
$$;
create trigger material_sources_guard
  before insert or update on public.material_sources
  for each row execute function public.guard_material_source();

-- 供應商有沒有有效的 MIT 標章（用標章字號或統編比對政府資料）
-- PostgREST 可以 select=*,supplier_mit_valid 直接拿到
create or replace function public.supplier_mit_valid(m public.material_sources)
returns boolean language sql stable set search_path = public as $$
  select exists (
    select 1 from public.certifications c
     where c.valid_until >= current_date
       and (c.cert_no = m.supplier_mit_cert_no
            or c.tax_id = coalesce(m.supplier_tax_id,
                                   (select s.tax_id from public.shops s where s.id = m.supplier_shop_id))));
$$;

-- 供應店家確認或拒絕；系統外供應商由管理員確認
create or replace function public.respond_material_source(p_id uuid, p_accept boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v public.material_sources;
begin
  select * into v from public.material_sources where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if not (public.is_admin()
          or (v.supplier_shop_id is not null and public.is_shop_owner(v.supplier_shop_id))) then
    raise exception 'forbidden';
  end if;
  update public.material_sources
     set status = case when p_accept then 'confirmed' else 'rejected' end::public.material_link_status,
         responded_by = auth.uid(), responded_at = now(), response_note = p_note
   where id = p_id;
end;
$$;
revoke execute on function public.respond_material_source(uuid, boolean, text) from anon;

alter table public.material_sources enable row level security;

-- 大家只看得到已確認、兩邊店家都上架的；店家自己和供應店家看得到全部（含待確認）
create policy "讀取原料來源" on public.material_sources
  for select using (
    (status = 'confirmed'
     and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'published')
     and (supplier_shop_id is null
          or exists (select 1 from public.shops s where s.id = supplier_shop_id and s.status = 'published')))
    or public.is_shop_owner(shop_id)
    or (supplier_shop_id is not null and public.is_shop_owner(supplier_shop_id))
    or public.is_admin());
create policy "認證店家新增自己店的原料來源" on public.material_sources
  for insert to authenticated with check (
    public.is_shop_owner(shop_id) and created_by = auth.uid()
    and status = 'pending' and responded_by is null and responded_at is null);
create policy "認證店家修改自己店的原料來源" on public.material_sources
  for update to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));
create policy "認證店家或管理員刪除原料來源" on public.material_sources
  for delete to authenticated using (public.is_shop_owner(shop_id) or public.is_admin());
create policy "管理員管理原料來源" on public.material_sources
  for all using (public.is_admin()) with check (public.is_admin());
-- 店家只能改這幾欄；換供應商請刪掉重加
revoke update on public.material_sources from anon, authenticated;
grant update (product_label, material, evidence_path) on public.material_sources to authenticated;

-- 原料證明檔（不公開，只有上傳的人和管理員看得到）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('material-evidence', 'material-evidence', false, 5242880,
        array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "認證店家上傳原料證明" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'material-evidence' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員讀取原料證明" on storage.objects
  for select to authenticated using (
    bucket_id = 'material-evidence'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
