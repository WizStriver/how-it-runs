import { expect, test } from '@playwright/test'

test('labels leave room for nearby words and tick marks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 375, 1280]) {
    await page.setViewportSize({ width, height: 720 })
    await page.goto('/#concept/encoder-initialization')
    await page.locator('.paper-control select').selectOption('1')
    const labels = page.locator('.enc-init-pin text')
    await expect(labels).toHaveCount(3)
    const words = await labels.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
    for (const [i, a] of words.entries()) for (const b of words.slice(i + 1)) {
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true)
    }

    await page.goto('/#vector-search')
    await page.locator('.playback .range').press('End')
    await expect(page.locator('.frame-detail')).toContainText('Berry Natural')
    const collisions = await page.locator('.plot').evaluate(el => {
      const ticks = [...el.querySelectorAll('text')].filter(t => /^\d+$/.test(t.textContent || ''))
      return [...el.querySelectorAll('.point-label rect')].filter(rect => {
        const a = rect.getBoundingClientRect()
        return ticks.some(t => {
          const b = t.getBoundingClientRect()
          return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom
        })
      }).length
    })
    expect(collisions).toBe(0)
  }
})

test('switching languages preserves a custom query and translates its matches', async ({ page }) => {
  await page.goto('/#vector-search')
  await page.locator('.language-switch').click()
  await page.getByRole('button', { name: '实验参数' }).click()
  const query = '黑巧、莓果、花香，加一点烟熏'
  await page.getByLabel('自定义文本').fill(query)
  await page.getByRole('button', { name: '运行此查询' }).click()
  await page.getByRole('button', { name: '当前步骤' }).click()
  await page.locator('.language-switch').click()
  await expect(page.locator('.input-quote')).toContainText(query)
  await expect(page.locator('.inspector-body .frontier')).toContainText('Recognized terms')
  await expect(page.locator('.inspector-body .frontier')).not.toContainText(/\p{Script=Han}/u)
  await page.locator('.playback .range').fill('6')
  await expect(page.locator('.inspector-body .formula')).toContainText('5.75')
})

test('each shortlisted cup can be measured from the query', async ({ page }) => {
  await page.goto('/#concept/vec-exact-vs-graph')
  await page.locator('.v-proof button').filter({ hasText: /^K$/ }).click()
  await expect(page.locator('.v-proof')).toContainText('Q [8.67, 2] → K [8, 3.5]')
  await expect(page.locator('.v-proof')).toContainText('≈ 1.64')
  await page.locator('.v-proof button').filter({ hasText: /^D$/ }).click()
  await expect(page.locator('.v-proof')).toContainText('Q [8.67, 2] → D [9.5, 2.5]')
  await expect(page.locator('.v-proof')).toContainText('≈ 0.97')
})
