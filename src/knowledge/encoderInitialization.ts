// @Author: XieBaoBin

import {
  encodeText,
  initialTable,
  traceEncoder,
  type WordTable,
} from './encoder'
import type { Pair, PaperNode } from './types'

export const initVocabulary = ['rich', 'cocoa', 'berry'] as const
export const seededInitSeed = 7

/**
 * Deterministic 32-bit LCG (Numerical Recipes parameters) generating 6 coordinates
 * in [-0.75, 0.75] rounded to two decimals for reproducible random initialization.
 */
export function seededInitialTable(seed: number = seededInitSeed): WordTable {
  let state = seed >>> 0
  const draw = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    const unit = state / 2 ** 32
    return Math.round((unit * 1.5 - 0.75) * 100) / 100
  }
  return [
    [draw(), draw()],
    [draw(), draw()],
    [draw(), draw()],
  ]
}

const f = (n: number) => String(Number(n.toFixed(3)))
export const reusedTrainedTable: WordTable = traceEncoder(2, initialTable).trained
const reusedBefore = traceEncoder(2, reusedTrainedTable).before

export interface InitPreset {
  id: 'hand-filled' | 'seeded-random' | 'reused-trained'
  label: Pair
  short: Pair
  table: WordTable
  provenance: Pair
}

export const initPresets: readonly InitPreset[] = [
  {
    id: 'hand-filled',
    label: [
      'Hand-filled example (axes + berry midpoint)',
      '手填教学示例（坐标轴 + berry 中点）',
    ],
    short: ['Hand-filled v0', '手填示例 v0'],
    table: initialTable,
    provenance: [
      'Set by hand for clean mental math: rich = [1, 0], cocoa = [0, 1], and berry = [0.5, 0.5] sits at their midpoint for demonstration so rich · berry = 0.5 starts ahead of rich · cocoa = 0.',
      '为方便心算手填的演示初值：rich = [1, 0]、cocoa = [0, 1]，故意把 berry = [0.5, 0.5] 摆在两者中点，好让 rich · berry = 0.5 一开始超过 rich · cocoa = 0。',
    ],
  },
  {
    id: 'seeded-random',
    label: [
      `Seeded random init (LCG seed = ${seededInitSeed})`,
      `可复现随机初始化（LCG 种子 ${seededInitSeed}）`,
    ],
    short: [`Random seed = ${seededInitSeed}`, `随机种子 ${seededInitSeed}`],
    table: seededInitialTable(seededInitSeed),
    provenance: [
      `Generated reproducibly by state = (1664525 × state + 1013904223) mod 2^32 from seed = ${seededInitSeed}, scaled to [-0.75, 0.75] (rounded to 0.01). No hand-picked midpoint is used.`,
      `由确定性同余公式 state = (1664525 × state + 1013904223) mod 2^32 从种子 ${seededInitSeed} 算出，映射到 [-0.75, 0.75] 并保留两位小数，没有人为指定的中点安排。`,
    ],
  },
  {
    id: 'reused-trained',
    label: [
      'Reuse a trained table (previous step snapshot)',
      '沿用上次训练的参数（前一步冻结快照）',
    ],
    short: ['Reused v1 table', '沿用上次参数 v1'],
    table: reusedTrainedTable,
    provenance: [
      `Directly reuses traceEncoder(2).trained from the earlier step of this same example (rich · cocoa = ${f(reusedBefore.positive)}, rich · berry = ${f(reusedBefore.negative)}, loss = ${f(reusedBefore.loss)}). Real pretrained weights are the same idea at larger scale: many prior updates on a big corpus.`,
      `直接复用本例上一轮训练算出的冻结快照 traceEncoder(2).trained（rich · cocoa = ${f(reusedBefore.positive)}、rich · berry = ${f(reusedBefore.negative)}、损失 = ${f(reusedBefore.loss)}）。真实项目里沿用预训练权重也是同理，只是把这类梯度更新在大语料上跑过很多轮。`,
    ],
  },
] as const

export function traceInitialization(choice: number) {
  const index = Math.max(0, Math.min(initPresets.length - 1, Math.trunc(choice)))
  const preset = initPresets[index]
  const startTable = preset.table
  const lookup = encodeText('rich', startTable)
  const trace = traceEncoder(2, startTable)
  return { index, preset, startTable, lookup, trace }
}

const p = (en: string, zh: string): Pair => [en, zh]
const list = (v: readonly number[]) => '[' + v.map(f).join(', ') + ']'
const row = (label: Pair, value: string, valueZh?: string) => ({
  label,
  value,
  ...(valueZh !== undefined && { valueZh }),
})

function checkpointAnswer(index: number): Pair {
  const run = traceInitialization(index)
  const summary =
    list(run.lookup.vector) +
    ' → ' +
    list(run.trace.trained[0]) +
    ' · '
  return [
    summary + `loss ${f(run.trace.before.loss)} → ${f(run.trace.after.loss)}`,
    summary + `损失 ${f(run.trace.before.loss)} → ${f(run.trace.after.loss)}`,
  ]
}

export const encoderInitializationNode: PaperNode = {
  view: {
    figure: () =>
      import('./EncoderInitializationFigure').then(
        (m) => m.EncoderInitializationFigure,
      ),
  },
  id: 'encoder-initialization',
  section: 'Vector search · Encoder',
  title: p(
    'Why did the six starting numbers take those values?',
    '这六个初始坐标为什么正好是这些数？',
  ),
  intro: p(
    'The six numbers in v0 are not flavor measurements on fixed axes. Compare the main hand-filled demo table against a reproducible random seed and a reused trained snapshot on the exact same “rich” count [1, 0, 0] and training step.',
    'v0 里的六个数并不是固定风味坐标轴上的测量值。把同一条 rich 计数 [1, 0, 0] 与同一次正负例训练分别放到手填示例、可复现随机初值和沿用上次训练的参数上，对照看看什么变了、什么没变。',
  ),
  control: p('Starting 3×2 table', '起始 3×2 参数表'),
  options: initPresets.map((preset) => preset.label),
  needs: [],
  run(choice) {
    const { index, preset, startTable, lookup, trace } =
      traceInitialization(choice)
    const before = trace.before
    const updatedRich = trace.trained[0]
    const top = trace.ranked[0]
    const plain = (text: string) => p(text, text)

    return {
      frames: [
        {
          title: p(
            'Same count [1, 0, 0], different starting coordinates',
            '同样的计数 [1, 0, 0]，读出不同的初始坐标',
          ),
          detail: p(
            'Neither x nor y carries any assigned flavor unit. Keeping the vocabulary order [rich, cocoa, berry], the input “rich” always produces the same count vector [1, 0, 0]; switching the 3×2 table only changes which two numbers row 0 stores.',
            'x 轴与 y 轴都没有预先绑定风味单位。只要词表顺序仍是 [rich, cocoa, berry]，输入 rich 就永远先变成计数 [1, 0, 0]；换一组初值，变的只是第 0 行里存的那两个数。',
          ),
          rows: [
            row(
              p('Source of these six numbers', '这六个数的来源'),
              preset.provenance[0],
              preset.provenance[1],
            ),
            row(
              p('Axis convention', '坐标轴约定'),
              'x and y have no assigned flavor units; berry = [0.5, 0.5] in v0 is only a demo midpoint.',
              'x 与 y 轴没有指定风味单位；v0 把 berry 设成 [0.5, 0.5] 只是演示用的中点安排。',
            ),
            row(
              p('Count for “rich” → row 0 lookup', 'rich 的计数 → 第 0 行查表'),
              list(lookup.counts) + ' → ' + list(lookup.vector),
            ),
          ],
        },
        {
          title: p(
            'Score the same labeled triple before training',
            '训练前用同一条正负例算初始得分',
          ),
          detail: p(
            'We test the selected starting table on the exact same label: query “rich”, positive “cocoa”, negative “berry”. Different initial numbers create different starting dot products and hinge loss.',
            '用同一条人工标注检验当前起始表：查询 rich、正例 cocoa、负例 berry。不同初值会算出不同的初始点积与合页损失。',
          ),
          rows: [
            row(
              p('Query · positive (“rich” · “cocoa”)', '查询 · 正例（rich · cocoa）'),
              list(before.q.vector) +
                ' · ' +
                list(before.p.vector) +
                ' = ' +
                f(before.positive),
            ),
            row(
              p('Query · negative (“rich” · “berry”)', '查询 · 负例（rich · berry）'),
              list(before.q.vector) +
                ' · ' +
                list(before.n.vector) +
                ' = ' +
                f(before.negative),
            ),
            row(
              p('Hinge loss before update', '更新前合页损失'),
              'max(0, 0.5 − ' +
                f(before.positive) +
                ' + ' +
                f(before.negative) +
                ') = ' +
                f(before.loss),
            ),
          ],
        },
        {
          title: p(
            'Apply one training step to all six parameters',
            '用同一规则把六个参数更新一步',
          ),
          detail: p(
            'Calling traceEncoder(2, startTable) runs the exact same hinge-loss gradient step (rate = 0.5). Whenever loss > 0, rich shifts toward cocoa − berry, cocoa toward rich, and berry away from rich; when the reused trained table already satisfies the 0.5 margin, the gradient is zero.',
            '调用共享的 traceEncoder(2, startTable) 执行完全相同的梯度更新（步长 0.5）。只要初始损失大于 0，rich 会被拉向 cocoa − berry、cocoa 靠近 rich、berry 远离 rich；当沿用的已训练表已满足 0.5 间隔时，梯度为零。',
          ),
          rows: [
            ...initVocabulary.map((word, j) =>
              row(
                plain(word + ' · v0 → v1'),
                list(startTable[j]) +
                  ' − 0.5 × ' +
                  list(before.gradient[j]) +
                  ' = ' +
                  list(trace.trained[j]),
              ),
            ),
            row(
              p('After update · pos / neg / loss', '更新后 · 正例分 / 负例分 / 损失'),
              [trace.after.positive, trace.after.negative, trace.after.loss]
                .map(f)
                .join(' / '),
            ),
          ],
        },
        {
          title: p(
            'Encode documents after the update and compare ranking',
            '更新后重新编码文档并比较检索排名',
          ),
          detail: p(
            'Re-encoding stored texts with the trained table always follows the exact same pooling and dot-product rule, regardless of whether v0 was hand-filled for teaching, drawn from a reproducible random seed, or reused from a previously trained table (in real pipelines, pretrained weights come from running many prior updates over a large corpus).',
            '无论六个初值来自手填示例、可复现随机种子，还是沿用上次训练得到的参数，更新后对库内文档取平均并按点积排序的规则始终相同（实际工程里的预训练权重，本质上就是在大语料上先跑过大量此类更新后冻结的参数表）。',
          ),
          rows: trace.ranked.map((doc, rank) =>
            row(
              plain(rank + 1 + ' · ' + doc.text),
              list(trace.query.vector) +
                ' · ' +
                list(doc.vector) +
                ' = ' +
                f(doc.score),
            ),
          ),
        },
      ],
      question: p(
        'Under the selected starting table, what is the “rich” coordinate before and after one training step, and how does the hinge loss change?',
        '在当前选中的起始表下，训练前后的 rich 坐标和合页损失各是什么？',
      ),
      answers: initPresets.map((_, i) => checkpointAnswer(i)),
      correct: index,
      reason: p(
        'From ' +
          preset.short[0] +
          ', the [1, 0, 0] lookup selects rich = ' +
          list(lookup.vector) +
          '. Running one shared training step yields rich = ' +
          list(updatedRich) +
          ', changing loss from ' +
          f(before.loss) +
          ' to ' +
          f(trace.after.loss) +
          ', with “' +
          top.text +
          '” ranked first (' +
          f(top.score) +
          ').',
        '在「' +
          preset.short[1] +
          '」下，[1, 0, 0] 选中 rich = ' +
          list(lookup.vector) +
          '。跑完同一轮训练更新后 rich 变为 ' +
          list(updatedRich) +
          '，损失从 ' +
          f(before.loss) +
          ' 变为 ' +
          f(trace.after.loss) +
          '，更新后排名第一的是 ' +
          top.text +
          '（得分 ' +
          f(top.score) +
          '）。',
      ),
    }
  },
}
