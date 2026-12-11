# 支持台貨

讓台灣人找到台灣製造的店家、製造商與商品，靠政府資料和路人附證據的評論檢驗是不是真的台灣製。先做網站，第一個類別是日用品。

規格、決策與進度一律以 `docs/` 為準，這份 README 只做入口：

| 文件 | 內容 |
| --- | --- |
| `docs/HANDOFF.md` | 開發交接：怎麼讀規格、開工前一致性檢查、里程碑順序 |
| `docs/DECISIONS.md` | 決策紀錄（唯一正本） |
| `docs/spec/` | 各章規格（架構、產品、頁面、資料、照片影片、登入與後台、設計、資安、帳號費用、分工、待定） |
| `docs/milestones/` | 各里程碑的任務與驗收清單 |
| `docs/sql/` | 資料庫 SQL 正本與測試 |

## 產地分四類

台灣製造、台灣加工、台灣品牌國外製造、非台灣製造；店家可多選，商品只有一類。定義與可信度見 `docs/spec/01-product.md`。

## 在自己電腦上跑起來

需要 Node.js 20 以上。

```bash
git clone https://github.com/ivy081499/taiwan-made-shops.git
cd taiwan-made-shops
npm install
npm run dev
```

打開 http://localhost:3000。還沒設定 Supabase 環境變數時，畫面會用範例資料。環境變數清單見 `docs/spec/08-accounts-costs.md`，`.env.local` 不進 Git。

## 常用指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發模式 |
| `npm run build` | 建置正式版本 |
| `npm run lint` | 檢查程式碼 |
| `npm run check:spec` | 擋過時用語（掃 docs、src、supabase、scripts 和本檔） |
