## 待定

Claude Code 碰到時先用暫代值並標 `TODO(待定)`，不要自己決定。有結果時改這張表和「決策紀錄」，不要在別處追加。

| 事項 | 影響哪裡 | 現在先怎麼做 | 誰決定 |
| --- | --- | --- | --- |
| 驗證徽章要哪些種類、驗哪些資料、法律風險 | M14、`shop_badges` | 資料表已建，畫面不做 | Ivy（研究中） |
| 政府 MIT 以外的種子資料 | M3 之後的匯入 | 只匯政府 MIT 資料 | Ivy |
| 沒統編小店認領：社群驗證碼以外還要不要別的方式 | M11 | 先做文件與社群驗證碼兩種 | Ivy |
| 條款與隱私權政策的律師審閱 | /terms、/privacy、免登入評論的責任與 IP 雜湊 | 放草稿並標示「草稿」 | Ivy 與律師 |
| 聯絡信箱、經營者名稱、上線日 | 條款、檢舉頁、頁尾 | 用環境變數與常數暫代 | Ivy |
| LINE 登入用 OIDC 還是 OAuth2 | M7 | 先試 OIDC，失敗改 OAuth2 | Claude Code 實測後告訴 Ivy |
| 國定假日要不要算進 7 個工作天 | 檢舉到期日 | 只跳過週六日 | Ivy |
| 寄信服務 | M10 以後 | 先手動寄，後台給範本 | Ivy |
| 付費功能內容與金流 | 階段 3 以後 | 不做 | Ivy |
| 要不要開嵌入地圖 | 店家頁 | 只放「在 Google 地圖開啟」連結 | Ivy（Google Cloud 可能要綁卡） |
| 網域 | 網址、登入回呼 | 用 `zhichi-taihuo.vercel.app` | Ivy（每年約 NT$500～800） |
| 備份要不要排程 | 資安 | 每週手動跑 `npm run backup` | Ivy |
| 備份工具 | `docs/DEV_RULES.md` 第 2 點 | 12/16 已解決：Ivy 同意安裝 Postgres 17 到 `~/tools/pg`（只有伺服器、沒有 `pg_dump`），改用 Node 逐表匯出；第一次備份 `zhichi-taihuo-20261216-1516`（25MB）已上雲端，還原演練 20 項通過 | — |
| M3 匯入後的資料庫容量 | Supabase 方案 | 12/15 定案全部匯入、不存原始整列，本機實測約 212MB；12/15 正式匯入後資料庫 229MB。接近 500MB 就先停止新增，不升級付費方案 | — |
| 服飾、建材等沒有對應小類 | M3 類別 | 成衣、內衣、毛衣、泳裝約 5.4 萬個商品和建材、農藥、動物用藥都放「其他」；要不要加「衣物」小類或不匯非日用品 | Ivy |
| 只有臺灣金選標章的出處文字 | 店家頁產地說明卡 | 卡片出處只有規格給的微笑標章原文；/about 列了金選資料集。金選要不要另一段卡片出處 | Ivy |
| Dependabot 大版本升級（Next 16、TypeScript 7、eslint-config-next 16、@types/node 26） | 套件 | 已在 `.github/dependabot.yml` 忽略 major、react 一組升；舊 PR #1～#5 已自動關閉；react 19.3.1 由 #13 升好 | Ivy（要升 Next 16 才改決策） |
| `npm audit` high：Next 15 內附的 postcss | 套件、CI | 已用 `overrides` 修好（#9），audit 0 個漏洞 | —（已解決，Ivy 看過可刪此列） |
| 搜尋類別網址參數叫 `cat` 還是 `category` | M4 搜尋網址 | 12/14 規格已改成和程式一樣用 `category` | Ivy（要改回 `cat` 再說） |
| 距離排序 | M4 搜尋 | 還沒有取得使用者位置的介面，搜尋頁先不顯示「距離」；「評價」照階段 1 不顯示 | Claude Code（M8 後一起做） |
| 首頁「熱門店家」 | 首頁 | 12/14 規格表格已改成和版面 v1 一致（不放熱門店家）；有評論後要不要加 | Ivy |
| 產地說明卡「資料最後更新」、已認證徽章、預設分享圖 | 店家頁、SEO | 資料層沒有更新時間欄位、徽章種類待定（M14）、沒有分享圖；先不顯示 | Claude Code（主線補資料欄位）／Ivy（分享圖） |
| onboarding 同意框幾個 | M7 | 12/14 頁面規格已改成兩個，和登入規格、程式一致 | Ivy（確認） |
| 同一人先用 Google、後用 LINE 登入 | M7 登入、/me | 12/17 查：LINE 只要 `openid profile`、沒拿 Email，Supabase 無法認出是同一人，會變成兩個帳號（管理員身分、建議的店家各算各的）。建議：/me 加「連結 LINE／Google」按鈕（Supabase 手動連結身分，免費），登入後自己綁；或向 LINE 申請 Email 權限後同 Email 自動合併 | Ivy（要不要做） |
| 刪除帳號怎麼做 | M7 /me | 暱稱改「已刪除的會員」（評論不綁帳號，不受影響）、Supabase Auth 軟刪除（不能再登入、Email 清掉）；同一 Google／LINE 再登入會變新帳號。還沒在真的 Supabase 上測 | Ivy 與律師 |
| 評論照片影片放哪 | M8 | 12/15 起評論免登入，照片影片先放 Supabase 私人桶 `review-media`（每則合計 4MB，影片只能很短）；照片自動去 EXIF，影片可能含拍攝地點。要放大檔或長影片得等 R2 開通改成瀏覽器直傳 | Ivy（R2 授權、綁卡） |
| 免登入評論的 IP 雜湊保存多久 | 個資、隱私權政策 | 為了查灌水，評論存 IP 雜湊（前端讀不到），目前跟著評論一直留著 | Ivy 與律師 |
| 搜尋「使用者留下的評論」只列 12 則 | 搜尋頁 | 店家結果下方列最新 12 則並顯示總數，沒做分頁 | Claude Code（評論多了再加分頁） |
| 檢舉證據檔大小 | M10 /report | Vercel 一次請求約 4.5MB 上限，證據檔改成合計 4MB（spec 原本每個 5MB）；要更大得改成直接傳到儲存空間 | Ivy（夠用就不動） |
| 管理員 Google 帳號兩步驟驗證 | M10 驗收 | 程式做不到，要 Ivy 自己在 Google 帳號開 | Ivy（開好告訴 Claude Code） |
| 社群認領的貼文截圖 | M11 | R2 開通前不存伺服器截圖（`snapshot_key` 空著），只存網址與找到的文字；抓不到時申請人自己上傳截圖到 `claim-docs` | —（R2 開通後補） |
| 店家能不能改產地等級 | M11 店家後台 | 規格寫店家改不了，資料庫沒擋；後台畫面不提供修改，要改請管理員 | Ivy（要擋再加資料庫規則） |
| 商品的檢舉記在哪 | M10 | 資料庫檢舉對象只有店家、評論、回覆；商品頁的檢舉記在所屬店家，說明帶商品名 | Ivy（要分開再加資料庫欄位） |

### 12/14 規格一致性檢查

照 `docs/DECISIONS.md` 與 `docs/sql/` 正本修正，舊文字已直接替換（commit「規格一致性檢查」）：

- 首頁表格寫「熱門店家」，版面 v1 沒有：表格改成和版面一致。
- 店家頁標題區有「已認證徽章」：和「不要用認證字眼」「驗證徽章畫面先不做（M14）」衝突，刪掉；認領通過改顯示「已確認（認領）」。
- 搜尋類別參數 `cat`：改成程式用的 `category`。
- /report 表單的檢舉類型、字數、證據：和資料庫 `reports` 不一致，改成資料庫的七種理由、10～2000 字、最多 3 個證據檔。
- /onboarding 只寫一個同意框：改成兩個，和登入規格一致。

### 12/15 規格一致性檢查（接手時）

照 `docs/DECISIONS.md` 12/15 的免登入評論與照片放 Supabase 私人桶修正：

- 架構表「照片與影片：Cloudflare R2、伺服器發預簽網址」：改成評論照片影片放 Supabase 私人桶、商品圖等 R2。
- 架構表 Turnstile 用在「第一次發文、上傳」：改成每一則評論、新增店家、匿名檢舉。
- 資安「上傳濫用：只能登入後預簽網址、每人每天照片 30 個」：評論不用登入，改成伺服器過 Turnstile 與 IP 限速後上傳。
- 資安「照片去 EXIF GPS」：和照片影片規格「先不去 EXIF、表單提醒」衝突，改成和照片影片規格一致。
- 備份寫「存到 R2 私人桶」，R2 還沒開：沒改，備份照上表「Ivy 每週手動跑」，存哪等 R2 再定。

### 等 Ivy 操作的步驟（M0 環境設定，12/11 晚）

Claude Code 已做完能用指令做的部分（GitHub 已開 Dependabot 警示、secret scanning 與推送防護，加了 `.github/dependabot.yml`）。下面三項要 Ivy 在瀏覽器按授權，做完告訴 Claude Code，它會接著建專案、寫環境變數：

| 服務 | Ivy 要做的事 | 做完後 Claude Code 接著做 |
| --- | --- | --- |
| Supabase | 沒帳號先到 https://supabase.com/dashboard/sign-up 用 GitHub 註冊；然後在終端機執行 `cd ~/Desktop/程式/taiwan-made-shops && npx supabase login`，瀏覽器按允許 | 建 zhichi-taihuo（Free、ap-northeast-1）、link、金鑰寫進 `.env.local`；補完 M2 剩下三項：`db push` 推 0001 與 0002（12/11 深夜 M7 已放進 migrations）、產生 `src/lib/database.types.ts`（目前 `src/lib/types.ts` 是照 SQL 手寫）、手動加一筆測試店家確認網站讀得到 |
| Vercel | 沒帳號先到 https://vercel.com/signup 選 Hobby、用 GitHub 註冊；然後執行 `npx vercel login`，瀏覽器按允許 | link 專案 zhichi-taihuo、接 GitHub、加環境變數 |
| GitHub CI | GitHub 授權少了 workflow 權限，CI 設定推不上去。請執行 `gh auth refresh -h github.com -s workflow`，瀏覽器按允許 | 把 `.github/pending/ci.yml` 移回 `.github/workflows/ci.yml` 再推 |
| Gemini CLI | 個人帳號已不支援這個工具（回應要改用 Antigravity）。要繼續用 Gemini 的話：到 https://aistudio.google.com/apikey 建免費 API 金鑰，自己放進 `~/.gemini/.env`（不要貼給 Claude Code）；或決定不用 Gemini | 在那之前，原本派給 Gemini 的小工作由 Claude Code 與子代理做，一樣照分工規則檢查後合併 |
| Cloudflare | 執行 `npx wrangler login`，瀏覽器按允許（目前的授權少了權限）；R2 要不要綁卡由 Ivy 決定，不綁就 M8 前再問 | 建 R2 bucket、設 CORS；控制台步驟列清單給 Ivy |
| 登入網址（Supabase 開好後） | Supabase 控制台 Authentication → URL Configuration：Site URL 填 `https://zhichi-taihuo.vercel.app`；Redirect URLs 加 `https://zhichi-taihuo.vercel.app/auth/callback` 與 `http://localhost:3000/auth/callback` | 測登入流程 |
| Google 登入（M7） | Google Cloud Console 建 OAuth 同意畫面與「網頁應用程式」用戶端；「已授權的重新導向 URI」填 `https://<專案代號>.supabase.co/auth/v1/callback`；把 Client ID、Secret 貼給 Claude Code | 寫進 Supabase Auth 設定；環境變數 `AUTH_PROVIDERS` 加 `google` |
| LINE 登入（M7） | LINE Developers 建 Provider 與 LINE Login channel；Callback URL 填同一個 Supabase 回呼網址；把 Channel ID、Channel secret 貼給 Claude Code | Supabase 自訂登入 `custom:line`（先試 OIDC）；`AUTH_PROVIDERS` 加 `line` |
