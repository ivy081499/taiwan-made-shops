import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 12/15 免登入評論與搜尋資料來源（資料為內建範例；沒接資料庫時送出會說還沒開通）

test("寫評論不用登入：欄位、等級含「不確定」、驗證訊息", async ({ page }) => {
  await page.goto("/reviews/new");
  await expect(page).toHaveURL(/\/reviews\/new$/);
  await expect(page.getByLabel("店名")).toBeVisible();
  await expect(page.getByLabel("商品種類")).toBeVisible();
  const level = page.getByLabel("台灣製造等級");
  await expect(level.locator("option", { hasText: "不確定" })).toHaveCount(1);
  await expect(page.getByLabel("文字評論")).toBeVisible();
  await expect(page.getByText(/照片會自動移除拍攝地點，影片可能含拍攝地點/)).toBeVisible();
  await expect(page.getByLabel("照片或影片（選填）")).toBeVisible();

  await page.getByRole("button", { name: "送出評論" }).click();
  await expect(page.getByText("請填店名")).toBeVisible();
  await expect(page.getByText("評論至少 10 個字")).toBeVisible();

  await page.getByLabel("店名").fill("測試店");
  await page.getByLabel("商品種類").selectOption("towels");
  await level.selectOption("unsure");
  await page.getByLabel("文字評論").fill("這是一則超過十個字的測試評論");
  await page.getByRole("button", { name: "送出評論" }).click();
  await expect(page.getByText("評論功能還沒開通，請稍後再試")).toBeVisible();
  await expect(page.getByLabel("店名")).toHaveValue("測試店");
});

test("從店家頁進來：店名帶入並鎖定", async ({ page }) => {
  await page.goto("/shops/sample-towel");
  await page.locator("main").getByRole("link", { name: "寫評論" }).click();
  await expect(page).toHaveURL(/\/reviews\/new\?shop=sample-towel$/);
  await expect(page.getByText("評論這家店")).toBeVisible();
  await expect(page.getByLabel("店名")).toHaveCount(0);
});

test("店家頁列出評論與回報比例", async ({ page }) => {
  await page.goto("/shops/sample-towel");
  await expect(page.getByText("吊牌寫台灣製造，用了半年沒掉毛（範例資料）。")).toBeVisible();
  await expect(page.getByText(/共 1 則評論，100% 回報和標示一樣/)).toBeVisible();
});

test("搜尋可篩資料來源，同一頁列使用者留下的評論", async ({ page }) => {
  await page.goto("/search?source=gov");
  await expect(page.getByRole("heading", { name: "範例毛巾工坊" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "範例手工皂" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "使用者留下的評論" })).toHaveCount(0);

  await page.goto("/search?source=user");
  await expect(page.getByRole("heading", { name: "範例手工皂" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "範例毛巾工坊" })).toBeVisible(); // 評論卡上的店名
  await expect(page.getByRole("heading", { name: "使用者留下的評論" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "範例雨傘行" })).toBeVisible();

  await page.goto("/search?q=雨傘");
  await expect(page.getByRole("heading", { name: "範例雨傘行" })).toBeVisible();
});

test("/reviews/new 沒有 serious 以上的無障礙問題", async ({ page }) => {
  await page.goto("/reviews/new");
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
