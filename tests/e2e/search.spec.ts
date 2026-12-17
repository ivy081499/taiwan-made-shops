import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// M4：首頁與搜尋（資料為內建範例：範例毛巾工坊＝官方驗證＋製造商）

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help}`);
}

test("首頁有主視覺、類別捷徑、產地等級四卡、最新上架", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "毛巾", exact: true })).toHaveAttribute("href", "/search?category=towels");
  await expect(page.getByRole("link", { name: /^台灣加工/ })).toHaveAttribute("href", "/search?origin=processed_in_taiwan");
  await expect(page.getByRole("link", { name: "看全部店家" })).toBeVisible();
});

test("搜「毛巾」找得到；篩「製造商」只出現製造商", async ({ page }) => {
  await page.goto("/search?q=毛巾");
  await expect(page.getByRole("link", { name: /^範例毛巾工坊 台灣製造/ })).toBeVisible();

  await page.goto("/search?role=maker");
  const cards = page.locator("main ul li a[href^='/shops/']");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("製造商");
});

test("預設排序是官方驗證在前", async ({ page }) => {
  await page.goto("/search");
  const first = page.locator("main a[href^='/shops/']").first();
  await expect(first).toContainText("官方驗證");
  await expect(page.getByLabel("排序")).toHaveValue("credibility");
});

test("重新整理後條件還在，改條件時 page 回 1", async ({ page }) => {
  await page.goto("/search?origin=made_in_taiwan&verify=evidence&page=1");
  await page.reload();
  await expect(page.getByRole("link", { name: "移除條件：台灣製造" })).toBeVisible();
  await expect(page.getByRole("link", { name: "移除條件：有證據以上" })).toBeVisible();
  const remove = page.getByRole("link", { name: "移除條件：台灣製造" });
  await expect(remove).toHaveAttribute("href", "/search?verify=evidence");
});

test("排序換成「最新」會更新網址", async ({ page }) => {
  await page.goto("/search?q=範例");
  await page.getByLabel("排序").selectOption("newest");
  await expect(page).toHaveURL(/sort=newest/);
  await expect(page).toHaveURL(/q=/);
});

test("桌機一勾篩選就更新結果", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機用抽屜");
  await page.goto("/search");
  await page.getByRole("checkbox", { name: "台灣加工" }).check();
  await expect(page).toHaveURL(/origin=processed_in_taiwan/);
  await expect(page.getByRole("link", { name: /範例手工皂/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /範例毛巾工坊/ })).toHaveCount(0);
});

test("手機的滿版篩選畫面：顯示結果後帶條件", async ({ page, isMobile }) => {
  test.skip(!isMobile, "桌機是清單上方的面板");
  await page.goto("/search");
  await page.getByRole("button", { name: "篩選" }).click();
  await page.getByRole("checkbox", { name: "台灣加工" }).check();
  await page.getByRole("button", { name: "顯示結果" }).click();
  await expect(page).toHaveURL(/origin=processed_in_taiwan/);
  await expect(page.getByRole("button", { name: "篩選 (1)" })).toBeVisible();
});

test("桌機篩選在清單上方，更多條件可展開收合", async ({ page, isMobile }) => {
  test.skip(isMobile, "手機是滿版畫面");
  await page.goto("/search");
  const more = page.getByRole("button", { name: "更多條件" });
  await expect(page.getByRole("checkbox", { name: "台灣加工" })).toBeVisible();
  await expect(page.getByRole("group", { name: "角色" })).toBeHidden();
  await more.click();
  await expect(page.getByRole("group", { name: "角色" })).toBeVisible();
  await page.getByRole("button", { name: "收合條件" }).click();
  await expect(page.getByRole("group", { name: "角色" })).toBeHidden();
});

test("手機篩選是滿版畫面，可關閉", async ({ page, isMobile }) => {
  test.skip(!isMobile, "桌機是清單上方的面板");
  await page.goto("/search");
  await page.getByRole("button", { name: "篩選" }).click();
  const sheet = page.getByRole("dialog", { name: "篩選條件" });
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(Math.round(box?.width ?? 0)).toBe(360); // 滑入動畫可能差小數點
  expect(Math.round(box?.height ?? 0)).toBe(780);
  await page.getByRole("button", { name: "關閉篩選" }).click();
  await expect(sheet).toBeHidden();
});

test("商品模式：切換、只看某家店的商品", async ({ page }) => {
  await page.goto("/search?q=砧板");
  await page.getByRole("link", { name: "商品", exact: true }).click();
  await expect(page).toHaveURL(/type=products/);
  await expect(page.getByText("共 1 件")).toBeVisible();
  await expect(page.getByRole("link", { name: /檜木砧板/ })).toContainText("範例廚房用品");

  await page.goto("/search?type=products&shop=sample-towel");
  await expect(page.getByRole("link", { name: /純棉浴巾/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /檜木砧板/ })).toHaveCount(0);
});

test("沒結果時有清除全部篩選與建議店家", async ({ page }) => {
  await page.goto("/search?q=不存在的東西xyz");
  await expect(page.getByText("找不到符合的店家。")).toBeVisible();
  await expect(page.getByRole("link", { name: "清除全部篩選" })).toBeVisible();
  await expect(page.getByRole("link", { name: "建議店家" }).last()).toHaveAttribute("href", "/shops/new");
});

test("資安：亂塞參數、特殊字元不會 500", async ({ page }) => {
  const urls = [
    "/search?q=%25",
    "/search?q=_",
    "/search?q='",
    "/search?q=%27%3B--",
    "/search?page=-1&sort=xx&verify=zz&origin=bad&role=x&county=火星&category=%3Cscript%3E",
    "/search?page=abc&type=evil&shop=../../etc",
    `/search?q=${"長".repeat(500)}`,
    "/search?category=a&category=b&category=c&origin=made_in_taiwan&origin=made_in_taiwan",
  ];
  for (const u of urls) {
    const res = await page.goto(u);
    expect(res?.status(), u).toBe(200);
  }
});

test("手機寬 360px 版面不破", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const u of ["/", "/search", "/search?type=products"]) {
    await page.goto(u);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, u).toBeLessThanOrEqual(0);
  }
});

for (const path of ["/search?origin=made_in_taiwan&role=maker", "/search?type=products", "/search?q=不存在"]) {
  test(`${path} 沒有 serious 以上的無障礙問題`, async ({ page }) => {
    await page.goto(path);
    expect(await seriousViolations(page)).toEqual([]);
  });
}

test("首頁類別捷徑帶入搜尋網址、已選條件與勾選狀態", async ({ page, isMobile }) => {
  await page.goto("/");
  const shortcut = page.getByRole("link", { name: "毛巾", exact: true });
  expect((await shortcut.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await shortcut.click();
  await expect(page).toHaveURL(/\/search\?category=towels$/);
  await expect(page.getByRole("link", { name: "移除條件：毛巾" })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "篩選 (1)" }).click();
  await expect(page.getByRole("checkbox", { name: "毛巾", exact: true })).toBeChecked();
});

test("首頁預載類別搜尋結果", async ({ page }) => {
  const requests: URL[] = [];
  page.on("request", (request) => requests.push(new URL(request.url())));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(
    requests.some(
      ({ pathname, searchParams }) =>
        pathname === "/search" && searchParams.has("category") && searchParams.has("_rsc"),
    ),
  ).toBe(true);
});
