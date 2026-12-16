// 正式資料庫備份（docs/DEV_RULES.md 第 2 點）。這台 Mac 沒有 Docker，所以不用 pg_dump：
// 逐表用 COPY 匯出成 gzip CSV，加一份 manifest（各表筆數、欄位、migration 版本、函式定義）。
// 結構以 supabase/migrations 為準（備份資料夾也複製一份）。只讀資料庫，不寫入。
//
// 用法：node scripts/backup.mjs [輸出資料夾]
//   預設輸出到 Ivy 的 Google 雲端「支持台貨-資料庫備份」同步資料夾。
//   密碼讀 .env.local 的 SUPABASE_DB_PASSWORD，不印出來。
import { createWriteStream, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import pg from "pg";
import { to as copyTo } from "pg-copy-streams";

const REF = "pjauwxpqfurlxhkcflqc";
const HOST = "aws-1-ap-northeast-1.pooler.supabase.com"; // session pooler（IPv4，可用 COPY）
const DEFAULT_DIR = join(homedir(), "Library/CloudStorage/GoogleDrive-ivy081499@gmail.com/我的雲端硬碟/支持台貨-資料庫備份");
// 要備份的 schema：public 全部；auth 只要帳號與登入方式；storage 只要桶與檔案清單（檔案本身不在資料庫）
const EXTRA = [
  ["auth", "users"],
  ["auth", "identities"],
  ["storage", "buckets"],
  ["storage", "objects"],
];

function envPassword() {
  const line = readFileSync(".env.local", "utf8").split("\n").find((l) => l.startsWith("SUPABASE_DB_PASSWORD="));
  const v = line?.slice("SUPABASE_DB_PASSWORD=".length).trim().replace(/^"|"$/g, "");
  if (!v) throw new Error(".env.local 沒有 SUPABASE_DB_PASSWORD");
  return v;
}

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

const base = process.argv[2] || DEFAULT_DIR;
if (!existsSync(base)) throw new Error(`找不到輸出資料夾：${base}`);
const dir = join(base, `zhichi-taihuo-${stamp()}`);
mkdirSync(join(dir, "data"), { recursive: true });

const client = new pg.Client({
  host: HOST,
  port: 5432,
  user: `postgres.${REF}`,
  database: "postgres",
  password: envPassword(),
  ssl: { rejectUnauthorized: false },
});
await client.connect();
await client.query("set statement_timeout = 0; begin isolation level repeatable read read only");

const { rows: pubTables } = await client.query(
  `select 'public' as schema, c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' order by 1, 2`,
);
const tables = [...pubTables.map((t) => [t.schema, t.name]), ...EXTRA];

const manifest = { project: REF, created_at: new Date().toISOString(), format: "gzip CSV with header, COPY", tables: [] };
for (const [schema, name] of tables) {
  // 產生欄位（generated）不能還原寫入，備份時就不匯出
  const { rows: cols } = await client.query(
    `select a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = $1 and c.relname = $2 and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' order by a.attnum`,
    [schema, name],
  );
  const colList = cols.map((c) => `"${c.attname}"`).join(", ");
  const { rows: cnt } = await client.query(`select count(*)::bigint as n from "${schema}"."${name}"`);
  const file = `data/${schema}.${name}.csv.gz`;
  const stream = client.query(copyTo(`copy (select ${colList} from "${schema}"."${name}") to stdout with (format csv, header true)`));
  await pipeline(stream, createGzip(), createWriteStream(join(dir, file)));
  manifest.tables.push({ schema, name, rows: Number(cnt[0].n), columns: cols.map((c) => c.attname), file });
  console.log(`${schema}.${name}: ${cnt[0].n} 筆`);
}

const { rows: migs } = await client.query(
  "select version, name from supabase_migrations.schema_migrations order by version",
);
manifest.migrations = migs;
const { rows: fns } = await client.query(
  `select p.proname, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' order by 1`,
);
writeFileSync(join(dir, "functions.sql"), fns.map((f) => `-- ${f.proname}\n${f.def};\n`).join("\n"));
await client.query("commit");
await client.end();

mkdirSync(join(dir, "migrations"));
for (const f of readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql"))) {
  copyFileSync(join("supabase/migrations", f), join(dir, "migrations", f));
}
writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`完成：${dir}`);
