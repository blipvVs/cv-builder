import { defineConfig, devices } from '@playwright/test'

/**
 * cv-builder — Playwright 設定
 *
 * 兩條路徑：
 *   1. 預設（CI / 本機）：起 `npm run preview` 服務既有的 `dist/`。
 *      執行前必須先 `npm run build`，preview 只讀 dist，不會改動 repo。
 *   2. 已有一個站台（例：部署後的 Cloudflare Pages）：設 `PLAYWRIGHT_BASE_URL`
 *      就不會再起本機服務。
 *
 * 不用 `npm run dev`：dev server 會在 node_modules/.vite 寫快取，且 HMR 讓
 * console 斷言不穩；preview 才等於 production 行為。
 */

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4173)
const LOCAL_URL = `http://127.0.0.1:${PORT}`
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? LOCAL_URL
const CSP_PORT = Number(process.env.CSP_PORT ?? 4174)
const CSP_URL = `http://127.0.0.1:${CSP_PORT}`
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './tests',
  // 這個站首次載入要拉數百個字型檔（dist ≈ 8 MB）。實測 WebKit 在兩個
  // worker 同時跑時會掉 frame（Protocol error: Cannot find web frame），
  // 單 worker 才穩定；整輪仍在一分鐘級別，先求可信再求快。
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: 1,
  // 一條 E2E 要跑 html2canvas + jsPDF，正式站有事會慢，給足時間。
  timeout: 90_000,
  expect: { timeout: 15_000 },

  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],

  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // WebKit 錄影會在重字型的頁面上掉 frame，反而製造假失敗。
    // trace + 失敗截圖已足夠重現。
    video: 'off',
    locale: 'en-US',
    timezoneId: 'Asia/Hong_Kong',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // Service worker 會把舊的 dist 留在快取裡，讓 CI 的斷言不可信。
    serviceWorkers: 'block',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'webkit',
      // Safari 是這個產品的第二個主戰場（iOS 儲存政策、PDF 下載）。
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } },
    },
  ],

  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
          url: LOCAL_URL,
          reuseExistingServer: !isCI,
          timeout: 120_000,
          stdout: 'pipe',
          stderr: 'pipe',
        },
        {
          // The same dist/ with the enforced CSP from public/_headers as a real
          // response header; tests/security/csp.spec.ts asserts zero violations.
          command: 'node tests/support/csp-server.mjs',
          url: CSP_URL,
          reuseExistingServer: !isCI,
          timeout: 120_000,
          env: { CSP_PORT: String(CSP_PORT) },
          stdout: 'pipe',
          stderr: 'pipe',
        },
      ],

  outputDir: 'test-results',
})
