# 政府 MIT 資料匯入（M3）

規格：`docs/milestones/M03-gov-import.md`、`docs/spec/01-product.md`「政府資料與官方驗證」。

## 怎麼跑

```bash
npm run import:gov -- --dry-run                 # 下載最新檔 → 解析 → 去重 → 合併 → 報表，不碰資料庫
npm run import:gov -- --dry-run --offline       # 不下載，讀 data/raw/ 既有檔
npm run import:gov -- --dry-run --fetch-company # 也查公司登記 API（結果快取在 data/cache/）
npm run import:gov -- --dry-run --valid-only    # 只算有效標章（見「待 Ivy 確認」第 1 點）
npm run import:gov -- --write                   # 正式寫入：Ivy 看過報表才跑
```

- 報表寫到 `data/reports/dry-run-<日期>.md`（進 Git）；正式匯入寫 `import-<日期>.md`。
- `--write` 需要 `SUPABASE_URL` 與 `SUPABASE_SERVICE_ROLE_KEY`（環境變數或 `.env.local`），沒有就拒絕執行。不加 `--dry-run` 或 `--write` 也拒絕執行，避免手滑寫入。
- `--company-limit=N`：這次最多查幾家公司登記（預設 1000）。

## 下載網址（請 Ivy 確認）

2026-12-11 從 data.gov.tw 的資料集 API（`https://data.gov.tw/api/v2/rest/dataset/<編號>`）查到：

| 資料集 | 下載網址 | 格式 |
| --- | --- | --- |
| [6027 MIT 微笑標章通過驗證產品](https://data.gov.tw/dataset/6027) | https://keid.nat.gov.tw/mittw/Files/Download/productlist.zip | ZIP，內含 26 個產業別 CSV（`011.csv`～`301.csv`）＋ `manifest.csv`、`schema-*.csv`；欄位：序號、產業別、獲證業者、統一編號、產品名稱、產品型號、產品效期、標章編號、品牌名稱、備註 |
| [80339 臺灣金選獲獎產品](https://data.gov.tw/dataset/80339) | https://www.ida.gov.tw/opendata/00/premiumlist1.csv | CSV；欄位：項次、產業別、獲證業者、統一編號、標章編號、產品名稱、產品有效日期、產品型號、品牌名稱、備註 |
| [22197 公司登記基本資料-應用一](https://data.gov.tw/dataset/22197) | `https://data.gcis.nat.gov.tw/od/data/api/5F64D864-61CB-4D0D-8AD9-492047CC1EA6?$format=json&$filter=Business_Accounting_NO eq <統編>&$skip=0&$top=1` | JSON API；用 Company_Name、Company_Location、Company_Status_Desc |

兩個檔都下載得到，dry-run 用的是真資料（不是樣本）。`scripts/fixtures/` 的小樣本只給測試用。

## 做了什麼（對照 M03 1～7 點）

1. 下載到 `data/raw/`（不進 Git）；下載失敗時改用 `data/raw/` 舊檔並在報表註明。ZIP 與 CSV 都自己解析，沒裝套件。
2. 每列 → `certifications`（6027 → `mit_smile`、80339 → `mit_gold`），原始整列存 `raw`（多一個 `_file` 記來源檔），`source_record_id` = `檔名#序號`。用 (scheme, cert_no, product_model) 去重，留效期較晚的。
3. 依統編合成一筆 `shops`：`roles {maker}`、`origin_levels {made_in_taiwan}`、`data_sources {gov_mit}`、`company_name`、`tax_id`；公司名稱與 `registered_address` 用公司登記 API 補，快取在 `data/cache/gcis-company.json`（不進 Git），一秒查一次，碰到「超出本日最大介接次數」就停，下次接著查。
4. 每個商品一筆 `products` 掛在製造商下；類別用 `scripts/industry-map.ts`，對不到放 `other` 並在報表列出。
5. 寫完呼叫 `sync_shop_verification()`。
6. `--dry-run` 報表：新增幾家、幾個商品、對不到類別的產業別、缺統編的列、過期標章數，另外列重複列、效期看不懂的列、公司登記狀態不是「核准設立」的公司。
7. 重跑：標章用 (scheme, cert_no, product_model) 找回舊的 id 再 upsert；製造商用統編找；商品用標章上的 `product_id` 找。已存在的只更新政府欄位，不重複新增。slug：製造商 `maker-<統編>`（沒統編用 `maker-<公司名雜湊 8 碼>`），商品 `mit-<標章編號>`，重複加 `-2`、`-3`。

第 8 點（卡片與 /about 出處文字）要改 `src/`，不在這次範圍。

## 程式在哪

| 檔案 | 內容 |
| --- | --- |
| `scripts/import-gov-mit.ts` | 指令入口：下載、公司登記 API、寫入資料庫 |
| `scripts/gov-mit-lib.ts` | 純函式：ZIP、CSV、欄位整理、去重、合併、slug、報表 |
| `scripts/industry-map.ts` | 產業別 → 小類對照 |
| `scripts/*.test.ts` | vitest 測試（`npm test` 會跑） |
| `scripts/fixtures/` | 測試用小樣本 |

## 待 Ivy 確認

以下是我照 `docs/DECISIONS.md` 先自己決定的，Ivy 看過報表再定案：

1. **資料量可能塞爆 Supabase Free（500MB）**：真資料有 24.8 萬筆標章、24.6 萬個商品、2,431 家製造商，其中 87% 的標章已過期（有效的只有 3.1 萬筆、611 家）。全部匯入粗估 300～450MB（含原始整列與搜尋索引），會碰到免費額度。DECISIONS 寫「全部匯入」，所以預設照做；另外加了 `--valid-only`（只匯有效標章），建議正式匯入用它。
2. **只有過期標章的製造商要不要上架**：全部匯入時這 1,820 家會顯示「店家自述＋台灣製造、未確認」，商品也一樣標台灣製造。若不想讓過期資料出現在網站上，用 `--valid-only`。
3. **服飾沒有對應小類**：成衣、內衣、毛衣、泳裝共 5.4 萬個商品放 `other`（其他日用品）。建議新增「衣物」小類。建材（磁磚、衛浴、石材、木地板、窗簾）、農藥、動物用藥也放 `other`；要不要乾脆不匯這些非日用品，請 Ivy 決定。
4. **類別多看產品名稱**：規格只寫「產業別 → 小類」，但「陶瓷」大多是磁磚、「家電」大多是冷氣，只看產業別會分錯。所以陶瓷、木竹製品、第三類產品、環保標章、正字標記再看產品名稱關鍵字（餐具、茶具、線香…），家電裡的冷氣、冰箱、洗衣機、熱水器等分到大家電。
5. **統編帶廠名**：政府檔有 1,879 列統編寫成「11913502(蘇澳廠)」，我取前 8 碼併回本公司；7 碼的補前導 0。
6. **沒統編的**：只剩 1 家（台灣水泥和平分公司和平廠，3 列）統編寫「無」，用公司名稱合併成一家製造商（slug 用雜湊）。這家沒有 `tax_id`，匯入時直接把標章的 `shop_id` 接上，一樣會變官方驗證。
7. **微笑標章與金選同一個商品**：同統編、同標章編號、同型號就合成一個商品，掛兩張標章。
8. **店家名稱**：新建的製造商用公司登記名稱（查不到用「獲證業者」）；已存在的店家不覆蓋名稱與類別，只補政府欄位。
9. **公司登記 API 只查得到公司**：行號、商號查不到（快取記 `found:false`），名稱用獲證業者、沒有登記地址。API 每日上限沒公告數字，所以一秒查一次、每次最多 1000 家，用完自動停。
10. **正字標記、環保標章、化粧品 GMP、農藥等**：這些是 6027 的 ZIP 裡的產業別，一樣當 `mit_smile` 匯入。
11. **效期判斷**：報表用台北日期；資料庫 `sync_shop_verification()` 用資料庫的 `current_date`，跨日前後幾小時可能差一天。
