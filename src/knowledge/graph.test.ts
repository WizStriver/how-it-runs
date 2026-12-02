// @Author: XieBaoBin

import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { test } from 'node:test'
import {
  buildGraph,
  firstMapEntry,
  isSymmetricRelatedKind,
  makeSearchIndex,
  mapHref,
  mapSelection,
  RELATED_KINDS,
  relatedKindLabel,
  searchGraph,
  searchGraphPage,
  studyHref,
  type GraphEdge,
  type GraphEntry,
  type RelatedEdge,
  type RelatedKind,
} from './graph'

const translation: GraphEntry = {
  id: 'lesson/translation',
  title: ['Translate a word', '翻译一个词'],
  summary: ['Softmax produces positive shares.', 'Softmax 算出正的份额。'],
  group: ['Languages', '语言'],
  kind: 'lesson',
  href: '#translation',
  needs: [
    { id: 'concept/weighted-mix', ask: ['How do source rows mix?', '源行怎样混合？'] },
    { id: 'concept/weighted-mix', ask: ['What changes at decoding?', '解码时哪里变了？'] },
  ],
}
const mix: GraphEntry = {
  id: 'concept/weighted-mix',
  title: ['Weighted mix', '加权混合'],
  summary: ['Add the contributions.', '将各份贡献相加。'],
  group: ['Primitives', '基础'],
  kind: 'concept',
  href: '#concept/weighted-mix',
  aliases: ['份额怎样合起来', 'How are shares combined?'],
  needs: [],
}
const paper: GraphEntry = {
  ...translation,
  id: 'lesson/paper',
  needs: [{ id: translation.id, ask: ['Trace a translation', '追踪翻译过程'], relation: 'topic' }],
}

function makeConcept(id: string, needs: GraphEntry['needs'] = [], related?: GraphEntry['related']): GraphEntry {
  return {
    id,
    title: [id, `概念 ${id}`],
    summary: [`Summary for ${id}`, `${id} 的说明`],
    group: ['Test', '测试'],
    kind: 'concept',
    href: '#' + id,
    needs,
    related,
  }
}

test('the two directions carry the same questions even when two operations use the same concept', () => {
  const g = buildGraph([translation, mix, paper])
  const out = g.outgoing.get(translation.id)!
  assert.equal(out.length, 1)
  assert.equal(out[0].entry.id, mix.id)
  assert.deepEqual(out[0].questions, g.incoming.get(mix.id)![0].questions)
  assert.equal(out[0].questions.length, 2)
  assert.equal(g.incoming.get(translation.id)![0].relation, 'topic')
  assert.deepEqual(g.outgoing.get(mix.id), [])
  assert.deepEqual(g.related.get(mix.id), [])
  assert.throws(() => buildGraph([translation]), /Missing knowledge target/)
  assert.throws(() => buildGraph([mix, mix]), /Duplicate knowledge entry/)
})

test('map addresses survive reload, and searches work in both languages and across edge text', () => {
  assert.equal(mapSelection('#knowledge-map'), firstMapEntry)
  assert.equal(mapSelection(mapHref(mix.id)), mix.id)
  assert.equal(mapSelection('#vector-search'), '')
  const index = makeSearchIndex([translation, mix, paper])
  assert.equal(searchGraph(index, 'weighted-mix')[0].id, mix.id)
  assert.equal(searchGraph(index, '份额怎样合起来？')[0].id, mix.id)
  assert.equal(searchGraph(index, 'how are shares combined')[0].id, mix.id)
  assert.deepEqual(searchGraph(index, '原本不存在的词'), [])
  assert.equal(searchGraph(index, '  源行  解码时 ')[0].id, translation.id)
  assert.equal(searchGraph(index, ' ＷＥＩＧＨＴＥＤ ')[0].id, mix.id)
  assert.equal(searchGraph(index, 'softmax  份额')[0].id, translation.id)
})

test('each actionable edge launches the experiment with its starting question', () => {
  assert.equal(studyHref(translation, mix, 'prerequisite', 1), '#translation?study=weighted-mix')
  assert.equal(studyHref({ ...mix, id: 'concept/h', href: '#concept/h' }, mix, 'prerequisite', 1), '#concept/h?study=h/weighted-mix')
  assert.equal(studyHref({ ...mix, href: '#transformer-paper/h' }, mix, 'prerequisite', 1), '#transformer-paper/h/weighted-mix')
  assert.equal(studyHref(translation, mix, 'prerequisite', 2), null)
  assert.equal(studyHref(paper, translation, 'topic', 1), null)
  for (const kind of RELATED_KINDS) {
    assert.equal(studyHref(translation, mix, kind, 1), null, `related kind ${kind} must never launch study`)
  }
})

test('prerequisite and topic cycles are rejected strictly, including deep 10k-node chains without stack overflow', () => {
  const selfLoop = makeConcept('concept/self', [{ id: 'concept/self', ask: ['Self', '自环'] }])
  assert.throws(() => buildGraph([selfLoop]), /Prerequisite cycle: concept\/self → concept\/self/)

  const twoA = makeConcept('concept/a', [{ id: 'concept/b', ask: ['Need B', '需要 B'] }])
  const twoB = makeConcept('concept/b', [{ id: 'concept/a', ask: ['Need A', '需要 A'] }])
  assert.throws(() => buildGraph([twoA, twoB]), /Prerequisite cycle:/)

  const threeA = makeConcept('concept/c1', [{ id: 'concept/c2', ask: ['Go c2', '去 c2'] }])
  const threeB = makeConcept('concept/c2', [{ id: 'concept/c3', ask: ['Go c3', '去 c3'] }])
  const threeC = makeConcept('concept/c3', [{ id: 'concept/c1', ask: ['Go c1', '回 c1'], relation: 'topic' }])
  assert.throws(() => buildGraph([threeA, threeB, threeC]), /Prerequisite cycle:/)

  // Deep linear chain of 10,000 nodes passes iteratively without recursion overflow
  const deepChain: GraphEntry[] = []
  for (let i = 0; i < 10_000; i += 1) {
    deepChain.push(
      makeConcept(
        `concept/chain-${i}`,
        i > 0 ? [{ id: `concept/chain-${i - 1}`, ask: [`Prev ${i}`, `前驱 ${i}`] }] : [],
      ),
    )
  }
  const chainGraph = buildGraph(deepChain)
  assert.equal(chainGraph.byId.size, 10_000)

  // Closing the 10,000-node chain into a cycle fails cleanly without RangeError
  deepChain[0] = makeConcept('concept/chain-0', [{ id: 'concept/chain-9999', ask: ['Loop back', '成环'] }])
  assert.throws(() => buildGraph(deepChain), /Prerequisite cycle:/)
})

test('typed related associations safely allow cycles, keep separation from needs, preserve reasons, and deduplicate exact duplicates', () => {
  const seq2seq = makeConcept(
    'concept/seq2seq',
    [{ id: 'concept/rnn', ask: ['How does an RNN step?', 'RNN 怎样一步步读？'] }],
    [
      { id: 'concept/rnn', kind: 'contrast', reason: ['Reverse compare with RNN bottleneck', '与循环瓶颈对照'] },
      { id: 'concept/transformer', kind: 'evolution', reason: ['Replaced recurrence with attention', '用注意力取代递归'] },
      { id: 'concept/transformer', kind: 'evolution', reason: ['Dropped fixed final state bottleneck', '消除定长句尾状态瓶颈'] },
      // Exact duplicate reason on same (target, kind) must be deduplicated cleanly
      { id: 'concept/transformer', kind: 'evolution', reason: ['  Replaced recurrence with attention  ', '用注意力取代递归'] },
      { id: 'concept/transformer', kind: 'contrast', reason: ['Sequential vs parallel decoding', '串行与并行对比'] },
      { id: 'concept/vector-search', kind: 'analogy', reason: ['Query-key similarity analogy', '查询与键的相似度类比'] },
    ],
  )
  const rnn = makeConcept(
    'concept/rnn',
    [],
    [
      // Same pair with reverse needs direction & double-authored contrast merges into mutual
      { id: 'concept/seq2seq', kind: 'contrast', reason: ['Reader vs encoder-decoder view', '单向阅读与编码-解码对照'] },
    ],
  )
  const transformer = makeConcept(
    'concept/transformer',
    [
      { id: 'concept/seq2seq', ask: ['What bottleneck was fixed?', '解决了什么瓶颈？'] },
      { id: 'concept/seq2seq', ask: ['What bottleneck was fixed?', '  解决了什么瓶颈？  '] },
      { id: 'concept/seq2seq', ask: ['Show topic view', '查看主题关联'], relation: 'topic' },
    ],
    [
      // Creates 3-cycle in related (seq2seq -> transformer -> vector-search -> seq2seq)
      { id: 'concept/vector-search', kind: 'analogy', reason: ['Scaled dot-product parallels vector dot search', '缩放点积类比向量内积检索'] },
      { id: 'concept/hidden-note', kind: 'extension', reason: ['One-way further reading', '单向延伸阅读'], bidirectional: false },
    ],
  )
  const vectorSearch = makeConcept(
    'concept/vector-search',
    [],
    [{ id: 'concept/seq2seq', kind: 'extension', reason: ['Dense retrieval vs cross-attention', '稠密检索延伸到交叉注意力'] }],
  )
  const hiddenNote = makeConcept('concept/hidden-note')

  const g = buildGraph([seq2seq, rnn, transformer, vectorSearch, hiddenNote])

  // Needs remain strictly acyclic and keep prerequisite vs topic separated, while deduplicating identical ask
  const tfOut = g.outgoing.get('concept/transformer')!
  assert.equal(tfOut.length, 2)
  assert.deepEqual(
    tfOut.map((n) => [n.entry.id, n.relation, n.questions.length]),
    [
      ['concept/seq2seq', 'prerequisite', 1],
      ['concept/seq2seq', 'topic', 1],
    ],
  )
  // Symmetric & reverse projections in related do not leak into needs
  assert.equal(g.outgoing.get('concept/vector-search')!.length, 0)
  assert.equal(g.incoming.get('concept/vector-search')!.length, 0)

  // seq2seq <-> rnn merged both reasons into one mutual contrast edge
  const seqRelated = g.related.get('concept/seq2seq')!
  const seqToRnn = seqRelated.find((r) => r.entry.id === 'concept/rnn' && r.kind === 'contrast')!
  assert.equal(seqToRnn.direction, 'mutual')
  assert.equal(seqToRnn.reasons.length, 2)

  // seq2seq -> transformer keeps both evolution and contrast kinds, deduplicating duplicate evolution reason
  const seqToTfEvo = seqRelated.find((r) => r.entry.id === 'concept/transformer' && r.kind === 'evolution')!
  assert.equal(seqToTfEvo.direction, 'outgoing')
  assert.equal(seqToTfEvo.reasons.length, 2)
  assert.ok(seqRelated.some((r) => r.entry.id === 'concept/transformer' && r.kind === 'contrast' && r.direction === 'mutual'))

  // transformer gets incoming projection for evolution (because bidirectional !== false), and outgoing has extension without reverse on hiddenNote
  const tfRel = g.related.get('concept/transformer')!
  assert.ok(tfRel.some((r) => r.entry.id === 'concept/seq2seq' && r.kind === 'evolution' && r.direction === 'incoming'))
  assert.ok(tfRel.some((r) => r.entry.id === 'concept/hidden-note' && r.kind === 'extension' && r.direction === 'outgoing'))
  assert.equal(g.related.get('concept/hidden-note')!.length, 0)

  // Helper checks
  assert.equal(isSymmetricRelatedKind('contrast'), true)
  assert.equal(isSymmetricRelatedKind('analogy'), true)
  assert.equal(isSymmetricRelatedKind('evolution'), false)
  assert.equal(isSymmetricRelatedKind('extension'), false)
  assert.deepEqual(relatedKindLabel('contrast'), ['Contrast', '对比'])

  // Search indexes related reasons in EN & ZH
  const index = makeSearchIndex([seq2seq, rnn, transformer, vectorSearch, hiddenNote])
  assert.ok(searchGraph(index, '消除定长句尾状态瓶颈').some((e) => e.id === 'concept/seq2seq'))
  assert.ok(searchGraph(index, 'scaled dot-product parallels').some((e) => e.id === 'concept/transformer'))
})

test('validates invalid related kinds, self-loops, missing targets, and empty bilingual strings', () => {
  const target = makeConcept('concept/target')
  assert.throws(
    () =>
      buildGraph([
        target,
        makeConcept('concept/bad-kind', [], [
          { id: 'concept/target', kind: 'bogus' as RelatedKind, reason: ['en', 'zh'] },
        ]),
      ]),
    /Invalid related kind/,
  )
  assert.throws(
    () =>
      buildGraph([
        makeConcept('concept/self-rel', [], [
          { id: 'concept/self-rel', kind: 'contrast', reason: ['en', 'zh'] },
        ]),
      ]),
    /Self-referential related edge/,
  )
  assert.throws(
    () =>
      buildGraph([
        makeConcept('concept/missing-rel', [], [
          { id: 'concept/ghost', kind: 'analogy', reason: ['en', 'zh'] },
        ]),
      ]),
    /Missing knowledge target \(related\)/,
  )
  assert.throws(
    () =>
      buildGraph([
        target,
        makeConcept('concept/empty-reason', [], [
          { id: 'concept/target', kind: 'extension', reason: ['en only', '   '] },
        ]),
      ]),
    /Empty related reason/,
  )
  assert.throws(
    () =>
      buildGraph([
        target,
        makeConcept('concept/empty-ask', [{ id: 'concept/target', ask: ['   ', '中文'] }]),
      ]),
    /Empty knowledge question/,
  )
})

test('searchGraphPage supports kind filters, offset/limit pagination, and bilingual ranking', () => {
  const index = makeSearchIndex([translation, mix, paper])
  const all = searchGraphPage(index, '', { limit: 2, offset: 0 })
  assert.equal(all.total, 3)
  assert.equal(all.items.length, 2)
  assert.equal(all.hasMore, true)

  const page2 = searchGraphPage(index, '', { limit: 2, offset: 2 })
  assert.equal(page2.items.length, 1)
  assert.equal(page2.hasMore, false)

  const lessonsOnly = searchGraphPage(index, '', { kind: 'lesson', limit: 10 })
  assert.equal(lessonsOnly.total, 2)
  assert.ok(lessonsOnly.items.every((e) => e.kind === 'lesson'))

  const conceptSearch = searchGraphPage(index, 'weighted', { kind: 'concept', limit: 10 })
  assert.equal(conceptSearch.total, 1)
  assert.equal(conceptSearch.items[0].id, 'concept/weighted-mix')
})

test('synthetic 10,000-node / 40,000+-edge benchmark validates O(V+E) build, zero lost multi-edges, cyclic related, and interactive search latency', () => {
  const totalNodes = 10_000
  const entries: GraphEntry[] = []

  const nodeId = (k: number) => (k >= 9_500 ? `lesson/n-${k}` : `concept/n-${k}`)

  // First 9,500 concepts + 500 lessons; hub concept/n-0 sits at the topological root.
  for (let i = 0; i < totalNodes; i += 1) {
    const isLesson = i >= 9_500
    const id = nodeId(i)
    const needs: GraphEdge[] = []
    const related: RelatedEdge[] = []

    if (i > 0) {
      // Connect acyclic strictly to smaller indices (no cycles possible in needs)
      needs.push({
        id: nodeId(i - 1),
        ask: [`Why does step ${i} depend on ${i - 1}?`, `为什么第 ${i} 步依赖 ${i - 1}？`],
      })
      if (i > 20) {
        // Multi-question pair on hub concept/n-0 for first 1,000 nodes after 20
        const hubTarget = i <= 1020 ? 'concept/n-0' : nodeId(1 + ((i * 7) % (i - 1)))
        needs.push({
          id: hubTarget,
          ask: [`Primary question from ${i}`, `来自 ${i} 的主问题`],
        })
        if (i % 10 === 0) {
          needs.push({
            id: hubTarget,
            ask: [`Second question from ${i}`, `来自 ${i} 的第二个问题`],
          })
        }
      }
    }

    // 20,000+ typed cyclic related edges (forward + backward across indices)
    const relA = (i + 1) % totalNodes
    const relAId = nodeId(relA)
    const relB = (i + 97) % totalNodes
    const relBId = nodeId(relB)
    related.push({
      id: relAId,
      kind: RELATED_KINDS[i % 4],
      reason: [`Compare ${i} with ${relA}`, `把节点 ${i} 与 ${relA} 对照`],
    })
    related.push({
      id: relBId,
      kind: RELATED_KINDS[(i + 2) % 4],
      reason: [`Cross-link ${i} -> ${relB}`, `跨主题关联 ${i} 到 ${relB}`],
    })

    entries.push({
      id,
      title: [`Node ${i} topic`, `节点 ${i} 主题`],
      summary: [`Synthetic benchmark concept ${i}`, `规模基准测试条目 ${i}`],
      group: isLesson ? ['Synthetic Lessons', '合成课程'] : ['Synthetic Concepts', '合成概念'],
      kind: isLesson ? 'lesson' : 'concept',
      href: isLesson ? `#n-${i}` : `#concept/n-${i}`,
      aliases: i === 4242 ? ['golden needle hub', '关键枢纽节点'] : undefined,
      needs,
      related,
    })
  }

  const t0 = performance.now()
  const graph = buildGraph(entries)
  const buildMs = performance.now() - t0

  const t1 = performance.now()
  const index = makeSearchIndex(entries)
  const indexMs = performance.now() - t1

  const t2 = performance.now()
  const exactHit = searchGraphPage(index, 'golden needle hub', { limit: 12 })
  const zhHit = searchGraphPage(index, '节点 9999 主题', { kind: 'lesson', limit: 12 })
  const missHit = searchGraphPage(index, 'nonexistent-sentinel-token-999', { limit: 12 })
  const searchMs = performance.now() - t2

  assert.equal(graph.byId.size, 10_000)
  // concept/n-0 receives 1000 incoming prerequisite edges from 21..1020 + chain edge from concept/n-1
  const hubIncoming = graph.incoming.get('concept/n-0')!
  assert.equal(hubIncoming.length, 1001)
  // Spot check multi-question pair on concept/n-30 -> concept/n-0 preserved both distinct questions
  const edgeFrom30 = hubIncoming.find((n) => n.entry.id === 'concept/n-30')!
  assert.equal(edgeFrom30.questions.length, 2)

  // Related edges on hub concept/n-0 keep outgoing/incoming/mutual links cleanly without leaking into incoming needs
  assert.ok((graph.related.get('concept/n-0')?.length ?? 0) >= 2)
  assert.equal(exactHit.items[0].id, 'concept/n-4242')
  assert.equal(zhHit.items[0].id, 'lesson/n-9999')
  assert.equal(missHit.total, 0)

  console.log(
    `[scale-10k] nodes=${totalNodes} build=${buildMs.toFixed(1)}ms index=${indexMs.toFixed(1)}ms search3=${searchMs.toFixed(1)}ms`,
  )
  assert.ok(buildMs < 2000, `buildGraph took too long: ${buildMs.toFixed(1)}ms`)
  assert.ok(indexMs < 2000, `makeSearchIndex took too long: ${indexMs.toFixed(1)}ms`)
  assert.ok(searchMs < 500, `3 searches took too long: ${searchMs.toFixed(1)}ms`)
})
