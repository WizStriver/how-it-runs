import type { Bridge, LessonEdges } from './types'

const edge = (id: string, en: string, zh: string): Bridge => ({ id, ask: [en, zh] })

export const languageEdges: LessonEdges = {
  'before-transformer-examples': [
    edge(
      'lang-count',
      'Which records count for this prefix, and what happens when none match?',
      '对这个开头要数哪些记录？一条都没有时怎么算？',
    ),
  ],
  'before-transformer-coordinates': [
    edge('lookup', 'How does this ID point to a row of coordinates?', '这个编号怎样指向一行坐标？'),
    edge(
      'dot',
      'How do these two selected word rows produce one comparison score?',
      '这两个选中的词行怎样得到一个比较分数？',
    ),
  ],
  'before-transformer-network': [
    edge(
      'affine',
      'How do the selected weight and bias set this neuron’s total?',
      '当前权重和偏置怎样确定这个神经元的总分？',
    ),
    edge(
      'lang-gate',
      'Which part of this neuron’s input passes its gate?',
      '当前神经元的输入有多少能通过门？',
    ),
    edge(
      'probability',
      'How do the two ending scores become probabilities?',
      '两个句尾分数怎样变成概率？',
    ),
  ],
  'before-transformer-learning': [
    edge(
      'lang-log-loss',
      'How much does the probability of this observed ending cost?',
      '给实际句尾的这个概率带来多少损失？',
    ),
    edge('gradient', 'Which direction should this one weight move?', '这个权重应该往哪边移动？'),
    edge(
      'book-heldout',
      'Does a changed prediction for kitten show that learning helped kitten?',
      'kitten 的预测变了，就说明学到的东西对 kitten 有用吗？',
    ),
    edge(
      'lookup',
      'Which word row gets to change on this training example?',
      '用这条样本训练，哪一个词行可以改变？',
    ),
  ],
  'before-transformer-recurrent': [
    edge(
      'lstm-memory',
      'If this memory had a separate output gate, how much could it reveal?',
      '如果为这份记忆单独加一个输出门，能读出多少？',
    ),
    edge(
      'lang-squash',
      'How does this reader squeeze an unbounded sum into one memory coordinate?',
      '这个读者怎样把一个没有上下界的和压进一个记忆坐标？',
    ),
    edge(
      'lang-carry',
      'How can changing word order change the last memory?',
      '改变词序为什么能改变最终记忆？',
    ),
    edge(
      'book-chain',
      'Why does a change to the first word shrink along the path?',
      '一个词的改动沿路径传播，为什么会逐步缩小？',
    ),
  ],
  'before-transformer-translation': [
    edge(
      'seq2seq-chain',
      'What probability does this decoder assign to the words it just followed?',
      '沿当前解码路径走过的这些词，联合概率是多少？',
    ),
    edge(
      'lang-carry',
      'How many coordinates are available to remember the whole source?',
      '模型用多少个坐标记住整句原文？',
    ),
    edge(
      'lang-feedback',
      'What previous word actually enters the second decoding step?',
      '第二次解码实际读入的是哪个上一词？',
    ),
  ],
  'before-transformer-alignment': [
    edge(
      'bahdanau-credit',
      'If the score for noir rises, how does this mixed context change?',
      '只提高 noir 的得分，这一步混出的上下文会怎样变化？',
    ),
    edge(
      'luong-global',
      'If this state used a dot score, how well would it match noir?',
      '如果改用点积评分，这个状态与 noir 的匹配分数是多少？',
    ),
    edge(
      'probability',
      'Which source word gets the biggest share in this alignment row?',
      '当前对齐行里哪个原词分到的份额最多？',
    ),
    edge(
      'mix',
      'How do all three source notes contribute to this readout?',
      '三个原文笔记分别怎样参与这次读出？',
    ),
    edge(
      'cross-attention',
      'Which sentence supplies the values when the target looks back?',
      '译文回看时，提供值的是哪一句？',
    ),
  ],
  'transformer-tokens': [
    edge(
      'subwords',
      'How does the choice of a tokenizer affect the number of pieces?',
      '分词规则怎样改变一段文字里词元的个数？',
    ),
    edge(
      'lookup',
      'Does this vocabulary address depend on the token’s place in the sentence?',
      '这个词表地址会随词在句子里的位置改变吗？',
    ),
  ],
  'transformer-embeddings': [
    edge(
      'lookup',
      'Which coordinates are stored at the selected word’s address?',
      '当前这个词的地址里存了哪一排数？',
    ),
    edge(
      'phase',
      'What changes when the position signal is added to this row?',
      '给这一行加上位置信号后，哪些数发生变化？',
    ),
  ],
  'transformer-queries': [
    edge(
      'affine',
      'How can a four-coordinate input become a two-coordinate query?',
      '四个坐标的输入怎样变成两个坐标的查询？',
    ),
    edge(
      'dot',
      'How do the selected query and key produce a dot product?',
      '选中的查询和键怎样算出点积？',
    ),
    edge(
      'scaling',
      'Why divide this dot product before comparing scores?',
      '拿这个点积比较之前，为什么还要做一次除法？',
    ),
  ],
  'transformer-attention': [
    edge(
      'luong-global',
      'Which raw dot product do global dot attention and this head share before scaling?',
      '全局点积注意力和本头在缩放前共用哪个点积计算？',
    ),
    edge(
      'causal-attention',
      'Which keys can this reading position use after masking?',
      '加掩码后，当前读取位置能用哪些键？',
    ),
    edge(
      'probability',
      'How is one unit of weight divided among the visible positions?',
      '一份总权重怎样分给当前能看到的位置？',
    ),
    edge(
      'mix',
      'How do the values and weights in this row produce its output?',
      '这一行的值和权重怎样得到输出？',
    ),
  ],
  'transformer-block': [
    edge(
      'multi-head',
      'How do two short head outputs fit into one full row?',
      '两个短的头输出如何组成完整一行？',
    ),
    edge('ffn-postnorm', 'Where is the incoming row added back?', '在哪一步把原来的输入行加回来？'),
  ],
  'transformer-generation': [
    edge(
      'probability',
      'Which word has the largest chance at this temperature?',
      '当前温度下哪个词的概率最高？',
    ),
    edge(
      'lang-sample',
      'How does this decoding rule turn the chances into one word?',
      '当前解码规则怎样把这些概率变成一个词？',
    ),
  ],
  'transformer-learning': [
    edge(
      'lang-shift',
      'Which token supplies the known answer after this training prefix?',
      '训练前缀之后的已知答案来自哪个词元？',
    ),
    edge(
      'lang-log-loss',
      'What loss follows from the probability of this particular target?',
      '当前这个目标词的概率对应多大损失？',
    ),
    edge(
      'gradient',
      'What does the selected step size do to the target bias?',
      '当前步长会把目标词的偏置改成多少？',
    ),
  ],
  'transformer-architectures': [
    edge(
      'self-attention',
      'Which source positions are already present for this encoder reader?',
      '这个编码器位置能读到哪些原文位置？',
    ),
    edge(
      'causal-attention',
      'How long is the prefix that this decoder reader can inspect?',
      '当前解码器位置能读取多长的前缀？',
    ),
    edge(
      'cross-attention',
      'Which source rows are available to the selected target query?',
      '当前译文查询可以读到哪些原文行？',
    ),
  ],
}
