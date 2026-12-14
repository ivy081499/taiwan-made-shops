## 設計方向

Ivy 12/14 的決定：**專業、有質感，不要像機器人做的網站。** 正式主題是「藍染」（`src/styles/themes/indigo.css`），全部走 design tokens。

### 設計方向

- 這是一個「產地登錄所」：要讓人覺得可查、可信，像正式的登錄資料，不像購物網站。
- 底色瓷白、主色藍染深藍；朱印紅只用在網站標誌這類「印記」，不當一般強調色。
- 標題用明體（Noto Serif TC，自帶字檔），內文黑體（Noto Sans TC，`next/font`）。
- 首頁唯一的大動作是藍染色帶主視覺＋「產地卡」示意；其他區塊安靜：類別像目錄索引、產地等級排成由高到低的刻度。
- 標章像商品標籤：方角、細框；產地標章左邊粗線＋圖示。圓角分層：控制項 6px、卡片 10px、大區塊 14px，pill 只給頭像。
- 不用：奶油色底配陶土色、每段都加小標籤、到處都是同樣圓角卡片、裝飾性漸層。

### 藍染的 tokens

| token | 值 | 用途 |
| --- | --- | --- |
| `--color-bg` | `#f4f5f2` | 頁面底色（瓷白） |
| `--color-surface` | `#ffffff` | 卡片 |
| `--color-surface-muted` | `#e9ece8` | 次要區塊 |
| `--color-text` | `#17212e` | 主要文字（墨） |
| `--color-text-muted` | `#556070` | 次要文字 |
| `--color-border` | `#d8dcd9` | 框線 |
| `--color-primary` | `#24466e` | 主色（藍染），主視覺色帶 |
| `--color-primary-strong` | `#1c3a5e` | 按鈕底色、小字連結 |
| `--color-primary-contrast` | `#ffffff` | 主色上的字 |
| `--color-accent` | `#b3261e` | 朱印紅，只用在印記 |
| `--color-accent-strong` | `#9a1f18` | 朱印紅小字 |
| `--color-success` | `#2e6b45` | 成功 |
| `--color-warning` | `#85570f` | 警告 |
| `--color-danger` | `#a3261c` | 錯誤、刪除 |
| `--color-star` | `#b07a1e` | 星等 |
| `--color-origin-made` | `#1c3a5e` | 台灣製造 |
| `--color-origin-processed` | `#2c6664` | 台灣加工 |
| `--color-origin-brand` | `#85570f` | 台灣品牌國外製造 |
| `--color-origin-not` | `#5b6470` | 非台灣製造 |

其他：卡片用框線不用陰影，浮層才有陰影；focus 用 3px 主色外框；內容最寬 1200px。產地標章要「文字＋圖示」，不能只靠顏色。

### 主題層規則

1. `src/app/globals.css` 用 Tailwind 4 的 `@theme` 接上 `themes/indigo.css`；改版時新增 `themes/xxx.css` 換掉 import。
2. `src/components/ui/` 的共用元件（Button、Input、Textarea、Select、Checkbox、Card、Badge、OriginBadge、StarRating、StarBreakdown、Tabs、Dialog、Toast、EmptyState、Pagination、MediaUploader）只讀 tokens，**不得寫死色碼**。
3. 頁面只組區塊、排版（flex、grid、間距），不設顏色、圓角、陰影。
4. `npm run check:tokens` 擋 `src/app`、`src/components` 裡的 `#xxxxxx`、`rgb(`、`hsl(` 和 Tailwind 預設色票 class，也擋 `src/components/sections/` import `@/lib/supabase`。
5. `/dev/ui`（只在開發環境）列出所有元件與狀態。

### 無障礙底線（改版也不能破）

- 文字與背景對比至少 4.5:1，大字 3:1（次要文字放在 `bg`／`surface` 上）；每個互動元件有看得見的 focus；支援 `prefers-reduced-motion`。
