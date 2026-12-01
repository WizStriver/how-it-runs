import { expect, test } from '@playwright/test'
import { courseEntries, routeFor } from '../src/lessons/nielsen/catalog'

for (let chapter = 1; chapter <= 7; chapter++) {
  test(
    'book chapter ' + chapter + ' renders every step in both languages',
    async ({ page }) => {
      test.setTimeout(90000)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      for (const u of courseEntries.filter((u) => u.chapter === chapter)) {
        await page.goto('/#' + routeFor(u.slug))
        for (const lang of [0, 1]) {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            u.title[lang],
          )
          const steps = page.locator('.nn-steps button')
          expect(await steps.count()).toBeGreaterThanOrEqual(4)
          for (let i = 0; i < (await steps.count()); i++) {
            await steps.nth(i).click()
            await expect(steps.nth(i)).toHaveAttribute('aria-current', 'step')
            await expect(page.locator('.nn-inspector h2')).toHaveText(
              (await steps.nth(i).innerText()).slice(2).trim(),
            )
            await expect(page.locator('.nn-formula')).not.toBeEmpty()
            await expect(page.locator('.nn-plot')).not.toContainText(
              /\bNaN\b|undefined/,
            )
          }
          await page.locator('.language-switch').click()
          await expect(page.locator('.playback input')).toHaveValue(
            String(await steps.count()),
          )
        }
      }
      expect(errors).toEqual([])
    },
  )
}

test('book catalog, source practice, reversible controls and mobile chapter jump work together', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Lesson catalog' }).click()
  const book = page.locator('[data-series=nielsen]')
  await book.locator('summary').first().click()
  await book.locator('a').first().click()
  await page.getByRole('slider', { name: 'Bias b' }).focus()
  await page.keyboard.press('End')
  await expect(page.locator('.nn-formula')).toContainText('+ 5 = 1')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByLabel('Playback position')).toHaveValue('2')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.locator('.language-switch').click()
  await expect(page.getByRole('slider', { name: '偏置 b' })).toHaveValue('5')
  await page.getByText('动手做一道书中练习', { exact: false }).click()
  await expect(page.locator('.nn-reading-notes code').first()).toHaveText(
    'chap1.html#exercises_191892',
  )
  await page.locator('.nn-jump select').selectOption('convolution')
  await page.getByRole('button', { name: '扫描全部 16 个窗口' }).click()
  await expect(page.locator('.nn-knob input')).not.toHaveValue('0')
  await page.getByRole('button', { name: '暂停参数动画' }).click()
  await page.locator('.nn-knob input').press('End')
  await expect(page.locator('.nn-formula')).toContainText('(3,3)')
  await expect(page.locator('.nn-matrix .active')).toHaveCount(9)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  await page.getByRole('link', { name: /下一篇实验/ }).click()
  await expect(page).toHaveURL(/#nielsen-train-convnet$/)
  await page.goBack()
  await expect(page).toHaveURL(/#nielsen-convolution$/)
})

test('backprop arrows, tabular decimals and focused curve values remain legible on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#nielsen-ch2-bp-equations')
  await page.locator('.nn-steps button').nth(1).click()
  const arrows = page.locator('.nn-network line[marker-end]')
  expect(await arrows.count()).toBe(2)
  for (const edge of await arrows.all()) {
    expect(Number(await edge.getAttribute('x1'))).toBeGreaterThan(
      Number(await edge.getAttribute('x2')),
    )
  }
  await page.locator('.nn-steps button').nth(2).click()
  const cells = page.locator('.nn-table td.nn-number')
  expect(await cells.count()).toBeGreaterThan(0)
  await expect(cells.first()).toHaveCSS('white-space', 'nowrap')
  await page.goto('/#nielsen-ch5-vanishing-exploding')
  await page.locator('.nn-steps button').last().click()
  await expect(page.locator('.nn-readout span').first()).toContainText('=')
  await expect(page.locator('.nn-readout span').nth(1)).toContainText('·')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  )
})
