## 登入設定（Google／LINE）

登入只有建議店家、認領、店家後台、管理後台要用；寫評論不用登入（12/15）。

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
6. `/me` 提供「刪除帳號」與「下載我的資料」，規則見 `spec/07-security.md`「個資」。刪除用 service role，在 server action 內先確認是本人。

（待定）LINE 的 ID token 驗證：LINE 網頁登入的 ID token 可能用 HS256 簽章，Supabase 的 OIDC 類型若驗不過，就把 `custom:line` 改成 OAuth2 類型，手動填：授權網址 `https://access.line.me/oauth2/v2.1/authorize`、token 網址 `https://api.line.me/oauth2/v2.1/token`、userinfo 網址 `https://api.line.me/oauth2/v2.1/userinfo`。Claude Code 做到這步時先實測，再告訴 Ivy 用哪一種。

### 帳號連結
登入後從「我的」手動連結 Google 或 LINE（custom:line），共用原帳號。已屬另一帳號時提示，不搬移資料。解除須保留另一種已啟用的登入方式。Supabase 的 security_manual_linking_enabled 開發庫已開，正式庫部署時開。

## 管理後台

後台在 `/admin`，只有 `profiles.role = 'admin'` 的帳號進得去，初期管理員就是 Ivy。每個改狀態的按鈕都呼叫資料庫的 `moderate()` 等函式，系統自動留下處理紀錄。「編輯資料」直接改資料表（RLS 只給管理員），同一個動作再寫一筆 `edit_shop`／`edit_product` 處理紀錄。以桌機為主，手機改單欄。

| 頁面 | 內容 | 動作 |
| --- | --- | --- |
| `/admin` 總覽 | 待處理數字卡：未確認店家、被自動隱藏的店家、未結檢舉、2 天內到期的檢舉、待審認領、待確認的原料來源、評論暴增的店家；今天評論數、檢舉數、上傳量（暴增標紅） | 點卡片到該頁 |
| `/admin/shops` | 分頁：未確認、已確認、被隱藏；顯示新增者、疑似重複、檢舉數 | 確認、取消確認、隱藏、恢復、編輯資料、確認或刪除路人提供的連結（`moderate('confirm_link'／'remove_link')`） |
| `/admin/products` | 商品列表 | 隱藏、恢復（`moderate('hide_product'／'unhide_product')`）、編輯 |
| `/admin/reviews` | 全部評論（`community_reviews`），可依狀態篩選；顯示店名、商品種類、回報等級、照片影片 | 隱藏、恢復、移除（移除時照片影片一併刪） |
| `/admin/reports` | 檢舉清單，依到期日排序 | 先隱藏、下架、保留、駁回，都要填說明 |
| `/admin/claims`（階段 3） | 認領申請：文件或社群驗證碼找到的貼文快照 | 通過、退回 |
| `/admin/materials`（M13） | 系統外供應商的原料來源 | 確認、退回 |
| `/admin/badges`（M14） | 徽章申請 | 待定 |
| `/admin/categories` | 類別 | 新增、改名、排序、停用（停用前提示「有 N 家店用這個類別」） |
| `/admin/users` | 會員、建議的店家數 | 停權、解除停權 |
| `/admin/feedback`（12/16） | 網站建議，分頁：未處理、已處理，新的在前；詳情看內容、來源頁、聯絡 Email、照片影片（5 分鐘簽名網址） | 標為已處理、改回未處理、刪除（附件一起刪） |
| `/admin/log` | `moderation_actions` 全部紀錄 | 只能看 |

規則：

- `middleware.ts` 擋 `/admin/*`：沒登入導去 `/login`，不是管理員回 404。每個 server action 開頭再查一次 `is_admin()`。
- 有搜尋條件的列表（店家、商品、評論、會員）用和前台一樣的篩選面板（12/16）；未確認／已確認、待審／已處理這類分頁維持分頁標籤。
- 列表每頁 50 筆；點一列從右邊滑出詳情，底部放動作按鈕；隱藏、退回要填原因。
- 寄信給發文者或檢舉人先由 Ivy 用自己的信箱手動寄，後台提供可複製的信件範本。
- 匯入政府資料不做在後台，用 `scripts/import-gov-mit.ts` 在自己電腦執行（M3）。

## 檢舉與下架流程

流程照《使用者條款（草案）》第 8、9 條：任何人都能檢舉，7 個工作天內處理，處理期間可先隱藏，紀錄永久保存。評論沒有帳號、聯絡不到作者，所以不做「要求補證據」，由管理員看內容決定。平台不改寫使用者內容，只做「公開／隱藏／下架」。

1. **送出檢舉**：店家頁、商品頁、每則評論、每則店家回覆旁都有「檢舉」（商品頁的檢舉記在所屬店家，說明帶商品名）。已登入直接寫入 `reports`；未登入填姓名、Email、是否為該店家本人，過 Turnstile 後由檢舉表單的 server action 以 service role 寫入，同一 IP 每小時最多 5 次（次數記在 `rate_limit_hits`，只存 IP 雜湊）。階段 1 只顯示檢舉信箱。
2. **理由必選**：產地資訊不實、毀謗或侮辱、公開個資、假評論或洗評、垃圾訊息、侵害著作權、其他；說明 10～2000 字；可附 3 個證據檔（私人桶 `report-evidence`）。
3. **自動隱藏店家**：同一家店有 3 個不同的人檢舉還沒處理，資料庫自動把店家隱藏，原因「多人檢舉，待管理員確認」，後台總覽列出來。評論不會自動隱藏。
4. **到期日**：`due_at` = 送出時間往後 7 個工作天（跳過週六日；國定假日待定）。
5. **管理員處理**，每一步都要填說明：

| 檢舉狀態 | 意思 | 對象變成 | 對應函式 |
| --- | --- | --- | --- |
| `open` | 剛送出 | 不變 | — |
| `hidden_pending` | 調查期間先不公開 | 隱藏 | `moderate('hide_review' 等)` ＋ `resolve_report` |
| `removed` | 檢舉成立 | 移除（照片影片一併刪） | `moderate('remove_review' 等)` |
| `kept` | 證據充分 | 恢復公開 | `moderate('unhide_review' 等)` |
| `rejected` | 檢舉不成立 | 不變 | `resolve_report(…, 'rejected', …)` |

6. **紀錄**：`moderation_actions` 不能改不能刪；下架的評論資料列保留（狀態 `removed`），只刪檔案。

## 認領與店家後台（階段 3）

認領方式有兩種，`shop_claims.method` 記是哪一種：

| 方式 | 適合 | 怎麼做 |
| --- | --- | --- |
| 文件 `documents` | 有公司或商業登記 | 上傳登記證明（私人桶 `claim-docs`），統編要和店家資料一樣；不收身分證件 |
| 社群驗證碼 `social_post` | 沒統編的小店也可以 | 見下面 |

社群驗證碼流程：

1. 店家頁至少要有一個社群或商店連結（`shop_links`）。認領頁讓申請人選一個已列出的帳號。
2. 伺服器（service role）產生 8 碼驗證碼，一次性、7 天到期，寫入 `verify_code`、`code_expires_at`、`verify_link_id`。
3. 申請人在那個帳號發文或放在簡介，貼上驗證碼，回到認領頁按「我貼好了」並附貼文網址。
4. 伺服器去抓那個網址；網址要在該連結的網域底下。抓得到且內容有驗證碼，就存 `found_url`、`found_text`、截圖（R2 私人 key 存 `snapshot_key`；R2 開通前先不存截圖）、`found_at`，並標 `code_used_at`。IG、FB 抓不到時，申請人上傳截圖（存私人桶 `claim-docs`），由管理員人工比對。
5. 管理員在 `/admin/claims` 看快照後用 `review_claim()` 通過或退回。通過後店家變「已確認（認領）」，帳號變店家角色。
6. **之後刪文不影響**：驗證碼只在檢查當下需要，證明已存檔。認領可以被撤銷的情況：列出的帳號換人經營，或有別人經管理員審查證明才是真正的店家。撤銷由管理員在 `/admin/shops` 用 `revoke_claim()` 處理並記錄（`revoke_claim`）。
7. 會員不能自己寫驗證相關欄位，資料庫會擋（`forbidden_column`）。

店家後台 `/dashboard`：編輯店家資料（欄位同建議店家；產地類別、可信度、確認狀態改不了）、管理社群與商店連結（店家填的算正式，可刪掉路人提供的）、商品（新增就上架）、評論列表與「回覆」（每則一次，可修改）、原料來源（M13）、「預覽店家頁」。
