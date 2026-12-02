import { defineConfig } from '@playwright/test'

const publishedSite = process.env.PUBLISHED_SITE_URL

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: publishedSite || 'http://127.0.0.1:4196/',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: publishedSite ? undefined : {
    command: 'npm run preview -- --port 4196 --strictPort',
    url: 'http://127.0.0.1:4196',
    reuseExistingServer: !process.env.CI,
  },
})
