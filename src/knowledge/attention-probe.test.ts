import assert from 'node:assert/strict'
import { test } from 'node:test'
import { attentionLayer, attentionProbeNode, probeChoice, traceAttentionProbe } from './attention-probe'

const close = (a:number,b:number) => assert.ok(Math.abs(a-b)<1e-12,`${a} differs from ${b}`)

test('swapping the last input leaves masked earlier rows invariant and changes the last row', () => {
  const a = traceAttentionProbe(probeChoice(true,'cat'))
  const b = traceAttentionProbe(probeChoice(true,'dog'))
  for (const pos of [0,1]) {
    assert.deepEqual(a.full[pos].projected,b.full[pos].projected)
    for (const axis of [0,1]) assert.deepEqual(a.full[pos].heads[axis].weights,b.full[pos].heads[axis].weights)
    // Future raw scores exist before masking. They cannot change any visible distribution.
    for (const h of a.full[pos].heads) {
      assert.equal(h.weights[2],0)
      close(h.weights.reduce((s,w)=>s+w,0),1)
    }
  }
  assert.notDeepEqual(a.full[2].projected,b.full[2].projected)
  const firstLogistic = Math.exp(1)/(1+Math.exp(1))
  close(a.full[1].heads[0].output,firstLogistic)
  close(a.full[1].heads[1].output,1)
  close(a.full[1].projected[0],firstLogistic+1)
  close(a.full[1].projected[1],firstLogistic-1)
})

test('removing the mask makes earlier predictions depend on which future input was present', () => {
  const cat = traceAttentionProbe(probeChoice(false,'cat'))
  const dog = traceAttentionProbe(probeChoice(false,'dog'))
  assert.ok(cat.full[1].heads[0].weights[2]>0.5)
  assert.ok(dog.full[1].heads[1].weights[2]>0.5)
  assert.ok(cat.full[1].projected[1]>0)
  assert.ok(dog.full[1].projected[1]<0)
  const exp = Math.exp(1)
  close(cat.full[1].joined[0], (exp+2*exp**2)/(1+exp+exp**2))
  assert.equal(cat.generated.word,dog.generated.word)
})

test('one masked full pass exactly matches a separate prefix pass for every last row', () => {
  for (const noun of ['cat','dog'] as const) {
    const r=traceAttentionProbe(probeChoice(true,noun))
    for (const [i,row] of r.full.entries()) {
      assert.deepEqual(row.projected,r.prefixes[i].projected)
      const prefix=attentionLayer(r.tokens.slice(0,i+1),true)
      assert.deepEqual(row.joined,prefix.at(-1)!.joined)
    }
    assert.notDeepEqual(traceAttentionProbe(probeChoice(false,noun)).full[1].projected,r.prefixes[1].projected)
  }
})

test('every switch combination yields a different control, traceable evidence and a checkable swapped answer', () => {
  const n = attentionProbeNode
  for (let i=0;i<4;i++) {
    const run = n.run(i)
    const r = traceAttentionProbe(i)
    const formatted = '['+r.swapped[1].projected.map(v=>String(Number(v.toFixed(3)))).join(', ')+']'
    assert.equal(run.answers[run.correct][0],formatted)
    const map=run.frames[1].heatmap!
    assert.equal(map.cells.length,3)
    for (let j=0;j<3;j++) assert.equal(map.cells[1][j]===null,r.masked&&j>1)
    assert.equal(n.needs.every(edge=>edge.apply?.(i).every(x=>x.length>10)),true)
  }
})

test('the next generation pass feeds back the selected noun independently of the teacher-forced label', () => {
  for (const choice of [0, 1, 2, 3]) {
    const r = traceAttentionProbe(choice)
    assert.deepEqual(r.nextPrefix, ['BOS', 'the', 'dog'])
    // At dog, qA = 0 makes A uniform. B scores BOS/the/dog as [2, 2, 4].
    const headA = 1 / 3
    const headB = (2 * Math.exp(2) + 2 * Math.exp(4)) / (2 * Math.exp(2) + Math.exp(4))
    close(r.afterAppend.projected[0], headA + headB)
    close(r.afterAppend.projected[1], headA - headB)
    if (r.word === 'dog') assert.deepEqual(r.afterAppend.projected, r.prefixes[2].projected)
    else assert.notDeepEqual(r.afterAppend.projected, r.prefixes[2].projected)
  }
})

