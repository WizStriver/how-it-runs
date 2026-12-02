import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generate } from '../../scripts/generate-content'
import { compileContent, type ContentUnit } from './content'
import { graphEntries } from './metadata'
import { buildGraph } from './graph'

test('a newly discovered concept-only pack can supply an existing lesson across directories', async t => {
  const tmp = mkdtempSync(join(tmpdir(), 'how-it-runs-pack-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  writeFileSync(join(tmp, 'package.json'), '{"type":"module"}')
  const src = join(tmp, 'content'), out = join(tmp, 'generated')
  const folder = (key: string) => {
    const path = join(src, key)
    mkdirSync(path, { recursive: true })
    return path
  }
  const lessonDir = folder('binary-search')
  const group = "['Algorithms','算法']"
  writeFileSync(join(lessonDir, 'lessons.ts'), `
    const copy = { title: 'Search', summary: 'Compare two values.', category: 'Algorithms' }
    export const order = 1
    export const lessons = [{ id: 'binary-search', copy: { en: copy, 'zh-CN': { ...copy, title: '查找' } } }]
  `)
  writeFileSync(join(lessonDir, 'pack.ts'), `
    export const nodes = []
    export default { group: ${group}, questions: { 'binary-search': [{ id: 'half', ask: ['Why halve it?', '为什么减半？'] }] } }
  `)
  await assert.rejects(generate(src, out), /half/)
  writeFileSync(join(folder('arithmetic'), 'pack.ts'), `
    export const nodes = [{ id: 'half', title: ['Half','一半'], intro: ['Split a count.','平分数量。'], needs: [] }]
    export default { group: ${group} }
  `)
  assert.deepEqual(await generate(src, out), { packs: 2, lessons: 1, concepts: 1 })
  const entries = JSON.parse(readFileSync(join(out, 'graph.json'), 'utf8'))
  assert.deepEqual(entries[0].needs[0], { id: 'concept/half', ask: ['Why halve it?', '为什么减半？'] })
  assert.match(readFileSync(join(out, 'loaders.ts'), 'utf8'), /"half":"arithmetic"/)
  assert.match(readFileSync(join(out, 'lessons.ts'), 'utf8'), /binary-search\/lessons/)
  assert.doesNotMatch(readFileSync(join(out, 'lessons.ts'), 'utf8'), /arithmetic/)
})

test('a pack rejects orphan concepts, faulty aliases, invalid IDs and incomplete bilingual metadata', () => {
  const base: ContentUnit = { key: 'fixture', lessons: [], pack: { group: ['Test', '测试'], nodes: [] } }
  assert.throws(() => compileContent([{ ...base, pack: { ...base.pack, aliases: { ghost: ['hello'] } } }]), /ghost/)
  assert.throws(() => compileContent([{ ...base, pack: { ...base.pack, group: ['Test', ' '] } }]), /bilingual/)
  assert.throws(() => compileContent([{ ...base, pack: { ...base.pack, topics: { ghost: [] } } }]), /ghost/)
  const stub = { title: ['One', '一'], intro: ['Count', '数数'], needs: [] } as const
  const unit = (id: string): ContentUnit => ({
    ...base, pack: { ...base.pack, nodes: [{ ...stub, id, needs: [], section: '', control: stub.title, options: [],
      run() { throw new Error('The index should never run simulations') } }] },
  })
  assert.throws(() => compileContent([unit('one')]), /No teaching path/)
  assert.throws(() => compileContent([unit('bad/id')]), /Invalid concept ID/)
  assert.throws(() => compileContent([unit('one'), unit('one')]), /Duplicate concept/)
})

test('learned retrieval and learned alignment are discoverable from either end independently of prerequisites', () => {
  const graph = buildGraph(graphEntries)
  const a = 'concept/vec-embed-learn', b = 'concept/bahdanau-credit'
  for (const [from, to] of [[a, b], [b, a]]) {
    assert.ok(graph.related.get(from)?.some(n => n.entry.id === to && n.kind === 'analogy'))
    assert.ok(!graph.outgoing.get(from)?.some(n => n.entry.id === to))
  }
})
