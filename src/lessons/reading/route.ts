import { papers } from './sources'
export { papers } from './sources'
import { defineLessonQuestions, type LessonQuestion } from '../../knowledge/lesson-questions'
import type { LiveQuestion, Pair } from '../../knowledge/types'

const p = (en: string, zh: string): Pair => [en, zh]
export const readingId = 'transformer-reading-path'
export const samples = [
  { source: ['I', 'agree'], target: ['je', 'suis', 'd’accord'] },
  { source: ['red', 'ink'], target: ['encre', 'rouge'] },
  { source: ['cats', 'sleep', 'here'], target: ['les', 'chats', 'dorment', 'ici'] },
]

export const stops = [
  {
    label: 'Seq2Seq',
    year: '2014',
    paper: papers.seq,
    question: p(
      'How many turns does it take to finish?',
      '写完一句译文，要做几次选择？',
    ),
    task: p(
      'Find the single note v in the paper. Cover the original sentence. The writer must start from that note and decide, after each word, whether to write another or stop.',
      '在论文里找到那张便条 v。盖住原文，写译文的人就得靠这张便条起步，每写完一个词都要决定下一个写什么，还是就此停笔。',
    ),
    next: p(
      'Count the words in the French reference. Play to the end. Why does the counter go one step further?',
      '数一数法语译文有几个词。播到最后，为什么进度还要多走一步？',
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
      'Try “red ink”. The first French word, “encre”, means ink. Find the note for “ink”. When the next word means red, which note would help more?',
      '换成 red ink（红墨水）。法语第一个词 encre 的意思是墨水，找找 ink 的笔记。下个词要说红色，哪份笔记更有用？',
    ),
    next: p(
      'Split one vote among the notes. Multiply each note by its share and add. Then change the correct word in the experiment below. Which note gains more of the vote?',
      '把一票分给几张便条。每张的数乘以各自的份额，再相加。到下方实验里换一个正确译词，看看哪张便条分到的票多了。',
    ),
  },
  {
    label: 'Transformer',
    year: '2017',
    paper: papers.transformer,
    question: p('Which words can this position read, and when?', '轮到这个位置，它能读到哪些词？'),
    task: p(
      'Imagine a test with the original sentence on one page and a partly covered answer on the other. Circle the words a translator may consult. What would go wrong if the next answer were visible?',
      '想象试卷左页是完整原文，右页的译文被纸遮了一截。圈出翻译器可以看的词。如果下一格答案也露了出来，会出什么问题？',
    ),
    next: p(
      'In the mask experiment, replace a later word. See if an earlier row changes with the cover in place. Lift the cover and try again. Each head is a separate way of looking for clues.',
      '在遮罩实验里改一个后面的词，看前面那行会不会跟着变。揭开遮罩再试一次。每个注意力头都有自己的找线索方式，两处都检查一下。',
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
