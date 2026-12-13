import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { discoverContent } from '../../scripts/generate-content'
import { getConcept } from './catalog'
import type { FirstLook } from './firstLook'
import { reviewTarget, type Pair } from './model'

type Examples = {
  lessonLooks?: Record<string, FirstLook>
  firstLooks?: Record<string, FirstLook>
}

function checkPair(pair: Pair, path: string, prose = true) {
  assert.ok(Array.isArray(pair) && pair.length === 2, path + ' needs EN and zh-CN')
  for (const text of pair) assert.ok(typeof text === 'string' && text.trim(), path + ' is blank')
  assert.doesNotMatch(pair[0], /\p{Script=Han}/u, path + ' leaks Chinese into English')
  // Answers can be literal tokens or numbers in both languages, e.g. “cat” and “0”.
  if (prose) {
    assert.match(pair[0], /[a-z]/i, path + ' needs an English sentence')
    assert.match(pair[1], /\p{Script=Han}/u, path + ' needs a Chinese sentence')
  }
}

function checkExample(example: FirstLook | undefined, path: string) {
  assert.ok(example, path + ' is missing a first guess')
  checkPair(example.prompt, path + ' prompt')
  assert.match(example.prompt[0], /\?/, path + ' needs a question in English')
  assert.match(example.prompt[1], /[?？]/, path + ' needs a question in Chinese')
  checkPair(example.why, path + ' explanation')
  assert.ok(Array.isArray(example.choices) && example.choices.length === 2, path + ' needs two choices')
  for (const choice of example.choices) checkPair(choice, path + ' choice', false)
  for (const lang of [0, 1]) {
    const [a, b] = example.choices.map(choice => choice[lang].trim())
    assert.notEqual(a, b, path + ' repeats a choice')
    assert.notEqual(example.prompt[lang].trim(), example.why[lang].trim(), path + ' repeats the prompt')
  }
  assert.ok(example.correct === 0 || example.correct === 1, path + ' needs a valid answer index')
}

test('each published lesson and concept starts with a bilingual prediction', async t => {
  const root = new URL('../content/', import.meta.url)
  const units = await discoverContent(fileURLToPath(root))
  assert.ok(units.length, 'No content packs found')
  for (const { key, lessons, pack } of units) {
    await t.test(key + ' · lessons ' + lessons.length + ', concepts ' + pack.nodes.length, async () => {
      const file = new URL(key + '/firstLook.ts', root)
      const { lessonLooks = {}, firstLooks = {} }: Examples = await import(file.href)
      const standalone = lessons.filter(lesson => lesson.id !== pack.notebook)
      assert.deepEqual(
        Object.keys(lessonLooks).sort(),
        standalone.map(lesson => lesson.id).sort(),
        key + ' lesson examples must match the lesson manifest',
      )
      assert.deepEqual(
        Object.keys(firstLooks).sort(),
        pack.nodes.map(node => node.id).sort(),
        key + ' concept examples must match the published nodes',
      )

      for (const { id } of lessons) {
        // A notebook opens its first topic directly. The paper starts on “translation”.
        const topic = id === pack.notebook ? pack.topics?.[id]?.[0]?.id : undefined
        if (id === pack.notebook) assert.ok(topic, id + ' needs a first topic')
        checkExample(topic ? firstLooks[topic] : lessonLooks[id], key + '/lesson/' + id)
      }
      for (const node of pack.nodes) {
        const { id, firstLook } = node
        const path = key + '/concept/' + id
        checkExample(firstLooks[id], path)
        for (const choice of node.options.keys()) {
          const target = reviewTarget(node, choice, node.run(choice))
          assert.ok(target.reviewIndex >= 0 && target.reviewIndex < target.frameCount, path + ' missing evidence')
          checkPair(target.reviewTitle, path + ' evidence', false)
        }
        assert.deepEqual(firstLook, firstLooks[id], path + ' missing or mismatched pack binding')
        assert.deepEqual((await getConcept(id))?.firstLook, firstLook, path + ' failed to load through the catalog')
      }
    })
  }
})
