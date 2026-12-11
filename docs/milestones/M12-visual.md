# M12 視覺改版

> 開工前：照 `docs/HANDOFF.md` 的「開工前一致性檢查」做一次。PR 描述第一段寫「檢查結果：…」（列出衝突或寫「無衝突」），沒有就不能合併。


```text
Ivy 選好風格後（她給參考圖或描述），只改 src/styles/themes/、src/components/ui/、字體設定，
不動頁面與區塊。先做 themes/new.css 給她在 /dev/ui 比較，她說好再切換。改完重跑 check:tokens、axe、Lighthouse。
版面要換時，在 sections/v2/ 做新區塊，舊的留到 Ivy 確認再刪。
```

驗收：

- [ ] `git diff` 只動 themes、ui、字體（換版面時另加 sections/v2）
- [ ] 對比、焦點樣式仍符合無障礙底線；Lighthouse 沒退步

Gemini：只在 Claude Code 開出的主題檔裡調顏色、字體、間距、圓角的值；`npm run check:tokens` 要過。
