# 審查紀錄

review 視窗（唯讀審查）每輪結果。問題細節在對應的 issue／PR 留言。

## 2026-12-11 第 1 輪

| 對象 | commit | 結果 | 要修的視窗 |
| --- | --- | --- | --- |
| main（M0 文件） | 2450d55 | 通過（check:spec、lint、build） | — |
| main（M1） | a51c0a0 | 有問題：audit high（postcss）、外部連結 rel 少 ugc 且沒驗 https、直接推 main 沒走 PR、CI 未生效 → #6 | A |
| PR #1 next 16 | dependabot | 不建議合：大版本違反「Next.js 15」 | A |
| PR #2 typescript 7 | dependabot | 不能合：tsc、build、lint 失敗 | A |
| PR #3 react 19.3.1 | dependabot | 不能合：react／react-dom 版本不一致，build 失敗 | A |
| PR #4 eslint-config-next 16 | dependabot | 不能合：lint 失敗，且是大版本 | A |
| PR #5 @types/node 26 | dependabot | 檢查都過；建議維持 22.x 對齊 CI | A |

衝突檢查：目前只有 main 與 dependabot 分支；5 個 dependabot PR 都改 package.json／lockfile，和 a51c0a0 衝突，要 rebase。視窗 B（M12）尚未推分支。
