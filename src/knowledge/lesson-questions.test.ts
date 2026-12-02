import assert from 'node:assert/strict'
import test from 'node:test'
import { defineLessonQuestions, type QuestionResult } from './lesson-questions'

test('graph, current questions and frame lookup share definitions and only displayed questions compute checks', () => {
  let resolved = 0
  const resolve = (step: number): QuestionResult => {
    resolved++
    return {
      choice: step,
      check: { question: ['Q', '问'], answers: [['A', '答']], correct: 0, reason: ['R', '解'] },
    }
  }
  const lesson = defineLessonQuestions<number>([
    { id: 'a', ask: ['First', '甲'], when: (i) => i >= 1, resolve },
    { id: 'a', ask: ['Again', '乙'], when: (i) => i === 2, order: () => -1, resolve },
    { id: 'b', ask: ['Other', '丙'], when: () => false, resolve },
  ])
  assert.equal(lesson.edges.length, 3)
  assert.equal(
    lesson.locate('a', 3, (i) => i),
    1,
  )
  assert.equal(
    lesson.locate('b', 3, (i) => i),
    -1,
  )
  assert.equal(
    lesson.locate('missing', 3, () => {
      throw Error('unexpected lookup')
    }),
    -1,
  )
  assert.equal(resolved, 0)
  assert.deepEqual(
    lesson.at(2).map((q) => [q.ask[0], q.choice]),
    [
      ['Again', 2],
      ['First', 2],
    ],
  )
  assert.equal(resolved, 2)
})
