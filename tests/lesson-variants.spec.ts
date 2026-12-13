import { expect, test } from '@playwright/test'

const url = './?release=' + encodeURIComponent(process.env.GITHUB_SHA || 'local') + '#'

test('the explanation follows the paper setting and the residual switch', { tag: '@published' }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto(url + 'concept/ablations')
  const setting = page.locator('.paper-control select')
  const second = page.locator('.paper-film button').nth(1)
  const explanation = page.locator('.paper-trace-content > [data-step-cue]')
  for (const terms of [
    ['One head', 'Each key', 'feed-forward', 'dropout', 'label smoothing', 'each position'],
    ['单头', '每个键', '前馈网络', '随机丢弃', '标签平滑', '每个位置'],
  ]) {
    for (const [i, text] of terms.entries()) {
      await setting.selectOption({ value: String(i) })
      await second.click()
      await expect(explanation).toContainText(text)
    }
    await page.locator('.language-switch').click()
  }
  await page.goto(url + 'concept/ffn-postnorm')
  await setting.selectOption({ value: '1' })
  await second.click()
  await expect(explanation).toContainText('0.94 alone')
  await expect(explanation).not.toContainText('after the addition')
  await expect(page.locator('.paper-readings')).toContainText('LayerNorm of FFN(x) alone')
  await page.locator('.language-switch').click()
  await expect(explanation).toContainText('关闭了残差')
  await expect(explanation).not.toContainText('先相加')
})

test('all four translation candidates include each of the seven products', async ({ page }) => {
  await page.goto(url + 'before-transformer-translation')
  await page.locator('.playback .range').fill('2')
  const decoder = page.locator('.fd-decoder')
  await expect(decoder).toContainText('s₀ = c')
  for (const index of [3, 5, 7, 9]) {
    await decoder.locator('.lang-op-picks button').nth(index).click()
    const line = await decoder.locator('.lang-op-line code').first().innerText()
    expect(line.split('×')).toHaveLength(8)
  }
  await page.goto(url + 'transformer-reading-path')
  await page.locator('.reading-stops button').nth(1).click()
  await expect(page.locator('.reading-directions')).toContainText('Read backward')
  await expect(page.locator('.reading-directions')).toContainText('0.5506')
})
