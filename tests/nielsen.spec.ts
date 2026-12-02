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

test('interactive 3x5 pixel probe links 1D index, compares clean vs flipped outputs, preserves Step 4 reveal, and suspends sweep when catalog opens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#nielsen-digits')

  const pixelGrid = page.locator('.nn-pixel-grid')
  const pixels = page.locator('.nn-pixel')
  const vecCells = page.locator('.nn-vec-cell')
  const resetBtn = page.locator('.nn-digit-reset')
  const flipSlider = page.getByRole('slider', { name: /Flip pixel|翻转的像素/ })

  await expect(pixelGrid).toBeVisible()
  await expect(pixels).toHaveCount(15)
  await expect(vecCells).toHaveCount(15)
  await expect(resetBtn).toBeDisabled()
  await expect(page.locator('.nn-digit-table tbody tr')).toHaveCount(3)
  await expect(page.locator('.nn-plot')).not.toContainText(
    /training loss|mean squared cost|训练损失/i,
  )

  const firstBox = await pixels.first().boundingBox()
  expect(firstBox).not.toBeNull()
  expect(firstBox!.y).toBeGreaterThanOrEqual(0)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(390)

  // Click pixel #5 -> flipped state, 1D highlight, slider sync, and Clean vs Now table update
  await page.locator('.nn-pixel[data-pixel="5"]').click()
  await expect(page.locator('.nn-pixel[data-pixel="5"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.nn-pixel[data-pixel="5"]')).toHaveAttribute(
    'data-flipped',
    'true',
  )
  await expect(page.locator('.nn-vec-cell[data-index="5"]')).toHaveAttribute(
    'data-flipped',
    'true',
  )
  await expect(flipSlider).toHaveValue('5')
  await expect(resetBtn).toBeEnabled()
  await expect(page.locator('.nn-digit-status')).toContainText('Pixel #5')

  // Keyboard navigation across 3x5 grid & 1D pointed highlight sync
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.nn-pixel[data-pixel="6"]')).toBeFocused()
  await expect(page.locator('.nn-vec-cell[data-index="6"]')).toHaveAttribute(
    'data-pointed',
    'true',
  )
  await page.keyboard.press('Space')
  await expect(page.locator('.nn-pixel[data-pixel="5"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.locator('.nn-pixel[data-pixel="6"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(flipSlider).toHaveValue('6')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.nn-pixel[data-pixel="9"]')).toBeFocused()

  // Narrow 320px + Simplified Chinese retains selection and fits cleanly with 0 horizontal overflow
  await page.setViewportSize({ width: 320, height: 667 })
  await page.locator('.language-switch').click()
  await expect(page.locator('.nn-pixel[data-pixel="6"]')).toHaveAttribute(
    'data-flipped',
    'true',
  )
  await expect(page.locator('.nn-digit-status')).toContainText('翻转第 6 格')
  await expect(page.locator('.nn-digit-table')).toContainText('原图')
  await expect(page.locator('.nn-digit-table')).toContainText('改后')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(320)

  // Reset to clean
  await resetBtn.click()
  await expect(page.locator('.nn-pixel[data-pixel="6"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.getByRole('slider', { name: '翻转的像素（0 为原图）' })).toHaveValue(
    '0',
  )
  await expect(resetBtn).toBeDisabled()

  // Step 4 reveals training-loss sweep; opening site Catalog must suspend sweep and not auto-resume on close
  const epochSlider = page.getByRole('slider', { name: '训练轮数' })
  await page.locator('.nn-sweep').click()
  await expect(page.locator('.nn-sweep')).toHaveText('暂停参数动画')
  await expect(page.locator('.nn-steps button').nth(3)).toHaveAttribute(
    'aria-current',
    'step',
  )

  await page.locator('.catalog-trigger').click()
  await expect(page.locator('dialog.catalog')).toHaveAttribute('open', '')
  const epochWhenOpened = await epochSlider.inputValue()
  await page.waitForTimeout(550)
  await expect(epochSlider).toHaveValue(epochWhenOpened)

  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.catalog')).not.toHaveAttribute('open', '')
  await page.waitForTimeout(550)
  await expect(epochSlider).toHaveValue(epochWhenOpened)
  await expect(page.locator('.nn-sweep')).toHaveText('观看训练过程')
})
