import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('how-it-runs.locale', 'zh-CN'),
  )
})

test('reversible playback, comparison and changing inputs', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '向量数据库',
  )
  const step = page.locator('.plot-caption strong')
  await expect(step).toHaveText('从一句话开始')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(step).toHaveText('识别风味词「柑橘」')
  await page.getByRole('button', { name: '上一步' }).click()
  await expect(step).toHaveText('从一句话开始')
  await page.getByLabel('播放速度').selectOption('2')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await expect(step).toContainText('识别风味词')
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  const paused = await page.getByLabel('动画进度').inputValue()
  await page.waitForTimeout(1400)
  expect(await page.getByLabel('动画进度').inputValue()).toBe(paused)
  await page.getByRole('button', { name: '查看结果对照' }).click()
  await expect(
    page.getByRole('heading', { name: '图索引命中 2 / 3' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '调整搜索预算' }).click()
  const budget = page.getByRole('slider', { name: /图搜索预算/ })
  await budget.focus()
  await budget.press('End')
  await expect(
    page.getByRole('heading', { name: '图索引命中 3 / 3' }),
  ).toBeVisible()
  await budget.press('Home')
  await expect(step).toHaveText('核对真正的近邻')
  await page.getByLabel('自定义文本').fill('白开水')
  await page.getByRole('button', { name: '运行此查询' }).click()
  await expect(page.getByRole('alert')).toContainText('没有匹配')
  await page.getByLabel('自定义文本').fill('苹果和茶感')
  await page.getByRole('button', { name: '运行此查询' }).click()
  await page.getByRole('button', { name: '回到开头' }).click()
  await expect(page.locator('.input-quote')).toContainText('苹果和茶感')
  await page.getByRole('button', { name: '实验目录' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  expect(errors).toEqual([])
})

test('mobile chapters, keyboard and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#vector-search')
  await page.getByRole('button', { name: '展开或收起章节' }).click()
  await page.getByRole('button', { name: /04 图索引检索/ }).click()
  await expect(page.locator('.plot-caption strong')).toContainText('从入口')
  const progress = page.getByLabel('动画进度')
  await progress.focus()
  const previous = Number(await progress.inputValue())
  await progress.press('ArrowRight')
  expect(Number(await progress.inputValue())).toBe(previous + 1)
  await expect(page.getByRole('img', { name: /二维风味空间/ })).toBeVisible()
  await page.locator('.corpus summary').click()
  await expect(page.getByRole('cell', { name: '柑橘手冲' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  )
})

test('a failed lesson download can be retried without losing its route', async ({
  page,
}) => {
  const lessonChunk = '**/assets/Lesson-*.js'
  await page.route(lessonChunk, (route) => route.abort())
  await page.goto('/#vector-search')
  await expect(page.getByRole('alert')).toContainText('实验载入失败')
  await page.unroute(lessonChunk)
  await page.getByRole('button', { name: '重新载入' }).click()
  await expect(
    page.getByRole('button', { name: '播放', exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL(/#vector-search$/)
})

test('mobile stop and comparison show the missed record, remaining queue and next hop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: '查看结果对照' }).click()
  await expect(page.locator('.point-label.miss text')).toHaveText('莓果日晒')
  await expect(page.locator('.frame-detail')).toContainText(
    '从「柑橘手冲」走到「莓果日晒」',
  )
  await page.getByRole('button', { name: '上一步' }).click()
  await expect(page.locator('.plot-caption strong')).toHaveText('停止探索')
  await expect(page.locator('svg .queued-node')).toHaveCount(6)
  await expect(page.locator('svg .next-hop')).toHaveCount(1)
  await page.getByRole('button', { name: '实验参数' }).click()
  const slider = page.getByLabel('图搜索预算')
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(page.locator('.plot-caption strong')).toHaveText('停止探索')
  await expect(page.locator('.budget-summary')).toContainText('本次命中 3 / 3')
  await slider.press('ArrowLeft')
  await page
    .getByLabel('示例查询')
    .selectOption({ label: '喜欢黑巧、烟熏和可可风味' })
  await page.getByRole('button', { name: '查看当前步骤' }).click()
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.locator('.point-label.miss text')).toHaveText('深焙浓缩')
  expect(
    (await page.getByLabel('动画进度').boundingBox())!.width,
  ).toBeGreaterThan(200)
})
