// @vitest-environment node
// M13 原料與製造來源：對方確認前不公開、不能替別人的店新增
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb } from "../../scripts/sql-runner.mjs";

const A = "33333333-0000-0000-0000-00000000000a";
const B = "33333333-0000-0000-0000-00000000000b";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

describe("M13：原料與製造來源", () => {
  let db;
  let shopA;
  let shopB;
  beforeAll(async () => {
    db = await buildDb(4);
    await db.exec(`
      insert into auth.users (id) values ('${A}'), ('${B}');
      insert into shops (slug, name, origin_levels, categories, is_verified, verified_owner_id)
        values ('shop-a', '店家 A', '{made_in_taiwan}', '{towels}', true, '${A}'),
               ('maker-b', '製造商 B', '{made_in_taiwan}', '{towels}', true, '${B}');
    `);
    shopA = (await db.query("select id from shops where slug = 'shop-a'")).rows[0].id;
    shopB = (await db.query("select id from shops where slug = 'maker-b'")).rows[0].id;
  }, 120_000);
  afterAll(() => db?.close());

  it("不能替別人的店新增來源", async () => {
    await as(db, "authenticated", B);
    await expect(
      db.query("insert into material_sources (shop_id, material, supplier_shop_id, created_by) values ($1, '棉紗', $2, $3)", [shopA, shopB, B]),
    ).rejects.toThrow();
  });

  it("對方確認前不公開；確認後公開", async () => {
    await as(db, "authenticated", A);
    const id = (
      await db.query("insert into material_sources (shop_id, material, supplier_shop_id, created_by) values ($1, '棉紗', $2, $3) returning id", [shopA, shopB, A])
    ).rows[0].id;
    await as(db, "anon");
    expect((await db.query("select count(*)::int as n from material_sources")).rows[0].n).toBe(0);
    await as(db, "authenticated", A);
    await expect(db.query("select respond_material_source($1, true)", [id])).rejects.toThrow(/forbidden/);
    await as(db, "authenticated", B);
    await db.query("select respond_material_source($1, true)", [id]);
    await as(db, "anon");
    expect((await db.query("select material from material_sources")).rows).toEqual([{ material: "棉紗" }]);
  });
});
