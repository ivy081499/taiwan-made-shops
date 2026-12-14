// M3 匯入政府 MIT 資料（種子資料）。說明見 scripts/README-gov-import.md。
//
//   npm run import:gov -- --dry-run            下載最新檔 → 解析 → 去重 → 合併 → 寫報表，不碰資料庫
//   npm run import:gov -- --dry-run --offline  不下載，直接讀 data/raw/ 裡的檔
//   npm run import:gov -- --write              正式寫入（要 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY，Ivy 看過報表才跑）
//
// 其他選項：--fetch-company（dry-run 時也查公司登記 API）、--company-limit=N（本次最多查幾家，預設 1000）
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  buildPlan,
  buildReport,
  certKey,
  csvToObjects,
  dedupeCerts,
  isValidOn,
  toCertRecord,
  truncate,
  uniqueSlug,
  unzipEntries,
  type CertRecord,
  type MakerPlan,
  type ProductPlan,
  type ReportInput,
  type Scheme,
} from "./gov-mit-lib";

const ROOT = resolve(__dirname, "..");
const RAW_DIR = join(ROOT, "data", "raw");
const CACHE_DIR = join(ROOT, "data", "cache");
const REPORT_DIR = join(ROOT, "data", "reports");
const COMPANY_CACHE = join(CACHE_DIR, "gcis-company.json");

// 下載網址（2026-12-11 從 data.gov.tw API 查到，見 README）
const SOURCES: { scheme: Scheme; url: string; file: string }[] = [
  { scheme: "mit_smile", url: "https://keid.nat.gov.tw/mittw/Files/Download/productlist.zip", file: "productlist.zip" },
  { scheme: "mit_gold", url: "https://www.ida.gov.tw/opendata/00/premiumlist1.csv", file: "premiumlist1.csv" },
];
// 公司登記基本資料-應用一（data.gov.tw/dataset/22197）
const GCIS_URL = "https://data.gcis.nat.gov.tw/od/data/api/5F64D864-61CB-4D0D-8AD9-492047CC1EA6";

type Args = { dryRun: boolean; write: boolean; offline: boolean; validOnly: boolean; fetchCompany: boolean; companyLimit: number };

function parseArgs(argv: string[]): Args {
  const a: Args = { dryRun: false, write: false, offline: false, validOnly: false, fetchCompany: false, companyLimit: 1000 };
  for (const s of argv) {
    if (s === "--dry-run") a.dryRun = true;
    else if (s === "--valid-only") a.validOnly = true;
    else if (s === "--write") a.write = true;
    else if (s === "--offline") a.offline = true;
    else if (s === "--fetch-company") a.fetchCompany = true;
    else if (s.startsWith("--company-limit=")) a.companyLimit = Math.max(0, Number(s.split("=")[1]) || 0);
    else throw new Error(`看不懂的參數：${s}`);
  }
  if (a.dryRun === a.write) throw new Error("請指定 --dry-run（只產報表）或 --write（正式寫入）其中一個");
  return a;
}

function taipeiToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(new Date());
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- 下載與讀檔 ----------

async function download(url: string, dest: string): Promise<void> {
  const res = await fetch(url, { headers: { "User-Agent": "tms-gov-import/1.0" }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

// 回傳 [檔名, CSV 文字]。zip 只取數字檔名的 CSV（manifest、schema 不是資料）；也接受放 CSV 的資料夾
function readCsvFiles(path: string): [string, string][] {
  if (statSync(path).isDirectory()) {
    return readdirSync(path)
      .filter((n) => /\.csv$/i.test(n))
      .sort()
      .map((n) => [n, readFileSync(join(path, n), "utf8")]);
  }
  if (/\.zip$/i.test(path)) {
    return unzipEntries(readFileSync(path))
      .filter((e) => /^\d+\.csv$/i.test(e.name.split("/").pop()!))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((e) => [e.name.split("/").pop()!, e.data.toString("utf8")]);
  }
  return [[path.split("/").pop()!, readFileSync(path, "utf8")]];
}

async function loadSources(args: Args): Promise<{ records: CertRecord[]; sources: ReportInput["sources"] }> {
  mkdirSync(RAW_DIR, { recursive: true });
  const records: CertRecord[] = [];
  const sources: ReportInput["sources"] = [];
  for (const s of SOURCES) {
    const dest = join(RAW_DIR, s.file);
    let note = "";
    if (!args.offline) {
      try {
        console.log(`下載 ${s.url}`);
        await download(s.url, dest);
        note = `${taipeiToday()} 下載`;
      } catch (e) {
        if (!existsSync(dest)) throw new Error(`下載 ${s.url} 失敗：${(e as Error).message}，data/raw/ 也沒有舊檔`);
        note = `下載失敗（${(e as Error).message}），改用 data/raw/ 舊檔`;
        console.warn(note);
      }
    } else {
      if (!existsSync(dest)) throw new Error(`--offline 但 ${dest} 不存在`);
      note = `讀 data/raw/ 既有檔（${statSync(dest).mtime.toISOString().slice(0, 10)}）`;
    }
    let rows = 0;
    for (const [file, text] of readCsvFiles(dest)) {
      for (const row of csvToObjects(text)) {
        records.push(toCertRecord(s.scheme, file, row));
        rows++;
      }
    }
    sources.push({ scheme: s.scheme, url: s.url, file: s.file, rows, note });
  }
  return { records, sources };
}

// ---------- 公司登記 API（有每日次數上限：查過的存 data/cache/，不進 Git） ----------

type CompanyInfo = { fetchedAt: string; found: boolean; name?: string; address?: string; status?: string };
type CompanyCache = Record<string, CompanyInfo>;

function loadCompanyCache(): CompanyCache {
  try {
    return JSON.parse(readFileSync(COMPANY_CACHE, "utf8")) as CompanyCache;
  } catch {
    return {};
  }
}

function saveCompanyCache(c: CompanyCache): void {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(COMPANY_CACHE, JSON.stringify(c, null, 1));
}

async function fetchCompanies(taxIds: string[], cache: CompanyCache, limit: number): Promise<number> {
  const todo = taxIds.filter((t) => !cache[t]).slice(0, limit);
  let fetched = 0;
  for (const taxId of todo) {
    const url = `${GCIS_URL}?$format=json&$filter=Business_Accounting_NO eq ${taxId}&$skip=0&$top=1`;
    try {
      const res = await fetch(encodeURI(url), { signal: AbortSignal.timeout(30_000) });
      const text = await res.text();
      if (text.includes("超出本日最大介接次數")) {
        console.warn("公司登記 API 今天的次數用完了，明天再跑會接著查（已查的在快取）");
        break;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = text.trim() ? (JSON.parse(text) as { Company_Name?: string; Company_Location?: string; Company_Status_Desc?: string }[]) : [];
      const hit = list[0];
      cache[taxId] = hit
        ? { fetchedAt: new Date().toISOString(), found: true, name: hit.Company_Name?.trim(), address: hit.Company_Location?.trim(), status: hit.Company_Status_Desc?.trim() }
        : { fetchedAt: new Date().toISOString(), found: false };
      fetched++;
    } catch (e) {
      console.warn(`查 ${taxId} 失敗：${(e as Error).message}（下次再查）`);
    }
    if (fetched % 50 === 0) saveCompanyCache(cache);
    await sleep(1000); // 一秒一次，避免被擋
  }
  saveCompanyCache(cache);
  return fetched;
}

function companySummary(makers: MakerPlan[], cache: CompanyCache, fetchedThisRun: number): NonNullable<ReportInput["company"]> {
  const infos = makers.filter((m) => m.taxId && cache[m.taxId]).map((m) => ({ m, c: cache[m.taxId!] }));
  return {
    cached: infos.length,
    found: infos.filter((x) => x.c.found).length,
    notFound: infos.filter((x) => !x.c.found).length,
    fetchedThisRun,
    inactive: infos
      .filter((x) => x.c.found && x.c.status && x.c.status !== "核准設立")
      .map((x) => ({ taxId: x.m.taxId!, name: x.c.name ?? x.m.companyName, status: x.c.status! })),
  };
}

// ---------- 正式寫入 ----------

type Row = Record<string, unknown>;

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function selectAll(sb: SupabaseClient, table: string, columns: string, apply: (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => typeof q = (q) => q): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await apply(sb.from(table).select(columns)).order("id").range(from, from + 999);
    if (error) throw new Error(`讀 ${table} 失敗：${error.message}`);
    out.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 1000) return out;
  }
}

async function selectIn(sb: SupabaseClient, table: string, columns: string, col: string, values: string[]): Promise<Row[]> {
  const out: Row[] = [];
  for (const part of chunk(values, 200)) {
    const { data, error } = await sb.from(table).select(columns).in(col, part);
    if (error) throw new Error(`讀 ${table} 失敗：${error.message}`);
    out.push(...((data ?? []) as unknown as Row[]));
  }
  return out;
}

async function upsertAll(sb: SupabaseClient, table: string, rows: Row[]): Promise<void> {
  let done = 0;
  for (const part of chunk(rows, 500)) {
    const { error } = await sb.from(table).upsert(part, { onConflict: "id" });
    if (error) throw new Error(`寫 ${table} 失敗（已寫 ${done} 筆）：${error.message}`);
    done += part.length;
    process.stdout.write(`\r${table} ${done}/${rows.length}`);
  }
  process.stdout.write("\n");
}

const union = <T>(a: T[] | null | undefined, b: T[]): T[] => [...new Set([...(a ?? []), ...b])];

async function writeToDb(
  plan: { makers: MakerPlan[]; products: ProductPlan[] },
  certs: CertRecord[],
  cache: CompanyCache,
): Promise<NonNullable<ReportInput["existing"]>> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("缺 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY，拒絕寫入（放 .env.local，不要進 Git）");
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. 讀已存在的資料，重跑時改成更新
  const oldCerts = await selectAll(sb, "certifications", "id,scheme,cert_no,product_model,product_id", (q) => q.in("scheme", ["mit_smile", "mit_gold"]));
  const certByKey = new Map(oldCerts.map((c) => [certKey({ scheme: c.scheme as Scheme, certNo: c.cert_no as string, productModel: (c.product_model as string | null) || null }), c]));
  const taxIds = plan.makers.flatMap((m) => (m.taxId ? [m.taxId] : []));
  const shopCols = "id,slug,name,tax_id,roles,origin_levels,categories,data_sources,registered_address";
  const oldShops = await selectIn(sb, "shops", shopCols, "tax_id", taxIds);
  const noTaxSlugs = plan.makers.filter((m) => !m.taxId).map((m) => m.slug);
  const oldNoTaxShops = await selectIn(sb, "shops", shopCols, "slug", noTaxSlugs);
  const shopByTax = new Map(oldShops.map((s) => [s.tax_id as string, s]));
  const shopBySlug = new Map(oldNoTaxShops.filter((s) => !s.tax_id).map((s) => [s.slug as string, s]));
  const productIds = [...new Set(oldCerts.map((c) => c.product_id as string | null).filter((x): x is string => !!x))];
  const oldProducts = await selectIn(sb, "products", "id,slug,shop_id,category,origin_level,data_sources", "id", productIds);
  const productById = new Map(oldProducts.map((p) => [p.id as string, p]));
  const shopSlugs = new Set((await selectAll(sb, "shops", "slug", (q) => q.like("slug", "maker-%"))).map((s) => s.slug as string));
  const productSlugs = new Set((await selectAll(sb, "products", "slug", (q) => q.like("slug", "mit-%"))).map((s) => s.slug as string));

  // 2. 製造商
  const shopIdByMaker = new Map<string, string>();
  const takenShop = new Set([...shopSlugs, ...plan.makers.map((m) => m.slug)]);
  let existingMakers = 0;
  const shopRows: Row[] = plan.makers.map((m) => {
    const old = m.taxId ? shopByTax.get(m.taxId) : shopBySlug.get(m.slug);
    const reg = m.taxId && cache[m.taxId]?.found ? cache[m.taxId] : undefined;
    const companyName = truncate(reg?.name || m.companyName, 100);
    if (old) {
      existingMakers++;
      shopIdByMaker.set(m.key, old.id as string);
      return {
        id: old.id,
        slug: old.slug,
        name: old.name, // 名稱可能被管理員或店家改過，不覆蓋
        tax_id: m.taxId,
        roles: union(old.roles as string[], ["maker"]),
        origin_levels: union(old.origin_levels as string[], ["made_in_taiwan"]),
        categories: union(old.categories as string[], m.categories).slice(0, 8),
        data_sources: union(old.data_sources as string[], ["gov_mit"]),
        company_name: companyName,
        registered_address: truncate(reg?.address || (old.registered_address as string | null), 200),
      };
    }
    const id = randomUUID();
    shopIdByMaker.set(m.key, id);
    const slug = shopSlugs.has(m.slug) ? uniqueSlug(m.slug, takenShop) : m.slug;
    return {
      id,
      slug,
      name: truncate(companyName || m.slug, 80),
      tax_id: m.taxId,
      roles: ["maker"],
      origin_levels: ["made_in_taiwan"],
      categories: m.categories,
      data_sources: ["gov_mit"],
      company_name: companyName,
      registered_address: truncate(reg?.address ?? null, 200),
    };
  });
  await upsertAll(sb, "shops", shopRows);

  // 3. 商品：用標章已接上的 product_id 找舊商品
  const takenProduct = new Set([...productSlugs, ...plan.products.map((p) => p.slug)]);
  const productIdByKey = new Map<string, string>();
  let existingProducts = 0;
  const productRows: Row[] = plan.products.map((p) => {
    const oldId = p.certKeys.map((k) => certByKey.get(k)?.product_id as string | undefined).find((id) => id && productById.has(id));
    const shopId = shopIdByMaker.get(p.makerKey)!;
    if (oldId) {
      existingProducts++;
      productIdByKey.set(p.key, oldId);
      const old = productById.get(oldId)!;
      // 類別、產地、slug 可能被管理員改過，沿用舊值，只更新政府資料欄位。
      // 必填欄位都要帶：upsert 會先當新增檢查 not null 與 trigger
      return {
        id: oldId,
        shop_id: old.shop_id,
        slug: old.slug,
        name: p.name,
        brand: p.brand,
        model: p.model,
        category: old.category,
        origin_level: old.origin_level,
        data_sources: union(old.data_sources as string[], ["gov_mit"]),
      };
    }
    const id = randomUUID();
    productIdByKey.set(p.key, id);
    const slug = productSlugs.has(p.slug) ? uniqueSlug(p.slug, takenProduct) : p.slug;
    return { id, shop_id: shopId, slug, name: p.name, brand: p.brand, model: p.model, category: p.category, origin_level: "made_in_taiwan", data_sources: ["gov_mit"] };
  });
  await upsertAll(sb, "products", productRows);

  // 4. 標章
  const productByCert = new Map<string, ProductPlan>();
  for (const p of plan.products) for (const k of p.certKeys) productByCert.set(k, p);
  const fetchedAt = new Date().toISOString();
  const certRows: Row[] = certs.map((c) => {
    const k = certKey(c);
    const p = productByCert.get(k);
    return {
      id: (certByKey.get(k)?.id as string | undefined) ?? randomUUID(),
      shop_id: p ? shopIdByMaker.get(p.makerKey) : null,
      product_id: p ? productIdByKey.get(p.key) : null,
      scheme: c.scheme,
      cert_no: c.certNo,
      tax_id: c.taxId,
      company_name: c.companyName || null,
      industry: c.industry || null,
      product_name: c.productName || null,
      product_model: c.productModel,
      brand: c.brand,
      valid_until: c.validUntil,
      source_dataset: c.sourceDataset,
      source_record_id: c.sourceRecordId,
      fetched_at: fetchedAt,
      // 不存原始整列（12/15 決策：全部匯入、只存必要欄位，試算約 212MB，留在 Supabase 免費 500MB 內）
      raw: {},
    };
  });
  await upsertAll(sb, "certifications", certRows);

  // 5. 依標章更新可信度
  const { data: n, error } = await sb.rpc("sync_shop_verification");
  // 全部匯入時資料多，經 API 呼叫會超過 8 秒上限；資料已寫入，改用 CLI 直接跑（見 README）
  if (error) throw new Error(`sync_shop_verification 失敗：${error.message}。資料已寫入，請改跑：npx supabase db query --remote --yes "set statement_timeout='15min'; select public.sync_shop_verification();"`);
  console.log(`sync_shop_verification 更新 ${n} 家`);
  return { makers: existingMakers, products: existingProducts, certs: certs.filter((c) => certByKey.has(certKey(c))).length };
}

// ---------- 主程式 ----------

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.write && (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) && existsSync(join(ROOT, ".env.local"))) {
    process.loadEnvFile(join(ROOT, ".env.local"));
  }
  if (args.write && (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new Error("正式寫入需要環境變數 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY（.env.local），找不到就不執行。只想看報表請用 --dry-run");
  }
  const today = taipeiToday();
  const { records, sources } = await loadSources(args);
  const deduped = dedupeCerts(records);
  const { duplicates, noCertNo } = deduped;
  const certs = args.validOnly ? deduped.certs.filter((c) => isValidOn(c, today)) : deduped.certs;
  const plan = buildPlan(certs, today);

  const cache = loadCompanyCache();
  let fetched = 0;
  if (args.write || args.fetchCompany) {
    const taxIds = plan.makers.flatMap((m) => (m.taxId ? [m.taxId] : []));
    console.log(`查公司登記：${taxIds.filter((t) => !cache[t]).length} 家還沒查過，本次最多 ${args.companyLimit} 家`);
    fetched = await fetchCompanies(taxIds, cache, args.companyLimit);
  }

  let existing: ReportInput["existing"];
  if (args.write) existing = await writeToDb(plan, certs, cache);

  const report = buildReport({
    date: today,
    mode: `${args.dryRun ? "dry-run" : "正式匯入"}${args.validOnly ? "，只匯入有效標章" : ""}`,
    command: `npm run import:gov -- ${process.argv.slice(2).join(" ")}`,
    sources,
    records,
    certs,
    duplicates,
    noCertNo,
    ...plan,
    existing,
    company: companySummary(plan.makers, cache, fetched),
  });
  mkdirSync(REPORT_DIR, { recursive: true });
  const out = join(REPORT_DIR, `${args.dryRun ? "dry-run" : "import"}-${today}${args.validOnly ? "-valid-only" : ""}.md`);
  writeFileSync(out, report);
  console.log(`讀 ${records.length} 列 → 標章 ${certs.length}、製造商 ${plan.makers.length}、商品 ${plan.products.length}`);
  console.log(`報表：${out}`);
}

main().catch((e) => {
  console.error(`匯入失敗：${(e as Error).message}`);
  process.exit(1);
});
