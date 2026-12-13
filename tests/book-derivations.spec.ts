import { expect, test } from '@playwright/test'

test('manual calculation retains earlier arithmetic, responds to changes and supports keyboard review', { tag: '@published' }, async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:320,height:770})
  await page.goto('./?release=' + encodeURIComponent(process.env.GITHUB_SHA || 'local') + '#nielsen-neurons')
  const calc=page.locator('.nn-calc')
  const first=calc.getByRole('button',{name:'One line at a time'})
  await first.press('Enter')
  await expect(calc.locator('li')).toHaveCount(1)
  await calc.getByRole('button',{name:'Next line'}).press('Enter')
  await expect(calc.locator('li')).toHaveCount(2)
  const bias=page.getByRole('slider',{name:'Bias b'})
  await bias.press('ArrowRight')
  await bias.press('ArrowRight')
  await expect(calc.locator('li').last()).toContainText('→ 0')
  await calc.getByRole('button',{name:'Previous calculation'}).click()
  await page.locator('.language-switch').click()
  await expect(calc.locator('li')).toHaveCount(1)
  await expect(calc.locator('li').first()).toContainText('4 − 2 × 1')
  await page.locator('.nn-steps button').last().click()
  await expect(page.locator('.nn-xor line')).toHaveCount(8)
  await expect(page.locator('.nn-plot')).toHaveCount(1)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
})

test('the new feedback numerator and denominator follow the audience and a missing sample', async ({page}) => {
  await page.goto('/#nielsen-feedback')
  await page.locator('.nn-steps button').nth(2).click()
  const calc=page.locator('.nn-calc')
  await expect(calc).toContainText('599 ÷ 700')
  await expect(calc).toContainText('85.6%')
  const sliders=page.locator('.nn-knob input')
  await sliders.first().press('End')
  await sliders.last().press('Home')
  await expect(calc).toContainText('No feedback')
  await expect(calc).not.toContainText('85.6%')
  await expect(calc).not.toContainText('÷ 0')
})

test('all six detectors and all three digit scores expose their own weights',async ({page})=>{
  await page.goto('/#nielsen-digits')
  const tabs=page.locator('.nn-steps button')
  const choose=page.locator('.nn-source select')
  const calc=page.locator('.nn-calc ol')
  for(const [frame,choices,arity] of [[1,6,15],[2,3,6]]){
    await tabs.nth(frame).click()
    await expect(choose.locator('option')).toHaveCount(choices)
    for(let i=0;i<choices;i++){
      await choose.selectOption(String(i))
      const pairs=page.locator('.nn-products > div')
      await expect(pairs).toHaveCount(arity)
      const sum=(await pairs.locator('b').allTextContents()).reduce((s,v) => s + Number(v),0)
      const displayed=Number((await calc.locator('li b').first().innerText()).replace('→ ',''))
      expect(sum).toBeCloseTo(displayed,3)
    }
  }
})

test('an independently selected filter weight gets the sum of the winning pixel contributions',async ({page})=>{
  await page.goto('/#nielsen-train-convnet')
  await page.locator('.nn-knob select').first().selectOption('1')
  await page.locator('.nn-knob select').last().selectOption('1')
  await page.locator('.nn-steps button').nth(2).click()
  const choice=page.locator('.nn-source select')
  await expect(choice.locator('option')).toHaveCount(9)
  for(const i of [0,5,8]){
    await choice.selectOption(String(i))
    const terms = await page.locator('.nn-calc li b').allTextContents()
    const values=terms.map(v=>Number(v.replace('→ ','')))
    const total=values.slice(1,-1).reduce((s,v)=>s+v,0)
    expect(values.at(-1)).toBeCloseTo(total,4)
  }
})

test('the hidden slope is computed from the same activation when a wire drops out', async ({ page }) => {
  await page.goto('/#nielsen-ch2-bp-equations')
  await page.locator('.playback .range').fill('2')
  const work = page.locator('.nn-calc')
  for (const wire of [0, 1]) {
    const row = work.locator('li').filter({ hasText: 'Slope of switch ' + (wire + 1) })
    const terms = await row.locator('code').innerText()
    const [a, slope] = terms.split('→').map(value => parseFloat(value.trim()))
    expect(slope).toBeCloseTo(a * (1 - a), 4)
  }
  await page.locator('.nn-knob input').first().fill('0')
  await expect(work.locator('li').filter({ hasText: /^Switch 1/ })).toContainText('→ 0')
  await expect(work.locator('li').last()).toContainText('0.246')
})
