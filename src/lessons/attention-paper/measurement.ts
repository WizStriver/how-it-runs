import { gates, returnedCards, winningSpaces } from './experimentSamples'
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
  view: { figure: () => import('./SmallPictures').then(m => m.Cards) },
  id: 'overlap-counts',
  section: 'Precision · Recall',
  title: p(
    'Two hits. A fraction of which list?',
    '同样命中两项，应该除以哪张清单的长度？',
  ),
  intro: p(
    'Your friend asks for cards A, B and C. You bring back A, B, D and E. Two are right. Is that two out of four or two out of three? Try returning just A and B and see which fraction changes.',
    '朋友要 A、B、C 三张卡。你拿回来 A、B、D、E 四张，对了两张。该算四张里对了两张，还是三张里找回了两张？改成交回 A、B，看看哪个比例变了。',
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
    const found = returnedCards[i].split(''),
      wanted = ['A', 'B', 'C']
    const s = spanScore(found, wanted)
    const precision = s.hits + '/' + found.length,
      recall = s.hits + '/3'
    return {
      frames: [
        {
          title: p('Mark each card in both lists', '勾出同时出现的卡'),
          detail: p(
            `Put a tick beside each returned card that is on the wanted list. You get ${s.hits} ticks. Returning extra cards like D can make your pile bigger without increasing the number of ticks.`,
            `拿一张交回的卡去对清单，清单上有就打个勾。这次打了 ${s.hits} 个勾。多拿一张 D 只会让手里的牌变多，勾数不变。`,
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
            `Of the ${found.length} cards you brought back, ${s.hits} were wanted. That is precision. Of the 3 wanted cards, you found ${s.hits}. That is recall. In the parsing experiment each card stands for a labeled group of words.`,
            `交回的 ${found.length} 张里有 ${s.hits} 张拿对了，这个比例叫精确率。要找的 3 张里找回了 ${s.hits} 张，这个比例叫召回率。回到句法分析实验，一张卡就代表一组带类别的词。`,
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
  view: { figure: () => import('./SmallPictures').then(m => m.TwoGates) },
  id: 'mean-factor',
  section: 'Geometric mean',
  title: p(
    'What equal chance would give the same two-step result?',
    '每一步都用多大的概率，能得到同样的两步结果？',
  ),
  intro: p(
    'Sixteen children enter a game. Some pass the first gate, then only some of those pass the second. Can you give both gates the same chance of success and keep the same expected number of finishers? Try the two unequal chances first.',
    '16 个小朋友闯两关。过了第一关的人才有机会过第二关。能把两关调成同样的难度，又让平均通关人数不变吗？先试试两关难度不同的情况。',
  ),
  control: p('Chances along the path', '路径上两步的概率'),
  options: [
    p('½ then ½', '½，再 ½'),
    p('¾ then ¼', '¾，再 ¼'),
    p('1 then ¼', '1，再 ¼'),
  ],
  needs: [],
  run(i) {
    const [a, b] = gates[i],
      product = a * b,
      g = Math.sqrt(product)
    return {
      frames: [
        {
          title: p('Multiply the two chances', '乘起两步概率'),
          detail: p(
            `Out of 16 entrants we expect 16 × ${a} = ${16*a} to pass the first gate. The next chance applies to just those ${16*a}. On average ${16*a} × ${b} = ${16*product} pass both gates.`,
            `第一关平均有 16 × ${a} = ${16*a} 人通过。第二关只在这 ${16*a} 人里算，平均有 ${16*a} × ${b} = ${16*product} 人过两关。`,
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
            `Find the number that, multiplied by itself, gives ${product}. Its positive square root is about ${g.toFixed(3)}. Use that chance at both gates and we still expect ${16*product} finishers. This is the geometric mean. Would adding the two chances and dividing by two do the same?`,
            `哪个数乘自己等于 ${product}？取正平方根，约为 ${g.toFixed(3)}。两关都用这个概率，平均仍有 ${16*product} 人通关。这叫几何平均。把两次概率相加再除以二，也能做到吗？`,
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
  view: { figure: () => import('./SmallPictures').then(m => m.Spinner) },
  id: 'weighted-outcomes',
  section: 'Expected value',
  title: p(
    'Can an average be an outcome you never see?',
    '平均值可以是一次也取不到的数吗？',
  ),
  intro: p(
    'Spin a wheel with ten equal spaces. You win one counter or none. Why would anyone predict 0.9 counters per spin? Change the number of winning spaces and imagine playing ten times.',
    '转盘分成十个一样大的格子。每次只能拿一枚或零枚筹码，怎么会有人说平均每次能拿 0.9 枚？换一下中奖格数，想象自己转十次。',
  ),
  control: p('Slots that pay one', '给一枚的格子数'),
  options: [numeric(9), numeric(4)],
  needs: [],
  run(i) {
    const wins = winningSpaces[i],
      average = wins / 10
    return {
      frames: [
        {
          title: p('Separate the possible outcomes', '列出一次可能拿到的数'),
          detail: p(
            `There are ${wins} winning spaces and ${10-wins} empty ones. Each space has the same chance, so you win on ${wins} out of 10 spins on average. An actual set of ten spins can turn out differently.`,
            `有 ${wins} 格中奖，${10-wins} 格空白，每格机会一样。平均每转 10 次会中 ${wins} 次。真的去转 10 次，结果可能有出入。`,
          ),
          rows: [
            row('One counter', '拿一枚', wins + '/10', average),
            row('Zero counters', '拿零枚', 10 - wins + '/10', 1 - average),
          ],
        },
        {
          title: p('Weight the payout by its chance', '按概率加权'),
          detail: p(
            `Expect about ${wins} counters for every ten spins. Divide by ten to get ${average} per spin. Equivalently, multiply each payout by its chance and add the results. That long-run average is the expected value.`,
            `每 10 次平均拿 ${wins} 枚，除以 10 就是每次 ${average} 枚。也可以把每种奖品的数量乘以拿到它的概率再相加。这个长期平均数就叫期望。`,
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
