# M13 商品與原料來自哪個製造商（跑 0004）

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


```text
把 docs/sql/0004 放進 supabase/migrations/，用 npx supabase db push 推上去。做：
1. /dashboard 的「原料與製造來源」：選站上的製造商（kind product 或 material），對方在自己的後台確認或退回（respond_material_source）。
2. 系統外供應商：填名稱與證明，管理員在 /admin/materials 確認。
3. 店家頁「原料來自／製造商」只列已確認的；供應商頁顯示「供應給」；供應商有有效 MIT 標章時加文字「MIT 標章」。
```

驗收：

- [ ] 對方沒確認前不會公開
- [ ] 資安：不能替別人的店家新增來源；證明檔在私人桶

Gemini：說明文案值。
