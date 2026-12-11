import { defineConfig, devices } from "@playwright/test";

// 用本機已安裝的 Chrome，不另外下載瀏覽器；PORT 可指定（平行開發時各分支用不同 port）
const PORT = Number(process.env.PORT ?? 3000);
export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome", viewport: { width: 360, height: 780 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
