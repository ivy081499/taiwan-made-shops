// @vitest-environment node
// 0007 網站建議：只有伺服器能寫、只有管理員能讀／改狀態／刪除；附件桶私人；還原 SQL 能退乾淨
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildDb } from "../../scripts/sql-runner.mjs";

const ADMIN = "aaaaaaaa-0000-0000-0000-0000000000a7";
const MEMBER = "77777777-0000-0000-0000-000000000001";

async function as(db, role, uid = "") {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role) await db.query(`set role ${role}`);
}

describe("0007：網站建議", () => {
  let db;
  let id;
  beforeAll(async () => {
    db = await buildDb(7);
    await db.exec(`
      insert into auth.users (id, email) values ('${ADMIN}', 'a@example.com'), ('${MEMBER}', 'm@example.com');
      update profiles set role = 'admin' where id = '${ADMIN}';
      insert into storage.objects (bucket_id, name) values ('feedback-media', 'x/1.jpg');
    `);
  }, 120_000);
  afterAll(() => db?.close());

  it("伺服器（service role）可以寫入", async () => {
    await as(db, "service_role");
    const r = await db.query(
      "insert into site_feedback (body, page_path, contact_email, media_paths) values ('搜尋結果的字太小了看不清楚', '/search', 'u@example.com', '{x/1.jpg}') returning id",
    );
    id = r.rows[0].id;
    expect(id).toBeTruthy();
  });

  it("格式不對的資料寫不進去（字數、來源頁、Email、附件數）", async () => {
    await as(db, "service_role");
    for (const sql of [
      "insert into site_feedback (body) values ('太短')",
      "insert into site_feedback (body, page_path) values ('這是一則夠長的建議內容', 'https://evil.example')",
      "insert into site_feedback (body, contact_email) values ('這是一則夠長的建議內容', 'not-an-email')",
      "insert into site_feedback (body, media_paths) values ('這是一則夠長的建議內容', '{a,b,c,d}')",
      "insert into site_feedback (body, status) values ('這是一則夠長的建議內容', 'weird')",
    ]) {
      await expect(db.query(sql)).rejects.toThrow();
    }
  });

  it("前端（anon、一般會員）不能新增、也讀不到", async () => {
    for (const [role, uid] of [["anon", ""], ["authenticated", MEMBER]]) {
      await as(db, role, uid);
      await expect(db.query("insert into site_feedback (body) values ('這是一則夠長的建議內容')")).rejects.toThrow();
      const rows = await db.query("select id from site_feedback").catch(() => ({ rows: [] }));
      expect(rows.rows).toHaveLength(0);
      const files = await db.query("select name from storage.objects where bucket_id = 'feedback-media'");
      expect(files.rows).toHaveLength(0);
    }
  });

  it("一般會員改不了狀態、刪不掉", async () => {
    await as(db, "authenticated", MEMBER);
    await db.query("update site_feedback set status = 'done' where id = $1", [id]);
    await db.query("delete from site_feedback where id = $1", [id]).catch(() => {});
    await as(db, "service_role");
    expect((await db.query("select status from site_feedback where id = $1", [id])).rows[0].status).toBe("new");
  });

  it("管理員讀得到內容與附件，能改狀態，但改不了內容", async () => {
    await as(db, "authenticated", ADMIN);
    expect((await db.query("select body, contact_email from site_feedback")).rows).toHaveLength(1);
    expect((await db.query("select name from storage.objects where bucket_id = 'feedback-media'")).rows).toHaveLength(1);
    await db.query("update site_feedback set status = 'done' where id = $1", [id]);
    expect((await db.query("select status from site_feedback where id = $1", [id])).rows[0].status).toBe("done");
    await expect(db.query("update site_feedback set body = '被改掉的內容被改掉' where id = $1", [id])).rejects.toThrow();
  });

  it("管理員可以刪除", async () => {
    await as(db, "authenticated", ADMIN);
    await db.query("delete from site_feedback where id = $1", [id]);
    await as(db, "service_role");
    expect((await db.query("select count(*)::int n from site_feedback")).rows[0].n).toBe(0);
  });

  it("檔尾的還原 SQL 能把 0007 退乾淨", async () => {
    await as(db, "");
    const sql = readFileSync(join(import.meta.dirname, "../../docs/sql/0007_site_feedback.sql"), "utf8");
    const down = sql
      .split("\n")
      .filter((l) => /^--\s{3}\S/.test(l))
      .map((l) => l.replace(/^--\s+/, ""))
      .join("\n");
    await db.exec("delete from storage.objects where bucket_id = 'feedback-media';\n" + down);
    expect((await db.query("select to_regclass('public.site_feedback') t")).rows[0].t).toBeNull();
    expect((await db.query("select count(*)::int n from storage.buckets where id = 'feedback-media'")).rows[0].n).toBe(0);
  });
});
