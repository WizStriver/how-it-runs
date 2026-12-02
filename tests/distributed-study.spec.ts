import { expect, test } from '@playwright/test'

test('a paper question can borrow another pack, restore its deep link and apply the answer to the original input', async ({ page }) => {
  const parent = '#transformer-paper/attention-mask-probe'
  const child = parent + '/lang-shift'
  await page.goto('/' + parent)
  await page.getByRole('button', { name: 'Mask off' }).click()
  await page.getByRole('button', { name: 'dog', exact: true }).click()
  await page.locator('.paper-film button').nth(4).click()
  await page.getByRole('button', { name: /following word as its training label/ }).click()
  await expect(page).toHaveURL(new RegExp(child + '$'))
  await expect(page.locator('.paper-control select')).toHaveValue('1')
  await page.reload()
  await expect(page.getByRole('heading', { name: /Which word labels each prediction/ })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Mask off' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Playback position')).toHaveValue('5')
  await page.goForward()
  await page.locator('.paper-answers').getByRole('button', { name: 'cat', exact: true }).click()
  await page.getByRole('button', { name: /Return with this result/ }).click()
  await expect(page.locator('.paper-receipt')).toContainText('training label is “dog”')
  await expect(page.getByLabel('Playback position')).toHaveValue('5')
  await page.reload()
  await expect(page.locator('.paper-receipt')).toContainText('training label is “dog”')

  await page.goto('/' + child)
  await expect(page.locator('.paper-control select')).toHaveValue('1')
  await expect(page.locator('.paper-carried')).toContainText('following word as its training label')
})

test('standalone figures restore controls and proof from a different pack', async ({ page }) => {
  await page.goto('/#concept/attention-mask-probe?study=attention-mask-probe/lang-shift')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Which word labels/)
  await page.locator('.paper-answers').getByRole('button', { name: 'cat', exact: true }).click()
  await page.getByRole('button', { name: /Return with this result/ }).click()
  await expect(page.locator('.paper-receipt')).toContainText('training label is “cat”')
  await page.getByRole('button', { name: 'Mask off' }).click()
  await expect(page.locator('.paper-receipt')).toHaveCount(0)
  await page.goto('/#concept/norm-order')
  await expect(page.locator('.norm-figure')).toBeVisible()
})

test('a failed pack request can be retried after connectivity returns', async ({ page, context }) => {
  await page.goto('/#concept/book-mean')
  await expect(page.locator('.knowledge-title')).toBeVisible()
  await page.evaluate(() => { location.hash = '#transformer-paper/attention-mask-probe' })
  await page.getByRole('button', { name: 'Mask off' }).click()
  await page.getByRole('button', { name: 'dog', exact: true }).click()
  await page.locator('.paper-film button').nth(4).click()
  await context.setOffline(true)
  await page.getByRole('button', { name: /following word as its training label/ }).click()
  await expect(page.getByRole('alert')).toContainText('could not load')
  const failedUrl = page.url()
  const historyLength = await page.evaluate(() => history.length)
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Try loading again' }).click()
  await expect(page.locator('#paper-question')).toContainText('Which word labels')
  await expect(page).toHaveURL(failedUrl)
  expect(await page.evaluate(() => history.length)).toBe(historyLength)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Mask off' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'dog', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Playback position')).toHaveValue('5')
})

test('a late child download cannot replace the parent after browser Back', async ({ page }) => {
  await page.goto('/#transformer-paper/attention-mask-probe')
  await page.getByRole('button', { name: 'Mask off' }).click()
  let started!: () => void, release!: () => void
  const startedRequest = new Promise<void>(resolve => { started = resolve })
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/*', async request => {
    if (request.request().resourceType() === 'script') {
      started()
      await gate
    }
    await request.continue()
  })
  await page.getByRole('button', { name: /following word as its training label/ }).click()
  try {
    await startedRequest
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Mask off' })).toHaveAttribute('aria-pressed', 'true')
  } finally {
    release()
  }
  await page.waitForLoadState('networkidle')
  await expect(page.locator('#paper-question')).toContainText('tomorrow')
})
