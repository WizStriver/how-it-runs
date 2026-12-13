import { expect, test, type Page } from '@playwright/test'

const seek = (page: Page, frame: number) =>
  page.getByRole('slider', { name: 'Playback position' }).fill(String(frame))

const buttons = (page: Page) => page.locator('.lang-op-picks button')
const answer = (page: Page) => page.locator('.lang-op-line strong')
const readNumber = async (page: Page) => Number((await answer(page).innerText()).split('→ ')[1])

test('count the last vote, then change the denominator and remove every match', async ({ page }) => {
  await page.goto('/#before-transformer-examples')
  await page.locator('.nn-knob input').fill('2')
  await buttons(page).last().click()
  await expect(answer(page)).toHaveText('→ naps 3 + runs 3 = 6')
  await seek(page, 3)
  await expect(answer(page)).toContainText('3/6 ≈ 50%')
  await page.locator('.nn-knob select').selectOption('2')
  await expect(answer(page)).toContainText('Cannot divide by 0')
  await seek(page, 4)
  await expect(answer(page)).toContainText('1/2 ≈ 50%')
})

test('both coordinates of the last translation note use the same selected carry', async ({ page }) => {
  await page.goto('/#before-transformer-translation')
  await page.locator('.nn-knob select').first().selectOption('1')
  await page.locator('.nn-knob input').fill('0.8')
  await page.locator('.fd-sequence button').last().click()
  const expected = (x: number[]) => x.reduce((old, v) => Math.tanh(v + .8 * old), 0)
  expect(await readNumber(page)).toBeCloseTo(expected([-2, .55, .05]), 3)
  await buttons(page).first().press('ArrowRight')
  expect(await readNumber(page)).toBeCloseTo(expected([-.3, -.2, .9]), 3)
  await page.getByRole('button', { name: 'Next step', exact: true }).click()
  await page.getByRole('button', { name: 'Previous step', exact: true }).click()
  expect(await readNumber(page)).toBeCloseTo(expected([-2, .55, .05]), 3)
})

test('position hands, a different attention head and normalization can be recomputed', async ({ page }) => {
  await page.goto('/#transformer-embeddings')
  await seek(page, 2)
  await buttons(page).last().click()
  await expect(answer(page)).toHaveText('→ [0.3536, 0.3536]')
  await page.getByLabel('Include position signal').uncheck()
  await expect(answer(page)).toHaveText('→ [0, 0]')
  await page.goto('/#transformer-queries')
  await page.getByLabel('Example sentence').selectOption('the dog ran')
  await page.getByLabel('Attention head').selectOption('1')
  await buttons(page).last().click()
  // dog has row [-1.5, 1, 0, .5]. At position 1 its first two inputs are -1 and 1.
  await expect(answer(page)).toHaveText('→ V1 ≈ 6')
  await page.goto('/#transformer-block')
  await seek(page, 3)
  const row = JSON.parse((await answer(page).innerText()).replace('→ ', '')) as number[]
  const mean = row.reduce((a, b) => a + b, 0) / row.length
  const variance = row.reduce((a, b) => a + (b - mean) ** 2, 0) / row.length
  await buttons(page).last().click()
  expect(await readNumber(page)).toBeCloseTo((row[3] - mean) / Math.sqrt(variance + .00001), 3)
})

test('temperature uses all six visible scores to divide the votes', async ({ page }) => {
  await page.goto('/#transformer-generation')
  await page.getByLabel('Example sentence').selectOption('the dog sat')
  await seek(page, 2)
  await page.getByLabel('Temperature', { exact: true }).fill('1.75')
  const scores = JSON.parse(await page.locator('.lang-op-line code').innerText()) as number[]
  expect(scores.length).toBe(6)
  const votes = scores.map(s => Math.exp(s / 1.75))
  await buttons(page).last().click()
  const percent = Number((await answer(page).innerText()).split('≈ ')[1].replace('%', ''))
  expect(Math.abs(percent - 100 * votes[5] / votes.reduce((a, b) => a + b, 0))).toBeLessThan(.02)
})

test('paper reading reuses the previous memory without showing the next answer as an input', async ({ page }) => {
  await page.setViewportSize({width: 320, height: 780})
  await page.goto('/#transformer-reading-path')
  await page.getByLabel('Sentence pair').selectOption('1')
  const note = Math.tanh(1 + Math.tanh(-1) / 2)
  const first = Math.tanh(note / 2)
  await seek(page, 2)
  await buttons(page).last().click()
  expect(await readNumber(page)).toBeCloseTo(Math.tanh(first / 2 - 1), 3)
  await page.locator('.reading-stops button').nth(1).click()
  const shares = page.locator('.reading-votes span')
  const before = await shares.allTextContents()
  await seek(page, 3)
  await expect(page.locator('.reading-predict b')).toHaveText('EOS')
  expect(await shares.allTextContents()).not.toEqual(before)
  await page.locator('.reading-stops button').nth(2).click()
  await expect(page.locator('.reading-state')).toContainText('Query')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
