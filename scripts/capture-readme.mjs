import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'

const scenes = [
  {
    route: 'vector-search', file: 'vector-search', height: 1100, step: 28,
    titles: ['How does a vector database find similar items?', '向量数据库怎样找到相似内容？'],
  },
  {
    route: 'knowledge-map/concept/encoder-to-index', file: 'knowledge-map', height: 990,
    titles: ['Knowledge map', '知识图谱'],
    prepare: page => expect(page.locator('.atlas-focus h2')).toBeVisible(),
  },
  {
    route: 'before-transformer-examples', file: 'before-transformer', height: 930, step: 1,
    titles: ['What might come after “the cat”?', '“the cat” 后面可能接什么词？'],
  },
  {
    route: 'transformer-reading-path', file: 'transformer-reading-path', height: 1080, step: 2,
    titles: ['From Seq2Seq to the Transformer', '从 Seq2Seq 读到 Transformer'],
    prepare: page => page.locator('.reading-stops button').nth(1).click(),
  },
  {
    route: 'transformer-attention', file: 'transformer-attention', height: 972, step: 4,
    titles: ['Which tokens can share information?', '哪些词元可以交换信息？'],
  },
  {
    route: 'transformer-paper', file: 'transformer-paper', height: 1100, step: 4,
    titles: ['Attention Is All You Need', '读懂《Attention Is All You Need》'],
    prepare: (page) => page.getByRole('button', { name: 'blue ink', exact: true }).click(),
    frameTitles: ['Ask the encoder what the color was', '向编码器询问颜色'],
  },
  {
    route: 'nielsen-approximation', file: 'nielsen-approximation', height: 952, step: 3,
    titles: ['How do small plateaus approximate a curve?', '一组小平台怎样逼近整条曲线？'],
  },
]

const routes = process.argv.slice(2)
for (const route of routes) assert.ok(scenes.some(scene => scene.route === route), `Unknown scene: ${route}`)
const capture = routes.length ? scenes.filter(scene => routes.includes(scene.route)) : scenes
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  const origin = server.resolvedUrls.local[0]
  const images = []
  for (const [languageIndex, locale] of ['en', 'zh-CN'].entries()) {
    const readme = await readFile(locale === 'en' ? 'README.md' : 'README.zh-CN.md', 'utf8')
    const pathFor = (scene) => `docs/screenshots/${locale}/${scene.file}.webp`
    const expected = scenes.map(pathFor)
    const links = Array.from(readme.matchAll(/^!\[[^\]]*\]\(([^)]+)\)/gm), (match) => match[1])
    assert.deepEqual(links, expected, `Screenshot paths in the ${locale} README`)
    const context = await browser.newContext({ colorScheme: 'light', reducedMotion: 'reduce', deviceScaleFactor: 1 })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    for (const [index, scene] of capture.entries()) {
      await page.setViewportSize({ width: 1440, height: scene.height })
      await page.goto(origin + '#' + scene.route)
      if (locale === 'zh-CN' && index === 0) {
        await page.getByRole('button', { name: '简体中文', exact: true }).click()
      }
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(scene.titles[languageIndex])
      await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
      await scene.prepare?.(page)
      if (scene.route === 'vector-search') {
        await page.locator('.guess-choices button').first().click()
        await expect(page.locator('.guess-reason')).toBeVisible()
      }
      if (scene.step) {
        const progress = page.getByRole('slider', { name: locale === 'en' ? 'Playback position' : '动画进度' })
        await progress.fill(String(scene.step))
        await expect(progress).toHaveValue(String(scene.step))
      }
      if (scene.frameTitles) await expect(page.getByRole('heading', { name: scene.frameTitles[languageIndex] })).toBeVisible()
      if (locale === 'en') await expect(page.locator('main')).not.toContainText(/\p{Script=Han}/u)
      await page.evaluate(async () => {
        await document.fonts.ready
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        window.scrollTo(0, 0)
      })
      if (scene.step) {
        // Fit the whole experiment, including the translated opening and the playback bar.
        const bottom = await page.locator('.playback').evaluate(bar => bar.getBoundingClientRect().bottom)
        await page.setViewportSize({ width: 1440, height: Math.ceil(bottom) + 14 })
      }
      await page.mouse.move(0, 0)
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 90 })
      images.push({ path: pathFor(scene), bytes: Buffer.from(data, 'base64') })
      console.log(`${locale} · ${scene.route}${scene.step ? " · frame " + scene.step : ""} · ${scene.titles[languageIndex]}`)
    }
    await context.close()
  }
  for (const image of images) {
    await mkdir(dirname(image.path), { recursive: true })
    await writeFile(image.path, image.bytes)
  }
} finally {
  await browser?.close()
  await server.close()
}
