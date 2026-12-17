import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// M5：店家頁、商品頁、靜態頁、SEO（資料為內建範例）

test("店家頁：區塊、標章、政府資料出處、連結", async ({ page }) => {
  await page.goto("/shops/sample-towel");
  await expect(page.getByRole("navigation", { name: "麵包屑" })).toContainText("找店家");
  await expect(page.getByRole("heading", { level: 1, name: "範例毛巾工坊" })).toBeVisible();
  await expect(page.getByText("MIT 微笑標章 第 SAMPLE-0001 號，有效至 2099-12-31")).toBeVisible();
  await expect(page.getByText(/經濟部產業發展署 臺灣製產品MIT微笑標章網站通過驗證產品資料/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "評論" })).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "寫評論" })).toHaveAttribute("href", "/reviews/new?shop=sample-towel");
  await expect(page.getByRole("link", { name: "檢舉或更正" })).toHaveAttribute("href", "/report?shop=sample-towel");
  await expect(page.getByRole("link", { name: /純棉浴巾/ })).toHaveAttribute("href", "/products/sample-towel-bath");

  // 路人提供的連結標「未確認」；外部連結另開分頁且 rel 正確
  const shopee = page.getByRole("link", { name: /蝦皮賣場/ });
  await expect(shopee.locator("xpath=..")).toContainText("未確認");
  const externals = page.locator("main a[target='_blank']");
  const n = await externals.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const href = (await externals.nth(i).getAttribute("href")) ?? "";
    if (href.startsWith("https://data.gov.tw")) continue; // 政府授權網址
    const rel = (await externals.nth(i).getAttribute("rel")) ?? "";
    for (const r of ["nofollow", "ugc", "noopener"]) expect(rel, href).toContain(r);
  }
});

test("店家頁：分享預覽與 JSON-LD", async ({ page }) => {
  await page.goto("/shops/sample-towel");
  await expect(page).toHaveTitle(/範例毛巾工坊/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "範例毛巾工坊");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /雲林在地製造/);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /雲林在地製造/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/shops\/sample-towel$/);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(ld["@type"]).toBe("LocalBusiness");
  expect(ld.name).toBe("範例毛巾工坊");
});

test("商品頁：產地、所屬店家、參考價、購買連結", async ({ page }) => {
  await page.goto("/products/sample-cutting-board");
  await expect(page.getByRole("heading", { level: 1, name: /檜木砧板/ })).toBeVisible();
  await expect(page.getByText("參考價 NT$680")).toBeVisible();
  await expect(page.getByRole("link", { name: /範例廚房用品/ })).toHaveAttribute("href", "/shops/sample-kitchen");
  const buy = page.getByRole("link", { name: /前往購買頁/ });
  await expect(buy).toHaveAttribute("target", "_blank");
  await expect(buy).toHaveAttribute("rel", /nofollow ugc noopener/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /檜木砧板/);
});

test("不存在或沒上架的店家、商品回 404", async ({ page }) => {
  for (const u of ["/shops/not-exist", "/products/not-exist", "/shops/%3Cscript%3E"]) {
    const res = await page.goto(u);
    expect(res?.status(), u).toBe(404);
  }
});

test("sitemap 只列上架的店家與商品；robots 擋後台", async ({ request }) => {
  const paths = Array.from({ length: 17 }, (_, id) => `/sitemap/${id}.xml`);
  const parts = await Promise.all(paths.map(async (path) => {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const body = await response.text();
    expect(body).toContain("<urlset");
    return body;
  }));
  expect(parts[0]).not.toContain("/products/");
  expect(parts.slice(1).join("")).not.toContain("/shops/");
  expect(parts[1]).toContain("/products/sample-cutting-board");
  const xml = parts.join("");
  const shops = [...xml.matchAll(/\/shops\/([a-z0-9-]+)</g)].map((m) => m[1]).sort();
  const products = [...xml.matchAll(/\/products\/([a-z0-9-]+)</g)].map((m) => m[1]).sort();
  expect(shops).toEqual(["sample-kitchen", "sample-soap", "sample-towel"]);
  expect(products).toEqual(["sample-cutting-board", "sample-towel-bath"]);

  const robots = await (await request.get("/robots.txt")).text();
  for (const p of ["/admin", "/me", "/api"]) expect(robots).toContain(`Disallow: ${p}`);
  const urls = [...robots.matchAll(/^Sitemap: (.+)$/gm)].map((m) => new URL(m[1]).pathname);
  expect(urls).toEqual(paths);
});

test("關於頁有錨點與資料出處；條款與隱私標示草稿", async ({ page }) => {
  await page.goto("/about#origin");
  await expect(page.locator("#origin")).toContainText("產地等級怎麼判斷");
  await expect(page.locator("#suggest")).toBeVisible();
  await expect(page.getByRole("link", { name: /MIT 微笑標章通過驗證產品/ })).toHaveAttribute("href", "https://data.gov.tw/dataset/6027");
  for (const u of ["/terms", "/privacy"]) {
    await page.goto(u);
    await expect(page.getByRole("note")).toContainText("草稿");
    await expect(page.getByText(/版本 .*更新日/)).toBeVisible();
  }
});

test("手機寬 360px 店家頁、商品頁版面不破", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const u of ["/shops/sample-towel", "/products/sample-cutting-board", "/about"]) {
    await page.goto(u);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, u).toBeLessThanOrEqual(0);
  }
});

for (const path of ["/shops/sample-kitchen", "/products/sample-cutting-board", "/products/sample-towel-bath", "/terms", "/privacy"]) {
  test(`${path} 沒有 serious 以上的無障礙問題`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
