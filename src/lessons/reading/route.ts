import { defineLessonQuestions, type LessonQuestion } from '../../knowledge/lesson-questions'
import type { LiveQuestion, Pair } from '../../knowledge/types'

const p = (en: string, zh: string): Pair => [en, zh]
export const readingId = 'transformer-reading-path'
export const samples = [
  { source: ['I', 'agree'], target: ['je', 'suis', 'd’accord'] },
  { source: ['red', 'ink'], target: ['encre', 'rouge'] },
  { source: ['cats', 'sleep', 'here'], target: ['les', 'chats', 'dorment', 'ici'] },
]

export const papers = {
  seq: {
    name: 'Sutskever, Vinyals & Le',
    title: 'Sequence to Sequence Learning with Neural Networks',
    year: '2014',
    href: 'https://arxiv.org/pdf/1409.3215',
    section: p('Figure 1 · §2, Eq. 1', '图 1 · §2 式 1'),
  },
  bahdanau: {
    name: 'Bahdanau, Cho & Bengio',
    title: 'Neural Machine Translation by Jointly Learning to Align and Translate',
    year: '2014–15',
    href: 'https://arxiv.org/pdf/1409.0473',
    section: p('Figure 1 · §3.1–3.2', '图 1 · §3.1–3.2'),
  },
  luong: {
    name: 'Luong, Pham & Manning',
    title: 'Effective Approaches to Attention-based Neural Machine Translation',
    year: '2015',
    href: 'https://aclanthology.org/D15-1166/',
    section: p('§3.1 · Global Attention', '§3.1 · 全局注意力'),
  },
  luongScores: {
    name: 'Luong et al. · arXiv',
    title: 'Effective Approaches to Attention-based Neural Machine Translation',
    year: '2015',
    href: 'https://arxiv.org/pdf/1508.04025#page=3',
    section: p('§3.1 · Expanded concat formula', '§3.1 · concat 展开式'),
  },
  transformer: {
    name: 'Vaswani et al.',
    title: 'Attention Is All You Need',
    year: '2017',
    href: 'https://arxiv.org/html/1706.03762',
    section: p('Figure 1 · §3.1–3.5', '图 1 · §3.1–3.5'),
  },
  resnet: {
    name: 'He et al.',
    title: 'Deep Residual Learning for Image Recognition',
    year: '2015–16',
    href: 'https://arxiv.org/abs/1512.03385',
    section: p('§3.1–3.2 · Identity shortcut', '§3.1–3.2 · 恒等捷径'),
  },
  layerNorm: {
    name: 'Ba, Kiros & Hinton',
    title: 'Layer Normalization',
    year: '2016',
    href: 'https://arxiv.org/abs/1607.06450',
    section: p('§3 · Normalize one case', '§3 · 单个样本的归一化'),
  },
  annotated: {
    name: 'Harvard NLP',
    title: 'The Annotated Transformer',
    year: '2022',
    href: 'https://nlp.seas.harvard.edu/annotated-transformer/#encoder-and-decoder-stacks',
    section: p('Part 1 · SublayerConnection', '第一部分 · SublayerConnection'),
  },
  lstm: {
    name: 'Graves',
    title: 'Generating Sequences With Recurrent Neural Networks',
    year: '2013',
    href: 'https://arxiv.org/pdf/1308.0850',
    section: p('§2.1 · Cell and gates', '§2.1 · 记忆单元与门'),
  },
}

export const sourcesByConcept: Record<string, (keyof typeof papers)[]> = {
  'seq2seq-chain': ['seq'],
  'lstm-memory': ['lstm', 'seq'],
  'bidir-annotations': ['bahdanau'],
  'bahdanau-credit': ['bahdanau'],
  'luong-global': ['luong', 'luongScores'],
  'attention-mask-probe': ['transformer', 'annotated'],
  'norm-order': ['transformer', 'annotated'],
  'norm-affine': ['layerNorm'],
  'norm-shortcut': ['resnet'],
}

export const stops = [
  {
    label: 'Seq2Seq',
    year: '2014',
    paper: papers.seq,
    question: p(
      'Who decides how many words the decoder writes?',
      '解码器什么时候知道该停止写译词？',
    ),
    task: p(
      'Trace the source into one fixed-size state. Count a separate prediction for each translated word and one more for the end of the sentence.',
      '跟着原句走到那份定长状态。数一数每个译词需要几次预测，再把句末的停止符也算上。',
    ),
    next: p(
      'Sketch the encoder and decoder. Mark the state passed between them, the first generated word and the step that ends the sentence.',
      '画出编码器和解码器，标出交接的状态、第一个译词和停止生成的那一步。',
    ),
  },
  {
    label: 'Bahdanau',
    year: '2014–15',
    paper: papers.bahdanau,
    question: p(
      'Can the translator consult the source again for each word?',
      '写下一个译词时，能重新看一眼原句吗？',
    ),
    task: p(
      'Keep a separate note at every source position. Follow the previous decoder state as it scores the notes, normalizes their scores and blends them into a fresh context.',
      '在原句的每个位置留一份笔记。跟着上一步的解码状态，给笔记打分，把分数归一化，再混出本步的新上下文。',
    ),
    next: p(
      'Hand-calculate one weighted context. Then change the reference word and see which source position gains weight after training.',
      '手算一次加权上下文，再换一个参考译词，观察训练后哪个原文位置获得更多权重。',
    ),
  },
  {
    label: 'Transformer',
    year: '2017',
    paper: papers.transformer,
    question: p('Which words can this position read, and when?', '轮到这个位置，它能读到哪些词？'),
    task: p(
      'Separate three operations. Source positions read one another. A target position reads the available target prefix, then uses the encoded source to obtain translation context.',
      '分清三次读取。原文位置互相读取；一个译文位置先看已经出现的前缀，再从编码好的原文取出翻译所需的信息。',
    ),
    next: p(
      'Change a future token. Check both heads of an earlier row with the mask on, then switch it off and explain the difference.',
      '替换未来的一个词，检查遮罩开启时较早一行的两个头，再关闭遮罩，解释差别。',
    ),
  },
] as const

export function readingFrame(sample: number, index: number) {
  const { source, target } = samples[sample]
  const prefix = target.slice(0, index)
  const next = target[index] ?? 'EOS'
  return { source, target, prefix, next, decoderInputs: ['BOS', ...prefix], step: index + 1 }
}

type ReadingPosition = { stop: number; sample: number; index: number }
type ReadingPrompt = { prompt: Pair; right: Pair; wrong: Pair; reason: Pair }
type ReadingInputs = ReturnType<typeof readingFrame> & { context: string; prefixLabel: string }

function atStop(
  stop: number,
  id: string,
  ask: Pair,
  compare: (inputs: ReadingInputs) => ReadingPrompt,
): LessonQuestion<ReadingPosition> {
  return {
    id,
    ask,
    when: (position) => position.stop === stop,
    resolve({ sample, index }) {
      const frame = readingFrame(sample, index)
      const { prompt, right, wrong, reason } = compare({
        ...frame,
        context: '“' + frame.source.join(' ') + '”',
        prefixLabel: frame.decoderInputs.join(' · '),
      })
      const correct = (frame.step + sample + id.length) % 2
      return {
        check: {
          question: prompt,
          answers: correct === 0 ? [right, wrong] : [wrong, right],
          correct,
          reason,
        },
      }
    },
  }
}

const readingSet = defineLessonQuestions<ReadingPosition>([
  atStop(
    0,
    'seq2seq-chain',
    p('Which probability ends this particular translation?', '这句译文靠哪一项概率结束？'),
    ({ target, context }) => ({
      prompt: p(
        'When scoring the complete reference for ' +
          context +
          ', how many conditional factors are multiplied?',
        '给 ' + context + ' 的完整参考译文算概率，需要乘几项条件概率？',
      ),
      right: p(String(target.length + 1), String(target.length + 1)),
      wrong: p(String(target.length), String(target.length)),
      reason: p(
        'The ' +
          target.length +
          ' reference words each supply one factor. EOS supplies the last, for ' +
          (target.length + 1) +
          ' factors.',
        target.length +
          ' 个参考译词各贡献一项，EOS 再贡献最后一项，共 ' +
          (target.length + 1) +
          ' 项。',
      ),
    }),
  ),
  atStop(
    0,
    'lstm-memory',
    p(
      'How does an LSTM carry source information past another word?',
      'LSTM 读入下一个词时，怎样保留已有的信息？',
    ),
    ({ step, context }) => ({
      prompt: p(
        'After encoding ' +
          context +
          ', what passes source information to this fixed-context decoder?',
        '编码完 ' + context + '，这个定长模型通过什么把原文信息交给解码器？',
      ),
      right: p('The final encoder state', '编码器的最终状态'),
      wrong: p('A newly selected source row per target word', '每写一个词重新选的一行原文'),
      reason: p(
        'The source is read into a fixed-size state. Its gates can preserve information while reading; the decoder starts from the final state, even at target step ' +
          step +
          '.',
        '读原文时，门可以留下先前的信息。编码器用最终状态初始化解码器，第 ' +
          step +
          ' 个译文位置用到的原文信息也经由这次交接。',
      ),
    }),
  ),
  atStop(
    1,
    'bidir-annotations',
    p('Where does the note at a source position come from?', '原文每个位置留下的笔记是怎么来的？'),
    ({ source, step, context }) => ({
      prompt: p(
        'How many bidirectional source notes are available at target step ' +
          step +
          ' for ' +
          context +
          ' in this diagram?',
        '在图中翻译 ' + context + ' 的第 ' + step + ' 步，有几份双向原文笔记可用？',
      ),
      right: p(String(source.length), String(source.length)),
      wrong: p(String(2 * source.length), String(2 * source.length)),
      reason: p(
        'Join the forward and backward state at each source word. Two directions give one note per word, so ' +
          source.length +
          ' notes remain.',
        '每个源词把正向和反向状态拼成一份笔记。两个方向按位置配对，一共 ' + source.length + ' 份。',
      ),
    }),
  ),
  atStop(
    1,
    'bahdanau-credit',
    p(
      'What trains alignment when the data gives only the translation?',
      '只有参考译文，哪来的信号能训练对齐权重？',
    ),
    ({ step, next, prefixLabel }) => ({
      prompt: p(
        'At target step ' +
          step +
          ', which observation can send a training signal to the alignment scorer?',
        '译文第 ' + step + ' 步，可以用哪项观测给对齐打分器传回训练信号？',
      ),
      right: p('The reference output ' + next, '参考输出 ' + next),
      wrong: p('A required human annotation for the source position', '必需的人工源位置标注'),
      reason: p(
        'After ' +
          prefixLabel +
          ', the loss for the reference ' +
          next +
          ' depends on the context, which depends on the attention weights and scorer.',
        '前缀 ' +
          prefixLabel +
          ' 之后，参考输出 ' +
          next +
          ' 的损失取决于上下文；上下文又取决于对齐权重与打分器。',
      ),
    }),
  ),
  atStop(
    1,
    'luong-global',
    p(
      'If the score is a dot product, which source positions still contribute?',
      '把打分换成点积后，哪些原文位置还参与加权？',
    ),
    ({ source, step, context }) => ({
      prompt: p(
        'For ' +
          context +
          ', how many source scores enter one global softmax at target step ' +
          step +
          '?',
        '原文为 ' + context + ' 时，第 ' + step + ' 个译文位置的全局 softmax 要接收几个原文分数？',
      ),
      right: p(String(source.length), String(source.length)),
      wrong: p('1', '1'),
      reason: p(
        'Every one of the ' +
          source.length +
          ' source rows receives a score. The scoring rule changes the weights, while global attention still considers all source rows.',
        source.length + ' 个原文位置各得一分。改变打分规则会改变权重，全局注意力仍读这些位置。',
      ),
    }),
  ),
  atStop(
    2,
    'attention-mask-probe',
    p(
      'Why does changing a future word leave this masked row unchanged?',
      '替换未来词，为什么遮住它的那一行保持不变？',
    ),
    ({ next, prefixLabel }) => ({
      prompt: p(
        'When predicting ' + next + ' here, which shifted target inputs are visible to this row?',
        '这里预测 ' + next + ' 时，这一行能看到的右移译文输入是什么？',
      ),
      right: p(prefixLabel, prefixLabel),
      wrong: p(prefixLabel + ' · ' + next, prefixLabel + ' · ' + next),
      reason: p(
        'The decoder reads ' +
          prefixLabel +
          ' to predict ' +
          next +
          '. During training the causal mask blocks later input positions, including the next label if it appears there.',
        '解码器读取 ' +
          prefixLabel +
          ' 来预测 ' +
          next +
          '。训练时，即便下一项答案出现在后面的输入位置，因果遮罩也会挡住它。',
      ),
    }),
  ),
  atStop(
    2,
    'cross-attention',
    p(
      'How many source positions can this target query read?',
      '这个译文位置发出的查询能看到几个原文位置？',
    ),
    ({ source, step, context, next }) => ({
      prompt: p(
        'When predicting ' +
          next +
          ', do the target mask and prefix shorten the source memory for ' +
          context +
          '?',
        '预测 ' + next + ' 时，译文遮罩和前缀会缩短 ' + context + ' 的原文记忆吗？',
      ),
      right: p(
        'All ' + source.length + ' source words remain visible',
        '全部 ' + source.length + ' 个源词仍可见',
      ),
      wrong: p('Only the first source word remains visible', '只能看第一个源词'),
      reason: p(
        'At target step ' +
          step +
          ', the decoder can attend to every encoded word in ' +
          context +
          '. The causal mask acts on target self-attention.',
        '译文第 ' +
          step +
          ' 步仍然可以读取 ' +
          context +
          ' 中每个编码好的源词。因果遮罩作用于译文自注意力。',
      ),
    }),
  ),
])
export const readingEdges = readingSet.edges
export const stopForQuestion = (id: string, sample = 0, index = 0) =>
  readingSet.locate(id, stops.length, (stop) => ({ stop, sample, index }))
export function readingQuestions(stop: number, sample: number, index: number): LiveQuestion[] {
  return readingSet.at({ stop, sample, index })
}
