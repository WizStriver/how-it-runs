import { expect, test } from '@playwright/test'
import { getConcept } from '../src/knowledge/catalog'
import { readingQuestions } from '../src/lessons/reading/route'

test('a Nielsen reader can trace a longer translation, investigate alignment and return to the selected prefix', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/#nielsen-simple-rules')
  await page.getByRole('link', { name: /From this book to sequence models/ }).click()
  await page.getByLabel('Sentence pair').selectOption('2')
  await page.locator('.reading-stops button').nth(1).click()
  await page.getByRole('slider', { name: 'Playback position' }).fill('3')
  const q = readingQuestions(1, 2, 2).find((q) => q.id === 'bahdanau-credit')!
  await page.getByRole('button', { name: q.ask[0] }).click()
  const node = (await getConcept(q.id))!
  const panel = page.locator('.knowledge-links')
  await panel.getByLabel(node.control[0]).selectOption('2')
  await page.getByRole('button', { name: '简体中文', exact: true }).click()
  await page.reload()
  const run = node.run(2)
  await panel.getByRole('button', { name: run.answers[run.correct][1], exact: true }).click()
  await panel.getByRole('button', { name: /带着结果返回/ }).click()
  await expect(page.getByLabel('双语句对')).toHaveValue('2')
  await expect(page.getByRole('slider', { name: '动画进度' })).toHaveValue('3')
  const receipt = page.getByRole('region', { name: '回到原实验作答' })
  await receipt
    .getByRole('button', { name: q.check.answers[q.check.correct][1], exact: true })
    .click()
  await expect(receipt).toContainText(q.check.reason[1])
  await expect(page.locator('.reading-predict > b')).toHaveText('dorment')
  await expect(page.locator('.tf-crumb')).toContainText('从零理解 Transformer')
  await expect(page.locator('.tf-crumb')).toContainText('论文研读 · 第 9 篇，共 10 篇')
  await expect(page.locator('.reading-intro')).not.toContainText('读 Transformer 之前')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('combobox', { name: '选择系列篇目' }).selectOption('architectures')
  await expect(page).toHaveURL(/#transformer-architectures$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('a cold mask question selects the right paper and the normalization fork links to the published notebook', async ({
  page,
}) => {
  await page.goto('/#transformer-reading-path?study=attention-mask-probe')
  await expect(page.locator('.tf-crumb')).toContainText('Transformer, step by step')
  await expect(page.locator('.tf-crumb')).toContainText('Paper readings · Part 9 of 10')
  await expect(page.locator('.reading-intro')).not.toContainText('Before the Transformer')
  await expect(page.locator('.tf-outline a[href="#transformer-reading-path"]')).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.locator('.knowledge-title')).toHaveText(
    (await getConcept('attention-mask-probe'))!.title[0],
  )
  await expect(page.locator('.reading-stops button').nth(2)).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.reading-extra details summary').click()
  await page.getByRole('link', { name: /Compare the two computations/ }).click()
  await expect(page.locator('#paper-question')).toHaveText((await getConcept('norm-order'))!.title[0])
})
