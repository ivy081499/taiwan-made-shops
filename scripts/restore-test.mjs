// 備份還原演練（docs/DEV_RULES.md 第 2 點）：只在本機暫存資料庫做，不碰正式資料庫。
// 1. 用 ~/tools/pg 的 Postgres 17 開一個暫存資料庫（跑完就關掉、刪掉）
// 2. 套 Supabase 替身（docs/sql/tests/supabase-shim.sql）＋備份裡的 migrations
// 3. 把備份的 public 各表 CSV 寫回去，逐表比對筆數和 manifest 一樣
//
// 用法：node scripts/restore-test.mjs <備份資料夾（含 manifest.json）>
import { execFileSync, spawn } from "node:child_process";
import { createReadStream, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import pg from "pg";
import { from as copyFrom } from "pg-copy-streams";

const BIN = join(homedir(), "tools/pg/node_modules/@embedded-postgres/darwin-arm64/native/bin");
const PORT = 54329;
const dir = process.argv[2];
if (!dir) throw new Error("請給備份資料夾");
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));

const tmp = mkdtempSync(join(tmpdir(), "tms-restore-"));
const data = join(tmp, "data");
let server;
const results = [];
try {
  execFileSync(join(BIN, "initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"], { stdio: "ignore" });
  server = spawn(join(BIN, "postgres"), ["-D", data, "-p", String(PORT), "-k", tmp, "-c", "listen_addresses="], { stdio: "ignore" });
  let client;
  for (let i = 0; ; i++) {
    client = new pg.Client({ host: tmp, port: PORT, user: "postgres", database: "postgres" });
    try {
      await client.connect();
      break;
    } catch (e) {
      if (i > 50) throw e;
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  await client.query(
    "create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;",
  );
  await client.query(readFileSync("docs/sql/tests/supabase-shim.sql", "utf8"));
  for (const f of readdirSync(join(dir, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await client.query(readFileSync(join(dir, "migrations", f), "utf8"));
  }

  // 寫回時不跑觸發器與外鍵檢查（資料本來就一致），和 pg_restore 的 --disable-triggers 同義
  await client.query("set session_replication_role = replica");
  const pub = manifest.tables.filter((t) => t.schema === "public");
  // 先一次清空所有表（migration 的種子資料），再逐表寫回；逐表 truncate cascade 會把先寫好的表清掉
  await client.query(`truncate ${pub.map((t) => `"public"."${t.name}"`).join(", ")} cascade`);
  for (const t of pub) {
    const target = `"public"."${t.name}"`;
    const cols = t.columns.map((c) => `"${c}"`).join(", ");
    const sink = client.query(copyFrom(`copy ${target} (${cols}) from stdin with (format csv, header true)`));
    await pipeline(createReadStream(join(dir, t.file)), createGunzip(), sink);
  }
  for (const t of manifest.tables.filter((t) => t.schema === "public")) {
    const { rows } = await client.query(`select count(*)::bigint as n from "public"."${t.name}"`);
    results.push({ table: t.name, backup: t.rows, restored: Number(rows[0].n) });
  }
  // 還原後的資料能不能用：跑一次搜尋函式
  const { rows: s } = await client.query("select count(*)::int as n from public.search_shops(p_q => '毛巾', p_limit => 5)");
  results.push({ table: "search_shops('毛巾') 查得到", backup: "-", restored: s[0].n });
  await client.end();
} finally {
  server?.kill("SIGINT");
  await new Promise((r) => setTimeout(r, 1000));
  rmSync(tmp, { recursive: true, force: true });
}

let bad = 0;
for (const r of results) {
  const ok = r.backup === "-" ? r.restored > 0 : r.backup === r.restored;
  if (!ok) bad++;
  console.log(`${ok ? "OK " : "NG "} ${r.table}: 備份 ${r.backup}／還原 ${r.restored}`);
}
console.log(bad ? `還原演練失敗 ${bad} 項` : `還原演練通過（${results.length} 項）`);
process.exitCode = bad ? 1 : 0;
