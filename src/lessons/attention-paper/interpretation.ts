import type { Pair, PaperNode } from './types'

const pair = (en: string, zh: string): Pair => [en, zh]

export const interpretation: PaperNode = {
  id: 'interpretation',
  title: pair('Does a bright attention cell explain a prediction?', '注意力图上最亮的一格，能解释预测吗？'),
  section: '§7 · Appendix',
  intro: pair('One head puts most of its weight on the first word. Test what that tells you about the number it passes forward.', '一个注意力头把大部分权重给了第一个词。这个信息够不够判断它会往后传什么数？'),
  control: pair('Values carried by the two words', '两个词各自携带的值'),
  options: [pair('Different · 2 and 8', '不同 · 2 和 8'), pair('Equal · 5 and 5', '相同 · 5 和 5')],
  needs: [{id: 'mix', ask: pair('How does each word contribute its share to one output?', '两个词分别贡献多少，怎样汇成一个输出？'),
    apply: choice => choice ? pair('Here 0.9 × 5 + 0.1 × 5 = 5. Swapping the shares also gives 5.', '这里 0.9 × 5 + 0.1 × 5 = 5，交换份额后也得到 5。') : pair('Here 0.9 × 2 + 0.1 × 8 = 2.6. Swapping the shares gives 7.4.', '这里 0.9 × 2 + 0.1 × 8 = 2.6，交换份额后得到 7.4。')}],
  run(choice) {
    const [a,b] = choice ? [5,5] : [2,8]
    const before = (0.9*a + 0.1*b).toFixed(1)
    const after = (0.1*a + 0.9*b).toFixed(1)
    return {
      frames: [
        { title: pair('Read one row of one head', '读一个头里的一行'),
          detail: pair('Rows ask questions. Columns identify the words that supply values. Read across the row to see where its total weight of one goes.', '每一行代表一个提问位置，每一列代表一个提供值的位置。沿着这行读，就知道总共一份的权重分到了哪里。'),
          rows: [{ label: pair('Values in columns A and B', 'A、B 两列的值'), value: '[' + a + ', ' + b + ']' }],
          heatmap: { rows: [pair('Query', '查询')], columns: [pair('A','A'),pair('B','B')], cells: [[0.9,0.1]] } },
        { title: pair('Swap the weights. Keep the values.', '交换权重，保留原值'),
          detail: pair('Compare both mixtures before any later layer is involved. The brightest cell moves from A to B in both experiments.', '先在后续层介入前，比较这两次混合。两组实验里，最亮的一格都从 A 移到了 B。'),
          heatmap: { rows: [pair('Original', '原来'),pair('Swapped', '交换后')], columns: [pair('A','A'),pair('B','B')], cells: [[0.9,0.1],[0.1,0.9]] },
          rows: [{ label: pair('Original mixture', '原混合值'), value: '0.9 × ' + a + ' + 0.1 × ' + b + ' = ' + before },
            { label: pair('Swapped mixture', '新混合值'), value: '0.1 × ' + a + ' + 0.9 × ' + b + ' = ' + after }] },
        { title: pair('Read the authors’ examples with this limit in mind', '带着这个边界读作者的可视化'),
          detail: pair('The arXiv appendix shows long-range links, references and different patterns across heads. These examples suggest hypotheses. A claim about the final translation also needs the values, remaining heads, later layers and an intervention. Section 7 proposes other modalities and local attention as future work.', 'arXiv 附录展示了远距离联系、指代以及不同头的模式，可用来提出假设。要判断最终译词的原因，还要看值、其余各头和后续层，再验证干预的影响。第 7 节把其他模态和局部注意力列为未来研究方向。'),
          rows: [{label: pair('Change in this head’s output', '本头输出的改变量'),value: (Number(after)-Number(before)).toFixed(1)}] },
      ],
      question: pair('The brightest cell moved. Did the value leaving this head change?', '最亮的一格移动了，这个头传出的值变了吗？'),
      answers: [pair('Yes, the mixture changed.', '变了，混合值不同。'), pair('No, the mixture stayed equal.', '没有，混合值相同。')],
      correct: choice ? 1 : 0,
      reason: pair('The head went from ' + before + ' to ' + after + ' with values [' + a + ', ' + b + ']. The weight map alone cannot determine the mixture.', '两个值是 [' + a + ', ' + b + ']，这个头的输出从 ' + before + ' 变成 ' + after + '。仅凭权重图无法确定混合结果。'),
    }
  },
}

