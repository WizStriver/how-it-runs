import { expect, test } from '@playwright/test'
import { encoderNode } from '../src/knowledge/encoder'
import { getConcept } from '../src/knowledge/catalog'
import {
  buildExperiment,
  defaultBudget,
} from '../src/lessons/vector/lessonData'
import { liveVectorQuestions } from '../src/knowledge/vector'

test('a custom coffee query survives a nested encoder experiment, language change and refresh', async ({
  page,
}) => {
  await page.goto('/#vector-search')
  await page.getByRole('button', { name: 'Parameters', exact: true }).click()
  const query = 'apple and honey'
  await page.getByLabel('Custom text').fill(query)
  await page.getByRole('button', { name: 'Run query' }).click()
  const coffee = buildExperiment(query, defaultBudget, 'en')
  const parent = liveVectorQuestions(coffee, coffee.frames[0]).find(
    (q) => q.id === encoderNode.id,
  )!
  const panel = page.locator('.knowledge-links')
  await panel.getByRole('button', { name: parent.ask[0] }).click()
  await panel.getByLabel(encoderNode.control[0]).selectOption('2')
  await panel.locator('.paper-film button').last().click()
  await expect(panel.locator('.paper-readings')).toContainText('0.625')
  const step = await panel.getByLabel('Playback position').inputValue()
  const dot = encoderNode.needs.find((e) => e.id === 'dot')!
  await panel.getByRole('button', { name: dot.ask[0] }).click()
  await page.getByRole('button', { name: '简体中文', exact: true }).click()
  await page.reload()
  const child = (await getConcept('dot'))!
  const run = child.run(dot.choiceFor?.(2) ?? 0)
  await panel
    .getByRole('button', { name: run.answers[run.correct][1], exact: true })
    .click()
  await panel.getByRole('button', { name: /带着结果返回/ }).click()
  await expect(panel.getByLabel(encoderNode.control[1])).toHaveValue('2')
  await expect(panel.getByLabel('动画进度')).toHaveValue(step)
  await expect(panel.locator('.paper-receipt')).toContainText('0.625')
  const ranking = encoderNode.run(2)
  const answers = panel
    .getByRole('region', { name: '知识点验算' })
    .locator('.paper-answers button')
  await answers.nth((ranking.correct + 1) % ranking.answers.length).click()
  await expect(panel.getByRole('button', { name: /带着结果返回/ })).toHaveCount(
    0,
  )
  await answers.nth(ranking.correct).click()
  await panel.getByRole('button', { name: /带着结果返回/ }).click()
  const receipt = panel.getByRole('region', { name: '回到原实验作答' })
  await expect(receipt).toContainText(parent.check.question[1])
  const choices = receipt.locator('.knowledge-options button')
  await choices
    .nth((parent.check.correct + 1) % parent.check.answers.length)
    .click()
  await expect(receipt).toContainText(/重新判断/)
  await choices.nth(parent.check.correct).click()
  await expect(receipt).toContainText(parent.check.reason[1])
  await expect(page).toHaveURL(/#vector-search$/)
})

test('stored identifiers agree in the plot and readings, and recall names follow the language', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('/#concept/encoder-to-index')
  const brand = page.locator('.brand span')
  expect(
    await brand.evaluate(
      (el) =>
        el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    ),
  ).toBeLessThan(1.1)
  for (const choice of ['0', '1', '2']) {
    await page.getByLabel(encoderNode.control[0]).selectOption(choice)
    await page.locator('.paper-film button').nth(3).click()
    const legend = page.locator('.encoder-legend li')
    const rows = page.locator('.paper-readings dt')
    for (const [index, word] of ['cocoa', 'berry', 'cocoa berry'].entries()) {
      const id = 'D' + (index + 1)
      await expect(legend.nth(index + 1).locator('.encoder-symbol')).toHaveText(
        id,
      )
      await expect(legend.nth(index + 1).locator('b')).toHaveText(word)
      await expect(rows.nth(index)).toContainText(id + ' · ' + word + ' ·')
    }
  }
  await page.goto('/#concept/vec-ann-recall')
  await page.getByRole('button', { name: '简体中文', exact: true }).click()
  const budget = page.locator('.paper-control select')
  await budget.selectOption('0')
  await page.locator('.paper-film button').last().click()
  const missed = page
    .locator('.paper-readings div')
    .filter({ has: page.getByText('漏召回', { exact: true }) })
    .locator('dd')
  await expect(missed).toHaveText(/[\u3400-\u9fff]/)
  await budget.selectOption('2')
  await page.locator('.paper-film button').last().click()
  await expect(missed).toHaveText('0')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
})
