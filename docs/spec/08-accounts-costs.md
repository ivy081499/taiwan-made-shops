## 帳號、環境變數、每月費用

設定由 Claude Code 用 CLI 自己做（見 `milestones/M00-start.md`「環境設定」）。只有開帳號、第一次登入授權、付款或綁卡交給 Ivy，Claude Code 會停下來給她確切網址和一行步驟。repo 是公開的，任何金鑰都不能進 Git。

### 帳號清單

| 帳號 | 什麼時候開 | 用途 | 費用 |
| --- | --- | --- | --- |
| GitHub | 已完成 | `ivy081499/taiwan-made-shops`（公開） | NT$0 |
| Supabase | M2 之前 | 資料庫、登入、私人文件 | Free NT$0 |
| Vercel | M6 之前 | 網站主機，網址先用 `zhichi-taihuo.vercel.app`（專案代號之後可改） | Hobby NT$0 |
| Cloudflare | M8 之前 | R2 放照片影片、Turnstile 防機器人 | R2 免費 10GB；Turnstile 免費 |
| Google Cloud（OAuth 用戶端） | M7 之前 | Google 登入 | NT$0 |
| LINE Developers | M7 之前 | LINE 登入 | NT$0 |
| 聯絡信箱 | 上線前 | 檢舉、客服 | 待定 |
| 網域 | 之後 | 自己的網址 | 先不買，每年約 NT$500～800 |

### 環境變數

| 名稱 | 哪裡拿 | 可以公開嗎 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | 可以（有 RLS） |
| `SUPABASE_SERVICE_ROLE_KEY` | 同上（secret key） | **不行** |
| `NEXT_PUBLIC_SITE_URL` | 本機 `http://localhost:3000`，上線後 `https://zhichi-taihuo.vercel.app` | 可以 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare → Turnstile | 可以 |
| `TURNSTILE_SECRET_KEY` | 同上 | **不行** |
| `R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET` | Cloudflare → R2 → 管理 API 權杖（只給這個 bucket 讀寫） | **不行** |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | R2 bucket 的公開網址（r2.dev 或之後的自訂網域） | 可以 |
| `ADMIN_CONTACT_EMAIL` | 聯絡信箱 | 會顯示在網站上 |
| `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY`（選填） | Google Cloud → Maps Embed API，限制 HTTP 來源 | 可以；沒設就只顯示地圖連結 |

Google、LINE 的 Client ID 和 Secret 貼進 Supabase 後台，不放網站。`.env.example` 只列名稱不放值。

### 每月費用（1 美元約 32 台幣）

| 項目 | 現在（階段 1～2） | 什麼時候要升級 | 升級後 |
| --- | --- | --- | --- |
| Vercel | Hobby US$0（NT$0） | 開始放廣告或收費（Hobby 只限非商業用途） | Pro US$20 ≈ NT$640 |
| Supabase | Free US$0（NT$0，資料庫 500MB） | 資料庫超過 500MB，或不想一週沒人用就暫停 | Pro US$25 ≈ NT$800 |
| Cloudflare R2 | 10GB 內 US$0（NT$0） | 超過 10GB | 每 GB 每月 US$0.015 ≈ NT$0.5（100GB 約 US$1.35 ≈ NT$43） |
| Turnstile、Google／LINE 登入、地圖連結 | US$0 | — | US$0 |
| 網域 | 先不買 | Ivy 決定時 | 每年約 NT$500～800 |
| **合計** | **NT$0** | | 全部升級約 US$46 ≈ NT$1,480 |

**以免費為主（12/15 決策）**：整個專案只用上表的免費方案，任何會超出免費額度的做法都不用；碰到上限先縮減用量（例如政府資料不存原始整列、照片影片限大小），不升級。「升級後」欄只留作參考。

一次性：律師審條款與隱私權政策，估 NT$3,000～10,000。所有付費升級都由 Ivy 決定和操作。
