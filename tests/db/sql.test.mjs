// @vitest-environment node
// 資料庫整合測試：用 PGlite 跑 docs/sql（不需要 Docker）。
// 1. 階段 1（只跑 0001）的權限規則，對應 M2 驗收。
// 2. 四個檔全跑後，docs/sql/tests 的故意錯誤數要和 README 一樣。
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb, runFile } from "../../scripts/sql-runner.mjs";

const USER = "11111111-1111-1111-1111-111111111111";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

describe("階段 1：只跑 0001", () => {
  let db;
  beforeAll(async () => {
    db = await buildDb(1);
    await db.exec(`
      insert into auth.users (id, email) values ('${USER}', 'u@example.com');
      insert into shops (slug, name, origin_levels, categories, status, origin_verification, tax_id)
        values ('pub-a', '公開店 A', '{made_in_taiwan}', '{towels}', 'published', 'official', '12345678'),
               ('pub-b', '公開店 B', '{processed_in_taiwan}', '{socks}', 'published', 'self_declared', null),
               ('hid-c', '隱藏店 C', '{made_in_taiwan}', '{towels}', 'hidden', 'self_declared', null);
    `);
  }, 120_000);
  afterAll(() => db?.close());

  it("日用品底下有 21 個小類", async () => {
    await as(db, "anon");
    const r = await db.query("select count(*)::int as n from categories where parent_slug = 'daily-goods'");
    expect(r.rows[0].n).toBe(21);
  });

  it("anon 只看得到 published 的店家", async () => {
    await as(db, "anon");
    const r = await db.query("select slug from shops order by slug");
    expect(r.rows.map((x) => x.slug)).toEqual(["pub-a", "pub-b"]);
  });

  it("anon 直接改可信度：一筆都改不到", async () => {
    await as(db, "anon");
    const r = await db.query("update shops set origin_verification = 'official' where slug = 'pub-b'");
    expect(r.affectedRows ?? 0).toBe(0);
    await as(db, null);
    const v = await db.query("select origin_verification from shops where slug = 'pub-b'");
    expect(v.rows[0].origin_verification).toBe("self_declared");
  });

  it("一般會員直接改可信度：一筆都改不到", async () => {
    await as(db, "authenticated", USER);
    const r = await db.query("update shops set origin_verification = 'official' where slug = 'pub-b'");
    expect(r.affectedRows ?? 0).toBe(0);
  });

  it("一般會員不能新增店家（階段 1 只有管理員能新增）", async () => {
    await as(db, "authenticated", USER);
    await expect(
      db.query("insert into shops (slug, name, origin_levels, categories) values ('x', 'x', '{made_in_taiwan}', '{towels}')"),
    ).rejects.toThrow(/row-level security/);
  });

  it("會員不能把自己升成管理員", async () => {
    await as(db, "authenticated", USER);
    await expect(db.query("update profiles set role = 'admin' where id = $1", [USER])).rejects.toThrow(/permission denied/);
  });

  it("search_shops 可信度排序：官方驗證排前面，不含隱藏店家", async () => {
    await as(db, "anon");
    const r = await db.query(
      "select s.slug from search_shops(p_sort => 'credibility') x join shops s on s.id = x.shop_id",
    );
    expect(r.rows.map((x) => x.slug)).toEqual(["pub-a", "pub-b"]);
  });

  it("search_shops 關鍵字裡的 % 當一般字", async () => {
    await as(db, "anon");
    const r = await db.query("select count(*)::int as n from search_shops(p_q => '%')");
    expect(r.rows[0].n).toBe(0);
  });

  it("media_uploads 還不存在（0002 還沒跑）", async () => {
    await as(db, null);
    const r = await db.query("select to_regclass('public.media_uploads') as t");
    expect(r.rows[0].t).toBeNull();
  });
});

describe("四個檔全跑：docs/sql/tests 的故意錯誤數", () => {
  let db;
  beforeAll(async () => {
    db = await buildDb(4);
  }, 120_000);
  afterAll(() => db?.close());

  // 數字照 docs/sql/tests/README.md
  it.each([
    ["categories.sql", 7],
    ["smoke.sql", 19],
    ["new_rules.sql", 11],
  ])("%s 有 %i 個預期的錯誤", async (file, expected) => {
    const r = await runFile(db, `tests/${file}`);
    await db.query("reset role");
    expect(r.errors.map((e) => e.message)).toHaveLength(expected);
  }, 60_000);
});
