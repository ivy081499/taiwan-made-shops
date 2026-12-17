import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// M7 冒煙測試：沒有 Supabase 環境變數時，登入頁要能開、按鈕停用；/me、/onboarding 導去登入頁

test("登入頁顯示兩個登入按鈕與「登入尚未開放」", async ({ page }) => {
  const res = await page.goto("/login");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "登入", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "用 Google 登入" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "用 LINE 登入" })).toBeDisabled();
  await expect(page.getByText("登入尚未開放")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "服務條款" })).toHaveAttribute("href", "/terms");
});

test("登入頁網址帶 error 時顯示失敗訊息", async ({ page }) => {
  await page.goto("/login?error=1");
  await expect(page.getByRole("alert").filter({ hasText: "登入沒有成功，請再試一次。" })).toBeVisible();
});

test("登入頁沒有 serious 以上的無障礙問題", async ({ page }) => {
  await page.goto("/login?error=1");
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

for (const path of ["/me", "/me/export", "/onboarding", "/shops/new", "/dashboard", "/shops/sample-towel/claim"]) {
  test(`未登入開 ${path} 導去 /login 並帶 next`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByRole("heading", { name: "登入", level: 1 })).toBeVisible();
  });
}

test("未登入開 /me 的 next 是 /me", async ({ page }) => {
  await page.goto("/me");
  expect(new URL(page.url()).searchParams.get("next")).toBe("/me");
});

test("next 指向外站時不會帶到登入表單裡", async ({ page }) => {
  await page.goto("/login?next=https://evil.com");
  const values = await page.locator('input[name="next"]').evaluateAll((els) =>
    els.map((e) => (e as HTMLInputElement).value),
  );
  expect(values.length).toBeGreaterThan(0);
  for (const v of values) expect(v).toBe("/");
});

test("/auth/callback 沒有 code 時回登入頁並顯示錯誤，不會導去外站", async ({ page }) => {
  await page.goto("/auth/callback?next=//evil.com");
  const url = new URL(page.url());
  expect(url.hostname).toBe("localhost");
  expect(url.pathname).toBe("/login");
  expect(url.searchParams.get("error")).toBe("1");
});

test("舊的寫評論網址轉到 /reviews/new，不用登入", async ({ page }) => {
  await page.goto("/shops/sample-towel/review");
  await expect(page).toHaveURL(/\/reviews\/new\?shop=sample-towel$/);
  await expect(page.getByRole("heading", { level: 1, name: "寫評論" })).toBeVisible();
});

test("頁首沒登入時有「登入」；店家頁有認領連結", async ({ page }) => {
  await page.goto("/shops/sample-towel");
  await expect(page.getByRole("link", { name: "登入" }).first()).toHaveAttribute("href", "/login");
  await expect(page.getByRole("link", { name: "認領這家店" })).toHaveAttribute("href", "/shops/sample-towel/claim");
});

// 登入 cookie 是 HttpOnly，頁首要問伺服器；換頁後要重問（設定暱稱跳回首頁時才會顯示已登入）
test("頁首照伺服器回的登入狀態顯示，換頁後會更新", async ({ page }) => {
  let me: { name: string; role: string } | null = null;
  await page.route("**/auth/me", (route) => route.fulfill({ json: me }));
  await page.goto("/about");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "登入" }).filter({ visible: true })).toBeVisible();
  me = { name: "小台", role: "user" };
  await header.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(header.getByText("小台").filter({ visible: true })).toBeVisible();
  await expect(header.getByRole("link", { name: "登入" })).toHaveCount(0);
});
