## 設計方向

Ivy 的決定：**先把功能做出來，樣式模組化，之後再改。** 暫用主題 B（暖色選物），全部走 design tokens，M12 再一次改版。

### 主題 B 的 tokens（`src/styles/themes/default.css`）

| token | 值 | 用途 |
| --- | --- | --- |
| `--color-bg` | `#f2ede5` | 頁面底色（燕麥） |
| `--color-surface` | `#fbf8f3` | 卡片 |
| `--color-surface-muted` | `#e8e0d4` | 次要區塊 |
| `--color-text` | `#2e2621` | 主要文字 |
| `--color-text-muted` | `#76695e` | 次要文字 |
| `--color-border` | `#ddd3c6` | 框線 |
| `--color-primary` | `#6f7f5f` | 主色（鼠尾草綠），大面積 |
| `--color-primary-strong` | `#5e6b50` | 按鈕底色、小字連結（對比夠） |
| `--color-primary-contrast` | `#ffffff` | 主色上的字 |
| `--color-accent` | `#b8714d` | 強調（陶土） |
| `--color-accent-strong` | `#91593c` | 強調色小字 |
| `--color-success` | `#5d7050` | 成功 |
| `--color-warning` | `#895f20` | 警告 |
| `--color-danger` | `#a84c37` | 錯誤、刪除 |
| `--color-star` | `#c98c3a` | 星等 |
| `--color-origin-made` | `#5d7050` | 台灣製造 |
| `--color-origin-processed` | `#4d6a7a` | 台灣加工 |
| `--color-origin-brand` | `#895f20` | 台灣品牌國外製造 |
| `--color-origin-not` | `#716558` | 非台灣製造 |

其他：字體 Noto Sans TC（`next/font/google`，`display: swap`）；圓角 `--radius-pill` 999px、`--radius-sm` 14px、`--radius-md` 24px、`--radius-lg` 32px；卡片用框線不用陰影；focus 用 3px 主色光暈；內容最寬 1200px。產地標章要「文字＋圖示」，不能只靠顏色。

### 主題層規則

1. `src/app/globals.css` 用 Tailwind 4 的 `@theme` 接上 `themes/default.css`；改版時新增 `themes/xxx.css` 換掉 import。
2. `src/components/ui/` 的共用元件（Button、Input、Textarea、Select、Checkbox、Card、Badge、OriginBadge、StarRating、StarBreakdown、Tabs、Dialog、Toast、EmptyState、Pagination、MediaUploader）只讀 tokens，**不得寫死色碼**。
3. 頁面只組區塊、排版（flex、grid、間距），不設顏色、圓角、陰影。
4. `npm run check:tokens` 擋 `src/app`、`src/components` 裡的 `#xxxxxx`、`rgb(`、`hsl(` 和 Tailwind 預設色票 class，也擋 `src/components/sections/` import `@/lib/supabase`。
5. `/dev/ui`（只在開發環境）列出所有元件與狀態。

### 無障礙底線（改版也不能破）

- 文字與背景對比至少 4.5:1，大字 3:1（主題 B 的 `--color-text-muted` 放在 `--color-surface-muted` 上只有 4.05:1，小字不可這樣搭，次要文字放在 `bg`／`surface` 上）；每個互動元件有看得見的 focus；支援 `prefers-reduced-motion`。
