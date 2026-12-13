import assert from 'node:assert/strict'
import test from 'node:test'
import { bookUnits } from './units'
import { bookNodes } from '../../knowledge/book'
import { ch3, fitPolyRegularized } from './ch3'
import { type Translate } from './types'

const en: Translate = a => a
const zh: Translate = (_,b) => b
test('every book frame can be worked in either language, including every inspection option', () => {
  for (const unit of bookUnits) {
    for (const controls of ['min','initial','max'] as const) {
      const inputs = unit.controls.map(k=>k[controls])
      for (const t of [en,zh]) {
        for (const frame of unit.frames(inputs,t)) {
          const choices = frame.probe?.choices ?? [{rows:[]}]
          assert.ok(choices.length > 0, unit.slug)
          for (const choice of choices) {
            const operations = [...choice.rows,...(frame.work ?? [])]
            assert.ok(operations.length>=2,unit.slug+' '+frame.title)
            for (const {label,input,result} of operations) {
              const text=label+input+result
              assert.ok(label && input && String(result), text)
              assert.doesNotMatch(text,/undefined|NaN|Infinity|~\{/)
              if (t===en) assert.doesNotMatch(text,/[\u4e00-\u9fff]/)
            }
          }
        }
      }
    }
  }
  for (const node of bookNodes) {
    assert.ok(node.view?.figure, node.id)
    for (const [i] of node.options.entries()) for (const step of node.run(i).frames) {
      assert.ok('panels' in step && Array.isArray(step.panels) && step.panels.length >= 2)
    }
  }
})

test('the validation curve follows the selected learning rate on a held-out target', () => {
  const lesson = ch3.find(unit => unit.slug==='ch3-hyperparams-splits')!
  for (const eta of [0.05, 0.5, 1.35, 2]) {
    const figure = lesson.frames([eta,2,1],en)[1].figure
    assert.equal(figure.kind,'lines')
    for (const epoch of figure.x) {
      const predicted = 1 - (1 - eta / 2) ** epoch
      const loss = (predicted - 0.75) ** 2 / 4
      assert.ok(Math.abs(loss - figure.series[1].values[epoch])<1e-10)
    }
  }
})

test('each final coefficient reproduces the real update and the selected curve height', () => {
  for (const mode of ['none','l1','l2'] as const) {
    const fit = fitPolyRegularized(mode,0.34,0.12)
    for(const [i,{weight,gradient,next}] of fit.finalStep.entries()) {
      const raw = weight - 0.25 * gradient
      const amount = i === 0 ? 0 : 0.25 * 0.34 / 7
      const expected = mode==='l1' ? Math.sign(raw) * Math.max(0,Math.abs(raw) - amount)
        : mode==='l2' ? raw - amount * weight : raw
      assert.ok(Math.abs(expected - next) < 1e-12)
    }
    // P0 through P6 at 1/2 from the standard polynomial expansions.
    const atHalf = [1,0.5,-0.125,-0.4375,-0.2890625,0.08984375,0.3232421875]
    const sum=atHalf.reduce((s,x,i)=>s+x*fit.weights[i],0)
    assert.ok(Math.abs(sum-fit.predY[6])<=0.0005)
  }
})
