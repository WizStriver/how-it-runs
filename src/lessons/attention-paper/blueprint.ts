import type { Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
export const settings = [
  { decoder: false, width: 512, heads: 8, hidden: 2048 },
  { decoder: true, width: 512, heads: 8, hidden: 2048 },
  { decoder: true, width: 1024, heads: 16, hidden: 4096 },
]
const outputShape = (i: number) => (settings[i].decoder ? 2 : 3) + ' × ' + settings[i].width

export const blueprint: PaperNode = {
  view: { figure: () => import('./ScalePictures').then(m => m.NetworkShape) },
  id: 'blueprint', section: '§3.1–3.3 · Table 3',
  title: p('What actually fits through the six-layer stack?', '真正的六层网络里，每一步要放多少个数？'),
  intro: p('Give each word a row of empty boxes. The reader needs three rows for the source sentence. The writer needs two for the translation so far. The model makes each row wider and then narrower. How many boxes must still fit at the end?',
    '给每个词画一排空格。读原文的机器需要三排，写译文的机器暂时需要两排。中途每排会先变宽再收窄。走到最后还得留多少格？'),
  control: p('Stack and model size', '堆栈与模型规格'),
  options: [p('Base encoder', '基础版编码器'), p('Base decoder', '基础版解码器'), p('Big decoder', '大模型解码器')],
  needs: [
    { id: 'multi-head', ask: p('How can several smaller heads produce one full-width row?', '多个较窄的头怎样合成完整的一行？'),
      apply(i) { const s = settings[i]
        return p(s.heads + ' heads × 64 values = ' + s.width + ' coordinates before the output projection.',
          s.heads + ' 个头各给出 64 个值，拼成 ' + s.width + ' 个坐标，随后做输出投影。') } },
    { id: 'ffn-postnorm', ask: p('Why must the output of a sublayer fit the incoming row?', '为什么子层的输出必须和输入行一样宽？'),
      apply(i) { const s = settings[i]
        return p('Here the feed-forward layer expands to ' + s.hidden + ' then returns to ' + s.width + '. That lets each output coordinate be added to its original input before normalization.',
          '此时前馈网络先扩展到 ' + s.hidden + ' 维，再收回 ' + s.width + ' 维，才可以把每个输出坐标加回对应输入，再归一化。') } },
  ],
  run(i) {
    const { decoder, width, heads, hidden } = settings[i]
    const positions = decoder ? 2 : 3
    const attentionMap = positions + ' × ' + positions
    const row = (label: Pair, value: string) => ({label,value})
    return {frames: [
      {title: p('Read the two dimensions', '先读两个维度'),
        detail: p(`${decoder ? 'The decoder writes the translation' : 'The encoder reads the source'}. In this model each of the ${positions} positions gets ${width} boxes. Read the shape as rows × boxes per row. We pass them through six layers. Each does the same jobs with its own learned numbers.`,
          `${decoder ? '写译文的部分叫解码器' : '读原文的部分叫编码器'}。这里有 ${positions} 个位置，每个位置分到 ${width} 格。下面的尺寸读作「几排 × 每排几格」。依次经过六层，每层做相同的事情，各自学习一套数值。`),
        rows: [row(p('Incoming rows', '输入尺寸'), outputShape(i)),row(p('Independent layers in this stack','当前堆栈的层数'),'6')]},
      {title: p('Split the channels for attention', '分头读取信息'),
        detail: decoder ? p(`Two translation positions each get two slots to look back, with the future covered. They also get three slots each to read the source. These are separate attention maps. Each head uses 64 numbers to ask, 64 to match and 64 to report back. Join the reports from ${heads} heads.`,
          `译文有两个位置，每个位置先画两格回看译文，把未来遮住。再各画三格查看原文。这就是两张注意力图。每个头用 64 个数提问、64 个数匹配，取回 64 个数。最后把 ${heads} 个头的结果拼起来。`)
          : p('Each of three source words can look up all three, including itself. That gives a grid of nine boxes per head. Each head uses 64 numbers to ask, 64 to match and 64 to report back. Join the eight reports to get 512 numbers.',
            '三个原文词各自能看三个词，包括自己。每个头都要画九格。一个头用 64 个数提问、64 个数匹配，取回 64 个数。把八份结果拼起来，一排就有 512 格。'),
        rows: [row(p('Self-attention map per head','一个头的自注意力图'),attentionMap),
          ...(decoder ? [row(p('Cross-attention map per head','一个头的交叉注意力图'),'2 × 3')] : []),
          row(p('Concatenated head values per row','每行拼接后的值'),heads + ' × 64 = ' + width)]},
      {title:p('Expand, shrink, add back, repeat', '展开、收回、相加，再重复'),
        detail:p(`Each layer applies one recipe to every row. It uses ${hidden} boxes for scratch work but returns ${width} so we can add the changes to the original boxes one by one. The paper adds and normalizes after each sublayer. Count ${decoder ? 'two attention steps and one feed-forward step' : 'one attention step and one feed-forward step'} per layer.`,
          `每层对每排用同一套计算方法。前馈计算暂时借用 ${hidden} 格，交回时得恢复成 ${width} 格，才能把改动逐格加回原值。论文每个子层都先相加再归一化。这里一层有${decoder ? '两次' : '一次'}注意力计算和一次前馈计算。`),
        rows:[row(p('Feed-forward channels','前馈通道'),width + ' → ' + hidden + ' → ' + width),
          row(p('Sublayers per layer × layers', '每层子层数 × 层数'),(decoder ? '3 × 6 = 18' : '2 × 6 = 12')),
          row(p('Output rows', '输出尺寸'),outputShape(i))]},
    ],question:p('What is the output shape after layer six?', '过完六层，输出的尺寸是多少？'),
    answers:settings.map((_,j)=>p(outputShape(j),outputShape(j))),correct:i,
    reason:p('The stack keeps ' + positions + ' positions. Each of its six layers restores ' + width + ' channels, leaving ' + outputShape(i) + '.',
      '位置数始终是 ' + positions + '，六层中的每一层都收回到 ' + width + ' 个通道，最终尺寸是 ' + outputShape(i) + '。')}
  },
}
