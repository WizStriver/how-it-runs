import { citations } from './sources'
// @Author: XieBaoBin

import type { Frame, Heatmap, Pair, PaperNode, Reading, Run } from './types'

const p = (en: string, zh: string): Pair => [en, zh]
const tokPair = (tok: string): Pair => [tok, tok]
const activeTokPair = (tok: string, active: boolean): Pair =>
  active ? [`▶ ${tok}`, `▶ ${tok}`] : [tok, tok]
const fmt = (x: number, digits = 3): string => {
  const rounded = Number(x.toFixed(digits))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const clampChoice = (choice: number, length: number): number => {
  if (!Number.isFinite(choice)) return 0
  return Math.max(0, Math.min(length - 1, Math.round(choice)))
}

function dot(a: readonly number[], b: readonly number[]): number {
  let s = 0
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]
  return s
}

function norm(v: readonly number[]): number {
  return Math.hypot(...v)
}

function softmax(logits: readonly number[]): number[] {
  const m = Math.max(...logits)
  const exps = logits.map((x) => Math.exp(x - m))
  const total = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / total)
}

function formatVec(v: readonly number[], digits = 3): string {
  return `[${v.map((x) => fmt(x, digits)).join(', ')}]`
}

// ---------------------------------------------------------------------------
// §3.2.1 Scaled dot-product helpers (exported for independent tests)
// ---------------------------------------------------------------------------

export const SELF_TOKENS = ['bank', 'river', 'boat'] as const
export const SELF_Q: Record<(typeof SELF_TOKENS)[number], readonly number[]> = {
  bank: [1.6, 0.2],
  river: [0.2, 1.5],
  boat: [0.4, 1.3],
}
export const SELF_K: Record<(typeof SELF_TOKENS)[number], readonly number[]> = {
  bank: [0.8, 0.4],
  river: [1.4, -0.2],
  boat: [1.1, 0.6],
}
export const SELF_V: Record<(typeof SELF_TOKENS)[number], readonly number[]> = {
  bank: [1.0, 0.0],
  river: [0.0, 1.0],
  boat: [0.2, 0.8],
}

export function computeSelfAttention(queryIndex: number) {
  const idx = clampChoice(queryIndex, SELF_TOKENS.length)
  const queryToken = SELF_TOKENS[idx]
  const q = SELF_Q[queryToken]
  const dk = q.length
  const scale = Math.sqrt(dk)
  const rawDots = SELF_TOKENS.map((kTok) => dot(q, SELF_K[kTok]))
  const scaled = rawDots.map((d) => d / scale)
  const weights = softmax(scaled)
  const mixed = [0, 1].map((dim) =>
    SELF_TOKENS.reduce((acc, tok, i) => acc + weights[i] * SELF_V[tok][dim], 0),
  )
  return { queryToken, q, dk, scale, rawDots, scaled, weights, mixed }
}

export function computeSelfAttentionMatrix(): number[][] {
  return SELF_TOKENS.map((_, i) => computeSelfAttention(i).weights)
}

// ---------------------------------------------------------------------------
// §3.2.1 / §3.2.3 Causal mask helpers
// ---------------------------------------------------------------------------

export const CAUSAL_TOKENS = ['the', 'cat', 'sat'] as const
export const CAUSAL_Q_ALL: readonly (readonly number[])[] = [
  [1.0, 0.3],
  [0.8, 1.0], // query at position 2 ("cat")
  [1.1, 0.9],
]
const CAUSAL_Q = CAUSAL_Q_ALL[1]
export const CAUSAL_K: readonly (readonly number[])[] = [
  [1.2, 0.2],
  [0.6, 1.1],
  [1.5, 1.2],
]
export const CAUSAL_V: readonly (readonly number[])[] = [
  [0.2, 0.8],
  [1.0, 0.2],
  [0.4, -0.6],
]

export function computeCausalAttention(useMask: boolean) {
  const scale = Math.sqrt(2)
  const rawScores = CAUSAL_K.map((k) => dot(CAUSAL_Q, k) / scale)
  const maskedScores = rawScores.map((s, i) => (useMask && i > 1 ? -1e9 : s))
  const weights = softmax(maskedScores)
  const mixed = [0, 1].map((dim) =>
    CAUSAL_V.reduce((acc, v, i) => acc + weights[i] * v[dim], 0),
  )
  return { useMask, rawScores, maskedScores, weights, mixed }
}

export function computeCausalAttentionMatrix(useMask: boolean): (number | null)[][] {
  const scale = Math.sqrt(2)
  return CAUSAL_Q_ALL.map((q, rowIdx) => {
    const scaled = CAUSAL_K.map((k) => dot(q, k) / scale)
    if (!useMask) return softmax(scaled)
    const allowedWeights = softmax(scaled.slice(0, rowIdx + 1))
    return CAUSAL_TOKENS.map((_, colIdx) =>
      colIdx <= rowIdx ? allowedWeights[colIdx] : null,
    )
  })
}

// ---------------------------------------------------------------------------
// §3.2.3 Cross-attention helpers
// ---------------------------------------------------------------------------

export const CROSS_SOURCE_TOKENS = ['le', 'chat', 'noir'] as const
export const CROSS_K: readonly (readonly number[])[] = [
  [1.4, -0.2],
  [0.1, 1.5],
  [-1.3, 1.2],
]
export const CROSS_V: readonly (readonly number[])[] = [
  [1.0, 0.0],
  [0.0, 1.0],
  [-1.0, 0.5],
]
export const CROSS_TARGET_TOKENS = ['black', 'cat'] as const
const CROSS_Q: readonly (readonly number[])[] = [
  [-1.4, 1.1],
  [0.1, 1.6],
]

export function computeCrossAttention(targetIndex: number) {
  const idx = clampChoice(targetIndex, CROSS_TARGET_TOKENS.length)
  const targetToken = CROSS_TARGET_TOKENS[idx]
  const q = CROSS_Q[idx]
  const scale = Math.sqrt(2)
  const rawDots = CROSS_K.map((k) => dot(q, k))
  const scores = rawDots.map((d) => d / scale)
  const weights = softmax(scores)
  const mixed = [0, 1].map((dim) =>
    CROSS_V.reduce((acc, v, i) => acc + weights[i] * v[dim], 0),
  )
  const topSourceIdx = weights.indexOf(Math.max(...weights))
  return { targetToken, q, rawDots, scores, weights, mixed, topSourceIdx }
}

export function computeCrossAttentionMatrix(): number[][] {
  return CROSS_TARGET_TOKENS.map((_, i) => computeCrossAttention(i).weights)
}

// ---------------------------------------------------------------------------
// §3.2.1 Scaling factor 1 / √d_k
// ---------------------------------------------------------------------------

export const SCALING_MODES = [
  { dk: 4, applyScale: false },
  { dk: 64, applyScale: false },
  { dk: 64, applyScale: true },
] as const

export function computeScalingRun(modeIndex: number) {
  const idx = clampChoice(modeIndex, SCALING_MODES.length)
  const { dk, applyScale } = SCALING_MODES[idx]
  const sqrtDk = Math.sqrt(dk)
  const rawDots = [1.0 * sqrtDk, 0.4 * sqrtDk, -0.3 * sqrtDk]
  const divisor = applyScale ? sqrtDk : 1
  const logits = rawDots.map((d) => d / divisor)
  const weights = softmax(logits)
  const topGap = weights[0] - weights[1]
  const gradScale = weights[0] * (1 - weights[0])
  return { dk, applyScale, sqrtDk, divisor, rawDots, logits, weights, topGap, gradScale }
}

// ---------------------------------------------------------------------------
// §3.2.2 Multi-head concatenation + W^O projection
// ---------------------------------------------------------------------------

const HEAD1_OUT = [0.303, 0.697]
const HEAD2_OUT = [0.88, 0.12]
export const HEAD_WO_COLS: readonly (readonly number[])[] = [
  [0.8, 0.2, -0.3, 0.6],
  [-0.4, 0.9, 0.5, 0.1],
]

export function computeMultiHead(modeIndex: number) {
  const idx = clampChoice(modeIndex, 2)
  const useTwoHeads = idx === 1
  const concat = useTwoHeads
    ? [...HEAD1_OUT, ...HEAD2_OUT]
    : [...HEAD1_OUT, 0, 0]
  const projected = HEAD_WO_COLS.map((col) => dot(concat, col))
  return { useTwoHeads, head1: HEAD1_OUT, head2: HEAD2_OUT, concat, projected }
}

// ---------------------------------------------------------------------------
// §3.5 Sinusoidal Positional Encoding (d_model = 4)
// ---------------------------------------------------------------------------

const BASE_SCALED_EMB_THE = [0.8, -0.4, 0.5, 0.2]
const PE_POSITIONS = [0, 1, 2] as const

export function computePositionalEncoding(posIndex: number) {
  const idx = clampChoice(posIndex, PE_POSITIONS.length)
  const pos = PE_POSITIONS[idx]
  const pe = [
    Math.sin(pos / Math.pow(10000, 0 / 4)),
    Math.cos(pos / Math.pow(10000, 0 / 4)),
    Math.sin(pos / Math.pow(10000, 2 / 4)),
    Math.cos(pos / Math.pow(10000, 2 / 4)),
  ]
  const combined = BASE_SCALED_EMB_THE.map((e, i) => e + pe[i])
  return { pos, base: BASE_SCALED_EMB_THE, pe, combined }
}

// ---------------------------------------------------------------------------
// §3.3 FFN & §3.1 Post-Norm LayerNorm(x + Sublayer(x)) (4D so norm is nontrivial)
// ---------------------------------------------------------------------------

const FFN_INPUT = [1.2, -0.4, 0.6, 0.2]
export const FFN_W1: readonly (readonly number[])[] = [
  [1.0, 0.0, -0.5, 0.2],
  [0.0, 1.0, 0.4, -0.6],
  [-0.5, 0.8, 0.5, 0.0],
  [0.6, -0.4, 0.0, 1.0],
  [-0.8, 0.2, 0.7, -0.3],
  [0.2, -0.7, -0.3, 0.9],
]
export const FFN_B1 = [-0.1, 0.1, 0.2, -0.2, 0.1, 0.0]
export const FFN_W2: readonly (readonly number[])[] = [
  [0.6, 0.0, -0.4, 0.5, 0.3, -0.2],
  [-0.3, 0.8, 0.4, -0.2, 0.1, 0.5],
  [0.2, -0.4, 0.7, 0.3, -0.5, 0.2],
  [-0.4, 0.3, -0.2, 0.7, 0.4, 0.6],
]
export const FFN_B2 = [0.1, -0.2, 0.0, 0.1]

function layerNorm(v: readonly number[]) {
  const mean = v.reduce((a, b) => a + b, 0) / v.length
  const variance =
    v.reduce((acc, x) => acc + (x - mean) * (x - mean), 0) / v.length
  const std = Math.sqrt(variance + 1e-6)
  const normed = v.map((x) => (x - mean) / std)
  return { mean, std, normed }
}

export function computeFfnPostNorm(useResidual: boolean) {
  const hiddenPre = FFN_W1.map((row, i) => dot(row, FFN_INPUT) + FFN_B1[i])
  const hiddenRelu = hiddenPre.map((z) => Math.max(0, z))
  const ffnOut = FFN_W2.map((row, i) => dot(row, hiddenRelu) + FFN_B2[i])
  const added = useResidual
    ? FFN_INPUT.map((x, i) => x + ffnOut[i])
    : [...ffnOut]
  const ln = layerNorm(added)
  const activeReluCount = hiddenRelu.filter((x) => x > 0).length
  return {
    input: FFN_INPUT,
    hiddenPre,
    hiddenRelu,
    activeReluCount,
    ffnOut,
    added,
    useResidual,
    ...ln,
  }
}

// ---------------------------------------------------------------------------
// §3.4 Weight tying & √d_model input embedding scaling
// ---------------------------------------------------------------------------

export const TIED_VOCAB = ['cat', 'dog', 'naps'] as const
export const TIED_E: Record<(typeof TIED_VOCAB)[number], readonly number[]> = {
  cat: [0.8, -0.2, 0.6, 0.1],
  dog: [-0.4, 0.7, 0.2, -0.5],
  naps: [0.2, 0.5, -0.3, 0.9],
}
export const TIED_CONTEXT_H = [0.6, 0.5, 0.1, 0.8]

export function computeWeightTying(scaleBySqrtD: boolean) {
  const dModel = 4
  const factor = scaleBySqrtD ? Math.sqrt(dModel) : 1
  const catRow = TIED_E.cat
  const scaledInput = catRow.map((x) => x * factor)
  const peNorm = norm([Math.sin(2), Math.cos(2), Math.sin(2 / 100), Math.cos(2 / 100)])
  const embNorm = norm(scaledInput)
  const ratio = embNorm / peNorm
  const logits = TIED_VOCAB.map((w) => dot(TIED_CONTEXT_H, TIED_E[w]))
  const probs = softmax(logits)
  return {
    factor,
    catRow,
    scaledInput,
    embNorm,
    peNorm,
    ratio,
    logits,
    probs,
  }
}

function heatmap(rows: Pair[], columns: Pair[], cells: (number | null)[][]): Heatmap {
  return { rows, columns, cells }
}

const ARCH_ROUTE_EN = ['Encoder stack', 'Decoder stack', 'Full encoder–decoder pass'] as const
const ARCH_ROUTE_ZH = ['编码器栈', '解码器栈', '完整编解码链路'] as const

// ---------------------------------------------------------------------------
// Paper Node Definitions (strictly acyclic DAG)
// ---------------------------------------------------------------------------

const architectureNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Route) },
  id: 'architecture',
  title: p('How does a translator read a sentence and write the next word?', '翻译器怎么一边读原文，一边写下一个词？'),
  section: '§3',
  intro: p(
    'Try the reader first. The encoder can read the entire source. The writer, called the decoder, can check the source but only the part of the translation already written. Each stop uses a fresh mini-example with two or four numbers per word.',
    '先试试负责读的编码器，它能看整句原文。再换成负责写的解码器，它能查原文，译文却只能看到已经写好的部分。每站换一道独立的小题，每个词用两个或四个数表示。',
  ),
  control: p('Trace route', '追踪路径'),
  options: [
    p('Encoder stack (§3.1)', '编码器栈（双向自注意力）'),
    p('Decoder stack (§3.1)', '解码器栈（因果掩码 + 交叉注意力）'),
    p('Full translation pass (§3)', '完整编解码端到端链路'),
  ],
  run(choice): Run {
    const idx = clampChoice(choice, 3)
    const pe2 = computePositionalEncoding(2)
    const tied = computeWeightTying(true)
    const self = computeSelfAttention(0)
    const selfMatrix = computeSelfAttentionMatrix()
    const causal = computeCausalAttention(true)
    const causalMatrix = computeCausalAttentionMatrix(true)
    const cross = computeCrossAttention(0)
    const crossMatrix = computeCrossAttentionMatrix()
    const ffn = computeFfnPostNorm(true)

    const encEntryFrame: Frame = {
      title: p('Give “cat” a place in the sentence (4D)', '给 cat 标上它的位置（4 维）'),
      detail: p(
        'The word table gives “cat” four numbers. Double them because √4 = 2, then add the row for position 2, counting from zero. The first slot becomes about 1.6 + 0.91 = 2.51. Now even identical words can carry different position clues.',
        '词表给 cat 四个数。按论文的规则先乘 √4，也就是乘 2，再加上位置 2 的那行数。位置从 0 开始数。第一格约为 1.6 + 0.91 = 2.51。这样同一个词换个位置也能看出差别。',
      ),
      rows: [
        { label: p('2 × E[cat]', '缩放词向量 2 × E[cat]'), value: formatVec(tied.scaledInput, 2), magnitude: clamp01(tied.embNorm / 2.5) },
        { label: p('PE(pos = 2)', '位置编码 PE(2)'), value: formatVec(pe2.pe, 2), magnitude: clamp01(norm(pe2.pe) / 2.5) },
        { label: p('Word vs PE norm', '词向量 / 位置模长比'), value: `${fmt(tied.ratio, 2)}×`, magnitude: clamp01(tied.ratio / 2) },
      ],
    }

    const encSelfFrame: Frame = {
      title: p('What clues does “bank” get from “river” and “boat”? (2D)', 'bank 能从 river 和 boat 得到什么线索？（2 维）'),
      detail: p(
        'For a fresh two-box example, bank could hold money or border a river. Read across the bank row. The encoder can already see both later words. The percentages say how much of each word’s information goes into the new row for bank.',
        '换成两格示例，bank 既能指银行，也能指河岸。顺着 bank 这一行往右看，读原文时，后面的 river（河流）和 boat（船）都看得见。百分比表示写 bank 的新笔记时，各取了多少信息。',
      ),
      heatmap: heatmap(
        SELF_TOKENS.map((t, i) => activeTokPair(t, i === 0)),
        SELF_TOKENS.map(tokPair),
        selfMatrix,
      ),
      rows: [
        { label: p('w("river" | bank)', 'bank 对 river 权重'), value: `${fmt(self.weights[1] * 100, 1)}%`, magnitude: self.weights[1] },
        { label: p('w("boat" | bank)', 'bank 对 boat 权重'), value: `${fmt(self.weights[2] * 100, 1)}%`, magnitude: self.weights[2] },
        { label: p('Blended vector (2D)', '混合输出向量 (2 维)'), value: formatVec(self.mixed, 3), magnitude: clamp01(norm(self.mixed)) },
      ],
    }

    const ffnFrame: Frame = {
      title: p('Revise one word’s notes (4D)', '给一个词的笔记做修改（4 维）'),
      detail: p(
        'Switch to a separate four-box example. Keep a copy of [1.2, −0.4, 0.6, 0.2]. The network computes six clues, resets negatives to zero and makes four edits. Add them to the copy and put the row on a common scale.',
        '换一道独立的四格小题，输入由示例指定为 [1.2, −0.4, 0.6, 0.2]。先留一份原件。小网络算出六条临时线索，把负数改成零，再算出四个修改量。把改动加到原件上，再把结果调到统一尺度。',
      ),
      rows: [
        { label: p('Active ReLU units', 'ReLU 非零单元数'), value: `${ffn.activeReluCount} / 6`, magnitude: ffn.activeReluCount / 6 },
        { label: p('FFN(x) (4D)', '前馈输出 FFN(x) (4 维)'), value: formatVec(ffn.ffnOut, 2), magnitude: clamp01(norm(ffn.ffnOut) / 2) },
        { label: p('LayerNorm(x + FFN)', 'Post-Norm 输出'), value: formatVec(ffn.normed, 2), magnitude: 0.5 },
      ],
    }

    if (idx === 0) {
      return {
        frames: [encEntryFrame, encSelfFrame, ffnFrame],
        question: p(
          'In the Encoder stack, how much attention share does "bank" place on right-hand word "river"?',
          '在编码器双向自注意力中，词 "bank" 分配给右侧词 "river" 的权重占多少？',
        ),
        answers: [
          p(`0% — future words are blocked`, `0% —— 右侧未来词被掩码挡住`),
          p(`${fmt(self.weights[1] * 100, 1)}% — encoder reads all positions`, `${fmt(self.weights[1] * 100, 1)}% —— 编码器可读取全句位置`),
          p(`100% — it only copies "river"`, `100% —— 只复制 "river" 本身`),
        ],
        correct: 1,
        reason: p(
          `Encoder self-attention applies no causal mask, so "bank" places ${fmt(self.weights[1] * 100, 1)}% weight on "river" and ${fmt(self.weights[2] * 100, 1)}% on "boat" to produce ${formatVec(self.mixed, 3)}.`,
          `编码器没有未来掩码，所以 "bank" 给 "river" 分了 ${fmt(self.weights[1] * 100, 1)}%、给 "boat" 分了 ${fmt(self.weights[2] * 100, 1)}%，混出 ${formatVec(self.mixed, 3)}。`,
        ),
      }
    }

    if (idx === 1) {
      return {
        frames: [
          {
            title: p('Can “the cat” peek at “sat”? (2D)', '读到 the cat，能偷看 sat 吗？（2 维）'),
            detail: p(
              'At the word “cat” we are practicing what comes next. Read the middle row. Only “the” and “cat” may help, because “sat” is the answer. Once the model chooses a word it can read it in the next round.',
              '在 cat 这一行，我们练习猜下一个词。只允许看 the 和 cat，因为 sat 正是要猜的答案。模型选好一个词后，下一轮才可以读到它。',
            ),
            heatmap: heatmap(
              CAUSAL_TOKENS.map((t, i) => activeTokPair(t, i === 1)),
              CAUSAL_TOKENS.map(tokPair),
              causalMatrix,
            ),
            rows: [
              { label: p('w("the" | cat)', 'cat 看向 "the"'), value: `${fmt(causal.weights[0] * 100, 1)}%`, magnitude: causal.weights[0] },
              { label: p('w("cat" | cat)', 'cat 看向自身'), value: `${fmt(causal.weights[1] * 100, 1)}%`, magnitude: causal.weights[1] },
              { label: p('w("sat" | cat)', 'cat 看向未来 "sat"'), value: `${fmt(causal.weights[2] * 100, 1)}%`, magnitude: causal.weights[2] },
            ],
          },
          {
            title: p('Read a color at the end of the French sentence (2D)', '回头看法语原句末尾的颜色（2 维）'),
            detail: p(
              'In French, “le chat noir” puts black after cat. In English, “the black cat” puts it first. The writer can look directly at “noir” even though it comes last. Compare the largest share in each row.',
              '法语 le chat noir 把黑色放在猫后面，英语 the black cat 把黑色放在猫前面。写英文时，模型可以直接去看排在最后的 noir（黑色）。看看每行最大的份额落在哪个词上。',
            ),
            heatmap: heatmap(
              CROSS_TARGET_TOKENS.map((t, i) => activeTokPair(t, i === 0)),
              CROSS_SOURCE_TOKENS.map(tokPair),
              crossMatrix,
            ),
            rows: [
              { label: p('w(le ← black)', '对齐原词 le'), value: `${fmt(cross.weights[0] * 100, 1)}%`, magnitude: cross.weights[0] },
              { label: p('w(chat ← black)', '对齐原词 chat'), value: `${fmt(cross.weights[1] * 100, 1)}%`, magnitude: cross.weights[1] },
              { label: p('w(noir ← black)', '对齐原词 noir'), value: `${fmt(cross.weights[2] * 100, 1)}%`, magnitude: cross.weights[2] },
            ],
          },
          ffnFrame,
        ],
        question: p(
          'In the Decoder layer, which sublayer is allowed to read position 3 ("noir") across the source sentence?',
          '在解码器层中，哪一步被允许跨越词序读取第 3 个源词 "noir"？',
        ),
        answers: [
          p('Decoder masked self-attention', '解码器掩码自注意力'),
          p('Encoder–decoder cross-attention', '编码–解码交叉注意力'),
          p('Neither sublayer can see past position 2', '两步都看不到第 2 位之后'),
        ],
        correct: 1,
        reason: p(
          `Masked self-attention blocks future target position 3 at ${fmt(causal.weights[2] * 100, 1)}%, whereas cross-attention lets target "black" place ${fmt(cross.weights[2] * 100, 1)}% share on source word "noir".`,
          `解码器自注意力把未来目标词压到 ${fmt(causal.weights[2] * 100, 1)}%，但交叉注意力让 "black" 对原文第 3 词 "noir" 给出 ${fmt(cross.weights[2] * 100, 1)}% 高权重。`,
        ),
      }
    }

    return {
      frames: [
        encSelfFrame,
        {
          title: p('Which words may the writer read? (2D)', '写译文时，哪些词能看？（2 维）'),
          detail: p(
            `The rule depends on which sentence you read. In the practice translation the hidden answer gets ${fmt(causal.weights[2] * 100, 1)}%. In the French example the whole source is available, so “noir” can get ${fmt(cross.weights[2] * 100, 1)}% even from the last position.`,
            `先分清读的是哪句话。练习写译文时，被挡住的答案只占 ${fmt(causal.weights[2] * 100, 1)}%。换到法语原文的例子，整句都能看，排在最后的 noir 也能分到 ${fmt(cross.weights[2] * 100, 1)}%。`,
          ),
          heatmap: heatmap(
            CROSS_TARGET_TOKENS.map((t, i) => activeTokPair(t, i === 0)),
            CROSS_SOURCE_TOKENS.map(tokPair),
            crossMatrix,
          ),
          rows: [
            { label: p('Future target mask', '未来目标词权重'), value: `${fmt(causal.weights[2] * 100, 1)}%`, magnitude: causal.weights[2] },
            { label: p('Cross top share ("noir")', '交叉注意力峰值 (noir)'), value: `${fmt(cross.weights[2] * 100, 1)}%`, magnitude: cross.weights[2] },
            { label: p('Cross readout (2D)', '交叉读出向量 (2 维)'), value: formatVec(cross.mixed, 3), magnitude: clamp01(norm(cross.mixed)) },
          ],
        },
        ffnFrame,
        {
          title: p('Which of three words comes next? (4D)', '三个词里，下一个选谁？（4 维）'),
          detail: p(
            'Start this last example with the four numbers [0.6, 0.5, 0.1, 0.8]. Match them against each word’s row in the original table. Turn the three scores into percentages with softmax, then pick the largest.',
            '这道小题从给定的四个数 [0.6, 0.5, 0.1, 0.8] 开始。拿它们跟原词表里的每个词逐格相乘再相加。把三个分数用 softmax 换成百分比，选最大的那个。',
          ),
          rows: TIED_VOCAB.map((w, i) => ({
            label: p(`P(${w} | h)`, `候选 "${w}" 概率`),
            value: `${fmt(tied.probs[i] * 100, 1)}%`,
            magnitude: tied.probs[i],
          })),
        },
      ],
      question: p(
        'At the top of the full encoder–decoder pass, which token wins the tied-embedding softmax output?',
        '完整编解码链路顶端复用词嵌入矩阵 E 打分后，哪个词获得最高预测概率？',
      ),
      answers: TIED_VOCAB.map((w, i) =>
        p(`"${w}" (${fmt(tied.probs[i] * 100, 1)}%)`, `预测词 "${w}"（${fmt(tied.probs[i] * 100, 1)}%）`),
      ),
      correct: 2,
      reason: p(
        `In the final example, matching the supplied row h with each word gives “naps” the highest score, ${fmt(tied.logits[2], 2)} (${fmt(tied.probs[2] * 100, 1)}%).`,
        `在最后这道小题里，拿给定的 h 和每个词比较，naps 得分最高（logit=${fmt(tied.logits[2], 2)}，概率 ${fmt(tied.probs[2] * 100, 1)}%）。`,
      ),
    }
  },
  needs: [
    {
      id: 'blueprint',
      ask: p('What shape would this route carry in the published model?', '换成论文中的真实模型，这条路径上传的矩阵是什么尺寸？'),
      choiceFor: i => i === 0 ? 0 : 1,
      apply(i) {
        return [
          p('The example encoder has 3 source positions. In the base model each of its six layers returns 3 × 512; eight heads supply 64 values each.', '这里编码器有 3 个源位置。基础模型的六层都输出 3 × 512，每行来自 8 个头各 64 个值。'),
          p('With 2 target positions in the base decoder the self-attention map is 2 × 2. Cross-attention reads 3 source rows through a 2 × 3 map and preserves the 2 × 512 output shape.', '基础版解码器有 2 个目标位置时，自注意力图为 2 × 2，交叉注意力用 2 × 3 的图读取原句 3 行，输出保持为 2 × 512。'),
          p('On the joint base-model route, the encoder sends 3 × 512 memory entries and the decoder returns 2 × 512 hidden entries. The vocabulary projection then scores words at each target position.', '基础版的完整路径中，编码器传来 3 × 512 的记忆，解码器输出 2 × 512 的隐藏表示，然后由词表投影在每个目标位置给候选词打分。'),
        ][i]
      },
    },
    {
      id: 'positional-encoding',
      ask: p('How does §3.5 encode position order when tokens enter a stack without loops?', '在无循环的结构入口，§3.5 怎样加入位置信号区分词序？'),
      choiceFor: (c) => (clampChoice(c, 3) === 0 ? 2 : clampChoice(c, 3)),
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const pe2 = computePositionalEncoding(2)
        const pe1 = computePositionalEncoding(1)
        const pos = idx === 1 ? pe1 : pe2
        return p(
          `In ${ARCH_ROUTE_EN[idx]}, every token adds sinusoidal PE(pos): at pos = ${pos.pos}, PE = ${formatVec(pos.pe, 3)} turns input dim 0 into ${fmt(pos.combined[0], 3)}.`,
          `在「${ARCH_ROUTE_ZH[idx]}」中，词向量进入首层前先逐维加 PE(pos)：pos=${pos.pos} 时 PE=${formatVec(pos.pe, 3)}，把输入第 0 维变为 ${fmt(pos.combined[0], 3)}。`,
        )
      },
    },
    {
      id: 'self-attention',
      ask: p('How does scaled dot-product self-attention score and mix tokens inside one sentence?', '缩放点积自注意力怎样在同句内算出匹配分并混入上下文？'),
      choiceFor: (c) => clampChoice(c, 3),
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const self = computeSelfAttention(0)
        if (idx === 0) {
          return p(
            `On the ${ARCH_ROUTE_EN[0]} route, unmasked self-attention gives query "bank" weights [${self.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}] across all 3 words, outputting ${formatVec(self.mixed, 3)}.`,
            `「${ARCH_ROUTE_ZH[0]}」全程开放双向上下文：查询 "bank" 分到权重 [${self.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]，混出 ${formatVec(self.mixed, 3)}。`,
          )
        }
        if (idx === 1) {
          return p(
            `On the ${ARCH_ROUTE_EN[1]} route, self-attention first runs with a causal mask (so pos 2 sees left only) before cross-attention, unlike encoder "bank" sharing ${fmt(self.weights[1] * 100, 1)}% with right-hand "river".`,
            `「${ARCH_ROUTE_ZH[1]}」先把标准自注意力加上左看掩码（不像编码器中 "bank" 能分 ${fmt(self.weights[1] * 100, 1)}% 给右侧 "river"），之后再连交叉注意力。`,
          )
        }
        return p(
          `On the ${ARCH_ROUTE_EN[2]} route, encoder self-attention blends "bank" to ${formatVec(self.mixed, 3)} first, creating contextual memories consumed by the decoder.`,
          `「${ARCH_ROUTE_ZH[2]}」先由编码器自注意力把 "bank" 混成 ${formatVec(self.mixed, 3)}，再把这组编码记忆交由解码器读取。`,
        )
      },
    },
    {
      id: 'causal-attention',
      ask: p('How does a −∞ mask stop the decoder from peeking at future positions?', '−∞ 掩码怎样挡住解码器右侧未来位置而不断裂并行训练？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const causal = computeCausalAttention(true)
        const self = computeSelfAttention(0)
        if (idx === 0) {
          return p(
            `Unlike masked decoding where future "sat" drops to ${fmt(causal.weights[2] * 100, 1)}%, the ${ARCH_ROUTE_EN[0]} route omits that mask so "bank" reads ${fmt(self.weights[1] * 100, 1)}% from later word "river".`,
            `解码掩码会把未来词 "sat" 压到 ${fmt(causal.weights[2] * 100, 1)}%；而「${ARCH_ROUTE_ZH[0]}」不设该掩码，使 "bank" 可以读取后续词 "river"（${fmt(self.weights[1] * 100, 1)}%）。`,
          )
        }
        if (idx === 1) {
          return p(
            `On the ${ARCH_ROUTE_EN[1]} route, masking forces w("sat" | cat) = ${fmt(causal.weights[2] * 100, 1)}% and re-normalizes visible weights to [${fmt(causal.weights[0] * 100, 1)}%, ${fmt(causal.weights[1] * 100, 1)}%], yielding ${formatVec(causal.mixed, 3)}.`,
            `「${ARCH_ROUTE_ZH[1]}」通过 −∞ 掩码把 "sat" 固定为 ${fmt(causal.weights[2] * 100, 1)}%，合法历史重新归一为 [${fmt(causal.weights[0] * 100, 1)}%, ${fmt(causal.weights[1] * 100, 1)}%]，算出 ${formatVec(causal.mixed, 3)}。`,
          )
        }
        return p(
          `On the ${ARCH_ROUTE_EN[2]} route, each newly appended word joins the shifted decoder prefix with future weight ${fmt(causal.weights[2] * 100, 1)}%, keeping target readout ${formatVec(causal.mixed, 3)} strictly causal.`,
          `「${ARCH_ROUTE_ZH[2]}」每轮接上新预测词后进入右移目标序列，未来位权重保持 ${fmt(causal.weights[2] * 100, 1)}%，保住输出 ${formatVec(causal.mixed, 3)} 不泄露未来。`,
        )
      },
    },
    {
      id: 'cross-attention',
      ask: p('How do decoder queries Q attend to encoder Keys K and Values V across sequences?', '解码器查询 Q 怎样跨越句子对齐编码器的键 K 与值 V？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const cross = computeCrossAttention(0)
        if (idx === 0) {
          return p(
            `The ${ARCH_ROUTE_EN[0]} alone contains no cross-attention—unlike the decoder step that aligns target "black" to French "noir" at ${fmt(cross.weights[2] * 100, 1)}%.`,
            `单独的「${ARCH_ROUTE_ZH[0]}」不含交叉注意力；只有到解码端才会出现目标 "black" 以 ${fmt(cross.weights[2] * 100, 1)}% 对齐法语 "noir" 的跨句查询。`,
          )
        }
        return p(
          `On the ${ARCH_ROUTE_EN[idx]} route, cross-attention lets decoder "black" query all 3 encoder keys ("le chat noir"), pulling ${fmt(cross.weights[2] * 100, 1)}% from "noir" into ${formatVec(cross.mixed, 3)}.`,
          `在「${ARCH_ROUTE_ZH[idx]}」中，交叉注意力让解码器 "black" 查询原句 "le chat noir" 全部 3 个位置，对 "noir" 分得 ${fmt(cross.weights[2] * 100, 1)}% 并读出 ${formatVec(cross.mixed, 3)}。`,
        )
      },
    },
    {
      id: 'multi-head',
      ask: p('How does splitting attention into multiple heads and projecting by W^O combine subspaces?', '多个注意力头拼接并乘以 W^O 矩阵怎样融汇不同子空间？'),
      choiceFor: () => 1,
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const mh1 = computeMultiHead(0)
        const mh2 = computeMultiHead(1)
        return p(
          `Inside every attention sublayer along the ${ARCH_ROUTE_EN[idx]}, concatenating Head 1 [0.303, 0.697] and Head 2 [0.88, 0.12] and multiplying by W^O shifts the projection from 1-head ${formatVec(mh1.projected, 3)} to ${formatVec(mh2.projected, 3)}.`,
          `在「${ARCH_ROUTE_ZH[idx]}」的各个注意力子层内，拼接第 1 头 [0.303, 0.697] 与第 2 头 [0.88, 0.12] 并乘 W^O 后，投影结果从单头的 ${formatVec(mh1.projected, 3)} 变为 ${formatVec(mh2.projected, 3)}。`,
        )
      },
    },
    {
      id: 'ffn-postnorm',
      ask: p('How do the two-layer ReLU FFN and Post-Norm residual block transform each token?', '两层 ReLU 前馈网络与 Post-Norm 残差块怎样逐词变换特征？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const ffn = computeFfnPostNorm(true)
        return p(
          `At the top of the ${ARCH_ROUTE_EN[idx]} frame 3, ${ffn.activeReluCount}/6 active ReLU channels map x to FFN(x) = ${formatVec(ffn.ffnOut, 2)}, and LayerNorm(x + FFN(x)) outputs ${formatVec(ffn.normed, 3)}.`,
          `在「${ARCH_ROUTE_ZH[idx]}」第 3 步中，ReLU 保留 ${ffn.activeReluCount}/6 个正通道得出 FFN(x)=${formatVec(ffn.ffnOut, 2)}，加上残差后经 Post-Norm 输出 ${formatVec(ffn.normed, 3)}。`,
        )
      },
    },
    {
      id: 'weight-tying',
      ask: p('How does §3.4 scale input embeddings by √d_model and reuse Eᵀ at the output softmax?', '§3.4 怎样把输入嵌入乘 √d_model 并在输出端复用同一矩阵 Eᵀ 打分？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const idx = clampChoice(parentChoice, 3)
        const tied = computeWeightTying(true)
        if (idx === 0) {
          return p(
            `At entry to the ${ARCH_ROUTE_EN[0]}, scaling E[cat] by √4 = ${fmt(tied.factor, 0)} boosts norm ratio to ${fmt(tied.ratio, 2)}× over PE(2); the same Eᵀ later scores output logits.`,
            `「${ARCH_ROUTE_ZH[0]}」入口先把 E[cat] 乘 √4=${fmt(tied.factor, 0)}，令模长比 PE(2) 达到 ${fmt(tied.ratio, 2)}×；同一矩阵 E 也会在解码器顶端复用打分。`,
          )
        }
        return p(
          `Along the ${ARCH_ROUTE_EN[idx]}, §3.4 scales input embeddings by ×${fmt(tied.factor, 0)} (${fmt(tied.ratio, 2)}× PE norm) and dots top state h with tied Eᵀ so "naps" wins at ${fmt(tied.probs[2] * 100, 1)}% before appending the next word.`,
          `在「${ARCH_ROUTE_ZH[idx]}」中，§3.4 输入端将嵌入放大 ${fmt(tied.factor, 0)} 倍（PE 模长比 ${fmt(tied.ratio, 2)}×），输出端直接用 h · Eᵀ 使 "naps" 以 ${fmt(tied.probs[2] * 100, 1)}% 胜出并接回译文末尾。`,
        )
      },
    },
  ],
}

const selfAttentionNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Self) },
  id: 'self-attention',
  title: p('How does “bank” decide which nearby words to read?', 'bank 该多看旁边的哪个词？'),
  section: '§3.2.1',
  intro: p(
    'Imagine reading “bank river boat”. The clues for bank include the other two words. Pick a word and follow how it splits 100% of its attention among the three. Reading within the same sentence is self-attention.',
    '看到 bank、river（河流）、boat（船），你会想到银行还是河岸？选一个词，看看它把 100% 的注意力怎样分给这三个词。在同一句话里互相找线索，就叫自注意力。',
  ),
  control: p('Query token', '发起查询的词'),
  options: [
    p('Query = "bank"', '查询词 = "bank"'),
    p('Query = "river"', '查询词 = "river"'),
    p('Query = "boat"', '查询词 = "boat"'),
  ],
  run(choice): Run {
    const r = computeSelfAttention(choice)
    const maxScore = Math.max(...r.scaled)
    const topIdx = r.weights.indexOf(Math.max(...r.weights))
    const topTok = SELF_TOKENS[topIdx]
    const fullMatrix = computeSelfAttentionMatrix()
    return {
      frames: [
        {
          title: p('Match two numbers at a time', '一次比较两格数'),
          detail: p(
            `We gave each word two numbers for asking (Q) and two for matching (K). Take the question from “${r.queryToken}”, ${formatVec(r.q, 1)}. Multiply matching slots, add, then divide by √2 because each key has two slots.`,
            `我们给每个词预填两格提问用的数（查询 Q）和两格匹配用的数（键 K）。拿出 ${r.queryToken} 的 ${formatVec(r.q, 1)}。对应格相乘后相加，再按键的格数除以 √2。`,
          ),
          rows: SELF_TOKENS.map((tok, i) => ({
            label: p(`Score for "${tok}"`, `对 "${tok}" 的缩放分`),
            value: `${formatVec(SELF_K[tok])} → ${fmt(r.rawDots[i], 2)} / √2 ≈ ${fmt(r.scaled[i], 3)}`,
            magnitude: clamp01(Math.max(0, r.scaled[i]) / Math.max(1e-6, maxScore)),
          })),
        },
        {
          title: p('Divide one whole among the words', '把 100% 分给三个词'),
          detail: p(
            `Raise e (about 2.718) to each score, then divide each result by the total. This rule is called softmax. For “${r.queryToken}”, the highest score gives “${topTok}” the largest share, ${fmt(r.weights[topIdx] * 100, 1)}%.`,
            `把分数当指数来算 e（约 2.718）的次方，再把每个结果除以总和，这就是 softmax。对 ${r.queryToken} 来说，${topTok} 得分最高，分走了 ${fmt(r.weights[topIdx] * 100, 1)}%。`,
          ),
          heatmap: heatmap(
            [p(`Query "${r.queryToken}"`, `查询 "${r.queryToken}"`)],
            SELF_TOKENS.map(tokPair),
            [r.weights],
          ),
          rows: SELF_TOKENS.map((tok, i) => ({
            label: p(`w("${tok}")`, `权重 w("${tok}")`),
            value: `${fmt(r.weights[i] * 100, 1)}%`,
            magnitude: r.weights[i],
          })),
        },
        {
          title: p('What comes back to the selected word?', '选中的词最后读到了什么？'),
          detail: p(
            `Follow the marked row. Each word also has content to pass along, called its value V. The first slots are 1, 0 and 0.2. Taking the share of each gives ${fmt(r.weights[0])} × 1 + ${fmt(r.weights[1])} × 0 + ${fmt(r.weights[2])} × 0.2 ≈ ${fmt(r.mixed[0])}. Repeat for the second slots.`,
            `读箭头标记的那行。每个词还有要传递的内容，叫值 V。三份内容的第一格分别是 1、0、0.2，按份额取回 ${fmt(r.weights[0])} × 1 + ${fmt(r.weights[1])} × 0 + ${fmt(r.weights[2])} × 0.2 ≈ ${fmt(r.mixed[0])}。第二格也这样算。`,
          ),
          heatmap: heatmap(
            SELF_TOKENS.map((t) => activeTokPair(t, t === r.queryToken)),
            SELF_TOKENS.map(tokPair),
            fullMatrix,
          ),
          rows: [
            { label: p('Output dim 0', '混合输出第 0 维'), value: fmt(r.mixed[0], 3), magnitude: clamp01(r.mixed[0]) },
            { label: p('Output dim 1', '混合输出第 1 维'), value: fmt(r.mixed[1], 3), magnitude: clamp01(r.mixed[1]) },
            { label: p('Weight sum', '权重总和'), value: fmt(r.weights.reduce((a, b) => a + b, 0), 3), magnitude: 1 },
          ],
        },
      ],
      question: p(
        `When "${r.queryToken}" queries "bank river boat", which Key receives the largest attention weight?`,
        `当查询词是 "${r.queryToken}" 时，哪个词分到最高注意力份额？`,
      ),
      answers: SELF_TOKENS.map((tok, i) =>
        p(`"${tok}" (${fmt(r.weights[i] * 100, 1)}%)`, `词 "${tok}"（${fmt(r.weights[i] * 100, 1)}%）`),
      ),
      correct: topIdx,
      reason: p(
        `Query "${r.queryToken}" scores highest against Key "${topTok}" (${fmt(r.scaled[topIdx], 3)}), giving ${fmt(r.weights[topIdx] * 100, 1)}% weight and mixed output ${formatVec(r.mixed, 3)}.`,
        `查询 "${r.queryToken}" 与键 "${topTok}" 缩放分最高（${fmt(r.scaled[topIdx], 3)}），拿到 ${fmt(r.weights[topIdx] * 100, 1)}% 权重，混合出 ${formatVec(r.mixed, 3)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'dot',
      ask: p('How does a dot product multiply matching query and key slots and add them?', '点积怎样把查询和键的对应格相乘再相加？'),
      apply(parentChoice) {
        const r = computeSelfAttention(parentChoice)
        return p(
          `For query "${r.queryToken}" = ${formatVec(r.q, 1)}, slot-wise multiplication and summing against Keys "bank", "river", "boat" produce raw dots ${formatVec(r.rawDots, 2)}.`,
          `对查询 "${r.queryToken}" = ${formatVec(r.q, 1)}，与三个键逐格相乘再相加分别算出原始点积 ${formatVec(r.rawDots, 2)}。`,
        )
      },
    },
    {
      id: 'scaling',
      ask: p('Why divide raw dot products by √d_k before feeding them to softmax?', '进 softmax 前为什么要把原始点积除以 √d_k？'),
      choiceFor: () => 1,
      apply(parentChoice) {
        const r = computeSelfAttention(parentChoice)
        return p(
          `Query "${r.queryToken}" has d_k = ${r.dk}, so dividing raw dots ${formatVec(r.rawDots, 2)} by √2 ≈ ${fmt(r.scale, 3)} moderates logits to ${formatVec(r.scaled, 3)} before softmax.`,
          `查询 "${r.queryToken}" 的键维数为 d_k = ${r.dk}，把原始点积 ${formatVec(r.rawDots, 2)} 除以 √2 ≈ ${fmt(r.scale, 3)} 得缩放分 ${formatVec(r.scaled, 3)}，避免指数过度陡峭。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax turn scores into positive weights that add to 1?', 'softmax 怎样把分数换成总和恰好为 1 的正权重？'),
      apply(parentChoice) {
        const r = computeSelfAttention(parentChoice)
        return p(
          `Applying softmax to "${r.queryToken}" scaled scores ${formatVec(r.scaled, 3)} converts them into weights [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}] summing to 1.`,
          `把 "${r.queryToken}" 的缩放分 ${formatVec(r.scaled, 3)} 送入 softmax，即得到相加恰好为 1 的份额 [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]。`,
        )
      },
    },
    {
      id: 'mix',
      ask: p('How do attention weights scale and add Value vectors coordinate by coordinate?', '权重怎样按坐标把各个 V 向量加权混成一个输出？'),
      apply(parentChoice) {
        const r = computeSelfAttention(parentChoice)
        return p(
          `Multiplying Value vectors by "${r.queryToken}" shares [${r.weights.map((w) => fmt(w, 3)).join(', ')}] and summing slot by slot yields ${formatVec(r.mixed, 3)}.`,
          `把各词值向量 V 分别乘以 "${r.queryToken}" 的权重 [${r.weights.map((w) => fmt(w, 3)).join(', ')}] 再按维相加，得出混合输出 ${formatVec(r.mixed, 3)}。`,
        )
      },
    },
  ],
}

const causalAttentionNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Causal) },
  id: 'causal-attention',
  title: p('Can the model see the word it is supposed to guess?', '猜下一个词时，能偷看到答案吗？'),
  section: '§3.2.1 / §3.2.3',
  intro: p(
    'Cover “sat” in “the cat sat”. At “cat” the model should guess what comes next. Training has the answer on the same sheet, so we cover it with a causal mask. Turn the mask off to see what leaks through.',
    '把 the cat sat 里的 sat 遮住。读到 cat 时，要猜的就是下一个词。练习时答案也印在这张纸上，所以要把它盖住，叫作因果掩码。关掉遮挡看看会漏出什么。',
  ),
  control: p('Future mask', '未来位置掩码'),
  options: [
    p('Causal mask ON (set future = −∞)', '开启因果掩码（未来位 = −∞）'),
    p('Mask OFF (peek at future token)', '关闭掩码（允许偷看未来词）'),
  ],
  run(choice): Run {
    const useMask = clampChoice(choice, 2) === 0
    const r = computeCausalAttention(useMask)
    const masked = computeCausalAttention(true)
    const unmasked = computeCausalAttention(false)
    const matrix = computeCausalAttentionMatrix(useMask)
    const allowedMass = r.weights[0] + r.weights[1]
    return {
      frames: [
        {
          title: p('Score all three words before covering the answer', '先给三个词打分，暂时不遮挡'),
          detail: p(
            `Here “cat” asks with ${formatVec(CAUSAL_Q)}. Each word has a matching row. For “sat” we get (0.8 × 1.5 + 1 × 1.2) ÷ √2 ≈ ${fmt(r.rawScores[2])}, the highest score. What if we let that word help?`,
            `在这张示例表里，cat 用 ${formatVec(CAUSAL_Q)} 提问。每个词都有一行数用来匹配。拿 sat 来算，(0.8 × 1.5 + 1 × 1.2) ÷ √2 ≈ ${fmt(r.rawScores[2])}，得分最高。要是让它也帮忙，会怎样？`,
          ),
          rows: CAUSAL_TOKENS.map((tok, i) => ({
            label: p(`Raw score ("${tok}")`, `原始分 ("${tok}")`),
            value: fmt(r.rawScores[i], 3),
            magnitude: clamp01(r.rawScores[i] / 2),
          })),
        },
        {
          title: p('Cover later words before dividing the shares', '先遮住后面的词，再分份额'),
          detail: useMask
            ? p(
                `Give “sat” a score of −∞ so its share becomes zero. Split the whole between “the” and “cat”, giving ${fmt(r.weights[0] * 100, 1)}% and ${fmt(r.weights[1] * 100, 1)}%.`,
                `把 sat 的分数设为负无穷，换算成份额就是零。这样，全部份额都由 the 和 cat 来分，分别得到 ${fmt(r.weights[0] * 100, 1)}% 与 ${fmt(r.weights[1] * 100, 1)}%。`,
              )
            : p(
                `With mask OFF, the full 3×3 matrix is unmasked and "sat" steals ${fmt(r.weights[2] * 100, 1)}% weight on row "cat"—leaking future answers into step 2.`,
                `关闭掩码后全矩阵互通，第 2 行中未来词 "sat" 抢走 ${fmt(r.weights[2] * 100, 1)}% 注意力权重，等于直接泄露下一步答案。`,
              ),
          heatmap: heatmap(
            CAUSAL_TOKENS.map((t, i) => activeTokPair(t, i === 1)),
            CAUSAL_TOKENS.map(tokPair),
            matrix,
          ),
          rows: CAUSAL_TOKENS.map((tok, i) => ({
            label: p(`w("${tok}")`, `权重 w("${tok}")`),
            value: `${fmt(r.weights[i] * 100, 1)}%`,
            magnitude: r.weights[i],
          })),
        },
        {
          title: p('How much of the answer slipped in?', '答案混进来多少？'),
          detail: p(
            `Of the total, “the” and “cat” supply ${fmt(allowedMass * 100, 1)}%. The remaining ${fmt(r.weights[2] * 100, 1)}% comes from “sat”. Switch the mask and compare the output. A covered word cannot contribute even when its match score was highest.`,
            `前面的 the 和当前的 cat 合计占 ${fmt(allowedMass * 100, 1)}%，余下的 ${fmt(r.weights[2] * 100, 1)}% 来自 sat。切换遮挡，比较输出。被挡住的词即使匹配分最高，也没法把答案送过来。`,
          ),
          rows: [
            { label: p('Past+self mass', '合法历史权重和'), value: `${fmt(allowedMass * 100, 1)}%`, magnitude: allowedMass },
            { label: p('Mixed output', '输出向量'), value: formatVec(r.mixed, 3), magnitude: clamp01(norm(r.mixed)) },
          ],
        },
      ],
      question: p(
        'With the current mask setting, what happens to future word "sat" when computing "cat"?',
        '在当前掩码设置下，计算 "cat" 时未来词 "sat" 占多少权重？',
      ),
      answers: [
        p(`${fmt(masked.weights[2] * 100, 0)}% — future token is completely blocked`, `${fmt(masked.weights[2] * 100, 0)}% —— 未来词被 −∞ 彻底归零`),
        p(`${fmt(unmasked.weights[2] * 100, 1)}% — future answer leaks into step 2`, `${fmt(unmasked.weights[2] * 100, 1)}% —— 未来词权重超过一半，发生答案泄露`),
        p(`100% — only "sat" is read`, `100% —— 只读取了 "sat"`),
      ],
      correct: useMask ? 0 : 1,
      reason: p(
        useMask
          ? `Causal masking sets "sat" to −∞ before softmax, forcing w("sat") = 0.0% while "the" and "cat" share 100% (${fmt(r.weights[0] * 100, 1)}% + ${fmt(r.weights[1] * 100, 1)}%).`
          : `With the mask OFF, "sat" keeps score ${fmt(r.rawScores[2], 3)} and steals ${fmt(r.weights[2] * 100, 1)}% weight, corrupting causal prediction.`,
        useMask
          ? `开启掩码后，"sat" 权重归为 0.0%，全部 100% 权重重分配给 "the"（${fmt(r.weights[0] * 100, 1)}%）和 "cat"（${fmt(r.weights[1] * 100, 1)}%）。`
          : `关闭掩码后，"sat" 仍保留 ${fmt(r.rawScores[2], 3)} 分并吸走 ${fmt(r.weights[2] * 100, 1)}% 权重，导致预测时偷看答案。`,
      ),
    }
  },
  needs: [
    {
      id: 'attention-mask-probe',
      ask: p('If only the future word changes, can the earlier row’s answer change?', '只换未来的词，前面一行的回答也会改变吗？'),
      choiceFor: i => i === 0 ? 0 : 2,
      apply(i) {
        const r = computeCausalAttention(i === 0)
        return p(
          'In your “the cat sat” example, “cat” gives the later word ' + fmt(r.weights[2]*100,1) + '% weight. ' + (i === 0 ? 'Changing only that word leaves the earlier mixture fixed.' : 'The open connection lets its changed key or value alter the mixture.'),
          '回到当前的 the cat sat，cat 分给未来词的权重是 ' + fmt(r.weights[2]*100,1) + '%。' + (i === 0 ? '只换未来词，前面的混合值保持不变。' : '连线开放，换词带来的键或值变化都可能改变混合结果。'),
        )
      },
    },
    {
      id: 'self-attention',
      ask: p('How does unmasked self-attention compute scores and blend values?', '不加掩码的自注意力怎样打分与混合？'),
      choiceFor: () => 1,
      apply(parentChoice) {
        const useMask = clampChoice(parentChoice, 2) === 0
        const r = computeCausalAttention(useMask)
        return p(
          useMask
            ? `Unmasked self-attention scores all tokens (${formatVec(r.rawScores, 3)}), so causal masking must blank out future "sat" to give [${fmt(r.weights[0] * 100, 1)}%, ${fmt(r.weights[1] * 100, 1)}%, 0.0%].`
            : `Without a mask, this behaves just like open self-attention over scores ${formatVec(r.rawScores, 3)}, letting "sat" keep ${fmt(r.weights[2] * 100, 1)}%.`,
          useMask
            ? `普通自注意力会对全句打出 ${formatVec(r.rawScores, 3)}；因果掩码只保留前两项，重新归一成 [${fmt(r.weights[0] * 100, 1)}%, ${fmt(r.weights[1] * 100, 1)}%, 0.0%]。`
            : `关闭掩码后便退回全开放自注意力：对 ${formatVec(r.rawScores, 3)} 直接归一化，让未来词 "sat" 拿走 ${fmt(r.weights[2] * 100, 1)}%。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax turn scores into positive shares (and drop −∞ to zero)?', 'softmax 怎样把分数变成正份额（并让被屏蔽项归零）？'),
      apply(parentChoice) {
        const useMask = clampChoice(parentChoice, 2) === 0
        const r = computeCausalAttention(useMask)
        return p(
          useMask
            ? `Masking sets "sat" to −∞ before exp/divide, so exp(−∞) = 0 and softmax shares [${fmt(r.weights[0] * 100, 1)}%, ${fmt(r.weights[1] * 100, 1)}%] still sum to 1.`
            : `With no −∞ mask, exp(${fmt(r.rawScores[2], 3)}) enters the softmax sum, assigning "sat" ${fmt(r.weights[2] * 100, 1)}% of the total 1.`,
          useMask
            ? `由于 exp(−∞) = 0，"sat" 退出分母，softmax 仅把总份额 1 分给 "the" 与 "cat"（[${fmt(r.weights[0] * 100, 1)}%, ${fmt(r.weights[1] * 100, 1)}%]）。`
            : `不加 −∞ 掩码时，exp(${fmt(r.rawScores[2], 3)}) 参与总和，使 "sat" 占据了总份额 1 中的 ${fmt(r.weights[2] * 100, 1)}%。`,
        )
      },
    },
    {
      id: 'mix',
      ask: p('How do remaining allowed weights scale and sum Value vectors?', '剩余合法权重怎样对 V 向量加权求和得到输出？'),
      apply(parentChoice) {
        const useMask = clampChoice(parentChoice, 2) === 0
        const r = computeCausalAttention(useMask)
        return p(
          `Blending CAUSAL_V with [${r.weights.map((w) => fmt(w, 3)).join(', ')}] produces causal output ${formatVec(r.mixed, 3)} (${useMask ? 'future excluded' : 'future leaked'}).`,
          `按权重 [${r.weights.map((w) => fmt(w, 3)).join(', ')}] 混入各位置值向量 V，得到 "cat" 输出 ${formatVec(r.mixed, 3)}（${useMask ? '未混入未来值' : '已被未来词污染'}）。`,
        )
      },
    },
  ],
}

const crossAttentionNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Cross) },
  id: 'cross-attention',
  title: p('Why can “black” read the last French word first?', '为什么先写 black，却能读法语最后一个词？'),
  section: '§3.2.3',
  intro: p(
    'French says “le chat noir”, literally “the cat black”. English says “the black cat”. Choose the place for black or cat and see which French word helps most. Looking from the translation back to the source is cross-attention.',
    '法语 le chat noir 按顺序是“这只、猫、黑色”。英语 the black cat 要先说颜色。选 black 或 cat 所在的位置，看它最需要哪个法语词。从译文回头读原文叫交叉注意力。',
  ),
  control: p('Decoder target query', '解码器当前查询词'),
  options: [
    p('Target step: "black"', '生成目标词："black"'),
    p('Target step: "cat"', '生成目标词："cat"'),
  ],
  run(choice): Run {
    const r = computeCrossAttention(choice)
    const blackRun = computeCrossAttention(0)
    const catRun = computeCrossAttention(1)
    const topSource = CROSS_SOURCE_TOKENS[r.topSourceIdx]
    const fullMatrix = computeCrossAttentionMatrix()
    return {
      frames: [
        {
          title: p('Score three clues in the source', '给原文的三条线索打分'),
          detail: p(
            `For the position marked “${r.targetToken}”, we supply a query ${formatVec(r.q, 1)}. It stands for what the writer has read so far. Compare it with each French key. Multiply matching slots, add and divide by √2.`,
            `标作 ${r.targetToken} 的位置要预测这个词。我们给它一对查询数 ${formatVec(r.q, 1)}，代表此前读到的内容。拿它跟每个法语词的键逐格相乘，相加后除以 √2。`,
          ),
          rows: CROSS_SOURCE_TOKENS.map((src, i) => ({
            label: p(`Q·K("${src}") / √2`, `对齐分 Q·K("${src}") / √2`),
            value: `${formatVec(CROSS_K[i])} → ${fmt(r.rawDots[i])} / √2 ≈ ${fmt(r.scores[i])}`,
            magnitude: clamp01((r.scores[i] + 2) / 4.5),
          })),
        },
        {
          title: p('Which clue contributes the largest share?', '哪条线索贡献最大？'),
          detail: p(
            `Turn the scores into shares with softmax. The largest goes to “${topSource}” at ${fmt(r.weights[r.topSourceIdx] * 100, 1)}%. For the first output slot, the three words supply 1, 0 and −1, so the result is the share of le minus the share of noir.`,
            `用 softmax 把分数换成份额，${topSource} 分到最多，约占 ${fmt(r.weights[r.topSourceIdx] * 100, 1)}%。三个法语词给出的第一格分别是 1、0、−1，所以第一格的结果就是 le 的份额减去 noir 的份额。`,
          ),
          heatmap: heatmap(
            [p(`Target "${r.targetToken}"`, `译词 "${r.targetToken}"`)],
            CROSS_SOURCE_TOKENS.map(tokPair),
            [r.weights],
          ),
          rows: [
            ...CROSS_SOURCE_TOKENS.map((src, i) => ({
              label: p(`w("${src}")`, `原词 "${src}" 份额`),
              value: `${fmt(r.weights[i] * 100, 1)}%`,
              magnitude: r.weights[i],
            })),
            { label: p('Readout vector', '交叉读出向量'), value: formatVec(r.mixed, 3), magnitude: clamp01(norm(r.mixed)) },
          ],
        },
        {
          title: p('Trace the brightest cell in each row', '沿着两行各找一次最亮的格子'),
          detail: p(
            'Follow black to the third column, noir. Then move down to cat and back to the second column, chat. The two strongest links cross because the color and the noun come in opposite orders.',
            '从 black 往右看到第三列 noir，再往下看 cat，最亮的格子回到第二列 chat。这两条最强的连线会相交，正好对应颜色和名词在两种语言中的顺序变化。',
          ),
          heatmap: heatmap(
            CROSS_TARGET_TOKENS.map((t) => activeTokPair(t, t === r.targetToken)),
            CROSS_SOURCE_TOKENS.map(tokPair),
            fullMatrix,
          ),
          rows: [
            { label: p('black → noir share', 'black 对齐 noir 权重'), value: `${fmt(blackRun.weights[2] * 100, 1)}%`, magnitude: blackRun.weights[2] },
            { label: p('cat → chat share', 'cat 对齐 chat 权重'), value: `${fmt(catRun.weights[1] * 100, 1)}%`, magnitude: catRun.weights[1] },
          ],
        },
      ],
      question: p(
        `When translating "le chat noir" and querying for "${r.targetToken}", which French source word gets the highest weight?`,
        `译文查询 "${r.targetToken}" 时，原句 "le chat noir" 中哪个词权重最大？`,
      ),
      answers: CROSS_SOURCE_TOKENS.map((src, i) =>
        p(`"${src}" (${fmt(r.weights[i] * 100, 1)}%)`, `原词 "${src}"（${fmt(r.weights[i] * 100, 1)}%）`),
      ),
      correct: r.topSourceIdx,
      reason: p(
        `Target "${r.targetToken}" aligns strongest with source "${topSource}" at ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% (score ${fmt(r.scores[r.topSourceIdx], 3)}), yielding readout ${formatVec(r.mixed, 3)}.`,
        `查询 "${r.targetToken}" 与原句第 ${r.topSourceIdx + 1} 词 "${topSource}" 得分最高（${fmt(r.scores[r.topSourceIdx], 3)}），拿到 ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% 权重并读出 ${formatVec(r.mixed, 3)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'dot',
      ask: p('How does dot product multiply matching query and key coordinates?', '点积怎样把查询和键的对应位置相乘再相加？'),
      apply(parentChoice) {
        const r = computeCrossAttention(parentChoice)
        return p(
          `Target query "${r.targetToken}" = ${formatVec(r.q, 1)} dots with French source keys "le", "chat", "noir" to give unscaled alignment dots ${formatVec(r.rawDots, 2)}.`,
          `目标查询 "${r.targetToken}" = ${formatVec(r.q, 1)} 与原句三词的键分别做点积，算出缩放前匹配分 ${formatVec(r.rawDots, 2)}。`,
        )
      },
    },
    {
      id: 'scaling',
      ask: p('Why divide Q·K scores by √d_k before taking softmax?', '为什么在进 softmax 前要把 Q·K 分数除以 √d_k？'),
      choiceFor: () => 1,
      apply(parentChoice) {
        const r = computeCrossAttention(parentChoice)
        return p(
          `Dividing "${r.targetToken}" raw dots ${formatVec(r.rawDots, 2)} by √2 brings scores into [${r.scores.map((s) => fmt(s, 3)).join(', ')}] so softmax weights stay well-conditioned.`,
          `将 "${r.targetToken}" 的原始点积 ${formatVec(r.rawDots, 2)} 除以 √2 得缩放分 ${formatVec(r.scores, 3)}，保证后续 softmax 梯度不过早饱和。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax distribute 1 unit of weight across candidate scores?', 'softmax 怎样把总量为 1 的份额分给各候选分数？'),
      apply(parentChoice) {
        const r = computeCrossAttention(parentChoice)
        const topSrc = CROSS_SOURCE_TOKENS[r.topSourceIdx]
        return p(
          `Softmax maps "${r.targetToken}" scores ${formatVec(r.scores, 3)} to [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}], giving "${topSrc}" ${fmt(r.weights[r.topSourceIdx] * 100, 1)}%.`,
          `Softmax 把 "${r.targetToken}" 的分数 ${formatVec(r.scores, 3)} 转成总和为 1 的份额 [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]，其中 "${topSrc}" 最高（${fmt(r.weights[r.topSourceIdx] * 100, 1)}%）。`,
        )
      },
    },
    {
      id: 'mix',
      ask: p('How does weighted addition blend source Values into one readout vector?', '按权重相加怎样把多个原句 V 向量混成一条读出向量？'),
      apply(parentChoice) {
        const r = computeCrossAttention(parentChoice)
        return p(
          `Blending source Values by "${r.targetToken}" shares [${r.weights.map((w) => fmt(w, 3)).join(', ')}] yields cross-attention readout ${formatVec(r.mixed, 3)}.`,
          `用 "${r.targetToken}" 的权重量 [${r.weights.map((w) => fmt(w, 3)).join(', ')}] 对原句三词 V 向量按维相加，读出 ${formatVec(r.mixed, 3)}。`,
        )
      },
    },
  ],
}

const scalingNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Scaling) },
  id: 'scaling',
  title: p('Why divide a match score by √dₖ?', '为什么匹配分要除以 √dₖ？'),
  section: '§3.2.1',
  intro: p(
    'Give three players 100 counters to share according to their scores. If one score is far ahead, that player can get nearly everything. Try the two 64-slot settings. Does dividing by eight give the others more say?',
    '三个人按分数分 100 枚筹码。如果一人得分远远领先，几乎会拿走全部。试试两种 64 格设置，把分数都除以 8，另外两人会多分到一些吗？',
  ),
  control: p('Dimension & scaling', '维数与缩放设置'),
  options: [
    p('d_k = 4 (unscaled ÷ 1)', 'd_k = 4（不缩放 ÷ 1）'),
    p('d_k = 64 (unscaled ÷ 1)', 'd_k = 64（不缩放 ÷ 1）'),
    p('d_k = 64 (scaled ÷ √64 = 8)', 'd_k = 64（缩放 ÷ √64 = 8）'),
  ],
  run(choice): Run {
    const r = computeScalingRun(choice)
    const saturated = r.weights[0] > 0.95
    return {
      frames: [
        {
          title: p('What happens when you add more terms?', '相加的项变多，会怎样？'),
          detail: p(
            `Adding many small positive and negative numbers can give a much larger total. Here we imitate that spread. Multiply three sample scores by √${r.dk} = ${r.sqrtDk}, then divide by ${r.divisor}. Does the first score return to 1?`,
            `许多小正数、小负数加起来，结果可能离零更远。这里模拟这种波动，把三个示例分数放大 √${r.dk} = ${r.sqrtDk} 倍，再按设置除以 ${r.divisor}。第一个分数回到 1 了吗？`,
          ),
          rows: [
            { label: p('Raw dots', '原始点积'), value: formatVec(r.rawDots, 2), magnitude: clamp01(r.rawDots[0] / 10) },
            { label: p('Divisor', '当前除数'), value: `÷ ${fmt(r.divisor, 0)}`, magnitude: clamp01(r.divisor / 8) },
            { label: p('Input to softmax', '送入 softmax 的分数'), value: formatVec(r.logits, 2), magnitude: clamp01(r.logits[0] / 8) },
          ],
        },
        {
          title: p('Can a small score change still move the shares?', '稍微改一改分数，份额还能跟着变吗？'),
          detail: saturated
            ? p(
                `The leader takes ${fmt(r.weights[0] * 100, 2)}%. A small change to its score now barely moves that share. Its sensitivity is p × (1 − p) ≈ ${fmt(r.gradScale, 4)}, where p is its share.`,
                `第一名已经拿走 ${fmt(r.weights[0] * 100, 2)}%。稍微改一下它的分数，份额几乎不动。把它的份额记作 p，变化的灵敏程度是 p × (1 − p) ≈ ${fmt(r.gradScale, 4)}。`,
              )
            : p(
                `The leader gets ${fmt(r.weights[0] * 100, 1)}%. Call that share p. Its sensitivity to its own score is p × (1 − p) ≈ ${fmt(r.gradScale, 4)}. The larger that number, the more the share moves for a tiny score change.`,
                `第一名分到 ${fmt(r.weights[0] * 100, 1)}%。把它的份额记作 p，算出 p × (1 − p) ≈ ${fmt(r.gradScale, 4)}。这个数越大，轻轻改动它自己的分数，份额就跟着动得越明显。`,
              ),
          rows: [
            { label: p('Top weight p₀', '最高权重 p₀'), value: `${fmt(r.weights[0] * 100, 2)}%`, magnitude: r.weights[0] },
            { label: p('Runner-up p₁', '次高权重 p₁'), value: `${fmt(r.weights[1] * 100, 2)}%`, magnitude: r.weights[1] },
            { label: p('Slope p₀(1−p₀)', '梯度因子 p₀(1−p₀)'), value: fmt(r.gradScale, 4), magnitude: clamp01(r.gradScale * 4) },
          ],
        },
      ],
      question: p(
        'Under the selected setting, is softmax stuck in near-saturation (top weight > 95%)?',
        '在当前维数与缩放设置下，softmax 是否已被压扁进入饱和区（首位权重 > 95%）？',
      ),
      answers: [
        p(`Yes — top weight is ${fmt(r.weights[0] * 100, 2)}% (slope ${fmt(r.gradScale, 4)})`, `是 —— 首位权重达 ${fmt(r.weights[0] * 100, 2)}%（斜率仅 ${fmt(r.gradScale, 4)}）`),
        p(`No — weights remain spread (${fmt(r.weights[0] * 100, 2)}% vs ${fmt(r.weights[1] * 100, 2)}%)`, `否 —— 权重保留适度分散（${fmt(r.weights[0] * 100, 2)}% 对比 ${fmt(r.weights[1] * 100, 2)}%）`),
      ],
      correct: saturated ? 0 : 1,
      reason: p(
        `With d_k = ${r.dk} and divisor ${fmt(r.divisor, 0)}, logits are ${formatVec(r.logits, 2)}, yielding top weight ${fmt(r.weights[0] * 100, 2)}% and gradient scale ${fmt(r.gradScale, 4)}.`,
        `在 d_k = ${r.dk}、除数为 ${fmt(r.divisor, 0)} 时，送入分数为 ${formatVec(r.logits, 2)}，最高权重 ${fmt(r.weights[0] * 100, 2)}%、梯度敏感因子 ${fmt(r.gradScale, 4)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'dot',
      ask: p('How does a dot product sum one product from every coordinate slot?', '点积怎样把每一维的乘积逐格累加起来？'),
      apply(parentChoice) {
        const r = computeScalingRun(parentChoice)
        return p(
          `Summing ${r.dk} coordinate products lifts typical dot-product spread like √${r.dk} = ${fmt(r.sqrtDk, 0)}, producing raw dots ${formatVec(r.rawDots, 2)} before dividing by ${fmt(r.divisor, 0)}.`,
          `把 ${r.dk} 格对应乘积累加会使典型幅度按 √${r.dk}=${fmt(r.sqrtDk, 0)} 扩张，产出原始点积 ${formatVec(r.rawDots, 2)}，再决定是否除以 ${fmt(r.divisor, 0)}。`,
        )
      },
    },
    {
      id: 'spread',
      ask: p('How can dividing centered numbers by their standard deviation standardize a row’s scale?', '怎样用中心化数值除以标准差，把一行的分散尺度拉回标准范围？'),
      apply(parentChoice) {
        const r = computeScalingRun(parentChoice)
        return p(
          `Just as standardizing divides by √variance, dividing ${formatVec(r.rawDots, 2)} by ${fmt(r.divisor, 0)} gives logits ${formatVec(r.logits, 2)}—leaving top share ${fmt(r.weights[0] * 100, 2)}% and slope ${fmt(r.gradScale, 4)}.`,
          `正如归一化除以标准差 √方差，这里将 ${formatVec(r.rawDots, 2)} 除以 ${fmt(r.divisor, 0)} 得到 ${formatVec(r.logits, 2)}，决定首位权重为 ${fmt(r.weights[0] * 100, 2)}%（斜率 ${fmt(r.gradScale, 4)}）。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How do score differences become sharper exp() ratios after softmax?', '分数差距放大时，softmax 的指数比值怎样迅速拉大？'),
      apply(parentChoice) {
        const r = computeScalingRun(parentChoice)
        return p(
          `Feeding logits ${formatVec(r.logits, 2)} (gap ${fmt(r.logits[0] - r.logits[1], 2)}) into softmax gives [${r.weights.map((w) => fmt(w * 100, 2) + '%').join(', ')}].`,
          `把分数 ${formatVec(r.logits, 2)}（领先差 ${fmt(r.logits[0] - r.logits[1], 2)}）送入 softmax，指数化后占比变成 [${r.weights.map((w) => fmt(w * 100, 2) + '%').join(', ')}]。`,
        )
      },
    },
  ],
}

const multiHeadNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Heads) },
  id: 'multi-head',
  title: p('How do two attention heads combine their notes?', '两个注意力头怎样合并各自的笔记？'),
  section: '§3.2.2',
  intro: p(
    'Two readers look at the same sentence. Each uses its own rule for deciding what to copy. Put their two-number notes side by side, then switch the second reader off. Which of the final two numbers changes?',
    '两个读者看同一句话，各有一套决定抄多少的规则。每个读者就是一个注意力头。把两份各有两个数的笔记并排放好，再关闭第二个头，最后两个数中哪一个会变？',
  ),
  control: p('Active heads', '启用头数'),
  options: [
    p('1 Head only (Head 2 zeroed)', '仅单头（关闭第 2 头）'),
    p('2 Heads concat [h₁, h₂] · W^O', '双头拼接 [h₁, h₂] · W^O'),
  ],
  run(choice): Run {
    const r = computeMultiHead(choice)
    const oneHead = computeMultiHead(0)
    const twoHeads = computeMultiHead(1)
    return {
      frames: [
        {
          title: p('Lay both pairs side by side', '把两对数并排放好'),
          detail: r.useTwoHeads
            ? p(
                'Use the first pair from the bank example, rounded to three decimals. We supply [0.88, 0.12] as a second reading. Copy both pairs into one row in the same order. This is concatenation.',
                '第一对取自 bank 的例子，保留三位小数。第二对是给定的另一份读数 [0.88, 0.12]。把两对数按原顺序抄到同一行，就叫拼接。',
              )
            : p(
                'Keep the first pair from the bank example. Leave zeros in the last two slots so we can use exactly the same calculation with the second head switched off.',
                '保留 bank 例子里算出的第一对数，后两格都填零。这样关掉第二个头后，也能用同一份配方继续算。',
              ),
          rows: [
            { label: p('Head 1', '第 1 头输出 h₁'), value: formatVec(r.head1, 3), magnitude: clamp01(norm(r.head1)) },
            { label: p('Head 2', '第 2 头输出 h₂'), value: formatVec(r.useTwoHeads ? r.head2 : [0, 0], 3), magnitude: r.useTwoHeads ? clamp01(norm(r.head2)) : 0 },
            { label: p('Concat row (4D)', '拼接行向量 (4 维)'), value: formatVec(r.concat, 3), magnitude: clamp01(norm(r.concat) / 1.5) },
          ],
        },
        {
          title: p('Make two numbers from four', '从四格算出两格'),
          detail: p(
            `Use one recipe per output. For the first, multiply the four slots by ${formatVec(HEAD_WO_COLS[0])} in order, then add. For the second, use ${formatVec(HEAD_WO_COLS[1])}. These two recipes form the output matrix W^O.`,
            `每个输出各用一份配方。第一格按顺序把四个数分别乘 ${formatVec(HEAD_WO_COLS[0])} 再加起来。第二格改用 ${formatVec(HEAD_WO_COLS[1])}。这两份配方合起来就叫输出矩阵 W^O。`,
          ),
          rows: [
            { label: p('Output[0]', '投影输出第 0 维'), value: fmt(r.projected[0], 3), magnitude: clamp01(Math.abs(r.projected[0])) },
            { label: p('Output[1]', '投影输出第 1 维'), value: fmt(r.projected[1], 3), magnitude: clamp01(Math.abs(r.projected[1])) },
          ],
        },
      ],
      question: p(
        'How does turning on Head 2 change the final projected output vector after multiplying by W^O?',
        '当前开关设置下，拼接后乘以 W^O 投影得到的最终输出向量是多少？',
      ),
      answers: [
        p(`${formatVec(oneHead.projected, 3)} (Head 1 subspace only)`, `${formatVec(oneHead.projected, 3)}（仅剩第 1 头信息）`),
        p(`${formatVec(twoHeads.projected, 3)} (combines Head 1 and Head 2)`, `${formatVec(twoHeads.projected, 3)}（融合两头子空间特征）`),
        p(`${formatVec(HEAD1_OUT, 3)} (concat has no effect)`, `${formatVec(HEAD1_OUT, 3)}（拼接后数值完全不变）`),
      ],
      correct: r.useTwoHeads ? 1 : 0,
      reason: p(
        r.useTwoHeads
          ? `Concatenating [0.303, 0.697] and [0.88, 0.12] and multiplying by W^O shifts the output from ${formatVec(oneHead.projected, 3)} to ${formatVec(r.projected, 3)}.`
          : `With Head 2 zeroed, W^O acts only on [0.303, 0.697, 0, 0] and outputs ${formatVec(r.projected, 3)}.`,
        r.useTwoHeads
          ? `拼接 [0.303, 0.697] 与 [0.88, 0.12] 再乘以 W^O，输出从单头的 ${formatVec(oneHead.projected, 3)} 变为 ${formatVec(r.projected, 3)}。`
          : `关闭第 2 头时，仅第 1 头 [0.303, 0.697] 经 W^O 投影输出 ${formatVec(r.projected, 3)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'attention-mask-probe',
      ask: p('How do two separate head values become a single output row?', '两个头分别算完以后，怎样得到同一行的输出？'),
      apply(i) {
        const r = computeMultiHead(i)
        return p(
          'In your original head setting, the concatenation is ' + formatVec(r.concat,3) + '. Multiplying that row by the output projection gives ' + formatVec(r.projected,3) + '.',
          '在你所选的头设置中，拼接行是 ' + formatVec(r.concat,3) + '。这行乘上输出投影后得到 ' + formatVec(r.projected,3) + '。',
        )
      },
    },
    {
      id: 'self-attention',
      ask: p('How does one attention head compute its Value blend from Q, K, V?', '单个注意力头怎样从 Q、K、V 算出一个加权输出？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeMultiHead(parentChoice)
        return p(
          r.useTwoHeads
            ? `Head 1 outputs ${formatVec(r.head1, 3)} from river context and Head 2 supplies ${formatVec(r.head2, 3)}, giving 4D concat ${formatVec(r.concat, 3)}.`
            : `Only Head 1 supplies ${formatVec(r.head1, 3)} while Head 2 slots stay [0, 0], leaving concat ${formatVec(r.concat, 3)}.`,
          r.useTwoHeads
            ? `第 1 头算出 ${formatVec(r.head1, 3)}、第 2 头同时贡献 ${formatVec(r.head2, 3)}，共同组成 4 维拼接行 ${formatVec(r.concat, 3)}。`
            : `目前仅启用第 1 头输出 ${formatVec(r.head1, 3)}，第 2 头两格留为 [0, 0]，拼得 ${formatVec(r.concat, 3)}。`,
        )
      },
    },
    {
      id: 'affine',
      ask: p('How does multiplying an input row by a weight matrix xW (with zero bias) produce output slots?', '行向量右乘权重矩阵 xW（偏置置零）怎样算出新的输出格？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeMultiHead(parentChoice)
        return p(
          `Applying two output weight columns of W^O (zero bias) to concat row ${formatVec(r.concat, 3)} outputs ${formatVec(r.projected, 3)}.`,
          `用 W^O 的两列权重（无偏置）对拼接行 ${formatVec(r.concat, 3)} 做线性点积，即输出 ${formatVec(r.projected, 3)}。`,
        )
      },
    },
    {
      id: 'vector',
      ask: p('Why does each slot position carry a distinct meaning in a coordinate list?', '一组坐标中为什么每个格位必须记住固定的顺序含义？'),
      apply(parentChoice) {
        const r = computeMultiHead(parentChoice)
        return p(
          `Slots 0–1 belong to Head 1 (${formatVec(r.head1, 3)}) and slots 2–3 carry Head 2 (${r.useTwoHeads ? '[0.88, 0.12]' : '[0, 0]'}), so W^O reads ${formatVec(r.projected, 3)}.`,
          `前两格固定存第 1 头 ${formatVec(r.head1, 3)}，后两格存第 2 头 ${r.useTwoHeads ? '[0.88, 0.12]' : '[0, 0]'}，W^O 按位置读取才得到 ${formatVec(r.projected, 3)}。`,
        )
      },
    },
  ],
}

const positionalEncodingNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Position) },
  id: 'positional-encoding',
  title: p('How can two copies of “the” tell their places apart?', '同一个 the 出现两次，怎么分清各自的位置？'),
  section: '§3.5',
  intro: p(
    'Look up “the” at the start of a sentence and again two places later. The table gives the same numbers both times. Two clock hands move as words go by. Adding their readings gives each copy a different position signal.',
    '在开头查一次 the，往后两格再查一次，词表给的数完全相同。让两根表针跟着词往前走，把读数加进去，两个 the 就各有各自的位置标记。',
  ),
  control: p('Token position (word = "the")', '词 "the" 所在位置'),
  options: [
    p('Position 0 (start of sentence)', '位置 0（句首）'),
    p('Position 1', '位置 1'),
    p('Position 2', '位置 2'),
  ],
  run(choice): Run {
    const r = computePositionalEncoding(choice)
    return {
      frames: [
        {
          title: p('1 · Already-scaled word vector (position-blind)', '1 · 已缩放后的词向量（尚无位置信息）'),
          detail: p(
            'Try all three positions. The table always gives [0.4, −0.2, 0.25, 0.1]. Multiply by √4 = 2 as the paper does for a row of width four. The first number stays at 0.8. We still need a clue about order.',
            '试着换三个位置。每次查表都得到 [0.4, −0.2, 0.25, 0.1]。每行四格，按论文的做法乘 √4，也就是乘 2。第一格总是 0.8，到这里还分不清先后。',
          ),
          rows: [
            { label: p('Already-scaled E["the"]', '已缩放词向量 √4·E["the"]'), value: formatVec(r.base, 2), magnitude: clamp01(norm(r.base) / 2) },
          ],
        },
        {
          title: p('Add the two clock readings to the word', '把两根表针的读数加到词上'),
          detail: p(
            `One hand turns 1 radian per word and the other 0.01. Record the height and horizontal position of each tip, called sine and cosine. At place ${r.pos}, the first slot becomes 0.8 + ${fmt(r.pe[0])} ≈ ${fmt(r.combined[0])}.`,
            `快针每个词转 1 弧度，慢针转 0.01 弧度。依次记下各针尖的高度和水平位置，分别叫正弦和余弦。到位置 ${r.pos}，第一格变成 0.8 + ${fmt(r.pe[0])} ≈ ${fmt(r.combined[0])}。`,
          ),
          rows: [
            { label: p(`PE(pos = ${r.pos})`, `位置编码 PE(${r.pos})`), value: formatVec(r.pe, 3), magnitude: clamp01(norm(r.pe) / 2) },
            { label: p('Scaled E + PE(pos)', '已缩放词向量 + PE'), value: formatVec(r.combined, 3), magnitude: clamp01(norm(r.combined) / 3) },
          ],
        },
      ],
      question: p(
        `At pos = ${r.pos}, what is dim 0 of the combined vector (already-scaled E["the"] + PE(${r.pos}))?`,
        `当位置 pos = ${r.pos} 时，已缩放词向量 E["the"] 加上 PE(${r.pos}) 后的第 0 维是多少？`,
      ),
      answers: PE_POSITIONS.map((posVal) => {
        const res = computePositionalEncoding(posVal)
        return p(
          `dim 0 = ${fmt(res.combined[0], 3)} (full ${formatVec(res.combined, 2)})`,
          `第 0 维 = ${fmt(res.combined[0], 3)}（总向量 ${formatVec(res.combined, 2)}）`,
        )
      }),
      correct: PE_POSITIONS.indexOf(r.pos),
      reason: p(
        `At pos = ${r.pos}, PE(${r.pos}) = ${formatVec(r.pe, 3)} adds to already-scaled E["the"] = [0.8, −0.4, 0.5, 0.2], giving ${formatVec(r.combined, 3)} (dim 0 = ${fmt(r.combined[0], 3)}).`,
        `pos = ${r.pos} 时，PE(${r.pos}) = ${formatVec(r.pe, 3)} 加到已缩放词向量 [0.8, −0.4, 0.5, 0.2] 上得到 ${formatVec(r.combined, 3)}（第 0 维为 ${fmt(r.combined[0], 3)}）。`,
      ),
    }
  },
  needs: [
    {
      id: 'phase',
      ask: p('How do two clock hands read out a position’s sin/cos pair and rotate cleanly each step?', '两个转速不同的指针怎样读出该位置的 sin/cos 并在前进一词时旋转？'),
      choiceFor: (i) => clampChoice(i, PE_POSITIONS.length),
      apply(parentChoice) {
        const r = computePositionalEncoding(parentChoice)
        return p(
          `At pos = ${r.pos}, fast hand reads [sin, cos] = [${fmt(r.pe[0], 3)}, ${fmt(r.pe[1], 3)}] (dims 0–1) and slow hand reads [${fmt(r.pe[2], 3)}, ${fmt(r.pe[3], 3)}] (dims 2–3), shifting scaled E["the"] dim 0 to ${fmt(r.combined[0], 3)}.`,
          `在 pos = ${r.pos}，快针正余弦读数为 [${fmt(r.pe[0], 3)}, ${fmt(r.pe[1], 3)}]（0–1 维）、慢针为 [${fmt(r.pe[2], 3)}, ${fmt(r.pe[3], 3)}]（2–3 维），使已缩放词向量第 0 维变成 ${fmt(r.combined[0], 3)}。`,
        )
      },
    },
    {
      id: 'lookup',
      ask: p('How does an embedding table fetch the exact same row for the same word every time?', '嵌入表为什么在同一个词每次出现时都只取出相同的一行？'),
      apply(parentChoice) {
        const r = computePositionalEncoding(parentChoice)
        return p(
          `Lookup gives the same already-scaled vector ${formatVec(r.base, 2)} regardless of slot; only adding PE(${r.pos}) = ${formatVec(r.pe, 3)} yields position-specific ${formatVec(r.combined, 3)}.`,
          `查表本身无论在句中哪一格都返回同一个已缩放向量 ${formatVec(r.base, 2)}；只有再加 PE(${r.pos}) = ${formatVec(r.pe, 3)} 才区分出 ${formatVec(r.combined, 3)}。`,
        )
      },
    },
    {
      id: 'vector',
      ask: p('How does keeping an ordered list of slots let two vectors combine slot by slot?', '按固定顺序排列的向量怎样把两组信息逐格叠加？'),
      apply(parentChoice) {
        const r = computePositionalEncoding(parentChoice)
        return p(
          `Adding already-scaled E["the"] (${formatVec(r.base, 2)}) and PE(${r.pos}) (${formatVec(r.pe, 3)}) coordinate by coordinate forms ${formatVec(r.combined, 3)}.`,
          `把已缩放词向量 ${formatVec(r.base, 2)} 与 PE(${r.pos}) = ${formatVec(r.pe, 3)} 按 0–3 号位逐格相加，合并成 ${formatVec(r.combined, 3)}。`,
        )
      },
    },
    {
      id: 'dot',
      ask: p('How does multiplying matching slots and adding let shifted coordinates change later scores?', '对应格相乘再相加的点积怎样因向量坐标变化而改写得分？'),
      apply(parentChoice) {
        const r = computePositionalEncoding(parentChoice)
        return p(
          `Because pos = ${r.pos} shifts the token coordinates to ${formatVec(r.combined, 3)} (dim 0 = ${fmt(r.combined[0], 3)}), downstream Q·K dot products see different numbers than at other positions.`,
          `在 pos = ${r.pos}，词向量坐标变为 ${formatVec(r.combined, 3)}（第 0 维 ${fmt(r.combined[0], 3)}），后续逐格乘加的 Q·K 点积也会随之区分不同位置。`,
        )
      },
    },
  ],
}

const ffnPostNormNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.FeedForward) },
  sources: [citations.postNorm, citations.annotated],
  id: 'ffn-postnorm',
  title: p('What does keeping a copy of the input change?', '把原来的数也留一份，会有什么不同？'),
  section: '§3.3 / §3.1',
  intro: p(
    'A small feed-forward network proposes four edits to a word. You can add them to the original row or keep only the edits. Compare the first slot after the last step puts all four numbers on a common scale.',
    '一个小型前馈网络为每个词算出四个修改量。你可以把它们加回原来的四格，也可以只留修改量。等最后一步把数调到统一尺度，再比较第一格。',
  ),
  control: p('Residual connection', '残差直连通道'),
  options: [
    p('Residual ON: LayerNorm(x + FFN(x))', '开启残差：LayerNorm(x + FFN(x))'),
    p('Residual OFF: LayerNorm(FFN(x))', '关闭残差：仅 LayerNorm(FFN(x))'),
  ],
  run(choice): Run {
    const useResidual = clampChoice(choice, 2) === 0
    const r = computeFfnPostNorm(useResidual)
    const resOn = computeFfnPostNorm(true)
    const resOff = computeFfnPostNorm(false)
    const positiveHidden = r.hiddenRelu.filter((x) => x > 0)
    return {
      frames: [
        {
          title: p('Calculate six clues, then keep the positive ones', '算出六条线索，留下大于零的数'),
          detail: p(
            `The first recipe gives 1.2 − 0.5 × 0.6 + 0.2 × 0.2 − 0.1 = 0.84. The six recipes give ${formatVec(r.hiddenPre)}. Replace negatives with zero (ReLU). The ${r.activeReluCount} positive numbers ${formatVec(positiveHidden, 2)} then feed four new recipes.`,
            `第一份配方算出 1.2 − 0.5 × 0.6 + 0.2 × 0.2 − 0.1 = 0.84。六份配方得到 ${formatVec(r.hiddenPre)}。把负数改成零，这一步叫 ReLU。留下的 ${r.activeReluCount} 个正数 ${formatVec(positiveHidden, 2)} 再参与四份新计算。`,
          ),
          rows: [
            { label: p('Input x (4D)', '输入向量 x'), value: formatVec(r.input, 2), magnitude: clamp01(norm(r.input) / 2) },
            { label: p('ReLU hidden (6D)', 'ReLU 隐藏层 (6 维)'), value: formatVec(r.hiddenRelu, 2), magnitude: r.activeReluCount / 6 },
            { label: p('FFN(x) (4D)', '前馈输出 FFN(x)'), value: formatVec(r.ffnOut, 3), magnitude: clamp01(norm(r.ffnOut) / 2) },
          ],
        },
        {
          title: p('Compare the first slot with the row average', '看看第一格比整行平均数高多少'),
          detail: p(
            `The first slot starts at ${r.useResidual ? '1.2 + 0.94 = 2.14' : '0.94 alone'}. Subtract the row mean and divide by its spread. (${fmt(r.added[0])} − ${fmt(r.mean)}) ÷ ${fmt(r.std)} ≈ ${fmt(r.normed[0])}. ${useResidual ? "Adding the input first and then normalizing is called Post-Norm." : "Here we normalize only the four edits. The original numbers stay out."}`,
            `第一格${r.useResidual ? '把原数加回来，得到 1.2 + 0.94 = 2.14' : '只取修改量 0.94'}。减去整行平均数，再除以这行的标准差，(${fmt(r.added[0])} − ${fmt(r.mean)}) ÷ ${fmt(r.std)} ≈ ${fmt(r.normed[0])}。${useResidual ? "先相加再做这一步，叫后归一化。" : "这里关闭了残差，只对四个修改量做归一化，原来的数不加回来。"}`,
          ),
          rows: [
            { label: p('Before LayerNorm', '归一化前向量'), value: formatVec(r.added, 3), magnitude: clamp01(norm(r.added) / 3) },
            { label: useResidual ? p('Post-Norm output', 'Post-Norm 最终输出') : p('LayerNorm of FFN(x) alone', '仅前馈输出归一化后的结果'), value: formatVec(r.normed, 3), magnitude: clamp01(Math.abs(r.normed[0]) / 2) },
          ],
        },
      ],
      question: p(
        'With this setting, what is the first number after normalization?',
        '按当前设置，归一化后第一格的值是多少？',
      ),
      answers: [
        p(`${fmt(resOn.normed[0], 3)} (residual keeps strong x[0] signal)`, `${fmt(resOn.normed[0], 3)}（残差保留了 x[0] 特征强度）`),
        p(`${fmt(resOff.normed[0], 3)} (only FFN(x) enters LayerNorm)`, `${fmt(resOff.normed[0], 3)}（仅 FFN(x) 独自做归一化）`),
        p(`0.000 (ReLU zeros out the vector)`, `0.000（ReLU 把结果全归零了）`),
      ],
      correct: r.useResidual ? 0 : 1,
      reason: p(
        `Before LayerNorm the vector is ${formatVec(r.added, 3)} (μ = ${fmt(r.mean, 3)}, σ = ${fmt(r.std, 3)}), giving the normalized row ${formatVec(r.normed, 3)}.`,
        `进入 LayerNorm 前向量为 ${formatVec(r.added, 3)}（μ=${fmt(r.mean, 3)}, σ=${fmt(r.std, 3)}），标准化输出为 ${formatVec(r.normed, 3)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'norm-order',
      ask: p('Would moving LayerNorm before the sublayer give the same coordinates?', '把 LayerNorm 移到子层之前，得到的坐标会一样吗？'),
      apply(choice) {
        const r = computeFfnPostNorm(choice === 0)
        return p(
          'This paper trace normalizes the row ' + formatVec(r.added, 3) + ' after ' + (r.useResidual ? 'adding the skip to the FFN update' : 'disabling the skip and keeping the FFN update') + '. With γ = 1 and β = 0 its first coordinate is ' + fmt(r.normed[0], 3) + '. A pre-norm sublayer would instead receive LN(x) at its input.',
          '这个原论文算例' + (r.useResidual ? '先把捷径加回 FFN 更新' : '关掉捷径，只保留 FFN 更新') + '，再归一化 ' + formatVec(r.added, 3) + '。γ = 1、β = 0 时第一个坐标为 ' + fmt(r.normed[0], 3) + '。前归一化会在子层输入处就把 x 换成 LN(x)。',
        )
      },
    },
    {
      id: 'affine',
      ask: p('How does an affine step xW + b turn an input row into new output slots?', '仿射变换 xW + b 怎样把一行输入变成新的输出格？'),
      apply(parentChoice) {
        const useResidual = clampChoice(parentChoice, 2) === 0
        const r = computeFfnPostNorm(useResidual)
        return p(
          `Two affine projections (with ReLU leaving ${r.activeReluCount}/6 units) map x to FFN(x) = ${formatVec(r.ffnOut, 3)}; ${useResidual ? 'with residual skip' : 'without residual skip'}, pre-norm input is ${formatVec(r.added, 3)}.`,
          `两次仿射层（中间 ReLU 仅留 ${r.activeReluCount}/6 路）算出 FFN(x)=${formatVec(r.ffnOut, 3)}；${useResidual ? '接回残差' : '断开残差'}后进入归一化的向量是 ${formatVec(r.added, 3)}。`,
        )
      },
    },
    {
      id: 'vector',
      ask: p('How does slot-by-slot addition combine two equal-length coordinate vectors?', '按格相加怎样把两个同长度向量在各坐标合并？'),
      apply(parentChoice) {
        const useResidual = clampChoice(parentChoice, 2) === 0
        const r = computeFfnPostNorm(useResidual)
        return p(
          useResidual
            ? `Adding residual x = ${formatVec(r.input, 1)} and FFN(x) = ${formatVec(r.ffnOut, 3)} coordinate by coordinate gives ${formatVec(r.added, 3)}, boosting dim 0 to ${fmt(r.normed[0], 3)}.`
            : `Skipping residual addition discards x = ${formatVec(r.input, 1)}, leaving FFN(x) = ${formatVec(r.added, 3)} whose dim 0 normalizes only to ${fmt(r.normed[0], 3)}.`,
          useResidual
            ? `把 x=${formatVec(r.input, 1)} 与 FFN(x)=${formatVec(r.ffnOut, 3)} 逐格相加得 ${formatVec(r.added, 3)}，使最终第 0 维保持在 ${fmt(r.normed[0], 3)}。`
            : `跳过残差相加等于丢弃 x=${formatVec(r.input, 1)}，只剩 FFN(x)=${formatVec(r.added, 3)}，归一后第 0 维降为 ${fmt(r.normed[0], 3)}。`,
        )
      },
    },
    {
      id: 'spread',
      ask: p('How do subtracting the mean and dividing by standard deviation standardize one token row?', '减去均值并除以标准差（分散度）怎样重标定单个词元的特征行？'),
      apply(parentChoice) {
        const useResidual = clampChoice(parentChoice, 2) === 0
        const r = computeFfnPostNorm(useResidual)
        return p(
          `Centering ${formatVec(r.added, 3)} around mean μ = ${fmt(r.mean, 3)} and dividing by σ = ${fmt(r.std, 3)} produces Post-Norm ${formatVec(r.normed, 3)}.`,
          `将 ${formatVec(r.added, 3)} 减去均值 μ=${fmt(r.mean, 3)} 并除以标准差 σ=${fmt(r.std, 3)}，得到标准化结果 ${formatVec(r.normed, 3)}。`,
        )
      },
    },
  ],
}

const weightTyingNode: PaperNode = {
  view: { figure: () => import('./AttentionNumbers').then(m => m.Tied) },
  id: 'weight-tying',
  title: p('How can one word table help both reading and writing?', '同一张词表怎么既能读词，又能帮忙选词？'),
  section: '§3.4',
  intro: p(
    'To read “cat”, copy its four numbers. To predict a word, compare a fixed answer row with every row in that same table. Toggle the input multiplier. Which calculation uses the extra factor of two?',
    '读 cat 时，抄下它的四个数。选词时，拿给定的一行数和同一张表里的每个词比较。试着打开、关闭输入的两倍缩放。哪次计算会用上这个 2？',
  ),
  control: p('Input embedding scaling', '输入词向量缩放'),
  options: [
    p('Scaled by √d_model = ×2 (§3.4)', '乘以 √d_model = ×2（原论文 §3.4）'),
    p('Unscaled (×1)', '不缩放（×1）'),
  ],
  run(choice): Run {
    const scaled = clampChoice(choice, 2) === 0
    const r = computeWeightTying(scaled)
    const scaledRun = computeWeightTying(true)
    const unscaledRun = computeWeightTying(false)
    return {
      frames: [
        {
          title: p('Read “cat” from the table', '从表里读出 cat'),
          detail: p(
            `The table stores ${formatVec(r.catRow)} for cat. Multiply each slot by ${r.factor}. To compare lengths, square the numbers in a row, add, then take the square root. The length ratio is ${fmt(r.embNorm)} ÷ ${fmt(r.peNorm)} ≈ ${fmt(r.ratio, 2)}.`,
            `表里给 cat 存的是 ${formatVec(r.catRow)}。每格乘 ${r.factor}。要比较长短，把一行里的数各自平方，加起来再开平方。词和位置的长度之比是 ${fmt(r.embNorm)} ÷ ${fmt(r.peNorm)} ≈ ${fmt(r.ratio, 2)}。`,
          ),
          rows: [
            { label: p('Input E["cat"]', '输入词向量'), value: formatVec(r.scaledInput, 2), magnitude: clamp01(r.embNorm / 2.5) },
            { label: p('Word / PE norm ratio', '词向量 / 位置模长比'), value: `${fmt(r.ratio, 2)}×`, magnitude: clamp01(r.ratio / 2) },
          ],
        },
        {
          title: p('Score every word with the original table', '用原表给三个词打分'),
          detail: p(
            `Hold the decoder row fixed at ${formatVec(TIED_CONTEXT_H)}. The score for cat is 0.6 × 0.8 − 0.5 × 0.2 + 0.1 × 0.6 + 0.8 × 0.1 = 0.52. Compare all three scores, then use softmax to turn them into shares.`,
            `这里把写译文用的那行数固定为 ${formatVec(TIED_CONTEXT_H)}。对 cat 逐格相乘再相加，0.6 × 0.8 − 0.5 × 0.2 + 0.1 × 0.6 + 0.8 × 0.1 = 0.52。三个词都打完分，再用 softmax 换成份额。`,
          ),
          rows: TIED_VOCAB.map((w, i) => ({
            label: p(`logit("${w}") → P`, `"${w}" 得分 → 概率`),
            value: `${fmt(r.logits[i], 2)} → ${fmt(r.probs[i] * 100, 1)}%`,
            magnitude: r.probs[i],
          })),
        },
      ],
      question: p(
        'How does the norm of input E["cat"] compare to PE(2) under this scaling choice?',
        '在当前缩放设置下，输入词向量 E["cat"] 的模长与位置向量 PE(2) 相比如何？',
      ),
      answers: [
        p(`Stronger than PE(2) (ratio ${fmt(scaledRun.ratio, 2)}×)`, `强于位置向量（模长比 ${fmt(scaledRun.ratio, 2)}×）`),
        p(`Weaker than PE(2) (ratio ${fmt(unscaledRun.ratio, 2)}×)`, `弱于位置向量（模长比 ${fmt(unscaledRun.ratio, 2)}×）`),
        p('Same norm ratio either way', '两种设置模长比完全一样'),
      ],
      correct: scaled ? 0 : 1,
      reason: p(
        `With scale factor ${fmt(r.factor, 0)}, ||E["cat"]|| = ${fmt(r.embNorm, 3)} vs ||PE(2)|| = ${fmt(r.peNorm, 3)} (ratio ${fmt(r.ratio, 2)}×), while tied logits still score "naps" at ${fmt(r.probs[2] * 100, 1)}%.`,
        `乘以缩放因子 ${fmt(r.factor, 0)} 后，||E["cat"]|| = ${fmt(r.embNorm, 3)}，对比 ||PE(2)|| = ${fmt(r.peNorm, 3)}（比值 ${fmt(r.ratio, 2)}×）；同时输出端仍复用同一 E 使 "naps" 获得 ${fmt(r.probs[2] * 100, 1)}% 概率。`,
      ),
    }
  },
  needs: [
    {
      id: 'lookup',
      ask: p('How does E[id] look up one embedding row from a token’s ID?', '查表 E[id] 怎样按词元编号取出一行嵌入向量？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const scaled = clampChoice(parentChoice, 2) === 0
        const r = computeWeightTying(scaled)
        return p(
          `Table lookup pulls row E["cat"] = ${formatVec(r.catRow, 1)}; scaling by ×${fmt(r.factor, 0)} turns it into ${formatVec(r.scaledInput, 2)} (${fmt(r.ratio, 2)}× PE(2) norm).`,
          `查表取出 E["cat"] = ${formatVec(r.catRow, 1)}，按当前缩放 ×${fmt(r.factor, 0)} 变成 ${formatVec(r.scaledInput, 2)}（对 PE(2) 模长比 ${fmt(r.ratio, 2)}×）。`,
        )
      },
    },
    {
      id: 'dot',
      ask: p('How does dot product h · E[w] multiply matching coordinates and add them into a score?', '点积 h · E[w] 怎样把对应格相乘再相加算出每个词的得分？'),
      apply(parentChoice) {
        const scaled = clampChoice(parentChoice, 2) === 0
        const r = computeWeightTying(scaled)
        return p(
          `While entry input uses ×${fmt(r.factor, 0)} (${fmt(r.ratio, 2)}× PE norm), exit dots h with rows of the same table E to score [cat, dog, naps] = ${formatVec(r.logits, 2)}.`,
          `在输入端采用 ×${fmt(r.factor, 0)}（模长比 ${fmt(r.ratio, 2)}×）的同时，输出端直接拿 h 与同一张表 E 的各行做点积得 ${formatVec(r.logits, 2)}。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax convert raw output logits into positive probabilities summing to 1?', 'softmax 怎样把原始得分转成总和为 1 的输出概率？'),
      apply(parentChoice) {
        const scaled = clampChoice(parentChoice, 2) === 0
        const r = computeWeightTying(scaled)
        return p(
          `After entry scale ×${fmt(r.factor, 0)} (${fmt(r.ratio, 2)}× PE), softmax turns tied logits ${formatVec(r.logits, 2)} into [${r.probs.map((w) => fmt(w * 100, 1) + '%').join(', ')}] with "naps" first.`,
          `配合输入端 ×${fmt(r.factor, 0)} 缩放（比值 ${fmt(r.ratio, 2)}×），softmax 将共享矩阵打分 ${formatVec(r.logits, 2)} 转为 [${r.probs.map((w) => fmt(w * 100, 1) + '%').join(', ')}]。`,
        )
      },
    },
  ],
}

export const architectureNodes: PaperNode[] = [
  architectureNode,
  selfAttentionNode,
  causalAttentionNode,
  crossAttentionNode,
  scalingNode,
  multiHeadNode,
  positionalEncodingNode,
  ffnPostNormNode,
  weightTyingNode,
]
