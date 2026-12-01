import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4196',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: {
    command: 'npm run preview -- --port 4196 --strictPort',
    url: 'http://127.0.0.1:4196',
    reuseExistingServer: !process.env.CI,
  },
})
