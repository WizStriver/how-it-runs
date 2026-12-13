import { readingSources } from '../lessons/reading/sources'
import type { Pair, PaperNode } from './types'
const p = (en: string, zh: string): Pair => [en, zh]
const f = (v: number) => String(Number(v.toFixed(3)))
export const inputs: Record<string, number> = { cats: 1, dogs: -1, sleep: 0.2, here: 0.8, there: -0.8 }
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
  view: { figure: () => import('../lessons/reading/PaperEvidence').then(m => m.TwoReaders) },
  section: 'Bahdanau · §3.2',
  title: p(
    'How can a source word carry information from both sides?',
    '原文中的一个词怎样同时带上左右两边的信息？',
  ),
  intro: p(
    'In “cats sleep here”, who sleeps? Where? One reader starts from “cats”, the other from “here”. What does each know when they reach “sleep”? Swap one neighbor to find out.',
    '读 cats sleep here（猫在这里睡觉），谁在睡？在哪睡？一个人从 cats 开始，另一个人从 here 开始。读到 sleep 时，各知道了什么？换掉一边的词试试。',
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
    const [left, , right] = words
    const [middleLeft, middleRight] = middle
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
            `We assign small numbers by hand. Start at 0, add each word’s number to half the last result, then squeeze it between −1 and 1 with tanh. At “sleep” you have seen only “${left}” and “sleep”.`,
            `每个词的数由我们先填好。从 0 出发，每到一词，把它的数加上前一次结果的一半，再用 tanh 压到 −1 和 1 之间。到 sleep 时，只读过 ${left} 和 sleep。`,
          ),
          rows: scanRows('forward'),
        },
        {
          title: title('Read the same positions in reverse', '沿同一组位置从右往左读'),
          detail: p(
            `Start again at 0 on the right. At “sleep”, this reader has already seen “${right}”. We use the same rule both ways for comparison. The paper trains two separate readers with gates.`,
            `从右边重新记 0。读到 sleep 时，这个人已经读过 ${right}。为了方便比较，两人用同一条规则。论文里分别训练两个带门的循环网络。`,
          ),
          rows: scanRows('backward'),
        },
        {
          title: title('Join the states at the same position', '在同一个词的位置拼接两个状态'),
          detail: p(
            `Put the two readings side by side at “sleep”. The first number (${f(middleLeft)}) carries a clue about who, and the second (${f(middleRight)}) carries a clue about where. Keep both for the translator.`,
            `把 sleep 处两个人的读数并排写下。第一个数 ${f(middleLeft)} 带着“谁”的线索，第二个数 ${f(middleRight)} 带着“在哪”的线索。两份都留给翻译器。`,
          ),
          rows: words.map((w, i) => ({
            label: p(w, w),
            value: coordinates([forward[i], backward[i]]),
          })),
        },
        {
          title: title('Compare the middle word with the original sentence', '将中间词与原句对照'),
          detail: p(
            'Swap “here” for “there”. Only the reader coming from the right can notice that swap by the time they reach “sleep”. Now swap “cats” for “dogs”. Which number stays put?',
            '把 here 换成 there。到达 sleep 时，只有从右边来的人能察觉这个变化。再把 cats 换成 dogs，哪一个数会保持不动？',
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
