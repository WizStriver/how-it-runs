import { expect, test } from '@playwright/test'
import { lessonLooks as vector } from '../src/content/vector/firstLook'
import { lessonLooks as language } from '../src/content/language/firstLook'
import { lessonLooks as reading } from '../src/content/reading/firstLook'
import { lessonLooks as book } from '../src/content/nielsen/firstLook'
import { firstLooks as paper } from '../src/content/paper/firstLook'
import { firstLooks as concepts } from '../src/content/vector/firstLook'

const release = encodeURIComponent(process.env.GITHUB_SHA || 'local')
const url = (route: string) => './?release=' + release + '#' + route

test('a first guess gives a reason and keeps the experiment at the same step', { tag: '@published' }, async ({ page }) => {
  await page.goto(url('vector-search'))
  const guess = page.locator('.first-guess')
  const cup = page.locator('.cup-example')
  const progress = page.getByLabel('Playback position')
  const item = vector['vector-search']
  await expect(guess).toContainText(item.prompt[0])
  await expect(cup).toContainText('Citrus Drip → [8, 1.5]')
  await cup.getByRole('combobox').selectOption('C')
  await expect(cup).toContainText('Dark Espresso → [0.5, 9.5]')
  await expect(page.locator('.point-label.active')).toContainText('Dark Espresso')
  const buttons = guess.getByRole('button')
  await buttons.nth(1).click()
  await expect(guess.locator('.guess-reason')).toContainText(item.why[0])
  await expect(progress).toHaveValue('1')
  await page.locator('.language-switch').click()
  await expect(guess.locator('.guess-reason')).toContainText(item.why[1])
  await expect(cup).toContainText('深焙浓缩 → [0.5, 9.5]')
  await page.locator('.theme-toggle').click()
  await buttons.first().press('Enter')
  await expect(guess).toContainText('猜对了')
  await page.getByRole('button', { name: '下一步', exact: true }).click()
  await expect(page.locator('.plot-caption strong')).toContainText('柑橘')
})

test('all five course readers accept a prediction in both languages on a narrow screen', { tag: '@published' }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  for (const [route, item] of [
    ['before-transformer-examples', language['before-transformer-examples']],
    ['transformer-attention', language['transformer-attention']],
    ['transformer-reading-path', reading['transformer-reading-path']],
    ['transformer-paper', paper.translation],
    ['nielsen-approximation', book['nielsen-approximation']],
    ['concept/vec-embed-learn', concepts['vec-embed-learn']],
  ] as const) {
    await page.goto(url(route))
    const card = page.locator('.first-guess').first()
    await expect(card).toContainText(item.prompt[0])
    await card.getByRole('button').nth(item.correct).click()
    await expect(card).toContainText(item.why[0])
    await page.locator('.language-switch').click()
    await expect(card).toContainText(item.why[1])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await page.locator('.language-switch').click()
  }
})

test('revisit the evidence for the current input after a wrong answer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto(url('concept/vec-embed-learn'))
  await expect(page.locator('.v-map')).toBeVisible()
  await page.locator('.paper-control select').selectOption('2')
  await page.locator('.paper-answers button').first().click()
  await page.locator('.paper-review-step').click()
  const step = page.locator('.paper-film button[aria-current=step]')
  await expect(step).toHaveText('2')
  await expect(step).toBeInViewport()
  await expect(page.locator('.paper-control select')).toHaveValue('2')
  await expect(page.locator('.v-map figcaption b')).toContainText('[4.63, 5.38]')
})
