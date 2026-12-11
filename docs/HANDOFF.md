# 台灣製造店家網站 開發交接（給 Claude Code）

Dec 11, 2026 · @Ivy

## 怎麼用這份文件

這份文件是給 Claude Code 的完整開發規格。用法：先照「給 Claude Code 的里程碑指令與驗收標準」的 M0，把整份文件存成專案裡的 `docs/HANDOFF.md` 當背景；之後一次貼一段里程碑指令，每段做完照驗收清單檢查，全部過了才貼下一段。原則是**先把功能做出來，外觀先維持中性，樣式全部走 design tokens，最後再一次改版**。

- 依據：[台灣製造店家網站 規劃書](https://claude.ai/artifact/3V8xttB5YuSLgNZw2gnUgQ) 與 [使用者條款（草案）](https://claude.ai/artifact/7DSScaw3oKxyBaZF9qmkFw)。兩者和本文件衝突時，以本文件為準。
- 「【未決】」標記的地方還沒決定，Claude Code 碰到要先停下來問 Ivy，不可自己決定。
- 會花錢、會公開上線、要開新帳號或同意條款的步驟，一律由 Ivy 自己做，Claude Code 只能列出步驟。

## 產品目標與各階段範圍

網站讓台灣人找到「台灣製造」的店家與商品，靠路人附證據的評論檢驗商品是不是真的台灣製。第一個類別是日用品，不限商品種類。先做網站，確定有人用再做 App。

核心規則：

- **產地分三級**：全台灣製造（`full`）、部分台灣製造（`partial`）、台灣品牌但國外製造（`brand_only`）。店家頁顯示店家自述的等級，評論者再回報他看到的等級。
- **兩個分數分開**：商品品質（1～5）與產地可信度（1～5），店家頁並列顯示。
- **好評區與負評區**：評論者自己選放哪一區，兩區分開顯示，負評也打分數。
- **說不是台灣製必附證據**：回報「台灣品牌、國外製造」或「非台灣製造」，或回報等級低於店家自述時，至少要一張證據照片（產地標示、包裝、發票）。
- **一帳號一店一評**：Google 或 LINE 登入，同一帳號對同一家店只能有一則評論，可以修改。
- **檢舉與下架**：任何人（包括沒註冊的店家）都能檢舉，7 個工作天內處理，處理紀錄永久保存。

| 階段 | 範圍 | 不做 | 進下一階段的門檻 |
| --- | --- | --- | --- |
| 1 瀏覽與搜尋 | 匯入 Ivy 整理的 100 家日用品店；首頁、搜尋、店家頁、關於、條款、隱私權頁；檢舉先用 Email | 登入、評論、新增店家 | 有穩定訪客 |
| 2 路人參與 | Google／LINE 登入、同意條款、評論（兩區兩分數＋照片）、路人新增店家（待審）、站內檢舉、管理後台 | 店家認領、回覆、付費 | 累積足夠真人評論 |
| 3 店家認證 | 店家認領、店家回覆評論、店家編輯自己的資料、付費功能【未決：付費內容與金流】 | App | 店家願意付費 |
| 4 App | 用同一套 Supabase 後端做手機 App | — | — |

## 技術架構與既有程式碼起點

已經有一份可以 build 的專案骨架，從它接著做，不要重開新專案。骨架已推上 GitHub 公開庫 `ivy081499/taiwan-made-shops` 的 main，在 Mac 上用 `git clone https://github.com/ivy081499/taiwan-made-shops.git` 拿到。因為 repo 是公開的，金鑰一律不能進 Git。

| 項目 | 選擇 | 備註 |
| --- | --- | --- |
| 框架 | Next.js 15（App Router、TypeScript strict） | 骨架是 15.5，React 19 |
| 樣式 | Tailwind CSS 4 | 顏色、字體集中在 design tokens（見「設計方向」） |
| 資料庫、登入、圖片 | Supabase（Postgres、Auth、Storage） | 用 `@supabase/ssr` 分 server／browser client |
| 部署 | Vercel | 接 GitHub，push 到 main 自動部署 |
| 地圖（選配） | Google 地圖連結（免費）＋ Maps Embed 嵌入（選配，免費但要金鑰） | 免費；階段 1 不做 |
| 防機器人 | Cloudflare Turnstile | 免費；用在未登入的檢舉表單 |
| 測試 | Vitest（邏輯）、Playwright（頁面冒煙測試） | 新增 |

骨架目前有的東西：

- 頁面：`/`、`/search`、`/shops/[slug]`、`/about`、404。
- `src/lib/types.ts`：產地等級（`full`／`partial`／`brand_only`）、縣市清單、`Shop` 型別。
- `src/lib/shops.ts`：有 Supabase 環境變數就讀資料庫，沒有就用 `sample-data.ts` 的 3 筆範例。
- `supabase/migrations/0001_shops.sql`、`0002_reviews_and_claims.sql`：**還沒在任何資料庫執行過**，要換成本文件「資料模型與 SQL」那一節的三個檔案。
- 元件：`OriginBadge`、`SearchForm`、`ShopCard`、`SiteHeader`、`SiteFooter`。

資料夾慣例（在骨架上擴充）：

```text
src/
  app/
    (site)/            公開頁面：首頁、搜尋、店家頁、關於、條款、隱私
    (auth)/            登入、onboarding、登入 callback（階段 2）
    me/                我的評論、我新增的店家（階段 2）
    admin/             管理後台（階段 2）
    dashboard/         店家後台（階段 3）
    api/               route handlers（LINE 登入、檢舉表單）
  components/          共用元件；ui/ 放純樣式元件
  lib/
    supabase/server.ts、browser.ts、admin.ts（service role，只能在 server 用）
    validation/        zod schema
    origin.ts          產地等級文字、排序、比較
supabase/migrations/   SQL
scripts/               匯入店家等一次性腳本
docs/                  這份交接文件存一份 HANDOFF.md
```

原則：資料讀取用 Server Components；寫入用 Server Actions 並以 zod 驗證；`SUPABASE_SERVICE_ROLE_KEY` 只出現在 `lib/supabase/admin.ts` 與 `scripts/`，絕不進到瀏覽器。

## 頁面與使用流程

階段 1 共 7 個公開頁面，階段 2 加登入、評論、新增店家與後台，階段 3 加店家後台。

| 路徑 | 頁面 | 階段 | 誰能看 | 重點 |
| --- | --- | --- | --- | --- |
| `/` | 首頁 | 1 | 所有人 | 搜尋框、產地等級說明、最新收錄店家、熱門店家（依評論數） |
| `/search` | 搜尋與列表 | 1 | 所有人 | 關鍵字、類別（可多選）、縣市、產地等級篩選；網址帶參數可分享；每頁 24 筆 |
| `/shops/[slug]` | 店家頁 | 1（評論區 2） | 所有人 | 店家自述、產地等級與說明、證據連結、兩個分數、好評區／負評區分頁 |
| `/about` | 關於與產地等級 | 1 | 所有人 | 三個等級的判定方式、評分怎麼算 |
| `/terms`、`/privacy` | 使用條款、隱私權政策 | 1 | 所有人 | 有版本號與更新日 |
| `/report` | 檢舉 | 1（Email）／2（表單） | 所有人 | 階段 1 只顯示檢舉信箱；階段 2 表單，未登入要過 Turnstile |
| `/login` | 登入 | 2 | 未登入 | Google、LINE 兩個按鈕 |
| `/onboarding` | 設定暱稱、同意條款 | 2 | 首次登入者 | 勾選同意條款與隱私權政策才能發文 |
| `/shops/[slug]/review` | 寫／改評論 | 2 | 已登入且同意條款 | 已評過就進入修改 |
| `/shops/new` | 新增店家 | 2 | 已登入且同意條款 | 送出後狀態「待審」，只有自己和管理員看得到 |
| `/me` | 我的評論、我新增的店家、刪除帳號 | 2 | 本人 | 顯示待審／被隱藏的原因 |
| `/admin/*` | 管理後台 | 2 | 管理員 | 見「管理後台」一節 |
| `/shops/[slug]/claim` | 認領店家 | 3 | 已登入 | 上傳證明文件 |
| `/dashboard` | 店家後台 | 3 | 認證店家 | 編輯店家資料、回覆評論 |

### 流程 A：找店（階段 1）

1. 首頁輸入關鍵字或點產地等級 → `/search?q=…&origin=full`。
2. 列表卡片顯示店名、縣市、產地等級徽章、品質分數與產地可信度分數（階段 1 沒有評論時顯示「尚無評論」）。
3. 點進店家頁看產地說明與證據連結；「檢舉這家店」連到 `/report?shop=<slug>`。

### 流程 B：寫評論（階段 2）

1. 店家頁點「寫評論」；未登入先到 `/login`，登入後回到原頁（用 `next` 參數）。
2. 首次登入先到 `/onboarding`：設定暱稱（預設「會員xxxxxx」，不自動用真名）、勾選同意條款與隱私權政策，寫入同意紀錄。
3. 表單欄位依序：放哪一區（好評／負評）→ 品質分數 → 產地可信度分數 → 你看到的產地等級（全台灣製造／部分台灣製造／台灣品牌、國外製造／非台灣製造／不確定）→ 內容（10～2000 字）→ 購買地點與時間（選填）→ 利害關係揭露（選填）→ 照片（最多 5 張）。
4. 若回報等級需要證據（見「照片上傳規則」），沒附證據照片時送出鈕不能按，並顯示原因。
5. 送出後回到店家頁，該評論出現在對應的區塊；分數即時更新。

### 流程 C：路人新增店家（階段 2）

1. `/shops/new` 先輸入店名，系統用相似名稱比對已有店家，有疑似重複時先列出來。
2. 填店家資料與自述產地等級、產地說明、證據網址（官網或包裝標示頁）。
3. 送出後狀態「待審」，管理員通過才公開；一個帳號一天最多新增 5 家。

### 流程 D：檢舉（階段 1 起）

見「檢舉與下架流程」一節。

## 商品類別與店家地圖

Ivy 12/11 新增的兩個需求：店家的商品類型可以多選；店家可以放 Google 地圖地點，讓客人直接開地圖看位置。

### 商品類別（可多選）

- 類別分兩層，存在 `categories` 表：大類「日用品」底下 21 個小類（毛巾、襪子、鞋子、包袋、小家電……，完整清單在 0001 SQL）。之後開新大類只要新增資料，不用改程式。
- 店家存在 `shops.categories`（文字陣列），**至少 1 個、最多 8 個**，只能選啟用中的小類；資料庫會擋掉不存在的類別，並自動去重。
- 搜尋篩選可多選，條件是「任一符合」；用 GIN 索引，查詢寫法是 `categories && ARRAY[...]`（supabase-js 用 `.overlaps('categories', [...])`）。
- 表單用可勾選的標籤（Checkbox 群組），依 `sort` 排序；手機上一行兩個。
- 管理員可以在後台新增、改名、停用類別（停用的類別不能再被選，但已選的店家照樣顯示，後台列出來讓 Ivy 改）。

### 店家地圖

選擇：**先用免費的「在 Google 地圖開啟」連結，嵌入地圖做成選配。** 這樣上線不需要任何 Google 金鑰或信用卡，也不會被收費。

| 做法 | 客人看到什麼 | 費用 | 需要什麼 |
| --- | --- | --- | --- |
| A. 連結按鈕（預設） | 按「在 Google 地圖開啟」，手機直接開 Google 地圖 App，可導航 | 免費 | 不需要金鑰 |
| B. 嵌入地圖（選配） | 店家頁直接看到小地圖 | Maps Embed API 官方寫免費、不限次數 | 要 Google Cloud 專案與 API 金鑰（可能要綁付款方式，由 Ivy 決定） |
| 不採用：Places 自動完成、地址轉座標 | 打地址自動跳選項 | 依次數收費 | 會產生費用，先不做 |

資料欄位（都選填）：

- `google_maps_url`：店家或新增者從 Google 地圖按「分享」複製的網址。資料庫只接受 `maps.app.goo.gl`、`goo.gl/maps`、`google.com/maps`、`maps.google.com` 開頭，避免被塞奇怪連結。
- `latitude`、`longitude`：有就填，要一起填，限台澎金馬範圍。完整的 Google 地圖網址裡有 `@緯度,經度` 時，表單自動解析帶入；短網址不解析，不另外呼叫付費服務。

按鈕網址規則：

1. 有 `google_maps_url` → 直接用它。
2. 沒有但有地址 → `https://www.google.com/maps/search/?api=1&query=` 加上「店名 地址」（URL 編碼）。
3. 純網店（`is_online_only`）或沒有地址 → 不顯示地圖區。

嵌入地圖（選配）規則：

- 只有設了 `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY` 才顯示「顯示地圖」按鈕，**按了才載入** iframe（`https://www.google.com/maps/embed/v1/place?key=…&q=…`），不拖慢頁面，也不會一進頁就把訪客資料送給 Google。
- 金鑰在 Google Cloud 只開 Maps Embed API，並限制 HTTP 來源為正式網址與 `localhost:3000`。
- CSP 要加 `frame-src https://www.google.com`。

參考：[Maps Embed API 用量與計費](https://developers.google.com/maps/documentation/embed/usage-and-billing)（官方寫明免費、不限次數，需 API 金鑰）。

## 各頁版面

寬度小於 768px 算手機，1024px 以上算桌機，中間用手機排法加寬。按鈕文字照下面寫，「→」是點了去哪裡。所有畫面文字集中在 `src/lib/copy.ts`，之後好改。階段 2、3 的頁面先照這裡留好路由與版面，到該里程碑再做。

### 全站共用

**導覽列**（每頁最上方，往下捲時固定在頂端）

- 手機：左邊站名（→ /）；右邊放大鏡圖示（→ /search 並把游標放進搜尋框）和選單圖示。選單裡有：找店家（/search）、關於我們（/about）、建議店家（階段 1 → /about#suggest，階段 2 起 → /shops/new）、登入（/login）或已登入時的頭像選單。
- 桌機：左邊站名；中間搜尋框，提示字「找台灣製造的店家或商品」，按 Enter → /search?q=；右邊文字連結「找店家」「關於」「建議店家」，最右邊「登入」按鈕或頭像。
- 頭像選單：我的評論與店家（/me）、我的店家後台（/dashboard，認領通過才出現）、管理後台（/admin，管理員才出現）、登出（登出後留在原頁，跳提示「已登出」）。

**頁尾**（每頁最下方）

- 站名與一句話：「收錄台灣製造的日用品店家，標示產地等級與證據。」
- 連結：關於我們、產地等級怎麼判斷（/about#origin）、服務條款、隱私權政策、檢舉與更正（/report）、聯絡我們（mailto 到 `ADMIN_CONTACT_EMAIL`）。手機排兩欄，桌機排一行。
- 最後一行：© 年份 站名。

**共用狀態**

- 載入中：列表用 6 張骨架卡片，單頁用骨架區塊，不用整頁轉圈遮罩。
- 載入失敗：在該區塊內顯示「載入失敗，請稍後再試。」和「重新整理」按鈕。
- 404：標題「找不到這個頁面」，說明「店家可能已下架，或網址有誤。」，按鈕「回首頁」「搜尋店家」。
- 表單送出中：按鈕變灰並顯示「送出中…」，不能重複按。
- 提示訊息（toast）出現在畫面下方中間，3 秒後消失。

**店家卡片**（首頁和搜尋共用）：店名、產地等級標章、類別標籤最多 3 個（多的顯示「+2」）、縣市（純網店顯示「網路商店」）、一句介紹（最多 2 行）。整張卡點了 → /shops/\[slug\]。

### 首頁 /

手機由上到下：

1. 主視覺：標題「買台灣製造，從這裡找」，副標「每家店都標示產地等級與證據」，搜尋框加「搜尋」按鈕 → /search?q=。
2. 類別捷徑：橫向捲動的類別標籤（從 categories 表照 sort 排），點了 → /search?cat=slug。
3. 產地等級說明：三張小卡（全台灣製造、部分台灣製造、台灣品牌），各一句說明，下方「看判斷方式」→ /about#origin。
4. 最新上架：6 張店家卡片，底下「看全部店家」→ /search。
5. 建議店家橫幅：「知道好的台灣製造店家？」加「建議店家」按鈕。

桌機：順序相同；類別捷徑改成換行排列；產地等級三卡並排；最新上架一行 3 張共兩行。

沒有任何上架店家時，最新上架區顯示「店家整理中，很快上線。」

### 搜尋 /search

手機由上到下：

1. 搜尋框（帶入 q），右邊「篩選」按鈕，有選條件時顯示數量，例如「篩選 (2)」。
2. 已選條件列：每個條件一個可以按 × 移除的標籤，最後「清除全部」。
3. 結果數「共 37 家」與排序（階段 1 只有「最新」）。
4. 店家卡片一欄。
5. 分頁：「上一頁」「第 2 / 5 頁」「下一頁」。

篩選面板：手機是從底部拉起的抽屜，桌機是左側固定欄。內容依序是類別（勾選，可多選）、縣市（下拉，含「網路商店」）、產地等級（三個勾選）。手機抽屜底部有「清除」和「顯示結果」；桌機一勾就更新結果。

桌機：左欄 260px 放篩選，右邊結果一行 3 張。

網址參數：`q`、`cat`（可重複）、`county`、`origin`（可重複）、`page`。改任何條件時 page 回到 1。

沒結果時：「找不到符合的店家。」，下方「試試少選幾個條件」和「清除全部篩選」按鈕；有關鍵字時再加「建議店家」連結。

### 店家頁 /shops/\[slug\]

手機由上到下：

1. 麵包屑：首頁 › 找店家 › 店名。
2. 標題區：店名、產地等級標章（點了跳出說明）、已認證徽章（`is_verified` 時才有）、類別標籤（點了 → /search?cat=）。
3. 動作列：「前往官網」（另開分頁，有官網才出現）、「分享」（用手機內建分享；不支援時複製網址並提示「已複製網址」）。
4. 產地說明卡：等級、產地說明、「看證據來源」（另開分頁）、「資料最後更新 2026/12/11」。
5. 店家介紹。
6. 地址與地圖：地址文字加「複製地址」；「在 Google 地圖開啟」按鈕（另開分頁）；有設嵌入金鑰時多一個「顯示地圖」按鈕，按了才在原處載入 16:9 地圖。純網店整區換成「網路商店，沒有實體地址」。
7. 社群連結圖示（IG、FB、LINE）。
8. 評論區（階段 1 顯示「評論功能即將開放」）。
9. 底部小字「資料有誤？檢舉或更正」→ /report?shop=slug。

桌機：兩欄。左欄約 2/3 放 2、4、5、8；右欄約 1/3 往下捲時固定，放 3、6、7、9。

```text
桌機示意
┌──────────────── 導覽列 ────────────────┐
│ 首頁 › 找店家 › 店名                     │
│ ┌─────────── 左欄 ───────────┐ ┌─ 右欄 ─┐ │
│ │ 店名  [全台灣製造] [已認證] │ │前往官網│ │
│ │ #毛巾 #寢具                 │ │分享    │ │
│ │ 產地說明卡                  │ │地址    │ │
│ │ 店家介紹                    │ │Google  │ │
│ │ 評論區                      │ │地圖    │ │
│ └─────────────────────────────┘ │社群    │ │
│                                 │檢舉    │ │
│                                 └────────┘ │
└──────────────── 頁尾 ──────────────────┘
```

階段 2 的評論區：

- 上方摘要：產地可信度和品質兩個平均分數、評論數。
- 分頁籤「好評」「負評」，預設好評。
- 「寫評論」按鈕：沒登入 → /login?next=/shops/slug/review；已經評論過就改成「你已經評論過」並連到自己那則。
- 每則評論：暱稱、日期、分數、內容、照片縮圖（點了看大圖）、店家回覆（縮排顯示）、「檢舉」。
- 一次 10 則，底下「載入更多」。
- 沒評論時：「還沒有評論，來寫第一則吧。」

### 關於 /about、條款 /terms、隱私 /privacy

單欄文章版，最寬 720px。/about 依序是：網站在做什麼、產地等級怎麼判斷（錨點 #origin）、怎麼建議店家（#suggest）、聯絡方式。條款和隱私頁最上方用黃色提示框寫「草稿，正式上線前會由律師審閱」。

### 檢舉與更正 /report

階段 1：一段說明加「寄信給我們」按鈕（mailto，主旨帶入店名）。

階段 2 表單依序：店家（從網址帶入，也可以搜尋選）、檢舉類型（產地不實、資料錯誤、評論不當、其他）、說明（必填，20 到 1000 字）、證據網址（選填）、聯絡 Email（沒登入才要填，必填）、Turnstile、「送出檢舉」按鈕。

送出成功：表單換成「已收到，我們會在 7 個工作天內處理。」和「回店家頁」按鈕。錯誤顯示在欄位下方，例如「請至少寫 20 字」。

### 登入 /login（階段 2）

置中卡片：標題「登入」，說明「登入後可以寫評論、建議店家」，按鈕「用 Google 登入」「用 LINE 登入」，下方小字「登入代表你同意服務條款與隱私權政策」（兩個都是連結）。

成功後：第一次登入 → /onboarding?next=原本要去的頁；其他 → next 參數或首頁。網址帶 error 時，卡片上方顯示「登入沒有成功，請再試一次。」

### 第一次設定 /onboarding（階段 2）

置中卡片：標題「設定暱稱」，說明「暱稱會顯示在你的評論上，不會顯示真實姓名。」欄位是暱稱（預設「會員xxxxxx」，1 到 30 字）和「我已閱讀並同意服務條款」勾選框（必勾，由使用者自己勾）。按鈕「完成」。

成功 → next 參數或首頁，提示「設定完成」。已經設定過的人進來直接導回首頁。

### 寫評論 /shops/\[slug\]/review（階段 2）

單欄表單，最上方顯示店名和產地等級，欄位順序照「頁面與使用流程」的流程 B。底部「送出評論」和「取消」（→ 店家頁）。有沒送出的內容時離開，先跳「內容還沒送出，確定要離開？」。

成功 → 店家頁並捲到自己那則，提示「評論已送出」（需要審核時改成「評論已送出，審核後會顯示」）。

### 建議店家 /shops/new（階段 2）

欄位依序：店名、類別（勾選 1 到 8 個）、縣市、地址、「這是網路商店，沒有實體店面」（勾了就藏起地址和地圖欄位）、Google 地圖網址（說明「在 Google 地圖按分享 → 複製連結」）、官網、社群連結、產地等級（三選一，各附說明）、產地證據說明、證據網址、Turnstile。按鈕「送出建議」。

送出前先比對名稱相近的店家，有的話顯示「這些店家已經在網站上了」清單，和「還是要送出」按鈕。

成功 → /me 的「我建議的店家」，提示「已送出，審核通過後會上架」。

### 我的 /me（階段 2）

手機：最上方頭像、暱稱、「編輯暱稱」；下面分頁籤「我的評論」「我建議的店家」「帳號」。桌機改成左側分頁選單、右側內容。

- 我的評論：店名、日期、狀態，每則有「編輯」「刪除」（刪除先確認）。沒有時：「你還沒寫過評論。」和「找店家」按鈕。
- 我建議的店家：店名和狀態（審核中、已上架、退回並顯示原因）。沒有時：「你還沒建議過店家。」
- 帳號：登入方式、「登出」、「刪除帳號」（紅色，要再確認一次，並說明評論會怎麼處理）。

### 管理後台 /admin（只有管理員能進，其他人看到 404）

以桌機為主，手機改單欄。左側選單：總覽、待審店家、店家、評論、檢舉、認領、類別、會員、操作紀錄。

- 總覽：待處理數字卡（待審店家、待審評論、未結檢舉、待審認領），點卡片到該頁。
- 各列表頁：上方篩選（狀態、關鍵字），下面表格每頁 50 筆。點一列從右邊滑出詳情，底部放動作按鈕（上架、退回、隱藏；退回和隱藏要填原因）。做完提示「已上架」等並重新整理列表。
- 類別：表格可以改名、改排序、停用，右上「新增類別」。停用前提示「有 N 家店用這個類別」。
- 沒有待處理時：「目前沒有待處理的項目。」

### 認領 /shops/\[slug\]/claim 與店家後台 /dashboard（階段 3）

認領頁：說明認領條件、上傳證明、「送出認領」→ /me 顯示審核中。店家後台：編輯店家資料（欄位同建議店家；改產地等級要重新審核）、評論列表與「回覆」、「預覽店家頁」。

## 資料模型與 SQL

資料庫分三個 migration 檔，依階段執行；三個檔已在 PostgreSQL 16 加上模擬的 Supabase auth／storage 實際跑過，權限規則也測過（未登入只看得到上架店家、沒附證據不能說國外製造、同店不能評第二次、一般會員改不了角色與評論狀態、管理員動作都留紀錄）。

骨架裡原本的 `0001_shops.sql`、`0002_reviews_and_claims.sql` 刪掉，換成下面三個檔。

| 資料表／物件 | 階段 | 用途 |
| --- | --- | --- |
| `profiles`、`public_profiles` | 1 | 會員；公開只露暱稱與頭像 |
| `shops` | 1 | 店家；狀態 待審／上架／隱藏／退回 |
| `terms_acceptances` | 2 | 同意條款紀錄（時間、版本） |
| `reviews`、`review_photos` | 2 | 評論與照片；同帳號同店一則 |
| `shop_stats`（view） | 2 | 好評數、負評數、平均品質、平均產地可信度、確實台灣製比例 |
| `reports` | 2 | 檢舉 |
| `moderation_actions` | 2 | 處理紀錄，只能新增不能改刪 |
| `shop_claims`、`shop_replies` | 3 | 認領申請、店家回覆 |
| 儲存桶 `review-photos`（公開）、`report-evidence`、`claim-docs`（私人） | 2／3 | 照片與文件 |

幾個關鍵設計：

- **寫評論只走 `submit_review()`**：一次寫入評論與照片，並在資料庫層檢查證據規則，前端繞不過。
- **管理員動作只走 `moderate()`、`resolve_report()`、`review_claim()`、`moderate_reply()`**：改狀態和寫處理紀錄在同一個交易完成，不會漏記。
- **欄位級權限**：一般會員只能改自己的暱稱、頭像、評論內容與分數；改回報產地等級要刪掉重寫。
- **「確實台灣製比例」**：回報等級大於等於店家自述等級的評論數 ÷ 有回報等級（不含「不確定」）的評論數。
- 中文搜尋：`pg_trgm` 索引對 3 個字以上的查詢有效；1～2 個字用 `ilike` 掃全表，幾千家店內都夠快。

### supabase/migrations/0001\_stage1\_shops.sql

```sql
-- 階段 1：會員資料骨架、商品類別、店家、管理員判斷
create extension if not exists pg_trgm;

create type public.origin_level as enum ('full', 'partial', 'brand_only');
-- full = 全台灣製造，partial = 部分台灣製造，brand_only = 台灣品牌、國外製造
create type public.shop_status as enum ('pending', 'published', 'hidden', 'rejected');
create type public.user_role as enum ('user', 'shop', 'admin');

-- 會員（Supabase Auth 建帳號時自動建一筆）
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  avatar_url   text,
  role         public.user_role not null default 'user',
  is_banned    boolean not null default false,
  onboarded_at timestamptz,
  created_at   timestamptz not null default now()
);

-- 公開只露出暱稱與頭像
create view public.public_profiles as
  select id, display_name, avatar_url from public.profiles;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_banned
  );
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- 不自動用 Google／LINE 的真名，預設暱稱「會員」加 6 碼
  insert into public.profiles (id, display_name)
  values (new.id, '會員' || substr(replace(new.id::text, '-', ''), 1, 6));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 商品類別：兩層（大類／小類），店家可多選小類
create table public.categories (
  slug        text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null unique check (char_length(name) between 1 and 20),
  parent_slug text references public.categories (slug) on update cascade,
  sort        int not null default 0,
  is_active   boolean not null default true
);

insert into public.categories (slug, name, parent_slug, sort) values
  ('daily-goods',         '日用品',         null,          1),
  ('towels',              '毛巾',           'daily-goods', 10),
  ('socks',               '襪子',           'daily-goods', 20),
  ('functional-wear',     '機能衣物與護具', 'daily-goods', 30),
  ('shoes',               '鞋子',           'daily-goods', 40),
  ('bags',                '包袋',           'daily-goods', 50),
  ('hats-scarves',        '帽子與圍巾',     'daily-goods', 60),
  ('umbrellas',           '雨傘',           'daily-goods', 70),
  ('bedding',             '寢具',           'daily-goods', 80),
  ('tableware',           '餐具與器皿',     'daily-goods', 90),
  ('tea-ware',            '茶具',           'daily-goods', 100),
  ('drinkware',           '保溫杯與水壺',   'daily-goods', 110),
  ('cookware',            '鍋具與刀具',     'daily-goods', 120),
  ('small-appliances',    '小家電',         'daily-goods', 130),
  ('large-appliances',    '大家電',         'daily-goods', 140),
  ('personal-care',       '洗沐與個人清潔', 'daily-goods', 150),
  ('household-cleaning',  '居家清潔',       'daily-goods', 160),
  ('pest-fragrance',      '防蟲與芳香',     'daily-goods', 170),
  ('storage-tools',       '收納與工具',     'daily-goods', 180),
  ('stationery',          '文具',           'daily-goods', 190),
  ('baby',                '嬰幼兒用品',     'daily-goods', 200),
  ('other',               '其他日用品',     'daily-goods', 999);

create table public.shops (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name              text not null check (char_length(name) between 1 and 80),
  description       text check (char_length(description) <= 1000),
  categories        text[] not null check (cardinality(categories) between 1 and 8),  -- 可多選，值是 categories.slug（小類）
  county            text,
  address           text check (char_length(address) <= 200),
  google_maps_url   text check (google_maps_url ~ '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|(www\.)?google\.com(\.tw)?/maps|maps\.google\.com(\.tw)?/)'),
  latitude          numeric(8,6) check (latitude between 21 and 27),       -- 台澎金馬範圍，選填
  longitude         numeric(9,6) check (longitude between 118 and 123),
  website           text check (website ~ '^https?://'),
  social_links      jsonb not null default '{}'::jsonb,   -- {"instagram": "...", "facebook": "...", "line": "..."}
  is_online_only    boolean not null default false,
  origin_level      public.origin_level not null,         -- 店家自述（階段 1 由 Ivy 依官網判斷）
  origin_note       text check (char_length(origin_note) <= 500),
  evidence_url      text check (evidence_url ~ '^https?://'),
  is_verified       boolean not null default false,
  verified_owner_id uuid references public.profiles (id) on delete set null,
  created_by        uuid references public.profiles (id) on delete set null,
  status            public.shop_status not null default 'pending',
  status_reason     text,                                 -- 退回或隱藏的原因，給新增者看
  search_text       text generated always as (name || ' ' || coalesce(description, '')) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);

create index shops_status_idx   on public.shops (status);
create index shops_categories_gin on public.shops using gin (categories);
create index shops_county_idx   on public.shops (county);
create index shops_origin_idx   on public.shops (origin_level);
create index shops_search_trgm  on public.shops using gin (search_text gin_trgm_ops);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger shops_set_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

-- 類別只能選啟用中的小類，並去重排序
create or replace function public.check_shop_categories()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from unnest(new.categories) as c(slug)
    where not exists (select 1 from categories k
                      where k.slug = c.slug and k.is_active and k.parent_slug is not null)) then
    raise exception 'bad_category';
  end if;
  new.categories := (select array_agg(distinct c order by c) from unnest(new.categories) as c);
  return new;
end;
$$;
create trigger shops_check_categories
  before insert or update of categories on public.shops
  for each row execute function public.check_shop_categories();

-- 權限
alter table public.profiles enable row level security;
alter table public.shops    enable row level security;
alter table public.categories enable row level security;

create policy "公開讀取類別" on public.categories for select using (true);
create policy "管理員管理類別" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "本人或管理員讀取會員資料" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "管理員修改會員" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "本人修改自己的暱稱" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
-- 一般會員只能改暱稱、頭像、onboarded_at，不能改 role 或 is_banned
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url, onboarded_at) on public.profiles to authenticated;

create policy "公開讀取已上架店家" on public.shops
  for select using (status = 'published' or created_by = auth.uid() or public.is_admin());
create policy "管理員新增店家" on public.shops
  for insert with check (public.is_admin());
create policy "管理員修改店家" on public.shops
  for update using (public.is_admin()) with check (public.is_admin());
create policy "管理員刪除店家" on public.shops
  for delete using (public.is_admin());
```

### supabase/migrations/0002\_stage2\_community.sql

```sql
-- 階段 2：同意紀錄、評論、照片、路人新增店家、檢舉、處理紀錄
create type public.review_sentiment as enum ('good', 'bad');
create type public.reported_origin  as enum ('full', 'partial', 'brand_only', 'not_taiwan', 'unsure');
create type public.content_status   as enum ('published', 'hidden', 'removed');
create type public.report_target    as enum ('shop', 'review', 'reply');
create type public.report_status    as enum ('open', 'hidden_pending', 'awaiting_evidence', 'removed', 'kept', 'rejected');

-- 產地等級排序：數字越大越「台灣製」
create or replace function public.origin_rank(v text)
returns int language sql immutable as $$
  select case v when 'full' then 3 when 'partial' then 2
                when 'brand_only' then 1 when 'not_taiwan' then 0 end;
$$;

-- 同意條款紀錄（時間、版本）
create table public.terms_acceptances (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  terms_version   text not null,
  privacy_version text not null,
  accepted_at     timestamptz not null default now(),
  unique (user_id, terms_version, privacy_version)
);

-- 能不能發文：沒被停權、同意過條款
create or replace function public.can_post()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and not p.is_banned)
     and exists (select 1 from public.terms_acceptances t where t.user_id = auth.uid());
$$;

create table public.reviews (
  id                   uuid primary key default gen_random_uuid(),
  shop_id              uuid not null references public.shops (id) on delete cascade,
  user_id              uuid not null references public.profiles (id) on delete cascade,
  sentiment            public.review_sentiment not null,                       -- 好評區／負評區
  quality_score        smallint not null check (quality_score between 1 and 5),
  origin_score         smallint not null check (origin_score between 1 and 5),
  reported_origin      public.reported_origin not null default 'unsure',
  body                 text not null check (char_length(body) between 10 and 2000),
  purchase_note        text check (char_length(purchase_note) <= 200),          -- 在哪買、何時買
  conflict_of_interest text check (char_length(conflict_of_interest) <= 200),   -- 利害關係揭露
  status               public.content_status not null default 'published',
  status_reason        text,
  evidence_due_at      timestamptz,                                            -- 被要求補證據的期限
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index reviews_shop_idx on public.reviews (shop_id, status, sentiment, created_at desc);
create index reviews_user_idx on public.reviews (user_id, created_at desc);

create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.review_photos (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.reviews (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,          -- review-photos 桶內路徑：<user_id>/<uuid>.webp
  kind         text not null check (kind in ('evidence', 'product')),
  created_at   timestamptz not null default now()
);
create index review_photos_review_idx on public.review_photos (review_id);

-- 發文頻率限制：每人每天最多 10 則評論、5 家新店
create or replace function public.limit_review_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reviews
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger reviews_rate_limit before insert on public.reviews
  for each row execute function public.limit_review_rate();

create or replace function public.limit_shop_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null and (select count(*) from public.shops
      where created_by = new.created_by and created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;
create trigger shops_rate_limit before insert on public.shops
  for each row execute function public.limit_shop_rate();

-- 送出評論：一次寫入評論與照片，並檢查證據規則
create or replace function public.submit_review(
  p_shop_id         uuid,
  p_sentiment       public.review_sentiment,
  p_quality         smallint,
  p_origin_score    smallint,
  p_reported_origin public.reported_origin,
  p_body            text,
  p_purchase_note   text default null,
  p_conflict        text default null,
  p_evidence_paths  text[] default '{}',
  p_product_paths   text[] default '{}'
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_claim public.origin_level;
  v_id    uuid;
  v_path  text;
  v_n_ev  int := coalesce(array_length(p_evidence_paths, 1), 0);
  v_n_pr  int := coalesce(array_length(p_product_paths, 1), 0);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  select origin_level into v_claim from public.shops
   where id = p_shop_id and status = 'published';
  if v_claim is null then raise exception 'shop_not_found'; end if;

  -- 回報國外製造，或回報等級低於店家自述，至少一張證據照片
  if (p_reported_origin in ('brand_only', 'not_taiwan')
      or (p_reported_origin <> 'unsure'
          and public.origin_rank(p_reported_origin::text) < public.origin_rank(v_claim::text)))
     and v_n_ev = 0 then
    raise exception 'evidence_required';
  end if;
  if v_n_ev + v_n_pr > 5 then raise exception 'too_many_photos'; end if;

  insert into public.reviews (shop_id, user_id, sentiment, quality_score, origin_score,
                              reported_origin, body, purchase_note, conflict_of_interest)
  values (p_shop_id, auth.uid(), p_sentiment, p_quality, p_origin_score,
          p_reported_origin, p_body, p_purchase_note, p_conflict)
  returning id into v_id;

  foreach v_path in array coalesce(p_evidence_paths, '{}') loop
    if split_part(v_path, '/', 1) <> auth.uid()::text then raise exception 'bad_photo_path'; end if;
    insert into public.review_photos (review_id, user_id, storage_path, kind)
    values (v_id, auth.uid(), v_path, 'evidence');
  end loop;
  foreach v_path in array coalesce(p_product_paths, '{}') loop
    if split_part(v_path, '/', 1) <> auth.uid()::text then raise exception 'bad_photo_path'; end if;
    insert into public.review_photos (review_id, user_id, storage_path, kind)
    values (v_id, auth.uid(), v_path, 'product');
  end loop;

  return v_id;
end;
$$;

-- 店家分數（店家頁、列表都讀這個）
create view public.shop_stats with (security_invoker = true) as
select
  s.id as shop_id,
  count(r.id) filter (where r.sentiment = 'good')                         as good_count,
  count(r.id) filter (where r.sentiment = 'bad')                          as bad_count,
  round(avg(r.quality_score), 1)                                          as avg_quality,
  round(avg(r.quality_score) filter (where r.sentiment = 'good'), 1)      as avg_quality_good,
  round(avg(r.origin_score), 1)                                           as avg_origin,
  case when count(r.id) filter (where r.reported_origin <> 'unsure') = 0 then null
       else round(100.0
         * count(r.id) filter (where r.reported_origin <> 'unsure'
             and public.origin_rank(r.reported_origin::text) >= public.origin_rank(s.origin_level::text))
         / count(r.id) filter (where r.reported_origin <> 'unsure'))
  end                                                                     as origin_confirmed_pct
from public.shops s
left join public.reviews r on r.shop_id = s.id and r.status = 'published'
group by s.id;

create table public.reports (
  id                     uuid primary key default gen_random_uuid(),
  target_type            public.report_target not null,
  shop_id                uuid references public.shops (id) on delete cascade,
  review_id              uuid references public.reviews (id) on delete cascade,
  reply_id               uuid,                                   -- 階段 3 加外鍵
  reporter_id            uuid references public.profiles (id) on delete set null,
  reporter_name          text check (char_length(reporter_name) <= 60),
  reporter_email         text check (reporter_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  reporter_is_shop_owner boolean not null default false,
  reason                 text not null check (reason in
                           ('false_origin', 'defamation', 'personal_data', 'fake_review',
                            'spam', 'copyright', 'other')),
  details                text not null check (char_length(details) between 10 and 2000),
  evidence_paths         text[] not null default '{}',           -- report-evidence 私人桶
  status                 public.report_status not null default 'open',
  due_at                 timestamptz not null,                    -- 7 個工作天，由程式計算
  resolution_note        text,
  handled_by             uuid references public.profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  resolved_at            timestamptz,
  check ((target_type = 'shop'   and shop_id   is not null)
      or (target_type = 'review' and review_id is not null)
      or (target_type = 'reply'  and reply_id  is not null)),
  check (reporter_id is not null or reporter_email is not null)
);
create index reports_status_idx on public.reports (status, due_at);

-- 處理紀錄：只能新增，不能改不能刪
create table public.moderation_actions (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (action in
                 ('approve_shop', 'reject_shop', 'hide_shop', 'unhide_shop', 'edit_shop',
                  'hide_review', 'unhide_review', 'remove_review', 'request_evidence',
                  'hide_reply', 'remove_reply', 'ban_user', 'unban_user',
                  'resolve_report', 'approve_claim', 'reject_claim')),
  target_table text not null,
  target_id    uuid not null,
  report_id    uuid references public.reports (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now()
);

-- 權限
alter table public.terms_acceptances  enable row level security;
alter table public.reviews            enable row level security;
alter table public.review_photos      enable row level security;
alter table public.reports            enable row level security;
alter table public.moderation_actions enable row level security;

create policy "本人新增同意紀錄" on public.terms_acceptances
  for insert to authenticated with check (user_id = auth.uid());
create policy "本人或管理員讀取同意紀錄" on public.terms_acceptances
  for select using (user_id = auth.uid() or public.is_admin());

-- 路人新增店家：一定是待審、不能自稱已認證
create policy "會員新增待審店家" on public.shops
  for insert to authenticated with check (
    created_by = auth.uid() and status = 'pending' and is_verified = false
    and verified_owner_id is null and public.can_post());

create policy "讀取公開評論" on public.reviews
  for select using (status = 'published' or user_id = auth.uid() or public.is_admin());
create policy "會員新增自己的評論" on public.reviews
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'published' and public.can_post());
create policy "本人修改自己的評論" on public.reviews
  for update to authenticated
  using (user_id = auth.uid() and status = 'published')
  with check (user_id = auth.uid() and status = 'published');
create policy "管理員修改評論" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());
create policy "本人或管理員刪除評論" on public.reviews
  for delete using (user_id = auth.uid() or public.is_admin());
-- 一般會員只能改內容與分數；改回報產地等級要刪掉重寫，才會再檢查證據
-- 管理員改狀態一律走下面的 moderate()
revoke update on public.reviews from anon, authenticated;
grant update (sentiment, quality_score, origin_score, body, purchase_note, conflict_of_interest)
  on public.reviews to authenticated;

create policy "讀取公開評論的照片" on public.review_photos
  for select using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.reviews r where r.id = review_id and r.status = 'published'));
create policy "本人替自己的評論加照片" on public.review_photos
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.reviews r where r.id = review_id and r.user_id = auth.uid()));
create policy "本人或管理員刪除照片" on public.review_photos
  for delete using (user_id = auth.uid() or public.is_admin());

-- 已登入者可直接檢舉；未登入者走 /api/report（伺服器驗 Turnstile 後用 service role 寫入）
create policy "會員檢舉" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy "本人或管理員讀取檢舉" on public.reports
  for select using (reporter_id = auth.uid() or public.is_admin());
create policy "管理員處理檢舉" on public.reports
  for update using (public.is_admin()) with check (public.is_admin());

create policy "管理員讀取處理紀錄" on public.moderation_actions
  for select using (public.is_admin());
create policy "管理員寫入處理紀錄" on public.moderation_actions
  for insert with check (public.is_admin() and actor_id = auth.uid());
revoke update, delete on public.moderation_actions from anon, authenticated;

-- 圖片桶
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos',   'review-photos',   true,  2097152, array['image/webp', 'image/jpeg']),
       ('report-evidence', 'report-evidence', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "會員上傳到自己的資料夾" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員刪除評論照片" on storage.objects
  for delete to authenticated using (
    bucket_id = 'review-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "管理員讀取檢舉證據" on storage.objects
  for select to authenticated using (bucket_id = 'report-evidence' and public.is_admin());
-- report-evidence 只由伺服器用 service role 寫入

-- 管理員處理動作：改狀態與寫處理紀錄在同一個交易裡完成
create or replace function public.moderate(
  p_action    text,
  p_target_id uuid,
  p_note      text default null,
  p_report_id uuid default null,
  p_due_at    timestamptz default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_table text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  case p_action
    when 'approve_shop'  then update shops set status = 'published', status_reason = null where id = p_target_id; v_table := 'shops';
    when 'reject_shop'   then update shops set status = 'rejected',  status_reason = p_note where id = p_target_id; v_table := 'shops';
    when 'hide_shop'     then update shops set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'shops';
    when 'unhide_shop'   then update shops set status = 'published', status_reason = null where id = p_target_id; v_table := 'shops';
    when 'hide_review'   then update reviews set status = 'hidden',    status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'unhide_review' then update reviews set status = 'published', status_reason = null, evidence_due_at = null where id = p_target_id; v_table := 'reviews';
    when 'remove_review' then update reviews set status = 'removed',   status_reason = p_note where id = p_target_id; v_table := 'reviews';
    when 'request_evidence' then
      update reviews set status = 'hidden', status_reason = p_note,
             evidence_due_at = coalesce(p_due_at, now() + interval '7 days') where id = p_target_id;
      v_table := 'reviews';
    when 'ban_user'      then update profiles set is_banned = true  where id = p_target_id; v_table := 'profiles';
    when 'unban_user'    then update profiles set is_banned = false where id = p_target_id; v_table := 'profiles';
    else raise exception 'unknown_action';
  end case;
  if not found then raise exception 'target_not_found'; end if;

  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), p_action, v_table, p_target_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.moderate(text, uuid, text, uuid, timestamptz) from anon;

-- 結案檢舉（下架或保留後呼叫）
create or replace function public.resolve_report(
  p_report_id uuid, p_status public.report_status, p_note text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update reports set status = p_status, resolution_note = p_note, handled_by = auth.uid(),
         resolved_at = case when p_status in ('removed', 'kept', 'rejected') then now() end
   where id = p_report_id;
  if not found then raise exception 'target_not_found'; end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), 'resolve_report', 'reports', p_report_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.resolve_report(uuid, public.report_status, text) from anon;
```

### supabase/migrations/0003\_stage3\_claims.sql

```sql
-- 階段 3：店家認領、店家回覆、店家自己編輯資料
create type public.claim_status as enum ('pending', 'approved', 'rejected');

create table public.shop_claims (
  id            uuid primary key default gen_random_uuid(),
  shop_id       uuid not null references public.shops (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  contact_name  text not null check (char_length(contact_name) <= 60),
  contact_email text not null,
  proof_paths   text[] not null default '{}',   -- claim-docs 私人桶：<user_id>/<uuid>.pdf
  proof_note    text check (char_length(proof_note) <= 1000),
  status        public.claim_status not null default 'pending',
  review_note   text,
  reviewed_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);
create unique index shop_claims_one_pending on public.shop_claims (shop_id, user_id) where status = 'pending';

create table public.shop_replies (
  id         uuid primary key default gen_random_uuid(),
  review_id  uuid not null unique references public.reviews (id) on delete cascade,  -- 一則評論只能回一次
  shop_id    uuid not null references public.shops (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  status     public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger shop_replies_set_updated_at
  before update on public.shop_replies
  for each row execute function public.set_updated_at();

alter table public.reports
  add constraint reports_reply_fk foreign key (reply_id) references public.shop_replies (id) on delete cascade;

create or replace function public.is_shop_owner(p_shop_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shops s join public.profiles p on p.id = auth.uid()
    where s.id = p_shop_id and s.is_verified and s.verified_owner_id = auth.uid() and not p.is_banned);
$$;

-- 店家不能改自己的狀態、認證、網址代稱
create or replace function public.protect_shop_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and auth.uid() is not null and (
       new.status is distinct from old.status
    or new.is_verified is distinct from old.is_verified
    or new.verified_owner_id is distinct from old.verified_owner_id
    or new.slug is distinct from old.slug
    or new.created_by is distinct from old.created_by) then
    raise exception 'forbidden_column';
  end if;
  return new;
end;
$$;
create trigger shops_protect_columns before update on public.shops
  for each row execute function public.protect_shop_columns();

alter table public.shop_claims  enable row level security;
alter table public.shop_replies enable row level security;

create policy "會員申請認領" on public.shop_claims
  for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "本人或管理員讀取認領" on public.shop_claims
  for select using (user_id = auth.uid() or public.is_admin());
create policy "管理員審核認領" on public.shop_claims
  for update using (public.is_admin()) with check (public.is_admin());

create policy "認證店家修改自己的店" on public.shops
  for update to authenticated
  using (public.is_shop_owner(id)) with check (public.is_shop_owner(id));

create policy "讀取公開回覆" on public.shop_replies
  for select using (status = 'published' or author_id = auth.uid() or public.is_admin());
create policy "認證店家回覆自己店的評論" on public.shop_replies
  for insert to authenticated with check (
    author_id = auth.uid() and status = 'published' and public.is_shop_owner(shop_id)
    and exists (select 1 from public.reviews r where r.id = review_id and r.shop_id = shop_id));
create policy "店家修改自己的回覆" on public.shop_replies
  for update to authenticated
  using (author_id = auth.uid() and public.is_shop_owner(shop_id))
  with check (author_id = auth.uid() and status = 'published');
create policy "管理員管理回覆" on public.shop_replies
  for all using (public.is_admin()) with check (public.is_admin());
revoke update on public.shop_replies from anon, authenticated;
grant update (body) on public.shop_replies to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('claim-docs', 'claim-docs', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']);

create policy "會員上傳認領文件" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'claim-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "本人或管理員讀取認領文件" on storage.objects
  for select to authenticated using (
    bucket_id = 'claim-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 審核認領：通過就把店家設為已認證並綁定帳號
create or replace function public.review_claim(p_claim_id uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_claim public.shop_claims;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into v_claim from shop_claims where id = p_claim_id and status = 'pending';
  if not found then raise exception 'target_not_found'; end if;

  update shop_claims set status = case when p_approve then 'approved'::claim_status else 'rejected'::claim_status end,
         review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_claim_id;
  if p_approve then
    update shops set is_verified = true, verified_owner_id = v_claim.user_id where id = v_claim.shop_id;
    update profiles set role = 'shop' where id = v_claim.user_id and role = 'user';
    -- 同一家店其他待審申請一併退回
    update shop_claims set status = 'rejected', review_note = '已由其他帳號認領', reviewed_by = auth.uid(), reviewed_at = now()
     where shop_id = v_claim.shop_id and status = 'pending' and id <> p_claim_id;
  end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, note)
  values (auth.uid(), case when p_approve then 'approve_claim' else 'reject_claim' end, 'shop_claims', p_claim_id, p_note);
end;
$$;
revoke execute on function public.review_claim(uuid, boolean, text) from anon;

-- 回覆的隱藏與移除
create or replace function public.moderate_reply(p_action text, p_reply_id uuid, p_note text, p_report_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_action not in ('hide_reply', 'remove_reply') then raise exception 'unknown_action'; end if;
  update shop_replies set status = case when p_action = 'hide_reply' then 'hidden'::content_status else 'removed'::content_status end
   where id = p_reply_id;
  if not found then raise exception 'target_not_found'; end if;
  insert into moderation_actions (actor_id, action, target_table, target_id, report_id, note)
  values (auth.uid(), p_action, 'shop_replies', p_reply_id, p_report_id, p_note);
end;
$$;
revoke execute on function public.moderate_reply(text, uuid, text, uuid) from anon;
```

第一個管理員：Ivy 用 Google 登入一次後，在 Supabase SQL Editor 執行 `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<她的登入信箱>');`。

## 登入設定（Google／LINE）

Google 用 Supabase 內建的 Google 登入；LINE 用 Supabase 的「自訂 OAuth／OIDC 登入」，免費方案最多可設 3 個自訂登入，夠用（[Supabase 自訂登入文件](https://supabase.com/docs/guides/auth/custom-oauth-providers)）。兩種都只用 OAuth，不做 Email 密碼登入。

| 項目 | Google | LINE |
| --- | --- | --- |
| Supabase 設定位置 | Authentication → Providers → Google | Authentication → Providers → 新增自訂登入，代號 `custom:line` |
| 要 Ivy 去開的東西 | Google Cloud Console 的 OAuth 用戶端（網頁應用程式）與同意畫面 | LINE Developers 的 Provider 與 LINE Login channel |
| 要填回 Supabase | Client ID、Client Secret | Client ID（Channel ID）、Client Secret（Channel secret）、類型 OIDC、Issuer `https://access.line.me`、scope `openid profile` |
| 回呼網址 | 填 Supabase 顯示的 Callback URL 到 Google「已授權的重新導向 URI」 | 填 Supabase 顯示的 Callback URL 到 LINE channel 的 Callback URL |
| 前端呼叫 | `signInWithOAuth({ provider: 'google' })` | `signInWithOAuth({ provider: 'custom:line' })` |
| 沒有 Email | Google 一定有 | LINE 要另外申請 Email 權限，先開 `email_optional = true` |

實作規則：

1. 用 `@supabase/ssr`，在 `middleware.ts` 更新 session cookie；登入完成導回 `/auth/callback?next=<原頁>`，`next` 只接受站內相對路徑。
2. 新帳號建立時，資料庫 trigger 自動建 `profiles`，暱稱預設「會員」加 6 碼，**不寫入 Google／LINE 真名或 Email**。
3. `profiles.onboarded_at` 是空的就導到 `/onboarding`：設暱稱、勾選同意《使用者條款》與《隱私權政策》（兩個勾選框，不可預設勾選），送出時寫一筆 `terms_acceptances`（含當時版本號），再設 `onboarded_at`。
4. 條款或隱私權政策改版號時，舊會員下次發文前要重新同意（比對 `terms_acceptances` 有沒有目前版本）。版本號放在 `src/lib/legal.ts`。
5. 被停權（`is_banned`）的帳號仍可瀏覽，但所有發文按鈕改成說明文字。
6. `/me` 提供「刪除帳號」：刪除 `auth.users` 那筆（用 service role，在 server action 內先確認是本人），評論與照片跟著刪除。

【未決】LINE 的 ID token 驗證：LINE 網頁登入的 ID token 可能用 HS256 簽章，Supabase 的 OIDC 類型若驗不過，就把 `custom:line` 改成 OAuth2 類型，手動填：授權網址 `https://access.line.me/oauth2/v2.1/authorize`、token 網址 `https://api.line.me/oauth2/v2.1/token`、userinfo 網址 `https://api.line.me/oauth2/v2.1/userinfo`。Claude Code 做到這步時先實測，再告訴 Ivy 用哪一種。

## 照片上傳規則

照片在瀏覽器先壓縮、去掉 EXIF（含 GPS 位置）再上傳，每則評論最多 5 張。

| 規則 | 評論照片 `review-photos` | 檢舉證據 `report-evidence` | 認領文件 `claim-docs` |
| --- | --- | --- | --- |
| 公開 | 是（任何人有網址就看得到） | 否，只有管理員用短效簽名網址看 | 否，本人與管理員 |
| 格式 | 轉成 WebP（不支援時 JPEG） | WebP、JPEG、PNG、PDF | WebP、JPEG、PNG、PDF |
| 大小 | 長邊最大 1600 px，壓縮後 ≤ 2 MB | ≤ 5 MB | ≤ 5 MB |
| 數量 | 每則評論 ≤ 5 張（證據＋商品合計） | 每次檢舉 ≤ 3 個檔 | 每次申請 ≤ 3 個檔 |
| 路徑 | `<user_id>/<uuid>.webp` | `<report_id>/<uuid>.<副檔名>` | `<user_id>/<uuid>.<副檔名>` |
| 誰寫入 | 登入者寫自己的資料夾 | 伺服器（service role） | 登入者寫自己的資料夾 |

做法：

1. 使用者選圖後，用 `createImageBitmap` ＋ canvas 重繪並輸出 WebP（品質 0.82），這一步同時去掉 EXIF。iPhone 的 HEIC 會由 Safari 自動轉 JPEG；讀不到的格式顯示「請改用 JPG 或 PNG」。
2. 每張圖先上傳到 `review-photos`，拿到路徑；全部成功後才呼叫 `submit_review()`，把證據照與商品照分兩個陣列傳進去。失敗時刪掉已上傳的檔。
3. 評論表單上的證據提示：回報「台灣品牌、國外製造」「非台灣製造」，或回報等級低於店家自述時，證據照區塊變成必填，並提醒「請拍產地標示、包裝或發票，發票上的姓名電話請先遮住」。
4. 管理員「移除」評論時，同時從儲存桶刪掉該評論的照片（公開桶只隱藏資料列的話，照片網址仍看得到）。「隱藏」則保留照片，以便復原。
5. 使用者照片用 `<img loading="lazy">` 或 `next/image` 加 `unoptimized`，避免用掉 Vercel 的圖片轉檔額度；沒有縮圖服務，所以上傳時另存一張長邊 400 px 的縮圖 `<uuid>_thumb.webp` 給列表用。

## 管理後台

後台在 `/admin`，只有 `profiles.role = 'admin'` 的帳號進得去，初期管理員就是 Ivy 一人。每個改狀態的按鈕都呼叫資料庫的 `moderate()` 等函式，系統自動留下處理紀錄。

| 頁面 | 內容 | 動作 |
| --- | --- | --- |
| `/admin` 總覽 | 待審店家數、未處理檢舉數、快到期（2 天內）的檢舉、等補證據的評論 | 點進對應清單 |
| `/admin/shops` | 依狀態分頁：待審／上架／隱藏／退回；顯示新增者、疑似重複的店家 | 通過、退回（填原因）、隱藏、恢復、編輯資料 |
| `/admin/reviews` | 全部評論，可依店家、狀態、是否有證據照篩選 | 隱藏、恢復、移除、要求補證據（設期限，預設 7 天） |
| `/admin/reports` | 檢舉清單，依到期日排序；顯示檢舉人、對象、理由、證據 | 先隱藏、要求發文者補證據、下架、保留、駁回，每個都要填處理說明 |
| `/admin/users` | 會員、他的評論與被檢舉次數 | 停權、解除停權 |
| `/admin/log` | `moderation_actions` 全部紀錄，可依對象搜尋 | 只能看，不能改 |
| `/admin/claims`（階段 3） | 認領申請與證明文件 | 通過、退回 |

規則：

- `middleware.ts` 擋 `/admin/*`：沒登入導去 `/login`，不是管理員回 404（不讓人知道後台存在）。
- 每個 server action 開頭再查一次 `is_admin()`，不只靠 middleware。
- 後台畫面預設不顯示會員 Email；需要聯絡發文者時才按「顯示聯絡信箱」，並記一筆處理紀錄。
- 寄信給發文者或檢舉人（補證據通知、處理結果）在階段 2 先由 Ivy 用自己的信箱手動寄，後台提供可複製的信件範本。自動寄信留到之後【未決：要不要用寄信服務】。
- 匯入店家不做在後台，用 `scripts/import-shops.ts` 在自己電腦執行（見 Claude Code 指令 M3）。

## 檢舉與下架流程

流程照《使用者條款（草案）》第 8、9 條：任何人都能檢舉，7 個工作天內處理，處理期間可先隱藏，發文者補不出證據就下架，紀錄永久保存。

1. **送出檢舉**：店家頁、每則評論、每則店家回覆旁都有「檢舉」。已登入直接寫入 `reports`；未登入（例如沒註冊的店家）填姓名、Email、是否為該店家本人，過 Turnstile 後由 `/api/report` 以 service role 寫入，同一 IP 每小時最多 5 次。階段 1 只顯示檢舉信箱。
2. **理由必選**：產地資訊不實、毀謗或侮辱、公開個資、假評論或洗評、垃圾訊息、侵害著作權、其他；說明 10～2000 字；可附 3 個證據檔。
3. **計算到期日**：`due_at` = 送出時間往後 7 個工作天（跳過週六日；國定假日先不算，由 Ivy 自行留意）。檢舉人看到「我們會在 … 前回覆」。
4. **管理員處理**，依下表改狀態，每一步都要填說明：

| 檢舉狀態 | 意思 | 讓對象變成 | 對應函式 |
| --- | --- | --- | --- |
| `open` 待處理 | 剛送出 | 不變 | — |
| `hidden_pending` 先隱藏 | 明顯有問題，調查期間先不公開 | 隱藏 | `moderate('hide_review' 等)` ＋ `resolve_report(…, 'hidden_pending', …)` |
| `awaiting_evidence` 等補證據 | 要發文者在期限內補證據 | 隱藏，設 `evidence_due_at` | `moderate('request_evidence')` |
| `removed` 已下架 | 檢舉成立或發文者沒補證據 | 移除（照片一併刪） | `moderate('remove_review' 等)` |
| `kept` 保留 | 證據充分、內容合理 | 恢復公開 | `moderate('unhide_review' 等)` |
| `rejected` 駁回 | 檢舉不成立或惡意檢舉 | 不變 | `resolve_report(…, 'rejected', …)` |

5. **補證據**：被要求補證據的發文者在 `/me` 看到原因與期限，可以新增照片；補完後管理員決定保留或下架。過期沒補，後台總覽會列出來，由 Ivy 手動下架（不做自動排程）。
6. **通知**：結果由 Ivy 寄信通知檢舉人與發文者，後台給範本。已登入的檢舉人也能在 `/me` 看到狀態。
7. **店家回覆**（階段 3）：認證店家對每則評論可公開回覆一次，可修改，不能刪掉評論。
8. **紀錄**：`moderation_actions` 不能改不能刪；被下架的評論資料列保留（狀態 `removed`），只刪照片，以備司法或主管機關調閱。

平台自己不改寫使用者內容，只做「公開／隱藏／下架」三種處理，這是條款草案第 4 條與律師提醒的重點。

## 設計方向

Ivy 的決定：**先把功能做出來，樣式模組化，之後再改。** 所以 M1～M11 都用乾淨、中性的外觀，最後由「視覺改版」里程碑一次換掉。

### 現在的外觀（暫定、中性）

- 白底、深灰字、一個主色（暫用中性藍灰），不要條紋、花紋、插畫或襯線大標題。
- 字體：Noto Sans TC（用 `next/font/google` 載入，`display: swap`）。
- 版面：手機優先，內容最寬 1120px，卡片網格在手機 1 欄、平板 2 欄、桌機 3 欄。
- 產地標章三級要用「文字＋圖示」區分，不能只靠顏色。

### 主題層（第一天就要做，之後改版只動這裡）

1. **Design tokens 集中一處**：`src/app/globals.css` 用 Tailwind 4 的 `@theme` 定義 CSS 變數，分五類：
   - 顏色：`--color-bg`、`--color-surface`、`--color-text`、`--color-text-muted`、`--color-border`、`--color-primary`、`--color-primary-contrast`、`--color-danger`、`--color-warning`、`--color-success`，以及產地三級 `--color-origin-full`、`--color-origin-partial`、`--color-origin-brand`
   - 字體：`--font-sans`、`--font-heading`、字級 `--text-xs`～`--text-3xl`
   - 間距：沿用 Tailwind 間距尺度，另加 `--space-section`、`--space-card`
   - 圓角：`--radius-sm`、`--radius-md`、`--radius-lg`、`--radius-pill`
   - 陰影：`--shadow-card`、`--shadow-popover`
2. **主題檔分開**：tokens 的值放在 `src/styles/themes/default.css`，`globals.css` 只 import 它。改版時新增 `themes/xxx.css` 換掉 import 即可。
3. **共用元件只讀 tokens**：`src/components/ui/` 下建 Button、Input、Textarea、Select、Checkbox、Card、Badge、OriginBadge、StarRating、Tabs、Dialog、Toast、EmptyState、Pagination、PhotoUploader。元件用 `bg-[var(--color-surface)]` 或 `@theme` 產生的 class（如 `bg-surface`），**不得寫死色碼**。
4. **頁面不寫樣式細節**：`src/app/**` 的頁面只組元件、排版（flex、grid、間距），不自己設顏色、圓角、陰影。
5. **檢查機制**：加一個 npm script `npm run check:tokens`，用 grep 擋下 `src/app` 和 `src/components` 裡的 `#xxxxxx`、`rgb(`、`hsl(` 以及 Tailwind 預設色票 class（例如 `bg-blue-600`、`text-gray-500`）。CI 和每個里程碑驗收都要跑。
6. **元件總覽頁**：`/dev/ui`（只在開發環境開放）列出所有元件與狀態，改版時看這一頁就知道哪裡要調。

### 無障礙底線（改版也不能破）

- 文字與背景對比至少 4.5:1，大字 3:1。
- 每個互動元件有看得見的 focus 樣式（用 `--color-primary` 外框）。
- 支援 `prefers-reduced-motion`，動畫可關。

### 之後的「視覺改版」

等功能穩定後，Ivy 選定風格（可參考她喜歡的網站截圖），Claude Code 只改 `themes/`、`components/ui/` 和字體設定，頁面程式不動。這是 M12。

## 非功能需求：SEO、手機、效能、無障礙、個資

### SEO

- `<html lang="zh-Hant-TW">`；每頁用 `generateMetadata` 給標題、描述、canonical、Open Graph（店家頁用店家照片或預設圖）。
- 店家頁輸出 JSON-LD `LocalBusiness`（名稱、地址、縣市、網站）；有評論後加 `AggregateRating`（只算好評的品質分數，並寫清楚是本站使用者評分）。
- `app/sitemap.ts` 列出所有 published 店家；`app/robots.ts` 擋 `/admin`、`/me`、`/api`。
- 店家網址用 slug（例如 `/shops/abc-towel`），改名時舊 slug 留著 301 轉址（階段 2 再做也可以）。
- 隱藏或下架的頁面回 404，並從 sitemap 移除。

### 手機

- 手機優先，最小測試寬度 360px；點擊區至少 44×44px。
- 表單在手機上用正確的鍵盤（`type="email"`、`inputmode`）。
- 上傳照片可直接開相機（`accept="image/*"`）。

### 效能目標

- 手機 Lighthouse：Performance ≥ 85、LCP < 2.5 秒、CLS < 0.1。
- 店家列表與店家頁用 Server Components，店家頁 `revalidate = 300`；送出評論後用 `revalidatePath` 立即更新。
- 圖片：上傳時已壓縮成 WebP（見「照片上傳規則」），顯示時用縮圖，`loading="lazy"`，給固定寬高避免版面跳動。為了不吃 Vercel 圖片額度，Supabase 圖片用 `unoptimized`。
- 搜尋用資料庫的 trigram 索引，不在前端過濾大量資料；每頁 24 筆。

### 無障礙（WCAG 2.1 AA）

- 每個輸入框有 `<label>`；錯誤訊息用 `aria-describedby` 綁定欄位。
- 全站可只用鍵盤操作；Dialog 會鎖焦點、Esc 可關。
- 照片要求填替代文字（預設帶「某某店家的產品照」，使用者可改）。
- 星等元件要有文字版（「品質 4 分，滿分 5 分」）。
- Playwright 測試裡加 `@axe-core/playwright`，主要頁面不能有 serious 以上的問題。

### 個資

- 只收必要資料：登入帳號、暱稱。不收真實姓名、電話、生日。
- 公開頁面只顯示暱稱，Email 永遠不公開（用 `public_profiles` view）。
- 照片上傳前在瀏覽器重新編碼成 WebP，去掉 EXIF（含 GPS）。
- 隱私權頁 `/privacy`：寫清楚收集什麼、用途、保存多久、怎麼刪除；內容由 Ivy 依律師意見定稿（【未決】）。
- `/me` 有「刪除帳號」：刪除 profile 與登入帳號；評論改顯示「已刪除的使用者」並保留內容（條款要寫清楚，【未決】請律師確認），或一併刪除。預設先做「一併隱藏」，律師確認後再調整。
- 同意條款的紀錄（時間、版本）保存在 `terms_acceptances`。
- 檢舉人資料只有管理員看得到。

### 安全

- 所有資料表都開 RLS；`SUPABASE_SERVICE_ROLE_KEY` 只在伺服器端（Route Handler、Server Action）使用，絕不加 `NEXT_PUBLIC_`。
- 所有表單用 zod 驗證，前後端同一份 schema。
- 使用者文字一律當純文字顯示，不用 `dangerouslySetInnerHTML`，不支援 HTML 或 Markdown。
- `next.config` 加安全標頭：`Content-Security-Policy`（允許 Supabase 網域與 Turnstile）、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`。
- 頻率限制：資料庫已有每天 10 則評論、5 間店家；匿名檢舉每 IP 每小時 5 次。
- 依賴套件：`npm audit` 沒有 high 以上才上線。

## 要自己開的帳號、環境變數、每月費用

帳號註冊、付款、勾同意條款都由 Ivy 自己做。Claude Code 只在畫面上告訴她要去哪裡按什麼、要把哪個值貼進 `.env.local`。

### 帳號清單

| 帳號 | 什麼時候開 | 用途 | 狀態 |
| --- | --- | --- | --- |
| GitHub | 已完成 | 程式碼：`ivy081499/taiwan-made-shops`，骨架已推上 main | 已有（公開 repo） |
| Supabase | M2 之前 | 資料庫、登入、照片 | 待開 |
| Vercel | M6 之前 | 網站主機，連 GitHub 自動部署 | 待開 |
| Google Cloud（OAuth 用戶端） | M7 之前 | Google 登入 | 待開 |
| LINE Developers（LINE Login channel） | M7 之前 | LINE 登入 | 待開 |
| Cloudflare（只用 Turnstile） | M10 之前 | 匿名檢舉防機器人 | 待開，免費 |
| 聯絡信箱 | 上線前 | 檢舉、客服，條款裡的【聯絡信箱】 | 【未決】 |
| 網域註冊商 | 想用自己網址時 | 網址 | 【未決】網站名稱還沒定 |

repo 是公開的，所以任何金鑰都不能進 Git。`.env.local` 已在 `.gitignore`，Claude Code 每次 commit 前要確認。

### 環境變數（`.env.local` 與 Vercel 專案設定）

| 名稱 | 哪裡拿 | 可以公開嗎 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | 可以 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同上（新專案叫 publishable key 也可） | 可以（有 RLS 保護） |
| `SUPABASE_SERVICE_ROLE_KEY` | 同上（secret key） | **不行**，只放伺服器端 |
| `NEXT_PUBLIC_SITE_URL` | 本機 `http://localhost:3000`，上線後換正式網址 | 可以 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare → Turnstile | 可以 |
| `TURNSTILE_SECRET_KEY` | 同上 | **不行** |
| `ADMIN_CONTACT_EMAIL` | 聯絡信箱 | 會顯示在網站上 |
| `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY`（選填） | Google Cloud → 啟用 Maps Embed API → 建立 API 金鑰，限制 HTTP 來源 | 可以（會出現在網頁原始碼，所以一定要設來源限制）；沒設就只顯示地圖連結 |

Google、LINE 的 Client ID 和 Secret 不放在網站，而是貼進 Supabase 後台 Authentication → Providers。各自的回呼網址填 `https://<專案代號>.supabase.co/auth/v1/callback`。

Claude Code 要更新 `.env.example`（只列名稱、不放值）。

### 每月費用（1 美元約 32 台幣）

| 項目 | 剛開始（階段 1～2） | 流量變大或開始收費（階段 3 以後） |
| --- | --- | --- |
| Vercel | Hobby 免費（限非商業用途） | Pro US$20 ≈ NT$640 |
| Supabase | Free 免費（500 MB 資料庫、1 GB 檔案；一週沒人用會暫停） | Pro US$25 ≈ NT$800 |
| 網域 | 每年 NT$500～800，約每月 NT$40～70 | 同左 |
| Cloudflare Turnstile | 免費 | 免費 |
| Google／LINE 登入 | 免費 | 免費 |
| **合計** | **約每月 NT$40～70（只有網域）** | **約每月 NT$1,480～1,510** |

Google 地圖：「在 Google 地圖開啟」連結不用錢；嵌入地圖用的 Maps Embed API 官方寫免費、不限次數，所以兩種都是 US$0（NT$0）。要注意的是開 Google Cloud 專案時可能被要求綁信用卡，綁之前先問 Ivy。

一次性：律師審條款與隱私權政策，估 NT$3,000～10,000（依律師報價）。

要注意的兩件事：網站開始收費（階段 3 的付費功能）就算商業用途，Vercel 要升 Pro；Supabase 免費版一週沒人用會暫停，正式上線後若流量很少，要不要升 Pro 由 Ivy 決定。所有付費升級都由 Ivy 自己決定和操作，Claude Code 不代為升級。

## 給 Claude Code 的里程碑指令與驗收標準

用法：一次貼一段指令給 Claude Code，做完逐項對驗收清單，全部打勾再貼下一段。每段做完請 Claude Code 自己 commit（訊息用中文），由 Ivy 決定何時 push。遇到要付錢、要註冊帳號、要勾同意條款的步驟，Claude Code 要停下來請 Ivy 自己做。

### M0 起手：拿到程式、放好這份文件

```text
我要開發「台灣製造店家網站」。請在目前資料夾執行：
git clone https://github.com/ivy081499/taiwan-made-shops.git
cd taiwan-made-shops
npm install
npm run build
接著建立 docs/HANDOFF.md，內容是我下一則訊息貼給你的整份交接文件（原文照存，不要改寫）。
讀完 HANDOFF.md 後，用 5 行以內告訴我：你理解的目標、技術架構、接下來第一個里程碑要做什麼。先不要改任何程式。
```

- [ ] `npm run build` 成功
- [ ] `docs/HANDOFF.md` 存在，內容與這份文件一致
- [ ] Claude Code 的摘要提到「先做功能、樣式用 design tokens」

### M1 基礎建設與主題層

```text
依 docs/HANDOFF.md 的「技術架構」「設計方向」「非功能需求」，做基礎建設：
1. 安裝 @supabase/ssr、zod；開發用 vitest、@testing-library/react、@playwright/test、@axe-core/playwright。
2. 建 src/lib/supabase/server.ts、client.ts、middleware 用的 updateSession，照 @supabase/ssr 官方寫法；service role client 放 src/lib/supabase/admin.ts，檔案開頭加 import 'server-only'。
3. 建主題層：src/styles/themes/default.css 放全部 design tokens（顏色、字體、間距、圓角、陰影，名稱照文件），globals.css 用 @theme 接上。字體用 next/font 載 Noto Sans TC。
4. 建 src/components/ui/ 下文件列出的共用元件，只能用 tokens，不准寫死色碼或 Tailwind 預設色票。
5. 把現有頁面與元件（SiteHeader、ShopCard、OriginBadge 等）改用 ui 元件與 tokens。
6. 加 npm script：check:tokens（grep 擋寫死顏色）、test（vitest）、test:e2e（playwright）、typecheck。
7. 建 /dev/ui 元件總覽頁，只在 NODE_ENV=development 顯示。
8. next.config 加文件列的安全標頭。
外觀維持中性、簡單，不要自己發揮風格。
```

- [ ] `npm run build`、`npm run typecheck`、`npm run check:tokens` 都通過
- [ ] 改 `themes/default.css` 的 `--color-primary`，全站主色跟著變，頁面檔不用改
- [ ] `/dev/ui` 看得到所有元件的一般、hover、focus、disabled 狀態
- [ ] 用 Tab 鍵可以走完首頁所有可點的東西，焦點看得見
- [ ] `admin.ts` 被 client component import 時 build 會失敗

### M2 換成正式資料表（只跑階段 1）

```text
請 Ivy 先開好 Supabase 專案並把網址與金鑰填進 .env.local（請你一步一步告訴她去哪裡拿）。
然後：
1. 刪掉 supabase/migrations 下舊的 0001_shops.sql、0002_reviews_and_claims.sql（從來沒跑過）。
2. 把 HANDOFF.md「資料模型與 SQL」的三段 SQL 原文存成 0001_stage1_shops.sql、0002_stage2_community.sql、0003_stage3_claims.sql。
3. 這一步只在 Supabase 的 SQL Editor 跑 0001（請 Ivy 貼上執行，或用 supabase CLI，先問她要哪種）。
4. 依資料表產生 TypeScript 型別到 src/lib/database.types.ts，取代 lib/types.ts 裡重複的定義。
5. src/lib/shops.ts 改從 Supabase 讀 published 店家；沒設環境變數時仍用 sample-data 當備援。
```

- [ ] 0001 在 Supabase 跑完沒有錯誤
- [ ] 未登入用 anon key 查 `shops` 只看得到 published
- [ ] 本機網站讀得到 Supabase 裡手動加的一筆測試店家
- [ ] 拔掉環境變數時網站仍顯示範例資料

### M3 匯入 100 間種子店家

```text
寫 scripts/import-shops.ts（用 tsx 執行），讀 data/seed-shops.csv 匯入 shops。
CSV 是 UTF-8 含 BOM，欄位：名稱,子分類,官網,縣市,產地等級,證據,來源網址,備註
對照：
- 名稱 → name
- 子分類 → 用「、」切開，每一段對到 categories 的小類 slug，存進 categories（可多個、去重）。
  對照表寫在 scripts/category-map.ts，例如：毛巾、蛋糕毛巾、運動毛巾、枕巾、冰涼巾 → towels；
  襪子、運動襪 → socks；機能襪、護具、內著、機車手套 → functional-wear（機能襪同時加 socks）；
  鞋子、休閒鞋、童鞋、女鞋、工作鞋、拖鞋、夾腳拖 → shoes；包袋、背包、帆布包、輪袋 → bags；
  帽子、圍巾 → hats-scarves；寢具、毯被、抱枕 → bedding；陶瓷器皿、陶瓷餐具 → tableware；
  菜刀、刀具、鐵鍋、碳鋼鍋、電鍋 → cookware（電鍋同時加 small-appliances）；
  冰箱、冷氣、洗衣機、電熱水器、排油煙機、烘碗機 → large-appliances；
  電扇、循環扇、除濕機、空氣清淨機、果汁機、開飲機、免治馬桶座、烘手機 → small-appliances；
  洗髮、沐浴、牙膏、手工皂、染髮 → personal-care；洗碗精、洗衣精、居家清潔 → household-cleaning；
  防蟲用品、芳香劑 → pest-fragrance；工具箱、收納櫃 → storage-tools；鋼筆、原子筆 → stationery；
  奶瓶、嬰幼兒用品 → baby；不鏽鋼保溫杯 → drinkware；茶具 → tea-ware；雨傘 → umbrellas。
  括號裡的補充（例如「小家電（果汁機）」）先去掉再比對；比對不到的放 other，並在報表列出來給我決定。
  原本的子分類文字也放進 description（例如「毛巾、運動毛巾」），讓關鍵字搜得到。
- 官網 → website；值是「（未取得）」或不是 http 開頭就留空
- 縣市 → 取前 3 字當 county（例如「彰化縣田中鎮」→ 彰化縣），完整字串放 address；「（未確認）」兩欄都留空；「台」統一成「臺」
- google_maps_url、latitude、longitude 先留空（之後由我或店家補）
- 產地等級：全台灣製造 → full，部分台灣製造 → partial，品牌台灣（非台灣製）→ brand_only；
  「無法確認」不匯入，最後列出清單給我自己決定
- 證據 → origin_note
- 來源網址 → 用「 ; 」切開，第一個 http 網址放 evidence_url
- 備註 → 不匯入（內部筆記），但出現在 dry-run 報表
其他規則：
- 用 zod 驗證每列，錯誤列印出列號與原因、不中斷其他列
- slug 由店名產生（中文轉拼音或用短 id），重複就加尾碼
- 用 service role 寫入，狀態設 published，created_by 留空
- 同一 slug 已存在就更新，不重複新增
- 加 --dry-run 參數只檢查不寫入，並列出每家店對到的類別
CSV 我會放在 data/seed-shops.csv（commit 進 Git 之前先問我）。
```

- [ ] `--dry-run` 列出幾筆會新增、幾筆有問題
- [ ] 正式匯入後 Supabase 有對應筆數
- [ ] 再跑一次不會多出重複資料

### M4 列表與搜尋

```text
依「頁面與使用流程」「商品類別與店家地圖」做首頁與 /search：
- 關鍵字（店名、品牌、商品描述，用 search_text 與 trigram）；關鍵字剛好是某個類別名稱時，也把該類別的店一起找出來
- 篩選：縣市、類別（可多選，用 categories && 所選陣列，選多個時是「任一符合」）、產地等級；排序：最新、評價數（階段 1 先只有最新）
- 類別清單從 categories 表讀，依 sort 排序，不寫死在程式裡
- 每頁 24 筆、分頁，篩選條件放在網址參數（例如 ?cat=towels&cat=socks），可分享、可上一頁
- 店家卡片最多顯示 3 個類別標籤，多的顯示「+2」
- 沒結果顯示 EmptyState 與「建議店家」連結（階段 2 才開放，先導到說明頁）
- 寫 vitest 測搜尋參數解析，playwright 測搜尋流程與 axe
```

- [ ] 搜「毛巾」找得到店名或描述含毛巾的店
- [ ] 篩選縣市後重新整理頁面，條件還在
- [ ] 手機寬 360px 版面不破
- [ ] axe 沒有 serious 以上問題

### M5 店家頁

```text
做 /shops/[slug]：店名、類別標籤（點了去 /search?cat=…）、產地等級標章與說明、地址、網站、營業資訊、商品描述、資料來源與最後更新日。
地圖照「商品類別與店家地圖」：有地址就顯示「在 Google 地圖開啟」按鈕；有設 NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY 才顯示「顯示地圖」，按了才載入嵌入地圖；純網店不顯示地圖區。
加 generateMetadata、JSON-LD LocalBusiness（有座標時加 geo）、revalidate = 300；不存在或非 published 回 404。
預留評論區與「檢舉」按鈕的位置（階段 1 檢舉按鈕先顯示檢舉信箱）。
加 app/sitemap.ts、app/robots.ts、/about、/terms、/privacy（條款與隱私內容先放草稿，頁面上方標示「草稿」）。
```

- [ ] 店家頁的標題、描述在分享預覽正確
- [ ] `/sitemap.xml` 只列 published 店家
- [ ] 隱藏的店家網址回 404

### M6 上線前檢查與部署（階段 1 完成）

```text
幫我準備部署到 Vercel：
1. 列出 Ivy 要在 Vercel 做的步驟（連 GitHub repo、填環境變數），等她做完再繼續。
2. 跑 Lighthouse 手機版，修到文件的效能目標。
3. npm audit 沒有 high 以上。
4. 確認 .env.local 沒進 Git、service role key 沒出現在瀏覽器下載的 JS 裡。
5. 先用 Vercel 給的 xxx.vercel.app 網址，買網域前要停下來問 Ivy。
```

- [ ] vercel.app 網址可以瀏覽、搜尋、看店家頁
- [ ] Lighthouse 手機 Performance ≥ 85
- [ ] 在瀏覽器開發者工具搜尋 service role key 找不到

### M7 登入與會員設定（階段 2 開始）

```text
在 Supabase SQL Editor 跑 0002（請 Ivy 執行）。然後依「登入設定」：
1. 帶 Ivy 設定 Google 登入（Google Cloud OAuth 用戶端、Supabase Provider）。
2. 帶她設定 LINE：Supabase 自訂 provider custom:line，先試 OIDC，不行改 OAuth2，email 設為非必填。
3. 做 /login、登入後的 onboarding：設定暱稱、閱讀並勾選同意條款（寫入 terms_acceptances，含版本與時間）。
4. /me：改暱稱、看自己的評論與檢舉狀態、刪除帳號。
5. 把 Ivy 設成管理員（照文件的 SQL）。
```

- [ ] Google、LINE 都能登入，登出後回首頁
- [ ] 沒勾條款就不能發評論（資料庫層也擋）
- [ ] 公開頁面看不到任何人的 Email
- [ ] 刪除帳號後無法再登入，評論依文件規則處理

### M8 評論（好評、差評、證據照片）

```text
依「頁面與使用流程」與「照片上傳規則」做店家頁的評論：
- 分「好評」「差評」兩區；好評有品質星等；兩種都要填你認為的產地等級
- 回報的產地比店家標示低、或選「品牌台灣但非台灣製」「不是台灣製」時，至少要 1 張證據照片
- 照片在瀏覽器轉 WebP、去 EXIF、產生縮圖，上傳到 review-photos
- 一律呼叫 submit_review()，錯誤碼翻成中文提示
- 一人一店一則，可編輯；顯示 shop_stats 的統計
- 文字當純文字顯示
```

- [ ] 不附照片選「不是台灣製」會被擋，訊息說要附證據
- [ ] 下載上傳後的照片，EXIF 沒有 GPS
- [ ] 同一人第二次評論同店會變成編輯
- [ ] 店家頁統計數字正確

### M9 路人新增店家

```text
做 /shops/new：登入者可新增店家，狀態 pending，送出後顯示「審核中」。
欄位與驗證照 HANDOFF.md，送出前檢查有沒有同名或同網址的店家並提醒。
每天上限由資料庫處理，錯誤翻成中文。
```

- [ ] 新增的店家在審核前不會出現在搜尋
- [ ] 第 6 間當天被擋

### M10 檢舉與管理後台

```text
依「檢舉與下架流程」「管理後台」做：
- 店家、評論、回覆旁的檢舉按鈕；登入者直接寫入，未登入走 /api/report（Turnstile、每 IP 每小時 5 次）
- due_at 算 7 個工作天
- /admin（只有 admin 能進，middleware 與 RLS 雙重擋）：總覽、待審店家、檢舉列表、內容處理、處理紀錄
- 所有狀態變更只能呼叫 moderate()、resolve_report()，每一步要填說明
- 提供通知檢舉人與發文者的信件範本（複製按鈕），不自動寄信
```

- [ ] 未登入檢舉要過 Turnstile
- [ ] 一般會員打開 /admin 被導走
- [ ] 「要求補證據」後評論隱藏、發文者在 /me 看到期限
- [ ] 處理紀錄不能被修改或刪除

### M11 階段 3：店家認領與回覆（概要，到時再細化）

```text
跑 0003。做店家認領申請（上傳證明到 claim-docs）、後台審核 review_claim()、
認證店家可改自家資料（受保護欄位不能改）、每則評論公開回覆一次、回覆也能被檢舉。
付費功能與金流先不做，等 Ivy 決定。
```

- [ ] 認領通過後店家頁顯示「已認證店家」
- [ ] 店家改不了產地等級與狀態
- [ ] 店家刪不掉任何評論

### M12 視覺改版

```text
Ivy 選好風格了（她會給你參考圖或描述）。只改 src/styles/themes/、src/components/ui/、字體設定，
不要動 src/app 下的頁面程式。先做一個 themes/new.css 給她在 /dev/ui 比較，她說好再切換。
改完重跑 check:tokens、axe、Lighthouse。
```

- [ ] `git diff` 只動到 themes、ui、字體相關檔案
- [ ] 對比、焦點樣式仍符合無障礙底線
- [ ] Lighthouse 分數沒有退步

## 未決事項

下面這些還沒決定，Claude Code 碰到時先用暫代值並標 `TODO(未決)`，不要自己決定。

| 事項 | 影響哪裡 | 現在先怎麼做 | 誰決定 |
| --- | --- | --- | --- |
| 網站名稱 | 標題、條款【網站名稱】、OG 圖 | 暫用「台貨在這裡」，集中在 `src/lib/site.ts` 一個常數 | Ivy |
| 網域 | `NEXT_PUBLIC_SITE_URL`、登入回呼網址、sitemap | 先用 vercel.app 網址 | Ivy（買之前算錢） |
| 條款與隱私權政策的律師審閱 | /terms、/privacy、刪除帳號後評論怎麼處理 | 放草稿並標示「草稿」 | Ivy 與律師 |
| 聯絡信箱、經營者名稱、上線日 | 條款【聯絡信箱】【經營者】【上線日】、檢舉頁 | 用環境變數與常數暫代 | Ivy |
| LINE 登入用 OIDC 還是 OAuth2 | M7 | 先試 OIDC，失敗改 OAuth2 | Claude Code 實測 |
| 國定假日要不要算進 7 個工作天 | 檢舉到期日 | 只跳過週六日 | Ivy |
| 種子資料裡 8 間「無法確認」產地的店 | M3 | 不匯入，列清單 | Ivy 查證後決定 |
| 寄信服務（通知檢舉結果） | M10 以後 | 先手動寄，後台給範本 | Ivy |
| 付費功能內容與金流 | 階段 3 以後 | 不做 | Ivy |
| 正式視覺風格 | M12 | 中性外觀 | Ivy |
| 商品類別清單（21 個小類） | categories 表、M3 對照表 | 先用 0001 SQL 裡的清單，之後在後台改 | Ivy |
| 要不要開嵌入地圖 | 店家頁地圖區、環境變數 | 先只放「在 Google 地圖開啟」連結 | Ivy（Google Cloud 可能要綁卡） |
| 「台灣製造」的正式定義（原料進口、台灣設計怎麼算）、政府 MIT 標章欄位、政府公開店家資料 | 產地等級定義、店家欄位、種子資料 | 另一個任務研究中，結果出來後併入「產地等級」定義與 SQL | Ivy |

已經解決的：GitHub repo `ivy081499/taiwan-made-shops` 已建立（公開）並放了骨架；100 間種子店家的 CSV 已整理好（101 列，在這個頻道的檔案 `taiwan-made-site/seed-shops.csv`，M3 前放進 `data/`）。
