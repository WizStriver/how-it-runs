import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { makeSearchIndex, searchGraphPage, type GraphEntry } from '../src/knowledge/graph'

test('a cold production map starts the search worker only on demand and reuses its global ranking', async ({ page }) => {
  const workers: string[] = []
  page.on('worker', worker => workers.push(worker.url()))
  await page.goto('/#knowledge-map/concept/vec-embed-learn')
  await expect(page.locator('.atlas-focus h2')).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(workers).toEqual([])

  const catalog: GraphEntry[] = JSON.parse(readFileSync('src/knowledge/generated/graph.json', 'utf8'))
  const index = makeSearchIndex(catalog)
  const input = page.getByRole('searchbox')
  const hits = page.locator('.atlas-hits a')
  async function assertPage(query: string, kind: 'concept' | 'lesson' | 'all', limit: number) {
    const result = searchGraphPage(index, query, { kind, limit })
    await expect(hits).toHaveCount(result.items.length)
    await expect.poll(() => hits.evaluateAll(links => links.map(link => link.getAttribute('href'))))
      .toEqual(result.items.map(item => '#knowledge-map/' + item.id))
    await expect(page.locator('.atlas-results [role=status]')).toContainText(String(result.total))
  }
  await page.getByRole('button', { name: 'Browse all' }).click()
  await assertPage('', 'all', 12)
  await page.getByRole('button', { name: 'Show more results' }).click()
  await assertPage('', 'all', 24)
  await page.getByRole('combobox').selectOption('lesson')
  await assertPage('', 'lesson', 12)
  await page.getByRole('combobox').selectOption('concept')
  await input.fill('向量从哪里来')
  await assertPage('向量从哪里来', 'concept', 12)
  await input.fill('node that does not exist 937')
  await expect(page.locator('.atlas-unmatched')).toBeVisible()
  expect(workers).toHaveLength(1)
  expect(new URL(workers[0]).pathname).toMatch(/\/assets\/map-search\.worker-[^/]+\.js$/)
})


test('retry rebuilds a real search worker after its first module request fails', async ({ page, context }) => {
  let attempts = 0
  await context.route(/\/map-search\.worker-[^/]+\.js$/, async route => {
    attempts++
    if (attempts === 1) await route.fulfill({ status: 503, body: 'Temporarily unavailable' })
    else await route.continue()
  })
  await page.goto('/#knowledge-map/concept/vec-embed-learn')
  await page.getByRole('searchbox').fill('向量从哪里来')
  await expect(page.getByRole('alert')).toContainText('Could not load the search index.')
  await page.getByRole('button', { name: 'Try searching again' }).click()
  await expect(page.locator('.atlas-hits a').first()).toHaveAttribute('href', '#knowledge-map/concept/encoder-to-index')
  expect(attempts).toBe(2)
})

