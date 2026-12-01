import { expect, test } from '@playwright/test'

test('English covers every frame, the catalog, the inspector and custom queries', async ({
  page,
}) => {
  await page.goto('/#vector-search')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle(
    /How does a vector database find similar items/,
  )
  await page.getByRole('button', { name: 'Lesson catalog' }).click()
  await expect(page.getByRole('dialog')).not.toContainText(/\p{Script=Han}/u)
  await page.keyboard.press('Escape')
  const slider = page.getByLabel('Playback position')
  const length = Number(await slider.getAttribute('max'))
  await slider.focus()
  for (let position = 1; position <= length; position++) {
    await expect(slider).toHaveValue(String(position))
    await expect(page.locator('main')).not.toContainText(/\p{Script=Han}/u)
    await expect(page.locator('svg.plot')).not.toHaveAttribute(
      'aria-label',
      /\p{Script=Han}/u,
    )
    if (position < length) await slider.press('ArrowRight')
  }
  await expect(page.locator('.experiment h3')).toHaveText('Graph recall: 2 / 3')
  await page.getByRole('button', { name: 'Adjust search budget' }).click()
  await page.getByLabel('Graph search budget').press('ArrowRight')
  await expect(page.locator('.budget-summary')).toContainText('Recall: 3 / 3')
  await page.getByLabel('Custom text').fill('water')
  await page.getByRole('button', { name: 'Run query' }).click()
  await expect(page.getByRole('alert')).toContainText('No flavor terms matched')
  await page.getByLabel('Custom text').fill('apple and honey')
  await page.getByRole('button', { name: 'Run query' }).click()
  await page.getByLabel('Restart').click()
  await expect(page.locator('.input-quote')).toHaveText('“apple and honey”')
  await page.getByLabel('Next step').click()
  await expect(page.locator('.tokens')).toContainText(/apple/i)
  await expect(page.locator('main')).not.toContainText(/\p{Script=Han}/u)
})

test('switching language preserves the current experiment and remembers the preference', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/#vector-search')
  await page
    .getByRole('button', { name: 'Compare results', exact: true })
    .click()
  await page.getByRole('button', { name: 'Adjust search budget' }).click()
  await page.getByLabel('Graph search budget').press('ArrowRight')
  await page.getByLabel('Playback speed').selectOption('2')
  await page.getByLabel('Custom text').fill('apple with tea')
  const position = await page.getByLabel('Playback position').inputValue()
  await page
    .getByRole('button', { name: '简体中文', exact: true })
    .press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.getByLabel('动画进度')).toHaveValue(position)
  await expect(page.getByLabel('图搜索预算')).toHaveValue('9')
  await expect(page.getByLabel('自定义文本')).toHaveValue('apple with tea')
  await expect(page.getByLabel('播放速度')).toHaveValue('2')
  await expect(page.locator('.budget-summary')).toContainText('本次命中 3 / 3')
  await expect(page).toHaveURL(/#vector-search$/)
  await page.getByRole('button', { name: '运行此查询' }).click()
  await page.getByRole('button', { name: '回到开头' }).click()
  await expect(page.locator('.input-quote')).toHaveText('“apple with tea”')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await expect(page.locator('.input-quote')).toHaveText('“apple with tea”')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  )
  await page.getByRole('button', { name: '简体中文', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '向量数据库怎样找到相似内容？',
  )
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.goto('/#missing')
  await expect(
    page.getByRole('heading', { name: '没有找到这个实验' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Lesson not found' }),
  ).toBeVisible()
})
