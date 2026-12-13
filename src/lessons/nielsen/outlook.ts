import { op, fmt } from './working'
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
        title: t('Did the request land in the right folder?', '文件一次就放对了吗？'),
        body: t(
          'Imagine sorting files for people. Count a success when nobody has to move the file. For every 100 familiar requests the redesign gets 94 right instead of 80. For unfamiliar ones it gets only 35 instead of 65. These are numbers for our experiment.',
          '帮人把文件放进项目文件夹，一次放对就算成功。假设每 100 个熟悉的请求，新版放对 94 个，旧版放对 80 个。换成 100 个陌生请求，新版只对 35 个，旧版能对 65 个。你会选哪个版本？',
        ),
        formula: t(
          'success = completed tasks / requests',
          '成功率 = 完成的任务数 / 请求数',
        ),
        work: [
          op(t('Familiar', '熟悉请求'), '94 − 80', t('14 more per 100','每百次多对 14 个')),
          op(t('Unfamiliar', '陌生请求'), '35 − 65', t('30 fewer per 100','每百次少对 30 个')),
        ],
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
        title: t('Count a thousand visits', '一天来一千次，哪一版放对得更多？'),
        body: t(
          `At ${share}% unfamiliar visits, expect ${odd} unfamiliar and ${known} familiar requests. The new version gets ${known} × 0.94 + ${odd} × 0.35 = ${n(0.94 * known + 0.35 * odd)} right on average. Divide by 1,000. Try moving the share from 20% to 60%.`,
          `陌生请求占 ${share}%，一千次里就有 ${odd} 次陌生、${known} 次熟悉。新版平均放对 ${known} × 0.94 + ${odd} × 0.35 = ${n(0.94 * known + 0.35 * odd)} 次。除以一千就是成功率。把陌生请求占比从 20% 调到 60% 比一比。`,
        ),
        formula:
          show(scoreOld(known, odd)) + ' → ' + show(scoreNew(known, odd)),
        work: [
          op(t('Unfamiliar', '陌生请求'), `1,000 × ${share}%`, odd),
          op(t('Familiar', '熟悉请求'), `1,000 − ${odd}`, known),
          op(t('Old success', '旧版成功率'), `(${known} × 0.8 + ${odd} × 0.65) ÷ 1,000`, show(scoreOld(known,odd))),
          op(t('New success', '新版成功率'), `(${known} × 0.94 + ${odd} × 0.35) ÷ 1,000`, show(scoreNew(known,odd))),
        ],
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
        title: t('Who bothered to reply?', '谁来反馈，谁没出声？'),
        body: t(
          `Suppose every familiar visitor replies but only ${feedback}% of unfamiliar visitors do. That leaves ${n(known + observed)} replies on average. Compare replies with all visits. At 40% unfamiliar visits and 25% feedback, replies favor the redesign even though fewer files land correctly.`,
          `假设熟悉的请求全有反馈，陌生的只有 ${feedback}% 有反馈，平均能收到 ${n(known + observed)} 条。比较表中两行。试试陌生请求占 40%、其中 25% 有反馈。只看反馈会觉得改版有效，实际放对的文件却更少。`,
        ),
        formula:
          t('observed unfamiliar visits', '可观测的陌生请求') +
          ' = ' +
          odd +
          ' × ' +
          feedback +
          '% = ' +
          observed,
        work: [
          op(t('Unfamiliar replies', '陌生请求的反馈'), `${odd} × ${feedback}%`, observed),
          op(t('Total replies', '反馈总数'), `${known} + ${observed}`, known + observed),
          op(t('Old successes', '反馈中旧版成功'), `${known} × 0.8 + ${observed} × 0.65`, known * 0.8 + observed * 0.65),
          op(t('New successes', '反馈中新版成功'), `${known} × 0.94 + ${observed} × 0.35`, known * 0.94 + observed * 0.35),
          op(t('Before', '旧版反馈成功率'), known + observed ? `${fmt(known * 0.8 + observed * 0.65)} ÷ ${known + observed}` : t('Zero denominator','分母为零'), report(scoreOld)),
          op(t('After', '新版反馈成功率'), known + observed ? `${fmt(known * 0.94 + observed * 0.35)} ÷ ${known + observed}` : t('Zero denominator','分母为零'), report(scoreNew)),
        ],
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
        title: t('How would we check the next version?', '怎样判断下一版真的好用？'),
        body: t(
          'Ask a sample of silent visitors whether their files went to the right place. Check each group again after the redesign. A better interface can attract more examples for training. Success on folders still leaves open how well the system will handle a different job.',
          '抽一些没反馈的访问，核对文件到底放对没有。改版后再按人群分别检查。好用的界面可能吸引更多人，带来更多训练例子。要判断系统换个任务还能不能做好，还要另外检验。',
        ),
        formula: t(
          'task performance → adoption → collected data → revised model',
          '任务表现 → 使用量 → 收集的数据 → 下一版模型',
        ),
        work: [
          op(t('Missing cases', '没反馈的请求'), `${odd} − ${observed}`, odd - observed),
          op(t('Blind spot', '遗漏的比例'), `${odd - observed} ÷ 1,000`, show((odd - observed) / 1000)),
          op(t('Next check', '下一步查什么'), t('Silent visitors','无反馈用户'), odd > observed ? t('Sample their outcomes','抽样核对真实结果') : t('No missing visits','本次模拟没有遗漏')),
        ],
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
    'At 40% unfamiliar requests and 25% feedback from that group, do the two scorecards agree about the redesign?',
    '陌生请求占 40%，其中 25% 有反馈。两张成绩单对改版的判断一致吗？',
  ],
  answer: [
    'All 1,000 visits go from 740 successes to 704. But the 600 familiar and 100 unfamiliar replies go from 545 to 599 successes out of 700. Counting replies alone hides 300 unfamiliar requests, the very group the redesign hurts.',
    '看全部一千次，成功次数从 740 降到 704。只看 600 次熟悉请求和 100 次陌生请求的反馈，700 次中成功的却从 545 增到 599。漏掉的 300 次都是陌生请求，恰好是改版后成功率下降的那组。',
  ],
}
