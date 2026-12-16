import { expect, test } from "@playwright/test";

test("網站建議可從頁尾抵達、保留輸入、拒絕過多附件", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("link", { name: "網站建議", exact: true }).click();
  await expect(page.getByText("從這一頁來：/about")).toBeVisible();
  const submit = page.getByRole("button", { name: "送出建議" });
  const body = page.locator("textarea[name=body]");
  await body.fill("太短");
  await submit.click();
  await expect(page.getByText("建議至少 10 個字")).toBeVisible();
  await expect(body).toHaveValue("太短");
  const files = page.locator('input[name=media]');
  await files.setInputFiles(Array.from({ length: 4 }, (_, i) => ({
    name: i + ".jpg", mimeType: "image/jpeg", buffer: Buffer.from("x"),
  })));
  await submit.click();
  await expect(page.getByText("最多附 3 個照片或影片")).toBeVisible();
  await files.setInputFiles([]);
  await body.fill("希望搜尋頁的分類可以再清楚一點");
  // 蜜罐走同一張完成卡，但不寫資料，也不觸發外部服務。
  await page.locator("#f-website").evaluate((el: HTMLInputElement) => { el.value = "local-test"; });
  await submit.click();
  await expect(page.getByText("建議已送出，謝謝你")).toBeVisible();
  await page.getByRole("link", { name: "回到剛剛的頁面" }).click();
  await expect(page).toHaveURL(/\/about$/);
});

test("站外來源不進表單，匿名者不能讀後台", async ({ page }) => {
  await page.goto("/feedback?from=//example.com");
  await expect(page.locator("[name=pagePath]")).toHaveCount(0);
  expect((await page.goto("/admin/feedback"))?.status()).toBe(404);
});
