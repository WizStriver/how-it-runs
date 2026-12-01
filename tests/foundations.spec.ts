import { expect, test } from '@playwright/test'
import { outline, routeFor } from '../src/lessons/foundations/catalog'

for (const unit of outline) {
  test(
    'prerequisite · ' + unit.slug + ' renders every step in both languages',
    async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width: 320, height: 800 })
      await page.goto('/#' + routeFor(unit.slug))
      const steps = page.locator('.nn-steps button')
      for (const lang of [0, 1]) {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
          unit.title[lang],
        )
        expect(await steps.count()).toBeGreaterThanOrEqual(4)
        for (const [i, step] of (await steps.all()).entries()) {
          await step.click()
          await expect(step).toHaveAttribute('aria-current', 'step')
          await expect(page.locator('.nn-stage-cap strong')).toHaveText(
            (await step.innerText()).slice(2).trim(),
          )
          await expect(page.locator('.nn-formula')).not.toBeEmpty()
          await expect(page.locator('.playback input')).toHaveValue(
            String(i + 1),
          )
          await expect(page.locator('.nn-work')).not.toContainText(
            /\bNaN\b|undefined|Infinity/,
          )
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBe(320)
        }
        await page.locator('.language-switch').click()
        await expect(steps.last()).toHaveAttribute('aria-current', 'step')
      }
      expect(errors).toEqual([])
    },
  )
}

test('a first-time reader can enter from the existing series, reproduce counts and change language in place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#transformer-tokens')
  await page.locator('.tf-prerequisite a').click()
  await expect(page).toHaveURL(/#before-transformer-examples$/)
  await expect(page.locator('.fd-corpus li')).toHaveCount(4)
  await page.locator('.nn-steps button').nth(2).click()
  await expect(page.locator('.nn-formula')).toContainText('3 / 4 ≈ 75%')
  const slider = page.locator('.nn-knob input')
  await slider.press('ArrowRight')
  await slider.press('ArrowRight')
  await expect(page.locator('.nn-formula')).toContainText('3 / 6 ≈ 50%')
  await page.locator('.language-switch').click()
  await expect(slider).toHaveValue('2')
  await expect(page.locator('.playback input')).toHaveValue('3')
  await expect(page.locator('.nn-formula')).toContainText('3 / 6 ≈ 50%')
  await page.locator('.nn-knob select').selectOption('2')
  await expect(page.locator('.nn-formula')).toContainText('0 / 0 没有定义')
  await page.locator('.nn-steps button').last().click()
  await expect(page.locator('.nn-formula')).toContainText('≈ 0.5')
  await page.locator('.nn-jump select').selectOption('coordinates')
  await expect(page.locator('.playback input')).toHaveValue('1')
  await page.locator('.nn-pager a').last().click()
  await expect(page).toHaveURL(/#before-transformer-network$/)
  await page.locator('.nn-steps button').nth(2).click()
  await expect(page.locator('.nn-network')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/#before-transformer-coordinates$/)
})

test('catalog, remedial feedback and reading checks lead back into the existing series', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Lesson catalog' }).click()
  const group = page.locator('[data-series=foundations]')
  await group.locator('summary').click()
  await expect(group.locator('a')).toHaveCount(7)
  await group.locator('a').last().click()
  await expect(page).toHaveURL(/#before-transformer-alignment$/)
  const questions = page.locator('.fd-check fieldset')
  await expect(questions).toHaveCount(4)
  await questions.first().getByRole('button').first().click()
  await expect(questions.first().getByRole('link')).toHaveAttribute(
    'href',
    '#before-transformer-coordinates',
  )
  await expect(page.locator('.fd-progress')).toContainText('0 / 4')
  for (const [i, answer] of [1, 2, 0, 1].entries()) {
    const choice = questions.nth(i).getByRole('button').nth(answer)
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    await expect(questions.nth(i).getByRole('status')).toContainText('Correct.')
  }
  await page.locator('.language-switch').click()
  await expect(page.locator('.fd-progress')).toHaveText('已答对 4 / 4')
  await page.locator('.fd-check summary').click()
  await expect(page.locator('.fd-check details')).toContainText('测试集')
  await page.locator('.nn-pager a').last().click()
  await expect(page).toHaveURL(/#transformer-tokens$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    '一句话怎样进入模型',
  )
})

test('the same training example changes a shared weight or one embedding row in separate runs', async ({
  page,
}) => {
  await page.goto('/#before-transformer-learning')
  const steps = page.locator('.nn-steps')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(page.locator('.playback input')).toHaveValue('2')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await steps.getByRole('button', { name: /updated weight on kitten/ }).click()
  const kitten = page.locator('.nn-table tbody tr').last().locator('td')
  expect(await kitten.nth(1).innerText()).not.toBe(
    await kitten.nth(2).innerText(),
  )
  await page.getByRole('slider', { name: 'Step size' }).press('Home')
  expect(await kitten.nth(1).innerText()).toBe(await kitten.nth(2).innerText())
  await page.getByRole('slider', { name: 'Step size' }).press('ArrowRight')
  await steps.getByRole('button', { name: /learn its own coordinates/ }).click()
  const rows = page.locator('.nn-table tbody tr')
  for (const i of [0, 1, 2]) {
    const cells = rows.nth(i).locator('td')
    const changed =
      (await cells.nth(1).innerText()) !== (await cells.nth(2).innerText())
    expect(changed).toBe(i === 0)
  }
})

test('a reader can follow one source word at a time in both recurrent traces', async ({
  page,
}) => {
  for (const [unit, frame] of [
    ['recurrent', 1],
    ['translation', 0],
  ] as const) {
    await page.goto('/#' + routeFor(unit))
    await page.locator('.nn-steps button').nth(frame).click()
    const states = page.locator('.fd-sequence button')
    await expect(states.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.nn-readout span').first()).toContainText('= 0')
    await states.nth(1).click()
    await expect(states.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.nn-readout span').first()).toContainText('= 1')
    await page.locator('.language-switch').click()
    await expect(states.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await states.last().click()
    await expect(page.locator('.nn-readout span').first()).toContainText(
      '= ' + String((await states.count()) - 1),
    )
  }
})

test('the early translation alignment labels both axes and distinguishes peak share from total participation', async ({
  page,
}) => {
  await page.goto('/#before-transformer-alignment')
  await page.locator('.nn-steps button').last().click()
  const matrix = page.locator('.nn-matrix')
  await expect(matrix.getByRole('columnheader')).toHaveText([
    'le',
    'chat',
    'noir',
  ])
  await expect(matrix.getByRole('rowheader')).toHaveText([
    'the',
    'black',
    'cat',
  ])
  const black = matrix.getByRole('row', { name: /black/ })
  expect(Number(await black.locator('td.active').innerText())).toBeGreaterThan(
    0.5,
  )
  expect(Number(await black.locator('td').first().innerText())).toBeGreaterThan(
    0,
  )
  await expect(page.locator('.nn-reading')).toContainText('largest share')
})
