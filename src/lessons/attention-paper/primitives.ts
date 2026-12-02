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
  id: 'vector', section: '§3.2',
  title: ['How can a pair of numbers describe one bag?', '一对数怎样描述一袋积木？'],
  intro: ['Imagine telling someone what is in a closed bag. Count red blocks first and blue blocks second. Keeping that order gives the two numbers a meaning.',
    '你要告诉别人一个不透明袋子里装了什么。约定先报红积木的数量，再报蓝积木的数量，两格数字就各有了含义。'],
  control: ['Blocks in the bag', '袋里的积木'],
  options: [['Red, red, blue', '红、红、蓝'], ['Red, blue, blue', '红、蓝、蓝'], ['Red, blue', '红、蓝']],
  needs: [],
  run(choice) {
    const x = inputs[choice]
    return {
      frames: [
        frame(['Count each color', '按颜色计数'], ['One block adds one to the matching slot.', '每看到一块，就把对应那一格加一。'],
          row(['Red blocks', '红积木'], '■ '.repeat(x[0]).trim(), x[0] / 2),
          row(['Blue blocks', '蓝积木'], '■ '.repeat(x[1]).trim(), x[1] / 2)),
        frame(['Read in the agreed order', '按约定的顺序读数'],
          ['An ordered list of numbers is a vector. Here its two entries record counts. In a learned vector, training sets the entries and their meanings can be harder to name.',
            '按顺序排列的一组数叫向量。这里的两格记录数量。模型也可以通过训练学出各格数值，那时每格的含义往往更难命名。'],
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
  id: 'dot', section: '§3.2.1',
  title: ['Which card scores higher for this query?', '哪张卡在这次查询中得分更高？'],
  intro: ['A query has two numbers. Each card carries a two-number key. Multiply numbers in matching slots, then add. This is the dot product used to score a key.',
    '查询有两格数，每张卡的键也有两格。把位置相同的数相乘，再把乘积相加。这个用于给键打分的运算叫点积。'],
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
        frame(['Line up the slots', '对齐两格'], ['Read each key in the same coordinate order as the query.', '每张键卡的两格和查询按相同的坐标顺序排列。'],
          row(['Query', '查询'], list(query)), ...keys.map((key, i) => row(itemNames[i], list(key)))),
        frame(['Multiply each matching pair', '对应两格分别相乘'], ['Both entries contribute. Each row has one product per slot.', '两格都参与运算，每行保留两个对应位置的乘积。'],
          ...keys.map((key, i) => row(itemNames[i], multiplication(query, key)))),
        frame(['Add within each card', '把同一张卡的乘积相加'], ['A larger sum gets a larger attention score before scaling.', '相加后的数越大，缩放前的注意力分数越高。'],
          ...scores.map((score, i) => row(itemNames[i], number(score), score / 5))),
      ],
      question: ['Which key gets the highest score with this query?', '当前查询下，哪个键得到最高分？'],
      answers: [...itemNames, ['Both tie', '两张卡并列']], correct: winner,
      reason: [`A scores ${scores[0]} and B scores ${scores[1]}. These are the two raw scores for query ${list(query)}.`,
        `查询 ${list(query)} 与 A、B 分别做点积，原始分数分别为 ${scores[0]} 和 ${scores[1]}。`],
    }
  },
}

const share: PaperNode = {
  id: 'share', section: '§3.2.1',
  title: ['What fraction of the total belongs to A?', 'A 占总量的几分之几？'],
  intro: ['Put two piles of counters on a table. A share answers “how many in my pile out of how many altogether?”',
    '桌上有两堆筹码。要算一堆所占的份额，就看“这一堆有几个，两堆合起来有几个”。'],
  control: ['Counters in piles A and B', 'A 堆和 B 堆的筹码数'],
  options: options(['[3, 1]', '[1, 3]', '[2, 2]']), needs: [],
  run(choice) {
    const a = [3, 1, 2][choice]
    const b = 4 - a
    return {
      frames: [
        frame(['Count both piles', '数出两堆筹码'], ['Four counters make up the whole.', '两堆合起来，一共四个筹码。'],
          row(['Pile A', 'A 堆'], String(a), a / 4), row(['Pile B', 'B 堆'], String(b), b / 4)),
        frame(['Divide by the total', '除以总数'], ['A share of 1 means all the counters. Two piles together must account for the whole.', '份额 1 表示全部筹码。两堆筹码的份额相加正好是 1。'],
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
  id: 'probability', section: '§3.2.1',
  title: ['How do two scores turn into shares that add to one?', '两个分数怎样变成总和为 1 的份额？'],
  intro: ['Softmax gives each score a positive amount, then divides each amount by their total. A larger score gets a larger share, even if the original scores are negative.',
    'Softmax 先把每个分数换成正数，再分别除以总数。即使原始分数为负，分数较大的一项仍能分到较大份额。'],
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
        frame(['Start from score differences', '先看分数的差'], ['Subtract the larger score from both. This keeps the differences and the final shares while avoiding very large intermediate numbers.',
          '两个分数都减去其中较大的那个。这样既保留了差值和最终份额，又能避免中间数字过大。'],
          row(['Raw scores', '原始分数'], list(scores)), row(['After subtraction', '相减后'], list(shifted))),
        frame(['Turn each difference into a positive amount', '把每个差值换成正数'],
          ['exp(x) means e raised to x, with e about 2.72. At zero the amount is 1. Every step down by one divides it by e.',
            'exp(x) 表示 e 的 x 次方，e 约为 2.72。取零次方得到 1。指数每减 1，结果就除以一个 e。'],
          ...amounts.map((a, i) => row(itemNames[i], `exp(${shifted[i]}) ≈ ${number(a)}`, a))),
        frame(['Divide by the combined amount', '各自除以两者之和'], ['Use full precision in the calculation. The displayed amounts are rounded.', '计算用完整精度，显示时才四舍五入。'],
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
  id: 'mix', section: '§3.2.1',
  title: ['What information comes back from two weighted cards?', '按不同权重读取两张卡，能取回什么信息？'],
  intro: ['Scores decide how much to read from each card. The cards also carry values, the actual numbers to be mixed. Here A stores [8, 2] and B stores [0, 6].',
    '分数决定每张卡要读多少，卡上的“值”才是混合的具体内容。这里 A 存 [8, 2]，B 存 [0, 6]。'],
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
        frame(['Assign each card its share', '给每张卡分配权重'], ['Use the two softmax shares. Together they spend exactly one unit of attention.', '用 softmax 算出两个份额，两张卡的权重加起来恰好为 1。'],
          ...weights.map((w, i) => row(itemNames[i], `${scores[i]} → ${number(w)}`, w))),
        frame(['Multiply the values by their shares', '将每张卡的数值乘以它的权重'], ['Multiply every entry on a card by that card’s weight.', '同一张卡的每一格都乘以这张卡的权重。'],
          ...parts.map((v, i) => row(itemNames[i], `${number(weights[i])} × ${list(values[i])} ≈ ${list(v)}`))),
        frame(['Add matching slots', '对应格子分别相加'], ['The result has two slots, like each original value. The larger weight pulls the mixture closer to that card.', '原本每张值卡有两格，结果也有两格。哪张卡的权重较大，混合结果就更靠近它。'],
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
  id: 'lookup', section: '§3.4',
  title: ['Where do a token’s first numbers come from?', '词元的第一组数从哪里来？'],
  intro: ['A token is one unit of text, such as a word or part of a word. A vocabulary assigns it an ID. Use that ID as a row number in a table of vectors called an embedding table.',
    '词元是把文字切分后得到的一个单位，可以是一个词或词的一部分。词表给每个词元一个编号，把编号当行号去“嵌入表”里取一行数即可。'],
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
        frame(['Find the token ID', '查词元编号'], ['Use the same two-entry vocabulary in every example. An ID is an address, so its numerical size carries no feature strength.',
          '三个例子都用同一份两词词表。编号是地址，编号的大小并不表示某种特征的强弱。'],
          ...tokens.map((token, i) => row(plain(token), `ID ${i}`))),
        frame(['Inspect the table', '查看嵌入表'], choice === 2
          ? ['In this toy update the training target asks the first cat entry to reach 3. Move halfway from 2 to 3. The ID and the other entries stay fixed.',
            '这里演示一次简单更新：训练目标要求 cat 的第一格靠近 3，就把它从 2 朝 3 移动一半。编号和其他格子保持原值。']
          : ['These example entries are chosen by hand. During training, prediction errors can change the entries in an embedding table.',
            '本例的初值由人工给定。真实模型训练时，会根据预测误差更新嵌入表的数值。'],
          ...table.map((v, i) => row(plain(`E[${i}]`), list(v)))),
        frame(['Read one row', '读取一行'], ['Use the selected row as the token vector. The same token in the same table always starts with the same row.',
          '取出的这一行就是词元向量。同一张表里，相同词元每次都从相同的一行开始。'],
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
  id: 'affine', section: '§3.2.2 · §3.3',
  title: ['How does a layer turn two input numbers into two new numbers?', '一层网络怎样把两个输入数变成两个新数？'],
  intro: ['Each output slot has a recipe. Multiply the input slots by that recipe’s weights, add the products, then add an offset called a bias.',
    '每个输出格子各有一份配方。按配方里的权重分别乘两格输入，乘积相加，最后再加一个称作“偏置”的常数。'],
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
        frame(['Read the two recipes', '读两份配方'], ['Arrange weights in a rectangular table called a matrix. Each column below produces one output slot. The input is a row vector.',
          '把权重排成一个叫“矩阵”的长方形数表。下面两列各自计算一个输出格，输入则横着排成一行。'],
          row(['Input row x', '输入行 x'], list(x)),
          ...columns.map((column, i) => row([`Weight column ${i + 1}`, `权重第 ${i + 1} 列`], list(column)))),
        frame(['Multiply, then sum down each column', '按列相乘再相加'], ['This row-by-matrix calculation is written xW. Both output slots use the same input row but different weight columns.',
          '这种行向量乘矩阵的写法是 xW。两个输出格共用同一个输入行，各自采用不同的权重列。'],
          ...columns.map((col, i) => row(slotNames[i], `${multiplication(x, col)} = ${sums[i]}`))),
        frame(['Add one bias per output', '每个输出格再加自己的偏置'], ['The full calculation is xW + b, an affine map. Setting both biases to zero gives the linear map used for attention projections.',
          '完整计算记为 xW + b，叫仿射变换。把两个偏置都置零，就得到注意力投影使用的线性变换。'],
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
  sources: [citations.norm],
  id: 'spread', section: '§3.1',
  title: ['How can a token measure its own center and spread?', '一个词元怎样量出自己各格数值的中心和分散程度？'],
  intro: ['Layer normalization compares the features inside one token. Start from a row of two features and give the centered row a consistent scale.',
    '层归一化在一个词元内部比较各个特征。先取出一行两个特征值，找到它们的中心，再调整它们偏离中心的尺度。'],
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
        frame(['Subtract the mean', '减去均值'], ['Average the two entries by adding them and dividing by two. Subtract this center from each entry.',
          '把两格相加再除以 2，得到平均值。每一格都减去这个中心。'],
          row(['Mean', '均值'], `(${x[0]} + ${x[1]}) ÷ 2 = ${mean}`),
          row(['Centered row', '减去均值后'], list(centered))),
        frame(['Measure the spread', '量出分散程度'], ['Square each centered entry by multiplying it by itself, then average the squares. This variance measures spread without opposite signs canceling.',
          '每个偏差都自己乘自己，得到平方。各格的平方再取平均，得到方差。这样正负偏差就不会相互抵消。'],
          row(['Squared deviations', '偏差的平方'], list(centered.map(v => v * v))),
          row(['Variance', '方差'], number(variance))),
        frame(['Rescale the centered row', '缩放居中后的数值'], ['Divide by the square root of the variance plus a tiny positive number. The square root undoes squaring. The tiny number keeps division safe for a flat row. Use learned gain 1 and offset 0 here.',
          '把各偏差除以“方差加一个极小正数”的平方根。开平方把尺度转回原单位，极小正数避免各格相等时除以零。此处把可训练的缩放设为 1、平移设为 0。'],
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

export const primitiveNodes: PaperNode[] = [vector, lookup, dotProduct, share, probability, mix, affine, spread]

