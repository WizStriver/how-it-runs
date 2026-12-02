import assert from 'node:assert/strict'
import test from 'node:test'
import { getConcepts } from './catalog'
import { graphEntries } from './metadata'

const ids = graphEntries.filter(e => e.kind === 'concept').map(e => e.id.slice('concept/'.length))
const concepts = await getConcepts(ids)

test('every published concept has a runnable experiment', () => {
  assert.equal(concepts.size, ids.length)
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
