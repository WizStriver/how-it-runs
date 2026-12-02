import assert from 'node:assert/strict'
import test from 'node:test'
import { lessons } from '../lessons/registry'
import { buildGraph } from './graph'
import { graphEntries, lessonEdges, concepts } from './library'

test('every lesson declares its dependencies and every concept can be reached from a teaching entry', () => {
  const graph = buildGraph(graphEntries)
  const done = new Set<string>()
  function visit(id: string, trail: string[]) {
    assert.ok(!trail.includes(id), 'cycle: ' + [...trail, id].join(' → '))
    if (done.has(id)) return
    const entry = graph.byId.get(id)
    assert.ok(entry, id)
    for (const edge of entry.needs) {
      assert.ok(
        edge.ask.every((s) => s.trim()),
        'missing bilingual question at ' + id,
      )
      assert.ok(
        graph.incoming.get(edge.id)?.some((back) => back.entry.id === id),
        'missing inverse edge at ' + id,
      )
      visit(edge.id, [...trail, id])
    }
    done.add(id)
  }
  for (const lesson of lessons) {
    if (lesson.id !== 'transformer-paper')
      assert.ok(
        Object.hasOwn(lessonEdges, lesson.id),
        lesson.id + ' needs a dependency audit',
      )
    visit('lesson/' + lesson.id, [])
  }
  assert.equal(done.size, graphEntries.length)
})

test('each new concept can be run and applied to its parent for every offered input', () => {
  for (const node of concepts.values()) {
    assert.ok(node.options.length >= 2, node.id)
    for (const [choice] of node.options.entries()) {
      const run = node.run(choice)
      assert.ok(
        run.frames.length && run.answers.length > 1 && run.answers[run.correct],
        node.id,
      )
      for (const lang of [0, 1]) {
        assert.equal(
          new Set(run.answers.map((a) => a[lang])).size,
          run.answers.length,
          node.id + ' duplicate answers',
        )
        assert.ok(
          run.frames.every(
            (f) => f.title[lang] && f.detail[lang] && f.rows.length,
          ),
          node.id,
        )
      }
      for (const edge of node.needs) {
        const target = concepts.get(edge.id)
        assert.ok(
          target && target.options[edge.choiceFor?.(choice) ?? 0],
          node.id + ' → ' + edge.id,
        )
        assert.ok(
          edge.apply?.(choice).every((s) => s.trim()),
          node.id + ' missing parent application',
        )
      }
    }
  }
})
