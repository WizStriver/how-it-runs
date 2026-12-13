import { op } from './working'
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
          title: t('Two stories for one blinking light', '一盏灯闪了几次，能猜出规律吗？'),
          body: t(
            `Write 1 for on and 0 for off. Rule A alternates 1, 0, 1, 0. Rule B does the same except at blink ${exception}. The lamp follows A. Look at the first ${length} blinks and see whether B can explain all of them too.`,
            `亮记 1，灭记 0。规则 A 按 1、0、1、0 交替。规则 B 只在第 ${exception} 次反过来。这里让灯照 A 闪。先看前 ${length} 次，B 也能全部说对吗？`,
          ),
          formula: `N = ${length}, j = ${exception}`,
          work: [
            op(t('Last observation', '最近一次观测'), `${length} mod 2`, ruleA(length)),
            op(t('Rule B', '规则 B 的预测'), length === exception ? '1 − ' + ruleA(length) : t('Copy A','沿用 A'), ruleB(length)),
            op(t('Mismatch seen?', '记录中有分歧吗'), `${length} ${length >= exception ? '≥' : '<'} ${exception}`, Number(length >= exception)),
          ],
          figure: {
            kind: 'table',
            head: [t('Position', '位置'), t('Observed', '观测'), 'A', 'B'],
            rows: observed.map((i) => [i, ruleA(i), ruleA(i), ruleB(i)]),
            highlight: Math.min(length, exception) - 1,
          },
        },
        {
          title: t('Which blink would settle it?', '只准再看一次，选哪一次？'),
          body: t(
            `At blink ${exception}, A predicts ${ruleA(exception)} and B predicts ${ruleB(exception)}. Set the observation count to ${exception - 1}, then add one. A disagreement counts as one error. Checking other positions again would teach us nothing about this difference.`,
            `第 ${exception} 次，A 猜 ${ruleA(exception)}，B 猜 ${ruleB(exception)}。把观测项数先调到 ${exception - 1}，再往前走一次。猜错一次就记 1 个错误。反复检查两条规则本来就一致的位置，分不出谁对。`,
          ),
          formula: `E(B) = Σ 1[B(i) ≠ yᵢ] = ${Number(length >= exception)}`,
          work: [
            op(t('Rule A', '例外处按 A'), `${exception} mod 2`, ruleA(exception)),
            op(t('Rule B', '例外处按 B'), `1 − ${ruleA(exception)}`, ruleB(exception)),
            op(t('Still to watch', '还需观察几次'), `max(0, ${exception} − ${length})`, Math.max(0, exception - length)),
          ],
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
          title: t('Would you mail a list or a rule?', '怎么把一千次闪灯告诉朋友？'),
          body: t(
            'You could send 1,000 digits or say “start on and switch each time.” One describes a record, the other a way to make it. The book asks a similar question about brain wiring. To compare a short genetic rule with a long list of connections, also count what experience supplies.',
            '可以寄出一千个数字，也可以说「从亮开始，每次反转」。前者记下结果，后者教人怎样生成结果。原书把类似问题放到大脑连接上。比较遗传规则和连接清单的长短，还得考虑成长经历提供了哪些信息。',
          ),
          formula: t(
            'rule + initial conditions + experience → state',
            '规则 + 初始条件 + 经历 → 状态',
          ),
          work: [
            op(t('Record', '逐项记录'), observed.map(ruleA).join(' '), t(length+' bits',length+' 个数字')),
            op(t('Rule', '生成同一串数'), t('Odd on, even off','单数亮，双数灭'), observed.map(ruleA).join(' ')),
          ],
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
          title: t('What would make you change your mind?', '哪种新观察能让你改主意？'),
          body: t(
            'The book describes ferret brains adapting to changed sensory inputs. This suggests some learning processes may be reusable. Specialized brain structures also suggest built-in constraints. As with the lamp, ask where the explanations predict different outcomes. The shortest possible learning rule is still an open question.',
            '书中讲到雪貂的大脑能适应改变后的感觉输入，说明有些学习机制也许能复用。专门化的脑结构又提示先天条件可能很重要。像看闪灯一样，先问两种解释在哪种情况下会给出不同预测。学习规则究竟能多简短，仍是开放问题。',
          ),
          formula: t(
            'Observation → competing explanations → discriminating prediction',
            '观测 → 竞争性解释 → 能区分它们的预测',
          ),
          work: [
            op(t('Observed errors', '现有观察下 B 错几次'), t('First '+length+' flashes','前 '+length+' 次闪灯'), Number(length >= exception)),
            op(t('What follows?', '能得出什么'), length >= exception ? t('Found a mismatch','已见分歧') : t('Both match','都符合'), length >= exception ? t('Rule B ruled out','可排除 B') : t('Observe blink '+exception,'观察第 '+exception+' 次')),
            op(t('Limit', '不能推出什么'), t('A fits the record','A 吻合记录'), t('Other rules may also fit','仍可能有其他规律')),
          ],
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
      'The rules agree on the first six blinks and differ on blink 8. Would watching blink 7 settle it?',
      '两条规则前六次都一样，只有第八次不同。再看第七次能分出来吗？',
    ],
    answer: [
      'Both still predict 1 at blink 7. At blink 8, A predicts 0 and B predicts 1. That observation can rule one out. A simpler rule may be a good starting guess, but new observations can still overturn it.',
      '第七次两条规则都猜 1。第八次 A 猜 0、B 猜 1，这次观测才能排除其中一条。简单的规则可以优先试，新证据仍有可能推翻它。',
    ],
  },
]
