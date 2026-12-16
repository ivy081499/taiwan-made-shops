import { expect, test, type Page } from "@playwright/test";

// 搜尋條件的畫面狀態一定要等於網址上的條件（12/16 Ivy 測到：取消勾選後框還是勾著，清單卻更新了）。
// 每一步都比對：勾選框／單選／下拉／關鍵字 ↔ 網址參數 ↔ 清單。資料用內建範例。

const ORIGINS = { 台灣製造: "made_in_taiwan", 台灣加工: "processed_in_taiwan" } as const;

function origins(page: Page) {
  return new URL(page.url()).searchParams.getAll("origin").sort();
}

async function box(page: Page, name: keyof typeof ORIGINS) {
  return page.getByRole("checkbox", { name, exact: true });
}

/** 畫面上兩個產地框的勾選狀態要和網址一致 */
async function expectInSync(page: Page) {
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
  const url = origins(page);
  for (const [label, value] of Object.entries(ORIGINS) as [keyof typeof ORIGINS, string][]) {
    if (url.includes(value)) await expect(await box(page, label)).toBeChecked();
    else await expect(await box(page, label)).not.toBeChecked();
  }
}

async function toggleDesktop(page: Page, name: keyof typeof ORIGINS, want: boolean) {
  const before = page.url();
  await (await box(page, name)).setChecked(want);
  await expect.poll(() => page.url()).not.toBe(before);
  await expectInSync(page);
}

test.describe("桌機：篩選狀態和網址、清單一致", () => {
  test.skip(({ isMobile }) => isMobile, "手機另測");

  test("勾、取消、多選、再取消，框和網址每一步都一致", async ({ page }) => {
    await page.goto("/search");
    await toggleDesktop(page, "台灣加工", true);
    expect(origins(page)).toEqual(["processed_in_taiwan"]);
    await expect(page.getByRole("link", { name: /範例手工皂/ })).toBeVisible();

    await toggleDesktop(page, "台灣加工", false);
    expect(origins(page)).toEqual([]);
    await expect(page.getByRole("link", { name: /範例毛巾工坊/ }).first()).toBeVisible();

    await toggleDesktop(page, "台灣製造", true);
    await toggleDesktop(page, "台灣加工", true);
    expect(origins(page)).toEqual(["made_in_taiwan", "processed_in_taiwan"]);

    await toggleDesktop(page, "台灣製造", false);
    expect(origins(page)).toEqual(["processed_in_taiwan"]);
  });

  test("重新整理與上一頁、下一頁後，框跟著網址", async ({ page }) => {
    await page.goto("/search");
    await toggleDesktop(page, "台灣加工", true);
    await toggleDesktop(page, "台灣製造", true);
    await page.reload();
    await expectInSync(page);
    expect(origins(page)).toEqual(["made_in_taiwan", "processed_in_taiwan"]);

    await page.goBack();
    await expect.poll(() => origins(page)).toEqual(["processed_in_taiwan"]);
    await expectInSync(page);
    await page.goBack();
    await expect.poll(() => origins(page)).toEqual([]);
    await expectInSync(page);
    await page.goForward();
    await expect.poll(() => origins(page)).toEqual(["processed_in_taiwan"]);
    await expectInSync(page);
  });

  test("清除、移除單一條件後所有欄位都重設", async ({ page }) => {
    await page.goto("/search?q=範例&origin=processed_in_taiwan&source=gov&county=雲林縣&verify=official&role=maker&sort=newest");
    await expect(page.getByRole("button", { name: "收合條件" })).toBeVisible(); // 更多條件有選 → 預設展開
    await expect(page.getByRole("radio", { name: "只看官方驗證" })).toBeChecked();

    // 移除一個條件（已選條件的小標籤）
    await page.getByRole("link", { name: /台灣加工/ }).first().click();
    await expect.poll(() => origins(page)).toEqual([]);
    await expectInSync(page);
    await expect(page.getByRole("radio", { name: "政府匯入" })).toBeChecked();

    await page.getByRole("link", { name: "清除", exact: true }).first().click();
    await expect.poll(() => new URL(page.url()).searchParams.has("source")).toBe(false);
    await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "全部" }).first()).toBeChecked();
    await expect(page.getByLabel("縣市")).toHaveValue("");
    await expect(page.getByRole("checkbox", { name: "台灣加工", exact: true })).not.toBeChecked();
  });

  test("單選、下拉、排序、關鍵字都和網址一致", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("radio", { name: "政府匯入" }).check();
    await expect.poll(() => new URL(page.url()).searchParams.get("source")).toBe("gov");
    await expect(page.getByRole("radio", { name: "政府匯入" })).toBeChecked();

    await page.getByLabel("縣市").selectOption("雲林縣");
    await expect.poll(() => new URL(page.url()).searchParams.get("county")).toBe("雲林縣");
    await expect(page.getByLabel("縣市")).toHaveValue("雲林縣");

    await page.getByLabel("排序").selectOption("newest");
    await expect.poll(() => new URL(page.url()).searchParams.get("sort")).toBe("newest");
    await expect(page.getByLabel("排序")).toHaveValue("newest");

    await page.locator("#search-q").fill("毛巾");
    await page.locator("#search-q").press("Enter");
    await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("毛巾");
    await expect(page.locator("#search-q")).toHaveValue("毛巾");

    await page.goBack();
    await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(null);
    await expect(page.locator("#search-q")).toHaveValue("");
  });

  test("連點兩個框，最後畫面和網址一致", async ({ page }) => {
    await page.goto("/search");
    await (await box(page, "台灣製造")).click();
    await (await box(page, "台灣加工")).click();
    await expect.poll(() => origins(page).length, { timeout: 10_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    await expectInSync(page);
  });

  test("勾選後焦點留在同一格、捲動位置不變、不整頁重載", async ({ page }) => {
    await page.goto("/search");
    await page.evaluate(() => {
      (window as unknown as { __mark: number }).__mark = 1;
      window.scrollTo(0, 200);
    });
    const y = await page.evaluate(() => window.scrollY);
    await toggleDesktop(page, "台灣加工", true);
    await expect(await box(page, "台灣加工")).toBeFocused();
    expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });

  test("更多條件展開後勾選，面板維持展開", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("button", { name: "更多條件" }).click();
    await page.getByRole("radio", { name: "製造商" }).check();
    await expect.poll(() => new URL(page.url()).searchParams.get("role")).toBe("maker");
    await expect(page.getByRole("button", { name: "收合條件" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "製造商" })).toBeChecked();
  });

  test("商品模式一樣一致", async ({ page }) => {
    await page.goto("/search?type=products");
    await toggleDesktop(page, "台灣製造", true);
    await toggleDesktop(page, "台灣製造", false);
    expect(new URL(page.url()).searchParams.get("type")).toBe("products");
  });
});

test.describe("手機：滿版篩選畫面", () => {
  test.skip(({ isMobile }) => !isMobile, "桌機另測");

  test("勾選→顯示結果→再打開還是勾著；取消→顯示結果→不勾", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("button", { name: "篩選" }).click();
    await (await box(page, "台灣加工")).check();
    await page.getByRole("button", { name: "顯示結果" }).click();
    await expect.poll(() => origins(page)).toEqual(["processed_in_taiwan"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "篩選 (1)" })).toBeVisible();

    await page.getByRole("button", { name: "篩選 (1)" }).click();
    await expect(await box(page, "台灣加工")).toBeChecked();
    await (await box(page, "台灣加工")).uncheck();
    await page.getByRole("button", { name: "顯示結果" }).click();
    await expect.poll(() => origins(page)).toEqual([]);
    await page.getByRole("button", { name: "篩選" }).click();
    await expect(await box(page, "台灣加工")).not.toBeChecked();
  });

  test("勾了但關掉不送出，清單不變", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("button", { name: "篩選" }).click();
    await (await box(page, "台灣加工")).check();
    await page.getByRole("button", { name: "關閉篩選" }).click();
    await page.waitForTimeout(800);
    expect(origins(page)).toEqual([]);
  });

  test("面板裡按清除，欄位重設", async ({ page }) => {
    await page.goto("/search?origin=processed_in_taiwan");
    await page.getByRole("button", { name: "篩選 (1)" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "清除" }).click();
    await expect.poll(() => origins(page)).toEqual([]);
    await expect(await box(page, "台灣加工")).not.toBeChecked();
  });
});
