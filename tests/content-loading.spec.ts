import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

type Chunk = { file: string; src?: string; imports?: string[]; dynamicImports?: string[] }

function productionRequests(page: Page) {
  const manifest: Record<string, Chunk> = JSON.parse(
    readFileSync(resolve('dist/.vite/manifest.json'), 'utf8'),
  )
  const requested: string[] = []
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname
    if (pathname.endsWith('.js')) requested.push(pathname)
  })
  const entries = Object.entries(manifest)
  // Rollup may combine a pack with another module and omit its src field. The
  // catalog's dynamic import graph still names every pack's physical JS file.
  const targets = manifest['src/knowledge/catalog.ts'].dynamicImports ?? []
  const packs = targets.map((key) => manifest[key])
  expect(packs.length).toBeGreaterThan(1)
  const fetched = (file: string) => requested.some((url) => url.endsWith('/' + file))
  function dependencies(roots: string[]) {
    const files = new Set<string>()
    function add(key: string) {
      const chunk = manifest[key]
      if (files.has(chunk.file)) return
      files.add(chunk.file)
      chunk.imports?.forEach(add)
    }
    roots.forEach(add)
    return files
  }
  function unexpectedPackCode(allowedFiles: string[], standalone: boolean) {
    const allowedRoots = targets.filter((key) => allowedFiles.includes(manifest[key].file))
    allowedRoots.push('index.html')
    if (standalone) allowedRoots.push('src/knowledge/Standalone.tsx')
    const allowed = dependencies(allowedRoots)
    // Some calculations live in shared anonymous chunks. Allow the ones the
    // current reader or its own packs import, even if another pack also uses them.
    return [...dependencies(targets)].filter((file) => !allowed.has(file) && fetched(file))
  }
  function loadedPacks() {
    return packs.filter((p) => fetched(p.file)).map((p) => p.file)
  }
  function expectPack(file: string, owner: string) {
    const named = manifest['src/content/' + owner + '/pack.ts']
    if (named) expect(file).toBe(named.file)
    else expect(packs.find((p) => p.file === file)?.src).toBeUndefined()
  }
  function packRequests() {
    return requested.filter((url) => packs.some((p) => url.endsWith('/' + p.file)))
  }
  function loadedReaders() {
    return entries
      .filter(([source, chunk]) => {
        const module = chunk.src ?? source
        return (
          (/^src\/lessons\/.*\.tsx$/.test(module) ||
            /^src\/knowledge\/(Standalone|Study|ConceptPlayer|.*Figure|.*Controls)\.tsx$/.test(
              module,
            )) &&
          fetched(chunk.file)
        )
      })
      .map(([source]) => source)
  }
  return { loadedPacks, packRequests, loadedReaders, expectPack, unexpectedPackCode }
}

test('a cold map shows a concept and its connections before requesting any content pack or experiment reader', async ({
  page,
}) => {
  const network = productionRequests(page)
  await page.goto('/#knowledge-map/concept/vec-embed-learn')
  await expect(page.locator('.atlas-focus h2')).toHaveText(
    'How can a positive and a negative example move a vector?',
  )
  await expect(
    page.locator('.atlas-outgoing a[href="#knowledge-map/concept/gradient"]'),
  ).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(network.loadedPacks()).toEqual([])
  expect(network.loadedReaders()).toEqual([])
  expect(network.unexpectedPackCode([], false)).toEqual([])
})

test('a standalone vector experiment loads its paper dependency on descent and reuses both packs on return', async ({
  page,
}) => {
  const network = productionRequests(page)
  await page.goto('/#concept/vec-embed-learn')
  const title = page.getByRole('heading', { level: 1 })
  const vectorTitle = 'How can a positive and a negative example move a vector?'
  await expect(title).toHaveText(vectorTitle)
  await page.locator('.paper-control select').selectOption('1')
  await page.locator('.paper-film button').nth(1).click()
  await page.waitForLoadState('networkidle')
  const vectorOnly = network.loadedPacks()
  expect(vectorOnly).toHaveLength(1)
  network.expectPack(vectorOnly[0], 'vector')
  expect(network.unexpectedPackCode(vectorOnly, true)).toEqual([])

  await page.getByRole('button', { name: /How does moving opposite the slope/ }).click()
  await expect(title).toHaveText('Which direction is downhill?')
  await page.waitForLoadState('networkidle')
  const onDescent = network.loadedPacks()
  expect(onDescent).toHaveLength(2)
  const added = onDescent.filter((file) => !vectorOnly.includes(file))
  expect(added).toHaveLength(1)
  network.expectPack(added[0], 'paper')
  expect(network.unexpectedPackCode(onDescent, true)).toEqual([])
  const beforeReturn = network.packRequests()
  await page.getByRole('button', { name: 'Increase w', exact: true }).click()
  await page.getByRole('button', { name: /Return with this result/ }).click()

  await expect(title).toHaveText(vectorTitle)
  await expect(page.locator('.paper-control select')).toHaveValue('1')
  await expect(page.locator('.paper-film button').nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(page.locator('.paper-receipt')).toContainText('reduces loss')
  await page.waitForLoadState('networkidle')
  expect(network.packRequests()).toEqual(beforeReturn)
})
