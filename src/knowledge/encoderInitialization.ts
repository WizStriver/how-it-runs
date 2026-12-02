// @Author: XieBaoBin

import {
  encodeText,
  encoderVocabulary,
  initialTable,
  traceEncoder,
  type WordTable,
} from './encoder'
import type { Pair, PaperNode } from './types'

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

// The seeded coordinates have two decimals. One update and pooling a two-word
// document can require seven decimal places when the resulting vectors are scored.
export const formatInitializationNumber = (value: number) => String(Number(value.toFixed(7)))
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
      'Hand-filled example',
      '手填示例',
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
      `Random draw · seed ${seededInitSeed}`,
      `随机取数 · 种子 ${seededInitSeed}`,
    ],
    short: [`Random seed = ${seededInitSeed}`, `随机种子 ${seededInitSeed}`],
    table: seededInitialTable(seededInitSeed),
    provenance: [
      `The generator draws six numbers between −0.75 and 0.75 and rounds each to two decimal places. The first pair goes to rich, the next to cocoa, and the last to berry. Seed ${seededInitSeed} repeats the same six draws every time.`,
      `让程序在 −0.75 到 0.75 之间取六个数，每个保留两位小数。前两个给 rich，中间两个给 cocoa，最后两个给 berry。种子固定为 ${seededInitSeed}，每次重做都会取到同样的六个数。`,
    ],
  },
  {
    id: 'reused-trained',
    label: [
      'Reuse the previous update',
      '沿用上次训练的结果',
    ],
    short: ['Reused v1 table', '沿用上次参数 v1'],
    table: reusedTrainedTable,
    provenance: [
      `Start with the hand-filled table and train it once on the coffee labels. Save the six resulting numbers and use them as the starting table here. Cocoa already scores ${formatInitializationNumber(reusedBefore.positive)} against rich, ahead of berry at ${formatInitializationNumber(reusedBefore.negative)}.`,
      `先用咖啡标签把手填的那张表训练一步，保存更新后的六个数，再把它们填作这次的起点。用 rich 查询，cocoa 起步就有 ${formatInitializationNumber(reusedBefore.positive)} 分，领先得 ${formatInitializationNumber(reusedBefore.negative)} 分的 berry。`,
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
const list = (v: readonly number[]) => '[' + v.map(formatInitializationNumber).join(', ') + ']'
const row = (label: Pair, value: string, valueZh?: string) => ({
  label,
  value,
  ...(valueZh !== undefined && { valueZh }),
})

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
    'Keep “rich” and its count [1, 0, 0] fixed. Try three ways to fill the word table, then follow the same training example from its first score through to the search results.',
    '输入始终是 rich，计数也始终是 [1, 0, 0]。试试用三种方式填这张词表，再用同一个样本训练一步，看看起点怎样影响打分和检索结果。',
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
            'The 1 in [1, 0, 0] tells you to read the first row, labeled rich. Read across to find its x and y. Switch the starting table and try the same lookup again.',
            '[1, 0, 0] 的第一个格子是 1，就读表里 rich 所在的第一行。这行的两个数分别是它的横、纵坐标。换一张起始表，再用同样的计数读一次。',
          ),
          rows: [
            row(
              p('Source of these six numbers', '这六个数的来源'),
              preset.provenance[0],
              preset.provenance[1],
            ),
            row(
              p('Axis convention', '坐标轴约定'),
              `In this table, berry starts at ${list(startTable[2])}. Its x and y give its position on the plot. Neither axis has an assigned flavor unit.`,
              `这张表里，berry 从 ${list(startTable[2])} 出发。两个数给出它在图上的横、纵坐标，两条轴都没有指定的风味单位。`,
            ),
            row(
              p('Count for “rich” → row 0 lookup', 'rich 的计数 → 读第一行'),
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
            '用同一条人工标注检验当前起始表：查询 rich、正例 cocoa、负例 berry。不同初值会算出不同的初始点积与铰链损失。',
          ),
          rows: [
            row(
              p('Query · positive (“rich” · “cocoa”)', '查询 · 正例（rich · cocoa）'),
              list(before.q.vector) +
                ' · ' +
                list(before.p.vector) +
                ' = ' +
                formatInitializationNumber(before.positive),
            ),
            row(
              p('Query · negative (“rich” · “berry”)', '查询 · 负例（rich · berry）'),
              list(before.q.vector) +
                ' · ' +
                list(before.n.vector) +
                ' = ' +
                formatInitializationNumber(before.negative),
            ),
            row(
              p('Hinge loss before update', '更新前铰链损失'),
              'max(0, 0.5 − ' +
                formatInitializationNumber(before.positive) +
                ' + ' +
                formatInitializationNumber(before.negative) +
                ') = ' +
                formatInitializationNumber(before.loss),
            ),
          ],
        },
        {
          title: p(
            'Apply one training step to all six parameters',
            '用同一规则把六个参数更新一步',
          ),
          detail: p(
            'The target is for cocoa to outscore berry by at least 0.5. If the gap is too small, subtract half of each row’s gradient from its old coordinates, using the old table for all three calculations. Once the gap reaches the target, this example leaves the table in place.',
            '目标是让 cocoa 至少比 berry 高 0.5 分。差距不够时，用旧表算出每行的梯度，再从旧坐标减去梯度的一半。三行都用同一张旧表来算。分差达到目标，这个样本就让三个点留在原处。',
          ),
          rows: [
            ...encoderVocabulary.map((word, j) =>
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
                .map(formatInitializationNumber)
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
            'Use the updated table for both the query and the documents. For a document with two tags, average their coordinates. Score each document against rich and compare the order below with the order before training.',
            '用更新后的同一张表查查询词，也查文档里的词。文档有两个词时，取两个坐标的平均。再跟 rich 算点积，看看现在排在前面的文档和训练前有什么不同。',
          ),
          rows: trace.ranked.map((doc, rank) =>
            row(
              plain(rank + 1 + ' · ' + doc.text),
              list(trace.query.vector) +
                ' · ' +
                list(doc.vector) +
                ' = ' +
                formatInitializationNumber(doc.score),
            ),
          ),
        },
      ],
      question: p(
        'The count for rich is still [1, 0, 0]. Where did its starting coordinates come from in the table you selected?',
        'rich 的计数仍是 [1, 0, 0]。在你选的这张表里，它的起始坐标是多少，又是怎么来的？',
      ),
      answers: initPresets.map(({ table, label }) => {
        const coordinates = list(encodeText('rich', table).vector)
        return p(coordinates + ' · ' + label[0], coordinates + ' · ' + label[1])
      }),
      correct: index,
      reason: p(
        'From ' +
          preset.short[0] +
          ', the [1, 0, 0] lookup selects rich = ' +
          list(lookup.vector) +
          '. Running one shared training step yields rich = ' +
          list(updatedRich) +
          ', changing loss from ' +
          formatInitializationNumber(before.loss) +
          ' to ' +
          formatInitializationNumber(trace.after.loss) +
          ', with “' +
          top.text +
          '” ranked first (' +
          formatInitializationNumber(top.score) +
          ').',
        '在「' +
          preset.short[1] +
          '」下，[1, 0, 0] 选中 rich = ' +
          list(lookup.vector) +
          '。跑完同一轮训练更新后 rich 变为 ' +
          list(updatedRich) +
          '，损失从 ' +
          formatInitializationNumber(before.loss) +
          ' 变为 ' +
          formatInitializationNumber(trace.after.loss) +
          '，更新后排名第一的是 ' +
          top.text +
          '（得分 ' +
          formatInitializationNumber(top.score) +
          '）。',
      ),
    }
  },
}
