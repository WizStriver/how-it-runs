import { readingSources } from '../lessons/reading/sources'
// @Author: XieBaoBin

import type { Frame, Heatmap, Pair, PaperNode } from '../lessons/attention-paper/types'
import {
  alignmentScore,
  ALIGNMENT_ANNOTATIONS,
  ALIGNMENT_DECODER_STATES,
  ALIGNMENT_SOURCE_TOKENS,
} from '../lessons/foundations/history'

const p = (en: string, zh: string): Pair => [en, zh]
const tokPair = (tok: string): Pair => [tok, tok]
const fmt = (x: number, digits = 3): string => {
  const rounded = Number(x.toFixed(digits))
  return Object.is(rounded, -0) ? '0' : String(rounded)
}
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))
const clampChoice = (choice: number, length: number): number => {
  if (!Number.isFinite(choice)) return 0
  return Math.max(0, Math.min(length - 1, Math.round(choice)))
}
const fmtVec = (v: readonly number[], digits = 3): string =>
  `[${v.map((x) => fmt(x, digits)).join(', ')}]`

function dot(a: readonly number[], b: readonly number[]): number {
  let s = 0
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]
  return s
}

function softmax(logits: readonly number[]): number[] {
  const m = Math.max(...logits)
  const exps = logits.map((x) => Math.exp(x - m))
  const total = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / total)
}

function weightedMix(
  weights: readonly number[],
  vectors: readonly (readonly [number, number])[],
): [number, number] {
  return [
    weights.reduce((s, w, i) => s + w * vectors[i][0], 0),
    weights.reduce((s, w, i) => s + w * vectors[i][1], 0),
  ]
}

// ---------------------------------------------------------------------------
// 1. Bahdanau et al. (ICLR 2015) · Credit assignment without alignment labels
// ---------------------------------------------------------------------------

export const BAHDANAU_CONDITIONS = [
  { labelWord: 'black', targetIdx: 2, sPrevIdx: 1, tagEn: 'Target "black" · prior state s₁', tagZh: '目标词 "black" · 前步状态 s₁' },
  { labelWord: 'cat', targetIdx: 1, sPrevIdx: 2, tagEn: 'Target "cat" · prior state s₂', tagZh: '目标词 "cat" · 前步状态 s₂' },
  { labelWord: 'black', targetIdx: 2, sPrevIdx: 2, tagEn: 'Mismatch: target "black" · state s₂', tagZh: '对照：目标词 "black" · 错配前步状态 s₂' },
] as const

const TARGET_VOCAB = ['the', 'cat', 'black'] as const
// Readout matrix W_y mapping 2D context c_t -> target logits [the, cat, black]
const TARGET_READOUT_W: readonly (readonly [number, number])[] = [
  [1.0, -1.0], // le=[1.2, 0] favors 'the'
  [-1.0, 1.0], // chat=[0, 1.2] favors 'cat'
  [-1.2, -1.2], // noir=[-0.9, -0.9] favors 'black'
]

export function computeBahdanauCredit(choice: number) {
  const idx = clampChoice(choice, BAHDANAU_CONDITIONS.length)
  const cond = BAHDANAU_CONDITIONS[idx]
  const sPrev = ALIGNMENT_DECODER_STATES[cond.sPrevIdx]
  // Tie all three output coefficients to one trainable gain. At unit gain,
  // the existing additive encoder returns the sum of its three tanh features.
  const features = ALIGNMENT_ANNOTATIONS.map(h => alignmentScore(sPrev, h, 1))
  const va0 = 0
  const lr = 2.5

  const evaluate = (va: number) => {
    const scores = features.map((u) => va * u)
    const weights = softmax(scores)
    const context = weightedMix(weights, ALIGNMENT_ANNOTATIONS)
    const logits = TARGET_READOUT_W.map((w) => dot(w, context))
    const probs = softmax(logits)
    const targetProb = probs[cond.targetIdx]
    const loss = -Math.log(Math.max(1e-12, targetProb))
    return { scores, weights, context, logits, probs, targetProb, loss }
  }

  const before = evaluate(va0)
  // Chain rule without word-alignment supervision:
  // dL/dc_t = (probs - oneHot(target)) * W_y
  const dLdc: [number, number] = [0, 0]
  for (let k = 0; k < TARGET_VOCAB.length; k += 1) {
    const err = before.probs[k] - (k === cond.targetIdx ? 1 : 0)
    dLdc[0] += err * TARGET_READOUT_W[k][0]
    dLdc[1] += err * TARGET_READOUT_W[k][1]
  }
  // Source credit g_i = <dL/dc_t, h_i> (negative means more weight on source i lowers word loss)
  const sourceCredit = ALIGNMENT_ANNOTATIONS.map((h) => dot(dLdc, h))
  const expectedG = before.weights.reduce((s, a, i) => s + a * sourceCredit[i], 0)
  // Softmax Jacobian dL/de_i = alpha_i * (g_i - E_alpha[g])
  const dLde = before.weights.map((a, i) => a * (sourceCredit[i] - expectedG))
  // Parameter gradient dL/dv_a = sum_i (dL/de_i) * feature_i
  const gradVa = dLde.reduce((s, g, i) => s + g * features[i], 0)
  const va1 = va0 - lr * gradVa
  const after = evaluate(va1)
  const topAfterIdx = after.weights.indexOf(Math.max(...after.weights))

  return {
    idx,
    cond,
    sPrev,
    features,
    va0,
    va1,
    lr,
    gradVa,
    dLdc,
    sourceCredit,
    dLde,
    before,
    after,
    topAfterIdx,
  }
}

// ---------------------------------------------------------------------------
// 2. Luong et al. (EMNLP 2015) · Current state h_t, global scores & -> Q/K/V
// ---------------------------------------------------------------------------

export const LUONG_SCORE_MODES = ['dot', 'general', 'concat'] as const
export type LuongScoreMode = (typeof LUONG_SCORE_MODES)[number]

// Encoder states h̄_s for ['le', 'chat', 'noir'] & current decoder state h_t (after RNN update)
export const LUONG_HT: readonly [number, number] = [0.9, 0.2]
export const LUONG_HS: readonly (readonly [number, number])[] = [
  [1.0, 0.1], // le
  [0.2, 1.1], // chat
  [-1.1, 0.8], // noir
]
// Learned bilinear matrix W_a for `general`: h_t^T W_a = [-1.13, 1.08]
const LUONG_WA: readonly (readonly [number, number])[] = [
  [-1.3, 0.4],
  [0.2, 3.6],
]
// Weights for `concat`: v_a^T tanh(W_c [h_t; h̄_s])
const LUONG_CONCAT_W: readonly (readonly [number, number, number, number])[] = [
  [-1.2, 0.5, -1.4, 0.4],
  [0.3, 1.1, -0.4, 1.3],
]
const LUONG_CONCAT_V: readonly [number, number] = [1.4, 0.7]
// Attentional layer W_c [c_t; h_t] -> 2D h̃_t
const LUONG_ATTN_WC: readonly (readonly [number, number, number, number])[] = [
  [0.8, -0.2, 0.4, 0.3],
  [0.1, 0.9, -0.2, 0.6],
]

export function computeLuongGlobal(choice: number) {
  const idx = clampChoice(choice, LUONG_SCORE_MODES.length)
  const mode = LUONG_SCORE_MODES[idx]

  const qGeneral: [number, number] = [
    LUONG_HT[0] * LUONG_WA[0][0] + LUONG_HT[1] * LUONG_WA[1][0],
    LUONG_HT[0] * LUONG_WA[0][1] + LUONG_HT[1] * LUONG_WA[1][1],
  ]

  const scores = LUONG_HS.map((hs) => {
    if (mode === 'dot') return dot(LUONG_HT, hs)
    if (mode === 'general') return dot(qGeneral, hs)
    const hidden = LUONG_CONCAT_W.map((row) =>
      Math.tanh(
        row[0] * LUONG_HT[0] +
          row[1] * LUONG_HT[1] +
          row[2] * hs[0] +
          row[3] * hs[1],
      ),
    )
    return LUONG_CONCAT_V[0] * hidden[0] + LUONG_CONCAT_V[1] * hidden[1]
  })

  const weights = softmax(scores)
  const context = weightedMix(weights, LUONG_HS)
  const attentional: [number, number] = [
    Math.tanh(
      LUONG_ATTN_WC[0][0] * context[0] +
        LUONG_ATTN_WC[0][1] * context[1] +
        LUONG_ATTN_WC[0][2] * LUONG_HT[0] +
        LUONG_ATTN_WC[0][3] * LUONG_HT[1],
    ),
    Math.tanh(
      LUONG_ATTN_WC[1][0] * context[0] +
        LUONG_ATTN_WC[1][1] * context[1] +
        LUONG_ATTN_WC[1][2] * LUONG_HT[0] +
        LUONG_ATTN_WC[1][3] * LUONG_HT[1],
    ),
  ]
  const topSourceIdx = weights.indexOf(Math.max(...weights))
  return {
    idx,
    mode,
    ht: LUONG_HT,
    qGeneral,
    scores,
    weights,
    context,
    attentional,
    topSourceIdx,
    topSource: ALIGNMENT_SOURCE_TOKENS[topSourceIdx],
  }
}

function heatmap(rows: Pair[], columns: Pair[], cells: (number | null)[][]): Heatmap {
  return { rows, columns, cells }
}

// ---------------------------------------------------------------------------
// Exported Concept Nodes: alignmentPaperNodes
// ---------------------------------------------------------------------------

const bahdanauCreditNode: PaperNode = {
  sources: readingSources('bahdanau'),
  id: 'bahdanau-credit',
  title: p(
    'How can a reference word teach the model where to look?',
    '只给正确译词，模型怎样学会该看原句哪里？',
  ),
  section: 'Bahdanau et al. 2015 · §3.1 · Eq. (5–6) · App. A.1.2',
  intro: p(
    'Bahdanau, Cho & Bengio (ICLR 2015) score each source annotation before updating the decoder state. In this experiment, the three output coefficients share one trainable gain g. The reference word supplies the loss. Follow its gradient back to g.',
    'Bahdanau 等（ICLR 2015）在更新解码状态前给原文笔记打分。本实验把打分器的三个输出系数绑成同一个可学参数 g。训练数据给出参考译词，跟着这个词的损失往回走，看它怎样改变 g。',
  ),
  control: p('Observed target word & prior state', '训练观测到的目标词与前步状态'),
  options: [
    p(BAHDANAU_CONDITIONS[0].tagEn, BAHDANAU_CONDITIONS[0].tagZh),
    p(BAHDANAU_CONDITIONS[1].tagEn, BAHDANAU_CONDITIONS[1].tagZh),
    p(BAHDANAU_CONDITIONS[2].tagEn, BAHDANAU_CONDITIONS[2].tagZh),
  ],
  run(choice) {
    const r = computeBahdanauCredit(choice)
    const labelWord = r.cond.labelWord
    const topWord = ALIGNMENT_SOURCE_TOKENS[r.topAfterIdx]
    const creditHeatmap = heatmap(
      [
        p('Before (g = 0)', '更新前 (g = 0)'),
        p(`After 1 step (g = ${fmt(r.va1, 2)})`, `更新 1 步 (g = ${fmt(r.va1, 2)})`),
      ],
      ALIGNMENT_SOURCE_TOKENS.map(tokPair),
      [r.before.weights, r.after.weights],
    )
    const dirEn = r.gradVa < 0 ? 'positive' : 'negative'
    const dirZh = r.gradVa < 0 ? '正方向' : '负方向'

    return {
      frames: [
        {
          title: p('1 · Prior state sₜ₋₁ meets untrained g = 0', '1 · 前步状态 sₜ₋₁ 遇上未训练的 g = 0'),
          detail: p(
            `Project the prior state ${fmtVec(r.sPrev, 1)} and each source note separately. Add the projections and bias, apply tanh, then sum the three features: uᵢ = Σ tanh(Ws + Uhᵢ + b). Each score is g × uᵢ. At g = 0, all scores are zero, so each note gets one third and c = [0.1, 0.1].`,
            `前步状态 ${fmtVec(r.sPrev, 1)} 与各原文笔记分别做线性变换，相加并加上偏置，取 tanh 后把三个特征求和：uᵢ = Σ tanh(Ws + Uhᵢ + b)。各位置打分为 g × uᵢ。g 为零时各位置同分，权重各占三分之一，上下文为 [0.1, 0.1]。`,
          ),
          rows: [
            { label: p('Prior state sₜ₋₁', '前步解码状态 sₜ₋₁'), value: fmtVec(r.sPrev, 1) },
            { label: p('Additive feature sum uᵢ', '各源位置的加性特征和 uᵢ'), value: fmtVec(r.features, 2) },
            { label: p(`P("${labelWord}") & loss`, `目标 "${labelWord}" 概率与损失`), value: `${fmt(r.before.targetProb * 100, 1)}% → L = ${fmt(r.before.loss, 3)}`, magnitude: clamp01(r.before.loss / 2) },
          ],
        },
        {
          title: p('2 · Word loss credits each source note without labels', '2 · 无对齐标注：译词损失反推各原词贡献'),
          detail: p(
            `Target label "${labelWord}" only checks the final word distribution. Pulling context along −∂L/∂cₜ = ${fmtVec([-r.dLdc[0], -r.dLdc[1]], 2)} credits source notes [${r.sourceCredit.map((g) => fmt(g, 2)).join(', ')}] (negative lowers loss!).`,
            `训练集只给了目标词 "${labelWord}"。输出误差反传到上下文向量 cₜ 后，无需任何词对齐标注，自动算得各原词的损失敏感度 [${r.sourceCredit.map((g) => fmt(g, 2)).join(', ')}]（越负越能帮目标降损失）。`,
          ),
          rows: [
            { label: p('dL/dcₜ (word error pull)', '词损失对上下文 cₜ 梯度'), value: fmtVec(r.dLdc, 3) },
            { label: p('dL/dg (score param slope)', '打分参数 g 的梯度'), value: fmt(r.gradVa, 3), magnitude: clamp01(Math.abs(r.gradVa)) },
            { label: p('Update g ← g − 2.5·dL/dg', '更新 g ← g − 2.5·dL/dg'), value: `0 → ${fmt(r.va1, 3)} (${dirEn})`, valueZh: `0 → ${fmt(r.va1, 3)}（${dirZh}）`, magnitude: clamp01(Math.abs(r.va1) / 3) },
          ],
        },
        {
          title: p('3 · One update concentrates weights and drops loss', '3 · 一步更新后权重自动集中、译词损失下降'),
          detail: p(
            `Because sₜ₋₁ and target "${labelWord}" combine through dL/dcₜ, shifting g to ${fmt(r.va1, 2)} lifts "${topWord}" share from 33.3% to ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}% and drops loss ${fmt(r.before.loss, 3)} → ${fmt(r.after.loss, 3)}.`,
            `目标词的损失决定这次参数更新：g 移至 ${fmt(r.va1, 2)}（${dirZh}）后，"${topWord}" 权重从 33.3% 升到 ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}%，目标损失由 ${fmt(r.before.loss, 3)} 降至 ${fmt(r.after.loss, 3)}。`,
          ),
          heatmap: creditHeatmap,
          rows: [
            { label: p(`Top source "${topWord}"`, `更新后最高权重 "${topWord}"`), value: `${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}%`, magnitude: r.after.weights[r.topAfterIdx] },
            { label: p(`P("${labelWord}") before → after`, `P("${labelWord}") 前 → 后`), value: `${fmt(r.before.targetProb * 100, 1)}% → ${fmt(r.after.targetProb * 100, 1)}%`, magnitude: r.after.targetProb },
            { label: p('Cross-entropy loss', '交叉熵损失前 → 后'), value: `${fmt(r.before.loss, 3)} → ${fmt(r.after.loss, 3)}`, magnitude: clamp01(r.after.loss / 2) },
          ],
        },
      ],
      question: p(
        `Starting from g = 0 under "${r.cond.tagEn}", how does one target-loss gradient step move g and the peak weight?`,
        `在「${r.cond.tagZh}」下从 g = 0 出发，仅靠目标词损失更新一步后 g 与峰值权重如何变化？`,
      ),
      answers: [
        p(`g moves positive (+${fmt(Math.abs(computeBahdanauCredit(0).va1), 2)}) → peaks on "noir"`, `g 向正移动（+${fmt(Math.abs(computeBahdanauCredit(0).va1), 2)}）→ 峰值聚焦 "noir"`),
        p(`g moves positive (+${fmt(Math.abs(computeBahdanauCredit(1).va1), 2)}) → peaks on "chat"`, `g 向正移动（+${fmt(Math.abs(computeBahdanauCredit(1).va1), 2)}）→ 峰值聚焦 "chat"`),
        p(`g flips negative (${fmt(computeBahdanauCredit(2).va1, 2)}) to still lift "noir"`, `g 反向变为负值（${fmt(computeBahdanauCredit(2).va1, 2)}），仍把权重推向 "noir"`),
      ],
      correct: r.idx,
      reason: p(
        `Without alignment labels, next-word gradient dL/dcₜ = ${fmtVec(r.dLdc, 2)} produces dL/dg = ${fmt(r.gradVa, 3)}, stepping g to ${fmt(r.va1, 3)} so "${topWord}" gets ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}% and loss drops to ${fmt(r.after.loss, 3)}.`,
        `训练全程只有译词标签 "${labelWord}"；损失反传算出 dL/dg = ${fmt(r.gradVa, 3)}，推动 g → ${fmt(r.va1, 3)}，让 "${topWord}" 分得 ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}% 权重，损失降到 ${fmt(r.after.loss, 3)}。`,
      ),
    }
  },
  needs: [
    {
      id: 'lang-log-loss',
      ask: p('How does the predicted target probability turn into a cross-entropy loss?', '目标词的预测概率怎样变成训练要下降的交叉熵损失？'),
      choiceFor: () => 2,
      apply(parentChoice) {
        const r = computeBahdanauCredit(parentChoice)
        return p(
          `Using −ln(p), target "${r.cond.labelWord}" starts at P = ${fmt(r.before.targetProb * 100, 1)}% (loss ${fmt(r.before.loss, 3)}) and improves to ${fmt(r.after.targetProb * 100, 1)}% (loss ${fmt(r.after.loss, 3)}) after updating g.`,
          `按 −ln(p) 计算，目标词 "${r.cond.labelWord}" 从 ${fmt(r.before.targetProb * 100, 1)}%（损失 ${fmt(r.before.loss, 3)}）随 g 更新升到 ${fmt(r.after.targetProb * 100, 1)}%（损失 ${fmt(r.after.loss, 3)}）。`,
        )
      },
    },
    {
      id: 'gradient',
      ask: p('Why does subtracting a scaled slope move a parameter downhill?', '为什么减去乘步长的斜率会让参数朝降低损失的方向移动？'),
      choiceFor: (c) => (clampChoice(c, 3) === 2 ? 0 : 1),
      apply(parentChoice) {
        const r = computeBahdanauCredit(parentChoice)
        return p(
          `Chain rule gives slope dL/dg = ${fmt(r.gradVa, 3)}; subtracting 2.5 × (${fmt(r.gradVa, 3)}) sets g = ${fmt(r.va1, 3)} and lowers loss from ${fmt(r.before.loss, 3)} to ${fmt(r.after.loss, 3)}.`,
          `链式法则算得斜率 dL/dg = ${fmt(r.gradVa, 3)}；减去 2.5 × (${fmt(r.gradVa, 3)}) 把 g 调至 ${fmt(r.va1, 3)}，损失从 ${fmt(r.before.loss, 3)} 降到 ${fmt(r.after.loss, 3)}。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax turn updated alignment scores into weights adding to 1?', 'softmax 怎样把更新后的对齐打分转成总和为 1 的权重？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeBahdanauCredit(parentChoice)
        return p(
          `Softmax turns scores ${fmtVec(r.after.scores, 2)} at g = ${fmt(r.va1, 2)} into shares [${r.after.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}] summing to 1.`,
          `Softmax 把 g = ${fmt(r.va1, 2)} 时的分数 ${fmtVec(r.after.scores, 2)} 变成相加等于 1 的份额 [${r.after.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]。`,
        )
      },
    },
    {
      id: 'mix',
      ask: p('How do attention shares blend source annotations so gradients flow back?', '注意力份额怎样加权混合原文笔记，同时让梯度传回各原词？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeBahdanauCredit(parentChoice)
        return p(
          `Context cₜ = ∑ αᵢ hᵢ shifts from uniform [0.1, 0.1] to ${fmtVec(r.after.context, 3)} (${ALIGNMENT_SOURCE_TOKENS[r.topAfterIdx]} at ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}%), steering readout toward "${r.cond.labelWord}".`,
          `上下文 cₜ = ∑ αᵢ hᵢ 从均等 [0.1, 0.1] 移向 ${fmtVec(r.after.context, 3)}（"${ALIGNMENT_SOURCE_TOKENS[r.topAfterIdx]}" 占 ${fmt(r.after.weights[r.topAfterIdx] * 100, 1)}%），让读出服务 "${r.cond.labelWord}"。`,
        )
      },
    },
  ],
}

const luongGlobalNode: PaperNode = {
  sources: readingSources('luong', 'luongScores'),
  id: 'luong-global',
  title: p('What changes if the same words get a different scoring rule?', '给同一组词换一种打分公式，读到的内容怎样变？'),
  section: 'Luong, Pham & Manning 2015 · §3.1, Fig. 2 · global scoring',
  intro: p(
    'Unlike Bahdanau (prior state sₜ₋₁ before the RNN step), Luong et al. (EMNLP 2015) first compute the CURRENT decoder hidden state hₜ, attend across all source states h̄ₛ to replace a fixed last-state bottleneck, and test dot vs general (Wₐ) vs concat on the exact same inputs—the direct bridge to Transformer’s decoupled Q, K, and V.',
    '区别于 Bahdanau（先用前步状态 sₜ₋₁ 注意力再更新状态），Luong 等（EMNLP 2015）先更新得到当前译文隐状态 hₜ，再拿 hₜ 读遍全部源隐状态 h̄ₛ 取代固定句尾笔记。用同一组输入对比 dot、general（Wₐ）与 concat，便看清后来 Transformer 如何把它们拆解为 Q、K、V。',
  ),
  control: p('Luong score function (fixed hₜ & h̄ₛ)', 'Luong 全局打分公式（同组输入 hₜ 与 h̄ₛ）'),
  options: [
    p('dot: hₜᵀ · h̄ₛ (unrotated axes)', 'dot：hₜᵀ · h̄ₛ（无对齐矩阵直接点积）'),
    p('general: hₜᵀ Wₐ h̄ₛ (bilinear alignment)', 'general：hₜᵀ Wₐ h̄ₛ（引入双线性矩阵 Wₐ）'),
    p('concat: vₐᵀ tanh(Wₐ [hₜ; h̄ₛ])', 'concat：vₐᵀ tanh(Wₐ [hₜ; h̄ₛ])（拼接后加激活）'),
  ],
  run(choice) {
    const r = computeLuongGlobal(choice)
    const dotRun = computeLuongGlobal(0)
    const genRun = computeLuongGlobal(1)
    const catRun = computeLuongGlobal(2)
    const globalWeights = heatmap(
      [tokPair('dot'), tokPair('general'), tokPair('concat')],
      ALIGNMENT_SOURCE_TOKENS.map(tokPair),
      [dotRun.weights, genRun.weights, catRun.weights],
    )
    const formulaLineEn =
      r.idx === 0
        ? `Plain dot hₜᵀ h̄ₛ compares hₜ = ${fmtVec(r.ht, 1)} with source axes directly; "le" gets the highest score for these coordinates.`
        : r.idx === 1
          ? `The teaching matrix Wₐ maps hₜ into query hₜᵀ Wₐ = ${fmtVec(r.qGeneral, 2)}, giving source "noir" the highest weight in this example.`
          : `Concat feeds [hₜ; h̄ₛ] through tanh(Wₐ·) before dotting vₐ, scoring all three positions nonlinearly.`
    const formulaLineZh =
      r.idx === 0
        ? `直接点积 hₜᵀ h̄ₛ 使用当前状态 hₜ = ${fmtVec(r.ht, 1)}，这组坐标让首词 "le" 得分最高。`
        : r.idx === 1
          ? `本例的矩阵 Wₐ 先把 hₜ 映射为 ${fmtVec(r.qGeneral, 2)} 再和源隐状态点积，此时 "noir" 的权重最高。`
          : `Concat 把 [hₜ; h̄ₛ] 拼接后经 Wₐ 与 tanh 非线性，再乘 vₐ 算出各原词匹配分。`

    return {
      frames: [
        {
          title: p('1 · Timing shift: current hₜ vs Bahdanau sₜ₋₁', '1 · 时机变化：先算当前 hₜ（对比 Bahdanau 的 sₜ₋₁）'),
          detail: p(
            `Bahdanau queries with prior sₜ₋₁ before advancing; Luong advances the stacked decoder first to current hₜ = ${fmtVec(r.ht, 1)}, then scores all source states h̄ₛ in parallel via ${r.mode}.`,
            `Bahdanau 先用上一步 sₜ₋₁ 拉取上下文再更新隐状态；Luong 先走完当前解码步得到 hₜ = ${fmtVec(r.ht, 1)}，再用 ${r.mode} 对全句源隐状态 h̄ₛ = [le, chat, noir] 一次打分。`,
          ),
          rows: ALIGNMENT_SOURCE_TOKENS.map((tok, i) => ({
            label: p(`score(${r.mode}, "${tok}")`, `${r.mode} 得分 ("${tok}")`),
            value: fmt(r.scores[i], 3),
            magnitude: clamp01((r.scores[i] + 1.5) / 4),
          })),
        },
        {
          title: p('2 · Dynamic global cₜ vs fixed last-state bottleneck', '2 · 动态全局加权 cₜ 对比固定句尾 h̄₃ 瓶颈'),
          detail: p(
            formulaLineEn + ` The fixed-context encoder hands off a summary of the full source once. Luong computes a fresh mix cₜ = ${fmtVec(r.context, 3)} for this target state. Each heatmap row uses a different scoring rule on the same inputs.`,
            formulaLineZh + ` 定长编码器一次交接整句的摘要。Luong 用当前译文状态重新混合源状态，得到 cₜ = ${fmtVec(r.context, 3)}。热图三行是同一输入、三种打分的结果。`,
          ),
          heatmap: globalWeights,
          rows: [
            { label: p(`Top alignment ("${r.topSource}")`, `当前对齐峰值 ("${r.topSource}")`), value: `${fmt(r.weights[r.topSourceIdx] * 100, 1)}%`, magnitude: r.weights[r.topSourceIdx] },
            { label: p('Dynamic cₜ (Luong)', '动态上下文 cₜ'), value: fmtVec(r.context, 3), magnitude: clamp01((r.context[0] + 1.2) / 2.4) },
            { label: p('Attentional h̃ₜ = tanh(W_c[cₜ;hₜ])', '注意力融合向量 h̃ₜ'), value: fmtVec(r.attentional, 3), magnitude: clamp01((r.attentional[1] + 1) / 2) },
          ],
        },
        {
          title: p('3 · From Luong Wₐ & raw h̄ₛ to Transformer Q, K, V', '3 · 从 Luong 走向 Transformer 的 Q、K、V 来源'),
          detail: p(
            'Luong uses one RNN state h̄ₛ for both matching scores AND weighted readout, still running RNN steps sequentially. Vaswani et al. (2017) drop the recurrence and split projections: target rows provide Q = X W^Q, and the source rows provide K = Y W^K for matching and V = Y W^V for readout. Per head, scores are scaled by 1/√dₖ.',
            'Luong 中同一份源隐状态 h̄ₛ 同时承担“匹配打分”和“混合读取内容”，且仍依赖序列循环产生 hₜ。Transformer 交叉注意力从译文行算 Q = X W^Q，从原文行分别算匹配键 K = Y W^K 和内容值 V = Y W^V。每个头将 Q 与 K 的点积除以 √dₖ 后再做 softmax。',
          ),
          rows: [
            { label: p('Query origin', 'Q 的由来'), value: `hₜ = ${fmtVec(r.ht, 2)} → Q = X W^Q` },
            { label: p('Key vs Value split', 'K 与 V 解耦来源'), value: `h̄ₛ → K = Y W^K, V = Y W^V` },
            { label: p(`Peak under ${r.mode}`, `${r.mode} 峰值占比`), value: `${r.topSource} (${fmt(r.weights[r.topSourceIdx] * 100, 1)}%)`, magnitude: r.weights[r.topSourceIdx] },
          ],
        },
      ],
      question: p(
        `Keeping hₜ = [0.9, 0.2] and source h̄ₛ fixed, what peak alignment emerges under Luong "${r.mode}"?`,
        `在相同输入 hₜ = [0.9, 0.2] 与源状态 h̄ₛ 下，Luong「${r.mode}」把最高权重分给了哪个原词？`,
      ),
      answers: [
        p(`"${dotRun.topSource}" (${fmt(dotRun.weights[dotRun.topSourceIdx] * 100, 1)}% · dot)`, `原词 "${dotRun.topSource}"（${fmt(dotRun.weights[dotRun.topSourceIdx] * 100, 1)}% · 未旋转直接点积）`),
        p(`"${genRun.topSource}" (${fmt(genRun.weights[genRun.topSourceIdx] * 100, 1)}% · general)`, `原词 "${genRun.topSource}"（${fmt(genRun.weights[genRun.topSourceIdx] * 100, 1)}% · general 矩阵 Wₐ 对齐）`),
        p(`"${catRun.topSource}" (${fmt(catRun.weights[catRun.topSourceIdx] * 100, 1)}% · concat + tanh score)`, `原词 "${catRun.topSource}"（${fmt(catRun.weights[catRun.topSourceIdx] * 100, 1)}% · concat 非线性打分）`),
      ],
      correct: r.idx,
      reason: p(
        `Under "${r.mode}", scores ${fmtVec(r.scores, 2)} give "${r.topSource}" ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% and dynamic context ${fmtVec(r.context, 3)} (building attentional h̃ₜ = ${fmtVec(r.attentional, 3)}); Transformer splits that bilinear query-key role into Q, K, and separate readout V.`,
        `在「${r.mode}」下算分 ${fmtVec(r.scores, 2)}，将 ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% 给 "${r.topSource}" 并混出动态 cₜ = ${fmtVec(r.context, 3)}（融合后 h̃ₜ = ${fmtVec(r.attentional, 3)}）；Transformer 再把这套机制升级成独立的 Q、K、V 投影。`,
      ),
    }
  },
  needs: [
    {
      id: 'dot',
      ask: p('How does Luong dot multiply matching slots of hₜ and source state h̄ₛ?', 'Luong 的 dot 打分怎样把 hₜ 与源状态 h̄ₛ 对应格相乘再相加？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeLuongGlobal(parentChoice)
        return p(
          `Luong ${r.mode} outputs alignment scores ${fmtVec(r.scores, 3)} across [le, chat, noir]; plain dot computes hₜᵀ h̄ₛ directly without rotating coordinates.`,
          `Luong「${r.mode}」对 [le, chat, noir] 算出得分 ${fmtVec(r.scores, 3)}；其中纯 dot 直接把未旋转的 hₜ = ${fmtVec(r.ht, 1)} 与源隐状态逐格乘加。`,
        )
      },
    },
    {
      id: 'affine',
      ask: p('How does multiplying hₜ by a matrix Wₐ transform query coordinates before scoring source states?', '矩阵 Wₐ 怎样把查询向量 hₜ 变换后再去和源状态匹配？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeLuongGlobal(parentChoice)
        return p(
          r.idx === 1
            ? `In "general", multiplying hₜ = [0.9, 0.2] by Wₐ transforms it to ${fmtVec(r.qGeneral, 2)}, lifting "noir" to ${fmt(r.weights[2] * 100, 1)}% (prefiguring Transformer W^Q/W^K).`
            : `In "${r.mode}", the chosen scoring rule puts "${r.topSource}" at ${fmt(r.weights[r.topSourceIdx] * 100, 1)}%, whereas bilinear Wₐ maps the same query to [−1.13, 1.08].`,
          r.idx === 1
            ? `在 general 模式中，矩阵 Wₐ 先将 hₜ=[0.9, 0.2] 映射到 ${fmtVec(r.qGeneral, 2)}，才使 "noir" 占 ${fmt(r.weights[2] * 100, 1)}%（这正对应后来 Transformer 的 W^Q/W^K 投影）。`
            : `当前在「${r.mode}」下峰值在 "${r.topSource}"（${fmt(r.weights[r.topSourceIdx] * 100, 1)}%）；换用 general 时，Wₐ 会把同一个查询映射到 ${fmtVec(r.qGeneral, 2)}。`,
        )
      },
    },
    {
      id: 'probability',
      ask: p('How does softmax convert raw Luong alignment scores into dynamic shares adding to 1?', 'softmax 怎样把 Luong 对齐分数变成总和为 1 的动态权重？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeLuongGlobal(parentChoice)
        return p(
          `Softmax converts "${r.mode}" scores ${fmtVec(r.scores, 2)} into weights [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]. Each source state contributes in proportion to its weight.`,
          `Softmax 把「${r.mode}」的得分 ${fmtVec(r.scores, 2)} 归一化为动态份额 [${r.weights.map((w) => fmt(w * 100, 1) + '%').join(', ')}]，每个原文状态按相应份额进入混合。`,
        )
      },
    },
    {
      id: 'cross-attention',
      ask: p('How does Transformer cross-attention replace hₜ and h̄ₛ with separate Q, K, and V?', 'Transformer 交叉注意力怎样把 hₜ 与共用 h̄ₛ 拆成独立的 Q、K、V？'),
      choiceFor: () => 0,
      apply(parentChoice) {
        const r = computeLuongGlobal(parentChoice)
        return p(
          `While Luong (${r.mode}) gives "${r.topSource}" ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% reading raw h̄ₛ for both score and blend (cₜ = ${fmtVec(r.context, 3)}), Transformer projects separate Q, K, and V matrices without RNN recurrence.`,
          `Luong（${r.mode}）让 "${r.topSource}" 占 ${fmt(r.weights[r.topSourceIdx] * 100, 1)}% 并混出 ${fmtVec(r.context, 3)} 时，源状态 h̄ₛ 身兼键与值；Transformer 用独立 W^Q、W^K、W^V 彻底解耦且去掉了循环依赖。`,
        )
      },
    },
  ],
}

export const alignmentPaperNodes: PaperNode[] = [
  bahdanauCreditNode,
  luongGlobalNode,
]
