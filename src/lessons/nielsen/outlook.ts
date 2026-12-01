import { bookCard } from './catalog'
import type { Unit } from './types'
import { n } from './types'

export const outlook: Unit = {
  ...bookCard('feedback'),
  sections: ['on_the_future_of_neural_networks'],
  controls: [
    {
      label: ['Share of unfamiliar requests (%)', '陌生请求占比（%）'],
      min: 0,
      max: 100,
      step: 5,
      initial: 40,
    },
    {
      label: [
        'Unfamiliar users who send feedback (%)',
        '陌生请求用户反馈率（%）',
      ],
      min: 0,
      max: 100,
      step: 5,
      initial: 25,
    },
  ],
  frames: ([share, feedback], t) => {
    // Expected counts per 1,000 visits. Familiar users all supply feedback in this toy model.
    const odd = 10 * share,
      known = 1000 - odd,
      observed = (odd * feedback) / 100
    const scoreOld = (k: number, o: number) => (0.8 * k + 0.65 * o) / (k + o)
    const scoreNew = (k: number, o: number) => (0.94 * k + 0.35 * o) / (k + o)
    const show = (v: number) => n(100 * v, 1) + '%'
    const names = [t('Familiar', '熟悉'), t('Unfamiliar', '陌生')]
    const report = (f: typeof scoreOld) =>
      known + observed > 0
        ? show(f(known, observed))
        : t('No feedback', '无人反馈')
    return [
      {
        title: t('Set a success criterion', '定义任务成功'),
        body: t(
          'Imagine an interface that files a request under the intended project. Count whether the user finishes without correcting it. These rates are invented so the assumptions can be tested.',
          '设想一个能按用户意图把请求归入项目的界面。用「无需纠正即可完成任务」衡量成功。两套方案的成功率都是为本实验设定的，可逐项核算。',
        ),
        formula: t(
          'success = completed tasks / requests',
          '成功率 = 完成的任务数 / 请求数',
        ),
        figure: {
          kind: 'table',
          head: [
            t('Request', '请求'),
            t('Before', '改版前'),
            t('After', '改版后'),
          ],
          rows: [
            [names[0], '80%', '94%'],
            [names[1], '65%', '35%'],
          ],
        },
      },
      {
        title: t('Change the population', '改变使用人群'),
        body: t(
          'The redesign helps familiar requests and hurts unfamiliar ones. Weight the two success rates by the actual number of visits. The sign of the improvement can change as the population shifts.',
          '新版提高了熟悉请求的成功率，却降低了陌生请求的成功率。按真实访问量对两类成功率加权。只改变人群构成，总体变化方向就可能反转。',
        ),
        formula:
          show(scoreOld(known, odd)) + ' → ' + show(scoreNew(known, odd)),
        figure: {
          kind: 'bars',
          label: t(
            'Expected visits per 1,000 requests',
            '每千次请求的预期访问量',
          ),
          labels: names,
          values: [known, odd],
        },
      },
      {
        title: t('Trace the feedback loop', '追踪反馈循环'),
        body: t(
          'Here every familiar user sends feedback. Only the selected fraction of unfamiliar users does. A team optimizing this feedback can report gains while the actual task measure falls. Empty samples cannot support a success rate.',
          '这里熟悉请求全部反馈，陌生请求仅有滑块指定的比例反馈。只优化收到的反馈，可能在真实任务成功率下跌时仍报告提升。样本为空时无法估计成功率。',
        ),
        formula:
          t('observed unfamiliar visits', '可观测的陌生请求') +
          ' = ' +
          odd +
          ' × ' +
          feedback +
          '% = ' +
          observed,
        figure: {
          kind: 'table',
          head: [
            t('Population', '人群'),
            t('Before', '改版前'),
            t('After', '改版后'),
          ],
          rows: [
            [
              t('All visits', '全部访问'),
              show(scoreOld(known, odd)),
              show(scoreNew(known, odd)),
            ],
            [
              t('Feedback only', '仅反馈样本'),
              report(scoreOld),
              report(scoreNew),
            ],
          ],
        },
      },
      {
        title: t('Evaluate the forecast', '检验原书的展望'),
        body: t(
          'Nielsen asked how learning might enable intent-driven interfaces, whether adoption and research could reinforce each other, and what evidence would justify claims about general intelligence. A measured gain on one task answers the first question only for that task. Test transfer to new settings separately.',
          'Nielsen 讨论了学习能否支持意图驱动界面、应用与研究能否相互促进，以及什么证据能支持通用智能判断。一项任务上的实测改善只能为这个具体场景提供证据；迁移到新环境要单独验证。',
        ),
        formula: t(
          'task performance → adoption → collected data → revised model',
          '任务表现 → 使用量 → 收集的数据 → 下一版模型',
        ),
        figure: {
          kind: 'table',
          head: [t('Question', '问题'), t('What to measure', '测量什么')],
          rows: [
            [
              t('Better interface?', '界面改善了吗？'),
              t('Completion in each group', '各人群任务完成率'),
            ],
            [
              t('Better next model?', '下版模型更好吗？'),
              t('Held-out users after retraining', '重训后在留出用户上的表现'),
            ],
            [
              t('Broader capabilities?', '能力能迁移吗？'),
              t('Transfer to unfamiliar tasks', '陌生任务上的迁移效果'),
            ],
          ],
        },
      },
    ]
  },
  challenge: [
    'Keep 40% unfamiliar requests and 25% feedback. Can the two scorecards disagree about the redesign?',
    '陌生请求占 40%，其中 25% 有反馈。两张成绩单对改版的判断会相反吗？',
  ],
  answer: [
    'Yes. Across all visits the rate falls from 74% to 70.4%. Among feedback providers it rises from about 77.9% to 85.6%. The interface drew evidence from a different mix of people.',
    '会。全部访问从 74% 降到 70.4%，反馈人群却从约 77.9% 升到 85.6%。界面收到反馈的人群构成与真正的用户群体不同。',
  ],
}
