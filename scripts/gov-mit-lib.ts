// M3 政府 MIT 資料匯入：純函式（解析、去重、合併成製造商、slug、報表）。
// 不碰網路、不碰資料庫，方便用 vitest 測。網路與寫入在 scripts/import-gov-mit.ts。
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { mapCategory, type CategorySlug } from "./industry-map";

export type Scheme = "mit_smile" | "mit_gold";

export const SOURCE_DATASET: Record<Scheme, string> = {
  mit_smile: "data.gov.tw/dataset/6027",
  mit_gold: "data.gov.tw/dataset/80339",
};

// 一筆標章（對應 certifications 表的一列）
export type CertRecord = {
  scheme: Scheme;
  certNo: string;
  taxId: string | null;
  taxIdRaw: string; // 原文，報表用
  companyName: string;
  industry: string;
  productName: string;
  productModel: string | null;
  brand: string | null;
  validUntil: string | null; // YYYY-MM-DD
  validUntilRaw: string;
  sourceDataset: string;
  sourceRecordId: string; // 例：011.csv#12
  raw: Record<string, string>;
};

// ---------- ZIP（只支援 stored 與 deflate，夠讀政府的 productlist.zip） ----------

export function unzipEntries(buf: Buffer): { name: string; data: Buffer }[] {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("不是 ZIP 檔（找不到中央目錄結尾）");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out: { name: string; data: Buffer }[] = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("ZIP 中央目錄格式錯誤");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(start, start + compSize);
    if (method === 0) out.push({ name, data: Buffer.from(comp) });
    else if (method === 8) out.push({ name, data: inflateRawSync(comp) });
    else throw new Error(`ZIP 內 ${name} 用了不支援的壓縮方式 ${method}`);
  }
  return out;
}

// ---------- CSV（RFC 4180：雙引號、引號內逗號與換行、"" 跳脫、BOM、CRLF） ----------

export function parseCsv(text: string): string[][] {
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

// 第一列當表頭，轉成物件（欄名去 BOM 與空白）
export function csvToObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.replace(/^﻿/, "").trim());
  return rows.slice(1).map((r) => {
    const o: Record<string, string> = {};
    header.forEach((h, i) => (o[h] = (r[i] ?? "").trim()));
    return o;
  });
}

// ---------- 欄位正規化 ----------

const EMPTY = new Set(["", "無", "-", "－", "n/a", "N/A", "NA"]);

export function cleanText(v: string | undefined): string | null {
  const t = (v ?? "").replace(/\s+/g, " ").trim();
  return EMPTY.has(t) ? null : t;
}

// 統編：只收 8 碼數字（全形數字先轉半形）；7 碼補前導 0（試算表常把開頭 0 吃掉）。
// 政府檔裡有「11913502(蘇澳廠)」這種後面括號註記廠名的，取前面 8 碼（同一家公司）。
export function normalizeTaxId(v: string | undefined): string | null {
  const t = (v ?? "").replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/\s/g, "");
  if (/^\d{8}$/.test(t)) return t;
  if (/^\d{7}$/.test(t)) return "0" + t;
  const m = t.match(/^(\d{8})[(（][^()（）]*[)）]$/);
  return m ? m[1] : null;
}

function validDate(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// 效期：20180705、2018/07/05、2018-7-5、民國 1070705 或 107/07/05
export function parseDate(v: string | undefined): string | null {
  const t = (v ?? "").trim();
  let m = t.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{2,3})(\d{2})(\d{2})$/);
  if (m) return validDate(+m[1] + 1911, +m[2], +m[3]);
  m = t.match(/^(\d{2,3})[/.-](\d{1,2})[/.-](\d{1,2})$/);
  if (m) return validDate(+m[1] + 1911, +m[2], +m[3]);
  return null;
}

// 政府 CSV 一列 → CertRecord。6027 用「序號／產品效期」，80339 用「項次／產品有效日期」。
export function toCertRecord(scheme: Scheme, file: string, row: Record<string, string>): CertRecord {
  const seq = row["序號"] ?? row["項次"] ?? "";
  const validRaw = row["產品效期"] ?? row["產品有效日期"] ?? "";
  const taxRaw = row["統一編號"] ?? "";
  return {
    scheme,
    certNo: (row["標章編號"] ?? "").trim(),
    taxId: normalizeTaxId(taxRaw),
    taxIdRaw: taxRaw,
    companyName: cleanText(row["獲證業者"]) ?? "",
    industry: cleanText(row["產業別"]) ?? "",
    productName: cleanText(row["產品名稱"]) ?? "",
    productModel: cleanText(row["產品型號"]),
    brand: cleanText(row["品牌名稱"]),
    validUntil: parseDate(validRaw),
    validUntilRaw: validRaw,
    sourceDataset: SOURCE_DATASET[scheme],
    sourceRecordId: `${file}#${seq}`,
    raw: { ...row, _file: file },
  };
}

// ---------- 去重 ----------

export function certKey(c: Pick<CertRecord, "scheme" | "certNo" | "productModel">): string {
  return `${c.scheme}|${c.certNo}|${c.productModel ?? ""}`;
}

// 同 (scheme, cert_no, product_model) 只留一筆：效期較晚的；一樣就留後面出現的（較新的檔）
export function dedupeCerts(records: CertRecord[]): { certs: CertRecord[]; duplicates: number; noCertNo: CertRecord[] } {
  const map = new Map<string, CertRecord>();
  const noCertNo: CertRecord[] = [];
  let duplicates = 0;
  for (const r of records) {
    if (!r.certNo) {
      noCertNo.push(r);
      continue;
    }
    const k = certKey(r);
    const prev = map.get(k);
    if (!prev) map.set(k, r);
    else {
      duplicates++;
      if ((r.validUntil ?? "") >= (prev.validUntil ?? "")) map.set(k, r);
    }
  }
  return { certs: [...map.values()], duplicates, noCertNo };
}

// ---------- slug ----------

export function shortHash(s: string, len = 8): string {
  return createHash("sha1").update(s).digest("hex").slice(0, len);
}

// 轉成 slug 允許的字元（a-z0-9 與單一連字號）
export function slugPart(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// 已被用掉就加 -2、-3…
export function uniqueSlug(base: string, taken: Set<string>): string {
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  taken.add(slug);
  return slug;
}

export function makerKey(c: Pick<CertRecord, "taxId" | "companyName">): string | null {
  if (c.taxId) return `tax:${c.taxId}`;
  const name = c.companyName.replace(/\s+/g, "");
  return name ? `name:${name}` : null;
}

export function makerBaseSlug(key: string): string {
  return key.startsWith("tax:") ? `maker-${key.slice(4)}` : `maker-${shortHash(key)}`;
}

export function productBaseSlug(certNo: string): string {
  const p = slugPart(certNo);
  return `mit-${p || shortHash(certNo)}`;
}

// ---------- 合併成製造商與商品 ----------

// 一個商品＝同一家（統編）的同一標章編號＋型號；同時有微笑標章與金選時合成一個商品、掛兩張標章
export type ProductPlan = {
  key: string;
  makerKey: string;
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  category: CategorySlug;
  industry: string;
  certKeys: string[];
  hasValid: boolean;
};

export type MakerPlan = {
  key: string;
  taxId: string | null;
  companyName: string;
  slug: string;
  categories: CategorySlug[];
  productKeys: string[];
  hasValid: boolean;
};

export function truncate(s: string | null, max: number): string | null {
  if (s == null) return null;
  return [...s].length > max ? [...s].slice(0, max).join("") : s;
}

export function isValidOn(c: Pick<CertRecord, "validUntil">, today: string): boolean {
  return c.validUntil != null && c.validUntil >= today;
}

export function productKeyOf(c: CertRecord): string | null {
  const mk = makerKey(c);
  return mk ? `${mk}|${c.certNo}|${c.productModel ?? ""}` : null;
}

// 店家類別：依商品數排前 8 個小類；全是 other 以外的就不放 other
export function pickShopCategories(counts: Map<CategorySlug, number>): CategorySlug[] {
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const nonOther = sorted.filter(([s]) => s !== "other").map(([s]) => s);
  const list = nonOther.length ? nonOther : (["other"] as CategorySlug[]);
  return list.slice(0, 8);
}

export function buildPlan(
  certs: CertRecord[],
  today: string,
  takenSlugs: Set<string> = new Set(),
): { makers: MakerPlan[]; products: ProductPlan[]; orphanCerts: CertRecord[] } {
  // 金選排後面：同商品時以微笑標章的欄位為主
  const ordered = [...certs].sort(
    (a, b) =>
      (a.scheme === b.scheme ? 0 : a.scheme === "mit_smile" ? -1 : 1) ||
      a.certNo.localeCompare(b.certNo) ||
      (a.productModel ?? "").localeCompare(b.productModel ?? ""),
  );
  const products = new Map<string, ProductPlan>();
  const makers = new Map<string, { names: Map<string, number>; taxId: string | null; productKeys: string[] }>();
  const orphanCerts: CertRecord[] = [];

  for (const c of ordered) {
    const mk = makerKey(c);
    const pk = productKeyOf(c);
    if (!mk || !pk) {
      orphanCerts.push(c);
      continue;
    }
    let m = makers.get(mk);
    if (!m) {
      m = { names: new Map(), taxId: c.taxId, productKeys: [] };
      makers.set(mk, m);
    }
    if (c.companyName) m.names.set(c.companyName, (m.names.get(c.companyName) ?? 0) + 1);
    const valid = isValidOn(c, today);
    const existing = products.get(pk);
    if (existing) {
      existing.certKeys.push(certKey(c));
      existing.hasValid ||= valid;
      continue;
    }
    const mapped = mapCategory(c.industry, c.productName);
    products.set(pk, {
      key: pk,
      makerKey: mk,
      slug: "",
      name: truncate(c.productName || c.productModel || c.certNo, 100)!,
      brand: truncate(c.brand, 60),
      model: truncate(c.productModel, 60),
      category: mapped,
      industry: c.industry,
      certKeys: [certKey(c)],
      hasValid: valid,
    });
    m.productKeys.push(pk);
  }

  // slug：照 key 排序後依序配，重跑時結果一樣
  const makerList: MakerPlan[] = [...makers.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, m]) => {
      const names = [...m.names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const counts = new Map<CategorySlug, number>();
      let hasValid = false;
      for (const pk of m.productKeys) {
        const p = products.get(pk)!;
        counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
        hasValid ||= p.hasValid;
      }
      return {
        key,
        taxId: m.taxId,
        companyName: names[0]?.[0] ?? "",
        slug: uniqueSlug(makerBaseSlug(key), takenSlugs),
        categories: pickShopCategories(counts),
        productKeys: m.productKeys,
        hasValid,
      };
    });
  const productList = [...products.values()].sort((a, b) => a.key.localeCompare(b.key));
  for (const p of productList) p.slug = uniqueSlug(productBaseSlug(p.key.split("|")[1]), takenSlugs);
  return { makers: makerList, products: productList, orphanCerts };
}

// ---------- 報表 ----------

export type ReportInput = {
  date: string;
  mode: string;
  command: string;
  sources: { scheme: Scheme; url: string; file: string; rows: number; note?: string }[];
  records: CertRecord[];
  certs: CertRecord[];
  duplicates: number;
  noCertNo: CertRecord[];
  makers: MakerPlan[];
  products: ProductPlan[];
  orphanCerts: CertRecord[];
  existing?: { makers: number; products: number; certs: number };
  company?: { cached: number; found: number; notFound: number; fetchedThisRun: number; inactive: { taxId: string; name: string; status: string }[] };
};

function mdCell(s: string): string {
  return s.replace(/\|/g, "／").replace(/\s+/g, " ");
}

export function buildReport(r: ReportInput): string {
  const today = r.date;
  const byScheme = (s: Scheme) => r.certs.filter((c) => c.scheme === s);
  const expired = r.certs.filter((c) => c.validUntil != null && c.validUntil < today);
  const noDate = r.certs.filter((c) => c.validUntil == null);
  const missingTax = r.records.filter((c) => !c.taxId);
  const badTaxFormat = missingTax.filter((c) => c.taxIdRaw.trim() !== "" && !EMPTY.has(c.taxIdRaw.trim()));
  const catCount = new Map<string, number>();
  for (const p of r.products) catCount.set(p.category, (catCount.get(p.category) ?? 0) + 1);
  // 以商品算：每個產業別分到哪些小類、幾個放 other
  const industryCount = new Map<string, { n: number; cats: Map<string, number> }>();
  for (const p of r.products) {
    const k = p.industry || "（空白）";
    const e = industryCount.get(k) ?? { n: 0, cats: new Map<string, number>() };
    e.n++;
    e.cats.set(p.category, (e.cats.get(p.category) ?? 0) + 1);
    industryCount.set(k, e);
  }
  const unmapped = [...industryCount.entries()]
    .map(([k, v]) => [k, v.cats.get("other") ?? 0, v.n] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const makersValid = r.makers.filter((m) => m.hasValid).length;
  const productsValid = r.products.filter((p) => p.hasValid).length;
  const makersNoTax = r.makers.filter((m) => !m.taxId).length;
  const ex = r.existing;

  const L: string[] = [];
  L.push(`# 政府 MIT 資料匯入報表（${r.mode}）`, "");
  L.push(`- 產生日期：${today}（效期早於這天算過期）`);
  L.push(`- 產生方式：\`${r.command}\``, "");
  L.push("## 資料來源", "", "| 標章 | 下載網址 | 檔案 | 列數 | 備註 |", "| --- | --- | --- | --- | --- |");
  for (const s of r.sources) L.push(`| ${s.scheme} | ${s.url} | ${s.file} | ${s.rows} | ${s.note ?? ""} |`);
  L.push("", "## 摘要", "", "| 項目 | 數量 |", "| --- | --- |");
  L.push(`| 讀到的列數 | ${r.records.length} |`);
  L.push(`| 重複列（同標章、同編號、同型號，留效期較晚的） | ${r.duplicates} |`);
  L.push(`| 沒有標章編號、略過的列 | ${r.noCertNo.length} |`);
  L.push(`| 標章（certifications）合計 | ${r.certs.length} |`);
  L.push(`| 　微笑標章 mit_smile | ${byScheme("mit_smile").length} |`);
  L.push(`| 　臺灣金選 mit_gold | ${byScheme("mit_gold").length} |`);
  L.push(`| 　有效 | ${r.certs.length - expired.length - noDate.length} |`);
  L.push(`| 　**過期** | ${expired.length} |`);
  L.push(`| 　效期空白或看不懂 | ${noDate.length} |`);
  L.push(`| 製造商（shops）${ex ? "合計" : "預計新增"} | ${r.makers.length} |`);
  if (ex) L.push(`| 　其中已在資料庫（更新） | ${ex.makers} |`);
  L.push(`| 　有有效標章（會變官方驗證） | ${makersValid} |`);
  L.push(`| 　只有過期標章（維持店家自述、未確認） | ${r.makers.length - makersValid} |`);
  L.push(`| 　沒統編、用公司名合併 | ${makersNoTax} |`);
  L.push(`| 商品（products）${ex ? "合計" : "預計新增"} | ${r.products.length} |`);
  if (ex) L.push(`| 　其中已在資料庫（更新） | ${ex.products} |`);
  L.push(`| 　有有效標章 | ${productsValid} |`);
  L.push(`| 　只有過期標章 | ${r.products.length - productsValid} |`);
  L.push(`| 統編原文不是純 8 碼、已整理的列（去掉括號廠名、補前導 0） | ${r.records.filter((c) => c.taxId && c.taxIdRaw.trim() !== c.taxId).length} |`);
  L.push(`| 缺統編的列（原始） | ${missingTax.length} |`);
  L.push(`| 　其中統編格式不對 | ${badTaxFormat.length} |`);
  L.push(`| 沒統編也沒公司名、接不到製造商的標章 | ${r.orphanCerts.length} |`);
  if (r.company) {
    L.push(`| 公司登記快取：已查 | ${r.company.cached}（找到 ${r.company.found}、查無 ${r.company.notFound}；本次新查 ${r.company.fetchedThisRun}） |`);
  }
  if (!ex) L.push("", "沒有連資料庫，製造商與商品都以「全部新增」計；正式匯入時已存在的會改成更新，不會重複新增。");

  L.push("", "## 產業別 → 類別（以商品數計）", "", "| 產業別 | 商品數 | 分到的小類 |", "| --- | --- | --- |");
  for (const [k, v] of [...industryCount.entries()].sort((a, b) => b[1].n - a[1].n)) {
    const cats = [...v.cats.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join("、");
    L.push(`| ${mdCell(k)} | ${v.n} | ${cats} |`);
  }

  L.push("", "## 對不到類別的產業別（放 other）", "");
  if (!unmapped.length) L.push("無。");
  else {
    L.push("| 產業別 | 放 other 的商品數 | 該產業別商品數 |", "| --- | --- | --- |");
    for (const [k, n, total] of unmapped) L.push(`| ${mdCell(k)} | ${n} | ${total} |`);
  }

  L.push("", "## 商品各類別數量", "", "| 小類 | 商品數 |", "| --- | --- |");
  for (const [k, n] of [...catCount.entries()].sort((a, b) => b[1] - a[1])) L.push(`| ${k} | ${n} |`);

  const LIMIT = 100;
  // 同一家、同樣的統編原文合成一行
  const missingGroups = new Map<string, { c: CertRecord; n: number }>();
  for (const c of missingTax) {
    const k = `${c.scheme}|${c.companyName}|${c.taxIdRaw}`;
    const g = missingGroups.get(k);
    if (g) g.n++;
    else missingGroups.set(k, { c, n: 1 });
  }
  L.push("", `## 缺統編的列（共 ${missingTax.length} 列，依業者合併成 ${missingGroups.size} 行）`, "");
  if (!missingTax.length) L.push("無。");
  else {
    L.push("| 標章 | 獲證業者 | 統編原文 | 列數 | 第一列來源 | 第一列標章編號 |", "| --- | --- | --- | --- | --- | --- |");
    for (const { c, n } of [...missingGroups.values()].slice(0, LIMIT))
      L.push(`| ${c.scheme} | ${mdCell(c.companyName) || "（空白）"} | ${mdCell(c.taxIdRaw) || "（空白）"} | ${n} | ${c.sourceRecordId} | ${mdCell(c.certNo)} |`);
  }

  if (r.noCertNo.length) {
    L.push("", `## 沒有標章編號的列（共 ${r.noCertNo.length} 列，未匯入）`, "", "| 來源 | 獲證業者 | 產品 |", "| --- | --- | --- |");
    for (const c of r.noCertNo.slice(0, LIMIT)) L.push(`| ${c.scheme} ${c.sourceRecordId} | ${mdCell(c.companyName)} | ${mdCell(c.productName)} |`);
  }

  if (noDate.length) {
    L.push("", `## 效期看不懂的標章（共 ${noDate.length} 筆${noDate.length > LIMIT ? `，只列前 ${LIMIT} 筆` : ""}，當作沒有有效期）`, "", "| 來源 | 標章編號 | 效期原文 |", "| --- | --- | --- |");
    for (const c of noDate.slice(0, LIMIT)) L.push(`| ${c.scheme} ${c.sourceRecordId} | ${mdCell(c.certNo)} | ${mdCell(c.validUntilRaw) || "（空白）"} |`);
  }

  if (r.company?.inactive.length) {
    L.push("", `## 公司登記狀態不是「核准設立」的製造商（共 ${r.company.inactive.length} 家，照樣匯入，給 Ivy 看）`, "", "| 統編 | 公司名稱 | 狀態 |", "| --- | --- | --- |");
    for (const c of r.company.inactive.slice(0, LIMIT)) L.push(`| ${c.taxId} | ${mdCell(c.name)} | ${mdCell(c.status)} |`);
  }
  L.push("");
  return L.join("\n");
}
