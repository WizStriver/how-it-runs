import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildGraph, firstMapEntry, makeSearchIndex, mapHref, mapSelection, searchGraph, studyHref, type GraphEntry } from './graph'

const translation: GraphEntry = {
  id: 'lesson/translation', title: ['Translate a word', '翻译一个词'], summary: ['Softmax produces positive shares.', 'Softmax 算出正的份额。'],
  group: ['Languages', '语言'], kind: 'lesson', href: '#translation',
  needs: [
    { id:'concept/weighted-mix', ask:['How do source rows mix?','源行怎样混合？'] },
    { id:'concept/weighted-mix', ask:['What changes at decoding?', '解码时哪里变了？'] },
  ],
}
const mix: GraphEntry = {
  id:'concept/weighted-mix', title:['Weighted mix','加权混合'], summary:['Add the contributions.','将各份贡献相加。'],
  group:['Primitives','基础'], kind:'concept', href:'#concept/weighted-mix', aliases:['份额怎样合起来', 'How are shares combined?'], needs:[],
}
const paper: GraphEntry = {
  ...translation, id:'lesson/paper', needs:[{id:translation.id,ask:['Trace a translation','追踪翻译过程'],relation:'topic'}],
}
test('the two directions carry the same questions even when two operations use the same concept', () => {
  const g = buildGraph([translation,mix,paper])
  const out = g.outgoing.get(translation.id)!
  assert.equal(out.length,1)
  assert.equal(out[0].entry.id,mix.id)
  assert.deepEqual(out[0].questions,g.incoming.get(mix.id)![0].questions)
  assert.equal(out[0].questions.length,2)
  assert.equal(g.incoming.get(translation.id)![0].relation,'topic')
  assert.deepEqual(g.outgoing.get(mix.id),[])
  assert.throws(() => buildGraph([translation]), /Missing knowledge target/)
  assert.throws(() => buildGraph([mix,mix]), /Duplicate knowledge entry/)
})
test('map addresses survive reload, and searches work in both languages and across edge text', () => {
  assert.equal(mapSelection('#knowledge-map'),firstMapEntry)
  assert.equal(mapSelection(mapHref(mix.id)),mix.id)
  assert.equal(mapSelection('#vector-search'),'')
  const index = makeSearchIndex([translation,mix,paper])
  assert.equal(searchGraph(index,'weighted-mix')[0].id,mix.id)
  assert.equal(searchGraph(index,'份额怎样合起来？')[0].id,mix.id)
  assert.equal(searchGraph(index,'how are shares combined')[0].id,mix.id)
  assert.deepEqual(searchGraph(index,'原本不存在的词'),[])
  assert.equal(searchGraph(index,'  源行  解码时 ')[0].id,translation.id)
  assert.equal(searchGraph(index,' ＷＥＩＧＨＴＥＤ ')[0].id,mix.id)
  assert.equal(searchGraph(index,'softmax  份额')[0].id,translation.id)
})

test('each actionable edge launches the experiment with its starting question', () => {
  assert.equal(studyHref(translation,mix,'prerequisite',1),'#translation?study=weighted-mix')
  assert.equal(studyHref({...mix,id:'concept/h',href:'#concept/h'},mix,'prerequisite',1),'#concept/h?study=h/weighted-mix')
  assert.equal(studyHref({...mix,href:'#transformer-paper/h'},mix,'prerequisite',1),'#transformer-paper/h/weighted-mix')
  assert.equal(studyHref(translation,mix,'prerequisite',2),null)
  assert.equal(studyHref(paper,translation,'topic',1),null)
})
