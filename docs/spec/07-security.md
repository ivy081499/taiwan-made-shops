## 資安與資料保護

每個里程碑的驗收清單都有對應的資安項目（見各里程碑檔），這裡是完整規則。

### 基本防護

| 項目 | 做法 | 第一次驗收在 |
| --- | --- | --- |
| 資料表權限 | 每張表都開 RLS，預設拒絕，只開需要的政策（SQL 已寫好） | M2 |
| 金鑰 | `SUPABASE_SERVICE_ROLE_KEY`、R2 金鑰、Turnstile secret 只在伺服器用，檔案開頭 `import 'server-only'`；只放 Vercel 環境變數與本機 `.env.local`，絕不進 Git | M1 |
| 金鑰外洩掃描 | CI 跑 gitleaks（免費）；GitHub 開 secret scanning 與 Dependabot（公開 repo 免費） | M1 |
| 寫入路徑 | 所有寫入走 Server Action 或資料庫函式，zod 驗證前後端共用同一份 schema | M4 |
| 輸出 | 使用者文字一律純文字顯示，不用 `dangerouslySetInnerHTML`，不支援 HTML 或 Markdown；外部連結加 `rel="nofollow ugc noopener"` | M5 |
| 安全標頭 | `next.config` 設 CSP（只允許自己的網域、Supabase、R2 公開網域、Turnstile、Google 地圖嵌入）、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`、`frame-ancestors 'none'` | M1 |
| Cookie | Supabase session cookie 用 `HttpOnly`、`Secure`、`SameSite=Lax`；Server Action 內建 Origin 檢查不能關 | M7 |
| 上傳 | 伺服器檢查類型與大小白名單（看檔頭），不收可執行檔、SVG、HTML；評論照片先不去 EXIF、表單提醒（R2 開通改瀏覽器直傳時再去，見 `spec/04-media.md`）；私人文件用私人桶與簽名網址 | M8 |
| 管理員 | 管理員帳號的 Google 帳號要開兩步驟驗證；`/admin` 由 middleware 與 RLS 雙重擋，不是管理員回 404；每個動作寫 `moderation_actions` | M10 |
| 套件 | CI 跑 `npm audit --audit-level=high`，有 high 以上不能合併 | M1 |
| 可攜性 | 不用 Vercel 專屬 API（KV、Blob、Edge Config、圖片最佳化），之後可以搬到 Cloudflare 等主機 | 全程 |

### 防惡意攻擊

| 攻擊 | 防法 | 費用 |
| --- | --- | --- |
| 大量流量（DDoS） | Vercel 內建防護；Vercel Firewall 自訂規則（免費方案可用）擋異常 IP 與路徑 | NT$0 |
| 機器人、灌水、垃圾訊息 | 寫評論（每一則，不用登入）、註冊後第一次發文、新增店家、匿名檢舉都要過 Cloudflare Turnstile；伺服器依 IP 限速（`hit_rate_limit()`，次數記在 `rate_limit_hits`，只存 IP 雜湊、2 天後清掉；寫評論同一 IP 每小時 5 則），資料庫依帳號限速（每天 5 家新店、10 個連結） | NT$0 |
| SQL 注入 | 只用 supabase-js 與 RPC 的參數化查詢，程式裡不准用字串組 SQL；`search_shops` 已處理 `like` 跳脫 | NT$0 |
| XSS、CSRF | CSP、純文字輸出、SameSite cookie、Server Action Origin 檢查 | NT$0 |
| 帳號攻擊 | 只用 Google、LINE 登入，不存密碼；管理員開兩步驟驗證 | NT$0 |
| 洗評、惡意負評 | 評論不用登入，靠 Turnstile 加 IP 限速擋；評論只能由伺服器寫入（前端沒有寫入權限）；同一家店 1 小時內新評論超過 10 則，就在後台標「評論暴增」給管理員看（不自動刪）；任何人可檢舉 | NT$0 |
| 網站建議灌爆 | 每則都要過 Turnstile；同 IP 每小時 3 則、全站每天 100 則（超過就請改天或寫信）；隱藏欄位（honeypot）被填就當作送出成功但不存；只有伺服器能寫入、只有管理員能讀（RLS）；附件放私人桶 `feedback-media`，後台用 5 分鐘簽名網址看；伺服器看檔頭判斷類型、限 3 個合計 4MB、照片去 EXIF；內容只當純文字顯示 | NT$0 |
| 釣魚連結 | 社群連結限 https 與官方網域；路人提供的官網類連結確認前不公開 | NT$0 |
| 上傳濫用 | 評論照片影片由伺服器過 Turnstile 與 IP 限速後才上傳（每則最多 3 個、合計 4MB）；商品圖（R2 開通後）用登入後的 5 分鐘預簽網址；伺服器檢查類型大小 | NT$0 |
| 費用攻擊 | Vercel Hobby 與 Supabase Free 超量會停用，不會自動扣款；R2 超過免費額度才收費（每 GB 每月 US$0.015 ≈ NT$0.5），Ivy 要在 Cloudflare 開帳單提醒（例如超過 US$1 ≈ NT$32 就寄信） | NT$0 |
| 異常偵測 | 後台總覽顯示：今天評論數、檢舉數、被限速次數；突然暴增時標紅。Vercel 與 Supabase 內建的用量通知要開 | NT$0 |

評論暴增的判斷寫在 server action（`src/lib/actions/`），門檻放 `src/lib/site.ts`。Turnstile 只能擋經過網站的請求，直接呼叫資料庫函式的人由資料庫的頻率限制與冷卻期擋。

### 個資

- 只收必要資料：登入帳號、暱稱。不收真實姓名、電話、生日，**不收身分證件影像**。
- 公開頁面只顯示暱稱，Email 永遠不公開（用 `public_profiles` view）；後台要按「顯示聯絡信箱」才看得到，並記一筆處理紀錄（`reveal_email`）。
- `/me` 提供「刪除帳號」與「下載我的資料」（JSON：個人資料、新增的店家）。評論不綁帳號，不在下載與刪除範圍。
- 隱私權頁寫清楚收集什麼、用途、保存多久、怎麼刪除，由 Ivy 依律師意見定稿（待定）。

### 備份

Supabase Free 沒有時間點還原。規格先寫好，由 Ivy 決定何時開：

- `npm run backup`（`scripts/backup.mjs`）：逐表匯出整個資料庫，存到 Ivy 的 Google 雲端「支持台貨-資料庫備份」（12/16 定，細節見 `docs/DEV_RULES.md` 第 2 點）。
- 執行方式二選一：Ivy 每週在自己電腦手動跑一次（NT$0）；或之後 Ivy 同意時加 GitHub Actions 排程（公開 repo 免費，NT$0）。**Claude Code 不自己設排程。**
- 評論照片影片在 Supabase 私人桶，資料庫備份只含檔案清單、不含檔案本身；檔案備份等有上傳量再定（目前 0 個檔）。

### 出事時的步驟

1. 先止血：Vercel 把網站切到維護頁，或在 Supabase 暫停專案。
2. 換掉可能外洩的金鑰（Supabase service role、R2、Turnstile），更新 Vercel 環境變數。
3. 從 `moderation_actions`、Supabase 日誌、Vercel 日誌找出影響範圍。
4. 有個資外洩時，依個資法通知當事人，必要時通報主管機關（細節請律師確認）。
5. 修好、補測試，寫一段事後紀錄放 `docs/incidents/`。

## SEO、手機、效能、無障礙

### SEO

- `<html lang="zh-Hant-TW">`；每頁用 `generateMetadata` 給標題、描述、canonical、Open Graph（店家頁用店家照片或預設圖）。
- 店家頁輸出 JSON-LD `LocalBusiness`（名稱、地址、縣市、網站）。評論沒有星等，不輸出 `AggregateRating`。
- robots.txt 列出 /sitemap/0.xml 至 /sitemap/16.xml，擋 /admin、/me、/api、/dev。第 0 片列固定頁和全部上架店家，第 1～16 片依 UUID 首碼 0～f 列店家也已上架的公開商品。每片上限 50,000 個網址。依 id 升序每批 1,000 筆，以大於上一批末筆 id 續讀至不足一批。無設定用範例資料。
- 店家網址用 slug（例如 `/shops/abc-towel`），改名時舊 slug 留著 301 轉址（階段 2 再做也可以）。
- 隱藏或下架的頁面回 404，並從 sitemap 移除。

### 手機

- 手機優先，最小測試寬度 360px；點擊區至少 44×44px。
- 表單在手機上用正確的鍵盤（`type="email"`、`inputmode`）。
- 上傳照片可直接開相機（`accept="image/*"`）。

### 效能目標

- 手機 Lighthouse：Performance ≥ 85、LCP < 2.5 秒、CLS < 0.1。
- 店家列表與店家頁用 Server Components，店家頁 `revalidate = 300`；送出評論後用 `revalidatePath` 立即更新。
- 圖片：上傳時已壓縮成 WebP，顯示時用縮圖，`loading="lazy"`，給固定寬高；R2 圖片用 `unoptimized`（見 `spec/04-media.md`）。
- 搜尋用資料庫的 trigram 索引，不在前端過濾大量資料；每頁 24 筆。

### 無障礙（WCAG 2.1 AA）

- 每個輸入框有 `<label>`；錯誤訊息用 `aria-describedby` 綁定欄位。
- 全站可只用鍵盤操作；Dialog 會鎖焦點、Esc 可關。
- 照片要求填替代文字（預設帶「某某店家的產品照」，使用者可改）。
- Playwright 測試裡加 `@axe-core/playwright`，主要頁面不能有 serious 以上的問題。
