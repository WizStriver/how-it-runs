import { expect, test, type Page } from '@playwright/test'
import { outline, routeFor } from '../src/lessons/transformer/outline'

const nextStep = (page: Page) =>
  page.getByRole('button', { name: 'Next step', exact: true }).click()
const seek = (page: Page, index: number) =>
  page.locator('.tf-steps button').nth(index).click()

test('the catalog opens a complete bilingual series with reversible steps and working chapter links', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Lesson catalog' }).click()
  await page.locator('[data-series="transformer"] summary').click()
  const series = page.locator('[data-series="transformer"]')
  await expect(series.locator('a')).toHaveCount(outline.length + 2)
  await expect(series.locator('a[href="#transformer-reading-path"]')).toBeVisible()
  await expect(series.locator('a[href="#transformer-paper"]')).toBeVisible()
  await page.locator('[data-series="transformer"] a').first().click()
  await expect(page.locator('.tf-outline .tf-nav-section')).toHaveText([
    'Core lessons',
    'Paper readings',
  ])
  await expect(page.locator('.tf-outline a')).toHaveCount(outline.length + 2)
  await page.getByLabel('Example sentence').selectOption('the dog ran')
  for (const [i, chapter] of outline.entries()) {
    await expect(page).toHaveURL(new RegExp('#' + routeFor(chapter.slug) + '$'))
    await expect(page.locator('.tf-crumb')).toContainText(
      `Core lessons · Part ${i + 1} of ${outline.length + 2}`,
    )
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      chapter.title.en,
    )
    await expect(page.getByLabel('Example sentence')).toHaveValue('the dog ran')
    const steps = page.locator('.tf-steps button')
    for (let j = 0; j < (await steps.count()); j++) {
      await seek(page, j)
      await expect(page.getByLabel('Playback position')).toHaveValue(
        String(j + 1),
      )
      await expect(page.locator('main')).not.toContainText(
        /\p{Script=Han}|\bNaN\b|undefined/u,
      )
    }
    await page
      .getByRole('button', { name: 'Previous step', exact: true })
      .click()
    const before = await page.getByLabel('Playback position').inputValue()
    await page.getByRole('button', { name: '简体中文', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      chapter.title['zh-CN'],
    )
    await expect(page.getByLabel('动画进度')).toHaveValue(before)
    await expect(page.locator('.tf-outline .tf-nav-section')).toHaveText([
      '核心课程',
      '论文研读',
    ])
    await expect(page.locator('.tf-crumb')).toContainText(
      `核心课程 · 第 ${i + 1} 篇，共 ${outline.length + 2} 篇`,
    )
    await page.locator('.tf-checkpoint summary').click()
    await expect(page.locator('.tf-checkpoint details p')).toBeVisible()
    await page.getByRole('button', { name: 'English', exact: true }).click()
    if (i < outline.length - 1)
      await page.getByRole('link', { name: /Next lesson/ }).click()
  }
  await expect(
    page.locator('.tf-chapter-links a:last-child'),
  ).toHaveAttribute('href', '#transformer-reading-path')
  await page.goBack()
  await expect(page).toHaveURL(/#transformer-learning$/)
  expect(errors).toEqual([])
})

test('positions, the causal mask and value mixing expose the underlying arithmetic', async ({
  page,
}) => {
  await page.goto('/#transformer-queries')
  await page.getByLabel('Reading position').selectOption('2')
  await expect(page.locator('.tf-formula')).toContainText('≈ 2.25')
  await page.getByLabel('Attention head').selectOption('1')
  await expect(page.locator('.tf-formula')).toContainText('≈ -1.5')
  await page.goto('/#transformer-embeddings')
  await seek(page, 2)
  await page.getByLabel('Include position signal').uncheck()
  const input = await page.locator('.tf-vector.accent b').allTextContents()
  await page.getByLabel('Example sentence').selectOption('cat the sat')
  await page.getByLabel('Reading position').selectOption('0')
  expect(await page.locator('.tf-vector.accent b').allTextContents()).toEqual(
    input,
  )
  await page.goto('/#transformer-attention')
  await seek(page, 1)
  await expect(
    page.locator('.tf-map tbody tr').first().locator('td.masked'),
  ).toHaveCount(2)
  await nextStep(page)
  await page.getByRole('button', { name: 'Read from cat', exact: true }).click()
  await expect(page.locator('.tf-map tr.selected td').first()).toHaveText(
    '100%',
  )
  await page.getByLabel('Attention head').selectOption('1')
  await expect(page.locator('.tf-map tr.selected td').nth(1)).toHaveText('0%')
  await nextStep(page)
  await expect(page.locator('.tf-value-flow')).toHaveAttribute(
    'aria-label',
    /100%, 0%, 0%/,
  )
})

test('sampling changes the appended token and a zero learning rate leaves loss unchanged', async ({
  page,
}) => {
  await page.goto('/#transformer-generation')
  await seek(page, 2)
  await page.getByLabel('Decoding rule').selectOption('sample')
  await page.getByRole('slider', { name: 'Sampling draw' }).press('Home')
  await expect(page.locator('.tf-formula')).toContainText('→ the')
  await nextStep(page)
  await expect(page.locator('.tf-token.selected b')).toHaveText('the')
  await expect(page.locator('.tf-bars .tf-bar-row')).toHaveCount(6)
  await page.goto('/#transformer-learning')
  await seek(page, 3)
  const loss = page.locator('.tf-outcomes b').nth(1)
  const values = () => loss.innerText().then((s) => s.split(' → ').map(Number))
  const [before, after] = await values()
  expect(after).toBeLessThan(before)
  await page.getByRole('slider', { name: 'Learning rate' }).press('Home')
  const [same, again] = await values()
  expect(again).toBe(same)
})

test('mobile series selector, playback and architecture paths work with reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 750 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#transformer-tokens')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.getByLabel('Playback position')).toHaveValue('2')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Choose a series chapter' })
    .selectOption('architectures')
  await seek(page, 3)
  await page.getByLabel('Target reader').selectOption('0')
  const paths = page.locator('.tf-paths svg')
  await expect(paths.first()).toHaveAttribute('aria-label', '⟨start⟩ ← ⟨start⟩')
  await expect(paths.nth(1)).toHaveAttribute(
    'aria-label',
    '⟨start⟩ ← the, cat, sat',
  )
  await expect(page.locator('.tf-recap')).toContainText('→ home')
  await page.getByLabel('Example sentence').selectOption('cat the sat')
  await expect(page.locator('.tf-recap')).toContainText('→ sat')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  const mobileSelect = page.getByRole('combobox', {
    name: 'Choose a series chapter',
  })
  await expect(mobileSelect.locator('option')).toHaveCount(outline.length + 2)
  await mobileSelect.selectOption('reading-path')
  await expect(page).toHaveURL(/#transformer-reading-path$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
  await page
    .getByRole('combobox', { name: 'Choose a series chapter' })
    .selectOption('paper')
  await expect(page).toHaveURL(/#transformer-paper$/)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)
})
