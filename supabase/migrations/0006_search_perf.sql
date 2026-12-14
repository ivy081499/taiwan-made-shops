-- 0006：全部匯入政府資料後（24.6 萬個商品）的搜尋效能（12/15）
-- 實測：訪客搜尋商品 18～106 秒，超過 Supabase 訪客 3 秒上限、頁面顯示載入失敗。原因三個：
-- 1. 讀取規則裡的 is_admin()、auth.uid() 每一列都重算 → 包成 (select …) 只算一次
-- 2. 依時間排序沒有索引 → 補上已上架商品的時間索引
-- 3. count(*) over () 要數完全部符合的列 → 最多數到 1000，畫面顯示「1000+」

drop policy if exists "公開讀取已上架店家" on public.shops;
create policy "公開讀取已上架店家" on public.shops
  for select using (status = 'published' or created_by = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "公開讀取已上架商品" on public.products;
create policy "公開讀取已上架商品" on public.products
  for select using (
    (status = 'published' and exists (select 1 from public.shops s where s.id = shop_id and s.status = 'published'))
    or created_by = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "管理員管理商品" on public.products;
create policy "管理員管理商品" on public.products
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

create index if not exists products_published_newest on public.products (created_at desc, id) where status = 'published';
-- 預設排序是可信度（DEFAULT_SORT = credibility）
create index if not exists products_published_credibility on public.products (public.verify_rank(origin_verification) desc, created_at desc, id) where status = 'published';

-- security definer：在讀取規則底下，ilike 不能用索引（不是 leakproof 運算子），每次都要掃全部 24 萬列（實測 2～3 秒、常超過訪客 3 秒上限）。
-- 函式自己只回傳「商品已上架且店家已上架」的 id，和公開讀取規則一致；內容欄位仍由呼叫端照讀取規則去讀。
-- total_count 最多 1000，超過就停止計數。
-- 用 plpgsql 動態組 SQL：只放有給的條件與對應的排序。SQL 函式會用通用計畫，
-- 「p_q is null or …」「case when p_sort …」讓它無法用時間索引、要排序全部 24 萬列（實測 100 秒以上）。
drop function if exists public.search_products(text, text[], public.origin_level[], public.origin_verification, uuid, text, numeric, numeric, int, int);
create function public.search_products(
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
language plpgsql volatile security definer set search_path = public as $$
declare
  -- 店家已上架用 in (子查詢)：關鍵字筆數估不準（中文 ilike 估成幾十筆），用 join 會變成巢狀迴圈、跑 19 秒
  v_where text := 'p.status = ''published'' and p.shop_id in (select id from public.shops where status = ''published'')';
  v_join  text := '';
  v_dist  text := 'null::numeric';
  v_order text;
  v_limit int := least(greatest(p_limit, 1), 50);
  v_offset int := greatest(p_offset, 0);
  v_ids uuid[] := '{}';
  v_dists numeric[] := '{}';
  v_total bigint;
  r record;
begin
  if p_q is not null then v_where := v_where || ' and p.search_text ilike ''%'' || public.like_escape($1) || ''%'''; end if;
  if p_cats is not null then v_where := v_where || ' and p.category = any ($2)'; end if;
  if p_origins is not null then v_where := v_where || ' and p.origin_level = any ($3)'; end if;
  if p_min_verify is not null then
    v_where := v_where || ' and public.verify_rank(p.origin_verification) >= public.verify_rank($4)';
  end if;
  if p_shop_id is not null then v_where := v_where || ' and p.shop_id = $5'; end if;

  if p_sort = 'distance' then
    v_join := 'join public.shops s on s.id = p.shop_id';
    v_dist := 'public.distance_km($6, $7, s.latitude, s.longitude)';
  end if;

  v_order := case p_sort
    when 'distance' then 'public.distance_km($6, $7, s.latitude, s.longitude) asc nulls last, p.created_at desc, p.id'
    when 'credibility' then 'public.verify_rank(p.origin_verification) desc, p.created_at desc, p.id'
    else 'p.created_at desc, p.id'
  end;

  -- 1～2 個字用不上三字組索引，規劃器又會把中文關鍵字估成幾十筆而去排序全部商品；
  -- 改沿排序索引往下找，常見詞很快就湊滿一頁（只在這次查詢的交易內有效）
  if p_q is not null and char_length(p_q) < 3 then
    perform set_config('enable_seqscan', 'off', true);
  end if;

  for r in execute format($f$
    select p.id, %4$s as dist
      from public.products p
      %3$s
     where %1$s
     order by %2$s
     limit $8 offset $9
  $f$, v_where, v_order, v_join, v_dist)
    using p_q, p_cats, p_origins, p_min_verify, p_shop_id, p_lat, p_lng, v_limit, v_offset
  loop
    v_ids := v_ids || r.id;
    v_dists := v_dists || r.dist;
  end loop;

  -- 第一頁就沒湊滿，筆數就是這一頁的數量，不用再數
  if v_offset = 0 and cardinality(v_ids) < v_limit then
    v_total := cardinality(v_ids);
  else
    -- 計數要看完全部符合的列，循序掃描比沿索引跳著讀快
    perform set_config('enable_seqscan', 'on', true);
    execute format($f$select count(*) from (select 1 from public.products p where %1$s limit 1000) x$f$, v_where)
      into v_total
      using p_q, p_cats, p_origins, p_min_verify, p_shop_id;
  end if;

  return query select u.id, u.dist, v_total from unnest(v_ids, v_dists) with ordinality as u(id, dist, ord) order by u.ord;
end;
$$;
grant execute on function public.search_products(text, text[], public.origin_level[], public.origin_verification, uuid, text, numeric, numeric, int, int) to anon, authenticated;
