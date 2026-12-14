// @vitest-environment node
// 0005 免登入評論：只有伺服器能寫、前端讀不到 IP 雜湊、搜尋可篩資料來源、管理員可隱藏、店家可回覆
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb } from "../../scripts/sql-runner.mjs";

const ADMIN = "aaaaaaaa-0000-0000-0000-0000000000a5";
const OWNER = "55555555-0000-0000-0000-000000000001";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

describe("0005：免登入評論", () => {
  let db;
  let govShop;
  let reviewId;
  beforeAll(async () => {
    db = await buildDb(5);
    await db.exec(`
      insert into auth.users (id, email) values ('${ADMIN}', 'a@example.com'), ('${OWNER}', 'o@example.com');
      update profiles set role = 'admin' where id = '${ADMIN}';
      insert into shops (slug, name, origin_levels, categories, data_sources, is_verified, verified_owner_id)
        values ('gov-towel', '政府毛巾廠', '{made_in_taiwan}', '{towels}', '{gov_mit}', true, '${OWNER}'),
               ('user-soap', '路人肥皂店', '{processed_in_taiwan}', '{personal-care}', '{user}', false, null);
    `);
    govShop = (await db.query("select id from shops where slug = 'gov-towel'")).rows[0].id;
  }, 120_000);
  afterAll(() => db?.close());

  it("前端（anon、會員）不能直接新增評論", async () => {
    for (const role of ["anon", "authenticated"]) {
      await as(db, role, role === "authenticated" ? OWNER : "");
      await expect(
        db.query("insert into community_reviews (shop_name, category, reported_origin, body) values ('x', 'towels', 'unsure', '這是一則測試評論內容')"),
      ).rejects.toThrow();
    }
  });

  it("伺服器寫入後公開可讀，但讀不到 IP 雜湊", async () => {
    await as(db, null);
    reviewId = (
      await db.query(
        "insert into community_reviews (shop_id, shop_name, category, reported_origin, body, ip_hash) values ($1, '政府毛巾廠', 'towels', 'made_in_taiwan', '毛巾吊牌寫台灣製造，摸起來很厚實', repeat('a', 64)) returning id",
        [govShop],
      )
    ).rows[0].id;
    await db.query(
      "insert into community_reviews (shop_name, category, reported_origin, body) values ('不在站上的雨傘店', 'umbrellas', 'unsure', '店員說是台灣做的但沒有標示')",
    );
    await as(db, "anon");
    expect((await db.query("select count(*)::int as n from community_reviews")).rows[0].n).toBe(2);
    await expect(db.query("select ip_hash from community_reviews")).rejects.toThrow();
    const stats = (await db.query("select review_count::int, origin_confirmed_pct::int from shop_review_stats where shop_id = $1", [govShop])).rows[0];
    expect(stats).toEqual({ review_count: 1, origin_confirmed_pct: 100 });
  });

  it("搜尋店家可篩資料來源；評論搜尋比對店名與內容", async () => {
    await as(db, "anon");
    const names = async (src) =>
      (await db.query("select s.slug from search_shops(p_source => $1) h join shops s on s.id = h.shop_id order by s.slug", [src])).rows.map((r) => r.slug);
    expect(await names("gov")).toEqual(["gov-towel"]);
    expect(await names("user")).toEqual(["user-soap"]);
    expect(await names(null)).toEqual(["gov-towel", "user-soap"]);
    const hits = (await db.query("select shop_name, total_count::int from search_community_reviews(p_q => '雨傘')")).rows;
    expect(hits).toEqual([{ shop_name: "不在站上的雨傘店", total_count: 1 }]);
    const unsure = (await db.query("select count(*)::int as n from search_community_reviews(p_origins => '{unsure}')")).rows[0].n;
    expect(unsure).toBe(1);
  });

  it("認領店家可以回覆自己店的評論", async () => {
    await as(db, "authenticated", OWNER);
    await db.query("insert into shop_replies (review_id, shop_id, author_id, body) values ($1, $2, $3, '謝謝支持')", [reviewId, govShop, OWNER]);
    await as(db, "anon");
    expect((await db.query("select body from shop_replies")).rows).toEqual([{ body: "謝謝支持" }]);
  });

  it("管理員隱藏後路人看不到，處理紀錄寫進去", async () => {
    await as(db, "authenticated", OWNER);
    await expect(db.query("select moderate('hide_review', $1, '測試')", [reviewId])).rejects.toThrow(/forbidden/);
    await as(db, "authenticated", ADMIN);
    await db.query("select moderate('hide_review', $1, '測試')", [reviewId]);
    await as(db, "anon");
    expect((await db.query("select count(*)::int as n from community_reviews where id = $1", [reviewId])).rows[0].n).toBe(0);
    await as(db, null);
    expect((await db.query("select target_table from moderation_actions where target_id = $1", [reviewId])).rows).toEqual([
      { target_table: "community_reviews" },
    ]);
  });
});
