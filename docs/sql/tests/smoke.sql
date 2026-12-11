\set ON_ERROR_STOP 0
\pset footer off
update site_settings set value = '0' where key = 'new_account_review_hours';  -- 測試帳號剛建立，先關掉冷卻期
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222'),('33333333-3333-3333-3333-333333333333'),('44444444-4444-4444-4444-444444444444');
update profiles set role='admin' where id='22222222-2222-2222-2222-222222222222';
insert into terms_acceptances (user_id,terms_version,privacy_version) select id,'1','1' from auth.users;
insert into shops (slug,name,origin_levels,status,categories,tax_id) values ('abc','測試店','{made_in_taiwan}','published','{towels}','12345678'),('sup','供應店','{made_in_taiwan}','published','{towels}','87654321'),('hid','隱藏店','{made_in_taiwan}','hidden','{towels}',null);
-- 店家 3 擁有 abc，店家 4 擁有 sup
update shops set is_verified=true, verified_owner_id='33333333-3333-3333-3333-333333333333' where slug='abc';
update shops set is_verified=true, verified_owner_id='44444444-4444-4444-4444-444444444444' where slug='sup';
insert into media_uploads (key,user_id,content_type,bytes,status) values
 ('review-photos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001.webp','11111111-1111-1111-1111-111111111111','image/webp',1000,'uploaded'),
 ('review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.mp4','11111111-1111-1111-1111-111111111111','video/mp4',1000,'uploaded'),
 ('review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000003.mp4','11111111-1111-1111-1111-111111111111','video/mp4',1000,'uploaded'),
 ('review-photos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000004.webp','11111111-1111-1111-1111-111111111111','image/webp',1000,'issued');
\echo '--- 評論與媒體（會員 1）'
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符'); -- evidence_required
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符',null,null,array['review-photos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000004.webp']); -- media_not_uploaded
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符',null,null,array['review-photos/22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000001.webp']); -- bad_media_path
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符',null,null,array['review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.mp4']); -- video_too_long (no seconds)
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符',null,null,array['review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.mp4','review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000003.mp4'],'{}',30::smallint); -- too_many_videos
select submit_review((select id from shops where slug='abc'),1::smallint,'not_taiwan','包裝寫中國製造，跟官網不符',null,null,array['review-videos/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.mp4'],'{}',30::smallint) is not null as video_only_ok;
select bucket, media_type, kind, duration_seconds from review_media;
reset role;
\echo '--- 星等分區（會員 2 給 3 星）'
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select submit_review((select id from shops where slug='abc'),3::smallint,'made_in_taiwan','普通，但確定是台灣製造的') is not null as ok;
reset role;
select set_config('request.jwt.claim.sub','',false); set role anon;
select r.quality_score, r.zone from (select r, r.quality_score, public.zone(r) as zone from reviews r) r order by 1;
select good_count,bad_count,star_5,star_4,star_3,star_2,star_1,bad_max_stars,avg_quality from shop_stats where shop_id=(select id from shops where slug='abc');
reset role;
update site_settings set value='3' where key='review_bad_max_stars';
select good_count,bad_count,bad_max_stars from shop_stats where shop_id=(select id from shops where slug='abc');
update site_settings set value='2' where key='review_bad_max_stars';
\echo '--- 政府標章同步'
insert into certifications (scheme,cert_no,tax_id,company_name,valid_until,source_dataset) values ('mit_smile','M1','12345678','測試公司',current_date+30,'6027');
insert into shops (slug,name,origin_levels,status,categories,tax_id) values ('brand','品牌店','{taiwan_brand}','published','{towels}','11112222');
insert into certifications (scheme,cert_no,tax_id,company_name,valid_until,source_dataset) values ('mit_smile','M2','11112222','品牌公司',current_date-1,'6027');
update shops set origin_verification='official' where slug='brand';
select sync_shop_verification();
select slug, origin_levels, origin_verification, gov_synced_at is not null as synced from shops where slug in ('abc','brand') order by slug;
\echo '--- 店家不能改政府欄位'
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
update shops set tax_id='99999999' where slug='abc'; -- forbidden_column
update shops set origin_verification='self_declared' where slug='abc'; -- forbidden_column
update shops set description='我們的毛巾都是自己織的' where slug='abc'; select 'desc ok';
\echo '--- 路人新增店家不能假裝政府資料'
reset role; set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into shops (slug,name,origin_levels,created_by,categories,data_sources) values ('fake-gov','假政府','{made_in_taiwan}',auth.uid(),'{socks}','{gov_mit}'); -- RLS fail
insert into shops (slug,name,origin_levels,created_by,categories,data_sources) values ('real-user','路人店','{made_in_taiwan}',auth.uid(),'{socks}','{user}'); select 'user shop ok';
reset role;
\echo '--- 原料來源'
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
insert into material_sources (shop_id,material,supplier_shop_id) values ((select id from shops where slug='abc'),'棉紗',(select id from shops where slug='sup'));
insert into material_sources (shop_id,material,supplier_name,supplier_tax_id) values ((select id from shops where slug='abc'),'染料','某某化工','12345678');
insert into material_sources (shop_id,material) values ((select id from shops where slug='abc'),'線'); -- supplier_required
insert into material_sources (shop_id,material,supplier_name) values ((select id from shops where slug='sup'),'偷加','別人'); -- RLS fail (not owner)
insert into material_sources (shop_id,material,supplier_name,status) values ((select id from shops where slug='abc'),'假確認','別人','confirmed'); -- RLS fail
select public.respond_material_source((select id from material_sources where material='棉紗'), true); -- forbidden（不是供應店家）
reset role;
select set_config('request.jwt.claim.sub','',false); set role anon; select count(*) as anon_sees_pending from material_sources; reset role;
set role authenticated; select set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',false);
select material, status from material_sources order by material; -- 供應店家看得到給它的待確認
select public.respond_material_source((select id from material_sources where material='棉紗'), true, '是我們供應的');
select public.respond_material_source((select id from material_sources where material='染料'), true); -- forbidden（系統外要管理員）
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select public.respond_material_source((select id from material_sources where material='染料'), true, '已看過發票');
reset role;
select set_config('request.jwt.claim.sub','',false); set role anon; select m.material, m.status, s.slug as supplier, public.supplier_mit_valid(m) as mit from material_sources m left join shops s on s.id=m.supplier_shop_id order by 1; reset role;
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
update material_sources set material='棉紗（精梳）' where material='棉紗';
update material_sources set status='confirmed'; -- permission denied
update material_sources set supplier_name='換人' where material='染料'; -- permission denied
reset role;
select material, status from material_sources order by 1;
\echo '--- 商品'
reset role; select set_config('request.jwt.claim.sub','',false);
update shops set latitude=25.03, longitude=121.56 where slug='abc';   -- 台北
update shops set latitude=22.62, longitude=120.30 where slug='sup';   -- 高雄
insert into products (shop_id,slug,name,category,origin_level,status) values
 ((select id from shops where slug='abc'),'abc-towel','純棉毛巾','towels','made_in_taiwan','published'),
 ((select id from shops where slug='abc'),'abc-bag','帆布袋','bags','taiwan_brand','published'),
 ((select id from shops where slug='sup'),'sup-yarn','棉紗毛巾','towels','processed_in_taiwan','pending');
insert into products (shop_id,slug,name,category,origin_level) values ((select id from shops where slug='abc'),'bad-cat','x','daily-goods','made_in_taiwan'); -- bad_category
select set_config('request.jwt.claim.sub','',false); set role anon;
select p.slug from search_products(p_q=>'毛巾') x join products p on p.id=x.product_id; -- 只有 abc-towel
select s.slug, x.distance_km, x.total_count from search_shops(p_sort=>'distance', p_lat=>22.63, p_lng=>120.30) x join shops s on s.id=x.shop_id; -- sup 先
select s.slug from search_shops(p_sort=>'credibility') x join shops s on s.id=x.shop_id; -- abc(official) 先
select s.slug from search_shops(p_min_verify=>'official') x join shops s on s.id=x.shop_id;
select s.slug from search_shops(p_q=>'%') x join shops s on s.id=x.shop_id; -- 沒有店名含 %，應該 0 筆
select s.slug from search_shops(p_sort=>'rating') x join shops s on s.id=x.shop_id; -- abc 先（有評論）
reset role;
\echo '--- 評論指定商品：證據看商品等級'
insert into auth.users (id) values ('55555555-5555-5555-5555-555555555555');
insert into terms_acceptances (user_id,terms_version,privacy_version) values ('55555555-5555-5555-5555-555555555555','1','1');
set role authenticated; select set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',false);
select submit_review((select id from shops where slug='abc'),4::smallint,'taiwan_brand','帆布袋標示台灣品牌越南製',p_product_id=>(select id from products where slug='abc-bag')) is not null as brand_ok_no_evidence;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
\echo '--- 店家管理商品'
insert into products (shop_id,slug,name,category,origin_level,status,created_by,data_sources) values ((select id from shops where slug='abc'),'abc-new','新毛巾','towels','made_in_taiwan','published',auth.uid(),'{shop_owner}'); select 'owner insert ok';
insert into products (shop_id,slug,name,category,origin_level,status,created_by,data_sources) values ((select id from shops where slug='abc'),'abc-pub','自稱官方','towels','made_in_taiwan','published',auth.uid(),'{shop_owner}'); update products set origin_verification='official' where slug='abc-pub'; -- forbidden_column
update products set status='hidden' where slug='abc-new'; -- forbidden_column
update products set description='加厚款' where slug='abc-new'; select 'owner edit ok';
insert into products (shop_id,slug,name,category,origin_level,status,created_by,data_sources) values ((select id from shops where slug='sup'),'steal','別人的','towels','made_in_taiwan','pending',auth.uid(),'{shop_owner}'); -- RLS fail
reset role;
select p.slug, ps.review_count, ps.avg_quality from product_stats ps join products p on p.id=ps.product_id order by 1;
\echo '--- 政府標章對到商品'
insert into certifications (scheme,cert_no,tax_id,product_id,valid_until,source_dataset) values ('mit_smile','M9','12345678',(select id from products where slug='abc-bag'),current_date+10,'6027');
select set_config('request.jwt.claim.sub','',false); select sync_shop_verification((select id from shops where slug='abc'));
select slug, origin_level, origin_verification from products where slug='abc-bag';
