import { readingSources } from '../lessons/reading/sources'
import type { Pair, PaperNode } from './types'
const p = (en: string, zh: string): Pair => [en, zh]
const f = (v: number) => String(Number(v.toFixed(3)))
const inputs: Record<string, number> = { cats: 1, dogs: -1, sleep: 0.2, here: 0.8, there: -0.8 }
const sentences = [
  ['cats', 'sleep', 'here'],
  ['cats', 'sleep', 'there'],
  ['dogs', 'sleep', 'here'],
]

function scan(words: readonly string[]) {
  let h = 0
  return words.map((word) => (h = Math.tanh(inputs[word] + 0.5 * h)))
}
export function traceAnnotation(choice: number) {
  const words = sentences[choice]
  const forward = scan(words)
  const backward = scan([...words].reverse()).reverse()
  return { words, forward, backward, middle: [forward[1], backward[1]] }
}
const coordinates = (row: number[]) => '[' + row.map(f).join(', ') + ']'
export const bidirectionalNode: PaperNode = {
  sources: readingSources('bahdanau'),
  id: 'bidir-annotations',
  section: 'Bahdanau · §3.2',
  title: p(
    'How can a source word carry information from both sides?',
    '原文中的一个词怎样同时带上左右两边的信息？',
  ),
  intro: p(
    'The encoder leaves a note at “sleep”. Change only the word before or after it. Two one-coordinate recurrent readers make the change visible. The paper pairs two gated recurrent networks.',
    '编码器要在 sleep 处留下一份笔记。只换它前面或后面的词，看两位各带一个数的循环读者怎样改变笔记。原论文把两个门控循环网络的状态按位置拼接。',
  ),
  control: p('Source sentence', '原句'),
  options: sentences.map((words) => p(words.join(' '), words.join(' '))),
  needs: [
    {
      id: 'lang-carry',
      ask: p(
        'How does one direction carry a previous number to the next word?',
        '单独看一个方向，上一步的数怎样传给下一个词？',
      ),
      apply: (choice) => {
        const r = traceAnnotation(choice)
        return p(
          'At sleep the forward reader carries ' +
            f(r.forward[0]) +
            ', adds half of it to 0.2, then takes tanh to get ' +
            f(r.forward[1]) +
            '.',
          '读到 sleep，正向读者把上一步的 ' +
            f(r.forward[0]) +
            ' 乘一半，加上 0.2，再取 tanh，得到 ' +
            f(r.forward[1]) +
            '。',
        )
      },
    },
  ],
  run(choice) {
    const { words, forward, backward, middle } = traceAnnotation(choice)
    const title = (en: string, zh: string) => p(en, zh)
    const scanRows = (direction: 'forward' | 'backward') => {
      const states = direction === 'forward' ? forward : backward
      return (direction === 'forward' ? [0, 1, 2] : [2, 1, 0]).map((i) => {
        const previous = states[i + (direction === 'forward' ? -1 : 1)] ?? 0
        return {
          label: p(words[i], words[i]),
          value: 'tanh(' + f(inputs[words[i]]) + ' + 0.5 × ' + f(previous) + ') = ' + f(states[i]),
        }
      })
    }
    const baseline = traceAnnotation(0).middle
    const result = coordinates(middle)
    return {
      frames: [
        {
          title: title('Read left to right', '从左往右读'),
          detail: p(
            'Start the state at zero. Each word adds its input coordinate to half the preceding state before tanh. Stop at sleep and note the result.',
            '初始状态为零。每个词把自己的坐标加上前一状态的一半，再取 tanh。读到 sleep 时，记下那个数。',
          ),
          rows: scanRows('forward'),
        },
        {
          title: title('Read the same positions in reverse', '沿同一组位置从右往左读'),
          detail: p(
            'A second reader starts at the far right. Here its weights match the first reader for easy comparison. A trained bidirectional encoder can learn separate weights.',
            '另一位读者从最右端出发。为了方便手算，两位读者用相同权重；训练双向编码器时，两组权重可以分别学习。',
          ),
          rows: scanRows('backward'),
        },
        {
          title: title('Join the states at the same position', '在同一个词的位置拼接两个状态'),
          detail: p(
            'Each source word gets one row with two coordinates. The decoder can score and mix these rows at every target step.',
            '每个源词得到一行两个坐标。解码器每写一个译词，都可以给这些行重新打分和加权。',
          ),
          rows: words.map((w, i) => ({
            label: p(w, w),
            value: coordinates([forward[i], backward[i]]),
          })),
        },
        {
          title: title('Compare the middle word with the original sentence', '将中间词与原句对照'),
          detail: p(
            'Changing the right neighbor only affects the backward coordinate of sleep. Changing the left neighbor only affects its forward coordinate. Switch the sentence to test both predictions.',
            '只换右边的邻词，sleep 只有反向坐标会变；只换左边的邻词，只有正向坐标会变。切换原句可以逐一检验。',
          ),
          rows: [
            { label: p('cats sleep here', 'cats sleep here'), value: coordinates(baseline) },
            { label: p('Selected middle row', '所选原句的中间行'), value: result },
            {
              label: p('Change in each coordinate', '两个坐标各自的变化'),
              value: coordinates(middle.map((v, i) => v - baseline[i])),
            },
          ],
        },
      ],
      question: p(
        'Which two-coordinate note reaches the decoder for “sleep”?',
        'sleep 最终交给解码器的是哪一行双向笔记？',
      ),
      answers: [
        p(result, result),
        p(coordinates([...middle].reverse()), coordinates([...middle].reverse())),
        p(coordinates([middle[0] + middle[1]]), coordinates([middle[0] + middle[1]])),
      ],
      correct: 0,
      reason: p(
        'At the same source position, concatenate the forward ' +
          f(middle[0]) +
          ' and backward ' +
          f(middle[1]) +
          ', preserving their order: ' +
          result +
          '.',
        '在同一个源词位置，先放正向的 ' +
          f(middle[0]) +
          '，再接上反向的 ' +
          f(middle[1]) +
          '，得到 ' +
          result +
          '。',
      ),
    }
  },
}
