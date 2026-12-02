import type { Pair, PaperNode } from './types'
import { spanScore } from './experimental-math'

const p = (en: string, zh: string): Pair => [en, zh]
const numeric = (n: number) => p(String(n), String(n))
const row = (en: string, zh: string, value: string, magnitude?: number) => ({
  label: p(en, zh),
  value,
  magnitude,
})

const overlap: PaperNode = {
  id: 'overlap-counts',
  section: 'Precision · Recall',
  title: p(
    'Two hits. A fraction of which list?',
    '同样命中两项，应该除以哪张清单的长度？',
  ),
  intro: p(
    'Three cards really belong: A, B, C. A reader returns some cards. Keep the two lists visible while you decide which question each fraction answers.',
    '真正应该找回的有 A、B、C 三张卡。读者交回一组卡片。把两张清单摆在眼前，看看两种分数各自要回答什么。',
  ),
  control: p('Returned cards', '实际交回'),
  options: [p('A B D E', 'A B D E'), p('A B', 'A B'), p('A B C D', 'A B C D')],
  needs: [
    {
      id: 'share',
      ask: p(
        'What does the denominator count in a fraction?',
        '一个份额的分母数的是哪些东西？',
      ),
      apply(i) {
        const n = [4, 2, 4][i]
        return p(
          'Here the returned list has ' +
            n +
            ' cards and the desired list has 3. Use ' +
            n +
            ' to ask about returned cards, and 3 to ask about desired cards.',
          '这次交回 ' +
            n +
            ' 张卡，应找回 3 张。问交回的卡有多准，分母取 ' +
            n +
            '；问目标找全了多少，分母取 3。',
        )
      },
    },
  ],
  run(i) {
    const found = ['ABDE', 'AB', 'ABCD'][i].split(''),
      wanted = ['A', 'B', 'C']
    const s = spanScore(found, wanted)
    const precision = s.hits + '/' + found.length,
      recall = s.hits + '/3'
    return {
      frames: [
        {
          title: p('Mark each card in both lists', '勾出同时出现的卡'),
          detail: p(
            'A hit must belong to both lists. A returned D or E uses up a place without adding a hit.',
            '同时出现在两张清单里的卡才算命中。交回 D 或 E 占了位置，但没有多命中一项。',
          ),
          rows: [
            row('Wanted', '应找回', wanted.join(' · ')),
            row('Returned', '已交回', found.join(' · ')),
            row(
              'Hits',
              '交集',
              found.filter((c) => wanted.includes(c)).join(' · '),
            ),
          ],
        },
        {
          title: p(
            'Keep the numerator; change the question',
            '固定分子，换一个问题',
          ),
          detail: p(
            'Precision asks how many returned cards belong. Recall asks how many wanted cards came back.',
            '精确率问交回的卡有几张正确；召回率问应找回的卡究竟找回了几张。',
          ),
          rows: [
            row(
              'Precision · hits / returned',
              '精确率 · 命中 / 已交回',
              precision,
              s.precision,
            ),
            row(
              'Recall · hits / wanted',
              '召回率 · 命中 / 应找回',
              recall,
              s.recall,
            ),
          ],
        },
      ],
      question: p(
        'What fraction of the wanted cards came back in this run?',
        '这次把应找回的卡找回了多少？',
      ),
      answers: [p('2/3', '2/3'), p('3/3', '3/3'), p('1/3', '1/3')],
      correct: i === 2 ? 1 : 0,
      reason: p(
        s.hits +
          ' hits among 3 wanted cards gives recall ' +
          recall +
          '. Judging the ' +
          found.length +
          ' returned cards gives precision ' +
          precision +
          '.',
        '应找回 3 张，命中 ' +
          s.hits +
          ' 张，召回率为 ' +
          recall +
          '。检查交回的 ' +
          found.length +
          ' 张，则精确率为 ' +
          precision +
          '。',
      ),
    }
  },
}

const factor: PaperNode = {
  id: 'mean-factor',
  section: 'Geometric mean',
  title: p(
    'What equal chance would give the same two-step result?',
    '每一步都用多大的概率，能得到同样的两步结果？',
  ),
  intro: p(
    'Take two successive chances on a path. Keep their product and find one number that can replace both factors.',
    '一条路径有前后两步。保持两步概率的乘积，找一个数来替换原来的两个因子。',
  ),
  control: p('Chances along the path', '路径上两步的概率'),
  options: [
    p('½ then ½', '½，再 ½'),
    p('¾ then ¼', '¾，再 ¼'),
    p('1 then ¼', '1，再 ¼'),
  ],
  needs: [],
  run(i) {
    const [a, b] = [
        [0.5, 0.5],
        [0.75, 0.25],
        [1, 0.25],
      ][i],
      product = a * b,
      g = Math.sqrt(product)
    return {
      frames: [
        {
          title: p('Multiply the two chances', '乘起两步概率'),
          detail: p(
            'The second chance applies after the first step succeeds. Keep only the share that survives both steps.',
            '第二个概率是第一步成功之后的条件概率。只留下两步都成功的那一份。',
          ),
          rows: [
            row('First step', '第一步', String(a), a),
            row(
              'Second step given first',
              '已过第一步，再过第二步',
              String(b),
              b,
            ),
            row(
              'Joint chance',
              '两步都通过',
              a + ' × ' + b + ' = ' + product,
              product,
            ),
          ],
        },
        {
          title: p(
            'Replace the two factors with equal ones',
            '把两个因子换成相同的数',
          ),
          detail: p(
            'The positive number that, multiplied by itself, equals the product is its square root. This equal factor is the geometric mean of the two chances.',
            '一个正数乘自己，恰好等于刚才的乘积，这个数就是该乘积的正平方根，也是这两个概率的几何平均。',
          ),
          rows: [
            row(
              'Equal factor on each step',
              '每一步取同样的概率',
              g.toFixed(3),
              g,
            ),
            row(
              'Ordinary average',
              '算术平均',
              ((a + b) / 2).toFixed(3),
              (a + b) / 2,
            ),
          ],
        },
      ],
      question: p(
        'Which single chance can replace both steps and preserve the joint chance?',
        '两步都换成哪个概率，乘积仍相同？',
      ),
      answers: [numeric(0.5), numeric(0.433), numeric(0.25)],
      correct: i === 1 ? 1 : 0,
      reason: p(
        'The square root of ' +
          product +
          ' is about ' +
          g.toFixed(3) +
          ', so two copies recover the original joint chance.',
        product +
          ' 的平方根约为 ' +
          g.toFixed(3) +
          '，用它连乘两次即可还原原乘积。',
      ),
    }
  },
}

const expectation: PaperNode = {
  id: 'weighted-outcomes',
  section: 'Expected value',
  title: p(
    'Can an average be an outcome you never see?',
    '平均值可以是一次也取不到的数吗？',
  ),
  intro: p(
    'Imagine ten equally sized slots on a wheel. A slot pays one counter or zero. Count across the wheel before drawing one slot.',
    '把转盘分成十个同样大小的格子。有的格子给一枚筹码，其余给零枚。先看整个转盘，再抽一次。',
  ),
  control: p('Slots that pay one', '给一枚的格子数'),
  options: [numeric(9), numeric(4)],
  needs: [],
  run(i) {
    const wins = i ? 4 : 9,
      average = wins / 10
    return {
      frames: [
        {
          title: p('Separate the possible outcomes', '列出一次可能拿到的数'),
          detail: p(
            'One draw lands in exactly one slot. List the chances of taking one counter and of taking zero.',
            '一次只会落在一个格子里。分别数出拿一枚和零枚的机会。',
          ),
          rows: [
            row('One counter', '拿一枚', wins + '/10', average),
            row('Zero counters', '拿零枚', 10 - wins + '/10', 1 - average),
          ],
        },
        {
          title: p('Weight the payout by its chance', '按概率加权'),
          detail: p(
            'Add each payout multiplied by its probability. The result describes the average across repeated draws.',
            '各结果分别乘上发生概率，再相加，得到重复抽取时的期望。',
          ),
          rows: [
            row(
              'Expected payout',
              '期望筹码',
              '1 × ' +
                average +
                ' + 0 × ' +
                (1 - average).toFixed(1) +
                ' = ' +
                average,
              average,
            ),
          ],
        },
      ],
      question: p(
        'What is the expected payout per draw?',
        '平均每次抽取的期望收益是多少？',
      ),
      answers: [numeric(0.9), numeric(0.4), numeric(1)],
      correct: i,
      reason: p(
        wins +
          ' of 10 slots pay 1, so the expected payout is ' +
          average +
          '. A single draw still pays only 0 or 1.',
        '10 格中有 ' +
          wins +
          ' 格给 1 枚，期望就是 ' +
          average +
          ' 枚。单次仍然只能拿到 0 枚或 1 枚。',
      ),
    }
  },
}
export const measurementNodes = [overlap, factor, expectation]
