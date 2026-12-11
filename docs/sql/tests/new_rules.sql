\set ON_ERROR_STOP 0
\pset footer off
-- 需先跑 smoke.sql（用到它建的會員與店家）
\echo '--- 路人新增店家：直接上架、未確認'
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into shops (slug,name,origin_levels,categories,created_by,data_sources,roles) values ('newshop','新店','{made_in_taiwan}','{towels}','11111111-1111-1111-1111-111111111111','{user}','{store,maker}');
insert into shops (slug,name,origin_levels,categories,created_by,data_sources,confirmed_via,confirmed_at) values ('fake','假確認','{made_in_taiwan}','{towels}','11111111-1111-1111-1111-111111111111','{user}','admin',now()); -- RLS fail
reset role;
select slug, status, roles, confirmed_via from shops where slug in ('newshop','fake');
\echo '--- 角色篩選'
select count(*) as makers from search_shops(p_roles => '{maker}');
\echo '--- 檢舉 3 人自動隱藏'
insert into reports (target_type,shop_id,reporter_id,reason,details,due_at) values
 ('shop',(select id from shops where slug='newshop'),'11111111-1111-1111-1111-111111111111','false_origin','根本不是台灣製造的店',now()),
 ('shop',(select id from shops where slug='newshop'),'22222222-2222-2222-2222-222222222222','false_origin','根本不是台灣製造的店',now());
select status from shops where slug='newshop';
insert into reports (target_type,shop_id,reporter_email,reason,details,due_at) values
 ('shop',(select id from shops where slug='newshop'),'a@b.co','false_origin','根本不是台灣製造的店',now());
select status, status_reason from shops where slug='newshop';
select action, actor_id is null as system from moderation_actions where action='auto_hide_shop';
\echo '--- 管理員確認店家'
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select moderate('confirm_shop',(select id from shops where slug='sup'));
reset role;
select slug, confirmed_via from shops where slug='sup';
\echo '--- 編輯評論'
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select edit_review((select id from reviews where user_id='22222222-2222-2222-2222-222222222222' and shop_id=(select id from shops where slug='abc')),2::smallint,'not_taiwan','改了，其實是中國製的'); -- evidence_required
select edit_review((select id from reviews where user_id='22222222-2222-2222-2222-222222222222' and shop_id=(select id from shops where slug='abc')),4::smallint,'made_in_taiwan','改了，用久了覺得不錯') ;
update reviews set body='直接改不行喔不行不行' where user_id='22222222-2222-2222-2222-222222222222'; -- permission denied
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
select edit_review((select id from reviews where user_id='22222222-2222-2222-2222-222222222222' and shop_id=(select id from shops where slug='abc')),5::smallint,'made_in_taiwan','別人的評論不能改'); -- target_not_found
reset role;
select quality_score, body, edited_at is not null as edited from reviews where user_id='22222222-2222-2222-2222-222222222222';
\echo '--- 可信度排序：同級看回報確認比例'
select slug from shops s join search_shops(p_sort=>'credibility') x on x.shop_id=s.id order by row_number() over ();
\echo '--- 徽章'
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
insert into shop_badges (shop_id,type,requested_by) values ((select id from shops where slug='abc'),'owner_identity','33333333-3333-3333-3333-333333333333');
insert into shop_badges (shop_id,type,requested_by,status) values ((select id from shops where slug='abc'),'mit_certified','33333333-3333-3333-3333-333333333333','active'); -- RLS fail
reset role;
select set_config('request.jwt.claim.sub','',false); set role anon;
select count(*) as public_badges from shop_badges;
reset role;
\echo '--- 認領通過 = 已確認'
insert into shops (slug,name,origin_levels,categories) values ('clm','認領店','{taiwan_brand}','{towels}');
insert into shop_claims (shop_id,user_id,contact_name,contact_email) values ((select id from shops where slug='clm'),'11111111-1111-1111-1111-111111111111','王','w@x.co');
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
select review_claim((select id from shop_claims where shop_id=(select id from shops where slug='clm')),true,'ok');
reset role;
select slug, confirmed_via, is_verified from shops where slug='clm';
\echo '--- 店家新增商品直接上架'
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into products (shop_id,slug,name,category,origin_level,created_by,data_sources,status) values ((select id from shops where slug='clm'),'clm-p','商品','towels','taiwan_brand','11111111-1111-1111-1111-111111111111','{shop_owner}','published');
reset role;
select slug,status from products where slug='clm-p';
\echo '--- 製造來源'
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
insert into material_sources (shop_id,kind,material,supplier_shop_id) values ((select id from shops where slug='abc'),'product','浴巾',(select id from shops where slug='sup'));
reset role;
select kind, material, status from material_sources where kind='product';
\echo '--- 社群連結：網域檢查、路人提供、店家管理'
select link_host_ok('instagram','https://www.instagram.com/abc') as ig_ok,
       link_host_ok('instagram','https://evil.com/instagram.com') as ig_bad,
       link_host_ok('website','http://abc.tw') as http_bad,
       link_host_ok('shopee','https://user:pw@shopee.tw/x') as userinfo_bad;
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into shop_links (shop_id,kind,url) values ((select id from shops where slug='abc'),'instagram','https://instagram.com/abc_tw');
insert into shop_links (shop_id,kind,url) values ((select id from shops where slug='abc'),'website','https://abc-phish.example.com');
insert into shop_links (shop_id,kind,url,source) values ((select id from shops where slug='abc'),'facebook','https://facebook.com/abc','owner'); -- RLS fail
insert into shop_links (shop_id,kind,url) values ((select id from shops where slug='abc'),'instagram','https://evil.com/x'); -- check fail
set role anon; select set_config('request.jwt.claim.sub','',false);
select kind, source from shop_links order by kind; -- 只看到 instagram（路人提供的官網不公開）
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
insert into shop_links (shop_id,kind,url,source) values ((select id from shops where slug='abc'),'website','https://abc.com.tw','owner');
insert into shop_links (shop_id,kind,url,source) values ((select id from shops where slug='sup'),'website','https://sup.com.tw','owner'); -- RLS fail（不是自己的店）
reset role;
select kind, source from shop_links order by kind, source;
\echo '--- 認領驗證欄位只能由伺服器寫'
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
insert into shop_claims (shop_id,user_id,contact_name,contact_email,method,verify_code,code_expires_at) values ((select id from shops where slug='sup'),'22222222-2222-2222-2222-222222222222','李','l@x.co','social_post','ABCD1234',now()+interval '7 days'); -- forbidden_column
reset role;
insert into shop_claims (shop_id,user_id,contact_name,contact_email,method,verify_code,code_expires_at) values ((select id from shops where slug='sup'),'22222222-2222-2222-2222-222222222222','李','l@x.co','social_post','ABCD1234',now()+interval '7 days');
select method, verify_code from shop_claims where method='social_post';
\echo '--- 上傳紀錄前端不能寫'
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
insert into media_uploads (key,user_id,content_type,bytes,status) values ('review-photos/11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001.webp','11111111-1111-1111-1111-111111111111','image/webp',10,'uploaded'); -- permission denied
select count(*) as my_uploads from media_uploads;
reset role;
\echo '--- 新帳號 24 小時內不能評論'
update site_settings set value = '24' where key = 'new_account_review_hours';
insert into auth.users (id) values ('66666666-6666-6666-6666-666666666666');
insert into terms_acceptances (user_id,terms_version,privacy_version) values ('66666666-6666-6666-6666-666666666666','1','1');
set role authenticated; select set_config('request.jwt.claim.sub','66666666-6666-6666-6666-666666666666',false);
select submit_review((select id from shops where slug='abc'),5::smallint,'made_in_taiwan','新帳號馬上來評論看看'); -- new_account_cooldown
reset role;
update site_settings set value = '0' where key = 'new_account_review_hours';
