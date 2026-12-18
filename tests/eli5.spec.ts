import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { GraphEntry } from '../src/knowledge/graph'
import { localeStorageKey } from '../src/i18n/locale'

// Use the same inventory as the published map. A notebook topic can have a
// different href from a standalone concept even when both IDs start with concept/.
const graphEntries: GraphEntry[] = JSON.parse(readFileSync('src/knowledge/generated/graph.json', 'utf8'))
if (!graphEntries.length) throw new Error('No ELI5 routes. Rebuild the content index.')

for (const [locale, language, width, height, next, previous] of [
  ['en', 0, 320, 667, 'Next step', 'Previous step'],
  ['zh-CN', 1, 360, 740, '下一步', '上一步'],
] as const) {
  test.describe('ELI5 ' + locale, () => {
    test.use({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' })
    test.describe.configure({ mode: 'parallel' })

    for (const entry of graphEntries) {
      test(entry.href, async ({ page }) => {
        const errors: string[] = []
        page.on('pageerror', error => errors.push(error.message))
        await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [localeStorageKey, locale])
        await page.goto('./' + entry.href)
        await expect(page.getByRole('heading', { name: entry.title[language], exact: true })).toBeVisible()
        // The prediction is optional. Leave it unanswered for the entire walk.
        await expect(page.locator('.first-guess button[aria-pressed=false]')).toHaveCount(2)
        const scene = page.locator('[data-experiment]')
        const bar = scene.locator('.playback')
        const range = bar.locator('.range')
        const cue = scene.locator('[data-step-cue]')
        const forward = bar.getByRole('button', { name: next, exact: true })
        const back = bar.getByRole('button', { name: previous, exact: true })
        await expect(range).toHaveValue('1')
        await expect(back).toBeDisabled()
        const count = Number(await range.getAttribute('max'))
        expect(count).toBeGreaterThan(0)
        await page.evaluate(() => document.fonts.ready)

        async function readStep(index: number, moved: boolean) {
          await expect(range).toHaveValue(String(index))
          await expect(cue).toBeVisible()
          await expect(scene.locator('[role=status]').filter({ hasText: /Loading the experiment|正在载入实验/ })).toHaveCount(0)
          await expect(scene.locator('.knowledge-load-error')).toHaveCount(0)
          const frame = await cue.evaluate(async el => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            const lines = document.createRange()
            lines.selectNodeContents(el)
            const first = Array.from(lines.getClientRects()).find(rect => rect.width && rect.height)
            return {
              text: el.innerText.trim(),
              top: first?.top,
              bottom: first?.bottom,
              overflow: document.documentElement.scrollWidth - innerWidth,
              invalid: el.closest<HTMLElement>('[data-experiment]')!.innerText.match(/\b(?:NaN|Infinity|undefined)\b/)?.[0],
            }
          })
          expect(frame.text).toMatch(locale === 'en' ? /[a-z]/i : /\p{Script=Han}/u)
          expect(frame.invalid).toBeUndefined()
          expect(frame.overflow).toBeLessThanOrEqual(1)
          if (moved) {
            expect(frame.top).toBeGreaterThanOrEqual(-1)
            expect(frame.bottom).toBeLessThanOrEqual(height + 1)
          }
          return frame.text
        }

        const steps: string[] = []
        for (let step = 1; step <= count; step++) {
          await test.step('Read step ' + step, async () => {
            if (step > 1) await forward.tap()
            steps.push(await readStep(step, step > 1))
          })
        }
        await expect(forward).toBeDisabled()
        for (let step = count - 1; step >= 1; step--) {
          await test.step('Return to step ' + step, async () => {
            await back.tap()
            expect(await readStep(step, true)).toBe(steps[step - 1])
          })
        }
        expect(errors).toEqual([])
      })
    }
  })
}
