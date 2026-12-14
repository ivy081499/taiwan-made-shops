import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/search", "/search?q=毛巾", "/shops/sample-towel", "/about"];

for (const path of PAGES) {
  test(`${path} 沒有 serious 以上的無障礙問題`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test("首頁可用 Tab 走完所有可點的東西，焦點看得見", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium");
  await page.goto("/");
  // 只算看得到的（手機選單收起來、桌機才有的搜尋框等不算）
  const count = await page.locator("a[href], button, input, select, textarea, summary").filter({ visible: true }).count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { tag: el.tagName, outline: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(info, `第 ${i + 1} 次 Tab 沒有焦點`).not.toBeNull();
    expect(info!.outline, `${info!.tag} 沒有焦點外框`).not.toBe("none");
    expect(info!.width).toBeGreaterThan(0);
  }
});

test("搜尋流程：輸入關鍵字後網址帶參數", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("關鍵字").fill("毛巾");
  await page.getByRole("button", { name: "搜尋" }).click();
  await expect(page).toHaveURL(/\/search\?q=%E6%AF%9B%E5%B7%BE/);
  await expect(page.getByRole("link", { name: /^範例毛巾工坊 台灣製造/ })).toBeVisible();
});

test("不存在的店家回 404", async ({ page }) => {
  const res = await page.goto("/shops/not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("找不到這個頁面")).toBeVisible();
});
