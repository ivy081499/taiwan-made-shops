## 照片與影片

評論照片影片（Ivy 12/15）先放 **Supabase 私人桶 `review-media`**，由伺服器寫入，頁面用伺服器簽的短效網址顯示。商品圖等 R2 開通後放 **Cloudflare R2**（免費 10GB 儲存、下載流量不收費）。少量私人文件（檢舉證據、認領文件、徽章證明、原料證明）放 Supabase 私人桶。程式透過 `src/lib/storage/` 的介面存取，換供應商只改這一層。

| 規則 | 評論照片與影片 `review-media` | 商品圖 `product-images/` | 私人文件（Supabase 私人桶） |
| --- | --- | --- | --- |
| 放哪 | Supabase Storage，私人；顯示用 1 小時有效的簽名網址 | R2 公開讀 | Supabase Storage，私人 |
| 格式 | 照片 JPG、PNG、WebP；影片 MP4、WebM、MOV（伺服器看檔頭判斷，不信副檔名） | WebP、JPEG | WebP、JPEG、PNG、PDF |
| 大小與數量 | 每則最多 3 個、合計 4 MB（Vercel 一次請求約 4.5 MB 上限） | 每個商品 1 張、≤ 5 MB | 每次 ≤ 3 個、各 ≤ 5 MB |
| 路徑 | `<評論 id>/<序號>.<副檔名>` | `product-images/<user_id>/<uuid>.webp` | `<user_id>/<uuid>.<副檔名>` |
| 誰寫 | 寫評論的 server action 過 Turnstile 與限速後用 service role 上傳；寫資料庫失敗就刪檔 | 伺服器發預簽網址，瀏覽器直傳 | 登入者寫自己的資料夾，或伺服器 |

評論照片影片選填，回報「非台灣製造」也不強制。照片不轉檔、不去 EXIF（表單提醒「照片可能含拍攝地點，發票上的姓名電話請先遮住」）；R2 開通、改成瀏覽器直傳時再做壓縮與去 EXIF。管理員「移除」評論時一併刪檔，「隱藏」保留以便復原。

以下是 R2（商品圖）的介面與流程，R2 開通後才做。

儲存介面（`src/lib/storage/index.ts`）：

```ts
export interface MediaStorage {
  createUpload(input: { userId: string; kind: 'product-image'; contentType: string; bytes: number }):
    Promise<{ key: string; uploadUrl: string; expiresIn: number }>;
  confirmUpload(key: string): Promise<void>;   // HEAD 檢查大小與類型，改 media_uploads.status = 'uploaded'
  publicUrl(key: string): string;
  remove(key: string): Promise<void>;
}
```

先做 `r2.ts` 一個實作（用 `@aws-sdk/client-s3` 與 `@aws-sdk/s3-request-presigner`，R2 相容 S3）。不要用 Vercel 專屬的儲存或圖片 API，之後才能搬到別的主機。

上傳流程（商品圖）：

1. 瀏覽器先壓縮：用 `createImageBitmap` ＋ canvas 輸出 WebP（品質 0.82，長邊 1600 px），同時去掉 EXIF（含 GPS）。讀不到的格式顯示「請改用 JPG 或 PNG」。
2. 呼叫 server action `createUpload`：檢查登入、每人每天上限、類型與大小白名單，回傳 5 分鐘有效的預簽 PUT 網址。
3. 瀏覽器直接 PUT 到 R2，完成後呼叫 `confirmUpload`：伺服器對 R2 做 HEAD，大小與 Content-Type 對得上才算數，否則刪檔。
4. 顯示用 `loading="lazy"`、固定寬高；用 `next/image` 時加 `unoptimized`，不吃 Vercel 圖片轉檔額度。
