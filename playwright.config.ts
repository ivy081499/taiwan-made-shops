import { defineConfig, devices } from "@playwright/test";

// 用本機已安裝的 Chrome，不另外下載瀏覽器；PORT 可指定（平行開發時各分支用不同 port）
const PORT = Number(process.env.PORT ?? 3100); // 不用 3000：那是 Ivy 本機開著的網站
export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome", viewport: { width: 360, height: 780 } } },
  ],
  webServer: {
    // 自己的建置資料夾，避免和正在跑的本機網站互相蓋掉
    command: `NEXT_DIST_DIR=.next-e2e npx next dev -H 127.0.0.1 -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
