import type { Pair } from './types'
import type { QuestionResult } from './lesson-questions'

export const text = (en: string, zh: string): Pair => [en, zh]
export const fmt = (n: number) => String(Number(n.toFixed(3)))
export const same = (value: string | number): Pair => [String(value), String(value)]
export const list = (values: readonly number[]) => '[' + values.map(fmt).join(', ') + ']'
export const percent = (n: number) => fmt(100 * n) + '%'

export function check(
  prompt: Pair,
  answer: Pair,
  others: Pair[],
  reason: Pair,
  choice?: number,
): QuestionResult {
  const options = others.filter(
    (option, i) =>
      option[0] !== answer[0] && others.findIndex((item) => item[0] === option[0]) === i,
  )
  if (!options.length)
    options.push(text('The inputs leave this undetermined', '这些输入无法确定结果'))
  const correct = [...answer[0]].reduce((sum, c) => sum + c.charCodeAt(0), 0) % (options.length + 1)
  options.splice(correct, 0, answer)
  return { choice, check: { question: prompt, answers: options, correct, reason } }
}
