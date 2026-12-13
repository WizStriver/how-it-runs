import { citations } from './sources'
import { probabilities } from '../transformer/model'
import type { Frame, Pair, PaperNode, Reading } from './types'

function row(label: Pair, value: string, magnitude?: number): Reading {
  return { label, value, magnitude }
}

function frame(title: Pair, detail: Pair, ...rows: Reading[]): Frame {
  return { title, detail, rows }
}

const number = (n: number) => String(Number(n.toFixed(2)))
const list = (xs: readonly number[]) => '[' + xs.map(number).join(', ') + ']'
const plain = (value: string): Pair => [value, value]
const options = (values: readonly string[]) => values.map(plain)

const inputs = [[2, 1], [1, 2], [1, 1]]
const keys = [[2, 1], [1, 2]]
const values = [[8, 2], [0, 6]]
const columns = [[1, 1], [2, 0]]
const featureRows = [[2, 6], [6, 2], [5, 5]]
const tokens = ['cat', 'ran']
const slotNames: Pair[] = [['First slot', '第一格'], ['Second slot', '第二格']]
const itemNames: Pair[] = [['Card A', '卡片 A'], ['Card B', '卡片 B']]
const inputOptions = options(inputs.map(list))
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0)
const scoresFor = (input: number[]) => keys.map(key => dot(input, key))
const scoreOptions = options(inputs.map(input => list(scoresFor(input))))
const multiplication = (a: number[], b: number[]) => a.map((x, i) => `${number(x)} × ${number(b[i])}`).join(' + ')

const vector: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Blocks) },
  id: 'vector', section: '§3.2',
  title: ['How can a pair of numbers describe one bag?', '一对数怎样描述一袋积木？'],
  intro: ['A friend can hear you but cannot see the blocks in your bag. Can two numbers tell them how many blocks of each color you have? Agree to say red first and blue second. Swap a red for a blue and listen for the difference.',
    '朋友看不到袋子里的积木。只报两个数，能让他知道每种颜色有几块吗？先约好先报红、再报蓝。把一块红积木换成蓝的，听听你报出的数怎么变。'],
  control: ['Blocks in the bag', '袋里的积木'],
  options: [['Red, red, blue', '红、红、蓝'], ['Red, blue, blue', '红、蓝、蓝'], ['Red, blue', '红、蓝']],
  needs: [],
  run(choice) {
    const x = inputs[choice]
    return {
      frames: [
        frame(['Count each color', '按颜色计数'], [`Start with two empty boxes [0, 0]. For each red block add 1 to the first box. For each blue block add 1 to the second. Count the squares below. You should find ${x[0]} red and ${x[1]} blue.`,
          `先画两个空格 [0, 0]。看见红积木，第一格加 1。看见蓝积木，第二格加 1。数数下面的方块，应该有 ${x[0]} 块红的、${x[1]} 块蓝的。`],
          row(['Red blocks', '红积木'], '■ '.repeat(x[0]).trim(), x[0] / 2),
          row(['Blue blocks', '蓝积木'], '■ '.repeat(x[1]).trim(), x[1] / 2)),
        frame(['Read in the agreed order', '按约定的顺序读数'],
          [`Say ${list(x)} in that order. Your friend knows which number goes with which color. An ordered list of numbers is a vector. Here we labeled each box. A model can learn the numbers from practice even when we have no simple name for each box.`,
            `按约定报出 ${list(x)}，朋友就知道每个数对应哪种颜色。这样有顺序的一组数叫向量。这里每格都有颜色名。模型也能从练习中学出一组数，那时每格未必有好懂的名字。`],
          row(['[red, blue]', '[红，蓝]'], list(x))),
      ],
      question: ['Add one blue block. What pair should you send now?', '再放进一块蓝积木，现在要报哪一对数？'],
      answers: options([list([x[0] + 1, x[1]]), list([x[0], x[1] + 1]), list(x)]),
      correct: 1,
      reason: [`The second slot counts blue. Starting at ${list(x)}, only that slot increases, giving ${list([x[0], x[1] + 1])}.`,
        `第二格记录蓝色。从 ${list(x)} 出发，只把第二格加一，得到 ${list([x[0], x[1] + 1])}。`],
    }
  },
}

const dotProduct: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Stars) },
  id: 'dot', section: '§3.2.1',
  title: ['Which card scores higher for this query?', '哪张卡在这次查询中得分更高？'],
  intro: ['Card A has two red stars and one blue. Card B has one red and two blue. Set the points for red and blue, in that order. Can you make the winner switch just by changing how much a star is worth?',
    'A 卡有两颗红星和一颗蓝星，B 卡有一颗红星和两颗蓝星。按红、蓝的顺序设定每颗星值几分。只改分值，能让另一张卡反超吗？'],
  control: ['Query', '查询'], options: inputOptions,
  needs: [{
    id: 'vector', ask: ['Why does it matter which slot a number occupies?', '为什么必须分清一个数在哪一格？'],
    choiceFor: choice => choice,
    apply(choice) {
      const x = inputs[choice]
      const key = keys[0]
      return [`For card A, the first query slot multiplies ${key[0]} and the second multiplies ${key[1]}. That gives ${multiplication(x, key)} = ${dot(x, key)}.`,
        `对卡片 A，查询的第一格乘 ${key[0]}，第二格乘 ${key[1]}。因此得分是 ${multiplication(x, key)} = ${dot(x, key)}。`]
    },
  }],
  run(choice) {
    const query = inputs[choice]
    const scores = scoresFor(query)
    const winner = scores[0] === scores[1] ? 2 : scores[0] > scores[1] ? 0 : 1
    return {
      frames: [
        frame(['Line up the slots', '对齐两格'], [`A red star earns ${query[0]} and a blue star earns ${query[1]}. The scoring rule plays the role of a query. The stars on each card form its key. Both use the same order, red then blue.`,
          `一颗红星值 ${query[0]} 分，一颗蓝星值 ${query[1]} 分。这里把评分规则叫查询，把卡上的星星数量叫键。两行都按先红后蓝的顺序读。`],
          row(['Query', '查询'], list(query)), ...keys.map((key, i) => row(itemNames[i], list(key)))),
        frame(['Multiply each matching pair', '对应两格分别相乘'], [`On card A, two red stars earn ${query[0] * 2} points and one blue earns ${query[1]}. On card B, one red earns ${query[0]} and two blue earn ${query[1] * 2}. Keep red with red and blue with blue.`,
          `A 卡两颗红星得 ${query[0] * 2} 分，一颗蓝星得 ${query[1]} 分。B 卡一颗红星得 ${query[0]} 分，两颗蓝星得 ${query[1] * 2} 分。每次都要红对红、蓝对蓝。`],
          ...keys.map((key, i) => row(itemNames[i], multiplication(query, key)))),
        frame(['Add within each card', '把同一张卡的乘积相加'], [`Add the points on each card. Matching boxes, multiplying and then adding is called a dot product. It gives A ${scores[0]} and B ${scores[1]}. Attention can use these totals as its starting scores before scaling.`,
          `把每张卡的得分加起来。对齐格子、分别相乘再相加，就叫点积。A 得 ${scores[0]} 分，B 得 ${scores[1]} 分。注意力可以拿它们当缩放前的分数。`],
          ...scores.map((score, i) => row(itemNames[i], number(score), score / 5))),
      ],
      question: ['Which key gets the highest score with this query?', '当前查询下，哪个键得到最高分？'],
      answers: [...itemNames, ['Both tie', '两张卡并列']], correct: winner,
      reason: [`A scores ${scores[0]} and B scores ${scores[1]}. These are the two raw scores for query ${list(query)}.`,
        `查询 ${list(query)} 与 A、B 分别做点积，原始分数分别为 ${scores[0]} 和 ${scores[1]}。`],
    }
  },
}

const pileA = [3, 1, 2]
const share: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.SharesOfFour) },
  id: 'share', section: '§3.2.1',
  title: ['What fraction of the total belongs to A?', 'A 占总量的几分之几？'],
  intro: ['Mark four counters with A or B. Put them in a bag, shake it and pick one without looking. Which letter do you expect to see? Move one counter from the larger pile to the smaller pile and try again.',
    '给四枚筹码写上 A 或 B，丢进袋子摇一摇，闭眼摸一枚。你更可能摸到哪个字母？把大堆的一枚分给小堆，再猜一次。'],
  control: ['Counters in piles A and B', 'A 堆和 B 堆的筹码数'],
  options: options(['[3, 1]', '[1, 3]', '[2, 2]']), needs: [],
  run(choice) {
    const a = pileA[choice]
    const b = 4 - a
    return {
      frames: [
        frame(['Count both piles', '数出两堆筹码'], [`There are ${a} ways to get A and ${b} to get B. The bag still holds ${a} + ${b} = 4 counters. Every counter has the same chance.`,
          `摸到 A 有 ${a} 种可能，摸到 B 有 ${b} 种。袋里一共 ${a} + ${b} = 4 枚，每枚被摸到的机会相同。`],
          row(['Pile A', 'A 堆'], String(a), a / 4), row(['Pile B', 'B 堆'], String(b), b / 4)),
        frame(['Divide by the total', '除以总数'], [`A takes ${a} of the 4 equally likely spots, so its share is ${a * 25}%. B gets the other ${b * 25}%. Together they cover every possible draw, or 1 whole.`,
          `4 个机会里 A 占 ${a} 个，份额是 ${a * 25}%。B 占剩下的 ${b * 25}%。合起来覆盖所有可能，写成 1，也就是 100%。`],
          row(['A ÷ total', 'A ÷ 总数'], `${a} ÷ 4 = ${a / 4}`, a / 4),
          row(['B ÷ total', 'B ÷ 总数'], `${b} ÷ 4 = ${b / 4}`, b / 4)),
      ],
      question: ['If you select a counter at random with equal chances, what is the chance it came from A?', '随机抽一个筹码，每个筹码机会相同。抽到 A 堆的概率是多少？'],
      answers: options(['0.75', '0.25', '0.5']), correct: choice,
      reason: [`${a} of 4 counters came from A, so its share and the chance of drawing A are both ${a / 4}.`,
        `4 个筹码中有 ${a} 个来自 A，所以 A 的份额和抽到 A 的概率都是 ${a / 4}。`],
    }
  },
}

const probability: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Tickets) },
  id: 'probability', section: '§3.2.1',
  title: ['How do two scores turn into shares that add to one?', '两个分数怎样变成总和为 1 的份额？'],
  intro: ['Two cards earn points. Give one whole vote to share between them. You want the higher score to get more, ties to split evenly and even negative scores to get a chance. Try swapping the scores and watching the shares.',
    '两张卡得了分，现在把一整票分给它们。高分要多分，平分就对半，就算负分也要有机会。把两张卡的分数对调，看看各自拿到的份额。'],
  control: ['Scores for A and B', 'A、B 的分数'], options: scoreOptions,
  needs: [{
    id: 'share', ask: ['Once there are two positive amounts, how do I divide the whole between them?', '有两个正的数量后，怎样把总份额分给它们？'],
    choiceFor: choice => choice,
    apply(choice) {
      const scores = scoresFor(inputs[choice])
      const amounts = scores.map(score => Math.exp(score - Math.max(...scores)))
      const total = number(amounts[0] + amounts[1])
      const [a, b] = probabilities(scores, 1).map(number)
      return [`For scores ${list(scores)}, the positive amounts are about ${list(amounts)}. Divide each by their sum (about ${total}). A gets ${a}, B gets ${b}.`,
        `分数 ${list(scores)} 换出的正数约为 ${list(amounts)}。两格分别除以总数（约 ${total}），A 分到 ${a}，B 分到 ${b}。`]
    },
  }],
  run(choice) {
    const scores = scoresFor(inputs[choice])
    const shifted = scores.map(x => x - Math.max(...scores))
    const amounts = shifted.map(Math.exp)
    const total = amounts[0] + amounts[1]
    const weights = probabilities(scores, 1)
    return {
      frames: [
        frame(['Start from score differences', '先看分数的差'], [`Take ${Math.max(...scores)} off both scores. The highest becomes 0. This keeps the gap and avoids very large numbers in the next calculation. After the next step this shift amounts to multiplying both amounts by the same factor, which leaves their shares unchanged.`,
          `两边都减去最高分 ${Math.max(...scores)}，最高分就成了 0，分差没变。这样下一步算出的数不会太大。等会儿取指数时，这相当于给两边乘同一个数，最后的份额就不会变。`],
          row(['Raw scores', '原始分数'], list(scores)), row(['After subtraction', '相减后'], list(shifted))),
        frame(['Turn each difference into a positive amount', '把每个差值换成正数'],
          ['Give a top score one ticket. For each point behind, divide the tickets by e, about 2.72. A one-point gap leaves about 0.37 tickets. This is the exponential rule, exp(x) = e raised to x. It always gives positive amounts.',
            '最高分拿一张票，每落后 1 分，就把票数除以约 2.72，也就是 e。落后 1 分还有约 0.37 张票。这条规则叫取指数，exp(x) 就是 e 的 x 次方，结果总是正数。'],
          ...amounts.map((a, i) => row(itemNames[i], `exp(${shifted[i]}) ≈ ${number(a)}`, a))),
        frame(['Divide by the combined amount', '各自除以两者之和'], [`There are about ${number(total)} tickets in all. Divide each amount by that total. A gets about ${Math.round(weights[0]*100)}% and B about ${Math.round(weights[1]*100)}%. Turning scores into shares this way is called softmax. We keep full precision until display.`,
          `两边约有 ${number(total)} 张票。各自除以总票数，A 约占 ${Math.round(weights[0]*100)}%，B 约占 ${Math.round(weights[1]*100)}%。这样把分数换成份额就叫 softmax。算完再取近似值。`],
          ...weights.map((w, i) => row(itemNames[i], `${number(amounts[i])} ÷ ${number(total)} ≈ ${number(w)}`, w))),
      ],
      question: ['Approximately how much weight goes to A?', 'A 大约分到多少权重？'],
      answers: options(['0.73', '0.27', '0.50']), correct: choice,
      reason: [`Softmax turns ${list(scores)} into ${list(weights)}. A receives about ${Math.round(weights[0] * 100)}% of the weight.`,
        `Softmax 把分数 ${list(scores)} 换成权重 ${list(weights)}，其中 A 约占 ${Math.round(weights[0] * 100)}%。`],
    }
  },
}

const mix: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Paint) },
  id: 'mix', section: '§3.2.1',
  title: ['What information comes back from two weighted cards?', '按不同权重读取两张卡，能取回什么信息？'],
  intro: ['Two cards carry recipes. A says [8, 2] and B says [0, 6]. Think of the first number as red paint and the second as blue. If the cards tie, what color amounts do you get? Try [3, 3], then let one card win.',
    '两张卡各写着一份配方，A 写 [8, 2]，B 写 [0, 6]。第一格当作红颜料的用量，第二格当作蓝颜料的用量。两卡同分时，会取红蓝各多少？先试 [3, 3]，再让一张卡胜出。'],
  control: ['Scores for A and B', 'A、B 的分数'], options: scoreOptions,
  needs: [{
    id: 'probability', ask: ['How much weight does each of these two scores receive?', '这两个分数各自能分到多少权重？'],
    choiceFor: choice => choice,
    apply(choice) {
      const scores = scoresFor(inputs[choice])
      const [a, b] = probabilities(scores, 1).map(number)
      return [`With scores ${list(scores)}, card A contributes about ${a} of ${list(values[0])}, and B contributes ${b} of ${list(values[1])}. Add those contributions slot by slot.`,
        `分数为 ${list(scores)} 时，A 贡献约 ${a} 份 ${list(values[0])}，B 贡献约 ${b} 份 ${list(values[1])}。接下来就能按格相加。`]
    },
  }],
  run(choice) {
    const scores = scoresFor(inputs[choice])
    const weights = probabilities(scores, 1)
    const parts = values.map((v, i) => v.map(x => x * weights[i]))
    const out = parts[0].map((x, i) => x + parts[1][i])
    return {
      frames: [
        frame(['Assign each card its share', '给每张卡分配权重'], [`The scores ${list(scores)} tell us how much of each recipe to use. Softmax turns them into shares of about ${Math.round(weights[0]*100)}% for A and ${Math.round(weights[1]*100)}% for B. The recipe numbers themselves are called values.`,
          `分数 ${list(scores)} 决定两份配方各取多少。用 softmax 算得 A 约取 ${Math.round(weights[0]*100)}%，B 约取 ${Math.round(weights[1]*100)}%。配方上写的数本身叫值。`],
          ...weights.map((w, i) => row(itemNames[i], `${scores[i]} → ${number(w)}`, w))),
        frame(['Multiply the values by their shares', '将每张卡的数值乘以它的权重'], [`A contributes about ${number(parts[0][0])} red and ${number(parts[0][1])} blue. Multiply both boxes by the same share. B has no red paint, so it can only add blue.`,
          `A 贡献红色约 ${number(parts[0][0])} 份、蓝色约 ${number(parts[0][1])} 份。两格都乘同一个份额。B 的红色用量为零，所以只会添蓝色。`],
          ...parts.map((v, i) => row(itemNames[i], `${number(weights[i])} × ${list(values[i])} ≈ ${list(v)}`))),
        frame(['Add matching slots', '对应格子分别相加'], [`Add red to red and blue to blue to get ${list(out)}. This is a weighted average. A larger share pulls the result closer to that recipe. We calculate with the full numbers, so adding the displayed amounts can be off by a hundredth.`,
          `红加红、蓝加蓝，得到 ${list(out)}，这叫加权平均。谁的份额大，结果就更接近谁的配方。这里先算完再取近似值，直接用屏幕上的数相加可能差 0.01。`],
          ...out.map((x, i) => row(slotNames[i], `${number(parts[0][i])} + ${number(parts[1][i])} ≈ ${number(x)}`))),
      ],
      question: ['Which value vector does this query receive (rounded)?', '当前查询收到的是哪个数值向量（取近似值）？'],
      answers: options(inputs.map(input => {
        const [wa, wb] = probabilities(scoresFor(input), 1)
        return list(values[0].map((x, i) => x * wa + values[1][i] * wb))
      })),
      correct: choice,
      reason: [`With weights ${list(weights)}, the contributions ${list(parts[0])} and ${list(parts[1])} add to ${list(out)} after rounding.`,
        `权重为 ${list(weights)}，两张卡分别贡献约 ${list(parts[0])} 和 ${list(parts[1])}。用完整精度相加，取近似值得到 ${list(out)}。`],
    }
  },
}


function lookupFor(choice: number) {
  const id = choice === 1 ? 1 : 0
  const table = [choice === 2 ? [2.5, 1] : [2, 1], [1, 2]]
  return { id, table }
}

const lookup: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Drawers) },
  id: 'lookup', section: '§3.4',
  title: ['Where do a token’s first numbers come from?', '词元的第一组数从哪里来？'],
  intro: ['Imagine two numbered drawers, one for cat and one for ran. Each holds a slip with two numbers. The drawer number tells you where to look. Can the slip change while the drawer number stays put? Compare cat before and after one practice round.',
    '想象有两个带编号的抽屉，一个放 cat，一个放 ran。每个抽屉里有张写了两个数的纸条。编号告诉你打开哪个抽屉。编号没变，纸条上的数能变吗？对比一下练习前后的 cat。'],
  control: ['Token and table', '词元与表格'],
  options: [['cat · initial table', 'cat · 初始表'], ['ran · initial table', 'ran · 初始表'], ['cat · after one update', 'cat · 一次更新后']],
  needs: [{
    id: 'vector', ask: ['What do I get when I read a row containing two numbers?', '读出一行两个数，得到的是什么？'],
    choiceFor: choice => choice === 1 ? 1 : 0,
    apply(choice) {
      const { id, table } = lookupFor(choice)
      return [`For “${tokens[id]}”, row ${id} returns the ordered vector ${list(table[id])}. The first feature is ${table[id][0]}, and the second is ${table[id][1]}.`,
        `对于“${tokens[id]}”，第 ${id} 行交回有序向量 ${list(table[id])}。第一格特征是 ${table[id][0]}，第二格是 ${table[id][1]}。`]
    },
  }],
  run(choice) {
    const { id, table } = lookupFor(choice)
    return {
      frames: [
        frame(['Find the token ID', '查词元编号'], [`A piece of text such as a word or part of a word is called a token. Our tiny vocabulary assigns cat to drawer 0 and ran to drawer 1. The address of ${tokens[id]} is ${id}. A larger address carries no extra importance.`,
          `文字切出的一小段叫词元，可以是一个词或词的一部分。我们约好把 cat 放在 0 号，ran 放在 1 号。${tokens[id]} 的编号就是 ${id}。编号大只说明它排得靠后。`],
          ...tokens.map((token, i) => row(plain(token), `ID ${i}`))),
        frame(['Inspect the table', '查看嵌入表'], choice === 2
          ? ['We chose [2, 1] as a start for cat. Pretend training asks the first box to move halfway toward 3. It becomes 2 + (3 − 2) ÷ 2 = 2.5. We edit the slip in drawer 0. Real training uses prediction errors to decide the edits.',
            '给 cat 手填的起点是 [2, 1]。假设练习要求第一格向 3 移动一半，算出 2 + (3 − 2) ÷ 2 = 2.5。改的是 0 号抽屉里的纸条。真实训练会根据预测误差决定怎样改。']
          : ['We filled the slips by hand, [2, 1] for cat and [1, 2] for ran. These starting choices are arbitrary. In a model, these rows make up the embedding table E. Training can use errors in predictions to adjust the stored numbers.',
            '起点由我们手填，cat 放 [2, 1]，ran 放 [1, 2]。初值换成别的数也可以。一行行数排起来就是嵌入表 E。训练可以根据预测误差调整里面的数。'],
          ...table.map((v, i) => row(plain(`E[${i}]`), list(v)))),
        frame(['Read one row', '读取一行'], [`Open drawer ${id}. The slip reads ${list(table[id])}. In table notation we looked up E[${id}]. This row of numbers is the embedding of ${tokens[id]} in the current table. Its position in the sentence comes later.`,
          `打开 ${id} 号抽屉，读到 ${list(table[id])}。用表格写就是查 E[${id}]。这行数就是当前表里 ${tokens[id]} 的嵌入向量。它在句中的位置还要另外加。`],
          row(['Address', '地址'], `${tokens[id]} → ${id}`), row(['Embedding', '嵌入向量'], list(table[id]))),
      ],
      question: ['Which numbers enter the model for the selected token before position is added?', '加入位置信息前，这个词元把哪组数送入模型？'],
      answers: options(['[2, 1]', '[1, 2]', '[2.5, 1]']), correct: choice,
      reason: [`The vocabulary maps “${tokens[id]}” to ID ${id}. In this table row ${id} holds ${list(table[id])}.`,
        `词元“${tokens[id]}”的编号为 ${id}，本次嵌入表第 ${id} 行为 ${list(table[id])}。`],
    }
  },
}

const affine: PaperNode = {
  view: { figure: () => import('./SmallPictures').then(m => m.Affine) },
  id: 'affine', section: '§3.2.2 · §3.3',
  title: ['How does a layer turn two input numbers into two new numbers?', '一层网络怎样把两个输入数变成两个新数？'],
  intro: ['One machine adds two numbers. A second doubles the first number and ignores the other. Feed them the same pair. Can you swap the inputs and change only one result? Then try adding a fixed adjustment to each result.',
    '一台机器把两个数相加，另一台只把第一个数翻倍。给它们同一对数。如果把输入对调，能不能只改变一个结果？最后再给每个结果加一笔固定调整。'],
  control: ['Input vector', '输入向量'], options: inputOptions,
  needs: [{
    id: 'dot', ask: ['How does one recipe combine the matching input and weight slots into a single score?', '一份配方怎样把对应的输入格和权重格合成一个分数？'],
    choiceFor: choice => choice,
    apply(choice) {
      const x = inputs[choice]
      const column = columns[1]
      return [`Apply the dot-product rule to this layer’s second recipe. Input ${list(x)} and column ${list(column)} give ${multiplication(x, column)} = ${dot(x, column)} before adding the bias.`,
        `把点积用在本层的第二份配方上。输入 ${list(x)} 和权重列 ${list(column)} 算出 ${multiplication(x, column)} = ${dot(x, column)}，然后才加偏置。`]
    },
  }],
  run(choice) {
    const x = inputs[choice]
    const bias = [-1, 1]
    const sums = columns.map(column => dot(x, column))
    const output = sums.map((s, i) => s + bias[i])
    return {
      frames: [
        frame(['Read the two recipes', '读两份配方'], ['Write the first recipe as [1, 1], one of each input. Write the second as [2, 0], two of the first and none of the second. Put these columns side by side to get a number table called a matrix W.',
          '第一份配方写 [1, 1]，两个输入各取一份。第二份写 [2, 0]，第一个输入取两份，第二个不取。把两列并排放起来，就得到叫作矩阵的数表 W。'],
          row(['Input row x', '输入行 x'], list(x)),
          ...columns.map((column, i) => row([`Weight column ${i + 1}`, `权重第 ${i + 1} 列`], list(column)))),
        frame(['Multiply, then sum down each column', '按列相乘再相加'], [`The first recipe gives ${x[0]} + ${x[1]} = ${sums[0]}. The second gives 2 × ${x[0]} = ${sums[1]}. The short way to write both calculations together is xW, the input row x times the matrix W.`,
          `第一份算出 ${x[0]} + ${x[1]} = ${sums[0]}，第二份算出 2 × ${x[0]} = ${sums[1]}。两笔合起来简写成 xW，就是输入行 x 乘以矩阵 W。`],
          ...columns.map((col, i) => row(slotNames[i], `${multiplication(x, col)} = ${sums[i]}`))),
        frame(['Add one bias per output', '每个输出格再加自己的偏置'], ['Take 1 off the first result and add 1 to the second. Those fixed changes are the biases b. The whole recipe xW + b is an affine map. Set both changes to zero to get the linear map used in attention projections.',
          '第一格减 1，第二格加 1。这两笔固定调整叫偏置 b。整套算法写成 xW + b，叫仿射变换。两笔调整都改成零，就得到注意力投影用的线性变换。'],
          ...sums.map((s, i) => row(slotNames[i], `${s} + (${bias[i]}) = ${output[i]}`))),
      ],
      question: ['Which pair leaves the layer after adding the bias?', '加上偏置后，哪对数离开这一层？'],
      answers: options([list(sums), list(output), list([sums[0] + 1, sums[1] - 1])]), correct: 1,
      reason: [`The weight columns produce ${list(sums)}. Adding bias ${list(bias)} slot by slot gives ${list(output)}.`,
        `先用权重列算出 ${list(sums)}，再逐格加上偏置 ${list(bias)}，输出就是 ${list(output)}。`],
    }
  },
}

const spread: PaperNode = {
  view: { figure: () => import('./Normalize').then(m => m.Spread) },
  sources: [citations.norm],
  id: 'spread', section: '§3.1',
  title: ['How can a token measure its own center and spread?', '一个词元怎样量出自己各格数值的中心和分散程度？'],
  intro: ['Put two markers on a ruler. Where is the middle, and how far away is each marker? Now put both on 5. Why might a tiny extra number save the calculation? This is the same problem a model faces when it compares the boxes of one word.',
    '把两枚标记放在尺子上。中点在哪？两枚标记各离它多远？再把它们都放到 5 上。这时为什么加一点点就能救活计算？模型比较同一个词的两格数时，也会遇到这个问题。'],
  control: ['Feature row for one token', '一个词元的特征行'],
  options: options(['[2, 6]', '[6, 2]', '[5, 5]']),
  needs: [{
    id: 'vector', ask: ['Which two entries belong to the same feature row?', '同一个特征行里有哪两格数？'],
    apply(choice) {
      const [a, b] = featureRows[choice]
      return [`The features ${a} and ${b} are two slots of this one token. Its own center is (${a} + ${b}) ÷ 2 = ${(a + b) / 2}.`,
        `${a} 和 ${b} 是同一个词元的两个特征格。这个词元自己的中心为 (${a} + ${b}) ÷ 2 = ${(a + b) / 2}。`]
    },
  }],
  run(choice) {
    const x = featureRows[choice]
    const mean = (x[0] + x[1]) / x.length
    const centered = x.map(v => v - mean)
    const variance = centered.reduce((total, v) => total + v * v, 0) / x.length
    const scale = Math.sqrt(variance + 1e-5)
    const normalized = centered.map(v => v / scale)
    return {
      frames: [
        frame(['Subtract the mean', '减去均值'], [`The midpoint is ${mean}. Subtract it from each reading. The first marker is now at ${x[0]} − ${mean} = ${centered[0]}. Negative means left of center and positive means right.`,
          `中点是 ${mean}。每个读数都减去它。第一枚现在在 ${x[0]} − ${mean} = ${centered[0]}。负数表示偏左，正数表示偏右。`],
          row(['Mean', '均值'], `(${x[0]} + ${x[1]}) ÷ 2 = ${mean}`),
          row(['Centered row', '减去均值后'], list(centered))),
        frame(['Measure the spread', '量出分散程度'], [`Adding the two signed distances always gives zero. Square each distance first so they cannot cancel. The average of the squares, (${centered[0]**2} + ${centered[1]**2}) ÷ 2 = ${variance}, is called variance.`,
          `两边的偏差直接相加总得零。先各自乘自己，正负就不会抵消。平方后再求平均，(${centered[0]**2} + ${centered[1]**2}) ÷ 2 = ${variance}，这个数叫方差。`],
          row(['Squared deviations', '偏差的平方'], list(centered.map(v => v * v))),
          row(['Variance', '方差'], number(variance))),
        frame(['Rescale the centered row', '缩放居中后的数值'], ['A square root takes us back to ruler units. Add 0.00001 before taking it so even two equal readings give a nonzero divisor. Divide each centered number by that size. This is the core of layer normalization with gain 1 and shift 0.',
          '开平方让单位回到尺子的刻度。先加 0.00001 再开方，这样即使两个读数相同，除数也大于零。把每个偏差除以这个数，就是层归一化的核心计算。这里取缩放 1、平移 0。'],
          row(['Divisor', '除数'], `√(${variance} + 0.00001) ≈ ${scale.toFixed(5)}`),
          row(['Normalized row (rounded)', '归一化结果（近似值）'], list(normalized))),
      ],
      question: ['What is the normalized row, rounded to two decimal places?', '归一化后得到哪一行数（四舍五入到两位小数）？'],
      answers: options(['[-1, 1]', '[1, -1]', '[0, 0]']), correct: choice,
      reason: [`The mean of ${list(x)} is ${mean}, and the variance is ${variance}. After centering and scaling, the row is approximately ${list(normalized)}.`,
        `${list(x)} 的均值是 ${mean}，方差是 ${variance}。减去均值再缩放，得到约 ${list(normalized)}。`],
    }
  },
}

export const examples = {inputs, keys, values, columns, featureRows, tokens, scoresFor, lookupFor, pileA}

export const primitiveNodes: PaperNode[] = [vector, lookup, dotProduct, share, probability, mix, affine, spread]
