import { expect, test } from "@playwright/test";

// M10 冒煙測試（沒有 Supabase 環境變數時）：後台對外一律 404；/report 只顯示說明
for (const path of ["/admin", "/admin/reports", "/admin/log"]) {
  test(`資安：沒登入開 ${path} 回 404`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
  });
}

test("/report 沒有對象時顯示說明，不顯示表單", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByRole("heading", { level: 1, name: "檢舉與更正" })).toBeVisible();
  await expect(page.getByText("請到店家頁、商品頁或評論旁按「檢舉」")).toBeVisible();
  await expect(page.getByRole("button", { name: "送出檢舉" })).toHaveCount(0);
});

test("商品頁的檢舉連結帶商品，記在所屬店家", async ({ page }) => {
  await page.goto("/products/sample-cutting-board");
  const href = await page.getByRole("link", { name: "檢舉或更正" }).getAttribute("href");
  expect(href).toMatch(/^\/report\?shop=[^&]+&product=sample-cutting-board$/);
});
