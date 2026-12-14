// @vitest-environment node
// M11 認領、店家後台、撤銷認領的資料庫規則
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb } from "../../scripts/sql-runner.mjs";

const ADMIN = "aaaaaaaa-0000-0000-0000-00000000000a";
const OWNER = "22222222-0000-0000-0000-000000000001";
const OTHER = "22222222-0000-0000-0000-000000000002";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

describe("M11：認領與店家後台", () => {
  let db;
  let shopId;
  let claimId;
  beforeAll(async () => {
    db = await buildDb(3);
    await db.exec(`
      insert into auth.users (id, email) values ('${ADMIN}', 'a@x.tw'), ('${OWNER}', 'o@x.tw'), ('${OTHER}', 'p@x.tw');
      update profiles set role = 'admin' where id = '${ADMIN}';
      update profiles set created_at = now() - interval '2 days';
      update site_settings set value = '0' where key = 'new_account_review_hours';
      insert into shops (slug, name, origin_levels, categories) values ('mine', '我的店', '{made_in_taiwan}', '{towels}');
    `);
    shopId = (await db.query("select id from shops where slug = 'mine'")).rows[0].id;
  }, 120_000);
  afterAll(() => db?.close());

  it("會員自己塞驗證碼被擋；文件認領可以送", async () => {
    await as(db, "authenticated", OWNER);
    await expect(
      db.query(
        "insert into shop_claims (shop_id, user_id, contact_name, contact_email, method, verify_code, code_expires_at) values ($1, $2, '王', 'o@x.tw', 'social_post', 'ABCD1234', now() + interval '7 days')",
        [shopId, OWNER],
      ),
    ).rejects.toThrow(/forbidden_column/);
    const r = await db.query(
      "insert into shop_claims (shop_id, user_id, contact_name, contact_email, proof_paths) values ($1, $2, '王', 'o@x.tw', $3) returning id",
      [shopId, OWNER, [`${OWNER}/a.pdf`]],
    );
    claimId = r.rows[0].id;
  });

  it("管理員通過後，店家是已確認（認領）、帳號變店家", async () => {
    await as(db, "authenticated", ADMIN);
    await db.query("select review_claim($1, true, '文件與統編相符')", [claimId]);
    await as(db, null);
    const s = (await db.query("select is_verified, verified_owner_id, confirmed_via from shops where id = $1", [shopId])).rows[0];
    expect(s).toEqual({ is_verified: true, verified_owner_id: OWNER, confirmed_via: "claim" });
    expect((await db.query("select role from profiles where id = $1", [OWNER])).rows[0].role).toBe("shop");
  });

  it("店家可以改介紹，改不了可信度、確認狀態、政府欄位", async () => {
    await as(db, "authenticated", OWNER);
    await db.query("update shops set description = '自家工廠' where id = $1", [shopId]);
    for (const col of ["origin_verification = 'official'", "confirmed_via = null, confirmed_at = null", "tax_id = '12345678'", "status = 'hidden'"]) {
      await expect(db.query(`update shops set ${col} where id = $1`, [shopId])).rejects.toThrow(/forbidden_column/);
    }
  });

  it("店家回覆每則評論一次，刪不掉評論", async () => {
    await as(db, "authenticated", OTHER);
    await db.query("insert into terms_acceptances (user_id, terms_version, privacy_version) values ($1, '1', '1')", [OTHER]);
    const rid = (await db.query("select submit_review($1, 2::smallint, 'unsure', '毛巾有點粗，洗兩次才軟') as id", [shopId])).rows[0].id;
    await as(db, "authenticated", OWNER);
    await db.query("insert into shop_replies (review_id, shop_id, author_id, body) values ($1, $2, $3, '謝謝回饋')", [rid, shopId, OWNER]);
    await expect(
      db.query("insert into shop_replies (review_id, shop_id, author_id, body) values ($1, $2, $3, '再回一次')", [rid, shopId, OWNER]),
    ).rejects.toThrow();
    const d = await db.query("delete from reviews where id = $1", [rid]);
    expect(d.affectedRows ?? 0).toBe(0);
  });

  it("撤銷認領：取消認證與確認，帳號改回會員，留紀錄", async () => {
    await as(db, "authenticated", OWNER);
    await expect(db.query("select revoke_claim($1, '我自己撤')", [shopId])).rejects.toThrow(/forbidden/);
    await as(db, "authenticated", ADMIN);
    await expect(db.query("select revoke_claim($1, '')", [shopId])).rejects.toThrow(/note_required/);
    await db.query("select revoke_claim($1, 'IG 帳號已換人經營')", [shopId]);
    await as(db, null);
    const s = (await db.query("select is_verified, verified_owner_id, confirmed_via from shops where id = $1", [shopId])).rows[0];
    expect(s).toEqual({ is_verified: false, verified_owner_id: null, confirmed_via: null });
    expect((await db.query("select role from profiles where id = $1", [OWNER])).rows[0].role).toBe("user");
    const log = await db.query("select action from moderation_actions where target_id = $1", [shopId]);
    expect(log.rows.map((r) => r.action)).toContain("revoke_claim");
  });
});
