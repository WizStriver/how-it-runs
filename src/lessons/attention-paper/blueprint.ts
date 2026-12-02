import type { Pair, PaperNode } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const settings = [
  { decoder: false, width: 512, heads: 8, hidden: 2048 },
  { decoder: true, width: 512, heads: 8, hidden: 2048 },
  { decoder: true, width: 1024, heads: 16, hidden: 4096 },
]
const outputShape = (i: number) => (settings[i].decoder ? 2 : 3) + ' × ' + settings[i].width

export const blueprint: PaperNode = {
  id: 'blueprint', section: '§3.1–3.3 · Table 3',
  title: p('What actually fits through the six-layer stack?', '真正的六层网络里，每一步要放多少个数？'),
  intro: p('Keep the tiny sentence: three source pieces and two target positions. Apply the sizes from the published model and follow one input row through six layers.',
    '句子仍然很小：三个源词元、两个译文位置。现在换成论文报告的真实模型尺寸，跟踪一行数穿过六层网络。'),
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
        detail: p('A shape reads “positions × numbers per position”. Both the encoder and decoder contain six layers. Each layer repeats the same operations with its own learned parameters.', '尺寸写作「位置数 × 每个位置的数目」。编码器、解码器各有六层。同一堆栈的各层重复相同运算，每层各自学习参数。'),
        rows: [row(p('Incoming rows', '输入尺寸'), outputShape(i)),row(p('Independent layers in this stack','当前堆栈的层数'),'6')]},
      {title: p('Split the channels for attention', '分头读取信息'),
        detail: decoder ? p('Each target row queries its allowed target prefix, then queries all source positions through a separate cross-attention sublayer. Each head uses 64 query/key coordinates and 64 value coordinates.', '每行译文先读取可见前缀，再通过单独的交叉注意力子层查询所有原文位置。每个头的查询、键和值都是 64 维。')
          : p('Every source position can query all three source positions. Each head uses 64 query/key coordinates and 64 value coordinates.', '每个原文位置都可以查询全部三个原文位置。每个头的查询、键和值都是 64 维。'),
        rows: [row(p('Self-attention map per head','一个头的自注意力图'),attentionMap),
          ...(decoder ? [row(p('Cross-attention map per head','一个头的交叉注意力图'),'2 × 3')] : []),
          row(p('Concatenated head values per row','每行拼接后的值'),heads + ' × 64 = ' + width)]},
      {title:p('Expand, shrink, add back, repeat', '展开、收回、相加，再重复'),
        detail:p('The same feed-forward weights are applied at each position in a layer. The original model adds its residual after each sublayer, then normalizes. Six layers preserve both the number of positions and the row width.', '同一层的前馈权重用于每个位置。原模型在每个子层输出处先加残差、再归一化。六次重复之后，位置数和每行宽度都保留。'),
        rows:[row(p('Feed-forward channels','前馈通道'),width + ' → ' + hidden + ' → ' + width),
          row(p('Sublayers per layer × layers', '每层子层数 × 层数'),(decoder ? '3 × 6 = 18' : '2 × 6 = 12')),
          row(p('Output rows', '输出尺寸'),outputShape(i))]},
    ],question:p('What is the output shape after layer six?', '过完六层，输出的尺寸是多少？'),
    answers:settings.map((_,j)=>p(outputShape(j),outputShape(j))),correct:i,
    reason:p('The stack keeps ' + positions + ' positions. Each of its six layers restores ' + width + ' channels, leaving ' + outputShape(i) + '.',
      '位置数始终是 ' + positions + '，六层中的每一层都收回到 ' + width + ' 个通道，最终尺寸是 ' + outputShape(i) + '。')}
  },
}

