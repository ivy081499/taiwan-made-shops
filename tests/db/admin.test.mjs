// @vitest-environment node
// M10 檢舉與管理後台的資料庫規則：自動隱藏、管理員動作、處理紀錄只能新增、依 IP 限速。
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb } from "../../scripts/sql-runner.mjs";

const ADMIN = "aaaaaaaa-0000-0000-0000-000000000001";
const U1 = "11111111-0000-0000-0000-000000000001";
const U2 = "11111111-0000-0000-0000-000000000002";
const U3 = "11111111-0000-0000-0000-000000000003";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

const shopId = async (db, slug) => {
  await as(db, null);
  return (await db.query("select id from shops where slug = $1", [slug])).rows[0].id;
};

describe("M10：檢舉與管理後台", () => {
  let db;
  beforeAll(async () => {
    db = await buildDb(2);
    await db.exec(`
      insert into auth.users (id, email) values
        ('${ADMIN}', 'admin@example.com'), ('${U1}', 'u1@example.com'),
        ('${U2}', 'u2@example.com'), ('${U3}', 'u3@example.com');
      update profiles set role = 'admin' where id = '${ADMIN}';
      insert into shops (slug, name, origin_levels, categories, status)
        values ('target', '被檢舉的店', '{made_in_taiwan}', '{towels}', 'published'),
               ('other', '另一家', '{made_in_taiwan}', '{towels}', 'published');
      insert into products (shop_id, slug, name, category, origin_level)
        values ((select id from shops where slug = 'other'), 'p1', '商品一', 'towels', 'made_in_taiwan');
      insert into shop_links (shop_id, kind, url, source)
        values ((select id from shops where slug = 'other'), 'website', 'https://other.example.com', 'suggested');
    `);
  }, 120_000);
  afterAll(() => db?.close());

  const report = (uid, id) =>
    db.query(
      "insert into reports (target_type, shop_id, reporter_id, reason, details, due_at) values ('shop', $1, $2, 'false_origin', '這家店其實是進口貨，包裝寫中國製', now() + interval '9 days')",
      [id, uid],
    );

  it("同一人檢舉 3 次不會自動隱藏；3 個不同的人才會", async () => {
    const id = await shopId(db, "target");
    for (let i = 0; i < 3; i++) {
      await as(db, "authenticated", U1);
      await report(U1, id);
    }
    await as(db, null);
    expect((await db.query("select status from shops where id = $1", [id])).rows[0].status).toBe("published");
    for (const u of [U2, U3]) {
      await as(db, "authenticated", u);
      await report(u, id);
    }
    await as(db, null);
    const s = await db.query("select status, status_reason from shops where id = $1", [id]);
    expect(s.rows[0]).toEqual({ status: "hidden", status_reason: "多人檢舉，待管理員確認" });
    const log = await db.query("select actor_id, action from moderation_actions where target_id = $1", [id]);
    expect(log.rows).toEqual([{ actor_id: null, action: "auto_hide_shop" }]);
  });

  it("會員不能替別人檢舉，也不能看別人的檢舉", async () => {
    const id = await shopId(db, "other");
    await as(db, "authenticated", U1);
    await expect(report(U2, id)).rejects.toThrow();
    const r = await db.query("select count(*)::int as n from reports where reporter_id <> $1", [U1]);
    expect(r.rows[0].n).toBe(0);
  });

  it("一般會員呼叫 moderate 被擋", async () => {
    const id = await shopId(db, "other");
    await as(db, "authenticated", U1);
    await expect(db.query("select moderate('confirm_shop', $1, 'x')", [id])).rejects.toThrow(/forbidden/);
  });

  it("管理員確認店家、隱藏與恢復商品、確認路人連結，都留紀錄", async () => {
    const id = await shopId(db, "other");
    await as(db, null);
    const pid = (await db.query("select id from products where slug = 'p1'")).rows[0].id;
    const lid = (await db.query("select id from shop_links where shop_id = $1", [id])).rows[0].id;
    await as(db, "authenticated", ADMIN);
    await db.query("select moderate('confirm_shop', $1, '查過官網')", [id]);
    await db.query("select moderate('hide_product', $1, '名稱有誤')", [pid]);
    await as(db, "anon");
    expect((await db.query("select count(*)::int as n from products")).rows[0].n).toBe(0);
    expect((await db.query("select count(*)::int as n from shop_links")).rows[0].n).toBe(0);
    await as(db, "authenticated", ADMIN);
    await db.query("select moderate('unhide_product', $1, '已更正')", [pid]);
    await db.query("select moderate('confirm_link', $1, '是官方網站')", [lid]);
    await as(db, "anon");
    expect((await db.query("select count(*)::int as n from products")).rows[0].n).toBe(1);
    expect((await db.query("select source from shop_links")).rows).toEqual([{ source: "admin" }]);
    await as(db, null);
    const s = await db.query("select confirmed_via from shops where id = $1", [id]);
    expect(s.rows[0].confirmed_via).toBe("admin");
    const log = await db.query("select action from moderation_actions where actor_id = $1 order by id", [ADMIN]);
    expect(log.rows.map((r) => r.action)).toEqual(["confirm_shop", "hide_product", "unhide_product", "confirm_link"]);
  });

  it("處理紀錄改不了也刪不掉（管理員也一樣）", async () => {
    await as(db, "authenticated", ADMIN);
    await expect(db.query("update moderation_actions set note = 'x'")).rejects.toThrow();
    await expect(db.query("delete from moderation_actions")).rejects.toThrow();
  });

  it("結案檢舉寫入處理人與時間", async () => {
    await as(db, null);
    const rid = (await db.query("select id from reports order by created_at limit 1")).rows[0].id;
    await as(db, "authenticated", ADMIN);
    await db.query("select resolve_report($1, 'rejected', '查證後產地標示正確')", [rid]);
    await as(db, null);
    const r = await db.query("select status, handled_by, resolved_at is not null as done from reports where id = $1", [rid]);
    expect(r.rows[0]).toEqual({ status: "rejected", handled_by: ADMIN, done: true });
  });

  it("依 IP 限速：第 6 次被擋並記下；前端不能呼叫", async () => {
    await as(db, "anon");
    await expect(db.query("select hit_rate_limit('report', 'abcdefabcdefabcdef', 5, '1 hour')")).rejects.toThrow();
    await as(db, "service_role");
    const results = [];
    for (let i = 0; i < 6; i++) {
      const r = await db.query("select hit_rate_limit('report', 'abcdefabcdefabcdef', 5, '1 hour') as ok");
      results.push(r.rows[0].ok);
    }
    expect(results).toEqual([true, true, true, true, true, false]);
    await as(db, "authenticated", ADMIN);
    const b = await db.query("select count(*)::int as n from rate_limit_hits where blocked");
    expect(b.rows[0].n).toBe(1);
    await as(db, "authenticated", U1);
    const u = await db.query("select count(*)::int as n from rate_limit_hits");
    expect(u.rows[0].n).toBe(0);
  });
});
