## 待定

Claude Code 碰到時先用暫代值並標 `TODO(待定)`，不要自己決定。有結果時改這張表和「決策紀錄」，不要在別處追加。

| 事項 | 影響哪裡 | 現在先怎麼做 | 誰決定 |
| --- | --- | --- | --- |
| 驗證徽章要哪些種類、驗哪些資料、法律風險 | M14、`shop_badges` | 資料表已建，畫面不做 | Ivy（研究中） |
| 政府 MIT 以外的種子資料 | M3 之後的匯入 | 只匯政府 MIT 資料 | Ivy |
| 沒統編小店認領：社群驗證碼以外還要不要別的方式 | M11 | 先做文件與社群驗證碼兩種 | Ivy |
| 條款與隱私權政策的律師審閱 | /terms、/privacy、刪除帳號後評論怎麼處理 | 放草稿並標示「草稿」；刪帳號時評論一併隱藏 | Ivy 與律師 |
| 聯絡信箱、經營者名稱、上線日 | 條款、檢舉頁、頁尾 | 用環境變數與常數暫代 | Ivy |
| LINE 登入用 OIDC 還是 OAuth2 | M7 | 先試 OIDC，失敗改 OAuth2 | Claude Code 實測後告訴 Ivy |
| 國定假日要不要算進 7 個工作天 | 檢舉到期日 | 只跳過週六日 | Ivy |
| 寄信服務 | M10 以後 | 先手動寄，後台給範本 | Ivy |
| 付費功能內容與金流 | 階段 3 以後 | 不做 | Ivy |
| 正式視覺風格 | M12 | 主題 B | Ivy |
| 要不要開嵌入地圖 | 店家頁 | 只放「在 Google 地圖開啟」連結 | Ivy（Google Cloud 可能要綁卡） |
| 網域 | 網址、登入回呼 | 用 `zhichi-taihuo.vercel.app` | Ivy（每年約 NT$500～800） |
| 備份要不要排程 | 資安 | Ivy 每週手動跑 `scripts/backup.sh` | Ivy |
| M3 政府資料腳本由哪個視窗做 | `scripts/`、`data/`、套件 | 依 Ivy 12/11 晚指示由視窗 B 做；新 Code A 不開 M3 分支；`package.json`、lockfile、`.gitignore` 只由 A 改（審查視窗判斷，見 #7） | Ivy（確認） |
| Dependabot 大版本升級（Next 16、TypeScript 7、eslint-config-next 16、@types/node 26） | 套件 | 不合併；A 在 `.github/dependabot.yml` 忽略 major、react 與 react-dom 綁一起（審查視窗判斷，見 PR #1～#5） | Ivy（要升 Next 16 才改決策） |
| `npm audit` high：Next 15 內附的 postcss | 套件、CI | A 先用 `overrides` 修；修不掉再請 Ivy 決定是否暫時例外（見 #6） | Ivy |

### 等 Ivy 操作的步驟（M0 環境設定，12/11 晚）

Claude Code 已做完能用指令做的部分（GitHub 已開 Dependabot 警示、secret scanning 與推送防護，加了 `.github/dependabot.yml`）。下面三項要 Ivy 在瀏覽器按授權，做完告訴 Claude Code，它會接著建專案、寫環境變數：

| 服務 | Ivy 要做的事 | 做完後 Claude Code 接著做 |
| --- | --- | --- |
| Supabase | 沒帳號先到 https://supabase.com/dashboard/sign-up 用 GitHub 註冊；然後在終端機執行 `cd ~/Desktop/程式/taiwan-made-shops && npx supabase login`，瀏覽器按允許 | 建 zhichi-taihuo（Free、ap-northeast-1）、link、金鑰寫進 `.env.local`；補完 M2 剩下三項：`db push` 推 0001、產生 `src/lib/database.types.ts`（目前 `src/lib/types.ts` 是照 SQL 手寫）、手動加一筆測試店家確認網站讀得到 |
| Vercel | 沒帳號先到 https://vercel.com/signup 選 Hobby、用 GitHub 註冊；然後執行 `npx vercel login`，瀏覽器按允許 | link 專案 zhichi-taihuo、接 GitHub、加環境變數 |
| GitHub CI | GitHub 授權少了 workflow 權限，CI 設定推不上去。請執行 `gh auth refresh -h github.com -s workflow`，瀏覽器按允許 | 把 `.github/pending/ci.yml` 移回 `.github/workflows/ci.yml` 再推 |
| Gemini CLI | 個人帳號已不支援這個工具（回應要改用 Antigravity）。要繼續用 Gemini 的話：到 https://aistudio.google.com/apikey 建免費 API 金鑰，自己放進 `~/.gemini/.env`（不要貼給 Claude Code）；或決定不用 Gemini | 在那之前，原本派給 Gemini 的小工作由 Claude Code 與子代理做，一樣照分工規則檢查後合併 |
| Cloudflare | 執行 `npx wrangler login`，瀏覽器按允許（目前的授權少了權限）；R2 要不要綁卡由 Ivy 決定，不綁就 M8 前再問 | 建 R2 bucket、設 CORS；控制台步驟列清單給 Ivy |
