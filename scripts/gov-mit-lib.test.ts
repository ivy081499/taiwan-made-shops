// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  buildPlan,
  buildReport,
  certKey,
  csvToObjects,
  dedupeCerts,
  makerBaseSlug,
  normalizeTaxId,
  parseCsv,
  parseDate,
  pickShopCategories,
  productBaseSlug,
  slugPart,
  toCertRecord,
  truncate,
  uniqueSlug,
  unzipEntries,
  type CertRecord,
} from "./gov-mit-lib";

const TODAY = "2026-12-11";
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FIX = join(__dirname, "fixtures");

function fixtureRecords(): CertRecord[] {
  const smile = csvToObjects(readFileSync(join(FIX, "productlist", "011.csv"), "utf8")).map((r) => toCertRecord("mit_smile", "011.csv", r));
  const gold = csvToObjects(readFileSync(join(FIX, "premiumlist1.csv"), "utf8")).map((r) => toCertRecord("mit_gold", "premiumlist1.csv", r));
  return [...smile, ...gold];
}

// 做一個最小的 zip（deflate），測 unzipEntries
function makeZip(files: { name: string; data: Buffer; store?: boolean }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const comp = f.store ? f.data : deflateRawSync(f.data);
    const name = Buffer.from(f.name);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(f.store ? 0 : 8, 8);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(f.data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(f.store ? 0 : 8, 10);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(f.data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, name, comp);
    centrals.push(ch, name);
    offset += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}

describe("unzipEntries", () => {
  it("讀得出 deflate 與 stored 的檔案", () => {
    const zip = makeZip([
      { name: "011.csv", data: Buffer.from("序號,產業別\n1,毛巾\n") },
      { name: "manifest.csv", data: Buffer.from("name\n"), store: true },
    ]);
    const out = unzipEntries(zip);
    expect(out.map((e) => e.name)).toEqual(["011.csv", "manifest.csv"]);
    expect(out[0].data.toString("utf8")).toBe("序號,產業別\n1,毛巾\n");
    expect(out[1].data.toString("utf8")).toBe("name\n");
  });

  it("不是 zip 就丟錯", () => {
    expect(() => unzipEntries(Buffer.from("hello world, not a zip file at all"))).toThrow();
  });
});

describe("parseCsv", () => {
  it("處理 BOM、引號、引號內逗號與換行、跳脫引號、CRLF", () => {
    const text = '﻿a,b,c\r\n1,"x, y","he said ""hi"""\r\n2,"line1\nline2",\r\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1", "x, y", 'he said "hi"'],
      ["2", "line1\nline2", ""],
    ]);
  });

  it("沒有結尾換行、空白列略過", () => {
    expect(parseCsv("a,b\n\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("csvToObjects 用第一列當欄名並去空白", () => {
    expect(csvToObjects("﻿ 名稱 ,統編\n 甲 , 12345678 \n")).toEqual([{ 名稱: "甲", 統編: "12345678" }]);
  });
});

describe("normalizeTaxId", () => {
  it.each([
    ["12345678", "12345678"],
    [" 1234 5678 ", "12345678"],
    ["１２３４５６７８", "12345678"],
    ["2345678", "02345678"],
    ["11913502(蘇澳廠)", "11913502"],
    ["11913502（花蓮廠）", "11913502"],
    ["無", null],
    ["", null],
    ["123456789", null],
    ["12345678(甲)(乙)", null],
  ])("%s → %s", (input, want) => {
    expect(normalizeTaxId(input)).toBe(want);
  });
});

describe("parseDate", () => {
  it.each([
    ["20180705", "2018-07-05"],
    ["2018/7/5", "2018-07-05"],
    ["2018-07-05", "2018-07-05"],
    ["1070705", "2018-07-05"],
    ["107/07/05", "2018-07-05"],
    ["20181332", null],
    ["20190229", null],
    ["", null],
    ["無", null],
  ])("%s → %s", (input, want) => {
    expect(parseDate(input)).toBe(want);
  });
});

describe("toCertRecord", () => {
  it("6027 欄位", () => {
    const r = toCertRecord("mit_smile", "011.csv", {
      序號: "3",
      產業別: "成衣",
      獲證業者: " 甲公司 ",
      統一編號: "12345678",
      產品名稱: "上衣",
      產品型號: "無",
      產品效期: "20991231",
      標章編號: "01100001-00001",
      品牌名稱: "無",
      備註: "【有效】",
    });
    expect(r).toMatchObject({
      scheme: "mit_smile",
      certNo: "01100001-00001",
      taxId: "12345678",
      companyName: "甲公司",
      industry: "成衣",
      productName: "上衣",
      productModel: null,
      brand: null,
      validUntil: "2099-12-31",
      sourceDataset: "data.gov.tw/dataset/6027",
      sourceRecordId: "011.csv#3",
    });
    expect(r.raw._file).toBe("011.csv");
    expect(r.raw["備註"]).toBe("【有效】");
  });

  it("80339 欄位（項次、產品有效日期）", () => {
    const r = toCertRecord("mit_gold", "premiumlist1.csv", { 項次: "7", 標章編號: "X-1", 產品有效日期: "20200309", 品牌名稱: "U.CR+" });
    expect(r.sourceRecordId).toBe("premiumlist1.csv#7");
    expect(r.sourceDataset).toBe("data.gov.tw/dataset/80339");
    expect(r.validUntil).toBe("2020-03-09");
    expect(r.brand).toBe("U.CR+");
  });
});

describe("dedupeCerts", () => {
  const base = toCertRecord("mit_smile", "a.csv", { 序號: "1", 標章編號: "A-1", 產品型號: "M", 產品效期: "20200101" });
  it("同標章、編號、型號只留效期較晚的", () => {
    const later = { ...base, validUntil: "2021-01-01", sourceRecordId: "a.csv#2" };
    const otherModel = { ...base, productModel: "N" };
    const gold = { ...base, scheme: "mit_gold" as const };
    const { certs, duplicates } = dedupeCerts([later, base, otherModel, gold]);
    expect(duplicates).toBe(1);
    expect(certs).toHaveLength(3);
    expect(certs.find((c) => certKey(c) === certKey(base))!.sourceRecordId).toBe("a.csv#2");
  });

  it("沒有標章編號的另外列出", () => {
    const { certs, noCertNo } = dedupeCerts([{ ...base, certNo: "" }]);
    expect(certs).toHaveLength(0);
    expect(noCertNo).toHaveLength(1);
  });
});

describe("slug", () => {
  it("slugPart 只留 a-z0-9 與單一連字號", () => {
    expect(slugPart("01100028-03024")).toBe("01100028-03024");
    expect(slugPart(" AB／12__3 ")).toBe("ab-12-3");
    expect(slugPart("中文")).toBe("");
  });

  it("uniqueSlug 重複加尾碼", () => {
    const taken = new Set(["maker-1"]);
    expect(uniqueSlug("maker-1", taken)).toBe("maker-1-2");
    expect(uniqueSlug("maker-1", taken)).toBe("maker-1-3");
    expect(uniqueSlug("maker-2", taken)).toBe("maker-2");
  });

  it("製造商與商品 slug 都符合資料庫格式", () => {
    for (const s of [makerBaseSlug("tax:12345678"), makerBaseSlug("name:沒統編工作室"), productBaseSlug("01100028-03024"), productBaseSlug("中文編號")]) {
      expect(s).toMatch(SLUG_RE);
    }
    expect(makerBaseSlug("tax:12345678")).toBe("maker-12345678");
    expect(makerBaseSlug("name:甲")).toBe(makerBaseSlug("name:甲"));
  });
});

describe("pickShopCategories / truncate", () => {
  it("依商品數排、最多 8 個、有別的就不放 other", () => {
    const m = new Map([
      ["other", 10],
      ["towels", 3],
      ["socks", 5],
    ] as const);
    expect(pickShopCategories(new Map(m))).toEqual(["socks", "towels"]);
    expect(pickShopCategories(new Map([["other", 1]]))).toEqual(["other"]);
    const many = new Map(["towels", "socks", "shoes", "bags", "bedding", "tableware", "tea-ware", "cookware", "baby"].map((s, i) => [s as never, i]));
    expect(pickShopCategories(many)).toHaveLength(8);
  });

  it("truncate 依字元數截斷", () => {
    expect(truncate("一二三四", 2)).toBe("一二");
    expect(truncate(null, 2)).toBeNull();
  });
});

describe("buildPlan（用 scripts/fixtures 的小樣本）", () => {
  const records = fixtureRecords();
  const { certs, duplicates } = dedupeCerts(records);
  const plan = buildPlan(certs, TODAY);

  it("讀到 11 列、去掉 1 列重複", () => {
    expect(records).toHaveLength(11);
    expect(duplicates).toBe(1);
    expect(certs).toHaveLength(10);
  });

  it("依統編合併製造商：7 碼補 0、括號廠名併回本公司；沒統編用公司名", () => {
    expect(plan.makers.map((m) => m.key)).toEqual(["name:沒統編工作室", "tax:00234567", "tax:12345678", "tax:87654321"]);
    const ceramic = plan.makers.find((m) => m.taxId === "00234567")!;
    expect(ceramic.companyName).toBe("範例陶瓷有限公司");
    expect(ceramic.productKeys).toHaveLength(3);
    expect(ceramic.categories).toEqual(["tableware"]);
    expect(plan.makers.find((m) => !m.taxId)!.categories).toEqual(["other"]);
    expect(plan.orphanCerts).toHaveLength(0);
  });

  it("微笑標章與金選同編號同型號合成一個商品，掛兩張標章", () => {
    expect(plan.products).toHaveLength(9);
    const towel = plan.products.find((p) => p.key === "tax:12345678|01500001-00001|T-001")!;
    expect(towel.certKeys).toEqual(["mit_smile|01500001-00001|T-001", "mit_gold|01500001-00001|T-001"]);
    expect(towel.brand).toBe("測試牌");
    expect(towel.category).toBe("towels");
  });

  it("類別：磁磚、洗面盆放 other，餐具 tableware，冷氣大家電，果汁機小家電", () => {
    const cat = (name: string) => plan.products.find((p) => p.name === name)!.category;
    expect(cat("建築陶瓷-I類-內裝地磚")).toBe("other");
    expect(cat("衛生陶瓷-洗面盆")).toBe("other");
    expect(cat("日用陶瓷-瓷製餐具")).toBe("tableware");
    expect(cat("分離式冷氣機-室內機")).toBe("large-appliances");
    expect(cat("果汁機")).toBe("small-appliances");
  });

  it("引號裡的逗號與跳脫引號原樣保留", () => {
    const p = plan.products.find((x) => x.makerKey === "name:沒統編工作室")!;
    expect(p.name).toBe("手作上衣, 白色");
    expect(p.model).toBe('"經典"款');
  });

  it("有效判斷：過期商品 hasValid=false，製造商有任一有效就算", () => {
    expect(plan.products.find((p) => p.key === "tax:12345678|01500001-00002|T-002")!.hasValid).toBe(false);
    expect(plan.makers.every((m) => m.hasValid)).toBe(true);
  });

  it("slug 都合法、不重複，重跑結果一樣", () => {
    const slugs = [...plan.makers.map((m) => m.slug), ...plan.products.map((p) => p.slug)];
    for (const s of slugs) expect(s).toMatch(SLUG_RE);
    expect(new Set(slugs).size).toBe(slugs.length);
    const again = buildPlan(dedupeCerts(fixtureRecords()).certs, TODAY);
    expect(again.makers.map((m) => m.slug)).toEqual(plan.makers.map((m) => m.slug));
    expect(again.products.map((p) => p.slug)).toEqual(plan.products.map((p) => p.slug));
  });

  it("同一標章編號不同型號：商品 slug 加尾碼", () => {
    const a = toCertRecord("mit_smile", "x.csv", { 序號: "1", 統一編號: "11111111", 獲證業者: "甲", 標章編號: "01-1", 產品型號: "A", 產品效期: "20991231" });
    const b = { ...a, productModel: "B" };
    const { products } = buildPlan([a, b], TODAY);
    expect(products.map((p) => p.slug)).toEqual(["mit-01-1", "mit-01-1-2"]);
  });

  it("已被用掉的 slug 會避開", () => {
    const { makers } = buildPlan(certs, TODAY, new Set(["maker-12345678"]));
    expect(makers.find((m) => m.taxId === "12345678")!.slug).toBe("maker-12345678-2");
  });

  it("沒統編也沒公司名的標章接不到製造商", () => {
    const orphan = toCertRecord("mit_smile", "x.csv", { 序號: "1", 標章編號: "Z-1" });
    const { makers, orphanCerts } = buildPlan([orphan], TODAY);
    expect(makers).toHaveLength(0);
    expect(orphanCerts).toHaveLength(1);
  });
});

describe("buildReport", () => {
  it("列出新增家數、商品數、對不到類別、缺統編、過期標章", () => {
    const records = fixtureRecords();
    const d = dedupeCerts(records);
    const plan = buildPlan(d.certs, TODAY);
    const md = buildReport({
      date: TODAY,
      mode: "dry-run",
      command: "npm run import:gov -- --dry-run",
      sources: [{ scheme: "mit_smile", url: "https://example.test/a.zip", file: "a.zip", rows: 9 }],
      records,
      certs: d.certs,
      duplicates: d.duplicates,
      noCertNo: d.noCertNo,
      ...plan,
    });
    expect(md).toContain("| 製造商（shops）預計新增 | 4 |");
    expect(md).toContain("| 商品（products）預計新增 | 9 |");
    expect(md).toContain("| 　**過期** | 3 |");
    expect(md).toContain("| 缺統編的列（原始） | 1 |");
    expect(md).toMatch(/## 對不到類別的產業別[\s\S]*\| 成衣 \| 1 \| 1 \|/);
    expect(md).toMatch(/\| 陶瓷 \| 2 \| 3 \|/);
    expect(md).toContain("沒統編工作室");
  });
});
