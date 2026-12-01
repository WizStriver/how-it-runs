import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { courseEntries, routeFor } from './catalog'
import { bookUnits } from './units'
import type { Figure, Unit } from './types'

function numericState(f: Figure): number[] {
  switch (f.kind) {
    case 'bars':
      assert.equal(f.values.length, f.labels.length)
      return f.values
    case 'grid':
      assert.ok(f.values.length && f.values[0].length)
      for (const row of f.values) assert.equal(row.length, f.values[0].length)
      for (const [r, c] of f.active ?? [])
        assert.ok(f.values[r]?.[c] !== undefined)
      return f.values.flat()
    case 'lines':
      assert.ok(f.x.length && f.series.length)
      if (f.focus !== undefined)
        assert.ok(
          Number.isInteger(f.focus) && f.focus >= 0 && f.focus < f.x.length,
        )
      for (const s of f.series) assert.equal(s.values.length, f.x.length)
      return [...f.x, ...f.series.flatMap((s) => s.values)]
    case 'table':
      for (const row of f.rows) assert.equal(row.length, f.head.length)
      if (f.highlight !== undefined)
        assert.ok(f.highlight >= 0 && f.highlight < f.rows.length)
      return f.rows.flat().filter((c): c is number => typeof c === 'number')
    case 'network':
      if (f.weights)
        f.weights.forEach((w, i) => {
          assert.equal(w.length, f.layers[i + 1].length)
          for (const row of w) assert.equal(row.length, f.layers[i].length)
        })
      return [...f.layers.flat(), ...(f.weights ?? []).flat(2)]
  }
}
function presets(u: Unit) {
  for (const knob of u.controls) {
    assert.ok(knob.initial >= knob.min && knob.initial <= knob.max, u.slug)
    for (const value of [knob.initial, knob.max]) {
      const ticks = (value - knob.min) / knob.step
      assert.ok(
        Math.abs(ticks - Math.round(ticks)) < 1e-8,
        u.slug + ' / ' + knob.label[0],
      )
    }
  }
  const defaults = u.controls.map((k) => k.initial)
  return [
    defaults,
    u.controls.map((k) => k.min),
    u.controls.map((k) => k.max),
    ...u.controls.flatMap((k, i) =>
      [k.min, k.max].map((v) => defaults.map((d, j) => (j === i ? v : d))),
    ),
  ]
}
test('book order, direct routes and bilingual practice locators agree', () => {
  assert.deepEqual(
    bookUnits.map((u) => u.slug),
    courseEntries.map((u) => u.slug),
  )
  assert.equal(new Set(bookUnits.map((u) => u.slug)).size, bookUnits.length)
  const read = (suffix: string) =>
    readFileSync(
      new URL(
        '../../../docs/lessons/nielsen-practice' + suffix + '.md',
        import.meta.url,
      ),
      'utf8',
    )
      .split(/\r?\n/)
      .filter((line) => line.startsWith('| `chap'))
      .map((line) => {
        const [, loc, , , route] = line
          .split('|')
          .map((cell) => cell.trim().replace(/^`|`$/g, ''))
        return [loc, route]
      })
  const groups = read('')
  assert.deepEqual(groups, read('.zh-CN'))
  assert.equal(new Set(groups.map((r) => r[0])).size, 38)
  for (const [location, route] of groups) {
    const u = bookUnits.find((u) => '/#' + routeFor(u.slug) === route)
    assert.ok(u && location.startsWith('chap' + u.chapter + '.html#'))
  }
})
test('both languages draw the same finite data for all book experiments and control boundaries', () => {
  for (const unit of bookUnits)
    for (const params of presets(unit)) {
      const en = unit.frames(params, (s) => s),
        zh = unit.frames(params, (_, s) => s)
      assert.equal(en.length, zh.length)
      assert.ok(en.length >= 4)
      en.forEach((f, i) => {
        const note = unit.slug + ' / ' + params.join(',') + ' / step ' + i
        assert.doesNotMatch(
          JSON.stringify(f),
          /\p{Script=Han}|\bNaN\b|\bundefined\b/u,
          note,
        )
        assert.equal(f.figure.kind, zh[i].figure.kind, note)
        const numbers = numericState(f.figure)
        assert.ok(numbers.every(Number.isFinite), note)
        assert.deepEqual(numbers, numericState(zh[i].figure), note)
      })
    }
})
test('feedback selection can reverse the measured decision and zero reports have no defined rate', () => {
  const unit = bookUnits.find((u) => u.slug === 'feedback')!
  const rates = (p: number[]) => unit.frames(p, (s) => s)[2].figure
  const f = rates([40, 25])
  assert.equal(f.kind, 'table')
  if (f.kind === 'table')
    assert.deepEqual(
      f.rows.map((row) => row.slice(1)),
      [
        ['74%', '70.4%'],
        ['77.9%', '85.6%'],
      ],
    )
  const empty = rates([100, 0])
  assert.ok(empty.kind === 'table' && empty.rows[1][1] === 'No feedback')
})
