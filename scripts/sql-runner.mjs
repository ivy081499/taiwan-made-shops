// 用 PGlite（WebAssembly 版 PostgreSQL，不需要 Docker）跑 docs/sql 的 SQL 與測試。
// 照 docs/sql/tests/README.md：一句一句執行，測試檔故意觸發的錯誤會被記下來，不會中斷。
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const SQL_DIR = join(process.cwd(), "docs", "sql");

// 把 SQL 切成一句一句：處理單引號字串、$$ 區塊、-- 與 /* */ 註解；psql 的 \ 指令略過
export function splitSql(text) {
  const out = [];
  let buf = "";
  let i = 0;
  let dollar = null;
  const flush = () => {
    const s = buf.trim();
    if (s) out.push(s);
    buf = "";
  };
  while (i < text.length) {
    const c = text[i];
    if (dollar) {
      if (text.startsWith(dollar, i)) {
        buf += dollar;
        i += dollar.length;
        dollar = null;
      } else buf += text[i++];
      continue;
    }
    if (c === "-" && text[i + 1] === "-") {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
      continue;
    }
    if (c === "\\" && (i === 0 || text[i - 1] === "\n")) {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "'" && text[j + 1] === "'") j += 2;
        else if (text[j] === "'") break;
        else j++;
      }
      buf += text.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === "$") {
      const m = /^\$[A-Za-z_]*\$/.exec(text.slice(i));
      if (m) {
        dollar = m[0];
        buf += dollar;
        i += dollar.length;
        continue;
      }
    }
    if (c === ";") {
      flush();
      i++;
      continue;
    }
    buf += c;
    i++;
  }
  flush();
  return out;
}

export async function createDb() {
  const db = new PGlite({ extensions: { pg_trgm } });
  // Supabase 內建的三個角色（supabase-shim.sql 假設它們已存在）
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  `);
  return db;
}

// 執行一個檔；stopOnError=true 時遇錯就丟出。回傳 { errors: [{sql, message}], rows: [[...]] }
export async function runFile(db, relPath, { stopOnError = false } = {}) {
  const errors = [];
  const rows = [];
  for (const stmt of splitSql(readFileSync(join(SQL_DIR, relPath), "utf8"))) {
    try {
      const r = await db.query(stmt);
      if (r.rows?.length) rows.push(...r.rows);
    } catch (e) {
      if (stopOnError) throw new Error(`${relPath} 執行失敗：${e.message}\n${stmt.slice(0, 200)}`);
      errors.push({ sql: stmt, message: e.message });
      // 失敗後角色可能還停在 anon／authenticated，跟 psql 行為一致：不自動重設
    }
  }
  return { errors, rows };
}

// 建好到指定階段的資料庫：stage=1 只跑 0001，7 跑完七個
export async function buildDb(stage = 7) {
  const db = await createDb();
  await runFile(db, "tests/supabase-shim.sql", { stopOnError: true });
  const files = ["0001_stage1_shops.sql", "0002_stage2_community.sql", "0003_stage3_claims.sql", "0004_material_sources.sql", "0005_open_reviews.sql", "0006_search_perf.sql", "0007_site_feedback.sql"];
  for (const f of files.slice(0, stage)) await runFile(db, f, { stopOnError: true });
  return db;
}
