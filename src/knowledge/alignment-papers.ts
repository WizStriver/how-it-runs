import { readingSources } from '../lessons/reading/sources'
// @Author: XieBaoBin

import type { Frame, Heatmap, Pair, PaperNode } from './model'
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
export const TARGET_READOUT_W: readonly (readonly [number, number])[] = [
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
  // Recheck the analytic gradient with a tiny turn that the learner can reproduce.
  const nudge = 0.001
  const lossAtNudge = evaluate(va0 + nudge).loss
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
    nudge,
    lossAtNudge,
    dLdc,
    sourceCredit,
    dLde,
    expectedG,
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
export const LUONG_WA: readonly (readonly [number, number])[] = [
  [-1.3, 0.4],
  [0.2, 3.6],
]
// Weights for `concat`: v_a^T tanh(W_c [h_t; h̄_s])
export const LUONG_CONCAT_W: readonly (readonly [number, number, number, number])[] = [
  [-1.2, 0.5, -1.4, 0.4],
  [0.3, 1.1, -0.4, 1.3],
]
export const LUONG_CONCAT_V: readonly [number, number] = [1.4, 0.7]
// Attentional layer W_c [c_t; h_t] -> 2D h̃_t
export const LUONG_ATTN_WC: readonly (readonly [number, number, number, number])[] = [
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
  view: { figure: () => import('../lessons/reading/PaperEvidence').then(m => m.Correction) },
  title: p(
    'How can a reference word teach the model where to look?',
    '只给正确译词，模型怎样学会该看原句哪里？',
  ),
  section: 'Bahdanau et al. 2015 · §3.1 · Eq. (5–6) · App. A.1.2',
  intro: p(
    'French “le chat noir” means “the black cat”. Can a translator learn where to look if the teacher gives only the next English word? In this small version of Bahdanau et al. (ICLR 2015), try changing that answer while keeping the same previous step.',
    '法语 le chat noir 的意思是“那只黑猫”。老师只告诉翻译器下一个英语词，它能自己学会该看哪里吗？试试这个简化的 Bahdanau 实验（ICLR 2015），保持上一步不变，只换正确答案。',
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
    const gainTerms = r.dLde.map((change, i) => change * r.features[i])
    const dirEn = r.gradVa < 0 ? 'positive' : 'negative'
    const dirZh = r.gradVa < 0 ? '正方向' : '负方向'

    return {
      frames: [
        {
          title: p('1 · Why is it a three-way tie?', '1 · 为什么起初三张平分？'),
          detail: p(
            'Start with one note per word. The previous step helps score each note. Our single adjustable dial g multiplies every score by zero at first. Three equal scores give each note a third of the vote.',
            '每个原词有一张笔记。用上一步的记忆给每张笔记打分。这个小实验只调一个旋钮 g，起初它让每个分数都乘以 0。三张票数相同，就各占三分之一。',
          ),
          rows: [
            { label: p('Prior state sₜ₋₁', '前步解码状态 sₜ₋₁'), value: fmtVec(r.sPrev, 1) },
            { label: p('Notes for le, chat, noir', '三张笔记 le、chat、noir'), value: ALIGNMENT_ANNOTATIONS.map(h => fmtVec(h)).join(' · ') },
            { label: p('Scores at g = 0', 'g 为 0 时的得分'), value: '0 × ' + fmtVec(r.features) + ' = ' + fmtVec(r.before.scores) },
            { label: p('Average each column', '每个坐标各自取平均'), value: '(1.2 + 0 − 0.9) ÷ 3 = 0.1 → ' + fmtVec(r.before.context) },
          ],
        },
        {
          title: p('2 · What did the teacher check?', '2 · 老师检查的是什么？'),
          detail: p(
            `Call the two numbers x and y. We set simple scores for the three English words. Softmax turns those scores into shares. Check only the share of “${labelWord}”. A smaller share gives a larger penalty, called loss.`,
            `把刚算出的两个数叫 x 和 y。按下面约定给三个英语词打分，再用 softmax 把分数变成份额。老师只查 ${labelWord} 这一份。份额越小，扣分越多，这个扣分叫损失。`,
          ),
          rows: [
            { label: p('Scores for the, cat, black', '三个词 the、cat、black 的得分'), value: '[x − y, y − x, −1.2(x + y)] = ' + fmtVec(r.before.logits) },
            { label: p('Shares in the same order', '按同样顺序分到的份额'), value: fmtVec(r.before.probs) },
            { label: p(`Penalty for “${labelWord}”`, `答案是 ${labelWord} 时的扣分`), value: `−ln(${fmt(r.before.targetProb)}) ≈ ${fmt(r.before.loss)}` },
          ],
        },
        {
          title: p('3 · Which way should the dial turn?', '3 · 旋钮该往哪边拧？'),
          detail: p(
            'Turn g up by 0.001. The penalty change divided by 0.001 estimates the slope. Below we check it by tracing the penalty back through all three scores. A negative slope means turn up, a positive one means turn down. We chose a step size of 2.5.',
            '把 g 拧大 0.001。扣分变化除以 0.001 就能估算斜率。再从扣分往回追到三个得分，核对一下。斜率为负就调大，为正就调小。这次把步长定为 2.5。',
          ),
          rows: [
            { label: p('Estimate from two penalties', '用两次扣分试算'), value: `(${fmt(r.lossAtNudge, 6)} − ${fmt(r.before.loss, 6)}) ÷ ${r.nudge} ≈ ${fmt((r.lossAtNudge - r.before.loss) / r.nudge)}` },
            { label: p('Penalty change per score', '各得分对扣分的影响'), value: 'dL/de = ' + fmtVec(r.dLde) },
            { label: p('Score change per turn of g', '每拧动一单位 g，各得分的变化'), value: 'u = Σ tanh(Ws + Uh + b) → ' + fmtVec(r.features) },
            { label: p('Multiply in pairs, then add', '对应相乘再相加，得到斜率'), value: `dL/dg ≈ ${gainTerms.map(v => '(' + fmt(v) + ')').join(' + ')} ≈ ${fmt(r.gradVa)}` },
            { label: p('Update g ← g − 2.5·dL/dg', '更新 g ← g − 2.5·dL/dg'), value: `0 → ${fmt(r.va1, 3)} (${dirEn})`, valueZh: `0 → ${fmt(r.va1, 3)}（${dirZh}）`, magnitude: clamp01(Math.abs(r.va1) / 3) },
          ],
        },
        {
          title: p('4 · Did the correct word get more likely?', '4 · 猜中正确译词的机会变大了吗？'),
          detail: p(
            `The teacher only said “${labelWord}”. See which column gains the most after one turn. “${topWord}” now leads. Switch between the two examples with state s₂. A different answer can reverse the turn.`,
            `老师只给了 ${labelWord}。看旋钮调一次后，哪一列涨得最多。现在排在前面的是 ${topWord}。试着切换同用 s₂ 的两个例子，正确答案一换，旋钮就可能反着拧。`,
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
  view: { figure: () => import('../lessons/reading/PaperEvidence').then(m => m.Contrast) },
  title: p('What changes if the same words get a different scoring rule?', '给同一组词换一种打分公式，读到的内容怎样变？'),
  section: 'Luong, Pham & Manning 2015 · §3.1, Fig. 2 · global scoring',
  intro: p(
    'Put three French words on cards. Which card will the translator use most? Keep the same numbers on the cards and try three ways of comparing them. Luong et al. (EMNLP 2015) call this global attention because every card gets a chance.',
    '把三个法语词写在卡片上，翻译器最看重哪张？卡上的数不变，试试三种比较办法。每次都让全部卡片参与，这就是 Luong 等人（EMNLP 2015）说的全局注意力。',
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
    const [u, v] = LUONG_CONCAT_W.map(row => Math.tanh(dot(row, [...r.ht, ...LUONG_HS[0]])))
    const formulaLineEn = [
      'For “le”, multiply matching numbers, then add.',
      'First change the question using a fixed table of weights, then use the same multiply-and-add rule.',
      'Join the two pairs of numbers, form two weighted sums and squeeze each with tanh. Combine those two results for the score.',
    ][r.idx]
    const formulaLineZh = [
      '以 le 为例，位置相同的数相乘，再相加。',
      '先按演示给的一张权重表改写问题，再把对应的数相乘相加。',
      '先把两对数拼在一起，按两组权重分别加总，各自用 tanh 压缩，最后再把两个结果合成一个分数。',
    ][r.idx]
    const example = [
      '0.9 × 1 + 0.2 × 0.1',
      `${fmtVec(r.qGeneral)} · ${fmtVec(LUONG_HS[0])}`,
      `1.4 × (${fmt(u)}) + 0.7 × (${fmt(v)})`,
    ][r.idx]
    const mixed = (axis: 0 | 1) =>
      LUONG_HS.map((h, i) => `${fmt(r.weights[i])} × (${fmt(h[axis])})`).join(' + ') + ' ≈ ' + fmt(r.context[axis])

    return {
      frames: [
        {
          title: p('1 · Try the rule on the first card', '1 · 先拿第一张卡试试'),
          detail: p(
            `Luong updates the writer’s note first. Today it reads ${fmtVec(r.ht, 1)}. Compare it with every French card. ${formulaLineEn}`,
            `Luong 先更新译文笔记，这一步是 ${fmtVec(r.ht, 1)}。拿它和每张法语卡片比较。${formulaLineZh}`,
          ),
          rows: ALIGNMENT_SOURCE_TOKENS.map((tok, i) => ({
            label: p(`Card “${tok}” ${fmtVec(LUONG_HS[i])}`, `卡片 ${tok} ${fmtVec(LUONG_HS[i])}`),
            value: (i === 0 ? example + ' ≈ ' : '') + fmt(r.scores[i], 3),
            magnitude: clamp01((r.scores[i] + 1.5) / 4),
          })),
        },
        {
          title: p('2 · Divide one vote among three cards', '2 · 把一票分给三张卡'),
          detail: p(
            'Give each card a positive vote by raising e to its score. Divide each vote by the total. This is softmax. Each row of the chart spends 100% across the same three cards. Which card leads when you change the rule?',
            '把 e 的指数设为卡片得分，得到正的票数。再除以总票数，就得到了各自的份额，这叫 softmax。图里每一行都把 100% 分给同样的三张卡。换个规则，第一名换了吗？',
          ),
          heatmap: globalWeights,
          rows: [
            { label: p(`Top alignment ("${r.topSource}")`, `当前对齐峰值 ("${r.topSource}")`), value: `${fmt(r.weights[r.topSourceIdx] * 100, 1)}%`, magnitude: r.weights[r.topSourceIdx] },
            { label: p('Shares for le, chat, noir', '三张卡各得多少'), value: fmtVec(r.weights) },
          ],
        },
        {
          title: p('3 · What does the writer take away?', '3 · 写译文的人取走了什么？'),
          detail: p(
            'Take the same share of both numbers on a card. Add the first numbers together and then the second. That pair is the context. The writer combines it with its current note to help predict the next word.',
            '每张卡的两个数都乘以这张卡的份额。把第一列相加，再把第二列相加，这一对数叫上下文。写译文时，把它和当前笔记合起来，帮助猜下一个词。',
          ),
          rows: [
            { label: p('First number', '第一个数'), value: mixed(0) },
            { label: p('Second number', '第二个数'), value: mixed(1) },
            { label: p('Dynamic cₜ (Luong)', '动态上下文 cₜ'), value: fmtVec(r.context, 3), magnitude: clamp01((r.context[0] + 1.2) / 2.4) },
            { label: p('Attentional h̃ₜ = tanh(W_c[cₜ;hₜ])', '注意力融合向量 h̃ₜ'), value: fmtVec(r.attentional, 3), magnitude: clamp01((r.attentional[1] + 1) / 2) },
          ],
        },
        {
          title: p('4 · What if labels and contents can differ?', '4 · 标签和内容分开写会怎样？'),
          detail: p(
            'In Luong’s model the same card helps decide its share and supplies the information to mix. A Transformer can write a label and contents separately. The question Q matches the label K, then the answer uses the contents V.',
            '在 Luong 的模型里，用卡上的数决定份额，再按份额取卡上的数。Transformer 可以把卡片的标签和内容分开写。拿问题 Q 匹配标签 K，最后按份额取内容 V。',
          ),
          rows: [
            { label: p('Query origin', 'Q 的由来'), value: `hₜ = ${fmtVec(r.ht, 2)} → Q = X W^Q` },
            { label: p('Key and value', '标签 K 和内容 V'), value: `h̄ₛ → K = Y W^K, V = Y W^V` },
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
