import { test, expect, type Page } from '@playwright/test'

const short = (v:number) => String(Number(v.toFixed(4)))

async function paper(page: Page, id: string, step: number, choice = 0) {
  await page.goto('/#transformer-paper/' + id)
  if (choice) await page.locator('.paper-control select').selectOption(String(choice))
  await page.locator('.paper-film button').nth(step-1).click()
  return page.locator('.paper-trace-content .workings').first()
}

test('the calculation stays open while switching colors and following the second memory row', { tag: '@published' }, async ({page}) => {
  await page.setViewportSize({width:320,height:667})
  await page.goto('./?release=' + encodeURIComponent(process.env.GITHUB_SHA || 'local') + '#transformer-paper')
  await expect(page.locator('.journey-weights ol')).toContainText('identity matrices')
  await page.locator('.journey-track button').nth(1).click()
  const row=page.getByRole('button',{name:/^Memory 2/})
  await row.click()
  const lines = page.locator('.journey-weights ol')
  await expect(lines).toContainText('0.40 × 1')
  await page.getByRole('button',{name:'blue ink',exact:true}).click()
  await expect(lines).toContainText('0.40 × 0.70')
  await expect(row).toHaveAttribute('aria-pressed','true')
  await page.getByRole('button',{name:'One line at a time'}).click()
  await expect(lines.locator('li:visible')).toHaveCount(1)
  await page.getByRole('button',{name:'Next calculation'}).press('Enter')
  await expect(lines.locator('li:visible')).toHaveCount(2)
  await page.getByRole('button',{name:'Back one line'}).click()
  await expect(lines.locator('li:visible')).toHaveCount(1)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
})

test('attention shows the actual denominator, the value column and the mask effect', async ({page}) => {
  const panel = await paper(page,'self-attention',2,2)
  const votes = [0.4*.8 + 1.3*.4, .4*1.4 - 1.3*.2, .4*1.1 + 1.3*.6].map(x=>Math.exp(x/Math.SQRT2))
  const sum = votes[0]+votes[1]+votes[2]
  await expect(panel).toContainText(short(sum))
  await page.locator('.paper-film button').nth(2).click()
  await panel.getByRole('button',{name:/Box 2/}).click()
  await expect(panel).toContainText(short((votes[1]+.8*votes[2])/sum))

  await paper(page,'causal-attention',2)
  await expect(panel).toContainText('0%')
  const two = Math.exp(1.16/Math.SQRT2) + Math.exp(1.58/Math.SQRT2)
  await expect(panel).toContainText(short(two))
  await paper(page,'causal-attention',2,1)
  await expect(panel).toContainText(short(two+Math.exp(2.4/Math.SQRT2)))
})

test('inspect every FFN recipe and check the separate normalization orders', async ({page}) => {
  await page.setViewportSize({width:320,height:667})
  const panel = await paper(page,'ffn-postnorm',1,1)
  const results=panel.locator('.workings-result')
  const groups=panel.locator('.workings-pick')
  for (const [k,values] of [[.84,-.18,-.42,.88,-.58,.52],[.94,-.368,.536,.692]].entries()) {
    for (const [i,v] of values.entries()) {
      await groups.nth(k).locator('button').nth(i).click()
      await expect(results.nth(k)).toContainText(String(v))
    }
  }
  await page.locator('.paper-film button').nth(1).click()
  await expect(panel).toContainText(short((.94-.368+.536+.692)/4))
  await paper(page,'norm-order',2,2)
  await expect(panel).toContainText(short(2/3))
  await page.locator('.paper-film button').nth(2).click()
  await expect(panel).toContainText(short(2/3))
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
})

test('a dog target, an Adam reversal and a short translation recalculate all intermediate terms', async ({page}) => {
  const panel=await paper(page,'training',3,1)
  await expect(panel).toContainText(short(Math.exp(-.2)))
  await expect(panel).toContainText('45%')
  await paper(page,'adam',2,1)
  await expect(panel).toContainText(short(-1/19))
  await paper(page,'bleu',1,1)
  await panel.getByRole('button',{name:'Window length · 4'}).click()
  await expect(panel).toContainText('1 ÷ 1')
  await page.locator('.paper-film button').nth(1).click()
  await expect(panel).toContainText(short(Math.exp(-.25)))
  await expect(panel).toContainText('77.9')
})
