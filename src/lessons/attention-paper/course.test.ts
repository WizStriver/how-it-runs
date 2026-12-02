import assert from 'node:assert/strict'
import test from 'node:test'
import { allNodes, chapters, nodes } from './course'
import { descend, pathFor, takeEvidenceBack, trailFromPath, visit } from './notebook'
import { getConcept } from '../../knowledge/catalog'
import type { Pair } from './types'

test('every paper experiment is reachable from a reading stop, with no prerequisite cycles', () => {
  assert.equal(nodes.size, allNodes.length)
  const reached = new Set<string>()
  function walk(id: string, parents: string[]) {
    assert.ok(!parents.includes(id), 'cycle: ' + [...parents,id].join('/'))
    const node = nodes.get(id)
    assert.ok(node, 'missing experiment ' + id)
    if (reached.has(id)) return
    for (const edge of node.needs) if (nodes.has(edge.id)) walk(edge.id,[...parents,id])
    reached.add(id)
  }
  chapters.forEach(chapter => walk(chapter.id, []))
  assert.deepEqual([...reached].sort(), [...nodes.keys()].sort())
})

test('every preset has a bilingual prediction, legible steps and a valid result', async () => {
  function bilingual(pair: Pair) {
    assert.equal(pair.length, 2)
    for (const text of pair) {
      assert.ok(text.trim())
      assert.doesNotMatch(text,/\b(?:NaN|undefined)\b/)
    }
  }
  for (const node of allNodes) {
    assert.ok(node.options.length >= 2, node.id)
    for (const [index,option] of node.options.entries()) {
      const run = node.run(index)
      const copy = [option, node.title, node.intro, node.control, run.question, run.reason, ...run.answers]
      copy.forEach(bilingual)
      assert.ok(run.frames.length > 0 && run.answers.length >= 2)
      for (const lang of [0,1]) {
        assert.equal(new Set(run.answers.map(a => a[lang])).size, run.answers.length, node.id + ' duplicate choices')
      }
      assert.ok(Number.isInteger(run.correct) && run.correct >= 0 && run.correct < run.answers.length, node.id)
      for (const frame of run.frames) {
        bilingual(frame.title)
        bilingual(frame.detail)
        assert.ok(frame.rows.length, node.id)
        for (const row of frame.rows) {
          bilingual(row.label)
          assert.ok(row.value.trim(), node.id)
          assert.doesNotMatch(row.value,/\b(?:NaN|undefined)\b/)
          if (row.magnitude !== undefined) assert.ok(row.magnitude >= 0 && row.magnitude <= 1, node.id)
        }
        if (frame.heatmap) {
          const { cells, rows, columns } = frame.heatmap
          assert.equal(rows.length, cells.length)
          for (const row of cells) {
            assert.equal(row.length, columns.length)
            row.forEach(weight => assert.ok(weight === null || (weight >= 0 && weight <= 1)))
          }
        }
      }
      for (const edge of node.needs) {
        bilingual(edge.ask)
        const target = nodes.get(edge.id) ?? await getConcept(edge.id)
        assert.ok(target, node.id + ' → ' + edge.id)
        const choice = edge.choiceFor?.(index) ?? 0
        assert.ok(target.options[choice], node.id + ' → ' + edge.id)
        assert.ok(edge.apply, node.id + ' → ' + edge.id + ' missing return explanation')
        bilingual(edge.apply(index))
      }
    }
  }
})

test('return carries the solved child setting while preserving the parent input and frame', () => {
  const parent = {...visit('mix'), choice: 1, frame: 2}
  const question: Pair = ['How much goes to A?', 'A 分到多少？']
  const trail = descend([parent], 'probability', question, undefined, 1)
  assert.equal(takeEvidenceBack(trail, nodes), trail)
  trail[1].answer = nodes.get('probability')!.run(1).correct
  const back = takeEvidenceBack(trail, nodes)
  assert.deepEqual([back.length, back[0].choice, back[0].frame, back[0].answer], [1,1,2,null])
  assert.equal(back[0].evidence[0].choice,1)
  assert.deepEqual(back[0].evidence[0].ask,question)
  assert.deepEqual(trailFromPath(pathFor(trail),nodes).map(v => v.id), ['mix','probability'])
  assert.equal(trailFromPath('#transformer-paper/mix/unrelated',nodes).at(-1)?.id,'mix')
})


test('published dimensions remain distinct from the small teaching examples', () => {
  const blueprint = nodes.get('blueprint')!
  for (const [i,shape] of ['3 × 512','2 × 512','2 × 1024'].entries()) {
    const run = blueprint.run(i)
    assert.equal(run.answers[run.correct][0],shape)
    assert.equal(run.frames.at(-1)!.rows.at(-1)!.value,shape)
    assert.equal(run.frames[1].rows.some(r => r.value === '2 × 3'), i !== 0)
  }
})
