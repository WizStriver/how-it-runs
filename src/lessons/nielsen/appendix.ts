import { bookCard } from './catalog'
import type { Unit } from './types'

export const appendix: Unit[] = [
  {
    ...bookCard('simple-rules'),
    sections: [],
    controls: [
      {
        label: ['Number of observations', '已观测的项数'],
        min: 2,
        max: 12,
        step: 1,
        initial: 6,
      },
      {
        label: ['Exceptional position (from 1)', '例外位置（从 1 起）'],
        min: 3,
        max: 12,
        step: 1,
        initial: 8,
      },
    ],
    frames: ([length, exception], t) => {
      const steps = Array.from({ length: 12 }, (_, i) => i + 1)
      const ruleA = (i: number) => i % 2,
        ruleB = (i: number) => (i === exception ? 1 - ruleA(i) : ruleA(i))
      const observed = steps.slice(0, length)
      return [
        {
          title: t('Explain a finite record', '解释一段有限记录'),
          body: t(
            'Imagine recording a blinking light. Rule A alternates ones and zeros. Rule B follows the same pattern with one exception. Our toy observations come from A. Before the exceptional position, both explanations fit the record.',
            '设想你记录一盏闪烁的灯。规则 A 交替输出 1 和 0，规则 B 只在一处例外。本实验的观测由 A 生成。在例外出现前，两种解释都与记录相符。',
          ),
          formula: `N = ${length}, j = ${exception}`,
          figure: {
            kind: 'table',
            head: [t('Position', '位置'), t('Observed', '观测'), 'A', 'B'],
            rows: observed.map((i) => [i, ruleA(i), ruleA(i), ruleB(i)]),
            highlight: Math.min(length, exception) - 1,
          },
        },
        {
          title: t('Choose a distinguishing test', '找一项能区分两者的检验'),
          body: t(
            'Repeatedly testing where both rules agree adds no evidence between these two alternatives. At the exceptional position they give opposite predictions. Increase the observation count past that point and compare disagreements.',
            '在两条规则本来就一致的位置反复检验，无法区分这两个解释。在例外位置，它们的预测相反。把观测数调到该位置之后，再比较错误次数。',
          ),
          formula: `errors(B) = Σ 1[B(i) ≠ observed(i)] = ${Number(length >= exception)}`,
          figure: {
            kind: 'lines',
            xLabel: t('Position', '位置'),
            yLabel: t('Prediction', '预测'),
            x: steps,
            series: [
              { name: 'A', values: steps.map(ruleA) },
              { name: 'B', values: steps.map(ruleB) },
            ],
            focus: exception - 1,
          },
        },
        {
          title: t('Compare levels of description', '比较不同层次的描述'),
          body: t(
            'The appendix asks whether a compact learning principle could produce complicated behavior. A list of connections describes a state; a developmental rule plus experience describes a possible process that makes states. Genome-size arguments constrain descriptions only under assumptions about what is encoded and what the environment supplies.',
            '附录追问，紧凑的学习原则能否产生复杂行为。逐条列出连接描述的是状态；发育规则加经验描述的是一种可能生成状态的过程。基因组大小的论证还依赖哪些信息被编码、环境提供什么等假设。',
          ),
          formula: t(
            'rule + initial conditions + experience → state',
            '规则 + 初始条件 + 经历 → 状态',
          ),
          figure: {
            kind: 'table',
            head: [
              t('Description', '描述方式'),
              t('What it includes', '其中包含什么'),
            ],
            rows: [
              [
                t('Inventory', '逐项记录'),
                t('Individual parts and connections', '单个部件与连接'),
              ],
              [
                t('Generator', '生成机制'),
                t('Rules, starting point, experience', '规则、初态和经验'),
              ],
              [
                t('Test', '证据检验'),
                t('A new prediction that can fail', '一项可能失败的新预测'),
              ],
            ],
          },
        },
        {
          title: t('Weigh evidence on both sides', '衡量两侧的证据'),
          body: t(
            'The book discusses sensory plasticity in ferrets as evidence that some learning processes transfer across inputs. Specialized structures and shared human behaviors also motivate accounts with built-in constraints. Neither observation decides how short a general algorithm could be. That remains an open hypothesis in this argument.',
            '书中用雪貂感官可塑性的研究讨论某些学习机制能否跨输入发挥作用。专门化的结构与人类共有的行为，也使先天约束成为需要检验的解释。两类观测都无法决定通用算法究竟能有多短，这在该论证中仍是开放问题。',
          ),
          formula: t(
            'Observation → competing explanations → discriminating prediction',
            '观测 → 竞争性解释 → 能区分它们的预测',
          ),
          figure: {
            kind: 'table',
            head: [
              t('Evidence', '证据'),
              t('A question it leaves open', '仍未回答的问题'),
            ],
            rows: [
              [
                t('Plasticity', '可塑性'),
                t('How much structure is shared?', '能共享多少结构？'),
              ],
              [
                t('Specialization', '功能专门化'),
                t('Which constraints are necessary?', '哪些约束是必要的？'),
              ],
              [
                t('A compact model', '紧凑模型'),
                t(
                  'Will it generalize to a new setting?',
                  '它会推广到新环境吗？',
                ),
              ],
            ],
          },
        },
      ]
    },
    challenge: [
      'If both rules agree on all six observed cases, what observation should come next?',
      '若两条规则在前六项全部吻合，下一项最值得观测什么？',
    ],
    answer: [
      'Test the position where the rules disagree. Agreement on the old data is compatible with many mechanisms. Choosing the shorter rule is an inductive preference, and a new observation can overturn it.',
      '优先观测两者预测不同的位置。旧数据可以同时符合多种机制。偏好较短的规则是一种归纳偏好，新观测仍可推翻它。',
    ],
  },
]
