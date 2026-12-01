import { text, type Bilingual, type Topic } from './outline'

function step(en: string, zh: string, body: string, detail: string) {
  return { title: text(en, zh), body: text(body, detail) }
}
interface Story {
  steps: ReturnType<typeof step>[]
  question: Bilingual
  answer: Bilingual
}
export const stories: Record<Topic, Story> = {
  tokens: {
    steps: [
      step('Leave one place empty', '留一个待填的位置', 'Imagine reading a sentence with its ending covered. A language model assigns a chance to each possible next piece. More than one ending can make sense.', '想象你用手挡住了句尾。语言模型要给每种可能的下一小块文字分配概率。一句话往往可以有好几种续写。'),
      step('Cut at the boundaries', '沿着边界切开', 'A tokenizer decides where one piece ends and the next begins. Our tiny tokenizer splits the supplied examples on spaces. Real vocabularies can include parts of words, punctuation and spaces themselves.', '分词器决定一小块在哪里结束，下一块从哪里开始。这个小实验按空格切开示例句子。真实词表还可能包含半个单词、标点或空格本身。'),
      step('Look up the IDs', '查出词表编号', 'Each piece is a token. Its ID is its address in the vocabulary. Select a position in the inspector and find the matching entry. A larger ID tells you nothing about meaning.', '每一小块叫作词元（token）。它的 ID 是词表中的地址。在观察栏选择一个位置，找到对应的词表项。单看编号大小，无法比较两个词的意思。'),
      step('Read the IDs back', '按编号还原文字', 'Read the addresses in order and join the words with spaces. The addresses recover these examples exactly. The next lesson opens the table of numbers stored at each address.', '按顺序查回编号对应的词，用空格拼起来，就能还原这里的示例。下一篇会打开另一张表，看看每个地址里存着哪一排数字。'),
    ],
    question: text('If cat moves to the first position, does its ID change?', '把 cat 移到句首，它的 ID 会变吗？'),
    answer: text('Choose “cat the sat”. The order of the IDs changes, while cat still looks up entry 1.', '切换到「cat the sat」。编号的排列顺序变了，cat 查到的仍是第 1 号词表项。'),
  },
  embeddings: {
    steps: [
      step('Use the ID as an address', '用编号找到一行数', 'An embedding is a row of adjustable numbers associated with one vocabulary entry. A vector is simply an ordered list of numbers. This model uses four coordinates per token.', '词嵌入就是词表里某一项对应的一排可调整的数。按固定顺序放在一起的一排数叫作向量，这个模型用四个坐标表示一个词元。'),
      step('Read the position signal', '读取位置的信号', 'The same token always retrieves the same embedding. A second vector supplies its position in this sentence. Compare cat at positions 1 and 0 by switching the example and selecting cat each time.', '同一个词元总会查到同一个嵌入。另一排数提供它在句中的位置信息。切换示例，每次都选中 cat，对照它在位置 1 和位置 0 时拿到的信号。'),
      step('Add matching coordinates', '把对应坐标相加', 'Add the first coordinate to the first, the second to the second, and so on. The resulting row carries both token and position information. Turn position signals off to isolate the embedding.', '第一项加第一项，第二项加第二项，依次算完。得到的一行同时携带词元和位置信息。关闭位置信号，可以单独看到原始嵌入。'),
    ],
    question: text('With position signals off, what stays identical when cat moves?', '关闭位置信号后，移动 cat，什么会保持相同？'),
    answer: text('Its input row stays identical before attention. The causal mask can still change which earlier positions it sees. Large models may encode position in other ways, including rotations inside attention.', '注意力开始前，cat 的输入行完全相同。因果掩码仍会改变它能看到哪些前文。大模型还可以用别的方法表示位置，例如在注意力计算里旋转向量。'),
  },
  queries: {
    steps: [
      step('Make three views of each row', '把每行变成三种表示', 'A projection makes new numbers by multiplying input coordinates by weights and adding the products. Three sets of weights turn the same input into a query (Q), key (K) and value (V). Each head has its own weights.', '投影的做法是给输入坐标乘上权重，再把乘积加起来。三组权重把同一行输入分别变成查询 Q、键 K 和值 V。每个注意力头都有自己的权重。'),
      step('Pair a query with a key', '把查询与一个键配对', 'Think of Q as what the reader is looking for, K as a label it can compare, and V as the contents behind that label. The reader supplies Q and the candidate supplies K and V. Select two positions independently; either can be the same token.', '可以把 Q 想成「我在找什么」，K 想成用来匹配的标签，V 想成标签背后可以传递的内容。读取位置提供 Q，候选位置提供 K 和 V。你可以分别选择两个位置，也可以让一个词元和自己配对。'),
      step('Multiply, add, then scale', '对应相乘，再求和、缩放', 'Multiply matching Q and K coordinates and add the products. This dot product measures alignment. Each head here has two coordinates. Dividing the sum by √2 keeps the scores from growing too large before we turn them into percentage shares.', '把 Q 和 K 的对应坐标相乘，再把乘积相加，得到衡量匹配程度的点积。这个头有两个坐标，所以除以 √2；这种缩放能控制分数的量级。'),
      step('Score every candidate', '给每个候选位置打分', 'Keep the query fixed and repeat for each key. You now have one row of raw attention scores. The next lesson decides which scores may participate and how much information each position contributes.', '固定查询，依次与每个键做同样的计算，就得到一行注意力原始分数。下一篇会决定哪些位置有资格参与，以及各自能贡献多少信息。'),
    ],
    question: text('If only the candidate position changes, which of Q and K changes?', '只改候选位置，Q 和 K 中哪一个会换？'),
    answer: text('Q is still taken from the same reading position. K is now taken from the new candidate. V also comes from that candidate, but enters the calculation after the scores have become weights.', 'Q 仍来自原来的读取位置，K 则取自新的候选位置。V 也来自该候选，但要等到分数变成权重之后才参与混合。'),
  },
  attention: {
    steps: [
      step('Read across one row', '沿着一行读取', 'Each row asks one question. Each column offers one key. Select a different reading position to move the highlighted row. These scores still include positions to its right.', '每一行对应一个发问的位置，每一列对应一个提供键的位置。换一个读取位置，高亮行就会移动。这时的得分仍包含它右侧的位置。'),
      step('Cover the future', '挡住未来的位置', 'To predict the next token, a position may see itself and earlier tokens. Scores for future keys become negative infinity before normalization. Otherwise a training example could reveal the answer.', '预测下一个词元时，每个位置只能读取自己和更早的位置。归一化之前，未来位置的分数被设为负无穷，否则训练时模型可能提前读到答案。'),
      step('Share one unit of weight', '分配总共一份权重', 'Softmax exponentiates each allowed score, then divides each result by their sum. Every share is positive for an allowed finite score, future positions get zero, and each row adds up to one before rounding.', 'Softmax 先给每个允许的分数取指数，再除以这些指数之和。允许的有限分数得到正份额，未来位置得到零。四舍五入前，每行权重之和为 1。'),
      step('Mix the values', '按份额混合值', 'Multiply each value vector by its share and add the results coordinate by coordinate. The selected token now carries a mixture of earlier information. The weights describe this particular head and input.', '用每个位置的份额乘它的值向量，再按坐标把贡献加起来。选中词元现在带着一份上下文的混合信息。这些权重属于当前的输入和注意力头。'),
    ],
    question: text('At the first position, can changing the head give a later token any weight?', '在第一个位置，换一个头能让后面的词元得到权重吗？'),
    answer: text('Both heads give the first token all the weight in row zero. The causal mask leaves exactly one allowed key, so its softmax share is 100%.', '两个头都会把第 0 行的全部权重分给第一个词元。因果掩码只留下一个允许的键，所以它的 softmax 份额就是 100%。'),
  },
  block: {
    steps: [
      step('Run two heads in parallel', '并行运行两个头', 'Both heads read the same input with different projections. Each produces a two-number summary for this position. A head can learn a useful pattern without having a permanent human-readable job.', '两个头读取相同输入，使用不同的投影，各为这个位置生成两个数。注意力头可以学到有用的模式，每个头的作用也可能随输入而改变。'),
      step('Join and project', '拼接，再做投影', 'Place one head’s two coordinates after the other’s. An output projection mixes those four numbers back into the width of the original input.', '把第二个头的两个坐标接在第一个头之后。输出投影再混合这四个数，得到与输入同宽的向量。'),
      step('Keep a shortcut', '把输入沿捷径加回来', 'The shortcut keeps the original row, so the head only has to supply a change to it. Adding these two rows is a residual connection. Layer normalization then puts each token’s coordinates on a comparable scale.', '捷径保留了原输入，所以注意力头只需提供要改动的部分。两者相加叫作残差连接。接着，对同一个词元内部的坐标减去均值并调整尺度，这一步叫层归一化。'),
      step('Transform each position', '逐个位置做非线性变换', 'The feed-forward network expands four coordinates into six combinations. ReLU keeps positive responses and sets negative ones to zero. Which features pass now depends on the input. A final projection returns four coordinates, ready for the next shortcut.', '前馈网络先把四个坐标展开成六种组合。ReLU 保留正响应，把负响应置零，因此不同输入可以激活不同特征。最后再投影回四个坐标，才能沿下一条捷径相加。各位置共用这套网络。'),
      step('Pass a row to the next layer', '把更新后的行交给下一层', 'Add the feed-forward update to its input and normalize again. Here normalization comes after each residual addition. That order gives the block its name, post-norm. A deeper Transformer hands all rows to the next block, which has its own parameters.', '把前馈更新加回它的输入，再归一化。这个层每次都在残差相加之后做归一化，因此叫作后归一化层。更深的 Transformer 会把所有行传给下一个拥有独立参数的层。'),
    ],
    question: text('Which operation can mix cat with another token: attention or the feed-forward network?', '注意力和前馈网络，哪一步可以让 cat 混入另一个词元的信息？'),
    answer: text('Attention reads values across positions. The feed-forward network works on one row at a time. It can transform information that attention already brought into that row.', '注意力跨位置读取值。前馈网络每次只处理一行，它可以加工已经由注意力带入这一行的信息。'),
  },
  generation: {
    steps: [
      step('Read the last position', '读取最后一个位置', 'The final row has access to the whole prefix. A linear output layer turns its four numbers into six raw scores (logits), one per vocabulary entry. Switch between “the cat sat” and “the dog sat” to change the context while keeping the last token fixed.', '最后一个位置可以看到整个前缀。线性输出层把它的四个数变成六个原始得分（logit），词表里每项一个。对照「the cat sat」和「the dog sat」：末尾同样是 sat，只换前文，看看得分会怎样。'),
      step('Turn logits into chances', '把原始分数变成概率', 'Divide logits by the temperature, then apply softmax. Low temperature concentrates the distribution; higher temperature spreads it out. Move the temperature slider to inspect the bars. To always take the largest score, choose Greedy in the next step.', '把原始分数除以温度，再做 softmax。温度较低时，概率更集中；温度升高时，分布更平缓。拖动温度，对照概率条的变化。若想每次都取最高分，在下一步选择「贪心」。'),
      step('Choose one token', '从分布中选一个词元', 'Greedy decoding takes the highest probability. Sampling allocates an interval to each token and chooses the interval containing a draw between 0 and 1. Fixing the draw makes the experiment replayable.', '贪心解码取概率最大的词元。采样则按概率给每个词元分一段区间，看 0 到 1 之间的抽样数落入哪一段。这里把抽样数固定下来，让你可以回放同一次选择。'),
      step('Append it and run again', '接回输入，重新计算', 'Append the chosen token and run the decoder on the longer prefix. The bars now show the next round. Generation repeats this loop until a stop condition, such as an end token or a length limit.', '把选中的词元接回输入，再让解码器读一遍更长的前缀。此时显示的是下一轮的概率。实际生成会重复这个循环，直到遇到结束词元或抵达长度限制。'),
    ],
    question: text('Can changing only the temperature change a greedy choice?', '只改变温度，会改变贪心解码的选择吗？'),
    answer: text('A positive temperature changes the shares while preserving logit order. Greedy therefore chooses the same token. With sampling, the same draw can fall in a different token’s interval.', '正温度会改变份额，同时保持分数的排序，所以贪心解码仍会选中同一个词元。采样时区间边界会移动，同一个抽样数就可能选中别的词元。'),
  },
  learning: {
    steps: [
      step('Reveal the training target', '揭开训练样本的答案', 'During training the text supplies the answers. Shift the text by one position to pair each prefix with the token that follows it. We zoom in on the last pair and keep its target outside the input.', '训练时，答案来自文本本身。把文本错开一个位置，每个前缀就配上了紧跟其后的词元。这里放大最后一对，把目标词元留在输入之外。'),
      step('Measure the surprise', '衡量模型有多意外', 'Look up the probability p given to the observed target. Its loss is −ln(p). A confident correct prediction has low loss. For example, assigning the target probability 1/2 costs about 0.69.', '找到模型给真实目标的概率 p。损失为 −ln(p)，越有把握地猜中，损失越小。比如目标概率为 1/2 时，损失约为 0.69。'),
      step('Follow the gradient', '沿梯度的反方向调整', 'A gradient measures how loss changes for a small increase in a parameter. For each output bias it equals predicted probability minus the target indicator (1 for the target, 0 otherwise). Subtract the learning rate times that gradient.', '梯度表示把一个参数调大一点时，损失会怎样变化。每个输出偏置的梯度等于预测概率减去目标标记（目标为 1，其余为 0）。用原偏置减去「学习率 × 梯度」就得到新偏置。'),
      step('Run the same example again', '用新参数重算同一条样本', 'We updated the six output biases once and froze the other weights. Compare the target probability and loss before and after. Full training uses the chain rule to send gradients through the output, blocks and embeddings over many examples.', '这里只更新六个输出偏置一次，其他权重固定。比较同一个目标更新前后的概率和损失。完整训练会按照链式法则，把梯度沿输出层、各个层和嵌入表传回，并在大量样本上反复更新。'),
    ],
    question: text('At a learning rate of zero, what happens to the second prediction?', '学习率为零时，第二次预测会怎样？'),
    answer: text('The gradient can still be nonzero, but every update is zero. The probability and loss remain identical. Generating text with fixed weights also leaves the parameters unchanged.', '梯度仍可能非零，但每个参数的更新量都是零，因此概率和损失完全相同。用固定权重生成文本时，参数也会保持不动。'),
  },
  architectures: {
    steps: [
      step('Let an encoder read both ways', '编码器双向读输入', 'An encoder can mix information from the whole source sentence at every position. This suits tasks that label or represent text already given in full. Pick a position to inspect its allowed connections.', '在编码器里，每个位置都可以从整句源文本收集信息。这适合对完整输入做标注或提取表示。选一个位置，观察它允许读取哪些位置。'),
      step('Let a decoder read its prefix', '解码器只读已有前缀', 'GPT-2 is a decoder-only language model. Like our small decoder, it uses masked self-attention over a single stream. Each row predicts the following token from its own prefix. This also lets training evaluate many prefix predictions in parallel.', 'GPT-2 就是纯解码器语言模型。与前七篇的小解码器一样，它在一条序列上使用掩码自注意力。每一行都从自己的前缀预测下一项，因此训练时可以并行计算多个位置的预测。'),
      step('Connect source and target', '连接源序列和目标序列', 'The original translation Transformer encodes the full source. Its decoder first reads the available target prefix with a causal mask, then uses queries from the decoder and keys and values from the encoder in cross-attention.', '最初的翻译 Transformer 先编码完整源句。解码器先用因果掩码读取已有译文，再用解码器提供的查询，与编码器提供的键和值做交叉注意力。'),
      step('Trace a translation decision', '追踪一次翻译决策', 'At one target position, two paths supply context: the available translation prefix and the complete source memory. The output predicts the following target token. This diagram shows legal paths; actual weights depend on the model.', '在一个译文位置，有两路可用信息：已有的译文前缀，以及整句原文的编码结果。输出预测下一个译文词元。图里展示允许经过的路径，实际权重由模型计算。'),
    ],
    question: text('Can a translation decoder read the end of the source before generating its first target word?', '翻译解码器在生成第一个译词之前，可以读取原句的结尾吗？'),
    answer: text('Yes. The source sentence is already given in full, so cross-attention may read its last position. The target’s causal mask still hides future translation tokens.', '可以。完整原句已经给定，交叉注意力可以读取它的最后一个位置。目标侧的因果掩码仍然会遮住尚未生成的译词。'),
  },
}
