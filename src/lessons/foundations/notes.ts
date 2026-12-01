import type { Pair } from './types'
export const readingNotes: Record<string, { term: Pair; text: Pair }> = {
  examples: {
    term: ['Conditional probability', '条件概率'],
    text: [
      'P(y | x) means the chance of a particular answer y once x is known. Here x is a prefix and y is the word hidden at the end. A held-out sentence is set aside before fitting the model so you can test its guesses on fresh evidence.',
      'P(y | x) 表示已知 x 时，某个答案 y 出现的概率。这里 x 是开头，y 是被遮住的末词。留出样本是在拟合模型之前就放到一边的句子，可以用来检验模型对新材料猜得怎样。',
    ],
  },
  coordinates: {
    term: ['Shape, length and transpose', '形状、维数与转置'],
    text: [
      'A single number is a scalar. A list of d numbers is a vector of dimension d. Put n word vectors in rows and the shape is n × d. A superscript T means transpose: exchange rows and columns. A 3 × 2 table becomes 2 × 3, with the same six entries.',
      '单个数叫标量，含 d 个数的一行是 d 维向量。把 n 个词向量排成行，矩阵形状是 n × d。右上角 T 表示转置，即行列互换。3 × 2 的表转置后成了 2 × 3，还是原来那六个数。',
    ],
  },
  network: {
    term: ['Parameters and activations', '参数与激活值'],
    text: [
      'A parameter, such as w or b, can be shared across many examples. An activation is the value a unit computes for this particular input. Running the same model on a new word changes activations even if all parameters stay fixed.',
      'w、b 这样的参数可以跨样本重复使用。激活值是一个单元针对当前输入算出的数。同一模型换个词，即使所有参数固定，激活值也可能变化。',
    ],
  },
  learning: {
    term: ['Gradient and training objective', '梯度与训练目标'],
    text: [
      '∂C/∂w is the local slope of loss C when one weight w changes and the others stay fixed. The list of these slopes for all parameters is the gradient. Training usually averages losses over many examples. Accuracy counts correct top guesses and can stay flat while the probabilities improve.',
      '∂C/∂w 表示只动一个权重 w、固定其余参数时，损失 C 的局部斜率。把各个参数的斜率排在一起就是梯度。训练通常对多个样本的损失取平均。准确率只统计首选答案猜中几次，概率变好时它也可能不动。',
    ],
  },
  recurrent: {
    term: ['Time index and sequential work', '时间下标与顺序计算'],
    text: [
      'hₜ means the memory after the t-th word, hₜ₋₁ the memory just before it. If each step needs its predecessor’s output, reading n words creates n dependent updates. Running multiple sentences together still leaves that dependency within each sentence.',
      'hₜ 是读完第 t 个词后的记忆，hₜ₋₁ 是上一步的记忆。如果每一步都得等上一步算完，n 个词就形成 n 次相依更新。一次处理多句话，也不能消除单句内部的先后依赖。',
    ],
  },
  translation: {
    term: ['Source, target and decoding', '源序列、目标序列与解码'],
    text: [
      'The source is the sentence supplied to a translation system. The target is a reference translation. “Autoregressive” means that what the decoder has already written becomes input for its next decision. Different output lengths are possible when the decoder can choose an end symbol.',
      '源序列是输入给翻译系统的句子，目标序列是参考译文。「自回归」表示解码器已经写出的词会成为下一次选择的输入。允许解码器选择结束符，就可以输出不同长度的译文。',
    ],
  },
  alignment: {
    term: ['Read a weighted sum', '读懂加权和'],
    text: [
      'In cₜ = Σᵢ αₜᵢ hᵢ, i ranges over source positions and t identifies the word being written. For this t, take each saved source vector hᵢ, multiply every coordinate by its share αₜᵢ, then add coordinate by coordinate. The resulting cₜ has the same dimension as one source vector.',
      'cₜ = Σᵢ αₜᵢ hᵢ 中，i 遍历原文位置，t 标记正在写第几个译词。固定 t，把各位置向量 hᵢ 的每一项都乘上份额 αₜᵢ，再把对应坐标相加。结果 cₜ 的维数与一份原文向量相同。',
    ],
  },
}
