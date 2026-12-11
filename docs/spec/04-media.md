## 照片與影片

評論與商品的照片影片放 **Cloudflare R2**（免費 10GB 儲存、下載流量不收費），資料庫留在 Supabase。少量私人文件（檢舉證據、認領文件、徽章證明、原料證明）放 Supabase 私人桶。程式透過 `src/lib/storage/` 的介面存取，換供應商只改這一層。

| 規則 | 評論照片 `review-photos/` | 評論影片 `review-videos/` | 商品圖 `product-images/` | 私人文件（Supabase 私人桶） |
| --- | --- | --- | --- | --- |
| 放哪 | R2 公開讀 | R2 公開讀 | R2 公開讀 | Supabase Storage，私人 |
| 格式 | WebP（不支援時 JPEG） | MP4、WebM、MOV | WebP、JPEG | WebP、JPEG、PNG、PDF |
| 大小 | 長邊 1600 px，≤ 5 MB | ≤ 50 MB、60 秒內 | ≤ 5 MB | ≤ 5 MB |
| 數量 | 每則評論照片＋影片合計 ≤ 5，影片 ≤ 1 | 同左 | 每個商品 1 張 | 每次 ≤ 3 個 |
| key | `review-photos/<user_id>/<uuid>.webp` | `review-videos/<user_id>/<uuid>.mp4` | `product-images/<user_id>/<uuid>.webp` | `<user_id>/<uuid>.<副檔名>` |
| 誰寫 | 伺服器發預簽網址，瀏覽器直傳 | 同左 | 同左 | 登入者寫自己的資料夾，或伺服器 |

儲存介面（`src/lib/storage/index.ts`）：

```ts
export interface MediaStorage {
  createUpload(input: { userId: string; kind: 'review-photo' | 'review-video' | 'product-image'; contentType: string; bytes: number }):
    Promise<{ key: string; uploadUrl: string; expiresIn: number }>;
  confirmUpload(key: string): Promise<void>;   // HEAD 檢查大小與類型，改 media_uploads.status = 'uploaded'
  publicUrl(key: string): string;
  remove(key: string): Promise<void>;
}
```

先做 `r2.ts` 一個實作（用 `@aws-sdk/client-s3` 與 `@aws-sdk/s3-request-presigner`，R2 相容 S3）。不要用 Vercel 專屬的儲存或圖片 API，之後才能搬到別的主機。

上傳流程：

1. 瀏覽器先壓縮：照片用 `createImageBitmap` ＋ canvas 輸出 WebP（品質 0.82，長邊 1600 px），同時去掉 EXIF（含 GPS）；另存長邊 400 px 縮圖 `<uuid>_thumb.webp`。影片在前端量長度，超過 60 秒或 50 MB 直接擋。iPhone 的 HEIC 由 Safari 轉 JPEG；讀不到的格式顯示「請改用 JPG 或 PNG」。
2. 呼叫 server action `createUpload`：檢查登入、Turnstile 已過、每人每天上限（照片 30 個、影片 5 支，用 `media_uploads` 計數）、類型與大小白名單，用 service role 寫一筆 `issued`，回傳 5 分鐘有效的預簽 PUT 網址。
3. 瀏覽器直接 PUT 到 R2，完成後呼叫 `confirmUpload`：伺服器對 R2 做 HEAD，大小與 Content-Type 對得上才改成 `uploaded`，否則刪檔。
4. 全部成功才呼叫 `submit_review()` 或 `edit_review()`，把 key 分成證據與商品兩個陣列傳進去；失敗就刪掉已上傳的檔。
5. 證據提示：回報「非台灣製造」，或回報的類別不在店家標示的類別裡時，證據區塊變成必填，提醒「請拍產地標示、包裝或發票，發票上的姓名電話請先遮住」。
6. 管理員「移除」評論時，同時從 R2 刪掉該評論的檔案；「隱藏」則保留，以便復原。
7. 顯示用縮圖、`loading="lazy"`、固定寬高；用 `next/image` 時加 `unoptimized`，不吃 Vercel 圖片轉檔額度。影片只顯示封面和播放鍵，點了才載入。
8. 沒用到的 `issued` 紀錄（超過 1 天）由管理員在後台手動清，不做排程。
