import type { Pair, PaperNode } from './types'

const pair = (en: string, zh: string): Pair => [en, zh]

export const interpretation: PaperNode = {
  id: 'interpretation',
  title: pair('Does a bright attention cell explain a prediction?', '注意力图上最亮的一格，能解释预测吗？'),
  section: '§7 · Appendix',
  intro: pair('A reader takes nine parts of word A and one part of B. If we swap those shares, must the result change? Try two words carrying different numbers, then make the numbers equal. Watch the bright square and the output separately.',
    '有个读者从 A 词取九份，从 B 词取一份。把九份和一份对调，读到的结果一定会变吗？让两个词先带不同的数，再带相同的数。分别盯住亮格和结果。'),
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
          detail: pair(`Read across one row. A gets 9 out of 10 parts, so its box is brighter. But 0.9 tells us how much to take. Look below the boxes for the numbers we take it from, A = ${a} and B = ${b}. One such reader is called an attention head.`,
            `横着看这一行。A 占十份里的九份，格子更亮。0.9 告诉我们取多少，还要看格子下面写着从什么数里取。这里 A 带 ${a}，B 带 ${b}。这样一个读者叫一个注意力头。`),
          rows: [{ label: pair('Values in columns A and B', 'A、B 两列的值'), value: '[' + a + ', ' + b + ']' }],
          heatmap: { rows: [pair('Query', '查询')], columns: [pair('A','A'),pair('B','B')], cells: [[0.9,0.1]] } },
        { title: pair('Swap the weights. Keep the values.', '交换权重，保留原值'),
          detail: pair(`First take nine tenths of ${a} and one tenth of ${b}. Now give B the larger share. The brightest box moves right. Compare ${before} with ${after} before passing either result to the rest of the model.`,
            `先取 ${a} 的十分之九，加上 ${b} 的十分之一。再让 B 拿到大份，亮格移到了右边。先别往后传，对比前后两次取到的数 ${before} 和 ${after}。`),
          heatmap: { rows: [pair('Original', '原来'),pair('Swapped', '交换后')], columns: [pair('A','A'),pair('B','B')], cells: [[0.9,0.1],[0.1,0.9]] },
          rows: [{ label: pair('Original mixture', '原混合值'), value: '0.9 × ' + a + ' + 0.1 × ' + b + ' = ' + before },
            { label: pair('Swapped mixture', '新混合值'), value: '0.1 × ' + a + ' + 0.9 × ' + b + ' = ' + after }] },
        { title: pair('What can we tell from the bright box?',
          '看见亮格，能下什么结论？'),
          detail: pair('The paper shows bright links between words far apart, including pronouns and possible referents. Test a link by changing it and checking the final translation. Other heads and later layers can change the effect. Section 7 also proposes local attention and work beyond text.',
            '论文附录中，代词和远处可能指代的词之间有亮格。要知道这条联系是否影响译文，可以改动它再检查最后译出的词，其他头和后续层也会起作用。第 7 节还提出了局部注意力和文本以外的研究方向。'),
          rows: [{label: pair('Change in this head’s output', '本头输出的改变量'),value: after + ' − ' + before + ' = ' + (Number(after)-Number(before)).toFixed(1)}] },
      ],
      question: pair('The brightest cell moved. Did the value leaving this head change?', '最亮的一格移动了，这个头传出的值变了吗？'),
      answers: [pair('Yes, the mixture changed.', '变了，混合值不同。'), pair('No, the mixture stayed equal.', '没有，混合值相同。')],
      correct: choice ? 1 : 0,
      reason: pair('The head went from ' + before + ' to ' + after + ' with values [' + a + ', ' + b + ']. The weight map alone cannot determine the mixture.', '两个值是 [' + a + ', ' + b + ']，这个头的输出从 ' + before + ' 变成 ' + after + '。仅凭权重图无法确定混合结果。'),
    }
  },
}
