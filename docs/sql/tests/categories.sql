\set ON_ERROR_STOP 0
reset role;
insert into shops (slug,name,origin_levels,status,categories) values ('bad1','壞','{made_in_taiwan}','published','{nope}');  -- expect bad_category
insert into shops (slug,name,origin_levels,status,categories) values ('bad2','壞','{made_in_taiwan}','published','{daily-goods}'); -- expect bad_category (大類)
insert into shops (slug,name,origin_levels,status,categories) values ('bad3','壞','{made_in_taiwan}','published','{}'); -- expect check fail
insert into shops (slug,name,origin_levels,status,categories,latitude) values ('bad4','壞','{made_in_taiwan}','published','{towels}',24.1); -- expect check (lat without lng)
insert into shops (slug,name,origin_levels,status,categories,google_maps_url) values ('bad5','壞','{made_in_taiwan}','published','{towels}','https://evil.com/maps'); -- expect check
insert into shops (slug,name,origin_levels,status,categories,google_maps_url,latitude,longitude) values ('ok2','好','{processed_in_taiwan,made_in_taiwan,made_in_taiwan}','published','{bags,hats-scarves}','https://maps.app.goo.gl/abc123',25.033964,121.564468);
select slug, categories, google_maps_url from shops order by slug;
select slug from shops where categories && array['bags','socks'];
set role anon; select count(*) as anon_cats from categories; reset role;
-- 產地多選
insert into shops (slug,name,origin_levels,status,categories) values ('o1','只賣非台製','{not_taiwan}','published','{towels}'); -- expect check fail
select slug, origin_levels, origin_verification from shops where slug='ok2';
select slug from shops where origin_levels && '{processed_in_taiwan}'::origin_level[] order by slug;
insert into shops (slug,name,origin_levels,status,categories,tax_id) values ('o2','統編錯','{made_in_taiwan}','published','{towels}','1234'); -- expect check fail
